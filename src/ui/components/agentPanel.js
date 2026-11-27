import { api } from '../api.js';
import { store, notify, escapeHtml, showToast } from '../state.js';
import { icons } from '../icons.js';

const QUICK_PROMPTS = [
  '扫描本机博途环境并检查 Openness 权限是否就绪',
  '帮我预检一段含中文注释的 SCL 代码是否缺少 UTF-8 BOM',
  '搜索用于导出 PLC 块或生成项目的 MCP 工具',
  '试算工程 D:\\Projects\\Line01\\Line01.ap21 的最佳引擎路由'
];

/**
 * 将包含 ```code``` 块的文本安全渲染为带复制按钮的 HTML
 */
function renderMessageContent(text) {
  const raw = String(text || '');
  const parts = [];
  const regex = /```([\w-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      parts.push(`<div>${escapeHtml(raw.slice(lastIndex, match.index)).replaceAll('\n', '<br>')}</div>`);
    }
    const lang = match[1] || 'text';
    const code = match[2];
    parts.push(`
      <div class="chat-code-wrap">
        <div class="chat-code-head">
          <span class="mono">${escapeHtml(lang)}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-copy-code="${escapeHtml(code)}">${icons.copy()} 复制</button>
        </div>
        <pre class="chat-code-pre">${escapeHtml(code)}</pre>
      </div>
    `);
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < raw.length) {
    parts.push(`<div>${escapeHtml(raw.slice(lastIndex)).replaceAll('\n', '<br>')}</div>`);
  }
  return parts.join('') || '<span class="text-muted">...</span>';
}

function renderMessagesHtml(messages) {
  if (!messages || messages.length === 0) {
    return `
      <div class="state-box" style="margin:auto 0;">
        <div style="font-size:14px;font-weight:600;color:var(--text-primary);margin-bottom:6px;">TIA 自动化工程 AI 助手</div>
        <div>可直接询问博途环境诊断、SCL 语法预检、SimaticML 块解析或安全调用 Openness 工具。</div>
      </div>
    `;
  }

  return messages
    .map((m) => {
      if (m.role === 'user') {
        return `
          <div class="chat-msg msg-user">
            <div class="msg-bubble">${escapeHtml(m.content).replaceAll('\n', '<br>')}</div>
          </div>
        `;
      }

      const toolsHtml = Array.isArray(m.toolCalls) && m.toolCalls.length
        ? m.toolCalls
            .map(
              (tc) => `
            <details class="tool-call-card">
              <summary>${tc.done ? '✓' : '⟳'} 工具调用: ${escapeHtml(tc.toolName || tc.name || 'tool')}</summary>
              ${tc.args ? `<pre class="code-block mt-8">${escapeHtml(typeof tc.args === 'string' ? tc.args : JSON.stringify(tc.args, null, 2))}</pre>` : ''}
              ${tc.result !== undefined ? `<pre class="code-block mt-8">${escapeHtml(typeof tc.result === 'string' ? tc.result : JSON.stringify(tc.result, null, 2))}</pre>` : ''}
            </details>`
            )
            .join('')
        : '';

      const approvalHtml = m.approval
        ? `
          <div class="approval-inline-card">
            <div class="flex-between mb-8">
              <strong>⚠ 高危操作需人工审批: <span class="mono">${escapeHtml(m.approval.toolName || '-')}</span></strong>
              <span class="tag tag-warn mono">${escapeHtml(m.approval.riskLevel || 'high')}</span>
            </div>
            <div class="text-secondary mb-8" style="font-size:12px;">${escapeHtml(m.approval.impactSummary || '该操作可能修改工程或设备状态，请确认是否继续。')}</div>
            ${
              m.approval.resolved
                ? `<span class="tag ${m.approval.resolved === 'approve' ? 'tag-ok' : 'tag-err'}">${m.approval.resolved === 'approve' ? '已批准并续跑' : '已拒绝'}</span>`
                : `<div class="flex-row">
                    <button type="button" class="btn btn-ok btn-sm" data-agent-approve="${escapeHtml(m.approval.approvalId || m.approval.id)}">✓ 批准执行</button>
                    <button type="button" class="btn btn-danger btn-sm" data-agent-reject="${escapeHtml(m.approval.approvalId || m.approval.id)}">✕ 拒绝</button>
                  </div>`
            }
          </div>`
        : '';

      const errHtml = m.error ? `<div class="text-err mt-8" style="font-size:12px;">✖ ${escapeHtml(m.error)}</div>` : '';

      return `
        <div class="chat-msg msg-assistant">
          ${toolsHtml}
          <div class="msg-bubble">${renderMessageContent(m.content)}${errHtml}</div>
          ${approvalHtml}
        </div>
      `;
    })
    .join('');
}

export async function loadAgentBootstrap() {
  try {
    const [presetsRes, profilesRes, sessionsRes] = await Promise.all([
      api.getAgentPresets().catch(() => ({ presets: [] })),
      api.listAgentProfiles().catch(() => ({ profiles: [] })),
      api.listAgentSessions().catch(() => ({ sessions: [] }))
    ]);

    store.agent.presets = Array.isArray(presetsRes)
      ? presetsRes
      : presetsRes?.presets || presetsRes?.items || [];
    store.agent.profiles = Array.isArray(profilesRes)
      ? profilesRes
      : profilesRes?.profiles || profilesRes?.items || [];
    store.agent.activeProfileId =
      profilesRes?.activeProfileId ||
      store.agent.profiles.find((p) => p.active || p.isActive)?.id ||
      store.agent.profiles[0]?.id ||
      null;
    store.agent.sessions = Array.isArray(sessionsRes)
      ? sessionsRes
      : sessionsRes?.sessions || sessionsRes?.items || [];
    notify('agent');
  } catch (err) {
    console.warn('加载 AI Agent 元数据失败:', err);
  }
}

async function selectSession(sessionId) {
  try {
    const detail = await api.getAgentSession(sessionId);
    const sess = detail?.session || detail;
    store.agent.currentSessionId = sess.id || sessionId;
    store.agent.messages = Array.isArray(sess.messages)
      ? sess.messages.map((m, idx) => ({
          id: m.id || `hist-${idx}`,
          role: m.role,
          content: m.content || '',
          toolCalls: m.toolCalls || []
        }))
      : [];
    notify('agent');
  } catch (err) {
    showToast(`加载会话失败: ${err.message}`, 'err');
  }
}

async function sendChatMessage(messageText) {
  const text = String(messageText || '').trim();
  if (!text) return;
  if (store.agent.streaming) {
    showToast('AI 正在回复中，请稍候或先停止生成', 'warn');
    return;
  }

  store.agent.messages.push({ id: `u-${Date.now()}`, role: 'user', content: text });
  const assistantMsg = {
    id: `a-${Date.now()}`,
    role: 'assistant',
    content: '',
    toolCalls: [],
    approval: null
  };
  store.agent.messages.push(assistantMsg);
  store.agent.streaming = true;
  const ac = new AbortController();
  store.agent.abortController = ac;
  notify('agent');

  const handleStreamEvent = ({ type, data }) => {
    if (type === 'session' && data?.sessionId) {
      store.agent.currentSessionId = data.sessionId;
    } else if (type === 'delta') {
      const chunk = typeof data === 'string' ? data : data?.text || data?.delta || data?.content || '';
      assistantMsg.content += chunk;
    } else if (type === 'tool_start') {
      assistantMsg.toolCalls.push({
        id: data?.id || data?.callId,
        toolName: data?.toolName || data?.name,
        args: data?.args,
        done: false
      });
    } else if (type === 'tool_result') {
      const target =
        assistantMsg.toolCalls.find((t) => (data?.callId && t.id === data.callId) || !t.done) ||
        assistantMsg.toolCalls[assistantMsg.toolCalls.length - 1];
      if (target) {
        target.result = data?.result ?? data;
        target.done = true;
      }
    } else if (type === 'approval_required') {
      assistantMsg.approval = data;
    } else if (type === 'error') {
      assistantMsg.error = data?.message || data?.error || String(data);
    } else if (type === 'done') {
      if (data?.content && !assistantMsg.content) {
        assistantMsg.content = data.content;
      }
    }
    notify('agent');
  };

  try {
    await api.streamAgentChat(
      {
        sessionId: store.agent.currentSessionId || undefined,
        message: text,
        profileId: store.agent.activeProfileId || undefined
      },
      handleStreamEvent,
      ac.signal
    );
    const sessRes = await api.listAgentSessions().catch(() => null);
    if (sessRes) {
      store.agent.sessions = Array.isArray(sessRes)
        ? sessRes
        : sessRes.sessions || sessRes.items || [];
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      assistantMsg.error = err.message;
      showToast(`AI 对话出错: ${err.message}`, 'err');
    }
  } finally {
    store.agent.streaming = false;
    store.agent.abortController = null;
    notify('agent');
  }
}

async function handleApprovalDecision(approvalId, decision) {
  if (!store.agent.currentSessionId) return;
  const targetMsg = [...store.agent.messages].reverse().find(
    (m) => m.approval && (m.approval.approvalId === approvalId || m.approval.id === approvalId)
  );
  if (targetMsg?.approval) {
    targetMsg.approval.resolved = decision;
  }

  const resumedMsg = {
    id: `a-res-${Date.now()}`,
    role: 'assistant',
    content: '',
    toolCalls: [],
    approval: null
  };
  store.agent.messages.push(resumedMsg);
  store.agent.streaming = true;
  notify('agent');

  try {
    await api.streamAgentResume(
      {
        sessionId: store.agent.currentSessionId,
        approvalId,
        decision
      },
      ({ type, data }) => {
        if (type === 'delta') {
          resumedMsg.content += typeof data === 'string' ? data : data?.text || data?.delta || data?.content || '';
        } else if (type === 'tool_start') {
          resumedMsg.toolCalls.push({ toolName: data?.toolName || data?.name, args: data?.args, done: false });
        } else if (type === 'tool_result') {
          const t = resumedMsg.toolCalls[resumedMsg.toolCalls.length - 1];
          if (t) {
            t.result = data?.result ?? data;
            t.done = true;
          }
        } else if (type === 'error') {
          resumedMsg.error = data?.message || data?.error || String(data);
        }
        notify('agent');
      }
    );
  } catch (err) {
    resumedMsg.error = err.message;
    showToast(`续跑失败: ${err.message}`, 'err');
  } finally {
    store.agent.streaming = false;
    notify('agent');
  }
}

/**
 * 打开模型 API 配置模态框
 */
export function openProfileModal(editProfile = null) {
  const modal = document.getElementById('agent-profile-modal');
  if (!modal) return;

  const presets = store.agent.presets || [];
  const initial = editProfile || {
    id: '',
    name: 'DeepSeek 主力模型',
    protocol: presets[0]?.protocol || 'openai',
    presetId: presets[0]?.id || 'deepseek',
    baseUrl: presets[0]?.baseUrl || 'https://api.deepseek.com/v1',
    apiKey: '',
    model: presets[0]?.defaultModel || 'deepseek-chat',
    temperature: 0.2,
    systemPrompt: ''
  };

  modal.classList.remove('hidden');
  modal.innerHTML = `
    <div class="modal-dialog">
      <div class="flex-between mb-12">
        <h2 class="card-title" style="font-size:16px;">配置 AI 模型 API</h2>
        <button type="button" class="btn btn-ghost btn-sm" id="mdl-close">${icons.close()}</button>
      </div>

      <div class="form-group">
        <label class="form-label">选择厂商预设（自动填充 BaseURL 与协议）</label>
        <select class="select" id="mdl-preset">
          <option value="">自定义配置</option>
          ${presets
            .map(
              (p) =>
                `<option value="${escapeHtml(p.id)}" ${initial.presetId === p.id ? 'selected' : ''}>${escapeHtml(p.name || p.label || p.id)} (${escapeHtml(p.protocol)})</option>`
            )
            .join('')}
        </select>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">配置名称</label>
          <input class="input" id="mdl-name" type="text" value="${escapeHtml(initial.name || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">接口协议</label>
          <select class="select" id="mdl-protocol">
            <option value="openai" ${initial.protocol === 'openai' ? 'selected' : ''}>OpenAI 兼容 (DeepSeek/GLM/Qwen/Ollama)</option>
            <option value="anthropic" ${initial.protocol === 'anthropic' ? 'selected' : ''}>Anthropic Claude</option>
            <option value="gemini" ${initial.protocol === 'gemini' ? 'selected' : ''}>Google Gemini</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">API Base URL</label>
        <input class="input mono" id="mdl-baseurl" type="text" value="${escapeHtml(initial.baseUrl || '')}" placeholder="https://api.deepseek.com/v1" />
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">模型名称 (Model)</label>
          <input class="input mono" id="mdl-model" type="text" value="${escapeHtml(initial.model || '')}" placeholder="deepseek-chat" />
        </div>
        <div class="form-group">
          <label class="form-label">Temperature (0–1)</label>
          <input class="input mono" id="mdl-temp" type="number" step="0.1" min="0" max="2" value="${escapeHtml(initial.temperature ?? 0.2)}" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">API Key ${initial.hasApiKey ? '<span class="text-muted">(留空则保留原密钥)</span>' : ''}</label>
        <input class="input mono" id="mdl-apikey" type="password" value="" placeholder="${initial.apiKeyMasked ? `当前: ${initial.apiKeyMasked}` : 'sk-...'}" />
      </div>

      <div class="form-group">
        <label class="form-label">系统提示词 (System Prompt，可选)</label>
        <textarea class="textarea" id="mdl-sys" rows="3" placeholder="留空使用内置西门子博途工程专家提示词">${escapeHtml(initial.systemPrompt || '')}</textarea>
      </div>

      <div id="mdl-test-result" class="mb-12"></div>

      <div class="flex-between">
        <button type="button" class="btn" id="mdl-btn-test">✦ 测试连接</button>
        <div class="flex-row">
          <button type="button" class="btn btn-ghost" id="mdl-btn-cancel">取消</button>
          <button type="button" class="btn btn-primary" id="mdl-btn-save">保存并启用</button>
        </div>
      </div>
    </div>
  `;

  const close = () => modal.classList.add('hidden');
  modal.querySelector('#mdl-close').addEventListener('click', close);
  modal.querySelector('#mdl-btn-cancel').addEventListener('click', close);

  modal.querySelector('#mdl-preset').addEventListener('change', (e) => {
    const p = presets.find((x) => x.id === e.target.value);
    if (!p) return;
    modal.querySelector('#mdl-name').value = p.name || p.label || p.id;
    modal.querySelector('#mdl-protocol').value = p.protocol || 'openai';
    modal.querySelector('#mdl-baseurl').value = p.baseUrl || '';
    modal.querySelector('#mdl-model').value = p.defaultModel || p.model || '';
  });

  const collect = () => ({
    id: initial.id || undefined,
    name: modal.querySelector('#mdl-name').value.trim(),
    protocol: modal.querySelector('#mdl-protocol').value,
    baseUrl: modal.querySelector('#mdl-baseurl').value.trim(),
    model: modal.querySelector('#mdl-model').value.trim(),
    temperature: Number(modal.querySelector('#mdl-temp').value) || 0.2,
    apiKey: modal.querySelector('#mdl-apikey').value.trim() || undefined,
    systemPrompt: modal.querySelector('#mdl-sys').value.trim() || undefined
  });

  modal.querySelector('#mdl-btn-test').addEventListener('click', async () => {
    const box = modal.querySelector('#mdl-test-result');
    box.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在测试模型连通性...</div>`;
    try {
      const res = await api.testAgentProfile(collect());
      box.innerHTML = res.ok
        ? `<div class="tag tag-ok">✓ 连接成功 (${escapeHtml(res.latencyMs ?? '-')}ms) — ${escapeHtml(res.message || res.model || 'OK')}</div>`
        : `<div class="tag tag-err">✕ 连接失败: ${escapeHtml(res.message || '未知错误')}</div>`;
    } catch (err) {
      box.innerHTML = `<div class="tag tag-err">✕ 测试异常: ${escapeHtml(err.message)}</div>`;
    }
  });

  modal.querySelector('#mdl-btn-save').addEventListener('click', async () => {
    const payload = collect();
    if (!payload.name || !payload.baseUrl || !payload.model) {
      showToast('请填写配置名称、Base URL 与模型名称', 'warn');
      return;
    }
    try {
      const saved = await api.saveAgentProfile(payload);
      const id = saved?.profile?.id || saved?.id;
      if (id) await api.activateAgentProfile(id);
      await loadAgentBootstrap();
      showToast('模型配置已保存并激活', 'ok');
      close();
    } catch (err) {
      showToast(`保存失败: ${err.message}`, 'err');
    }
  });
}

function bindChatEvents(root) {
  root.addEventListener('click', (e) => {
    const copyCodeBtn = e.target.closest('[data-copy-code]');
    if (copyCodeBtn) {
      navigator.clipboard.writeText(copyCodeBtn.getAttribute('data-copy-code')).then(
        () => showToast('已复制代码', 'ok'),
        () => showToast('复制失败', 'warn')
      );
      return;
    }

    const appBtn = e.target.closest('[data-agent-approve]');
    if (appBtn) {
      handleApprovalDecision(appBtn.getAttribute('data-agent-approve'), 'approve');
      return;
    }

    const rejBtn = e.target.closest('[data-agent-reject]');
    if (rejBtn) {
      handleApprovalDecision(rejBtn.getAttribute('data-agent-reject'), 'reject');
      return;
    }

    const promptBtn = e.target.closest('[data-quick-prompt]');
    if (promptBtn) {
      const input = root.querySelector('.js-chat-input');
      if (input) {
        input.value = promptBtn.getAttribute('data-quick-prompt');
        input.focus();
      }
    }
  });
}

export function initAgentPanel(container) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">AI 工程助手</h1>
        <p class="panel-desc">支持 DeepSeek / OpenAI / GLM / Qwen / Claude / Gemini / Ollama，自主编排博途诊断、预检与受控操作</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="ag-btn-new-profile" type="button">${icons.settings()} 模型 API 配置</button>
        <button class="btn btn-primary" id="ag-btn-new-session" type="button">${icons.plus()} 新建对话</button>
      </div>
    </div>

    <div class="agent-workbench">
      <div class="agent-sidebar">
        <div>
          <div class="flex-between mb-8">
            <strong style="font-size:12px;">模型 Profile</strong>
            <button class="btn btn-ghost btn-sm" id="ag-side-add-profile" type="button">+ 新增</button>
          </div>
          <div id="ag-profile-list" class="kv-list"></div>
        </div>
        <div style="border-top:1px solid var(--border-subtle); padding-top:10px;">
          <div class="flex-between mb-8">
            <strong style="font-size:12px;">会话历史</strong>
          </div>
          <div id="ag-session-list" class="kv-list"></div>
        </div>
      </div>

      <div class="agent-chat-pane">
        <div class="chat-messages" id="ag-chat-messages"></div>
        <div class="chat-input-bar">
          <div class="flex-row">
            ${QUICK_PROMPTS.map(
              (q) =>
                `<button type="button" class="btn btn-ghost btn-sm" data-quick-prompt="${escapeHtml(q)}">${escapeHtml(q.slice(0, 18))}…</button>`
            ).join('')}
          </div>
          <div class="flex-row" style="align-items:flex-end;">
            <textarea class="textarea js-chat-input" id="ag-chat-input" rows="2" placeholder="输入博途工程指令（Enter 发送，Shift+Enter 换行）..." style="flex:1;"></textarea>
            <button class="btn btn-primary" id="ag-btn-send" type="button">${icons.send()} 发送</button>
          </div>
        </div>
      </div>
    </div>
  `;

  bindChatEvents(container);

  container.querySelector('#ag-btn-new-profile').addEventListener('click', () => openProfileModal());
  container.querySelector('#ag-side-add-profile').addEventListener('click', () => openProfileModal());

  container.querySelector('#ag-btn-new-session').addEventListener('click', async () => {
    store.agent.currentSessionId = null;
    store.agent.messages = [];
    notify('agent');
  });

  container.addEventListener('click', async (e) => {
    const delProfBtn = e.target.closest('[data-delete-profile]');
    if (delProfBtn) {
      e.stopPropagation();
      const id = delProfBtn.getAttribute('data-delete-profile');
      try {
        await api.deleteAgentProfile(id);
        await loadAgentBootstrap();
        showToast('已删除模型配置', 'warn');
      } catch (err) {
        showToast(`删除失败: ${err.message}`, 'err');
      }
      return;
    }

    const actBtn = e.target.closest('[data-activate-profile]');
    if (actBtn) {
      const id = actBtn.getAttribute('data-activate-profile');
      try {
        await api.activateAgentProfile(id);
        store.agent.activeProfileId = id;
        notify('agent');
        showToast('已切换当前 AI 模型', 'ok');
      } catch (err) {
        showToast(`切换失败: ${err.message}`, 'err');
      }
      return;
    }

    const sessBtn = e.target.closest('[data-session-id]');
    if (sessBtn && !e.target.closest('[data-delete-session]')) {
      selectSession(sessBtn.getAttribute('data-session-id'));
      return;
    }

    const delSessBtn = e.target.closest('[data-delete-session]');
    if (delSessBtn) {
      e.stopPropagation();
      const id = delSessBtn.getAttribute('data-delete-session');
      try {
        await api.deleteAgentSession(id);
        if (store.agent.currentSessionId === id) {
          store.agent.currentSessionId = null;
          store.agent.messages = [];
        }
        await loadAgentBootstrap();
      } catch (err) {
        showToast(`删除会话失败: ${err.message}`, 'err');
      }
    }
  });

  const input = container.querySelector('#ag-chat-input');
  const send = () => {
    const val = input.value;
    if (!val.trim()) return;
    input.value = '';
    sendChatMessage(val);
  };
  container.querySelector('#ag-btn-send').addEventListener('click', send);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  renderAgentPanel(container);
}

export function renderAgentPanel(container) {
  const profList = container.querySelector('#ag-profile-list');
  const sessList = container.querySelector('#ag-session-list');
  const msgBox = container.querySelector('#ag-chat-messages');
  const sendBtn = container.querySelector('#ag-btn-send');
  if (!profList || !sessList || !msgBox) return;

  if (sendBtn) sendBtn.disabled = store.agent.streaming;

  const profiles = store.agent.profiles || [];
  profList.innerHTML =
    profiles.length === 0
      ? `<div class="text-muted" style="font-size:11.5px;">暂无模型配置，请点击“+ 新增”。</div>`
      : profiles
          .map((p) => {
            const active = p.id === store.agent.activeProfileId;
            return `
              <div class="session-item ${active ? 'active' : ''}" data-activate-profile="${escapeHtml(p.id)}">
                <div style="min-width:0;">
                  <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
                  <div class="mono text-muted" style="font-size:10.5px;">${escapeHtml(p.model)}</div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" data-delete-profile="${escapeHtml(p.id)}" title="删除">${icons.trash()}</button>
              </div>
            `;
          })
          .join('');

  const sessions = store.agent.sessions || [];
  sessList.innerHTML =
    sessions.length === 0
      ? `<div class="text-muted" style="font-size:11.5px;">暂无历史对话。</div>`
      : sessions
          .map((s) => {
            const active = s.id === store.agent.currentSessionId;
            return `
              <div class="session-item ${active ? 'active' : ''}" data-session-id="${escapeHtml(s.id)}">
                <div style="min-width:0;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.title || '新对话')}</div>
                <button type="button" class="btn btn-ghost btn-sm" data-delete-session="${escapeHtml(s.id)}" title="删除">${icons.trash()}</button>
              </div>
            `;
          })
          .join('');

  msgBox.innerHTML = renderMessagesHtml(store.agent.messages);
  msgBox.scrollTop = msgBox.scrollHeight;
}

/**
 * 全局右侧 AI 副驾抽屉 (420px)
 */
export function initCopilotDrawer(drawer) {
  drawer.innerHTML = `
    <div class="copilot-header">
      <div class="flex-row">
        <span class="text-accent">${icons.ai()}</span>
        <strong>AI 副驾</strong>
        <span class="tag tag-info mono" id="cp-model-tag" style="font-size:10.5px;">未配置</span>
      </div>
      <div class="flex-row">
        <button type="button" class="btn btn-ghost btn-sm" id="cp-btn-config" title="模型设置">${icons.settings()}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="cp-btn-close" title="收起">${icons.close()}</button>
      </div>
    </div>
    <div class="chat-messages" id="cp-chat-messages"></div>
    <div class="chat-input-bar">
      <div class="flex-row" style="align-items:flex-end;">
        <textarea class="textarea js-chat-input" id="cp-chat-input" rows="2" placeholder="向 AI 副驾提问..." style="flex:1;"></textarea>
        <button class="btn btn-primary btn-sm" id="cp-btn-send" type="button">${icons.send()}</button>
      </div>
    </div>
  `;

  bindChatEvents(drawer);

  drawer.querySelector('#cp-btn-config').addEventListener('click', () => openProfileModal());
  drawer.querySelector('#cp-btn-close').addEventListener('click', () => {
    store.agent.drawerOpen = false;
    notify('agent');
  });

  const input = drawer.querySelector('#cp-chat-input');
  const send = () => {
    const val = input.value;
    if (!val.trim()) return;
    input.value = '';
    sendChatMessage(val);
  };
  drawer.querySelector('#cp-btn-send').addEventListener('click', send);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  renderCopilotDrawer(drawer);
}

export function renderCopilotDrawer(drawer) {
  drawer.classList.toggle('hidden', !store.agent.drawerOpen);
  const tag = drawer.querySelector('#cp-model-tag');
  const activeProf = (store.agent.profiles || []).find((p) => p.id === store.agent.activeProfileId);
  if (tag) {
    tag.textContent = activeProf ? activeProf.model : '未配置模型';
  }
  const msgBox = drawer.querySelector('#cp-chat-messages');
  if (msgBox) {
    msgBox.innerHTML = renderMessagesHtml(store.agent.messages);
    msgBox.scrollTop = msgBox.scrollHeight;
  }
  const sendBtn = drawer.querySelector('#cp-btn-send');
  if (sendBtn) sendBtn.disabled = store.agent.streaming;
}
