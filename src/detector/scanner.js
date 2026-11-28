import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_STUDIO_ROOT,
  OPENNESS_USER_GROUPS,
  REQUIRED_OPENNESS_DLLS,
  createDefaultSlots
} from './constants.js';
import { probeWindowsEnvironment } from './windowsProbe.js';

/**
 * 从字符串（版本号、键名、窗口标题、路径）提取博途主版本号
 * @param {string} input
 * @returns {number | null}
 */
export function parseMajorVersion(input) {
  if (!input || typeof input !== 'string') return null;
  const patterns = [
    /TIAP(\d{2})/i,
    /Portal\s*V(\d{2})/i,
    /\bV(\d{2})\b/i,
    /^(\d{2})(?:\.\d+)?/,
    /\.ap(\d{2})\b/i
  ];
  for (const regex of patterns) {
    const match = input.match(regex);
    if (match) {
      const ver = Number.parseInt(match[1], 10);
      if (ver >= 12 && ver <= 99) {
        return ver;
      }
    }
  }
  return null;
}

/**
 * 检查指定 Openness 目录下的 DLL 完整性
 * @param {string} opennessPath
 * @param {number} majorVersion
 * @param {{ existsSync?: Function, readdirSync?: Function }} [fsOps]
 * @returns {{ complete: boolean, found: string[], missing: string[] }}
 */
export function checkOpennessDlls(opennessPath, majorVersion, fsOps = fs) {
  const required = majorVersion >= 21
    ? REQUIRED_OPENNESS_DLLS.v20Plus
    : REQUIRED_OPENNESS_DLLS.legacy;

  if (!opennessPath || !fsOps.existsSync(opennessPath)) {
    return {
      complete: false,
      found: [],
      missing: [...required]
    };
  }

  let entries = [];
  try {
    entries = fsOps.readdirSync(opennessPath);
  } catch {
    return {
      complete: false,
      found: [],
      missing: [...required]
    };
  }

  const entrySet = new Set(entries.map((name) => String(name)));
  const found = entries
    .map((name) => String(name))
    .filter((name) => name.toLowerCase().endsWith('.dll') && name.startsWith('Siemens.Engineering'));

  let missing = required.filter((dll) => !entrySet.has(dll));
  // V20 同时兼容模块化 DLL（Base + Step7）与传统单体 DLL（Siemens.Engineering.dll）
  if (majorVersion === 20) {
    const hasModular = REQUIRED_OPENNESS_DLLS.v20Plus.every((dll) => entrySet.has(dll));
    const hasLegacy = REQUIRED_OPENNESS_DLLS.legacy.every((dll) => entrySet.has(dll));
    missing = (hasModular || hasLegacy) ? [] : REQUIRED_OPENNESS_DLLS.v20Plus.filter((dll) => !entrySet.has(dll));
  }

  return {
    complete: missing.length === 0 && found.length > 0,
    found: found.sort(),
    missing
  };
}

/**
 * 从 _InstalledSW 子键名推断人类可读的博途选件清单
 * @param {string[]} subKeys
 * @returns {string[]}
 */
export function extractOptionsFromSubKeys(subKeys = []) {
  const options = new Set();
  for (const rawKey of subKeys) {
    const key = String(rawKey);
    if (/^Step7_All$|^TIAP_SIMATIC$|^TIA_ES_BAS$/i.test(key)) {
      options.add('STEP 7');
    } else if (/Safety/i.test(key)) {
      options.add('STEP 7 Safety');
    } else if (/WinCCUnified/i.test(key)) {
      options.add('WinCC Unified ES');
    } else if (/WinCC/i.test(key)) {
      options.add('WinCC ES');
    } else if (/STARTDRIVE/i.test(key)) {
      options.add('SINAMICS Startdrive');
    } else if (/PLCSIM/i.test(key)) {
      options.add('PLCSIM');
    } else if (/TcGateway/i.test(key)) {
      options.add('Teamcenter Gateway');
    }
  }
  return Array.from(options).sort();
}

/**
 * 根据 Openness DLL 路径推导出博途安装根目录
 * 例如：D:\TIA\Portal V21\PublicAPI\V21\net48 -> D:\TIA\Portal V21
 * @param {string} opennessPath
 * @returns {string}
 */
function inferInstallPathFromOpenness(opennessPath) {
  if (!opennessPath) return '';
  const normalized = path.win32.normalize(opennessPath);
  const match = normalized.match(/^(.*)[\\\/]PublicAPI[\\\/]V\d+/i);
  if (match && match[1]) {
    return match[1];
  }
  return path.win32.dirname(normalized);
}

/**
 * 从运行中的博途进程可执行文件路径推导出博途安装根目录
 * 例如：C:\Program Files\Siemens\Automation\Portal V16\Bin\Siemens.Automation.Portal.exe -> C:\Program Files\Siemens\Automation\Portal V16
 * @param {string} executablePath
 * @returns {string}
 */
export function inferInstallPathFromExecutable(executablePath) {
  if (!executablePath) return '';
  const normalized = path.win32.normalize(executablePath);
  const match = normalized.match(/^(.*)[\\\/]Bin[\\\/]Siemens\.Automation\.Portal\.exe$/i);
  if (match && match[1]) {
    return match[1];
  }
  return '';
}

/**
 * 当注册表 Openness 键缺失或未填写路径时，根据博途安装目录、环境变量与标准磁盘路径兜底探测 PublicAPI 目录
 * @param {string} installPath
 * @param {number} majorVersion
 * @param {{ existsSync?: Function }} [fsOps]
 * @param {object} [envVars]
 * @returns {{ opennessPath: string, sourceTag: string } | null}
 */
function resolveFallbackOpennessPath(installPath, majorVersion, fsOps = fs, envVars = process.env) {
  const candidates = [];
  const pushRoot = (root, sourceTag) => {
    if (!root) return;
    const cleanRoot = String(root).trim().replace(/^"+|"+$/g, '');
    if (!cleanRoot) return;
    if (majorVersion >= 20) {
      candidates.push({ dir: path.win32.join(cleanRoot, 'PublicAPI', `V${majorVersion}`, 'net48'), sourceTag });
      candidates.push({ dir: path.win32.join(cleanRoot, 'PublicAPI', `V${majorVersion}`), sourceTag });
    } else {
      candidates.push({ dir: path.win32.join(cleanRoot, 'PublicAPI', `V${majorVersion}`), sourceTag });
      candidates.push({ dir: path.win32.join(cleanRoot, 'PublicAPI', `V${majorVersion}`, 'net48'), sourceTag });
    }
  };

  if (installPath) {
    pushRoot(installPath, 'InstallPathFallback');
  }

  const envVerDir = envVars?.[`TiaPortalV${majorVersion}Dir`];
  if (envVerDir) {
    candidates.push({ dir: String(envVerDir).trim().replace(/^"+|"+$/g, ''), sourceTag: 'EnvFallback' });
  }
  const envLocation = envVars?.TiaPortalLocation;
  if (envLocation) {
    pushRoot(envLocation, 'EnvFallback');
  }

  const standardRoots = [
    `C:\\Program Files\\Siemens\\Automation\\Portal V${majorVersion}`,
    `D:\\Program Files\\Siemens\\Automation\\Portal V${majorVersion}`,
    `D:\\TIA\\Portal V${majorVersion}`,
    `C:\\TIA\\Portal V${majorVersion}`
  ];
  for (const stdRoot of standardRoots) {
    pushRoot(stdRoot, 'StandardPathFallback');
  }

  const seen = new Set();
  for (const cand of candidates) {
    const key = cand.dir.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const hasBase = fsOps.existsSync(path.win32.join(cand.dir, 'Siemens.Engineering.Base.dll'));
    const hasLegacy = fsOps.existsSync(path.win32.join(cand.dir, 'Siemens.Engineering.dll'));
    if (hasBase || hasLegacy) {
      return { opennessPath: cand.dir, sourceTag: cand.sourceTag };
    }
  }

  // 次级兜底：目录存在时也返回已知 installPath 下的 PublicAPI 目录以便明确展示
  if (installPath) {
    const dir = majorVersion >= 20
      ? path.win32.join(installPath, 'PublicAPI', `V${majorVersion}`, 'net48')
      : path.win32.join(installPath, 'PublicAPI', `V${majorVersion}`);
    if (fsOps.existsSync(dir)) {
      return { opennessPath: dir, sourceTag: 'InstallPathFallback' };
    }
  }

  return null;
}

/**
 * 合并注册表数据并构建规范化的博途安装清单
 * @param {object} rawProbe
 * @param {{ existsSync?: Function, readdirSync?: Function }} [fsOps]
 * @param {object} [envVars]
 * @returns {Array}
 */
export function buildInstallations(rawProbe, fsOps = fs, envVars = process.env) {
  const byVersion = new Map();

  const ensureEntry = (majorVersion) => {
    if (!byVersion.has(majorVersion)) {
      byVersion.set(majorVersion, {
        majorVersion,
        displayName: `TIA Portal V${majorVersion}`,
        installPath: '',
        opennessPath: '',
        opennessAssemblyVersion: '',
        publicKeyToken: '',
        dllStatus: { complete: false, found: [], missing: [] },
        options: [],
        source: []
      });
    }
    return byVersion.get(majorVersion);
  };

  for (const item of rawProbe.opennessEntries || []) {
    const majorVersion =
      parseMajorVersion(item.registryVersion) ||
      parseMajorVersion(item.assemblyVersion) ||
      parseMajorVersion(item.engineeringDllPath);
    if (!majorVersion) continue;

    const entry = ensureEntry(majorVersion);
    const dllPath = item.engineeringDllPath || '';
    const opennessPath = dllPath ? path.win32.dirname(dllPath) : '';

    entry.opennessPath = opennessPath || entry.opennessPath;
    entry.opennessAssemblyVersion = item.assemblyVersion || entry.opennessAssemblyVersion;
    entry.publicKeyToken = item.publicKeyToken || entry.publicKeyToken;
    if (!entry.installPath && opennessPath) {
      entry.installPath = inferInstallPathFromOpenness(opennessPath);
    }
    if (!entry.source.includes('OpennessRegistry')) {
      entry.source.push('OpennessRegistry');
    }
  }

  for (const app of rawProbe.installedApps || []) {
    const majorVersion = parseMajorVersion(app.keyName) || parseMajorVersion(app.version);
    if (!majorVersion) continue;

    // 过滤仅占位而无安装路径且无 Openness 记录的旧版残留键（如 TIAP12）
    if (!app.installPath && !byVersion.has(majorVersion)) {
      continue;
    }

    const entry = ensureEntry(majorVersion);
    if (app.installPath) {
      entry.installPath = app.installPath;
    }
    if (app.displayName) {
      entry.displayName = app.displayName;
    }
    if (!entry.source.includes('InstalledApps')) {
      entry.source.push('InstalledApps');
    }
  }

  for (const sw of rawProbe.installedSw || []) {
    const majorVersion = parseMajorVersion(sw.keyName);
    if (!majorVersion) continue;

    const subKeys = Array.isArray(sw.subKeys) ? sw.subKeys : [];
    // 若无任何实质子键且尚未建立安装记录，则视为占位键跳过
    if (subKeys.length === 0 && !byVersion.has(majorVersion)) {
      continue;
    }

    const entry = ensureEntry(majorVersion);
    if (!entry.installPath && sw.installPath) {
      entry.installPath = sw.installPath;
    }
    const mergedOptions = new Set([...entry.options, ...extractOptionsFromSubKeys(subKeys)]);
    entry.options = Array.from(mergedOptions).sort();
    if (!entry.source.includes('_InstalledSW')) {
      entry.source.push('_InstalledSW');
    }
  }

  // 利用运行中博途进程可执行路径反推并补全 installPath
  for (const proc of rawProbe.runningProcesses || []) {
    const inferredRoot = inferInstallPathFromExecutable(proc.executablePath);
    const majorVersion =
      parseMajorVersion(proc.executablePath) ||
      parseMajorVersion(proc.windowTitle);
    if (!majorVersion || !inferredRoot) continue;

    const entry = ensureEntry(majorVersion);
    if (!entry.installPath) {
      entry.installPath = inferredRoot;
      if (!entry.source.includes('RunningProcessFallback')) {
        entry.source.push('RunningProcessFallback');
      }
    }
  }

  // 检查全局 PLCSIM_Vxx（位于 InstalledApps 下）
  for (const app of rawProbe.installedApps || []) {
    if (/^PLCSIM_V(\d{2})$/i.test(app.keyName || '')) {
      const ver = parseMajorVersion(app.keyName);
      if (ver && byVersion.has(ver)) {
        const entry = byVersion.get(ver);
        if (!entry.options.includes('PLCSIM')) {
          entry.options = [...entry.options, 'PLCSIM'].sort();
        }
      }
    }
  }

  // 对每个版本校验 Openness DLL 完整性；即使 installPath 与 opennessPath 均为空也执行标准路径兜底探测
  const installations = Array.from(byVersion.values())
    .filter((entry) => entry.opennessPath || entry.installPath || entry.options.length > 0)
    .map((entry) => {
      let opennessPath = entry.opennessPath;
      let installPath = entry.installPath;
      const source = [...entry.source];
      if (!opennessPath) {
        const fallback = resolveFallbackOpennessPath(installPath, entry.majorVersion, fsOps, envVars);
        if (fallback) {
          opennessPath = fallback.opennessPath;
          if (!installPath) {
            installPath = inferInstallPathFromOpenness(opennessPath);
          }
          if (!source.includes(fallback.sourceTag)) {
            source.push(fallback.sourceTag);
          }
        }
      }
      const dllStatus = checkOpennessDlls(opennessPath, entry.majorVersion, fsOps);
      const optionsSet = new Set(entry.options);
      if (dllStatus.found.includes('Siemens.Engineering.Hmi.dll')) {
        optionsSet.add('WinCC ES');
      }
      return {
        ...entry,
        installPath,
        opennessPath,
        source,
        options: Array.from(optionsSet).sort(),
        dllStatus
      };
    });

  return installations.sort((a, b) => b.majorVersion - a.majorVersion);
}

/**
 * 解析运行中的博途进程并推断版本号
 * @param {Array} rawProcesses
 * @returns {Array<{ pid: number, name: string, windowTitle: string, inferredVersion: number | null }>}
 */
export function normalizeRunningProcesses(rawProcesses = []) {
  return rawProcesses.map((proc) => {
    const inferredVersion =
      parseMajorVersion(proc.windowTitle) ||
      parseMajorVersion(proc.executablePath) ||
      null;
    return {
      pid: Number(proc.pid),
      name: String(proc.name || 'Siemens.Automation.Portal'),
      windowTitle: String(proc.windowTitle || ''),
      inferredVersion
    };
  });
}

/**
 * 评估当前 Windows 用户是否属于 Openness 授权用户组
 * @param {string[]} userGroups
 * @returns {{ inOpennessGroup: boolean, matchedGroups: string[], checkedGroups: string[], guidance: string }}
 */
export function evaluateUserGroup(userGroups = []) {
  const matchedGroups = [];
  for (const group of userGroups) {
    const shortName = String(group).split('\\').pop() || '';
    const matched = OPENNESS_USER_GROUPS.find(
      (target) => target.toLowerCase() === shortName.toLowerCase()
    );
    if (matched && !matchedGroups.includes(String(group))) {
      matchedGroups.push(String(group));
    }
  }

  const inOpennessGroup = matchedGroups.length > 0;
  const guidance = inOpennessGroup
    ? '当前用户已具备 Openness 用户组权限。'
    : '当前用户未加入 Siemens TIA Portal Openness Users 或 Siemens TIA Openness 组；请以管理员身份将当前用户加入对应本地组并注销重新登录后生效。';

  return {
    inOpennessGroup,
    matchedGroups,
    checkedGroups: [...OPENNESS_USER_GROUPS],
    guidance
  };
}

/**
 * 规范化 AllowList 白名单条目并校验可执行文件是否存在
 * @param {Array} rawAllowList
 * @param {{ existsSync?: Function }} [fsOps]
 * @returns {Array<{ exeName: string, entryName: string, path: string, exists: boolean }>}
 */
export function normalizeAllowList(rawAllowList = [], fsOps = fs) {
  return rawAllowList.map((item) => {
    const exePath = String(item.path || '');
    return {
      exeName: String(item.exeName || ''),
      entryName: String(item.entryName || ''),
      path: exePath,
      exists: exePath ? Boolean(fsOps.existsSync(exePath)) : false
    };
  });
}

/**
 * 扫描本机博途多版本、Openness 程序集、运行中实例、用户组与 AllowList 白名单
 * @param {object} [options]
 * @param {Function} [options.probeFn] 自定义探测函数（用于单测注入）
 * @param {object} [options.fsOps] 自定义文件系统操作（用于单测注入）
 * @param {string} [options.studioRoot] 项目根目录
 */
export async function scanEnvironment(options = {}) {
  const probeFn = options.probeFn || probeWindowsEnvironment;
  const fsOps = options.fsOps || fs;
  const studioRoot = options.studioRoot || DEFAULT_STUDIO_ROOT;

  const rawProbe = await probeFn();

  const installations = buildInstallations(rawProbe, fsOps);
  const runningProcesses = normalizeRunningProcesses(rawProbe.runningProcesses);
  const userGroup = evaluateUserGroup(rawProbe.userGroups);
  const allowList = normalizeAllowList(rawProbe.allowList, fsOps);
  const defaultSlots = createDefaultSlots(studioRoot);

  return {
    detectedAt: new Date().toISOString(),
    installations,
    runningProcesses,
    userGroup,
    allowList,
    defaultSlots
  };
}
