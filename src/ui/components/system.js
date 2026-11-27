import { api } from '../api.js';
import { store, escapeHtml, showToast } from '../state.js';

const MODES = [
  { id: 'read-only', title: '只读审计 (read-only)', badge: '默认最安全', desc: '物理拦截所有写入、删除、编译与下载操作。' },
  { id: 'read-write', title: '受控写入 (read-write)', badge: '需预检与审批', desc: '强制执行预检，高危操作进入人工审批队列。' },
  { id: 'full', title: '完全模式 (full)', badge: '高危慎用', desc: '放行全部操作，仍保留单项目写锁与完整审计日志。' }
];

const CLIENTS = [
  { id: 'antigravity', label: 'Antigravity' },
  { id: 'claude', label: 'Claude Desktop' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'vscode', label: 'VS Code' }
];

const UPSTREAMS = [
  { name: 'TIA_Portal_Openness_MCP', license: 'MIT', desc: '200+ 工具、ScaffoldProject 蓝图、DescribeBlockLogic、S7DCL、预热、V21 运行时' },
  { name: 'tia-portal-mcp (Czarnak)', license: 'MIT', desc: '双进程隔离、Worker 自恢复、三级安全闸门、AssemblyResolve' },
  { name: 'tiaopen-mcp', license: 'MIT', desc: 'preflight_scl 编码/BOM/保留字预检规则' },
  { name: 'siemens/tia-portal-openness-code-snippets', license: 'MIT', desc: '西门子官方 Openness 标准代码模式' },
  { name: 'caprican/SimaticML', license: 'MIT', desc: 'SimaticML XML 块结构与网络逻辑离线解析' }
];

let selectedClient = 'antigravity';

export function initSystem(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">安全与系统</h1>
        <p class="panel-desc">三级安全闸门与风险审批、操作快照与审计报表、AI 客户端同步及单程序便携打包</p>
      </div>
    </div>

    <div class="subtabs" id="sys-subtabs">
      <button class="btn btn-primary" type="button" data-sys-tab="security">安全闸门与审批</button>
      <button class="btn" type="button" data-sys-tab="snapshots">快照与审计报表</button>
      <button class="btn" type="button" data-sys-tab="clients">AI 客户端同步</button>
      <button class="btn" type="button" data-sys-tab="packaging">便携打包与关于</button>
    </div>

    <!-- Tab 1: 安全闸门与审批 -->
    <div id="sys-pane-security">
      <div class="card">
        <div class="card-header"><h2 class="card-title">全局安全闸门模式</h2></div>
        <div class="mode-selector" id="sys-mode-selector"></div>
      </div>
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">单项目写锁与分级风险审批队列</h2>
          <div class="flex-row">
            <span class="tag" id="sys-lock-badge">空闲</span>
            <span class="tag tag-warn" id="sys-approval-count">0 条待审批</span>
          </div>
        </div>
        <div id="sys-approvals-body"></div>
      </div>
    </div>

    <!-- Tab 2: 快照与审计报表 -->
    <div id="sys-pane-snapshots" class="hidden">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">操作快照与回滚</h2>
          <div class="flex-row">
            <input class="input" id="sys-sn-label" type="text" placeholder="快照标签..." style="width:180px;" />
            <button class="btn btn-primary btn-sm" id="sys-sn-create" type="button">+ 创建快照</button>
            <button class="btn btn-sm" id="sys-sn-refresh" type="button">↻ 刷新</button>
          </div>
        </div>
        <div id="sys-sn-body"></div>
        <div id="sys-sn-result" class="mt-8"></div>
      </div>
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">全量审计轨迹</h2>
          <div class="flex-row">
            <button class="btn btn-sm btn-primary" id="sys-au-md" type="button">⬇ 导出 Markdown</button>
            <button class="btn btn-sm" id="sys-au-json" type="button">⬇ 导出 JSON</button>
          </div>
        </div>
        <div id="sys-au-body"></div>
      </div>
    </div>

    <!-- Tab 3: AI 客户端同步 -->
    <div id="sys-pane-clients" class="hidden">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">AI 客户端 MCP 配置预览与同步</h2>
          <div class="flex-row" id="sys-cl-tabs">
            ${CLIENTS.map((c) => `<button class="btn btn-sm ${c.id === selectedClient ? 'btn-primary' : ''}" type="button" data-client-id="${c.id}">${escapeHtml(c.label)}</button>`).join('')}
          </div>
        </div>
        <div id="sys-cl-preview"></div>
        <div class="mt-12">
          <div class="form-group">
            <label class="form-label">目标写入路径（留空使用默认路径）</label>
            <input class="input mono" id="sys-cl-path" type="text" placeholder="例如: C:\\Temp\\mcp_config.json" />
          </div>
          <div class="flex-row">
            <button class="btn btn-sm" id="sys-cl-dry" type="button">✦ Dry-Run 校验</button>
            <button class="btn btn-primary btn-sm" id="sys-cl-sync" type="button">⬇ 写入同步（自动备份）</button>
          </div>
          <div id="sys-cl-result" class="mt-8"></div>
        </div>
      </div>
    </div>

    <!-- Tab 4: 便携打包与关于 -->
    <div id="sys-pane-packaging" class="hidden">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">单程序便携打包状态</h2>
          <button class="btn btn-primary btn-sm" id="sys-pk-copy" type="button">复制 npm run build:portable</button>
        </div>
        <div id="sys-pk-body"></div>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="card-title">已融合 GitHub 开源生态 (MIT)</h2></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>项目</th><th>协议</th><th>融合能力</th></tr></thead>
            <tbody>
              ${UPSTREAMS.map((u) => `<tr><td class="mono"><strong>${escapeHtml(u.name)}</strong></td><td><span class="tag tag-ok">${escapeHtml(u.license)}</span></td><td>${escapeHtml(u.desc)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  const panes = ['security', 'snapshots', 'clients', 'packaging'];
  container.querySelector('#sys-subtabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sys-tab]');
    if (!btn) return;
    const tab = btn.getAttribute('data-sys-tab');
    for (const b of container.querySelectorAll('[data-sys-tab]')) {
      b.classList.toggle('btn-primary', b.getAttribute('data-sys-tab') === tab);
    }
    for (const p of panes) {
      container.querySelector(`#sys-pane-${p}`).classList.toggle('hidden', p !== tab);
    }
    if (tab === 'snapshots') { loadSnapshots(container); loadAudit(container); }
    if (tab === 'clients') loadClientPreview(container);
    if (tab === 'packaging') loadPackaging(container);
  });

  // 安全模式与审批操作
  container.addEventListener('click', async (e) => {
    const modeCard = e.target.closest('[data-mode-id]');
    if (modeCard) {
      const m = modeCard.getAttribute('data-mode-id');
      try {
        await api.updateGatewayConfig({ accessMode: m });
        showToast(`安全模式已切换为 ${m}`, m === 'full' ? 'warn' : 'ok');
        await actions.loadGatewayStatus();
      } catch (err) {
        showToast(`切换失败: ${err.message}`, 'err');
      }
      return;
    }

    const appBtn = e.target.closest('[data-approve-id]');
    if (appBtn) {
      appBtn.disabled = true;
      try {
        await api.approveRequest(appBtn.getAttribute('data-approve-id'));
        showToast('已批准执行', 'ok');
        await actions.loadGatewayStatus();
      } catch (err) {
        showToast(`批准失败: ${err.message}`, 'err');
      }
      return;
    }

    const rejBtn = e.target.closest('[data-reject-id]');
    if (rejBtn) {
      rejBtn.disabled = true;
      try {
        await api.rejectRequest(rejBtn.getAttribute('data-reject-id'), '操作员拒绝');
        showToast('已拒绝请求', 'warn');
        await actions.loadGatewayStatus();
      } catch (err) {
        showToast(`拒绝失败: ${err.message}`, 'err');
      }
      return;
    }

    const drySnap = e.target.closest('[data-snap-dry]');
    const execSnap = e.target.closest('[data-snap-exec]');
    if (drySnap || execSnap) {
      const id = (drySnap || execSnap).getAttribute(drySnap ? 'data-snap-dry' : 'data-snap-exec');
      try {
        const res = await api.restoreSnapshot(id, { dryRun: Boolean(drySnap) });
        container.querySelector('#sys-sn-result').innerHTML = `<pre class="code-block">${escapeHtml(JSON.stringify(res, null, 2))}</pre>`;
        showToast(drySnap ? 'Dry-Run 校验通过' : '已执行快照回滚', 'ok');
      } catch (err) {
        showToast(`回滚失败: ${err.message}`, 'err');
      }
      return;
    }

    const clBtn = e.target.closest('[data-client-id]');
    if (clBtn) {
      selectedClient = clBtn.getAttribute('data-client-id');
      for (const b of container.querySelectorAll('[data-client-id]')) {
        b.classList.toggle('btn-primary', b.getAttribute('data-client-id') === selectedClient);
      }
      loadClientPreview(container);
    }
  });

  // 快照与审计按钮
  container.querySelector('#sys-sn-refresh').addEventListener('click', () => { loadSnapshots(container); loadAudit(container); });
  container.querySelector('#sys-sn-create').addEventListener('click', async () => {
    const label = container.querySelector('#sys-sn-label').value.trim() || `快照_${Date.now()}`;
    try {
      await api.createSnapshot({ label, content: '', toolName: 'StudioUI' });
      container.querySelector('#sys-sn-label').value = '';
      showToast('快照已创建', 'ok');
      loadSnapshots(container);
    } catch (err) {
      showToast(`创建失败: ${err.message}`, 'err');
    }
  });
  const dlAudit = async (fmt) => {
    try {
      const text = await api.exportAudit(fmt);
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tia-audit-${Date.now()}.${fmt === 'json' ? 'json' : 'md'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`已导出 ${fmt.toUpperCase()} 报告`, 'ok');
    } catch (err) {
      showToast(`导出失败: ${err.message}`, 'err');
    }
  };
  container.querySelector('#sys-au-md').addEventListener('click', () => dlAudit('markdown'));
  container.querySelector('#sys-au-json').addEventListener('click', () => dlAudit('json'));

  // 客户端同步按钮
  const runSync = async (dryRun) => {
    const targetPath = container.querySelector('#sys-cl-path').value.trim();
    const resBox = container.querySelector('#sys-cl-result');
    try {
      const res = await api.syncClientConfig({ client: selectedClient, targetPath: targetPath || undefined, dryRun });
      resBox.innerHTML = `<pre class="code-block">${escapeHtml(JSON.stringify(res, null, 2))}</pre>`;
      showToast(dryRun ? 'Dry-Run 校验通过' : '配置已同步写入', 'ok');
    } catch (err) {
      resBox.innerHTML = `<div class="state-box state-error">${escapeHtml(err.message)}</div>`;
    }
  };
  container.querySelector('#sys-cl-dry').addEventListener('click', () => runSync(true));
  container.querySelector('#sys-cl-sync').addEventListener('click', () => runSync(false));

  container.querySelector('#sys-pk-copy').addEventListener('click', () => {
    navigator.clipboard.writeText('npm run build:portable').then(
      () => showToast('已复制构建命令', 'ok'),
      () => showToast('复制失败', 'warn')
    );
  });

  renderSystem(container);
}

export function renderSystem(container) {
  const modeBox = container.querySelector('#sys-mode-selector');
  const lockBadge = container.querySelector('#sys-lock-badge');
  const appCount = container.querySelector('#sys-approval-count');
  const appBody = container.querySelector('#sys-approvals-body');
  if (!modeBox || !appBody) return;

  const gw = store.gateway || {};
  const mode = gw.accessMode || gw.config?.accessMode || 'read-only';
  modeBox.innerHTML = MODES.map(
    (m) => `
    <button type="button" class="mode-card ${mode === m.id ? `active-${m.id}` : ''}" data-mode-id="${m.id}">
      <div class="mode-card-title"><span>${escapeHtml(m.title)}</span><span class="mode-badge mode-${m.id}">${escapeHtml(m.badge)}</span></div>
      <div class="mode-card-desc">${escapeHtml(m.desc)}</div>
    </button>`
  ).join('');

  const lock = gw.writeLock || gw.lock;
  const locked = Boolean(lock && (lock.locked || lock.projectPath || lock.holder));
  if (lockBadge) {
    lockBadge.className = locked ? 'tag tag-warn' : 'tag tag-ok';
    lockBadge.textContent = locked ? `写锁: ${lock.projectPath || '锁定中'}` : '写锁: 空闲';
  }

  const list = Array.isArray(gw.approvals) ? gw.approvals : gw.pendingApprovals || [];
  const pending = list.filter((a) => !a.status || a.status === 'pending');
  if (appCount) appCount.textContent = `${pending.length} 条待审批`;

  appBody.innerHTML =
    list.length === 0
      ? `<div class="state-box">当前无待审批的高危操作。</div>`
      : `<div class="table-wrap"><table class="data-table">
          <thead><tr><th>ID</th><th>工具</th><th>风险</th><th>影响摘要</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>${list
            .map((a) => {
              const st = a.status || 'pending';
              return `<tr>
                <td class="mono">${escapeHtml(a.id)}</td>
                <td class="mono"><strong>${escapeHtml(a.toolName || a.tool)}</strong></td>
                <td><span class="risk-badge risk-${escapeHtml(a.riskLevel || 'high')}">${escapeHtml(a.riskLevel || 'high')}</span></td>
                <td>${escapeHtml(a.impactSummary || '-')}</td>
                <td>${st === 'pending' ? '<span class="tag tag-warn">待审批</span>' : st === 'approved' ? '<span class="tag tag-ok">已批准</span>' : '<span class="tag tag-err">已拒绝</span>'}</td>
                <td>${st === 'pending' ? `<button class="btn btn-sm btn-ok" data-approve-id="${escapeHtml(a.id)}">批准</button> <button class="btn btn-sm btn-danger" data-reject-id="${escapeHtml(a.id)}">拒绝</button>` : '-'}</td>
              </tr>`;
            })
            .join('')}</tbody>
        </table></div>`;
}

async function loadSnapshots(container) {
  const body = container.querySelector('#sys-sn-body');
  try {
    const res = await api.listSnapshots();
    const items = Array.isArray(res) ? res : res.snapshots || res.items || [];
    body.innerHTML = items.length === 0
      ? `<div class="state-box">暂无快照记录。</div>`
      : `<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>标签</th><th>时间</th><th>操作</th></tr></thead><tbody>${items
          .map((s) => `<tr><td class="mono">${escapeHtml(s.id)}</td><td>${escapeHtml(s.label)}</td><td class="mono">${escapeHtml(s.createdAt || '-')}</td><td><button class="btn btn-sm" data-snap-dry="${escapeHtml(s.id)}">Dry-Run</button> <button class="btn btn-sm btn-warn" data-snap-exec="${escapeHtml(s.id)}">回滚</button></td></tr>`)
          .join('')}</tbody></table></div>`;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">${escapeHtml(err.message)}</div>`;
  }
}

async function loadAudit(container) {
  const body = container.querySelector('#sys-au-body');
  try {
    const res = await api.getAudit({ limit: 80 });
    const items = Array.isArray(res) ? res : res.entries || res.items || [];
    body.innerHTML = items.length === 0
      ? `<div class="state-box">暂无审计日志。</div>`
      : `<div class="table-wrap" style="max-height:280px;overflow-y:auto;"><table class="data-table"><thead><tr><th>时间</th><th>级别</th><th>工具</th><th>详情</th></tr></thead><tbody>${items
          .map((a) => `<tr><td class="mono">${escapeHtml(String(a.timestamp || '-').replace('T', ' ').slice(0, 19))}</td><td><span class="tag">${escapeHtml(a.level || 'info')}</span></td><td class="mono">${escapeHtml(a.toolName || a.action || '-')}</td><td>${escapeHtml(a.message || a.summary || '-')}</td></tr>`)
          .join('')}</tbody></table></div>`;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">${escapeHtml(err.message)}</div>`;
  }
}

async function loadClientPreview(container) {
  const box = container.querySelector('#sys-cl-preview');
  box.innerHTML = `<div class="state-box"><span class="spinner"></span> 生成配置预览...</div>`;
  try {
    const res = await api.previewClientConfig(selectedClient);
    const json = JSON.stringify(res.config || res.content || res, null, 2);
    box.innerHTML = `<div class="text-muted mono mb-8" style="font-size:11.5px;">默认路径: ${escapeHtml(res.targetPath || res.defaultPath || '-')}</div><pre class="code-block">${escapeHtml(json)}</pre>`;
  } catch (err) {
    box.innerHTML = `<div class="state-box state-error">${escapeHtml(err.message)}</div>`;
  }
}

async function loadPackaging(container) {
  const body = container.querySelector('#sys-pk-body');
  try {
    const info = await api.getPackagingInfo();
    const built = Boolean(info.built || info.exists || info.portableExists);
    const exeArtifacts = Array.isArray(info.exeArtifacts) ? info.exeArtifacts : [];
    const formatSize = (bytes) => {
      if (typeof bytes !== 'number' || Number.isNaN(bytes)) return '-';
      if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
      if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${bytes} B`;
    };

    body.innerHTML = `
      <div class="kv-list mb-12">
        <div class="kv-item"><span class="kv-key">绿色便携包状态</span><span class="kv-val">${built ? '<span class="tag tag-ok">已构建就绪</span>' : '<span class="tag tag-warn">未构建</span>'}</span></div>
        <div class="kv-item"><span class="kv-key">便携包目录</span><span class="kv-val mono">${escapeHtml(info.outputDir || info.portableDir || 'dist/TIA-MCP-Studio-Portable')}</span></div>
        <div class="kv-item"><span class="kv-key">一键启动入口</span><span class="kv-val mono">${escapeHtml(info.entryScript || 'TIA-MCP-Studio.cmd')}</span></div>
      </div>

      <h3 class="form-label mb-8">正式 Windows EXE 打包产物 (dist/release/)</h3>
      ${
        exeArtifacts.length === 0
          ? `<div class="state-box">尚未检测到 .exe 打包产物，可执行 <span class="mono">npm run build:exe</span> 生成独立可执行文件。</div>`
          : `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>产物名称 / 类型</th>
                    <th>文件路径</th>
                    <th>文件体积</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  ${exeArtifacts
                    .map(
                      (art) => `
                    <tr>
                      <td><strong>${escapeHtml(art.name || art.type || 'Windows EXE')}</strong></td>
                      <td class="mono">${escapeHtml(art.path || art.filePath || '-')}</td>
                      <td class="mono">${escapeHtml(art.sizeFormatted || formatSize(art.sizeBytes ?? art.size))}</td>
                      <td>${art.exists !== false ? '<span class="tag tag-ok">就绪</span>' : '<span class="tag tag-warn">未生成</span>'}</td>
                    </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
      }
    `;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">${escapeHtml(err.message)}</div>`;
  }
}
