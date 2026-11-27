import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STUDIO_ROOT = path.resolve(__dirname, '..', '..');

/**
 * 解析 TIA MCP Studio 在开发态与 Electron 打包态下的统一资源与数据目录路径
 * @param {object} [options]
 * @param {string} [options.studioRoot] 开发态项目根目录
 * @param {string} [options.resourceRoot] 显式指定的资源根目录（默认自动检测 process.resourcesPath）
 * @param {string} [options.dataDir] 持久化数据目录（如 Electron app.getPath('userData')）
 * @param {{ existsSync?: Function }} [options.fsOps] 文件系统操作（用于单测注入）
 * @returns {{
 *   studioRoot: string,
 *   resourceRoot: string,
 *   dataDir: string,
 *   v21RuntimeExe: string,
 *   bridgeRunnerPs1: string,
 *   manifestDir: string,
 *   templatesDir: string,
 *   isPackaged: boolean
 * }}
 */
export function resolveStudioPaths(options = {}) {
  const fsOps = options.fsOps || fs;
  const studioRoot = path.resolve(options.studioRoot || DEFAULT_STUDIO_ROOT);
  const candidateResourceRoot = options.resourceRoot
    ? path.resolve(options.resourceRoot)
    : (process.resourcesPath ? path.resolve(process.resourcesPath) : '');

  const packagedRuntimeCheck = candidateResourceRoot
    ? fsOps.existsSync(path.join(candidateResourceRoot, 'runtime', 'v21'))
    : false;
  const packagedBridgeCheck = candidateResourceRoot
    ? fsOps.existsSync(path.join(candidateResourceRoot, 'bridge', 'openness-runner.ps1'))
    : false;

  const isPackaged = Boolean(candidateResourceRoot && (packagedRuntimeCheck || packagedBridgeCheck));
  const resourceRoot = isPackaged ? candidateResourceRoot : studioRoot;
  const dataDir = options.dataDir
    ? path.resolve(options.dataDir)
    : path.join(studioRoot, 'data');

  const v21RuntimeExe = isPackaged
    ? path.join(resourceRoot, 'runtime', 'v21', 'TiaMcpServer.exe')
    : path.join(studioRoot, 'upstream', 'TIA_Portal_Openness_MCP', 'runtime', 'v21', 'TiaMcpServer.exe');

  const bridgeRunnerPs1 = isPackaged
    ? path.join(resourceRoot, 'bridge', 'openness-runner.ps1')
    : path.join(studioRoot, 'src', 'bridge', 'openness-runner.ps1');

  const manifestDir = isPackaged
    ? path.join(resourceRoot, 'manifest')
    : path.join(studioRoot, 'upstream', 'TIA_Portal_Openness_MCP', 'manifest');

  const templatesDir = isPackaged
    ? path.join(resourceRoot, 'templates')
    : path.join(studioRoot, 'upstream', 'TIA_Portal_Openness_MCP', 'templates');

  return {
    studioRoot,
    resourceRoot,
    dataDir,
    v21RuntimeExe,
    bridgeRunnerPs1,
    manifestDir,
    templatesDir,
    isPackaged
  };
}
