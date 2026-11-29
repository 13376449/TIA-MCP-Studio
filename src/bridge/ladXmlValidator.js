import { LAD_PART_REGISTRY, V16_LAD_PROFILE } from './ladInstructionRegistry.js';

const xmlChar = /^[\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]*$/u;
const entity = /&(?:(amp|lt|gt|quot|apos|#(?:[0-9]+|x[0-9a-fA-F]+));)?/g;
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const namePattern = /[A-Za-z_\p{L}][A-Za-z0-9_.:\p{L}\p{M}-]*/uy;
const xmlSpace = /[ \t\r\n]+/y;
const startTags = new Set(['SW.Blocks.OB', 'SW.Blocks.FC', 'SW.Blocks.FB']);

function parseXml(xml) {
  let offset = xml.startsWith('\uFEFF') ? 1 : 0;
  const document = { children: [], attrs: Object.create(null), text: '' };
  const stack = [document];
  const fail = (message, index = offset) => {
    const lines = xml.slice(0, index).split(/\r\n|\r|\n/);
    throw Object.assign(new SyntaxError(message), { line: lines.length, column: lines.at(-1).length + 1 });
  };
  const starts = (value) => xml.startsWith(value, offset);
  const take = (pattern) => {
    pattern.lastIndex = offset;
    const result = pattern.exec(xml);
    if (result) offset = pattern.lastIndex;
    return result?.[0];
  };
  const skip = () => take(xmlSpace);
  const name = () => take(namePattern) ?? fail('Expected an XML name');
  const consume = (value) => {
    if (!starts(value)) fail('Expected ' + value);
    offset += value.length;
  };
  function decode(value, start) {
    return value.replace(entity, (_, data, at) => {
      if (data === undefined) fail('Invalid XML entity', start + at);
      if (data[0] !== '#') return entities[data];
      const code = data[1] === 'x' ? Number.parseInt(data.slice(2), 16) : Number(data.slice(1));
      if (code > 0x10ffff || !xmlChar.test(String.fromCodePoint(code))) {
        fail('Invalid numeric XML entity', start + at);
      }
      return String.fromCodePoint(code);
    });
  }
  if (!xmlChar.test(xml)) fail('Contains a character forbidden in XML 1.0');
  if (/^<\?xml(?=[ \t\r\n])/.test(xml.slice(offset))) {
    const declaration = /<\?xml[ \t\r\n]+version[ \t\r\n]*=[ \t\r\n]*(?:"1\.0"|'1\.0')(?:[ \t\r\n]+encoding[ \t\r\n]*=[ \t\r\n]*(?:"[A-Za-z][A-Za-z0-9._-]*"|'[A-Za-z][A-Za-z0-9._-]*'))?(?:[ \t\r\n]+standalone[ \t\r\n]*=[ \t\r\n]*(?:"(?:yes|no)"|'(?:yes|no)'))?[ \t\r\n]*\?>/y;
    if (!take(declaration)) fail('Invalid XML declaration');
  }

  while (offset < xml.length) {
    const parent = stack.at(-1);
    if (starts('<!--')) {
      const end = xml.indexOf('-->', offset + 4);
      if (end < 0) fail('Unclosed XML comment');
      const content = xml.slice(offset + 4, end);
      if (content.includes('--') || content.endsWith('-')) fail('Illegal XML comment');
      offset = end + 3;
    } else if (starts('<![CDATA[')) {
      if (parent === document) fail('CDATA outside the document element');
      const end = xml.indexOf(']]>', offset + 9);
      if (end < 0) fail('Unclosed CDATA section');
      parent.text += xml.slice(offset + 9, end);
      offset = end + 3;
    } else if (starts('</')) {
      offset += 2;
      const closing = name();
      skip();
      consume('>');
      if (parent.name !== closing) fail('Unexpected closing tag ' + closing);
      stack.pop();
    } else if (starts('<')) {
      offset++;
      const element = { name: name(), attrs: Object.create(null), children: [], text: '' };
      let spaced = skip();
      while (!starts('>') && !starts('/>')) {
        if (!spaced) fail('Expected whitespace before an attribute');
        const key = name();
        if (Object.hasOwn(element.attrs, key)) fail('Duplicate XML attribute ' + key);
        skip();
        consume('=');
        skip();
        const quote = xml[offset++];
        if (quote !== '"' && quote !== "'") fail('Expected a quoted XML attribute', offset - 1);
        const end = xml.indexOf(quote, offset);
        if (end < 0) fail('Unclosed XML attribute');
        const value = xml.slice(offset, end);
        if (value.includes('<')) fail('Unescaped < in XML attribute');
        element.attrs[key] = decode(value, offset);
        offset = end + 1;
        spaced = skip();
      }
      parent.children.push(element);
      element.namespace = element.attrs.xmlns ?? parent.namespace ?? '';
      if (starts('/>')) offset += 2;
      else {
        consume('>');
        stack.push(element);
      }
    } else {
      const next = xml.indexOf('<', offset);
      const end = next < 0 ? xml.length : next;
      const value = xml.slice(offset, end);
      if (value.includes(']]>')) fail('Unexpected CDATA terminator');
      if (parent === document && /[^ \t\r\n]/.test(value)) fail('Text outside the document element');
      parent.text += decode(value, offset);
      offset = end;
    }
  }
  if (stack.length !== 1) fail('Unclosed XML element ' + stack.at(-1).name);
  if (document.children.length !== 1) fail('Expected exactly one document element');
  return document.children[0];
}

const children = (node, name) => node?.children.filter((child) => child.name === name) ?? [];
const uidValue = (node) => {
  const uid = node.attrs.UId;
  return /^[0-9]+$/.test(uid ?? '') && Number(uid) > 0 && Number(uid) <= 2147483647 ? Number(uid) : undefined;
};

/** Validate the supported V16 LAD SimaticML subset without loading schemas or external entities. */
export function validateLadSimaticMlXml(xml, { profile = {} } = {}) {
  const errors = [];
  const fail = (path, message) => errors.push({ path, message });
  let root;
  try {
    if (typeof xml !== 'string') throw new SyntaxError('Expected an XML string');
    root = parseXml(xml);
  } catch (error) {
    return { valid: false, errors: [{ path: '/', message: error.message,
      ...(error.line === undefined ? {} : { line: error.line, column: error.column }) }] };
  }

  function one(node, name, path) {
    const elements = children(node, name);
    if (elements.length !== 1) fail(path + '/' + name, 'Expected exactly one ' + name);
    return elements[0];
  }
  function expectNamespace(node, namespace, path) {
    if (node && node.namespace !== namespace) fail(path, 'Expected namespace ' + namespace);
  }
  function language(attrs, path) {
    if (one(attrs, 'ProgrammingLanguage', path)?.text.trim() !== 'LAD') {
      fail(path + '/ProgrammingLanguage', 'Expected ProgrammingLanguage LAD');
    }
  }
  function checkNamespaceTree(node, namespace, path) {
    if (!node) return;
    const pending = [node];
    while (pending.length) {
      const child = pending.pop();
      expectNamespace(child, namespace, path + '/' + child.name);
      for (const item of child.children) pending.push(item);
    }
  }

  function checkNetwork(net, path, namespace) {
    if (!net) return;
    expectNamespace(net, namespace, path);
    if (net.children.some(({ name }) => !['Labels', 'Parts', 'Wires'].includes(name))) {
      fail(path, 'Unsupported FlgNet child element');
    }
    for (const node of net.children) checkNamespaceTree(node, namespace, path);
    const parts = one(net, 'Parts', path);
    const wires = one(net, 'Wires', path);
    const definitions = new Map();
    const usedPins = new Map();
    const checks = [];
    const versions = { ...V16_LAD_PROFILE.partVersions, ...profile.partVersions };
    const iecPins = { ...V16_LAD_PROFILE.iecPins, ...profile.iecPins };

    function define(node, at) {
      const uid = uidValue(node);
      if (uid === undefined) fail(at, 'UId must be a positive decimal 32-bit integer');
      else if (definitions.has(uid)) fail(at, 'Duplicate UId ' + uid);
      else definitions.set(uid, node.name);
      return uid;
    }
    function checkInstance(node, at) {
      define(node, at);
      if (!['LocalVariable', 'GlobalVariable'].includes(node.attrs.Scope) ||
        !children(node, 'Component').some(({ attrs }) => attrs.Name?.trim())) {
        fail(at, 'Expected a scoped instance symbol');
      }
    }
    function checkAccess(node, at) {
      switch (node.attrs.Scope) {
        case 'GlobalVariable':
        case 'LocalVariable': {
          const symbol = one(node, 'Symbol', at);
          if (!children(symbol, 'Component').some(({ attrs }) => attrs.Name?.trim())) {
            fail(at, 'Expected an Access symbol component');
          }
          break;
        }
        case 'Address':
          one(node, 'Address', at);
          break;
        case 'LiteralConstant':
        case 'TypedConstant':
          one(one(node, 'Constant', at), 'ConstantValue', at + '/Constant');
          break;
        default:
          fail(at, 'Unsupported Access scope ' + node.attrs.Scope);
      }
    }
    for (const [index, part] of (parts?.children ?? []).entries()) {
      const at = path + '/Parts/' + part.name + '[' + (index + 1) + ']';
      const uid = define(part, at);
      for (const instance of children(part, 'Instance')) checkInstance(instance, at + '/Instance');
      if (part.name === 'Access') {
        checkAccess(part, at);
        continue;
      }
      if (part.name === 'Call') {
        const info = one(part, 'CallInfo', at);
        if (!info) continue;
        if (!['FC', 'FB'].includes(info.attrs.BlockType) || !info.attrs.Name?.trim()) {
          fail(at + '/CallInfo', 'Expected an FC or FB name and BlockType');
        }
        for (const instance of children(info, 'Instance')) checkInstance(instance, at + '/CallInfo/Instance');
        if (info.attrs.BlockType === 'FB') one(info, 'Instance', at + '/CallInfo');
        const pins = ['en', 'eno'];
        for (const param of children(info, 'Parameter')) {
          if (!param.attrs.Name?.trim() || !param.attrs.Type?.trim() ||
            !['Input', 'Output', 'InOut', 'Return'].includes(param.attrs.Section) || pins.includes(param.attrs.Name)) {
            fail(at + '/CallInfo/Parameter', 'Invalid or duplicate call parameter');
          }
          pins.push(param.attrs.Name);
        }
        checks.push({ uid, at, pins, required: ['en', ...pins.slice(2)] });
        continue;
      }
      if (part.name !== 'Part' || !Object.hasOwn(LAD_PART_REGISTRY, part.attrs.Name)) {
        fail(at, 'Unknown LAD part ' + (part.attrs.Name ?? part.name));
        continue;
      }
      const instruction = LAD_PART_REGISTRY[part.attrs.Name];
      const version = versions[instruction.part] ?? undefined;
      if (part.attrs.Version !== version) fail(at, 'Invalid Part Version for ' + instruction.part +
        (version === undefined ? ' (omit Version)' : ', expected ' + version));
      if (instruction.iec) one(part, 'Instance', at);
      if (instruction.equation && !one(part, 'Equation', at)?.text.trim()) fail(at, 'Expected a Calculate equation');
      const templates = children(part, 'TemplateValue');
      const values = new Map();
      for (const { name, type, count, field } of instruction.templates) {
        const matching = templates.filter(({ attrs }) => attrs.Name === name);
        const content = matching[0]?.text.trim();
        const specification = instruction.schema.properties[field];
        if (matching.length !== 1 || matching[0].attrs.Type !== type || !content ||
          (count && (!/^[0-9]+$/.test(content) || Number(content) < specification.minItems ||
            Number(content) > (specification.maxItems ?? 2147483647))) ||
          (!count && ((specification.enum && !specification.enum.includes(content)) ||
            (specification.pattern && !new RegExp(specification.pattern, 'u').test(content))))) {
          fail(at + '/TemplateValue', 'Invalid or missing TemplateValue ' + name);
        } else values.set(name, content);
      }
      if (templates.length > instruction.templates.length) fail(at, 'Unexpected TemplateValue');
      const override = instruction.iec ? iecPins[instruction.op] : undefined;
      const required = [override?.enter ?? instruction.enter].filter(Boolean);
      if (override) required.push(...override.inputs.split(' '));
      const pins = [...required, override?.leave ?? instruction.leave].filter(Boolean);
      if (override) pins.push(...override.outputs.split(' '));
      else {
        for (const binding of instruction.pins) {
          if (binding.prefix) continue;
          if (binding.indexed) {
            // Wire count bounds expansion even when XML declares unreasonable cardinality.
            const count = Number(values.get('Card') ?? binding.min);
            if (count > (wires?.children.length ?? 0)) fail(at, 'Card exceeds available wires');
            for (let i = 1; i <= Math.min(count, wires?.children.length ?? 0); i++) {
              pins.push(binding.indexed + i);
              required.push(binding.indexed + i);
            }
          } else {
            pins.push(binding.field);
            if (!binding.optional) required.push(binding.field);
          }
        }
      }
      if (instruction.kind === 'parallel') {
        const count = Number(values.get('Card'));
        if (count > (parts?.children.length ?? 0)) fail(at, 'Card exceeds available parts');
        for (let i = 1; i <= Math.min(count, parts?.children.length ?? 0); i++) {
          pins.push('in' + i);
          required.push('in' + i);
        }
      }
      checks.push({ uid, at, pins, required });
    }

    let railCount = 0;
    for (const [index, wire] of (wires?.children ?? []).entries()) {
      const at = path + '/Wires/Wire[' + (index + 1) + ']';
      if (wire.name !== 'Wire') fail(at, 'Expected Wire');
      define(wire, at);
      if (wire.children.length < 2) fail(at, 'Wire must have at least two endpoints');
      if (!children(wire, 'NameCon').length) fail(at, 'Wire must connect at least one part or call pin');
      for (const point of wire.children) {
        if (point.children.length || point.text.trim()) fail(at, 'Wire endpoints must be empty elements');
        const uid = uidValue(point);
        if (point.name === 'Powerrail') railCount++;
        else if (point.name === 'OpenCon') define(point, at + '/OpenCon');
        else if (point.name === 'IdentCon') {
          if (definitions.get(uid) !== 'Access') fail(at, 'IdentCon must reference an Access in this network');
        } else if (point.name === 'NameCon') {
          if (!['Part', 'Call'].includes(definitions.get(uid))) fail(at, 'NameCon must reference a Part or Call in this network');
          if (!point.attrs.Name?.trim()) fail(at, 'NameCon must name a pin');
          if (!usedPins.has(uid)) usedPins.set(uid, new Set());
          const pins = usedPins.get(uid);
          if (pins.has(point.attrs.Name)) fail(at, 'Pin appears in more than one wire endpoint: ' + point.attrs.Name);
          pins.add(point.attrs.Name);
        } else if (point.name !== 'Openbranch') fail(at, 'Unsupported wire endpoint ' + point.name);
      }
    }
    if (railCount !== 1) fail(path, 'Expected exactly one Powerrail endpoint');
    for (const { uid, at, pins, required } of checks) {
      const connected = usedPins.get(uid) ?? new Set();
      for (const pin of connected) if (!pins.includes(pin)) fail(at, 'Unknown pin ' + pin);
      for (const pin of required) if (!connected.has(pin)) fail(at, 'Unconnected pin ' + pin);
    }
  }

  if (root.name !== 'Document') fail('/', 'Expected Document root');
  expectNamespace(root, '', '/Document');
  const engineering = one(root, 'Engineering', '/Document');
  expectNamespace(engineering, '', '/Document/Engineering');
  const version = profile.engineeringVersion ?? V16_LAD_PROFILE.engineeringVersion;
  if (engineering?.attrs.version !== version) fail('/Document/Engineering', 'Expected Engineering version ' + version);
  const blocks = root.children.filter(({ name }) => startTags.has(name));
  if (blocks.length !== 1) fail('/Document', 'Expected exactly one LAD OB, FC or FB');
  for (const block of blocks) {
    const path = '/Document/' + block.name;
    expectNamespace(block, '', path);
    const attrs = one(block, 'AttributeList', path);
    language(attrs, path);
    const iface = one(attrs, 'Interface', path);
    const sections = one(iface, 'Sections', path + '/Interface');
    if (sections) expectNamespace(sections, profile.interfaceNamespace ?? V16_LAD_PROFILE.interfaceNamespace, path + '/Interface/Sections');
    const units = children(one(block, 'ObjectList', path), 'SW.Blocks.CompileUnit');
    if (!units.length) fail(path, 'Expected at least one CompileUnit');
    for (const [index, unit] of units.entries()) {
      const at = path + '/CompileUnit[' + (index + 1) + ']';
      const attrs = one(unit, 'AttributeList', at);
      language(attrs, at);
      const source = one(attrs, 'NetworkSource', at);
      checkNetwork(one(source, 'FlgNet', at + '/NetworkSource'), at + '/FlgNet',
        profile.flgNetNamespace ?? V16_LAD_PROFILE.flgNetNamespace);
    }
  }
  return { valid: errors.length === 0, errors };
}
