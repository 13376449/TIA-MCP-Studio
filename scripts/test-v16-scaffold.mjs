import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const requestedSpec = process.argv.slice(2).find((arg) => arg !== '--apply') ||
  new URL('../examples/v16-scaffold.json', import.meta.url);
const spec = JSON.parse(readFileSync(requestedSpec, 'utf8'));
const server = new URL('../src/gateway/mcpStdioServer.js', import.meta.url);
const child = spawn(process.execPath, [fileURLToPath(server), '--read-write'], {
  stdio: ['pipe', 'pipe', 'inherit'],
  windowsHide: true,
});
const lines = createInterface({ input: child.stdout });
let id = 0;
const pending = new Map();
child.on('error', (error) => {
  for (const call of pending.values()) call.reject(error);
});
child.on('exit', (code) => {
  for (const call of pending.values()) call.reject(new Error('Gateway exited with code ' + code));
});
lines.on('line', (line) => {
  const msg = JSON.parse(line);
  const call = pending.get(msg.id);
  if (!call) return;
  pending.delete(msg.id);
  if (msg.error) call.reject(new Error(msg.error.message));
  else call.resolve(msg.result);
});

function rpc(method, params = {}) {
  const requestId = ++id;
  return new Promise((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }) + '\n');
  });
}

async function bridge(name, args = {}) {
  const response = await rpc('tools/call', { name, arguments: { version: '16', ...args } });
  const result = JSON.parse(response.content[0].text);
  console.log(JSON.stringify({ name, isError: response.isError, result }, null, 2));
  assert.equal(response.isError, false, result.error || result.reason);
  assert.equal(result.ok, true, result.error);
  return result;
}

try {
  await rpc('initialize');
  const list = await rpc('tools/list');
  const tool = list.tools.find((item) => item.name === 'bridge_scaffold_project');
  assert.equal(tool?.inputSchema?.properties?.spec?.type, 'object');
  await bridge('bridge_probe_openness');
  const plan = await bridge(tool.name, { spec });
  assert.equal(plan.dryRun, true);
  if (process.argv.includes('--apply')) {
    const result = await bridge(tool.name, { spec, dryRun: false });
    assert.equal(result.compile.length, 2);
    assert(result.compile.every((entry) => entry.errors === 0));
    assert.equal(result.readback.connection, spec.hmi.connectionName);
    assert.equal(result.readback.tags.length, spec.hmi.tags.length);
    assert.equal(result.readback.screens.length, spec.hmi.screens.length);
    await bridge('bridge_get_project_tree', { projectPath: result.projectPath });
  }
} finally {
  child.stdin.end();
}
