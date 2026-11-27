import { api } from '../api.js';
import { store, escapeHtml, showToast } from '../state.js';

const SAMPLE_SCL = `FUNCTION_BLOCK "FB_ConveyorControl"
{ S7_Optimized_Access := 'TRUE' }
VERSION : 0.1
VAR_INPUT
    Start : Bool; // 启动信号（含中文注释测试 BOM 校验）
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

const SAMPLE_CSV_TAGS = `Name,DataType,LogicalAddress,Comment
StartButton,Bool,%I0.0,产线启动按钮
StopButton,Bool,%I0.1,产线急停按钮
MotorRun,Bool,%Q0.0,主电机运行输出`;

const TOOL_PRESETS = [
  { name: 'Bootstrap', args: {} },
  { name: 'Doctor', args: {} },
  { name: 'GetProjectTree', args: { maxDepth: 2 } },
  { name: 'FindTools', args: { query: 'block' } },
  { name: 'DescribeBlockLogic', args: { blockName: 'Main' } }
];

let lastPreflightResult = null;
let autoScrollLogs = true;
let activeSubTab = 'debug';
let catalogState = { loading: false, error: null, data: null };

export function initWorkbench(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">工具全景与数据转换</h1>
        <p class="panel-desc">浏览 200+ MCP 工具目录、执行多格式预检与自动修复、CSV-JSON 变量/报警互转、调试调用与实时日志</p>
      </div>
      <div class="panel-actions" id="wb-worker-controls">
        <span class="tag" id="wb-worker-badge">Worker: 未知</span>
        <button class="btn btn-ok btn-sm" id="wb-btn-start" type="button">▶ 启动</button>
        <button class="btn btn-warn btn-sm" id="wb-btn-restart" type="button">↻ 重启</button>
        <button class="btn btn-danger btn-sm" id="wb-btn-stop" type="button">■ 停止</button>
      </div>
    </div>

    <div class="subtabs" id="wb-subtabs">
      <button class="btn btn-primary" type="button" data-subtab="debug">⚡ 预检与工具调试台</button>
      <button class="btn" type="button" data-subtab="catalog">☷ 工具全景目录 (200+)</button>
      <button class="btn" type="button" data-subtab="tables">⇄ 变量/报警 CSV-JSON 互转</button>
    </div>

    <!-- 子页 1: 多格式预检与工具调试台 -->
    <div id="wb-pane-debug">
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">多格式预检器 (SCL / S7DCL / XML)</h2>
            <button class="btn btn-sm" id="wb-scl-sample" type="button">重置示例</button>
          </div>

          <div class="flex-row mb-8">
            <select class="select" id="wb-scl-format" style="width:100px;">
              <option value="scl">SCL</option>
              <option value="s7dcl">S7DCL</option>
              <option value="xml">XML</option>
            </select>
            <input class="input mono" id="wb-scl-path" type="text" value="FB_ConveyorControl.scl" style="flex:1;" placeholder="文件名或路径" />
            <label class="checkbox-row">
              <input type="checkbox" id="wb-scl-bom" />
              <span>含 BOM</span>
            </label>
          </div>

          <div class="flex-row mb-8">
            <button class="btn btn-primary btn-sm" id="wb-btn-preflight" type="button">执行预检</button>
            <button class="btn btn-ok btn-sm" id="wb-btn-preflight-autofix" type="button">✦ 预检并一键自动修复</button>
          </div>

          <div class="scl-editor-wrap">
            <div class="scl-gutter" id="wb-scl-gutter"></div>
            <textarea class="scl-textarea" id="wb-scl-editor" spellcheck="false"></textarea>
          </div>

          <div id="wb-scl-result" class="mt-8">
            <div class="state-box">支持 SCL / S7DCL / SimaticML XML 编码、BOM 缺失与结构检查；支持一键自动补齐 UTF-8 BOM 与规范换行符。</div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">MCP 工具快捷调用台</h2>
            <span class="card-subtitle">受当前安全模式约束</span>
          </div>

          <div class="flex-row mb-8">
            ${TOOL_PRESETS.map(
              (p) =>
                `<button class="btn btn-sm" type="button" data-tool-preset="${escapeHtml(p.name)}">${escapeHtml(p.name)}</button>`
            ).join('')}
          </div>

          <div class="form-group">
            <label class="form-label" for="wb-tool-name">工具名称 (Tool Name)</label>
            <input class="input mono" id="wb-tool-name" type="text" value="GetProjectTree" />
          </div>

          <div class="form-group">
            <label class="form-label" for="wb-tool-args">调用参数 (JSON)</label>
            <textarea class="textarea" id="wb-tool-args" rows="6">{ "maxDepth": 2 }</textarea>
          </div>

          <div class="flex-between mb-8">
            <button class="btn btn-primary" id="wb-btn-invoke" type="button">⚡ 执行工具调用</button>
            <span class="text-muted" style="font-size:11px;">写入类工具在 read-only 下将被拦截</span>
          </div>

          <div id="wb-tool-result">
            <pre class="code-block text-muted">// 调用结果将显示在此处</pre>
          </div>
        </div>
      </div>
    </div>

    <!-- 子页 2: 工具全景目录 -->
    <div id="wb-pane-catalog" class="hidden">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">MCP 工具全景目录</h2>
            <span class="card-subtitle" id="wb-cat-summary">加载中...</span>
          </div>
          <div class="flex-row">
            <input class="input" id="wb-cat-q" type="text" placeholder="搜索工具名称或说明..." style="width:200px;" />
            <select class="select" id="wb-cat-category" style="width:140px;">
              <option value="">全部分类</option>
            </select>
            <select class="select" id="wb-cat-version" style="width:110px;">
              <option value="">全部版本</option>
              <option value="21">V21</option>
              <option value="20">V20</option>
              <option value="18">V18</option>
              <option value="16">V16</option>
            </select>
            <button class="btn btn-primary btn-sm" id="wb-cat-search" type="button">检索</button>
          </div>
        </div>
        <div id="wb-cat-body"></div>
      </div>
    </div>

    <!-- 子页 3: CSV-JSON 互转工具 -->
    <div id="wb-pane-tables" class="hidden">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">PLC 变量表 / 报警文本 CSV–JSON 互转</h2>
          <div class="flex-row">
            <select class="select" id="wb-tbl-direction" style="width:160px;">
              <option value="csv-to-json">CSV → JSON</option>
              <option value="json-to-csv">JSON → CSV (UTF-8 BOM)</option>
            </select>
            <select class="select" id="wb-tbl-kind" style="width:130px;">
              <option value="tags">PLC 变量 (tags)</option>
              <option value="alarms">报警文本 (alarms)</option>
            </select>
            <button class="btn btn-primary btn-sm" id="wb-tbl-convert" type="button">⇄ 执行转换</button>
          </div>
        </div>
        <div class="grid-2">
          <div>
            <label class="form-label">输入内容（CSV 文本或 JSON 数组）</label>
            <textarea class="textarea" id="wb-tbl-input" rows="12"></textarea>
          </div>
          <div>
            <div class="flex-between mb-8">
              <label class="form-label" style="margin:0;">转换输出</label>
              <button class="btn btn-sm" id="wb-tbl-copy" type="button">复制结果</button>
            </div>
            <div id="wb-tbl-output">
              <pre class="code-block text-muted">// 点击“执行转换”查看结果</pre>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 实时 SSE 日志流终端 -->
    <div class="card">
      <div class="card-header">
        <div class="flex-row">
          <h2 class="card-title">实时 SSE 日志流终端</h2>
          <span class="tag mono" id="wb-sse-badge">连接中</span>
        </div>
        <div class="flex-row">
          <select class="select" id="wb-log-filter" style="width:110px; padding:3px 8px;">
            <option value="all">全部级别</option>
            <option value="info">INFO</option>
            <option value="warn">WARN</option>
            <option value="error">ERROR</option>
          </select>
          <label class="checkbox-row">
            <input type="checkbox" id="wb-log-autoscroll" checked />
            <span>自动滚动</span>
          </label>
          <button class="btn btn-sm" id="wb-btn-clear-logs" type="button">清空</button>
        </div>
      </div>
      <div class="log-terminal" id="wb-log-terminal"></div>
    </div>
  `;

  const editor = container.querySelector('#wb-scl-editor');
  editor.value = SAMPLE_SCL;
  updateSclGutter(container);

  container.querySelector('#wb-tbl-input').value = SAMPLE_CSV_TAGS;

  editor.addEventListener('input', () => {
    lastPreflightResult = null;
    updateSclGutter(container);
  });

  container.querySelector('#wb-scl-sample').addEventListener('click', () => {
    editor.value = SAMPLE_SCL;
    lastPreflightResult = null;
    updateSclGutter(container);
  });

  // 子选项卡切换
  const switchSubTab = (tab) => {
    activeSubTab = tab;
    for (const btn of container.querySelectorAll('[data-subtab]')) {
      btn.classList.toggle('btn-primary', btn.getAttribute('data-subtab') === tab);
    }
    container.querySelector('#wb-pane-debug').classList.toggle('hidden', tab !== 'debug');
    container.querySelector('#wb-pane-catalog').classList.toggle('hidden', tab !== 'catalog');
    container.querySelector('#wb-pane-tables').classList.toggle('hidden', tab !== 'tables');
    if (tab === 'catalog' && !catalogState.data && !catalogState.loading) {
      loadCatalog(container);
    }
  };

  container.querySelector('#wb-subtabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-subtab]');
    if (btn) switchSubTab(btn.getAttribute('data-subtab'));
  });

  // Worker 控制按钮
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
  bindWorkerBtn('#wb-btn-start', () => api.startWorker(), '启动');
  bindWorkerBtn('#wb-btn-stop', () => api.stopWorker(), '停止');
  bindWorkerBtn('#wb-btn-restart', () => api.restartWorker(), '重启');

  // 多格式预检
  const runPreflight = async (autoFix) => {
    const content = editor.value;
    const format = container.querySelector('#wb-scl-format').value;
    const filePath = container.querySelector('#wb-scl-path').value.trim() || `untitled.${format}`;
    const hasBom = container.querySelector('#wb-scl-bom').checked;
    const resultBox = container.querySelector('#wb-scl-result');

    const btn1 = container.querySelector('#wb-btn-preflight');
    const btn2 = container.querySelector('#wb-btn-preflight-autofix');
    btn1.disabled = true;
    btn2.disabled = true;
    resultBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在执行 ${escapeHtml(format.toUpperCase())} 预检...</div>`;

    try {
      const res = await api.preflightSource({ content, format, filePath, hasBom, autoFix });
      if (autoFix && typeof res.fixedContent === 'string') {
        editor.value = res.fixedContent;
        if (res.fixedContent.startsWith('\uFEFF') || res.stats?.hasBom) {
          container.querySelector('#wb-scl-bom').checked = true;
        }
        showToast('已完成自动修复并回填编辑器', 'ok');
      }
      lastPreflightResult = res;
      updateSclGutter(container);
      renderPreflightResult(resultBox, res);
    } catch (err) {
      resultBox.innerHTML = `<div class="state-box state-error">预检请求失败: ${escapeHtml(err.message)}</div>`;
    } finally {
      btn1.disabled = false;
      btn2.disabled = false;
    }
  };

  container.querySelector('#wb-btn-preflight').addEventListener('click', () => runPreflight(false));
  container.querySelector('#wb-btn-preflight-autofix').addEventListener('click', () => runPreflight(true));

  // 工具预设填充与目录填入
  container.addEventListener('click', (e) => {
    const presetBtn = e.target.closest('[data-tool-preset]');
    if (presetBtn) {
      const name = presetBtn.getAttribute('data-tool-preset');
      const found = TOOL_PRESETS.find((p) => p.name === name);
      if (!found) return;
      container.querySelector('#wb-tool-name').value = found.name;
      container.querySelector('#wb-tool-args').value = JSON.stringify(found.args, null, 2);
      return;
    }

    const fillBtn = e.target.closest('[data-fill-tool]');
    if (fillBtn) {
      const name = fillBtn.getAttribute('data-fill-tool');
      const argsStr = fillBtn.getAttribute('data-fill-args') || '{}';
      container.querySelector('#wb-tool-name').value = name;
      container.querySelector('#wb-tool-args').value = argsStr;
      switchSubTab('debug');
      showToast(`已将工具 ${name} 填入调试台`, 'info');
    }
  });

  // 调用 MCP 工具
  const btnInvoke = container.querySelector('#wb-btn-invoke');
  btnInvoke.addEventListener('click', async () => {
    const toolName = container.querySelector('#wb-tool-name').value.trim();
    const argsText = container.querySelector('#wb-tool-args').value.trim();
    const resultBox = container.querySelector('#wb-tool-result');
    if (!toolName) {
      showToast('请输入工具名称', 'warn');
      return;
    }
    let parsedArgs = {};
    if (argsText) {
      try {
        parsedArgs = JSON.parse(argsText);
      } catch (err) {
        showToast(`参数 JSON 格式错误: ${err.message}`, 'err');
        return;
      }
    }

    btnInvoke.disabled = true;
    resultBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在调用 ${escapeHtml(toolName)}...</div>`;
    try {
      const res = await api.invokeTool({ toolName, args: parsedArgs });
      resultBox.innerHTML = `<pre class="code-block">${escapeHtml(JSON.stringify(res, null, 2))}</pre>`;
      await actions.loadGatewayStatus();
    } catch (err) {
      const detail = err.data ? `\n${JSON.stringify(err.data, null, 2)}` : '';
      resultBox.innerHTML = `<div class="state-box state-error" style="text-align:left;"><pre class="code-block" style="border:none;background:transparent;">${escapeHtml(err.message + detail)}</pre></div>`;
      await actions.loadGatewayStatus();
    } finally {
      btnInvoke.disabled = false;
    }
  });

  // 工具目录搜索
  container.querySelector('#wb-cat-search').addEventListener('click', () => loadCatalog(container));
  container.querySelector('#wb-cat-q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadCatalog(container);
  });

  // CSV-JSON 互转
  let lastTableOutput = '';
  container.querySelector('#wb-tbl-convert').addEventListener('click', async () => {
    const direction = container.querySelector('#wb-tbl-direction').value;
    const kind = container.querySelector('#wb-tbl-kind').value;
    const raw = container.querySelector('#wb-tbl-input').value;
    const outBox = container.querySelector('#wb-tbl-output');

    let data = raw;
    if (direction === 'json-to-csv') {
      try {
        data = JSON.parse(raw);
      } catch (err) {
        showToast(`JSON 输入格式错误: ${err.message}`, 'err');
        return;
      }
    }

    outBox.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在转换...</div>`;
    try {
      const res = await api.convertTables({ direction, kind, data });
      lastTableOutput = direction === 'csv-to-json' ? JSON.stringify(res.rows || res, null, 2) : res.csv || '';
      const warnings = Array.isArray(res.warnings) ? res.warnings : [];
      outBox.innerHTML = `
        <div class="mb-8 flex-row">
          <span class="tag tag-ok">转换成功 (${escapeHtml(res.count ?? '-')} 条)</span>
          ${warnings.map((w) => `<span class="tag tag-warn">${escapeHtml(w)}</span>`).join('')}
        </div>
        <pre class="code-block" style="max-height:260px;">${escapeHtml(lastTableOutput)}</pre>
      `;
    } catch (err) {
      outBox.innerHTML = `<div class="state-box state-error">转换失败: ${escapeHtml(err.message)}</div>`;
    }
  });

  container.querySelector('#wb-tbl-copy').addEventListener('click', async () => {
    if (!lastTableOutput) return;
    try {
      await navigator.clipboard.writeText(lastTableOutput);
      showToast('已复制转换结果', 'ok');
    } catch {
      showToast('复制失败', 'warn');
    }
  });

  // 日志过滤与清空
  container.querySelector('#wb-log-filter').addEventListener('change', () => renderLogs(container));
  container.querySelector('#wb-log-autoscroll').addEventListener('change', (e) => {
    autoScrollLogs = e.target.checked;
  });
  container.querySelector('#wb-btn-clear-logs').addEventListener('click', () => {
    store.logs = [];
    renderLogs(container);
  });

  renderWorkbench(container);
}

async function loadCatalog(container) {
  const q = container.querySelector('#wb-cat-q').value.trim();
  const category = container.querySelector('#wb-cat-category').value;
  const version = container.querySelector('#wb-cat-version').value;
  const body = container.querySelector('#wb-cat-body');
  const summary = container.querySelector('#wb-cat-summary');

  catalogState.loading = true;
  catalogState.error = null;
  body.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在加载工具目录...</div>`;

  try {
    const res = await api.getCatalog({ q, category, version });
    catalogState.data = res;
    const catSelect = container.querySelector('#wb-cat-category');
    if (catSelect && catSelect.options.length <= 1 && Array.isArray(res.categories)) {
      for (const c of res.categories) {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        catSelect.appendChild(opt);
      }
      catSelect.value = category;
    }

    const items = Array.isArray(res.items) ? res.items : [];
    if (summary) {
      summary.textContent = `共收录 ${res.total ?? items.length} 个工具，当前展示 ${items.length} 项`;
    }

    if (items.length === 0) {
      body.innerHTML = `<div class="state-box">未匹配到符合条件的 MCP 工具。</div>`;
    } else {
      body.innerHTML = `
        <div class="table-wrap" style="max-height:420px; overflow-y:auto;">
          <table class="data-table">
            <thead>
              <tr>
                <th>工具名称</th>
                <th>分类</th>
                <th>风险</th>
                <th>最低版本</th>
                <th>说明</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .slice(0, 150)
                .map((it) => {
                  const sample = JSON.stringify(it.sampleArgs || {}, null, 2);
                  return `
                    <tr>
                      <td class="mono"><strong>${escapeHtml(it.name)}</strong></td>
                      <td><span class="tag">${escapeHtml(it.category || '-')}</span></td>
                      <td><span class="risk-badge risk-${escapeHtml(it.riskLevel || 'low')}">${escapeHtml(it.riskLevel || 'low')}</span></td>
                      <td class="mono">V${escapeHtml(it.minVersion || '16')}</td>
                      <td style="max-width:340px;">${escapeHtml(it.description || '-')}</td>
                      <td>
                        <button class="btn btn-sm btn-primary" type="button" data-fill-tool="${escapeHtml(it.name)}" data-fill-args="${escapeHtml(sample)}">填入调试</button>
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
  } catch (err) {
    catalogState.error = err.message;
    body.innerHTML = `<div class="state-box state-error">加载工具目录失败: ${escapeHtml(err.message)}</div>`;
  } finally {
    catalogState.loading = false;
  }
}

function updateSclGutter(container) {
  const editor = container.querySelector('#wb-scl-editor');
  const gutter = container.querySelector('#wb-scl-gutter');
  if (!editor || !gutter) return;

  const linesCount = Math.max(1, editor.value.split('\n').length);
  const errLines = new Set((lastPreflightResult?.errors || []).map((e) => Number(e.line)));
  const warnLines = new Set((lastPreflightResult?.warnings || []).map((w) => Number(w.line)));

  let html = '';
  for (let i = 1; i <= linesCount; i++) {
    const cls = errLines.has(i) ? 'line-err' : warnLines.has(i) ? 'line-warn' : '';
    html += `<div class="scl-gutter-line ${cls}">${i}</div>`;
  }
  gutter.innerHTML = html;
}

function renderPreflightResult(box, res) {
  const errors = Array.isArray(res.errors) ? res.errors : [];
  const warnings = Array.isArray(res.warnings) ? res.warnings : [];
  const fixes = Array.isArray(res.appliedFixes) ? res.appliedFixes : [];
  const okTag = res.ok
    ? '<span class="tag tag-ok">预检通过</span>'
    : '<span class="tag tag-err">预检拦截</span>';

  box.innerHTML = `
    <div class="card" style="background: var(--bg-elevated); margin: 0; padding: 12px;">
      <div class="flex-between mb-8">
        <div class="flex-row">
          ${okTag}
          <span class="tag tag-err">错误: ${errors.length}</span>
          <span class="tag tag-warn">警告: ${warnings.length}</span>
          ${fixes.length ? `<span class="tag tag-info">已修复 ${fixes.length} 项</span>` : ''}
        </div>
        ${
          res.stats
            ? `<span class="text-muted mono" style="font-size:11px;">行数: ${escapeHtml(res.stats.lineCount ?? res.stats.lines ?? '-')}</span>`
            : ''
        }
      </div>
      ${
        errors.length === 0 && warnings.length === 0
          ? '<div class="text-ok" style="font-size:12px;">未发现编码或语法风险。</div>'
          : `<div class="kv-list">
              ${errors
                .map(
                  (e) =>
                    `<div class="text-err" style="font-size:12px;">✖ [L${escapeHtml(e.line ?? '?')}] <span class="mono">${escapeHtml(e.code || 'ERR')}</span>: ${escapeHtml(e.message)}</div>`
                )
                .join('')}
              ${warnings
                .map(
                  (w) =>
                    `<div class="text-warn" style="font-size:12px;">⚠ [L${escapeHtml(w.line ?? '?')}] <span class="mono">${escapeHtml(w.code || 'WARN')}</span>: ${escapeHtml(w.message)}</div>`
                )
                .join('')}
            </div>`
      }
    </div>
  `;
}

export function renderLogs(container) {
  const terminal = container.querySelector('#wb-log-terminal');
  const filterSelect = container.querySelector('#wb-log-filter');
  const sseBadge = container.querySelector('#wb-sse-badge');
  if (!terminal) return;

  if (sseBadge) {
    if (store.sseStatus === 'open') {
      sseBadge.className = 'tag tag-ok mono';
      sseBadge.textContent = 'SSE 已连接';
    } else if (store.sseStatus === 'error') {
      sseBadge.className = 'tag tag-err mono';
      sseBadge.textContent = 'SSE 重连中';
    } else {
      sseBadge.className = 'tag mono';
      sseBadge.textContent = 'SSE 连接中';
    }
  }

  const levelFilter = filterSelect ? filterSelect.value : 'all';
  const filtered =
    levelFilter === 'all'
      ? store.logs
      : store.logs.filter((l) => l.level === levelFilter);

  if (filtered.length === 0) {
    terminal.innerHTML = `<div class="text-muted" style="padding:12px;">暂无符合条件的日志记录...</div>`;
    return;
  }

  terminal.innerHTML = filtered
    .map(
      (l) => `
    <div class="log-line">
      <span class="log-ts">${escapeHtml(String(l.timestamp).replace('T', ' ').slice(0, 19))}</span>
      <span class="log-lvl log-lvl-${escapeHtml(l.level)}">[${escapeHtml(l.level.toUpperCase())}]</span>
      <span class="log-msg">${l.source ? `<span class="text-muted">[${escapeHtml(l.source)}]</span> ` : ''}${escapeHtml(l.message)}</span>
    </div>
  `
    )
    .join('');

  if (autoScrollLogs) {
    terminal.scrollTop = terminal.scrollHeight;
  }
}

export function renderWorkbench(container) {
  const badge = container.querySelector('#wb-worker-badge');
  const worker = store.gateway?.worker || {};
  const state = worker.state || worker.status || (worker.running ? 'running' : 'stopped');

  if (badge) {
    const pidText = worker.pid ? ` (PID ${worker.pid})` : '';
    if (state === 'running' || state === 'ready') {
      badge.className = 'tag tag-ok mono';
      badge.textContent = `Worker: 运行中${pidText}`;
    } else if (state === 'starting' || state === 'restarting') {
      badge.className = 'tag tag-warn mono';
      badge.textContent = `Worker: ${state}`;
    } else {
      badge.className = 'tag mono';
      badge.textContent = `Worker: ${state}`;
    }
  }

  renderLogs(container);
}
