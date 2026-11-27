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
  if (s === 'native') return '<span class="tag tag-ok mono">native 原生</span>';
  if (s === 'bridge') return '<span class="tag tag-info mono">bridge 桥接</span>';
  return '<span class="tag tag-warn mono">unsupported</span>';
}

export function initOverview(container, actions) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">总览与能力矩阵</h1>
        <p class="panel-desc">探测本机博途版本、Openness 程序集、Windows 用户组、版本能力矩阵（native / bridge）与无界面预热服务</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="ov-btn-scan" type="button">↻ 重新扫描环境</button>
        <button class="btn btn-primary" id="ov-btn-doctor" type="button">✦ 一键执行 Doctor 体检</button>
      </div>
    </div>

    <div id="ov-prewarm-card"></div>
    <div id="ov-capability-card"></div>
    <div id="ov-env-body"></div>
    <div id="ov-doctor-body" class="mt-12"></div>
  `;

  const btnScan = container.querySelector('#ov-btn-scan');
  const btnDoctor = container.querySelector('#ov-btn-doctor');

  btnScan.addEventListener('click', () => {
    actions.loadEnvironment(true);
    actions.loadCapabilities();
    actions.loadPrewarmStatus();
  });

  btnDoctor.addEventListener('click', async () => {
    store.doctorLoading = true;
    store.doctorError = null;
    notify('doctor');
    try {
      const slotsConfig = store.gateway?.slots || store.gateway?.config?.slots || store.environment?.defaultSlots;
      store.doctor = await api.runDoctor(slotsConfig);
      showToast('Doctor 环境体检已完成', store.doctor?.ok ? 'ok' : 'warn');
    } catch (err) {
      store.doctorError = err.message;
      showToast(`Doctor 体检失败: ${err.message}`, 'err');
    } finally {
      store.doctorLoading = false;
      notify('doctor');
    }
  });

  container.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-copy-cmd]');
    if (copyBtn) {
      const cmd = copyBtn.getAttribute('data-copy-cmd');
      try {
        await navigator.clipboard.writeText(cmd);
        showToast('已复制修复命令到剪贴板', 'ok');
      } catch {
        showToast('复制失败，请手动选中命令文本复制', 'warn');
      }
      return;
    }

    const startPrewarmBtn = e.target.closest('#ov-btn-prewarm-start');
    if (startPrewarmBtn) {
      const verSelect = container.querySelector('#ov-prewarm-ver');
      const ver = verSelect ? verSelect.value : '21';
      startPrewarmBtn.disabled = true;
      try {
        store.prewarm = await api.startPrewarm(ver);
        showToast(`已启动 V${ver} 无界面预热实例`, 'ok');
        notify('prewarm');
      } catch (err) {
        showToast(`预热启动失败: ${err.message}`, 'err');
      } finally {
        startPrewarmBtn.disabled = false;
      }
      return;
    }

    const stopPrewarmBtn = e.target.closest('#ov-btn-prewarm-stop');
    if (stopPrewarmBtn) {
      stopPrewarmBtn.disabled = true;
      try {
        store.prewarm = await api.stopPrewarm();
        showToast('已停止无界面预热实例', 'warn');
        notify('prewarm');
      } catch (err) {
        showToast(`预热停止失败: ${err.message}`, 'err');
      } finally {
        stopPrewarmBtn.disabled = false;
      }
    }
  });

  renderOverview(container);
}

export function renderOverview(container) {
  const prewarmCard = container.querySelector('#ov-prewarm-card');
  const capCard = container.querySelector('#ov-capability-card');
  const envBody = container.querySelector('#ov-env-body');
  const docBody = container.querySelector('#ov-doctor-body');
  if (!envBody || !docBody) return;

  const btnScan = container.querySelector('#ov-btn-scan');
  const btnDoctor = container.querySelector('#ov-btn-doctor');
  if (btnScan) btnScan.disabled = store.envLoading;
  if (btnDoctor) btnDoctor.disabled = store.doctorLoading;

  // 1. 无界面预热 (Prewarm) 卡片
  if (prewarmCard) {
    const pw = store.prewarm || {};
    const running = Boolean(pw.running || pw.active || pw.state === 'running');
    prewarmCard.innerHTML = `
      <div class="card">
        <div class="flex-between">
          <div>
            <div class="flex-row">
              <h2 class="card-title">TIA Portal 无界面预热 (Prewarm)</h2>
              ${running ? '<span class="tag tag-ok">预热运行中</span>' : '<span class="tag">未启动</span>'}
              ${pw.pid ? `<span class="tag tag-info mono">PID ${escapeHtml(pw.pid)}</span>` : ''}
            </div>
            <div class="card-subtitle mt-8">${escapeHtml(pw.message || '后台预加载博途 Openness 运行时，将冷启动 ~3 分钟降至秒级响应')}</div>
          </div>
          <div class="flex-row">
            <select class="select" id="ov-prewarm-ver" style="width:110px;">
              <option value="21" ${pw.version === '21' ? 'selected' : ''}>V21</option>
              <option value="20" ${pw.version === '20' ? 'selected' : ''}>V20</option>
            </select>
            <button class="btn btn-ok btn-sm" id="ov-btn-prewarm-start" type="button">▶ 启动预热</button>
            <button class="btn btn-danger btn-sm" id="ov-btn-prewarm-stop" type="button">■ 停止</button>
          </div>
        </div>
      </div>
    `;
  }

  // 2. 版本能力矩阵卡片
  if (capCard) {
    if (store.capLoading && !store.capabilities) {
      capCard.innerHTML = `<div class="card"><div class="state-box"><span class="spinner"></span> 正在加载版本能力矩阵...</div></div>`;
    } else if (store.capError && !store.capabilities) {
      capCard.innerHTML = `<div class="card"><div class="state-box state-error">能力矩阵加载失败: ${escapeHtml(store.capError)}</div></div>`;
    } else if (store.capabilities) {
      const cap = store.capabilities;
      const features = Array.isArray(cap.features) ? cap.features : [];
      const detected = Array.isArray(cap.detectedVersions) ? cap.detectedVersions : [];
      capCard.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">本机版本能力矩阵 (V16–V21)</h2>
              <span class="card-subtitle">已检出版本: ${detected.length ? detected.map((v) => `V${escapeHtml(v)}`).join(', ') : '无'} ｜ 当前主力: V${escapeHtml(cap.activeVersion || '21')}</span>
            </div>
            <span class="tag tag-info">${features.length} 项能力</span>
          </div>
          ${
            features.length === 0
              ? `<div class="state-box">暂无能力矩阵条目。</div>`
              : `<div class="cap-grid">
                  ${features
                    .map(
                      (f) => `
                    <div class="cap-item">
                      <div class="flex-between mb-8">
                        <strong style="font-size:12.5px;">${escapeHtml(f.name || f.id)}</strong>
                        ${renderCapStatusTag(f.status)}
                      </div>
                      <div class="text-muted" style="font-size:11px;">
                        分类: ${escapeHtml(f.category || '-')} ｜ 引擎: <span class="mono">${escapeHtml(f.engine || '-')}</span> ｜ 最低 V${escapeHtml(f.minVersion || '-')}
                      </div>
                      ${f.note ? `<div class="text-secondary mt-8" style="font-size:11.5px;">${escapeHtml(f.note)}</div>` : ''}
                    </div>`
                    )
                    .join('')}
                </div>`
          }
        </div>
      `;
    } else {
      capCard.innerHTML = '';
    }
  }

  // 3. 环境信息渲染
  if (store.envLoading && !store.environment) {
    envBody.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在扫描本机博途注册表与进程...</div>`;
  } else if (store.envError && !store.environment) {
    envBody.innerHTML = `<div class="state-box state-error">环境扫描失败: ${escapeHtml(store.envError)}</div>`;
  } else if (!store.environment) {
    envBody.innerHTML = `<div class="state-box">暂无环境探测数据，请点击“重新扫描环境”。</div>`;
  } else {
    const env = store.environment;
    const installations = Array.isArray(env.installations) ? env.installations : [];
    const processes = Array.isArray(env.runningProcesses) ? env.runningProcesses : [];
    const userGroup = env.userGroup || {};
    const allowList = Array.isArray(env.allowList) ? env.allowList : [];

    envBody.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">已安装博途版本与 Openness 程序集</h2>
            <span class="card-subtitle">探测时间: ${escapeHtml(env.detectedAt || '-')}</span>
          </div>
          <span class="tag tag-info">共检出 ${installations.length} 个版本</span>
        </div>
        ${
          installations.length === 0
            ? `<div class="state-box">未在本机注册表中检测到已安装的 TIA Portal Openness 版本。</div>`
            : installations
                .map((inst) => {
                  const dll = inst.dllStatus || {};
                  const foundList = Array.isArray(dll.found) ? dll.found : [];
                  const missingList = Array.isArray(dll.missing) ? dll.missing : [];
                  const options = Array.isArray(inst.options) ? inst.options : [];
                  return `
                    <div class="card" style="background: var(--bg-elevated); margin-bottom: 10px;">
                      <div class="flex-between mb-8">
                        <div class="flex-row">
                          <span class="tag tag-info mono">V${escapeHtml(inst.majorVersion)}</span>
                          <strong>${escapeHtml(inst.displayName || `TIA Portal V${inst.majorVersion}`)}</strong>
                          ${
                            dll.complete
                              ? '<span class="tag tag-ok">Openness DLL 完整</span>'
                              : '<span class="tag tag-err">Openness DLL 缺失</span>'
                          }
                        </div>
                        <span class="text-muted mono" style="font-size:11px;">来源: ${escapeHtml(inst.source || 'Registry')}</span>
                      </div>
                      <div class="kv-list">
                        <div class="kv-item">
                          <span class="kv-key">安装路径</span>
                          <span class="kv-val mono">${escapeHtml(inst.installPath || '-')}</span>
                        </div>
                        <div class="kv-item">
                          <span class="kv-key">Openness 目录</span>
                          <span class="kv-val mono">${escapeHtml(inst.opennessPath || '-')}</span>
                        </div>
                        <div class="kv-item">
                          <span class="kv-key">程序集版本 / Token</span>
                          <span class="kv-val mono">${escapeHtml(inst.opennessAssemblyVersion || '-')} / ${escapeHtml(inst.publicKeyToken || '-')}</span>
                        </div>
                        <div class="kv-item">
                          <span class="kv-key">已检出 DLL (${foundList.length})</span>
                          <span class="kv-val mono">${foundList.length ? foundList.map(escapeHtml).join(', ') : '无'}</span>
                        </div>
                        ${
                          missingList.length
                            ? `<div class="kv-item">
                                <span class="kv-key text-err">缺失 DLL (${missingList.length})</span>
                                <span class="kv-val mono text-err">${missingList.map(escapeHtml).join(', ')}</span>
                              </div>`
                            : ''
                        }
                        <div class="kv-item">
                          <span class="kv-key">已安装选件 (${options.length})</span>
                          <span class="kv-val">${
                            options.length
                              ? options.map((opt) => `<span class="tag" style="margin:2px;">${escapeHtml(typeof opt === 'string' ? opt : opt.name || opt.displayName || JSON.stringify(opt))}</span>`).join('')
                              : '<span class="text-muted">无选件信息</span>'
                          }</span>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')
        }
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Windows Openness 用户组权限</h2>
            ${
              userGroup.inOpennessGroup
                ? '<span class="tag tag-ok">权限正常</span>'
                : '<span class="tag tag-warn">未检测到组成员</span>'
            }
          </div>
          <div class="kv-list">
            <div class="kv-item">
              <span class="kv-key">当前匹配组</span>
              <span class="kv-val mono">${
                Array.isArray(userGroup.matchedGroups) && userGroup.matchedGroups.length
                  ? userGroup.matchedGroups.map(escapeHtml).join(', ')
                  : '无'
              }</span>
            </div>
            <div class="kv-item">
              <span class="kv-key">检查目标组</span>
              <span class="kv-val mono">${
                Array.isArray(userGroup.checkedGroups) && userGroup.checkedGroups.length
                  ? userGroup.checkedGroups.map(escapeHtml).join(', ')
                  : 'Siemens TIA Portal Openness Users / Siemens TIA Openness'
              }</span>
            </div>
          </div>
          ${
            userGroup.guidance
              ? `<div class="mt-12"><pre class="code-block">${escapeHtml(userGroup.guidance)}</pre></div>`
              : ''
          }
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">运行中的博途进程</h2>
            <span class="tag">${processes.length} 个实例</span>
          </div>
          ${
            processes.length === 0
              ? `<div class="state-box">当前未检测到运行中的 Siemens.Automation.Portal.exe 进程。</div>`
              : `<div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>PID</th>
                        <th>推断版本</th>
                        <th>窗口标题</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${processes
                        .map(
                          (p) => `
                        <tr>
                          <td class="mono">${escapeHtml(p.pid)}</td>
                          <td><span class="tag tag-info mono">${escapeHtml(p.inferredVersion || '未知')}</span></td>
                          <td class="mono">${escapeHtml(p.windowTitle || p.name || '-')}</td>
                        </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Openness AllowList 白名单注册表条目</h2>
          <span class="tag">${allowList.length} 条记录</span>
        </div>
        ${
          allowList.length === 0
            ? `<div class="state-box">AllowList 注册表项为空。首次连接时博途将弹出授权确认框。</div>`
            : `<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>可执行程序</th>
                      <th>条目名称</th>
                      <th>注册路径</th>
                      <th>文件状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${allowList
                      .map(
                        (item) => `
                      <tr>
                        <td class="mono">${escapeHtml(item.exeName || '-')}</td>
                        <td class="mono">${escapeHtml(item.entryName || '-')}</td>
                        <td class="mono">${escapeHtml(item.path || '-')}</td>
                        <td>${
                          item.exists
                            ? '<span class="tag tag-ok">文件存在</span>'
                            : '<span class="tag tag-warn">路径无效</span>'
                        }</td>
                      </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;
  }

  // 4. Doctor 体检结果渲染
  if (store.doctorLoading) {
    docBody.innerHTML = `<div class="card"><div class="state-box"><span class="spinner"></span> 正在执行 Doctor 全面体检...</div></div>`;
  } else if (store.doctorError) {
    docBody.innerHTML = `<div class="card"><div class="state-box state-error">Doctor 体检出错: ${escapeHtml(store.doctorError)}</div></div>`;
  } else if (!store.doctor) {
    docBody.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Doctor 诊断报告</h2>
          <span class="text-muted">尚未运行</span>
        </div>
        <div class="state-box">点击右上角“✦ 一键执行 Doctor 体检”检查组权限、Openness DLL、AllowList 与 Worker 可执行文件就绪状态。</div>
      </div>
    `;
  } else {
    const doc = store.doctor;
    const checks = Array.isArray(doc.checks) ? doc.checks : [];
    docBody.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Doctor 诊断报告</h2>
            <span class="card-subtitle">${escapeHtml(doc.summary || '')}</span>
          </div>
          <div class="flex-row">
            ${doc.score !== undefined ? `<span class="tag tag-info mono">评分: ${escapeHtml(doc.score)}</span>` : ''}
            ${doc.ok ? '<span class="tag tag-ok">总体就绪</span>' : '<span class="tag tag-warn">存在待修复项</span>'}
          </div>
        </div>
        ${
          checks.length === 0
            ? `<div class="state-box">未返回具体检查项。</div>`
            : `<div class="kv-list">
                ${checks
                  .map(
                    (c) => `
                  <div class="card" style="background: var(--bg-elevated); margin-bottom: 6px; padding: 12px;">
                    <div class="flex-between mb-8">
                      <div class="flex-row">
                        ${renderStatusTag(c.status)}
                        <strong>${escapeHtml(c.title || c.id)}</strong>
                        <span class="text-muted mono" style="font-size:11px;">(${escapeHtml(c.id)})</span>
                      </div>
                    </div>
                    <div class="text-secondary" style="font-size:12px;">${escapeHtml(c.detail || '')}</div>
                    ${
                      c.fixCommand
                        ? `<div class="mt-8">
                            <div class="flex-between mb-8">
                              <span class="text-muted" style="font-size:11px;">可执行修复命令：</span>
                              <button class="btn btn-sm" type="button" data-copy-cmd="${escapeHtml(c.fixCommand)}">复制命令</button>
                            </div>
                            <pre class="code-block">${escapeHtml(c.fixCommand)}</pre>
                          </div>`
                        : ''
                    }
                  </div>
                `
                  )
                  .join('')}
              </div>`
        }
      </div>
    `;
  }
}
