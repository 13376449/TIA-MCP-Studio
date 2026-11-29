import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  for (const [network] of xml.matchAll(/<FlgNet\b.*?<\/FlgNet>/g)) {
    const definitions = [...network.matchAll(/<(?:Access|Part|Wire|Call|Instance|OpenCon)\b[^>]*? UId="(\d+)"/g)]
      .map((match) => Number(match[1]));
    assert.equal(Math.min(...definitions), 21);
    assert.equal(new Set(definitions).size, definitions.length);
    for (const [, id] of network.matchAll(/<(?:NameCon|IdentCon) UId="(\d+)"/g)) {
      assert.ok(definitions.includes(Number(id)));
    }
  }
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
    interface: { Static: [{ name: 'Timer', dataType: 'TON_TIME', version: '1.0', comment: 'On & delay' }],
      Output: [{ name: 'Done', dataType: 'Bool', startValue: 'false', externalWritable: false }] }
  };
  const xml = buildLadBlockXml(spec, { profile: { partVersions: { TP: '2.0' } } });
  assert.match(xml, /<Section Name="Static"><Member Name="Timer" Datatype="TON_TIME" Version="1.0"/);
  assert.match(xml, /<Instance Scope="LocalVariable" UId="\d+"><Component Name="Timer"/);
  assert.match(xml, /<Instance Scope="GlobalVariable" UId="\d+"><Component Name="OffDelay"/);
  assert.match(xml, /<Part Name="TOF" Version="1.0"/);
  assert.match(xml, /<Part Name="TP" Version="2.0"/);
  assert.match(xml, /<Comment><MultiLanguageText Lang="en-US">On &amp; delay<\/MultiLanguageText><\/Comment>/);
  assert.match(xml, /<BooleanAttribute Name="ExternalWritable" SystemDefined="true">false<\/BooleanAttribute><\/AttributeList><StartValue>false<\/StartValue>/);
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
  const networks = [...xml.matchAll(/<FlgNet\b.*?<\/FlgNet>/g)].map(([network]) => network);
  for (const [index, op] of ['CTU', 'CTD', 'CTUD'].entries()) {
    assert.match(networks[index], new RegExp('<Part Name="' + op + '" Version="1.0"'));
  }
  const [uid] = ids(networks[2], 'CTUD');
  const source = pin(uid, 'QU');
  const wires = wireElements(networks[2]);
  assert.deepEqual(wires.filter((wire) => wire.startsWith(source)).length, 1);
  assert.match(wires.find((wire) => wire.startsWith(source)), /IdentCon.+Name="in"/);
  assert.ok(wireElements(networks[1]).includes('<Powerrail />' + pin(ids(networks[1], 'CTD')[0], 'CD')));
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
  const enoWire = wireElements(xml).find((wire) => wire.startsWith(pin(fc, 'eno')));
  assert.match(enoWire, /<IdentCon UId="\d+" \/>/);
  assert.ok(enoWire.endsWith(pin(fb, 'en')));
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

const fixture = (name) => readFileSync(new URL('../docs/fixtures/v16-lad/' + name + '.xml', import.meta.url), 'utf8');
const compactXml = (xml) => xml.replace(/>\s+</g, '><').replace(/\s*\/>/g, ' />');
const declare = (dataType, names) => names.split(' ').map((name) => ({ name, dataType }));

function networkContract(network) {
  const contents = network.match(/<Parts>(.*?)<\/Parts>/)[1];
  const points = new Map();
  const parts = [];
  // Access order and UId allocation vary between exporters. Resolve wires to symbols and named pins.
  for (const [tag, type] of contents.matchAll(/<(Access|Part|Call)\b[^>]*?(?:\/>|>.*?<\/\1>)/g)) {
    const uid = tag.match(/ UId="(\d+)"/)[1];
    const value = tag.replace(/ UId="\d+"/g, '');
    if (type === 'Access') points.set(uid, value);
    else {
      points.set(uid, `${type} ${parts.length}`);
      parts.push(value);
    }
  }
  const wires = wireElements(network).map((wire) => {
    const [source, ...destinations] = [...wire.matchAll(/<(NameCon|IdentCon|OpenCon|Powerrail)\b[^>]*\/>/g)]
      .map(([tag, type]) => {
        if (type === 'Powerrail' || type === 'OpenCon') return type;
        const uid = tag.match(/ UId="(\d+)"/)[1];
        assert.ok(points.has(uid), `Unknown ${type} UId ${uid}`);
        return type === 'IdentCon' ? points.get(uid) : points.get(uid) + '.' + tag.match(/ Name="([^"]+)"/)[1];
      });
    return JSON.stringify([source, ...destinations.sort()]);
  }).sort();
  return { parts, wires };
}

function assertFixtureContract(spec) {
  const expected = compactXml(fixture(spec.name));
  const actual = compactXml(buildLadBlockXml(spec));
  for (const pattern of [/<Engineering [^>]+>/, /<Interface>.*?<\/Interface>/]) {
    assert.equal(actual.match(pattern)?.[0], expected.match(pattern)?.[0]);
  }
  const networks = (xml) => [...xml.matchAll(/<FlgNet\b.*?<\/FlgNet>/g)].map(([network]) => network);
  const expectedNetworks = networks(expected);
  const actualNetworks = networks(actual);
  assert.equal(actualNetworks.length, expectedNetworks.length);
  for (const [index, network] of actualNetworks.entries()) {
    const original = expectedNetworks[index];
    assert.equal(network.match(/^<FlgNet[^>]+>/)[0], original.match(/^<FlgNet[^>]+>/)[0]);
    assert.equal(Math.min(...[...network.matchAll(/ UId="(\d+)"/g)].map((match) => Number(match[1]))),
      Math.min(...[...original.matchAll(/ UId="(\d+)"/g)].map((match) => Number(match[1]))));
    assert.deepEqual(networkContract(network), networkContract(original), `Network ${index + 1}`);
  }
}

const fcInterface = {
  Input: [...declare('Bool', 'A B C'), ...declare('Int', 'X Y')],
  Output: [...declare('Bool', 'BranchA BranchB Equals Greater'),
    ...declare('Int', 'Sum Difference Computed Copied'), ...declare('Real', 'AsReal')]
};

test('matches the native V16 FC interface, parts and wiring for all eight networks', () => {
  const x = local('X');
  const y = local('Y');
  const spec = block(
    [parallel([contact(local('A')), { op: 'Negated', operand: local('B') }], [contact(local('C'))]),
      parallel([coil(local('BranchA'))], [coil(local('BranchB'))])],
    [{ op: 'Eq', dataType: 'Int', in1: x, in2: y }, coil(local('Equals'))],
    [{ op: 'Gt', dataType: 'Int', in1: x, in2: y }, coil(local('Greater'))],
    [{ op: 'Add', dataType: 'Int', inputs: [x, y], out: local('Sum') }],
    [{ op: 'Sub', dataType: 'Int', inputs: [x, y], out: local('Difference') }],
    [{ op: 'Calc', dataType: 'Int', inputs: [x, y], out: local('Computed'), equation: 'IN1 + IN2' }],
    [{ op: 'Move', in: x, outputs: [local('Copied')] }],
    [{ op: 'Convert', srcType: 'Int', destType: 'Real', in: x, out: local('AsReal') }]
  );
  assertFixtureContract({ ...spec, name: 'Golden_FC_LAD', interface: fcInterface });
});

test('matches the native V16 FB interface, parts and wiring for all ten networks', () => {
  const instance = (name) => ({ scope: 'local', name });
  const parameter = (name, section, dataType, binding = name) => ({ name, section, dataType, value: local(binding) });
  const helperInput = declare('Int', 'ValueIn');
  const helperOutput = declare('Int', 'ValueOut');
  const spec = block(
    [contact(local('Trigger')), coil(local('Latched'), 'SCoil')],
    [contact(local('Reset')), coil(local('Latched'), 'RCoil')],
    [{ op: 'PBox', operand: local('Trigger'), bit: local('RiseMemory') }, coil(local('Rise'))],
    [{ op: 'NBox', operand: local('Trigger'), bit: local('FallMemory') }, coil(local('Fall'))],
    ...[['TON', 'DelayOn', 'TonQ'], ['TOF', 'DelayOff', 'TofQ'], ['TP', 'PulseTime', 'TpQ']].map(
      ([op, name, result]) => [contact(local('Trigger')),
        { op, instance: instance(name), PT: lit('Time', 'T#250ms') }, coil(local(result))]),
    [contact(local('Trigger')), { op: 'CTU', instance: instance('Counter'), R: local('Reset'),
      PV: local('Y'), CV: local('CurrentCount') }, coil(local('CountQ'))],
    [{ op: 'FC', name: 'Golden_FC_LAD', parameters: [
      ...fcInterface.Input.map(({ name, dataType }) => parameter(name, 'Input', dataType,
        { A: 'Trigger', B: 'Reset', C: 'Trigger' }[name] ?? name)),
      ...fcInterface.Output.map(({ name, dataType }) => parameter(name, 'Output', dataType,
        name === 'Sum' ? 'FcResult' : 'Fc' + name))
    ] }],
    [{ op: 'FB', name: 'Golden_Helper_FB', instance: instance('Helper'), parameters: [
      parameter('ValueIn', 'Input', 'Int', 'X'), parameter('ValueOut', 'Output', 'Int', 'FbResult')
    ] }]
  );
  assertFixtureContract({
    ...spec, blockType: 'FB', name: 'Golden_FB_LAD', interface: {
      Input: [...declare('Bool', 'Trigger Reset'), ...declare('Int', 'X Y')],
      Output: [...declare('Bool', 'Latched Rise Fall TonQ TofQ TpQ CountQ'), ...declare('Int', 'CurrentCount FcResult FbResult')],
      Static: [
        ...declare('Bool', 'RiseMemory FallMemory'), ...declare('TON_TIME', 'DelayOn'),
        ...declare('TOF_TIME', 'DelayOff'), ...declare('TP_TIME', 'PulseTime'),
        { name: 'Counter', dataType: 'CTU_INT', remanence: 'Retain' },
        { name: 'Helper', dataType: '"Golden_Helper_FB"', sections: [
          { name: 'Input', members: helperInput }, { name: 'Output', members: helperOutput },
          { name: 'InOut', members: [] }, { name: 'Static', members: [] }
        ] },
        ...declare('Bool', 'FcBranchA FcBranchB FcEquals FcGreater'),
        ...declare('Int', 'FcDifference FcComputed FcCopied'), ...declare('Real', 'FcAsReal')
      ]
    }
  });
});
