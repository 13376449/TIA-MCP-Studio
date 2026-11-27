import { api } from '../api.js';
import { store, notify, escapeHtml, showToast } from '../state.js';

function renderStatusTag(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'pass' || s === 'ok' || s === 'passed' || s === 'healthy') {
    return '<span class="tag tag-ok">通过</span>';
  }
  if (s === 'warn' || s === 'warning') {
    return '<span class="tag tag-warn">警告</span>';
  }
  if (s === 'fail' || s === 'error' || s === 'failed') {
    return '<span class="tag tag-err">异常</span>';
  }
  return `<span class="tag">${escapeHtml(status || '未知')}</span>`;
}

function renderCapStatusTag(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'native') return '<span class="tag tag-ok mono">native</span>';
  if (s === 'bridge') return '<span class="tag tag-info mono">bridge</span>';
  return '<span class="tag tag-warn mono">unsupported</span>';
}

export function initHome(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">首页 · 快速开始</h1>
        <p class="panel-desc">5 秒掌握本机博途环境就绪状态、一步启动 AI 工程助手或执行 Doctor 体检与无界面预热</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="hm-btn-scan" type="button">↻ 扫描本机环境</button>
        <button class="btn btn-primary" id="hm-btn-doctor" type="button">✦ 一键 Doctor 体检</button>
      </div>
    </div>

    <!-- 一步到位快速操作卡片 -->
    <div class="grid-4 mb-12">
      <button class="quick-card" type="button" data-goto="agent">
        <div class="quick-card-title text-accent">✦ 打开 AI 工程助手</div>
        <div class="quick-card-desc">连接 DeepSeek / OpenAI / Claude 等模型，自动规划并调用博途工具</div>
      </button>
      <button class="quick-card" type="button" data-goto="engine">
        <div class="quick-card-title">⇄ 博途引擎与路由</div>
        <div class="quick-card-desc">管理 V21/V20/V16–V19 多版本槽位、Worker 启停与 Bridge 实机探测</div>
      </button>
      <button class="quick-card" type="button" data-goto="toolbox">
        <div class="quick-card-title">⌘ PLC 工具箱</div>
        <div class="quick-card-desc">蓝图模板、SimaticML/SCL 块解析、多格式预检修复与 238+ 工具调试</div>
      </button>
      <button class="quick-card" type="button" data-goto="system">
        <div class="quick-card-title">⛨ 安全与客户端同步</div>
        <div class="quick-card-desc">三级权限审批、快照回滚、审计导出与 Antigravity/Cursor 配置同步</div>
      </button>
    </div>

    <div id="hm-summary-row"></div>
    <div id="hm-prewarm-card"></div>
    <div id="hm-doctor-body"></div>
    <div id="hm-capability-card"></div>
    <div id="hm-env-detail"></div>
  `;

  container.addEventListener('click', async (e) => {
    const gotoBtn = e.target.closest('[data-goto]');
    if (gotoBtn) {
      actions.switchTab(gotoBtn.getAttribute('data-goto'));
      return;
    }

    const copyBtn = e.target.closest('[data-copy-cmd]');
    if (copyBtn) {
      const cmd = copyBtn.getAttribute('data-copy-cmd');
      try {
        await navigator.clipboard.writeText(cmd);
        showToast('已复制修复命令到剪贴板', 'ok');
      } catch {
        showToast('复制失败，请手动复制', 'warn');
      }
      return;
    }

    if (e.target.closest('#hm-btn-prewarm-start')) {
      const ver = container.querySelector('#hm-prewarm-ver')?.value || '21';
      try {
        store.prewarm = await api.startPrewarm(ver);
        showToast(`已启动 V${ver} 无界面预热`, 'ok');
        notify('prewarm');
      } catch (err) {
        showToast(`预热启动失败: ${err.message}`, 'err');
      }
      return;
    }

    if (e.target.closest('#hm-btn-prewarm-stop')) {
      try {
        store.prewarm = await api.stopPrewarm();
        showToast('已停止无界面预热', 'warn');
        notify('prewarm');
      } catch (err) {
        showToast(`停止预热失败: ${err.message}`, 'err');
      }
    }
  });

  container.querySelector('#hm-btn-scan').addEventListener('click', () => {
    actions.loadEnvironment(true);
    actions.loadCapabilities();
    actions.loadPrewarmStatus();
  });

  container.querySelector('#hm-btn-doctor').addEventListener('click', async () => {
    store.doctorLoading = true;
    store.doctorError = null;
    notify('doctor');
    try {
      const slotsConfig = store.gateway?.slots || store.gateway?.config?.slots || store.environment?.defaultSlots;
      store.doctor = await api.runDoctor(slotsConfig);
      showToast('Doctor 体检已完成', store.doctor?.ok ? 'ok' : 'warn');
    } catch (err) {
      store.doctorError = err.message;
      showToast(`Doctor 体检失败: ${err.message}`, 'err');
    } finally {
      store.doctorLoading = false;
      notify('doctor');
    }
  });

  renderHome(container);
}

export function renderHome(container) {
  const sumRow = container.querySelector('#hm-summary-row');
  const pwCard = container.querySelector('#hm-prewarm-card');
  const docBody = container.querySelector('#hm-doctor-body');
  const capCard = container.querySelector('#hm-capability-card');
  const envDetail = container.querySelector('#hm-env-detail');
  if (!sumRow || !pwCard || !docBody || !capCard || !envDetail) return;

  const env = store.environment;
  const installs = Array.isArray(env?.installations) ? env.installations : [];
  const primary = installs[0];
  const userGroup = env?.userGroup || {};
  const procs = Array.isArray(env?.runningProcesses) ? env.runningProcesses : [];

  // 1. 环境就绪状态一目了然
  sumRow.innerHTML = `
    <div class="grid-3">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">本机博途版本</h2>
          ${primary ? `<span class="tag tag-ok mono">V${escapeHtml(primary.majorVersion)} 就绪</span>` : '<span class="tag tag-warn">未检出</span>'}
        </div>
        <div class="text-secondary" style="font-size:12px;">
          ${
            primary
              ? `<div>${escapeHtml(primary.displayName)}</div><div class="mono text-muted mt-8">${escapeHtml(primary.opennessPath || primary.installPath)}</div>`
              : store.envLoading
                ? '<span class="spinner"></span> 正在扫描注册表...'
                : '未检测到 TIA Portal 安装目录'
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Openness 权限与白名单</h2>
          ${userGroup.inOpennessGroup ? '<span class="tag tag-ok">用户组正常</span>' : '<span class="tag tag-warn">待检查</span>'}
        </div>
        <div class="text-secondary" style="font-size:12px;">
          <div>匹配组: <span class="mono">${
            Array.isArray(userGroup.matchedGroups) && userGroup.matchedGroups.length
              ? userGroup.matchedGroups.map(escapeHtml).join(', ')
              : '未检测到'
          }</span></div>
          <div class="mt-8">AllowList 条目: <span class="mono">${Array.isArray(env?.allowList) ? env.allowList.length : 0} 条</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">运行中博途实例</h2>
          <span class="tag tag-info">${procs.length} 个进程</span>
        </div>
        <div class="text-secondary" style="font-size:12px;">
          ${
            procs.length
              ? procs.map((p) => `<div class="mono">PID ${escapeHtml(p.pid)} — V${escapeHtml(p.inferredVersion || '?')}</div>`).join('')
              : '当前无运行中的 Siemens.Automation.Portal.exe，可启动无界面预热加速连接。'
          }
        </div>
      </div>
    </div>
  `;

  // 2. 无界面预热卡片
  const pw = store.prewarm || {};
  const pwRunning = Boolean(pw.running || pw.active || pw.state === 'running');
  const detectedVersions = installs.map((i) => String(i.majorVersion));
  const supportedList = Array.isArray(pw.supportedVersions) && pw.supportedVersions.length
    ? pw.supportedVersions.map(String)
    : Array.from(new Set([...detectedVersions, '21', '20', '19', '18', '17', '16']));
  const selectedPwVer = String(pw.version || detectedVersions[0] || supportedList[0] || '21');

  pwCard.innerHTML = `
    <div class="card">
      <div class="flex-between">
        <div>
          <div class="flex-row">
            <h2 class="card-title">无界面预热 (Prewarm)</h2>
            ${pwRunning ? '<span class="tag tag-ok">运行中</span>' : '<span class="tag">未启动</span>'}
            ${pw.pid ? `<span class="tag tag-info mono">PID ${escapeHtml(pw.pid)}</span>` : ''}
          </div>
          <div class="card-subtitle mt-8">${escapeHtml(pw.message || '后台预加载 Openness 运行时，将冷启动 ~3 分钟降至秒级响应')}</div>
        </div>
        <div class="flex-row">
          <select class="select" id="hm-prewarm-ver" style="width:118px;">
            ${supportedList
              .map((v) => {
                const isInstalled = detectedVersions.includes(v);
                return `<option value="${escapeHtml(v)}" ${selectedPwVer === v ? 'selected' : ''}>V${escapeHtml(v)}${isInstalled ? ' (本机)' : ''}</option>`;
              })
              .join('')}
          </select>
          <button class="btn btn-ok btn-sm" id="hm-btn-prewarm-start" type="button">▶ 启动</button>
          <button class="btn btn-danger btn-sm" id="hm-btn-prewarm-stop" type="button">■ 停止</button>
        </div>
      </div>
    </div>
  `;

  // 3. Doctor 体检结果
  if (store.doctorLoading) {
    docBody.innerHTML = `<div class="card"><div class="state-box"><span class="spinner"></span> 正在执行 Doctor 环境体检...</div></div>`;
  } else if (store.doctorError) {
    docBody.innerHTML = `<div class="card"><div class="state-box state-error">Doctor 体检失败: ${escapeHtml(store.doctorError)}</div></div>`;
  } else if (store.doctor) {
    const doc = store.doctor;
    const checks = Array.isArray(doc.checks) ? doc.checks : [];
    docBody.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Doctor 体检报告</h2>
            <span class="card-subtitle">${escapeHtml(doc.summary || '')}</span>
          </div>
          <div class="flex-row">
            ${doc.score !== undefined ? `<span class="tag tag-info mono">评分 ${escapeHtml(doc.score)}</span>` : ''}
            ${doc.ok ? '<span class="tag tag-ok">就绪</span>' : '<span class="tag tag-warn">存在建议修复项</span>'}
          </div>
        </div>
        <div class="kv-list">
          ${checks
            .map(
              (c) => `
            <div class="cap-item">
              <div class="flex-between mb-8">
                <div class="flex-row">${renderStatusTag(c.status)}<strong>${escapeHtml(c.title || c.id)}</strong></div>
                ${c.fixCommand ? `<button class="btn btn-sm" type="button" data-copy-cmd="${escapeHtml(c.fixCommand)}">复制修复命令</button>` : ''}
              </div>
              <div class="text-secondary" style="font-size:12px;">${escapeHtml(c.detail || '')}</div>
              ${c.fixCommand ? `<pre class="code-block mt-8">${escapeHtml(c.fixCommand)}</pre>` : ''}
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  } else {
    docBody.innerHTML = '';
  }

  // 4. V16-V21 能力矩阵精简卡片
  if (store.capabilities) {
    const cap = store.capabilities;
    const features = Array.isArray(cap.features) ? cap.features : [];
    capCard.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">V16–V21 能力矩阵</h2>
            <span class="card-subtitle">已检出版本: ${(cap.detectedVersions || []).map((v) => `V${escapeHtml(v)}`).join(', ') || '无'}</span>
          </div>
          <span class="tag tag-info">${features.length} 项能力</span>
        </div>
        <div class="cap-grid">
          ${features
            .map(
              (f) => `
            <div class="cap-item">
              <div class="flex-between mb-8">
                <strong style="font-size:12px;">${escapeHtml(f.name || f.id)}</strong>
                ${renderCapStatusTag(f.status)}
              </div>
              <div class="text-muted" style="font-size:11px;">引擎: <span class="mono">${escapeHtml(f.engine || '-')}</span> ｜ 最低 V${escapeHtml(f.minVersion || '-')}</div>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  } else {
    capCard.innerHTML = '';
  }

  // 5. Openness DLL 详情（可折叠）
  if (installs.length > 0) {
    envDetail.innerHTML = `
      <details class="card" style="cursor:pointer;">
        <summary style="font-weight:600;">查看本机 Openness DLL 完整性与选件清单（共 ${installs.length} 个版本）</summary>
        <div class="mt-12">
          ${installs
            .map((inst) => {
              const dll = inst.dllStatus || {};
              return `
                <div class="cap-item mb-8">
                  <div class="flex-between mb-8">
                    <strong>${escapeHtml(inst.displayName)}</strong>
                    ${dll.complete ? '<span class="tag tag-ok">DLL 完整</span>' : '<span class="tag tag-err">DLL 缺失</span>'}
                  </div>
                  <div class="mono text-secondary" style="font-size:11.5px;">路径: ${escapeHtml(inst.opennessPath || '-')}</div>
                  <div class="mono text-muted mt-8" style="font-size:11px;">已检出: ${(dll.found || []).map(escapeHtml).join(', ') || '无'}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      </details>
    `;
  } else {
    envDetail.innerHTML = '';
  }
}
