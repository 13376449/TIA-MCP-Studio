import { api } from '../api.js';
import { escapeHtml, showToast } from '../state.js';

const INTEGRATED_UPSTREAMS = [
  { name: 'TIA_Portal_Openness_MCP', license: 'MIT', features: '200+ 全量工具、ScaffoldProject 蓝图、DescribeBlockLogic、S7DCL、预热、V21 运行时' },
  { name: 'tia-portal-mcp (Czarnak)', license: 'MIT', features: '双进程隔离、Worker 自恢复、read-only/read-write/full 三级闸门、AssemblyResolve' },
  { name: 'tiaopen-mcp', license: 'MIT', features: 'preflight_scl 编码/BOM/关键字预检规则与 Node.js ESM MCP 结构' },
  { name: 'tiaportal-mcp', license: 'MIT', features: '轻量级 Openness 错误码映射模型' },
  { name: 'siemens/tia-portal-openness-code-snippets', license: 'MIT', features: '官方 Openness 工程/PLC/HMI/导入导出标准代码模式' },
  { name: 'caprican/SimaticML', license: 'MIT', features: 'SimaticML XML 块结构、接口与网络逻辑离线解析模型' },
  { name: 'Czarnak/totally-integrated-claude', license: 'MIT', features: '多工具/Skill 路由编排思想' },
  { name: 'renanlido/tia-openness', license: 'MIT', features: '跨版本 Openness 桥接参考' }
];

export function initPackaging(container) {
  container.innerHTML = `
    <div class="panel-header">
      <div>
        <h1 class="panel-title">单程序便携打包与上游能力清单</h1>
        <p class="panel-desc">查看已融合的 GitHub 开源项目能力矩阵与单程序便携绿色包（TIA-MCP-Studio-Portable）构建状态</p>
      </div>
      <div class="panel-actions">
        <button class="btn" id="pk-btn-refresh" type="button">↻ 刷新打包状态</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">单程序便携包构建状态</h2>
        <button class="btn btn-primary btn-sm" id="pk-btn-copy-cmd" type="button">复制构建命令 (npm run build:portable)</button>
      </div>
      <div id="pk-info-body"></div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">已整合 GitHub 开源生态能力清单 (MIT)</h2>
        <span class="tag tag-ok">${INTEGRATED_UPSTREAMS.length} 个上游仓库已融合</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>上游项目</th>
              <th>开源协议</th>
              <th>融合至 TIA MCP Studio 的核心能力</th>
            </tr>
          </thead>
          <tbody>
            ${INTEGRATED_UPSTREAMS.map(
              (u) => `
              <tr>
                <td class="mono"><strong>${escapeHtml(u.name)}</strong></td>
                <td><span class="tag tag-ok mono">${escapeHtml(u.license)}</span></td>
                <td>${escapeHtml(u.features)}</td>
              </tr>`
            ).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector('#pk-btn-refresh').addEventListener('click', () => loadPackagingInfo(container));

  container.querySelector('#pk-btn-copy-cmd').addEventListener('click', async () => {
    const cmd = 'npm run build:portable';
    try {
      await navigator.clipboard.writeText(cmd);
      showToast(`已复制命令: ${cmd}`, 'ok');
    } catch {
      showToast('复制失败，请手动执行 npm run build:portable', 'warn');
    }
  });

  loadPackagingInfo(container);
}

async function loadPackagingInfo(container) {
  const body = container.querySelector('#pk-info-body');
  body.innerHTML = `<div class="state-box"><span class="spinner"></span> 正在获取便携打包状态...</div>`;

  try {
    const info = await api.getPackagingInfo();
    const built = Boolean(info.built || info.exists);
    body.innerHTML = `
      <div class="kv-list">
        <div class="kv-item">
          <span class="kv-key">构建状态</span>
          <span class="kv-val">${built ? '<span class="tag tag-ok">已构建就绪</span>' : '<span class="tag tag-warn">尚未构建（可执行 npm run build:portable）</span>'}</span>
        </div>
        <div class="kv-item">
          <span class="kv-key">输出目录</span>
          <span class="kv-val mono">${escapeHtml(info.outputDir || info.portableDir || 'dist/TIA-MCP-Studio-Portable')}</span>
        </div>
        <div class="kv-item">
          <span class="kv-key">一键启动入口</span>
          <span class="kv-val mono">${escapeHtml(info.entryScript || 'TIA-MCP-Studio.cmd')}</span>
        </div>
        <div class="kv-item">
          <span class="kv-key">打包命令</span>
          <span class="kv-val mono">${escapeHtml(info.buildCommand || 'npm run build:portable')}</span>
        </div>
      </div>
      <div class="mt-12">
        <pre class="code-block">${escapeHtml(
          info.instructions ||
            '1. 在项目根目录执行 npm run build:portable 生成绿色便携包。\n2. 将 dist/TIA-MCP-Studio-Portable 复制到目标工控机。\n3. 双击根目录 TIA-MCP-Studio.cmd 即可自动检测 Node.js 并以独立桌面窗口启动控制工作台。'
        )}</pre>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div class="state-box state-error">获取打包信息失败: ${escapeHtml(err.message)}</div>`;
  }
}
