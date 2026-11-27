import fs from 'node:fs';
import path from 'node:path';

/**
 * 合法的全局安全访问模式
 */
export const VALID_ACCESS_MODES = ['read-only', 'read-write', 'full'];

/**
 * 合法的工具暴露策略
 */
export const VALID_TOOL_PROFILES = ['lite', 'full'];

/**
 * 生成默认槽位配置（V21 主力、V20 预留、V16-V19 外部挂载）
 */
export function createDefaultSlots() {
  return {
    v21: {
      key: 'v21',
      label: 'TIA Portal V21 (主力)',
      majorVersion: 21,
      supportedVersions: [21],
      engineType: 'openness-mcp',
      enabled: true,
      executablePath: 'upstream/TIA_Portal_Openness_MCP/runtime/v21/TiaMcpServer.exe',
      args: ['--tia-major-version', '21'],
      opennessPath: 'D:\\TIA\\Portal V21\\PublicAPI\\V21\\net48',
      description: '内置预编译 V21 主力运行时（200+ 工具 / S7DCL / HMI）'
    },
    v20: {
      key: 'v20',
      label: 'TIA Portal V20 (预留)',
      majorVersion: 20,
      supportedVersions: [20],
      engineType: 'openness-mcp',
      enabled: false,
      executablePath: '',
      args: ['--tia-major-version', '20'],
      opennessPath: '',
      description: 'V20 预留槽位，可按需挂载对应版本的 Openness 运行时'
    },
    v16_19: {
      key: 'v16_19',
      label: 'TIA Portal V16–V19 (外部挂载)',
      majorVersion: 18,
      supportedVersions: [16, 17, 18, 19],
      engineType: 'external',
      enabled: false,
      executablePath: '',
      args: [],
      opennessPath: '',
      description: 'V16–V19 外部可选独立挂载通道（需用户自备合法授权工具）'
    }
  };
}

/**
 * 生成默认配置对象（默认严格启用 read-only 安全模式）
 */
export function createDefaultConfig() {
  return {
    version: 1,
    accessMode: 'read-only',
    preferredVersion: '21',
    toolProfile: 'lite',
    preflightSclEnabled: true,
    snapshotDir: 'data/snapshots',
    auditDir: 'data/audit',
    slots: createDefaultSlots(),
    server: {
      host: '127.0.0.1',
      port: 0
    },
    updatedAt: new Date().toISOString()
  };
}

export const DEFAULT_CONFIG = Object.freeze(createDefaultConfig());

function deepClone(value) {
  return structuredClone(value);
}

function mergeSlots(baseSlots, patchSlots) {
  const result = deepClone(baseSlots);
  if (!patchSlots || typeof patchSlots !== 'object') {
    return result;
  }

  for (const [slotKey, slotPatch] of Object.entries(patchSlots)) {
    if (!slotPatch || typeof slotPatch !== 'object') {
      continue;
    }
    const existing = result[slotKey] || { key: slotKey };
    result[slotKey] = {
      ...existing,
      ...deepClone(slotPatch),
      key: slotKey
    };
  }
  return result;
}

function mergeConfig(baseConfig, patch) {
  const next = deepClone(baseConfig);
  if (!patch || typeof patch !== 'object') {
    return next;
  }

  if (patch.accessMode !== undefined) {
    if (!VALID_ACCESS_MODES.includes(patch.accessMode)) {
      const error = new Error(
        `无效的 accessMode: "${patch.accessMode}"，仅允许: ${VALID_ACCESS_MODES.join(', ')}`
      );
      error.statusCode = 400;
      throw error;
    }
    next.accessMode = patch.accessMode;
  }

  if (patch.preferredVersion !== undefined) {
    next.preferredVersion = String(patch.preferredVersion);
  }

  if (patch.toolProfile !== undefined) {
    if (!VALID_TOOL_PROFILES.includes(patch.toolProfile)) {
      const error = new Error(
        `无效的 toolProfile: "${patch.toolProfile}"，仅允许: ${VALID_TOOL_PROFILES.join(', ')}`
      );
      error.statusCode = 400;
      throw error;
    }
    next.toolProfile = patch.toolProfile;
  }

  if (patch.preflightSclEnabled !== undefined) {
    next.preflightSclEnabled = Boolean(patch.preflightSclEnabled);
  }

  if (typeof patch.snapshotDir === 'string' && patch.snapshotDir.trim()) {
    next.snapshotDir = patch.snapshotDir.trim();
  }

  if (typeof patch.auditDir === 'string' && patch.auditDir.trim()) {
    next.auditDir = patch.auditDir.trim();
  }

  if (patch.slots !== undefined) {
    next.slots = mergeSlots(next.slots, patch.slots);
  }

  if (patch.server && typeof patch.server === 'object') {
    next.server = {
      ...next.server,
      ...deepClone(patch.server)
    };
  }

  next.updatedAt = new Date().toISOString();
  return next;
}

/**
 * 创建本地 JSON 配置持久化存储
 * @param {object} [options]
 * @param {string} [options.configPath] 指定配置文件路径
 * @param {string} [options.studioRoot] 项目根目录
 */
export function createConfigStore(options = {}) {
  const studioRoot = options.studioRoot || process.cwd();
  const configPath =
    options.configPath ||
    process.env.TIA_STUDIO_CONFIG_PATH ||
    path.join(studioRoot, 'data', 'studio-config.json');

  let currentConfig = createDefaultConfig();

  function persist(configToWrite) {
    const dir = path.dirname(configPath);
    fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${configPath}.${process.pid}.tmp`;
    fs.writeFileSync(tempPath, `${JSON.stringify(configToWrite, null, 2)}\n`, 'utf8');
    fs.renameSync(tempPath, configPath);
  }

  function load() {
    try {
      if (!fs.existsSync(configPath)) {
        currentConfig = createDefaultConfig();
        persist(currentConfig);
        return deepClone(currentConfig);
      }

      const raw = fs.readFileSync(configPath, 'utf8');
      if (!raw.trim()) {
        currentConfig = createDefaultConfig();
        persist(currentConfig);
        return deepClone(currentConfig);
      }

      const parsed = JSON.parse(raw);
      currentConfig = mergeConfig(createDefaultConfig(), parsed);
      return deepClone(currentConfig);
    } catch (error) {
      console.warn(`[store] 读取配置失败，已回退默认配置 (${configPath}): ${error.message}`);
      currentConfig = createDefaultConfig();
      return deepClone(currentConfig);
    }
  }

  // 初始化时加载一次
  load();

  function getConfig() {
    return deepClone(currentConfig);
  }

  function update(patch = {}) {
    const nextConfig = mergeConfig(currentConfig, patch);
    persist(nextConfig);
    currentConfig = nextConfig;
    return deepClone(currentConfig);
  }

  function reset() {
    const fresh = createDefaultConfig();
    persist(fresh);
    currentConfig = fresh;
    return deepClone(currentConfig);
  }

  return {
    configPath,
    load,
    getConfig,
    get: getConfig,
    update,
    setConfig: update,
    reset
  };
}
