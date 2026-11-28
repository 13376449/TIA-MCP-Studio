import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';

import {
  DEFAULT_ACCESS_MODE,
  VALID_ACCESS_MODES,
  evaluateToolAccess,
  parseAccessModeFromArgs,
  preflightScl,
  preflightSource,
  loadToolCatalog,
  searchTools,
  convertTableData,
  validateProfinetPlan,
  parseProfinetCsv,
  formatProfinetCsv,
  createGatewayController,
} from '../src/gateway/index.js';
import { ERROR_CODES, WORKER_STATES } from '../src/shared/contracts.js';

/**
 * 创建测试用 Mock Worker 子进程
 * @param {object} [behavior={}]
 * @param {number} [behavior.delayMs=0]
 * @param {boolean} [behavior.hangTools=false]
 * @param {(method: string, params: any) => any} [behavior.onRequest]
 */
function createMockWorkerFactory(behavior = {}) {
  const spawned = [];

  const factory = ({ executablePath, args }) => {
    const proc = new EventEmitter();
    proc.pid = 10000 + spawned.length + 1;
    proc.executablePath = executablePath;
    proc.args = args;
    proc.stdin = new PassThrough();
    proc.stdout = new PassThrough();
    proc.stderr = new PassThrough();
    proc.killed = false;

    proc.kill = () => {
      proc.killed = true;
      proc.emit('exit', 0, 'SIGTERM');
    };

    proc.crash = (code = 1) => {
      proc.emit('exit', code, null);
    };

    let buffer = '';
    proc.stdin.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (msg.id === undefined) continue;

        const respond = () => {
          if (msg.method === 'initialize') {
            proc.stdout.write(
              `${JSON.stringify({
                jsonrpc: '2.0',
                id: msg.id,
                result: { protocolVersion: '2024-11-05', serverInfo: { name: 'mock-tia-worker' } },
              })}\n`,
            );
            return;
          }

          if (msg.method === 'tools/call') {
            if (behavior.hangTools) {
              return; // 故意不回复以触发超时保护
            }
            const custom = behavior.onRequest ? behavior.onRequest(msg.method, msg.params) : null;
            proc.stdout.write(
              `${JSON.stringify({
                jsonrpc: '2.0',
                id: msg.id,
                result: custom ?? {
                  content: [{ type: 'text', text: `mock-ok:${msg.params?.name}` }],
                  tool: msg.params?.name,
                  args: msg.params?.arguments,
                },
              })}\n`,
            );
          }
        };

        if (behavior.delayMs > 0 && msg.method !== 'initialize') {
          setTimeout(respond, behavior.delayMs);
        } else {
          queueMicrotask(respond);
        }
      }
    });

    spawned.push(proc);
    return proc;
  };

  return { factory, spawned };
}

test('三级安全闸门：默认模式与权限决策', () => {
  assert.equal(DEFAULT_ACCESS_MODE, 'read-only');
  assert.deepEqual(VALID_ACCESS_MODES, ['read-only', 'read-write', 'full']);

  // read-only 模式下仅放行只读工具
  const roRead = evaluateToolAccess('GetProjectTree', {}, 'read-only');
  assert.equal(roRead.allowed, true);
  assert.equal(roRead.requiresWriteLock, false);

  const roWrite = evaluateToolAccess('ImportScl', { sclContent: 'FUNCTION "F" : VOID' }, 'read-only');
  assert.equal(roWrite.allowed, false);
  assert.equal(roWrite.requiresApproval, false);

  const roCallToolWrite = evaluateToolAccess('CallTool', { toolName: 'DeleteBlock' }, 'read-only');
  assert.equal(roCallToolWrite.allowed, false);
  assert.equal(roCallToolWrite.riskLevel, 'high-risk');

  // read-write 模式下常规写放行（SCL 需预检），高危需人工审批
  const rwWrite = evaluateToolAccess('ImportScl', { sclContent: '...' }, 'read-write');
  assert.equal(rwWrite.allowed, true);
  assert.equal(rwWrite.requiresPreflight, true);
  assert.equal(rwWrite.requiresWriteLock, true);
  assert.equal(rwWrite.requiresApproval, false);

  const rwHigh = evaluateToolAccess('DownloadToPlc', { plc: 'PLC_1' }, 'read-write');
  assert.equal(rwHigh.allowed, false);
  assert.equal(rwHigh.requiresApproval, true);
  assert.equal(rwHigh.requiresWriteLock, true);

  // full 模式下全部放行但保留写锁
  const fullHigh = evaluateToolAccess('DeleteBlock', { name: 'FB1' }, 'full');
  assert.equal(fullHigh.allowed, true);
  assert.equal(fullHigh.requiresApproval, false);
  assert.equal(fullHigh.requiresWriteLock, true);

  // CLI 与环境变量解析
  const cliOk = parseAccessModeFromArgs(['--access-mode', 'read-write'], {});
  assert.equal(cliOk.ok, true);
  assert.equal(cliOk.mode, 'read-write');
  assert.equal(cliOk.source, 'option');

  const cliConflict = parseAccessModeFromArgs(['--read-only', '--read-write'], {});
  assert.equal(cliConflict.ok, false);

  const envFallback = parseAccessModeFromArgs([], { TIA_MCP_ACCESS_MODE: 'full' });
  assert.equal(envFallback.ok, true);
  assert.equal(envFallback.mode, 'full');
  assert.equal(envFallback.source, 'environment');
});

test('preflightScl：编码 BOM、保留字冲突与块结构闭合检查', () => {
  // 1. 合法纯 ASCII SCL
  const validScl = [
    'FUNCTION_BLOCK "MotorCtrl"',
    'VAR_INPUT',
    '  StartCmd : BOOL;',
    'END_VAR',
    'BEGIN',
    '  IF #StartCmd THEN',
    '    // IN := 1;',
    '    #Running := TRUE;',
    '  END_IF;',
    'END_FUNCTION_BLOCK',
  ].join('\n');

  const resValid = preflightScl({ content: validScl, hasBom: false });
  assert.equal(resValid.ok, true);
  assert.equal(resValid.errors.length, 0);

  // 2. 含中文但无 BOM -> 报错
  const chineseNoBom = 'FUNCTION_BLOCK "Motor"\n// 中文注释\nVAR\n  Flag : BOOL;\nEND_VAR\nEND_FUNCTION_BLOCK';
  const resNoBom = preflightScl({ content: chineseNoBom, hasBom: false });
  assert.equal(resNoBom.ok, false);
  assert.ok(resNoBom.errors.some((e) => e.code === 'NON_ASCII_WITHOUT_BOM'));

  // 3. 含中文注释且有 BOM -> 通过并附带 warning
  const resWithBom = preflightScl({ content: `\uFEFF${chineseNoBom}` });
  assert.equal(resWithBom.ok, true);
  assert.equal(resWithBom.stats.hasBom, true);
  assert.ok(resWithBom.warnings.some((w) => w.code === 'NON_ASCII_WITH_BOM'));

  // 4. 保留字变量声明冲突
  const reservedScl = 'FUNCTION_BLOCK "Test"\nVAR\n  TIME : INT;\n  IF : BOOL;\nEND_VAR\nEND_FUNCTION_BLOCK';
  const resReserved = preflightScl({ content: reservedScl });
  assert.equal(resReserved.ok, false);
  assert.equal(resReserved.errors.filter((e) => e.code === 'RESERVED_IDENTIFIER').length, 2);

  // 5. 块结构未闭合与多余 END_IF
  const unclosedScl = 'FUNCTION_BLOCK "Test"\nBEGIN\n  IF TRUE THEN\n    #A := 1;\nEND_FUNCTION_BLOCK';
  const resUnclosed = preflightScl({ content: unclosedScl });
  assert.equal(resUnclosed.ok, false);
  assert.ok(resUnclosed.errors.some((e) => e.code === 'UNCLOSED_BLOCK'));

  // 6. 真实临时文件自动探测 UTF-8 BOM
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-scl-test-'));
  try {
    const sclFile = path.join(tmpDir, 'sample.scl');
    const bomBytes = Buffer.concat([
      Buffer.from([0xef, 0xbb, 0xbf]),
      Buffer.from('FUNCTION "Demo" : VOID\n// 电机控制\nBEGIN\nEND_FUNCTION\n', 'utf8'),
    ]);
    fs.writeFileSync(sclFile, bomBytes);
    const fileRes = preflightScl({ filePath: sclFile });
    assert.equal(fileRes.ok, true);
    assert.equal(fileRes.stats.hasBom, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GatewayController：权限拦截、SCL 预检、审批队列、单项目写锁', async () => {
  const { factory } = createMockWorkerFactory({ delayMs: 30 });
  let persistedConfig = null;
  const controller = createGatewayController({
    workerFactory: factory,
    configStore: {
      load: () => ({ accessMode: 'read-only' }),
      save: (cfg) => {
        persistedConfig = cfg;
      },
    },
  });

  await controller.startWorker();
  assert.equal(controller.getStatus().worker.state, WORKER_STATES.RUNNING);

  // 1. 默认 read-only 物理拦截写操作
  const blockedWrite = await controller.invokeTool({
    toolName: 'ImportScl',
    args: { sclContent: 'FUNCTION "F" : VOID\nBEGIN\nEND_FUNCTION' },
  });
  assert.equal(blockedWrite.ok, false);
  assert.equal(blockedWrite.blocked, true);
  assert.equal(blockedWrite.code, ERROR_CODES.ACCESS_DENIED);

  // 2. 切换至 read-write 并校验持久化
  controller.setConfig({ accessMode: 'read-write' });
  assert.equal(persistedConfig.accessMode, 'read-write');

  // 非法 SCL 在 read-write 下被 preflightScl 拦截
  const badSclCall = await controller.invokeTool({
    toolName: 'ImportScl',
    args: { sclContent: 'FUNCTION "F" : VOID\n// 中文无BOM\nEND_FUNCTION' },
  });
  assert.equal(badSclCall.ok, false);
  assert.equal(badSclCall.code, ERROR_CODES.PREFLIGHT_FAILED);

  // 合法 SCL 写入放行
  const goodSclCall = await controller.invokeTool({
    toolName: 'ImportScl',
    args: { sclContent: 'FUNCTION "F" : VOID\nBEGIN\nEND_FUNCTION' },
    projectPath: 'D:\\Projects\\Line1.ap21',
  });
  assert.equal(goodSclCall.ok, true);
  assert.equal(goodSclCall.result.tool, 'ImportScl');

  // 3. 高危操作进入审批队列，批准后执行，拒绝后终止
  const highRiskPending = await controller.invokeTool({
    toolName: 'DeleteBlock',
    args: { blockName: 'FB_Old' },
    projectPath: 'D:\\Projects\\Line1.ap21',
  });
  assert.equal(highRiskPending.ok, false);
  assert.equal(highRiskPending.pendingApproval, true);
  assert.equal(highRiskPending.code, ERROR_CODES.APPROVAL_REQUIRED);
  assert.equal(controller.getStatus().pendingApprovals.length, 1);

  const approvedOutcome = await controller.approveRequest(highRiskPending.approvalId, {
    approvedBy: 'engineer',
  });
  assert.equal(approvedOutcome.ok, true);
  assert.equal(approvedOutcome.result.tool, 'DeleteBlock');
  assert.equal(controller.getStatus().pendingApprovals.length, 0);

  const highRiskToReject = await controller.invokeTool({
    toolName: 'DownloadToPlc',
    args: { plc: 'PLC_1' },
  });
  const rejectedOutcome = controller.rejectRequest(highRiskToReject.approvalId, {
    reason: '产线运行中禁止下载',
  });
  assert.equal(rejectedOutcome.ok, true);
  assert.equal(rejectedOutcome.approval.status, 'rejected');

  // 4. 单项目写会话互斥锁测试
  const p1 = controller.invokeTool({
    toolName: 'CompileBlock',
    args: { block: 'OB1' },
    projectPath: 'D:\\Projects\\Line1.ap21',
  });
  const p2SameProject = controller.invokeTool({
    toolName: 'CompileBlock',
    args: { block: 'FB1' },
    projectPath: 'd:\\projects\\line1.ap21', // 大小写不同但指向同一工程
  });
  const p3OtherProject = controller.invokeTool({
    toolName: 'CompileBlock',
    args: { block: 'OB1' },
    projectPath: 'D:\\Projects\\Line2.ap21',
  });

  const [r1, r2, r3] = await Promise.all([p1, p2SameProject, p3OtherProject]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
  assert.equal(r2.code, ERROR_CODES.WRITE_LOCK_CONFLICT);
  assert.equal(r3.ok, true);

  assert.ok(controller.getLogs({ limit: 50 }).length > 0);
  await controller.stopWorker();
});

test('WorkerManager：请求超时保护与崩溃自动重启', async () => {
  // 1. 请求超时保护
  const { factory: hangFactory } = createMockWorkerFactory({ hangTools: true });
  const timeoutController = createGatewayController({
    workerFactory: hangFactory,
    requestTimeoutMs: 60,
  });
  await timeoutController.startWorker();
  const timeoutRes = await timeoutController.invokeTool({ toolName: 'GetProjectTree' });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.code, ERROR_CODES.WORKER_TIMEOUT);
  await timeoutController.stopWorker();

  // 2. 崩溃自动重启
  const { factory: crashFactory, spawned } = createMockWorkerFactory();
  const crashController = createGatewayController({
    workerFactory: crashFactory,
    maxRestarts: 2,
    restartDelayMs: 40,
  });
  await crashController.startWorker();
  assert.equal(spawned.length, 1);

  // 模拟第一个 Worker 进程异常崩溃
  spawned[0].crash(137);

  // 等待自动重启完成
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(spawned.length, 2);
  assert.equal(crashController.getStatus().worker.state, WORKER_STATES.RUNNING);
  assert.equal(crashController.getStatus().worker.restartCount, 1);

  await crashController.stopWorker();
});

test('客户端配置预览与临时目录安全同步（含 dryRun 与备份）', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-client-sync-'));
  const studioRoot = path.resolve('C:\\Users\\lenovo\\.gemini\\antigravity\\scratch\\tia-mcp-studio');

  try {
    const controller = createGatewayController({ studioRoot });

    // 1. 预览四种客户端模板
    const antigravityTarget = path.join(tmpDir, 'antigravity', 'mcp_config.json');
    fs.mkdirSync(path.dirname(antigravityTarget), { recursive: true });
    fs.writeFileSync(
      antigravityTarget,
      JSON.stringify({ mcpServers: { existing: { command: 'echo' } } }, null, 2),
      'utf8',
    );

    const previewAg = controller.previewClientConfig({
      client: 'antigravity',
      targetPath: antigravityTarget,
    });
    assert.equal(previewAg.exists, true);
    assert.ok(previewAg.nextConfig.mcpServers.existing);
    assert.ok(previewAg.nextConfig.mcpServers['tia-mcp-studio']);

    const vscodeTarget = path.join(tmpDir, 'vscode', 'mcp.json');
    const previewVs = controller.previewClientConfig({
      client: 'vscode',
      targetPath: vscodeTarget,
    });
    assert.equal(previewVs.nextConfig.servers['tia-mcp-studio'].type, 'stdio');

    // 2. dryRun 不写文件、不建备份
    const dryRes = controller.syncClientConfig({
      client: 'antigravity',
      targetPath: antigravityTarget,
      dryRun: true,
    });
    assert.equal(dryRes.ok, true);
    assert.equal(dryRes.dryRun, true);
    assert.equal(dryRes.written, false);
    assert.equal(dryRes.backupPath, null);

    // 3. 正式同步：保留原配置并生成时间戳备份
    const syncRes = controller.syncClientConfig({
      client: 'antigravity',
      targetPath: antigravityTarget,
      dryRun: false,
    });
    assert.equal(syncRes.ok, true);
    assert.equal(syncRes.written, true);
    assert.ok(syncRes.backupPath && fs.existsSync(syncRes.backupPath));

    const writtenJson = JSON.parse(fs.readFileSync(antigravityTarget, 'utf8'));
    assert.ok(writtenJson.mcpServers.existing);
    assert.equal(writtenJson.mcpServers['tia-mcp-studio'].env.TIA_MCP_ACCESS_MODE, 'read-only');

    // 4. 覆盖 claude / cursor 新建场景
    for (const client of ['claude', 'cursor']) {
      const target = path.join(tmpDir, client, 'config.json');
      const res = controller.syncClientConfig({ client, targetPath: target });
      assert.equal(res.ok, true);
      assert.equal(res.written, true);
      assert.ok(fs.existsSync(target));
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v2.0 工具目录、多格式预检 autoFix、表格编解码、快照审计与 Bridge 降级路由', async () => {
  const studioRoot = path.resolve('C:\\Users\\lenovo\\.gemini\\antigravity\\scratch\\tia-mcp-studio');

  // 1. toolCatalog 解析真实 manifest/tools-list.json
  const catalog = loadToolCatalog(studioRoot);
  assert.ok(catalog.total >= 200, `期望工具数 >= 200，实际为 ${catalog.total}`);
  assert.ok(catalog.categories.length > 0);
  const searched = searchTools({ query: 'AddDevice', studioRoot });
  assert.ok(searched.items.some((t) => t.name === 'AddDevice'));

  // 2. preflightSource 多格式与 autoFix
  const fixedScl = preflightSource({
    content: 'FUNCTION "F" : VOID\n// 中文注释\nBEGIN\nEND_FUNCTION\n',
    format: 'scl',
    autoFix: true,
  });
  assert.equal(fixedScl.ok, true);
  assert.ok(fixedScl.appliedFixes.includes('ADDED_UTF8_BOM'));
  assert.ok(fixedScl.fixedContent.startsWith('\uFEFF'));

  const xmlBad = preflightSource({
    content: '<Document><SW.Blocks.FB></Document>',
    format: 'xml',
  });
  assert.equal(xmlBad.ok, false);
  assert.ok(xmlBad.errors.some((e) => e.code === 'MISMATCHED_XML_TAG' || e.code === 'UNCLOSED_XML_TAG'));

  const s7dclOk = preflightSource({
    content: '\uFEFF{ S7_Optimized_Access := \'TRUE\' }\nFUNCTION_BLOCK "FB_Demo"\nVAR\n  Run : BOOL;\nEND_VAR\nEND_FUNCTION_BLOCK',
    format: 's7dcl',
  });
  assert.equal(s7dclOk.ok, true);

  // 3. tableCodec CSV <-> JSON
  const csvOut = convertTableData({
    direction: 'json-to-csv',
    kind: 'tags',
    data: [{ Name: 'Motor_Run', DataType: 'Bool', LogicalAddress: '%Q0.0', Comment: '电机运行' }],
  });
  assert.equal(csvOut.ok, true);
  assert.ok(csvOut.csv.startsWith('\uFEFF'));
  const jsonBack = convertTableData({
    direction: 'csv-to-json',
    kind: 'tags',
    data: csvOut.csv,
  });
  assert.equal(jsonBack.ok, true);
  assert.equal(jsonBack.count, 1);
  assert.equal(jsonBack.rows[0].Name, 'Motor_Run');

  // 4. 快照、审计报告、模板清单、预热与 V18 Bridge 自动降级
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-v2-gateway-'));
  try {
    const sampleFile = path.join(tmpDir, 'block.scl');
    fs.writeFileSync(sampleFile, 'ORIGINAL_CONTENT', 'utf8');

    let bridgeCalled = false;
    const mockBridge = {
      getProjectTree: async ({ version, projectPath }) => {
        bridgeCalled = true;
        return { ok: true, via: 'universal-bridge', version, projectPath };
      },
    };

    const controller = createGatewayController({
      studioRoot,
      bridge: mockBridge,
      snapshotDir: path.join(tmpDir, 'snapshots'),
      auditDir: path.join(tmpDir, 'audit'),
    });

    const snap = controller.createSnapshot({ label: '测试备份', targetPath: sampleFile });
    fs.writeFileSync(sampleFile, 'MODIFIED_CONTENT', 'utf8');
    const dryRestore = controller.restoreSnapshot(snap.id, { dryRun: true });
    assert.equal(dryRestore.ok, true);
    assert.equal(fs.readFileSync(sampleFile, 'utf8'), 'MODIFIED_CONTENT');

    const realRestore = controller.restoreSnapshot(snap.id, { dryRun: false });
    assert.equal(realRestore.ok, true);
    assert.equal(fs.readFileSync(sampleFile, 'utf8'), 'ORIGINAL_CONTENT');
    assert.ok(controller.listSnapshots().length === 1);

    // 蓝图模板与预热
    const templates = controller.listBlueprintTemplates();
    assert.ok(templates.total > 0);
    await controller.startPrewarm('21');
    assert.equal(controller.getPrewarmStatus().active, true);
    await controller.stopPrewarm();
    assert.equal(controller.getPrewarmStatus().active, false);

    // V18 工程严格版本隔离：禁止调用 V20+ 专属 MCP 工具 GetProjectTree，必须使用 V18 原生 Bridge 工具
    const v18Mixed = await controller.invokeTool({
      toolName: 'GetProjectTree',
      projectPath: 'D:\\Legacy\\OldLine.ap18',
    });
    assert.equal(v18Mixed.ok, false);
    assert.equal(v18Mixed.blocked, true);
    assert.equal(v18Mixed.code, ERROR_CODES.VERSION_MISMATCH);
    assert.equal(v18Mixed.recommendedBridgeTool, 'bridge_get_project_tree');

    const v18Res = await controller.invokeTool({
      toolName: 'bridge_get_project_tree',
      projectPath: 'D:\\Legacy\\OldLine.ap18',
    });
    assert.equal(v18Res.ok, true);
    assert.equal(bridgeCalled, true);
    assert.equal(v18Res.result.via, 'universal-bridge');

    // 增强审批字段检查
    controller.setConfig({ accessMode: 'read-write' });
    const pending = await controller.invokeTool({ toolName: 'DeleteBlock', args: { name: 'OB1' } });
    assert.equal(pending.pendingApproval, true);
    assert.equal(pending.approval.riskLevel, 'critical');
    assert.ok(pending.approval.impactSummary);
    assert.ok(pending.approval.expiresAt);

    // 审计报告导出
    assert.ok(controller.getAuditTrail({ limit: 20 }).length > 0);
    const mdReport = controller.exportAuditReport('markdown');
    assert.ok(mdReport.includes('# TIA MCP Studio 操作审计报告'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v3.1 PROFINET 规划校验、防丢档自动保存守护与 resourceRoot/dataDir/V16 Bridge 兼容', async () => {
  // 1. PROFINET 校验：合法场景
  const okPlan = validateProfinetPlan([
    { name: 'plc-main', ip: '192.168.0.1', subnetMask: '255.255.255.0', deviceType: 'PLC' },
    { name: 'et200sp-rack1', ip: '192.168.0.10', subnetMask: '255.255.255.0', deviceType: 'IO-Device' },
  ]);
  assert.equal(okPlan.ok, true);
  assert.equal(okPlan.validCount, 2);

  // 2. PROFINET 校验：重复 IP、非法 IPv4、非法 RFC 1123 名称与子网不一致
  const badPlan = validateProfinetPlan([
    { name: 'Drive_Upper_01', ip: '192.168.0.10' },
    { name: 'port-001', ip: '192.168.0.10' },
    { name: 'remote-io', ip: '10.0.0.999' },
    { name: 'valid-other-subnet', ip: '10.1.0.5' },
  ]);
  assert.equal(badPlan.ok, false);
  assert.ok(badPlan.errors.some((e) => e.code === 'INVALID_PROFINET_NAME' && e.suggestion === 'drive-upper-01'));
  assert.ok(badPlan.errors.some((e) => e.code === 'DUPLICATE_IP'));
  assert.ok(badPlan.errors.some((e) => e.code === 'INVALID_IPV4'));
  assert.ok(badPlan.warnings.some((w) => w.code === 'SUBNET_MISMATCH'));

  // 3. PROFINET CSV 格式化与解析往返
  const pnCsv = formatProfinetCsv(okPlan.suggestedDevices);
  assert.ok(pnCsv.startsWith('\uFEFF'));
  const parsedPn = parseProfinetCsv(pnCsv);
  assert.equal(parsedPn.ok, true);
  assert.equal(parsedPn.count, 2);
  assert.equal(parsedPn.devices[1].name, 'et200sp-rack1');

  // 4. gatewayController：自动保存守护 + PROFINET 下发安全闸门 + dataDir/resourceRoot
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tia-v31-gateway-'));
  const studioRoot = path.resolve('C:\\Users\\lenovo\\.gemini\\antigravity\\scratch\\tia-mcp-studio');

  try {
    const bridgeCalls = [];
    const mockBridge = {
      saveProject: async (opts) => {
        bridgeCalls.push({ action: 'save', opts });
        return { ok: true, saved: true, version: opts.version };
      },
      runAction: async (action, opts) => {
        bridgeCalls.push({ action, opts });
        return { ok: true, action, opts };
      },
    };

    const controller = createGatewayController({
      studioRoot,
      resourceRoot: studioRoot,
      dataDir: tmpDir,
      bridge: mockBridge,
    });

    // 自动保存守护配置与立即触发
    const autoCfg = controller.updateAutoSaveConfig({
      enabled: true,
      intervalMinutes: 5,
      version: '16',
      snapshotBeforeSave: true,
    });
    assert.equal(autoCfg.enabled, true);
    assert.equal(autoCfg.intervalMinutes, 5);
    assert.equal(autoCfg.version, '16');

    const saveRes = await controller.triggerAutoSaveNow({ projectPath: 'D:\\Legacy\\Line16.ap16' });
    assert.equal(saveRes.ok, true);
    assert.ok(saveRes.snapshot?.id);
    assert.equal(controller.getAutoSaveStatus().saveCount, 1);
    assert.equal(bridgeCalls[0].action, 'save');
    controller.autoSaveGuard.dispose();

    // read-only 下拦截 PROFINET 下发
    const blockedPn = await controller.applyProfinetPlan(okPlan.suggestedDevices, { version: '16' });
    assert.equal(blockedPn.ok, false);
    assert.equal(blockedPn.code, ERROR_CODES.ACCESS_DENIED);

    // read-write 下审批并下发 PROFINET
    controller.setConfig({ accessMode: 'read-write' });
    const pendingPn = await controller.applyProfinetPlan(okPlan.suggestedDevices, { version: '16' });
    assert.equal(pendingPn.pendingApproval, true);
    assert.equal(pendingPn.code, ERROR_CODES.APPROVAL_REQUIRED);

    const approvedPn = await controller.applyProfinetPlan(okPlan.suggestedDevices, {
      version: '16',
      approved: true,
    });
    assert.equal(approvedPn.ok, true);
    assert.ok(bridgeCalls.some((c) => c.action === 'set_profinet'));

    // V16 路由默认指向 universal-bridge
    const v16Route = await controller.startWorker({ projectPath: 'D:\\Legacy\\Line16.ap16' }).catch(() => null);
    assert.equal(v16Route, null); // 未注入 workerFactory 时不启动 exe，仅测试 resolveRoute 通过
    const catalog = controller.loadToolCatalog();
    assert.ok(catalog.items.some((t) => t.name === 'bridge_set_profinet'));
    assert.ok(catalog.items.some((t) => t.name === 'tia_profinet_validate'));

    // 5. 纯 V16 环境 Prewarm、严格版本隔离（禁止混用 V20+ MCP）与 Bridge 原生删除审批闭环
    const probedVersions = [];
    const bridgeActionsCalled = [];
    const v16Controller = createGatewayController({
      studioRoot,
      detector: {
        scanEnvironment: async () => ({ installations: [{ majorVersion: 16 }] }),
      },
      bridge: {
        probeOpenness: async (ver) => {
          probedVersions.push(ver);
          return { ok: true, version: ver, tiaPortalTypeAvailable: true };
        },
        runAction: async (action, params) => {
          bridgeActionsCalled.push({ action, params });
          return { ok: true, action, version: params.version, via: 'universal-bridge' };
        },
      },
    });
    const prewarmInitial = v16Controller.getPrewarmStatus();
    assert.ok(prewarmInitial.supportedVersions.includes('16'));
    const prewarmV16 = await v16Controller.startPrewarm();
    assert.equal(prewarmV16.active, true);
    assert.equal(prewarmV16.version, '16');
    assert.equal(prewarmV16.engineType, 'universal-bridge');
    assert.deepEqual(probedVersions, ['16']);

    // V16 环境下禁止调用 V20+ Openness MCP 工具（如 DeleteDevice / DeletePlcTagTable）
    v16Controller.setConfig({ accessMode: 'read-write' });
    const mixedDeleteDevice = await v16Controller.invokeTool({
      toolName: 'DeleteDevice',
      args: { deviceName: 'PLC_2' },
    });
    assert.equal(mixedDeleteDevice.ok, false);
    assert.equal(mixedDeleteDevice.blocked, true);
    assert.equal(mixedDeleteDevice.code, ERROR_CODES.VERSION_MISMATCH);
    assert.equal(mixedDeleteDevice.recommendedBridgeTool, 'bridge_delete_device');
    assert.equal(mixedDeleteDevice.recommendedBridgeAction, 'delete_device');

    const mixedDeleteTagTable = await v16Controller.invokeTool({
      toolName: 'DeletePlcTagTable',
      args: { targetName: 'TempTags' },
    });
    assert.equal(mixedDeleteTagTable.ok, false);
    assert.equal(mixedDeleteTagTable.blocked, true);
    assert.equal(mixedDeleteTagTable.code, ERROR_CODES.VERSION_MISMATCH);
    assert.equal(mixedDeleteTagTable.recommendedBridgeTool, 'bridge_delete_tag_table');

    // V16 环境下检索 delete 工具只返回 V16 原生 Bridge 删除工具，绝不混入 minVersion=20 的高版本 MCP 工具
    const v16DeleteCatalog = v16Controller.searchTools({ query: 'delete' });
    assert.ok(v16DeleteCatalog.items.length >= 5);
    assert.ok(v16DeleteCatalog.items.every((item) => item.source !== 'openness-mcp' && item.minVersion <= 16));
    assert.ok(v16DeleteCatalog.items.some((item) => item.name === 'bridge_delete_device'));
    assert.ok(v16DeleteCatalog.items.some((item) => item.name === 'bridge_delete_tag_table'));

    // V16 原生删除动作走安全闸门：read-only 物理拦截，read-write 触发人工审批，批准后经 Bridge 执行
    v16Controller.setConfig({ accessMode: 'read-only' });
    const deniedV16Del = await v16Controller.invokeTool({
      toolName: 'bridge_delete_device',
      args: { deviceName: 'PLC_2', version: '16' },
    });
    assert.equal(deniedV16Del.blocked, true);
    assert.equal(deniedV16Del.code, ERROR_CODES.ACCESS_DENIED);

    v16Controller.setConfig({ accessMode: 'read-write' });
    const pendingV16Del = await v16Controller.invokeTool({
      toolName: 'bridge_delete_device',
      args: { deviceName: 'PLC_2', version: '16' },
    });
    assert.equal(pendingV16Del.pendingApproval, true);
    assert.equal(pendingV16Del.approval.riskLevel, 'critical');
    const approvedV16Del = await v16Controller.approveRequest(pendingV16Del.approvalId);
    assert.equal(approvedV16Del.ok, true);
    assert.equal(bridgeActionsCalled.some((x) => x.action === 'delete_device'), true);

    const probeV16 = await v16Controller.invokeTool({
      toolName: 'bridge_probe_openness',
      args: { version: '16' },
    });
    assert.equal(probeV16.ok, true);
    assert.equal(probeV16.result.version, '16');
    await v16Controller.stopPrewarm();
    assert.equal(v16Controller.getPrewarmStatus().active, false);

    // 6. v3.2 模拟 Electron 打包态目录（仅存在 resources/manifest 与 resources/templates，无 upstream/）
    const packagedRoot = path.join(tmpDir, 'packaged-app');
    const resourcesDir = path.join(packagedRoot, 'resources');
    fs.mkdirSync(path.join(resourcesDir, 'manifest'), { recursive: true });
    fs.mkdirSync(path.join(resourcesDir, 'templates', 'plc'), { recursive: true });
    fs.mkdirSync(path.join(resourcesDir, 'bridge'), { recursive: true });
    fs.writeFileSync(path.join(resourcesDir, 'bridge', 'openness-runner.ps1'), '# stub', 'utf8');
    fs.copyFileSync(
      path.join(studioRoot, 'upstream', 'TIA_Portal_Openness_MCP', 'manifest', 'tools-list.json'),
      path.join(resourcesDir, 'manifest', 'tools-list.json'),
    );
    fs.writeFileSync(
      path.join(resourcesDir, 'templates', 'plc', 'motor-blueprint.json'),
      JSON.stringify({ name: 'MotorBlueprint' }),
      'utf8',
    );

    const pkgCatalog = loadToolCatalog(packagedRoot, resourcesDir);
    assert.ok(pkgCatalog.total >= 200, `打包态工具数应 >= 200，实际为 ${pkgCatalog.total}`);
    const pkgBlockSearch = searchTools({
      query: 'block',
      version: 16,
      studioRoot: packagedRoot,
      resourceRoot: resourcesDir,
    });
    assert.ok(pkgBlockSearch.items.some((t) => t.name === 'bridge_export_block'));

    const pkgController = createGatewayController({
      studioRoot: packagedRoot,
      resourceRoot: resourcesDir,
      dataDir: path.join(tmpDir, 'packaged-userdata'),
    });
    const pkgTemplates = pkgController.listBlueprintTemplates();
    assert.equal(pkgTemplates.total, 1);
    assert.equal(pkgTemplates.items[0].name, 'motor-blueprint.json');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
