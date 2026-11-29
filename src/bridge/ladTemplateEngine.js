import fs from 'node:fs';
import { child, children, checkFields, checkIdentifier, editLadText, elements, interfaceMembers,
  nextObjectId, readLadXml, symbolKey, xmlString } from './ladNativeXml.js';

const directory = new URL('../../docs/fixtures/v16-lad/templates/', import.meta.url);
const { templates } = JSON.parse(fs.readFileSync(new URL('manifest.json', directory), 'utf8'));

export function listLadTemplates() {
  return structuredClone(templates);
}

export function instantiateLadTemplate(templateId, parameters = {}, { fragment = false } = {}) {
  const template = templates.find(({ id }) => id === templateId);
  if (!template || (fragment && !template.fragment)) throw new TypeError('Unknown LAD template for this operation: ' + templateId);
  const fields = [
    ...Object.keys(template.slots.symbols), 'title', 'comment',
    ...(fragment ? [] : ['blockName', 'blockNumber']),
    ...(template.slots.callee ? ['callee'] : []),
    ...(template.slots.valueType ? ['valueType'] : []),
  ];
  checkFields(parameters, fields, 'template parameter');
  const model = readLadXml(fs.readFileSync(new URL(template.file, directory), 'utf8'));
  if (model.blockType !== template.blockType || (fragment && model.networks.length !== 1)) {
    throw new Error('Native LAD template does not match its manifest.');
  }
  const renames = new Map();
  for (const [slot, { member }] of Object.entries(template.slots.symbols)) {
    if (!(slot in parameters)) continue;
    checkIdentifier(parameters[slot], slot);
    renames.set(member, parameters[slot]);
  }
  const members = interfaceMembers(model.sections);
  const names = members.map(({ name }) => symbolKey(renames.get(name) ?? name));
  if (new Set(names).size !== names.length) throw new TypeError('Template parameters produce duplicate interface variables.');
  for (const { node, name } of members) {
    if (renames.has(name)) node.setAttribute('Name', renames.get(name));
  }
  for (const { graph } of model.networks) {
    for (const owner of [...elements(graph, 'Access'), ...elements(graph, 'Instance')]) {
      if (owner.getAttribute('Scope') !== 'LocalVariable') continue;
      const component = child(child(owner, 'Symbol') ?? owner, 'Component');
      const name = component?.getAttribute('Name');
      if (renames.has(name)) component.setAttribute('Name', renames.get(name));
    }
  }
  if ('callee' in parameters || 'valueType' in parameters) {
    const call = elements(model.block, 'CallInfo').find((node) => node.getAttribute('Name') === template.slots.callee.name);
    const instance = members.find(({ name }) => name === template.slots.callee.instance);
    if (!call || !instance || instance.dataType !== '"' + template.slots.callee.name + '"') {
      throw new Error('Native LAD callee does not match its manifest.');
    }
    if ('callee' in parameters) {
      checkIdentifier(parameters.callee, 'callee');
      call.setAttribute('Name', parameters.callee);
      instance.node.setAttribute('Datatype', '"' + parameters.callee + '"');
    }
    if ('valueType' in parameters) {
      const { members: valueMembers, pins, allowed } = template.slots.valueType;
      if (!allowed.includes(parameters.valueType)) throw new TypeError('Unsupported template valueType.');
      for (const { node, name } of members) {
        if (valueMembers.includes(name)) node.setAttribute('Datatype', parameters.valueType);
      }
      for (const node of elements(instance.node, 'Member')) {
        if (pins.includes(node.getAttribute('Name'))) node.setAttribute('Datatype', parameters.valueType);
      }
      for (const node of children(call, 'Parameter')) {
        if (pins.includes(node.getAttribute('Name'))) node.setAttribute('Type', parameters.valueType);
      }
    }
  }
  if ('blockName' in parameters) {
    checkIdentifier(parameters.blockName, 'block name');
    child(model.attributes, 'Name').textContent = parameters.blockName;
  }
  if ('blockNumber' in parameters) {
    if (!Number.isInteger(parameters.blockNumber) || parameters.blockNumber < 1 || parameters.blockNumber > 65535) {
      throw new TypeError('blockNumber must be an integer between 1 and 65535.');
    }
    child(model.attributes, 'Number').textContent = String(parameters.blockNumber);
    child(model.attributes, 'AutoNumber').textContent = 'false';
  }
  if ('title' in parameters || 'comment' in parameters) {
    const owner = fragment ? model.networks[0].unit : model.block;
    const allocateId = nextObjectId(model.document);
    if ('title' in parameters) editLadText(owner, 'Title', parameters.title, allocateId);
    if ('comment' in parameters) editLadText(owner, 'Comment', parameters.comment, allocateId);
  }
  return {
    templateId,
    blockName: child(model.attributes, 'Name').textContent,
    blockNumber: Number(child(model.attributes, 'Number').textContent),
    blockType: model.blockType,
    xmlContent: xmlString(model.document),
  };
}
