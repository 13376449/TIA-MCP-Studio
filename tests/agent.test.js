import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';

import {
  PROVIDER_PRESETS,
  createAgentService,
  testConnection,
} from '../src/agent/index.js';
import { createGatewayController } from '../src/gateway/index.js';
import { preflightSource } from '../src/gateway/preflightSource.js';
import { searchTools } from '../src/gateway/toolCatalog.js';
import { analyzeBlockSource } from '../src/bridge/blockAnalyzer.js';

function createTempDir(prefix = 'tia-agent-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function removeDirSafe(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // 忽略临时目录清理异常
  }
}

/**
 * 创建测试用 JSON-RPC 2.0 Mock Worker 工厂（配合真实 createGatewayController）
 */
function createMockWorkerFactory() {
  const calls = [];
  const factory = () => {
    const proc = new EventEmitter();
    proc.pid = 99999;
    proc.stdin = new PassThrough();
    proc.stdout = new PassThrough();
    proc.stderr = new PassThrough();
    proc.killed = false;
    proc.kill = () => {
      proc.killed = true;
      proc.emit('exit', 0, null);
    };

    let buf = '';
    proc.stdin.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      let idx;
      while ((idx = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line) continue;
        try {
          const req = JSON.parse(line);
          if (req.method === 'tools/call') {
            calls.push({ toolName: req.params?.name, args: req.params?.arguments });
            proc.stdout.write(
              `${JSON.stringify({
                jsonrpc: '2.0',
                id: req.id,
                result: {
                  ok: true,
                  mocked: true,
                  executedTool: req.params?.name,
                  args: req.params?.arguments,
                },
              })}\n`,
            );
          } else {
            proc.stdout.write(
              `${JSON.stringify({ jsonrpc: '2.0', id: req.id, result: {} })}\n`,
            );
          }
        } catch {
          // 忽略非 JSON 行
        }
      }
    });

    return proc;
  };
  return { factory, calls };
}

/**
 * 创建测试用 Mock Detector
 */
function createMockDetector() {
  return {
    async scanEnvironment() {
      return {
        detectedAt: new Date().toISOString(),
        installations: [
          {
            majorVersion: 21,
            displayName: 'TIA Portal V21',
            dllStatus: { complete: true },
          },
        ],
        runningProcesses: [],
        userGroup: { inOpennessGroup: true },
      };
    },
    resolveVersionRoute({ projectPath, preferredVersion }) {
      return {
        matchedVersion: projectPath?.endsWith('.ap20') ? 20 : Number(preferredVersion || 21),
        slotKey: 'v21',
        engineType: 'openness-mcp',
      };
    },
    async runDoctor() {
      return {
        ok: true,
        score: 96,
        summary: 'V21 环境健康',
        checks: [],
      };
    },
  };
}

/**
 * 启动本地 Mock AI HTTP 服务器，支持 OpenAI / Anthropic / Gemini 协议
 */
async function startMockAiServer(handler) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      let body = {};
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        body = { _raw: raw };
      }
      const record = {
        method: req.method,
        url: req.url,
        headers: req.headers,
        body,
      };
      requests.push(record);
      handler(record, res);
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    requests,
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('PROVIDER_PRESETS、Profile 脱敏持久化与会话 CRUD', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  const service = createAgentService({ dataDir });

  // 1. 预设列表包含全部 8 大厂商
  const presets = service.getPresets();
  assert.equal(presets.length, 8);
  assert.equal(PROVIDER_PRESETS.length, 8);
  for (const id of [
    'deepseek',
    'openai',
    'zhipu',
    'qwen',
    'siliconflow',
    'anthropic',
    'gemini',
    'ollama',
  ]) {
    assert.ok(presets.some((p) => p.id === id), `缺少预设: ${id}`);
  }

  // 2. 保存 Profile，校验 API Key 脱敏且绝不返回明文
  const saved = service.saveProfile({
    name: 'DeepSeek 测试',
    presetId: 'deepseek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    apiKey: 'sk-1234567890abcdef',
  });
  assert.equal(saved.profile.hasApiKey, true);
  assert.equal(saved.profile.apiKeyMasked, 'sk-1****cdef');
  assert.equal(saved.profile.apiKey, undefined);
  assert.equal(saved.activeProfileId, saved.profile.id);

  // 更新时不传 apiKey，应保留原 apiKey
  const updated = service.saveProfile({
    id: saved.profile.id,
    name: 'DeepSeek 改名',
    apiKey: 'sk-1****cdef',
  });
  assert.equal(updated.profile.name, 'DeepSeek 改名');
  assert.equal(updated.profile.hasApiKey, true);

  const list = service.listProfiles();
  assert.equal(list.profiles.length, 1);
  assert.equal(list.profiles[0].apiKey, undefined);

  // 3. 第二个 Profile 激活与删除
  const second = service.saveProfile({
    name: '本地 Ollama',
    presetId: 'ollama',
    protocol: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen2.5:14b',
  });
  assert.equal(second.profile.hasApiKey, false);
  service.activateProfile(second.profile.id);
  assert.equal(service.listProfiles().activeProfileId, second.profile.id);

  const delRes = service.deleteProfile(second.profile.id);
  assert.equal(delRes.ok, true);
  assert.equal(service.listProfiles().activeProfileId, saved.profile.id);

  // 4. 会话 CRUD
  const sess = service.createSession({ title: 'S7-1500 电机控制' });
  assert.ok(sess.id.startsWith('sess_'));
  assert.equal(service.listSessions().length, 1);
  assert.equal(service.getSession(sess.id).title, 'S7-1500 电机控制');
  assert.equal(service.deleteSession(sess.id).ok, true);
  assert.equal(service.listSessions().length, 0);
});

test('OpenAI 协议：连通性测试 + SSE 流式 tool_calls 分片拼接与多工具调用', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  let turn = 0;
  const mockAi = await startMockAiServer((req, res) => {
    assert.equal(req.url, '/v1/chat/completions');
    assert.equal(req.headers.authorization, 'Bearer sk-openai-secret');

    // 非流式：testConnection
    if (req.body.stream === false) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [{ message: { role: 'assistant', content: 'pong' }, finish_reason: 'stop' }],
        }),
      );
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
    });

    turn += 1;
    if (turn === 1) {
      // 第一轮：流式分片返回 tool_calls（调用 tia_scan_environment 与 tia_preflight_source）
      const chunks = [
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: 'call_scan_1',
                    type: 'function',
                    function: { name: 'tia_scan_environment', arguments: '{}' },
                  },
                ],
              },
            },
          ],
        },
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    index: 1,
                    id: 'call_pre_2',
                    type: 'function',
                    function: { name: 'tia_preflight_source', arguments: '{"content":' },
                  },
                ],
              },
            },
          ],
        },
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    index: 1,
                    function: {
                      arguments: '"FUNCTION \\"Demo\\" : VOID\\nBEGIN\\nEND_FUNCTION","format":"scl"}',
                    },
                  },
                ],
              },
              finish_reason: 'tool_calls',
            },
          ],
        },
      ];
      for (const c of chunks) {
        res.write(`data: ${JSON.stringify(c)}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    // 第二轮：验证工具结果已送入 messages，流式返回最终文本
    const toolMsgs = req.body.messages.filter((m) => m.role === 'tool');
    assert.equal(toolMsgs.length, 2);

    res.write(
      `data: ${JSON.stringify({ choices: [{ delta: { content: '已扫描到 TIA Portal V21，' } }] })}\n\n`,
    );
    res.write(
      `data: ${JSON.stringify({
        choices: [{ delta: { content: '且 SCL 预检通过。' }, finish_reason: 'stop' }],
      })}\n\n`,
    );
    res.write('data: [DONE]\n\n');
    res.end();
  });
  t.after(() => mockAi.close());

  const service = createAgentService({
    dataDir,
    detector: createMockDetector(),
    preflightSource,
    analyzeBlockSource,
    searchTools,
  });

  const { profile } = service.saveProfile({
    name: 'Mock OpenAI',
    protocol: 'openai',
    baseUrl: `${mockAi.baseUrl}/v1`,
    model: 'gpt-4o-mock',
    apiKey: 'sk-openai-secret',
  });

  const conn = await service.testProfileConnection({ id: profile.id });
  assert.equal(conn.ok, true);
  assert.equal(conn.model, 'gpt-4o-mock');
  assert.ok(conn.latencyMs >= 0);

  const events = [];
  const result = await service.runChat({
    message: '帮我扫描博途环境并预检一段 SCL 代码',
    onEvent: (evt) => events.push(evt),
  });

  assert.equal(result.status, 'done');
  assert.equal(result.message, '已扫描到 TIA Portal V21，且 SCL 预检通过。');
  assert.ok(events.some((e) => e.type === 'session'));
  assert.equal(events.filter((e) => e.type === 'tool_start').length, 2);
  assert.equal(events.filter((e) => e.type === 'tool_result').length, 2);
  assert.ok(events.some((e) => e.type === 'delta'));
  assert.ok(events.some((e) => e.type === 'done'));
});

test('Anthropic 协议：x-api-key + 流式 tool_use 与 tool_result 续跑', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  let turn = 0;
  const mockAi = await startMockAiServer((req, res) => {
    assert.equal(req.url, '/v1/messages');
    assert.equal(req.headers['x-api-key'], 'sk-ant-test-key');
    assert.ok(req.headers['anthropic-version']);

    if (req.body.stream === false) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ content: [{ type: 'text', text: 'ok' }] }));
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
    turn += 1;

    if (turn === 1) {
      const sse = [
        'event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":10}}}\n\n',
        'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"正在检查工具目录..."}}\n\n',
        'event: content_block_start\ndata: {"type":"content_block_start","index":1,"content_block":{"type":"tool_use","id":"toolu_01","name":"tia_search_tools","input":{}}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"{\\"query\\":\\"compile\\"}"}}\n\n',
        'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"tool_use"}}\n\n',
        'event: message_stop\ndata: {"type":"message_stop"}\n\n',
      ];
      res.end(sse.join(''));
      return;
    }

    // 验证 tool_result 被正确包装在 user 消息的 content 数组中
    const lastMsg = req.body.messages[req.body.messages.length - 1];
    assert.equal(lastMsg.role, 'user');
    assert.ok(Array.isArray(lastMsg.content));
    assert.equal(lastMsg.content[0].type, 'tool_result');
    assert.equal(lastMsg.content[0].tool_use_id, 'toolu_01');

    const sse = [
      'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"已检索到编译相关工具。"}}\n\n',
      'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\n',
      'event: message_stop\ndata: {"type":"message_stop"}\n\n',
    ];
    res.end(sse.join(''));
  });
  t.after(() => mockAi.close());

  const service = createAgentService({
    dataDir,
    searchTools,
    studioRoot: path.resolve(process.cwd()),
  });

  const { profile } = service.saveProfile({
    name: 'Mock Claude',
    protocol: 'anthropic',
    baseUrl: `${mockAi.baseUrl}/v1`,
    model: 'claude-3-7-sonnet-latest',
    apiKey: 'sk-ant-test-key',
  });

  const conn = await testConnection({
    protocol: 'anthropic',
    baseUrl: `${mockAi.baseUrl}/v1`,
    model: 'claude-3-7-sonnet-latest',
    apiKey: 'sk-ant-test-key',
  });
  assert.equal(conn.ok, true);

  const result = await service.runChat({
    profileId: profile.id,
    message: '帮我查一下有哪些编译工具',
  });
  assert.equal(result.status, 'done');
  assert.equal(result.message, '已检索到编译相关工具。');
});

test('Gemini 协议：generateContent 连通性 + streamGenerateContent functionCall 闭环', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  let turn = 0;
  const mockAi = await startMockAiServer((req, res) => {
    assert.equal(req.headers['x-goog-api-key'], 'AIza-mock-key');

    if (req.url.includes(':generateContent')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'gemini-pong' }] }, finishReason: 'STOP' }],
        }),
      );
      return;
    }

    assert.ok(req.url.includes(':streamGenerateContent'));
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
    turn += 1;

    if (turn === 1) {
      const payload = {
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    name: 'tia_analyze_block',
                    args: {
                      content: 'FUNCTION_BLOCK "FB_Motor"\nVAR_INPUT\n  Start : Bool;\nEND_VAR\nBEGIN\nEND_FUNCTION_BLOCK',
                      format: 'scl',
                    },
                  },
                },
              ],
            },
          },
        ],
      };
      res.end(`data: ${JSON.stringify(payload)}\n\n`);
      return;
    }

    const lastContent = req.body.contents[req.body.contents.length - 1];
    assert.equal(lastContent.role, 'user');
    assert.equal(lastContent.parts[0].functionResponse.name, 'tia_analyze_block');

    const payload = {
      candidates: [
        {
          content: {
            role: 'model',
            parts: [{ text: '块 FB_Motor 解析完成，包含输入参数 Start。' }],
          },
          finishReason: 'STOP',
        },
      ],
    };
    res.end(`data: ${JSON.stringify(payload)}\n\n`);
  });
  t.after(() => mockAi.close());

  const service = createAgentService({
    dataDir,
    analyzeBlockSource,
  });

  const { profile } = service.saveProfile({
    name: 'Mock Gemini',
    protocol: 'gemini',
    baseUrl: `${mockAi.baseUrl}/v1beta`,
    model: 'gemini-2.5-flash',
    apiKey: 'AIza-mock-key',
  });

  const conn = await service.testProfileConnection({ id: profile.id });
  assert.equal(conn.ok, true);
  assert.equal(conn.rawPreview, 'gemini-pong');

  const res = await service.runChat({
    profileId: profile.id,
    message: '分析一下 FB_Motor 的接口',
  });
  assert.equal(res.status, 'done');
  assert.equal(res.message, '块 FB_Motor 解析完成，包含输入参数 Start。');
});

test('安全闸门集成：read-only 物理拦截、read-write 人工审批批准与拒绝续跑', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  const { factory, calls } = createMockWorkerFactory();
  const gateway = createGatewayController({
    detector: createMockDetector(),
    studioRoot: process.cwd(),
    snapshotDir: path.join(dataDir, 'snapshots'),
    auditDir: path.join(dataDir, 'audit'),
    workerFactory: factory,
    skipHandshake: true,
  });
  await gateway.startWorker();
  t.after(() => gateway.stopWorker());

  let scenario = 'readonly';
  let turn = 0;
  const mockAi = await startMockAiServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
    turn += 1;

    if (scenario === 'readonly') {
      if (turn === 1) {
        res.write(
          `data: ${JSON.stringify({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_del_ro',
                      type: 'function',
                      function: {
                        name: 'tia_invoke_tool',
                        arguments: JSON.stringify({
                          toolName: 'DeleteBlock',
                          args: { blockName: 'FB_Old' },
                        }),
                      },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          })}\n\n`,
        );
        res.end('data: [DONE]\n\n');
        return;
      }
      const toolMsg = JSON.parse(req.body.messages.at(-1).content);
      assert.equal(toolMsg.blocked, true);
      assert.match(toolMsg.message, /只读模式/);
      res.write(
        `data: ${JSON.stringify({
          choices: [{ delta: { content: '当前为只读模式，DeleteBlock 已被安全拦截。' }, finish_reason: 'stop' }],
        })}\n\n`,
      );
      res.end('data: [DONE]\n\n');
      return;
    }

    // approval-approve / approval-reject 场景
    if (turn === 1) {
      res.write(
        `data: ${JSON.stringify({
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: 'call_del_rw',
                    type: 'function',
                    function: {
                      name: 'tia_invoke_tool',
                      arguments: JSON.stringify({
                        toolName: 'DeleteBlock',
                        args: { blockName: 'FB_Target' },
                        projectPath: 'D:\\Projects\\Demo.ap21',
                      }),
                    },
                  },
                ],
              },
              finish_reason: 'tool_calls',
            },
          ],
        })}\n\n`,
      );
      res.end('data: [DONE]\n\n');
      return;
    }

    const toolMsg = JSON.parse(req.body.messages.at(-1).content);
    const reply = toolMsg.rejected
      ? '您已拒绝删除操作，工程保持原状。'
      : `已批准并完成删除：${toolMsg.result?.executedTool}`;
    res.write(
      `data: ${JSON.stringify({
        choices: [{ delta: { content: reply }, finish_reason: 'stop' }],
      })}\n\n`,
    );
    res.end('data: [DONE]\n\n');
  });
  t.after(() => mockAi.close());

  const service = createAgentService({
    dataDir,
    detector: createMockDetector(),
    gatewayController: gateway,
  });

  service.saveProfile({
    name: 'Mock Security OpenAI',
    protocol: 'openai',
    baseUrl: `${mockAi.baseUrl}/v1`,
    model: 'gpt-4o',
    apiKey: 'sk-sec',
  });

  // 1) read-only 模式物理拦截
  scenario = 'readonly';
  turn = 0;
  const roRes = await service.runChat({ message: '删除 FB_Old' });
  assert.equal(roRes.status, 'done');
  assert.match(roRes.message, /只读模式/);
  assert.equal(calls.length, 0);

  // 2) 切换至 read-write 模式，触发审批并批准续跑
  gateway.setConfig({ accessMode: 'read-write' });
  scenario = 'approve';
  turn = 0;
  const eventsApprove = [];
  const rwPause = await service.runChat({
    message: '删除 FB_Target',
    onEvent: (e) => eventsApprove.push(e),
  });
  assert.equal(rwPause.status, 'approval_required');
  assert.ok(rwPause.approvalId);
  assert.ok(eventsApprove.some((e) => e.type === 'approval_required'));
  assert.equal(calls.length, 0);

  const resumedApprove = await service.resumeAfterApproval({
    sessionId: rwPause.sessionId,
    approvalId: rwPause.approvalId,
    decision: 'approve',
  });
  assert.equal(resumedApprove.status, 'done');
  assert.match(resumedApprove.message, /已批准并完成删除：DeleteBlock/);
  assert.equal(calls.length, 1);

  // 3) 触发审批并拒绝续跑
  scenario = 'reject';
  turn = 0;
  const rwRejectPause = await service.runChat({ message: '再次删除 FB_Target' });
  assert.equal(rwRejectPause.status, 'approval_required');

  const resumedReject = await service.resumeAfterApproval({
    sessionId: rwRejectPause.sessionId,
    approvalId: rwRejectPause.approvalId,
    decision: 'reject',
  });
  assert.equal(resumedReject.status, 'done');
  assert.match(resumedReject.message, /已拒绝/);
  assert.equal(calls.length, 1);
});

test('Agentic Loop 最多执行 8 步防无限循环保护', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  let callCount = 0;
  const mockAi = await startMockAiServer((req, res) => {
    callCount += 1;
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
    res.write(
      `data: ${JSON.stringify({
        choices: [
          {
            delta: {
              tool_calls: [
                {
                  index: 0,
                  id: `call_loop_${callCount}`,
                  type: 'function',
                  function: { name: 'tia_run_doctor', arguments: '{}' },
                },
              ],
            },
            finish_reason: 'tool_calls',
          },
        ],
      })}\n\n`,
    );
    res.end('data: [DONE]\n\n');
  });
  t.after(() => mockAi.close());

  const service = createAgentService({
    dataDir,
    detector: createMockDetector(),
  });
  service.saveProfile({
    name: 'Loop Guard',
    protocol: 'openai',
    baseUrl: `${mockAi.baseUrl}/v1`,
    model: 'gpt-4o',
  });

  const res = await service.runChat({ message: '一直体检' });
  assert.equal(res.status, 'done');
  assert.equal(res.steps, 8);
  assert.equal(callCount, 8);
});

test('v3.1 新增工具：tia_profinet_validate、tia_autosave_control 与 tia_v16_bridge_action 安全闸门闭环', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  const { factory } = createMockWorkerFactory();
  const gateway = createGatewayController({
    detector: createMockDetector(),
    studioRoot: process.cwd(),
    snapshotDir: path.join(dataDir, 'snapshots'),
    auditDir: path.join(dataDir, 'audit'),
    workerFactory: factory,
    skipHandshake: true,
  });

  const autoSaveState = {
    enabled: false,
    intervalMinutes: 10,
    version: '16',
    snapshotBeforeSave: true,
    lastSavedAt: null,
  };

  // 为测试挂载 v3.1 网关方法（兼容并行开发或真实网关实例）
  gateway.validateProfinet = (devices) => {
    const seen = new Set();
    const errors = [];
    for (const d of devices || []) {
      if (seen.has(d.ip)) errors.push({ code: 'DUPLICATE_IP', message: `IP 冲突: ${d.ip}` });
      seen.add(d.ip);
    }
    return { ok: errors.length === 0, errors, warnings: [], deviceCount: (devices || []).length };
  };
  gateway.getAutoSaveStatus = () => ({ ...autoSaveState });
  gateway.updateAutoSaveConfig = (patch) => {
    Object.assign(autoSaveState, patch);
    return { ...autoSaveState };
  };
  gateway.triggerAutoSaveNow = async () => {
    autoSaveState.lastSavedAt = new Date().toISOString();
    return { ok: true, savedAt: autoSaveState.lastSavedAt };
  };

  const bridgeCalls = [];
  const mockBridge = {
    async runAction(action, params) {
      bridgeCalls.push({ action, params });
      return { ok: true, action, version: params.version, mockedBridge: true };
    },
  };

  let stepCase = 'profinet_and_autosave';
  let turn = 0;
  const mockAi = await startMockAiServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
    turn += 1;

    if (stepCase === 'profinet_and_autosave') {
      if (turn === 1) {
        const chunks = [
          {
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_pn_1',
                      type: 'function',
                      function: {
                        name: 'tia_profinet_validate',
                        arguments: JSON.stringify({
                          devices: [
                            { name: 'plc-1', ip: '192.168.0.1' },
                            { name: 'io-1', ip: '192.168.0.1' },
                          ],
                        }),
                      },
                    },
                    {
                      index: 1,
                      id: 'call_as_1',
                      type: 'function',
                      function: {
                        name: 'tia_autosave_control',
                        arguments: JSON.stringify({
                          action: 'configure',
                          enabled: true,
                          intervalMinutes: 5,
                        }),
                      },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ];
        for (const c of chunks) res.write(`data: ${JSON.stringify(c)}\n\n`);
        res.end('data: [DONE]\n\n');
        return;
      }

      const toolMsgs = req.body.messages.filter((m) => m.role === 'tool').slice(-2);
      const pnOut = JSON.parse(toolMsgs[0].content);
      const asOut = JSON.parse(toolMsgs[1].content);
      assert.equal(pnOut.validation.ok, false);
      assert.equal(asOut.status.enabled, true);
      assert.equal(asOut.status.intervalMinutes, 5);

      res.write(
        `data: ${JSON.stringify({
          choices: [{ delta: { content: '检测到 IP 冲突，且已开启 5 分钟自动保存。' }, finish_reason: 'stop' }],
        })}\n\n`,
      );
      res.end('data: [DONE]\n\n');
      return;
    }

    if (stepCase === 'bridge_readonly_block') {
      if (turn === 1) {
        res.write(
          `data: ${JSON.stringify({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_v16_ro',
                      type: 'function',
                      function: {
                        name: 'tia_v16_bridge_action',
                        arguments: JSON.stringify({
                          action: 'set_profinet',
                          version: '16',
                          projectPath: 'D:\\Projects\\V16Line.ap16',
                        }),
                      },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          })}\n\n`,
        );
        res.end('data: [DONE]\n\n');
        return;
      }
      const toolOut = JSON.parse(req.body.messages.at(-1).content);
      assert.equal(toolOut.blocked, true);
      assert.match(toolOut.message, /只读模式/);
      res.write(
        `data: ${JSON.stringify({
          choices: [{ delta: { content: 'V16 写入动作 set_profinet 已被只读闸门拦截。' }, finish_reason: 'stop' }],
        })}\n\n`,
      );
      res.end('data: [DONE]\n\n');
      return;
    }

    if (stepCase === 'bridge_read_and_full_write') {
      if (turn === 1) {
        res.write(
          `data: ${JSON.stringify({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_v16_hmi',
                      type: 'function',
                      function: {
                        name: 'tia_v16_bridge_action',
                        arguments: JSON.stringify({
                          action: 'export_hmi',
                          version: '16',
                        }),
                      },
                    },
                    {
                      index: 1,
                      id: 'call_v16_pn',
                      type: 'function',
                      function: {
                        name: 'tia_v16_bridge_action',
                        arguments: JSON.stringify({
                          action: 'set_profinet',
                          version: '16',
                        }),
                      },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          })}\n\n`,
        );
        res.end('data: [DONE]\n\n');
        return;
      }
      res.write(
        `data: ${JSON.stringify({
          choices: [{ delta: { content: 'V16 Bridge 导出 HMI 与配置 PROFINET 均已完成。' }, finish_reason: 'stop' }],
        })}\n\n`,
      );
      res.end('data: [DONE]\n\n');
    }
  });
  t.after(() => mockAi.close());

  const service = createAgentService({
    dataDir,
    detector: createMockDetector(),
    bridge: mockBridge,
    gatewayController: gateway,
  });

  service.saveProfile({
    name: 'v3.1 Mock OpenAI',
    protocol: 'openai',
    baseUrl: `${mockAi.baseUrl}/v1`,
    model: 'gpt-4o',
    apiKey: 'sk-v31',
  });

  // 1) PROFINET 体检 + 自动保存守护配置
  stepCase = 'profinet_and_autosave';
  turn = 0;
  const r1 = await service.runChat({ message: '检查 PROFINET 并开启 5 分钟自动保存' });
  assert.equal(r1.status, 'done');
  assert.match(r1.message, /IP 冲突/);

  // 2) read-only 模式下拦截 V16 Bridge 写入动作
  stepCase = 'bridge_readonly_block';
  turn = 0;
  const r2 = await service.runChat({ message: '在 V16 工程下发 PROFINET 配置' });
  assert.equal(r2.status, 'done');
  assert.match(r2.message, /只读闸门拦截/);
  assert.equal(bridgeCalls.length, 0);

  // 3) full 模式下放行只读 export_hmi 与写入 set_profinet
  gateway.setConfig({ accessMode: 'full' });
  stepCase = 'bridge_read_and_full_write';
  turn = 0;
  const r3 = await service.runChat({ message: '导出 V16 HMI 并下发 PROFINET' });
  assert.equal(r3.status, 'done');
  assert.equal(bridgeCalls.length, 2);
  assert.equal(bridgeCalls[0].action, 'export_hmi');
  assert.equal(bridgeCalls[0].params.version, '16');
  assert.equal(bridgeCalls[1].action, 'set_profinet');
});

test('v3.2 工具链：无磁盘文件直接传 content 调用 tia_v16_bridge_action(import_scl) 自动补 BOM 预检并透传 Bridge', async (t) => {
  const dataDir = createTempDir();
  t.after(() => removeDirSafe(dataDir));

  const { factory } = createMockWorkerFactory();
  const gateway = createGatewayController({
    detector: createMockDetector(),
    studioRoot: process.cwd(),
    snapshotDir: path.join(dataDir, 'snapshots'),
    auditDir: path.join(dataDir, 'audit'),
    workerFactory: factory,
    skipHandshake: true,
  });
  gateway.setConfig({ accessMode: 'full' });

  const bridgeCalls = [];
  const mockBridge = {
    async runAction(action, params) {
      bridgeCalls.push({ action, params });
      return { ok: true, action, version: params.version, imported: true };
    },
  };

  let testCase = 'import_scl_valid';
  let turn = 0;
  const mockAi = await startMockAiServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
    turn += 1;

    if (testCase === 'import_scl_valid') {
      if (turn === 1) {
        res.write(
          `data: ${JSON.stringify({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_scl_mem_1',
                      type: 'function',
                      function: {
                        name: 'tia_v16_bridge_action',
                        arguments: JSON.stringify({
                          action: 'import_scl',
                          version: '16',
                          blockName: 'FB_Conveyor',
                          content: 'FUNCTION_BLOCK "FB_Conveyor"\n// 中文电机控制块\nBEGIN\nEND_FUNCTION_BLOCK',
                        }),
                      },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          })}\n\n`,
        );
        res.end('data: [DONE]\n\n');
        return;
      }
      const toolOut = JSON.parse(req.body.messages.at(-1).content);
      assert.equal(toolOut.ok, true);
      assert.equal(toolOut.preflight.ok, true);
      assert.ok(toolOut.preflight.appliedFixes.includes('ADDED_UTF8_BOM'));
      res.write(
        `data: ${JSON.stringify({
          choices: [{ delta: { content: '内存 SCL 源码已通过预检补齐 BOM 并导入 V16。' }, finish_reason: 'stop' }],
        })}\n\n`,
      );
      res.end('data: [DONE]\n\n');
      return;
    }

    if (testCase === 'import_scl_invalid') {
      if (turn === 1) {
        res.write(
          `data: ${JSON.stringify({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_scl_bad_1',
                      type: 'function',
                      function: {
                        name: 'tia_v16_bridge_action',
                        arguments: JSON.stringify({
                          action: 'import_scl',
                          version: '16',
                          content: 'FUNCTION_BLOCK "FB_Broken"\nBEGIN\n',
                        }),
                      },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          })}\n\n`,
        );
        res.end('data: [DONE]\n\n');
        return;
      }
      const toolOut = JSON.parse(req.body.messages.at(-1).content);
      assert.equal(toolOut.ok, false);
      assert.equal(toolOut.blocked, true);
      assert.equal(toolOut.code, 'PREFLIGHT_FAILED');
      res.write(
        `data: ${JSON.stringify({
          choices: [{ delta: { content: 'SCL 缺少 END_FUNCTION_BLOCK，已被预检拦截。' }, finish_reason: 'stop' }],
        })}\n\n`,
      );
      res.end('data: [DONE]\n\n');
    }
  });
  t.after(() => mockAi.close());

  const service = createAgentService({
    dataDir,
    detector: createMockDetector(),
    bridge: mockBridge,
    gatewayController: gateway,
    preflightSource,
    searchTools,
  });

  service.saveProfile({
    name: 'v3.2 Mock OpenAI',
    protocol: 'openai',
    baseUrl: `${mockAi.baseUrl}/v1`,
    model: 'gpt-4o',
    apiKey: 'sk-v32',
  });

  // 1) 合法内存 SCL（含中文无 BOM）自动补 BOM 并传给 Bridge
  testCase = 'import_scl_valid';
  turn = 0;
  const resOk = await service.runChat({ message: '直接导入内存 SCL 到 V16' });
  assert.equal(resOk.status, 'done');
  assert.match(resOk.message, /补齐 BOM/);
  assert.equal(bridgeCalls.length, 1);
  assert.equal(bridgeCalls[0].action, 'import_scl');
  assert.ok(bridgeCalls[0].params.content.startsWith('\uFEFF'));
  assert.equal(bridgeCalls[0].params.autoCompile, true);

  // 2) 非法 SCL（未闭合）被预检拦截，不调用 Bridge
  testCase = 'import_scl_invalid';
  turn = 0;
  const resBad = await service.runChat({ message: '导入未闭合的 SCL' });
  assert.equal(resBad.status, 'done');
  assert.match(resBad.message, /预检拦截/);
  assert.equal(bridgeCalls.length, 1);
});

