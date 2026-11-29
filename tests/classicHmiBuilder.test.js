import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  assert.match(xml, /<ControllerTag TargetID="@OpenLink"><Name>&quot;DB1&quot;\.RunRequest<\/Name><\/ControllerTag>/);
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
  assert.match(xml, /<DataFormat>Decimal<\/DataFormat><FormatPattern>s99999<\/FormatPattern>/);
  assert.match(xml, /<Name>ProcessValue<\/Name>/);
  assert.match(xml, /<Tag TargetID="@OpenLink"><Name>TankLevel<\/Name><\/Tag>/);
  assert.match(xml, /<p>Start &lt;line&gt; &amp; check<\/p>/);
  assert.match(xml, /CompositionName="TextOff"/);
  assert.match(xml, /CompositionName="TextOn"/);
  assert.match(xml, /<Name>RangeAppearanceAnimation<\/Name>/);
  assert.match(xml, /<Name>HealthyBit<\/Name>/);
  assert.match(xml, /<BackColor>0, 180, 80<\/BackColor>/);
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
  assert.match(xml, /<Name>Screen name<\/Name>/);
  assert.match(xml, /<Name>Object number<\/Name><Value Type="System.Int32">0<\/Value>/);
  assert.match(xml, /<Value TargetID="@OpenLink"><Name>RunRequest<\/Name><\/Value>/);
  const click = xml.match(/<Hmi\.Event\.Event[^>]+><AttributeList><Name>Click<\/Name>.*?<\/Hmi\.Event\.Event>/g);
  assert.equal(click.length, 1);
  assert.match(click[0], /<Name>SetBit<\/Name>.*<Name>ActivateScreen<\/Name>/);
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
    assert.match(xml, /<Hmi\.Dynamic\.TagElementTrigger /);
    assert.match(xml, /CompositionName="Animations"/);
  }
  const xml = buildClassicHmiScreenXml({
    ...screenSpec([{ name: 'Indicator', type: 'statusIndicator',
      left: 0, top: 0, width: 20, height: 20,
      animation: { type: 'visibility', tag: 'StateCode', value: 1, visible: false } }]),
    tagReferences: [{ name: 'StateCode', dataType: 'Int' }]
  });
  assert.match(xml, /<RangeEnd>1<\/RangeEnd><RangeStart>1<\/RangeStart><Visible>false<\/Visible>/);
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
    [screenSpec([{ ...controls[0], animations: [{ type: 'appearance', tag: 'HealthyBit',
      ranges: [{ lower: true, upper: false, color: [0, 0, 0] }] }] }]), 'Range lower bound'],
    [screenSpec([{ ...controls[1], actions: [{ type: 'ActivateScreen', event: 'Press', screen: 'Detail',
      objectNumber: 2147483648 }] }]), 'Integer out of range'],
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

const fixture = (name) => readFileSync(new URL('../docs/fixtures/v16-hmi/' + name + '.xml', import.meta.url), 'utf8');
const withoutExportMetadata = (xml) => xml.trim().replace(/>\s+</g, '><')
  .replace(/<Created>[^<]*<\/Created>/, '').replace(/<InstalledProducts\b[^>]*?(?:\/>|>.*?<\/InstalledProducts>)/, '')
  .replace(/ ID="[0-9A-F]+"/g, '').replace(/\s*\/>/g, ' />');

test('matches the native V16 internal tag table, including type links and lengths', () => {
  const xml = buildClassicHmiTagTableXml({ kind: 'tagTable', name: 'GoldenPanelTags', tags: [
    { name: 'GoldenValue', dataType: 'Int' }, { name: 'GoldenFlag', dataType: 'Bool' }
  ] });
  assert.deepEqual(withoutExportMetadata(xml), withoutExportMetadata(fixture('Golden_HMI_Tags')));
});

test('matches native V16 screen text, bindings, events and both animation structures', () => {
  const layout = { backgroundColor: [128, 128, 128], borderColor: [0, 0, 0], foreColor: [0, 0, 0],
    height: 40, fontSize: 16 };
  const button = { ...layout, type: 'button', width: 140, top: 140, textOn: 'Text', styleItem: '按钮' };
  const spec = {
    kind: 'screen', name: 'GoldenPanel', width: 800, height: 480, number: 2, backgroundColor: [192, 192, 192],
    tagReferences: [{ name: 'GoldenValue', dataType: 'Int' }, { name: 'GoldenFlag', dataType: 'Bool' }],
    screenReferences: ['画面_1'],
    controls: [
      { ...layout, type: 'ioField', name: 'ValueField', mode: 'input_output', tag: 'goldenvalue',
        left: 20, top: 80, width: 130, tabIndex: 1, styleItem: 'I/O 域', animations: [
          { type: 'visibility', tag: 'GoldenFlag', value: true, visible: true },
          { type: 'appearance', tag: 'GoldenValue', ranges: [
            { lower: 0, upper: 9, color: [0, 128, 0] },
            { lower: 10, upper: 100, color: [192, 32, 0] }
          ] }
        ] },
      { ...layout, type: 'textField', name: 'TitleLabel', text: 'Classic HMI sample',
        left: 20, top: 20, width: 240, styleItem: '文本域' },
      { ...button, name: 'SetFlag', text: 'Set flag', left: 20, tabIndex: 2,
        actions: [{ type: 'SetBit', event: 'Press', tag: 'GoldenFlag' }] },
      { ...button, name: 'Navigate', text: 'Go to start', left: 185, tabIndex: 3,
        actions: [{ type: 'ActivateScreen', event: 'Press', screen: '画面_1', objectNumber: 0 }] }
    ]
  };
  const xml = buildClassicHmiScreenXml(spec, { profile: { defaults: { fontFamily: '宋体' } } });
  const ids = [...xml.matchAll(/ ID="([0-9A-F]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('A'));
  const expected = withoutExportMetadata(fixture('Golden_HMI_Screen'));
  const actual = withoutExportMetadata(xml);
  const controlsPattern = /<Hmi\.Screen\.(IOField|TextField|Button)\b.*?<\/Hmi\.Screen\.\1>/g;
  const actualControls = [...actual.matchAll(controlsPattern)];
  const expectedControls = [...expected.matchAll(controlsPattern)];
  assert.equal(actual.replace(controlsPattern, ''), expected.replace(controlsPattern, ''));
  assert.deepEqual(actualControls.map(([, type]) => type), expectedControls.map(([, type]) => type));
  for (const [index, [control]] of actualControls.entries()) {
    const nativeControl = expectedControls[index][0];
    const attributesPattern = /<AttributeList>(.*?)<\/AttributeList>/;
    assert.equal(control.replace(attributesPattern, ''), nativeControl.replace(attributesPattern, ''));
    // The native export includes additional appearance defaults. Compare all fields the DSL writes.
    const fields = (item) => [...item.match(attributesPattern)[1].matchAll(/<(\w+)(?: \/>|>[^<]*<\/\1>)/g)];
    const nativeFields = new Map(fields(nativeControl).map(([element, key]) => [key, element]));
    for (const [element, key] of fields(control)) assert.equal(element, nativeFields.get(key), key);
  }
});
