import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGE_ACTIONS, createUniversalBridge } from '../src/bridge/index.js';
import { V16_SCAFFOLD_TOOL } from '../src/bridge/v16ScaffoldSpec.js';
import { searchTools } from '../src/gateway/toolCatalog.js';
import { classifyToolRisk } from '../src/gateway/accessGate.js';
import { getCapabilityMatrix } from '../src/detector/capabilityMatrix.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sampleSpec() {
  return {
    projectName: 'V16Demo',
    directoryPath: 'D:\\TIA_Projects',
    templateProjectPath: 'D:\\Templates\\Panel\\Panel.ap16',
    templateProjectPath: 'D:\\Templates\\V16PanelTemplate.ap16',
    plc: {
      name: 'PLC_1',
      typeIdentifier: 'CPU 1511-1 PN',
      sources: [{ name: 'MainSrc', content: 'FUNCTION "Main" : VOID\r\nEND_FUNCTION', blocks: ['FC1'] }],
      tags: [{ name: 'StartCmd', dataType: 'Bool', address: '%M0.0' }]
    },
    hmi: {
      name: 'HMI_1',
      typeIdentifier: 'TP1200 Comfort',
      connectionName: 'HMI_PLC_Conn',
      tags: [{ name: 'HmiStart', plcTag: 'StartCmd' }],
      screens: [{ name: 'Screen_1', fields: [{ name: 'BtnStart', tag: 'HmiStart', left: 10, top: 20 }] }]
    }
  };
}

test('scaffold_project 作为 V16-only 动作不进入 24 个通用清单，但可通过 runAction 调用', async () => {
  assert.equal(BRIDGE_ACTIONS.length, 24);
  assert.ok(!BRIDGE_ACTIONS.includes('scaffold_project'), 'V16-only 动作不应进入通用清单');
  const bridge = createUniversalBridge({ execFileFn: async () => ({ stdout: '{}' }) });
  const result = await bridge.runAction('scaffold_project', {
    version: '16', dryRun: true, spec: sampleSpec()
  });
  assert.equal(result.ok, true);
  assert.equal(result.projectPath, 'D:\\TIA_Projects\\V16Demo\\V16Demo.ap16');
});

test('dryRun 的 scaffold_project 离线返回 .ap16 路径且不调用 PowerShell', async () => {
  let called = false;
  const bridge = createUniversalBridge({
    execFileFn: async () => { called = true; return { stdout: '{}' }; }
  });
  const result = await bridge.runAction('scaffold_project', {
    version: '16', dryRun: true, spec: sampleSpec()
  });
  assert.equal(called, false);
  assert.equal(result.ok, true);
  assert.equal(result.action, 'scaffold_project');
  assert.equal(result.dryRun, true);
  assert.equal(result.projectPath, 'D:\\TIA_Projects\\V16Demo\\V16Demo.ap16');
});

test('非 V16 版本的 scaffold_project 被拒绝', async () => {
  const bridge = createUniversalBridge({ execFileFn: async () => ({ stdout: '{}' }) });
  const result = await bridge.runAction('scaffold_project', {
    version: '21', dryRun: true, spec: sampleSpec()
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /V16/);
});

test('真实执行时向 PowerShell 传递 -SpecPath 且临时 spec 内容正确', async () => {
  let seenArgs;
  let specOnDisk;
  const bridge = createUniversalBridge({
    execFileFn: async (command, args) => {
      seenArgs = args;
      const index = args.indexOf('-SpecPath');
      specOnDisk = JSON.parse(fs.readFileSync(args[index + 1], 'utf8'));
      return { stdout: JSON.stringify({ ok: true, action: 'scaffold_project', steps: [] }) };
    }
  });
  const result = await bridge.runAction('scaffold_project', {
    version: '16', dryRun: false, spec: sampleSpec()
  });
  assert.equal(result.ok, true);
  assert.deepEqual(seenArgs.slice(0, 6), [
    '-STA', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'
  ]);
  assert.equal(seenArgs[seenArgs.indexOf('-Action') + 1], 'scaffold_project');
  assert.equal(seenArgs[seenArgs.indexOf('-Version') + 1], '16');
  assert.ok(seenArgs.includes('-SpecPath'));
  assert.equal(specOnDisk.projectName, 'V16Demo');
});

test('工具目录在 V16 暴露 scaffold 工具、在 V21 不暴露', () => {
  const v16 = searchTools({ version: 16, studioRoot: repoRoot });
  const v21 = searchTools({ version: 21, studioRoot: repoRoot });
  assert.ok(v16.items.some((item) => item.name === V16_SCAFFOLD_TOOL), 'V16 工具目录缺少 scaffold 工具');
  assert.ok(!v21.items.some((item) => item.name === V16_SCAFFOLD_TOOL), 'V21 不应暴露 V16 scaffold 工具');
});

test('scaffold 工具风险分级随 dryRun 变化', () => {
  assert.equal(classifyToolRisk(V16_SCAFFOLD_TOOL, { dryRun: true }), 'read');
  assert.equal(classifyToolRisk(V16_SCAFFOLD_TOOL, { dryRun: false }), 'write');
});

test('能力矩阵已声明 scaffold-project 支持 V16', () => {
  const matrix = getCapabilityMatrix({});
  const feature = matrix.features.find((item) => item.id === 'scaffold-project');
  assert.ok(feature, '能力矩阵缺少 scaffold-project 条目');
  assert.ok(feature.minVersion <= 16, `scaffold-project.minVersion=${feature.minVersion}，应为 16`);
});

test('openness-runner.ps1 依赖的 v16-scaffold.ps1 必须存在并定义 Invoke-V16Scaffold', () => {
  const scaffoldPs1 = path.join(repoRoot, 'src', 'bridge', 'v16-scaffold.ps1');
  assert.ok(fs.existsSync(scaffoldPs1), '缺少 v16-scaffold.ps1：scaffold_project 动作无法执行');
  const content = fs.readFileSync(scaffoldPs1, 'utf8');
  assert.match(content, /function\s+Invoke-V16Scaffold/i, 'v16-scaffold.ps1 缺少 Invoke-V16Scaffold 函数');
});

test('v16-scaffold.ps1 静态覆盖模板复制、PLC/HMI 生成、编译、保存与重开回读', () => {
  const content = fs.readFileSync(path.join(repoRoot, 'src', 'bridge', 'v16-scaffold.ps1'), 'utf8');
  const required = [
    [/Projects\.Open\(\[IO\.FileInfo\]\$spec\.templateProjectPath\)/, '未使用 templateProjectPath 打开模板工程'],
    [/SaveAs\(\[IO\.DirectoryInfo\]\$output\)/, '缺少 SaveAs 复制工程'],
    [/\$stage\s*=\s*'addHardware'/, '缺少 addHardware 阶段'],
    [/\$stage\s*=\s*'plcSoftware'/, '缺少 plcSoftware 阶段'],
    [/\$stage\s*=\s*'hmiSoftware'/, '缺少 hmiSoftware 阶段'],
    [/\$stage\s*=\s*'compile'/, '缺少 compile 阶段'],
    [/\$stage\s*=\s*'save'/, '缺少 save 阶段'],
    [/\$stage\s*=\s*'reopen'/, '缺少 reopen 阶段'],
    [/\$info\.errors\s*-gt\s*0/, '缺少编译错误校验'],
    [/Read-V16Scaffold\s+\$project\s+\$spec/, '重开后缺少回读'],
    [/ControllerTag/, 'HMI 变量未绑定 PLC 符号'],
    [/TagConnectionDynamic/, '画面字段未绑定 HMI 变量'],
    [/\$result\.steps\.Add\(@\{\s*name\s*=\s*\$stage;\s*ok\s*=\s*\$false/, '失败步骤未记录 stage']
  ];
  for (const [pattern, message] of required) assert.match(content, pattern, message);
});

test('scripts/test-v16-scaffold.mjs 静态包含默认 dryRun 与 --apply 回读断言', () => {
  const content = fs.readFileSync(path.join(repoRoot, 'scripts', 'test-v16-scaffold.mjs'), 'utf8');
  assert.match(content, /bridge_scaffold_project/, '未通过 MCP 工具名调用 scaffold');
  assert.match(content, /assert\.equal\(plan\.dryRun,\s*true\)/, '缺少默认 dryRun 断言');
  assert.match(content, /process\.argv\.includes\('--apply'\)/, '缺少 --apply 真实执行分支');
  assert.match(content, /readback\.tags\.length/, '缺少 HMI 变量回读断言');
  assert.match(content, /readback\.screens\.length/, '缺少画面回读断言');
  assert.match(content, /entry\.errors\s*===\s*0/, '缺少编译零错误断言');
});
