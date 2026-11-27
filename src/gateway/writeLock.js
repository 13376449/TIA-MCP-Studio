/**
 * 单项目写会话互斥锁
 * 防止多个写入工具同时操作同一博途项目导致 Openness 并发异常
 */

import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { ERROR_CODES, GATEWAY_EVENTS } from '../shared/contracts.js';

const DEFAULT_PROJECT_KEY = '__default_project_session__';

/**
 * 规范化项目路径作为锁键名
 * @param {string} [projectPath]
 * @returns {string}
 */
export function normalizeProjectKey(projectPath) {
  if (typeof projectPath !== 'string' || !projectPath.trim()) {
    return DEFAULT_PROJECT_KEY;
  }
  return path.resolve(projectPath.trim()).toLowerCase();
}

export class WriteLockError extends Error {
  /**
   * @param {string} message
   * @param {object} [holder]
   */
  constructor(message, holder = null) {
    super(message);
    this.name = 'WriteLockError';
    this.code = ERROR_CODES.WRITE_LOCK_CONFLICT;
    this.holder = holder;
  }
}

export class ProjectWriteLockManager extends EventEmitter {
  constructor() {
    super();
    /** @type {Map<string, { token: string, projectKey: string, projectPath: string, operation: string, owner: string, acquiredAt: string }>} */
    this.locks = new Map();
  }

  /**
   * 尝试获取指定项目的写会话互斥锁
   * @param {string} [projectPath]
   * @param {{ operation?: string, owner?: string }} [meta={}]
   * @returns {{ token: string, projectKey: string, projectPath: string, operation: string, owner: string, acquiredAt: string }}
   */
  acquire(projectPath, meta = {}) {
    const projectKey = normalizeProjectKey(projectPath);
    const existing = this.locks.get(projectKey);
    if (existing) {
      throw new WriteLockError(
        `项目写会话锁冲突：'${existing.projectPath}' 当前正被操作 '${existing.operation}' 占用（持有者：${existing.owner}，获取时间：${existing.acquiredAt}）。`,
        existing,
      );
    }

    const entry = {
      token: crypto.randomUUID(),
      projectKey,
      projectPath: projectPath && projectPath.trim() ? path.resolve(projectPath.trim()) : DEFAULT_PROJECT_KEY,
      operation: meta.operation || 'unknown',
      owner: meta.owner || 'gateway',
      acquiredAt: new Date().toISOString(),
    };
    this.locks.set(projectKey, entry);
    this.emit(GATEWAY_EVENTS.LOCK_ACQUIRED, entry);
    return entry;
  }

  /**
   * 释放写锁
   * @param {string} [projectPath]
   * @param {string} [token] 若提供则校验 token 一致性
   * @returns {boolean}
   */
  release(projectPath, token) {
    const projectKey = normalizeProjectKey(projectPath);
    const existing = this.locks.get(projectKey);
    if (!existing) {
      return false;
    }
    if (token && existing.token !== token) {
      return false;
    }
    this.locks.delete(projectKey);
    this.emit(GATEWAY_EVENTS.LOCK_RELEASED, existing);
    return true;
  }

  /**
   * 强制释放指定项目锁（用于管理员解锁或异常恢复）
   * @param {string} [projectPath]
   * @returns {boolean}
   */
  forceRelease(projectPath) {
    return this.release(projectPath);
  }

  /**
   * 在写锁保护下执行异步函数，执行完毕自动释放
   * @template T
   * @param {string | undefined} projectPath
   * @param {{ operation?: string, owner?: string }} meta
   * @param {() => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async withLock(projectPath, meta, fn) {
    const lock = this.acquire(projectPath, meta);
    try {
      return await fn(lock);
    } finally {
      this.release(projectPath, lock.token);
    }
  }

  /**
   * 获取当前活跃写锁列表
   * @returns {Array<object>}
   */
  getStatus() {
    return Array.from(this.locks.values()).map((item) => ({ ...item }));
  }
}
