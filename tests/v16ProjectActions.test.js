import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGE_ACTIONS, createUniversalBridge } from '../src/bridge/universalOpennessBridge.js';
import { createV16SessionManager } from '../src/bridge/v16SessionManager.js';
import { V16_PROJECT_TOOLS } from '../src/bridge/v16Tools.js';
import { classifyToolRisk } from '../src/gateway/accessGate.js';
import { createGatewayController } from '../src/gateway/gatewayController.js';
import { searchTools } from '../src/gateway/toolCatalog.js';

const scl = 'FUNCTION "Example" : Void\nBEGIN\nEND_FUNCTION';

test('V16 project tools are version scoped and SCL dry run is read-only', async () => {
  assert.equal(BRIDGE_ACTIONS.length, 24);
  for (const { name, riskLevel } of V16_PROJECT_TOOLS) {
    assert.equal(classifyToolRisk(name, { dryRun: false }), riskLevel);
    assert.ok(searchTools({ query: name, version: 16 }).items.some((item) => item.name === name));
    assert.equal(searchTools({ query: name, version: 17 }).total, 0);
  }
  assert.equal(classifyToolRisk('bridge_build_and_import_scl', { dryRun: true }), 'read');
  const bridge = createUniversalBridge({ execFileFn: () => assert.fail('offline preflight must not execute PowerShell') });
  assert.equal((await bridge.runAction('build_and_import_scl', { dryRun: true, content: scl })).preflight.ok, true);
  assert.equal((await bridge.runAction('build_and_import_scl', { dryRun: true, content: 'FUNCTION "Incomplete" : Void' })).ok, false);
  assert.equal((await bridge.runAction('compile_hmi', { version: '21' })).ok, false);
});

const ladBlock = {
  blockType: 'FC', name: 'LadBridgeTest', number: 700,
  interface: { Output: [{ name: 'Active', dataType: 'Bool' }] },
  networks: [{ rung: [{ op: 'Coil', operand: { scope: 'local', path: ['Active'] } }] }],
};

const classicHmi = {
  tagTable: { kind: 'tagTable', name: 'Controls', tags: [{ name: 'Setpoint', dataType: 'Int' }] },
  screen: {
    kind: 'screen', name: 'Overview', width: 800, height: 480,
    controls: [{ name: 'SetpointInput', type: 'ioField', mode: 'input_output', tag: 'Setpoint',
      left: 0, top: 0, width: 100, height: 40 }],
  },
};

test('classic HMI previews both XML files and rejects an unknown tag before opening a session', async () => {
  const name = 'bridge_build_classic_hmi';
  const { inputSchema } = searchTools({ query: name, version: 16 }).items[0];
  assert.deepEqual(inputSchema.properties.spec.required, ['tagTable', 'screen']);
  assert.ok(inputSchema.$defs.control);
  assert.equal(classifyToolRisk(name), 'read');
  assert.equal(classifyToolRisk(name, { dryRun: false }), 'write');
  const bridge = createUniversalBridge({ execFileFn: () => assert.fail('preview must stay offline') });
  const preview = await bridge.runAction('build_classic_hmi', { spec: classicHmi });
  assert.equal(preview.dryRun, true);
  assert.match(preview.tagTableXml, /<Name>Controls<\/Name>/);
  assert.match(preview.screenXml, /<Mode>InOutput<\/Mode>/);
  assert.doesNotMatch(preview.screenXml, /<Number>/);
  const invalid = structuredClone(classicHmi);
  invalid.screen.controls[0].tag = 'Missing';
  const rejected = await bridge.runAction('build_classic_hmi', { spec: invalid });
  assert.equal(rejected.ok, false);
  assert.ok(rejected.validation.errors.some(({ path }) => path === '$.screen.controls[0].tag'));
});

test('classic HMI hands a temporary XML pair to the existing worker and normalizes diagnostics', async () => {
  let requestDirectory;
  const bridge = createUniversalBridge({
    sessionManager: {
      status: () => ({ projectPath: 'Sample.ap16' }),
      run: async (action, args) => {
        assert.equal(action, 'build_classic_hmi');
        assert.equal(args.HmiName, 'Panel_1');
        assert.equal(args.AutoCompile, 'true');
        assert.equal(args.Save, 'true');
        requestDirectory = path.dirname(args.SpecPath);
        const spec = JSON.parse(fs.readFileSync(args.SpecPath, 'utf8'));
        assert.deepEqual(spec, { tagTableName: 'Controls', screenName: 'Overview' });
        assert.match(fs.readFileSync(path.join(requestDirectory, 'tags.xml'), 'utf8'), /^\uFEFF<\?xml/);
        assert.match(fs.readFileSync(path.join(requestDirectory, 'screen.xml'), 'utf8'), /<Name>Overview<\/Name>/);
        return { ok: true, state: 'Success', errors: 0, warnings: 0, saved: true,
          importedTagTables: ['Controls'], importedScreens: ['Overview'] };
      },
    },
  });
  const result = await bridge.runAction('build_classic_hmi', { spec: classicHmi, hmiName: 'Panel_1', dryRun: false, save: true });
  assert.equal(result.ok, true);
  assert.equal(result.saved, true);
  assert.deepEqual(result.importedScreens, ['Overview']);
  assert.equal(result.parsedDiagnostics.compiledOk, true);
  assert.equal(fs.existsSync(requestDirectory), false);
});

test('stdio read-only permits classic HMI preview and blocks HMI writes before dispatch', { timeout: 20000 }, async () => {
  const executable = fileURLToPath(new URL('../src/gateway/mcpStdioServer.js', import.meta.url));
  const child = spawn(process.execPath, [executable, '--access-mode=read-only'], { windowsHide: true });
  let output = '';
  let errors = '';
  child.stdout.setEncoding('utf8').on('data', (data) => { output += data; });
  child.stderr.setEncoding('utf8').on('data', (data) => { errors += data; });
  const closed = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });
  const call = (id, name, args) => JSON.stringify({
    jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: { version: '16', ...args } },
  });
  child.stdin.end([
    call(1, 'bridge_build_classic_hmi', { spec: classicHmi }),
    call(2, 'bridge_build_classic_hmi', { spec: classicHmi, dryRun: false }),
    call(3, 'bridge_import_hmi_screen', { content: '<Document />', save: false }),
    call(4, 'bridge_compile_hmi', {}),
  ].join('\n') + '\n');
  assert.equal(await closed, 0, errors);
  const replies = new Map(output.trim().split('\n').map((line) => {
    const { id, result } = JSON.parse(line);
    return [id, result];
  }));
  assert.equal(replies.get(1).isError, false);
  for (const id of [2, 3, 4]) {
    assert.equal(replies.get(id).isError, true);
    assert.equal(JSON.parse(replies.get(id).content[0].text).code, 'ACCESS_DENIED');
  }
});

test('LAD advertises a resolvable DSL schema and defaults to read-only XML preview', async () => {
  const name = 'bridge_build_lad_block';
  const { inputSchema } = searchTools({ query: name, version: 16 }).items[0];
  assert.deepEqual(inputSchema.required, ['spec']);
  assert.equal(inputSchema.properties.spec.properties.networks.items.$ref, '#/$defs/network');
  assert.ok(inputSchema.$defs.network);
  assert.equal(classifyToolRisk(name, {}), 'read');
  assert.equal(classifyToolRisk(name, { dryRun: false }), 'write');

  const bridge = createUniversalBridge({ execFileFn: () => assert.fail('preview must stay offline') });
  const preview = await bridge.runAction('build_lad_block', { spec: ladBlock });
  assert.equal(preview.dryRun, true);
  assert.match(preview.xmlContent, /<Engineering version="V16" \/>/);
  assert.match(preview.xmlContent, /<Part Name="Coil"/);
  const invalid = await bridge.runAction('build_lad_block', { spec: {} });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.stage, 'preflight');
  assert.equal(invalid.validation.valid, false);
  assert.equal((await bridge.runAction('build_lad_block', { version: 21, spec: ladBlock })).ok, false);
});

test('LAD reuses the V16 project write lock and returns shaped compile diagnostics', async () => {
  const projectPath = 'Sample.ap16';
  let generatedXml;
  let complete;
  let markStarted;
  const run = new Promise((resolve) => { complete = resolve; });
  const started = new Promise((resolve) => { markStarted = resolve; });
  const bridge = createUniversalBridge({
    execFileFn: () => assert.fail('expected the worker path'),
    sessionManager: {
      status: () => ({ projectPath }),
      async run(action, args) {
        assert.equal(action, 'build_lad_block');
        assert.equal(args.BlockName, ladBlock.name);
        assert.equal(args.AutoCompile, 'true');
        assert.equal(args.Save, 'true');
        generatedXml = args.SourcePath;
        assert.match(fs.readFileSync(generatedXml, 'utf8'), /^\uFEFF<\?xml/);
        markStarted();
        await run;
        return {
          ok: false, stage: 'compile', compiled: false, saved: false, rolledBack: true,
          state: 'Error', errors: 1, warnings: 0, messages: [{ state: 'Error', description: 'unused duplicate' }],
          messageTree: [
            { state: 'Error', path: 'PLC/Network 1', children: [{ state: 'Error', description: 'Unknown variable X' }] },
            { state: 'Error', description: 'Compile aborted' },
          ],
        };
      },
    },
  });
  const gateway = createGatewayController({
    bridge,
    detector: { scanEnvironment: async () => ({ installations: [{ majorVersion: 16 }] }) },
  });
  const request = { toolName: 'bridge_build_lad_block', args: { spec: ladBlock, dryRun: false, save: true } };
  const denied = await gateway.invokeTool(request);
  assert.equal(denied.code, 'ACCESS_DENIED');
  gateway.setConfig({ accessMode: 'read-write' });
  const first = gateway.invokeTool(request);
  try {
    await Promise.race([started, first.then((outcome) => assert.fail(JSON.stringify(outcome)))]);
    const second = await gateway.invokeTool({ ...request, args: { ...request.args, projectPath } });
    assert.equal(second.code, 'WRITE_LOCK_CONFLICT');
  } finally {
    complete();
  }
  const { result } = await first;
  assert.equal(result.saved, false);
  assert.equal(result.rolledBack, true);
  assert.equal(result.parsedDiagnostics.errorCount, 1);
  assert.equal(result.parsedDiagnostics.compiledOk, false);
  assert.deepEqual(result.parsedDiagnostics.diagnostics[0].location, { network: 1 });
  assert.match(result.parsedDiagnostics.repairHint, /Declare the symbol/);
  assert.equal(fs.existsSync(generatedXml), false);
});

test('LAD can use the one-shot runner and SCL and HMI retain their raw compiler fields', async () => {
  const bridge = createUniversalBridge({
    sessionManager: {
      status: () => ({}),
      run: () => assert.fail('expected an explicit one-shot invocation'),
    },
    execFileFn: async (_app, args) => {
      assert.ok(args.includes('-Headless'));
      const action = args[args.indexOf('-Action') + 1];
      if (action === 'build_lad_block') {
        assert.equal(args[args.indexOf('-AutoCompile') + 1], 'false');
        return { stdout: JSON.stringify({ ok: true, stage: 'import', compiled: false, saved: false }) };
      }
      return { stdout: JSON.stringify({ ok: true, state: 'Success', errors: 0, warnings: 0, messages: [] }) };
    },
  });
  const projectPath = 'Sample.ap16';
  const lad = await bridge.runAction('build_lad_block', { spec: ladBlock, projectPath, dryRun: false, useSession: false, compile: false });
  assert.equal(lad.parsedDiagnostics.compiledOk, null);
  for (const [action, args] of [
    ['build_and_import_scl', { content: scl, oneShot: true }],
    ['compile_hmi', { useSession: false }],
  ]) {
    const result = await bridge.runAction(action, { ...args, projectPath });
    assert.equal(result.errors, 0);
    assert.deepEqual(result.messages, []);
    assert.equal(result.parsedDiagnostics.compiledOk, true);
  }
});

test('SCL and HMI imports pass typed options and clean up inline source files', async () => {
  const sources = [];
  const bridge = createUniversalBridge({
    execFileFn: async (_app, args) => {
      const file = args[args.indexOf('-SourcePath') + 1];
      const action = args[args.indexOf('-Action') + 1];
      assert.equal(fs.readFileSync(file, 'utf8')[0], '\uFEFF');
      const save = args[args.indexOf('-Save') + 1];
      assert.equal(save, String(action === 'import_hmi_tags' && sources.length === 1));
      sources.push(file);
      return { stdout: '{"ok":true}' };
    },
  });
  const build = await bridge.runAction('build_and_import_scl', { content: scl, save: false });
  assert.equal(build.preflight.ok, true);
  const hmi = await bridge.runAction('import_hmi_tags', { content: '<Document />' });
  assert.equal(hmi.ok, true);
  await bridge.runAction('import_hmi_tags', { content: '<Document />', save: false });
  await bridge.runAction('import_hmi_screen', { content: '<Document />', save: false });
  assert.equal(sources.length, 4);
  assert.ok(sources.every((file) => !fs.existsSync(file)));
});

function fakeV16Child(onRequest) {
  const child = new EventEmitter();
  child.stdin = new PassThrough();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.stdin.on('data', (data) => onRequest(JSON.parse(data), child));
  child.reply = (request, result, portalId, projectPath = 'Sample.ap16') => {
    child.stdout.write(JSON.stringify({ id: request.id, result, portalId, projectPath }) + '\n');
  };
  return child;
}

test('a failed initial prewarm disposes the worker even if Portal already started', async () => {
  let closed = 0;
  const manager = createV16SessionManager({
    spawnFn() {
      const child = fakeV16Child((request, worker) => worker.reply(request, { ok: false }, 100));
      child.stdin.on('finish', () => { closed++; child.emit('close', 0); });
      return child;
    },
  });
  assert.equal((await manager.run('session_start')).ok, false);
  assert.equal(closed, 1);
  assert.equal(manager.status().active, false);
  const bridge = createUniversalBridge({ sessionManager: manager });
  assert.deepEqual(await bridge.closeSession(), await bridge.closeSession());
  assert.equal(closed, 1);
});

test('missing close after kill leaves the queue usable and late output cannot switch projects', async () => {
  const children = [];
  let kills = 0;
  let lateRequest;
  const manager = createV16SessionManager({
    shutdownTimeoutMs: 10, killTimeoutMs: 10,
    spawnFn() {
      const index = children.length;
      const child = fakeV16Child((request, worker) => {
        if (request.action === 'get_tree') lateRequest = request;
        else worker.reply(request, { ok: true }, index === 0 ? 100 : 200);
      });
      child.pid = 10 + index;
      child.kill = () => { kills++; };
      if (index === 1) child.stdin.on('finish', () => child.emit('close', 0));
      children.push(child);
      return child;
    },
  });
  await manager.run('session_start');
  await assert.rejects(manager.run('get_tree', {}, 5), /timed out/);
  assert.equal(kills, 1);
  assert.equal(manager.status().workerPid, null);
  await manager.run('session_start');
  children[0].stdout.emit('data', Buffer.from(JSON.stringify({
    id: lateRequest.id, result: { ok: true }, portalId: 999, projectPath: 'Old.ap16',
  }) + '\n'));
  children[0].emit('close', 1);
  assert.equal(manager.status().portalId, 200);
  assert.equal(manager.status().projectPath, 'Sample.ap16');
  await manager.close();
  assert.equal(manager.status().active, false);
});

test('persistent worker serializes requests and stops on protocol failure without replaying the action', async () => {
  let starts = 0;
  const requests = [];
  const manager = createV16SessionManager({
    spawnFn() {
      starts++;
      const child = new EventEmitter();
      child.pid = 100;
      child.stdin = new PassThrough();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.kill = () => child.emit('close', 1);
      child.stdin.on('finish', () => child.emit('close', 0));
      child.stdin.on('data', (data) => {
        const request = JSON.parse(data);
        requests.push(request.action);
        const reply = { id: request.id, result: { ok: true }, portalId: 200, projectPath: 'Sample.ap16' };
        setImmediate(() => child.stdout.write(request.action === 'save' ? 'invalid\n' : JSON.stringify(reply) + '\n'));
      });
      return child;
    },
  });
  assert.equal(await manager.run('get_tree'), null);
  await Promise.all([manager.run('session_start'), manager.run('get_tree')]);
  assert.equal(manager.status().portalId, 200);
  await assert.rejects(manager.run('save'), SyntaxError);
  assert.equal(manager.status().active, false);
  assert.equal(await manager.run('get_tree'), null);
  assert.deepEqual(requests, ['session_start', 'get_tree', 'save']);
  assert.equal(starts, 1);
});
