import fs from 'node:fs';
import path from 'node:path';
import { scanEnvironment } from './scanner.js';
import { resolveVersionRoute } from './router.js';
import { DEFAULT_STUDIO_ROOT } from './constants.js';

/**
 * 执行本机博途 Openness 与运行时环境体检
 * @param {object} [slotsConfig] 多版本槽位配置
 * @param {object} [options] 可选注入项（用于单元测试）
 * @returns {Promise<{ ok: boolean, score: number, summary: string, checks: Array<{ id: string, title: string, status: string, detail: string, fixCommand: string }> }>}
 */
export async function runDoctor(slotsConfig = {}, options = {}) {
  const fsOps = options.fsOps || fs;
  const studioRoot = options.studioRoot || DEFAULT_STUDIO_ROOT;
  const env = options.environment || await scanEnvironment({
    probeFn: options.probeFn,
    fsOps,
    studioRoot
  });

  const checks = [];

  // 1. 博途版本安装检查
  const v21Install = env.installations.find((item) => item.majorVersion === 21);
  if (env.installations.length === 0) {
    checks.push({
      id: 'tia-installations',
      title: '博途版本安装探测',
      status: 'fail',
      detail: '未在注册表中检测到已安装的 TIA Portal 版本。',
      fixCommand: '请确认已安装 SIMATIC TIA Portal（推荐 V21）并检查 HKLM:\\SOFTWARE\\Siemens\\Automation\\Openness。'
    });
  } else if (!v21Install) {
    const versions = env.installations.map((i) => `V${i.majorVersion}`).join(', ');
    checks.push({
      id: 'tia-installations',
      title: '博途版本安装探测',
      status: 'warn',
      detail: `已检测到版本：${versions}，但未检测到主力版本 TIA Portal V21。`,
      fixCommand: '如需使用内置 V21 引擎，请安装 TIA Portal V21 或在槽位配置中挂载对应版本引擎。'
    });
  } else {
    const opts = v21Install.options.length > 0 ? `（选件：${v21Install.options.join('、')}）` : '';
    checks.push({
      id: 'tia-installations',
      title: '博途版本安装探测',
      status: 'pass',
      detail: `已检测到 ${v21Install.displayName}，安装路径：${v21Install.installPath || '未知'}${opts}。`,
      fixCommand: ''
    });
  }

  // 2. Openness DLL 完整性检查
  const targetInstall = v21Install || env.installations[0];
  if (!targetInstall) {
    checks.push({
      id: 'openness-dlls',
      title: 'Openness 程序集完整性',
      status: 'fail',
      detail: '由于未检测到博途安装记录，无法校验 Openness DLL 完整性。',
      fixCommand: '安装 TIA Portal 及对应的 Openness 组件。'
    });
  } else if (targetInstall.dllStatus.complete) {
    checks.push({
      id: 'openness-dlls',
      title: 'Openness 程序集完整性',
      status: 'pass',
      detail: `V${targetInstall.majorVersion} Openness 目录完整（${targetInstall.opennessPath}），共发现 ${targetInstall.dllStatus.found.length} 个程序集。`,
      fixCommand: ''
    });
  } else {
    const expectedSubdir = targetInstall.majorVersion >= 20
      ? `PublicAPI\\V${targetInstall.majorVersion}\\net48`
      : `PublicAPI\\V${targetInstall.majorVersion}`;
    checks.push({
      id: 'openness-dlls',
      title: 'Openness 程序集完整性',
      status: 'fail',
      detail: `V${targetInstall.majorVersion} Openness 目录缺失核心程序集：${targetInstall.dllStatus.missing.join(', ')}。`,
      fixCommand: `请检查目录 "${targetInstall.opennessPath || expectedSubdir}" 或重新修复安装 TIA Portal V${targetInstall.majorVersion} Openness。`
    });
  }

  // 3. Windows Openness 用户组检查
  if (env.userGroup.inOpennessGroup) {
    checks.push({
      id: 'user-group',
      title: 'Openness 用户组权限',
      status: 'pass',
      detail: `当前用户已加入授权组：${env.userGroup.matchedGroups.join(', ')}。`,
      fixCommand: ''
    });
  } else {
    checks.push({
      id: 'user-group',
      title: 'Openness 用户组权限',
      status: 'fail',
      detail: env.userGroup.guidance,
      fixCommand: 'net localgroup "Siemens TIA Openness" "%USERNAME%" /add'
    });
  }

  // 4. 目标博途版本路由与运行时二进制检查
  const preferredCheckVer = v21Install ? 21 : (targetInstall?.majorVersion || 21);
  const route = resolveVersionRoute({
    preferredVersion: preferredCheckVer,
    slotsConfig,
    runningProcesses: env.runningProcesses,
    installations: env.installations,
    studioRoot,
    fsOps
  });
  const exeExists = route.executablePath ? Boolean(fsOps.existsSync(route.executablePath)) : false;
  if (exeExists) {
    checks.push({
      id: 'v21-runtime',
      title: `V${preferredCheckVer} 引擎运行时`,
      status: 'pass',
      detail: `已就绪（${route.engineType}）：${route.executablePath}`,
      fixCommand: ''
    });
  } else if (!v21Install && targetInstall) {
    checks.push({
      id: 'v21-runtime',
      title: `V${preferredCheckVer} 引擎运行时`,
      status: 'warn',
      detail: `本机未安装 TIA Portal V21，当前以 V${targetInstall.majorVersion} 为主；对应路由可执行文件未就绪：${route.executablePath || '(未配置)'}`,
      fixCommand: '如需使用 V16-V19，可直接使用内置 Universal Openness Bridge。'
    });
  } else {
    checks.push({
      id: 'v21-runtime',
      title: 'V21 MCP 运行时二进制',
      status: 'fail',
      detail: `未找到 V21 运行时可执行文件：${route.executablePath || '(未配置)'}`,
      fixCommand: '请检查 upstream/TIA_Portal_Openness_MCP/runtime/v21/TiaMcpServer.exe 是否完整。'
    });
  }

  // 5. AllowList 白名单状态检查
  const normalizedTargetExe = route.executablePath ? path.win32.normalize(route.executablePath).toLowerCase() : '';
  const exactAllowMatch = env.allowList.some(
    (entry) => entry.exists && path.win32.normalize(entry.path).toLowerCase() === normalizedTargetExe
  );
  if (exactAllowMatch) {
    checks.push({
      id: 'allow-list',
      title: 'Openness AllowList 白名单',
      status: 'pass',
      detail: '当前路由的 TiaMcpServer.exe 已登记在 Openness AllowList 白名单中。',
      fixCommand: ''
    });
  } else if (env.allowList.length > 0) {
    checks.push({
      id: 'allow-list',
      title: 'Openness AllowList 白名单',
      status: 'warn',
      detail: `检测到 ${env.allowList.length} 条历史 AllowList 记录，但尚未匹配当前路径（首次连接 Openness 时在弹窗点击“Yes to all”即可自动写入）。`,
      fixCommand: ''
    });
  } else {
    checks.push({
      id: 'allow-list',
      title: 'Openness AllowList 白名单',
      status: 'warn',
      detail: 'AllowList 注册表暂无记录；首次连接博途 Openness 时请在防火墙授权弹窗点击“Yes to all”。',
      fixCommand: ''
    });
  }

  // 6. 运行中实例检查
  if (env.runningProcesses.length > 0) {
    const procDesc = env.runningProcesses
      .map((p) => `PID ${p.pid}${p.inferredVersion ? ` (V${p.inferredVersion})` : ''}`)
      .join(', ');
    checks.push({
      id: 'running-instances',
      title: '运行中 TIA Portal 实例',
      status: 'pass',
      detail: `检测到 ${env.runningProcesses.length} 个运行中实例：${procDesc}。`,
      fixCommand: ''
    });
  } else {
    checks.push({
      id: 'running-instances',
      title: '运行中 TIA Portal 实例',
      status: 'warn',
      detail: '当前未检测到运行中的 Siemens.Automation.Portal.exe 进程（可通过预热模式或手动启动 TIA Portal）。',
      fixCommand: ''
    });
  }

  const failCount = checks.filter((c) => c.status === 'fail').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const passCount = checks.filter((c) => c.status === 'pass').length;

  const score = Math.max(0, Math.min(100, Math.round(((passCount + warnCount * 0.5) / checks.length) * 100)));
  const ok = failCount === 0;

  let summary = '';
  if (ok && warnCount === 0) {
    summary = '环境体检全部通过，本机已具备运行 TIA Portal Openness MCP 的完整条件。';
  } else if (ok) {
    summary = `环境基础条件已就绪（${passCount} 项通过，${warnCount} 项提示），可正常启动服务。`;
  } else {
    summary = `环境体检发现 ${failCount} 项阻塞问题与 ${warnCount} 项提示，请按修复建议处理后再连接博途。`;
  }

  return {
    ok,
    score,
    summary,
    checks
  };
}
