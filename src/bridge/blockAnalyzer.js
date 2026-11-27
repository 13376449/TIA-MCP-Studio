/**
 * 离线 PLC 程序块逻辑解析器（支持 SimaticML XML / S7DCL / SCL）
 * 借鉴 SimaticML 与 DescribeBlockLogic 思路，离线提取接口、网络逻辑表达式与风险触点
 */

const BLOCK_TYPE_MAP = {
  FUNCTION_BLOCK: 'FB',
  FUNCTION: 'FC',
  ORGANIZATION_BLOCK: 'OB',
  DATA_BLOCK: 'DB',
  TYPE: 'UDT'
};

/**
 * 自动识别源码格式
 * @param {string} content
 * @param {string} [format]
 * @param {string} [fileName]
 * @returns {'xml' | 's7dcl' | 'scl'}
 */
function detectSourceFormat(content, format = 'auto', fileName = '') {
  if (format && format !== 'auto') {
    const lower = String(format).toLowerCase();
    if (lower === 'xml' || lower === 's7dcl' || lower === 'scl') {
      return lower;
    }
  }
  const lowerName = String(fileName || '').toLowerCase();
  if (lowerName.endsWith('.xml')) return 'xml';
  if (lowerName.endsWith('.s7dcl')) return 's7dcl';
  if (lowerName.endsWith('.scl')) return 'scl';

  const trimmed = String(content || '').trimStart();
  if (trimmed.startsWith('<')) return 'xml';
  if (/^\s*NETWORK\b/im.test(trimmed) || /\{\s*S7_Optimized_Access/i.test(trimmed) && /\bLAD\b|\bFBD\b|\bContact\b/i.test(trimmed)) {
    return 's7dcl';
  }
  return 'scl';
}

/**
 * 创建空接口结构
 */
function createEmptyInterface() {
  return {
    input: [],
    output: [],
    inOut: [],
    static: [],
    temp: [],
    return: []
  };
}

/**
 * 解析 SimaticML XML 块结构
 */
function parseSimaticXml(content, fileName) {
  const iface = createEmptyInterface();
  const tagsUsed = new Set();
  const networks = [];

  // 块类型与名称
  let blockType = 'UNKNOWN';
  const typeMatch = content.match(/<SW\.Blocks\.(FB|FC|OB|GlobalDB|InstanceDB|ArrayDB)\b/i);
  if (typeMatch) {
    const rawType = typeMatch[1].toUpperCase();
    blockType = rawType.includes('DB') ? 'DB' : rawType;
  }

  const nameMatch = content.match(/<AttributeList>[\s\S]*?<Name>([^<]+)<\/Name>/i);
  const blockName = nameMatch ? nameMatch[1].trim() : (fileName || 'UnnamedBlock');

  const langMatch = content.match(/<ProgrammingLanguage>([^<]+)<\/ProgrammingLanguage>/i);
  const language = langMatch ? langMatch[1].trim().toUpperCase() : 'UNKNOWN';

  // 接口区段映射
  const sectionMap = {
    Input: 'input',
    Output: 'output',
    InOut: 'inOut',
    Static: 'static',
    Temp: 'temp',
    Return: 'return'
  };

  const sectionRegex = /<Section\s+Name="(Input|Output|InOut|Static|Temp|Return)"[^>]*>([\s\S]*?)<\/Section>/gi;
  let secMatch;
  while ((secMatch = sectionRegex.exec(content)) !== null) {
    const targetKey = sectionMap[secMatch[1]];
    if (!targetKey) continue;
    const body = secMatch[2];
    const memberRegex = /<Member\s+[^>]*Name="([^"]+)"[^>]*Datatype="([^"]+)"[^>]*>/gi;
    let memMatch;
    while ((memMatch = memberRegex.exec(body)) !== null) {
      iface[targetKey].push({
        name: memMatch[1],
        type: memMatch[2]
      });
    }
  }

  // CompileUnit 网络逻辑提取
  const cuRegex = /<SW\.Blocks\.CompileUnit\b[^>]*>([\s\S]*?)<\/SW\.Blocks\.CompileUnit>/gi;
  let cuMatch;
  let netIndex = 1;
  while ((cuMatch = cuRegex.exec(content)) !== null) {
    const cuBody = cuMatch[1];
    const titleMatch = cuBody.match(/<Text>([^<]+)<\/Text>/i);
    const title = titleMatch ? titleMatch[1].trim() : `Network ${netIndex}`;

    const symbols = [];
    const compRegex = /<Component\s+Name="([^"]+)"[^>]*>/gi;
    let compMatch;
    while ((compMatch = compRegex.exec(cuBody)) !== null) {
      const sym = compMatch[1].trim();
      if (sym) {
        symbols.push(sym);
        tagsUsed.add(sym);
      }
    }

    const warnings = [];
    // 检测常通/常断强制触点（LiteralConstant TRUE/FALSE 或 AlwaysTRUE/AlwaysFALSE）
    if (/<ConstantValue>\s*(TRUE|FALSE)\s*<\/ConstantValue>/i.test(cuBody)) {
      const constVal = cuBody.match(/<ConstantValue>\s*(TRUE|FALSE)\s*<\/ConstantValue>/i)[1].toUpperCase();
      warnings.push(`检测到常量强制条件 (${constVal})，请核实是否为调试遗留的常通/常断触点。`);
    }
    if (symbols.some((s) => /^(AlwaysTRUE|AlwaysFALSE|Always_True|Always_False)$/i.test(s))) {
      warnings.push('检测到常通/常断标志位引用（AlwaysTRUE / AlwaysFALSE），请确认逻辑意图。');
    }

    const contacts = (cuBody.match(/<Part\s+Name="Contact"/gi) || []).length;
    const coils = (cuBody.match(/<Part\s+Name="Coil"/gi) || []).length;
    const expression = symbols.length > 0
      ? symbols.join(' & ')
      : '(空网络或纯注释)';
    const summary = `包含 ${contacts} 个触点、${coils} 个线圈，涉及变量：${symbols.join(', ') || '无'}`;

    networks.push({
      index: netIndex,
      title,
      summary,
      expression,
      warnings
    });
    netIndex += 1;
  }

  return {
    format: 'xml',
    blockName,
    blockType,
    language,
    interface: iface,
    networks,
    tagsUsed: Array.from(tagsUsed),
    stats: {
      lineCount: content.split(/\r?\n/).length,
      networkCount: networks.length,
      interfaceParamCount: countInterfaceParams(iface),
      warningCount: networks.reduce((sum, n) => sum + n.warnings.length, 0)
    }
  };
}

/**
 * 解析文本型块接口（SCL / S7DCL 共用）
 */
function parseTextInterface(content) {
  const iface = createEmptyInterface();
  const varSectionMap = {
    VAR_INPUT: 'input',
    VAR_OUTPUT: 'output',
    VAR_IN_OUT: 'inOut',
    VAR: 'static',
    VAR_TEMP: 'temp'
  };

  const blockRegex = /\b(VAR_INPUT|VAR_OUTPUT|VAR_IN_OUT|VAR_TEMP|VAR)\b([\s\S]*?)\bEND_VAR\b/gi;
  let match;
  while ((match = blockRegex.exec(content)) !== null) {
    const key = varSectionMap[match[1].toUpperCase()];
    if (!key) continue;
    const lines = match[2].split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.replace(/\/\/.*$/, '').trim();
      if (!line || line.startsWith('{') || line.startsWith('(*')) continue;
      const declMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([^;:=]+)(?:\s*:=\s*([^;]+))?\s*;?/);
      if (declMatch) {
        iface[key].push({
          name: declMatch[1],
          type: declMatch[2].trim(),
          ...(declMatch[3] ? { defaultValue: declMatch[3].trim() } : {})
        });
      }
    }
  }

  return iface;
}

/**
 * 解析 S7DCL / SCL 文本块
 */
function parseTextBlock(content, format, fileName) {
  const headerMatch = content.match(
    /\b(FUNCTION_BLOCK|FUNCTION|ORGANIZATION_BLOCK|DATA_BLOCK|TYPE)\s+"?([A-Za-z_][A-Za-z0-9_]*)"?(?:\s*:\s*([A-Za-z0-9_]+))?/i
  );

  const rawKeyword = headerMatch ? headerMatch[1].toUpperCase() : '';
  const blockType = BLOCK_TYPE_MAP[rawKeyword] || 'UNKNOWN';
  const blockName = headerMatch ? headerMatch[2] : (fileName || 'UnnamedBlock');
  const language = format === 's7dcl' ? 'S7DCL' : (blockType === 'DB' ? 'DB' : 'SCL');

  const iface = parseTextInterface(content);
  const tagsUsed = new Set();
  const networks = [];

  // 剥离接口声明与块头定义，仅保留逻辑体部分
  let bodyPart = content
    .replace(/\b(VAR_INPUT|VAR_OUTPUT|VAR_IN_OUT|VAR_TEMP|VAR)\b[\s\S]*?\bEND_VAR\b/gi, '')
    .replace(/^\s*(?:FUNCTION_BLOCK|FUNCTION|ORGANIZATION_BLOCK|DATA_BLOCK|TYPE)\b[^\r\n]*/gim, '')
    .replace(/^\s*(?:BEGIN|END_FUNCTION_BLOCK|END_FUNCTION|END_ORGANIZATION_BLOCK|END_DATA_BLOCK|END_TYPE)\b[^\r\n]*/gim, '');
  const quotedTagRegex = /"([^"]+)"/g;
  let tagMatch;
  while ((tagMatch = quotedTagRegex.exec(bodyPart)) !== null) {
    if (tagMatch[1] !== blockName) {
      tagsUsed.add(tagMatch[1]);
    }
  }

  // 按 NETWORK 或 REGION 切分逻辑段落
  const networkChunks = bodyPart.split(/(?=^\s*(?:NETWORK|REGION)\b)/gim).filter((chunk) => chunk.trim());

  if (networkChunks.length === 0 && bodyPart.trim()) {
    networkChunks.push(bodyPart);
  }

  let netIndex = 1;
  for (const chunk of networkChunks) {
    const lines = chunk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    let title = `Network ${netIndex}`;
    const firstLineMatch = lines[0].match(/^(?:NETWORK|REGION)\s*(?:TITLE\s*=\s*)?(.*)$/i);
    if (firstLineMatch && firstLineMatch[1]) {
      title = firstLineMatch[1].trim();
    } else if (lines[1] && /^TITLE\s*=\s*(.+)$/i.test(lines[1])) {
      title = lines[1].replace(/^TITLE\s*=\s*/i, '').trim();
    } else if (lines[0].startsWith('//')) {
      title = lines[0].replace(/^\/\/\s*/, '').trim() || title;
    }

    const warnings = [];
    if (/\b(?:IF|ELSIF|WHILE)\s+(TRUE|FALSE)\b/i.test(chunk) || /\b(?:AlwaysTRUE|AlwaysFALSE|Always_True|Always_False)\b/i.test(chunk)) {
      warnings.push('检测到常通/常断强制条件（TRUE/FALSE 或 AlwaysTRUE/AlwaysFALSE），请核实是否存在死分支或强制旁路。');
    }

    const exprLines = lines
      .filter((l) => !/^(?:NETWORK|REGION|END_REGION|BEGIN|END_FUNCTION_BLOCK|END_FUNCTION|END_ORGANIZATION_BLOCK|END_DATA_BLOCK)\b/i.test(l) && !l.startsWith('//'))
      .slice(0, 4);

    const expression = exprLines.join(' ; ') || '(无有效执行语句)';
    const summary = `共 ${lines.length} 行逻辑${warnings.length > 0 ? `，含 ${warnings.length} 条触点/分支警告` : ''}`;

    networks.push({
      index: netIndex,
      title,
      summary,
      expression,
      warnings
    });
    netIndex += 1;
  }

  return {
    format,
    blockName,
    blockType,
    language,
    interface: iface,
    networks,
    tagsUsed: Array.from(tagsUsed),
    stats: {
      lineCount: content.split(/\r?\n/).length,
      networkCount: networks.length,
      interfaceParamCount: countInterfaceParams(iface),
      warningCount: networks.reduce((sum, n) => sum + n.warnings.length, 0)
    }
  };
}

function countInterfaceParams(iface) {
  return (
    iface.input.length +
    iface.output.length +
    iface.inOut.length +
    iface.static.length +
    iface.temp.length +
    iface.return.length
  );
}

/**
 * 离线解析 XML / S7DCL / SCL 块源码
 * @param {object} params
 * @param {string} params.content 块源码内容
 * @param {'auto' | 'xml' | 'scl' | 's7dcl'} [params.format]
 * @param {string} [params.fileName]
 */
export function analyzeBlockSource({ content = '', format = 'auto', fileName = '' } = {}) {
  const sourceText = String(content || '');
  const detectedFormat = detectSourceFormat(sourceText, format, fileName);

  if (!sourceText.trim()) {
    return {
      format: detectedFormat,
      blockName: fileName || 'EmptyBlock',
      blockType: 'UNKNOWN',
      language: 'UNKNOWN',
      interface: createEmptyInterface(),
      networks: [],
      tagsUsed: [],
      stats: {
        lineCount: 0,
        networkCount: 0,
        interfaceParamCount: 0,
        warningCount: 0
      }
    };
  }

  if (detectedFormat === 'xml') {
    return parseSimaticXml(sourceText, fileName);
  }
  return parseTextBlock(sourceText, detectedFormat, fileName);
}
