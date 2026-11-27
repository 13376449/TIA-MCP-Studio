/**
 * 控制面 REST & SSE API 客户端封装（v3.0 含 AI Agent）
 */

const DEFAULT_TIMEOUT_MS = 15000;

async function request(method, path, body = undefined, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const fetchOpts = {
    method,
    headers: {
      Accept: options.accept || 'application/json'
    },
    signal: controller.signal
  };

  if (body !== undefined) {
    fetchOpts.headers['Content-Type'] = 'application/json';
    fetchOpts.body = JSON.stringify(body);
  }

  try {
    const res = await fetch(path, fetchOpts);
    const text = await res.text();

    if (options.rawText) {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      return text;
    }

    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
    }

    if (!res.ok) {
      const errMsg =
        (data && (data.error || data.message || data.reason)) ||
        `HTTP ${res.status} ${res.statusText}`;
      const err = new Error(errMsg);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`请求超时 (${timeoutMs}ms): ${method} ${path}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 解析 POST SSE 流式响应 (event: <type>\ndata: <json>\n\n)
 */
async function postSse(path, body, onEvent, signal) {
  const res = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream'
    },
    body: JSON.stringify(body),
    signal
  });

  if (!res.ok) {
    const text = await res.text();
    let msg = `HTTP ${res.status} ${res.statusText}`;
    try {
      const parsed = JSON.parse(text);
      msg = parsed.error || parsed.message || msg;
    } catch {
      if (text) msg = text;
    }
    throw new Error(msg);
  }

  if (!res.body) {
    throw new Error('响应不包含流式正文');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const dispatchBlock = (block) => {
    const lines = block.split(/\r?\n/);
    let eventType = 'message';
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventType = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed = rawData;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      // 保留原始文本
    }
    if (onEvent) {
      onEvent({ type: eventType, data: parsed });
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() || '';
    for (const part of parts) {
      if (part.trim()) dispatchBlock(part);
    }
  }
  if (buffer.trim()) {
    dispatchBlock(buffer);
  }
}

export const api = {
  getHealth: () => request('GET', '/api/health'),
  getEnvironment: () => request('GET', '/api/environment'),
  getCapabilities: () => request('GET', '/api/capabilities'),
  runDoctor: (slotsConfig) =>
    request('POST', '/api/doctor', slotsConfig ? { slotsConfig } : {}),
  resolveRoute: (payload) => request('POST', '/api/route/resolve', payload),

  getGatewayStatus: () => request('GET', '/api/gateway/status'),
  updateGatewayConfig: (config) => request('PUT', '/api/gateway/config', config),

  startWorker: (payload = {}) => request('POST', '/api/worker/start', payload),
  stopWorker: () => request('POST', '/api/worker/stop', {}),
  restartWorker: (payload = {}) => request('POST', '/api/worker/restart', payload),

  getPrewarmStatus: () => request('GET', '/api/prewarm/status'),
  startPrewarm: (version) => request('POST', '/api/prewarm/start', version ? { version } : {}),
  stopPrewarm: () => request('POST', '/api/prewarm/stop', {}),

  probeBridge: (version) =>
    request('POST', '/api/bridge/probe', version ? { version } : {}, { timeoutMs: 25000 }),

  getCatalog: ({ q = '', category = '', version = '' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    if (version) params.set('version', version);
    const qs = params.toString();
    return request('GET', `/api/catalog${qs ? `?${qs}` : ''}`);
  },
  getTemplates: () => request('GET', '/api/templates'),
  analyzeBlock: (payload) => request('POST', '/api/analyze/block', payload),

  invokeTool: (payload) =>
    request('POST', '/api/tools/invoke', payload, { timeoutMs: 30000 }),
  preflightScl: (payload) => request('POST', '/api/tools/preflight-scl', payload),
  preflightSource: (payload) => request('POST', '/api/tools/preflight', payload),
  convertTables: (payload) => request('POST', '/api/tables/convert', payload),

  approveRequest: (id) =>
    request('POST', `/api/approvals/${encodeURIComponent(id)}/approve`, {}),
  rejectRequest: (id, reason = '') =>
    request('POST', `/api/approvals/${encodeURIComponent(id)}/reject`, { reason }),

  listSnapshots: () => request('GET', '/api/snapshots'),
  createSnapshot: (payload) => request('POST', '/api/snapshots', payload),
  restoreSnapshot: (id, { dryRun = true } = {}) =>
    request('POST', `/api/snapshots/${encodeURIComponent(id)}/restore`, { dryRun }),

  getAudit: ({ limit = 100, level = '', toolName = '' } = {}) => {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (level) params.set('level', level);
    if (toolName) params.set('toolName', toolName);
    return request('GET', `/api/audit?${params.toString()}`);
  },
  exportAudit: (format = 'markdown') =>
    request('GET', `/api/audit/export?format=${encodeURIComponent(format)}`, undefined, {
      rawText: true,
      accept: format === 'json' ? 'application/json' : 'text/markdown'
    }),

  previewClientConfig: (client) =>
    request('GET', `/api/clients/preview?client=${encodeURIComponent(client)}`),
  syncClientConfig: (payload) => request('POST', '/api/clients/sync', payload),
  getPackagingInfo: () => request('GET', '/api/packaging/info'),

  // PROFINET 规划与防丢档自动保存守护 (v3.1)
  validateProfinet: (payload) => request('POST', '/api/profinet/validate', payload),
  applyProfinet: (payload) => request('POST', '/api/profinet/apply', payload),
  getAutosaveStatus: () => request('GET', '/api/autosave/status'),
  updateAutosaveConfig: (config) => request('PUT', '/api/autosave/config', config),
  triggerAutosave: () => request('POST', '/api/autosave/trigger', {}),

  // AI Agent REST & SSE
  getAgentPresets: () => request('GET', '/api/agent/presets'),
  listAgentProfiles: () => request('GET', '/api/agent/profiles'),
  saveAgentProfile: (profile) => request('POST', '/api/agent/profiles', profile),
  deleteAgentProfile: (id) =>
    request('DELETE', `/api/agent/profiles/${encodeURIComponent(id)}`),
  activateAgentProfile: (id) =>
    request('PUT', `/api/agent/profiles/${encodeURIComponent(id)}/activate`, {}),
  testAgentProfile: (profile) =>
    request('POST', '/api/agent/profiles/test', profile, { timeoutMs: 25000 }),

  listAgentSessions: () => request('GET', '/api/agent/sessions'),
  createAgentSession: (payload = {}) => request('POST', '/api/agent/sessions', payload),
  getAgentSession: (id) =>
    request('GET', `/api/agent/sessions/${encodeURIComponent(id)}`),
  deleteAgentSession: (id) =>
    request('DELETE', `/api/agent/sessions/${encodeURIComponent(id)}`),

  streamAgentChat: (payload, onEvent, signal) =>
    postSse('/api/agent/chat', payload, onEvent, signal),
  streamAgentResume: (payload, onEvent, signal) =>
    postSse('/api/agent/chat/resume', payload, onEvent, signal),

  connectLogStream({ onOpen, onMessage, onError }) {
    const es = new EventSource('/api/logs/stream');
    es.onopen = () => {
      if (onOpen) onOpen();
    };
    es.onmessage = (event) => {
      if (!onMessage) return;
      try {
        onMessage(JSON.parse(event.data));
      } catch {
        onMessage({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: event.data
        });
      }
    };
    es.addEventListener('log', (event) => {
      if (!onMessage) return;
      try {
        onMessage(JSON.parse(event.data));
      } catch {
        onMessage({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: event.data
        });
      }
    });
    es.onerror = (err) => {
      if (onError) onError(err);
    };
    return es;
  }
};
