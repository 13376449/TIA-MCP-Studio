import { api } from '../api.js';
import { escapeHtml, showToast } from '../state.js';

const SAMPLE_BLOCK_SCL = `FUNCTION_BLOCK "FB_PumpControl"
VERSION : 0.1
VAR_INPUT
    RunCmd : Bool;
    Fault : Bool;
END_VAR
VAR_OUTPUT
    PumpOut : Bool;
END_VAR
VAR_TEMP
    TempReady : Bool;
END_VAR
BEGIN
    // Network 1: 泵启停互锁逻辑
    #TempReady := #RunCmd AND NOT #Fault;
    #PumpOut := #TempReady;
END_FUNCTION_BLOCK`;

export function initBlueprints(container) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">工程蓝图与块解析</h1>
        <p class="panel-desc">浏览内置博途工程脚手架蓝图（PLC / HMI / Blueprints），离线解析 SimaticML XML / S7DCL / SCL 块接口与网络逻辑</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="bp-btn-refresh-tpl" type="button">↻ 刷新蓝图列表</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">内置工程脚手架蓝图 (templates/)</h2>
        <span class="tag tag-info" id="bp-tpl-count">加载中...</span>
      </div>
      <div id="bp-tpl-body"></div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">PLC 块源码离线解析器 (SimaticML XML / S7DCL / SCL)</h2>
        <div class="flex-row">
          <select class="select" id="bp-blk-format" style="width:120px;">
            <option value="auto">auto 自动识别</option>
            <option value="scl">SCL</option>
            <option value="s7dcl">S7DCL</option>
            <option value="xml">SimaticML XML</option>
          </select>
          <input type="file" id="bp-blk-file" accept=".scl,.s7dcl,.xml,.txt" class="hidden" />
          <button class="btn btn-sm" id="bp-btn-upload" type="button">上传本地文件</button>
          <button class="btn btn-primary btn-sm" id="bp-btn-analyze" type="button">✦ 解析块结构与逻辑</button>
        </div>
      </div>

      <div class="grid-2">
        <div>
          <div class="form-group">
            <label class="form-label" for="bp-blk-name">文件名（用于辅助识别格式）</label>
            <input class="input mono" id="bp-blk-name" type="text" value="FB_PumpControl.scl" />
          </div>
          <div class="form-group">
            <label class="form-label" for="bp-blk-content">块源码内容</label>
            <textarea class="textarea" id="bp-blk-content" rows="13"></textarea>
          </div>
        </div>

        <div id="bp-blk-result">
          <div class="state-box">粘贴或上传 XML / S7DCL / SCL 源码后，点击“解析块结构与逻辑”查看接口参数表与网络逻辑表达式。</div>
        </div>
      </div>
    </div>
  `;

  const contentEl = container.querySelector('#bp-blk-content');
  contentEl.value = SAMPLE_BLOCK_SCL;

  container.querySelector('#bp-btn-refresh-tpl').addEventListener('click', () => loadTemplates(container));

  container.querySelector('#bp-btn-upload').addEventListener('click', () => {
    container.querySelector('#bp-blk-file').click();
  });

  container.querySelector('#bp-blk-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    container.querySelector('#bp-blk-name').value = file.name;
    contentEl.value = text;
    showToast(`已载入文件 ${file.name}`, 'info');
  });

  container.querySelector('#bp-btn-analyze').addEventListener('click', async () => {
    const content = contentEl.value;
    const format = container.querySelector('#bp-blk-format').value;
    const fileName = container.querySelector('#bp-blk-name').value.trim();
    const resBox = container.querySelector('#bp-blk-result');

    if (!content.trim()) {
      showToast('请输入或上传块源码', 'warn');
      return;
    }

    resBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在解析块接口与网络逻辑...</div>`;
    try {
      const res = await api.analyzeBlock({ content, format, fileName });
      renderBlockAnalysis(resBox, res);
    } catch (err) {
      resBox.innerHTML = `<div class="state-box state-error">块解析失败: ${escapeHtml(err.message)}</div>`;
    }
  });

  loadTemplates(container);
}

async function loadTemplates(container) {
  const body = container.querySelector('#bp-tpl-body');
  const countBadge = container.querySelector('#bp-tpl-count');
  body.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在读取内置工程蓝图...</div>`;

  try {
    const res = await api.getTemplates();
    const items = Array.isArray(res) ? res : Array.isArray(res.templates) ? res.templates : Array.isArray(res.items) ? res.items : [];
    if (countBadge) countBadge.textContent = `${items.length} 个模板`;

    if (items.length === 0) {
      body.innerHTML = `<div class="state-box">未找到可用的工程脚手架模板。</div>`;
      return;
    }

    body.innerHTML = `
      <div class="cap-grid">
        ${items
          .map(
            (t) => `
          <div class="cap-item">
            <div class="flex-between mb-8">
              <strong style="font-size:12.5px;">${escapeHtml(t.name || t.id)}</strong>
              <span class="tag tag-info">${escapeHtml(t.category || t.type || 'blueprint')}</span>
            </div>
            <div class="text-secondary" style="font-size:11.5px;">${escapeHtml(t.description || t.summary || t.relativePath || t.path || '-')}</div>
            ${t.relativePath ? `<div class="text-muted mono mt-8" style="font-size:10.5px;">${escapeHtml(t.relativePath)}</div>` : ''}
          </div>
        `
          )
          .join('')}
      </div>
    `;
  } catch (err) {
    if (countBadge) countBadge.textContent = '加载失败';
    body.innerHTML = `<div class="state-box state-error">读取工程蓝图失败: ${escapeHtml(err.message)}</div>`;
  }
}

function renderBlockAnalysis(box, res) {
  const iface = res.interface || {};
  const sections = [
    ['Input', iface.input],
    ['Output', iface.output],
    ['InOut', iface.inOut],
    ['Static', iface.static],
    ['Temp', iface.temp]
  ].filter(([, list]) => Array.isArray(list) && list.length > 0);

  const networks = Array.isArray(res.networks) ? res.networks : [];

  box.innerHTML = `
    <div class="card" style="background: var(--bg-elevated); margin: 0; max-height: 480px; overflow-y: auto;">
      <div class="flex-between mb-12">
        <div>
          <strong class="mono">${escapeHtml(res.blockName || '未命名块')}</strong>
          <span class="tag tag-info mono" style="margin-left:6px;">${escapeHtml(res.blockType || '-')}</span>
          <span class="tag mono">${escapeHtml(res.language || res.format || '-')}</span>
        </div>
        ${res.stats ? `<span class="text-muted mono" style="font-size:11px;">网络: ${escapeHtml(networks.length)}</span>` : ''}
      </div>

      <h3 class="form-label">接口参数表</h3>
      ${
        sections.length === 0
          ? `<div class="text-muted mb-12" style="font-size:12px;">未解析出接口变量。</div>`
          : `<div class="table-wrap mb-12">
              <table class="data-table">
                <thead>
                  <tr><th>区域</th><th>变量名</th><th>数据类型</th><th>注释</th></tr>
                </thead>
                <tbody>
                  ${sections
                    .flatMap(([secName, vars]) =>
                      vars.map(
                        (v) => `
                        <tr>
                          <td><span class="tag">${escapeHtml(secName)}</span></td>
                          <td class="mono">${escapeHtml(v.name || '-')}</td>
                          <td class="mono">${escapeHtml(v.dataType || v.type || '-')}</td>
                          <td>${escapeHtml(v.comment || '-')}</td>
                        </tr>`
                      )
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
      }

      <h3 class="form-label">程序网络与强制触点告警</h3>
      ${
        networks.length === 0
          ? `<div class="text-muted" style="font-size:12px;">未检测到程序网络段。</div>`
          : networks
              .map((n) => {
                const warns = Array.isArray(n.warnings) ? n.warnings : [];
                return `
                  <div class="card" style="background: var(--bg-surface); padding: 10px; margin-bottom: 8px;">
                    <div class="flex-between mb-8">
                      <strong>Network ${escapeHtml(n.index ?? '-')} ${n.title ? `— ${escapeHtml(n.title)}` : ''}</strong>
                      ${warns.length ? `<span class="tag tag-warn">⚠ ${warns.length} 条告警</span>` : '<span class="tag tag-ok">正常</span>'}
                    </div>
                    ${n.summary ? `<div class="text-secondary" style="font-size:12px;">${escapeHtml(n.summary)}</div>` : ''}
                    ${n.expression ? `<pre class="code-block mt-8">${escapeHtml(n.expression)}</pre>` : ''}
                    ${warns.map((w) => `<div class="text-warn mt-8" style="font-size:11.5px;">⚠ ${escapeHtml(w)}</div>`).join('')}
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;
}
