import { LAD_INSTRUCTION_REGISTRY } from './ladInstructionRegistry.js';

const tokenPattern = /[ \t\r\n]+|->|:=|=>|[()&,|!\[\]:]|(?:L?TIME|L?T)#[+-]?[0-9][0-9a-z_.]*|[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?|#?[\p{L}_][\p{L}\p{M}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{M}\p{N}_]*)*/iyu;
const identifier = /^[\p{L}_][\p{L}\p{M}\p{N}_]{0,124}$/u;
const symbol = /^#?[\p{L}_]/u;
const integerBounds = {
  SINT: [-128, 127], USINT: [0, 255], BYTE: [0, 255],
  INT: [-32768, 32767], UINT: [0, 65535], WORD: [0, 65535],
  DINT: [-2147483648, 2147483647], UDINT: [0, 4294967295], DWORD: [0, 4294967295],
  LINT: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  ULINT: [0, Number.MAX_SAFE_INTEGER], LWORD: [0, Number.MAX_SAFE_INTEGER]
};
const key = (name) => name.toUpperCase();

function syntaxError(source, offset, message) {
  const lines = source.slice(0, offset).split(/\r\n|\r|\n/);
  const line = lines.length;
  const column = lines.at(-1).length + 1;
  return Object.assign(new SyntaxError('Line ' + line + ', column ' + column + ': ' + message), { line, column, offset });
}

/**
 * Parse one rung into standard LAD nodes.
 * options.interface supplies local declarations. options.callInterfaces maps callee names to parameter arrays.
 */
export function parseRungExpression(source, { interface: declarations = {}, callInterfaces = {} } = {}) {
  if (typeof source !== 'string') throw new TypeError('Expected rungText to be a string');
  const localTypes = new Map(Object.values(declarations).flat().map(({ name, dataType }) => [key(name), dataType]));
  const callTypes = new Map(Object.entries(callInterfaces).map(([name, value]) => [key(name), value]));
  let offset = 0;
  let token;
  let depth = 0;
  function scan() {
    while (offset < source.length) {
      tokenPattern.lastIndex = offset;
      const match = tokenPattern.exec(source);
      if (!match) throw syntaxError(source, offset, 'Unexpected character ' + JSON.stringify(source[offset]));
      const previous = offset;
      offset = tokenPattern.lastIndex;
      if (match[0].trim()) return { value: match[0], offset: previous };
    }
    return { value: '', offset };
  }
  function fail(message, at = token) {
    throw syntaxError(source, at.offset, message);
  }
  function take() {
    const current = token;
    token = scan();
    return current;
  }
  function accept(value) {
    if (token.value !== value) return false;
    take();
    return true;
  }
  function expect(value) {
    if (!accept(value)) fail('Expected ' + JSON.stringify(value));
  }
  function readName(label) {
    if (!identifier.test(token.value)) fail('Expected ' + label);
    return take().value;
  }
  function readInstance() {
    const local = token.value.startsWith('#');
    const name = local ? token.value.slice(1) : token.value;
    if (!identifier.test(name)) fail('Expected an instance name');
    take();
    return { scope: local ? 'local' : 'global', name };
  }
  function numericType(number, expected, at) {
    if (!expected) return;
    const bounds = integerBounds[key(expected)];
    if (!bounds) {
      if (!/^L?Real$/i.test(expected)) fail('Expected ' + expected + ' operand', at);
      return;
    }
    if (!Number.isSafeInteger(number)) fail('Expected an integer literal', at);
    if (number < bounds[0] || number > bounds[1]) fail('Numeric literal is out of range for ' + expected, at);
  }
  function readBinding(expected, writable = false) {
    const at = token;
    const value = token.value;
    if (/^L?(?:T|TIME)#/i.test(value)) {
      if (writable) fail('Expected a writable symbol');
      if (!/^L?(?:T|TIME)#[+-]?(?:\d+(?:\.\d+)?(?:ms|us|ns|d|h|m|s)(?:_?(?=\d)|$))+$/i.test(value)) {
        fail('Invalid TIME literal');
      }
      take();
      return { scope: 'literal', dataType: /^L/i.test(value) ? 'LTime' : 'Time', value };
    }
    if (/^[+-]?(?:\d|\.\d)/.test(value)) {
      if (writable) fail('Expected a writable symbol');
      const number = Number(value);
      const floating = /[.e]/i.test(value);
      if (!Number.isFinite(number) || (!floating && !Number.isSafeInteger(number))) fail('Numeric literal is out of range');
      if (floating && expected && Object.hasOwn(integerBounds, key(expected))) fail('Expected an integer literal');
      numericType(number, expected, at);
      take();
      return { scope: 'literal', dataType: expected ?? (floating ? 'Real'
        : number >= -32768 && number <= 32767 ? 'Int'
          : number >= -2147483648 && number <= 2147483647 ? 'DInt' : 'LInt'), value: number };
    }
    if (!symbol.test(value)) fail(writable ? 'Expected a writable symbol' : 'Expected a symbol or literal');
    take();
    if (/^(?:true|false)$/i.test(value)) {
      if (writable) fail('Expected a writable symbol', at);
      return { scope: 'literal', dataType: 'Bool', value: /^true$/i.test(value) };
    }
    const local = value.startsWith('#');
    const path = (local ? value.slice(1) : value).split('.');
    if (!path.every((part) => identifier.test(part))) fail('Invalid symbol path', at);
    return { scope: local ? 'local' : 'global', path };
  }

  function readCall(op) {
    const name = readName('a block name');
    const node = { op, name, parameters: [] };
    if (op === 'FB') {
      expect(',');
      node.instance = readInstance();
    }
    const formals = new Map((callTypes.get(key(name)) ?? []).map((parameter) => [key(parameter.name), parameter]));
    let enable;
    const names = new Set();
    while (accept(',')) {
      const at = token;
      const pin = readName('a parameter name');
      const upper = key(pin);
      if (names.has(upper)) fail('Duplicate parameter ' + pin, at);
      names.add(upper);
      const explicit = accept(':') ? readName('a parameter datatype') : undefined;
      const output = accept('=>');
      if (!output) expect(':=');
      if (upper === 'EN' || upper === 'ENO') {
        if (output !== (upper === 'ENO') || (explicit && key(explicit) !== 'BOOL')) {
          fail('Use EN:=BoolOperand or ENO=>BoolSymbol', at);
        }
        if (output) node.eno = readBinding('Bool', true);
        else enable = { op: 'Contact', operand: readBinding('Bool') };
        continue;
      }
      const formal = formals.get(upper);
      const section = formal?.section ?? (output ? (upper === 'RET_VAL' && op === 'FC' ? 'Return' : 'Output') : 'Input');
      if (output !== ['Output', 'Return'].includes(section)) fail('Wrong binding operator for ' + pin, at);
      if (explicit && formal && key(explicit) !== key(formal.dataType)) fail('Datatype differs from callee declaration', at);
      const expected = formal?.dataType ?? explicit;
      const value = readBinding(expected, section !== 'Input');
      const localType = value.scope === 'local' && value.path.length === 1 ? localTypes.get(key(value.path[0])) : undefined;
      const dataType = expected ?? value.dataType ?? localType;
      if (!dataType) fail('Specify the datatype for ' + pin + ' or supply callInterfaces', at);
      node.parameters.push({ name: formal?.name ?? pin, section, dataType, value });
    }
    expect(')');
    return enable ? [enable, node] : [node];
  }

  function readIec(rule) {
    const node = { op: rule.op, instance: readInstance() };
    const fields = new Map(rule.pins.map((pin) => [key(pin.field), pin]));
    const typeField = rule.category === 'timer' ? 'timeType' : 'valueType';
    const bindings = [];
    while (accept(',')) {
      const at = token;
      const name = readName('an IEC pin');
      const pin = fields.get(key(name));
      if (key(name) === key(typeField)) {
        expect(':=');
        if (node[typeField] !== undefined) fail('Duplicate ' + name, at);
        const choices = rule.schema.properties[typeField].enum;
        const type = readName('an IEC datatype');
        node[typeField] = choices.find((item) => key(item) === key(type));
        if (!node[typeField]) fail('Expected ' + choices.join(', '), at);
        continue;
      }
      if (!pin) fail('Unknown IEC pin ' + name, at);
      if (bindings.some((entry) => entry.pin.field === pin.field)) fail('Duplicate IEC pin ' + name, at);
      const output = pin.direction === 'output';
      expect(output ? '=>' : ':=');
      bindings.push({ pin, value: readBinding(undefined, output), at });
    }
    for (const pin of rule.pins) {
      if (!pin.optional && !bindings.some((entry) => entry.pin.field === pin.field)) fail('Missing IEC pin ' + pin.field);
    }
    for (const { pin, value, at } of bindings) {
      const expected = typeof pin.type === 'function' ? pin.type(node) : pin.type;
      if (value.scope === 'literal' && typeof value.value === 'number') {
        numericType(value.value, expected, at);
        value.dataType = expected;
      }
      if (value.scope === 'literal' && value.dataType !== expected) fail('Expected ' + expected + ' for ' + pin.field, at);
      node[pin.field] = value;
    }
    expect(')');
    return [node];
  }

  function readInstruction(at, outputsOnly = false) {
    const { value: op } = at;
    if (!outputsOnly && (op === 'CallFC' || op === 'CallFB')) return readCall(op.slice(4));
    const rule = Object.hasOwn(LAD_INSTRUCTION_REGISTRY, op) ? LAD_INSTRUCTION_REGISTRY[op] : undefined;
    if (!rule || (outputsOnly && rule.category !== 'coil')) fail(outputsOnly ? 'Expected Coil, SCoil or RCoil' : 'Unknown instruction ' + op, at);
    if (rule.iec) return readIec(rule);
    const node = { op };
    if (rule.category === 'contact' || rule.category === 'coil' || rule.category === 'edge') {
      node.operand = readBinding('Bool', rule.category === 'coil');
      if (rule.category === 'edge') {
        expect(',');
        node.bit = readBinding('Bool', true);
      }
    } else if (rule.category === 'comparison' || rule.category === 'arithmetic') {
      if (rule.equation) fail(op + ' is available in JSON DSL', at);
      node.dataType = readName('a datatype');
      if (!rule.schema.properties.dataType.enum.includes(node.dataType)) fail('Unsupported datatype for ' + op, at);
      expect(',');
      const first = readBinding(node.dataType);
      expect(',');
      const second = readBinding(node.dataType);
      if (rule.category === 'comparison') {
        node.in1 = first;
        node.in2 = second;
      } else {
        node.inputs = [first, second];
        while (rule.pins[0].max === undefined && accept(',')) node.inputs.push(readBinding(node.dataType));
        expect('=>');
        node.out = readBinding(node.dataType, true);
      }
    } else if (rule.category === 'transfer' || rule.category === 'conversion') {
      if (rule.category === 'conversion') {
        node.srcType = readName('a source datatype');
        expect(',');
        node.destType = readName('a destination datatype');
        expect(',');
      }
      node.in = readBinding(node.srcType);
      expect('=>');
      const first = readBinding(node.destType, true);
      if (rule.category === 'conversion') node.out = first;
      else {
        node.outputs = [first];
        while (accept(',')) node.outputs.push(readBinding(undefined, true));
      }
    } else fail('Use | for parallel branches or CallFC/CallFB for block calls', at);
    expect(')');
    return [node];
  }

  function primary() {
    if (accept('(')) {
      if (++depth > 128) fail('Too many nested parentheses');
      const group = parallel();
      expect(')');
      depth--;
      return group;
    }
    if (accept('!')) return [{ op: 'Negated', operand: readBinding('Bool') }];
    if (!symbol.test(token.value)) fail('Expected a contact, instruction or parenthesized group');
    // Peek for a call without consuming the symbol used by readBinding.
    if (/^[ \t\r\n]*\(/.test(source.slice(offset))) {
      const at = take();
      expect('(');
      return readInstruction(at);
    }
    return [{ op: 'Contact', operand: readBinding('Bool') }];
  }
  function series() {
    const result = primary();
    while (accept('&')) result.push(...primary());
    return result;
  }
  function parallel() {
    const branches = [series()];
    while (accept('|')) branches.push(series());
    return branches.length === 1 ? branches[0] : [{ op: 'O', branches }];
  }
  function coils() {
    const bracket = accept('[');
    const branches = [];
    do {
      if (!identifier.test(token.value)) fail('Expected a coil');
      const at = take();
      expect('(');
      branches.push(readInstruction(at, true));
    } while (accept(','));
    if (bracket) expect(']');
    return branches.length === 1 ? branches[0] : [{ op: 'O', branches }];
  }

  token = scan();
  const result = token.value === '->' ? [] : parallel();
  if (accept('->')) result.push(...coils());
  if (token.value) fail('Unexpected token ' + JSON.stringify(token.value));
  return result;
}

/** Replace rungText on individual networks. Standard JSON rungs can coexist with text rungs. */
export function expandLadBlockSugar(spec, options = {}) {
  if (!Array.isArray(spec?.networks)) throw new TypeError('Expected a block with a networks array');
  return { ...spec, networks: spec.networks.map((network, index) => {
    if (!Object.hasOwn(network ?? {}, 'rungText')) return network;
    const networkNumber = index + 1;
    try {
      if (Object.hasOwn(network, 'rung')) throw new TypeError('has both rung and rungText');
      const { rungText, ...fields } = network;
      return { ...fields, rung: parseRungExpression(rungText, { interface: spec.interface, ...options }) };
    } catch (error) {
      error.network = networkNumber;
      error.message = 'Network ' + networkNumber + ': ' + error.message;
      throw error;
    }
  }) };
}
