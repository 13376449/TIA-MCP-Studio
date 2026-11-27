import { api } from '../api.js';
import { store, notify, escapeHtml, showToast } from '../state.js';

const DEFAULT_SLOTS = {
  v21: {
    label: 'TIA Portal V21（主力内置引擎）',
    enabled: true,
    engineType: 'builtin-openness-mcp',
    executablePath: 'upstream/TIA_Portal_Openness_MCP/runtime/v21/TiaMcpServer.exe',
    args: '--tia-major-version 21'
  },
  v20: {
    label: 'TIA Portal V20（预留 / Bridge 降级）',
    enabled: false,
    engineType: 'builtin-openness-mcp',
    executablePath: '',
    args: '--tia-major-version 20'
  },
  v16_19: {
    label: 'TIA Portal V16–V19（外部挂载 / Bridge）',
    enabled: false,
    engineType: 'external-mcp',
    executablePath: '',
    args: ''
  }
};

function getMergedSlots() {
  const fromGw = store.gateway?.slots || store.gateway?.config?.slots || {};
  const fromEnv = store.environment?.defaultSlots || {};
  const result = {};
  for (const key of ['v21', 'v20', 'v16_19']) {
    const base = DEFAULT_SLOTS[key];
    const envSlot = fromEnv[key] || {};
    const gwSlot = fromGw[key] || {};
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

export function initRouting(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">多版本与双引擎路由中心</h1>
        <p class="panel-desc">管理 V21 主力、V20 预留及 V16–V19 外部槽位，试算 .apXX 路由并实机探测 Universal Openness Bridge</p>
      </div>
      <div class="panel-actions">
        <button class="btn btn-primary" id="rt-btn-save" type="button">保存槽位与首选配置</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">默认首选版本与版本槽位配置</h2>
        <div class="flex-row">
          <label class="form-label" for="rt-preferred-version" style="margin:0;">首选版本：</label>
          <select class="select" id="rt-preferred-version" style="width:160px;">
            <option value="auto">auto（自动探测）</option>
            <option value="21">V21（主力）</option>
            <option value="20">V20（预留）</option>
            <option value="18">V16–V19（外部）</option>
          </select>
        </div>
      </div>

      <div class="grid-3" id="rt-slots-grid"></div>
    </div>

    <div class="grid-2">
      <!-- 工程路径路由试算器 -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">工程路径路由试算器</h2>
          <div class="flex-row">
            <button class="btn btn-sm" type="button" data-sample-path="D:\\Projects\\Line01\\Line01.ap21">.ap21</button>
            <button class="btn btn-sm" type="button" data-sample-path="D:\\Projects\\Legacy20\\Line20.ap20">.ap20</button>
            <button class="btn btn-sm" type="button" data-sample-path="D:\\Projects\\Old18\\Station.ap18">.ap18</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="rt-test-path">目标工程路径 (.apXX)</label>
          <input class="input mono" id="rt-test-path" type="text" value="D:\\Projects\\Demo\\Demo.ap21" placeholder="例如: D:\\Projects\\Plant\\Plant.ap21" />
        </div>
        <div class="form-group">
          <label class="form-label" for="rt-test-pref">覆盖首选版本（可选）</label>
          <select class="select" id="rt-test-pref">
            <option value="">跟随全局配置</option>
            <option value="21">强制指定 21</option>
            <option value="20">强制指定 20</option>
            <option value="18">强制指定 18 (V16–V19)</option>
          </select>
        </div>
        <button class="btn btn-primary mb-12" id="rt-btn-resolve" type="button">⇄ 试算路由结果</button>

        <div id="rt-resolve-result">
          <div class="state-box">输入工程路径并点击“试算路由结果”以验证版本匹配与双引擎路由。</div>
        </div>
      </div>

      <!-- Universal Openness Bridge 实机探测 -->
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Universal Openness Bridge 实机探测</h2>
          <span class="tag tag-info">全版本动态加载</span>
        </div>
        <p class="text-secondary" style="font-size:12px;margin-top:0;">
          通过 PowerShell + <span class="mono">AssemblyResolve</span> 反射加载对应版本的 <span class="mono">Siemens.Engineering*.dll</span> 并列出当前打开的博途项目。
        </p>
        <div class="flex-row mb-12">
          <select class="select" id="rt-bridge-ver" style="width:140px;">
            <option value="21">V21</option>
            <option value="20">V20</option>
            <option value="19">V19</option>
            <option value="18">V18</option>
            <option value="17">V17</option>
            <option value="16">V16</option>
          </select>
          <button class="btn btn-primary" id="rt-btn-bridge-probe" type="button">⚡ Universal Openness Bridge 实机探测</button>
        </div>

        <div id="rt-bridge-result">
          <div class="state-box">点击上方按钮执行真实 DLL 反射加载与打开项目探测。</div>
        </div>
      </div>
    </div>
  `;

  container.addEventListener('click', (e) => {
    const sampleBtn = e.target.closest('[data-sample-path]');
    if (sampleBtn) {
      const input = container.querySelector('#rt-test-path');
      if (input) input.value = sampleBtn.getAttribute('data-sample-path');
    }
  });

  const btnSave = container.querySelector('#rt-btn-save');
  btnSave.addEventListener('click', async () => {
    const preferredVersion = container.querySelector('#rt-preferred-version').value;
    const slots = {};
    for (const key of ['v21', 'v20', 'v16_19']) {
      const card = container.querySelector(`[data-slot-key="${key}"]`);
      if (!card) continue;
      const enabled = card.querySelector('.slot-enabled').checked;
      const engineType = card.querySelector('.slot-engine').value.trim();
      const executablePath = card.querySelector('.slot-exe').value.trim();
      const argsRaw = card.querySelector('.slot-args').value.trim();
      slots[key] = {
        enabled,
        engineType,
        executablePath,
        args: argsRaw ? argsRaw.split(/\s+/) : []
      };
    }

    btnSave.disabled = true;
    try {
      await api.updateGatewayConfig({ preferredVersion, slots });
      showToast('多版本槽位配置已保存', 'ok');
      await actions.loadGatewayStatus();
    } catch (err) {
      showToast(`保存配置失败: ${err.message}`, 'err');
    } finally {
      btnSave.disabled = false;
    }
  });

  const btnResolve = container.querySelector('#rt-btn-resolve');
  btnResolve.addEventListener('click', async () => {
    const projectPath = container.querySelector('#rt-test-path').value.trim();
    const prefOverride = container.querySelector('#rt-test-pref').value;
    const resultBox = container.querySelector('#rt-resolve-result');
    if (!projectPath) {
      showToast('请输入工程路径', 'warn');
      return;
    }

    btnResolve.disabled = true;
    resultBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在试算路由...</div>`;
    try {
      const slotsConfig = getMergedSlots();
      const payload = {
        projectPath,
        preferredVersion: prefOverride || container.querySelector('#rt-preferred-version').value,
        slotsConfig,
        runningProcesses: store.environment?.runningProcesses || []
      };
      const res = await api.resolveRoute(payload);
      const warnings = Array.isArray(res.warnings) ? res.warnings : [];
      resultBox.innerHTML = `
        <div class="card" style="background: var(--bg-elevated); margin: 0;">
          <div class="flex-between mb-8">
            <strong>路由匹配结果</strong>
            <span class="tag tag-ok mono">槽位: ${escapeHtml(res.slotKey || '-')} / V${escapeHtml(res.matchedVersion || '-')}</span>
          </div>
          <div class="kv-list">
            <div class="kv-item">
              <span class="kv-key">引擎类型</span>
              <span class="kv-val mono">${escapeHtml(res.engineType || '-')}</span>
            </div>
            <div class="kv-item">
              <span class="kv-key">可执行文件</span>
              <span class="kv-val mono">${escapeHtml(res.executablePath || '未配置')}</span>
            </div>
            <div class="kv-item">
              <span class="kv-key">启动参数</span>
              <span class="kv-val mono">${escapeHtml(Array.isArray(res.args) ? res.args.join(' ') : res.args || '-')}</span>
            </div>
            <div class="kv-item">
              <span class="kv-key">Openness 路径</span>
              <span class="kv-val mono">${escapeHtml(res.opennessPath || '-')}</span>
            </div>
            <div class="kv-item">
              <span class="kv-key">匹配依据</span>
              <span class="kv-val">${escapeHtml(res.reason || '-')}</span>
            </div>
          </div>
          ${
            warnings.length
              ? `<div class="mt-8">${warnings.map((w) => `<div class="tag tag-warn" style="display:block; margin-top:4px;">⚠ ${escapeHtml(w)}</div>`).join('')}</div>`
              : ''
          }
        </div>
      `;
    } catch (err) {
      resultBox.innerHTML = `<div class="state-box state-error">路由试算失败: ${escapeHtml(err.message)}</div>`;
    } finally {
      btnResolve.disabled = false;
    }
  });

  const btnBridgeProbe = container.querySelector('#rt-btn-bridge-probe');
  btnBridgeProbe.addEventListener('click', async () => {
    const version = container.querySelector('#rt-bridge-ver').value;
    const resultBox = container.querySelector('#rt-bridge-result');
    btnBridgeProbe.disabled = true;
    resultBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在通过 Universal Openness Bridge 探测 V${escapeHtml(version)}...</div>`;
    try {
      const res = await api.probeBridge(version);
      store.bridgeProbe = res;
      notify('bridge');
      const loadedDlls = Array.isArray(res.loadedAssemblies || res.dlls) ? res.loadedAssemblies || res.dlls : [];
      const projects = Array.isArray(res.openProjects || res.projects) ? res.openProjects || res.projects : [];
      resultBox.innerHTML = `
        <div class="card" style="background: var(--bg-elevated); margin: 0;">
          <div class="flex-between mb-8">
            <strong>Bridge 探测结果 (V${escapeHtml(res.version || version)})</strong>
            ${res.ok ? '<span class="tag tag-ok">加载成功</span>' : '<span class="tag tag-err">加载失败</span>'}
          </div>
          <div class="kv-list">
            <div class="kv-item">
              <span class="kv-key">Openness DLL</span>
              <span class="kv-val mono">${escapeHtml(res.opennessPath || res.assemblyPath || '-')}</span>
            </div>
            <div class="kv-item">
              <span class="kv-key">已加载程序集</span>
              <span class="kv-val mono">${loadedDlls.length ? loadedDlls.map(escapeHtml).join(', ') : res.assemblyFullName || '-'}</span>
            </div>
            <div class="kv-item">
              <span class="kv-key">打开的博途项目 (${projects.length})</span>
              <span class="kv-val mono">${
                projects.length
                  ? projects.map((p) => escapeHtml(typeof p === 'string' ? p : p.name || p.path || JSON.stringify(p))).join('<br>')
                  : '无正在运行的打开项目'
              }</span>
            </div>
          </div>
          ${res.message ? `<div class="text-secondary mt-8" style="font-size:12px;">${escapeHtml(res.message)}</div>` : ''}
        </div>
      `;
      showToast(`Bridge V${version} 探测完成`, res.ok ? 'ok' : 'warn');
    } catch (err) {
      resultBox.innerHTML = `<div class="state-box state-error">Bridge 探测失败: ${escapeHtml(err.message)}</div>`;
      showToast(`Bridge 探测失败: ${err.message}`, 'err');
    } finally {
      btnBridgeProbe.disabled = false;
    }
  });

  renderRouting(container);
}

export function renderRouting(container) {
  const grid = container.querySelector('#rt-slots-grid');
  const prefSelect = container.querySelector('#rt-preferred-version');
  if (!grid || !prefSelect) return;

  const pref = store.gateway?.preferredVersion || store.gateway?.config?.preferredVersion || 'auto';
  if ([...prefSelect.options].some((o) => o.value === String(pref))) {
    prefSelect.value = String(pref);
  }

  const slots = getMergedSlots();
  grid.innerHTML = ['v21', 'v20', 'v16_19']
    .map((key) => {
      const s = slots[key];
      const badge =
        key === 'v21'
          ? '<span class="tag tag-ok">主力</span>'
          : key === 'v20'
            ? '<span class="tag tag-info">预留</span>'
            : '<span class="tag tag-warn">外部挂载</span>';
      return `
        <div class="card" data-slot-key="${key}" style="background: var(--bg-elevated); margin-bottom: 0;">
          <div class="flex-between mb-12">
            <strong style="font-size:13px;">${escapeHtml(s.label)}</strong>
            ${badge}
          </div>
          <div class="form-group">
            <label class="checkbox-row">
              <input type="checkbox" class="slot-enabled" ${s.enabled ? 'checked' : ''} />
              <span>启用此版本槽位</span>
            </label>
          </div>
          <div class="form-group">
            <label class="form-label">引擎类型</label>
            <input type="text" class="input mono slot-engine" value="${escapeHtml(s.engineType)}" />
          </div>
          <div class="form-group">
            <label class="form-label">可执行文件路径</label>
            <input type="text" class="input mono slot-exe" value="${escapeHtml(s.executablePath)}" placeholder="例如: C:\\Tools\\TiaMcpServer.exe" />
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label">启动参数 (空格分隔)</label>
            <input type="text" class="input mono slot-args" value="${escapeHtml(s.argsText)}" placeholder="--tia-major-version 21" />
          </div>
        </div>
      `;
    })
    .join('');
}
