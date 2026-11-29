import { instructionTemplates, LAD_INSTRUCTION_REGISTRY } from './ladInstructionRegistry.js';

const rail = Object.freeze({ kind: 'rail' });
const pin = (node, name) => ({ kind: 'pin', node, name });

/** Lower a validated rung to graph nodes, pin references and edges. Keys are local to the graph. */
export function buildLadNetworkIr(rung, { iecPins = {} } = {}) {
  const nodes = [];
  const edges = [];
  const openPins = [];
  let nextKey = 0;
  const add = (kind, fields, key = nextKey++) => {
    nodes.push({ key, kind, ...fields });
    return key;
  };
  const connect = (from, to) => edges.push({ from, to });

  function attach(node, name, binding, direction) {
    const access = { kind: 'access', node: add('access', { binding }) };
    const port = pin(node, name);
    if (direction === 'output') connect(port, access);
    else connect(access, port);
  }

  function addPart(rule, node, hasNext) {
    const instance = node.instance ? add('instance', { binding: node.instance }) : undefined;
    return add('part', {
      name: rule.part, instance, templates: instructionTemplates(rule, node),
      equation: rule.equation ? node.equation : undefined,
      negated: rule.negated || node.negated,
      disabledEno: rule.boxEnable && !hasNext
    });
  }

  function addCall(node) {
    const key = nextKey++;
    const call = { name: node.name, blockType: node.op, parameters: node.parameters };
    add('call', { call }, key);
    if (node.instance) call.instance = add('instance', { binding: node.instance });
    for (const parameter of node.parameters) {
      const direction = ['Output', 'Return'].includes(parameter.section) ? 'output' : 'input';
      if (parameter.value) attach(key, parameter.name, parameter.value, direction);
      else openPins.push(pin(key, parameter.name));
    }
    return key;
  }

  function compile(series, source, continues = false) {
    for (const [index, node] of series.entries()) {
      const rule = LAD_INSTRUCTION_REGISTRY[node.op];
      const hasNext = continues || index < series.length - 1;
      if (rule.kind === 'parallel') {
        const ends = node.branches.map((branch) => compile(branch, source, hasNext));
        source = null;
        if (hasNext) {
          const key = addPart(rule, node, hasNext);
          ends.forEach((end, i) => connect(end, pin(key, 'in' + (i + 1))));
          source = pin(key, rule.leave);
        }
        continue;
      }

      if (rule.prefix) {
        const prefix = LAD_INSTRUCTION_REGISTRY[rule.prefix];
        const prefixKey = addPart(prefix, {}, hasNext);
        connect(source, pin(prefixKey, prefix.enter));
        for (const binding of rule.pins.filter(({ prefix }) => prefix)) {
          attach(prefixKey, binding.field, node[binding.field], binding.direction);
        }
        source = pin(prefixKey, prefix.leave);
      }

      const key = rule.kind === 'call' ? addCall(node) : addPart(rule, node, hasNext);
      const override = rule.iec ? iecPins[node.op] : undefined;
      const pins = override ? [
        ...override.inputs.split(' ').map((field) => ({ field, direction: 'input' })),
        ...override.outputs.split(' ').map((field) => ({ field, direction: 'output', optional: true }))
      ] : rule.pins;
      for (const binding of pins) {
        if (binding.prefix) continue;
        const { field, direction, indexed } = binding;
        const wireDirection = binding.accessFirst ? 'input' : direction;
        if (node[field] !== undefined) {
          if (indexed) {
            node[field].forEach((item, i) => attach(key, indexed + (i + 1), item, wireDirection));
          } else attach(key, field, node[field], wireDirection);
        }
        if (binding.optional && binding.open !== false) openPins.push(pin(key, field));
      }
      connect(source, pin(key, override?.enter ?? rule.enter));
      const exit = override ? override.leave : rule.leave;
      source = exit === null || (rule.boxEnable && !hasNext) ? null : pin(key, exit);
    }
    return source;
  }

  compile(rung, rail);
  return { nodes, edges, openPins };
}

/** Allocate network-local UIds and group fan-out edges into wires. */
export function routeLadNetworkIr(ir) {
  let uid = 20;
  const nextUid = () => ++uid;
  const nodes = ir.nodes.map(({ key, ...node }) => ({ key, uid: nextUid(), ...node }));
  const byKey = new Map(nodes.map((node) => [node.key, node]));
  const endpointKey = (point) => point.kind === 'rail' ? 'rail'
    : point.kind + ':' + point.node + ':' + (point.name ?? '');
  const route = ({ kind, node, name }) => kind === 'rail' ? { kind }
    : { kind, uid: byKey.get(node).uid, ...(name === undefined ? {} : { name }) };
  const wires = new Map();
  for (const { from, to } of ir.edges) {
    const key = endpointKey(from);
    if (!wires.has(key)) wires.set(key, [route(from)]);
    wires.get(key).push(route(to));
  }
  for (const point of ir.openPins) {
    const key = endpointKey(point);
    if (!wires.has(key)) wires.set(key, [route(point), { kind: 'open', uid: nextUid() }]);
  }
  const railWire = wires.get('rail');
  wires.delete('rail');
  const ordered = railWire ? [railWire, ...wires.values()] : [...wires.values()];
  return { nodes, wires: ordered.map((points) => ({ uid: nextUid(), points })) };
}
