/**
 * 多格式源码预检模块（支持 SCL / S7DCL / SimaticML XML）
 * 兼容 preflightScl，并支持 autoFix 自动补齐 UTF-8 BOM 与规范换行符
 */

import fs from 'node:fs';
import path from 'node:path';
import { preflightScl } from './preflightScl.js';

/**
 * 根据文件名或内容自动推断源码格式
 * @param {string} content
 * @param {string} [filePath]
 * @returns {'scl' | 's7dcl' | 'xml'}
 */
function detectSourceFormat(content, filePath) {
  if (typeof filePath === 'string' && filePath.trim()) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.xml') return 'xml';
    if (ext === '.s7dcl' || ext === '.dcl') return 's7dcl';
    if (ext === '.scl') return 'scl';
  }
  const trimmed = String(content || '').replace(/^\uFEFF/, '').trimStart();
  if (trimmed.startsWith('<?xml') || trimmed.startsWith('<Document')) {
    return 'xml';
  }
  if (/^\s*\{[^}]*S7_/m.test(trimmed)) {
    return 's7dcl';
  }
  return 'scl';
}

/**
 * 校验 S7DCL 文本格式
 */
function checkS7dcl(rawText, effectiveHasBom, filePath) {
  const errors = [];
  const warnings = [];
  const lines = rawText.split(/\r?\n/);

  if (!rawText.trim()) {
    errors.push({ line: 1, column: 1, code: 'EMPTY_CONTENT', message: 'S7DCL 内容为空。' });
  }

  let nonAsciiCount = 0;
  for (let i = 0; i < lines.length; i += 1) {
    for (let j = 0; j < lines[i].length; j += 1) {
      if (lines[i].charCodeAt(j) > 127) {
        nonAsciiCount += 1;
        if (!effectiveHasBom) {
          errors.push({
            line: i + 1,
            column: j + 1,
            code: 'NON_ASCII_WITHOUT_BOM',
            message: `S7DCL 第 ${i + 1} 行存在非 ASCII 字符但缺少 UTF-8 BOM，导入时可能导致中文属性或注释乱码。`,
          });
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
      message: `检测到 ${nonAsciiCount} 个非 ASCII 字符（已包含 UTF-8 BOM）。`,
    });
  }

  // 检查 S7DCL 属性大括号与块闭合
  let braceDepth = 0;
  const blockStack = [];
  const openWords = new Set(['FUNCTION_BLOCK', 'FUNCTION', 'DATA_BLOCK', 'TYPE', 'STRUCT', 'VAR', 'VAR_INPUT', 'VAR_OUTPUT', 'VAR_IN_OUT', 'VAR_TEMP', 'VAR_STAT']);
  const closeToOpen = new Map([
    ['END_FUNCTION_BLOCK', ['FUNCTION_BLOCK']],
    ['END_FUNCTION', ['FUNCTION']],
    ['END_DATA_BLOCK', ['DATA_BLOCK']],
    ['END_TYPE', ['TYPE']],
    ['END_STRUCT', ['STRUCT']],
    ['END_VAR', ['VAR', 'VAR_INPUT', 'VAR_OUTPUT', 'VAR_IN_OUT', 'VAR_TEMP', 'VAR_STAT']],
  ]);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].replace(/\/\/.*$/, '');
    for (const ch of line) {
      if (ch === '{') braceDepth += 1;
      if (ch === '}') braceDepth -= 1;
      if (braceDepth < 0) {
        errors.push({ line: i + 1, column: 1, code: 'UNEXPECTED_BRACE', message: '检测到多余的右大括号 `}`。' });
        braceDepth = 0;
      }
    }
    const tokens = line.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) || [];
    for (const tok of tokens) {
      const upper = tok.toUpperCase();
      if (openWords.has(upper)) {
        blockStack.push({ keyword: upper, line: i + 1 });
      } else if (closeToOpen.has(upper)) {
        const expected = closeToOpen.get(upper);
        const top = blockStack[blockStack.length - 1];
        if (!top || !expected.includes(top.keyword)) {
          errors.push({
            line: i + 1,
            column: 1,
            code: 'UNEXPECTED_END_BLOCK',
            message: `结束关键字 '${upper}' 缺少匹配的起始块。`,
          });
        } else {
          blockStack.pop();
        }
      }
    }
  }

  if (braceDepth > 0) {
    errors.push({ line: lines.length, column: 1, code: 'UNCLOSED_BRACE', message: 'S7DCL 属性块 `{ ... }` 未闭合。' });
  }
  while (blockStack.length > 0) {
    const item = blockStack.pop();
    errors.push({
      line: item.line,
      column: 1,
      code: 'UNCLOSED_BLOCK',
      message: `S7DCL 块 '${item.keyword}' 未闭合。`,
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

/**
 * 校验 SimaticML XML 格式
 */
function checkXml(rawText, effectiveHasBom, filePath) {
  const errors = [];
  const warnings = [];
  const lines = rawText.split(/\r?\n/);

  if (!rawText.trim()) {
    errors.push({ line: 1, column: 1, code: 'EMPTY_CONTENT', message: 'XML 内容为空。' });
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
        warningCount: 0,
      },
    };
  }

  let nonAsciiCount = 0;
  for (let i = 0; i < lines.length; i += 1) {
    for (let j = 0; j < lines[i].length; j += 1) {
      if (lines[i].charCodeAt(j) > 127) nonAsciiCount += 1;
    }
  }

  const declMatch = /^\s*<\?xml\s+[^>]*encoding=["']([^"']+)["']/i.exec(rawText);
  if (declMatch && declMatch[1].toLowerCase() !== 'utf-8') {
    warnings.push({
      line: 1,
      column: 1,
      code: 'NON_UTF8_XML_DECLARATION',
      message: `XML 声明编码为 '${declMatch[1]}'，博途 Openness 推荐使用 UTF-8 编码。`,
    });
  }

  // 剥离注释与 CDATA 后校验标签配对
  const cleaned = rawText
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\r\n]/g, ' '))
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, (m) => m.replace(/[^\r\n]/g, ' '));

  const tagStack = [];
  const tagRegex = /<(\/?)([A-Za-z_][\w:.-]*)(?:\s[^<>]*?)?(\/?)>/g;
  const cleanedLines = cleaned.split(/\r?\n/);

  for (let i = 0; i < cleanedLines.length; i += 1) {
    const line = cleanedLines[i];
    tagRegex.lastIndex = 0;
    let m;
    while ((m = tagRegex.exec(line)) !== null) {
      const isClose = m[1] === '/';
      const tagName = m[2];
      const isSelfClose = m[3] === '/';
      if (isSelfClose) continue;

      if (!isClose) {
        tagStack.push({ tagName, line: i + 1, column: m.index + 1 });
      } else {
        if (tagStack.length === 0) {
          errors.push({
            line: i + 1,
            column: m.index + 1,
            code: 'UNEXPECTED_CLOSE_TAG',
            message: `多余的 XML 闭合标签 '</${tagName}>'。`,
          });
        } else {
          const top = tagStack[tagStack.length - 1];
          if (top.tagName === tagName) {
            tagStack.pop();
          } else {
            errors.push({
              line: i + 1,
              column: m.index + 1,
              code: 'MISMATCHED_XML_TAG',
              message: `闭合标签 '</${tagName}>' 与第 ${top.line} 行的 '<${top.tagName}>' 不匹配。`,
            });
          }
        }
      }
    }
  }

  while (tagStack.length > 0) {
    const unclosed = tagStack.pop();
    errors.push({
      line: unclosed.line,
      column: unclosed.column,
      code: 'UNCLOSED_XML_TAG',
      message: `XML 标签 '<${unclosed.tagName}>' 未闭合。`,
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

/**
 * 多格式源码静态预检与自动修复
 * @param {object} [options={}]
 * @param {string | Buffer} [options.content]
 * @param {'scl' | 's7dcl' | 'xml' | 'auto'} [options.format='scl']
 * @param {string} [options.filePath]
 * @param {boolean} [options.hasBom]
 * @param {boolean} [options.autoFix=false]
 */
export function preflightSource({
  content,
  format = 'scl',
  filePath,
  hasBom,
  autoFix = false,
} = {}) {
  let rawText = '';
  let detectedBom = false;

  if (Buffer.isBuffer(content)) {
    detectedBom = content.length >= 3 && content[0] === 0xef && content[1] === 0xbb && content[2] === 0xbf;
    rawText = (detectedBom ? content.subarray(3) : content).toString('utf8');
  } else if (typeof content === 'string') {
    if (content.startsWith('\uFEFF')) {
      detectedBom = true;
      rawText = content.slice(1);
    } else {
      rawText = content;
    }
  } else if (typeof filePath === 'string' && filePath.trim() && fs.existsSync(filePath)) {
    const buf = fs.readFileSync(filePath);
    detectedBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
    rawText = (detectedBom ? buf.subarray(3) : buf).toString('utf8');
  }

  const effectiveFormat =
    !format || format === 'auto' ? detectSourceFormat(rawText, filePath) : String(format).toLowerCase();

  let effectiveHasBom = typeof hasBom === 'boolean' ? hasBom : detectedBom;
  let workingText = rawText;
  const appliedFixes = [];

  if (autoFix && rawText.length > 0) {
    // 1. 规范化混用换行符为 \r\n（TIA Portal Windows 标准）并去除行尾空白
    const normalized = rawText
      .split(/\r?\n/)
      .map((line) => line.replace(/[ \t]+$/, ''))
      .join('\r\n');
    if (normalized !== rawText) {
      workingText = normalized;
      appliedFixes.push('NORMALIZED_LINE_ENDINGS');
    }

    // 2. 若包含非 ASCII 字符且缺少 BOM，则自动补齐 UTF-8 BOM
    const hasNonAscii = /[^\x00-\x7F]/.test(workingText);
    if (hasNonAscii && !effectiveHasBom) {
      effectiveHasBom = true;
      appliedFixes.push('ADDED_UTF8_BOM');
    }
  }

  let result;
  if (effectiveFormat === 'xml') {
    result = checkXml(workingText, effectiveHasBom, filePath);
  } else if (effectiveFormat === 's7dcl') {
    result = checkS7dcl(workingText, effectiveHasBom, filePath);
  } else {
    result = preflightScl({ content: workingText, filePath, hasBom: effectiveHasBom });
  }

  const output = {
    ...result,
    format: effectiveFormat,
  };

  if (autoFix) {
    output.appliedFixes = appliedFixes;
    output.fixedContent = `${effectiveHasBom ? '\uFEFF' : ''}${workingText}`;
  }

  return output;
}
