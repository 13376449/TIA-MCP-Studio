#!/usr/bin/env node
/**
 * TIA MCP Studio 独立 Stdio MCP 代理入口
 * 供 Antigravity / Claude Desktop / Cursor / VS Code 等客户端通过 stdio JSON-RPC 2.0 接入
 */

import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseAccessModeFromArgs } from './accessGate.js';
import { createGatewayController } from './gatewayController.js';
import { preflightScl } from './preflightScl.js';
import { GATEWAY_EVENTS, WORKER_STATES } from '../shared/contracts.js';
import * as detector from '../detector/index.js';
import { createUniversalBridge } from '../bridge/index.js';
import { V16_TOOL_SCHEMAS } from '../bridge/v16Tools.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STUDIO_ROOT = path.resolve(__dirname, '..', '..');

const BUILTIN_TOOLS = [
  {
    name: 'preflight_scl',
    description: '对 SCL 源代码执行静态预检（检测 UTF-8 BOM 中文乱码风险、保留字冲突与基本块结构闭合）。',
    inputSchema: {
      type: 'object',
      properties: {
        content: { type: 'string', description: 'SCL 源代码文本' },
        filePath: { type: 'string', description: '可选 SCL 文件路径' },
        hasBom: { type: 'boolean', description: '可选显式声明是否包含 UTF-8 BOM' },
      },
    },
  },
  {
    name: 'gateway_status',
    description: '获取 TIA MCP Studio 网关当前安全模式、写锁状态与 Worker 运行状态。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

function writeRpcResponse(id, result) {
  const payload = JSON.stringify({ jsonrpc: '2.0', id, result });
  process.stdout.write(`${payload}\n`);
}

function writeRpcError(id, code, message, data) {
  const payload = JSON.stringify({
    jsonrpc: '2.0',
    id,
    error: { code, message, ...(data !== undefined ? { data } : {}) },
  });
  process.stdout.write(`${payload}\n`);
}

async function main() {
  const modeParse = parseAccessModeFromArgs(process.argv.slice(2), process.env);
  if (!modeParse.ok) {
    process.stderr.write(`[TIA MCP Gateway] 参数错误：${modeParse.error}\n`);
    process.exit(1);
  }

  const studioRoot = process.env.TIA_MCP_STUDIO_ROOT || DEFAULT_STUDIO_ROOT;
  const bridge = createUniversalBridge({ studioRoot });
  const controller = createGatewayController({ studioRoot, detector, bridge });
  controller.setConfig({ accessMode: modeParse.mode });
  const activeVersion = await controller.resolveActiveVersion(true);

  controller.on(GATEWAY_EVENTS.LOG, (entry) => {
    process.stderr.write(`[${entry.timestamp}] [${entry.level.toUpperCase()}] [${entry.category}] ${entry.message}\n`);
  });

  process.stderr.write(
    `[TIA MCP Gateway] Stdio 代理已启动，安全模式：${modeParse.mode}（来源：${modeParse.source}），活跃博途版本：V${activeVersion}（引擎：${activeVersion < 20 ? 'universal-bridge' : 'openness-mcp-v21'}）\n`,
  );

  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  async function handleLine(line) {
    const trimmed = line.trim();
    if (!trimmed) return;

    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (err) {
      writeRpcError(null, -32700, `JSON 解析失败：${err.message}`);
      return;
    }

    const { id, method, params = {} } = msg;

    // 通知类消息无需响应
    if (id === undefined || id === null) {
      return;
    }

    try {
      if (method === 'initialize') {
        writeRpcResponse(id, {
          protocolVersion: params.protocolVersion || '2024-11-05',
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'tia-mcp-studio-gateway',
            version: '0.1.0',
          },
        });
        return;
      }

      if (method === 'ping') {
        writeRpcResponse(id, {});
        return;
      }

      if (method === 'tools/list') {
        const curVersion = await controller.resolveActiveVersion();
        if (curVersion < 20) {
          // V16–V19 仅暴露网关内置工具与 Universal Openness Bridge 工具，严禁混入 V20/V21 MCP 工具
          const scoped = controller.searchTools({ version: curVersion });
          const bridgeTools = (scoped.items || [])
            .filter((item) => item.source === 'universal-bridge')
            .map((item) => ({
              name: item.name,
              description: item.description,
              inputSchema: V16_TOOL_SCHEMAS.get(item.name) ?? {
                type: 'object',
                properties: Object.fromEntries(
                  (item.parameters || []).map((p) => [p, { type: 'string', description: p }]),
                ),
              },
            }));
          writeRpcResponse(id, {
            tools: [...BUILTIN_TOOLS, ...bridgeTools],
          });
          return;
        }
        let workerTools = [];
        if (controller.getStatus().worker.state === WORKER_STATES.RUNNING) {
          try {
            const listed = await controller.workerManager.listTools();
            if (Array.isArray(listed?.tools)) {
              workerTools = listed.tools;
            }
          } catch (err) {
            process.stderr.write(`[TIA MCP Gateway] 获取下游工具列表失败：${err.message}\n`);
          }
        }
        writeRpcResponse(id, {
          tools: [...BUILTIN_TOOLS, ...workerTools],
        });
        return;
      }

      if (method === 'tools/call') {
        const toolName = params.name;
        const args = params.arguments || {};

        // 网关本地内置工具直接响应
        if (toolName === 'preflight_scl') {
          const check = preflightScl(args);
          writeRpcResponse(id, {
            content: [{ type: 'text', text: JSON.stringify(check, null, 2) }],
            isError: !check.ok,
          });
          return;
        }

        if (toolName === 'gateway_status') {
          writeRpcResponse(id, {
            content: [{ type: 'text', text: JSON.stringify(controller.getStatus(), null, 2) }],
            isError: false,
          });
          return;
        }

        // 仅在 V20+ 且非 bridge_* 工具时才按需拉起对应版本的 Openness MCP Worker；V16–V19 严禁拉起 V21 Worker
        const curVersion = await controller.resolveActiveVersion();
        const isBridgeCall = String(toolName || '').toLowerCase().startsWith('bridge_');
        if (!isBridgeCall && curVersion >= 20 && controller.getStatus().worker.state === WORKER_STATES.STOPPED) {
          try {
            await controller.startWorker({ preferredVersion: curVersion });
          } catch (startErr) {
            writeRpcResponse(id, {
              content: [{ type: 'text', text: `启动下游 Worker 失败：${startErr.message}` }],
              isError: true,
            });
            return;
          }
        }

        const outcome = await controller.invokeTool({ toolName, args });
        if (outcome.ok) {
          const text =
            typeof outcome.result === 'string'
              ? outcome.result
              : JSON.stringify(outcome.result, null, 2);
          writeRpcResponse(id, {
            content: [{ type: 'text', text }],
            isError: outcome.result?.ok === false,
          });
        } else {
          writeRpcResponse(id, {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    code: outcome.code,
                    reason: outcome.reason,
                    pendingApproval: outcome.pendingApproval,
                    approvalId: outcome.approvalId || null,
                    preflight: outcome.preflight || null,
                  },
                  null,
                  2,
                ),
              },
            ],
            isError: true,
          });
        }
        return;
      }

      writeRpcError(id, -32601, `不支持的 RPC 方法：${method}`);
    } catch (err) {
      writeRpcError(id, -32603, err.message || '网关内部错误');
    }
  }

  const pending = new Set();
  rl.on('line', (line) => {
    const request = handleLine(line);
    pending.add(request);
    request.finally(() => pending.delete(request));
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    rl.close();
    await Promise.allSettled(pending);
    const results = await Promise.allSettled([bridge.closeSession(), controller.stopWorker()]);
    process.exit(results.some((result) => result.status === 'rejected') ? 1 : 0);
  };

  rl.on('close', shutdown);
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

const isEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntry) {
  main().catch((err) => {
    process.stderr.write(`[TIA MCP Gateway] 启动失败：${err.stack || err.message}\n`);
    process.exit(1);
  });
}

export { BUILTIN_TOOLS, main };
