import { LAD_INTERFACE_SECTIONS, validateLadBlockSpec } from './ladSpec.js';

const swNamespace = 'http://www.siemens.com/automation/Openness/SW/';
export const V16_LAD_PROFILE = Object.freeze({
  engineeringVersion: 'V16',
  interfaceNamespace: swNamespace + 'Interface/v4',
  flgNetNamespace: swNamespace + 'NetworkSource/FlgNet/v4',
  partVersions: Object.freeze(Object.fromEntries([
    'Contact', 'Coil', 'SCoil', 'RCoil', 'O', 'PBox', 'NBox',
    'TON', 'TOF', 'TP', 'CTU', 'CTD', 'CTUD',
    'Eq', 'Ne', 'Gt', 'Ge', 'Lt', 'Le', 'Move', 'Convert', 'Add', 'Sub', 'Mul', 'Div', 'Calc'
  ].map((op) => [op, ['TON', 'TOF', 'TP', 'CTU', 'CTD', 'CTUD'].includes(op) ? '1.0' : null]))),
  iecPins: Object.freeze({
    TON: Object.freeze({ enter: 'IN', leave: 'Q', inputs: 'PT', outputs: 'Q ET' }),
    TOF: Object.freeze({ enter: 'IN', leave: 'Q', inputs: 'PT', outputs: 'Q ET' }),
    TP: Object.freeze({ enter: 'IN', leave: 'Q', inputs: 'PT', outputs: 'Q ET' }),
    CTU: Object.freeze({ enter: 'CU', leave: 'Q', inputs: 'R PV', outputs: 'Q CV' }),
    CTD: Object.freeze({ enter: 'CD', leave: 'Q', inputs: 'LD PV', outputs: 'Q CV' }),
    CTUD: Object.freeze({ enter: 'CU', leave: 'QU', inputs: 'CD R LD PV', outputs: 'QU QD CV' })
  })
});

const escapeXml = (value) => String(value).replace(/[<>&"'\r\n\t]/g, (character) => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
  '\r': '&#13;', '\n': '&#10;', '\t': '&#9;'
})[character]);

function element(name, attributes = {}, content = '') {
  const attrs = Object.entries(attributes).filter(([, value]) => value != null)
    .map(([key, value]) => ' ' + key + '="' + escapeXml(value) + '"').join('');
  return content === '' ? '<' + name + attrs + ' />'
    : '<' + name + attrs + '>' + content + '</' + name + '>';
}

const valueElement = (name, value) => element(name, {}, escapeXml(value));
const pin = (UId, Name) => element('NameCon', { UId, Name });
const template = (Name, Type, value) => element('TemplateValue', { Name, Type }, escapeXml(value));
const equality = new Set(['Eq', 'Ne', 'Gt', 'Ge', 'Lt', 'Le']);
const boxOps = new Set(['Move', 'Convert', 'Add', 'Sub', 'Mul', 'Div', 'Calc']);
const scope = { local: 'LocalVariable', global: 'GlobalVariable' };
const fbInstanceSections = new Set(['Input', 'Output', 'InOut', 'Static']);
const timerMembers = [['PT', 'Time'], ['ET', 'Time'], ['IN', 'Bool'], ['Q', 'Bool']];
const counterMembers = ['CU', 'CD', 'R', 'LD', 'QU', 'QD'].map((name) => [name, 'Bool'])
  .concat([['PV', 'Int'], ['CV', 'Int']]);
const iecStaticMembers = new Map([
  ['TON_TIME', timerMembers], ['TOF_TIME', timerMembers], ['TP_TIME', timerMembers],
  ['CTU_INT', counterMembers], ['CTD_INT', counterMembers], ['CTUD_INT', counterMembers]
]);

function buildNetwork(rung, profile, members) {
  let uid = 20;
  const nextUid = () => ++uid;
  const accesses = [];
  const parts = [];
  const wires = new Map();
  const optionalOutputs = new Set();
  const rail = element('Powerrail');

  function connect(from, to) {
    if (!wires.has(from)) wires.set(from, []);
    wires.get(from).push(to);
  }

  function access(binding) {
    const UId = nextUid();
    let accessScope = scope[binding.scope];
    let content;
    if (binding.scope === 'address') {
      accessScope = 'Address';
      content = element('Address', { Area: binding.area, Type: binding.dataType, BitOffset: binding.bitOffset });
    } else if (binding.scope === 'literal') {
      const isTime = /^(?:L?TIME|L?T)#/i.test(String(binding.value));
      accessScope = isTime ? 'TypedConstant' : 'LiteralConstant';
      content = element('Constant', {},
        (isTime ? '' : valueElement('ConstantType', binding.dataType)) + valueElement('ConstantValue', binding.value));
    } else {
      const [first, ...rest] = binding.path;
      const path = [binding.scope === 'local' ? members.get(first.toUpperCase()) : first, ...rest];
      content = element('Symbol', {}, path.map((Name) => element('Component', { Name })).join(''));
    }
    accesses.push(element('Access', { Scope: accessScope, UId }, content));
    return element('IdentCon', { UId });
  }

  function instance(binding) {
    return element('Instance', { Scope: scope[binding.scope], UId: nextUid() },
      element('Component', { Name: binding.scope === 'local' ? members.get(binding.name.toUpperCase()) : binding.name }));
  }

  function part(Name, content = '', disabled = false) {
    const UId = nextUid();
    parts.push(element('Part', {
      Name, Version: profile.partVersions[Name], UId, DisabledENO: disabled ? true : undefined
    }, content));
    return UId;
  }

  function compile(nodes, source, continues = false) {
    nodes.forEach((node, index) => {
      const { op } = node;
      const hasNext = continues || index < nodes.length - 1;
      if (op === 'O') {
        const ends = node.branches.map((branch) => compile(branch, source, hasNext));
        if (!hasNext) {
          source = null;
        } else {
          const uid = part('O', template('Card', 'Cardinality', ends.length));
          ends.forEach((end, i) => connect(end, pin(uid, 'in' + (i + 1))));
          source = pin(uid, 'out');
        }
        return;
      }

      let uid;
      let entry = 'in';
      let exit = 'out';
      const input = (name, binding) => connect(access(binding), pin(uid, name));
      const output = (name, binding) => connect(pin(uid, name), access(binding));

      if (op === 'Contact' || op === 'Negated' || op.endsWith('Coil')) {
        const negated = op === 'Negated' || node.negated;
        uid = part(op === 'Negated' ? 'Contact' : op, negated ? element('Negated', { Name: 'operand' }) : '');
        input('operand', node.operand);
        if (op.endsWith('Coil')) exit = null;
      } else if (op === 'PBox' || op === 'NBox') {
        const contact = part('Contact');
        connect(source, pin(contact, 'in'));
        connect(access(node.operand), pin(contact, 'operand'));
        source = pin(contact, 'out');
        uid = part(op);
        input('bit', node.bit);
      } else if (Object.hasOwn(profile.iecPins, op)) {
        const rules = profile.iecPins[op];
        uid = part(op, instance(node.instance) + (node.PT
          ? template('time_type', 'Type', node.timeType ?? 'Time')
          : template('value_type', 'Type', node.valueType ?? 'Int')));
        entry = rules.enter;
        exit = rules.leave;
        rules.inputs.split(' ').forEach((name) => input(name, node[name]));
        rules.outputs.split(' ').forEach((name) => {
          if (node[name]) output(name, node[name]);
          optionalOutputs.add(pin(uid, name));
        });
      } else if (equality.has(op)) {
        uid = part(op, template('SrcType', 'Type', node.dataType));
        entry = 'pre';
        input('in1', node.in1);
        input('in2', node.in2);
      } else if (boxOps.has(op)) {
        entry = 'en';
        exit = 'eno';
        let config = '';
        if (op === 'Move') config = template('Card', 'Cardinality', node.outputs.length);
        else if (op === 'Convert') {
          config = template('SrcType', 'Type', node.srcType) + template('DestType', 'Type', node.destType);
        } else {
          if (op === 'Calc') config += valueElement('Equation', node.equation);
          if (['Add', 'Mul', 'Calc'].includes(op)) config += template('Card', 'Cardinality', node.inputs.length);
          config += template('SrcType', 'Type', node.dataType);
        }
        uid = part(op, config, !hasNext);
        if (node.in) input('in', node.in);
        node.inputs?.forEach((binding, i) => input('in' + (i + 1), binding));
        node.outputs?.forEach((binding, i) => output('out' + (i + 1), binding));
        if (node.out) output('out', node.out);
        if (!hasNext) exit = null;
      } else {
        entry = 'en';
        exit = 'eno';
        uid = nextUid();
        const parameters = (node.parameters ?? []).map((parameter) =>
          element('Parameter', { Name: parameter.name, Section: parameter.section, Type: parameter.dataType })).join('');
        parts.push(element('Call', { UId: uid },
          element('CallInfo', { Name: node.name, BlockType: op },
            (node.instance ? instance(node.instance) : '') + parameters)));
        for (const parameter of node.parameters ?? []) {
          if (!parameter.value) optionalOutputs.add(pin(uid, parameter.name));
          else if (parameter.section === 'Output' || parameter.section === 'Return') output(parameter.name, parameter.value);
          else input(parameter.name, parameter.value);
        }
        if (node.eno) output('eno', node.eno);
      }
      connect(source, pin(uid, entry));
      source = exit === null ? null : pin(uid, exit);
    });
    return source;
  }

  compile(rung, rail);
  for (const out of optionalOutputs) {
    if (!wires.has(out)) connect(out, element('OpenCon', { UId: nextUid() }));
  }
  const links = [...wires].sort(([fromA], [fromB]) => Number(fromB === rail) - Number(fromA === rail));
  return element('FlgNet', { xmlns: profile.flgNetNamespace },
    element('Parts', {}, accesses.join('') + parts.join('')) +
    element('Wires', {}, links.map(([from, to]) =>
      element('Wire', { UId: nextUid() }, from + to.join(''))).join('')));
}

/** Compile a validated DSL object into deterministic SimaticML without opening TIA Portal. */
export function buildLadBlockXml(spec, { profile = {}, culture = 'en-US' } = {}) {
  const { valid, errors } = validateLadBlockSpec(spec);
  if (!valid) {
    throw new TypeError('Invalid LAD block specification: ' +
      errors.map(({ path, message }) => path + ' ' + message).join('; '));
  }
  const configuration = {
    ...V16_LAD_PROFILE, ...profile,
    partVersions: { ...V16_LAD_PROFILE.partVersions, ...profile.partVersions },
    iecPins: { ...V16_LAD_PROFILE.iecPins, ...profile.iecPins }
  };
  let objectId = 0;
  const nextId = () => (objectId++).toString(16).toUpperCase();
  const multilingual = (composition, text) =>
    element('MultilingualText', { ID: nextId(), CompositionName: composition },
      element('ObjectList', {},
        element('MultilingualTextItem', { ID: nextId(), CompositionName: 'Items' },
          element('AttributeList', {}, valueElement('Culture', culture) + valueElement('Text', text)))));

  const { blockType, name, number, attributes = {} } = spec;
  const blockId = nextId();
  const iface = spec.interface ?? {};
  const members = new Map(Object.values(iface).flat().map(({ name: memberName }) =>
    [memberName.toUpperCase(), memberName]));
  function interfaceMember(memberSpec, ownerSection) {
    const fbInstanceMember = blockType === 'FB' && fbInstanceSections.has(ownerSection);
    const iecMembers = ownerSection === 'Static' ? iecStaticMembers.get(memberSpec.dataType.toUpperCase()) : undefined;
    const attributes = {
      Name: memberSpec.name,
      Datatype: memberSpec.dataType,
      Version: memberSpec.version ?? (iecMembers ? '1.0' : undefined),
      Remanence: memberSpec.remanence ?? (fbInstanceMember && !memberSpec.dataType.startsWith('"')
        ? 'NonRetain' : undefined),
      Accessibility: memberSpec.accessibility ?? (ownerSection ? 'Public' : undefined)
    };
    const memberFlags = [
      ['ExternalAccessible', memberSpec.externalAccessible ?? (fbInstanceMember ? true : undefined)],
      ['ExternalVisible', memberSpec.externalVisible ?? (fbInstanceMember ? true : undefined)],
      ['ExternalWritable', memberSpec.externalWritable ?? (fbInstanceMember ? true : undefined)],
      ['SetPoint', memberSpec.setPoint ?? (ownerSection === 'Static' ? false : undefined)]
    ].filter(([, value]) => value !== undefined);
    const defaultSections = iecMembers ? [{ name: 'None', members: iecMembers.map(([name, dataType]) => ({ name, dataType })) }] : [];
    const nestedSections = (memberSpec.sections ?? defaultSections).map((section) =>
      element('Section', { Name: section.name },
        section.members.map((nestedMember) => interfaceMember(nestedMember)).join(''))).join('');
    let content = memberFlags.length ? element('AttributeList', {}, memberFlags.map(([name, value]) =>
      element('BooleanAttribute', { Name: name, SystemDefined: true }, value)).join('')) : '';
    if (nestedSections) content += element('Sections', {}, nestedSections);
    if (memberSpec.startValue !== undefined) content += valueElement('StartValue', memberSpec.startValue);
    if (memberSpec.comment !== undefined) {
      content += element('Comment', {}, element('MultiLanguageText', { Lang: culture }, escapeXml(memberSpec.comment)));
    }
    return element('Member', attributes, content);
  }

  const sections = LAD_INTERFACE_SECTIONS[blockType].map((section) => {
    const declarations = iface[section]?.length ? iface[section]
      : section === 'Return' ? [{ name: 'Ret_Val', dataType: 'Void' }] : [];
    return element('Section', { Name: section }, declarations.map((member) =>
      interfaceMember(member, section)).join(''));
  }).join('');

  const fields = element('AttributeList', {},
    valueElement('AutoNumber', false) +
    valueElement('HeaderAuthor', attributes.author ?? '') +
    valueElement('HeaderFamily', attributes.family ?? '') +
    valueElement('HeaderVersion', attributes.headerVersion ?? '0.1') +
    element('Interface', {}, element('Sections', { xmlns: configuration.interfaceNamespace }, sections)) +
    valueElement('IsIECCheckEnabled', attributes.iecCheck ?? false) +
    valueElement('MemoryLayout', attributes.memoryLayout ?? 'Optimized') +
    valueElement('Name', name) + valueElement('Number', number) + valueElement('ProgrammingLanguage', 'LAD') +
    (blockType === 'OB' ? valueElement('SecondaryType', attributes.secondaryType ?? 'ProgramCycle') : '') +
    valueElement('SetENOAutomatically', attributes.setENOAutomatically ?? false));
  const comment = multilingual('Comment', spec.comment ?? '');
  const networks = spec.networks.map((network) =>
    element('SW.Blocks.CompileUnit', { ID: nextId(), CompositionName: 'CompileUnits' },
      element('AttributeList', {},
        element('NetworkSource', {}, buildNetwork(network.rung, configuration, members)) +
        valueElement('ProgrammingLanguage', 'LAD')) +
      element('ObjectList', {}, multilingual('Comment', network.comment ?? '') +
        multilingual('Title', network.title ?? '')))).join('');
  return '<?xml version="1.0" encoding="utf-8"?>\n' +
    element('Document', {}, element('Engineering', { version: configuration.engineeringVersion }) +
      element('SW.Blocks.' + blockType, { ID: blockId }, fields +
        element('ObjectList', {}, comment + networks + multilingual('Title', spec.title ?? name)))) + '\n';
}
