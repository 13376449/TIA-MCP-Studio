import { api } from '../api.js';
import { escapeHtml, showToast } from '../state.js';

export function initSnapshots(container) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">快照回滚与审计报表</h1>
        <p class="panel-desc">管理工程写入前的自动/手动快照，支持 Dry-Run 预览与一键回滚，筛选全量审计轨迹并导出 Markdown / JSON 报表</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="sn-btn-refresh" type="button">↻ 刷新快照与审计</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">操作快照与回滚</h2>
        <div class="flex-row">
          <input class="input" id="sn-new-label" type="text" placeholder="快照标签（如：修改传送带前）" style="width:200px;" />
          <input class="input mono" id="sn-new-path" type="text" placeholder="目标路径（可选）" style="width:200px;" />
          <button class="btn btn-primary btn-sm" id="sn-btn-create" type="button">+ 创建快照</button>
        </div>
      </div>
      <div id="sn-list-body"></div>
      <div id="sn-restore-result" class="mt-12"></div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">全量审计轨迹</h2>
        <div class="flex-row">
          <select class="select" id="au-filter-level" style="width:110px;">
            <option value="">全部级别</option>
            <option value="info">INFO</option>
            <option value="warn">WARN</option>
            <option value="error">ERROR</option>
          </select>
          <input class="input" id="au-filter-tool" type="text" placeholder="按工具名过滤..." style="width:150px;" />
          <button class="btn btn-sm" id="au-btn-query" type="button">筛选</button>
          <button class="btn btn-sm btn-primary" id="au-btn-export-md" type="button">⬇ 导出 Markdown</button>
          <button class="btn btn-sm" id="au-btn-export-json" type="button">⬇ 导出 JSON</button>
        </div>
      </div>
      <div id="au-list-body"></div>
    </div>
  `;

  container.querySelector('#sn-btn-refresh').addEventListener('click', () => {
    loadSnapshots(container);
    loadAudit(container);
  });

  container.querySelector('#sn-btn-create').addEventListener('click', async () => {
    const label = container.querySelector('#sn-new-label').value.trim() || `手动快照_${new Date().toLocaleTimeString()}`;
    const targetPath = container.querySelector('#sn-new-path').value.trim();
    try {
      await api.createSnapshot({ label, targetPath, content: '', toolName: 'StudioUI' });
      showToast('操作快照已创建', 'ok');
      container.querySelector('#sn-new-label').value = '';
      await loadSnapshots(container);
    } catch (err) {
      showToast(`创建快照失败: ${err.message}`, 'err');
    }
  });

  container.addEventListener('click', async (e) => {
    const dryBtn = e.target.closest('[data-snap-dry]');
    const execBtn = e.target.closest('[data-snap-exec]');
    const targetBtn = dryBtn || execBtn;
    if (!targetBtn) return;

    const id = targetBtn.getAttribute(dryBtn ? 'data-snap-dry' : 'data-snap-exec');
    const dryRun = Boolean(dryBtn);
    const resultBox = container.querySelector('#sn-restore-result');
    targetBtn.disabled = true;
    try {
      const res = await api.restoreSnapshot(id, { dryRun });
      showToast(dryRun ? `快照 #${id} Dry-Run 校验完成` : `快照 #${id} 已执行回滚`, 'ok');
      resultBox.innerHTML = `<pre class="code-block">${escapeHtml(JSON.stringify(res, null, 2))}</pre>`;
    } catch (err) {
      showToast(`快照回滚失败: ${err.message}`, 'err');
      resultBox.innerHTML = `<div class="state-box state-error">回滚失败: ${escapeHtml(err.message)}</div>`;
    } finally {
      targetBtn.disabled = false;
    }
  });

  container.querySelector('#au-btn-query').addEventListener('click', () => loadAudit(container));

  const downloadExport = async (format) => {
    try {
      const content = await api.exportAudit(format);
      const blob = new Blob([content], {
        type: format === 'json' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tia-mcp-audit-${Date.now()}.${format === 'json' ? 'json' : 'md'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`已导出 ${format.toUpperCase()} 审计报告`, 'ok');
    } catch (err) {
      showToast(`导出报告失败: ${err.message}`, 'err');
    }
  };

  container.querySelector('#au-btn-export-md').addEventListener('click', () => downloadExport('markdown'));
  container.querySelector('#au-btn-export-json').addEventListener('click', () => downloadExport('json'));

  loadSnapshots(container);
  loadAudit(container);
}

async function loadSnapshots(container) {
  const body = container.querySelector('#sn-list-body');
  body.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在加载快照列表...</div>`;
  try {
    const res = await api.listSnapshots();
    const items = Array.isArray(res) ? res : Array.isArray(res.snapshots) ? res.snapshots : Array.isArray(res.items) ? res.items : [];
    if (items.length === 0) {
      body.innerHTML = `<div class="state-box">暂无操作快照记录。</div>`;
      return;
    }
    body.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>快照 ID</th>
              <th>标签</th>
              <th>关联工具</th>
              <th>目标路径</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (s) => `
              <tr>
                <td class="mono">${escapeHtml(s.id)}</td>
                <td><strong>${escapeHtml(s.label || '-')}</strong></td>
                <td class="mono">${escapeHtml(s.toolName || '-')}</td>
                <td class="mono">${escapeHtml(s.targetPath || '-')}</td>
                <td class="mono">${escapeHtml(s.createdAt || '-')}</td>
                <td>
                  <div class="flex-row">
                    <button class="btn btn-sm" type="button" data-snap-dry="${escapeHtml(s.id)}">Dry-Run</button>
                    <button class="btn btn-sm btn-warn" type="button" data-snap-exec="${escapeHtml(s.id)}">执行回滚</button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">加载快照失败: ${escapeHtml(err.message)}</div>`;
  }
}

async function loadAudit(container) {
  const body = container.querySelector('#au-list-body');
  const level = container.querySelector('#au-filter-level').value;
  const toolName = container.querySelector('#au-filter-tool').value.trim();
  body.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在加载审计轨迹...</div>`;

  try {
    const res = await api.getAudit({ limit: 100, level, toolName });
    const items = Array.isArray(res) ? res : Array.isArray(res.entries) ? res.entries : Array.isArray(res.items) ? res.items : [];
    if (items.length === 0) {
      body.innerHTML = `<div class="state-box">暂无匹配的审计记录。</div>`;
      return;
    }
    body.innerHTML = `
      <div class="table-wrap" style="max-height:360px; overflow-y:auto;">
        <table class="data-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>级别</th>
              <th>模式</th>
              <th>工具 / 动作</th>
              <th>结果 / 详情</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (a) => `
              <tr>
                <td class="mono">${escapeHtml(String(a.timestamp || '-').replace('T', ' ').slice(0, 19))}</td>
                <td><span class="tag ${a.level === 'error' ? 'tag-err' : a.level === 'warn' ? 'tag-warn' : 'tag-info'}">${escapeHtml(a.level || 'info')}</span></td>
                <td class="mono">${escapeHtml(a.mode || a.accessMode || '-')}</td>
                <td class="mono">${escapeHtml(a.toolName || a.action || '-')}</td>
                <td style="max-width:420px; word-break:break-all;">${escapeHtml(a.message || a.summary || JSON.stringify(a))}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">加载审计日志失败: ${escapeHtml(err.message)}</div>`;
  }
}
