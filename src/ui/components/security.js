import { api } from '../api.js';
import { store, escapeHtml, showToast } from '../state.js';

const MODES = [
  {
    id: 'read-only',
    title: '只读审计 (read-only)',
    badge: '默认最安全',
    desc: '物理拦截所有写入、删除、编译与下载操作，仅允许工程只读查询与诊断。'
  },
  {
    id: 'read-write',
    title: '受控写入 (read-write)',
    badge: '需预检与审批',
    desc: '允许受控写入操作，强制执行预检，高危操作需人工审批后放行。'
  },
  {
    id: 'full',
    title: '完全模式 (full)',
    badge: '高危慎用',
    desc: '放行全部 Openness 工具调用，仍保留单项目写会话互斥锁与完整审计日志。'
  }
];

function renderRiskBadge(riskLevel) {
  const r = String(riskLevel || 'high').toLowerCase();
  const labelMap = { low: '低风险', medium: '中风险', high: '高风险', critical: '极高危' };
  const cls = ['low', 'medium', 'high', 'critical'].includes(r) ? `risk-${r}` : 'risk-high';
  return `<span class="risk-badge ${cls}">${escapeHtml(labelMap[r] || r)}</span>`;
}

export function initSecurity(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">安全审核与风险审批</h1>
        <p class="panel-desc">切换全局 MCP 权限模式，查看单项目写锁，并在分级风险审批队列中审阅变更影响摘要后批准或拒绝</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="sec-btn-refresh" type="button">↻ 刷新状态</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">全局安全闸门模式</h2>
        <span class="card-subtitle">点击卡片即时切换并持久化</span>
      </div>
      <div class="mode-selector" id="sec-mode-selector"></div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">单项目写会话互斥锁</h2>
          <span id="sec-lock-badge" class="tag">检查中</span>
        </div>
        <div id="sec-lock-body"></div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">闸门策略选项</h2>
        </div>
        <div class="kv-list" id="sec-policy-body"></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">分级风险人工审批队列</h2>
        <span class="tag tag-warn" id="sec-approval-count">0 条待审批</span>
      </div>
      <div id="sec-approvals-body"></div>
    </div>
  `;

  container.querySelector('#sec-btn-refresh').addEventListener('click', () => actions.loadGatewayStatus(true));

  container.addEventListener('click', async (e) => {
    const modeCard = e.target.closest('[data-mode-id]');
    if (modeCard) {
      const targetMode = modeCard.getAttribute('data-mode-id');
      try {
        await api.updateGatewayConfig({ accessMode: targetMode });
        showToast(`安全模式已切换为 ${targetMode}`, targetMode === 'full' ? 'warn' : 'ok');
        await actions.loadGatewayStatus();
      } catch (err) {
        showToast(`切换安全模式失败: ${err.message}`, 'err');
      }
      return;
    }

    const approveBtn = e.target.closest('[data-approve-id]');
    if (approveBtn) {
      const id = approveBtn.getAttribute('data-approve-id');
      approveBtn.disabled = true;
      try {
        await api.approveRequest(id);
        showToast(`已批准操作请求 #${id}`, 'ok');
        await actions.loadGatewayStatus();
      } catch (err) {
        showToast(`批准失败: ${err.message}`, 'err');
        approveBtn.disabled = false;
      }
      return;
    }

    const rejectBtn = e.target.closest('[data-reject-id]');
    if (rejectBtn) {
      const id = rejectBtn.getAttribute('data-reject-id');
      rejectBtn.disabled = true;
      try {
        await api.rejectRequest(id, '操作员在控制台拒绝');
        showToast(`已拒绝操作请求 #${id}`, 'warn');
        await actions.loadGatewayStatus();
      } catch (err) {
        showToast(`拒绝失败: ${err.message}`, 'err');
        rejectBtn.disabled = false;
      }
    }
  });

  renderSecurity(container);
}

export function renderSecurity(container) {
  const modeContainer = container.querySelector('#sec-mode-selector');
  const lockBody = container.querySelector('#sec-lock-body');
  const lockBadge = container.querySelector('#sec-lock-badge');
  const policyBody = container.querySelector('#sec-policy-body');
  const approvalsBody = container.querySelector('#sec-approvals-body');
  const approvalCount = container.querySelector('#sec-approval-count');
  if (!modeContainer || !lockBody || !approvalsBody) return;

  const gw = store.gateway || {};
  const currentMode = gw.accessMode || gw.config?.accessMode || 'read-only';

  modeContainer.innerHTML = MODES.map((m) => {
    const activeClass = currentMode === m.id ? `active-${m.id}` : '';
    return `
      <button type="button" class="mode-card ${activeClass}" data-mode-id="${m.id}">
        <div class="mode-card-title">
          <span>${escapeHtml(m.title)}</span>
          <span class="mode-badge mode-${m.id}">${escapeHtml(m.badge)}</span>
        </div>
        <div class="mode-card-desc">${escapeHtml(m.desc)}</div>
      </button>
    `;
  }).join('');

  const lock = gw.writeLock || gw.lock || null;
  const isLocked = Boolean(lock && (lock.locked || lock.projectPath || lock.holder));
  if (lockBadge) {
    lockBadge.className = isLocked ? 'tag tag-warn' : 'tag tag-ok';
    lockBadge.textContent = isLocked ? '锁定中' : '空闲';
  }
  if (!isLocked) {
    lockBody.innerHTML = `<div class="state-box">当前无活跃写入会话锁，工程写入通道空闲。</div>`;
  } else {
    lockBody.innerHTML = `
      <div class="kv-list">
        <div class="kv-item">
          <span class="kv-key">锁定工程</span>
          <span class="kv-val mono">${escapeHtml(lock.projectPath || '-')}</span>
        </div>
        <div class="kv-item">
          <span class="kv-key">持有者 / 请求 ID</span>
          <span class="kv-val mono">${escapeHtml(lock.holder || lock.owner || lock.requestId || '-')}</span>
        </div>
        <div class="kv-item">
          <span class="kv-key">获取时间</span>
          <span class="kv-val mono">${escapeHtml(lock.acquiredAt || '-')}</span>
        </div>
      </div>
    `;
  }

  if (policyBody) {
    const preflightOn = gw.preflightEnabled ?? gw.preflightSclEnabled ?? gw.config?.preflightSclEnabled ?? true;
    const profile = gw.toolProfile || gw.config?.toolProfile || 'lite';
    policyBody.innerHTML = `
      <div class="kv-item">
        <span class="kv-key">当前生效模式</span>
        <span class="kv-val"><span class="mode-badge mode-${escapeHtml(currentMode)}">${escapeHtml(currentMode)}</span></span>
      </div>
      <div class="kv-item">
        <span class="kv-key">源码强制预检</span>
        <span class="kv-val">${preflightOn ? '<span class="tag tag-ok">已启用</span>' : '<span class="tag tag-warn">未启用</span>'}</span>
      </div>
      <div class="kv-item">
        <span class="kv-key">工具暴露 Profile</span>
        <span class="kv-val mono">${escapeHtml(profile)}</span>
      </div>
    `;
  }

  const rawApprovals = Array.isArray(gw.approvals)
    ? gw.approvals
    : Array.isArray(gw.pendingApprovals)
      ? gw.pendingApprovals
      : [];
  const pending = rawApprovals.filter((a) => !a.status || a.status === 'pending');

  if (approvalCount) {
    approvalCount.textContent = `${pending.length} 条待审批`;
    approvalCount.className = pending.length > 0 ? 'tag tag-warn' : 'tag';
  }

  if (store.gatewayLoading && !store.gateway) {
    approvalsBody.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在加载审批队列...</div>`;
  } else if (rawApprovals.length === 0) {
    approvalsBody.innerHTML = `<div class="state-box">当前没有待人工审批的高危操作请求。</div>`;
  } else {
    approvalsBody.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>请求 ID</th>
              <th>工具名称</th>
              <th>风险等级</th>
              <th>变更影响摘要</th>
              <th>状态</th>
              <th>参数</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            ${rawApprovals
              .map((item) => {
                const st = item.status || 'pending';
                const tagHtml =
                  st === 'pending'
                    ? '<span class="tag tag-warn">待审批</span>'
                    : st === 'approved'
                      ? '<span class="tag tag-ok">已批准</span>'
                      : '<span class="tag tag-err">已拒绝</span>';
                return `
                  <tr>
                    <td class="mono">${escapeHtml(item.id)}</td>
                    <td class="mono"><strong>${escapeHtml(item.toolName || item.tool || '-')}</strong></td>
                    <td>${renderRiskBadge(item.riskLevel)}</td>
                    <td style="max-width:260px;">${escapeHtml(item.impactSummary || '可能修改目标博途工程或 PLC 运行态')}</td>
                    <td>${tagHtml}</td>
                    <td class="mono" style="max-width:240px; word-break:break-all;">${escapeHtml(
                      typeof item.args === 'string' ? item.args : JSON.stringify(item.args || {})
                    )}</td>
                    <td>
                      ${
                        st === 'pending'
                          ? `<div class="flex-row">
                              <button class="btn btn-sm btn-ok" type="button" data-approve-id="${escapeHtml(item.id)}">✓ 批准</button>
                              <button class="btn btn-sm btn-danger" type="button" data-reject-id="${escapeHtml(item.id)}">✕ 拒绝</button>
                            </div>`
                          : '<span class="text-muted">已处理</span>'
                      }
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }
}
