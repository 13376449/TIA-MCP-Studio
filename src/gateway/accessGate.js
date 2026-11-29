/**
 * 三级安全闸门模块
 * 参考 upstream/tia-portal-mcp/TiaMcpServer/Cli/AccessModeParser.cs 与 OperationAccessPolicy.cs
 */

import {
  DEFAULT_ACCESS_MODE,
  VALID_ACCESS_MODES,
  TOOL_RISK_LEVELS,
} from '../shared/contracts.js';

export { DEFAULT_ACCESS_MODE, VALID_ACCESS_MODES };

/** 只读工具精确白名单（不区分大小写） */
const READ_ONLY_EXACT_TOOLS = new Set([
  'bootstrap',
  'doctor',
  'findtools',
  'find_tools',
  'getprojecttree',
  'get_project_tree',
  'describeblocklogic',
  'describe_block_logic',
  'get_project_status',
  'browse_project_tree',
  'preflight_scl',
  'preflightscl',
  'gateway_status',
  'ping',
  'health',
  'version',
]);

/** 只读工具前缀 */
const READ_ONLY_PREFIXES = [
  'get',
  'list',
  'read',
  'inspect',
  'browse',
  'describe',
  'find',
  'search',
  'export',
  'compare',
  'crossreference',
  'cross_reference',
  'check',
  'validate',
  'preview',
  'show',
  'query',
  'diagnose',
  'probe',
];

/** 高危工具关键字/前缀（删除、下载、在线写入、破坏性工程生命周期） */
const HIGH_RISK_EXACT_TOOLS = new Set([
  'open_project',
  'create_project',
  'save_project_as',
  'archive_project',
  'close_project',
  'closeproject',
  'deleteproject',
  'delete_project',
  'downloadto_plc',
  'download_to_plc',
  'downloadplc',
  'resetplc',
  'reset_plc',
  'stopplc',
  'stop_plc',
  'startplc',
  'start_plc',
  'set_profinet',
  'setprofinet',
  'bridge_set_profinet',
  'bridgesetprofinet',
]);

const HIGH_RISK_PREFIXES = [
  'delete',
  'remove',
  'drop',
  'purge',
  'clear',
  'download',
  'onlinewrite',
  'online_write',
  'force',
  'overwrite',
  'reset',
  'format',
  'stop_plc',
  'stopplc',
];

/** 普通写入工具前缀 */
const WRITE_PREFIXES = [
  'import',
  'write',
  'create',
  'update',
  'upsert',
  'patch',
  'modify',
  'set',
  'add',
  'compile',
  'save',
  'bind',
  'scaffold',
  'generate',
  'rename',
  'move',
  'build',
];

/**
 * 解析并规范化访问模式
 * @param {string} value 待解析的模式字符串
 * @returns {{ ok: boolean, mode?: string, error?: string }}
 */
export function parseAccessModeValue(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return {
      ok: false,
      error: `安全模式不能为空，合法值：${VALID_ACCESS_MODES.join(', ')}`,
    };
  }
  const normalized = value.trim().toLowerCase();
  if (VALID_ACCESS_MODES.includes(normalized)) {
    return { ok: true, mode: normalized };
  }
  return {
    ok: false,
    error: `无效的安全模式 '${value}'，合法值：${VALID_ACCESS_MODES.join(', ')}`,
  };
}

/**
 * 从 CLI 参数与环境变量解析访问模式（优先级：CLI 参数 > 环境变量 > 默认 read-only）
 * @param {string[]} argv 命令行参数数组
 * @param {Record<string, string | undefined>} env 环境变量对象
 * @returns {{ ok: boolean, mode: string, source: 'option' | 'environment' | 'default', error?: string }}
 */
export function parseAccessModeFromArgs(argv = [], env = process.env) {
  let cliMode = null;

  const recordCli = (candidate) => {
    if (cliMode !== null && cliMode !== candidate) {
      return `检测到冲突的安全模式参数，请仅指定 'read-only'、'read-write' 或 'full' 中的一个。`;
    }
    cliMode = candidate;
    return null;
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--read-only') {
      const conflict = recordCli('read-only');
      if (conflict) return { ok: false, mode: DEFAULT_ACCESS_MODE, source: 'option', error: conflict };
      continue;
    }
    if (arg === '--read-write') {
      const conflict = recordCli('read-write');
      if (conflict) return { ok: false, mode: DEFAULT_ACCESS_MODE, source: 'option', error: conflict };
      continue;
    }
    if (arg === '--full') {
      const conflict = recordCli('full');
      if (conflict) return { ok: false, mode: DEFAULT_ACCESS_MODE, source: 'option', error: conflict };
      continue;
    }
    if (arg === '--access-mode') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        return {
          ok: false,
          mode: DEFAULT_ACCESS_MODE,
          source: 'option',
          error: `--access-mode 需要提供参数值（${VALID_ACCESS_MODES.join(' / ')}）。`,
        };
      }
      i += 1;
      const parsed = parseAccessModeValue(next);
      if (!parsed.ok) return { ok: false, mode: DEFAULT_ACCESS_MODE, source: 'option', error: parsed.error };
      const conflict = recordCli(parsed.mode);
      if (conflict) return { ok: false, mode: DEFAULT_ACCESS_MODE, source: 'option', error: conflict };
      continue;
    }
    if (arg.startsWith('--access-mode=')) {
      const raw = arg.slice('--access-mode='.length);
      const parsed = parseAccessModeValue(raw);
      if (!parsed.ok) return { ok: false, mode: DEFAULT_ACCESS_MODE, source: 'option', error: parsed.error };
      const conflict = recordCli(parsed.mode);
      if (conflict) return { ok: false, mode: DEFAULT_ACCESS_MODE, source: 'option', error: conflict };
    }
  }

  if (cliMode !== null) {
    return { ok: true, mode: cliMode, source: 'option' };
  }

  const envVal = env?.TIA_MCP_ACCESS_MODE;
  if (typeof envVal === 'string' && envVal.trim()) {
    const parsed = parseAccessModeValue(envVal);
    if (!parsed.ok) {
      return {
        ok: false,
        mode: DEFAULT_ACCESS_MODE,
        source: 'environment',
        error: `环境变量 TIA_MCP_ACCESS_MODE 值无效：${parsed.error}`,
      };
    }
    return { ok: true, mode: parsed.mode, source: 'environment' };
  }

  return { ok: true, mode: DEFAULT_ACCESS_MODE, source: 'default' };
}

/**
 * 展开 CallTool 包装调用中的真实工具名
 * @param {string} toolName
 * @param {Record<string, unknown>} args
 * @returns {string}
 */
export function resolveEffectiveToolName(toolName, args = {}) {
  const normalized = String(toolName || '').trim();
  if (
    (normalized.toLowerCase() === 'calltool' || normalized.toLowerCase() === 'call_tool') &&
    args &&
    typeof args === 'object'
  ) {
    const inner = args.toolName || args.tool || args.name;
    if (typeof inner === 'string' && inner.trim()) {
      return inner.trim();
    }
  }
  return normalized;
}

/**
 * 对工具及参数进行风险分级
 * @param {string} toolName 工具名
 * @param {Record<string, unknown>} args 工具参数
 * @returns {'read' | 'write' | 'high-risk'}
 */
export function classifyToolRisk(toolName, args = {}) {
  const effectiveName = resolveEffectiveToolName(toolName, args);
  const rawLower = effectiveName.toLowerCase();
  const lower = rawLower.startsWith('bridge_') ? rawLower.slice('bridge_'.length) : rawLower;
  const compact = lower.replace(/[_-]/g, '');
  const rawCompact = rawLower.replace(/[_-]/g, '');
  if (['bridge_scaffold_project', 'bridge_build_lad_block', 'bridge_build_classic_hmi',
    'bridge_instantiate_lad_template', 'bridge_patch_lad_block'].includes(rawLower)) {
    return args.dryRun === false ? TOOL_RISK_LEVELS.WRITE : TOOL_RISK_LEVELS.READ;
  }
  if (['bridge_session_status', 'bridge_get_tool_guide'].includes(rawLower) ||
      (rawLower === 'bridge_build_and_import_scl' && args.dryRun === true)) {
    return TOOL_RISK_LEVELS.READ;
  }

  if (!lower) {
    return TOOL_RISK_LEVELS.HIGH_RISK;
  }

  // 检查参数中是否显式带有破坏性标记
  const hasDestructiveFlag =
    args &&
    typeof args === 'object' &&
    (args.destructive === true || args.force === true || args.overwrite === true);

  if (
    HIGH_RISK_EXACT_TOOLS.has(rawLower) ||
    HIGH_RISK_EXACT_TOOLS.has(rawCompact) ||
    HIGH_RISK_EXACT_TOOLS.has(lower) ||
    HIGH_RISK_EXACT_TOOLS.has(compact)
  ) {
    return TOOL_RISK_LEVELS.HIGH_RISK;
  }

  if (HIGH_RISK_PREFIXES.some((prefix) => lower.startsWith(prefix) || compact.startsWith(prefix.replace(/_/g, '')))) {
    return TOOL_RISK_LEVELS.HIGH_RISK;
  }

  if (
    READ_ONLY_EXACT_TOOLS.has(rawLower) ||
    READ_ONLY_EXACT_TOOLS.has(rawCompact) ||
    READ_ONLY_EXACT_TOOLS.has(lower) ||
    READ_ONLY_EXACT_TOOLS.has(compact)
  ) {
    return hasDestructiveFlag ? TOOL_RISK_LEVELS.HIGH_RISK : TOOL_RISK_LEVELS.READ;
  }

  if (READ_ONLY_PREFIXES.some((prefix) => lower.startsWith(prefix) || compact.startsWith(prefix.replace(/_/g, '')))) {
    return hasDestructiveFlag ? TOOL_RISK_LEVELS.HIGH_RISK : TOOL_RISK_LEVELS.READ;
  }

  if (WRITE_PREFIXES.some((prefix) => lower.startsWith(prefix) || compact.startsWith(prefix.replace(/_/g, '')))) {
    return hasDestructiveFlag ? TOOL_RISK_LEVELS.HIGH_RISK : TOOL_RISK_LEVELS.WRITE;
  }

  // 未知工具按保守原则归类为写操作（带破坏性参数则为高危）
  return hasDestructiveFlag ? TOOL_RISK_LEVELS.HIGH_RISK : TOOL_RISK_LEVELS.WRITE;
}

/**
 * 判断该工具调用是否需要强制执行 preflightScl 预检
 * @param {string} effectiveToolName
 * @param {Record<string, unknown>} args
 * @param {'read' | 'write' | 'high-risk'} riskLevel
 * @returns {boolean}
 */
export function shouldRequirePreflight(effectiveToolName, args = {}, riskLevel) {
  if (riskLevel === TOOL_RISK_LEVELS.READ) {
    return false;
  }
  const lower = effectiveToolName.toLowerCase();
  if (['bridge_build_and_import_scl', 'bridge_build_lad_block', 'bridge_build_classic_hmi', 'bridge_import_hmi_tags', 'bridge_import_hmi_screen'].includes(lower)) {
    return false;
  }
  if (lower.includes('scl')) {
    return true;
  }
  if (args && typeof args === 'object') {
    if (typeof args.sclContent === 'string' || typeof args.scl === 'string') {
      return true;
    }
    if (typeof args.filePath === 'string' && args.filePath.toLowerCase().endsWith('.scl')) {
      return true;
    }
    if (typeof args.sourcePath === 'string' && args.sourcePath.toLowerCase().endsWith('.scl')) {
      return true;
    }
    if (lower.includes('import') && typeof args.content === 'string') {
      return true;
    }
  }
  return false;
}

/**
 * 评估当前安全模式下工具调用是否放行、是否需审批或预检
 * @param {string} toolName 工具名
 * @param {Record<string, unknown>} [args={}] 调用参数
 * @param {string} [mode=DEFAULT_ACCESS_MODE] 当前安全模式
 * @returns {{
 *   allowed: boolean,
 *   requiresApproval: boolean,
 *   requiresPreflight: boolean,
 *   requiresWriteLock: boolean,
 *   riskLevel: 'read' | 'write' | 'high-risk',
 *   mode: string,
 *   toolName: string,
 *   effectiveToolName: string,
 *   reason: string
 * }}
 */
export function evaluateToolAccess(toolName, args = {}, mode = DEFAULT_ACCESS_MODE) {
  const parsedMode = parseAccessModeValue(mode);
  const effectiveToolName = resolveEffectiveToolName(toolName, args);
  const riskLevel = classifyToolRisk(toolName, args);

  if (!parsedMode.ok) {
    return {
      allowed: false,
      requiresApproval: false,
      requiresPreflight: false,
      requiresWriteLock: false,
      riskLevel,
      mode: String(mode || ''),
      toolName,
      effectiveToolName,
      reason: parsedMode.error,
    };
  }

  const normalizedMode = parsedMode.mode;
  const requiresWriteLock = riskLevel !== TOOL_RISK_LEVELS.READ;
  const requiresPreflight = shouldRequirePreflight(effectiveToolName, args, riskLevel);

  if (normalizedMode === 'read-only') {
    if (riskLevel === TOOL_RISK_LEVELS.READ) {
      return {
        allowed: true,
        requiresApproval: false,
        requiresPreflight: false,
        requiresWriteLock: false,
        riskLevel,
        mode: normalizedMode,
        toolName,
        effectiveToolName,
        reason: `当前处于只读审计模式（read-only），允许执行只读工具 '${effectiveToolName}'。`,
      };
    }

    return {
      allowed: false,
      requiresApproval: false,
      requiresPreflight,
      requiresWriteLock,
      riskLevel,
      mode: normalizedMode,
      toolName,
      effectiveToolName,
      reason: `安全闸门已拦截：当前为只读审计模式（read-only），禁止执行${riskLevel === TOOL_RISK_LEVELS.HIGH_RISK ? '高危' : '写入'}操作 '${effectiveToolName}'。`,
    };
  }

  if (normalizedMode === 'read-write') {
    if (riskLevel === TOOL_RISK_LEVELS.READ) {
      return {
        allowed: true,
        requiresApproval: false,
        requiresPreflight: false,
        requiresWriteLock: false,
        riskLevel,
        mode: normalizedMode,
        toolName,
        effectiveToolName,
        reason: `当前处于受控写入模式（read-write），放行只读工具 '${effectiveToolName}'。`,
      };
    }

    if (riskLevel === TOOL_RISK_LEVELS.WRITE) {
      return {
        allowed: true,
        requiresApproval: false,
        requiresPreflight,
        requiresWriteLock: true,
        riskLevel,
        mode: normalizedMode,
        toolName,
        effectiveToolName,
        reason: requiresPreflight
          ? `受控写入模式（read-write）允许执行 '${effectiveToolName}'，但需先通过 SCL 预检并获取单项目写锁。`
          : `受控写入模式（read-write）允许执行 '${effectiveToolName}'，需获取单项目写锁。`,
      };
    }

    return {
      allowed: false,
      requiresApproval: true,
      requiresPreflight,
      requiresWriteLock: true,
      riskLevel,
      mode: normalizedMode,
      toolName,
      effectiveToolName,
      reason: `高危操作 '${effectiveToolName}' 在受控写入模式（read-write）下需进入人工审批队列，批准后方可执行。`,
    };
  }

  // full 模式：完全放行，保留单项目写锁与审计日志
  return {
    allowed: true,
    requiresApproval: false,
    requiresPreflight: false,
    requiresWriteLock,
    riskLevel,
    mode: normalizedMode,
    toolName,
    effectiveToolName,
    reason: requiresWriteLock
      ? `完全模式（full）已放行 '${effectiveToolName}'，将自动加单项目写锁并记录审计日志。`
      : `完全模式（full）已放行只读工具 '${effectiveToolName}'。`,
  };
}
