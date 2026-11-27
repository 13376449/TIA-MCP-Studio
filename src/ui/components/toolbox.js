import { api } from '../api.js';
import { escapeHtml, showToast } from '../state.js';

const SAMPLE_BLOCK = `FUNCTION_BLOCK "FB_Conveyor"
{ S7_Optimized_Access := 'TRUE' }
VERSION : 0.1
VAR_INPUT
    Start : Bool; // 启动信号（含中文注释）
    Stop : Bool;
END_VAR
VAR_OUTPUT
    MotorRun : Bool;
END_VAR
BEGIN
    IF #Start AND NOT #Stop THEN
        #MotorRun := TRUE;
    ELSE
        #MotorRun := FALSE;
    END_IF;
END_FUNCTION_BLOCK`;

const SAMPLE_CSV = `Name,DataType,LogicalAddress,Comment
StartBtn,Bool,%I0.0,启动按钮
MotorRun,Bool,%Q0.0,电机运行`;

const TOOL_PRESETS = [
  { name: 'Bootstrap', args: {} },
  { name: 'Doctor', args: {} },
  { name: 'GetProjectTree', args: { maxDepth: 2 } },
  { name: 'FindTools', args: { query: 'block' } },
  { name: 'DescribeBlockLogic', args: { blockName: 'Main' } }
];

let lastPreflight = null;
let catalogLoaded = false;

export function initToolbox(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">PLC 工具箱</h1>
        <p class="panel-desc">内置工程蓝图、离线块逻辑解析、多格式预检修复与 CSV-JSON 互转、238+ 工具全景目录与调试台</p>
      </div>
    </div>

    <div class="subtabs" id="tb-subtabs">
      <button class="btn btn-primary" type="button" data-tb-tab="blueprints">工程蓝图</button>
      <button class="btn" type="button" data-tb-tab="analyze">块逻辑解析</button>
      <button class="btn" type="button" data-tb-tab="preflight">多格式预检与转换</button>
      <button class="btn" type="button" data-tb-tab="catalog">238+ 工具目录与调试</button>
      <button class="btn" type="button" data-tb-tab="profinet">PROFINET 网络规划</button>
    </div>

    <!-- Tab 1: 工程蓝图 -->
    <div id="tb-pane-blueprints">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">内置工程脚手架蓝图 (templates/)</h2>
          <div class="flex-row">
            <span class="tag tag-info" id="tb-tpl-count">加载中</span>
            <button class="btn btn-sm" id="tb-tpl-refresh" type="button">↻ 刷新</button>
          </div>
        </div>
        <div id="tb-tpl-body"></div>
      </div>
    </div>

    <!-- Tab 2: 块逻辑解析 -->
    <div id="tb-pane-analyze" class="hidden">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">SimaticML XML / S7DCL / SCL 离线块解析</h2>
          <div class="flex-row">
            <select class="select" id="tb-blk-fmt" style="width:120px;">
              <option value="auto">auto 自动</option>
              <option value="scl">SCL</option>
              <option value="s7dcl">S7DCL</option>
              <option value="xml">XML</option>
            </select>
            <input type="file" id="tb-blk-file" accept=".scl,.s7dcl,.xml,.txt" class="hidden" />
            <button class="btn btn-sm" id="tb-blk-upload" type="button">上传文件</button>
            <button class="btn btn-primary btn-sm" id="tb-blk-run" type="button">✦ 解析块接口与逻辑</button>
          </div>
        </div>
        <div class="grid-2">
          <div>
            <div class="form-group">
              <label class="form-label">文件名</label>
              <input class="input mono" id="tb-blk-name" type="text" value="FB_Conveyor.scl" />
            </div>
            <div class="form-group">
              <label class="form-label">源码</label>
              <textarea class="textarea" id="tb-blk-content" rows="13"></textarea>
            </div>
          </div>
          <div id="tb-blk-result">
            <div class="state-box">粘贴或上传块源码，点击“解析块接口与逻辑”查看接口表、网络逻辑及强制触点警告。</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Tab 3: 多格式预检与转换 -->
    <div id="tb-pane-preflight" class="hidden">
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">多格式源码预检与一键修复</h2>
            <button class="btn btn-sm" id="tb-pf-reset" type="button">重置示例</button>
          </div>
          <div class="flex-row mb-8">
            <select class="select" id="tb-pf-fmt" style="width:96px;">
              <option value="scl">SCL</option>
              <option value="s7dcl">S7DCL</option>
              <option value="xml">XML</option>
            </select>
            <input class="input mono" id="tb-pf-path" type="text" value="FB_Conveyor.scl" style="flex:1;" />
            <label class="checkbox-row"><input type="checkbox" id="tb-pf-bom" /><span>含 BOM</span></label>
          </div>
          <div class="flex-row mb-8">
            <button class="btn btn-primary btn-sm" id="tb-pf-check" type="button">执行预检</button>
            <button class="btn btn-ok btn-sm" id="tb-pf-autofix" type="button">✦ 预检并一键修复 BOM/换行</button>
          </div>
          <div class="scl-editor-wrap">
            <div class="scl-gutter" id="tb-pf-gutter"></div>
            <textarea class="scl-textarea" id="tb-pf-editor" spellcheck="false"></textarea>
          </div>
          <div id="tb-pf-result" class="mt-8"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">PLC 变量 / 报警 CSV–JSON 互转</h2>
            <div class="flex-row">
              <select class="select" id="tb-tbl-dir" style="width:140px;">
                <option value="csv-to-json">CSV → JSON</option>
                <option value="json-to-csv">JSON → CSV</option>
              </select>
              <select class="select" id="tb-tbl-kind" style="width:110px;">
                <option value="tags">变量 (tags)</option>
                <option value="alarms">报警 (alarms)</option>
              </select>
              <button class="btn btn-primary btn-sm" id="tb-tbl-run" type="button">⇄ 转换</button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">输入</label>
            <textarea class="textarea" id="tb-tbl-in" rows="7"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">输出</label>
            <div id="tb-tbl-out"><pre class="code-block text-muted">// 点击“转换”查看结果</pre></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Tab 4: 238+ 工具目录与调试 -->
    <div id="tb-pane-catalog" class="hidden">
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">工具全景目录</h2>
              <span class="card-subtitle" id="tb-cat-summary">加载中...</span>
            </div>
            <div class="flex-row">
              <input class="input" id="tb-cat-q" type="text" placeholder="搜索工具..." style="width:140px;" />
              <select class="select" id="tb-cat-ver" style="width:96px;">
                <option value="">全版本</option>
                <option value="21">V21</option>
                <option value="20">V20</option>
                <option value="18">V18</option>
              </select>
              <button class="btn btn-primary btn-sm" id="tb-cat-search" type="button">检索</button>
            </div>
          </div>
          <div id="tb-cat-body"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">MCP 工具快捷调试台</h2>
          </div>
          <div class="flex-row mb-8">
            ${TOOL_PRESETS.map((p) => `<button class="btn btn-sm" type="button" data-tb-preset="${escapeHtml(p.name)}">${escapeHtml(p.name)}</button>`).join('')}
          </div>
          <div class="form-group">
            <label class="form-label">工具名称</label>
            <input class="input mono" id="tb-tool-name" type="text" value="GetProjectTree" />
          </div>
          <div class="form-group">
            <label class="form-label">参数 (JSON)</label>
            <textarea class="textarea" id="tb-tool-args" rows="5">{ "maxDepth": 2 }</textarea>
          </div>
          <button class="btn btn-primary mb-8" id="tb-tool-invoke" type="button">⚡ 执行工具调用</button>
          <div id="tb-tool-result"><pre class="code-block text-muted">// 调用结果将显示在此处</pre></div>
        </div>
      </div>
    </div>

    <!-- Tab 5: PROFINET 网络规划 -->
    <div id="tb-pane-profinet" class="hidden">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">PROFINET 网络规划与体检</h2>
            <span class="card-subtitle">编辑站名称（RFC 1123）与 IPv4 参数，一键检测 IP 冲突/子网一致性并受控下发至 TIA</span>
          </div>
          <div class="flex-row">
            <input type="file" id="tb-pn-csv-file" accept=".csv,.txt" class="hidden" />
            <button class="btn btn-sm" id="tb-pn-add" type="button">+ 添加设备</button>
            <button class="btn btn-sm" id="tb-pn-import" type="button">导入 CSV</button>
            <button class="btn btn-sm" id="tb-pn-export" type="button">导出 CSV</button>
            <button class="btn btn-primary btn-sm" id="tb-pn-validate" type="button">✦ 一键体检</button>
            <button class="btn btn-warn btn-sm" id="tb-pn-apply" type="button">⚡ 受控下发至 TIA</button>
          </div>
        </div>
        <div class="table-wrap mb-12">
          <table class="data-table">
            <thead>
              <tr>
                <th>设备名称 (RFC 1123)</th>
                <th>IP 地址</th>
                <th>子网掩码</th>
                <th>网关</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="tb-pn-tbody"></tbody>
          </table>
        </div>
        <div id="tb-pn-result">
          <div class="state-box">点击“一键体检”校验 IP 冲突、子网一致性和 PROFINET 设备命名规范。</div>
        </div>
      </div>
    </div>
  `;

  // 初始化样例文本
  container.querySelector('#tb-blk-content').value = SAMPLE_BLOCK;
  const pfEditor = container.querySelector('#tb-pf-editor');
  pfEditor.value = SAMPLE_BLOCK;
  container.querySelector('#tb-tbl-in').value = SAMPLE_CSV;
  updateGutter(container);

  // 子 Tab 切换
  const panes = ['blueprints', 'analyze', 'preflight', 'catalog', 'profinet'];
  container.querySelector('#tb-subtabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tb-tab]');
    if (!btn) return;
    const tab = btn.getAttribute('data-tb-tab');
    for (const b of container.querySelectorAll('[data-tb-tab]')) {
      b.classList.toggle('btn-primary', b.getAttribute('data-tb-tab') === tab);
    }
    for (const p of panes) {
      container.querySelector(`#tb-pane-${p}`).classList.toggle('hidden', p !== tab);
    }
    if (tab === 'catalog' && !catalogLoaded) {
      loadCatalog(container);
    }
  });

  // PROFINET 设备列表初始化与事件
  let pnDevices = [
    { deviceName: 'plc-main-01', ip: '192.168.0.1', subnetMask: '255.255.255.0', gateway: '192.168.0.254' },
    { deviceName: 'et200sp-rack-01', ip: '192.168.0.10', subnetMask: '255.255.255.0', gateway: '192.168.0.254' }
  ];

  const syncPnFromDom = () => {
    const rows = container.querySelectorAll('#tb-pn-tbody tr[data-pn-idx]');
    pnDevices = [...rows].map((tr) => ({
      deviceName: tr.querySelector('.pn-name').value.trim(),
      ip: tr.querySelector('.pn-ip').value.trim(),
      subnetMask: tr.querySelector('.pn-mask').value.trim(),
      gateway: tr.querySelector('.pn-gw').value.trim()
    }));
  };

  const renderPnTable = () => {
    const tbody = container.querySelector('#tb-pn-tbody');
    if (!tbody) return;
    tbody.innerHTML = pnDevices
      .map(
        (d, idx) => `
      <tr data-pn-idx="${idx}">
        <td><input class="input mono pn-name" type="text" value="${escapeHtml(d.deviceName)}" /></td>
        <td><input class="input mono pn-ip" type="text" value="${escapeHtml(d.ip)}" /></td>
        <td><input class="input mono pn-mask" type="text" value="${escapeHtml(d.subnetMask)}" /></td>
        <td><input class="input mono pn-gw" type="text" value="${escapeHtml(d.gateway)}" /></td>
        <td><button class="btn btn-sm btn-danger" type="button" data-pn-del="${idx}">删除</button></td>
      </tr>`
      )
      .join('');
  };
  renderPnTable();

  container.querySelector('#tb-pn-add').addEventListener('click', () => {
    syncPnFromDom();
    pnDevices.push({ deviceName: `io-device-${pnDevices.length + 1}`, ip: '192.168.0.20', subnetMask: '255.255.255.0', gateway: '192.168.0.254' });
    renderPnTable();
  });

  container.querySelector('#tb-pn-tbody').addEventListener('click', (e) => {
    const del = e.target.closest('[data-pn-del]');
    if (!del) return;
    syncPnFromDom();
    pnDevices.splice(Number(del.getAttribute('data-pn-del')), 1);
    renderPnTable();
  });

  container.querySelector('#tb-pn-import').addEventListener('click', () => container.querySelector('#tb-pn-csv-file').click());
  container.querySelector('#tb-pn-csv-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const parsed = [];
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (i === 0 && /deviceName|name|ip/i.test(cols[0])) continue;
      if (cols[0] || cols[1]) {
        parsed.push({
          deviceName: cols[0] || '',
          ip: cols[1] || '',
          subnetMask: cols[2] || '255.255.255.0',
          gateway: cols[3] || ''
        });
      }
    }
    if (parsed.length > 0) {
      pnDevices = parsed;
      renderPnTable();
      showToast(`已导入 ${parsed.length} 台 PROFINET 设备`, 'ok');
    }
  });

  container.querySelector('#tb-pn-export').addEventListener('click', () => {
    syncPnFromDom();
    const csv = ['\uFEFFdeviceName,ip,subnetMask,gateway']
      .concat(pnDevices.map((d) => `${d.deviceName},${d.ip},${d.subnetMask},${d.gateway}`))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `profinet-plan-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已导出 PROFINET CSV 配置表', 'ok');
  });

  container.querySelector('#tb-pn-validate').addEventListener('click', async () => {
    syncPnFromDom();
    const box = container.querySelector('#tb-pn-result');
    box.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在执行 PROFINET 规划体检...</div>`;
    try {
      const res = await api.validateProfinet({ devices: pnDevices });
      const errs = Array.isArray(res.errors) ? res.errors : [];
      const warns = Array.isArray(res.warnings) ? res.warnings : [];
      const suggestions = Array.isArray(res.suggestions) ? res.suggestions : [];
      box.innerHTML = `
        <div class="cap-item">
          <div class="flex-row mb-8">
            ${res.ok ? '<span class="tag tag-ok">体检通过</span>' : '<span class="tag tag-err">存在冲突或命名错误</span>'}
            <span class="tag tag-err">错误 ${errs.length}</span>
            <span class="tag tag-warn">警告 ${warns.length}</span>
          </div>
          ${errs.map((e) => `<div class="text-err" style="font-size:12px;">✖ ${escapeHtml(typeof e === 'string' ? e : e.message || JSON.stringify(e))}</div>`).join('')}
          ${warns.map((w) => `<div class="text-warn" style="font-size:12px;">⚠ ${escapeHtml(typeof w === 'string' ? w : w.message || JSON.stringify(w))}</div>`).join('')}
          ${suggestions.map((s) => `<div class="text-secondary mt-8" style="font-size:12px;">💡 建议: ${escapeHtml(typeof s === 'string' ? s : s.message || JSON.stringify(s))}</div>`).join('')}
        </div>
      `;
    } catch (err) {
      box.innerHTML = `<div class="state-box state-error">体检失败: ${escapeHtml(err.message)}</div>`;
    }
  });

  container.querySelector('#tb-pn-apply').addEventListener('click', async () => {
    syncPnFromDom();
    const box = container.querySelector('#tb-pn-result');
    box.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在提交受控下发...</div>`;
    try {
      const res = await api.applyProfinet({ devices: pnDevices });
      box.innerHTML = `<pre class="code-block">${escapeHtml(JSON.stringify(res, null, 2))}</pre>`;
      showToast('PROFINET 下发请求已提交', 'ok');
      await actions.loadGatewayStatus();
    } catch (err) {
      box.innerHTML = `<div class="state-box state-error">下发被拦截或失败: ${escapeHtml(err.message)}</div>`;
      await actions.loadGatewayStatus();
    }
  });

  // 蓝图刷新
  container.querySelector('#tb-tpl-refresh').addEventListener('click', () => loadTemplates(container));

  // 块解析
  container.querySelector('#tb-blk-upload').addEventListener('click', () => container.querySelector('#tb-blk-file').click());
  container.querySelector('#tb-blk-file').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    container.querySelector('#tb-blk-name').value = f.name;
    container.querySelector('#tb-blk-content').value = await f.text();
  });
  container.querySelector('#tb-blk-run').addEventListener('click', async () => {
    const content = container.querySelector('#tb-blk-content').value;
    const format = container.querySelector('#tb-blk-fmt').value;
    const fileName = container.querySelector('#tb-blk-name').value.trim();
    const box = container.querySelector('#tb-blk-result');
    box.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在解析...</div>`;
    try {
      const res = await api.analyzeBlock({ content, format, fileName });
      renderBlockAnalysis(box, res);
    } catch (err) {
      box.innerHTML = `<div class="state-box state-error">解析失败: ${escapeHtml(err.message)}</div>`;
    }
  });

  // 预检
  pfEditor.addEventListener('input', () => {
    lastPreflight = null;
    updateGutter(container);
  });
  container.querySelector('#tb-pf-reset').addEventListener('click', () => {
    pfEditor.value = SAMPLE_BLOCK;
    lastPreflight = null;
    updateGutter(container);
  });
  const runPf = async (autoFix) => {
    const content = pfEditor.value;
    const format = container.querySelector('#tb-pf-fmt').value;
    const filePath = container.querySelector('#tb-pf-path').value.trim() || `untitled.${format}`;
    const hasBom = container.querySelector('#tb-pf-bom').checked;
    const box = container.querySelector('#tb-pf-result');
    box.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在预检...</div>`;
    try {
      const res = await api.preflightSource({ content, format, filePath, hasBom, autoFix });
      if (autoFix && typeof res.fixedContent === 'string') {
        pfEditor.value = res.fixedContent;
        if (res.fixedContent.startsWith('\uFEFF') || res.stats?.hasBom) {
          container.querySelector('#tb-pf-bom').checked = true;
        }
        showToast('已自动修复并回填', 'ok');
      }
      lastPreflight = res;
      updateGutter(container);
      const errs = res.errors || [];
      const warns = res.warnings || [];
      box.innerHTML = `
        <div class="cap-item">
          <div class="flex-row mb-8">
            ${res.ok ? '<span class="tag tag-ok">预检通过</span>' : '<span class="tag tag-err">预检拦截</span>'}
            <span class="tag tag-err">错误 ${errs.length}</span>
            <span class="tag tag-warn">警告 ${warns.length}</span>
          </div>
          ${errs.map((e) => `<div class="text-err" style="font-size:12px;">✖ [L${escapeHtml(e.line ?? '?')}] ${escapeHtml(e.message)}</div>`).join('')}
          ${warns.map((w) => `<div class="text-warn" style="font-size:12px;">⚠ [L${escapeHtml(w.line ?? '?')}] ${escapeHtml(w.message)}</div>`).join('')}
        </div>
      `;
    } catch (err) {
      box.innerHTML = `<div class="state-box state-error">预检失败: ${escapeHtml(err.message)}</div>`;
    }
  };
  container.querySelector('#tb-pf-check').addEventListener('click', () => runPf(false));
  container.querySelector('#tb-pf-autofix').addEventListener('click', () => runPf(true));

  // CSV-JSON
  container.querySelector('#tb-tbl-run').addEventListener('click', async () => {
    const direction = container.querySelector('#tb-tbl-dir').value;
    const kind = container.querySelector('#tb-tbl-kind').value;
    const raw = container.querySelector('#tb-tbl-in').value;
    const out = container.querySelector('#tb-tbl-out');
    let data = raw;
    if (direction === 'json-to-csv') {
      try { data = JSON.parse(raw); } catch (err) { showToast(`JSON 错误: ${err.message}`, 'err'); return; }
    }
    try {
      const res = await api.convertTables({ direction, kind, data });
      const text = direction === 'csv-to-json' ? JSON.stringify(res.rows || res, null, 2) : res.csv || '';
      out.innerHTML = `<pre class="code-block" style="max-height:220px;">${escapeHtml(text)}</pre>`;
    } catch (err) {
      out.innerHTML = `<div class="state-box state-error">${escapeHtml(err.message)}</div>`;
    }
  });

  // 目录搜索与工具调用
  container.querySelector('#tb-cat-search').addEventListener('click', () => loadCatalog(container));
  container.addEventListener('click', (e) => {
    const pBtn = e.target.closest('[data-tb-preset]');
    if (pBtn) {
      const found = TOOL_PRESETS.find((x) => x.name === pBtn.getAttribute('data-tb-preset'));
      if (found) {
        container.querySelector('#tb-tool-name').value = found.name;
        container.querySelector('#tb-tool-args').value = JSON.stringify(found.args, null, 2);
      }
      return;
    }
    const fillBtn = e.target.closest('[data-fill-tool]');
    if (fillBtn) {
      container.querySelector('#tb-tool-name').value = fillBtn.getAttribute('data-fill-tool');
      container.querySelector('#tb-tool-args').value = fillBtn.getAttribute('data-fill-args') || '{}';
      showToast('已填入右侧调试台', 'info');
    }
  });

  container.querySelector('#tb-tool-invoke').addEventListener('click', async () => {
    const toolName = container.querySelector('#tb-tool-name').value.trim();
    const argsRaw = container.querySelector('#tb-tool-args').value.trim();
    const box = container.querySelector('#tb-tool-result');
    let parsed = {};
    if (argsRaw) {
      try { parsed = JSON.parse(argsRaw); } catch (err) { showToast(`JSON 格式错误: ${err.message}`, 'err'); return; }
    }
    box.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在调用 ${escapeHtml(toolName)}...</div>`;
    try {
      const res = await api.invokeTool({ toolName, args: parsed });
      box.innerHTML = `<pre class="code-block" style="max-height:240px;">${escapeHtml(JSON.stringify(res, null, 2))}</pre>`;
      await actions.loadGatewayStatus();
    } catch (err) {
      box.innerHTML = `<div class="state-box state-error" style="text-align:left;"><pre class="code-block" style="border:none;background:transparent;">${escapeHtml(err.message)}</pre></div>`;
      await actions.loadGatewayStatus();
    }
  });

  loadTemplates(container);
}

async function loadTemplates(container) {
  const body = container.querySelector('#tb-tpl-body');
  const badge = container.querySelector('#tb-tpl-count');
  body.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在读取蓝图...</div>`;
  try {
    const res = await api.getTemplates();
    const items = Array.isArray(res) ? res : res.templates || res.items || [];
    if (badge) badge.textContent = `${items.length} 个蓝图`;
    body.innerHTML = items.length === 0
      ? `<div class="state-box">暂无蓝图。</div>`
      : `<div class="cap-grid">${items
          .map(
            (t) => `<div class="cap-item">
              <div class="flex-between mb-8"><strong>${escapeHtml(t.name || t.id)}</strong><span class="tag tag-info">${escapeHtml(t.category || 'blueprint')}</span></div>
              <div class="text-secondary" style="font-size:11.5px;">${escapeHtml(t.description || t.relativePath || '-')}</div>
            </div>`
          )
          .join('')}</div>`;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">读取失败: ${escapeHtml(err.message)}</div>`;
  }
}

async function loadCatalog(container) {
  const q = container.querySelector('#tb-cat-q').value.trim();
  const version = container.querySelector('#tb-cat-ver').value;
  const body = container.querySelector('#tb-cat-body');
  const sum = container.querySelector('#tb-cat-summary');
  body.innerHTML = `<div class="state-box"><span class="spinner"></span> 加载工具目录...</div>`;
  try {
    const res = await api.getCatalog({ q, version });
    catalogLoaded = true;
    const items = res.items || [];
    if (sum) sum.textContent = `共 ${res.total ?? items.length} 个工具，显示 ${items.length} 项`;
    body.innerHTML = items.length === 0
      ? `<div class="state-box">无匹配工具。</div>`
      : `<div class="table-wrap" style="max-height:380px;overflow-y:auto;">
          <table class="data-table">
            <thead><tr><th>名称</th><th>分类</th><th>风险</th><th>操作</th></tr></thead>
            <tbody>
              ${items
                .slice(0, 120)
                .map(
                  (it) => `<tr>
                    <td class="mono"><strong>${escapeHtml(it.name)}</strong><div class="text-muted" style="font-size:11px;">${escapeHtml(it.description || '')}</div></td>
                    <td><span class="tag">${escapeHtml(it.category || '-')}</span></td>
                    <td><span class="risk-badge risk-${escapeHtml(it.riskLevel || 'low')}">${escapeHtml(it.riskLevel || 'low')}</span></td>
                    <td><button class="btn btn-sm btn-primary" type="button" data-fill-tool="${escapeHtml(it.name)}" data-fill-args="${escapeHtml(JSON.stringify(it.sampleArgs || {}, null, 2))}">填入</button></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">加载失败: ${escapeHtml(err.message)}</div>`;
  }
}

function updateGutter(container) {
  const editor = container.querySelector('#tb-pf-editor');
  const gutter = container.querySelector('#tb-pf-gutter');
  if (!editor || !gutter) return;
  const count = Math.max(1, editor.value.split('\n').length);
  const errs = new Set((lastPreflight?.errors || []).map((e) => Number(e.line)));
  const warns = new Set((lastPreflight?.warnings || []).map((w) => Number(w.line)));
  let html = '';
  for (let i = 1; i <= count; i++) {
    const cls = errs.has(i) ? 'line-err' : warns.has(i) ? 'line-warn' : '';
    html += `<div class="scl-gutter-line ${cls}">${i}</div>`;
  }
  gutter.innerHTML = html;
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
    <div class="cap-item" style="max-height:420px;overflow-y:auto;">
      <div class="flex-between mb-8">
        <strong class="mono">${escapeHtml(res.blockName || '未命名块')}</strong>
        <span class="tag tag-info mono">${escapeHtml(res.blockType || '-')} / ${escapeHtml(res.language || res.format || '-')}</span>
      </div>
      ${
        sections.length
          ? `<div class="table-wrap mb-12"><table class="data-table"><thead><tr><th>区</th><th>变量</th><th>类型</th></tr></thead><tbody>${sections
              .flatMap(([s, vars]) =>
                vars.map((v) => `<tr><td>${escapeHtml(s)}</td><td class="mono">${escapeHtml(v.name)}</td><td class="mono">${escapeHtml(v.dataType || v.type || '-')}</td></tr>`)
              )
              .join('')}</tbody></table></div>`
          : '<div class="text-muted mb-8" style="font-size:12px;">无接口变量</div>'
      }
      ${networks
        .map(
          (n) => `<div class="cap-item mb-8">
            <strong>Network ${escapeHtml(n.index ?? '-')} ${escapeHtml(n.title || '')}</strong>
            ${n.expression ? `<pre class="code-block mt-8">${escapeHtml(n.expression)}</pre>` : ''}
            ${(n.warnings || []).map((w) => `<div class="text-warn mt-8" style="font-size:11.5px;">⚠ ${escapeHtml(w)}</div>`).join('')}
          </div>`
        )
        .join('')}
    </div>
  `;
}
