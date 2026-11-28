import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiRouter, sendJson } from './apiRouter.js';
import { createConfigStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STUDIO_ROOT = path.resolve(__dirname, '../..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

/**
 * 尝试动态加载默认探测、桥接与网关模块（若调用方未显式注入）
 */
async function resolveDefaultDependencies({ studioRoot, resourceRoot, dataDir, configStore }) {
  let detector = null;
  let bridge = null;
  let analyzeBlockSource = null;
  let gatewayController = null;
  let preflightScl = null;
  let preflightSource = null;
  let searchTools = null;
  let convertTableData = null;
  let agentService = null;

  try {
    detector = await import('../detector/index.js');
  } catch (err) {
    console.warn(`[httpServer] 未加载默认 detector 模块: ${err.message}`);
  }

  try {
    const bridgeMod = await import('../bridge/index.js');
    analyzeBlockSource = bridgeMod.analyzeBlockSource || null;
    if (typeof bridgeMod.createUniversalBridge === 'function') {
      bridge = bridgeMod.createUniversalBridge({ studioRoot, resourceRoot });
    }
  } catch (err) {
    console.warn(`[httpServer] 未加载默认 bridge 模块: ${err.message}`);
  }

  try {
    const gatewayMod = await import('../gateway/index.js');
    preflightScl = gatewayMod.preflightScl || null;
    preflightSource = gatewayMod.preflightSource || null;
    searchTools =
      typeof gatewayMod.searchTools === 'function'
        ? (opts = {}) => gatewayMod.searchTools({ studioRoot, resourceRoot, ...opts })
        : null;
    convertTableData = gatewayMod.convertTableData || null;
    if (typeof gatewayMod.createGatewayController === 'function') {
      gatewayController = gatewayMod.createGatewayController({
        detector,
        bridge,
        configStore,
        studioRoot,
        resourceRoot,
        dataDir
      });
    }
  } catch (err) {
    console.warn(`[httpServer] 未加载默认 gateway 模块: ${err.message}`);
  }

  try {
    const agentMod = await import('../agent/index.js');
    if (typeof agentMod.createAgentService === 'function') {
      agentService = agentMod.createAgentService({
        dataDir: path.join(dataDir, 'agent'),
        detector,
        bridge,
        gatewayController,
        analyzeBlockSource,
        preflightSource,
        searchTools
      });
    }
  } catch (err) {
    console.warn(`[httpServer] 未加载默认 agent 模块: ${err.message}`);
  }

  return {
    detector,
    bridge,
    analyzeBlockSource,
    gatewayController,
    preflightScl,
    preflightSource,
    searchTools,
    convertTableData,
    agentService
  };
}

/**
 * 托管 src/ui/ 静态文件，防止路径穿越
 */
function serveStaticFile(req, res, urlObj, uiRoot) {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: '静态资源仅支持 GET/HEAD 请求' });
    return;
  }

  let relativePath = decodeURIComponent(urlObj.pathname);
  if (relativePath === '/' || relativePath === '') {
    relativePath = '/index.html';
  }

  const normalized = path.normalize(relativePath).replace(/^([/\\])+/, '');
  const resolvedRoot = path.resolve(uiRoot);
  const targetPath = path.resolve(resolvedRoot, normalized);

  if (
    targetPath !== resolvedRoot &&
    !targetPath.startsWith(`${resolvedRoot}${path.sep}`)
  ) {
    sendJson(res, 403, { ok: false, error: '禁止访问工作目录之外的文件' });
    return;
  }

  if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
    sendJson(res, 404, {
      ok: false,
      error: `静态资源不存在: ${relativePath}`
    });
    return;
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(targetPath);

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache'
  });

  if (method === 'HEAD') {
    res.end();
    return;
  }

  fs.createReadStream(targetPath).pipe(res);
}

/**
 * 创建 TIA MCP Studio 控制面 HTTP 服务器
 * @param {object} [options]
 * @param {string} [options.studioRoot] 项目根目录
 * @param {string} [options.uiRoot] 前端静态资源目录（默认 <studioRoot>/src/ui）
 * @param {object} [options.configStore] 配置持久化存储
 * @param {object} [options.detector] 博途探测与路由引擎（支持单测 mock 注入）
 * @param {object} [options.gatewayController] MCP 网关控制器（支持单测 mock 注入）
 * @param {Function} [options.preflightScl] SCL 预检函数
 * @param {string} [options.host] 监听地址（默认 127.0.0.1）
 * @param {number} [options.port] 监听端口（默认 0 随机端口）
 */
export async function createHttpServer(options = {}) {
  const studioRoot = options.studioRoot || DEFAULT_STUDIO_ROOT;
  let resourceRoot = options.resourceRoot || process.resourcesPath || studioRoot;
  let dataDir = options.dataDir || path.join(studioRoot, 'data');

  try {
    const runtimePathsMod = await import('../shared/runtimePaths.js');
    if (typeof runtimePathsMod.resolveStudioPaths === 'function') {
      const resolved = runtimePathsMod.resolveStudioPaths({ studioRoot, resourceRoot, dataDir });
      resourceRoot = resolved.resourceRoot || resourceRoot;
      dataDir = resolved.dataDir || dataDir;
    }
  } catch {
    // 若 runtimePaths.js 尚未存在则保持默认路径
  }

  const uiRoot = options.uiRoot || path.join(studioRoot, 'src', 'ui');
  const host = options.host || '127.0.0.1';
  const port = options.port ?? 0;

  const configStore =
    options.configStore ||
    createConfigStore({
      configPath: options.dataDir ? path.join(dataDir, 'studio-config.json') : undefined,
      studioRoot
    });

  let detector = options.detector;
  let bridge = options.bridge;
  let analyzeBlockSource = options.analyzeBlockSource;
  let gatewayController = options.gatewayController;
  let preflightScl = options.preflightScl;
  let preflightSource = options.preflightSource;
  let searchTools = options.searchTools;
  let convertTableData = options.convertTableData;
  let agentService = options.agentService;

  if (!detector || !gatewayController || !bridge || !agentService) {
    const defaults = await resolveDefaultDependencies({
      studioRoot,
      resourceRoot,
      dataDir,
      configStore
    });
    detector = detector || defaults.detector;
    bridge = bridge || defaults.bridge;
    analyzeBlockSource = analyzeBlockSource || defaults.analyzeBlockSource;
    gatewayController = gatewayController || defaults.gatewayController;
    preflightScl = preflightScl || defaults.preflightScl;
    preflightSource = preflightSource || defaults.preflightSource;
    searchTools = searchTools || defaults.searchTools;
    convertTableData = convertTableData || defaults.convertTableData;
    agentService = agentService || defaults.agentService;
  }

  const router = createApiRouter({
    studioRoot,
    resourceRoot,
    dataDir,
    detector,
    bridge,
    analyzeBlockSource,
    gatewayController,
    configStore,
    preflightScl,
    preflightSource,
    searchTools,
    convertTableData,
    agentService
  });

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
      const handled = await router.handle(req, res, urlObj);
      if (!handled) {
        serveStaticFile(req, res, urlObj, uiRoot);
      }
    } catch (error) {
      sendJson(res, 500, {
        ok: false,
        error: error?.message || '请求处理异常'
      });
    }
  });

  let addressInfo = null;

  async function start() {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => {
        server.removeListener('error', reject);
        addressInfo = server.address();
        resolve(addressInfo);
      });
    });
    return {
      host: addressInfo.address,
      port: addressInfo.port,
      url: getUrl()
    };
  }

  async function stop() {
    router.closeAllStreams();
    await bridge?.closeSession?.();
    if (gatewayController && typeof gatewayController.stopWorker === 'function') {
      try {
        await gatewayController.stopWorker({ reason: 'server-shutdown' });
      } catch {
        // 忽略关闭阶段 worker 停止异常
      }
    }
    if (!server.listening) {
      return;
    }
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }

  function getAddress() {
    return server.address() || addressInfo;
  }

  function getUrl() {
    const addr = getAddress();
    if (!addr) {
      return null;
    }
    const hostname = addr.address === '::' ? '127.0.0.1' : addr.address;
    return `http://${hostname}:${addr.port}`;
  }

  return {
    server,
    router,
    configStore,
    detector,
    gatewayController,
    start,
    stop,
    getAddress,
    getUrl
  };
}
