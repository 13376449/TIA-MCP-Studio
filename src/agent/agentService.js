/**
 * TIA MCP Studio 独立 AI Agent 引擎服务
 * 负责模型预设、多 Profile 配置持久化（含 API Key 脱敏）、会话历史管理、8 步 Agentic Loop 与审批续跑
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { streamChat, testConnection } from './providerClient.js';
import { createToolBridge } from './toolBridge.js';

const MAX_AGENT_STEPS = 8;

const DEFAULT_SYSTEM_PROMPT = [
  '你是 TIA MCP Studio 的工业自动化 AI 工程助手，专注于西门子博途（TIA Portal V16–V21）与 PLC/HMI 工程辅助。',
  '回答请使用简体中文，保持工程级严谨与清晰。',
  '【多版本严格隔离指南（严禁不同版本混用 MCP）】',
  '- 当用户提供 .ap16–.ap21 工程路径或提及具体博途版本时，优先调用 tia_resolve_route / tia_scan_environment 确认本机实际版本。',
  '- V16–V19 环境严禁调用 V20/V21 专属 Openness MCP 工具（如 DeleteDevice、DeletePlcTagTable 等 minVersion>=20 的工具）；请统一使用 tia_v16_bridge_action（或 bridge_* 工具）调用 Universal Openness Bridge 的 24 项原生动作，已完整支持读写与删除（含 delete_device、delete_block、delete_tag_table、delete_tag、delete_udt、export_hmi、get_cross_references、set_profinet、archive_project 等）。',
  '- V20/V21 环境仅使用对应版本的 Openness MCP Server 工具或匹配的 Bridge 动作，不得跨版本混用。',
  '- 你还可以使用 tia_scan_environment、tia_run_doctor、tia_preflight_source、tia_analyze_block、tia_search_tools、tia_profinet_validate（PROFINET IP/RFC1123 名称体检）以及 tia_autosave_control（TIA 防丢档定时自动保存守护）。',
  '- 若工具返回【安全拦截】（如 read-only 只读模式拦截），请明确向用户说明安全拦截原因，并提示用户在安全模式切换器中切换至受控写（read-write）或完全模式（full）。',
  '- 若工具触发人工审批队列，请等待用户批准或拒绝后再继续后续分析。',
].join('\n');

/**
 * 内置主流大模型厂商预设清单
 */
export const PROVIDER_PRESETS = Object.freeze([
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    requiresApiKey: true,
    description: '深度求索 DeepSeek 官方接口（OpenAI 兼容协议）',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o',
    models: ['gpt-4o', 'gpt-4.1', 'o3-mini'],
    requiresApiKey: true,
    description: 'OpenAI 官方 Chat Completions 接口',
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    protocol: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-plus',
    models: ['glm-4-plus', 'glm-4-air', 'glm-4-flash'],
    requiresApiKey: true,
    description: '智谱 AI 开放平台 GLM 系列模型（OpenAI 兼容）',
  },
  {
    id: 'qwen',
    name: '通义千问',
    protocol: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    models: ['qwen-plus', 'qwen-max', 'qwen-coder-plus'],
    requiresApiKey: true,
    description: '阿里云百炼通义千问兼容模式接口',
  },
  {
    id: 'siliconflow',
    name: '硅基流动',
    protocol: 'openai',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    models: ['Qwen/Qwen2.5-72B-Instruct', 'deepseek-ai/DeepSeek-V3'],
    requiresApiKey: true,
    description: 'SiliconFlow 硅基流动高性能推理平台',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-7-sonnet-latest',
    models: ['claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'],
    requiresApiKey: true,
    description: 'Anthropic Claude Messages 原生协议接口',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    requiresApiKey: true,
    description: 'Google Gemini 原生 generateContent / SSE 接口',
  },
  {
    id: 'ollama',
    name: '本地 Ollama',
    protocol: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'qwen2.5:14b',
    models: ['qwen2.5:14b', 'qwen2.5-coder:14b', 'llama3.1:8b'],
    requiresApiKey: false,
    description: '本地离线 Ollama 服务（无需 API Key）',
  },
]);

/**
 * 脱敏 API Key
 * @param {string} apiKey
 * @returns {string}
 */
function maskApiKey(apiKey) {
  const key = String(apiKey || '').trim();
  if (!key) return '';
  if (key.length <= 8) {
    return `${key.slice(0, 2)}****`;
  }
  return `${key.slice(0, 4)}****${key.slice(-4)}`;
}

/**
 * 对外输出脱敏后的 Profile 对象（永不返回明文 apiKey）
 */
function toPublicProfile(profile, activeProfileId) {
  const apiKey = String(profile.apiKey || '');
  return {
    id: profile.id,
    name: profile.name,
    presetId: profile.presetId || 'custom',
    protocol: profile.protocol,
    baseUrl: profile.baseUrl,
    model: profile.model,
    temperature: profile.temperature ?? 0.3,
    systemPrompt: profile.systemPrompt || '',
    hasApiKey: Boolean(apiKey),
    apiKeyMasked: maskApiKey(apiKey),
    isActive: profile.id === activeProfileId,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

/**
 * 原子写入 JSON 文件
 */
function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * 安全读取 JSON 文件
 */
function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * 创建 AI Agent 引擎服务实例
 * @param {object} [options={}]
 */
export function createAgentService(options = {}) {
  const {
    dataDir = path.resolve(process.cwd(), 'data'),
    detector = null,
    bridge = null,
    gatewayController = null,
    analyzeBlockSource = null,
    preflightSource = null,
    searchTools = null,
    validateProfinet = null,
    studioRoot = process.cwd(),
  } = options;

  const resolvedDataDir = path.resolve(String(dataDir || path.join(process.cwd(), 'data')));
  const agentRootDir = path.join(resolvedDataDir, 'agent');
  const profilesFile = path.join(agentRootDir, 'profiles.json');
  const sessionsDir = path.join(agentRootDir, 'sessions');

  fs.mkdirSync(agentRootDir, { recursive: true });
  fs.mkdirSync(sessionsDir, { recursive: true });

  const toolBridge = createToolBridge({
    detector,
    bridge,
    gatewayController,
    analyzeBlockSource,
    preflightSource,
    searchTools,
    validateProfinet,
    studioRoot,
  });

  function loadProfileStore() {
    const stored = readJsonSafe(profilesFile, {
      activeProfileId: null,
      profiles: [],
    });
    return {
      activeProfileId: stored.activeProfileId || null,
      profiles: Array.isArray(stored.profiles) ? stored.profiles : [],
    };
  }

  function saveProfileStore(store) {
    writeJsonAtomic(profilesFile, store);
  }

  function getPresets() {
    return PROVIDER_PRESETS.map((p) => ({ ...p, models: [...p.models] }));
  }

  function listProfiles() {
    const store = loadProfileStore();
    return {
      activeProfileId: store.activeProfileId,
      profiles: store.profiles.map((p) => toPublicProfile(p, store.activeProfileId)),
    };
  }

  function saveProfile(input = {}) {
    const store = loadProfileStore();
    const now = new Date().toISOString();
    const id = String(input.id || '').trim() || `prof_${crypto.randomUUID().slice(0, 8)}`;
    const existingIdx = store.profiles.findIndex((p) => p.id === id);
    const existing = existingIdx >= 0 ? store.profiles[existingIdx] : null;

    const protocol = String(input.protocol || existing?.protocol || 'openai').toLowerCase();
    if (!['openai', 'anthropic', 'gemini'].includes(protocol)) {
      const err = new Error(`不支持的协议类型：${protocol}`);
      err.statusCode = 400;
      throw err;
    }

    const baseUrl = String(input.baseUrl ?? existing?.baseUrl ?? '').trim();
    const model = String(input.model ?? existing?.model ?? '').trim();
    if (!baseUrl || !model) {
      const err = new Error('配置保存失败：baseUrl 和 model 不能为空。');
      err.statusCode = 400;
      throw err;
    }

    // 若传入新 apiKey（且非脱敏占位符），则更新；否则保留原值
    let nextApiKey = existing?.apiKey || '';
    if (typeof input.apiKey === 'string') {
      const trimmedKey = input.apiKey.trim();
      if (trimmedKey && !trimmedKey.includes('****')) {
        nextApiKey = trimmedKey;
      } else if (trimmedKey === '' && input.clearApiKey === true) {
        nextApiKey = '';
      }
    }

    const nextProfile = {
      id,
      name: String(input.name || existing?.name || model).trim(),
      presetId: String(input.presetId || existing?.presetId || 'custom').trim(),
      protocol,
      baseUrl,
      model,
      apiKey: nextApiKey,
      temperature:
        typeof input.temperature === 'number'
          ? input.temperature
          : existing?.temperature ?? 0.3,
      systemPrompt:
        typeof input.systemPrompt === 'string'
          ? input.systemPrompt
          : existing?.systemPrompt || '',
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      store.profiles[existingIdx] = nextProfile;
    } else {
      store.profiles.push(nextProfile);
    }

    if (input.activate === true || !store.activeProfileId) {
      store.activeProfileId = id;
    }

    saveProfileStore(store);
    return {
      profile: toPublicProfile(nextProfile, store.activeProfileId),
      activeProfileId: store.activeProfileId,
    };
  }

  function deleteProfile(id) {
    const store = loadProfileStore();
    const idx = store.profiles.findIndex((p) => p.id === id);
    if (idx < 0) {
      return { ok: false, deleted: false, message: `未找到模型配置：${id}` };
    }
    store.profiles.splice(idx, 1);
    if (store.activeProfileId === id) {
      store.activeProfileId = store.profiles[0]?.id || null;
    }
    saveProfileStore(store);
    return {
      ok: true,
      deleted: true,
      activeProfileId: store.activeProfileId,
    };
  }

  function activateProfile(id) {
    const store = loadProfileStore();
    const target = store.profiles.find((p) => p.id === id);
    if (!target) {
      const err = new Error(`未找到模型配置：${id}`);
      err.statusCode = 404;
      throw err;
    }
    store.activeProfileId = id;
    saveProfileStore(store);
    return {
      ok: true,
      activeProfileId: id,
      profile: toPublicProfile(target, id),
    };
  }

  function resolveRawProfile(profileId) {
    const store = loadProfileStore();
    const targetId = profileId || store.activeProfileId;
    if (!targetId) {
      const found = store.profiles[0] || null;
      return found;
    }
    return store.profiles.find((p) => p.id === targetId) || null;
  }

  async function testProfileConnection(input = {}) {
    const payload = typeof input === 'string' ? { id: input } : input || {};
    const store = loadProfileStore();
    const existing = payload.id
      ? store.profiles.find((p) => p.id === payload.id)
      : null;

    let apiKey = existing?.apiKey || '';
    if (typeof payload.apiKey === 'string') {
      const trimmed = payload.apiKey.trim();
      if (trimmed && !trimmed.includes('****')) {
        apiKey = trimmed;
      }
    }

    const candidate = {
      protocol: payload.protocol || existing?.protocol || 'openai',
      baseUrl: payload.baseUrl || existing?.baseUrl || '',
      model: payload.model || existing?.model || '',
      apiKey,
      timeoutMs: payload.timeoutMs,
    };

    return testConnection(candidate);
  }

  function getSessionFilePath(id) {
    const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) return null;
    return path.join(sessionsDir, `${safeId}.json`);
  }

  function saveSessionRecord(session) {
    const filePath = getSessionFilePath(session.id);
    if (!filePath) return;
    session.updatedAt = new Date().toISOString();
    writeJsonAtomic(filePath, session);
  }

  function createSession({ title = '新对话', profileId = null } = {}) {
    const store = loadProfileStore();
    const now = new Date().toISOString();
    const session = {
      id: `sess_${crypto.randomUUID().slice(0, 10)}`,
      title: String(title || '新对话').trim() || '新对话',
      profileId: profileId || store.activeProfileId || null,
      messages: [],
      pendingApproval: null,
      createdAt: now,
      updatedAt: now,
    };
    saveSessionRecord(session);
    return session;
  }

  function getSession(id) {
    const filePath = getSessionFilePath(id);
    if (!filePath) return null;
    return readJsonSafe(filePath, null);
  }

  function listSessions() {
    if (!fs.existsSync(sessionsDir)) return [];
    const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith('.json'));
    const list = [];
    for (const file of files) {
      const sess = readJsonSafe(path.join(sessionsDir, file), null);
      if (!sess || !sess.id) continue;
      list.push({
        id: sess.id,
        title: sess.title || '新对话',
        profileId: sess.profileId || null,
        messageCount: Array.isArray(sess.messages) ? sess.messages.length : 0,
        hasPendingApproval: Boolean(sess.pendingApproval),
        createdAt: sess.createdAt,
        updatedAt: sess.updatedAt,
      });
    }
    list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return list;
  }

  function deleteSession(id) {
    const filePath = getSessionFilePath(id);
    if (!filePath || !fs.existsSync(filePath)) {
      return { ok: false, deleted: false, message: `未找到会话：${id}` };
    }
    fs.unlinkSync(filePath);
    return { ok: true, deleted: true };
  }

  /**
   * 构造工具执行结果摘要，便于前端展示
   */
  function summarizeToolResult(name, result) {
    if (result?.approvalRequired) {
      return `需要人工审批：${result.approval?.effectiveToolName || name}`;
    }
    if (result?.blocked) {
      return result.message || result.reason || '操作已被安全闸门拦截';
    }
    if (!result?.ok) {
      return result?.message || result?.error || '工具执行失败';
    }
    if (name === 'tia_scan_environment') {
      const count = result.environment?.installations?.length ?? 0;
      return `已扫描到 ${count} 个博途安装版本`;
    }
    if (name === 'tia_run_doctor') {
      return `体检完成，评分 ${result.report?.score ?? '-'} 分`;
    }
    if (name === 'tia_search_tools') {
      return `检索到 ${result.total ?? result.items?.length ?? 0} 个工具`;
    }
    if (name === 'tia_profinet_validate') {
      return result.validation?.ok
        ? 'PROFINET 网络规划体检通过'
        : `PROFINET 体检发现 ${result.validation?.errors?.length ?? 1} 项问题`;
    }
    if (name === 'tia_autosave_control') {
      return `自动保存守护操作（${result.action || 'status'}）已完成`;
    }
    if (name === 'tia_v16_bridge_action') {
      return `V${result.version || '16'} Bridge 动作 '${result.action || ''}' 执行成功`;
    }
    return '执行成功';
  }

  /**
   * 核心 Agentic Loop（支持最多 MAX_AGENT_STEPS 步）
   */
  async function executeAgentLoop({
    session,
    profile,
    systemPrompt,
    startStep = 1,
    pendingToolCallsQueue = null,
    signal,
    onEvent,
  }) {
    const emit = (type, data) => {
      if (typeof onEvent === 'function') {
        onEvent({ type, data });
      }
    };

    const tools = toolBridge.getToolDefinitions();
    const effectiveSystemPrompt =
      systemPrompt || profile.systemPrompt || DEFAULT_SYSTEM_PROMPT;

    let step = startStep;

    // 辅助函数：顺序执行一组 toolCalls；若触发审批则挂起并返回 true
    const runToolCalls = async (toolCalls, currentStep) => {
      for (let i = 0; i < toolCalls.length; i += 1) {
        const tc = toolCalls[i];
        emit('tool_start', {
          callId: tc.id,
          name: tc.name,
          args: tc.arguments,
          step: currentStep,
        });

        const toolRes = await toolBridge.executeTool(tc.name, tc.arguments);

        if (toolRes?.approvalRequired) {
          const remainingToolCalls = toolCalls.slice(i + 1);
          session.pendingApproval = {
            approvalId: toolRes.approvalId,
            callId: tc.id,
            toolName: tc.name,
            args: tc.arguments,
            step: currentStep,
            systemPrompt: effectiveSystemPrompt,
            profileId: profile.id,
            remainingToolCalls,
            approval: toolRes.approval || null,
            createdAt: new Date().toISOString(),
          };
          saveSessionRecord(session);

          emit('approval_required', {
            sessionId: session.id,
            approvalId: toolRes.approvalId,
            callId: tc.id,
            toolName: tc.name,
            effectiveToolName:
              toolRes.approval?.effectiveToolName || tc.arguments?.toolName || tc.name,
            args: tc.arguments,
            riskLevel: toolRes.approval?.riskLevel || 'high',
            impactSummary: toolRes.approval?.impactSummary || toolRes.reason,
            reason: toolRes.reason,
            approval: toolRes.approval || null,
            step: currentStep,
          });
          return true;
        }

        const serialized = JSON.stringify(toolRes);
        session.messages.push({
          role: 'tool',
          toolCallId: tc.id,
          name: tc.name,
          content: serialized,
          timestamp: new Date().toISOString(),
        });

        emit('tool_result', {
          callId: tc.id,
          name: tc.name,
          ok: Boolean(toolRes?.ok),
          blocked: Boolean(toolRes?.blocked),
          approvalRequired: false,
          result: toolRes,
          summary: summarizeToolResult(tc.name, toolRes),
          step: currentStep,
        });
      }
      return false;
    };

    // 若从审批恢复且同轮还有剩余工具待执行，先完成剩余工具
    if (Array.isArray(pendingToolCallsQueue) && pendingToolCallsQueue.length > 0) {
      const suspended = await runToolCalls(pendingToolCallsQueue, step);
      if (suspended) {
        return {
          status: 'approval_required',
          sessionId: session.id,
          approvalId: session.pendingApproval.approvalId,
        };
      }
      step += 1;
      saveSessionRecord(session);
    }

    let finalMessage = '';
    let lastFinishReason = 'stop';

    while (step <= MAX_AGENT_STEPS) {
      if (signal?.aborted) {
        throw new Error('对话请求已取消');
      }

      const turnResult = await streamChat({
        profile,
        messages: session.messages,
        tools,
        systemPrompt: effectiveSystemPrompt,
        signal,
        onDelta: (text) => {
          emit('delta', { text, step });
        },
      });

      finalMessage = turnResult.content || '';
      lastFinishReason = turnResult.finishReason || 'stop';

      const assistantMsg = {
        role: 'assistant',
        content: finalMessage,
        timestamp: new Date().toISOString(),
      };
      if (Array.isArray(turnResult.toolCalls) && turnResult.toolCalls.length > 0) {
        assistantMsg.toolCalls = turnResult.toolCalls;
      }
      session.messages.push(assistantMsg);
      saveSessionRecord(session);

      if (!assistantMsg.toolCalls || assistantMsg.toolCalls.length === 0) {
        emit('done', {
          sessionId: session.id,
          message: finalMessage,
          steps: step,
          finishReason: lastFinishReason,
        });
        return {
          status: 'done',
          sessionId: session.id,
          message: finalMessage,
          steps: step,
        };
      }

      const suspended = await runToolCalls(assistantMsg.toolCalls, step);
      if (suspended) {
        return {
          status: 'approval_required',
          sessionId: session.id,
          approvalId: session.pendingApproval.approvalId,
        };
      }

      saveSessionRecord(session);
      step += 1;
    }

    const limitNotice =
      finalMessage ||
      `已达到单次对话最大工具调用步数上限（${MAX_AGENT_STEPS} 步），请根据以上工具输出继续提问。`;
    emit('done', {
      sessionId: session.id,
      message: limitNotice,
      steps: MAX_AGENT_STEPS,
      finishReason: 'max_steps',
    });

    return {
      status: 'done',
      sessionId: session.id,
      message: limitNotice,
      steps: MAX_AGENT_STEPS,
    };
  }

  /**
   * 发起对话
   */
  async function runChat({
    sessionId,
    message,
    profileId,
    systemPrompt,
    signal,
    onEvent,
  } = {}) {
    const emit = (type, data) => {
      if (typeof onEvent === 'function') {
        onEvent({ type, data });
      }
    };

    try {
      const userText = String(message || '').trim();
      if (!userText) {
        const err = new Error('消息内容不能为空。');
        err.statusCode = 400;
        throw err;
      }

      let session = sessionId ? getSession(sessionId) : null;
      if (!session) {
        session = createSession({
          title: userText.slice(0, 24),
          profileId: profileId || null,
        });
      }

      const resolvedProfileId = profileId || session.profileId;
      const profile = resolveRawProfile(resolvedProfileId);
      if (!profile) {
        const err = new Error('尚未配置或激活任何 AI 模型 Profile，请先在模型配置中保存并激活一个模型。');
        err.statusCode = 400;
        throw err;
      }

      if (session.title === '新对话' && session.messages.length === 0) {
        session.title = userText.slice(0, 24);
      }
      session.profileId = profile.id;
      session.pendingApproval = null;
      session.messages.push({
        role: 'user',
        content: userText,
        timestamp: new Date().toISOString(),
      });
      saveSessionRecord(session);

      emit('session', {
        sessionId: session.id,
        title: session.title,
        profileId: profile.id,
        model: profile.model,
        protocol: profile.protocol,
      });

      return await executeAgentLoop({
        session,
        profile,
        systemPrompt,
        startStep: 1,
        signal,
        onEvent,
      });
    } catch (err) {
      emit('error', {
        message: err?.message || String(err),
        code: err?.code || 'AGENT_CHAT_ERROR',
      });
      throw err;
    }
  }

  /**
   * 人工审批后恢复对话执行
   */
  async function resumeAfterApproval({
    sessionId,
    approvalId,
    decision,
    signal,
    onEvent,
  } = {}) {
    const emit = (type, data) => {
      if (typeof onEvent === 'function') {
        onEvent({ type, data });
      }
    };

    try {
      const session = sessionId ? getSession(sessionId) : null;
      if (!session) {
        const err = new Error(`未找到会话：${sessionId}`);
        err.statusCode = 404;
        throw err;
      }

      const pending = session.pendingApproval;
      if (!pending || pending.approvalId !== approvalId) {
        const err = new Error(`未找到匹配的待审批上下文：${approvalId}`);
        err.statusCode = 404;
        throw err;
      }

      if (decision !== 'approve' && decision !== 'reject') {
        const err = new Error(`无效的审批决策：${decision}，仅支持 approve 或 reject。`);
        err.statusCode = 400;
        throw err;
      }

      const profile = resolveRawProfile(pending.profileId || session.profileId);
      if (!profile) {
        const err = new Error('无法找到该会话关联的模型配置。');
        err.statusCode = 400;
        throw err;
      }

      emit('session', {
        sessionId: session.id,
        title: session.title,
        profileId: profile.id,
        model: profile.model,
        protocol: profile.protocol,
      });

      let toolOutput;
      if (decision === 'approve') {
        if (!gatewayController || typeof gatewayController.approveRequest !== 'function') {
          throw new Error('统一安全网关未配置 approveRequest 方法。');
        }
        const approveRes = await gatewayController.approveRequest(approvalId, {
          approvedBy: 'ai-agent-operator',
          reason: '用户在 AI 工程助手对话中批准执行',
        });
        toolOutput = approveRes?.ok
          ? {
              ok: true,
              approved: true,
              approvalId,
              result: approveRes.result,
            }
          : {
              ok: false,
              approved: true,
              approvalId,
              code: approveRes?.code || 'APPROVAL_EXECUTION_ERROR',
              message: approveRes?.reason || '已批准但执行失败',
            };
      } else {
        if (gatewayController && typeof gatewayController.rejectRequest === 'function') {
          gatewayController.rejectRequest(approvalId, {
            rejectedBy: 'ai-agent-operator',
            reason: '用户在 AI 工程助手对话中拒绝执行',
          });
        }
        toolOutput = {
          ok: false,
          rejected: true,
          approvalId,
          message: '用户已拒绝执行该高危操作，请勿重试同一危险操作，并向用户说明后续安全建议。',
        };
      }

      session.messages.push({
        role: 'tool',
        toolCallId: pending.callId,
        name: pending.toolName,
        content: JSON.stringify(toolOutput),
        timestamp: new Date().toISOString(),
      });

      const remaining = Array.isArray(pending.remainingToolCalls)
        ? pending.remainingToolCalls
        : [];
      const currentStep = pending.step || 1;
      const savedSystemPrompt = pending.systemPrompt;
      session.pendingApproval = null;
      saveSessionRecord(session);

      emit('tool_result', {
        callId: pending.callId,
        name: pending.toolName,
        ok: Boolean(toolOutput.ok),
        blocked: false,
        rejected: Boolean(toolOutput.rejected),
        approvalRequired: false,
        result: toolOutput,
        summary:
          decision === 'approve'
            ? toolOutput.ok
              ? '人工审批通过并执行成功'
              : `人工审批通过但执行失败：${toolOutput.message}`
            : '人工已拒绝执行',
        step: currentStep,
      });

      const nextStartStep = remaining.length > 0 ? currentStep : currentStep + 1;
      return await executeAgentLoop({
        session,
        profile,
        systemPrompt: savedSystemPrompt,
        startStep: nextStartStep,
        pendingToolCallsQueue: remaining.length > 0 ? remaining : null,
        signal,
        onEvent,
      });
    } catch (err) {
      emit('error', {
        message: err?.message || String(err),
        code: err?.code || 'AGENT_RESUME_ERROR',
      });
      throw err;
    }
  }

  return {
    getPresets,
    listProfiles,
    saveProfile,
    deleteProfile,
    activateProfile,
    testProfileConnection,
    listSessions,
    createSession,
    getSession,
    deleteSession,
    runChat,
    resumeAfterApproval,
  };
}
