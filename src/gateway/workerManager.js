/**
 * 预编译 .NET Worker 进程管理器
 * 负责拉起并守护 TiaMcpServer.exe（支持路由切换、JSON-RPC 2.0 通信、请求超时保护与崩溃自动重启）
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { ERROR_CODES, WORKER_STATES } from '../shared/contracts.js';

export class WorkerManager extends EventEmitter {
  /**
   * @param {object} [options={}]
   * @param {string} [options.studioRoot]
   * @param {number} [options.requestTimeoutMs=30000]
   * @param {number} [options.maxRestarts=3]
   * @param {number} [options.restartDelayMs=300]
   * @param {boolean} [options.skipHandshake=false]
   * @param {(spec: { executablePath: string, args: string[], cwd: string, env: object }) => object} [options.workerFactory]
   */
  constructor(options = {}) {
    super();
    this.studioRoot = options.studioRoot || process.cwd();
    this.requestTimeoutMs = options.requestTimeoutMs ?? 30000;
    this.maxRestarts = options.maxRestarts ?? 3;
    this.restartDelayMs = options.restartDelayMs ?? 300;
    this.skipHandshake = Boolean(options.skipHandshake);
    this.workerFactory = typeof options.workerFactory === 'function' ? options.workerFactory : null;

    this.state = WORKER_STATES.STOPPED;
    this.process = null;
    this.rl = null;
    this.nextId = 1;
    this.pendingRequests = new Map();
    this.manualStop = false;
    this.restartCount = 0;
    this.restartTimer = null;
    this.lastRoute = null;
    this.startedAt = null;
    this.lastError = null;
  }

  /**
   * 发射日志事件
   * @param {'info' | 'warn' | 'error' | 'debug'} level
   * @param {string} message
   * @param {object} [meta]
   */
  _log(level, message, meta = {}) {
    this.emit('log', {
      level,
      category: 'worker',
      message,
      meta,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * 更新状态并广播事件
   * @param {string} nextState
   */
  _setState(nextState) {
    this.state = nextState;
    this.emit('state', this.getStatus());
  }

  /**
   * 获取 Worker 当前状态摘要
   */
  getStatus() {
    return {
      state: this.state,
      pid: this.process?.pid ?? null,
      restartCount: this.restartCount,
      maxRestarts: this.maxRestarts,
      startedAt: this.startedAt,
      lastError: this.lastError,
      route: this.lastRoute,
    };
  }

  /**
   * 启动 Worker 进程
   * @param {object} [routeOptions]
   * @returns {Promise<object>}
   */
  async start(routeOptions = {}) {
    if (this.state === WORKER_STATES.RUNNING && this.process) {
      return this.getStatus();
    }

    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    const defaultExe = path.resolve(
      this.studioRoot,
      'upstream',
      'TIA_Portal_Openness_MCP',
      'runtime',
      'v21',
      'TiaMcpServer.exe',
    );

    const route = {
      matchedVersion: routeOptions.matchedVersion ?? 21,
      slotKey: routeOptions.slotKey || 'v21',
      engineType: routeOptions.engineType || 'openness-mcp-v21',
      executablePath: routeOptions.executablePath
        ? path.isAbsolute(routeOptions.executablePath)
          ? routeOptions.executablePath
          : path.resolve(this.studioRoot, routeOptions.executablePath)
        : defaultExe,
      args: Array.isArray(routeOptions.args) ? [...routeOptions.args] : ['--tia-major-version', '21'],
      opennessPath: routeOptions.opennessPath || null,
    };

    this.lastRoute = route;
    this.manualStop = false;
    this.lastError = null;

    if (!this.workerFactory && !fs.existsSync(route.executablePath)) {
      const msg = `找不到预编译 Worker 可执行文件：${route.executablePath}`;
      this.lastError = msg;
      this._setState(WORKER_STATES.ERROR);
      this._log('error', msg, { executablePath: route.executablePath });
      const err = new Error(msg);
      err.code = ERROR_CODES.WORKER_START_FAILED;
      throw err;
    }

    this._setState(WORKER_STATES.STARTING);
    this._log('info', `正在启动 Openness Worker（版本 V${route.matchedVersion ?? '未知'}）...`, {
      executablePath: route.executablePath,
      args: route.args,
    });

    const cwd = path.dirname(route.executablePath);
    const childEnv = {
      ...process.env,
      ...(routeOptions.env || {}),
    };

    const child = this.workerFactory
      ? this.workerFactory({
          executablePath: route.executablePath,
          args: route.args,
          cwd,
          env: childEnv,
        })
      : spawn(route.executablePath, route.args, {
          cwd,
          env: childEnv,
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
        });

    this.process = child;
    this.startedAt = new Date().toISOString();

    if (child.stdout) {
      this.rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
      this.rl.on('line', (line) => this._handleStdoutLine(line));
    }

    if (child.stderr) {
      child.stderr.on('data', (chunk) => {
        const text = String(chunk).trim();
        if (text) {
          for (const line of text.split(/\r?\n/)) {
            if (line.trim()) {
              this._log('debug', `[Worker stderr] ${line.trim()}`);
            }
          }
        }
      });
    }

    child.on('error', (err) => {
      this.lastError = err.message;
      this._log('error', `Worker 进程异常：${err.message}`);
    });

    child.on('exit', (code, signal) => {
      this._handleExit(code, signal, child);
    });

    if (!this.skipHandshake) {
      try {
        await this.sendRequest(
          'initialize',
          {
            protocolVersion: '2024-11-05',
            capabilities: {},
            clientInfo: { name: 'tia-mcp-studio-gateway', version: '0.1.0' },
          },
          { allowDuringStart: true },
        );
        this.sendNotification('notifications/initialized', {});
      } catch (err) {
        this._log('error', `Worker MCP 握手失败：${err.message}`);
        await this.stop();
        this.lastError = err.message;
        this._setState(WORKER_STATES.ERROR);
        throw err;
      }
    }

    this._setState(WORKER_STATES.RUNNING);
    this._log('info', `Openness Worker 已就绪（PID: ${child.pid ?? 'mock'}）。`);
    return this.getStatus();
  }

  /**
   * 停止 Worker 进程
   * @returns {Promise<object>}
   */
  async stop() {
    this.manualStop = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    this._rejectAllPending(new Error('Worker 已被主动停止'));

    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }

    const proc = this.process;
    this.process = null;

    if (proc && typeof proc.kill === 'function') {
      try {
        proc.kill();
      } catch {
        // 忽略已退出进程的 kill 异常
      }
    }

    this.restartCount = 0;
    this._setState(WORKER_STATES.STOPPED);
    this._log('info', 'Openness Worker 已停止。');
    return this.getStatus();
  }

  /**
   * 重启 Worker 进程
   * @param {object} [routeOptions]
   * @returns {Promise<object>}
   */
  async restart(routeOptions) {
    const targetRoute = routeOptions || this.lastRoute || {};
    await this.stop();
    return this.start(targetRoute);
  }

  /**
   * 发送 JSON-RPC 2.0 请求并等待响应（带超时保护）
   * @param {string} method
   * @param {object} [params={}]
   * @param {{ timeoutMs?: number, allowDuringStart?: boolean }} [options={}]
   * @returns {Promise<any>}
   */
  sendRequest(method, params = {}, options = {}) {
    const canSend =
      this.process &&
      this.process.stdin &&
      (this.state === WORKER_STATES.RUNNING ||
        (options.allowDuringStart && this.state === WORKER_STATES.STARTING));

    if (!canSend) {
      const err = new Error(`Worker 当前未运行（状态：${this.state}），无法执行 '${method}'。`);
      err.code = ERROR_CODES.WORKER_NOT_RUNNING;
      return Promise.reject(err);
    }

    const id = this.nextId;
    this.nextId += 1;
    const timeoutMs = options.timeoutMs ?? this.requestTimeoutMs;

    const payload = JSON.stringify({
      jsonrpc: '2.0',
      id,
      method,
      params,
    });

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(id);
        const timeoutErr = new Error(`Worker 请求 '${method}' 超时（>${timeoutMs}ms）。`);
        timeoutErr.code = ERROR_CODES.WORKER_TIMEOUT;
        this._log('error', timeoutErr.message, { method, id, timeoutMs });
        reject(timeoutErr);
      }, timeoutMs);

      this.pendingRequests.set(id, { resolve, reject, timer, method });

      try {
        this.process.stdin.write(`${payload}\n`);
      } catch (writeErr) {
        clearTimeout(timer);
        this.pendingRequests.delete(id);
        reject(writeErr);
      }
    });
  }

  /**
   * 发送 JSON-RPC 2.0 单向通知
   * @param {string} method
   * @param {object} [params={}]
   */
  sendNotification(method, params = {}) {
    if (!this.process || !this.process.stdin) {
      return;
    }
    const payload = JSON.stringify({
      jsonrpc: '2.0',
      method,
      params,
    });
    try {
      this.process.stdin.write(`${payload}\n`);
    } catch {
      // 忽略通知写入异常
    }
  }

  /**
   * 调用下游 MCP 工具
   * @param {string} toolName
   * @param {Record<string, unknown>} [args={}]
   * @param {{ timeoutMs?: number }} [options={}]
   * @returns {Promise<any>}
   */
  async callTool(toolName, args = {}, options = {}) {
    return this.sendRequest(
      'tools/call',
      {
        name: toolName,
        arguments: args,
      },
      options,
    );
  }

  /**
   * 获取下游 Worker 暴露的工具列表
   * @returns {Promise<any>}
   */
  async listTools() {
    return this.sendRequest('tools/list', {});
  }

  /**
   * 处理 Worker stdout 返回的 JSON-RPC 行
   * @param {string} line
   */
  _handleStdoutLine(line) {
    const trimmed = line.trim();
    if (!trimmed) return;

    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      this._log('debug', `[Worker stdout] ${trimmed}`);
      return;
    }

    if (msg.id !== undefined && msg.id !== null && this.pendingRequests.has(msg.id)) {
      const pending = this.pendingRequests.get(msg.id);
      this.pendingRequests.delete(msg.id);
      clearTimeout(pending.timer);

      if (msg.error) {
        const err = new Error(msg.error.message || 'Worker 返回 JSON-RPC 错误');
        err.code = msg.error.code;
        err.data = msg.error.data;
        pending.reject(err);
      } else {
        pending.resolve(msg.result);
      }
      return;
    }

    if (msg.method) {
      this.emit('notification', msg);
    }
  }

  /**
   * 处理 Worker 意外退出与自动重启
   * @param {number | null} code
   * @param {string | null} signal
   * @param {object} exitedProc
   */
  _handleExit(code, signal, exitedProc) {
    if (this.process !== exitedProc) {
      return;
    }

    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }
    this.process = null;

    if (this.manualStop) {
      return;
    }

    const reason = `Worker 进程意外退出（code=${code}, signal=${signal || 'none'}）`;
    this.lastError = reason;
    this._rejectAllPending(new Error(reason));
    this._log('warn', reason, { code, signal, restartCount: this.restartCount });

    if (this.restartCount < this.maxRestarts && this.lastRoute) {
      this.restartCount += 1;
      this._setState(WORKER_STATES.RESTARTING);
      this._log('info', `将在 ${this.restartDelayMs}ms 后自动重启 Worker（第 ${this.restartCount}/${this.maxRestarts} 次）...`);
      this.restartTimer = setTimeout(() => {
        this.restartTimer = null;
        this.start(this.lastRoute).catch((err) => {
          this._log('error', `Worker 自动重启失败：${err.message}`);
        });
      }, this.restartDelayMs);
    } else {
      this._setState(WORKER_STATES.ERROR);
      this._log('error', `Worker 崩溃次数已达上限（${this.maxRestarts} 次），停止自动重启。`);
    }
  }

  /**
   * 拒绝所有挂起中的请求
   * @param {Error} err
   */
  _rejectAllPending(err) {
    for (const [id, pending] of this.pendingRequests.entries()) {
      clearTimeout(pending.timer);
      pending.reject(err);
      this.pendingRequests.delete(id);
    }
  }
}
