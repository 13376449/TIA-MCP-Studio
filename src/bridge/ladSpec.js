import { LAD_IEC_INSTANCE_PATTERN, LAD_INSTRUCTION_REGISTRY } from './ladInstructionRegistry.js';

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

const operand = ref('operand');
const writable = ref('writable');
const instructions = Object.fromEntries(Object.entries(LAD_INSTRUCTION_REGISTRY)
  .map(([op, instruction]) => [op, instruction.schema]));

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
      if (LAD_IEC_INSTANCE_PATTERN.test(memberSpec.dataType) && section !== 'Static') {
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
    const expected = LAD_INSTRUCTION_REGISTRY[node.op].instanceTypes(node);
    if (!expected.includes(type)) fail(path, 'Instance type must be ' + expected.join(' or '));
  }

  function checkSeries(nodes, path) {
    let flow = 'predicate';
    nodes.forEach((node, index) => {
      const at = path + '[' + index + ']';
      if (flow === 'terminal') fail(at, 'A terminal instruction cannot feed another instruction');
      const instruction = LAD_INSTRUCTION_REGISTRY[node.op];
      if (instruction.kind === 'parallel') {
        const branches = node.branches.map((branch, branchIndex) =>
          checkSeries(branch, at + '.branches[' + branchIndex + ']'));
        flow = branches[0];
        if (branches.includes('terminal') && branches.some((value) => value !== 'terminal')) {
          fail(at, 'Parallel branches must all terminate or all rejoin');
        } else if (branches.includes('predicate')) flow = 'predicate';
        return;
      }
      if (node.instance) checkInstance(node, at + '.instance');
      for (const { field, type, direction, indexed } of instruction.pins) {
        const expected = typeof type === 'function' ? type(node) : type;
        const write = direction === 'output';
        if (indexed) node[field].forEach((binding, i) => checkOperand(binding, at + '.' + field + '[' + i + ']', write, expected));
        else checkOperand(node[field], at + '.' + field, write, expected);
      }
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
      if (instruction.equation) {
        for (const pin of node.equation.matchAll(/\bIN(\d+)\b/gi)) {
          if (Number(pin[1]) < 1 || Number(pin[1]) > node.inputs.length) {
            fail(at + '.equation', 'Undeclared Calculate input ' + pin[0]);
          }
        }
        if (!node.equation.trim()) fail(at + '.equation', 'Calculate expression is empty');
      }
      flow = instruction.flow;
    });
    return flow;
  }

  spec.networks.forEach((network, index) => {
    const path = '$.networks[' + index + '].rung';
    if (checkSeries(network.rung, path) === 'predicate') fail(path, 'Rung must end in a coil or an executable box');
  });
  return { valid: errors.length === 0, errors };
}
