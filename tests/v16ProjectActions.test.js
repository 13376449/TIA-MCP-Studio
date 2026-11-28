import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import { BRIDGE_ACTIONS, createUniversalBridge } from '../src/bridge/universalOpennessBridge.js';
import { createV16SessionManager } from '../src/bridge/v16SessionManager.js';
import { V16_PROJECT_TOOLS } from '../src/bridge/v16Tools.js';
import { classifyToolRisk } from '../src/gateway/accessGate.js';
import { searchTools } from '../src/gateway/toolCatalog.js';

const scl = 'FUNCTION "Example" : Void\nBEGIN\nEND_FUNCTION';

test('V16 project tools are version scoped and SCL dry run is read-only', async () => {
  assert.equal(BRIDGE_ACTIONS.length, 24);
  for (const { name, riskLevel } of V16_PROJECT_TOOLS) {
    assert.equal(classifyToolRisk(name), riskLevel);
    assert.ok(searchTools({ query: name, version: 16 }).items.some((item) => item.name === name));
    assert.equal(searchTools({ query: name, version: 17 }).total, 0);
  }
  assert.equal(classifyToolRisk('bridge_build_and_import_scl', { dryRun: true }), 'read');
  const bridge = createUniversalBridge({ execFileFn: () => assert.fail('offline preflight must not execute PowerShell') });
  assert.equal((await bridge.runAction('build_and_import_scl', { dryRun: true, content: scl })).preflight.ok, true);
  assert.equal((await bridge.runAction('build_and_import_scl', { dryRun: true, content: 'FUNCTION "Incomplete" : Void' })).ok, false);
  assert.equal((await bridge.runAction('compile_hmi', { version: '21' })).ok, false);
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
