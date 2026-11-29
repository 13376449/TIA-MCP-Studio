import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSIC_HMI_SCHEMA, validateClassicHmiSpec } from '../src/bridge/classicHmiSpec.js';
import {
  buildClassicHmiScreenXml,
  buildClassicHmiTagTableXml,
  V16_CLASSIC_HMI_PROFILE
} from '../src/bridge/classicHmiXmlBuilder.js';

const controls = [
  { name: 'Level', type: 'ioField', mode: 'output', tag: 'TankLevel',
    left: 10, top: 12, width: 120, height: 32, format: 'decimal' },
  { name: 'Start', type: 'button', text: 'Start <line> & check',
    left: 10, top: 55, width: 100, height: 36, actions: [
      { type: 'SetBit', event: 'Click', tag: 'RunRequest' },
      { type: 'ResetBit', event: 'Release', tag: 'RunRequest' },
      { type: 'InvertBit', event: 'Press', tag: 'RunRequest' },
      { type: 'ActivateScreen', event: 'Click', screen: 'Detail' }
    ] },
  { name: 'Title', type: 'textField', text: 'Tank A < 2 & ready',
    left: 140, top: 12, width: 180, height: 30 },
  { name: 'Healthy', type: 'statusIndicator', left: 140, top: 55, width: 24, height: 24,
    animation: { type: 'backgroundColor', tag: 'HealthyBit', value: true, color: [0, 180, 80] } }
];

function screenSpec(items = controls) {
  return {
    kind: 'screen', name: 'Overview', number: 4, width: 640, height: 480,
    tagReferences: [
      { name: 'TankLevel', dataType: 'Real' },
      { name: 'RunRequest', dataType: 'Bool' },
      { name: 'HealthyBit', dataType: 'Bool' }
    ],
    screenReferences: ['Detail'],
    controls: items
  };
}

test('schema describes standalone tag tables, screens, controls, actions and animations', () => {
  assert.equal(CLASSIC_HMI_SCHEMA.$defs.control.oneOf.length, 4);
  assert.equal(CLASSIC_HMI_SCHEMA.$defs.action.oneOf.length, 4);
  assert.deepEqual(validateClassicHmiSpec({
    kind: 'tagTable', name: 'PLC tags', connectionName: 'PLC_1', tags: [
      { name: 'Start', dataType: 'Bool', plcTag: '"DB1".Start',
        acquisitionCycle: '250 ms' }
    ]
  }), { valid: true, errors: [] });
});

test('builds a deterministic symbolic HMI variable table with connection and acquisition links', () => {
  const spec = {
    kind: 'tagTable', name: 'ProcessAlarms', connectionName: 'PLC_HMI',
    tags: [
      { name: 'RunRequest', dataType: 'Bool', plcTag: '"DB1".RunRequest',
        acquisitionCycle: '100 ms' },
      { name: 'Temperature', dataType: 'Real', plcTag: '"DB1".Temperature' },
      { name: 'RecipeName', dataType: 'WString', length: 128 }
    ]
  };
  const xml = buildClassicHmiTagTableXml(spec);
  assert.equal(xml, buildClassicHmiTagTableXml(structuredClone(spec)));
  assert.match(xml, /Engineering version="V16"/);
  assert.match(xml, /<Hmi\.Tag\.TagTable ID="0">/);
  assert.match(xml, /<Name>ProcessAlarms<\/Name>/);
  assert.match(xml, /<Name>PLC_HMI<\/Name>/);
  assert.match(xml, /<AcquisitionTriggerMode>Visible<\/AcquisitionTriggerMode>/);
  assert.match(xml, /<Name>100 ms<\/Name>/);
  assert.match(xml, /<Name>1 s<\/Name>/);
  assert.match(xml, /<Length>128<\/Length>/);
  assert.match(xml, /<HmiDataType/);
  assert.doesNotMatch(xml, /<!--/);
  assert.equal((xml.match(/<Hmi\.Tag\.Tag /g) ?? []).length, 3);
});

test('builds the four classic screen controls with mode and variable tag bindings', () => {
  const spec = screenSpec();
  const xml = buildClassicHmiScreenXml(spec);
  assert.equal(xml, buildClassicHmiScreenXml(structuredClone(spec)));
  for (const type of ['Button', 'IOField', 'TextField', 'Rectangle']) {
    assert.ok(xml.includes('<Hmi.Screen.' + type + ' '), type);
  }
  assert.match(xml, /<Mode>Output<\/Mode>/);
  assert.match(xml, /<Format>decimal<\/Format>/);
  assert.match(xml, /<Name>ProcessValue<\/Name>/);
  assert.match(xml, /<Name>&quot;TankLevel&quot;<\/Name>/);
  assert.match(xml, /<p>Start &lt;line&gt; &amp; check<\/p>/);
  assert.match(xml, /CompositionName="TextOff"/);
  assert.match(xml, /CompositionName="TextOn"/);
  assert.match(xml, /<Name>BackColor<\/Name>/);
  assert.match(xml, /<Name>&quot;HealthyBit&quot;<\/Name>/);
  assert.match(xml, /<Color>0, 180, 80<\/Color>/);
  assert.ok(xml.includes(V16_CLASSIC_HMI_PROFILE.objects.screenLayer));
  assert.doesNotMatch(xml, /<Hmi\.Screen\.TextField[^>]*>[\s\S]*?<Visible>/);
});

test('builds input/output fields and four common button action mappings', () => {
  const items = [
    { name: 'Setpoint', type: 'ioField', mode: 'input_output', tag: 'Target',
      left: 0, top: 0, width: 100, height: 30, format: 'decimal' },
    controls[1]
  ];
  const xml = buildClassicHmiScreenXml({
    ...screenSpec(items),
    tagReferences: [{ name: 'Target', dataType: 'Real' }, { name: 'RunRequest', dataType: 'Bool' }]
  });
  assert.match(xml, /<Mode>InOutput<\/Mode>/);
  for (const action of ['SetBit', 'ResetBit', 'InvertBit', 'ActivateScreen']) {
    assert.match(xml, new RegExp('<Name>' + action + '<\\/Name>'));
  }
  assert.match(xml, /<Name>Screen<\/Name>/);
  assert.match(xml, /<Name>&quot;RunRequest&quot;<\/Name>/);
});

test('supports boolean and integer color/visibility animation bindings', () => {
  for (const animation of [
    { type: 'backgroundColor', tag: 'Ready', value: false, color: [220, 40, 50] },
    { type: 'visibility', tag: 'StateCode', value: 1, visible: true }
  ]) {
    const spec = {
      ...screenSpec([{ name: 'Indicator', type: 'statusIndicator',
        left: 0, top: 0, width: 20, height: 20, animation }]),
      tagReferences: [{ name: 'Ready', dataType: 'Bool' }, { name: 'StateCode', dataType: 'Int' }]
    };
    const xml = buildClassicHmiScreenXml(spec);
    assert.match(xml, /<Hmi\.Dynamic\.TagConnectionDynamic /);
    assert.match(xml, /<Indirect>false<\/Indirect>/);
    assert.match(xml, /<Hmi\.Dynamic\.ValueMapping /);
  }
  const xml = buildClassicHmiScreenXml({
    ...screenSpec([{ name: 'Indicator', type: 'statusIndicator',
      left: 0, top: 0, width: 20, height: 20,
      animation: { type: 'visibility', tag: 'StateCode', value: 1, visible: false } }]),
    tagReferences: [{ name: 'StateCode', dataType: 'Int' }]
  });
  assert.match(xml, /<State>1<\/State><Visible>false<\/Visible>/);
});

test('allows profile calibration of HMI namespace, object, version and action mappings', () => {
  const xml = buildClassicHmiScreenXml(screenSpec([controls[1]]), {
    profile: {
      engineeringVersion: 'V16.1',
      namespaces: { 'xmlns:sample': 'urn:sample' },
      objects: { screen: 'Sample.Screen' },
      actionFunctions: { SetBit: 'SetBitInTag' }
    }
  });
  assert.match(xml, /<Document xmlns:sample="urn:sample">/);
  assert.match(xml, /<Engineering version="V16\.1"/);
  assert.match(xml, /<Sample\.Screen ID="0">/);
  assert.match(xml, /<Name>SetBitInTag<\/Name>/);
});

test('rejects missing, duplicate and mistyped HMI variables and invalid screens', () => {
  const cases = [
    [null, 'Unknown variant'],
    [{ kind: 'tagTable', name: 'Table', tags: [{ name: 'X', dataType: 'Bool' }, { name: 'x', dataType: 'Real' }] }, 'Duplicate'],
    [{ kind: 'tagTable', name: 'Table', tags: [{ name: 'X', dataType: 'Fake' }] }, 'Expected one of'],
    [{ kind: 'tagTable', name: 'Table', tags: [{ name: 'X', dataType: 'Bool', plcTag: 'DB.X' }] }, 'connection'],
    [{ kind: 'tagTable', name: 'Table', tags: [{ name: 'A', dataType: 'Bool' }, { name: 'A', dataType: 'Int' }] }, 'Duplicate'],
    [screenSpec([{ ...controls[0], left: 600 }]), 'outside the screen'],
    [screenSpec([{ ...controls[0], tag: 'Missing' }]), 'Unknown HMI tag'],
    [screenSpec([{ ...controls[1], actions: [{ type: 'ActivateScreen', event: 'Click', screen: 'Missing' }] }]), 'Unknown HMI screen'],
    [screenSpec([{ ...controls[1], actions: [{ type: 'SetBit', event: 'Click', tag: 'TankLevel' }] }]), 'needs a Bool tag'],
    [screenSpec([{ ...controls[3], animation: { type: 'backgroundColor', tag: 'HealthyBit', value: 1, color: [1, 2, 3] } }]), 'Boolean tag requires'],
    [screenSpec([{ ...controls[3], animation: { type: 'visibility', tag: 'TankLevel', value: 1, visible: true } }]), 'Integer tag requires'],
    [screenSpec([{ ...controls[0], name: 'Level' }, { ...controls[2], name: 'level' }]), 'Duplicate name']
  ];
  for (const [spec, message] of cases) {
    const result = validateClassicHmiSpec(spec);
    assert.equal(result.valid, false, message);
    assert.ok(result.errors.some((error) => error.message.includes(message)), JSON.stringify(result.errors));
    assert.throws(() => spec?.kind === 'tagTable'
      ? buildClassicHmiTagTableXml(spec) : buildClassicHmiScreenXml(spec), TypeError);
  }
  assert.equal(validateClassicHmiSpec({ ...screenSpec(), controls: [{ ...controls[0], width: 0 }] }).valid, false);
});
