import fs from 'node:fs';
import path from 'node:path';
import { VALID_ACCESS_MODES } from './store.js';

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2MB

/**
 * 发送 JSON 响应
 */
export function sendJson(res, statusCode, payload) {
  if (res.writableEnded) {
    return;
  }
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

/**
 * 读取并解析 JSON 请求体
 */
export async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error('请求体过大（超过 2MB 限制）');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('请求体不是合法的 JSON 格式');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * 内置兜底 SCL 预检（当外部 gateway 未注入 preflightScl 时使用）
 */
function fallbackPreflightScl({ content = '', filePath = '', hasBom = false } = {}) {
  const text = String(content);
  const lines = text.split(/\r?\n/);
  const errors = [];
  const warnings = [];
  const hasNonAscii = /[^\x00-\x7F]/.test(text);

  if (hasNonAscii && !hasBom && !text.startsWith('\uFEFF')) {
    errors.push({
      line: 1,
      code: 'SCL_NON_ASCII_NO_BOM',
      message: '检测到非 ASCII 字符（如中文注释/字符串）但缺少 UTF-8 BOM，博途导入可能出现乱码'
    });
  }

  lines.forEach((lineText, idx) => {
    if (/\b(?:FUNCTION_BLOCK|FUNCTION|ORGANIZATION_BLOCK|DATA_BLOCK)\b/i.test(lineText)) {
      const endTag = lineText.match(/\b(FUNCTION_BLOCK|FUNCTION|ORGANIZATION_BLOCK|DATA_BLOCK)\b/i)?.[1]?.toUpperCase();
      if (endTag && !new RegExp(`\\bEND_${endTag}\\b`, 'i').test(text)) {
        errors.push({
          line: idx + 1,
          code: 'SCL_UNCLOSED_BLOCK',
          message: `块 ${endTag} 缺少对应的 END_${endTag}`
        });
      }
    }
  });

  return {
    ok: errors.length === 0,
    filePath,
    errors,
    warnings,
    stats: {
      lineCount: lines.length,
      charCount: text.length,
      hasNonAscii,
      hasBom: Boolean(hasBom || text.startsWith('\uFEFF'))
    }
  };
}

/**
 * 创建控制面 REST + SSE API 路由器
 * @param {object} deps
 * @param {object} deps.detector 博途探测与路由引擎
 * @param {object} deps.gatewayController MCP 网关控制器（EventEmitter）
 * @param {object} deps.configStore 配置持久化实例
 * @param {Function} [deps.preflightScl] SCL 预检函数
 * @param {number} [deps.startedAt] 服务启动时间戳
 */
export function createApiRouter(deps = {}) {
  const {
    studioRoot = process.cwd(),
    resourceRoot = studioRoot,
    detector,
    bridge,
    analyzeBlockSource,
    gatewayController,
    configStore,
    preflightScl,
    preflightSource,
    searchTools,
    convertTableData,
    agentService,
    startedAt = Date.now()
  } = deps;

  const activeSseClients = new Set();

  function formatSse(event, data) {
    return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  }

  function closeAllStreams() {
    for (const client of activeSseClients) {
      client.close();
    }
    activeSseClients.clear();
  }

  function handleLogsStream(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    const writeEvent = (event, data) => {
      if (!res.writableEnded) {
        res.write(formatSse(event, data));
      }
    };

    writeEvent('connected', {
      ok: true,
      message: '已连接 TIA MCP Studio 实时日志流',
      timestamp: new Date().toISOString()
    });

    // 推送已有历史日志
    if (gatewayController && typeof gatewayController.getLogs === 'function') {
      try {
        const logs = gatewayController.getLogs();
        if (Array.isArray(logs)) {
          for (const entry of logs) {
            writeEvent('log', entry);
          }
        }
      } catch (err) {
        writeEvent('log', {
          level: 'warn',
          source: 'server',
          message: `读取历史日志失败: ${err.message}`,
          timestamp: new Date().toISOString()
        });
      }
    }

    const onLog = (entry) => writeEvent('log', entry);
    const onStatus = (status) => writeEvent('status', status);

    if (gatewayController && typeof gatewayController.on === 'function') {
      gatewayController.on('log', onLog);
      gatewayController.on('status', onStatus);
    }

    const heartbeatTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': heartbeat\n\n');
      }
    }, 15000);
    if (typeof heartbeatTimer.unref === 'function') {
      heartbeatTimer.unref();
    }

    const closeClient = () => {
      clearInterval(heartbeatTimer);
      if (gatewayController && typeof gatewayController.off === 'function') {
        gatewayController.off('log', onLog);
        gatewayController.off('status', onStatus);
      } else if (gatewayController && typeof gatewayController.removeListener === 'function') {
        gatewayController.removeListener('log', onLog);
        gatewayController.removeListener('status', onStatus);
      }
      activeSseClients.delete(clientRecord);
      if (!res.writableEnded) {
        res.end();
      }
    };

    const clientRecord = { close: closeClient };
    activeSseClients.add(clientRecord);

    req.on('close', closeClient);
    req.on('error', closeClient);
  }

  /**
   * 处理 /api/* 请求；若非 API 路径返回 false 交由静态资源处理器处理
   */
  async function handle(req, res, urlObj) {
    const pathname = urlObj.pathname;
    if (!pathname.startsWith('/api/')) {
      return false;
    }

    const method = (req.method || 'GET').toUpperCase();

    try {
      // 1. 健康检查
      if (method === 'GET' && pathname === '/api/health') {
        const cfg = configStore?.getConfig ? configStore.getConfig() : null;
        sendJson(res, 200, {
          ok: true,
          service: 'tia-mcp-studio',
          version: '0.1.0',
          uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
          accessMode: cfg?.accessMode || 'read-only',
          timestamp: new Date().toISOString()
        });
        return true;
      }

      // 2. 实时日志 SSE 流
      if (method === 'GET' && pathname === '/api/logs/stream') {
        handleLogsStream(req, res);
        return true;
      }

      // 3. 本机博途与 Openness 环境扫描
      if (method === 'GET' && pathname === '/api/environment') {
        if (!detector || typeof detector.scanEnvironment !== 'function') {
          throw createHttpError(503, '环境探测引擎未就绪');
        }
        const env = await detector.scanEnvironment();
        sendJson(res, 200, env);
        return true;
      }

      // 4. 一键环境体检 Doctor
      if (method === 'POST' && pathname === '/api/doctor') {
        if (!detector || typeof detector.runDoctor !== 'function') {
          throw createHttpError(503, '环境体检引擎未就绪');
        }
        const body = await readJsonBody(req);
        const slotsConfig = body.slotsConfig || configStore?.getConfig?.().slots;
        const report = await detector.runDoctor(slotsConfig);
        sendJson(res, 200, report);
        return true;
      }

      // 5. 多版本路由试算
      if (method === 'POST' && pathname === '/api/route/resolve') {
        if (!detector || typeof detector.resolveVersionRoute !== 'function') {
          throw createHttpError(503, '版本路由引擎未就绪');
        }
        const body = await readJsonBody(req);
        const cfg = configStore?.getConfig?.() || {};
        const route = await detector.resolveVersionRoute({
          projectPath: body.projectPath,
          preferredVersion: body.preferredVersion ?? cfg.preferredVersion,
          slotsConfig: body.slotsConfig || cfg.slots,
          runningProcesses: body.runningProcesses
        });
        sendJson(res, 200, route);
        return true;
      }

      // 6. 获取网关状态
      if (method === 'GET' && pathname === '/api/gateway/status') {
        if (!gatewayController || typeof gatewayController.getStatus !== 'function') {
          throw createHttpError(503, 'MCP 网关控制器未就绪');
        }
        const status = await gatewayController.getStatus();
        sendJson(res, 200, status);
        return true;
      }

      // 7. 更新网关与槽位配置
      if (method === 'PUT' && pathname === '/api/gateway/config') {
        const body = await readJsonBody(req);
        if (body.accessMode !== undefined && !VALID_ACCESS_MODES.includes(body.accessMode)) {
          throw createHttpError(
            400,
            `无效的 accessMode: "${body.accessMode}"，仅允许: ${VALID_ACCESS_MODES.join(', ')}`
          );
        }

        let persisted = null;
        if (configStore && typeof configStore.update === 'function') {
          persisted = configStore.update(body);
        }

        let gatewayResult = null;
        if (gatewayController && typeof gatewayController.setConfig === 'function') {
          gatewayResult = await gatewayController.setConfig(body);
        }

        sendJson(res, 200, {
          ok: true,
          config: persisted || gatewayResult?.config || body,
          gateway: gatewayResult
        });
        return true;
      }

      // 8. Worker 生命周期控制
      if (method === 'POST' && pathname === '/api/worker/start') {
        if (!gatewayController || typeof gatewayController.startWorker !== 'function') {
          throw createHttpError(503, 'Worker 控制器未就绪');
        }
        const body = await readJsonBody(req);
        const result = await gatewayController.startWorker(body);
        sendJson(res, 200, result);
        return true;
      }

      if (method === 'POST' && pathname === '/api/worker/stop') {
        if (!gatewayController || typeof gatewayController.stopWorker !== 'function') {
          throw createHttpError(503, 'Worker 控制器未就绪');
        }
        const body = await readJsonBody(req);
        const result = await gatewayController.stopWorker(body);
        sendJson(res, 200, result);
        return true;
      }

      if (method === 'POST' && pathname === '/api/worker/restart') {
        if (!gatewayController || typeof gatewayController.restartWorker !== 'function') {
          throw createHttpError(503, 'Worker 控制器未就绪');
        }
        const body = await readJsonBody(req);
        const result = await gatewayController.restartWorker(body);
        sendJson(res, 200, result);
        return true;
      }

      // 9. MCP 工具快捷调用
      if (method === 'POST' && pathname === '/api/tools/invoke') {
        if (!gatewayController || typeof gatewayController.invokeTool !== 'function') {
          throw createHttpError(503, 'MCP 网关控制器未就绪');
        }
        const body = await readJsonBody(req);
        const toolName = body.toolName || body.name;
        if (!toolName || typeof toolName !== 'string') {
          throw createHttpError(400, '缺少必填参数 toolName');
        }
        const args = body.args ?? body.arguments ?? {};
        const result = await gatewayController.invokeTool({
          toolName,
          args,
          projectPath: body.projectPath
        });
        sendJson(res, 200, result);
        return true;
      }

      // 10. SCL 预检
      if (method === 'POST' && pathname === '/api/tools/preflight-scl') {
        const body = await readJsonBody(req);
        if (typeof body.content !== 'string') {
          throw createHttpError(400, '缺少必填字符串参数 content');
        }
        const runPreflight =
          preflightScl ||
          gatewayController?.preflightScl ||
          fallbackPreflightScl;
        const result = await runPreflight({
          content: body.content,
          filePath: body.filePath,
          hasBom: body.hasBom
        });
        sendJson(res, 200, result);
        return true;
      }

      // 11. 高危操作人工审批：批准 / 拒绝
      const approveMatch = pathname.match(/^\/api\/approvals\/([^/]+)\/approve$/);
      if (method === 'POST' && approveMatch) {
        if (!gatewayController || typeof gatewayController.approveRequest !== 'function') {
          throw createHttpError(503, '审批控制器未就绪');
        }
        const id = decodeURIComponent(approveMatch[1]);
        const body = await readJsonBody(req);
        const result = await gatewayController.approveRequest(id, body);
        sendJson(res, 200, result);
        return true;
      }

      const rejectMatch = pathname.match(/^\/api\/approvals\/([^/]+)\/reject$/);
      if (method === 'POST' && rejectMatch) {
        if (!gatewayController || typeof gatewayController.rejectRequest !== 'function') {
          throw createHttpError(503, '审批控制器未就绪');
        }
        const id = decodeURIComponent(rejectMatch[1]);
        const body = await readJsonBody(req);
        const result = await gatewayController.rejectRequest(id, body);
        sendJson(res, 200, result);
        return true;
      }

      // 12. 客户端配置预览
      if (method === 'GET' && pathname === '/api/clients/preview') {
        if (!gatewayController || typeof gatewayController.previewClientConfig !== 'function') {
          throw createHttpError(503, '客户端配置预览服务未就绪');
        }
        const client = urlObj.searchParams.get('client') || 'antigravity';
        const result = await gatewayController.previewClientConfig({ client });
        sendJson(res, 200, result);
        return true;
      }

      // 13. 客户端配置同步
      if (method === 'POST' && pathname === '/api/clients/sync') {
        if (!gatewayController || typeof gatewayController.syncClientConfig !== 'function') {
          throw createHttpError(503, '客户端配置同步服务未就绪');
        }
        const body = await readJsonBody(req);
        if (!body.client) {
          throw createHttpError(400, '缺少必填参数 client');
        }
        const result = await gatewayController.syncClientConfig(body);
        sendJson(res, 200, result);
        return true;
      }

      // 14. 全版本能力矩阵
      if (method === 'GET' && pathname === '/api/capabilities') {
        if (detector && typeof detector.getCapabilityMatrix === 'function') {
          const envScan =
            typeof detector.scanEnvironment === 'function'
              ? await detector.scanEnvironment()
              : null;
          const matrix = await detector.getCapabilityMatrix(envScan);
          sendJson(res, 200, matrix);
          return true;
        }
        throw createHttpError(503, '能力矩阵服务未就绪');
      }

      // 15. 工具全景目录搜索（默认按版本隔离；传 all=true 可查看全版本目录）
      if (method === 'GET' && pathname === '/api/catalog') {
        const query = urlObj.searchParams.get('q') ?? urlObj.searchParams.get('query') ?? '';
        const category = urlObj.searchParams.get('category') || '';
        const version = urlObj.searchParams.get('version') || '';
        const riskLevel = urlObj.searchParams.get('riskLevel') || '';
        const limitParam = urlObj.searchParams.get('limit');
        const limit = limitParam ? Number(limitParam) : undefined;
        const includeAllVersions = urlObj.searchParams.get('all') === 'true';
        const searchFn = gatewayController?.searchTools || searchTools;
        if (typeof searchFn !== 'function') {
          throw createHttpError(503, '工具目录搜索服务未就绪');
        }
        const result = await searchFn({
          studioRoot,
          resourceRoot,
          query,
          category,
          version,
          riskLevel,
          limit,
          includeAllVersions,
        });
        sendJson(res, 200, result);
        return true;
      }

      // 16. 块源码结构与逻辑解析（SimaticML XML / S7DCL / SCL）
      if (method === 'POST' && pathname === '/api/analyze/block') {
        const body = await readJsonBody(req);
        if (typeof body.content !== 'string') {
          throw createHttpError(400, '缺少必填字符串参数 content');
        }
        const analyzeFn =
          analyzeBlockSource ||
          bridge?.analyzeBlockSource ||
          gatewayController?.analyzeBlockSource;
        if (typeof analyzeFn !== 'function') {
          throw createHttpError(503, '块源码解析引擎未就绪');
        }
        const result = await analyzeFn({
          content: body.content,
          format: body.format || 'auto',
          fileName: body.fileName
        });
        sendJson(res, 200, result);
        return true;
      }

      // 17. 多格式预检（SCL / S7DCL / XML + 自动修复）
      if (method === 'POST' && pathname === '/api/tools/preflight') {
        const body = await readJsonBody(req);
        if (typeof body.content !== 'string') {
          throw createHttpError(400, '缺少必填字符串参数 content');
        }
        const runPreflightSource =
          preflightSource ||
          gatewayController?.preflightSource ||
          preflightScl ||
          gatewayController?.preflightScl ||
          fallbackPreflightScl;
        const result = await runPreflightSource({
          content: body.content,
          format: body.format || 'scl',
          filePath: body.filePath,
          hasBom: body.hasBom,
          autoFix: Boolean(body.autoFix)
        });
        sendJson(res, 200, result);
        return true;
      }

      // 18. 变量与报警表 CSV <-> JSON 转换
      if (method === 'POST' && pathname === '/api/tables/convert') {
        const body = await readJsonBody(req);
        if (!body.direction || body.data === undefined) {
          throw createHttpError(400, '缺少必填参数 direction 或 data');
        }
        const convertFn = convertTableData || gatewayController?.convertTableData;
        if (typeof convertFn !== 'function') {
          throw createHttpError(503, '表格数据转换服务未就绪');
        }
        const result = await convertFn({
          direction: body.direction,
          kind: body.kind || 'tags',
          data: body.data
        });
        sendJson(res, 200, result);
        return true;
      }

      // 19. 操作快照与回滚
      if (method === 'GET' && pathname === '/api/snapshots') {
        if (!gatewayController || typeof gatewayController.listSnapshots !== 'function') {
          throw createHttpError(503, '快照管理服务未就绪');
        }
        const result = await gatewayController.listSnapshots();
        sendJson(res, 200, Array.isArray(result) ? { ok: true, items: result } : result);
        return true;
      }

      if (method === 'POST' && pathname === '/api/snapshots') {
        if (!gatewayController || typeof gatewayController.createSnapshot !== 'function') {
          throw createHttpError(503, '快照管理服务未就绪');
        }
        const body = await readJsonBody(req);
        const result = await gatewayController.createSnapshot(body);
        sendJson(res, 200, result);
        return true;
      }

      const restoreMatch = pathname.match(/^\/api\/snapshots\/([^/]+)\/restore$/);
      if (method === 'POST' && restoreMatch) {
        if (!gatewayController || typeof gatewayController.restoreSnapshot !== 'function') {
          throw createHttpError(503, '快照管理服务未就绪');
        }
        const snapshotId = decodeURIComponent(restoreMatch[1]);
        const body = await readJsonBody(req);
        const result = await gatewayController.restoreSnapshot(snapshotId, {
          dryRun: Boolean(body.dryRun)
        });
        sendJson(res, 200, result);
        return true;
      }

      // 20. 审计轨迹与报告导出
      if (method === 'GET' && pathname === '/api/audit') {
        if (!gatewayController || typeof gatewayController.getAuditTrail !== 'function') {
          throw createHttpError(503, '审计日志服务未就绪');
        }
        const limitParam = urlObj.searchParams.get('limit');
        const limit = limitParam ? Number.parseInt(limitParam, 10) : undefined;
        const level = urlObj.searchParams.get('level') || undefined;
        const mode = urlObj.searchParams.get('mode') || undefined;
        const toolName = urlObj.searchParams.get('toolName') || undefined;
        const result = await gatewayController.getAuditTrail({ limit, level, mode, toolName });
        sendJson(res, 200, Array.isArray(result) ? { ok: true, items: result } : result);
        return true;
      }

      if (method === 'GET' && pathname === '/api/audit/export') {
        if (!gatewayController || typeof gatewayController.exportAuditReport !== 'function') {
          throw createHttpError(503, '审计报告导出服务未就绪');
        }
        const format = urlObj.searchParams.get('format') === 'markdown' ? 'markdown' : 'json';
        const result = await gatewayController.exportAuditReport(format);
        if (typeof result === 'string') {
          sendJson(res, 200, { ok: true, format, content: result });
        } else {
          sendJson(res, 200, result);
        }
        return true;
      }

      // 21. 工程脚手架蓝图列表
      if (method === 'GET' && pathname === '/api/templates') {
        if (!gatewayController || typeof gatewayController.listBlueprintTemplates !== 'function') {
          throw createHttpError(503, '工程蓝图模板服务未就绪');
        }
        const result = await gatewayController.listBlueprintTemplates({ studioRoot, resourceRoot });
        sendJson(res, 200, Array.isArray(result) ? { ok: true, items: result } : result);
        return true;
      }

      // 22. 无界面预热实例控制
      if (method === 'GET' && pathname === '/api/prewarm/status') {
        if (!gatewayController || typeof gatewayController.getPrewarmStatus !== 'function') {
          throw createHttpError(503, '预热管理服务未就绪');
        }
        const result = await gatewayController.getPrewarmStatus();
        sendJson(res, 200, result);
        return true;
      }

      if (method === 'POST' && pathname === '/api/prewarm/start') {
        if (!gatewayController || typeof gatewayController.startPrewarm !== 'function') {
          throw createHttpError(503, '预热管理服务未就绪');
        }
        const body = await readJsonBody(req);
        const rawVersion = body.version ?? urlObj.searchParams.get('version');
        const version =
          rawVersion !== undefined && rawVersion !== null && String(rawVersion).trim() !== ''
            ? String(rawVersion).trim()
            : undefined;
        const result = await gatewayController.startPrewarm(version);
        sendJson(res, 200, result);
        return true;
      }

      if (method === 'POST' && pathname === '/api/prewarm/stop') {
        if (!gatewayController || typeof gatewayController.stopPrewarm !== 'function') {
          throw createHttpError(503, '预热管理服务未就绪');
        }
        const result = await gatewayController.stopPrewarm();
        sendJson(res, 200, result);
        return true;
      }

      // 23. Universal Openness Bridge 实机探测
      if (method === 'POST' && pathname === '/api/bridge/probe') {
        const body = await readJsonBody(req);
        const version = body.version ? String(body.version) : '21';
        if (bridge && typeof bridge.probeOpenness === 'function') {
          const probe = await bridge.probeOpenness(version);
          let openProjects = null;
          if (typeof bridge.listOpenProjects === 'function') {
            try {
              openProjects = await bridge.listOpenProjects(version);
            } catch {
              openProjects = null;
            }
          }
          sendJson(res, 200, {
            ok: Boolean(probe?.ok ?? true),
            version,
            probe,
            openProjects
          });
          return true;
        }
        if (gatewayController && typeof gatewayController.probeBridge === 'function') {
          const result = await gatewayController.probeBridge(version);
          sendJson(res, 200, result);
          return true;
        }
        throw createHttpError(503, 'Universal Openness Bridge 未就绪');
      }

      // 24. 上游整合清单与单程序便携/EXE 打包状态
      if (method === 'GET' && pathname === '/api/packaging/info') {
        const portableDir = path.join(studioRoot, 'dist', 'TIA-MCP-Studio-Portable');
        const launcherCmd = path.join(portableDir, 'TIA-MCP-Studio.cmd');
        const portableExists = fs.existsSync(launcherCmd);

        const releaseDir = path.join(studioRoot, 'dist', 'release');
        const exeArtifacts = [];
        const scanExeInDir = (dirPath, artifactType) => {
          if (!fs.existsSync(dirPath)) return;
          try {
            const entries = fs.readdirSync(dirPath, { withFileTypes: true });
            for (const entry of entries) {
              if (entry.isFile() && entry.name.toLowerCase().endsWith('.exe')) {
                const fullPath = path.join(dirPath, entry.name);
                const stat = fs.statSync(fullPath);
                exeArtifacts.push({
                  name: entry.name,
                  path: fullPath,
                  sizeBytes: stat.size,
                  sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
                  type: artifactType
                });
              }
            }
          } catch {
            // 忽略扫描异常
          }
        };
        scanExeInDir(releaseDir, 'portable-exe');
        scanExeInDir(path.join(releaseDir, 'win-unpacked'), 'unpacked-exe');

        sendJson(res, 200, {
          ok: true,
          name: 'TIA MCP Studio',
          version: '3.1.0',
          portableDir,
          portableExists,
          launcherCmd,
          releaseDir,
          exeArtifacts,
          buildCommand: 'npm run build:portable',
          buildExeCommand: 'npm run build:exe',
          scriptPath: 'scripts/build-portable.ps1',
          integratedUpstreams: [
            { name: 'TIA_Portal_Openness_MCP', license: 'MIT', role: 'V20/V21 主力运行时、200+ 工具清单与工程蓝图模板' },
            { name: 'tia-portal-mcp (Czarnak)', license: 'MIT', role: '三级安全闸门 (read-only/read-write/full) 与双进程隔离架构' },
            { name: 'tiaopen-mcp', license: 'MIT', role: 'SCL/S7DCL 编码与关键字预检规则' },
            { name: 'tia-portal-openness-code-snippets', license: 'MIT', role: '西门子官方 Openness API 代码模式参考' },
            { name: 'SimaticML', license: 'MIT', role: 'SimaticML XML 块接口与网络逻辑离线解析模型' },
            { name: 'OpennessProfinetEditor / tia_auto_save', license: 'MIT', role: 'PROFINET 批量规划体检与 TIA 防丢档定时自动保存守护' },
            { name: 'totally-integrated-claude / tia-openness', license: 'MIT', role: 'CLI 编排与轻量 Openness 桥接参考' }
          ]
        });
        return true;
      }

      // 25. AI Agent 引擎 API (/api/agent/*)
      if (pathname.startsWith('/api/agent/')) {
        if (!agentService) {
          throw createHttpError(503, 'AI Agent 服务未就绪');
        }

        if (method === 'GET' && pathname === '/api/agent/presets') {
          const presets = await agentService.getPresets();
          sendJson(
            res,
            200,
            Array.isArray(presets) ? { ok: true, items: presets, presets } : presets
          );
          return true;
        }

        if (method === 'GET' && pathname === '/api/agent/profiles') {
          const profiles = await agentService.listProfiles();
          sendJson(
            res,
            200,
            Array.isArray(profiles) ? { ok: true, items: profiles, profiles } : profiles
          );
          return true;
        }

        if (method === 'POST' && pathname === '/api/agent/profiles') {
          const body = await readJsonBody(req);
          const result = await agentService.saveProfile(body);
          sendJson(res, 200, result);
          return true;
        }

        if (method === 'POST' && pathname === '/api/agent/profiles/test') {
          const body = await readJsonBody(req);
          const result = await agentService.testProfileConnection(body);
          sendJson(res, 200, result);
          return true;
        }

        const profileActivateMatch = pathname.match(/^\/api\/agent\/profiles\/([^/]+)\/activate$/);
        if (method === 'PUT' && profileActivateMatch) {
          const id = decodeURIComponent(profileActivateMatch[1]);
          const result = await agentService.activateProfile(id);
          sendJson(res, 200, result);
          return true;
        }

        const profileDeleteMatch = pathname.match(/^\/api\/agent\/profiles\/([^/]+)\/?$/);
        if (method === 'DELETE' && profileDeleteMatch) {
          const id = decodeURIComponent(profileDeleteMatch[1]);
          const result = await agentService.deleteProfile(id);
          sendJson(res, 200, result);
          return true;
        }

        if (method === 'GET' && pathname === '/api/agent/sessions') {
          const sessions = await agentService.listSessions();
          sendJson(
            res,
            200,
            Array.isArray(sessions) ? { ok: true, items: sessions, sessions } : sessions
          );
          return true;
        }

        if (method === 'POST' && pathname === '/api/agent/sessions') {
          const body = await readJsonBody(req);
          const session = await agentService.createSession(body);
          sendJson(res, 200, session);
          return true;
        }

        const sessionMatch = pathname.match(/^\/api\/agent\/sessions\/([^/]+)$/);
        if (sessionMatch) {
          const id = decodeURIComponent(sessionMatch[1]);
          if (method === 'GET') {
            const session = await agentService.getSession(id);
            if (!session) {
              throw createHttpError(404, `会话不存在: ${id}`);
            }
            sendJson(res, 200, session);
            return true;
          }
          if (method === 'DELETE') {
            const result = await agentService.deleteSession(id);
            sendJson(res, 200, result);
            return true;
          }
        }

        if (method === 'POST' && pathname === '/api/agent/chat') {
          const body = await readJsonBody(req);
          if (typeof body.message !== 'string' || !body.message.trim()) {
            throw createHttpError(400, '缺少必填参数 message');
          }

          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no'
          });

          const abortController = new AbortController();
          res.on('close', () => {
            if (!res.writableEnded) {
              abortController.abort();
            }
          });

          const writeAgentEvent = (ev) => {
            if (res.writableEnded) return;
            const eventType = ev?.type || 'message';
            const eventData = ev?.data !== undefined ? ev.data : ev;
            res.write(formatSse(eventType, eventData));
          };

          try {
            await agentService.runChat({
              sessionId: body.sessionId,
              message: body.message,
              profileId: body.profileId,
              systemPrompt: body.systemPrompt,
              signal: abortController.signal,
              onEvent: writeAgentEvent
            });
          } catch (chatErr) {
            writeAgentEvent({
              type: 'error',
              data: { message: chatErr?.message || 'AI 对话执行失败' }
            });
          } finally {
            if (!res.writableEnded) {
              res.end();
            }
          }
          return true;
        }

        if (method === 'POST' && pathname === '/api/agent/chat/resume') {
          const body = await readJsonBody(req);
          if (!body.sessionId || !body.approvalId || !body.decision) {
            throw createHttpError(400, '缺少必填参数 sessionId / approvalId / decision');
          }

          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no'
          });

          const abortController = new AbortController();
          res.on('close', () => {
            if (!res.writableEnded) {
              abortController.abort();
            }
          });

          const writeAgentEvent = (ev) => {
            if (res.writableEnded) return;
            const eventType = ev?.type || 'message';
            const eventData = ev?.data !== undefined ? ev.data : ev;
            res.write(formatSse(eventType, eventData));
          };

          try {
            await agentService.resumeAfterApproval({
              sessionId: body.sessionId,
              approvalId: body.approvalId,
              decision: body.decision,
              signal: abortController.signal,
              onEvent: writeAgentEvent
            });
          } catch (resumeErr) {
            writeAgentEvent({
              type: 'error',
              data: { message: resumeErr?.message || '审批续跑失败' }
            });
          } finally {
            if (!res.writableEnded) {
              res.end();
            }
          }
          return true;
        }
      }

      // 26. PROFINET 网络规划与防丢档自动保存守护
      if (method === 'POST' && pathname === '/api/profinet/validate') {
        if (!gatewayController || typeof gatewayController.validateProfinet !== 'function') {
          throw createHttpError(503, 'PROFINET 规划校验服务未就绪');
        }
        const body = await readJsonBody(req);
        const devices = Array.isArray(body) ? body : body.devices || [];
        const result = await gatewayController.validateProfinet(devices);
        sendJson(res, 200, result);
        return true;
      }

      if (method === 'POST' && pathname === '/api/profinet/apply') {
        if (!gatewayController || typeof gatewayController.applyProfinetPlan !== 'function') {
          throw createHttpError(503, 'PROFINET 配置下发服务未就绪');
        }
        const body = await readJsonBody(req);
        const devices = Array.isArray(body) ? body : body.devices || [];
        const result = await gatewayController.applyProfinetPlan(devices, {
          version: body.version,
          approved: Boolean(body.approved)
        });
        sendJson(res, 200, result);
        return true;
      }

      if (method === 'GET' && pathname === '/api/autosave/status') {
        if (!gatewayController || typeof gatewayController.getAutoSaveStatus !== 'function') {
          throw createHttpError(503, '自动保存守护服务未就绪');
        }
        const status = await gatewayController.getAutoSaveStatus();
        sendJson(res, 200, status);
        return true;
      }

      if (method === 'PUT' && pathname === '/api/autosave/config') {
        if (!gatewayController || typeof gatewayController.updateAutoSaveConfig !== 'function') {
          throw createHttpError(503, '自动保存配置服务未就绪');
        }
        const body = await readJsonBody(req);
        const result = await gatewayController.updateAutoSaveConfig(body);
        sendJson(res, 200, result);
        return true;
      }

      if (method === 'POST' && pathname === '/api/autosave/trigger') {
        if (!gatewayController || typeof gatewayController.triggerAutoSaveNow !== 'function') {
          throw createHttpError(503, '自动保存触发服务未就绪');
        }
        const result = await gatewayController.triggerAutoSaveNow();
        sendJson(res, 200, result);
        return true;
      }

      sendJson(res, 404, {
        ok: false,
        error: `未找到 API 路由: ${method} ${pathname}`
      });
      return true;
    } catch (error) {
      const statusCode = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
      sendJson(res, statusCode, {
        ok: false,
        error: error?.message || '服务器内部错误'
      });
      return true;
    }
  }

  return {
    handle,
    closeAllStreams
  };
}
