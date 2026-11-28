const SEVERITIES = new Map([
  ['ERROR', 'error'], ['ERR', 'error'], ['FATAL', 'error'], ['CRITICAL', 'error'],
  ['WARNING', 'warning'], ['WARN', 'warning'],
  ['INFO', 'info'], ['INFORMATION', 'info'], ['INFORMATIONAL', 'info'], ['MESSAGE', 'info']
]);
const SEVERITY_COUNTS = ['errorCount', 'warningCount', 'infoCount'];
const MESSAGE_KEYS = ['Message', 'Text', 'Description', 'MessageText', 'AdditionalInformation', 'Information'];
const CHILD_KEYS = ['Messages', 'SubMessages', 'Children', 'Diagnostics', 'Items', 'Results', 'Errors', 'Warnings', 'Infos'];
const CATEGORY_HINTS = [
  {
    category: 'syntax',
    pattern: /\bsyntax\b|\bparse(?:r| error| error)?\b|unexpected (?:token|symbol)|invalid (?:token|syntax)|fehlendes token/i,
    hint: 'Check the instruction spelling, delimiters, operand order, and the compiler location shown.'
  },
  {
    category: 'undefined-symbol',
    pattern: /\bundefined\b|\bundeclared\b|unknown (?:identifier|symbol|variable|tag)|not declared|cannot be resolved/i,
    hint: 'Declare the symbol in the block or HMI tag table, then verify its spelling and scope.'
  },
  {
    category: 'type-mismatch',
    pattern: /\btype mismatch\b|incompatible types?|cannot convert|wrong data.?type|invalid operand type/i,
    hint: 'Compare the instruction pin and variable types, and add an explicit conversion when required.'
  },
  {
    category: 'instance-declaration',
    pattern: /\binstance\b|\b(?:timer|counter)\b.*\b(?:static|declar|db)\b|\b(?:static|declar|db)\b.*\b(?:timer|counter)\b/i,
    hint: 'Declare a compatible IEC instance in FB Static or supply a valid global instance DB.'
  },
  {
    category: 'hmi-binding',
    pattern: /\b(?:hmi|screen|tag|binding|connection)\b.*\b(?:tag|bind|connect|resolve|missing|invalid|unknown|exist)\b|\b(?:tag|binding|connection)\b.*\b(?:hmi|screen|fail|invalid|missing|resolve|unknown)\b/i,
    hint: 'Verify that the referenced HMI tag and PLC connection exist and have compatible data types.'
  },
  {
    category: 'hardware-compilation',
    pattern: /\bhardware\b|\bdevice configuration\b|\bmodule parameter\b|\bfirmware\b|\bprofinet\b|\bprofibus\b/i,
    hint: 'Check the device, module, firmware, and hardware configuration in the project.'
  }
];

const compact = (value) => String(value).trim();

function getValue(object, names) {
  for (const name of names) {
    const key = Object.keys(object).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
    if (key !== undefined && object[key] !== null && object[key] !== '') return object[key];
  }
  return undefined;
}

function severityOf(value) {
  if (typeof value === 'number') {
    if (value >= 0 && value <= 2) return ['info', 'warning', 'error'][value];
    return undefined;
  }
  const normalized = String(value ?? '').trim().toUpperCase().split(/[._\s-]/).at(-1);
  return SEVERITIES.get(normalized);
}

function scalar(value) {
  if (typeof value === 'string' || typeof value === 'number') return compact(value);
  return undefined;
}

function locationValue(value) {
  if (!value || typeof value !== 'object') return { line: undefined, column: undefined, network: undefined };
  const pickNumber = (keys) => {
    const candidate = getValue(value, keys);
    const match = typeof candidate === 'string' ? candidate.match(/\d+/) : undefined;
    const number = typeof candidate === 'number' ? candidate : match ? Number(match[0]) : undefined;
    return Number.isSafeInteger(number) ? number : undefined;
  };
  return {
    line: pickNumber(['Line', 'LineNumber', 'Row']),
    column: pickNumber(['Column', 'ColumnNumber', 'Col']),
    network: pickNumber(['Network', 'NetworkNumber', 'NetworkIndex'])
  };
}

function parseLocation(message) {
  const line = message.match(/\b(?:line|zeile)\s*[:#]?\s*(\d+)(?:\s*[,;:]\s*(?:column|col|spalte)\s*[:#]?\s*(\d+))?/i);
  const network = message.match(/\bnetwork\s*[:#]?\s*(\d+)\b/i);
  return {
    line: line ? Number(line[1]) : undefined,
    column: line?.[2] ? Number(line[2]) : undefined,
    network: network ? Number(network[1]) : undefined
  };
}

function normalizedLocation(location) {
  const result = {};
  if (location.network !== undefined) result.network = location.network;
  if (location.line !== undefined) result.line = location.line;
  if (location.column !== undefined) result.column = location.column;
  return Object.keys(result).length ? result : null;
}

function categoryOf(message, explicit) {
  if (typeof explicit === 'string' && explicit.trim()) return explicit.trim();
  const hmi = CATEGORY_HINTS.find((entry) => entry.category === 'hmi-binding');
  if (hmi.pattern.test(message)) return hmi.category;
  return CATEGORY_HINTS.find((entry) => entry.pattern.test(message))?.category ?? 'compilation';
}

function repairHint(category, message) {
  const matching = CATEGORY_HINTS.find((entry) => entry.category === category);
  if (matching) return matching.hint;
  if (/pin|parameter|argument|operand/i.test(message)) {
    return 'Compare the connected instruction pins with the function or block interface and correct the missing or misnamed connection.';
  }
  return 'Inspect the target, compiler location, and message, then correct the reported project element.';
}

function targetOf(item, message) {
  const explicit = scalar(getValue(item, ['Target', 'ObjectName', 'BlockName', 'ScreenName', 'Block', 'Screen', 'Path']));
  if (explicit) return explicit;
  const qualified = message.match(/\b(PLC|HMI)\s+(?:(block|screen)\s+)?["']?([\p{L}_][\p{L}\p{M}\p{N}_. ]*)["']?/iu);
  if (qualified) return compact(qualified[1] + ' ' + (qualified[2] ? qualified[2] + ' ' : '') + qualified[3]);
  const named = message.match(/\b(?:block|screen|DB)\s+["']?([\p{L}_][\p{L}\p{M}\p{N}_.]*)["']?/iu);
  return named?.[1] ?? null;
}

function codeOf(item, message) {
  const explicit = scalar(getValue(item, ['Code', 'ErrorCode', 'MessageCode', 'ID']));
  if (explicit) return explicit;
  return message.match(/\b(?:C\d{3,6}|S7-\d{3,6}|HMI-\d{3,6}|E\d{3,6})\b/i)?.[0] ?? null;
}

function numericCount(value) {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : undefined;
}

function emptyResult(compiledOk = null) {
  return { errorCount: 0, warningCount: 0, infoCount: 0, compiledOk, diagnostics: [] };
}

/** Normalize nested Openness compiler messages or compiler log text into agent-readable diagnostics. */
export function parseCompileDiagnostics(rawResult) {
  if (typeof rawResult === 'string') {
    if (!rawResult.trim()) return emptyResult();
    const lines = rawResult.split(/\r?\n/).filter(Boolean);
    const diagnostics = [];
    for (const line of lines) {
      const match = line.match(/^\s*(?:\[(Error|Warning|Info)\]|\b(Error|Warning|Info)\b(?:\s+[^\s:]+)*\s*[:\-])\s*(.*)$/i);
      if (!match) continue;
      const message = compact(match[3] || line);
      const severity = severityOf(match[1] || match[2]);
      const category = categoryOf(message);
      const location = parseLocation(message);
      diagnostics.push({
        severity, target: targetOf({}, message), location: normalizedLocation(location),
        code: codeOf({}, message), message, category, repairHint: repairHint(category, message)
      });
    }
    return resultFromDiagnostics(diagnostics, lines.some((line) => /\b(?:compile|compiler)\s+(?:success|succeeded|complete)\b/i.test(line)));
  }
  if (!rawResult || typeof rawResult !== 'object') return emptyResult();

  const diagnostics = [];
  const visited = new Set();
  const metadata = {
    hasMessageContainer: false,
    hasState: false,
    failureState: false,
    counts: { errorCount: undefined, warningCount: undefined, infoCount: undefined }
  };
  const summaryVisited = new Set();
  function collectMetadata(node) {
    if (!node || typeof node !== 'object' || summaryVisited.has(node)) return;
    summaryVisited.add(node);
    if (Array.isArray(node)) {
      for (const child of node) collectMetadata(child);
      return;
    }
    for (const key of CHILD_KEYS) {
      const child = getValue(node, [key]);
      if (child === undefined) continue;
      metadata.hasMessageContainer = true;
      collectMetadata(child);
    }
    for (const count of SEVERITY_COUNTS) {
      const alternate = count === 'errorCount' ? ['ErrorsCount'] : count === 'warningCount' ? ['WarningsCount'] : ['InfoCount', 'InformationCount'];
      const number = numericCount(getValue(node, [count, ...alternate]));
      if (number !== undefined) metadata.counts[count] = Math.max(metadata.counts[count] ?? 0, number);
    }
    const state = getValue(node, ['State', 'Status', 'Succeeded', 'Success']);
    if (state !== undefined) {
      metadata.hasState = true;
      if ((typeof state === 'boolean' && state === false) ||
        /fail|error|abort|not.?success/i.test(String(state))) metadata.failureState = true;
    }
    const knownChildren = new Set(CHILD_KEYS.map((key) => key.toLowerCase()));
    for (const [key, child] of Object.entries(node)) {
      if (!knownChildren.has(key.toLowerCase()) && child && typeof child === 'object') collectMetadata(child);
    }
  }
  collectMetadata(rawResult);

  function walk(node, inheritedSeverity = undefined, inheritedTarget = null, inheritedLocation = {}) {
    if (!node || typeof node !== 'object' || visited.has(node)) return;
    visited.add(node);
    if (Array.isArray(node)) {
      for (const child of node) walk(child, inheritedSeverity, inheritedTarget, inheritedLocation);
      return;
    }
    const severityKeys = ['Severity', 'Level', 'MessageType', 'Kind', 'State'];
    const inherited = severityOf(getValue(node, severityKeys)) ?? inheritedSeverity;
    const nodeTarget = scalar(getValue(node, [
      'Target', 'ObjectName', 'BlockName', 'ScreenName', 'Block', 'Screen', 'Path'
    ])) ?? inheritedTarget;
    const ownLocation = locationValue(node);
    const location = locationValue(getValue(node, ['Location', 'SourceLocation', 'Position']));
    const nodeLocation = {
      line: location.line ?? ownLocation.line ?? inheritedLocation.line,
      column: location.column ?? ownLocation.column ?? inheritedLocation.column,
      network: location.network ?? ownLocation.network ?? inheritedLocation.network
    };
    for (const key of CHILD_KEYS) {
      const value = getValue(node, [key]);
      if (value !== undefined) {
        const containerSeverity = key.toUpperCase() === 'ERRORS' ? 'error'
          : key.toUpperCase() === 'WARNINGS' ? 'warning'
          : key.toUpperCase() === 'INFOS' ? 'info' : inherited;
        walk(value, containerSeverity, nodeTarget, nodeLocation);
      }
    }
    const knownChildren = new Set(CHILD_KEYS.map((key) => key.toLowerCase()));
    for (const [key, child] of Object.entries(node)) {
      if (!knownChildren.has(key.toLowerCase()) && child && typeof child === 'object') {
        walk(child, inherited, nodeTarget, nodeLocation);
      }
    }
    const messageValue = getValue(node, MESSAGE_KEYS);
    const message = scalar(messageValue);
    const severity = severityOf(getValue(node, severityKeys)) ?? inherited;
    if (!message || !severity) return;

    const parsedLocation = parseLocation(message);
    const mergedLocation = {
      line: location.line ?? ownLocation.line ?? parsedLocation.line ?? inheritedLocation.line,
      column: location.column ?? ownLocation.column ?? parsedLocation.column ?? inheritedLocation.column,
      network: location.network ?? ownLocation.network ?? parsedLocation.network ?? inheritedLocation.network
    };
    const category = categoryOf(message, scalar(getValue(node, ['Category', 'Classification'])));
    diagnostics.push({
      severity,
      target: targetOf(node, message) ?? nodeTarget,
      location: normalizedLocation(mergedLocation),
      code: codeOf(node, message),
      message,
      category,
      repairHint: repairHint(category, message)
    });
  }
  walk(rawResult);
  const result = resultFromDiagnostics(deduplicate(diagnostics), null);
  const explicitCounts = {
    errorCount: numericCount(getValue(rawResult, ['ErrorCount', 'ErrorsCount'])),
    warningCount: numericCount(getValue(rawResult, ['WarningCount', 'WarningsCount'])),
    infoCount: numericCount(getValue(rawResult, ['InfoCount', 'InformationCount']))
  };
  for (const key of SEVERITY_COUNTS) {
    if (explicitCounts[key] !== undefined) result[key] = Math.max(result[key], explicitCounts[key]);
  }
  for (const key of SEVERITY_COUNTS) {
    if (metadata.counts[key] !== undefined) result[key] = Math.max(result[key], metadata.counts[key]);
  }
  if (result.errorCount > 0 || metadata.failureState) result.compiledOk = false;
  else if (metadata.hasState || metadata.counts.errorCount !== undefined ||
    metadata.hasMessageContainer || result.diagnostics.length > 0) result.compiledOk = true;
  else result.compiledOk = null;
  return result;
}

function deduplicate(diagnostics) {
  const seen = new Set();
  return diagnostics.filter((item) => {
    const key = JSON.stringify([item.severity, item.target, item.location, item.code, item.message]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function resultFromDiagnostics(diagnostics, hasSuccessMarker) {
  const result = emptyResult();
  result.diagnostics = diagnostics;
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity === 'error') result.errorCount++;
    else if (diagnostic.severity === 'warning') result.warningCount++;
    else if (diagnostic.severity === 'info') result.infoCount++;
  }
  result.compiledOk = result.errorCount === 0;
  if (hasSuccessMarker === false && diagnostics.length === 0) result.compiledOk = null;
  return result;
}
