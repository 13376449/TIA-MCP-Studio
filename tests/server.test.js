import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { parseCliArgs } from '../src/desktop/launchWindow.js';
import { createHttpServer } from '../src/server/httpServer.js';
import { createConfigStore } from '../src/server/store.js';

function createMockDetector() {
  return {
    async scanEnvironment() {
      return {
        detectedAt: '2026-11-27T13:15:00.000Z',
        installations: [
          {
            majorVersion: 21,
            displayName: 'TIA Portal V21',
            installPath: 'D:\\TIA\\Portal V21\\',
            opennessPath: 'D:\\TIA\\Portal V21\\PublicAPI\\V21\\net48',
            dllStatus: { complete: true, found: ['Siemens.Engineering.Base.dll'], missing: [] }
          }
        ],
        runningProcesses: [],
        userGroup: { inOpennessGroup: false, matchedGroups: [], checkedGroups: ['Siemens TIA Portal Openness Users'] },
        allowList: []
      };
    },
    async runDoctor(slotsConfig) {
      return {
        ok: true,
        score: 90,
        summary: '环境基本就绪（Mock）',
        slotsCount: Object.keys(slotsConfig || {}).length,
        checks: [{ id: 'v21-dll', title: 'Openness V21 DLL', status: 'pass', detail: '齐全' }]
      };
    },
    resolveVersionRoute({ projectPath, preferredVersion }) {
      const extMatch = String(projectPath || '').match(/\.ap(\d+)/i);
      const matchedVersion = extMatch ? Number(extMatch[1]) : Number(preferredVersion || 21);
      return {
        matchedVersion,
        slotKey: matchedVersion === 21 ? 'v21' : matchedVersion === 20 ? 'v20' : 'v16_19',
        engineType: matchedVersion >= 20 ? 'openness-mcp' : 'external',
        executablePath: 'upstream/TIA_Portal_Openness_MCP/runtime/v21/TiaMcpServer.exe',
        args: ['--tia-major-version', String(matchedVersion)],
        reason: 'mock-route'
      };
    },
    getCapabilityMatrix(envScan) {
      return {
        detectedVersions: (envScan?.installations || []).map((i) => i.majorVersion),
        activeVersion: 21,
        features: [
          { id: 'scl-import', category: 'PLC', name: 'SCL 导入', status: 'native', engine: 'openness-mcp', minVersion: 16, note: '已就绪' }
        ]
      };
    }
  };
}

class MockGatewayController extends EventEmitter {
  constructor(configStore) {
    super();
    this.configStore = configStore;
    this.workerRunning = false;
    this.logs = [
      { level: 'info', source: 'gateway', message: '网关已初始化', timestamp: '2026-11-27T13:15:00.000Z' }
    ];
    this.pendingApprovals = new Map([
      ['req-1', { id: 'req-1', toolName: 'ImportSclBlock', status: 'pending' }]
    ]);
  }

  getStatus() {
    return {
      accessMode: this.configStore.getConfig().accessMode,
      worker: { running: this.workerRunning, pid: this.workerRunning ? 12345 : null },
      pendingApprovals: [...this.pendingApprovals.values()],
      writeLock: null
    };
  }

  setConfig(patch) {
    return { ok: true, config: this.configStore.getConfig(), appliedPatch: patch };
  }

  startWorker(opts = {}) {
    this.workerRunning = true;
    return { ok: true, running: true, pid: 12345, opts };
  }

  stopWorker(opts = {}) {
    this.workerRunning = false;
    return { ok: true, running: false, opts };
  }

  restartWorker(opts = {}) {
    this.workerRunning = true;
    return { ok: true, restarted: true, pid: 12346, opts };
  }

  invokeTool({ toolName, args, projectPath }) {
    const mode = this.configStore.getConfig().accessMode;
    if (mode === 'read-only' && /write|import|delete/i.test(toolName)) {
      return { ok: false, blocked: true, reason: '当前处于 read-only 模式，已物理拦截写入操作' };
    }
    return { ok: true, toolName, args, projectPath };
  }

  approveRequest(id, body = {}) {
    const item = this.pendingApprovals.get(id);
    if (!item) {
      const err = new Error(`审批单不存在: ${id}`);
      err.statusCode = 404;
      throw err;
    }
    item.status = 'approved';
    return { ok: true, id, status: 'approved', body };
  }

  rejectRequest(id, body = {}) {
    const item = this.pendingApprovals.get(id);
    if (!item) {
      const err = new Error(`审批单不存在: ${id}`);
      err.statusCode = 404;
      throw err;
    }
    item.status = 'rejected';
    return { ok: true, id, status: 'rejected', body };
  }

  getLogs() {
    return [...this.logs];
  }

  previewClientConfig(options = {}) {
    const client = typeof options === 'string' ? options : options.client;
    return {
      ok: true,
      client,
      config: { mcpServers: { 'tia-mcp-studio': { command: 'node', args: ['src/gateway/mcpStdioServer.js'] } } }
    };
  }

  syncClientConfig(payload) {
    return {
      ok: true,
      client: payload.client,
      dryRun: Boolean(payload.dryRun),
      targetPath: payload.targetPath || 'mock-path.json'
    };
  }

  listSnapshots() {
    return [{ id: 'snap-1', label: '导前备份', createdAt: '2026-11-27T13:30:00.000Z' }];
  }

  createSnapshot(payload) {
    return { ok: true, id: 'snap-2', label: payload.label || '手动快照' };
  }

  restoreSnapshot(snapshotId, opts = {}) {
    return { ok: true, id: snapshotId, dryRun: Boolean(opts.dryRun), restored: !opts.dryRun };
  }

  getAuditTrail(filters = {}) {
    return [{ id: 'audit-1', level: filters.level || 'info', toolName: filters.toolName || 'GetProjectTree' }];
  }

  exportAuditReport(format = 'json') {
    if (format === 'markdown') {
      return '# TIA MCP Studio 审计报告\n- 正常';
    }
    return { ok: true, format: 'json', items: [{ id: 'audit-1' }] };
  }

  listBlueprintTemplates(opts = {}) {
    return [{ id: 's7-1500-basic', name: 'S7-1500 标准产线骨架', resourceRoot: opts.resourceRoot }];
  }

  getPrewarmStatus() {
    return { running: false, version: null };
  }

  startPrewarm(version = '21') {
    return { ok: true, running: true, version };
  }

  stopPrewarm() {
    return { ok: true, running: false };
  }

  validateProfinet(devices = []) {
    return { ok: true, count: devices.length, errors: [], warnings: [] };
  }

  applyProfinetPlan(devices = [], opts = {}) {
    return { ok: true, applied: Boolean(opts.approved), count: devices.length };
  }

  getAutoSaveStatus() {
    return { enabled: false, intervalMinutes: 10, lastSavedAt: null };
  }

  updateAutoSaveConfig(patch = {}) {
    return { ok: true, enabled: Boolean(patch.enabled), intervalMinutes: patch.intervalMinutes || 10 };
  }

  triggerAutoSaveNow() {
    return { ok: true, triggeredAt: new Date().toISOString() };
  }
}

describe('store.js 配置持久化测试', () => {
  test('默认 accessMode 为 read-only 且包含 v21/v20/v16_19 三个槽位', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-studio-store-'));
    try {
      const configPath = path.join(tmpDir, 'studio-config.json');
      const store = createConfigStore({ configPath, studioRoot: tmpDir });
      const cfg = store.getConfig();

      assert.equal(cfg.accessMode, 'read-only');
      assert.equal(cfg.preferredVersion, '21');
      assert.ok(cfg.slots.v21);
      assert.ok(cfg.slots.v20);
      assert.ok(cfg.slots.v16_19);
      assert.equal(cfg.slots.v21.majorVersion, 21);
      assert.equal(cfg.slots.v20.majorVersion, 20);
      assert.equal(cfg.slots.v16_19.engineType, 'external');
      assert.equal(fs.existsSync(configPath), true);

      const updated = store.update({
        accessMode: 'read-write',
        snapshotDir: 'custom/snapshots',
        auditDir: 'custom/audit',
        slots: { v20: { enabled: true, opennessPath: 'C:\\TIA\\V20' } }
      });
      assert.equal(updated.accessMode, 'read-write');
      assert.equal(updated.snapshotDir, 'custom/snapshots');
      assert.equal(updated.auditDir, 'custom/audit');
      assert.equal(updated.slots.v20.enabled, true);
      assert.equal(updated.slots.v21.enabled, true);

      // 重新加载验证持久化
      const storeReloaded = createConfigStore({ configPath, studioRoot: tmpDir });
      assert.equal(storeReloaded.getConfig().accessMode, 'read-write');
      assert.equal(storeReloaded.getConfig().snapshotDir, 'custom/snapshots');
      assert.equal(storeReloaded.getConfig().auditDir, 'custom/audit');
      assert.equal(storeReloaded.getConfig().slots.v20.opennessPath, 'C:\\TIA\\V20');

      assert.throws(() => store.update({ accessMode: 'invalid-mode' }), { statusCode: 400 });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('httpServer + apiRouter REST 与 SSE 契约测试', () => {
  let tmpDir;
  let uiDir;
  let serverHandle;
  let baseUrl;
  let mockGateway;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-studio-srv-'));
    uiDir = path.join(tmpDir, 'ui');
    fs.mkdirSync(uiDir, { recursive: true });
    fs.writeFileSync(path.join(uiDir, 'index.html'), '<!doctype html><html><body>TIA Studio</body></html>', 'utf8');
    fs.writeFileSync(path.join(uiDir, 'styles.css'), 'body { background: #0b0f14; }', 'utf8');
    fs.writeFileSync(path.join(uiDir, 'app.js'), 'console.log("studio");', 'utf8');

    const configStore = createConfigStore({
      configPath: path.join(tmpDir, 'config.json'),
      studioRoot: tmpDir
    });
    const mockDetector = createMockDetector();
    mockGateway = new MockGatewayController(configStore);

    serverHandle = await createHttpServer({
      studioRoot: tmpDir,
      uiRoot: uiDir,
      configStore,
      detector: mockDetector,
      bridge: {
        async probeOpenness(version) {
          return { ok: true, version, dllPath: 'D:\\TIA\\Portal V21\\PublicAPI\\V21\\net48\\Siemens.Engineering.Base.dll' };
        },
        async listOpenProjects() {
          return [{ name: 'MockProj.ap21' }];
        }
      },
      analyzeBlockSource: ({ content, format, fileName }) => ({
        format: format === 'auto' ? 'scl' : format,
        fileName,
        blockName: 'FB_Mock',
        stats: { length: content.length }
      }),
      preflightSource: ({ content, format, autoFix }) => ({
        ok: true,
        format,
        errors: [],
        warnings: [],
        fixedContent: autoFix ? `\uFEFF${content}` : undefined
      }),
      searchTools: ({ studioRoot, resourceRoot, query, category, version }) => ({
        total: 1,
        categories: ['PLC'],
        items: [
          {
            name: 'GetProjectTree',
            category: category || 'PLC',
            minVersion: Number(version || 20),
            query,
            hasResourceRoot: Boolean(resourceRoot || studioRoot)
          }
        ]
      }),
      convertTableData: ({ direction, kind, data }) => ({
        ok: true,
        direction,
        kind,
        count: Array.isArray(data) ? data.length : 1
      }),
      agentService: {
        getPresets() {
          return [{ id: 'deepseek', name: 'DeepSeek', protocol: 'openai' }];
        },
        listProfiles() {
          return [{ id: 'prof-1', name: 'DeepSeek V3', hasApiKey: true, apiKeyMasked: 'sk-***888' }];
        },
        saveProfile(body) {
          return { ok: true, profile: { id: body.id || 'prof-2', name: body.name || 'Custom' } };
        },
        deleteProfile(id) {
          return { ok: true, id, deleted: true };
        },
        activateProfile(id) {
          return { ok: true, activeProfileId: id };
        },
        testProfileConnection(body) {
          return { ok: true, latencyMs: 42, model: body.model || 'deepseek-chat', message: '连接正常' };
        },
        listSessions() {
          return [{ id: 'sess-1', title: 'TIA 工程诊断' }];
        },
        createSession(body = {}) {
          return { id: 'sess-2', title: body.title || '新会话', messages: [] };
        },
        getSession(id) {
          if (id === 'missing') return null;
          return { id, title: 'TIA 工程诊断', messages: [] };
        },
        deleteSession(id) {
          return { ok: true, id, deleted: true };
        },
        async runChat({ sessionId, message, onEvent }) {
          onEvent({ type: 'session', data: { id: sessionId || 'sess-1' } });
          onEvent({ type: 'delta', data: { content: `收到指令: ${message}` } });
          onEvent({ type: 'done', data: { ok: true } });
        },
        async resumeAfterApproval({ sessionId, approvalId, decision, onEvent }) {
          onEvent({ type: 'tool_result', data: { approvalId, decision } });
          onEvent({ type: 'done', data: { ok: true, sessionId } });
        }
      },
      gatewayController: mockGateway,
      host: '127.0.0.1',
      port: 0
    });

    const info = await serverHandle.start();
    baseUrl = info.url;
  });

  after(async () => {
    if (serverHandle) {
      await serverHandle.stop();
    }
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('静态资源托管与路径穿越防护', async () => {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-type') || '', /text\/html/);
    assert.match(await htmlRes.text(), /TIA Studio/);

    const cssRes = await fetch(`${baseUrl}/styles.css`);
    assert.equal(cssRes.status, 200);
    assert.match(cssRes.headers.get('content-type') || '', /text\/css/);

    const jsRes = await fetch(`${baseUrl}/app.js`);
    assert.equal(jsRes.status, 200);
    assert.match(jsRes.headers.get('content-type') || '', /javascript/);

    const traversalRes = await fetch(`${baseUrl}/../config.json`);
    assert.ok(traversalRes.status === 403 || traversalRes.status === 404);
  });

  test('REST API 全端点契约验证', async () => {
    // 1. /api/health
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.accessMode, 'read-only');

    // 2. /api/environment
    const env = await fetch(`${baseUrl}/api/environment`).then((r) => r.json());
    assert.equal(env.installations[0].majorVersion, 21);

    // 3. /api/doctor
    const doctor = await fetch(`${baseUrl}/api/doctor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    }).then((r) => r.json());
    assert.equal(doctor.ok, true);
    assert.equal(doctor.slotsCount, 3);

    // 4. /api/route/resolve
    const route = await fetch(`${baseUrl}/api/route/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath: 'C:\\proj\\Line1.ap20' })
    }).then((r) => r.json());
    assert.equal(route.matchedVersion, 20);
    assert.equal(route.slotKey, 'v20');

    // 5. /api/gateway/status & PUT /api/gateway/config
    const status1 = await fetch(`${baseUrl}/api/gateway/status`).then((r) => r.json());
    assert.equal(status1.accessMode, 'read-only');

    const badCfgRes = await fetch(`${baseUrl}/api/gateway/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessMode: 'hack-mode' })
    });
    assert.equal(badCfgRes.status, 400);

    const cfgUpdate = await fetch(`${baseUrl}/api/gateway/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessMode: 'read-write' })
    }).then((r) => r.json());
    assert.equal(cfgUpdate.ok, true);
    assert.equal(cfgUpdate.config.accessMode, 'read-write');

    // 6. Worker 启停重启
    const wStart = await fetch(`${baseUrl}/api/worker/start`, { method: 'POST', body: '{}' }).then((r) => r.json());
    assert.equal(wStart.running, true);

    const wRestart = await fetch(`${baseUrl}/api/worker/restart`, { method: 'POST', body: '{}' }).then((r) => r.json());
    assert.equal(wRestart.restarted, true);

    const wStop = await fetch(`${baseUrl}/api/worker/stop`, { method: 'POST', body: '{}' }).then((r) => r.json());
    assert.equal(wStop.running, false);

    // 7. 工具调用与 SCL 预检
    const badInvoke = await fetch(`${baseUrl}/api/tools/invoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(badInvoke.status, 400);

    const invokeRes = await fetch(`${baseUrl}/api/tools/invoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolName: 'GetProjectTree', args: { depth: 2 } })
    }).then((r) => r.json());
    assert.equal(invokeRes.ok, true);
    assert.equal(invokeRes.toolName, 'GetProjectTree');

    const sclRes = await fetch(`${baseUrl}/api/tools/preflight-scl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: 'FUNCTION_BLOCK "FB_Test"\n// 中文注释\nEND_FUNCTION_BLOCK',
        hasBom: false
      })
    }).then((r) => r.json());
    assert.equal(sclRes.ok, false);
    assert.equal(sclRes.errors[0].code, 'SCL_NON_ASCII_NO_BOM');

    // 8. 审批队列
    const approveRes = await fetch(`${baseUrl}/api/approvals/req-1/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewer: 'admin' })
    }).then((r) => r.json());
    assert.equal(approveRes.ok, true);
    assert.equal(approveRes.status, 'approved');

    const rejectRes = await fetch(`${baseUrl}/api/approvals/req-1/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: '取消' })
    }).then((r) => r.json());
    assert.equal(rejectRes.ok, true);
    assert.equal(rejectRes.status, 'rejected');

    // 9. 客户端配置预览与同步
    const previewRes = await fetch(`${baseUrl}/api/clients/preview?client=antigravity`).then((r) => r.json());
    assert.equal(previewRes.ok, true);
    assert.equal(previewRes.client, 'antigravity');

    const syncRes = await fetch(`${baseUrl}/api/clients/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client: 'antigravity', dryRun: true })
    }).then((r) => r.json());
    assert.equal(syncRes.ok, true);
    assert.equal(syncRes.dryRun, true);
  });

  test('v2.0 新增 REST API 全端点契约验证', async () => {
    // 1. GET /api/capabilities
    const cap = await fetch(`${baseUrl}/api/capabilities`).then((r) => r.json());
    assert.equal(cap.activeVersion, 21);
    assert.equal(cap.features[0].id, 'scl-import');

    // 2. GET /api/catalog
    const catalog = await fetch(`${baseUrl}/api/catalog?q=Tree&category=PLC&version=21`).then((r) => r.json());
    assert.equal(catalog.total, 1);
    assert.equal(catalog.items[0].name, 'GetProjectTree');
    assert.equal(catalog.items[0].hasResourceRoot, true);

    // 3. POST /api/analyze/block
    const analyzed = await fetch(`${baseUrl}/api/analyze/block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'FUNCTION_BLOCK "FB_Mock" END_FUNCTION_BLOCK', format: 'scl', fileName: 'FB_Mock.scl' })
    }).then((r) => r.json());
    assert.equal(analyzed.blockName, 'FB_Mock');

    // 4. POST /api/tools/preflight
    const preflight = await fetch(`${baseUrl}/api/tools/preflight`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'VAR x: INT; END_VAR', format: 's7dcl', autoFix: true })
    }).then((r) => r.json());
    assert.equal(preflight.ok, true);
    assert.equal(preflight.format, 's7dcl');
    assert.ok(preflight.fixedContent.startsWith('\uFEFF'));

    // 5. POST /api/tables/convert
    const converted = await fetch(`${baseUrl}/api/tables/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'json-to-csv', kind: 'tags', data: [{ name: 'Start' }] })
    }).then((r) => r.json());
    assert.equal(converted.ok, true);
    assert.equal(converted.count, 1);

    // 6. /api/snapshots*
    const snaps = await fetch(`${baseUrl}/api/snapshots`).then((r) => r.json());
    assert.equal(snaps.items[0].id, 'snap-1');

    const createdSnap = await fetch(`${baseUrl}/api/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: '测试快照' })
    }).then((r) => r.json());
    assert.equal(createdSnap.ok, true);

    const restoredSnap = await fetch(`${baseUrl}/api/snapshots/snap-1/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dryRun: true })
    }).then((r) => r.json());
    assert.equal(restoredSnap.dryRun, true);

    // 7. /api/audit & /api/audit/export
    const audit = await fetch(`${baseUrl}/api/audit?limit=10&level=info`).then((r) => r.json());
    assert.equal(audit.items[0].id, 'audit-1');

    const auditMd = await fetch(`${baseUrl}/api/audit/export?format=markdown`).then((r) => r.json());
    assert.equal(auditMd.format, 'markdown');
    assert.match(auditMd.content, /审计报告/);

    // 8. GET /api/templates
    const templates = await fetch(`${baseUrl}/api/templates`).then((r) => r.json());
    assert.equal(templates.items[0].id, 's7-1500-basic');

    // 9. /api/prewarm/*
    const prewarmStatus = await fetch(`${baseUrl}/api/prewarm/status`).then((r) => r.json());
    assert.equal(prewarmStatus.running, false);

    const prewarmStart = await fetch(`${baseUrl}/api/prewarm/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: '16' })
    }).then((r) => r.json());
    assert.equal(prewarmStart.running, true);
    assert.equal(prewarmStart.version, '16');

    const prewarmStop = await fetch(`${baseUrl}/api/prewarm/stop`, { method: 'POST', body: '{}' }).then((r) => r.json());
    assert.equal(prewarmStop.running, false);

    // 10. POST /api/bridge/probe
    const bridgeProbe = await fetch(`${baseUrl}/api/bridge/probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: '21' })
    }).then((r) => r.json());
    assert.equal(bridgeProbe.ok, true);
    assert.equal(bridgeProbe.openProjects[0].name, 'MockProj.ap21');

    // 11. GET /api/packaging/info (含 exeArtifacts 扫描)
    const releaseDir = path.join(tmpDir, 'dist', 'release');
    fs.mkdirSync(path.join(releaseDir, 'win-unpacked'), { recursive: true });
    fs.writeFileSync(path.join(releaseDir, 'win-unpacked', 'TIA MCP Studio.exe'), 'MZ-MOCK-EXE');

    const pkgInfo = await fetch(`${baseUrl}/api/packaging/info`).then((r) => r.json());
    assert.equal(pkgInfo.ok, true);
    assert.equal(pkgInfo.buildCommand, 'npm run build:portable');
    assert.equal(pkgInfo.buildExeCommand, 'npm run build:exe');
    assert.ok(Array.isArray(pkgInfo.integratedUpstreams));
    assert.equal(pkgInfo.exeArtifacts[0].name, 'TIA MCP Studio.exe');

    // 12. PROFINET 与 AutoSave API
    const pnVal = await fetch(`${baseUrl}/api/profinet/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ devices: [{ name: 'plc-1', ip: '192.168.0.1' }] })
    }).then((r) => r.json());
    assert.equal(pnVal.ok, true);
    assert.equal(pnVal.count, 1);

    const pnApply = await fetch(`${baseUrl}/api/profinet/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ devices: [{ name: 'plc-1', ip: '192.168.0.1' }], approved: true })
    }).then((r) => r.json());
    assert.equal(pnApply.applied, true);

    const autoStatus = await fetch(`${baseUrl}/api/autosave/status`).then((r) => r.json());
    assert.equal(autoStatus.enabled, false);

    const autoCfg = await fetch(`${baseUrl}/api/autosave/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, intervalMinutes: 5 })
    }).then((r) => r.json());
    assert.equal(autoCfg.enabled, true);

    const autoTrigger = await fetch(`${baseUrl}/api/autosave/trigger`, { method: 'POST', body: '{}' }).then((r) => r.json());
    assert.equal(autoTrigger.ok, true);
  });

  test('GET /api/logs/stream SSE 实时推送测试', async () => {
    const controller = new AbortController();
    const res = await fetch(`${baseUrl}/api/logs/stream`, { signal: controller.signal });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/event-stream/);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    // 读取初始 connected 与历史日志
    while (!buffer.includes('网关已初始化')) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
    }
    assert.match(buffer, /event: connected/);
    assert.match(buffer, /网关已初始化/);

    // 触发新日志事件并验证实时推送
    mockGateway.emit('log', {
      level: 'info',
      source: 'worker',
      message: '实时测试日志-V21已连接',
      timestamp: new Date().toISOString()
    });

    while (!buffer.includes('实时测试日志-V21已连接')) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
    }
    assert.match(buffer, /实时测试日志-V21已连接/);
    controller.abort();
  });

  test('/api/agent/* REST 与 SSE 流式对话契约测试', async () => {
    const presets = await fetch(`${baseUrl}/api/agent/presets`).then((r) => r.json());
    assert.equal(presets.items[0].id, 'deepseek');
    assert.equal(presets.presets[0].id, 'deepseek');

    const profiles = await fetch(`${baseUrl}/api/agent/profiles`).then((r) => r.json());
    assert.equal(profiles.items[0].hasApiKey, true);
    assert.equal(profiles.profiles[0].hasApiKey, true);

    const saved = await fetch(`${baseUrl}/api/agent/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'TestProfile' })
    }).then((r) => r.json());
    assert.equal(saved.ok, true);

    const activated = await fetch(`${baseUrl}/api/agent/profiles/prof-1/activate`, {
      method: 'PUT',
      body: '{}'
    }).then((r) => r.json());
    assert.equal(activated.activeProfileId, 'prof-1');

    const tested = await fetch(`${baseUrl}/api/agent/profiles/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'deepseek-chat' })
    }).then((r) => r.json());
    assert.equal(tested.ok, true);

    const deletedProf = await fetch(`${baseUrl}/api/agent/profiles/prof-2`, { method: 'DELETE' }).then((r) => r.json());
    assert.equal(deletedProf.deleted, true);

    const sessions = await fetch(`${baseUrl}/api/agent/sessions`).then((r) => r.json());
    assert.equal(sessions.items[0].id, 'sess-1');
    assert.equal(sessions.sessions[0].id, 'sess-1');

    const createdSess = await fetch(`${baseUrl}/api/agent/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '新测试会话' })
    }).then((r) => r.json());
    assert.equal(createdSess.id, 'sess-2');

    const sessDetail = await fetch(`${baseUrl}/api/agent/sessions/sess-1`).then((r) => r.json());
    assert.equal(sessDetail.id, 'sess-1');

    const missingSess = await fetch(`${baseUrl}/api/agent/sessions/missing`);
    assert.equal(missingSess.status, 404);

    const deletedSess = await fetch(`${baseUrl}/api/agent/sessions/sess-2`, { method: 'DELETE' }).then((r) => r.json());
    assert.equal(deletedSess.deleted, true);

    // POST /api/agent/chat SSE
    const chatRes = await fetch(`${baseUrl}/api/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'sess-1', message: '检查 V21 环境' })
    });
    assert.equal(chatRes.status, 200);
    assert.match(chatRes.headers.get('content-type') || '', /text\/event-stream/);
    const chatText = await chatRes.text();
    assert.match(chatText, /event: delta/);
    assert.match(chatText, /收到指令: 检查 V21 环境/);
    assert.match(chatText, /event: done/);

    // POST /api/agent/chat/resume SSE
    const resumeRes = await fetch(`${baseUrl}/api/agent/chat/resume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'sess-1', approvalId: 'req-1', decision: 'approve' })
    });
    assert.equal(resumeRes.status, 200);
    const resumeText = await resumeRes.text();
    assert.match(resumeText, /event: tool_result/);
    assert.match(resumeText, /event: done/);
  });
});

describe('launchWindow.js CLI 参数解析测试', () => {
  test('正确解析 --no-window、--port 与 --host', () => {
    const parsed = parseCliArgs(['--no-window', '--port', '4123', '--host=127.0.0.1']);
    assert.equal(parsed.noWindow, true);
    assert.equal(parsed.port, 4123);
    assert.equal(parsed.host, '127.0.0.1');
  });
});
