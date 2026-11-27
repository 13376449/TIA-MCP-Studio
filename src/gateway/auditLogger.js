/**
 * 结构化审计日志与报告导出器
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createAuditLogger({ auditDir = null, maxEntries = 1000 } = {}) {
  /** @type {Array<object>} */
  const entries = [];

  function record({ level = 'info', category = 'audit', mode = 'read-only', toolName = null, message = '', meta = {} } = {}) {
    const entry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      level,
      category,
      mode,
      toolName,
      message,
      meta,
    };
    entries.push(entry);
    if (entries.length > maxEntries) {
      entries.shift();
    }

    if (auditDir) {
      try {
        fs.mkdirSync(auditDir, { recursive: true });
        fs.appendFileSync(path.join(auditDir, 'audit.jsonl'), `${JSON.stringify(entry)}\n`, 'utf8');
      } catch {
        // 避免审计落盘失败阻塞主流程
      }
    }

    return entry;
  }

  function getAuditTrail({ limit = 100, level, mode, toolName } = {}) {
    const filtered = entries.filter((item) => {
      if (level && item.level !== level) return false;
      if (mode && item.mode !== mode) return false;
      if (toolName && item.toolName !== toolName) return false;
      return true;
    });
    if (limit <= 0) return [];
    return filtered.slice(-limit);
  }

  function exportAuditReport(format = 'markdown') {
    if (format === 'json') {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          total: entries.length,
          entries,
        },
        null,
        2,
      );
    }

    const lines = [
      '# TIA MCP Studio 操作审计报告',
      '',
      `- 导出时间：${new Date().toISOString()}`,
      `- 记录总数：${entries.length}`,
      '',
      '| 时间 | 级别 | 安全模式 | 工具名称 | 详情 |',
      '| :--- | :--- | :--- | :--- | :--- |',
    ];

    for (const item of entries) {
      const safeMsg = String(item.message || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
      lines.push(`| ${item.timestamp} | ${item.level} | ${item.mode || '-'} | ${item.toolName || '-'} | ${safeMsg} |`);
    }

    return `${lines.join('\n')}\n`;
  }

  return {
    record,
    getAuditTrail,
    exportAuditReport,
  };
}
