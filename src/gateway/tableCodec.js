/**
 * 变量表 / 报警表 CSV 与 JSON 双向编解码器
 * 支持 UTF-8 BOM CSV 与结构化 JSON 互转
 */

const DEFAULT_COLUMNS = {
  tags: ['Name', 'DataType', 'LogicalAddress', 'Comment'],
  alarms: ['Name', 'Class', 'TriggerTag', 'AlarmText', 'Priority'],
};

/**
 * 解析 RFC 4180 CSV 文本为二维字符串数组
 * @param {string} text
 * @returns {string[][]}
 */
function parseCsvRows(text) {
  const clean = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 执行变量表 / 报警表数据转换
 * @param {object} options
 * @param {'csv-to-json' | 'json-to-csv'} [options.direction='csv-to-json']
 * @param {'tags' | 'alarms'} [options.kind='tags']
 * @param {string | Array<Record<string, unknown>>} options.data
 * @returns {{
 *   ok: boolean,
 *   rows: Array<Record<string, unknown>>,
 *   csv: string,
 *   count: number,
 *   warnings: string[]
 * }}
 */
export function convertTableData({ direction = 'csv-to-json', kind = 'tags', data } = {}) {
  const warnings = [];
  const tableKind = kind === 'alarms' ? 'alarms' : 'tags';

  if (direction === 'csv-to-json') {
    const rawCsv = Buffer.isBuffer(data) ? data.toString('utf8') : String(data || '');
    if (!rawCsv.trim()) {
      return { ok: false, rows: [], csv: '', count: 0, warnings: ['输入 CSV 内容为空。'] };
    }
    if (/[^\x00-\x7F]/.test(rawCsv) && !rawCsv.startsWith('\uFEFF')) {
      warnings.push('检测到非 ASCII 字符且缺少 UTF-8 BOM，导出给 Excel/博途时建议保留 BOM。');
    }

    const matrix = parseCsvRows(rawCsv);
    if (matrix.length === 0) {
      return { ok: false, rows: [], csv: rawCsv, count: 0, warnings: ['未能解析出有效表头行。'] };
    }

    const headers = matrix[0].map((h) => h.trim());
    const rows = [];
    for (let i = 1; i < matrix.length; i += 1) {
      const record = {};
      for (let j = 0; j < headers.length; j += 1) {
        if (!headers[j]) continue;
        record[headers[j]] = (matrix[i][j] ?? '').trim();
      }
      if (!record.Name) {
        warnings.push(`第 ${i + 1} 行缺少 Name 字段。`);
      }
      rows.push(record);
    }

    return {
      ok: true,
      rows,
      csv: rawCsv.startsWith('\uFEFF') ? rawCsv : `\uFEFF${rawCsv}`,
      count: rows.length,
      warnings,
    };
  }

  if (direction === 'json-to-csv') {
    let parsedRows = data;
    if (typeof data === 'string') {
      try {
        parsedRows = JSON.parse(data);
      } catch (err) {
        return { ok: false, rows: [], csv: '', count: 0, warnings: [`JSON 解析失败：${err.message}`] };
      }
    }

    if (!Array.isArray(parsedRows)) {
      return { ok: false, rows: [], csv: '', count: 0, warnings: ['json-to-csv 要求 data 为对象数组。'] };
    }

    const headerSet = new Set(DEFAULT_COLUMNS[tableKind]);
    for (const item of parsedRows) {
      if (item && typeof item === 'object') {
        for (const key of Object.keys(item)) {
          headerSet.add(key);
        }
      }
    }
    const headers = Array.from(headerSet);
    const lines = [headers.map(escapeCsvCell).join(',')];

    parsedRows.forEach((item, idx) => {
      const obj = item && typeof item === 'object' ? item : {};
      if (!obj.Name) {
        warnings.push(`第 ${idx + 1} 条记录缺少 Name 字段。`);
      }
      if (tableKind === 'alarms' && !obj.AlarmText) {
        warnings.push(`第 ${idx + 1} 条报警记录缺少 AlarmText 字段。`);
      }
      lines.push(headers.map((h) => escapeCsvCell(obj[h])).join(','));
    });

    const csv = `\uFEFF${lines.join('\r\n')}\r\n`;
    return {
      ok: true,
      rows: parsedRows,
      csv,
      count: parsedRows.length,
      warnings,
    };
  }

  return {
    ok: false,
    rows: [],
    csv: '',
    count: 0,
    warnings: [`不支持的转换方向 '${direction}'，请使用 'csv-to-json' 或 'json-to-csv'。`],
  };
}
