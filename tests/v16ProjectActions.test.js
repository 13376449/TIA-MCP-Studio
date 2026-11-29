import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import { PassThrough } from 'node:stream';
import test from 'node:test';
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
  for (const [action, args] of [['build_and_import_scl', { content: scl }], ['compile_hmi', {}]]) {
    const result = await bridge.runAction(action, { ...args, projectPath, oneShot: true });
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
      assert.equal(args[args.indexOf('-Save') + 1], String(action !== 'build_and_import_scl'));
      sources.push(file);
      return { stdout: '{"ok":true}' };
    },
  });
  const build = await bridge.runAction('build_and_import_scl', { content: scl, save: false });
  assert.equal(build.preflight.ok, true);
  const hmi = await bridge.runAction('import_hmi_tags', { content: '<Document />' });
  assert.equal(hmi.ok, true);
  assert.equal(sources.length, 2);
  assert.ok(sources.every((file) => !fs.existsSync(file)));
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
