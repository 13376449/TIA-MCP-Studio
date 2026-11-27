/**
 * AI 客户端配置预览与安全同步器
 * 支持 antigravity / claude / cursor / vscode 四种模板，写入前自动备份并支持 dryRun
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_ACCESS_MODE,
  ERROR_CODES,
  SUPPORTED_CLIENTS,
} from '../shared/contracts.js';

/**
 * 获取各 AI 客户端的默认配置文件路径
 * @param {string} client
 * @returns {string}
 */
export function getDefaultClientConfigPath(client) {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');

  switch (client) {
    case 'antigravity':
      return path.join(home, '.gemini', 'config', 'mcp_config.json');
    case 'claude':
      return path.join(appData, 'Claude', 'claude_desktop_config.json');
    case 'cursor':
      return path.join(home, '.cursor', 'mcp.json');
    case 'vscode':
      return path.join(home, '.vscode', 'mcp.json');
    default:
      throw new Error(`不支持的客户端类型 '${client}'，可选项：${SUPPORTED_CLIENTS.join(', ')}`);
  }
}

/**
 * 构建统一 MCP Stdio 服务端配置片段
 * @param {object} options
 * @param {string} options.client
 * @param {string} options.studioRoot
 * @param {string} [options.accessMode=DEFAULT_ACCESS_MODE]
 * @param {string} [options.serverName='tia-mcp-studio']
 * @returns {object}
 */
export function buildClientServerEntry({
  client,
  studioRoot,
  accessMode = DEFAULT_ACCESS_MODE,
  serverName = 'tia-mcp-studio',
}) {
  const entryScript = path.resolve(studioRoot, 'src', 'gateway', 'mcpStdioServer.js');
  const baseEntry = {
    command: 'node',
    args: [entryScript, '--access-mode', accessMode],
    env: {
      TIA_MCP_ACCESS_MODE: accessMode,
      TIA_MCP_STUDIO_ROOT: path.resolve(studioRoot),
    },
  };

  if (client === 'vscode') {
    return {
      containerKey: 'servers',
      serverName,
      entry: {
        type: 'stdio',
        ...baseEntry,
      },
    };
  }

  return {
    containerKey: 'mcpServers',
    serverName,
    entry: baseEntry,
  };
}

/**
 * 预览客户端配置合并结果（不修改磁盘）
 * @param {object} options
 * @param {string} options.client
 * @param {string} [options.targetPath]
 * @param {string} [options.accessMode=DEFAULT_ACCESS_MODE]
 * @param {string} options.studioRoot
 * @param {string} [options.serverName='tia-mcp-studio']
 * @returns {{
 *   client: string,
 *   targetPath: string,
 *   exists: boolean,
 *   serverName: string,
 *   currentConfig: object | null,
 *   nextConfig: object,
 *   formattedJson: string,
 *   summary: string
 * }}
 */
export function previewClientConfig({
  client,
  targetPath,
  accessMode = DEFAULT_ACCESS_MODE,
  studioRoot,
  serverName = 'tia-mcp-studio',
}) {
  if (!SUPPORTED_CLIENTS.includes(client)) {
    const err = new Error(`不支持的客户端类型 '${client}'，可选项：${SUPPORTED_CLIENTS.join(', ')}`);
    err.code = ERROR_CODES.CLIENT_SYNC_ERROR;
    throw err;
  }

  const resolvedPath = targetPath ? path.resolve(targetPath) : getDefaultClientConfigPath(client);
  const exists = fs.existsSync(resolvedPath);
  let currentConfig = null;

  if (exists) {
    const raw = fs.readFileSync(resolvedPath, 'utf8');
    if (raw.trim()) {
      try {
        currentConfig = JSON.parse(raw);
      } catch (parseErr) {
        const err = new Error(`目标配置文件 '${resolvedPath}' 不是合法的 JSON：${parseErr.message}`);
        err.code = ERROR_CODES.CLIENT_SYNC_ERROR;
        throw err;
      }
    } else {
      currentConfig = {};
    }
  }

  const { containerKey, entry } = buildClientServerEntry({
    client,
    studioRoot,
    accessMode,
    serverName,
  });

  const baseConfig = currentConfig && typeof currentConfig === 'object' ? structuredClone(currentConfig) : {};
  const existingServers =
    baseConfig[containerKey] && typeof baseConfig[containerKey] === 'object'
      ? baseConfig[containerKey]
      : {};

  const isUpdate = Object.prototype.hasOwnProperty.call(existingServers, serverName);
  baseConfig[containerKey] = {
    ...existingServers,
    [serverName]: entry,
  };

  const formattedJson = `${JSON.stringify(baseConfig, null, 2)}\n`;
  const summary = exists
    ? isUpdate
      ? `将在现有 ${client} 配置中更新 '${serverName}'（安全模式：${accessMode}），写入前自动创建备份。`
      : `将在现有 ${client} 配置中新增 '${serverName}'（安全模式：${accessMode}），保留其余配置项并创建备份。`
    : `将新建 ${client} 配置文件并写入 '${serverName}'（安全模式：${accessMode}）。`;

  return {
    client,
    targetPath: resolvedPath,
    exists,
    serverName,
    currentConfig,
    nextConfig: baseConfig,
    formattedJson,
    summary,
  };
}

/**
 * 安全同步客户端配置（支持 dryRun，覆盖前生成时间戳备份）
 * @param {object} options
 * @param {string} options.client
 * @param {string} [options.targetPath]
 * @param {boolean} [options.dryRun=false]
 * @param {string} [options.accessMode=DEFAULT_ACCESS_MODE]
 * @param {string} options.studioRoot
 * @param {string} [options.serverName='tia-mcp-studio']
 * @returns {{
 *   ok: boolean,
 *   client: string,
 *   targetPath: string,
 *   dryRun: boolean,
 *   written: boolean,
 *   backupPath: string | null,
 *   config: object,
 *   summary: string
 * }}
 */
export function syncClientConfig({
  client,
  targetPath,
  dryRun = false,
  accessMode = DEFAULT_ACCESS_MODE,
  studioRoot,
  serverName = 'tia-mcp-studio',
}) {
  const preview = previewClientConfig({
    client,
    targetPath,
    accessMode,
    studioRoot,
    serverName,
  });

  if (dryRun) {
    return {
      ok: true,
      client: preview.client,
      targetPath: preview.targetPath,
      dryRun: true,
      written: false,
      backupPath: null,
      config: preview.nextConfig,
      summary: `[Dry-Run] 校验通过：${preview.summary}`,
    };
  }

  fs.mkdirSync(path.dirname(preview.targetPath), { recursive: true });

  let backupPath = null;
  if (preview.exists) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    backupPath = `${preview.targetPath}.bak.${stamp}`;
    fs.copyFileSync(preview.targetPath, backupPath);
  }

  fs.writeFileSync(preview.targetPath, preview.formattedJson, 'utf8');

  return {
    ok: true,
    client: preview.client,
    targetPath: preview.targetPath,
    dryRun: false,
    written: true,
    backupPath,
    config: preview.nextConfig,
    summary: backupPath
      ? `已同步 ${preview.client} 配置并生成备份：${backupPath}`
      : `已生成并同步 ${preview.client} 配置文件：${preview.targetPath}`,
  };
}
