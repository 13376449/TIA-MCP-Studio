/**
 * TIA MCP Studio 共享契约与常量定义
 * 供 gateway、server、detector 等模块共同引用
 */

/** 默认安全访问模式：只读审计 */
export const DEFAULT_ACCESS_MODE = 'read-only';

/** 合法的安全访问模式列表 */
export const VALID_ACCESS_MODES = Object.freeze(['read-only', 'read-write', 'full']);

/** 安全访问模式中文元数据 */
export const ACCESS_MODE_META = Object.freeze({
  'read-only': {
    id: 'read-only',
    label: '只读审计',
    description: '仅允许只读探测、树浏览与导出分析，物理拦截一切写入、删除与下载操作。',
  },
  'read-write': {
    id: 'read-write',
    label: '受控写入',
    description: '允许常规工程写入与编译，强制执行 SCL 预检，高危操作需人工审批后方可执行。',
  },
  full: {
    id: 'full',
    label: '完全模式',
    description: '放行全部读写与生命周期操作，保留单项目写会话互斥锁与完整审计日志。',
  },
});

/** 工具风险等级 */
export const TOOL_RISK_LEVELS = Object.freeze({
  READ: 'read',
  WRITE: 'write',
  HIGH_RISK: 'high-risk',
});

/** 人工审批状态 */
export const APPROVAL_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

/** Worker 进程状态 */
export const WORKER_STATES = Object.freeze({
  STOPPED: 'stopped',
  STARTING: 'starting',
  RUNNING: 'running',
  RESTARTING: 'restarting',
  ERROR: 'error',
});

/** 支持配置同步的 AI 客户端类型 */
export const SUPPORTED_CLIENTS = Object.freeze(['antigravity', 'claude', 'cursor', 'vscode']);

/** 网关标准事件名 */
export const GATEWAY_EVENTS = Object.freeze({
  STATUS: 'status',
  LOG: 'log',
  WORKER_STATE: 'worker:state',
  APPROVAL_REQUESTED: 'approval:requested',
  APPROVAL_RESOLVED: 'approval:resolved',
  LOCK_ACQUIRED: 'lock:acquired',
  LOCK_RELEASED: 'lock:released',
  CONFIG_UPDATED: 'config:updated',
});

/** 统一错误码 */
export const ERROR_CODES = Object.freeze({
  ACCESS_DENIED: 'ACCESS_DENIED',
  APPROVAL_REQUIRED: 'APPROVAL_REQUIRED',
  APPROVAL_NOT_FOUND: 'APPROVAL_NOT_FOUND',
  APPROVAL_ALREADY_RESOLVED: 'APPROVAL_ALREADY_RESOLVED',
  PREFLIGHT_FAILED: 'PREFLIGHT_FAILED',
  WRITE_LOCK_CONFLICT: 'WRITE_LOCK_CONFLICT',
  WORKER_NOT_RUNNING: 'WORKER_NOT_RUNNING',
  WORKER_START_FAILED: 'WORKER_START_FAILED',
  WORKER_TIMEOUT: 'WORKER_TIMEOUT',
  INVALID_ACCESS_MODE: 'INVALID_ACCESS_MODE',
  INVALID_CONFIG: 'INVALID_CONFIG',
  CLIENT_SYNC_ERROR: 'CLIENT_SYNC_ERROR',
  VERSION_MISMATCH: 'VERSION_MISMATCH',
});

/** 默认版本槽位配置 */
export const DEFAULT_SLOTS_CONFIG = Object.freeze({
  v21: {
    key: 'v21',
    label: 'TIA Portal V21（主力）',
    majorVersion: 21,
    engineType: 'openness-mcp-v21',
    executablePath: 'upstream/TIA_Portal_Openness_MCP/runtime/v21/TiaMcpServer.exe',
    args: ['--tia-major-version', '21'],
    enabled: true,
  },
  v20: {
    key: 'v20',
    label: 'TIA Portal V20（预留）',
    majorVersion: 20,
    engineType: 'openness-mcp-v20',
    executablePath: '',
    args: ['--tia-major-version', '20'],
    enabled: false,
  },
  v16_19: {
    key: 'v16_19',
    label: 'TIA Portal V16–V19（外部挂载）',
    majorVersion: null,
    engineType: 'external',
    executablePath: '',
    args: [],
    enabled: false,
  },
});
