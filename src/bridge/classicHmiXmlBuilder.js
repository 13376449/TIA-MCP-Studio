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
    visibilityAnimation: 'Hmi.Dynamic.VisibilityAnimation',
    appearanceAnimation: 'Hmi.Dynamic.RangeAppearanceAnimation',
    animationTrigger: 'Hmi.Dynamic.TagElementTrigger',
    appearanceRange: 'Hmi.Dynamic.Range',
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
    tagTableExportSetting: 'WithDefaults',
    screenExportSetting: 'WithDefaults',
    ioFieldFormatField: 'DataFormat',
    ioFieldDataFormat: 'Decimal',
    ioFieldFormatPattern: 's99999'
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
const attributes = (fields) => tag('AttributeList', {}, Object.entries(fields)
  .filter(([, item]) => item !== undefined).map(([name, item]) => value(name, item)).join(''));
const objects = (content) => tag('ObjectList', {}, content);
const links = (content) => tag('LinkList', {}, content);
const idAllocator = (start = 1) => {
  let id = start;
  return () => (id++).toString(16).toUpperCase();
};
const link = (name, target) => tag(name, { TargetID: '@OpenLink' }, value('Name', target));
const defaultTagLengths = {
  Bool: 1, Byte: 1, SInt: 1, USInt: 1, Char: 1,
  Int: 2, UInt: 2, Word: 2, WChar: 2, Date: 2,
  DInt: 4, UDInt: 4, DWord: 4, Real: 4, Time: 4, Time_Of_Day: 4,
  LInt: 8, ULInt: 8, LWord: 8, LReal: 8, DateTime: 8, String: 80, WString: 80
};

function color(values, fallback) {
  return values ? values.join(', ') : fallback;
}

function validate(spec, expectedKind) {
  const result = validateClassicHmiSpec(spec);
  if (!result.valid) {
    throw new TypeError('Invalid classic HMI specification: ' +
      result.errors.map(({ path, message }) => path + ' ' + message).join('; '));
  }
  if (spec.kind !== expectedKind) throw new TypeError('Expected a ' + expectedKind + ' specification');
}

function documentXml(configuration, exportSetting, root) {
  const documentInfo = tag('DocumentInfo', {},
    value('Created', '2000-01-01T00:00:00.0000000Z') +
    value('ExportSetting', exportSetting) + tag('InstalledProducts'));
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    tag('Document', configuration.namespaces, tag('Engineering', { version: configuration.engineeringVersion }) +
      documentInfo + root) + '\n';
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
    const id = nextId();
    if (tagSpec.plcTag) {
      return tag(configuration.objects.tag, { ID: id, CompositionName: 'Tags' },
        attributes({ Length: tagSpec.length, Name: tagSpec.name }) + links(
          link('AcquisitionCycle', tagSpec.acquisitionCycle ?? configuration.defaults.acquisitionCycle) +
          link('Connection', tagSpec.connectionName ?? spec.connectionName) +
          link('ControllerTag', tagSpec.plcTag) +
          (tagSpec.hmiDataType ? link('HmiDataType', tagSpec.hmiDataType) : '')));
    }
    const fields = {
      AcquisitionTriggerMode: 'Visible', AddressAccessMode: 'Symbolic', Coding: 'Binary', ConfirmationType: 'None',
      GmpRelevant: false, JobNumber: 0, Length: tagSpec.length ?? defaultTagLengths[tagSpec.dataType],
      LinearScaling: false, LogicalAddress: '', MandatoryCommenting: false, Name: tagSpec.name,
      Persistency: false, QualityCode: false, ScalingHmiHigh: 100, ScalingHmiLow: 0,
      ScalingPlcHigh: 10, ScalingPlcLow: 0, StartValue: '', SubstituteValue: '', SubstituteValueUsage: 'None',
      Synchronization: false, UpdateMode: 'ProjectWide', UseMultiplexing: false
    };
    const hmiType = tagSpec.hmiDataType ?? (tagSpec.dataType === 'Bool' ? 'Int' : tagSpec.dataType);
    const labelCompositions = ['Comment', 'DisplayName', 'TagValue'];
    return tag(configuration.objects.tag, { ID: id, CompositionName: 'Tags' }, attributes(fields) +
      links(link('DataType', tagSpec.dataType) + link('HmiDataType', hmiType)) +
      objects(labelCompositions.map((name) => multilingual(nextId, name)).join('')));
  }).join('');
  const table = tag(configuration.objects.tagTable, { ID: '0' },
    attributes({ Name: spec.name }) + objects(tags));
  return documentXml(configuration, configuration.defaults.tagTableExportSetting, table);
}

function multilingual(nextId, compositionName, text) {
  const id = nextId();
  const richText = text === undefined ? '' : tag('body', {}, tag('p', {}, escapeXml(text)));
  const item = tag('MultilingualTextItem', { ID: nextId(), CompositionName: 'Items' },
    tag('AttributeList', {}, value('Culture', 'zh-CN') + tag('Text', {}, richText)));
  return tag('MultilingualText', { ID: id, CompositionName: compositionName }, objects(item));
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
      links(link('Tag', tagName)));
  return tag(configuration.objects.property, { ID: nextId(), CompositionName: 'Properties' },
    tag('AttributeList', {}, value('Name', propertyName)) + tag('ObjectList', {}, dynamic));
}

function animationXml(nextId, configuration, animation, resolveTag) {
  const id = nextId();
  const visibility = animation.type === 'visibility';
  const trigger = tag(configuration.objects.animationTrigger,
    { ID: nextId(), CompositionName: visibility ? 'VisibilityTag' : 'RangeTag' },
    links(link('Tag', resolveTag(animation.tag))));
  if (visibility) {
    return tag(configuration.objects.visibilityAnimation, { ID: id, CompositionName: 'Animations' }, attributes({
      Name: 'VisibilityAnimation', RangeEnd: Number(animation.endValue ?? animation.value),
      RangeStart: Number(animation.value), Visible: animation.visible
    }) + objects(trigger));
  }
  const ranges = animation.ranges ?? [{ lower: animation.value, upper: animation.value, color: animation.color }];
  const serializedRanges = ranges.map((range) => tag(configuration.objects.appearanceRange,
    { ID: nextId(), CompositionName: 'RangeValues' }, attributes({
      BackColor: color(range.color), FlashingType: 'No', ForeColor: color(range.foreColor, '255, 255, 255'),
      LowerLimit: Number(range.lower), UpperLimit: Number(range.upper)
    }))).join('');
  return tag(configuration.objects.appearanceAnimation, { ID: id, CompositionName: 'Animations' },
    attributes({ Name: 'RangeAppearanceAnimation' }) + objects(trigger + serializedRanges));
}

function eventXml(nextId, configuration, event, actions, resolveTag, resolveScreen) {
  const id = nextId();
  const handlerId = nextId();
  const entries = actions.map((action) => {
    const entryId = nextId();
    const navigation = action.type === 'ActivateScreen';
    const parameter = tag(configuration.objects.functionParameter, { ID: nextId(), CompositionName: 'Parameters' },
      attributes({ Name: navigation ? 'Screen name' : 'Tag' }) + links(link('Value',
        navigation ? resolveScreen(action.screen) : resolveTag(action.tag))));
    const objectNumber = navigation ? tag(configuration.objects.functionParameter,
      { ID: nextId(), CompositionName: 'Parameters' }, tag('AttributeList', {}, value('Name', 'Object number') +
        tag('Value', { Type: 'System.Int32' }, action.objectNumber ?? 0))) : '';
    return tag(configuration.objects.functionEntry, { ID: entryId, CompositionName: 'FunctionListEntries' },
      attributes({ Name: configuration.actionFunctions[action.type], Type: 'SystemFunction' }) +
      objects(parameter + objectNumber));
  }).join('');
  const handler = tag(configuration.objects.eventHandler, { ID: handlerId, CompositionName: 'EventHandler' }, objects(entries));
  return tag(configuration.objects.event, { ID: id, CompositionName: 'Events' }, attributes({ Name: event }) + objects(handler));
}

function controlXml(nextId, configuration, control, resolveTag, resolveScreen) {
  const id = nextId();
  const fields = {
    BackColor: color(control.backgroundColor, configuration.defaults.controlBackground),
    BorderColor: color(control.borderColor, configuration.defaults.borderColor),
    BorderWidth: control.borderWidth ?? 1, Height: control.height, Left: control.left,
    ObjectName: control.name, Top: control.top, Width: control.width
  };
  const animations = [...(control.animation ? [control.animation] : []), ...(control.animations ?? [])];
  const children = animations.map((animation) => animationXml(nextId, configuration, animation, resolveTag));
  if (control.type === 'button') {
    const groups = new Map();
    for (const action of control.actions ?? []) {
      if (!groups.has(action.event)) groups.set(action.event, []);
      groups.get(action.event).push(action);
    }
    for (const [event, actions] of groups) {
      children.push(eventXml(nextId, configuration, event, actions, resolveTag, resolveScreen));
    }
    fields.Mode = 'Text';
  }
  if (control.type !== 'statusIndicator') {
    fields.ForeColor = color(control.foreColor, configuration.defaults.foregroundColor);
    children.push(font(nextId, configuration, control.fontSize));
  }
  if (control.type === 'ioField' || control.type === 'button') {
    fields.Enabled = control.enabled ?? true;
    fields.TabIndex = control.tabIndex ?? 0;
    children.push(multilingual(nextId, 'HelpText'));
  }
  if (control.type === 'ioField') {
    fields.Mode = configuration.ioFieldModes[control.mode];
    fields[configuration.defaults.ioFieldFormatField] = control.dataFormat ?? configuration.defaults.ioFieldDataFormat;
    const legacyPattern = control.format?.toLowerCase() === 'decimal' ? undefined : control.format;
    fields.FormatPattern = control.formatPattern ?? legacyPattern ?? configuration.defaults.ioFieldFormatPattern;
    fields.FieldLength = control.fieldLength ?? 10;
    children.push(tagProperty(nextId, configuration, 'ProcessValue', resolveTag(control.tag)));
  } else if (control.type === 'textField') {
    fields.TabIndex = control.tabIndex ?? -1;
    children.push(multilingual(nextId, 'Text', control.text));
  } else if (control.type === 'button') {
    children.push(multilingual(nextId, 'TextOff', control.text));
    children.push(multilingual(nextId, 'TextOn', control.textOn ?? control.text));
  }
  const style = control.styleItem ? links(link('StyleItem', control.styleItem)) : '';
  return tag(configuration.objects[control.type], { ID: id, CompositionName: 'ScreenItems' },
    attributes(fields) + style + objects(children.join('')));
}

/** Build a deterministic classic HMI screen document. Reference catalogs are supplied by the caller. */
export function buildClassicHmiScreenXml(screenSpec, { profile = {} } = {}) {
  validate(screenSpec, 'screen');
  const configuration = profileWith(profile);
  const nextId = idAllocator();
  const tagNames = new Map((screenSpec.tagReferences ?? []).map(({ name }) => [name.toUpperCase(), name]));
  const screenNames = new Map([...(screenSpec.screenReferences ?? []), screenSpec.name]
    .map((name) => [name.toUpperCase(), name]));
  const resolveTag = (name) => tagNames.get(name.toUpperCase());
  const resolveScreen = (name) => screenNames.get(name.toUpperCase());
  const helpText = multilingual(nextId, 'HelpText');
  const layerId = nextId();
  const controls = screenSpec.controls.map((control) =>
    controlXml(nextId, configuration, control, resolveTag, resolveScreen)).join('');
  const layer = tag(configuration.objects.screenLayer, { ID: layerId, CompositionName: 'Layers' },
    attributes({ Index: 0, Name: '', VisibleES: true }) + objects(controls));
  const screen = tag(configuration.objects.screen, { ID: '0' },
    attributes({ ActiveLayer: 0, BackColor: color(screenSpec.backgroundColor, configuration.defaults.screenBackground),
      GridColor: '0, 0, 0', Height: screenSpec.height, Name: screenSpec.name, Number: screenSpec.number ?? 1,
      Visible: true, Width: screenSpec.width }) + objects(helpText + layer));
  return documentXml(configuration, configuration.defaults.screenExportSetting, screen);
}
