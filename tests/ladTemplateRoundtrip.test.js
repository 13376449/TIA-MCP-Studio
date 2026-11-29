import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { child, children, elements, readLadXml, xmlString } from '../src/bridge/ladNativeXml.js';
import { inspectLadBlock, patchLadBlock } from '../src/bridge/ladRoundtrip.js';
import { instantiateLadTemplate, listLadTemplates } from '../src/bridge/ladTemplateEngine.js';
import { getV16ToolGuide } from '../src/bridge/v16ToolGuide.js';
import { BRIDGE_ACTIONS, createUniversalBridge } from '../src/bridge/universalOpennessBridge.js';
import { classifyToolRisk } from '../src/gateway/accessGate.js';
import { createGatewayController } from '../src/gateway/gatewayController.js';
import { getBuiltinCatalogTools, searchTools } from '../src/gateway/toolCatalog.js';

const wrapper = instantiateLadTemplate('scl_fb_call_wrapper', {
  blockName: 'LineLogic', blockNumber: 751, callee: 'ValueCore', instance: 'CoreInstance',
});
const replace = { op: 'replaceOperand', network: 1, scope: 'local', from: 'CallEnable', to: 'AlternateEnable' };
const append = {
  op: 'appendNetwork', templateId: 'interlock_network',
  parameters: { request: 'AlternateEnable', permit: 'AuxPermit', output: 'AuxAllowed' },
};

function wires(network) {
  return xmlString(child(network.graph, 'Wires'));
}

test('lists native V16 templates with working slots and valid examples', () => {
  const templates = listLadTemplates();
  assert.deepEqual(templates.map(({ id }) => id),
    ['start_stop_interlock', 'scl_fb_call_wrapper', 'alarm_latch_reset', 'interlock_network']);
  for (const { id, example } of templates) {
    assert.equal(inspectLadBlock(instantiateLadTemplate(id, example).xmlContent).blockType, 'FB');
  }
  templates[0].slots.symbols.start.member = 'Wrong';
  assert.equal(listLadTemplates()[0].slots.symbols.start.member, 'StartRequest');
});

test('substitutes names, numbered identity, multi-instance type and related pin metadata', () => {
  const original = readLadXml(instantiateLadTemplate('scl_fb_call_wrapper').xmlContent);
  const result = readLadXml(instantiateLadTemplate('scl_fb_call_wrapper', {
    blockName: 'RecipeGate', blockNumber: 758, callee: 'RecipeCore', instance: 'CoreInstance',
    enable: 'Permit', valueType: 'DInt', title: '<Recipe & state>',
  }).xmlContent);
  assert.equal(result.name, 'RecipeGate');
  assert.equal(result.number, 758);
  assert.equal(child(result.attributes, 'AutoNumber').textContent, 'false');
  const [call] = elements(result.block, 'CallInfo');
  assert.equal(call.getAttribute('Name'), 'RecipeCore');
  assert.equal(child(child(call, 'Instance'), 'Component').getAttribute('Name'), 'CoreInstance');
  assert.deepEqual(children(call, 'Parameter').map((node) => node.getAttribute('Type')), ['DInt', 'DInt']);
  const model = inspectLadBlock(xmlString(result.document));
  assert.ok(model.interface.some(({ name, dataType }) => name === 'CoreInstance' && dataType === '"RecipeCore"'));
  assert.ok(model.interface.some(({ name, dataType }) => name === 'RequestedValue' && dataType === 'DInt'));
  assert.ok(elements(result.block, 'Text').some((node) => node.textContent === '<Recipe & state>'));
  assert.equal(wires(result.networks[0]), wires(original.networks[0]));
});

test('replaces an operand by Access UId and updates text without changing existing wires', () => {
  const before = readLadXml(wrapper.xmlContent);
  const operand = inspectLadBlock(wrapper.xmlContent).networks[0].operands[0];
  const result = patchLadBlock(wrapper.xmlContent, [
    { ...replace, accessUid: operand.uid },
    { op: 'setNetworkText', network: 1, title: 'Permit < 5', comment: 'Review & verify' },
  ]);
  assert.equal(result.changes[0].replaced, 1);
  assert.equal(result.networks[0].title, 'Permit < 5');
  assert.equal(result.networks[0].comment, 'Review & verify');
  assert.deepEqual(result.networks[0].operands[0], { ...operand, path: ['AlternateEnable'] });
  assert.equal(wires(readLadXml(result.xmlContent).networks[0]), wires(before.networks[0]));
});

test('supports global symbol paths, preserving native wire connectors', () => {
  const model = readLadXml(wrapper.xmlContent);
  const [access] = elements(model.networks[0].graph, 'Access');
  access.setAttribute('Scope', 'GlobalVariable');
  const patched = patchLadBlock(xmlString(model.document), [{
    ...replace, scope: 'global', from: 'CallEnable', to: ['ProcessData', 'Enable'],
  }]);
  assert.deepEqual(patched.networks[0].operands[0].path, ['ProcessData', 'Enable']);
  assert.equal(wires(readLadXml(patched.xmlContent).networks[0]), wires(model.networks[0]));
});

test('appends a network with distinct hexadecimal IDs and decimal declarations and references', () => {
  const patched = patchLadBlock(wrapper.xmlContent, [append, {
    ...append, parameters: { ...append.parameters, output: 'AuxAllowed2' },
  }]);
  const { document, networks } = readLadXml(patched.xmlContent);
  assert.equal(networks.length, 3);
  const ids = elements(document).filter((node) => node.hasAttribute('ID')).map((node) => node.getAttribute('ID'));
  assert.equal(new Set(ids).size, ids.length);
  const previouslyUsed = new Set();
  for (const { graph } of networks) {
    const definitions = [...children(child(graph, 'Parts')), ...children(child(graph, 'Wires'))];
    const used = new Set(definitions.map((node) => node.getAttribute('UId')));
    assert.ok([...used].every((uid) => /^\d+$/.test(uid) && !previouslyUsed.has(uid)));
    for (const name of ['NameCon', 'IdentCon']) {
      for (const node of elements(graph, name)) assert.ok(used.has(node.getAttribute('UId')));
    }
    for (const uid of used) previouslyUsed.add(uid);
  }
  assert.deepEqual(patched.changes[0].addedMembers.map(({ name }) => name), ['AuxPermit', 'AuxAllowed']);
  assert.deepEqual(patched.changes[1].addedMembers.map(({ name }) => name), ['AuxAllowed2']);
  assert.equal(wires(networks[0]), wires(readLadXml(wrapper.xmlContent).networks[0]));
});

test('rejects unsupported template parameters, malformed XML and unsafe or ambiguous edits', () => {
  assert.throws(() => instantiateLadTemplate('../unknown', {}), /Unknown/);
  assert.throws(() => instantiateLadTemplate('scl_fb_call_wrapper', { valueType: 'Html' }), /valueType/);
  assert.throws(() => instantiateLadTemplate('scl_fb_call_wrapper', { enable: 'AlternateEnable' }), /duplicate/);
  assert.throws(() => instantiateLadTemplate('start_stop_interlock', { start: '<fake/>' }), /identifier/);
  assert.throws(() => instantiateLadTemplate('start_stop_interlock', { blockNumber: 0 }), /blockNumber/);
  assert.throws(() => patchLadBlock(wrapper.xmlContent.replace('V16', 'V21'), [replace]), /V16/);
  assert.throws(() => patchLadBlock('<!DOCTYPE Document>' + wrapper.xmlContent, [replace]), /document type/);
  assert.throws(() => patchLadBlock(wrapper.xmlContent, [{ ...replace, to: 'ResultValue' }]), /same type/);
  assert.throws(() => patchLadBlock(wrapper.xmlContent, [{ ...replace, accessUid: 999 }]), /No matching/);
  assert.throws(() => patchLadBlock(wrapper.xmlContent, [{
    ...append, parameters: { ...append.parameters, output: 'ResultValue' },
  }]), /Conflicting interface member/);
  assert.throws(() => patchLadBlock(wrapper.xmlContent, [{ ...append, templateId: 'alarm_latch_reset' }]), /Unknown/);
});

test('exposes V16-only tools, defaults to read-only and reports version mismatches', async () => {
  assert.equal(BRIDGE_ACTIONS.length, 24);
  const bridge = createUniversalBridge({ execFileFn: () => assert.fail('offline calls must not invoke Openness') });
  const gateway = createGatewayController({
    bridge, detector: { scanEnvironment: async () => ({ installations: [{ majorVersion: 16 }] }) },
  });
  for (const action of ['instantiate_lad_template', 'patch_lad_block']) {
    const name = 'bridge_' + action;
    assert.equal(searchTools({ query: name, version: 16 }).total, 1);
    assert.equal(searchTools({ query: name, version: 17 }).total, 0);
    assert.equal(classifyToolRisk(name, {}), 'read');
    assert.equal(classifyToolRisk(name, { dryRun: false }), 'write');
    assert.equal((await gateway.invokeTool({ toolName: name, args: { version: '16', dryRun: false } })).code, 'ACCESS_DENIED');
    assert.equal((await gateway.invokeTool({ toolName: name, args: { version: '21' } })).code, 'VERSION_MISMATCH');
  }
  assert.equal((await gateway.invokeTool({
    toolName: 'bridge_patch_lad_block', args: { version: '16', xmlContent: wrapper.xmlContent, operations: [replace] },
  })).result.changes[0].replaced, 1);
  assert.equal(classifyToolRisk('bridge_get_tool_guide'), 'read');
  assert.equal((await bridge.runAction('get_tool_guide', { toolName: 'bridge_patch_lad_block' })).requests.length, 2);
});

test('live patch exports from the current PLC, checks source identity, then dispatches shared rollback', async () => {
  const actions = [];
  let sourcePath;
  let savedExportPath;
  const bridge = createUniversalBridge({
    sessionManager: {
      status: () => ({ projectPath: 'Demo.ap16' }),
      async run(action, args) {
        actions.push(action);
        if (action === 'export_block') {
          assert.equal(args.AutoCompile, 'false');
          savedExportPath = args.OutputPath;
          fs.writeFileSync(savedExportPath, wrapper.xmlContent);
          return { ok: true, plcName: 'PLC_1' };
        }
        assert.equal(args.PlcName, 'PLC_1');
        assert.equal(args.ExpectedLadPath, savedExportPath);
        assert.equal(args.NativeLad, 'true');
        assert.equal(args.Save, 'true');
        sourcePath = args.SourcePath;
        assert.match(fs.readFileSync(sourcePath, 'utf8'), /AuxAllowed/);
        return { ok: false, state: 'Error', stage: 'compile', errors: 1, warnings: 0, saved: false,
          rolledBack: true, messages: [{ state: 'Error', description: 'Unknown variable X', path: 'PLC/Network 1' }] };
      },
    },
  });
  const result = await bridge.runAction('patch_lad_block', {
    blockName: wrapper.blockName, operations: [replace, append], dryRun: false, save: true,
  });
  assert.deepEqual(actions, ['export_block', 'build_lad_block']);
  assert.equal(result.action, 'patch_lad_block');
  assert.equal(result.saved, false);
  assert.equal(result.rolledBack, true);
  assert.equal(result.parsedDiagnostics.compiledOk, false);
  assert.match(result.parsedDiagnostics.repairHint, /Declare the symbol/);
  assert.ok(!fs.existsSync(sourcePath) && !fs.existsSync(savedExportPath));
});

test('every V16 catalog tool has field descriptions and a complete guide with callable JSON requests', () => {
  const catalog = getBuiltinCatalogTools();
  assert.equal(catalog.length, 42);
  assert.deepEqual(new Set(getV16ToolGuide().tools), new Set(catalog.map(({ name }) => name)));
  for (const { name, inputSchema } of catalog) {
    assert.ok(Object.values(inputSchema.properties).every(({ description }) => description), name);
    const { markdown, requests } = getV16ToolGuide(name);
    for (const section of ['定位与选型', '参数', 'JSON 请求', '典型返回', '常见误用']) assert.ok(markdown.includes('### ' + section), name);
    assert.ok(requests.length, name);
    for (const request of requests) {
      assert.equal(request.jsonrpc, '2.0');
      assert.equal(request.method, 'tools/call');
      assert.equal(request.params.name, name);
      assert.ok(Object.keys(request.params.arguments).every((key) => Object.hasOwn(inputSchema.properties, key)), name);
    }
    if (inputSchema.properties.dryRun) {
      assert.ok(requests.some(({ params }) => params.arguments.dryRun === true), name);
      assert.ok(requests.some(({ params }) => params.arguments.dryRun !== true), name);
    }
  }
});
