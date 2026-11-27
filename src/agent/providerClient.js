/**
 * 多协议 AI 模型客户端（零外部依赖，基于 Node.js 原生 fetch）
 * 支持 OpenAI 兼容协议、Anthropic Messages 协议与 Google Gemini 协议
 */

import crypto from 'node:crypto';

const DEFAULT_TIMEOUT_MS = 120000;
const TEST_TIMEOUT_MS = 15000;

/**
 * 规范化基础 URL（去除末尾斜杠）
 * @param {string} baseUrl
 * @returns {string}
 */
function normalizeBaseUrl(baseUrl) {
  return String(baseUrl || '').trim().replace(/\/+$/, '');
}

/**
 * 安全解析 JSON 字符串
 * @param {unknown} value
 * @returns {Record<string, unknown>}
 */
function safeParseJsonObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  if (typeof value !== 'string' || !value.trim()) {
    return {};
  }
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : { value: parsed };
  } catch {
    return { _raw: value };
  }
}

/**
 * 通用 SSE 字节流解析器（兼容跨 chunk 拆行与 event/data 字段）
 * @param {ReadableStream<Uint8Array>} body
 * @returns {AsyncGenerator<{ event: string, data: string }>}
 */
async function* iterateSseEvents(body) {
  if (!body) return;
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let currentEvent = 'message';
  let dataLines = [];

  const flushEvent = () => {
    if (dataLines.length === 0) {
      currentEvent = 'message';
      return null;
    }
    const payload = {
      event: currentEvent,
      data: dataLines.join('\n'),
    };
    currentEvent = 'message';
    dataLines = [];
    return payload;
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIdx;
      while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
        const rawLine = buffer.slice(0, newlineIdx);
        buffer = buffer.slice(newlineIdx + 1);
        const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;

        if (line === '') {
          const evt = flushEvent();
          if (evt) yield evt;
          continue;
        }
        if (line.startsWith(':')) {
          continue;
        }
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim() || 'message';
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const rawLine of buffer.split(/\r?\n/)) {
        if (rawLine.startsWith('event:')) {
          currentEvent = rawLine.slice(6).trim() || 'message';
        } else if (rawLine.startsWith('data:')) {
          dataLines.push(rawLine.slice(5).trimStart());
        }
      }
    }
    const tail = flushEvent();
    if (tail) yield tail;
  } finally {
    reader.releaseLock();
  }
}

/**
 * 合并外部 AbortSignal 与超时控制
 * @param {AbortSignal} [externalSignal]
 * @param {number} timeoutMs
 */
function createTimeoutController(externalSignal, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`请求超时（超过 ${Math.round(timeoutMs / 1000)} 秒）`));
  }, timeoutMs);

  const onAbort = () => {
    controller.abort(externalSignal?.reason || new Error('请求已取消'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onAbort();
    } else {
      externalSignal.addEventListener('abort', onAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onAbort);
      }
    },
  };
}

/**
 * 构建带清晰错误信息的 HTTP 异常
 */
async function readHttpError(response, providerLabel) {
  let detail = '';
  try {
    detail = await response.text();
  } catch {
    detail = '';
  }
  const preview = detail.replace(/\s+/g, ' ').trim().slice(0, 300);
  const err = new Error(
    `${providerLabel} 接口返回错误 HTTP ${response.status}${preview ? `：${preview}` : ''}`,
  );
  err.statusCode = response.status;
  err.rawPreview = preview;
  return err;
}

/**
 * 将内部统一消息转换为 OpenAI Chat Completions 消息格式
 */
function toOpenAiMessages(messages, systemPrompt) {
  const result = [];
  if (systemPrompt) {
    result.push({ role: 'system', content: systemPrompt });
  }

  for (const msg of messages) {
    if (msg.role === 'system') {
      result.push({ role: 'system', content: String(msg.content || '') });
    } else if (msg.role === 'user') {
      result.push({ role: 'user', content: String(msg.content || '') });
    } else if (msg.role === 'assistant') {
      const entry = {
        role: 'assistant',
        content: msg.content || '',
      };
      if (Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
        entry.tool_calls = msg.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: {
            name: tc.name,
            arguments:
              typeof tc.arguments === 'string'
                ? tc.arguments
                : JSON.stringify(tc.arguments || {}),
          },
        }));
        if (!entry.content) {
          entry.content = null;
        }
      }
      result.push(entry);
    } else if (msg.role === 'tool') {
      result.push({
        role: 'tool',
        tool_call_id: msg.toolCallId,
        content:
          typeof msg.content === 'string'
            ? msg.content
            : JSON.stringify(msg.content ?? {}),
      });
    }
  }
  return result;
}

/**
 * 将内部统一消息转换为 Anthropic Messages 格式
 */
function toAnthropicMessages(messages) {
  const result = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      continue;
    }
    if (msg.role === 'user') {
      result.push({
        role: 'user',
        content: String(msg.content || ''),
      });
    } else if (msg.role === 'assistant') {
      const blocks = [];
      if (msg.content) {
        blocks.push({ type: 'text', text: String(msg.content) });
      }
      if (Array.isArray(msg.toolCalls)) {
        for (const tc of msg.toolCalls) {
          blocks.push({
            type: 'tool_use',
            id: tc.id,
            name: tc.name,
            input: safeParseJsonObject(tc.arguments),
          });
        }
      }
      result.push({
        role: 'assistant',
        content: blocks.length > 0 ? blocks : [{ type: 'text', text: '' }],
      });
    } else if (msg.role === 'tool') {
      const toolResultBlock = {
        type: 'tool_result',
        tool_use_id: msg.toolCallId,
        content:
          typeof msg.content === 'string'
            ? msg.content
            : JSON.stringify(msg.content ?? {}),
      };
      const prev = result[result.length - 1];
      if (prev && prev.role === 'user' && Array.isArray(prev.content)) {
        prev.content.push(toolResultBlock);
      } else {
        result.push({
          role: 'user',
          content: [toolResultBlock],
        });
      }
    }
  }

  return result;
}

/**
 * 将内部统一消息转换为 Gemini Contents 格式
 */
function toGeminiContents(messages) {
  const result = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      continue;
    }
    if (msg.role === 'user') {
      result.push({
        role: 'user',
        parts: [{ text: String(msg.content || '') }],
      });
    } else if (msg.role === 'assistant') {
      const parts = [];
      if (msg.content) {
        parts.push({ text: String(msg.content) });
      }
      if (Array.isArray(msg.toolCalls)) {
        for (const tc of msg.toolCalls) {
          parts.push({
            functionCall: {
              name: tc.name,
              args: safeParseJsonObject(tc.arguments),
            },
          });
        }
      }
      result.push({
        role: 'model',
        parts: parts.length > 0 ? parts : [{ text: '' }],
      });
    } else if (msg.role === 'tool') {
      let responseObj;
      if (typeof msg.content === 'string') {
        try {
          const parsed = JSON.parse(msg.content);
          responseObj =
            parsed && typeof parsed === 'object' && !Array.isArray(parsed)
              ? parsed
              : { result: parsed };
        } catch {
          responseObj = { result: msg.content };
        }
      } else {
        responseObj =
          msg.content && typeof msg.content === 'object'
            ? msg.content
            : { result: msg.content };
      }

      const part = {
        functionResponse: {
          name: msg.name,
          response: responseObj,
        },
      };
      const prev = result[result.length - 1];
      if (
        prev &&
        prev.role === 'user' &&
        Array.isArray(prev.parts) &&
        prev.parts.every((p) => p.functionResponse)
      ) {
        prev.parts.push(part);
      } else {
        result.push({
          role: 'user',
          parts: [part],
        });
      }
    }
  }

  return result;
}

/**
 * OpenAI 兼容协议流式对话
 */
async function streamOpenAi({ profile, messages, tools, systemPrompt, signal, onDelta }) {
  const baseUrl = normalizeBaseUrl(profile.baseUrl);
  const url = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  const headers = {
    'Content-Type': 'application/json',
  };
  if (profile.apiKey) {
    headers.Authorization = `Bearer ${profile.apiKey}`;
  }

  const body = {
    model: profile.model,
    messages: toOpenAiMessages(messages, systemPrompt),
    stream: true,
  };
  if (typeof profile.temperature === 'number') {
    body.temperature = profile.temperature;
  }
  if (Array.isArray(tools) && tools.length > 0) {
    body.tools = tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters || { type: 'object', properties: {} },
      },
    }));
    body.tool_choice = 'auto';
  }

  const timeout = createTimeoutController(signal, profile.timeoutMs || DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: timeout.signal,
    });

    if (!response.ok) {
      throw await readHttpError(response, 'OpenAI 兼容');
    }

    const contentType = response.headers.get('content-type') || '';
    // 若服务端返回非 SSE 的纯 JSON 响应，做兼容降级处理
    if (!contentType.includes('text/event-stream')) {
      const json = await response.json();
      const choice = json?.choices?.[0];
      const msg = choice?.message || {};
      const text = msg.content || '';
      if (text && typeof onDelta === 'function') {
        onDelta(text);
      }
      const toolCalls = Array.isArray(msg.tool_calls)
        ? msg.tool_calls.map((tc) => ({
            id: tc.id || crypto.randomUUID(),
            name: tc.function?.name || '',
            arguments: safeParseJsonObject(tc.function?.arguments),
          }))
        : [];
      return {
        content: text,
        toolCalls,
        usage: json?.usage || null,
        finishReason: choice?.finish_reason || 'stop',
      };
    }

    let content = '';
    let finishReason = 'stop';
    let usage = null;
    /** @type {Map<number, { id: string, name: string, argumentsStr: string }>} */
    const toolCallMap = new Map();

    for await (const evt of iterateSseEvents(response.body)) {
      if (evt.data === '[DONE]') break;
      let chunk;
      try {
        chunk = JSON.parse(evt.data);
      } catch {
        continue;
      }

      if (chunk.usage) {
        usage = chunk.usage;
      }
      const choice = chunk?.choices?.[0];
      if (!choice) continue;

      if (choice.finish_reason) {
        finishReason = choice.finish_reason;
      }

      const delta = choice.delta || {};
      if (typeof delta.content === 'string' && delta.content.length > 0) {
        content += delta.content;
        if (typeof onDelta === 'function') {
          onDelta(delta.content);
        }
      }

      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = typeof tc.index === 'number' ? tc.index : 0;
          if (!toolCallMap.has(idx)) {
            toolCallMap.set(idx, {
              id: tc.id || `call_${idx}_${crypto.randomUUID().slice(0, 8)}`,
              name: tc.function?.name || '',
              argumentsStr: '',
            });
          }
          const entry = toolCallMap.get(idx);
          if (tc.id) entry.id = tc.id;
          if (tc.function?.name) entry.name = tc.function.name;
          if (typeof tc.function?.arguments === 'string') {
            entry.argumentsStr += tc.function.arguments;
          }
        }
      }
    }

    const toolCalls = Array.from(toolCallMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, entry]) => ({
        id: entry.id,
        name: entry.name,
        arguments: safeParseJsonObject(entry.argumentsStr),
      }));

    return {
      content,
      toolCalls,
      usage,
      finishReason,
    };
  } finally {
    timeout.cleanup();
  }
}

/**
 * Anthropic Messages 协议流式对话
 */
async function streamAnthropic({ profile, messages, tools, systemPrompt, signal, onDelta }) {
  const baseUrl = normalizeBaseUrl(profile.baseUrl);
  const url = baseUrl.endsWith('/messages') ? baseUrl : `${baseUrl}/messages`;

  const headers = {
    'Content-Type': 'application/json',
    'anthropic-version': profile.anthropicVersion || '2023-06-01',
  };
  if (profile.apiKey) {
    headers['x-api-key'] = profile.apiKey;
  }

  const body = {
    model: profile.model,
    max_tokens: profile.maxTokens || 4096,
    messages: toAnthropicMessages(messages),
    stream: true,
  };
  if (systemPrompt) {
    body.system = systemPrompt;
  }
  if (typeof profile.temperature === 'number') {
    body.temperature = profile.temperature;
  }
  if (Array.isArray(tools) && tools.length > 0) {
    body.tools = tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters || { type: 'object', properties: {} },
    }));
  }

  const timeout = createTimeoutController(signal, profile.timeoutMs || DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: timeout.signal,
    });

    if (!response.ok) {
      throw await readHttpError(response, 'Anthropic');
    }

    let content = '';
    let finishReason = 'end_turn';
    let usage = null;
    /** @type {Map<number, { id: string, name: string, inputJson: string }>} */
    const toolUseBlocks = new Map();

    for await (const evt of iterateSseEvents(response.body)) {
      if (evt.data === '[DONE]') break;
      let chunk;
      try {
        chunk = JSON.parse(evt.data);
      } catch {
        continue;
      }

      const evtType = chunk.type || evt.event;

      if (evtType === 'message_start' && chunk.message?.usage) {
        usage = chunk.message.usage;
      } else if (evtType === 'content_block_start') {
        const block = chunk.content_block;
        const idx = typeof chunk.index === 'number' ? chunk.index : 0;
        if (block?.type === 'tool_use') {
          toolUseBlocks.set(idx, {
            id: block.id || `toolu_${crypto.randomUUID().slice(0, 8)}`,
            name: block.name || '',
            inputJson: '',
          });
        } else if (block?.type === 'text' && block.text) {
          content += block.text;
          if (typeof onDelta === 'function') onDelta(block.text);
        }
      } else if (evtType === 'content_block_delta') {
        const idx = typeof chunk.index === 'number' ? chunk.index : 0;
        const delta = chunk.delta || {};
        if (delta.type === 'text_delta' && typeof delta.text === 'string') {
          content += delta.text;
          if (typeof onDelta === 'function') {
            onDelta(delta.text);
          }
        } else if (delta.type === 'input_json_delta' && typeof delta.partial_json === 'string') {
          const entry = toolUseBlocks.get(idx);
          if (entry) {
            entry.inputJson += delta.partial_json;
          }
        }
      } else if (evtType === 'message_delta') {
        if (chunk.delta?.stop_reason) {
          finishReason = chunk.delta.stop_reason;
        }
        if (chunk.usage) {
          usage = { ...(usage || {}), ...chunk.usage };
        }
      } else if (evtType === 'error') {
        throw new Error(chunk.error?.message || 'Anthropic 流式响应返回错误');
      }
    }

    const toolCalls = Array.from(toolUseBlocks.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, entry]) => ({
        id: entry.id,
        name: entry.name,
        arguments: safeParseJsonObject(entry.inputJson),
      }));

    return {
      content,
      toolCalls,
      usage,
      finishReason,
    };
  } finally {
    timeout.cleanup();
  }
}

/**
 * Google Gemini 协议流式对话
 */
async function streamGemini({ profile, messages, tools, systemPrompt, signal, onDelta }) {
  const baseUrl = normalizeBaseUrl(profile.baseUrl);
  const modelName = encodeURIComponent(profile.model);
  const url = `${baseUrl}/models/${modelName}:streamGenerateContent?alt=sse`;

  const headers = {
    'Content-Type': 'application/json',
  };
  if (profile.apiKey) {
    headers['x-goog-api-key'] = profile.apiKey;
  }

  const body = {
    contents: toGeminiContents(messages),
  };
  if (systemPrompt) {
    body.systemInstruction = {
      parts: [{ text: systemPrompt }],
    };
  }
  if (typeof profile.temperature === 'number') {
    body.generationConfig = { temperature: profile.temperature };
  }
  if (Array.isArray(tools) && tools.length > 0) {
    body.tools = [
      {
        functionDeclarations: tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.parameters || { type: 'object', properties: {} },
        })),
      },
    ];
  }

  const timeout = createTimeoutController(signal, profile.timeoutMs || DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: timeout.signal,
    });

    if (!response.ok) {
      throw await readHttpError(response, 'Google Gemini');
    }

    let content = '';
    let finishReason = 'STOP';
    let usage = null;
    const toolCalls = [];

    const processCandidatePayload = (payload) => {
      if (payload.usageMetadata) {
        usage = payload.usageMetadata;
      }
      const candidate = payload?.candidates?.[0];
      if (!candidate) return;
      if (candidate.finishReason) {
        finishReason = candidate.finishReason;
      }
      const parts = candidate?.content?.parts;
      if (!Array.isArray(parts)) return;
      for (const part of parts) {
        if (typeof part.text === 'string' && part.text.length > 0) {
          content += part.text;
          if (typeof onDelta === 'function') {
            onDelta(part.text);
          }
        }
        if (part.functionCall) {
          toolCalls.push({
            id: part.functionCall.id || `gemini_${crypto.randomUUID().slice(0, 8)}`,
            name: part.functionCall.name || '',
            arguments: safeParseJsonObject(part.functionCall.args),
          });
        }
      }
    };

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/event-stream')) {
      const json = await response.json();
      if (Array.isArray(json)) {
        for (const item of json) processCandidatePayload(item);
      } else {
        processCandidatePayload(json);
      }
    } else {
      for await (const evt of iterateSseEvents(response.body)) {
        if (evt.data === '[DONE]') break;
        let chunk;
        try {
          chunk = JSON.parse(evt.data);
        } catch {
          continue;
        }
        processCandidatePayload(chunk);
      }
    }

    return {
      content,
      toolCalls,
      usage,
      finishReason,
    };
  } finally {
    timeout.cleanup();
  }
}

/**
 * 统一发起流式对话请求
 * @param {object} params
 * @param {object} params.profile 模型配置（含 protocol, baseUrl, apiKey, model, temperature）
 * @param {Array<object>} params.messages 内部统一消息历史
 * @param {Array<object>} [params.tools] 工具定义列表
 * @param {string} [params.systemPrompt] 系统提示词
 * @param {AbortSignal} [params.signal] 取消信号
 * @param {(text: string) => void} [params.onDelta] 增量文本回调
 */
export async function streamChat({
  profile,
  messages,
  tools = [],
  systemPrompt = '',
  signal,
  onDelta,
}) {
  if (!profile || !profile.baseUrl || !profile.model) {
    throw new Error('模型配置不完整：缺少 baseUrl 或 model。');
  }

  const protocol = String(profile.protocol || 'openai').toLowerCase();
  if (protocol === 'openai') {
    return streamOpenAi({ profile, messages, tools, systemPrompt, signal, onDelta });
  }
  if (protocol === 'anthropic') {
    return streamAnthropic({ profile, messages, tools, systemPrompt, signal, onDelta });
  }
  if (protocol === 'gemini') {
    return streamGemini({ profile, messages, tools, systemPrompt, signal, onDelta });
  }
  throw new Error(`不支持的 AI 协议类型：${profile.protocol}`);
}

/**
 * 测试模型 API 连通性
 * @param {object} profile
 * @returns {Promise<{ ok: boolean, latencyMs: number, model: string, message: string, rawPreview?: string }>}
 */
export async function testConnection(profile) {
  const startedAt = Date.now();
  const model = String(profile?.model || '').trim();
  const baseUrl = normalizeBaseUrl(profile?.baseUrl);
  const protocol = String(profile?.protocol || 'openai').toLowerCase();

  if (!baseUrl || !model) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      model,
      message: '请先填写完整的 Base URL 和模型名称。',
    };
  }

  const timeout = createTimeoutController(null, profile?.timeoutMs || TEST_TIMEOUT_MS);
  try {
    let url;
    const headers = { 'Content-Type': 'application/json' };
    let body;

    if (protocol === 'openai') {
      url = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
      if (profile.apiKey) headers.Authorization = `Bearer ${profile.apiKey}`;
      body = {
        model,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 16,
        stream: false,
      };
    } else if (protocol === 'anthropic') {
      url = baseUrl.endsWith('/messages') ? baseUrl : `${baseUrl}/messages`;
      if (profile.apiKey) headers['x-api-key'] = profile.apiKey;
      headers['anthropic-version'] = profile.anthropicVersion || '2023-06-01';
      body = {
        model,
        max_tokens: 16,
        messages: [{ role: 'user', content: 'ping' }],
        stream: false,
      };
    } else if (protocol === 'gemini') {
      url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
      if (profile.apiKey) headers['x-goog-api-key'] = profile.apiKey;
      body = {
        contents: [{ role: 'user', parts: [{ text: 'ping' }] }],
        generationConfig: { maxOutputTokens: 16 },
      };
    } else {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        model,
        message: `不支持的协议类型：${protocol}`,
      };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: timeout.signal,
    });

    const latencyMs = Date.now() - startedAt;
    const rawText = await response.text();
    const rawPreview = rawText.replace(/\s+/g, ' ').trim().slice(0, 240);

    if (!response.ok) {
      return {
        ok: false,
        latencyMs,
        model,
        message: `连接失败（HTTP ${response.status}）：${rawPreview || response.statusText}`,
        rawPreview,
      };
    }

    let previewText = rawPreview;
    try {
      const parsed = JSON.parse(rawText);
      if (protocol === 'openai') {
        previewText = parsed?.choices?.[0]?.message?.content || rawPreview;
      } else if (protocol === 'anthropic') {
        previewText = parsed?.content?.[0]?.text || rawPreview;
      } else if (protocol === 'gemini') {
        previewText = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || rawPreview;
      }
    } catch {
      // 保留原始预览
    }

    return {
      ok: true,
      latencyMs,
      model,
      message: `连接成功（${latencyMs} ms），模型 ${model} 响应正常。`,
      rawPreview: String(previewText || '').slice(0, 240),
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      model,
      message: `连接异常：${err?.message || String(err)}`,
    };
  } finally {
    timeout.cleanup();
  }
}
