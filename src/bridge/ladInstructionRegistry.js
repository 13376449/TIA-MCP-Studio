const ref = (name) => ({ $ref: '#/$defs/' + name });
const array = (items, minItems = 0) => ({ type: 'array', items, minItems });
const enumOf = (...values) => ({ enum: values });
const identifier = { type: 'string', pattern: '^[\\p{L}_][\\p{L}\\p{M}\\p{N}_]{0,124}$' };
const dataType = { type: 'string', pattern: '^[\\p{L}_][\\p{L}\\p{M}\\p{N}_.]*(?:\\[\\d+\\])?$' };
const comparisonType = enumOf(
  'Bool', 'Byte', 'Word', 'DWord', 'LWord', 'Char', 'WChar', 'String', 'WString',
  'SInt', 'USInt', 'Int', 'UInt', 'DInt', 'UDInt', 'LInt', 'ULInt', 'Real', 'LReal',
  'Time', 'LTime', 'Date', 'Time_Of_Day'
);
const arithmeticType = enumOf(
  'SInt', 'USInt', 'Int', 'UInt', 'DInt', 'UDInt', 'LInt', 'ULInt', 'Real', 'LReal'
);
const genericCounter = { SINT: 'SCOUNTER', USINT: 'USCOUNTER', INT: 'COUNTER',
  UINT: 'UCOUNTER', DINT: 'DCOUNTER', UDINT: 'UDCOUNTER' };

const input = (field, type, options) => ({ field, type, direction: 'input', ...options });
const output = (field, type, options) => ({ field, type, direction: 'output', ...options });
const template = (name, type, field, fallback) => ({ name, type, field, fallback });
const card = (field) => ({ ...template('Card', 'Cardinality', field), count: true });

const timerMembers = [['PT', 'Time'], ['ET', 'Time'], ['IN', 'Bool'], ['Q', 'Bool']];
const counterMembers = ['CU', 'CD', 'R', 'LD', 'QU', 'QD'].map((name) => [name, 'Bool'])
  .concat([['PV', 'Int'], ['CV', 'Int']]);
const timedPin = (node) => node.timeType ?? 'Time';
const counterPin = (node) => node.valueType ?? 'Int';

function timer(op) {
  return {
    category: 'timer', flow: 'box', version: '1.0', enter: 'IN', leave: 'Q',
    pins: [input('PT', timedPin), output('Q', 'Bool', { optional: true }), output('ET', timedPin, { optional: true })],
    fields: { instance: ref('instance'), timeType: enumOf('Time', 'LTime') },
    optionalFields: ['timeType'],
    instanceTypes: (node) => {
      const type = timedPin(node).toUpperCase();
      return [op + '_' + type, type === 'LTIME' ? 'IEC_LTIMER' : 'IEC_TIMER'];
    },
    templates: [template('time_type', 'Type', 'timeType', 'Time')],
    staticType: op + '_TIME', staticMembers: timerMembers, iec: true
  };
}

function counter(op, enter, leave, inputs, outputs) {
  const type = (pin) => ['PV', 'CV'].includes(pin) ? counterPin : 'Bool';
  return {
    category: 'counter', flow: 'box', version: '1.0', enter, leave,
    pins: [...inputs.map((pin) => input(pin, type(pin))),
      ...outputs.map((pin) => output(pin, type(pin), { optional: true }))],
    fields: { instance: ref('instance'), valueType: enumOf('SInt', 'USInt', 'Int', 'UInt', 'DInt', 'UDInt') },
    optionalFields: ['valueType'],
    instanceTypes: (node) => {
      const value = counterPin(node).toUpperCase();
      return [op + '_' + value, 'IEC_' + genericCounter[value]];
    },
    templates: [template('value_type', 'Type', 'valueType', 'Int')],
    staticType: op + '_INT', staticMembers: counterMembers, iec: true
  };
}

const fromDataType = (node) => node.dataType;
const call = (instance) => ({
  category: 'call', flow: 'box', kind: 'call', enter: 'en', leave: 'eno',
  fields: { name: identifier, ...(instance ? { instance: ref('instance') } : {}), parameters: array(ref('parameter')) },
  pins: [output('eno', 'Bool', { optional: true, open: false })],
  instanceTypes: (node) => [node.name.toUpperCase()]
});

const definitions = {
  Contact: { category: 'contact', pins: [input('operand', 'Bool')],
    fields: { negated: { type: 'boolean' } }, optionalFields: ['negated'] },
  Negated: { category: 'contact', part: 'Contact', negated: true, pins: [input('operand', 'Bool')] },
  ...Object.fromEntries(['Coil', 'SCoil', 'RCoil'].map((op) =>
    [op, { category: 'coil', flow: 'terminal', leave: null, pins: [output('operand', 'Bool', { accessFirst: true })] }])),
  ...Object.fromEntries(['PBox', 'NBox'].map((op) => [op, {
    category: 'edge', prefix: 'Contact', pins: [input('operand', 'Bool', { prefix: true }),
      output('bit', 'Bool', { accessFirst: true })]
  }])),
  O: { category: 'parallel', kind: 'parallel', enter: null, pins: [], fields: { branches: array(ref('series'), 2) },
    templates: [card('branches')] },
  ...Object.fromEntries(['TON', 'TOF', 'TP'].map((op) => [op, timer(op)])),
  CTU: counter('CTU', 'CU', 'Q', ['R', 'PV'], ['Q', 'CV']),
  CTD: counter('CTD', 'CD', 'Q', ['LD', 'PV'], ['Q', 'CV']),
  CTUD: counter('CTUD', 'CU', 'QU', ['CD', 'R', 'LD', 'PV'], ['QU', 'QD', 'CV']),
  ...Object.fromEntries(['Eq', 'Ne', 'Gt', 'Ge', 'Lt', 'Le'].map((op) => [op, {
    category: 'comparison', enter: 'pre', fields: { dataType: comparisonType },
    pins: [input('in1', fromDataType), input('in2', fromDataType)],
    templates: [template('SrcType', 'Type', 'dataType')]
  }])),
  Move: {
    category: 'transfer', boxEnable: true, pins: [input('in'), output('outputs', undefined, { indexed: 'out', min: 1 })],
    templates: [card('outputs')]
  },
  Convert: {
    category: 'conversion', boxEnable: true, fields: { srcType: dataType, destType: dataType },
    pins: [input('in', (node) => node.srcType), output('out', (node) => node.destType)],
    templates: [template('SrcType', 'Type', 'srcType'), template('DestType', 'Type', 'destType')]
  },
  ...Object.fromEntries(['Add', 'Sub', 'Mul', 'Div', 'Calc'].map((op) => {
    const equation = op === 'Calc';
    const variableCard = ['Add', 'Mul', 'Calc'].includes(op);
    return [op, {
      category: 'arithmetic', boxEnable: true, equation,
      fields: { dataType: arithmeticType },
      trailingFields: equation ? { equation: { type: 'string', minLength: 1 } } : {},
      pins: [input('inputs', fromDataType, { indexed: 'in', min: equation ? 1 : 2, max: variableCard ? undefined : 2 }),
        output('out', fromDataType)],
      templates: [...(variableCard ? [card('inputs')] : []), template('SrcType', 'Type', 'dataType')]
    }];
  })),
  FC: call(false),
  FB: call(true)
};

function makeInstruction(op, definition) {
  const { fields = {}, optionalFields = [], pins, boxEnable, trailingFields = {} } = definition;
  const properties = { op: enumOf(op), ...fields };
  const required = ['op', ...Object.keys(fields).filter((field) => !optionalFields.includes(field))];
  for (const pin of pins) {
    const binding = ref(pin.direction === 'input' ? 'operand' : 'writable');
    properties[pin.field] = pin.indexed ? { ...array(binding, pin.min), ...(pin.max ? { maxItems: pin.max } : {}) } : binding;
    if (!pin.optional) required.push(pin.field);
  }
  Object.assign(properties, trailingFields);
  required.push(...Object.keys(trailingFields));
  return {
    op, kind: 'part', part: op, version: null,
    flow: boxEnable ? 'box' : 'predicate', enter: boxEnable ? 'en' : 'in', leave: boxEnable ? 'eno' : 'out',
    templates: [], ...definition,
    schema: { type: 'object', properties, required, additionalProperties: false }
  };
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item);
    Object.freeze(value);
  }
  return value;
}

export const LAD_INSTRUCTION_REGISTRY = freeze(Object.fromEntries(
  Object.entries(definitions).map(([op, definition]) => [op, makeInstruction(op, definition)])
));

export const LAD_PART_REGISTRY = Object.freeze(Object.fromEntries(
  Object.values(LAD_INSTRUCTION_REGISTRY)
    .filter(({ op, part, kind }) => kind !== 'call' && op === part).map((entry) => [entry.part, entry])
));

export const LAD_IEC_STATIC_TYPES = Object.freeze(Object.fromEntries(
  Object.values(LAD_INSTRUCTION_REGISTRY).filter(({ staticType }) => staticType).map((entry) => [entry.staticType, entry])
));

export const LAD_IEC_INSTANCE_PATTERN = /^(?:(?:TON|TOF|TP|TONR)_L?TIME|IEC_(?:L?TIMER|[UDSL]*COUNTER)|CTU[D]?_(?:U?[SD]?INT)|CTD_(?:U?[SD]?INT))$/i;

const swNamespace = 'http://www.siemens.com/automation/Openness/SW/';
export const V16_LAD_PROFILE = freeze({
  engineeringVersion: 'V16',
  interfaceNamespace: swNamespace + 'Interface/v4',
  flgNetNamespace: swNamespace + 'NetworkSource/FlgNet/v4',
  partVersions: Object.fromEntries(Object.values(LAD_PART_REGISTRY).map(({ part, version }) => [part, version])),
  iecPins: Object.fromEntries(Object.values(LAD_IEC_STATIC_TYPES).map(({ op, enter, leave, pins }) => [op, {
    enter, leave,
    inputs: pins.filter(({ direction }) => direction === 'input').map(({ field }) => field).join(' '),
    outputs: pins.filter(({ direction }) => direction === 'output').map(({ field }) => field).join(' ')
  }]))
});

export function instructionTemplates(instruction, node) {
  return instruction.templates.map(({ name, type, field, count, fallback }) => ({
    name, type, value: count ? node[field].length : node[field] ?? fallback
  }));
}
