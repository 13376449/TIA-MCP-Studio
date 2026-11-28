const identifierPattern = '^[\\p{L}_][\\p{L}\\p{M}\\p{N}_]{0,124}$';
const identifier = { type: 'string', pattern: identifierPattern };
const dataTypeNamePattern = '[\\p{L}_][\\p{L}\\p{M}\\p{N}_.]*(?:\\[\\d+\\])?';
const dataType = { type: 'string', pattern: '^' + dataTypeNamePattern + '$' };
const string = { type: 'string' };
const boolean = { type: 'boolean' };
const enumOf = (...values) => ({ enum: values });
const ref = (name) => ({ $ref: '#/$defs/' + name });
const array = (items, minItems = 0) => ({ type: 'array', minItems, items });
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object', properties, required, additionalProperties: false
});
const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });

export const LAD_INTERFACE_SECTIONS = Object.freeze({
  OB: Object.freeze(['Temp', 'Constant']),
  FC: Object.freeze(['Input', 'Output', 'InOut', 'Temp', 'Constant', 'Return']),
  FB: Object.freeze(['Input', 'Output', 'InOut', 'Static', 'Temp', 'Constant'])
});

const writable = ref('writable');
const operand = ref('operand');
const instance = ref('instance');
const counterType = enumOf('SInt', 'USInt', 'Int', 'UInt', 'DInt', 'UDInt');
const comparisonType = enumOf(
  'Bool', 'Byte', 'Word', 'DWord', 'LWord', 'Char', 'WChar', 'String', 'WString',
  'SInt', 'USInt', 'Int', 'UInt', 'DInt', 'UDInt', 'LInt', 'ULInt', 'Real', 'LReal',
  'Time', 'LTime', 'Date', 'Time_Of_Day'
);
const arithmeticType = enumOf(
  'SInt', 'USInt', 'Int', 'UInt', 'DInt', 'UDInt', 'LInt', 'ULInt', 'Real', 'LReal'
);
const equation = { type: 'string', minLength: 1 };

const instructions = {
  Contact: object({ op: enumOf('Contact'), operand, negated: boolean }, ['op', 'operand']),
  Negated: object({ op: enumOf('Negated'), operand }),
  ...Object.fromEntries(['Coil', 'SCoil', 'RCoil'].map((op) => [
    op, object({ op: enumOf(op), operand: writable })
  ])),
  ...Object.fromEntries(['PBox', 'NBox'].map((op) => [
    op, object({ op: enumOf(op), operand, bit: writable })
  ])),
  O: object({ op: enumOf('O'), branches: array(ref('series'), 2) }),
  ...Object.fromEntries(['TON', 'TOF', 'TP'].map((op) => [
    op, object({
      op: enumOf(op), instance, timeType: enumOf('Time', 'LTime'),
      PT: operand, Q: writable, ET: writable
    }, ['op', 'instance', 'PT'])
  ])),
  CTU: object({
    op: enumOf('CTU'), instance, valueType: counterType, R: operand, PV: operand,
    Q: writable, CV: writable
  }, ['op', 'instance', 'R', 'PV']),
  CTD: object({
    op: enumOf('CTD'), instance, valueType: counterType, LD: operand, PV: operand,
    Q: writable, CV: writable
  }, ['op', 'instance', 'LD', 'PV']),
  CTUD: object({
    op: enumOf('CTUD'), instance, valueType: counterType, CD: operand,
    R: operand, LD: operand, PV: operand, QU: writable, QD: writable, CV: writable
  }, ['op', 'instance', 'CD', 'R', 'LD', 'PV']),
  ...Object.fromEntries(['Eq', 'Ne', 'Gt', 'Ge', 'Lt', 'Le'].map((op) => [
    op, object({ op: enumOf(op), dataType: comparisonType, in1: operand, in2: operand })
  ])),
  Move: object({ op: enumOf('Move'), in: operand, outputs: array(writable, 1) }),
  Convert: object({
    op: enumOf('Convert'), srcType: dataType, destType: dataType, in: operand, out: writable
  }),
  ...Object.fromEntries(['Add', 'Sub', 'Mul', 'Div', 'Calc'].map((op) => [
    op, object({
      op: enumOf(op), dataType: arithmeticType,
      inputs: ['Add', 'Mul', 'Calc'].includes(op)
        ? array(operand, op === 'Calc' ? 1 : 2)
        : { ...array(operand, 2), maxItems: 2 },
      out: writable, ...(op === 'Calc' ? { equation } : {})
    })
  ])),
  FC: object({
    op: enumOf('FC'), name: identifier, parameters: array(ref('parameter')), eno: writable
  }, ['op', 'name', 'parameters']),
  FB: object({
    op: enumOf('FB'), name: identifier, instance, parameters: array(ref('parameter')), eno: writable
  }, ['op', 'name', 'instance', 'parameters'])
};

const member = object({
  name: identifier, dataType: { type: 'string', pattern: '^(?:"[^"<>]+"|' + dataTypeNamePattern + ')$' },
  version: { type: 'string', pattern: '^\\d+(?:\\.\\d+)+$' },
  startValue: string, comment: string, remanence: enumOf('NonRetain', 'Retain'),
  accessibility: enumOf('Public', 'Private'),
  externalAccessible: boolean, externalVisible: boolean, externalWritable: boolean, setPoint: boolean,
  sections: array(ref('memberSection'))
}, ['name', 'dataType']);

export const LAD_BLOCK_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'LAD block specification',
  ...object({
    blockType: enumOf('OB', 'FB', 'FC'), name: identifier, number: integer(1, 65535),
    title: string, comment: string,
    attributes: object({
      memoryLayout: enumOf('Optimized', 'Standard'), iecCheck: boolean, setENOAutomatically: boolean,
      author: string, family: string, headerVersion: { type: 'string', pattern: '^\\d+\\.\\d+$' },
      secondaryType: identifier
    }, []),
    interface: object(Object.fromEntries(
      [...new Set(Object.values(LAD_INTERFACE_SECTIONS).flat())]
        .map((section) => [section, section === 'Return' ? { ...array(member), maxItems: 1 } : array(member)])
    ), []),
    networks: array(ref('network'), 1)
  }, ['blockType', 'name', 'number', 'networks']),
  allOf: Object.entries(LAD_INTERFACE_SECTIONS).map(([blockType, sections]) => ({
    if: { properties: { blockType: { const: blockType } } },
    then: {
      properties: {
        interface: { propertyNames: enumOf(...sections) },
        ...(blockType !== 'OB' ? { attributes: { not: { required: ['secondaryType'] } } } : {})
      }
    }
  })),
  $defs: {
    variable: object({ scope: enumOf('local', 'global'), path: array(identifier, 1) }),
    address: object({
      scope: enumOf('address'), area: enumOf('Input', 'Output', 'Memory'), dataType,
      bitOffset: integer(0, 2147483647)
    }),
    writable: { oneOf: [
      ref('variable'),
      object({
        scope: enumOf('address'), area: enumOf('Output', 'Memory'), dataType,
        bitOffset: integer(0, 2147483647)
      })
    ] },
    instance: object({ scope: enumOf('local', 'global'), name: identifier }),
    operand: { oneOf: [
      ref('variable'),
      object({
        scope: enumOf('literal'), dataType, value: { type: ['string', 'number', 'boolean'] }
      }),
      ref('address')
    ] },
    parameter: {
      ...object({
        name: identifier, section: enumOf('Input', 'Output', 'InOut', 'Return'), dataType,
        value: operand
      }, ['name', 'section', 'dataType']),
      if: { properties: { section: enumOf('Output', 'InOut', 'Return') } },
      then: { properties: { value: writable }, required: ['value'] }
    },
    node: { oneOf: Object.keys(instructions).map((op) => ref('op_' + op)) },
    series: array(ref('node'), 1),
    network: object({ title: string, comment: string, rung: ref('series') }, ['rung']),
    member,
    memberSection: object({ name: identifier, members: array(ref('member')) }, ['name', 'members']),
    ...Object.fromEntries(Object.entries(instructions).map(([op, schema]) => ['op_' + op, schema]))
  }
};

const xmlTextPattern = /^[\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]*$/u;
const canonical = (name) => name.toUpperCase();
const coils = new Set(['Coil', 'SCoil', 'RCoil']);
const predicates = new Set(['Contact', 'Negated', 'PBox', 'NBox', 'Eq', 'Ne', 'Gt', 'Ge', 'Lt', 'Le']);
const timerOps = new Set(['TON', 'TOF', 'TP']);
const counterOps = new Set(['CTU', 'CTD', 'CTUD']);
const genericCounter = { SINT: 'SCOUNTER', USINT: 'USCOUNTER', INT: 'COUNTER',
  UINT: 'UCOUNTER', DINT: 'DCOUNTER', UDINT: 'UDCOUNTER' };
const iecInstance = /^(?:(?:TON|TOF|TP|TONR)_L?TIME|IEC_(?:L?TIMER|[UDSL]*COUNTER)|CTU[D]?_(?:U?[SD]?INT)|CTD_(?:U?[SD]?INT))$/i;

function typeMatches(value, type) {
  if (type === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (type === 'array') return Array.isArray(value);
  if (type === 'integer') return Number.isSafeInteger(value);
  if (type === 'number') return Number.isFinite(value);
  return typeof value === type;
}

function checkShape(value, schema, path, errors, ancestors = new Set()) {
  const fail = (message) => errors.push({ path, message });
  if (schema.$ref) {
    checkShape(value, LAD_BLOCK_SCHEMA.$defs[schema.$ref.slice(8)], path, errors, ancestors);
    return;
  }
  if (schema.oneOf) {
    const key = schema === LAD_BLOCK_SCHEMA.$defs.node ? value?.op : value?.scope;
    const variant = schema.oneOf.find((choice) => {
      const shape = choice.$ref ? LAD_BLOCK_SCHEMA.$defs[choice.$ref.slice(8)] : choice;
      const discriminator = shape.properties.op ?? shape.properties.scope;
      return discriminator.enum.includes(key);
    });
    if (variant) checkShape(value, variant, path, errors, ancestors);
    else fail('Unknown or missing instruction/operand discriminator');
    return;
  }
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (schema.type && !types.some((type) => typeMatches(value, type))) {
    fail('Expected ' + types.join(' or '));
    return;
  }
  if (schema.enum && !schema.enum.includes(value)) fail('Expected one of ' + schema.enum.join(', '));
  if (typeof value === 'string') {
    if (!xmlTextPattern.test(value)) fail('Contains a character forbidden in XML 1.0');
    if ((schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) || value.length < schema.minLength) {
      fail('Invalid string format');
    }
  }
  if (typeof value === 'number' && (value < schema.minimum || value > schema.maximum)) {
    fail('Expected a value from ' + schema.minimum + ' through ' + schema.maximum);
  }
  if (schema.type !== 'array' && schema.type !== 'object') return;
  if (ancestors.has(value)) {
    fail('Circular reference');
    return;
  }
  ancestors.add(value);
  if (schema.type === 'array') {
    if (value.length < schema.minItems || value.length > schema.maxItems) fail('Invalid number of items');
    for (let index = 0; index < value.length; index++) {
      checkShape(value[index], schema.items, path + '[' + index + ']', errors, ancestors);
    }
  } else {
    for (const key of schema.required) {
      if (!Object.hasOwn(value, key)) errors.push({ path: path + '.' + key, message: 'Required property' });
    }
    for (const [key, item] of Object.entries(value)) {
      const childPath = path + '.' + key;
      if (Object.hasOwn(schema.properties, key)) {
        checkShape(item, schema.properties[key], childPath, errors, ancestors);
      } else errors.push({ path: childPath, message: 'Unknown property' });
    }
  }
  ancestors.delete(value);
}

/** @returns {{valid: boolean, errors: {path: string, message: string}[]}} */
export function validateLadBlockSpec(spec) {
  const errors = [];
  checkShape(spec, LAD_BLOCK_SCHEMA, '$', errors);
  if (errors.length) return { valid: false, errors };

  const fail = (path, message) => errors.push({ path, message });
  const members = new Map();
  for (const [section, declarations] of Object.entries(spec.interface ?? {})) {
    const path = '$.interface.' + section;
    if (!LAD_INTERFACE_SECTIONS[spec.blockType].includes(section)) fail(path, section + ' is unavailable in ' + spec.blockType);
    for (const [index, memberSpec] of declarations.entries()) {
      const name = canonical(memberSpec.name);
      if (members.has(name)) fail(path + '[' + index + '].name', 'Duplicate interface member ' + memberSpec.name);
      members.set(name, { ...memberSpec, section });
      if (iecInstance.test(memberSpec.dataType) && section !== 'Static') {
        fail(path + '[' + index + '].dataType', 'Local IEC instances require FB Static');
      }
      if (section === 'Return' && name !== 'RET_VAL') {
        fail(path + '[' + index + '].name', 'FC return member must be named Ret_Val');
      }
    }
  }
  if (spec.blockType !== 'OB' && spec.attributes?.secondaryType !== undefined) {
    fail('$.attributes.secondaryType', 'SecondaryType applies to OB only');
  }

  function checkOperand(binding, path, write = false, expected = undefined) {
    if (!binding) return;
    let actual = binding.dataType;
    if (binding.scope === 'local') {
      const memberSpec = members.get(canonical(binding.path[0]));
      if (!memberSpec) fail(path, 'Undeclared local member ' + binding.path[0]);
      else {
        if (write && ['Input', 'Constant'].includes(memberSpec.section)) {
          fail(path, 'Cannot write to ' + memberSpec.section + ' member ' + memberSpec.name);
        }
        if (binding.path.length === 1) actual = memberSpec.dataType;
      }
    }
    if (write && (binding.scope === 'literal' || binding.area === 'Input')) fail(path, 'Expected a writable operand');
    if (actual && expected && canonical(actual) !== canonical(expected)) {
      fail(path, 'Expected ' + expected + ', received ' + actual);
    }
  }

  function checkInstance(node, path) {
    if (node.instance.scope === 'global') return;
    const memberSpec = members.get(canonical(node.instance.name));
    if (spec.blockType !== 'FB' || memberSpec?.section !== 'Static') {
      fail(path, 'Local instance must reference a declared FB Static member');
      return;
    }
    const type = canonical(node.op === 'FB' ? memberSpec.dataType.replace(/^"|"$/g, '') : memberSpec.dataType);
    const timeType = canonical(node.timeType ?? 'Time');
    const valueType = canonical(node.valueType ?? 'Int');
    let expected = [canonical(node.name ?? node.op)];
    if (timerOps.has(node.op)) expected = [node.op + '_' + timeType, 'IEC_' + (timeType === 'LTIME' ? 'LTIMER' : 'TIMER')];
    if (counterOps.has(node.op)) expected = [node.op + '_' + valueType, 'IEC_' + genericCounter[valueType]];
    if (!expected.includes(type)) fail(path, 'Instance type must be ' + expected.join(' or '));
  }

  function checkSeries(nodes, path) {
    let flow = 'predicate';
    nodes.forEach((node, index) => {
      const at = path + '[' + index + ']';
      if (flow === 'terminal') fail(at, 'A terminal instruction cannot feed another instruction');
      if (node.op === 'O') {
        const branches = node.branches.map((branch, branchIndex) =>
          checkSeries(branch, at + '.branches[' + branchIndex + ']'));
        flow = branches[0];
        if (branches.includes('terminal') && branches.some((value) => value !== 'terminal')) {
          fail(at, 'Parallel branches must all terminate or all rejoin');
        } else if (branches.includes('predicate')) flow = 'predicate';
        return;
      }
      if (node.instance) checkInstance(node, at + '.instance');
      if ('operand' in node) checkOperand(node.operand, at + '.operand', coils.has(node.op), 'Bool');
      if ('bit' in node) checkOperand(node.bit, at + '.bit', true, 'Bool');
      for (const pin of ['PT', 'ET', 'R', 'LD', 'CD', 'PV', 'Q', 'QU', 'QD', 'CV']) {
        const type = ['PT', 'ET'].includes(pin) ? node.timeType ?? 'Time'
          : ['PV', 'CV'].includes(pin) ? node.valueType ?? 'Int' : 'Bool';
        checkOperand(node[pin], at + '.' + pin, ['ET', 'Q', 'QU', 'QD', 'CV'].includes(pin), type);
      }
      for (const pin of ['in', 'in1', 'in2', 'out', 'eno']) {
        const expected = { in: node.srcType, in1: node.dataType, in2: node.dataType,
          out: node.destType ?? node.dataType, eno: 'Bool' };
        checkOperand(node[pin], at + '.' + pin, ['out', 'eno'].includes(pin), expected[pin]);
      }
      node.inputs?.forEach((binding, i) => checkOperand(binding, at + '.inputs[' + i + ']', false, node.dataType));
      node.outputs?.forEach((binding, i) => checkOperand(binding, at + '.outputs[' + i + ']', true));
      const parameters = new Set();
      let hasReturn = false;
      node.parameters?.forEach((parameter, i) => {
        const parameterPath = at + '.parameters[' + i + ']';
        const name = canonical(parameter.name);
        if (parameters.has(name) || ['EN', 'ENO'].includes(name)) {
          fail(parameterPath + '.name', 'Duplicate or reserved call pin ' + parameter.name);
        }
        parameters.add(name);
        if (parameter.section === 'Return') {
          if (node.op !== 'FC' || name !== 'RET_VAL' || hasReturn) fail(parameterPath, 'FC has at most one Ret_Val pin');
          hasReturn = true;
        }
        if (parameter.section !== 'Input' && !parameter.value) {
          fail(parameterPath + '.value', 'Output, InOut, and Return parameters require a writable mapping');
        }
        checkOperand(parameter.value, parameterPath + '.value', parameter.section !== 'Input', parameter.dataType);
      });
      if (node.op === 'Calc') {
        for (const pin of node.equation.matchAll(/\bIN(\d+)\b/gi)) {
          if (Number(pin[1]) < 1 || Number(pin[1]) > node.inputs.length) {
            fail(at + '.equation', 'Undeclared Calculate input ' + pin[0]);
          }
        }
        if (!node.equation.trim()) fail(at + '.equation', 'Calculate expression is empty');
      }
      flow = coils.has(node.op) ? 'terminal' : predicates.has(node.op) ? 'predicate' : 'box';
    });
    return flow;
  }

  spec.networks.forEach((network, index) => {
    const path = '$.networks[' + index + '].rung';
    if (checkSeries(network.rung, path) === 'predicate') fail(path, 'Rung must end in a coil or an executable box');
  });
  return { valid: errors.length === 0, errors };
}
