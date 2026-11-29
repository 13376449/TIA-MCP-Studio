import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createUniversalBridge } from '../src/bridge/universalOpennessBridge.js';
import { V16_TOOL_SCHEMAS } from '../src/bridge/v16Tools.js';

const contact = { op: 'Contact', operand: { scope: 'local', path: ['Permit'] } };
const coil = { op: 'Coil', operand: { scope: 'local', path: ['Running'] } };
const spec = {
  blockType: 'FC', name: 'LadMcpExample', number: 760,
  interface: {
    Input: [{ name: 'Permit', dataType: 'Bool' }],
    Output: [{ name: 'Running', dataType: 'Bool' }],
  },
  networks: [{ rungText: '#Permit -> Coil(#Running)' }],
};
const checked = { valid: true, errors: [] };

function offlineBridge() {
  const unexpected = () => assert.fail('preflight must stay offline');
  return createUniversalBridge({ sessionManager: { status: unexpected, run: unexpected }, execFileFn: unexpected });
}

test('MCP dry run expands text and preserves the equivalent legacy JSON and mixed form', async () => {
  const bridge = offlineBridge();
  const text = await bridge.runAction('build_lad_block', { spec });
  const legacy = await bridge.runAction('build_lad_block', { spec: { ...spec, networks: [{ rung: [contact, coil] }] } });
  assert.deepEqual(text, legacy);
  assert.deepEqual(text.xmlValidation, checked);
  const mixed = await bridge.runAction('build_lad_block', {
    spec: { ...spec, networks: [...spec.networks, { rung: [contact, coil] }] },
  });
  assert.deepEqual(mixed.xmlValidation, checked);
  assert.equal((mixed.xmlContent.match(/<SW\.Blocks\.CompileUnit /g) ?? []).length, 2);
});

test('syntax and ambiguous network errors return structured preflight results for live requests', async () => {
  const bridge = offlineBridge();
  const result = await bridge.runAction('build_lad_block', {
    projectPath: 'Demo.ap16', dryRun: false,
    spec: { ...spec, networks: [...spec.networks, { rungText: '#Permit &\n  @' }] },
  });
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'preflight');
  const { path, network, line, column } = result.validation.errors[0];
  assert.deepEqual({ path, network, line, column }, { path: '$.networks[1].rungText', network: 2, line: 2, column: 3 });
  assert.equal(result.xmlValidation, undefined);
  const ambiguous = await bridge.runAction('build_lad_block', {
    spec: { ...spec, networks: [{ ...spec.networks[0], rung: [contact, coil] }] },
  });
  assert.equal(ambiguous.validation.errors[0].network, 1);
  assert.match(ambiguous.error, /both rung and rungText/);
});

test('MCP authoring forwards callInterfaces and imports only the checked XML', async () => {
  const callSpec = {
    blockType: 'FC', name: 'LadCallExample', number: 761,
    networks: [{ rungText: 'CallFC(ValueCore, valuein:=ProcessValue, valueout=>ResultValue)' }],
  };
  const callInterfaces = {
    ValueCore: [{ name: 'ValueIn', section: 'Input', dataType: 'Int' },
      { name: 'ValueOut', section: 'Output', dataType: 'Int' }],
  };
  let source;
  const bridge = createUniversalBridge({
    sessionManager: {
      status: () => ({ projectPath: 'Demo.ap16' }),
      async run(action, args) {
        assert.equal(action, 'build_lad_block');
        assert.equal(args.Save, 'true');
        source = args.SourcePath;
        const xml = fs.readFileSync(source, 'utf8');
        assert.match(xml, /<CallInfo Name="ValueCore" BlockType="FC">/);
        assert.match(xml, /<Parameter Name="ValueIn" Section="Input" Type="Int"/);
        assert.match(xml, /<Parameter Name="ValueOut" Section="Output" Type="Int"/);
        return { ok: true, state: 'Success', errors: 0, warnings: 0, saved: true };
      },
    },
  });
  const result = await bridge.runAction('build_lad_block', { spec: callSpec, callInterfaces, dryRun: false, save: true });
  assert.equal(result.ok, true);
  assert.deepEqual(result.xmlValidation, checked);
  assert.equal(result.parsedDiagnostics.compiledOk, true);
  assert.equal(fs.existsSync(source), false);
});

test('strict patch catches a dangling connector offline and is opt-in for native files', async () => {
  const bridge = offlineBridge();
  const generated = await bridge.runAction('build_lad_block', { spec });
  const xmlContent = generated.xmlContent.replace(/<IdentCon UId="\d+"/, '<IdentCon UId="2147483647"');
  const operations = [{ op: 'setNetworkText', network: 1, title: 'Permit' }];
  const result = await bridge.runAction('patch_lad_block', { xmlContent, operations, validateXml: true });
  assert.equal(result.ok, false);
  assert.equal(result.xmlValidation.valid, false);
  assert.match(result.xmlValidation.errors[0].message, /IdentCon must reference an Access/);
  const native = await bridge.runAction('patch_lad_block', {
    xmlContent: generated.xmlContent.replace('Part Name="Contact"', 'Part Name="OtherNativeInstruction"'), operations,
  });
  assert.equal(native.ok, true);
  assert.equal(native.xmlValidation, undefined);
});

test('all four native template exports pass the same V16 preflight', async () => {
  const bridge = offlineBridge();
  const { templates } = await bridge.runAction('instantiate_lad_template');
  assert.equal(templates.length, 4);
  for (const { id, example } of templates) {
    const result = await bridge.runAction('instantiate_lad_template', { templateId: id, parameters: example });
    assert.deepEqual(result.xmlValidation, checked, id);
  }
});

test('V16 MCP schema advertises exclusive rung forms and the guide returns complete runnable text examples', async () => {
  const bridge = offlineBridge();
  const schema = V16_TOOL_SCHEMAS.get('bridge_build_lad_block');
  assert.deepEqual(schema.$defs.network.oneOf, [{ required: ['rung'] }, { required: ['rungText'] }]);
  assert.equal(schema.$defs.network.properties.rungText.type, 'string');
  assert.equal(schema.properties.callInterfaces.type, 'object');
  const guide = await bridge.runAction('get_tool_guide', { toolName: 'bridge_build_lad_block' });
  const args = guide.requests.map((request) => request.params.arguments)
    .filter(({ spec }) => spec.networks.every(({ rungText }) => typeof rungText === 'string'));
  assert.deepEqual(args.map(({ dryRun }) => dryRun), [true, false]);
  for (const example of args) {
    const preview = await bridge.runAction('build_lad_block', { ...example, dryRun: true });
    assert.deepEqual(preview.xmlValidation, checked);
  }
});
