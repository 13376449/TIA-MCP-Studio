import { analyzeBlockSource } from './blockAnalyzer.js';
import { instantiateLadTemplate } from './ladTemplateEngine.js';
import { child, children, checkFields, checkIdentifier, editLadText, elements, interfaceMembers,
  nextObjectId, readLadXml, symbolKey, xmlString } from './ladNativeXml.js';

const scopes = { local: 'LocalVariable', global: 'GlobalVariable' };
const localSections = {
  FC: ['Input', 'Output', 'InOut', 'Temp', 'Constant', 'Return'],
  FB: ['Input', 'Output', 'InOut', 'Static', 'Temp', 'Constant'],
  OB: ['Temp', 'Constant'],
};

function operandPath(value, label) {
  const parts = Array.isArray(value) ? value : [value];
  if (!parts.length || parts.length > 16) throw new TypeError('Invalid ' + label + ' path.');
  for (const segment of parts) checkIdentifier(segment, label);
  return parts;
}

function replaceOperand(model, network, edit) {
  if (!Object.hasOwn(scopes, edit.scope)) throw new TypeError('Operand scope must be local or global.');
  const from = operandPath(edit.from, 'source operand');
  const to = operandPath(edit.to, 'replacement operand');
  if (edit.accessUid !== undefined && (!Number.isSafeInteger(edit.accessUid) || edit.accessUid < 0)) {
    throw new TypeError('accessUid must be a nonnegative integer.');
  }
  if (edit.scope === 'local') {
    // Native nested or indexed operands require knowledge of UDT/array layout.
    if (from.length !== 1 || to.length !== 1) throw new TypeError('Local replacement requires scalar interface members.');
    const members = interfaceMembers(model.sections);
    const original = members.find(({ name }) => symbolKey(name) === symbolKey(from[0]));
    const target = members.find(({ name }) => symbolKey(name) === symbolKey(to[0]));
    if (!original || !target || symbolKey(original.dataType) !== symbolKey(target.dataType) ||
        children(original.node, 'Sections').length || children(target.node, 'Sections').length) {
      throw new TypeError('Local replacement requires two declared scalar interface members of the same type.');
    }
  }
  const matches = elements(network.graph, 'Access').filter((access) => {
    if (access.getAttribute('Scope') !== scopes[edit.scope] ||
        (edit.accessUid !== undefined && Number(access.getAttribute('UId')) !== edit.accessUid)) return false;
    const symbol = child(access, 'Symbol');
    const components = children(symbol);
    return components.length === from.length && components.every((component, index) =>
      component.localName === 'Component' && !children(component).length &&
      symbolKey(component.getAttribute('Name')) === symbolKey(from[index]));
  });
  if (!matches.length) throw new TypeError('No matching operand Access in network ' + edit.network + '.');
  for (const access of matches) {
    const symbol = child(access, 'Symbol');
    const components = children(symbol, 'Component');
    for (const [index, name] of to.entries()) {
      const component = components[index] ?? model.document.createElementNS(network.graph.namespaceURI, 'Component');
      component.setAttribute('Name', name);
      if (!components[index]) symbol.appendChild(component);
    }
    for (const component of components.slice(to.length)) symbol.removeChild(component);
  }
  return { op: edit.op, network: edit.network, scope: edit.scope, from, to, replaced: matches.length };
}

function appendNetwork(model, edit, allocateId) {
  const template = instantiateLadTemplate(edit.templateId, edit.parameters, { fragment: true });
  const source = readLadXml(template.xmlContent);
  const members = interfaceMembers(model.sections);
  const addedMembers = [];
  for (const item of interfaceMembers(source.sections)) {
    if (!localSections[model.blockType].includes(item.section)) {
      throw new TypeError('Template section ' + item.section + ' is incompatible with ' + model.blockType + '.');
    }
    const existing = members.find(({ name }) => symbolKey(name) === symbolKey(item.name));
    if (existing) {
      if (existing.section !== item.section || symbolKey(existing.dataType) !== symbolKey(item.dataType)) {
        throw new TypeError('Conflicting interface member ' + item.name + '.');
      }
      if (existing.name !== item.name) {
        for (const access of elements(source.networks[0].graph, 'Access')) {
          const component = child(child(access, 'Symbol'), 'Component');
          if (access.getAttribute('Scope') === 'LocalVariable' && component?.getAttribute('Name') === item.name) {
            component.setAttribute('Name', existing.name);
          }
        }
      }
      continue;
    }
    const section = children(model.sections, 'Section').find((node) => node.getAttribute('Name') === item.section);
    if (!section) throw new TypeError('Target Interface does not contain the template section ' + item.section + '.');
    const member = model.document.importNode(item.node, true);
    for (const node of [member, ...elements(member)]) {
      if (node.hasAttribute('ID')) node.setAttribute('ID', allocateId());
    }
    section.appendChild(member);
    addedMembers.push({ section: item.section, name: item.name, dataType: item.dataType });
  }
  const unit = model.document.importNode(source.networks[0].unit, true);
  for (const node of [unit, ...elements(unit)]) {
    if (node.hasAttribute('ID')) node.setAttribute('ID', allocateId());
  }
  const graph = child(child(child(unit, 'AttributeList'), 'NetworkSource'), 'FlgNet');
  // FlgNet UIds are network-local. Allocate above all existing UIds and preserve every connector.
  let highestUid = 0;
  for (const network of model.networks) {
    for (const node of elements(network.graph)) {
      if (node.hasAttribute('UId')) highestUid = Math.max(highestUid, readUid(node));
    }
  }
  const uids = new Map();
  for (const node of elements(graph)) {
    if (!node.hasAttribute('UId')) continue;
    const original = readUid(node);
    if (!uids.has(original)) uids.set(original, ++highestUid);
    if (!Number.isSafeInteger(highestUid)) throw new RangeError('Network UId overflow.');
    node.setAttribute('UId', String(uids.get(original)));
  }
  const culture = elements(model.block, 'Culture')[0]?.textContent;
  if (culture) {
    for (const node of elements(unit, 'Culture')) node.textContent = culture;
  }
  const last = model.networks.at(-1)?.unit;
  const before = last ? last.nextSibling : children(model.objects, 'MultilingualText')
    .find((node) => node.getAttribute('CompositionName') === 'Title');
  model.objects.insertBefore(unit, before ?? null);
  model.networks.push({ unit, graph });
  return { op: edit.op, templateId: edit.templateId, network: model.networks.length, id: unit.getAttribute('ID'), addedMembers };
}

function readUid(node) {
  const raw = node.getAttribute('UId');
  const number = Number(raw);
  if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(number)) throw new TypeError('Expected a decimal network UId.');
  return number;
}

export function inspectLadBlock(xmlContent) {
  return describe(readLadXml(xmlContent));
}

function describe(model) {
  return {
    blockName: model.name,
    blockNumber: model.number,
    blockType: model.blockType,
    interface: interfaceMembers(model.sections).map(({ node, ...member }) => member),
    networks: model.networks.map(({ unit, graph }, index) => {
      const text = (composition) => {
        const entry = children(child(unit, 'ObjectList'), 'MultilingualText')
          .find((item) => item.getAttribute('CompositionName') === composition);
        return entry ? elements(entry, 'Text')[0]?.textContent ?? '' : '';
      };
      return {
        index: index + 1, id: unit.getAttribute('ID'), title: text('Title'), comment: text('Comment'),
        operands: elements(graph, 'Access').filter((access) => child(access, 'Symbol')).map((access) => ({
          uid: readUid(access), scope: access.getAttribute('Scope'),
          path: children(child(access, 'Symbol'), 'Component').map((node) => node.getAttribute('Name')),
        })),
      };
    }),
  };
}

export function patchLadBlock(xmlContent, operations) {
  const model = readLadXml(xmlContent);
  if (!Array.isArray(operations) || !operations.length || operations.length > 100) {
    throw new TypeError('Provide 1–100 LAD patch operations.');
  }
  const allocateId = nextObjectId(model.document);
  const changes = operations.map((edit) => {
    if (edit?.op === 'appendNetwork') {
      checkFields(edit, ['op', 'templateId', 'parameters'], 'appendNetwork');
      return appendNetwork(model, edit, allocateId);
    }
    const network = Number.isInteger(edit?.network) && model.networks[edit.network - 1];
    if (!network) throw new TypeError('Use an existing 1-based LAD network index.');
    if (edit.op === 'replaceOperand') {
      checkFields(edit, ['op', 'network', 'scope', 'from', 'to', 'accessUid'], 'replaceOperand');
      return replaceOperand(model, network, edit);
    }
    if (edit.op === 'setNetworkText') {
      checkFields(edit, ['op', 'network', 'title', 'comment'], 'setNetworkText');
      if (!('title' in edit) && !('comment' in edit)) throw new TypeError('Provide a network title or comment.');
      if ('title' in edit) editLadText(network.unit, 'Title', edit.title, allocateId);
      if ('comment' in edit) editLadText(network.unit, 'Comment', edit.comment, allocateId);
      return { op: edit.op, network: edit.network };
    }
    throw new TypeError('Unknown LAD patch operation.');
  });
  const patchedXml = xmlString(model.document);
  return {
    ...describe(model), changes, xmlContent: patchedXml,
    analysis: analyzeBlockSource({ content: patchedXml, format: 'xml' }),
  };
}
