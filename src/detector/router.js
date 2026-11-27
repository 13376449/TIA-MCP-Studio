import fs from 'node:fs';
import { DEFAULT_STUDIO_ROOT, createDefaultSlots } from './constants.js';

/**
 * 从工程路径或后缀（如 .ap21 / .ap20 / .ap18 / .ap16）提取博途主版本号
 * @param {string} projectPath
 * @returns {number | null}
 */
export function extractVersionFromProjectPath(projectPath) {
  if (!projectPath || typeof projectPath !== 'string') return null;
  const match = projectPath.match(/\.ap(\d{2})(?:$|[\\\/"'\s])/i);
  if (!match) return null;
  const version = Number.parseInt(match[1], 10);
  return Number.isFinite(version) ? version : null;
}

/**
 * 规范化首选版本号参数（支持 21、"21"、"V21"、"v21"）
 * @param {number | string | undefined | null} value
 * @returns {number | null}
 */
function normalizeVersionNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === 'string' && value.trim()) {
    const match = value.trim().match(/^v?(\d{2})$/i);
    if (match) {
      return Number.parseInt(match[1], 10);
    }
  }
  return null;
}

/**
 * 合并默认槽位与用户自定义槽位配置
 * @param {object} [slotsConfig]
 * @param {string} [studioRoot]
 * @returns {object}
 */
function mergeSlotsConfig(slotsConfig = {}, studioRoot = DEFAULT_STUDIO_ROOT) {
  const defaults = createDefaultSlots(studioRoot);
  const legacy16To19 = slotsConfig?.v16_19 || {};
  const mergedV17To19 = {
    ...defaults.v17_19,
    ...legacy16To19,
    ...(slotsConfig?.v17_19 || {})
  };
  return {
    v21: { ...defaults.v21, ...(slotsConfig?.v21 || {}) },
    v20: { ...defaults.v20, ...(slotsConfig?.v20 || {}) },
    v16: { ...defaults.v16, ...(slotsConfig?.v16 || {}) },
    v17_19: mergedV17To19,
    v16_19: {
      ...defaults.v16_19,
      ...mergedV17To19,
      slotKey: 'v16_19',
      engineType: legacy16To19?.engineType || defaults.v16_19.engineType
    }
  };
}

/**
 * 根据工程后缀、首选版本与运行中博途进程自动路由到对应的 MCP 引擎槽位
 * @param {object} [params]
 * @param {string} [params.projectPath] 工程文件或目录路径（如 C:\proj\Demo.ap21）
 * @param {number | string} [params.preferredVersion] 首选博途主版本
 * @param {object} [params.slotsConfig] 多版本槽位配置
 * @param {Array} [params.runningProcesses] 运行中博途进程列表
 * @param {Array} [params.installations] 已安装博途列表（可选，用于补充 opennessPath）
 * @param {string} [params.studioRoot] 项目根目录
 * @param {object} [params.fsOps] 文件系统操作（用于单测注入）
 * @returns {{ matchedVersion: number, slotKey: string, engineType: string, executablePath: string, args: string[], opennessPath: string, reason: string, warnings: string[] }}
 */
export function resolveVersionRoute({
  projectPath = '',
  preferredVersion = undefined,
  slotsConfig = {},
  runningProcesses = [],
  installations = [],
  studioRoot = DEFAULT_STUDIO_ROOT,
  fsOps = fs
} = {}) {
  const warnings = [];
  const mergedSlots = mergeSlotsConfig(slotsConfig, studioRoot);

  const projectVersion = extractVersionFromProjectPath(projectPath);
  const preferred = normalizeVersionNumber(preferredVersion);
  const runningVersion = Array.isArray(runningProcesses)
    ? runningProcesses.find((p) => Number.isFinite(p?.inferredVersion))?.inferredVersion ?? null
    : null;

  let matchedVersion = 21;
  let reason = '';

  if (projectVersion !== null) {
    matchedVersion = projectVersion;
    reason = `根据工程文件后缀 .ap${projectVersion} 自动路由至 TIA Portal V${projectVersion}。`;
    if (preferred !== null && preferred !== projectVersion) {
      warnings.push(
        `工程版本 V${projectVersion} 与首选版本 V${preferred} 不一致，已优先按工程文件版本路由。`
      );
    }
  } else if (preferred !== null) {
    matchedVersion = preferred;
    reason = `未指定工程文件后缀，按首选版本 V${preferred} 路由。`;
  } else if (runningVersion !== null) {
    matchedVersion = runningVersion;
    reason = `检测到运行中的 TIA Portal V${runningVersion} 实例，自动匹配该版本路由。`;
  } else {
    matchedVersion = 21;
    reason = '未检测到工程后缀或运行中实例，默认路由至主力 TIA Portal V21 槽位。';
  }

  let slotKey = 'v21';
  let slot = mergedSlots.v21;

  if (matchedVersion === 21) {
    slotKey = 'v21';
    slot = mergedSlots.v21;
  } else if (matchedVersion === 20) {
    slotKey = 'v20';
    slot = mergedSlots.v20;
  } else if (matchedVersion === 16) {
    slotKey = 'v16';
    slot = mergedSlots.v16;
  } else if (matchedVersion >= 17 && matchedVersion <= 19) {
    // 若仅配置了旧键 v16_19 而未配置 v17_19，兼容保留
    slotKey = slotsConfig?.v16_19 && !slotsConfig?.v17_19 ? 'v16_19' : 'v17_19';
    slot = mergedSlots[slotKey];
  } else {
    slotKey = 'v17_19';
    slot = mergedSlots.v17_19;
    warnings.push(`目标版本 V${matchedVersion} 超出标准 V16-V21 范围，已回退到外部挂载槽位。`);
  }

  const executablePath = String(slot?.executablePath || '');
  const rawArgs = Array.isArray(slot?.args) ? [...slot.args] : [];
  const args = rawArgs.length > 0
    ? rawArgs
    : (matchedVersion >= 20 ? ['--tia-major-version', String(matchedVersion)] : []);

  const matchedInstall = Array.isArray(installations)
    ? installations.find((item) => item.majorVersion === matchedVersion)
    : null;
  const opennessPath = matchedInstall?.opennessPath || '';

  if (!executablePath) {
    warnings.push(
      `槽位 ${slotKey}（TIA Portal V${matchedVersion}）尚未配置可执行文件路径，请先在版本映射中心挂载对应引擎。`
    );
  } else if (!fsOps.existsSync(executablePath)) {
    warnings.push(
      `槽位 ${slotKey} 配置的可执行文件不存在：${executablePath}`
    );
  }

  if (Array.isArray(installations) && installations.length > 0) {
    if (!matchedInstall) {
      warnings.push(`本机未检测到已安装的 TIA Portal V${matchedVersion}，执行时可能无法连接 Openness。`);
    } else if (!matchedInstall.dllStatus?.complete) {
      const missingList = matchedInstall.dllStatus?.missing?.join(', ') || '核心程序集';
      warnings.push(`TIA Portal V${matchedVersion} Openness DLL 不完整，缺失：${missingList}。`);
    }
  }

  return {
    matchedVersion,
    slotKey,
    engineType: String(slot?.engineType || 'unknown'),
    executablePath,
    args,
    opennessPath,
    reason,
    warnings
  };
}
