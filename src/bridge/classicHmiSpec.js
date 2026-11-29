const object = (properties, required = Object.keys(properties)) => ({
  type: 'object', properties, required, additionalProperties: false
});
const array = (items, minItems = 0) => ({ type: 'array', items, minItems });
const integer = (minimum, maximum = 2147483647) => ({ type: 'integer', minimum, maximum });
const enumOf = (...values) => ({ enum: values });
const ref = (name) => ({ $ref: '#/$defs/' + name });
const text = { type: 'string' };
const nonBlank = { type: 'string', pattern: '\\S' };
const name = { type: 'string', pattern: '^[\\p{L}_][\\p{L}\\p{M}\\p{N}_ ]{0,124}(?<! )$' };
const tagType = enumOf('Bool', 'Byte', 'Word', 'DWord', 'LWord', 'SInt', 'USInt', 'Int', 'UInt',
  'DInt', 'UDInt', 'LInt', 'ULInt', 'Real', 'LReal', 'String', 'WString', 'Char', 'WChar',
  'Date', 'Time', 'DateTime', 'Time_Of_Day');
const rgb = { ...array(integer(0, 255), 3), maxItems: 3 };
const boolean = { type: 'boolean' };
const event = enumOf('Press', 'Release', 'Click');
const int32 = integer(-2147483648);
const state = { oneOf: [boolean, int32] };
const appearanceRange = object({ lower: state, upper: state, color: rgb, foreColor: rgb },
  ['lower', 'upper', 'color']);
const animation = {
  oneOf: [
    object({ type: { const: 'backgroundColor' }, tag: name, value: state, color: rgb }),
    object({ type: { const: 'visibility' }, tag: name, value: state, endValue: state, visible: boolean },
      ['type', 'tag', 'value', 'visible']),
    object({ type: { const: 'appearance' }, tag: name, ranges: array(appearanceRange, 1) })
  ]
};
const geometry = { name, left: integer(0), top: integer(0), width: integer(1), height: integer(1) };
const styledGeometry = {
  ...geometry, backgroundColor: rgb, borderColor: rgb, foreColor: rgb,
  borderWidth: integer(0, 10), fontSize: integer(8, 72), enabled: boolean,
  tabIndex: integer(-1, 65535), styleItem: nonBlank, animations: array(animation)
};
const targetTag = object({ name, dataType: tagType });
const tag = {
  ...object({
    name, dataType: tagType, hmiDataType: tagType, plcTag: nonBlank, connectionName: name, acquisitionCycle: nonBlank,
    length: integer(1, 65535)
  }, ['name', 'dataType']),
  dependentRequired: { connectionName: ['plcTag'], acquisitionCycle: ['plcTag'] }
};

export const CLASSIC_HMI_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Classic HMI tag table or screen',
  oneOf: [ref('tagTable'), ref('screen')],
  $defs: {
    tagTable: object({
      kind: { const: 'tagTable' }, name, connectionName: name, tags: array(tag)
    }, ['kind', 'name', 'tags']),
    screen: object({
      kind: { const: 'screen' }, name, number: integer(1, 65535), width: integer(1), height: integer(1),
      backgroundColor: rgb, tagReferences: array(targetTag), screenReferences: array(name),
      controls: array(ref('control'))
    }, ['kind', 'name', 'width', 'height', 'controls']),
    control: { oneOf: [
      object({
        type: { const: 'ioField' }, ...styledGeometry,
        mode: enumOf('output', 'input_output'), tag: name, format: nonBlank,
        dataFormat: nonBlank, formatPattern: nonBlank, fieldLength: integer(1, 65535)
      }, ['type', ...Object.keys(geometry), 'mode', 'tag']),
      object({
        type: { const: 'button' }, ...styledGeometry, text, textOn: text, actions: array(ref('action'))
      }, ['type', ...Object.keys(geometry), 'text']),
      object({ type: { const: 'textField' }, ...styledGeometry, text },
        ['type', ...Object.keys(geometry), 'text']),
      object({ type: { const: 'statusIndicator' }, ...styledGeometry, animation },
        ['type', ...Object.keys(geometry), 'animation'])
    ] },
    action: { oneOf: [
      object({ type: { const: 'SetBit' }, event, tag: name }),
      object({ type: { const: 'ResetBit' }, event, tag: name }),
      object({ type: { const: 'InvertBit' }, event, tag: name }),
      object({ type: { const: 'ActivateScreen' }, event, screen: name, objectNumber: int32 },
        ['type', 'event', 'screen'])
    ] }
  }
};

const xmlText = /^[\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]*$/u;
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const normalize = (value) => value.toUpperCase();
const discrete = /^(?:U?[SD]?(?:L)?Int|(?:D|L)?Word|Byte)$/i;

function checkShape(value, schema, path, errors) {
  const fail = (message) => errors.push({ path, message });
  if (schema.$ref) schema = CLASSIC_HMI_SCHEMA.$defs[schema.$ref.slice(8)];
  if (schema.oneOf) {
    const alternatives = schema.oneOf.map((choice) =>
      choice.$ref ? CLASSIC_HMI_SCHEMA.$defs[choice.$ref.slice(8)] : choice);
    const match = alternatives.find((choice) => {
      if (choice.properties) {
        if (!isObject(value)) return false;
        const discriminator = choice.properties.kind ?? choice.properties.type;
        return discriminator.const === (choice.properties.kind ? value.kind : value.type);
      }
      return choice.type === 'boolean' ? typeof value === 'boolean' : Number.isSafeInteger(value);
    });
    if (match) checkShape(value, match, path, errors);
    else fail('Unknown variant or missing discriminator');
    return;
  }
  if (schema.const !== undefined && schema.const !== value) fail('Expected ' + schema.const);
  if (schema.enum && !schema.enum.includes(value)) fail('Expected one of ' + schema.enum.join(', '));
  if (schema.type === 'string') {
    if (typeof value !== 'string' || !xmlText.test(value) ||
      (schema.pattern && !new RegExp(schema.pattern, 'u').test(value))) fail('Invalid text or identifier');
  } else if (schema.type === 'integer') {
    if (!Number.isSafeInteger(value) || value < schema.minimum || value > schema.maximum) fail('Integer out of range');
  } else if (schema.type === 'boolean') {
    if (typeof value !== 'boolean') fail('Expected a boolean');
  } else if (schema.type === 'array') {
    if (!Array.isArray(value) || value.length < schema.minItems || value.length > schema.maxItems) {
      fail('Invalid array or number of items');
    } else {
      for (let index = 0; index < value.length; index++) {
        checkShape(value[index], schema.items, path + '[' + index + ']', errors);
      }
    }
  } else if (schema.type === 'object') {
    if (!isObject(value)) {
      fail('Expected an object');
      return;
    }
    const required = [...schema.required];
    for (const [key, dependencies] of Object.entries(schema.dependentRequired ?? {})) {
      if (Object.hasOwn(value, key)) required.push(...dependencies);
    }
    for (const key of new Set(required)) {
      if (!Object.hasOwn(value, key)) errors.push({ path: path + '.' + key, message: 'Required property' });
    }
    for (const [key, child] of Object.entries(value)) {
      const childPath = path + '.' + key;
      if (Object.hasOwn(schema.properties, key)) checkShape(child, schema.properties[key], childPath, errors);
      else errors.push({ path: childPath, message: 'Unknown property' });
    }
  }
}

/** Validate a tag table or an independent screen with a catalog of its external references. */
export function validateClassicHmiSpec(spec) {
  const errors = [];
  const fail = (path, message) => errors.push({ path, message });
  checkShape(spec, CLASSIC_HMI_SCHEMA, '$', errors);
  if (errors.length) return { valid: false, errors };

  function checkNames(items, path) {
    const byName = new Map();
    items.forEach((item, i) => {
      const itemName = typeof item === 'string' ? item : item.name;
      const key = normalize(itemName);
      if (byName.has(key)) fail(path + '[' + i + ']', 'Duplicate name ' + itemName);
      byName.set(key, item);
    });
    return byName;
  }

  if (spec.kind === 'tagTable') {
    checkNames(spec.tags, '$.tags');
    spec.tags.forEach((tagSpec, i) => {
      if (tagSpec.plcTag && !(tagSpec.connectionName ?? spec.connectionName)) {
        fail('$.tags[' + i + '].connectionName', 'A PLC tag needs an HMI connection');
      }
    });
  } else {
    const tags = checkNames(spec.tagReferences ?? [], '$.tagReferences');
    const screens = checkNames(spec.screenReferences ?? [], '$.screenReferences');
    checkNames(spec.controls, '$.controls');
    screens.set(normalize(spec.name), spec.name);

    const findTag = (tagName, path) => {
      const target = tags.get(normalize(tagName));
      if (!target) fail(path, 'Unknown HMI tag ' + tagName);
      return target;
    };

    function checkAnimation(animationSpec, path) {
      const target = findTag(animationSpec.tag, path + '.tag');
      if (!target) return;
      function checkState(value, field) {
        if (target.dataType === 'Bool' && typeof value !== 'boolean') {
          fail(field, 'Boolean tag requires true or false');
        } else if (target.dataType !== 'Bool' && (!discrete.test(target.dataType) || typeof value !== 'number')) {
          fail(field, 'Integer tag requires an integer state');
        }
      }
      if (animationSpec.type === 'appearance') {
        animationSpec.ranges.forEach(({ lower, upper }, index) => {
          const rangePath = path + '.ranges[' + index + ']';
          checkState(lower, rangePath + '.lower');
          checkState(upper, rangePath + '.upper');
          if (Number(lower) > Number(upper)) fail(rangePath, 'Range lower bound exceeds upper bound');
        });
      } else {
        checkState(animationSpec.value, path + '.value');
        if (animationSpec.endValue !== undefined) {
          checkState(animationSpec.endValue, path + '.endValue');
          if (Number(animationSpec.value) > Number(animationSpec.endValue)) {
            fail(path + '.endValue', 'Range lower bound exceeds upper bound');
          }
        }
      }
    }

    spec.controls.forEach((control, i) => {
      const path = '$.controls[' + i + ']';
      if (control.left + control.width > spec.width || control.top + control.height > spec.height) {
        fail(path, 'Control is outside the screen');
      }
      if (control.type === 'ioField') findTag(control.tag, path + '.tag');
      if (control.animation) checkAnimation(control.animation, path + '.animation');
      control.animations?.forEach((item, j) => checkAnimation(item, path + '.animations[' + j + ']'));
      control.actions?.forEach((action, j) => {
        const actionPath = path + '.actions[' + j + ']';
        if (action.type === 'ActivateScreen') {
          if (!screens.has(normalize(action.screen))) fail(actionPath + '.screen', 'Unknown HMI screen ' + action.screen);
        } else {
          const target = findTag(action.tag, actionPath + '.tag');
          if (target && target.dataType !== 'Bool') fail(actionPath + '.tag', 'Bit action needs a Bool tag');
        }
      });
    });
  }
  return { valid: errors.length === 0, errors };
}
