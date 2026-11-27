import { api } from './api.js';
import { store, subscribe, notify, appendLog, escapeHtml, showToast } from './state.js';
import { icons } from './icons.js';
import { initHome, renderHome } from './components/home.js';
import {
  initAgentPanel,
  renderAgentPanel,
  initCopilotDrawer,
  renderCopilotDrawer,
  loadAgentBootstrap
} from './components/agentPanel.js';
import { initEngine, renderEngine } from './components/engine.js';
import { initToolbox } from './components/toolbox.js';
import { initSystem, renderSystem } from './components/system.js';

const panels = {
  home: document.getElementById('panel-home'),
  agent: document.getElementById('panel-agent'),
  engine: document.getElementById('panel-engine'),
  toolbox: document.getElementById('panel-toolbox'),
  system: document.getElementById('panel-system')
};

function switchTab(tabId) {
  store.activeTab = tabId;
  for (const btn of document.querySelectorAll('.nav-item')) {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
  }
  for (const [id, el] of Object.entries(panels)) {
    if (el) el.classList.toggle('active', id === tabId);
  }
}

const actions = {
  switchTab,
  async loadHealth() {
    try {
      store.health = await api.getHealth();
      notify('health');
    } catch (err) {
      store.health = { ok: false, error: err.message };
      notify('health');
    }
  },
  async loadEnvironment(toastOnDone = false) {
    store.envLoading = true;
    store.envError = null;
    notify('environment');
    try {
      store.environment = await api.getEnvironment();
      if (toastOnDone) showToast('本机博途环境扫描完成', 'ok');
    } catch (err) {
      store.envError = err.message;
      if (toastOnDone) showToast(`环境扫描失败: ${err.message}`, 'err');
    } finally {
      store.envLoading = false;
      notify('environment');
    }
  },
  async loadCapabilities() {
    store.capLoading = true;
    store.capError = null;
    notify('capabilities');
    try {
      store.capabilities = await api.getCapabilities();
    } catch (err) {
      store.capError = err.message;
    } finally {
      store.capLoading = false;
      notify('capabilities');
    }
  },
  async loadPrewarmStatus() {
    try {
      store.prewarm = await api.getPrewarmStatus();
      notify('prewarm');
    } catch {
      // 忽略预热查询失败
    }
  },
  async loadGatewayStatus(toastOnDone = false) {
    store.gatewayLoading = true;
    store.gatewayError = null;
    notify('gateway');
    try {
      store.gateway = await api.getGatewayStatus();
      if (Array.isArray(store.gateway?.logs) && store.logs.length === 0) {
        for (const item of store.gateway.logs) appendLog(item);
      }
      if (toastOnDone) showToast('网关状态已刷新', 'ok');
    } catch (err) {
      store.gatewayError = err.message;
      if (toastOnDone) showToast(`获取网关状态失败: ${err.message}`, 'err');
    } finally {
      store.gatewayLoading = false;
      notify('gateway');
    }
  },
  async refreshAll() {
    await Promise.all([
      actions.loadHealth(),
      actions.loadEnvironment(false),
      actions.loadCapabilities(),
      actions.loadPrewarmStatus(),
      actions.loadGatewayStatus(false),
      loadAgentBootstrap()
    ]);
  }
};

function mountStaticIcons() {
  const logoSlot = document.getElementById('brand-logo-slot');
  if (logoSlot) logoSlot.innerHTML = icons.logo();

  const refreshBtn = document.getElementById('btn-global-refresh');
  if (refreshBtn) refreshBtn.innerHTML = icons.refresh();

  const copilotIcon = document.getElementById('copilot-btn-icon');
  if (copilotIcon) copilotIcon.innerHTML = icons.ai();

  const logIcon = document.getElementById('bar-log-icon');
  if (logIcon) logIcon.innerHTML = icons.terminal();

  const navIconMap = {
    home: icons.home,
    agent: icons.ai,
    engine: icons.engine,
    toolbox: icons.toolbox,
    system: icons.shield
  };
  for (const el of document.querySelectorAll('[data-icon]')) {
    const fn = navIconMap[el.getAttribute('data-icon')];
    if (fn) el.innerHTML = fn();
  }
}

function updateChrome() {
  const gw = store.gateway || {};
  const env = store.environment || {};

  // 博途版本胶囊
  const topVer = document.getElementById('top-tia-version');
  if (topVer) {
    const activeVer =
      gw.activeVersion ||
      gw.boundVersion ||
      gw.preferredVersion ||
      (env.installations && env.installations[0] ? `V${env.installations[0].majorVersion}` : '未检出');
    topVer.textContent =
      String(activeVer).startsWith('V') || activeVer === 'auto' || activeVer === '未检出'
        ? activeVer
        : `V${activeVer}`;
  }

  // Worker 指示灯
  const worker = gw.worker || {};
  const wState = worker.state || worker.status || (worker.running ? 'running' : 'stopped');
  const wDot = document.getElementById('top-worker-dot');
  const wText = document.getElementById('top-worker-state');
  if (wDot && wText) {
    wDot.className = 'status-dot';
    if (wState === 'running' || wState === 'ready') {
      wDot.classList.add('dot-ok');
      wText.textContent = worker.pid ? `运行中(${worker.pid})` : '运行中';
    } else if (wState === 'starting' || wState === 'restarting') {
      wDot.classList.add('dot-warn');
      wText.textContent = wState;
    } else {
      wText.textContent = '待机';
    }
  }

  // 安全模式分段切换器
  const mode = gw.accessMode || gw.config?.accessMode || 'read-only';
  for (const btn of document.querySelectorAll('#top-mode-switcher [data-quick-mode]')) {
    btn.classList.toggle('active', btn.getAttribute('data-quick-mode') === mode);
  }

  // 待审批角标
  const rawApprovals = Array.isArray(gw.approvals)
    ? gw.approvals
    : Array.isArray(gw.pendingApprovals)
      ? gw.pendingApprovals
      : [];
  const pendingCount = rawApprovals.filter((a) => !a.status || a.status === 'pending').length;
  const badge = document.getElementById('nav-approval-badge');
  if (badge) {
    badge.textContent = String(pendingCount);
    badge.classList.toggle('hidden', pendingCount === 0);
  }

  // 侧边栏底部当前模型与预热状态
  const modelEl = document.getElementById('sidebar-active-model');
  if (modelEl) {
    const prof = (store.agent.profiles || []).find((p) => p.id === store.agent.activeProfileId);
    modelEl.textContent = prof ? prof.model : '未配置';
  }
  const pwEl = document.getElementById('sidebar-prewarm-status');
  if (pwEl) {
    const pwRunning = Boolean(store.prewarm?.running || store.prewarm?.active || store.prewarm?.state === 'running');
    pwEl.textContent = pwRunning ? `V${store.prewarm.version || '21'} 运行中` : '未启动';
    pwEl.className = `mono ${pwRunning ? 'text-ok' : 'text-muted'}`;
  }

  // 底部状态条：SSE / 最新日志 / 写锁 / 健康
  const sseDot = document.getElementById('bar-sse-dot');
  const sseText = document.getElementById('bar-sse-text');
  const drawerBadge = document.getElementById('drawer-sse-badge');
  if (sseDot && sseText) {
    sseDot.className = 'status-dot';
    if (store.sseStatus === 'open') {
      sseDot.classList.add('dot-ok');
      sseText.textContent = 'SSE 已连接';
    } else if (store.sseStatus === 'error') {
      sseDot.classList.add('dot-err');
      sseText.textContent = 'SSE 重连中';
    } else {
      sseText.textContent = 'SSE 连接中';
    }
  }
  if (drawerBadge) {
    drawerBadge.textContent = store.sseStatus === 'open' ? '已连接' : '连接中';
  }

  const latestEl = document.getElementById('bar-latest-log');
  if (latestEl && store.logs.length > 0) {
    const last = store.logs[store.logs.length - 1];
    latestEl.textContent = `[${last.level.toUpperCase()}] ${last.message}`;
  }

  const lockEl = document.getElementById('bar-lock-status');
  if (lockEl) {
    const lock = gw.writeLock || gw.lock;
    const locked = Boolean(lock && (lock.locked || lock.projectPath || lock.holder));
    lockEl.textContent = locked ? '锁定中' : '空闲';
    lockEl.className = `mono ${locked ? 'text-warn' : 'text-ok'}`;
  }

  const healthEl = document.getElementById('bar-health-text');
  if (healthEl) {
    const ok = store.health?.ok !== false;
    healthEl.textContent = ok ? '在线' : '离线';
    healthEl.className = `mono ${ok ? 'text-ok' : 'text-err'}`;
  }
}

function renderLogDrawer() {
  const terminal = document.getElementById('drawer-log-terminal');
  const filter = document.getElementById('drawer-log-filter')?.value || 'all';
  if (!terminal) return;

  const filtered = filter === 'all' ? store.logs : store.logs.filter((l) => l.level === filter);
  if (filtered.length === 0) {
    terminal.innerHTML = `<div class="text-muted" style="padding:10px;">暂无日志记录...</div>`;
    return;
  }
  terminal.innerHTML = filtered
    .map(
      (l) => `
    <div class="log-line">
      <span class="log-ts">${escapeHtml(String(l.timestamp).replace('T', ' ').slice(0, 19))}</span>
      <span class="log-lvl log-lvl-${escapeHtml(l.level)}">[${escapeHtml(l.level.toUpperCase())}]</span>
      <span class="log-msg">${escapeHtml(l.message)}</span>
    </div>
  `
    )
    .join('');
  terminal.scrollTop = terminal.scrollHeight;
}

function bootstrap() {
  mountStaticIcons();

  initHome(panels.home, actions);
  initAgentPanel(panels.agent);
  initEngine(panels.engine, actions);
  initToolbox(panels.toolbox, actions);
  initSystem(panels.system, actions);

  const copilotDrawer = document.getElementById('copilot-drawer');
  initCopilotDrawer(copilotDrawer);

  // 左侧导航切换
  document.getElementById('nav-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (btn) switchTab(btn.getAttribute('data-tab'));
  });

  // 标题栏分段安全模式快捷切换
  document.getElementById('top-mode-switcher').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-quick-mode]');
    if (!btn) return;
    const targetMode = btn.getAttribute('data-quick-mode');
    try {
      await api.updateGatewayConfig({ accessMode: targetMode });
      showToast(`安全模式已切换为 ${targetMode}`, targetMode === 'full' ? 'warn' : 'ok');
      await actions.loadGatewayStatus();
    } catch (err) {
      showToast(`切换安全模式失败: ${err.message}`, 'err');
    }
  });

  // 标题栏刷新 & AI 副驾抽屉开关
  document.getElementById('btn-global-refresh').addEventListener('click', () => {
    actions.refreshAll().then(() => showToast('全量状态已刷新', 'ok'));
  });

  document.getElementById('btn-toggle-copilot').addEventListener('click', () => {
    store.agent.drawerOpen = !store.agent.drawerOpen;
    notify('agent');
  });

  // 底部日志抽屉控制
  const logDrawer = document.getElementById('log-drawer');
  document.getElementById('btn-toggle-log-drawer').addEventListener('click', () => {
    logDrawer.classList.toggle('hidden');
    if (!logDrawer.classList.contains('hidden')) renderLogDrawer();
  });
  document.getElementById('drawer-btn-close').addEventListener('click', () => logDrawer.classList.add('hidden'));
  document.getElementById('drawer-btn-clear').addEventListener('click', () => {
    store.logs = [];
    renderLogDrawer();
  });
  document.getElementById('drawer-log-filter').addEventListener('change', renderLogDrawer);

  // 订阅状态变更
  subscribe((_, topic) => {
    updateChrome();
    if (['environment', 'doctor', 'capabilities', 'prewarm', '*'].includes(topic)) {
      renderHome(panels.home);
    }
    if (['gateway', 'environment', 'bridge', '*'].includes(topic)) {
      renderEngine(panels.engine);
      renderSystem(panels.system);
    }
    if (topic === 'agent' || topic === '*') {
      renderAgentPanel(panels.agent);
      renderCopilotDrawer(copilotDrawer);
    }
    if (topic === 'logs' && !logDrawer.classList.contains('hidden')) {
      renderLogDrawer();
    }
  });

  api.connectLogStream({
    onOpen: () => {
      store.sseStatus = 'open';
      notify('logs');
    },
    onMessage: (entry) => appendLog(entry),
    onError: () => {
      store.sseStatus = 'error';
      notify('logs');
    }
  });

  actions.refreshAll();
}

bootstrap();
