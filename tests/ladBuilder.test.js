import test from 'node:test';
import assert from 'node:assert/strict';
import { LAD_BLOCK_SCHEMA, validateLadBlockSpec } from '../src/bridge/ladSpec.js';
import { buildLadBlockXml, V16_LAD_PROFILE } from '../src/bridge/ladXmlBuilder.js';

const global = (...path) => ({ scope: 'global', path });
const local = (...path) => ({ scope: 'local', path });
const lit = (dataType, value) => ({ scope: 'literal', dataType, value });
const db = (name) => ({ scope: 'global', name });
const contact = (operand) => ({ op: 'Contact', operand });
const coil = (operand, op = 'Coil') => ({ op, operand });
const parallel = (...branches) => ({ op: 'O', branches });
const block = (...rungs) => ({
  blockType: 'FC', name: 'Control', number: 21, networks: rungs.map((rung) => ({ rung }))
});

function wireElements(xml) {
  return [...xml.matchAll(/<Wire UId="\d+">(.+?)<\/Wire>/g)].map((match) => match[1]);
}

function ids(xml, name) {
  return [...xml.matchAll(new RegExp('<Part Name="' + name + '"[^>]+UId="(\\d+)"', 'g'))]
    .map((match) => match[1]);
}

const pin = (id, name) => '<NameCon UId="' + id + '" Name="' + name + '" />';

test('exports a recursive JSON Schema and deterministic XML with separate ID domains', () => {
  assert.equal(LAD_BLOCK_SCHEMA.$defs.op_O.properties.branches.items.$ref, '#/$defs/series');
  const spec = block([contact(global('Permit')), coil(global('Run'))], [coil(global('Standby'))]);
  spec.comment = 'A < B & C > D -- \n';
  spec.networks[0].title = 'Start & stop';
  const xml = buildLadBlockXml(spec);
  assert.equal(xml, buildLadBlockXml(structuredClone(spec)));
  assert.deepEqual(validateLadBlockSpec(spec), { valid: true, errors: [] });
  assert.match(xml, /Engineering version="V16"/);
  assert.ok(xml.includes(V16_LAD_PROFILE.interfaceNamespace));
  assert.ok(xml.includes(V16_LAD_PROFILE.flgNetNamespace));
  assert.match(xml, /A &lt; B &amp; C &gt; D -- &#10;/);
  assert.doesNotMatch(xml, /<!--/);
  assert.equal((xml.match(/<ProgrammingLanguage>LAD<\/ProgrammingLanguage>/g) ?? []).length, 3);
  const definitions = [...xml.matchAll(/<(?:Access|Part|Wire|Call|Instance|OpenCon)\b[^>]*? UId="(\d+)"/g)]
    .map((match) => match[1]);
  assert.equal(new Set(definitions).size, definitions.length);
  for (const [, id] of xml.matchAll(/<(?:NameCon|IdentCon) UId="(\d+)"/g)) assert.ok(definitions.includes(id));
});

test('builds start/stop, nested interlocks and parallel coil outputs', () => {
  const spec = block([
    { op: 'Negated', operand: global('Stop') },
    parallel(
      [contact(global('Start')), parallel([contact(global('Manual'))], [contact(global('Auto'))])],
      [contact(global('RunFeedback'))]
    ),
    { ...contact(global('Interlock')), negated: true },
    parallel([coil(global('Run'))], [coil(global('Latch'), 'SCoil'),], [coil(global('Inhibit'), 'RCoil')])
  ]);
  const xml = buildLadBlockXml(spec);
  assert.equal(ids(xml, 'O').length, 2);
  assert.equal((xml.match(/<Negated Name="operand"/g) ?? []).length, 2);
  assert.equal((xml.match(/<Powerrail/g) ?? []).length, 1);
  const wire = wireElements(xml);
  const contactIds = ids(xml, 'Contact');
  const output = wire.find((entry) => entry.startsWith(pin(contactIds.at(-1), 'out')));
  for (const name of ['Coil', 'SCoil', 'RCoil']) {
    assert.ok(output.includes(pin(ids(xml, name)[0], 'in')));
  }
  const [inner, outer] = ids(xml, 'O');
  assert.ok(wire.includes(pin(inner, 'out') + pin(outer, 'in1')));
  assert.ok(wire.includes(pin(outer, 'out') + pin(contactIds.at(-1), 'in')));
});

test('expands PBox and NBox into an operand contact and an independent memory connection', () => {
  for (const op of ['PBox', 'NBox']) {
    const xml = buildLadBlockXml(block([
      { op, operand: global('Signal'), bit: global('Previous') }, coil(global('Pulse'))
    ]));
    const [edge] = ids(xml, op);
    const [contactId] = ids(xml, 'Contact');
    assert.equal((xml.match(/<IdentCon /g) ?? []).length, 3);
    assert.ok(wireElements(xml).includes(pin(contactId, 'out') + pin(edge, 'in')));
    assert.ok(wireElements(xml).some((wire) => wire.startsWith('<IdentCon') && wire.endsWith(pin(edge, 'bit'))));
  }
});

test('builds IEC timers with FB static and global instances', () => {
  const spec = {
    ...block(
      [{ op: 'TON', instance: { scope: 'local', name: 'timer' }, PT: lit('Time', 'T#1s') }, coil(local('Done'))],
      [{ op: 'TOF', instance: db('OffDelay'), PT: lit('Time', 'T#3s'), ET: global('Elapsed') }],
      [{ op: 'TP', instance: db('PulseDelay'), PT: lit('Time', 'T#4s'), Q: local('Done') }]
    ),
    blockType: 'FB',
    interface: { Static: [{ name: 'Timer', dataType: 'TON_TIME', version: '1.0' }],
      Output: [{ name: 'Done', dataType: 'Bool' }] }
  };
  const xml = buildLadBlockXml(spec, { profile: { partVersions: { TP: '2.0' } } });
  assert.match(xml, /<Section Name="Static"><Member Name="Timer" Datatype="TON_TIME" Version="1.0"/);
  assert.match(xml, /<Instance Scope="LocalVariable" UId="\d+"><Component Name="Timer"/);
  assert.match(xml, /<Instance Scope="GlobalVariable" UId="\d+"><Component Name="OffDelay"/);
  assert.match(xml, /<Part Name="TOF" Version="1.0"/);
  assert.match(xml, /<Part Name="TP" Version="2.0"/);
  assert.match(xml, /Scope="TypedConstant"[^>]*><Constant><ConstantValue>T#1s/);
  assert.ok(wireElements(xml).includes(pin(ids(xml, 'TON')[0], 'Q') + pin(ids(xml, 'Coil')[0], 'in')));
  assert.ok(wireElements(xml).some((wire) => wire.startsWith(pin(ids(xml, 'TON')[0], 'ET') + '<OpenCon')));
});

test('builds CTU, CTD, CTUD and fans out QU through one wire', () => {
  const common = { instance: db('Counter'), PV: lit('Int', 7) };
  const xml = buildLadBlockXml(block(
    [{ ...common, op: 'CTU', R: global('Reset') }],
    [{ ...common, op: 'CTD', LD: global('Load') }],
    [{ ...common, op: 'CTUD', R: global('Reset'), LD: global('Load'), CD: global('Down'),
      QU: global('UpDone'), QD: global('DownDone'), CV: global('Count') }, coil(global('UpLamp'))]
  ));
  const [uid] = ids(xml, 'CTUD');
  const source = pin(uid, 'QU');
  const wires = wireElements(xml);
  assert.deepEqual(wires.filter((wire) => wire.startsWith(source)).length, 1);
  assert.match(wires.find((wire) => wire.startsWith(source)), /IdentCon.+Name="in"/);
  assert.ok(wires.includes('<Powerrail />' + pin(ids(xml, 'CTD')[0], 'CD')));
});

test('emits comparison pins and uses box ENO across parallel branches that rejoin', () => {
  const ops = ['Eq', 'Ne', 'Gt', 'Ge', 'Lt', 'Le'];
  const in1 = lit('Int', 1);
  const in2 = global('Measured');
  const instructions = ops.map((op) => ({ op, dataType: 'Int', in1, in2 }));
  const xml = buildLadBlockXml(block([
    parallel([instructions[0]], [{ op: 'Move', in: in1, outputs: [global('Copy')] }]),
    ...instructions.slice(1), coil(global('Ok'))
  ]));
  for (const op of ops) assert.ok(xml.includes(pin(ids(xml, op)[0], 'pre')));
  const [move] = ids(xml, 'Move');
  assert.ok(wireElements(xml).includes(pin(move, 'eno') + pin(ids(xml, 'O')[0], 'in2')));
  assert.ok(xml.includes(pin(move, 'out1')));
  assert.doesNotMatch(xml, /UId="null"|^null/);
});

test('generates an OB with arithmetic, Calculate, standard attributes and typed conversions', () => {
  const a = lit('Int', -1);
  const b = lit('Int', 2);
  const out = { scope: 'address', area: 'Memory', dataType: 'Int', bitOffset: 16 };
  const spec = {
    ...block(
      ...['Add', 'Sub', 'Mul', 'Div', 'Calc'].map((op) => [{
        op, dataType: 'Int', inputs: [a, b], out, ...(op === 'Calc' ? { equation: 'ABS(IN1) + IN2' } : {})
      }]),
      [{ op: 'Convert', srcType: 'Int', destType: 'DInt', in: a, out: global('Converted') }]
    ),
    blockType: 'OB', attributes: { memoryLayout: 'Standard', secondaryType: 'Startup', iecCheck: true }
  };
  const xml = buildLadBlockXml(spec);
  for (const op of ['Add', 'Sub', 'Mul', 'Div', 'Calc', 'Convert']) {
    assert.equal(ids(xml, op).length, 1);
    assert.ok(xml.includes(pin(ids(xml, op)[0], 'en')));
  }
  assert.match(xml, /<SW.Blocks.OB[^>]*>/);
  assert.match(xml, /<SecondaryType>Startup<\/SecondaryType>/);
  assert.match(xml, /<DestType|Name="DestType" Type="Type">DInt/);
  assert.match(xml, /<Equation>ABS\(IN1\) \+ IN2<\/Equation>/);
  assert.equal((xml.match(/DisabledENO="true"/g) ?? []).length, 6);
});

test('maps FC and FB parameters, EN/ENO, static FB instances and global instance DBs', () => {
  const parameters = [
    { name: 'Request', section: 'Input', dataType: 'Bool', value: lit('Bool', true) },
    { name: 'Result', section: 'Output', dataType: 'Bool', value: local('Result') },
    { name: 'Count', section: 'InOut', dataType: 'Int', value: global('Count') }
  ];
  const xml = buildLadBlockXml({
    ...block([
      { op: 'FC', name: 'Compute', eno: global('Ready'), parameters: [
        ...parameters, { name: 'Ret_Val', section: 'Return', dataType: 'Int', value: global('ReturnValue') }
      ] },
      { op: 'FB', name: 'Child', instance: { scope: 'local', name: 'child' }, parameters },
      { op: 'FB', name: 'Child', instance: db('Child_DB'), parameters: [] }
    ]),
    blockType: 'FB', interface: { Static: [{ name: 'Child', dataType: 'Child' }],
      Output: [{ name: 'Result', dataType: 'Bool' }] }
  });
  assert.match(xml, /<CallInfo Name="Compute" BlockType="FC">/);
  assert.match(xml, /<Parameter Name="Ret_Val" Section="Return" Type="Int"/);
  assert.match(xml, /<Parameter Name="Count" Section="InOut" Type="Int"/);
  assert.match(xml, /BlockType="FB"><Instance Scope="LocalVariable"[^>]*><Component Name="Child"/);
  assert.match(xml, /BlockType="FB"><Instance Scope="GlobalVariable"[^>]*><Component Name="Child_DB"/);
  const [fc, fb] = [...xml.matchAll(/<Call UId="(\d+)"/g)].map((match) => match[1]);
  assert.ok(wireElements(xml).some((wire) => wire.startsWith(pin(fc, 'eno')) && wire.endsWith(pin(fb, 'en'))));
});

test('rejects invalid shape, symbols, types, instance placement and topology', () => {
  const simple = block([coil(global('On'))]);
  const cases = [
    [null, 'Expected object'],
    [{ ...simple, name: '1 bad' }, 'Invalid string format'],
    [{ ...simple, comment: 'bad\u0000' }, 'forbidden in XML'],
    [{ ...simple, networks: [] }, 'Invalid number of items'],
    [block([]), 'Invalid number of items'],
    [block([parallel([coil(global('On'))], [])]), 'Invalid number of items'],
    [block([parallel([coil(global('On'))])]), 'Invalid number of items'],
    [block([coil(global('On')), coil(global('Next'))]), 'terminal instruction'],
    [block([parallel([contact(global('A'))], [coil(global('On'))])]), 'all terminate or all rejoin'],
    [block([contact(global('A'))]), 'must end'],
    [block([coil(local('missing'))]), 'Undeclared local member'],
    [block([coil(lit('Bool', true))]), 'Unknown or missing instruction/operand discriminator'],
    [{ ...simple, interface: { Input: [{ name: 'A', dataType: 'Bool' }], Temp: [{ name: 'a', dataType: 'Bool' }] } }, 'Duplicate'],
    [{ ...simple, interface: { Temp: [{ name: 'A', dataType: 'TON_TIME' }] } }, 'FB Static'],
    [{ ...simple, interface: { Static: [] } }, 'unavailable'],
    [{ ...simple, interface: { Return: [{ name: 'Value', dataType: 'Int' }] } }, 'Ret_Val'],
    [{ ...block([coil(local('A'))]), interface: { Input: [{ name: 'A', dataType: 'Bool' }] } }, 'Cannot write'],
    [block([{ op: 'TON', instance: { scope: 'local', name: 'timer' }, PT: lit('Time', 'T#1s') }]), 'declared FB Static'],
    [{ ...block([{ op: 'TON', instance: { scope: 'local', name: 'timer' }, PT: lit('Time', 'T#1s') }]), blockType: 'FB',
      interface: { Static: [{ name: 'Timer', dataType: 'TOF_TIME' }] } }, 'Instance type'],
    [block([{ op: 'TON', instance: db('Timer'), PT: lit('Int', 5) }]), 'Expected Time'],
    [block([{ op: 'Calc', dataType: 'Int', inputs: [lit('Int', 1)], equation: 'IN2', out: global('Y') }]), 'Undeclared Calculate input'],
    [block([{ op: 'FC', name: 'Child', parameters: [{ name: 'ENO', section: 'Output', dataType: 'Bool' }] }]), 'reserved call pin']
  ];
  for (const [spec, message] of cases) {
    const validation = validateLadBlockSpec(spec);
    assert.equal(validation.valid, false, message);
    assert.ok(validation.errors.some((error) => error.message.includes(message)), JSON.stringify(validation.errors));
    assert.throws(() => buildLadBlockXml(spec), TypeError);
  }
});
