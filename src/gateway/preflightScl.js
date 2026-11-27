/**
 * SCL 代码静态预检模块
 * 移植并增强自 upstream/tiaopen-mcp/scripts/preflight-scl.ps1
 * 检测：UTF-8 BOM 与非 ASCII 中文乱码风险、IEC/TIA 保留字冲突、基本块结构闭合
 */

import fs from 'node:fs';

/** IEC 61131-3 / TIA Portal SCL 保留关键字集合 */
const RESERVED_KEYWORDS = new Set([
  'IF', 'THEN', 'ELSIF', 'ELSE', 'END_IF',
  'CASE', 'OF', 'END_CASE',
  'FOR', 'TO', 'BY', 'DO', 'END_FOR',
  'WHILE', 'END_WHILE',
  'REPEAT', 'UNTIL', 'END_REPEAT',
  'CONTINUE', 'EXIT', 'RETURN',
  'AND', 'OR', 'XOR', 'NOT', 'MOD', 'DIV',
  'FUNCTION', 'FUNCTION_BLOCK', 'ORGANIZATION_BLOCK', 'DATA_BLOCK',
  'END_FUNCTION', 'END_FUNCTION_BLOCK', 'END_ORGANIZATION_BLOCK', 'END_DATA_BLOCK',
  'TYPE', 'END_TYPE', 'STRUCT', 'END_STRUCT', 'ARRAY', 'AT',
  'VAR', 'VAR_INPUT', 'VAR_OUTPUT', 'VAR_IN_OUT', 'VAR_TEMP', 'VAR_STAT', 'VAR_GLOBAL', 'VAR_CONSTANT', 'END_VAR',
  'REGION', 'END_REGION', 'BEGIN',
  'TRUE', 'FALSE', 'NULL',
  'BOOL', 'BYTE', 'WORD', 'DWORD', 'LWORD',
  'INT', 'DINT', 'LINT', 'UINT', 'UDINT', 'ULINT', 'SINT', 'USINT',
  'REAL', 'LREAL', 'TIME', 'LTIME', 'DATE', 'TIME_OF_DAY', 'TOD', 'DATE_AND_TIME', 'DT',
  'CHAR', 'WCHAR', 'STRING', 'WSTRING',
  'IN', 'OUT', 'INOUT', 'VOID', 'ANY', 'POINTER', 'REF',
]);

/** 需要成对闭合的 SCL 块关键字映射：结束关键字 -> 起始关键字列表 */
const BLOCK_CLOSE_TO_OPEN = new Map([
  ['END_FUNCTION', ['FUNCTION']],
  ['END_FUNCTION_BLOCK', ['FUNCTION_BLOCK']],
  ['END_ORGANIZATION_BLOCK', ['ORGANIZATION_BLOCK']],
  ['END_DATA_BLOCK', ['DATA_BLOCK']],
  ['END_TYPE', ['TYPE']],
  ['END_STRUCT', ['STRUCT']],
  ['END_VAR', ['VAR', 'VAR_INPUT', 'VAR_OUTPUT', 'VAR_IN_OUT', 'VAR_TEMP', 'VAR_STAT', 'VAR_GLOBAL', 'VAR_CONSTANT']],
  ['END_IF', ['IF']],
  ['END_CASE', ['CASE']],
  ['END_FOR', ['FOR']],
  ['END_WHILE', ['WHILE']],
  ['END_REPEAT', ['REPEAT']],
  ['END_REGION', ['REGION']],
]);

const BLOCK_OPEN_KEYWORDS = new Set([
  'FUNCTION',
  'FUNCTION_BLOCK',
  'ORGANIZATION_BLOCK',
  'DATA_BLOCK',
  'TYPE',
  'STRUCT',
  'VAR',
  'VAR_INPUT',
  'VAR_OUTPUT',
  'VAR_IN_OUT',
  'VAR_TEMP',
  'VAR_STAT',
  'VAR_GLOBAL',
  'VAR_CONSTANT',
  'IF',
  'CASE',
  'FOR',
  'WHILE',
  'REPEAT',
  'REGION',
]);

/**
 * 剥离单行注释、块注释与字符串字面量，同时保留行号与大致字符位置（用空格替代）
 * @param {string} source
 * @returns {{ codeText: string, nonCommentCodeLines: string[] }}
 */
function stripCommentsAndStrings(source) {
  let out = '';
  let inLineComment = false;
  let inBlockComment = false;
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1] ?? '';

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        out += '\n';
      } else {
        out += ch === '\r' ? '\r' : ' ';
      }
      continue;
    }

    if (inBlockComment) {
      if (ch === '*' && next === ')') {
        inBlockComment = false;
        out += '  ';
        i += 1;
      } else {
        out += ch === '\n' || ch === '\r' ? ch : ' ';
      }
      continue;
    }

    if (inSingleQuote) {
      if (ch === '$' && next) {
        out += '  ';
        i += 1;
      } else if (ch === "'") {
        inSingleQuote = false;
        out += ' ';
      } else {
        out += ch === '\n' || ch === '\r' ? ch : ' ';
      }
      continue;
    }

    if (inDoubleQuote) {
      if (ch === '$' && next) {
        out += '  ';
        i += 1;
      } else if (ch === '"') {
        inDoubleQuote = false;
        out += ' ';
      } else {
        out += ch === '\n' || ch === '\r' ? ch : ' ';
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      out += '  ';
      i += 1;
      continue;
    }

    if (ch === '(' && next === '*') {
      inBlockComment = true;
      out += '  ';
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      out += ' ';
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      out += ' ';
      continue;
    }

    out += ch;
  }

  return {
    codeText: out,
    nonCommentCodeLines: out.split(/\r?\n/),
  };
}

/**
 * 执行 SCL 静态预检
 * @param {object} options
 * @param {string | Buffer} [options.content] SCL 文本内容或 Buffer
 * @param {string} [options.filePath] 可选文件路径（当 content 未提供时尝试读取）
 * @param {boolean} [options.hasBom] 是否包含 UTF-8 BOM（未传时自动探测）
 * @returns {{
 *   ok: boolean,
 *   errors: Array<{ line: number, column: number, code: string, message: string }>,
 *   warnings: Array<{ line: number, column: number, code: string, message: string }>,
 *   stats: {
 *     filePath: string | null,
 *     totalLines: number,
 *     nonAsciiCount: number,
 *     hasBom: boolean,
 *     errorCount: number,
 *     warningCount: number
 *   }
 * }}
 */
export function preflightScl({ content, filePath, hasBom } = {}) {
  const errors = [];
  const warnings = [];

  let rawText = '';
  let detectedBom = false;

  if (Buffer.isBuffer(content)) {
    detectedBom =
      content.length >= 3 &&
      content[0] === 0xef &&
      content[1] === 0xbb &&
      content[2] === 0xbf;
    rawText = (detectedBom ? content.subarray(3) : content).toString('utf8');
  } else if (typeof content === 'string') {
    if (content.startsWith('\uFEFF')) {
      detectedBom = true;
      rawText = content.slice(1);
    } else {
      rawText = content;
    }
  } else if (typeof filePath === 'string' && filePath.trim()) {
    const buf = fs.readFileSync(filePath);
    detectedBom =
      buf.length >= 3 &&
      buf[0] === 0xef &&
      buf[1] === 0xbb &&
      buf[2] === 0xbf;
    rawText = (detectedBom ? buf.subarray(3) : buf).toString('utf8');
  }

  const effectiveHasBom = typeof hasBom === 'boolean' ? hasBom : detectedBom;
  const lines = rawText.split(/\r?\n/);

  if (!rawText.trim()) {
    errors.push({
      line: 1,
      column: 1,
      code: 'EMPTY_CONTENT',
      message: 'SCL 内容为空，无法执行导入。',
    });
    return {
      ok: false,
      errors,
      warnings,
      stats: {
        filePath: filePath || null,
        totalLines: lines.length,
        nonAsciiCount: 0,
        hasBom: effectiveHasBom,
        errorCount: errors.length,
        warningCount: warnings.length,
      },
    };
  }

  // 1) 非 ASCII 字符扫描（中文乱码与编码风险检测）
  let nonAsciiCount = 0;
  let firstNonAsciiNoBomReported = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (let j = 0; j < line.length; j += 1) {
      const code = line.charCodeAt(j);
      if (code > 127) {
        nonAsciiCount += 1;
        if (!effectiveHasBom) {
          // 为避免海量刷屏，每行最多报一条或总计精细报告前 20 条，这里按行首非 ASCII 精准记录
          if (!firstNonAsciiNoBomReported || errors.filter((e) => e.code === 'NON_ASCII_WITHOUT_BOM').length < 20) {
            firstNonAsciiNoBomReported = true;
            errors.push({
              line: i + 1,
              column: j + 1,
              code: 'NON_ASCII_WITHOUT_BOM',
              message: `检测到非 ASCII 字符 '${line[j]}' (U+${code.toString(16).toUpperCase().padStart(4, '0')}) 但缺少 UTF-8 BOM，导入博途时极易出现中文乱码或解析失败。请保存为 UTF-8 with BOM 或改用 ASCII。`,
            });
          }
          break;
        }
      }
    }
  }

  if (nonAsciiCount > 0 && effectiveHasBom) {
    warnings.push({
      line: 1,
      column: 1,
      code: 'NON_ASCII_WITH_BOM',
      message: `检测到 ${nonAsciiCount} 个非 ASCII 字符（已包含 UTF-8 BOM）。请确保非 ASCII 字符仅出现在注释或字符串中，避免用于标识符。`,
    });
  }

  // 2) 剥离注释与字符串后的纯代码分析
  const { nonCommentCodeLines } = stripCommentsAndStrings(rawText);

  // 检查代码区（非注释、非字符串）是否仍然存在非 ASCII 标识符
  for (let i = 0; i < nonCommentCodeLines.length; i += 1) {
    const codeLine = nonCommentCodeLines[i];
    for (let j = 0; j < codeLine.length; j += 1) {
      const code = codeLine.charCodeAt(j);
      if (code > 127) {
        errors.push({
          line: i + 1,
          column: j + 1,
          code: 'NON_ASCII_IDENTIFIER',
          message: `代码标识符区域存在非 ASCII 字符 '${codeLine[j]}'，IEC/TIA SCL 标识符仅支持 ASCII 字符。`,
        });
        break;
      }
    }
  }

  // 3) 声明标识符保留字冲突检测：Name : Type（忽略赋值 := 与块头声明行如 FUNCTION "Name" : VOID）
  const declRegex = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(?![=])/;
  const blockHeaderRegex = /^\s*(FUNCTION|FUNCTION_BLOCK|ORGANIZATION_BLOCK|DATA_BLOCK|TYPE)\b/i;
  for (let i = 0; i < nonCommentCodeLines.length; i += 1) {
    const line = nonCommentCodeLines[i];
    if (blockHeaderRegex.test(line)) {
      continue;
    }
    const match = declRegex.exec(line);
    if (match) {
      const ident = match[1];
      const upper = ident.toUpperCase();
      if (RESERVED_KEYWORDS.has(upper)) {
        errors.push({
          line: i + 1,
          column: line.indexOf(ident) + 1,
          code: 'RESERVED_IDENTIFIER',
          message: `标识符 '${ident}' 与 IEC/TIA SCL 保留字冲突，请重命名该变量或参数。`,
        });
      }
    }
  }

  // 4) 基本块结构闭合检查
  const blockStack = [];
  const tokenRegex = /\b([A-Za-z_][A-Za-z0-9_]*)\b/g;

  for (let i = 0; i < nonCommentCodeLines.length; i += 1) {
    const line = nonCommentCodeLines[i];
    tokenRegex.lastIndex = 0;
    let tokenMatch;
    while ((tokenMatch = tokenRegex.exec(line)) !== null) {
      const word = tokenMatch[1].toUpperCase();
      const column = tokenMatch.index + 1;

      if (BLOCK_OPEN_KEYWORDS.has(word)) {
        blockStack.push({ keyword: word, line: i + 1, column });
        continue;
      }

      if (BLOCK_CLOSE_TO_OPEN.has(word)) {
        const expectedOpens = BLOCK_CLOSE_TO_OPEN.get(word);
        if (blockStack.length === 0) {
          errors.push({
            line: i + 1,
            column,
            code: 'UNEXPECTED_END_BLOCK',
            message: `发现多余的结束关键字 '${word}'，缺少对应的起始块声明。`,
          });
          continue;
        }

        const top = blockStack[blockStack.length - 1];
        if (expectedOpens.includes(top.keyword)) {
          blockStack.pop();
        } else {
          // 尝试向上查找匹配项以给出更精准的报错
          const matchIdx = blockStack.findLastIndex((item) => expectedOpens.includes(item.keyword));
          if (matchIdx === -1) {
            errors.push({
              line: i + 1,
              column,
              code: 'UNEXPECTED_END_BLOCK',
              message: `结束关键字 '${word}' 与当前未闭合块 '${top.keyword}'（第 ${top.line} 行）不匹配。`,
            });
          } else {
            while (blockStack.length - 1 > matchIdx) {
              const unclosed = blockStack.pop();
              errors.push({
                line: unclosed.line,
                column: unclosed.column,
                code: 'UNCLOSED_BLOCK',
                message: `代码块 '${unclosed.keyword}' 未正确闭合（缺少对应的 END_*）。`,
              });
            }
            blockStack.pop();
          }
        }
      }
    }
  }

  while (blockStack.length > 0) {
    const unclosed = blockStack.pop();
    errors.push({
      line: unclosed.line,
      column: unclosed.column,
      code: 'UNCLOSED_BLOCK',
      message: `代码块 '${unclosed.keyword}' 未闭合，已到达文件末尾。`,
    });
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      filePath: filePath || null,
      totalLines: lines.length,
      nonAsciiCount,
      hasBom: effectiveHasBom,
      errorCount: errors.length,
      warningCount: warnings.length,
    },
  };
}
