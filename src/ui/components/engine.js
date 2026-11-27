import { api } from '../api.js';
import { store, notify, escapeHtml, showToast } from '../state.js';

const DEFAULT_SLOTS = {
  v21: {
    label: 'TIA Portal V21（主力内置引擎）',
    enabled: true,
    engineType: 'builtin-openness-mcp',
    executablePath: 'upstream/TIA_Portal_Openness_MCP/runtime/v21/TiaMcpServer.exe',
    args: '--tia-major-version 21',
    badge: '主力',
    badgeClass: 'tag-ok'
  },
  v20: {
    label: 'TIA Portal V20（预留 / Bridge 降级）',
    enabled: false,
    engineType: 'builtin-openness-mcp',
    executablePath: '',
    args: '--tia-major-version 20',
    badge: '预留',
    badgeClass: 'tag-info'
  },
  v17_19: {
    label: 'TIA Portal V17–V19（外部挂载 / Bridge）',
    enabled: false,
    engineType: 'external-mcp',
    executablePath: '',
    args: '',
    badge: '外部挂载',
    badgeClass: 'tag-warn'
  },
  v16: {
    label: 'TIA Portal V16（原生内置 Bridge 支持）',
    enabled: true,
    engineType: 'universal-openness-bridge',
    executablePath: 'src/bridge/openness-runner.ps1',
    args: '-Version 16',
    badge: '原生支持',
    badgeClass: 'tag-ok'
  }
};

function getMergedSlots() {
  const fromGw = store.gateway?.slots || store.gateway?.config?.slots || {};
  const fromEnv = store.environment?.defaultSlots || {};
  const result = {};
  for (const key of ['v21', 'v20', 'v17_19', 'v16']) {
    const base = DEFAULT_SLOTS[key];
    // 兼容旧键 v16_19
    const legacyEnv = key === 'v17_19' ? fromEnv.v16_19 || {} : {};
    const legacyGw = key === 'v17_19' ? fromGw.v16_19 || {} : {};
    const envSlot = { ...legacyEnv, ...(fromEnv[key] || {}) };
    const gwSlot = { ...legacyGw, ...(fromGw[key] || {}) };
    const rawArgs = gwSlot.args ?? envSlot.args ?? base.args;
    result[key] = {
      ...base,
      ...envSlot,
      ...gwSlot,
      argsText: Array.isArray(rawArgs) ? rawArgs.join(' ') : String(rawArgs || '')
    };
  }
  return result;
}

let autosaveState = null;

async function refreshAutosaveStatus(container) {
  const box = container.querySelector('#eng-autosave-status');
  try {
    const res = await api.getAutosaveStatus();
    autosaveState = res;
    const enabledEl = container.querySelector('#eng-as-enabled');
    const intervalEl = container.querySelector('#eng-as-interval');
    const snapEl = container.querySelector('#eng-as-snapshot');
    if (enabledEl) enabledEl.checked = Boolean(res.enabled);
    if (intervalEl && res.intervalMinutes !== undefined) intervalEl.value = res.intervalMinutes;
    if (snapEl) snapEl.checked = res.snapshotBeforeSave !== false;

    if (box) {
      box.innerHTML = `
        <div class="flex-row">
          ${res.enabled ? '<span class="tag tag-ok">守护已开启</span>' : '<span class="tag">守护未开启</span>'}
          <span class="text-secondary" style="font-size:12px;">
            上次保存: <span class="mono">${escapeHtml(res.lastSavedAt || '尚无记录')}</span>
            ${res.lastStatus ? `（${escapeHtml(res.lastStatus)}）` : ''}
          </span>
        </div>
      `;
    }
  } catch (err) {
    if (box) {
      box.innerHTML = `<span class="text-muted" style="font-size:12px;">自动保存状态暂不可用 (${escapeHtml(err.message)})</span>`;
    }
  }
}

export function initEngine(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">博途引擎与多版本路由</h1>
        <p class="panel-desc">管理 V21/V20/V17–V19/V16 全版本槽位，配置 TIA 防丢档定时自动保存守护，试算 .apXX 路由与实机探测 Bridge</p>
      </div>
      <div class="panel-actions">
        <span class="tag" id="eng-worker-badge">Worker: 未知</span>
        <button class="btn btn-ok btn-sm" id="eng-btn-start" type="button">▶ 启动 Worker</button>
        <button class="btn btn-warn btn-sm" id="eng-btn-restart" type="button">↻ 重启</button>
        <button class="btn btn-danger btn-sm" id="eng-btn-stop" type="button">■ 停止</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">多版本槽位配置（V21 / V20 / V17–V19 / V16 原生支持）</h2>
        <div class="flex-row">
          <label class="form-label" for="eng-preferred-version" style="margin:0;">首选版本：</label>
          <select class="select" id="eng-preferred-version" style="width:165px;">
            <option value="auto">auto（自动探测）</option>
            <option value="21">V21（主力）</option>
            <option value="20">V20（预留）</option>
            <option value="18">V17–V19（外部）</option>
            <option value="16">V16（原生 Bridge）</option>
          </select>
          <button class="btn btn-primary btn-sm" id="eng-btn-save" type="button">保存配置</button>
        </div>
      </div>

      <div class="grid-2" id="eng-slots-grid"></div>
    </div>

    <!-- TIA 防丢档定时自动保存守护 -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">TIA 防丢档定时自动保存守护 (Auto-Save Guard)</h2>
          <span class="card-subtitle">借鉴 tia_auto_save，定时通过 Bridge 触发工程安全保存并支持保存前自动快照</span>
        </div>
        <div id="eng-autosave-status"></div>
      </div>

      <div class="flex-row" style="gap:16px;">
        <label class="checkbox-row">
          <input type="checkbox" id="eng-as-enabled" />
          <span>启用定时自动保存</span>
        </label>
        <div class="flex-row">
          <label class="form-label" for="eng-as-interval" style="margin:0;">间隔（分钟）：</label>
          <input class="input mono" id="eng-as-interval" type="number" min="1" max="120" value="10" style="width:80px;" />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" id="eng-as-snapshot" checked />
          <span>保存前创建回滚快照</span>
        </label>
        <button class="btn btn-sm" id="eng-as-save-cfg" type="button">保存守护设置</button>
        <button class="btn btn-primary btn-sm" id="eng-as-trigger" type="button">⚡ 立即安全保存</button>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">工程路径 (.apXX) 路由试算器</h2>
          <div class="flex-row">
            <button class="btn btn-sm" type="button" data-sample-path="D:\\Projects\\Line01\\Line01.ap21">.ap21</button>
            <button class="btn btn-sm" type="button" data-sample-path="D:\\Projects\\Legacy20\\Line20.ap20">.ap20</button>
            <button class="btn btn-sm" type="button" data-sample-path="D:\\Projects\\Old18\\Station.ap18">.ap18</button>
            <button class="btn btn-sm" type="button" data-sample-path="D:\\Projects\\V16\\Cell16.ap16">.ap16</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="eng-test-path">目标工程路径</label>
          <input class="input mono" id="eng-test-path" type="text" value="D:\\Projects\\Demo\\Demo.ap21" />
        </div>
        <div class="form-group">
          <label class="form-label" for="eng-test-pref">覆盖首选版本（可选）</label>
          <select class="select" id="eng-test-pref">
            <option value="">跟随全局配置</option>
            <option value="21">强制指定 21</option>
            <option value="20">强制指定 20</option>
            <option value="18">强制指定 18 (V17–V19)</option>
            <option value="16">强制指定 16 (V16 原生)</option>
          </select>
        </div>
        <button class="btn btn-primary mb-12" id="eng-btn-resolve" type="button">⇄ 试算路由结果</button>
        <div id="eng-resolve-result">
          <div class="state-box">输入工程路径并点击“试算路由结果”。</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Universal Openness Bridge 实机探测</h2>
          <span class="tag tag-info">全版本动态反射</span>
        </div>
        <p class="text-secondary" style="font-size:12px;margin-top:0;">
          通过 PowerShell + <span class="mono">AssemblyResolve</span> 动态加载对应版本 <span class="mono">Siemens.Engineering*.dll</span> 并列出当前打开的博途项目。
        </p>
        <div class="flex-row mb-12">
          <select class="select" id="eng-bridge-ver" style="width:120px;">
            <option value="21">V21</option>
            <option value="20">V20</option>
            <option value="19">V19</option>
            <option value="18">V18</option>
            <option value="17">V17</option>
            <option value="16">V16</option>
          </select>
          <button class="btn btn-primary" id="eng-btn-bridge-probe" type="button">⚡ 执行 Bridge 实机探测</button>
        </div>
        <div id="eng-bridge-result">
          <div class="state-box">点击按钮实机验证 Openness DLL 加载与博途连接状态。</div>
        </div>
      </div>
    </div>
  `;

  const bindWorkerBtn = (id, fn, label) => {
    const btn = container.querySelector(id);
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await fn();
        showToast(`Worker ${label}成功`, 'ok');
        await actions.loadGatewayStatus();
      } catch (err) {
        showToast(`Worker ${label}失败: ${err.message}`, 'err');
      } finally {
        btn.disabled = false;
      }
    });
  };
  bindWorkerBtn('#eng-btn-start', () => api.startWorker(), '启动');
  bindWorkerBtn('#eng-btn-stop', () => api.stopWorker(), '停止');
  bindWorkerBtn('#eng-btn-restart', () => api.restartWorker(), '重启');

  container.addEventListener('click', (e) => {
    const sampleBtn = e.target.closest('[data-sample-path]');
    if (sampleBtn) {
      container.querySelector('#eng-test-path').value = sampleBtn.getAttribute('data-sample-path');
    }
  });

  container.querySelector('#eng-btn-save').addEventListener('click', async () => {
    const preferredVersion = container.querySelector('#eng-preferred-version').value;
    const slots = {};
    for (const key of ['v21', 'v20', 'v17_19', 'v16']) {
      const card = container.querySelector(`[data-slot-key="${key}"]`);
      if (!card) continue;
      const argsRaw = card.querySelector('.slot-args').value.trim();
      slots[key] = {
        enabled: card.querySelector('.slot-enabled').checked,
        engineType: card.querySelector('.slot-engine').value.trim(),
        executablePath: card.querySelector('.slot-exe').value.trim(),
        args: argsRaw ? argsRaw.split(/\s+/) : []
      };
    }
    try {
      await api.updateGatewayConfig({ preferredVersion, slots });
      showToast('博途版本槽位配置已保存', 'ok');
      await actions.loadGatewayStatus();
    } catch (err) {
      showToast(`保存配置失败: ${err.message}`, 'err');
    }
  });

  // Auto-Save 守护控制
  container.querySelector('#eng-as-save-cfg').addEventListener('click', async () => {
    const enabled = container.querySelector('#eng-as-enabled').checked;
    const intervalMinutes = Number(container.querySelector('#eng-as-interval').value) || 10;
    const snapshotBeforeSave = container.querySelector('#eng-as-snapshot').checked;
    try {
      await api.updateAutosaveConfig({ enabled, intervalMinutes, snapshotBeforeSave });
      showToast('自动保存守护配置已更新', 'ok');
      await refreshAutosaveStatus(container);
    } catch (err) {
      showToast(`更新自动保存配置失败: ${err.message}`, 'err');
    }
  });

  container.querySelector('#eng-as-trigger').addEventListener('click', async () => {
    const btn = container.querySelector('#eng-as-trigger');
    btn.disabled = true;
    try {
      const res = await api.triggerAutosave();
      showToast(res.message || '已触发安全保存', res.ok === false ? 'warn' : 'ok');
      await refreshAutosaveStatus(container);
    } catch (err) {
      showToast(`立即保存失败: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  });

  container.querySelector('#eng-btn-resolve').addEventListener('click', async () => {
    const projectPath = container.querySelector('#eng-test-path').value.trim();
    const prefOverride = container.querySelector('#eng-test-pref').value;
    const resultBox = container.querySelector('#eng-resolve-result');
    if (!projectPath) {
      showToast('请输入工程路径', 'warn');
      return;
    }
    resultBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在试算路由...</div>`;
    try {
      const res = await api.resolveRoute({
        projectPath,
        preferredVersion: prefOverride || container.querySelector('#eng-preferred-version').value,
        slotsConfig: getMergedSlots(),
        runningProcesses: store.environment?.runningProcesses || []
      });
      const warnings = Array.isArray(res.warnings) ? res.warnings : [];
      resultBox.innerHTML = `
        <div class="cap-item">
          <div class="flex-between mb-8">
            <strong>匹配结果</strong>
            <span class="tag tag-ok mono">${escapeHtml(res.slotKey || '-')} / V${escapeHtml(res.matchedVersion || '-')}</span>
          </div>
          <div class="kv-list">
            <div class="kv-item"><span class="kv-key">引擎类型</span><span class="kv-val mono">${escapeHtml(res.engineType || '-')}</span></div>
            <div class="kv-item"><span class="kv-key">可执行文件</span><span class="kv-val mono">${escapeHtml(res.executablePath || '未配置')}</span></div>
            <div class="kv-item"><span class="kv-key">启动参数</span><span class="kv-val mono">${escapeHtml(Array.isArray(res.args) ? res.args.join(' ') : res.args || '-')}</span></div>
            <div class="kv-item"><span class="kv-key">Openness</span><span class="kv-val mono">${escapeHtml(res.opennessPath || '-')}</span></div>
            <div class="kv-item"><span class="kv-key">依据</span><span class="kv-val">${escapeHtml(res.reason || '-')}</span></div>
          </div>
          ${warnings.map((w) => `<div class="tag tag-warn mt-8">⚠ ${escapeHtml(w)}</div>`).join('')}
        </div>
      `;
    } catch (err) {
      resultBox.innerHTML = `<div class="state-box state-error">路由试算失败: ${escapeHtml(err.message)}</div>`;
    }
  });

  container.querySelector('#eng-btn-bridge-probe').addEventListener('click', async () => {
    const version = container.querySelector('#eng-bridge-ver').value;
    const resultBox = container.querySelector('#eng-bridge-result');
    resultBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在探测 V${escapeHtml(version)}...</div>`;
    try {
      const res = await api.probeBridge(version);
      store.bridgeProbe = res;
      notify('bridge');
      const projects = Array.isArray(res.openProjects || res.projects) ? res.openProjects || res.projects : [];
      resultBox.innerHTML = `
        <div class="cap-item">
          <div class="flex-between mb-8">
            <strong>Bridge V${escapeHtml(res.version || version)}</strong>
            ${res.ok ? '<span class="tag tag-ok">加载成功</span>' : '<span class="tag tag-err">加载失败</span>'}
          </div>
          <div class="kv-list">
            <div class="kv-item"><span class="kv-key">Openness DLL</span><span class="kv-val mono">${escapeHtml(res.opennessPath || res.assemblyPath || '-')}</span></div>
            <div class="kv-item"><span class="kv-key">打开项目 (${projects.length})</span><span class="kv-val mono">${projects.length ? projects.map((p) => escapeHtml(typeof p === 'string' ? p : p.name || p.path || JSON.stringify(p))).join('<br>') : '无'}</span></div>
          </div>
        </div>
      `;
    } catch (err) {
      resultBox.innerHTML = `<div class="state-box state-error">Bridge 探测失败: ${escapeHtml(err.message)}</div>`;
    }
  });

  refreshAutosaveStatus(container);
  renderEngine(container);
}

export function renderEngine(container) {
  const badge = container.querySelector('#eng-worker-badge');
  const worker = store.gateway?.worker || {};
  const state = worker.state || worker.status || (worker.running ? 'running' : 'stopped');
  if (badge) {
    const pid = worker.pid ? ` (PID ${worker.pid})` : '';
    badge.className = `tag mono ${state === 'running' || state === 'ready' ? 'tag-ok' : ''}`;
    badge.textContent = `Worker: ${state}${pid}`;
  }

  const grid = container.querySelector('#eng-slots-grid');
  const prefSelect = container.querySelector('#eng-preferred-version');
  if (!grid || !prefSelect) return;

  const pref = store.gateway?.preferredVersion || store.gateway?.config?.preferredVersion || 'auto';
  if ([...prefSelect.options].some((o) => o.value === String(pref))) {
    prefSelect.value = String(pref);
  }

  const slots = getMergedSlots();
  grid.innerHTML = ['v21', 'v20', 'v17_19', 'v16']
    .map((key) => {
      const s = slots[key];
      return `
        <div class="cap-item" data-slot-key="${key}">
          <div class="flex-between mb-8">
            <strong style="font-size:12.5px;">${escapeHtml(s.label)}</strong>
            <span class="tag ${s.badgeClass}">${escapeHtml(s.badge)}</span>
          </div>
          <div class="form-group">
            <label class="checkbox-row">
              <input type="checkbox" class="slot-enabled" ${s.enabled ? 'checked' : ''} />
              <span>启用此槽位</span>
            </label>
          </div>
          <div class="form-group">
            <label class="form-label">引擎类型</label>
            <input type="text" class="input mono slot-engine" value="${escapeHtml(s.engineType)}" />
          </div>
          <div class="form-group">
            <label class="form-label">可执行文件路径</label>
            <input type="text" class="input mono slot-exe" value="${escapeHtml(s.executablePath)}" />
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">启动参数</label>
            <input type="text" class="input mono slot-args" value="${escapeHtml(s.argsText)}" />
          </div>
        </div>
      `;
    })
    .join('');
}
