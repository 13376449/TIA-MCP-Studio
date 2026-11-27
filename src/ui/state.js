/**
 * 轻量级全局状态管理（v3.0 含 AI Agent 共享会话与模型 Profile）
 */

const listeners = new Set();

export const store = {
  activeTab: 'home',
  health: null,

  environment: null,
  envLoading: false,
  envError: null,

  capabilities: null,
  capLoading: false,
  capError: null,

  prewarm: null,
  bridgeProbe: null,

  doctor: null,
  doctorLoading: false,
  doctorError: null,

  gateway: null,
  gatewayLoading: false,
  gatewayError: null,

  sseStatus: 'connecting',
  logs: [],
  maxLogs: 400,

  // 共享 AI Agent 状态（主工作台与右侧副驾抽屉共用）
  agent: {
    presets: [],
    profiles: [],
    activeProfileId: null,
    sessions: [],
    currentSessionId: null,
    /**
     * 当前展示的消息流：
     * { id, role: 'user'|'assistant', content, toolCalls: [], approval: null, error?: string }
     */
    messages: [],
    drawerOpen: false,
    streaming: false,
    abortController: null
  }
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(topic = '*') {
  for (const fn of listeners) {
    try {
      fn(store, topic);
    } catch (err) {
      console.error('状态订阅回调异常:', err);
    }
  }
}

export function appendLog(entry) {
  const normalized =
    typeof entry === 'string'
      ? { timestamp: new Date().toISOString(), level: 'info', message: entry }
      : {
          timestamp: entry.timestamp || entry.time || new Date().toISOString(),
          level: (entry.level || 'info').toLowerCase(),
          source: entry.source || entry.category || '',
          message: entry.message || JSON.stringify(entry)
        };

  store.logs.push(normalized);
  if (store.logs.length > store.maxLogs) {
    store.logs.splice(0, store.logs.length - store.maxLogs);
  }
  notify('logs');
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function showToast(message, type = 'info', durationMs = 3800) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button class="btn btn-ghost btn-sm" type="button" aria-label="关闭">✕</button>
  `;
  const closeBtn = toast.querySelector('button');
  const remove = () => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  };
  closeBtn.addEventListener('click', remove);
  container.appendChild(toast);

  if (durationMs > 0) {
    setTimeout(remove, durationMs);
  }
}
