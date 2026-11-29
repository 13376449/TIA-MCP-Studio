import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

const interfaceNamespace = 'http://www.siemens.com/automation/Openness/SW/Interface/v4';
const networkNamespace = 'http://www.siemens.com/automation/Openness/SW/NetworkSource/FlgNet/v4';
export const identifierPattern = '^[\\p{L}_][\\p{L}\\p{M}\\p{N}_]{0,124}$';
const identifier = new RegExp(identifierPattern, 'u');

export const children = (node, name) => Array.from(node?.childNodes ?? [])
  .filter((child) => child.nodeType === 1 && (!name || child.localName === name));
export const child = (node, name) => children(node, name)[0];
export const elements = (node, name = '*') => Array.from(node.getElementsByTagNameNS('*', name));
export const xmlString = (node) => new XMLSerializer().serializeToString(node);
export const symbolKey = (value) => value.toUpperCase();

export function checkIdentifier(value, label) {
  if (typeof value !== 'string' || !identifier.test(value)) throw new TypeError('Invalid ' + label + ' identifier.');
}

export function checkText(value, label) {
  if (typeof value !== 'string' || value.length > 4000 ||
      /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(value)) {
    throw new TypeError('Invalid ' + label + ' text.');
  }
}

export function checkFields(value, fields, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some((key) => !fields.includes(key))) {
    throw new TypeError('Invalid ' + label + ' fields.');
  }
}

export function readLadXml(xmlContent) {
  if (typeof xmlContent !== 'string' || xmlContent.length > 2_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xmlContent)) {
    throw new TypeError('Expected V16 LAD XML without document type declarations (maximum 2,000,000 characters).');
  }
  const document = new DOMParser({ onError(level, message) { throw new Error(message); } })
    .parseFromString(xmlContent.replace(/^\uFEFF/, ''), 'text/xml');
  const root = document.documentElement;
  const blocks = children(root).filter((node) => /^SW\.Blocks\./.test(node.localName));
  const [block] = blocks;
  const attributes = child(block, 'AttributeList');
  const name = child(attributes, 'Name')?.textContent;
  const number = Number(child(attributes, 'Number')?.textContent);
  const blockType = block?.localName.split('.').at(-1);
  const sections = child(child(attributes, 'Interface'), 'Sections');
  const objects = child(block, 'ObjectList');
  if (root.localName !== 'Document' || child(root, 'Engineering')?.getAttribute('version') !== 'V16' ||
      blocks.length !== 1 || !['FC', 'FB', 'OB'].includes(blockType) ||
      child(attributes, 'ProgrammingLanguage')?.textContent !== 'LAD' || !name ||
      !Number.isInteger(number) || number < 1 || !objects || sections?.namespaceURI !== interfaceNamespace) {
    throw new TypeError('Expected a single V16 LAD FC, FB or OB with an Interface v4.');
  }
  const networks = children(objects, 'SW.Blocks.CompileUnit').map((unit) => {
    const networkAttributes = child(unit, 'AttributeList');
    const graph = child(child(networkAttributes, 'NetworkSource'), 'FlgNet');
    if (graph?.namespaceURI !== networkNamespace || child(networkAttributes, 'ProgrammingLanguage')?.textContent !== 'LAD') {
      throw new TypeError('Expected LAD CompileUnit with FlgNet v4.');
    }
    return { unit, graph };
  });
  return { document, block, attributes, objects, blockType, name, number, sections, networks };
}

export function interfaceMembers(sections) {
  return children(sections, 'Section').flatMap((section) =>
    children(section, 'Member').map((node) => ({
      node, section: section.getAttribute('Name'), name: node.getAttribute('Name'),
      dataType: node.getAttribute('Datatype'),
    })));
}

export function nextObjectId(document) {
  const ids = new Set();
  let highest = -1;
  for (const node of elements(document)) {
    if (!node.hasAttribute('ID')) continue;
    const raw = node.getAttribute('ID');
    const number = Number.parseInt(raw, 16);
    if (!/^[0-9a-f]+$/i.test(raw) || !Number.isSafeInteger(number) || ids.has(number)) {
      throw new TypeError('Expected unique hexadecimal XML object IDs.');
    }
    ids.add(number);
    highest = Math.max(highest, number);
  }
  return () => {
    if (!Number.isSafeInteger(++highest)) throw new RangeError('XML object ID overflow.');
    return highest.toString(16).toUpperCase();
  };
}

export function editLadText(owner, composition, text, allocateId) {
  checkText(text, composition);
  const document = owner.ownerDocument;
  const add = (parent, name, attrs = {}) => {
    const node = document.createElement(name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return parent.appendChild(node);
  };
  const objects = child(owner, 'ObjectList') ?? add(owner, 'ObjectList');
  const entry = children(objects, 'MultilingualText')
    .find((item) => item.getAttribute('CompositionName') === composition)
    ?? add(objects, 'MultilingualText', { ID: allocateId(), CompositionName: composition });
  const translations = child(entry, 'ObjectList') ?? add(entry, 'ObjectList');
  const existingCulture = elements(document, 'Culture')[0]?.textContent ?? 'en-US';
  let item = children(translations, 'MultilingualTextItem').find((node) =>
    child(child(node, 'AttributeList'), 'Culture')?.textContent === existingCulture);
  item ??= children(translations, 'MultilingualTextItem')[0];
  if (!item) {
    item = add(translations, 'MultilingualTextItem', { ID: allocateId(), CompositionName: 'Items' });
    add(add(item, 'AttributeList'), 'Culture').textContent = existingCulture;
  }
  const attributes = child(item, 'AttributeList');
  (child(attributes, 'Text') ?? add(attributes, 'Text')).textContent = text;
}
