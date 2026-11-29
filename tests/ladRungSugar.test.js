import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { expandLadBlockSugar, parseRungExpression } from '../src/bridge/ladRungSugar.js';
import { validateLadBlockSpec } from '../src/bridge/ladSpec.js';
import { buildLadBlockXml } from '../src/bridge/ladXmlBuilder.js';
import { validateLadSimaticMlXml } from '../src/bridge/ladXmlValidator.js';

const global = (name) => ({ scope: 'global', path: [name] });
const local = (name) => ({ scope: 'local', path: [name] });
const output = (name) => ({ op: 'Coil', operand: global(name) });
const contact = (name) => ({ op: 'Contact', operand: global(name) });
const block = (networks) => ({ blockType: 'FC', name: 'SugarTest', number: 10, networks });

function compile(spec, options) {
  const expanded = expandLadBlockSugar(spec, options);
  assert.deepEqual(validateLadBlockSpec(expanded), { valid: true, errors: [] });
  const xml = buildLadBlockXml(expanded, { validateXml: true });
  assert.equal(validateLadSimaticMlXml(xml).valid, true);
  return xml;
}

test('parses self-latching circuits, precedence, nested groups and parallel coils', () => {
  assert.deepEqual(parseRungExpression('(Start | Run) & !#Stop -> Coil(Run)'), [
    { op: 'O', branches: [[contact('Start')], [contact('Run')]] },
    { op: 'Negated', operand: local('Stop') }, output('Run')
  ]);
  const expr = 'Permit | Start & (Manual | (Auto & !EStop)) -> [SCoil(Alarm), RCoil(Run)]';
  const [merge, coils] = parseRungExpression(expr);
  assert.deepEqual(merge.branches[0], [contact('Permit')]);
  assert.equal(merge.branches[1][1].branches[1][1].op, 'Negated');
  assert.deepEqual(coils.branches.map(([coil]) => coil.op), ['SCoil', 'RCoil']);
  compile(block([{ rungText: expr }, { rung: [output('Lamp')] }]));
  assert.deepEqual(parseRungExpression('-> Coil(Lamp)'), [output('Lamp')]);
});

test('compiles edge detectors, timers, counters, comparisons and data operations', () => {
  const inputs = [
    'PBox(Btn, EdgeMem) -> Coil(Pulse)', 'NBox(Sensor, FallMem) -> Coil(Fall)',
    'Run & TON(InstT1, PT:=T#5s, ET=>Elapsed) -> Coil(Delayed)',
    'Run & TOF(OffDelay, PT:=T#200ms) -> Coil(Off)',
    'Run & TP(PulseDelay, PT:=T#1m_2s) -> Coil(PulseOn)',
    'Pulse & CTU(CountUp, R:=Reset, PV:=100, CV=>Count) -> Coil(Full)',
    'Pulse & CTD(CountDown, LD:=Load, PV:=10, valueType:=DInt) -> Coil(Empty)',
    'Pulse & CTUD(UpDown, CD:=Down, R:=Reset, LD:=Load, PV:=50, QD=>Empty) -> Coil(Full)',
    ...['Eq', 'Ne', 'Gt', 'Ge', 'Lt', 'Le'].map((op) => op + '(Int, Count, 100) -> Coil(Match)'),
    'Permit & Add(Real, A, 2.75, 3 => Sum)', 'Sub(Int, A, 1 => Difference)',
    'Move(Source => Target, Mirror)', 'Convert(Int, Real, Count => AsReal)'
  ];
  const xml = compile(block(inputs.map((rungText) => ({ rungText }))));
  assert.match(xml, /<ConstantType>Real<\/ConstantType><ConstantValue>2.75/);
  assert.match(xml, /<Part Name="CTD" Version="1.0"/);
  assert.match(xml, /<ConstantType>DInt<\/ConstantType><ConstantValue>10/);
  assert.match(xml, /<ConstantValue>T#5s/);
});

test('expands FC and FB calls with typed formals, local instances, EN and ENO', () => {
  const options = {
    callInterfaces: {
      MyFc: [{ name: 'In1', section: 'Input', dataType: 'Int' }, { name: 'Out1', section: 'Output', dataType: 'Int' }],
      MyFb: [{ name: 'Done', section: 'Output', dataType: 'Bool' }]
    }
  };
  assert.deepEqual(parseRungExpression('CallFC(MyFc, in1:=A, out1=>B)', options)[0].parameters, [
    { name: 'In1', section: 'Input', dataType: 'Int', value: global('A') },
    { name: 'Out1', section: 'Output', dataType: 'Int', value: global('B') }
  ]);
  const spec = {
    ...block([{ rungText: 'CallFC(MyFc, In1:=A, Out1=>B)' },
      { rungText: 'CallFB(MyFb, #Inst1, En:=Run, Done=>Ok, ENO=>Ready) -> Coil(CallOk)' }]),
    blockType: 'FB', interface: { Static: [{ name: 'Inst1', dataType: '"MyFb"' }] }
  };
  const xml = compile(spec, options);
  assert.match(xml, /<CallInfo Name="MyFb" BlockType="FB"><Instance Scope="LocalVariable"/);
  assert.match(xml, /<Wires>.*Name="eno".*Name="in"/);
  assert.equal(parseRungExpression('CallFC(MyFc, In1:Int:=A, Out1:Int=>B)')[0].parameters[0].dataType, 'Int');
});

test('reports syntax position and rejects ambiguous or invalid operands', () => {
  assert.throws(() => parseRungExpression('Start &\n  @Stop -> Coil(Run)'), { line: 2, column: 3, name: 'SyntaxError' });
  for (const [expr, message] of [
    ['(Start | Run -> Coil(Lamp)', /Expected "\)"/],
    ['Start -> Coil(12)', /writable symbol/],
    ['Start -> [TON(Inst, PT:=T#1s)]', /Expected Coil/],
    ['TON(Inst, ET=>Elapsed)', /Missing IEC pin PT/],
    ['TON(Inst, PT:=T#5z)', /Invalid TIME literal/],
    ['TON(Inst, PT:=5)', /Expected Time/],
    ['CTU(Inst, R:=Reset, PV:=1.2)', /integer literal/],
    ['CTU(Inst, R:=Reset, PV:=32768)', /out of range for Int/],
    ['CallFC(Func, Pin:=Unresolved)', /Specify the datatype/],
    ['CallFB(MyFb, Inst1, EN=>Wrong)', /Use EN/],
    ['CallFC(Func, X:Int:=1, x:Int:=2)', /Duplicate parameter/]
  ]) assert.throws(() => parseRungExpression(expr), message);
  assert.throws(() => expandLadBlockSugar(block([{ rung: [], rungText: '-> Coil(Run)' }])), /both rung and rungText/);
  assert.throws(() => expandLadBlockSugar(block([{ rungText: 'Start -> Coil(Run)' }, { rungText: 'A & )' }])),
    /Network 2: Line 1, column 5/);
});

test('compiles every complete JSON program from the rung text guide', () => {
  const guide = readFileSync(new URL('../docs/V16_LAD_SUGAR_GUIDE.md', import.meta.url), 'utf8');
  const programs = [...guide.matchAll(/\x60{3}json\r?\n([\s\S]+?)\r?\n\x60{3}/g)].map((match) => JSON.parse(match[1]));
  assert.ok(programs.length >= 2 && programs.length <= 3);
  for (const program of programs) {
    assert.ok(program.networks.length >= 3 && program.networks.length <= 8);
    compile(program);
  }
});
