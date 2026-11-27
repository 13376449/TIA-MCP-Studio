import { api } from '../api.js';
import { escapeHtml, showToast } from '../state.js';

const CLIENTS = [
  { id: 'antigravity', label: 'Antigravity', desc: 'Google Antigravity IDE (mcp_config.json)' },
  { id: 'claude', label: 'Claude Desktop', desc: 'Anthropic Claude Desktop 配置' },
  { id: 'cursor', label: 'Cursor', desc: 'Cursor IDE MCP 配置' },
  { id: 'vscode', label: 'VS Code', desc: 'VS Code Copilot MCP 配置' }
];

let selectedClient = 'antigravity';
let previewData = null;
let previewLoading = false;
let previewError = null;

export function initClients(container) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">AI 客户端配置同步中心</h1>
        <p class="panel-desc">为 Antigravity、Claude Desktop、Cursor 与 VS Code 生成统一入口的 MCP 配置，支持 Dry-Run 校验与自动备份写入</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="cl-btn-refresh" type="button">↻ 重新生成预览</button>
      </div>
    </div>

    <div class="card">
      <div class="flex-row mb-12" id="cl-tabs">
        ${CLIENTS.map(
          (c) =>
            `<button class="btn ${c.id === selectedClient ? 'btn-primary' : ''}" type="button" data-client-id="${c.id}">${escapeHtml(c.label)}</button>`
        ).join('')}
      </div>

      <div id="cl-preview-body"></div>

      <div class="mt-12" style="border-top: 1px solid var(--border-subtle); padding-top: 12px;">
        <div class="form-group">
          <label class="form-label" for="cl-target-path">自定义目标写入路径（留空则使用客户端默认路径；建议先 Dry-Run 或测试写入临时路径）</label>
          <input class="input mono" id="cl-target-path" type="text" placeholder="例如: C:\\Temp\\mcp_config.json（留空使用预览中的默认路径）" />
        </div>
        <div class="flex-row">
          <button class="btn" id="cl-btn-dryrun" type="button">✦ Dry-Run 校验</button>
          <button class="btn btn-primary" id="cl-btn-sync" type="button">⬇ 写入同步（自动备份）</button>
        </div>
        <div id="cl-sync-result" class="mt-12"></div>
      </div>
    </div>
  `;

  container.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-client-id]');
    if (!tabBtn) return;
    selectedClient = tabBtn.getAttribute('data-client-id');
    for (const btn of container.querySelectorAll('[data-client-id]')) {
      btn.classList.toggle('btn-primary', btn.getAttribute('data-client-id') === selectedClient);
    }
    loadPreview(container);
  });

  container.querySelector('#cl-btn-refresh').addEventListener('click', () => loadPreview(container));

  const runSync = async (dryRun) => {
    const targetPath = container.querySelector('#cl-target-path').value.trim();
    const resultBox = container.querySelector('#cl-sync-result');
    const btnDry = container.querySelector('#cl-btn-dryrun');
    const btnSync = container.querySelector('#cl-btn-sync');

    btnDry.disabled = true;
    btnSync.disabled = true;
    resultBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在执行${dryRun ? ' Dry-Run 校验' : '配置写入与备份'}...</div>`;

    try {
      const payload = { client: selectedClient, dryRun };
      if (targetPath) payload.targetPath = targetPath;
      const res = await api.syncClientConfig(payload);
      showToast(dryRun ? 'Dry-Run 校验通过' : '客户端配置已同步写入', 'ok');
      resultBox.innerHTML = `
        <div class="card" style="background: var(--bg-elevated); margin:0;">
          <div class="flex-between mb-8">
            <strong>${dryRun ? 'Dry-Run 校验结果' : '同步写入结果'}</strong>
            <span class="tag tag-ok">成功</span>
          </div>
          <div class="kv-list">
            <div class="kv-item">
              <span class="kv-key">目标路径</span>
              <span class="kv-val mono">${escapeHtml(res.targetPath || res.path || targetPath || '-')}</span>
            </div>
            ${
              res.backupPath
                ? `<div class="kv-item">
                    <span class="kv-key">备份文件</span>
                    <span class="kv-val mono">${escapeHtml(res.backupPath)}</span>
                  </div>`
                : ''
            }
          </div>
          <pre class="code-block mt-8">${escapeHtml(JSON.stringify(res, null, 2))}</pre>
        </div>
      `;
    } catch (err) {
      showToast(`配置同步失败: ${err.message}`, 'err');
      resultBox.innerHTML = `<div class="state-box state-error">操作失败: ${escapeHtml(err.message)}</div>`;
    } finally {
      btnDry.disabled = false;
      btnSync.disabled = false;
    }
  };

  container.querySelector('#cl-btn-dryrun').addEventListener('click', () => runSync(true));
  container.querySelector('#cl-btn-sync').addEventListener('click', () => runSync(false));

  loadPreview(container);
}

async function loadPreview(container) {
  previewLoading = true;
  previewError = null;
  renderClients(container);
  try {
    previewData = await api.previewClientConfig(selectedClient);
  } catch (err) {
    previewError = err.message;
  } finally {
    previewLoading = false;
    renderClients(container);
  }
}

export function renderClients(container) {
  const body = container.querySelector('#cl-preview-body');
  if (!body) return;

  const clientMeta = CLIENTS.find((c) => c.id === selectedClient) || CLIENTS[0];

  if (previewLoading) {
    body.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在生成 ${escapeHtml(clientMeta.label)} 配置预览...</div>`;
    return;
  }
  if (previewError) {
    body.innerHTML = `<div class="state-box state-error">获取配置预览失败: ${escapeHtml(previewError)}</div>`;
    return;
  }
  if (!previewData) {
    body.innerHTML = `<div class="state-box">请选择客户端并点击“重新生成预览”。</div>`;
    return;
  }

  const defaultPath = previewData.targetPath || previewData.defaultPath || '-';
  const contentObj = previewData.config || previewData.content || previewData;
  const formattedJson =
    typeof contentObj === 'string' ? contentObj : JSON.stringify(contentObj, null, 2);

  body.innerHTML = `
    <div class="kv-list mb-12">
      <div class="kv-item">
        <span class="kv-key">当前客户端</span>
        <span class="kv-val">${escapeHtml(clientMeta.label)} — <span class="text-muted">${escapeHtml(clientMeta.desc)}</span></span>
      </div>
      <div class="kv-item">
        <span class="kv-key">默认配置文件路径</span>
        <span class="kv-val mono">${escapeHtml(defaultPath)}</span>
      </div>
    </div>
    <pre class="code-block">${escapeHtml(formattedJson)}</pre>
  `;
}
