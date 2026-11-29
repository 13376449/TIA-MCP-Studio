import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LAD_INSTRUCTION_REGISTRY, LAD_PART_REGISTRY } from '../src/bridge/ladInstructionRegistry.js';
import { buildLadNetworkIr, routeLadNetworkIr } from '../src/bridge/ladIrRouter.js';
import { LAD_BLOCK_SCHEMA } from '../src/bridge/ladSpec.js';
import { buildLadBlockXml, V16_LAD_PROFILE } from '../src/bridge/ladXmlBuilder.js';
import { validateLadSimaticMlXml } from '../src/bridge/ladXmlValidator.js';

const fixture = (type) => readFileSync(new URL('../docs/fixtures/v16-lad/Golden_' + type + '_LAD.xml', import.meta.url), 'utf8');
const global = (name) => ({ scope: 'global', path: [name] });
const timer = {
  op: 'TON', instance: { scope: 'global', name: 'Timer_DB' },
  PT: { scope: 'literal', dataType: 'Time', value: 'T#1s' }, Q: global('Done')
};
const rung = [
  { op: 'O', branches: [[{ op: 'Contact', operand: global('Start') }], [{ op: 'Negated', operand: global('Stop') }]] },
  timer,
  { op: 'O', branches: [[{ op: 'Coil', operand: global('Run') }], [{ op: 'SCoil', operand: global('Latch') }]] }
];

test('derives DSL schemas, profile versions and IEC pins from one registry', () => {
  const entries = Object.values(LAD_INSTRUCTION_REGISTRY);
  assert.deepEqual(LAD_BLOCK_SCHEMA.$defs.node.oneOf, entries.map(({ op }) => ({ $ref: '#/$defs/op_' + op })));
  for (const { op, schema } of entries) assert.equal(LAD_BLOCK_SCHEMA.$defs['op_' + op], schema);
  assert.deepEqual(Object.keys(V16_LAD_PROFILE.partVersions).sort(), Object.keys(LAD_PART_REGISTRY).sort());
  for (const { op, version, enter, leave, iec, staticMembers } of entries.filter(({ iec }) => iec)) {
    assert.equal(version, '1.0');
    assert.equal(V16_LAD_PROFILE.partVersions[op], version);
    assert.equal(V16_LAD_PROFILE.iecPins[op].enter, enter);
    assert.equal(V16_LAD_PROFILE.iecPins[op].leave, leave);
    assert.ok(staticMembers.some(([name]) => name === 'PV' || name === 'PT'));
  }
});

test('lowers a rung to an XML-independent graph and routes fan-out and open pins', () => {
  const graph = buildLadNetworkIr(rung);
  assert.ok(graph.nodes.every((node) => !Object.hasOwn(node, 'uid')));
  assert.ok(graph.nodes.some(({ kind, binding }) => kind === 'instance' && binding.name === 'Timer_DB'));
  assert.equal(graph.nodes.filter(({ name }) => name === 'O').length, 1);
  const network = routeLadNetworkIr(graph);
  const ton = network.nodes.find(({ name }) => name === 'TON');
  const rail = network.wires[0];
  assert.equal(rail.points[0].kind, 'rail');
  assert.deepEqual(rail.points.slice(1).map(({ name }) => name), ['in', 'in']);
  const q = network.wires.find(({ points }) => points[0].uid === ton.uid && points[0].name === 'Q');
  assert.deepEqual(q.points.slice(1).map(({ kind, name }) => name ?? kind), ['access', 'in', 'in']);
  const et = network.wires.find(({ points }) => points[0].uid === ton.uid && points[0].name === 'ET');
  assert.equal(et.points[1].kind, 'open');
  const definitions = [...network.nodes, ...network.wires, et.points[1]].map(({ uid }) => uid);
  assert.equal(Math.min(...definitions), 21);
  assert.equal(new Set(definitions).size, definitions.length);
  assert.deepEqual(routeLadNetworkIr(graph), network);
});

test('validates both V16 golden documents and the builder opt-in path', (t) => {
  for (const type of ['FC', 'FB']) {
    const xml = fixture(type);
    const start = performance.now();
    const result = validateLadSimaticMlXml(xml);
    t.diagnostic('Golden ' + type + ' validation ' + (performance.now() - start).toFixed(2) + ' ms');
    assert.deepEqual(result, { valid: true, errors: [] });
  }
  const spec = { blockType: 'FC', name: 'RouterTest', number: 2, networks: [{ rung }, { rung }] };
  assert.equal(buildLadBlockXml(spec, { validateXml: true }), buildLadBlockXml(spec));
  const profile = { partVersions: { TON: '2.0' } };
  const custom = buildLadBlockXml(spec, { validateXml: true, profile });
  assert.equal(validateLadSimaticMlXml(custom).valid, false);
  assert.equal(validateLadSimaticMlXml(custom, { profile }).valid, true);
});

test('rejects malformed XML and broken V16 network contracts', () => {
  const xml = fixture('FB');
  const cases = [
    [xml.replace('<Engineering version="V16" />', '<Engineering version=V16 />'), /quoted XML attribute/],
    [xml.replace('<Document>', '<Document><!-- illegal -- comment -->'), /Illegal XML comment/],
    [xml.replace('</Document>', '</NotDocument>'), /Unexpected closing tag/],
    [xml.replace('<Document>', '<Document>&bogus;'), /Invalid XML entity/],
    [xml.replace(/ xmlns="[^"]*Interface\/v4"/, ''), /Expected namespace.*Interface\/v4/],
    [xml.replace(/ xmlns="[^"]*FlgNet\/v4"/, ''), /Expected namespace.*FlgNet\/v4/],
    [xml.replace('<ProgrammingLanguage>LAD', '<ProgrammingLanguage>FBD'), /ProgrammingLanguage LAD/],
    [xml.replace(/<Part Name="Contact" UId="\d+"/, '<Part Name="Contact" UId="21"'), /Duplicate UId/],
    [xml.replace(/<IdentCon UId="\d+"/, '<IdentCon UId="2147483647"'), /IdentCon must reference an Access/],
    [xml.replace(/<NameCon UId="\d+"/, '<NameCon UId="21"'), /NameCon must reference a Part or Call/],
    [xml.replace(/<Wire UId="\d+"/, '<Wire UId="0x22"'), /positive decimal/],
    [xml.replace('<Part Name="TON" Version="1.0"', '<Part Name="TON" Version="2.0"'), /Part Version for TON/],
    [xml.replace('Name="time_type"', 'Name="wrong"'), /TemplateValue time_type/],
    [xml.replace('Name="PBox"', 'Name="UnknownBox"'), /Unknown LAD part/]
  ];
  for (const [input, message] of cases) {
    assert.notEqual(input, xml);
    const result = validateLadSimaticMlXml(input);
    assert.equal(result.valid, false);
    assert.match(result.errors.map((error) => error.message).join('\n'), message);
  }
});
