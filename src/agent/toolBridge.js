/**
 * 工作台能力工具桥接器（Tool Bridge）
 * 将 TIA MCP Studio 的环境探测、路由、预检、块解析、工具检索与安全网关暴露给 AI Agent
 */

import { ERROR_CODES } from '../shared/contracts.js';
import { evaluateToolAccess } from '../gateway/accessGate.js';

const BRIDGE_READ_ONLY_ACTIONS = new Set([
  'probe',
  'list_projects',
  'get_tree',
  'export_block',
  'export_tags',
  'export_udt',
  'list_hardware',
  'get_cross_references',
  'export_hmi',
]);

const BRIDGE_ALL_ACTIONS = [
  'probe',
  'list_projects',
  'open_project',
  'create_project',
  'save',
  'archive_project',
  'get_tree',
  'export_block',
  'import_block_xml',
  'import_scl',
  'export_tags',
  'import_tags',
  'export_udt',
  'import_udt',
  'list_hardware',
  'set_profinet',
  'get_cross_references',
  'export_hmi',
  'compile',
  'delete_device',
  'delete_block',
  'delete_tag_table',
  'delete_tag',
  'delete_udt',
];

/**
 * 暴露给 AI 模型的标准工具定义清单
 */
export const AGENT_TOOL_DEFINITIONS = [
  {
    name: 'tia_scan_environment',
    description:
      '扫描本机已安装的西门子博途（TIA Portal）版本、Openness PublicAPI DLL 完整性、运行中的博途进程、用户组权限与 AllowList。',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'tia_resolve_route',
    description:
      '根据工程路径（如 .ap21/.ap20/.ap18）与首选版本号，计算最优博途运行时路由及对应引擎（V21 主力 / V20 预留 / V16-V19 外部挂载）。',
    parameters: {
      type: 'object',
      properties: {
        projectPath: {
          type: 'string',
          description: '博途工程文件路径，例如 D:\\Projects\\Line1.ap21',
        },
        preferredVersion: {
          type: 'string',
          description: '首选博途主版本号，例如 21、20、18',
        },
      },
      required: [],
    },
  },
  {
    name: 'tia_run_doctor',
    description:
      '执行 TIA Portal 环境体检（Doctor），检查注册表、Openness DLL、用户组权限与运行时可用性，返回健康评分与修复命令。',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'tia_search_tools',
    description:
      '按当前本机活跃博途版本检索可用工具目录（严格版本隔离，防止不同版本混用 MCP：V16–V19 仅返回网关与 24 项 Universal Openness Bridge 工具，V20–V21 返回对应版本 Openness MCP 工具）。',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: '检索关键词，例如 compile、scl、block、hmi、export、delete',
        },
        category: {
          type: 'string',
          description: '工具分类过滤，例如 Blocks、Compile、Gateway、Bridge',
        },
        riskLevel: {
          type: 'string',
          enum: ['read', 'write', 'destructive', 'high-risk'],
          description: '风险等级过滤',
        },
        version: {
          type: 'string',
          description: '可选博途主版本号（如 16、21）；留空时自动按本机探测到的活跃版本严格过滤',
        },
        limit: {
          type: 'number',
          description: '最多返回条数，默认 15',
        },
      },
      required: [],
    },
  },
  {
    name: 'tia_preflight_source',
    description:
      '对 SCL / S7DCL / SimaticML XML 源码执行静态预检（检测非 ASCII 无 BOM 中文乱码、保留字冲突、块结构闭合等），可选 autoFix 自动修复。',
    parameters: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: '待预检的源码文本内容',
        },
        format: {
          type: 'string',
          enum: ['auto', 'scl', 's7dcl', 'xml'],
          description: '源码格式，默认 auto 自动识别',
        },
        filePath: {
          type: 'string',
          description: '可选的文件路径，用于辅助判断格式或直接读取文件',
        },
        autoFix: {
          type: 'boolean',
          description: '是否自动补齐 UTF-8 BOM 与规范化 CRLF 换行符',
        },
      },
      required: ['content'],
    },
  },
  {
    name: 'tia_analyze_block',
    description:
      '离线解析 PLC 程序块（SimaticML XML / S7DCL / SCL），提取块接口参数、网络逻辑表达式、使用变量与潜在风险触点。',
    parameters: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: 'PLC 块源码内容',
        },
        format: {
          type: 'string',
          enum: ['auto', 'xml', 'scl', 's7dcl'],
          description: '源码格式，默认 auto',
        },
        fileName: {
          type: 'string',
          description: '可选块文件名，如 FB_Motor.scl',
        },
      },
      required: ['content'],
    },
  },
  {
    name: 'tia_list_templates',
    description: '列出工作台内置的 TIA Portal 工程蓝图模板清单（按分类整理）。',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'tia_invoke_tool',
    description:
      '通过统一安全网关调用博途 MCP 工具或 Universal Openness Bridge 工具。所有调用均受 read-only / read-write / full 安全闸门、SCL 预检、单项目写锁与人工审批队列保护。',
    parameters: {
      type: 'object',
      properties: {
        toolName: {
          type: 'string',
          description: '目标 MCP 工具名称，例如 bridge_get_project_tree、bridge_import_scl、DeleteBlock',
        },
        args: {
          type: 'object',
          description: '传递给目标工具的参数对象',
        },
        projectPath: {
          type: 'string',
          description: '可选的关联博途工程路径（用于写锁隔离）',
        },
      },
      required: ['toolName'],
    },
  },
  {
    name: 'tia_list_snapshots',
    description: '列出当前已创建的工程备份快照列表。',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'tia_profinet_validate',
    description:
      '对 PROFINET 网络设备规划清单执行体检，检测 IPv4 格式、IP 冲突、子网一致性及 RFC 1123 设备名称合法性，并给出修复建议。',
    parameters: {
      type: 'object',
      properties: {
        devices: {
          type: 'array',
          description: 'PROFINET 设备列表，每项含 name、ip、subnetMask、gateway、role 等字段',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              ip: { type: 'string' },
              subnetMask: { type: 'string' },
              gateway: { type: 'string' },
              role: { type: 'string' },
            },
          },
        },
      },
      required: ['devices'],
    },
  },
  {
    name: 'tia_autosave_control',
    description:
      '查看或控制 TIA Portal 防丢档定时自动保存守护（支持查询状态 status、更新配置 configure、立即触发保存 trigger）。',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['status', 'configure', 'trigger'],
          description: '操作类型：status（查看状态）、configure（更新开关与间隔）、trigger（立即保存）',
        },
        enabled: {
          type: 'boolean',
          description: '是否开启定时自动保存（action=configure 时有效）',
        },
        intervalMinutes: {
          type: 'number',
          description: '自动保存间隔分钟数（action=configure 时有效）',
        },
        version: {
          type: 'string',
          description: '目标博途主版本号，例如 21 或 16',
        },
        snapshotBeforeSave: {
          type: 'boolean',
          description: '保存前是否自动创建工程快照',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'tia_v16_bridge_action',
    description:
      '通过 Universal Openness Bridge 执行 V16–V21 全版本原生动作（共 24 项：probe, list_projects, open_project, create_project, save, archive_project, get_tree, export_block, import_block_xml, import_scl, export_tags, import_tags, export_udt, import_udt, list_hardware, set_profinet, get_cross_references, export_hmi, compile, delete_device, delete_block, delete_tag_table, delete_tag, delete_udt）。支持直接通过 content 参数传入 SCL/XML/变量表/UDT 内存源码导入；所有删除动作（delete_*）均属高危操作，严格受 read-only 拦截与 read-write 人工审批队列保护。',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: BRIDGE_ALL_ACTIONS,
          description: '要执行的 Universal Openness Bridge 动作名称',
        },
        version: {
          type: 'string',
          description: '目标博途主版本号（如 16、17、18、19、20、21），默认 16',
        },
        projectPath: {
          type: 'string',
          description: '工程文件路径（如 D:\\Projects\\Line1.ap16）',
        },
        blockName: {
          type: 'string',
          description: '目标程序块名称（请先通过 get_tree 获取真实块名）',
        },
        targetName: {
          type: 'string',
          description: '目标变量表/设备/对象名称',
        },
        plcName: {
          type: 'string',
          description: '可选 PLC 站/软件名称（多 PLC 工程时使用）',
        },
        includeBlocks: {
          type: 'boolean',
          description: 'get_tree 时是否下钻返回 PLC 程序块与 UDT（默认 true）',
        },
        includeTags: {
          type: 'boolean',
          description: 'get_tree 时是否下钻返回 PLC 变量表（默认 true）',
        },
        includeDetails: {
          type: 'boolean',
          description: 'get_tree 时是否包含每个变量表下的详细变量清单（默认 false）',
        },
        outputPath: {
          type: 'string',
          description: '导出目标路径',
        },
        sourcePath: {
          type: 'string',
          description: '导入源文件路径（可选，若无磁盘文件可直接传 content）',
        },
        content: {
          type: 'string',
          description: '直接传入的 SCL / SimaticML XML / 变量表 / UDT 内存源码内容（无需写磁盘文件）',
        },
        autoCompile: {
          type: 'boolean',
          description: '导出不一致块时是否自动先编译后重试（默认 true）',
        },
        dryRun: {
          type: 'boolean',
          description: '是否仅执行预演（DryRun）而不实际修改工程',
        },
        params: {
          type: 'object',
          description: '传递给 Bridge 的其他扩展参数',
        },
      },
      required: ['action'],
    },
  },
];

/**
 * 创建工具桥接实例
 * @param {object} deps
 */
export function createToolBridge(deps = {}) {
  const {
    detector = null,
    bridge = null,
    gatewayController = null,
    analyzeBlockSource = null,
    preflightSource = null,
    searchTools = null,
    validateProfinet = null,
    studioRoot = process.cwd(),
  } = deps;

  /**
   * 获取工具定义列表
   */
  function getToolDefinitions() {
    return AGENT_TOOL_DEFINITIONS;
  }

  /**
   * 执行单个工具调用
   * @param {string} name
   * @param {Record<string, unknown>} [rawArgs={}]
   */
  async function executeTool(name, rawArgs = {}) {
    const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};

    switch (name) {
      case 'tia_scan_environment': {
        if (!detector || typeof detector.scanEnvironment !== 'function') {
          return { ok: false, error: '环境探测器（detector）未配置。' };
        }
        const env = await detector.scanEnvironment();
        return { ok: true, environment: env };
      }

      case 'tia_resolve_route': {
        if (!detector || typeof detector.resolveVersionRoute !== 'function') {
          return { ok: false, error: '版本路由引擎（detector）未配置。' };
        }
        const status = gatewayController?.getStatus?.() || {};
        const route = detector.resolveVersionRoute({
          projectPath: args.projectPath || '',
          preferredVersion: args.preferredVersion || status.preferredVersion || '21',
          slotsConfig: status.slotsConfig || status.slots,
        });
        return { ok: true, route };
      }

      case 'tia_run_doctor': {
        if (!detector || typeof detector.runDoctor !== 'function') {
          return { ok: false, error: '环境体检模块（detector）未配置。' };
        }
        const status = gatewayController?.getStatus?.() || {};
        const report = await detector.runDoctor(status.slotsConfig || status.slots);
        return { ok: true, report };
      }

      case 'tia_search_tools': {
        const searchOpts = {
          query: args.query || '',
          category: args.category || '',
          riskLevel: args.riskLevel || '',
          limit: typeof args.limit === 'number' ? args.limit : 15,
        };
        if (args.version !== undefined && args.version !== null && String(args.version).trim() !== '') {
          searchOpts.version = String(args.version).trim();
        } else if (gatewayController && typeof gatewayController.resolveActiveVersion === 'function') {
          const activeVer = await gatewayController.resolveActiveVersion();
          if (Number.isFinite(activeVer)) {
            searchOpts.version = String(activeVer);
          }
        } else if (detector && typeof detector.scanEnvironment === 'function') {
          try {
            const env = await detector.scanEnvironment();
            const runningVer = (env?.runningProcesses || []).find((p) => Number.isFinite(p?.inferredVersion))?.inferredVersion;
            const installedVers = (env?.installations || []).map((i) => i.majorVersion).filter(Number.isFinite).sort((a, b) => b - a);
            const activeVer = runningVer ?? installedVers[0];
            if (Number.isFinite(activeVer)) {
              searchOpts.version = String(activeVer);
            }
          } catch {
            // 忽略扫描异常
          }
        }
        if (gatewayController && typeof gatewayController.searchTools === 'function') {
          const result = gatewayController.searchTools(searchOpts);
          return { ok: true, ...result };
        }
        if (typeof searchTools === 'function') {
          const result = searchTools({ studioRoot, ...searchOpts });
          return { ok: true, ...result };
        }
        return { ok: false, error: '工具目录检索器（searchTools）未配置。' };
      }

      case 'tia_preflight_source': {
        if (typeof preflightSource !== 'function') {
          return { ok: false, error: '多格式源码预检模块（preflightSource）未配置。' };
        }
        const result = preflightSource({
          content: args.content,
          format: args.format || 'auto',
          filePath: args.filePath,
          autoFix: Boolean(args.autoFix),
        });
        return { ok: true, preflight: result };
      }

      case 'tia_analyze_block': {
        if (typeof analyzeBlockSource !== 'function') {
          return { ok: false, error: '块逻辑解析器（analyzeBlockSource）未配置。' };
        }
        const analysis = analyzeBlockSource({
          content: args.content || '',
          format: args.format || 'auto',
          fileName: args.fileName || '',
        });
        return { ok: true, analysis };
      }

      case 'tia_list_templates': {
        if (!gatewayController || typeof gatewayController.listBlueprintTemplates !== 'function') {
          return { ok: false, error: '蓝图模板服务（gatewayController）未配置。' };
        }
        const templates = gatewayController.listBlueprintTemplates();
        return { ok: true, ...templates };
      }

      case 'tia_list_snapshots': {
        if (!gatewayController || typeof gatewayController.listSnapshots !== 'function') {
          return { ok: false, error: '快照管理器（gatewayController）未配置。' };
        }
        const snapshots = gatewayController.listSnapshots();
        return { ok: true, snapshots };
      }

      case 'tia_profinet_validate': {
        const devices = Array.isArray(args.devices) ? args.devices : [];
        if (typeof validateProfinet === 'function') {
          const validation = validateProfinet(devices);
          return { ok: true, validation };
        }
        if (gatewayController && typeof gatewayController.validateProfinet === 'function') {
          const validation = gatewayController.validateProfinet(devices);
          return { ok: true, validation };
        }
        return { ok: false, error: 'PROFINET 网络规划校验器（validateProfinet）未配置。' };
      }

      case 'tia_autosave_control': {
        if (!gatewayController) {
          return { ok: false, error: '统一安全网关（gatewayController）未配置。' };
        }
        const subAction = String(args.action || 'status').toLowerCase();
        if (subAction === 'status') {
          if (typeof gatewayController.getAutoSaveStatus !== 'function') {
            return { ok: false, error: '当前网关不支持自动保存状态查询。' };
          }
          return { ok: true, action: 'status', status: gatewayController.getAutoSaveStatus() };
        }
        if (subAction === 'configure') {
          if (typeof gatewayController.updateAutoSaveConfig !== 'function') {
            return { ok: false, error: '当前网关不支持自动保存配置更新。' };
          }
          const patch = {};
          if (typeof args.enabled === 'boolean') patch.enabled = args.enabled;
          if (typeof args.intervalMinutes === 'number') patch.intervalMinutes = args.intervalMinutes;
          if (args.version !== undefined) patch.version = String(args.version);
          if (typeof args.snapshotBeforeSave === 'boolean') {
            patch.snapshotBeforeSave = args.snapshotBeforeSave;
          }
          const status = gatewayController.updateAutoSaveConfig(patch);
          return { ok: true, action: 'configure', status };
        }
        if (subAction === 'trigger') {
          if (typeof gatewayController.triggerAutoSaveNow !== 'function') {
            return { ok: false, error: '当前网关不支持立即触发自动保存。' };
          }
          const result = await gatewayController.triggerAutoSaveNow();
          return { ok: Boolean(result?.ok ?? true), action: 'trigger', result };
        }
        return { ok: false, error: `未知的自动保存操作类型：${subAction}` };
      }

      case 'tia_v16_bridge_action': {
        const action = String(args.action || '').trim();
        if (!action || !BRIDGE_ALL_ACTIONS.includes(action)) {
          return {
            ok: false,
            error: `不支持的 Bridge 动作：${action || '(空)'}。合法动作：${BRIDGE_ALL_ACTIONS.join(', ')}`,
          };
        }

        const version = String(args.version || '16').replace(/^v/i, '');
        const dryRun = Boolean(args.dryRun);
        const autoCompile =
          args.autoCompile !== undefined ? Boolean(args.autoCompile) : true;
        const actionParams = {
          ...(args.params && typeof args.params === 'object' ? args.params : {}),
          version,
          ...(args.projectPath ? { projectPath: args.projectPath } : {}),
          ...(args.blockName ? { blockName: args.blockName } : {}),
          ...(args.targetName ? { targetName: args.targetName } : {}),
          ...(args.plcName ? { plcName: args.plcName } : {}),
          ...(args.includeBlocks !== undefined ? { includeBlocks: Boolean(args.includeBlocks) } : {}),
          ...(args.includeTags !== undefined ? { includeTags: Boolean(args.includeTags) } : {}),
          ...(args.includeDetails !== undefined ? { includeDetails: Boolean(args.includeDetails) } : {}),
          ...(args.outputPath ? { outputPath: args.outputPath } : {}),
          ...(args.sourcePath ? { sourcePath: args.sourcePath } : {}),
          ...(typeof args.content === 'string' ? { content: args.content } : {}),
          autoCompile,
          dryRun,
        };

        // 1) 安全闸门检查（dryRun 仅做预演放行；非 dryRun 严格按 read-only / read-write / full 校验）
        const status = gatewayController?.getStatus?.() || {};
        const currentMode = status.accessMode || 'read-only';
        const isReadOnlyAction = BRIDGE_READ_ONLY_ACTIONS.has(action) || dryRun;

        if (!isReadOnlyAction) {
          const evalName = action === 'save' ? 'save_project' : action;
          const decision = evaluateToolAccess(evalName, actionParams, currentMode);
          if (!decision.allowed && !decision.requiresApproval) {
            return {
              ok: false,
              blocked: true,
              code: ERROR_CODES.ACCESS_DENIED,
              message: `【安全拦截】当前处于只读模式（${currentMode}），已物理拦截 V${version} Bridge 写入动作 '${action}'。如需执行，请提示用户切换至受控写（read-write）或完全模式（full）。`,
              reason: decision.reason,
              decision,
            };
          }

          if (decision.requiresApproval && gatewayController && typeof gatewayController.invokeTool === 'function') {
            const gwRes = await gatewayController.invokeTool({
              toolName: `bridge_${action}`,
              args: actionParams,
              projectPath: actionParams.projectPath,
            });
            if (gwRes?.pendingApproval || gwRes?.code === ERROR_CODES.APPROVAL_REQUIRED) {
              return {
                ok: false,
                blocked: false,
                approvalRequired: true,
                pendingApproval: true,
                code: ERROR_CODES.APPROVAL_REQUIRED,
                approvalId: gwRes.approvalId || gwRes.approval?.id,
                approval: gwRes.approval || null,
                reason: gwRes.reason,
              };
            }
            if (gwRes?.blocked) {
              return {
                ok: false,
                blocked: true,
                code: gwRes.code || ERROR_CODES.ACCESS_DENIED,
                message: gwRes.reason,
                reason: gwRes.reason,
              };
            }
            if (gwRes?.ok) {
              return { ok: true, action, version, dryRun, result: gwRes.result };
            }
          }
        }

        // 1.5) import_scl 内存源码自动预检与 UTF-8 BOM 补齐
        let preflightResult = null;
        if (
          !dryRun &&
          action === 'import_scl' &&
          typeof actionParams.content === 'string' &&
          !actionParams.sourcePath &&
          typeof preflightSource === 'function'
        ) {
          preflightResult = preflightSource({
            content: actionParams.content,
            format: 'scl',
            autoFix: true,
          });
          if (!preflightResult.ok) {
            const reason = `SCL 源码预检未通过（共 ${preflightResult.errors?.length ?? 0} 个错误），已拦截导入。`;
            return {
              ok: false,
              blocked: true,
              code: ERROR_CODES.PREFLIGHT_FAILED,
              message: reason,
              reason,
              preflight: preflightResult,
            };
          }
          if (typeof preflightResult.fixedContent === 'string') {
            actionParams.content = preflightResult.fixedContent;
          }
        }

        // 2) 直接调用 Universal Openness Bridge（支持 V16-V21 全版本）
        if (bridge && typeof bridge.runAction === 'function') {
          const bridgeRes = await bridge.runAction(action, actionParams);
          return {
            ok: Boolean(bridgeRes?.ok ?? true),
            action,
            version,
            dryRun,
            ...(preflightResult ? { preflight: preflightResult } : {}),
            result: bridgeRes,
          };
        }

        // 3) 兼容旧版 Bridge 方法或网关代理
        if (gatewayController && typeof gatewayController.invokeTool === 'function') {
          const gwRes = await gatewayController.invokeTool({
            toolName: `bridge_${action}`,
            args: actionParams,
            projectPath: actionParams.projectPath,
          });
          if (gwRes?.ok) {
            return { ok: true, action, version, dryRun, result: gwRes.result };
          }
          return {
            ok: false,
            code: gwRes?.code || 'BRIDGE_EXECUTION_ERROR',
            message: gwRes?.reason || gwRes?.error || `V${version} Bridge 动作 '${action}' 执行失败。`,
          };
        }

        return { ok: false, error: 'Universal Openness Bridge（bridge）未配置。' };
      }

      case 'tia_invoke_tool': {
        if (!gatewayController || typeof gatewayController.invokeTool !== 'function') {
          return { ok: false, error: '统一安全网关（gatewayController）未配置。' };
        }
        const targetToolName = String(args.toolName || '').trim();
        if (!targetToolName) {
          return { ok: false, error: '缺少必填参数 toolName。' };
        }
        const toolArgs =
          args.args && typeof args.args === 'object' ? args.args : {};
        const projectPath = args.projectPath || toolArgs.projectPath || undefined;

        const res = await gatewayController.invokeTool({
          toolName: targetToolName,
          args: toolArgs,
          projectPath,
        });

        // read-only、版本隔离或安全闸门拦截
        if (res?.blocked) {
          const isReadOnlyDenied = res.code === ERROR_CODES.ACCESS_DENIED;
          const isVersionMismatch = res.code === ERROR_CODES.VERSION_MISMATCH;
          const safetyTip = isVersionMismatch
            ? res.reason || `【版本隔离拦截】目标工具 '${targetToolName}' 与当前博途版本不兼容，禁止跨版本混用 MCP。`
            : isReadOnlyDenied
              ? '【安全拦截】当前网关处于只读模式（read-only），已物理拦截写/删/下载操作。如需执行此类操作，请提示用户在工作台右上角或安全中心切换至“受控写（read-write）”或“完全模式（full）”。'
              : `【预检/安全拦截】操作 '${targetToolName}' 未通过安全检查：${res.reason || '被网关拦截'}`;
          return {
            ok: false,
            blocked: true,
            code: res.code || ERROR_CODES.ACCESS_DENIED,
            message: safetyTip,
            reason: res.reason || safetyTip,
            ...(res.targetVersion ? { targetVersion: res.targetVersion } : {}),
            ...(res.recommendedBridgeTool ? { recommendedBridgeTool: res.recommendedBridgeTool } : {}),
            ...(res.recommendedBridgeAction ? { recommendedBridgeAction: res.recommendedBridgeAction } : {}),
            preflight: res.preflight || null,
            decision: res.decision || null,
          };
        }

        // 受控写模式触发人工审批队列 -> 中断并返回审批上下文
        if (res?.pendingApproval || res?.code === ERROR_CODES.APPROVAL_REQUIRED) {
          return {
            ok: false,
            blocked: false,
            approvalRequired: true,
            pendingApproval: true,
            code: ERROR_CODES.APPROVAL_REQUIRED,
            approvalId: res.approvalId || res.approval?.id,
            approval: res.approval || null,
            reason:
              res.reason ||
              `高危操作 '${targetToolName}' 需要人工审批确认后方可执行。`,
          };
        }

        if (!res?.ok) {
          return {
            ok: false,
            blocked: false,
            code: res?.code || 'TOOL_EXECUTION_ERROR',
            message: res?.reason || res?.error || `工具 '${targetToolName}' 执行失败。`,
            holder: res?.holder || null,
          };
        }

        return {
          ok: true,
          toolName: targetToolName,
          result: res.result,
          preflight: res.preflight || null,
        };
      }

      default: {
        // 兜底：若 bridge 被直接传入且存在同名方法或未知工具，返回明确未注册提示
        return {
          ok: false,
          error: `未知的 Agent 工具：${name}${bridge ? '（如需调用底层博途工具，请使用 tia_invoke_tool）' : ''}`,
        };
      }
    }
  }

  return {
    getToolDefinitions,
    executeTool,
    hasBridge: Boolean(bridge),
  };
}
