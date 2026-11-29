import { LAD_INTERFACE_SECTIONS, validateLadBlockSpec } from './ladSpec.js';

import { LAD_IEC_STATIC_TYPES, V16_LAD_PROFILE } from './ladInstructionRegistry.js';
import { buildLadNetworkIr, routeLadNetworkIr } from './ladIrRouter.js';
import { validateLadSimaticMlXml } from './ladXmlValidator.js';

export { V16_LAD_PROFILE };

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
const template = (Name, Type, value) => element('TemplateValue', { Name, Type }, escapeXml(value));
const scope = { local: 'LocalVariable', global: 'GlobalVariable' };
const fbInstanceSections = new Set(['Input', 'Output', 'InOut', 'Static']);

function serializeNetwork(graph, profile, members) {
  const byKey = new Map(graph.nodes.map((node) => [node.key, node]));
  const resolve = (symbol) => members.get(symbol.toUpperCase());
  const component = (Name) => element('Component', { Name });

  function instance(key) {
    if (key === undefined) return '';
    const { binding, uid } = byKey.get(key);
    return element('Instance', { Scope: scope[binding.scope], UId: uid },
      component(binding.scope === 'local' ? resolve(binding.name) : binding.name));
  }

  function access({ binding, uid }) {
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
      content = element('Symbol', {},
        [binding.scope === 'local' ? resolve(first) : first, ...rest].map(component).join(''));
    }
    return element('Access', { Scope: accessScope, UId: uid }, content);
  }

  function part(node) {
    return element('Part', {
      Name: node.name, Version: profile.partVersions[node.name], UId: node.uid,
      DisabledENO: node.disabledEno ? true : undefined
    }, instance(node.instance) + (node.equation === undefined ? '' : valueElement('Equation', node.equation)) +
      node.templates.map(({ name, type, value }) => template(name, type, value)).join('') +
      (node.negated ? element('Negated', { Name: 'operand' }) : ''));
  }

  function call({ uid, call: info }) {
    const parameters = info.parameters.map(({ name, section, dataType }) =>
      element('Parameter', { Name: name, Section: section, Type: dataType })).join('');
    return element('Call', { UId: uid }, element('CallInfo', { Name: info.name, BlockType: info.blockType },
      instance(info.instance) + parameters));
  }

  const pointXml = {
    rail: () => element('Powerrail'),
    access: ({ uid }) => element('IdentCon', { UId: uid }),
    pin: ({ uid, name }) => element('NameCon', { UId: uid, Name: name }),
    open: ({ uid }) => element('OpenCon', { UId: uid })
  };
  const parts = graph.nodes.filter((node) => node.kind === 'access').map(access)
    .concat(graph.nodes.filter(({ kind }) => kind === 'part' || kind === 'call')
      .map((node) => node.kind === 'part' ? part(node) : call(node)));
  return element('FlgNet', { xmlns: profile.flgNetNamespace },
    element('Parts', {}, parts.join('')) + element('Wires', {}, graph.wires.map(({ uid, points }) =>
      element('Wire', { UId: uid }, points.map((point) => pointXml[point.kind](point)).join(''))).join('')));
}

/** Compile a validated DSL object into deterministic SimaticML without opening TIA Portal. */
export function buildLadBlockXml(spec, { profile = {}, culture = 'en-US', validateXml = false } = {}) {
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
    const iecMembers = ownerSection === 'Static' ? LAD_IEC_STATIC_TYPES[memberSpec.dataType.toUpperCase()] : undefined;
    const attributes = {
      Name: memberSpec.name,
      Datatype: memberSpec.dataType,
      Version: memberSpec.version ?? iecMembers?.version,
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
    const defaultSections = iecMembers ? [{ name: 'None', members: iecMembers.staticMembers.map(([name, dataType]) => ({ name, dataType })) }] : [];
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
        element('NetworkSource', {}, serializeNetwork(routeLadNetworkIr(buildLadNetworkIr(network.rung, configuration)), configuration, members)) +
        valueElement('ProgrammingLanguage', 'LAD')) +
      element('ObjectList', {}, multilingual('Comment', network.comment ?? '') +
        multilingual('Title', network.title ?? '')))).join('');
  const xml = '<?xml version="1.0" encoding="utf-8"?>\n' +
    element('Document', {}, element('Engineering', { version: configuration.engineeringVersion }) +
      element('SW.Blocks.' + blockType, { ID: blockId }, fields +
        element('ObjectList', {}, comment + networks + multilingual('Title', spec.title ?? name)))) + '\n';
  if (validateXml) {
    const result = validateLadSimaticMlXml(xml, { profile: configuration });
    if (!result.valid) throw new TypeError('Invalid LAD SimaticML: ' +
      result.errors.map(({ path, message }) => path + ' ' + message).join('; '));
  }
  return xml;
}
