import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_STUDIO_ROOT,
  checkOpennessDlls,
  extractVersionFromProjectPath,
  getCapabilityMatrix,
  resolveVersionRoute,
  runDoctor,
  scanEnvironment
} from '../src/detector/index.js';

test('extractVersionFromProjectPath 能正确识别 .ap21/.ap20/.ap18 后缀', () => {
  assert.equal(extractVersionFromProjectPath('D:\\Projects\\Line1\\Line1.ap21'), 21);
  assert.equal(extractVersionFromProjectPath('C:/proj/Demo.AP20'), 20);
  assert.equal(extractVersionFromProjectPath('C:\\legacy\\OldPlant.ap18'), 18);
  assert.equal(extractVersionFromProjectPath('C:\\proj\\readme.txt'), null);
  assert.equal(extractVersionFromProjectPath(''), null);
});

test('resolveVersionRoute 多版本路由测试 (.ap21 / .ap20 / .ap18)', () => {
  const mockFs = {
    existsSync: (target) => {
      const normalized = String(target).toLowerCase();
      return (
        normalized.endsWith('tiamcpserver.exe') ||
        normalized.endsWith('tiacommander.exe')
      );
    }
  };

  // 1. .ap21 路由到主力内置 v21 槽位
  const route21 = resolveVersionRoute({
    projectPath: 'D:\\Projects\\Factory.ap21',
    fsOps: mockFs
  });
  assert.equal(route21.matchedVersion, 21);
  assert.equal(route21.slotKey, 'v21');
  assert.equal(route21.engineType, 'builtin-v21');
  assert.ok(route21.executablePath.endsWith(path.join('runtime', 'v21', 'TiaMcpServer.exe')));
  assert.deepEqual(route21.args, ['--tia-major-version', '21']);
  assert.equal(route21.warnings.length, 0);

  // 2. .ap20 路由到预留 v20 槽位（未配置路径时应有中文告警）
  const route20Empty = resolveVersionRoute({
    projectPath: 'D:\\Projects\\Line20.ap20',
    fsOps: mockFs
  });
  assert.equal(route20Empty.matchedVersion, 20);
  assert.equal(route20Empty.slotKey, 'v20');
  assert.equal(route20Empty.engineType, 'reserved-v20');
  assert.equal(route20Empty.executablePath, '');
  assert.ok(route20Empty.warnings.some((w) => w.includes('尚未配置可执行文件路径')));

  // 3. .ap18 路由到外部挂载 v16_19 槽位
  const route18 = resolveVersionRoute({
    projectPath: 'D:\\Projects\\Legacy18.ap18',
    preferredVersion: 21,
    slotsConfig: {
      v16_19: {
        enabled: true,
        executablePath: 'C:\\Tools\\External\\TiaCommander.exe',
        args: ['--version', '18']
      }
    },
    fsOps: mockFs
  });
  assert.equal(route18.matchedVersion, 18);
  assert.equal(route18.slotKey, 'v16_19');
  assert.equal(route18.engineType, 'external-v16-19');
  assert.equal(route18.executablePath, 'C:\\Tools\\External\\TiaCommander.exe');
  assert.deepEqual(route18.args, ['--version', '18']);
  assert.ok(route18.warnings.some((w) => w.includes('优先按工程文件版本路由')));

  // 4. 无工程路径时回退到运行中进程推断版本
  const routeFromProc = resolveVersionRoute({
    runningProcesses: [{ pid: 1234, name: 'Siemens.Automation.Portal', windowTitle: 'TIA Portal V20', inferredVersion: 20 }],
    slotsConfig: {
      v20: {
        enabled: true,
        executablePath: 'C:\\Tools\\V20\\TiaMcpServer.exe'
      }
    },
    fsOps: mockFs
  });
  assert.equal(routeFromProc.matchedVersion, 20);
  assert.equal(routeFromProc.slotKey, 'v20');
});

test('缺失 DLL 容错与 runDoctor 阻断提示测试', async () => {
  // 场景 A：目录不存在
  const missingDirStatus = checkOpennessDlls('Z:\\NotExists\\net48', 21, {
    existsSync: () => false
  });
  assert.equal(missingDirStatus.complete, false);
  assert.deepEqual(missingDirStatus.found, []);
  assert.deepEqual(missingDirStatus.missing, [
    'Siemens.Engineering.Base.dll',
    'Siemens.Engineering.Step7.dll'
  ]);

  // 场景 B：目录存在但缺少 Siemens.Engineering.Step7.dll
  const partialDllStatus = checkOpennessDlls('D:\\TIA\\Portal V21\\PublicAPI\\V21\\net48', 21, {
    existsSync: () => true,
    readdirSync: () => ['Siemens.Engineering.Base.dll', 'Siemens.Engineering.Safety.dll']
  });
  assert.equal(partialDllStatus.complete, false);
  assert.deepEqual(partialDllStatus.missing, ['Siemens.Engineering.Step7.dll']);
  assert.equal(partialDllStatus.found.length, 2);

  // 场景 C：注入缺失 DLL 与未加入用户组的模拟环境运行 runDoctor
  const doctorResult = await runDoctor(
    {},
    {
      fsOps: {
        existsSync: () => false,
        readdirSync: () => []
      },
      environment: {
        detectedAt: new Date().toISOString(),
        installations: [
          {
            majorVersion: 21,
            displayName: 'TIA Portal V21',
            installPath: 'D:\\TIA\\Portal V21',
            opennessPath: 'D:\\TIA\\Portal V21\\PublicAPI\\V21\\net48',
            opennessAssemblyVersion: '21.0.0.0',
            publicKeyToken: '29bfe5fdf4ba5d3b',
            dllStatus: partialDllStatus,
            options: ['STEP 7'],
            source: ['OpennessRegistry']
          }
        ],
        runningProcesses: [],
        userGroup: {
          inOpennessGroup: false,
          matchedGroups: [],
          checkedGroups: ['Siemens TIA Portal Openness Users', 'Siemens TIA Openness'],
          guidance: '当前用户未加入 Openness 组'
        },
        allowList: [],
        defaultSlots: {}
      }
    }
  );

  assert.equal(doctorResult.ok, false);
  assert.ok(doctorResult.score < 100);
  const dllCheck = doctorResult.checks.find((c) => c.id === 'openness-dlls');
  const groupCheck = doctorResult.checks.find((c) => c.id === 'user-group');
  assert.equal(dllCheck?.status, 'fail');
  assert.ok(dllCheck?.detail.includes('Siemens.Engineering.Step7.dll'));
  assert.equal(groupCheck?.status, 'fail');
  assert.ok(groupCheck?.fixCommand.includes('net localgroup'));
});

test('本机真实 TIA Portal V21 探测与体检测试', async () => {
  const env = await scanEnvironment();

  assert.ok(typeof env.detectedAt === 'string' && env.detectedAt.length > 0);
  assert.ok(Array.isArray(env.installations));
  assert.ok(Array.isArray(env.runningProcesses));
  assert.ok(Array.isArray(env.allowList));
  assert.ok(env.userGroup && typeof env.userGroup.inOpennessGroup === 'boolean');
  assert.ok(env.defaultSlots && env.defaultSlots.v21 && env.defaultSlots.v20 && env.defaultSlots.v16_19);

  // 验证本机 V21 真实存在且 Openness DLL 完整
  const v21 = env.installations.find((item) => item.majorVersion === 21);
  assert.ok(v21, '应在本机检测到 TIA Portal V21');
  assert.equal(v21.publicKeyToken, '29bfe5fdf4ba5d3b');
  assert.match(v21.opennessPath, /Portal V21\\PublicAPI\\V21\\net48$/i);
  assert.equal(v21.dllStatus.complete, true);
  assert.ok(v21.dllStatus.found.includes('Siemens.Engineering.Base.dll'));
  assert.ok(v21.dllStatus.found.includes('Siemens.Engineering.Step7.dll'));

  // 验证默认 V21 槽位二进制真实存在
  assert.equal(fs.existsSync(env.defaultSlots.v21.executablePath), true);
  assert.equal(
    path.normalize(env.defaultSlots.v21.executablePath),
    path.join(DEFAULT_STUDIO_ROOT, 'upstream', 'TIA_Portal_Openness_MCP', 'runtime', 'v21', 'TiaMcpServer.exe')
  );

  // 运行真实体检
  const doctor = await runDoctor();
  assert.equal(typeof doctor.ok, 'boolean');
  assert.equal(typeof doctor.score, 'number');
  assert.ok(doctor.checks.length >= 5);
  const v21RuntimeCheck = doctor.checks.find((c) => c.id === 'v21-runtime');
  assert.equal(v21RuntimeCheck?.status, 'pass');
});

test('getCapabilityMatrix 能正确生成本机与多版本能力矩阵', async () => {
  const realEnv = await scanEnvironment();
  const realMatrix = getCapabilityMatrix(realEnv);

  assert.ok(realMatrix.detectedVersions.includes(21));
  assert.equal(realMatrix.activeVersion, 21);
  assert.ok(Array.isArray(realMatrix.features) && realMatrix.features.length >= 8);

  const projectTreeFeature = realMatrix.features.find((f) => f.id === 'project-tree');
  assert.equal(projectTreeFeature?.status, 'native');

  // 模拟 V18 降级到 Universal Openness Bridge
  const v18Matrix = getCapabilityMatrix({
    installations: [
      {
        majorVersion: 18,
        options: ['STEP 7'],
        dllStatus: { complete: true }
      }
    ],
    runningProcesses: []
  });
  assert.equal(v18Matrix.activeVersion, 18);
  const v18Tree = v18Matrix.features.find((f) => f.id === 'project-tree');
  const v18S7dcl = v18Matrix.features.find((f) => f.id === 's7dcl-text');
  assert.equal(v18Tree?.status, 'bridge');
  assert.equal(v18S7dcl?.status, 'unsupported');
});

import { resolveStudioPaths } from '../src/shared/runtimePaths.js';
import { buildInstallations } from '../src/detector/index.js';

test('resolveStudioPaths 自动区分开发态与 Electron 打包态路径', () => {
  const devPaths = resolveStudioPaths({
    studioRoot: 'C:\\repo\\tia-mcp-studio',
    fsOps: { existsSync: () => false }
  });
  assert.equal(devPaths.isPackaged, false);
  assert.equal(
    devPaths.v21RuntimeExe,
    path.join('C:\\repo\\tia-mcp-studio', 'upstream', 'TIA_Portal_Openness_MCP', 'runtime', 'v21', 'TiaMcpServer.exe')
  );
  assert.equal(
    devPaths.bridgeRunnerPs1,
    path.join('C:\\repo\\tia-mcp-studio', 'src', 'bridge', 'openness-runner.ps1')
  );

  const pkgPaths = resolveStudioPaths({
    studioRoot: 'C:\\repo\\tia-mcp-studio',
    resourceRoot: 'C:\\Program Files\\TIA MCP Studio\\resources',
    dataDir: 'C:\\Users\\demo\\AppData\\Roaming\\TIA MCP Studio',
    fsOps: {
      existsSync: (p) => p.includes('resources')
    }
  });
  assert.equal(pkgPaths.isPackaged, true);
  assert.equal(
    pkgPaths.v21RuntimeExe,
    path.join('C:\\Program Files\\TIA MCP Studio\\resources', 'runtime', 'v21', 'TiaMcpServer.exe')
  );
  assert.equal(
    pkgPaths.bridgeRunnerPs1,
    path.join('C:\\Program Files\\TIA MCP Studio\\resources', 'bridge', 'openness-runner.ps1')
  );
  assert.equal(pkgPaths.dataDir, path.resolve('C:\\Users\\demo\\AppData\\Roaming\\TIA MCP Studio'));
});

test('V16 注册表无 net48 兼容、路由至原生 v16 槽位及能力矩阵标为 bridge', () => {
  const mockFs = {
    existsSync: (p) => String(p).includes('PublicAPI\\V16') || String(p).endsWith('openness-runner.ps1'),
    readdirSync: () => ['Siemens.Engineering.dll', 'Siemens.Engineering.Hmi.dll']
  };

  const installs = buildInstallations({
    opennessEntries: [
      {
        registryVersion: '16.0',
        assemblyVersion: '16.0.0.0',
        publicKeyToken: 'd29ec89bac048f84',
        engineeringDllPath: 'C:\\Program Files\\Siemens\\Automation\\Portal V16\\PublicAPI\\V16\\Siemens.Engineering.dll'
      }
    ],
    installedApps: [],
    installedSw: []
  }, mockFs);

  assert.equal(installs.length, 1);
  assert.equal(installs[0].majorVersion, 16);
  assert.equal(installs[0].dllStatus.complete, true);
  assert.ok(installs[0].options.includes('WinCC ES'));

  const route16 = resolveVersionRoute({
    projectPath: 'D:\\Legacy\\PlantV16.ap16',
    installations: installs,
    fsOps: mockFs
  });
  assert.equal(route16.matchedVersion, 16);
  assert.equal(route16.slotKey, 'v16');
  assert.equal(route16.engineType, 'builtin-bridge-v16');
  assert.ok(route16.executablePath.endsWith(path.join('src', 'bridge', 'openness-runner.ps1')));
  assert.equal(route16.warnings.length, 0);

  const v16Matrix = getCapabilityMatrix({ installations: installs, runningProcesses: [] });
  assert.equal(v16Matrix.activeVersion, 16);
  const treeFeature = v16Matrix.features.find((f) => f.id === 'project-tree');
  const sclFeature = v16Matrix.features.find((f) => f.id === 'scl-import');
  assert.equal(treeFeature?.status, 'bridge');
  assert.equal(sclFeature?.status, 'bridge');
});

test('V16 缺少 Openness 注册表路径时从 installPath 兜底探测，且纯 V16 环境 Doctor 不误报 V21 阻塞', async () => {
  const v16Dir = 'C:\\Program Files\\Siemens\\Automation\\Portal V16\\PublicAPI\\V16';
  const mockFs = {
    existsSync: (p) => {
      const s = String(p);
      return (
        s === v16Dir ||
        s === `${v16Dir}\\Siemens.Engineering.dll` ||
        s.endsWith('openness-runner.ps1')
      );
    },
    readdirSync: (p) => (String(p) === v16Dir ? ['Siemens.Engineering.dll'] : [])
  };

  const installs = buildInstallations({
    opennessEntries: [],
    installedApps: [
      {
        keyName: 'TIAP16',
        installPath: 'C:\\Program Files\\Siemens\\Automation\\Portal V16',
        displayName: 'TIA Portal V16',
        version: '16.0'
      }
    ],
    installedSw: []
  }, mockFs);

  assert.equal(installs.length, 1);
  assert.equal(installs[0].majorVersion, 16);
  assert.equal(installs[0].opennessPath, v16Dir);
  assert.equal(installs[0].dllStatus.complete, true);
  assert.ok(installs[0].source.includes('InstallPathFallback'));

  const doc = await runDoctor({}, {
    fsOps: mockFs,
    environment: {
      detectedAt: new Date().toISOString(),
      installations: installs,
      runningProcesses: [],
      userGroup: {
        inOpennessGroup: true,
        matchedGroups: ['Siemens TIA Openness'],
        checkedGroups: ['Siemens TIA Portal Openness Users', 'Siemens TIA Openness'],
        guidance: '已加入'
      },
      allowList: [],
      defaultSlots: {}
    }
  });

  assert.equal(doc.ok, true);
  const runtimeCheck = doc.checks.find((c) => c.id === 'v21-runtime');
  assert.equal(runtimeCheck?.status, 'pass');
});

test('V16 注册表 installPath 与 opennessPath 均为空时能从标准磁盘路径及运行进程自动补全并判为完整', () => {
  const v16Dir = 'C:\\Program Files\\Siemens\\Automation\\Portal V16\\PublicAPI\\V16';
  const mockFs = {
    existsSync: (p) => {
      const s = String(p);
      return s === v16Dir || s === `${v16Dir}\\Siemens.Engineering.dll`;
    },
    readdirSync: (p) => (String(p) === v16Dir ? ['Siemens.Engineering.dll', 'Siemens.Engineering.Hmi.dll'] : [])
  };

  // 场景 A：只有 _InstalledSW.TIAP16，注册表无路径且无进程，通过标准磁盘路径自动兜底并回填 installPath
  const installsStd = buildInstallations({
    opennessEntries: [],
    installedApps: [],
    installedSw: [
      { keyName: 'TIAP16', installPath: '', subKeys: ['Step7_All'] }
    ],
    runningProcesses: []
  }, mockFs, {});

  assert.equal(installsStd.length, 1);
  assert.equal(installsStd[0].majorVersion, 16);
  assert.equal(installsStd[0].installPath, 'C:\\Program Files\\Siemens\\Automation\\Portal V16');
  assert.equal(installsStd[0].opennessPath, v16Dir);
  assert.equal(installsStd[0].dllStatus.complete, true);
  assert.deepEqual(installsStd[0].dllStatus.missing, []);
  assert.ok(installsStd[0].source.includes('StandardPathFallback'));

  // 场景 B：自定义盘符下仅有运行中博途进程 executablePath，反推根目录并找到 Openness DLL
  const customDir = 'E:\\Siemens\\Portal V16\\PublicAPI\\V16';
  const customFs = {
    existsSync: (p) => String(p) === customDir || String(p) === `${customDir}\\Siemens.Engineering.dll`,
    readdirSync: (p) => (String(p) === customDir ? ['Siemens.Engineering.dll'] : [])
  };
  const installsProc = buildInstallations({
    opennessEntries: [],
    installedApps: [],
    installedSw: [
      { keyName: 'TIAP16', installPath: '', subKeys: ['Step7_All'] }
    ],
    runningProcesses: [
      {
        pid: 14456,
        name: 'Siemens.Automation.Portal',
        windowTitle: 'TIA Portal V16',
        executablePath: 'E:\\Siemens\\Portal V16\\Bin\\Siemens.Automation.Portal.exe'
      }
    ]
  }, customFs, {});

  assert.equal(installsProc[0].installPath, 'E:\\Siemens\\Portal V16');
  assert.equal(installsProc[0].opennessPath, customDir);
  assert.equal(installsProc[0].dllStatus.complete, true);
  assert.ok(installsProc[0].source.includes('RunningProcessFallback'));
});
