/**
 * 写入前安全快照管理器
 * 支持创建、列出与恢复快照（支持 dryRun 与文件备份）
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createSnapshotManager({ snapshotDir = null } = {}) {
  /** @type {Map<string, object>} */
  const snapshots = new Map();

  function loadPersistedSnapshots() {
    if (!snapshotDir || !fs.existsSync(snapshotDir)) return;
    try {
      const files = fs.readdirSync(snapshotDir).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(snapshotDir, file), 'utf8'));
          if (parsed?.id) {
            snapshots.set(parsed.id, parsed);
          }
        } catch {
          // 忽略损坏快照文件
        }
      }
    } catch {
      // 忽略读取异常
    }
  }

  loadPersistedSnapshots();

  function listSnapshots() {
    return Array.from(snapshots.values())
      .map(({ content, ...meta }) => ({
        ...meta,
        hasContent: typeof content === 'string',
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  function createSnapshot({ label = '操作前快照', targetPath = null, content = null, toolName = 'manual' } = {}) {
    let resolvedContent = content;
    if (resolvedContent === null && typeof targetPath === 'string' && targetPath.trim() && fs.existsSync(targetPath)) {
      resolvedContent = fs.readFileSync(targetPath, 'utf8');
    }
    const textContent = typeof resolvedContent === 'string' ? resolvedContent : '';
    const entry = {
      id: crypto.randomUUID(),
      label,
      targetPath: targetPath ? path.resolve(targetPath) : null,
      toolName,
      content: textContent,
      sizeBytes: Buffer.byteLength(textContent, 'utf8'),
      createdAt: new Date().toISOString(),
    };

    snapshots.set(entry.id, entry);

    if (snapshotDir) {
      fs.mkdirSync(snapshotDir, { recursive: true });
      fs.writeFileSync(path.join(snapshotDir, `${entry.id}.json`), JSON.stringify(entry, null, 2), 'utf8');
    }

    const { content: _omitted, ...meta } = entry;
    return { ...meta, hasContent: true };
  }

  function restoreSnapshot(snapshotId, { dryRun = false } = {}) {
    const entry = snapshots.get(snapshotId);
    if (!entry) {
      return {
        ok: false,
        reason: `未找到快照：${snapshotId}`,
      };
    }

    if (dryRun || !entry.targetPath) {
      return {
        ok: true,
        dryRun: true,
        restored: false,
        snapshotId,
        targetPath: entry.targetPath,
        previewContent: entry.content,
        reason: entry.targetPath
          ? `[Dry-Run] 将把快照 '${entry.label}' 恢复至 ${entry.targetPath}`
          : `快照 '${entry.label}' 未绑定目标文件路径，仅返回内容预览。`,
      };
    }

    fs.mkdirSync(path.dirname(entry.targetPath), { recursive: true });
    let backupPath = null;
    if (fs.existsSync(entry.targetPath)) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      backupPath = `${entry.targetPath}.bak.${stamp}`;
      fs.copyFileSync(entry.targetPath, backupPath);
    }

    fs.writeFileSync(entry.targetPath, entry.content, 'utf8');

    return {
      ok: true,
      dryRun: false,
      restored: true,
      snapshotId,
      targetPath: entry.targetPath,
      backupPath,
      reason: `已成功将快照 '${entry.label}' 恢复至 ${entry.targetPath}。`,
    };
  }

  return {
    listSnapshots,
    createSnapshot,
    restoreSnapshot,
  };
}
