/**
 * 统一 MCP 网关控制器
 * 协调三级安全闸门、SCL 预检、人工审批队列、单项目写锁、Worker 守护与客户端配置同步
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import {
  APPROVAL_STATUS,
  DEFAULT_ACCESS_MODE,
  DEFAULT_SLOTS_CONFIG,
  ERROR_CODES,
  GATEWAY_EVENTS,
  WORKER_STATES,
} from '../shared/contracts.js';
import { evaluateToolAccess, parseAccessModeValue } from './accessGate.js';
import { preflightScl } from './preflightScl.js';
import { preflightSource } from './preflightSource.js';
import { ProjectWriteLockManager, WriteLockError } from './writeLock.js';
import { WorkerManager } from './workerManager.js';
import { previewClientConfig, syncClientConfig } from './clientSync.js';
import { createSnapshotManager } from './snapshotManager.js';
import { createAuditLogger } from './auditLogger.js';
import {
  getBridgeAlternative,
  loadToolCatalog,
  searchTools as searchToolCatalog,
} from './toolCatalog.js';
import { validateProfinetPlan } from './profinetPlanner.js';
import { createAutoSaveGuard } from './autoSaveGuard.js';
import { resolveStudioPaths } from '../shared/runtimePaths.js';
import { validateV16Scaffold } from '../bridge/v16ScaffoldSpec.js';
import { V16_TOOL_SCHEMAS } from '../bridge/v16Tools.js';

const MAX_LOG_BUFFER = 500;
const APPROVAL_TTL_MS = 30 * 60 * 1000;

/** 网关本地内置工具（全版本通用，不依赖特定博途 MCP Worker） */
const LOCAL_GATEWAY_TOOLS = new Set([
  'preflight_scl',
  'preflightscl',
  'preflight_source',
  'preflightsource',
  'gateway_status',
  'tia_profinet_validate',
  'tia_autosave_control',
  'findtools',
  'find_tools',
]);

/** bridge_* 工具名到 Universal Openness Bridge 24 项标准动作的精确映射 */
const BRIDGE_TOOL_ACTION_MAP = Object.freeze({
  bridge_probe_openness: 'probe',
  bridge_probe: 'probe',
  bridge_list_projects: 'list_projects',
  bridge_open_project: 'open_project',
  bridge_create_project: 'create_project',
  bridge_save_project: 'save',
  bridge_save: 'save',
  bridge_archive_project: 'archive_project',
  bridge_get_project_tree: 'get_tree',
  bridge_get_tree: 'get_tree',
  bridge_export_block: 'export_block',
  bridge_import_block_xml: 'import_block_xml',
  bridge_import_scl: 'import_scl',
  bridge_export_tags: 'export_tags',
  bridge_import_tags: 'import_tags',
  bridge_export_udt: 'export_udt',
  bridge_import_udt: 'import_udt',
  bridge_list_hardware: 'list_hardware',
  bridge_set_profinet: 'set_profinet',
  bridge_get_cross_references: 'get_cross_references',
  bridge_export_hmi: 'export_hmi',
  bridge_compile_project: 'compile',
  bridge_compile: 'compile',
  bridge_delete_device: 'delete_device',
  bridge_delete_block: 'delete_block',
  bridge_delete_tag_table: 'delete_tag_table',
  bridge_delete_tag: 'delete_tag',
  bridge_delete_udt: 'delete_udt',
});

function mapApprovalRiskLevel(toolName, rawRiskLevel) {
  if (rawRiskLevel === 'read') return 'low';
  if (rawRiskLevel === 'write') return 'medium';
  const lower = String(toolName || '').toLowerCase();
  if (/delete|remove|drop|purge|download|reset|format|online|stop/.test(lower)) {
    return 'critical';
  }
  return 'high';
}

function buildImpactSummary(effectiveToolName, projectPath, riskLevel) {
  const target = projectPath ? `目标工程 ${projectPath}` : '当前博途会话';
  if (riskLevel === 'critical') {
    return `高破坏性操作 '${effectiveToolName}' 将直接作用于${target}，可能覆盖或删除工程对象/PLC 程序，请谨慎复核。`;
  }
  return `高危生命周期操作 '${effectiveToolName}' 将修改${target}状态，需人工确认后执行。`;
}

/**
 * 创建统一网关控制器实例
 * @param {object} [options={}]
 * @param {object} [options.detector] 博途环境探测与路由模块
 * @param {object} [options.bridge] Universal Openness Bridge 实例（用于 V16–V20 降级桥接）
 * @param {object} [options.configStore] 配置持久化存储（含 load/get 与 save/set）
 * @param {string} [options.studioRoot] 项目根目录
 * @param {string} [options.snapshotDir] 快照持久化目录
 * @param {string} [options.auditDir] 审计日志持久化目录
 * @param {Function} [options.workerFactory] 测试用 Mock Worker 工厂
 * @param {number} [options.requestTimeoutMs] Worker 请求超时时间
 * @param {number} [options.maxRestarts] Worker 最大自动重启次数
 * @param {number} [options.restartDelayMs] Worker 自动重启延迟
 * @param {boolean} [options.skipHandshake] 是否跳过 Worker MCP 握手
 * @returns {EventEmitter & object}
 */
export function createGatewayController({
  detector = null,
  bridge = null,
  configStore = null,
  studioRoot = process.cwd(),
  resourceRoot = null,
  dataDir = null,
  snapshotDir = null,
  auditDir = null,
  workerFactory = null,
  requestTimeoutMs = 30000,
  maxRestarts = 3,
  restartDelayMs = 300,
  skipHandshake = false,
} = {}) {
  const emitter = new EventEmitter();
  const effectiveResourceRoot = resourceRoot || studioRoot;

  // 从 configStore 读取初始配置（若存在）
  const initialStored =
    configStore && typeof configStore.get === 'function'
      ? configStore.get()
      : configStore && typeof configStore.load === 'function'
        ? configStore.load()
        : {};

  let config = {
    accessMode: initialStored?.accessMode || DEFAULT_ACCESS_MODE,
    preferredVersion: initialStored?.preferredVersion ?? 21,
    toolProfile: initialStored?.toolProfile || 'lite',
    preflightEnabled:
      initialStored?.preflightSclEnabled ?? initialStored?.preflightEnabled ?? true,
    requestTimeoutMs: initialStored?.requestTimeoutMs ?? requestTimeoutMs,
    slotsConfig:
      initialStored?.slots ||
      initialStored?.slotsConfig ||
      structuredClone(DEFAULT_SLOTS_CONFIG),
  };

  // 确保初始 accessMode 合法
  const initialCheck = parseAccessModeValue(config.accessMode);
  if (!initialCheck.ok) {
    config.accessMode = DEFAULT_ACCESS_MODE;
  } else {
    config.accessMode = initialCheck.mode;
  }

  /** @type {Array<object>} */
  const logs = [];
  /** @type {Map<string, object>} */
  const approvals = new Map();
  const stats = {
    totalInvocations: 0,
    allowedInvocations: 0,
    blockedInvocations: 0,
    approvalRequested: 0,
    preflightFailed: 0,
    lockConflicts: 0,
  };

  const writeLock = new ProjectWriteLockManager();
  const resolvedSnapshotDir =
    snapshotDir || initialStored?.snapshotDir || (dataDir ? path.join(dataDir, 'snapshots') : null);
  const resolvedAuditDir =
    auditDir || initialStored?.auditDir || (dataDir ? path.join(dataDir, 'audit') : null);

  const snapshotManager = createSnapshotManager({
    snapshotDir: resolvedSnapshotDir,
  });
  const auditLogger = createAuditLogger({
    auditDir: resolvedAuditDir,
  });
  const autoSaveGuard = createAutoSaveGuard({
    defaultVersion: String(config.preferredVersion || 21),
    onSnapshot: (snapOpts) => snapshotManager.createSnapshot(snapOpts),
    onLog: (level, category, message, meta) => appendLog(level, category, message, meta),
    onSave: async ({ version, projectPath }) => {
      if (bridge && typeof bridge.saveProject === 'function') {
        return bridge.saveProject({ version, projectPath });
      }
      if (bridge && typeof bridge.runAction === 'function') {
        return bridge.runAction('save', { version, projectPath });
      }
      return { ok: true, simulated: true, message: `已记录 V${version} 保存请求（当前未注入 Bridge 实例）。` };
    },
  });
  const prewarmState = {
    active: false,
    version: null,
    engineType: null,
    startedAt: null,
    mode: 'headless',
    supportedVersions: ['21', '20', '19', '18', '17', '16'],
    probeResult: null,
    lastMessage: '尚未启动预热实例。',
  };
  let cachedDetectedVersion = null;
  let cachedDetectedAt = 0;
  const DETECT_CACHE_TTL_MS = 15000;

  async function resolveActiveVersion(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && cachedDetectedVersion !== null && now - cachedDetectedAt < DETECT_CACHE_TTL_MS) {
      return cachedDetectedVersion;
    }
    if (detector && typeof detector.scanEnvironment === 'function') {
      try {
        const envScan = await detector.scanEnvironment();
        const runningVer = (envScan?.runningProcesses || []).find((p) =>
          Number.isFinite(p?.inferredVersion),
        )?.inferredVersion;
        const installedVers = (envScan?.installations || [])
          .map((item) => item.majorVersion)
          .filter((v) => Number.isFinite(v))
          .sort((a, b) => b - a);
        const picked =
          runningVer ??
          (installedVers.includes(config.preferredVersion)
            ? config.preferredVersion
            : installedVers[0] ?? null);
        if (Number.isFinite(picked)) {
          cachedDetectedVersion = Number(picked);
          cachedDetectedAt = now;
          return cachedDetectedVersion;
        }
      } catch {
        // 探测失败时回退到配置首选版本
      }
    }
    return Number(config.preferredVersion) || 21;
  }

  function getCachedActiveVersion() {
    if (cachedDetectedVersion !== null) {
      return cachedDetectedVersion;
    }
    return Number(config.preferredVersion) || 21;
  }

  function inferTargetVersion({ projectPath, args = {}, fallbackVersion }) {
    const targetProject = projectPath || args?.projectPath || args?.project || '';
    const apMatch = typeof targetProject === 'string' ? /\.ap(\d{2})$/i.exec(targetProject.trim()) : null;
    if (apMatch) {
      return Number(apMatch[1]);
    }
    if (args?.version !== undefined && args?.version !== null && String(args.version).trim() !== '') {
      const parsed = Number(String(args.version).replace(/^v/i, ''));
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return Number(fallbackVersion ?? getCachedActiveVersion() ?? config.preferredVersion ?? 21);
  }

  const workerManager = new WorkerManager({
    studioRoot,
    requestTimeoutMs: config.requestTimeoutMs,
    maxRestarts,
    restartDelayMs,
    skipHandshake,
    workerFactory,
  });

  function appendLog(level, category, message, meta = {}) {
    const entry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      level,
      category,
      message,
      meta,
    };
    logs.push(entry);
    if (logs.length > MAX_LOG_BUFFER) {
      logs.shift();
    }
    auditLogger.record({
      level,
      category,
      mode: config.accessMode,
      toolName: meta?.effectiveToolName || meta?.toolName || null,
      message,
      meta,
    });
    emitter.emit(GATEWAY_EVENTS.LOG, entry);
    return entry;
  }

  function emitStatus() {
    emitter.emit(GATEWAY_EVENTS.STATUS, getStatus());
  }

  // 透传 Worker 与写锁事件
  workerManager.on('log', (entry) => {
    appendLog(entry.level, entry.category, entry.message, entry.meta);
  });

  workerManager.on('state', (workerStatus) => {
    emitter.emit(GATEWAY_EVENTS.WORKER_STATE, workerStatus);
    emitStatus();
  });

  writeLock.on(GATEWAY_EVENTS.LOCK_ACQUIRED, (lock) => {
    appendLog('info', 'lock', `已获取项目写锁：${lock.projectPath}（操作：${lock.operation}）`, lock);
    emitter.emit(GATEWAY_EVENTS.LOCK_ACQUIRED, lock);
    emitStatus();
  });

  writeLock.on(GATEWAY_EVENTS.LOCK_RELEASED, (lock) => {
    appendLog('info', 'lock', `已释放项目写锁：${lock.projectPath}（操作：${lock.operation}）`, lock);
    emitter.emit(GATEWAY_EVENTS.LOCK_RELEASED, lock);
    emitStatus();
  });

  function persistConfig() {
    if (!configStore) return;
    const storePayload = {
      accessMode: config.accessMode,
      preferredVersion: config.preferredVersion,
      toolProfile: config.toolProfile,
      preflightSclEnabled: config.preflightEnabled,
      slots: config.slotsConfig,
      requestTimeoutMs: config.requestTimeoutMs,
    };
    if (typeof configStore.update === 'function') {
      configStore.update(storePayload);
    } else if (typeof configStore.setConfig === 'function') {
      configStore.setConfig(storePayload);
    } else if (typeof configStore.set === 'function') {
      configStore.set(storePayload);
    } else if (typeof configStore.save === 'function') {
      configStore.save(storePayload);
    }
  }

  function getStatus() {
    const pendingApprovals = Array.from(approvals.values()).filter(
      (item) => item.status === APPROVAL_STATUS.PENDING,
    );
    const activeVersion = getCachedActiveVersion();
    const activeEngine = activeVersion < 20 ? 'universal-bridge' : 'openness-mcp-v21';
    return {
      accessMode: config.accessMode,
      preferredVersion: config.preferredVersion,
      activeVersion,
      activeEngine,
      toolProfile: config.toolProfile,
      preflightEnabled: config.preflightEnabled,
      preflightSclEnabled: config.preflightEnabled,
      requestTimeoutMs: config.requestTimeoutMs,
      slotsConfig: config.slotsConfig,
      slots: config.slotsConfig,
      worker: workerManager.getStatus(),
      writeLocks: writeLock.getStatus(),
      pendingApprovals,
      allApprovalsCount: approvals.size,
      stats: { ...stats },
      updatedAt: new Date().toISOString(),
    };
  }

  function setConfig(partialConfig = {}) {
    if (!partialConfig || typeof partialConfig !== 'object') {
      const err = new Error('配置参数必须为对象。');
      err.code = ERROR_CODES.INVALID_CONFIG;
      throw err;
    }

    const next = { ...config };

    if (partialConfig.accessMode !== undefined) {
      const parsed = parseAccessModeValue(partialConfig.accessMode);
      if (!parsed.ok) {
        const err = new Error(parsed.error);
        err.code = ERROR_CODES.INVALID_ACCESS_MODE;
        throw err;
      }
      next.accessMode = parsed.mode;
    }

    if (partialConfig.preferredVersion !== undefined) {
      next.preferredVersion = Number(partialConfig.preferredVersion) || 21;
    }

    if (partialConfig.toolProfile !== undefined) {
      next.toolProfile = String(partialConfig.toolProfile);
    }

    const preflightVal =
      partialConfig.preflightSclEnabled !== undefined
        ? partialConfig.preflightSclEnabled
        : partialConfig.preflightEnabled;
    if (preflightVal !== undefined) {
      next.preflightEnabled = Boolean(preflightVal);
    }

    if (partialConfig.requestTimeoutMs !== undefined) {
      const timeout = Number(partialConfig.requestTimeoutMs);
      if (!Number.isFinite(timeout) || timeout <= 0) {
        const err = new Error('requestTimeoutMs 必须为大于 0 的数字。');
        err.code = ERROR_CODES.INVALID_CONFIG;
        throw err;
      }
      next.requestTimeoutMs = timeout;
      workerManager.requestTimeoutMs = timeout;
    }

    const incomingSlots = partialConfig.slots || partialConfig.slotsConfig;
    if (incomingSlots && typeof incomingSlots === 'object') {
      next.slotsConfig = {
        ...next.slotsConfig,
        ...incomingSlots,
      };
    }

    config = next;
    persistConfig();
    appendLog('info', 'config', `网关配置已更新（当前安全模式：${config.accessMode}）。`, {
      accessMode: config.accessMode,
      preferredVersion: config.preferredVersion,
    });
    emitter.emit(GATEWAY_EVENTS.CONFIG_UPDATED, config);
    emitStatus();
    return getStatus();
  }

  async function resolveRoute(routeOptions = {}) {
    const apMatch =
      typeof routeOptions.projectPath === 'string'
        ? /\.ap(\d{2})$/i.exec(routeOptions.projectPath.trim())
        : null;
    const inferredVer = apMatch
      ? Number(apMatch[1])
      : Number(routeOptions.preferredVersion ?? config.preferredVersion ?? 21);

    if (detector && typeof detector.resolveVersionRoute === 'function') {
      const detectedRoute = await detector.resolveVersionRoute({
        projectPath: routeOptions.projectPath,
        preferredVersion: routeOptions.preferredVersion ?? config.preferredVersion,
        slotsConfig: routeOptions.slotsConfig ?? config.slotsConfig,
        runningProcesses: routeOptions.runningProcesses,
      });
      if (inferredVer === 16 && (!detectedRoute?.executablePath || detectedRoute.slotKey === 'v16_19')) {
        return {
          ...detectedRoute,
          matchedVersion: 16,
          slotKey: 'v16_19',
          engineType: 'universal-bridge',
          reason: 'V16 工程已优先路由至内置 Universal Openness Bridge。',
        };
      }
      return detectedRoute;
    }

    if (inferredVer >= 16 && inferredVer <= 19) {
      return {
        matchedVersion: inferredVer,
        slotKey: 'v16_19',
        engineType: 'universal-bridge',
        executablePath: '',
        args: [],
        opennessPath: null,
        reason: `V${inferredVer} 工程优先路由至内置 Universal Openness Bridge。`,
        warnings: [],
      };
    }

    // 兜底默认 V21 路由
    const v21Slot = config.slotsConfig?.v21 || DEFAULT_SLOTS_CONFIG.v21;
    return {
      matchedVersion: v21Slot.majorVersion || 21,
      slotKey: 'v21',
      engineType: v21Slot.engineType || 'openness-mcp-v21',
      executablePath:
        routeOptions.executablePath ||
        v21Slot.executablePath ||
        'upstream/TIA_Portal_Openness_MCP/runtime/v21/TiaMcpServer.exe',
      args: routeOptions.args || v21Slot.args || ['--tia-major-version', '21'],
      opennessPath: null,
      reason: '使用默认 V21 预编译运行时路由。',
      warnings: [],
    };
  }

  async function startWorker(options = {}) {
    const route = await resolveRoute(options);
    if (route?.engineType === 'universal-bridge' && !options.executablePath) {
      const ver = route.matchedVersion || getCachedActiveVersion();
      const err = new Error(
        `当前目标版本为 TIA Portal V${ver}，应使用原生 Universal Openness Bridge（24 项动作），禁止启动或混用 V21 Openness MCP Worker。`,
      );
      err.code = ERROR_CODES.VERSION_MISMATCH;
      throw err;
    }
    return workerManager.start({ ...route, ...options });
  }

  async function stopWorker() {
    return workerManager.stop();
  }

  async function restartWorker(options = {}) {
    const route = await resolveRoute(options);
    return workerManager.restart({ ...route, ...options });
  }

  /**
   * 提取调用参数中可能携带的 SCL 预检载荷
   */
  function extractSclPayload(args = {}) {
    if (!args || typeof args !== 'object') return null;
    const content =
      typeof args.sclContent === 'string'
        ? args.sclContent
        : typeof args.scl === 'string'
          ? args.scl
          : typeof args.content === 'string'
            ? args.content
            : undefined;
    const filePath =
      typeof args.filePath === 'string'
        ? args.filePath
        : typeof args.sourcePath === 'string'
          ? args.sourcePath
          : undefined;
    const hasBom = typeof args.hasBom === 'boolean' ? args.hasBom : undefined;

    if (content === undefined && filePath === undefined) {
      return null;
    }
    return { content, filePath, hasBom };
  }

  /**
   * 实际向下游 Worker 或本地内建工具派发执行（包含写锁保护）
   */
  async function executeToolCall({ toolName, args = {}, projectPath, decision }) {
    const targetProject = projectPath || args?.projectPath || args?.project || undefined;

    // 网关内置本地工具：preflight_scl / preflight_source / gateway_status
    const lower = String(toolName || '').toLowerCase();
    if (lower === 'preflight_scl' || lower === 'preflightscl') {
      const payload = extractSclPayload(args) || { content: '' };
      return preflightScl(payload);
    }
    if (lower === 'preflight_source' || lower === 'preflightsource') {
      return preflightSource(args);
    }
    if (lower === 'gateway_status') {
      return getStatus();
    }
    if (lower === 'tia_profinet_validate') {
      return validateProfinetPlan(args?.devices || []);
    }
    if (lower === 'tia_autosave_control') {
      const action = String(args?.action || 'status').toLowerCase();
      if (action === 'trigger') {
        return autoSaveGuard.triggerNow({ version: args?.version, projectPath: targetProject });
      }
      if (action === 'update' || action === 'start' || action === 'stop') {
        return autoSaveGuard.updateConfig({
          enabled: action === 'start' ? true : action === 'stop' ? false : args?.enabled,
          intervalMinutes: args?.intervalMinutes,
          version: args?.version,
          snapshotBeforeSave: args?.snapshotBeforeSave,
        });
      }
      return autoSaveGuard.getStatus();
    }

    // 严格版本隔离路由：仅 bridge_* 工具走 Universal Openness Bridge，绝不把 V20/V21 MCP 工具隐式混入 V16 Bridge
    const targetVersion = inferTargetVersion({
      projectPath: targetProject,
      args,
      fallbackVersion: await resolveActiveVersion(),
    });
    const isBridgeTool = lower.startsWith('bridge_') || Object.prototype.hasOwnProperty.call(BRIDGE_TOOL_ACTION_MAP, lower);
    const explicitVersion = args.version !== undefined && args.version !== null && args.version !== '';
    if (V16_TOOL_SCHEMAS.has(lower) && (targetVersion !== 16 ||
      (explicitVersion && Number(String(args.version).replace(/^v/i, '')) !== 16))) {
      const error = new Error(`${lower} requires TIA Portal V16.`);
      error.code = ERROR_CODES.VERSION_MISMATCH;
      throw error;
    }
    const sessionPath = targetVersion === 16 ? bridge?.getSessionStatus?.()?.projectPath : undefined;

    const runner = async () => {
      if (isBridgeTool) {
        if (!bridge) {
          const err = new Error('Universal Openness Bridge 未初始化，无法执行 Bridge 动作。');
          err.code = ERROR_CODES.WORKER_NOT_RUNNING;
          throw err;
        }
        const versionStr = String(targetVersion || 16);
        const mappedAction = BRIDGE_TOOL_ACTION_MAP[lower] || (lower.startsWith('bridge_') ? lower.slice('bridge_'.length) : lower);
        const payload = {
          ...args,
          version: versionStr,
          ...(targetProject ? { projectPath: targetProject } : {}),
        };
        if (typeof bridge.runAction === 'function') {
          return bridge.runAction(mappedAction, payload);
        }
        if (mappedAction === 'probe' && typeof bridge.probeOpenness === 'function') {
          return bridge.probeOpenness(versionStr, payload);
        }
        if (mappedAction === 'get_tree' && typeof bridge.getProjectTree === 'function') {
          return bridge.getProjectTree(payload);
        }
        if (mappedAction === 'list_projects' && typeof bridge.listOpenProjects === 'function') {
          return bridge.listOpenProjects(versionStr, payload);
        }
        const err = new Error(`Universal Openness Bridge 缺少动作执行器：${mappedAction}`);
        err.code = ERROR_CODES.WORKER_NOT_RUNNING;
        throw err;
      }

      if (Number.isFinite(targetVersion) && targetVersion < 20) {
        const alt = getBridgeAlternative(decision.effectiveToolName || toolName);
        const altHint = alt
          ? `请改用 V${targetVersion} 原生 Universal Openness Bridge 工具 '${alt.bridgeTool}'（或 tia_v16_bridge_action 的 action='${alt.action}'）。`
          : `请改用 V${targetVersion} 原生 Universal Openness Bridge 工具（bridge_* / tia_v16_bridge_action）。`;
        const err = new Error(
          `【版本隔离拦截】当前目标博途版本为 V${targetVersion}，禁止调用 V20+ Openness MCP 工具 '${decision.effectiveToolName || toolName}'，严禁跨版本混用 MCP。${altHint}`,
        );
        err.code = ERROR_CODES.VERSION_MISMATCH;
        err.recommendedBridgeTool = alt?.bridgeTool || null;
        err.recommendedBridgeAction = alt?.action || null;
        throw err;
      }

      if (workerManager.state !== WORKER_STATES.RUNNING) {
        const err = new Error(`Worker 当前未运行（状态：${workerManager.state}），请先启动对应版本的 Worker。`);
        err.code = ERROR_CODES.WORKER_NOT_RUNNING;
        throw err;
      }
      const workerVersion = Number(workerManager.route?.matchedVersion);
      if (Number.isFinite(workerVersion) && Number.isFinite(targetVersion) && workerVersion !== targetVersion) {
        const err = new Error(
          `【版本隔离拦截】当前运行的 MCP Worker 版本为 V${workerVersion}，与目标工程/请求版本 V${targetVersion} 不一致，禁止跨版本混用 MCP Worker。`,
        );
        err.code = ERROR_CODES.VERSION_MISMATCH;
        throw err;
      }
      return workerManager.callTool(toolName, args, {
        timeoutMs: config.requestTimeoutMs,
      });
    };

    if (decision.requiresWriteLock) {
      const lockPath = lower === 'bridge_scaffold_project'
        ? validateV16Scaffold(args).projectPath
        : targetProject || sessionPath;
      return writeLock.withLock(
        lockPath,
        { operation: decision.effectiveToolName, owner: 'gateway' },
        runner,
      );
    }
    return runner();
  }

  /**
   * 统一工具调用入口（受三级安全闸门、SCL 预检、审批队列、单项目写锁保护）
   * @param {string | { toolName: string, args?: object, projectPath?: string, skipPreflight?: boolean }} toolOrRequest
   * @param {Record<string, unknown>} [maybeArgs]
   * @param {{ projectPath?: string, skipPreflight?: boolean }} [maybeOpts]
   */
  async function invokeTool(toolOrRequest, maybeArgs = {}, maybeOpts = {}) {
    const req =
      typeof toolOrRequest === 'string'
        ? {
            toolName: toolOrRequest,
            args: maybeArgs,
            projectPath: maybeOpts.projectPath,
            skipPreflight: maybeOpts.skipPreflight,
          }
        : toolOrRequest || {};

    const { toolName, args = {}, projectPath, skipPreflight = false } = req;
    stats.totalInvocations += 1;

    const decision = evaluateToolAccess(toolName, args, config.accessMode);

    // 1) 只读模式或无效模式直接物理拦截
    if (!decision.allowed && !decision.requiresApproval) {
      stats.blockedInvocations += 1;
      appendLog('warn', 'audit', decision.reason, {
        toolName,
        effectiveToolName: decision.effectiveToolName,
        mode: config.accessMode,
        riskLevel: decision.riskLevel,
      });
      return {
        ok: false,
        blocked: true,
        pendingApproval: false,
        code: ERROR_CODES.ACCESS_DENIED,
        reason: decision.reason,
        decision,
      };
    }

    // 1.5) 严格版本隔离闸门：禁止不同博途版本混用 MCP 工具（如在 V16 环境下调用 minVersion>=20 的 DeleteDevice 等）
    const effectiveLower = String(decision.effectiveToolName || toolName || '').toLowerCase();
    const isLocalOrBridge =
      LOCAL_GATEWAY_TOOLS.has(effectiveLower) ||
      effectiveLower.startsWith('bridge_') ||
      Object.prototype.hasOwnProperty.call(BRIDGE_TOOL_ACTION_MAP, effectiveLower);
    if (!isLocalOrBridge) {
      const resolvedActiveVer = await resolveActiveVersion();
      const targetVersion = inferTargetVersion({
        projectPath,
        args,
        fallbackVersion: resolvedActiveVer,
      });
      if (Number.isFinite(targetVersion) && targetVersion < 20) {
        const alt = getBridgeAlternative(decision.effectiveToolName || toolName);
        const altHint = alt
          ? `请改用 V${targetVersion} 原生 Universal Openness Bridge 工具 '${alt.bridgeTool}'（或 tia_v16_bridge_action 的 action='${alt.action}'）。`
          : `请改用 V${targetVersion} 原生 Universal Openness Bridge 工具（bridge_* / tia_v16_bridge_action）。`;
        const reason = `【版本隔离拦截】当前目标博途版本为 V${targetVersion}，禁止调用 V20+ Openness MCP 工具 '${decision.effectiveToolName || toolName}'，严禁跨版本混用 MCP。${altHint}`;
        stats.blockedInvocations += 1;
        appendLog('warn', 'version', reason, {
          toolName,
          effectiveToolName: decision.effectiveToolName,
          targetVersion,
          recommendedBridgeTool: alt?.bridgeTool || null,
          recommendedBridgeAction: alt?.action || null,
        });
        return {
          ok: false,
          blocked: true,
          pendingApproval: false,
          code: ERROR_CODES.VERSION_MISMATCH,
          reason,
          targetVersion,
          recommendedBridgeTool: alt?.bridgeTool || null,
          recommendedBridgeAction: alt?.action || null,
          decision,
        };
      }
    }

    // 2) SCL 强制预检（read-write 模式下若触发 requiresPreflight 且未显式跳过）
    let preflightResult = null;
    if (config.preflightEnabled && decision.requiresPreflight && !skipPreflight) {
      const sclPayload = extractSclPayload(args);
      if (sclPayload) {
        preflightResult = preflightScl(sclPayload);
        if (!preflightResult.ok) {
          stats.preflightFailed += 1;
          const reason = `SCL 预检未通过（共 ${preflightResult.errors.length} 个错误），已拦截 '${decision.effectiveToolName}'。`;
          appendLog('warn', 'preflight', reason, {
            toolName,
            errors: preflightResult.errors,
          });
          return {
            ok: false,
            blocked: true,
            pendingApproval: false,
            code: ERROR_CODES.PREFLIGHT_FAILED,
            reason,
            preflight: preflightResult,
            decision,
          };
        }
      }
    }

    // 3) 受控写入模式下的高危操作进入人工审批队列
    if (decision.requiresApproval) {
      stats.approvalRequested += 1;
      const mappedRisk = mapApprovalRiskLevel(decision.effectiveToolName, decision.riskLevel);
      const nowMs = Date.now();
      const targetProj = projectPath || args?.projectPath || null;
      const approval = {
        id: crypto.randomUUID(),
        toolName,
        effectiveToolName: decision.effectiveToolName,
        args: structuredClone(args),
        projectPath: targetProj,
        riskLevel: mappedRisk,
        originalRiskLevel: decision.riskLevel,
        impactSummary: buildImpactSummary(decision.effectiveToolName, targetProj, mappedRisk),
        mode: config.accessMode,
        reason: decision.reason,
        status: APPROVAL_STATUS.PENDING,
        createdAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + APPROVAL_TTL_MS).toISOString(),
        resolvedAt: null,
        resolvedBy: null,
        resolutionReason: null,
      };
      approvals.set(approval.id, approval);
      appendLog('warn', 'approval', `高危操作 '${decision.effectiveToolName}' 已进入人工审批队列（ID: ${approval.id}）。`, {
        approvalId: approval.id,
        toolName,
      });
      emitter.emit(GATEWAY_EVENTS.APPROVAL_REQUESTED, approval);
      emitStatus();
      return {
        ok: false,
        blocked: false,
        pendingApproval: true,
        code: ERROR_CODES.APPROVAL_REQUIRED,
        reason: decision.reason,
        approvalId: approval.id,
        approval,
        decision,
      };
    }

    // 4) 放行执行
    try {
      const result = await executeToolCall({ toolName, args, projectPath, decision });
      stats.allowedInvocations += 1;
      appendLog('info', 'audit', `已执行工具 '${decision.effectiveToolName}'（模式：${config.accessMode}）。`, {
        toolName,
        effectiveToolName: decision.effectiveToolName,
        riskLevel: decision.riskLevel,
      });
      return {
        ok: true,
        blocked: false,
        pendingApproval: false,
        result,
        decision,
        preflight: preflightResult,
      };
    } catch (err) {
      if (err instanceof WriteLockError || err.code === ERROR_CODES.WRITE_LOCK_CONFLICT) {
        stats.lockConflicts += 1;
      }
      appendLog('error', 'tool', `工具 '${decision.effectiveToolName}' 执行失败：${err.message}`, {
        toolName,
        code: err.code,
      });
      return {
        ok: false,
        blocked: false,
        pendingApproval: false,
        code: err.code || 'TOOL_EXECUTION_ERROR',
        reason: err.message,
        error: err.message,
        holder: err.holder || null,
        decision,
      };
    }
  }

  /**
   * 批准人工审批请求并立即执行对应操作
   * @param {string} id
   * @param {{ approvedBy?: string, reason?: string }} [options={}]
   */
  async function approveRequest(id, options = {}) {
    const approval = approvals.get(id);
    if (!approval) {
      return {
        ok: false,
        code: ERROR_CODES.APPROVAL_NOT_FOUND,
        reason: `未找到审批请求：${id}`,
      };
    }
    if (approval.status !== APPROVAL_STATUS.PENDING) {
      return {
        ok: false,
        code: ERROR_CODES.APPROVAL_ALREADY_RESOLVED,
        reason: `审批请求 '${id}' 已处理（当前状态：${approval.status}）。`,
        approval,
      };
    }

    approval.status = APPROVAL_STATUS.APPROVED;
    approval.resolvedAt = new Date().toISOString();
    approval.resolvedBy = options.approvedBy || 'operator';
    approval.resolutionReason = options.reason || '人工批准执行';

    appendLog('info', 'approval', `已批准高危操作 '${approval.effectiveToolName}'（ID: ${id}）。`, {
      approvalId: id,
      approvedBy: approval.resolvedBy,
    });
    emitter.emit(GATEWAY_EVENTS.APPROVAL_RESOLVED, approval);
    emitStatus();

    const decision = {
      allowed: true,
      requiresApproval: false,
      requiresPreflight: false,
      requiresWriteLock: true,
      riskLevel: approval.riskLevel,
      mode: config.accessMode,
      toolName: approval.toolName,
      effectiveToolName: approval.effectiveToolName,
      reason: '人工审批已通过，放行执行。',
    };

    try {
      const result = await executeToolCall({
        toolName: approval.toolName,
        args: approval.args,
        projectPath: approval.projectPath,
        decision,
      });
      stats.allowedInvocations += 1;
      return {
        ok: true,
        approval,
        result,
      };
    } catch (err) {
      if (err instanceof WriteLockError || err.code === ERROR_CODES.WRITE_LOCK_CONFLICT) {
        stats.lockConflicts += 1;
      }
      appendLog('error', 'approval', `已批准的操作 '${approval.effectiveToolName}' 执行失败：${err.message}`, {
        approvalId: id,
        code: err.code,
      });
      return {
        ok: false,
        approval,
        code: err.code || 'TOOL_EXECUTION_ERROR',
        reason: err.message,
      };
    }
  }

  /**
   * 拒绝人工审批请求
   * @param {string} id
   * @param {{ rejectedBy?: string, reason?: string }} [options={}]
   */
  function rejectRequest(id, options = {}) {
    const approval = approvals.get(id);
    if (!approval) {
      return {
        ok: false,
        code: ERROR_CODES.APPROVAL_NOT_FOUND,
        reason: `未找到审批请求：${id}`,
      };
    }
    if (approval.status !== APPROVAL_STATUS.PENDING) {
      return {
        ok: false,
        code: ERROR_CODES.APPROVAL_ALREADY_RESOLVED,
        reason: `审批请求 '${id}' 已处理（当前状态：${approval.status}）。`,
        approval,
      };
    }

    approval.status = APPROVAL_STATUS.REJECTED;
    approval.resolvedAt = new Date().toISOString();
    approval.resolvedBy = options.rejectedBy || 'operator';
    approval.resolutionReason = options.reason || '人工拒绝执行';
    stats.blockedInvocations += 1;

    appendLog('warn', 'approval', `已拒绝高危操作 '${approval.effectiveToolName}'（ID: ${id}）。`, {
      approvalId: id,
      rejectedBy: approval.resolvedBy,
      reason: approval.resolutionReason,
    });
    emitter.emit(GATEWAY_EVENTS.APPROVAL_RESOLVED, approval);
    emitStatus();

    return {
      ok: true,
      approval,
    };
  }

  function getLogs({ limit = 100, level } = {}) {
    const filtered = level ? logs.filter((entry) => entry.level === level) : logs;
    if (limit <= 0) return [];
    return filtered.slice(-limit);
  }

  function handlePreviewClientConfig(options = {}) {
    const normalized = typeof options === 'string' ? { client: options } : options || {};
    return previewClientConfig({
      studioRoot,
      accessMode: config.accessMode,
      ...normalized,
    });
  }

  function handleSyncClientConfig(options = {}) {
    const result = syncClientConfig({
      studioRoot,
      accessMode: config.accessMode,
      ...options,
    });
    appendLog('info', 'client-sync', result.summary, {
      client: result.client,
      targetPath: result.targetPath,
      dryRun: result.dryRun,
      backupPath: result.backupPath,
    });
    return result;
  }

  function listBlueprintTemplates() {
    const resolvedPaths = resolveStudioPaths({
      studioRoot,
      resourceRoot: effectiveResourceRoot,
    });
    const candidates = [
      resolvedPaths.templatesDir,
      path.resolve(effectiveResourceRoot, 'templates'),
      path.resolve(studioRoot, 'resources', 'templates'),
      path.resolve(studioRoot, 'upstream', 'TIA_Portal_Openness_MCP', 'templates'),
    ];
    const templatesRoot = candidates.find((p) => fs.existsSync(p));
    const items = [];
    if (!templatesRoot) {
      return { total: 0, categories: [], items };
    }

    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.isFile()) {
          const relPath = path.relative(templatesRoot, fullPath).replace(/\\/g, '/');
          const category = relPath.split('/')[0] || 'general';
          const stat = fs.statSync(fullPath);
          let preview = '';
          try {
            preview = fs.readFileSync(fullPath, 'utf8').slice(0, 400);
          } catch {
            preview = '';
          }
          items.push({
            id: relPath,
            category,
            name: entry.name,
            relativePath: relPath,
            sizeBytes: stat.size,
            preview,
          });
        }
      }
    };

    walk(templatesRoot);
    const categories = Array.from(new Set(items.map((item) => item.category))).sort();
    return { total: items.length, categories, items };
  }

  function getSupportedPrewarmVersions() {
    const set = new Set(['21', '20', '19', '18', '17', '16']);
    if (config.preferredVersion) {
      set.add(String(config.preferredVersion));
    }
    if (config.slotsConfig && typeof config.slotsConfig === 'object') {
      for (const slot of Object.values(config.slotsConfig)) {
        if (slot?.majorVersion) set.add(String(slot.majorVersion));
        if (Array.isArray(slot?.supportedVersions)) {
          for (const v of slot.supportedVersions) set.add(String(v));
        }
      }
    }
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }

  function getPrewarmStatus() {
    const session = bridge?.getSessionStatus?.();
    return {
      ...prewarmState,
      ...(session && (session.active || prewarmState.version === '16') ? {
        active: Boolean(session?.active),
        session,
      } : {}),
      supportedVersions: getSupportedPrewarmVersions(),
    };
  }

  async function startPrewarm(version) {
    let targetVersion = version !== undefined && version !== null && String(version).trim()
      ? String(version).trim()
      : '';

    // 若未显式指定版本，优先探测本机已安装版本，否则回退 preferredVersion
    if (!targetVersion && detector && typeof detector.scanEnvironment === 'function') {
      try {
        const envScan = await detector.scanEnvironment();
        const installed = Array.isArray(envScan?.installations) ? envScan.installations : [];
        if (installed.length > 0 && installed[0]?.majorVersion) {
          targetVersion = String(installed[0].majorVersion);
        }
      } catch {
        // 探测失败时回退配置默认版本
      }
    }
    if (!targetVersion) {
      targetVersion = String(config.preferredVersion || 21);
    }

    const verNum = Number(targetVersion);
    let engineType = verNum <= 20 ? 'universal-bridge' : 'openness-mcp-v21';
    let probeResult = null;

    if (verNum === 16 && bridge?.getSessionStatus) {
      probeResult = await bridge.runAction('session_start', { version: '16' });
      if (!probeResult.ok) throw new Error(probeResult.error);
    } else if (verNum <= 20 && bridge) {
      engineType = 'universal-bridge';
      if (typeof bridge.probeOpenness === 'function') {
        probeResult = await bridge.probeOpenness(targetVersion);
      }
      if (typeof bridge.listOpenProjects === 'function') {
        try {
          await bridge.listOpenProjects(targetVersion);
        } catch {
          // 忽略无打开工程时的列表异常
        }
      }
    } else if (verNum === 21 && bridge && typeof bridge.probeOpenness === 'function') {
      // V21 若未启动 exe 也可顺便探测 Openness 就绪度（不阻塞）
      try {
        probeResult = await bridge.probeOpenness('21');
      } catch {
        probeResult = null;
      }
    }

    prewarmState.active = true;
    prewarmState.version = targetVersion;
    prewarmState.engineType = engineType;
    prewarmState.probeResult = probeResult;
    prewarmState.startedAt = new Date().toISOString();
    prewarmState.lastMessage =
      engineType === 'universal-bridge'
        ? `TIA Portal V${targetVersion} 已通过 Universal Openness Bridge 完成无界面预热（支持 V16–V20 多版本会话）。`
        : `TIA Portal V${targetVersion} 无界面预热会话已就绪（冷启动加速）。`;

    appendLog('info', 'prewarm', prewarmState.lastMessage, {
      version: prewarmState.version,
      engineType,
    });
    return getPrewarmStatus();
  }

  async function stopPrewarm() {
    await bridge?.closeSession?.();
    const prevVersion = prewarmState.version;
    prewarmState.active = false;
    prewarmState.version = null;
    prewarmState.engineType = null;
    prewarmState.probeResult = null;
    prewarmState.startedAt = null;
    prewarmState.lastMessage = prevVersion
      ? `已停止 TIA Portal V${prevVersion} 预热会话。`
      : '预热会话已处于停止状态。';
    appendLog('info', 'prewarm', prewarmState.lastMessage);
    return getPrewarmStatus();
  }

  function validateProfinet(devices = []) {
    return validateProfinetPlan(devices);
  }

  async function applyProfinetPlan(devices = [], { version, approved = false, projectPath } = {}) {
    const validation = validateProfinetPlan(devices);
    if (!validation.ok) {
      return {
        ok: false,
        blocked: true,
        code: 'PROFINET_VALIDATION_FAILED',
        reason: `PROFINET 网络规划校验未通过（共 ${validation.errorCount} 个错误），已拦截下发。`,
        validation,
      };
    }

    // 写入走安全闸门与审批队列
    const invocation = await invokeTool({
      toolName: 'bridge_set_profinet',
      args: {
        version: String(version || config.preferredVersion || 21),
        devices: validation.suggestedDevices,
        ...(projectPath ? { projectPath } : {}),
      },
      projectPath,
    });

    // 若调用方显式携带 approved=true 且刚进入审批队列，则自动批准并执行
    if (approved && invocation.pendingApproval && invocation.approvalId) {
      const approvedRes = await approveRequest(invocation.approvalId, {
        approvedBy: 'profinet-planner',
        reason: 'PROFINET 规划页面已确认下发',
      });
      return {
        ...approvedRes,
        validation,
      };
    }

    return {
      ...invocation,
      validation,
    };
  }

  return Object.assign(emitter, {
    getStatus,
    setConfig,
    startWorker,
    stopWorker,
    restartWorker,
    invokeTool,
    approveRequest,
    rejectRequest,
    getLogs,
    previewClientConfig: handlePreviewClientConfig,
    syncClientConfig: handleSyncClientConfig,
    listSnapshots: () => snapshotManager.listSnapshots(),
    createSnapshot: (opts) => snapshotManager.createSnapshot(opts),
    restoreSnapshot: (id, opts) => snapshotManager.restoreSnapshot(id, opts),
    getAuditTrail: (opts) => auditLogger.getAuditTrail(opts),
    exportAuditReport: (format) => auditLogger.exportAuditReport(format),
    listBlueprintTemplates,
    getPrewarmStatus,
    startPrewarm,
    stopPrewarm,
    getAutoSaveStatus: () => autoSaveGuard.getStatus(),
    updateAutoSaveConfig: (opts) => autoSaveGuard.updateConfig(opts),
    triggerAutoSaveNow: (opts) => autoSaveGuard.triggerNow(opts),
    validateProfinet,
    applyProfinetPlan,
    loadToolCatalog: () => loadToolCatalog(studioRoot, effectiveResourceRoot),
    resolveActiveVersion,
    searchTools: (opts = {}) => {
      const effectiveOpts = { ...(opts || {}) };
      if (
        !effectiveOpts.includeAllVersions &&
        (effectiveOpts.version === undefined || effectiveOpts.version === null || effectiveOpts.version === '')
      ) {
        const cachedVer = getCachedActiveVersion();
        if (Number.isFinite(cachedVer) && cachedVer < 20) {
          effectiveOpts.version = cachedVer;
        }
      }
      return searchToolCatalog({ studioRoot, resourceRoot: effectiveResourceRoot, ...effectiveOpts });
    },
    writeLock,
    workerManager,
    autoSaveGuard,
  });
}
