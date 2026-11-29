import { validateClassicHmiSpec } from './classicHmiSpec.js';

export const V16_CLASSIC_HMI_PROFILE = Object.freeze({
  engineeringVersion: 'V16',
  namespaces: Object.freeze({}),
  objects: Object.freeze({
    tagTable: 'Hmi.Tag.TagTable',
    tag: 'Hmi.Tag.Tag',
    screen: 'Hmi.Screen.Screen',
    screenLayer: 'Hmi.Screen.ScreenLayer',
    button: 'Hmi.Screen.Button',
    ioField: 'Hmi.Screen.IOField',
    textField: 'Hmi.Screen.TextField',
    statusIndicator: 'Hmi.Screen.Rectangle',
    property: 'Hmi.Screen.Property',
    tagDynamic: 'Hmi.Dynamic.TagConnectionDynamic',
    animationValueMapping: 'Hmi.Dynamic.ValueMapping',
    event: 'Hmi.Event.Event',
    eventHandler: 'Hmi.Event.FunctionListEventHandler',
    functionEntry: 'Hmi.Event.FunctionListEntry',
    functionParameter: 'Hmi.Event.FunctionListEntryParameter'
  }),
  defaults: Object.freeze({
    acquisitionCycle: '1 s',
    screenBackground: '242, 246, 250',
    controlBackground: '255, 255, 255',
    borderColor: '148, 163, 184',
    foregroundColor: '30, 41, 59',
    fontFamily: 'Arial',
    tagTableExportSetting: 'None',
    screenExportSetting: 'WithDefaults',
    ioFieldFormatField: 'Format'
  }),
  ioFieldModes: Object.freeze({ output: 'Output', input_output: 'InOutput' }),
  actionFunctions: Object.freeze({
    SetBit: 'SetBit', ResetBit: 'ResetBit', InvertBit: 'InvertBit', ActivateScreen: 'ActivateScreen'
  })
});

function escapeXml(value) {
  return String(value).replace(/[<>&"'\r\n\t]/g, (character) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
    '\r': '&#13;', '\n': '&#10;', '\t': '&#9;'
  })[character]);
}

function tag(name, attributes = {}, content = '') {
  const attrs = Object.entries(attributes).filter(([, value]) => value != null)
    .map(([key, value]) => ' ' + key + '="' + escapeXml(value) + '"').join('');
  return content === '' ? '<' + name + attrs + ' />'
    : '<' + name + attrs + '>' + content + '</' + name + '>';
}

const value = (name, item) => tag(name, {}, escapeXml(item));
const idAllocator = (start = 1) => {
  let id = start;
  return () => String(id++);
};
const link = (name, target) => tag(name, { TargetID: '@OpenLink' }, value('Name', target));

function color(values, fallback) {
  return (values ?? fallback).join(', ');
}

function validate(spec, expectedKind) {
  const result = validateClassicHmiSpec(spec);
  if (!result.valid) {
    throw new TypeError('Invalid classic HMI specification: ' +
      result.errors.map(({ path, message }) => path + ' ' + message).join('; '));
  }
  if (spec.kind !== expectedKind) throw new TypeError('Expected a ' + expectedKind + ' specification');
}

function profileWith(overrides = {}) {
  return {
    ...V16_CLASSIC_HMI_PROFILE,
    ...overrides,
    namespaces: { ...V16_CLASSIC_HMI_PROFILE.namespaces, ...overrides.namespaces },
    objects: { ...V16_CLASSIC_HMI_PROFILE.objects, ...overrides.objects },
    defaults: { ...V16_CLASSIC_HMI_PROFILE.defaults, ...overrides.defaults },
    ioFieldModes: { ...V16_CLASSIC_HMI_PROFILE.ioFieldModes, ...overrides.ioFieldModes },
    actionFunctions: { ...V16_CLASSIC_HMI_PROFILE.actionFunctions, ...overrides.actionFunctions }
  };
}

/** Build a deterministic classic HMI tag table SimaticML document. */
export function buildClassicHmiTagTableXml(spec, { profile = {} } = {}) {
  validate(spec, 'tagTable');
  const configuration = profileWith(profile);
  const nextId = idAllocator();
  const tags = spec.tags.map((tagSpec) => {
    const linked = Boolean(tagSpec.plcTag);
    const connectionName = tagSpec.connectionName ?? spec.connectionName ?? '';
    const acquisitionCycle = tagSpec.acquisitionCycle ?? configuration.defaults.acquisitionCycle;
    const attributes = value('Length', tagSpec.length ?? (
      /^(?:W?String|W?Char)$/i.test(tagSpec.dataType) ? 80 : 0
    )) + value('Name', tagSpec.name) +
      (linked ? value('AcquisitionTriggerMode', 'Visible') +
        value('AddressAccessMode', 'Symbolic') + value('LogicalAddress', '') : '');
    const links = [link('DataType', tagSpec.dataType), link('HmiDataType', tagSpec.dataType)];
    if (linked) {
      links.unshift(
        link('Connection', connectionName),
        link('ControllerTag', tagSpec.plcTag),
        link('AcquisitionCycle', acquisitionCycle)
      );
    }
    return tag(configuration.objects.tag, { ID: nextId(), CompositionName: 'Tags' },
      tag('AttributeList', {}, attributes) + tag('LinkList', {}, links.join('')));
  }).join('');
  const table = tag(configuration.objects.tagTable, { ID: '0' },
    tag('AttributeList', {}, value('Name', spec.name)) + tag('ObjectList', {}, tags));
  const documentInfo = tag('DocumentInfo', {},
    value('Created', '2000-01-01T00:00:00.0000000Z') +
    value('ExportSetting', configuration.defaults.tagTableExportSetting) + tag('InstalledProducts'));
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    tag('Document', configuration.namespaces, tag('Engineering', { version: configuration.engineeringVersion }) +
      documentInfo + table) + '\n';
}

function quoteTagName(name) {
  return '"' + String(name).replaceAll('"', '') + '"';
}

function multilingual(nextId, compositionName, text) {
  const item = tag('MultilingualTextItem', { ID: nextId(), CompositionName: 'Items' },
    tag('AttributeList', {}, value('Culture', 'zh-CN') + tag('Text', {},
      tag('body', {}, tag('p', {}, escapeXml(text))))));
  return tag('MultilingualText', { ID: nextId(), CompositionName: compositionName },
    tag('ObjectList', {}, item));
}

function font(nextId, configuration, fontSize = 14) {
  return tag('Hmi.Globalization.MultiLingualFont', { ID: nextId(), CompositionName: 'Font' },
    tag('ObjectList', {},
      tag('Hmi.Globalization.FontItem', { ID: nextId(), CompositionName: 'Items' },
        tag('AttributeList', {},
          value('Culture', 'zh-CN') + value('FontFamily', configuration.defaults.fontFamily) +
          value('FontSize', fontSize) + value('FontStyle', 'Regular')))));
}

function tagProperty(nextId, configuration, propertyName, tagName) {
  const dynamic = tag(configuration.objects.tagDynamic, { ID: nextId(), CompositionName: 'Dynamic' },
    tag('AttributeList', {}, value('Indirect', false)) +
      tag('LinkList', {}, link('Tag', quoteTagName(tagName))));
  return tag(configuration.objects.property, { ID: nextId(), CompositionName: 'Properties' },
    tag('AttributeList', {}, value('Name', propertyName)) + tag('ObjectList', {}, dynamic));
}

function animationProperty(nextId, configuration, animation) {
  const propertyName = animation.type === 'backgroundColor' ? 'BackColor' : 'Visible';
  const dynamic = tag(configuration.objects.tagDynamic, { ID: nextId(), CompositionName: 'Dynamic' },
    tag('AttributeList', {},
      value('Indirect', false) + value('ProcessValue', animation.value)) +
      tag(configuration.objects.animationValueMapping, { ID: nextId(), CompositionName: 'ValueMapping' },
        animation.type === 'backgroundColor'
          ? value('State', animation.value) + value('Color', color(animation.color, [0, 180, 80]))
          : value('State', animation.value) + value('Visible', animation.visible)) +
      tag('LinkList', {}, link('Tag', quoteTagName(animation.tag))));
  return tag(configuration.objects.property, { ID: nextId(), CompositionName: 'Properties' },
    tag('AttributeList', {}, value('Name', propertyName)) + tag('ObjectList', {}, dynamic));
}

function actionXml(nextId, configuration, action) {
  const functionName = configuration.actionFunctions[action.type];
  const parameterName = action.type === 'ActivateScreen' ? 'Screen' : 'Tag';
  const target = action.type === 'ActivateScreen' ? action.screen : quoteTagName(action.tag);
  const parameter = tag(configuration.objects.functionParameter,
    { ID: nextId(), CompositionName: 'Parameters' },
    tag('AttributeList', {}, value('Name', parameterName)) +
      tag('LinkList', {}, link('Value', target)));
  const entry = tag(configuration.objects.functionEntry,
    { ID: nextId(), CompositionName: 'FunctionListEntries' },
    tag('AttributeList', {}, value('Name', functionName) + value('Type', 'SystemFunction')) +
      tag('ObjectList', {}, parameter));
  const handler = tag(configuration.objects.eventHandler,
    { ID: nextId(), CompositionName: 'EventHandler' }, tag('ObjectList', {}, entry));
  return tag(configuration.objects.event, { ID: nextId(), CompositionName: 'Events' },
    tag('AttributeList', {}, value('Name', action.event)) + tag('ObjectList', {}, handler));
}

function controlXml(nextId, configuration, control) {
  let objectType;
  if (control.type === 'button') objectType = configuration.objects.button;
  else if (control.type === 'ioField') objectType = configuration.objects.ioField;
  else if (control.type === 'textField') objectType = configuration.objects.textField;
  else objectType = configuration.objects.statusIndicator;

  const background = color(control.backgroundColor, [255, 255, 255]);
  const attributes = value('BackColor', background) +
    value('BorderColor', color(control.borderColor, [148, 163, 184])) +
    value('BorderWidth', control.borderWidth ?? 1) +
    value('Height', control.height) +
    value('Left', control.left) +
    value('ObjectName', control.name) +
    value('Top', control.top) +
    value('Width', control.width);
  let children = [];
  if (control.type !== 'statusIndicator') {
    children.push(font(nextId, configuration, control.fontSize ?? 14));
  }
  if (control.type === 'textField') children.push(multilingual(nextId, 'Text', control.text));
  if (control.type === 'button') {
    children.push(multilingual(nextId, 'TextOff', control.text));
    children.push(multilingual(nextId, 'TextOn', control.text));
    for (const action of control.actions ?? []) children.push(actionXml(nextId, configuration, action));
  }
  if (control.type === 'ioField') {
    children.push(tagProperty(nextId, configuration, 'ProcessValue', control.tag));
  }
  if (control.type === 'statusIndicator') {
    children.push(animationProperty(nextId, configuration, control.animation));
  }
  const extraAttributes = control.type === 'ioField'
    ? value('Mode', configuration.ioFieldModes[control.mode]) +
      value(configuration.defaults.ioFieldFormatField, control.format ?? 'decimal') +
      value('Enabled', control.enabled ?? true) +
      value('ForeColor', color(control.foreColor, [30, 41, 59])) +
      value('TabIndex', control.tabIndex ?? 0) + value('Visible', true)
    : control.type === 'button'
      ? value('Enabled', control.enabled ?? true) +
        value('ForeColor', color(control.foreColor, [30, 41, 59])) +
        value('TabIndex', control.tabIndex ?? 0) + value('Visible', true)
      : control.type === 'textField' ? value('ForeColor', color(control.foreColor, [30, 41, 59])) : '';
  return tag(objectType, { ID: nextId(), CompositionName: 'ScreenItems' },
    tag('AttributeList', {}, attributes + extraAttributes) +
      tag('ObjectList', {}, children.join('')));
}

/** Build a deterministic classic HMI screen document. Reference catalogs are supplied by the caller. */
export function buildClassicHmiScreenXml(screenSpec, { profile = {} } = {}) {
  validate(screenSpec, 'screen');
  const configuration = profileWith(profile);
  const nextId = idAllocator();
  const controls = screenSpec.controls.map((control) => controlXml(nextId, configuration, control)).join('');
  const layer = tag(configuration.objects.screenLayer, { ID: nextId(), CompositionName: 'Layers' },
    tag('AttributeList', {},
      value('Index', 0) + value('Name', '') + value('VisibleES', true)) +
      tag('ObjectList', {}, controls));
  const multilingualTitle = multilingual(nextId, 'Title', screenSpec.name);
  const screen = tag(configuration.objects.screen, { ID: '0' },
    tag('AttributeList', {},
      value('ActiveLayer', 0) +
      value('BackColor', color(screenSpec.backgroundColor, [242, 246, 250])) +
      value('GridColor', '0, 0, 0') +
      value('Height', screenSpec.height) +
      value('Name', screenSpec.name) +
      value('Number', screenSpec.number ?? 1) +
      value('Visible', true) +
      value('Width', screenSpec.width)) +
      tag('ObjectList', {}, multilingualTitle + layer));
  const documentInfo = tag('DocumentInfo', {},
    value('Created', '2000-01-01T00:00:00.0000000Z') +
    value('ExportSetting', configuration.defaults.screenExportSetting) + tag('InstalledProducts'));
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    tag('Document', configuration.namespaces, tag('Engineering', { version: configuration.engineeringVersion }) +
      documentInfo + screen) + '\n';
}
