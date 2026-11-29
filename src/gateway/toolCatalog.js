/**
 * MCP 工具目录加载与检索模块
 * 解析 upstream/TIA_Portal_Openness_MCP/manifest/tools-list.json 并合并网关/桥接内置工具
 */

import fs from 'node:fs';
import path from 'node:path';
import { classifyToolRisk } from './accessGate.js';
import { resolveStudioPaths } from '../shared/runtimePaths.js';
import { V16_SCAFFOLD_TOOL } from '../bridge/v16ScaffoldSpec.js';
import { V16_PROJECT_TOOLS, V16_TOOL_SCHEMAS } from '../bridge/v16Tools.js';

/** 网关与 Universal Bridge 内置工具清单 */
const BUILTIN_CATALOG_TOOLS = [
  ...V16_PROJECT_TOOLS,
  {
    name: V16_SCAFFOLD_TOOL,
    category: 'Bridge',
    description: 'Create, compile, save and verify a TIA Portal V16 PLC and classic HMI project. Defaults to offline validation.',
    riskLevel: 'write',
    minVersion: 16,
    maxVersion: 16,
    parameters: ['version', 'spec', 'dryRun'],
    source: 'universal-bridge',
  },
  {
    name: 'preflight_scl',
    category: 'Gateway',
    description: '对 SCL 源码执行静态预检（UTF-8 BOM、非 ASCII 乱码风险、保留字冲突与块结构闭合）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['content', 'filePath', 'hasBom'],
    source: 'gateway',
  },
  {
    name: 'preflight_source',
    category: 'Gateway',
    description: '多格式源码预检（支持 SCL / S7DCL / SimaticML XML），支持自动补齐 UTF-8 BOM 与规范换行符。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['content', 'format', 'filePath', 'hasBom', 'autoFix'],
    source: 'gateway',
  },
  {
    name: 'gateway_status',
    category: 'Gateway',
    description: '查询当前安全模式、写锁状态、待审批队列与 Worker 运行时状态。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: [],
    source: 'gateway',
  },
  {
    name: 'bridge_probe_openness',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 探测并反射验证指定博途版本的 PublicAPI 程序集（V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_list_projects',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 枚举当前运行中 TIA Portal 实例已打开的工程（V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_open_project',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 打开指定的 .apXX 工程文件（V16–V21）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_create_project',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 创建新的 TIA Portal 工程（V16–V21）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_save_project',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 保存当前已打开的 TIA Portal 工程（V16–V21）。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['version', 'projectPath'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_archive_project',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 将工程归档导出为 .zapXX / .zip 压缩包（V16–V21）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'outPath'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_get_project_tree',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 读取 V16–V21 已打开工程的项目树结构。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version', 'projectPath'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_export_block',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 导出 PLC 程序块（FC/FB/OB/DB）为 SimaticML XML（V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'blockName', 'outDir', 'autoCompile'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_import_block_xml',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 导入 SimaticML XML 程序块（支持磁盘路径或内存 content，V16–V21）。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'sourcePath', 'content'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_import_scl',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 向 V16–V21 工程导入 SCL 源文件并生成块（支持内存 content）。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'sourcePath', 'content'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_export_tags',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 导出 PLC 变量表（XML/JSON，V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'outDir'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_import_tags',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 导入 PLC 变量表（支持内存 content，V16–V21）。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'sourcePath', 'content'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_export_udt',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 导出 PLC 数据类型 UDT（V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'outDir'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_import_udt',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 导入 PLC 数据类型 UDT（支持内存 content，V16–V21）。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'sourcePath', 'content'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_list_hardware',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 枚举工程中的硬件设备、机架与网卡信息（V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version', 'projectPath'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_compile_project',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 编译 V16–V21 PLC 软件与硬件配置。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_set_profinet',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 下发 PROFINET 设备名称与 IP/子网规划（V16–V21）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'devices'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_export_hmi',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 导出 HMI 画面与变量清单（V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'outDir'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_get_cross_references',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 查询 PLC 变量与块交叉引用（V16–V21）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'target'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_delete_device',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 删除指定硬件设备（如 PLC/HMI 站，V16–V21，高危需审批）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'deviceName'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_delete_block',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 删除指定 PLC 程序块（OB/FB/FC/DB，V16–V21，高危需审批）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'blockName'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_delete_tag_table',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 删除指定 PLC 变量表（默认变量表受保护禁止删除，V16–V21，高危需审批）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'targetName'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_delete_tag',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 删除指定 PLC 变量（支持 "表名::变量名"，V16–V21，高危需审批）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'targetName'],
    source: 'universal-bridge',
  },
  {
    name: 'bridge_delete_udt',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 删除指定 PLC 数据类型 UDT（V16–V21，高危需审批）。',
    riskLevel: 'high-risk',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'targetName'],
    source: 'universal-bridge',
  },
  {
    name: 'tia_profinet_validate',
    category: 'Gateway',
    description: '校验 PROFINET 网络规划（IPv4 格式、IP 冲突、子网一致性与 RFC 1123 设备名合法性）。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['devices'],
    source: 'gateway',
  },
  {
    name: 'tia_autosave_control',
    category: 'Gateway',
    description: '控制 TIA 防丢档定时自动保存守护（查询状态、开关/设置间隔、立即保存）。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['action', 'enabled', 'intervalMinutes', 'version'],
    source: 'gateway',
  },
];

const textField = (description, examples) => ({ type: 'string', description, examples: [examples] });
const flag = (description, value) => ({ type: 'boolean', default: value, description });
const fields = {
  version: textField('目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。', '16'),
  projectPath: textField('网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。', 'C:\\TIA\\Demo\\Demo.ap16'),
  project: textField('创建用的绝对 .ap16 路径，也决定工程名称。目标工程应尚未存在。', 'C:\\TIA\\MyNewProject\\MyNewProject.ap16'),
  plcName: textField('工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。', 'PLC_1'),
  blockName: textField('程序块的工程名称。大小写不影响 V16 现有块查找。', 'Main'),
  deviceName: textField('工程中的设备名称。PROFINET 更新时以此定位设备。', 'PLC_1'),
  outputPath: textField('网关主机上的绝对输出文件路径，例如 XML 或 .zap16。省略时由 runner 选择。', 'C:\\TIA\\Exports\\Main.xml'),
  sourcePath: textField('网关主机可读的绝对源文件路径，与 content 二选一。', 'C:\\TIA\\Imports\\Block.xml'),
  content: textField('完整内联源码或 XML 字符串。导入时可代替 sourcePath。', 'FUNCTION "Demo" : Void\nBEGIN\nEND_FUNCTION'),
  filePath: textField('可读文件的绝对路径，用于预检读取或帮助识别格式。', 'C:\\TIA\\Imports\\Demo.scl'),
  format: { type: 'string', enum: ['scl', 'xml', 's7dcl', 'auto'], default: 'scl', description: '源码预检格式，默认 scl。auto 按文本及文件名判断。' },
  hasBom: { type: 'boolean', description: '可选 UTF-8 BOM 提示。省略时根据文件内容检查。' },
  autoFix: flag('为支持的格式提供修复后的文本。默认 false，预检不会修改磁盘文件。', false),
  autoCompile: flag('遇到不一致的程序块时先尝试编译再导出。默认 true。', true),
  dryRun: flag('默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。', false),
  headless: flag('true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。', false),
  targetName: textField('工程里的精确对象名。删除标签时支持 TableName::TagName。', 'DemoTable'),
  ipAddress: textField('工程 PROFINET 节点的 IPv4 地址。至少填写 ipAddress 或 subnetMask。', '192.168.10.20'),
  subnetMask: textField('IPv4 点分十进制子网掩码。', '255.255.255.0'),
  devices: {
    type: 'array', description: '待离线校验的 PROFINET 设备列表。每条记录填写名称和 IPv4 地址。',
    items: {
      type: 'object', required: ['name', 'ip'], properties: {
        name: textField('符合 RFC 1123 的设备名。', 'line-plc'),
        ip: textField('点分十进制 IPv4 地址。', '192.168.10.20'),
        subnetMask: { ...textField('IPv4 子网掩码，默认 255.255.255.0。', '255.255.255.0'), default: '255.255.255.0' },
        routerIp: textField('可选网关 IPv4 地址。', '192.168.10.1'),
        deviceType: { ...textField('设备类型，默认 IO-Device。', 'IO-Controller'), default: 'IO-Device' },
      },
    },
  },
  action: { enum: ['status', 'update', 'start', 'stop', 'trigger'], default: 'status', description: '分别为查询、更新、启用、停用和立即执行自动保存。' },
  enabled: { type: 'boolean', description: '仅 update 使用。缺省保留当前开关。' },
  intervalMinutes: { type: 'number', minimum: 1, description: '自动保存间隔分钟数。缺省保留当前值。' },
  snapshotBeforeSave: { type: 'boolean', description: '保存前是否建立快照，省略时沿用配置。' },
};

const parameterOverrides = {
  bridge_create_project: ['version', 'projectPath'],
  bridge_archive_project: ['version', 'projectPath', 'outputPath'],
  bridge_export_block: ['version', 'projectPath', 'plcName', 'blockName', 'outputPath', 'autoCompile'],
  bridge_export_tags: ['version', 'projectPath', 'plcName', 'targetName'],
  bridge_export_udt: ['version', 'projectPath', 'plcName'],
  bridge_export_hmi: ['version', 'projectPath'],
  bridge_set_profinet: ['version', 'projectPath', 'deviceName', 'ipAddress', 'subnetMask'],
  bridge_get_cross_references: ['version', 'projectPath', 'plcName', 'blockName'],
  tia_autosave_control: ['action', 'enabled', 'intervalMinutes', 'version', 'projectPath', 'snapshotBeforeSave'],
};
const requiredParameters = {
  bridge_create_project: ['projectPath'],
  bridge_export_block: ['blockName'],
  bridge_set_profinet: ['deviceName'],
  bridge_delete_device: ['deviceName'],
  bridge_delete_block: ['blockName'],
  bridge_delete_tag_table: ['targetName'],
  bridge_delete_tag: ['targetName'],
  bridge_delete_udt: ['targetName'],
  tia_profinet_validate: ['devices'],
};

export function getBuiltinCatalogTools() {
  return BUILTIN_CATALOG_TOOLS.map((item) => {
    const v16Schema = V16_TOOL_SCHEMAS.get(item.name);
    const params = parameterOverrides[item.name] ?? item.parameters;
    const standard = item.source === 'universal-bridge' && !v16Schema;
    const parameters = standard ? [...params, 'dryRun', ...(params.includes('projectPath') ? ['headless'] : [])] : params;
    const properties = Object.fromEntries(parameters.map((name) => [
      name, item.name === 'bridge_create_project' && name === 'projectPath' ? fields.project : fields[name],
    ]));
    const required = requiredParameters[item.name];
    return { ...item, parameters, inputSchema: v16Schema ?? { type: 'object', properties, ...(required && { required }) } };
  });
}

/**
 * 根据参数名列表生成示例参数对象
 * @param {string[]} params
 * @returns {Record<string, unknown>}
 */
function buildSampleArgs(params = []) {
  const sample = {};
  for (const param of params) {
    const key = String(param);
    const lower = key.toLowerCase();
    if (lower.includes('version')) {
      sample[key] = '21';
    } else if (lower.includes('path') || lower.includes('file')) {
      sample[key] = 'D:\\Projects\\Demo.ap21';
    } else if (lower.includes('bom') || lower.includes('fix') || lower.includes('dry')) {
      sample[key] = true;
    } else if (lower.includes('plc')) {
      sample[key] = 'PLC_1';
    } else if (lower.includes('content') || lower.includes('scl')) {
      sample[key] = 'FUNCTION "Demo" : VOID\nBEGIN\nEND_FUNCTION';
    } else {
      sample[key] = `<${key}>`;
    }
  }
  return sample;
}

/**
 * 从磁盘加载完整 MCP 工具目录
 * @param {string} [studioRoot=process.cwd()]
 * @returns {{
 *   total: number,
 *   categories: string[],
 *   items: Array<{
 *     name: string,
 *     category: string,
 *     description: string,
 *     riskLevel: string,
 *     minVersion: number,
 *     sampleArgs: Record<string, unknown>,
 *     source: string,
 *     parameters: string[],
 *     layer?: string
 *   }>
 * }}
 */
export function loadToolCatalog(studioRoot = process.cwd(), resourceRoot = null) {
  const resolvedPaths = resolveStudioPaths({ studioRoot, resourceRoot });
  const candidates = [
    path.join(resolvedPaths.manifestDir, 'tools-list.json'),
    resourceRoot ? path.resolve(resourceRoot, 'manifest', 'tools-list.json') : null,
    path.resolve(studioRoot, 'resources', 'manifest', 'tools-list.json'),
    path.resolve(studioRoot, 'upstream', 'TIA_Portal_Openness_MCP', 'manifest', 'tools-list.json'),
  ].filter(Boolean);

  const manifestPath = candidates.find((p) => fs.existsSync(p)) || candidates[candidates.length - 1];

  const items = [];
  const seen = new Set();

  if (fs.existsSync(manifestPath)) {
    try {
      const raw = fs.readFileSync(manifestPath, 'utf8');
      const parsed = JSON.parse(raw);
      const tools = Array.isArray(parsed?.tools) ? parsed.tools : [];

      for (const tool of tools) {
        if (!tool?.name || seen.has(tool.name)) continue;
        seen.add(tool.name);
        const params = Array.isArray(tool.parameters) ? tool.parameters : [];
        items.push({
          name: tool.name,
          category: tool.domain || 'General',
          description: tool.description || '',
          riskLevel: classifyToolRisk(tool.name),
          minVersion: 20,
          sampleArgs: buildSampleArgs(params),
          source: 'openness-mcp',
          parameters: params,
          layer: tool.layer || 'L2',
        });
      }
    } catch {
      // 清单损坏时容错降级，仍保留内置工具
    }
  }

  for (const builtin of getBuiltinCatalogTools()) {
    if (seen.has(builtin.name)) continue;
    seen.add(builtin.name);
    items.push({
      ...builtin,
      sampleArgs: { ...buildSampleArgs(builtin.parameters), ...(builtin.parameters.includes('version') && { version: '16' }) },
    });
  }

  const categories = Array.from(new Set(items.map((item) => item.category))).sort();

  return {
    total: items.length,
    categories,
    items,
  };
}

/**
 * V20/V21 Openness MCP 专属工具到 V16–V19 Universal Openness Bridge 动作的替代建议映射
 * 仅用于版本拦截提示，绝不做跨版本隐式混用
 */
export const BRIDGE_ALTERNATIVE_MAP = Object.freeze({
  deletedevice: { bridgeTool: 'bridge_delete_device', action: 'delete_device' },
  deleteplcblock: { bridgeTool: 'bridge_delete_block', action: 'delete_block' },
  deleteblock: { bridgeTool: 'bridge_delete_block', action: 'delete_block' },
  deleteplctagtable: { bridgeTool: 'bridge_delete_tag_table', action: 'delete_tag_table' },
  deleteplctag: { bridgeTool: 'bridge_delete_tag', action: 'delete_tag' },
  deleteplctype: { bridgeTool: 'bridge_delete_udt', action: 'delete_udt' },
  getprojecttree: { bridgeTool: 'bridge_get_project_tree', action: 'get_tree' },
  getsoftwaretree: { bridgeTool: 'bridge_get_project_tree', action: 'get_tree' },
  getdevices: { bridgeTool: 'bridge_list_hardware', action: 'list_hardware' },
  getblocks: { bridgeTool: 'bridge_get_project_tree', action: 'get_tree' },
  exportblock: { bridgeTool: 'bridge_export_block', action: 'export_block' },
  importblock: { bridgeTool: 'bridge_import_block_xml', action: 'import_block_xml' },
  writeplcsclsourcefile: { bridgeTool: 'bridge_import_scl', action: 'import_scl' },
  generateblocksfromexternalsource: { bridgeTool: 'bridge_import_scl', action: 'import_scl' },
  plcbuildandimport: { bridgeTool: 'bridge_import_scl', action: 'import_scl' },
  exportplctagtable: { bridgeTool: 'bridge_export_tags', action: 'export_tags' },
  importplctagtable: { bridgeTool: 'bridge_import_tags', action: 'import_tags' },
  exporttype: { bridgeTool: 'bridge_export_udt', action: 'export_udt' },
  importtype: { bridgeTool: 'bridge_import_udt', action: 'import_udt' },
  compilesoftware: { bridgeTool: 'bridge_compile_project', action: 'compile' },
  compilehardware: { bridgeTool: 'bridge_compile_project', action: 'compile' },
  compileanddiagnoseplc: { bridgeTool: 'bridge_compile_project', action: 'compile' },
  saveproject: { bridgeTool: 'bridge_save_project', action: 'save' },
  archiveproject: { bridgeTool: 'bridge_archive_project', action: 'archive_project' },
  openproject: { bridgeTool: 'bridge_open_project', action: 'open_project' },
  createproject: { bridgeTool: 'bridge_create_project', action: 'create_project' },
  listportalprocessprojects: { bridgeTool: 'bridge_list_projects', action: 'list_projects' },
  getcrossreferences: { bridgeTool: 'bridge_get_cross_references', action: 'get_cross_references' },
  exporthmiprogram: { bridgeTool: 'bridge_export_hmi', action: 'export_hmi' },
  exporthmiscreen: { bridgeTool: 'bridge_export_hmi', action: 'export_hmi' },
  gethmiscreens: { bridgeTool: 'bridge_export_hmi', action: 'export_hmi' },
});

/**
 * 查找指定高版本 MCP 工具在 V16–V19 Universal Bridge 中的替代建议
 * @param {string} toolName
 * @returns {{ bridgeTool: string, action: string } | null}
 */
export function getBridgeAlternative(toolName) {
  const key = String(toolName || '').trim().toLowerCase().replace(/[_-]/g, '');
  return BRIDGE_ALTERNATIVE_MAP[key] || null;
}

/**
 * 检索工具目录（严格支持按博途主版本号隔离不同版本的 MCP 工具）
 * @param {object} [options={}]
 * @param {string} [options.query]
 * @param {string} [options.category]
 * @param {string} [options.riskLevel]
 * @param {number | string} [options.version]
 * @param {string} [options.engine]
 * @param {number} [options.limit]
 * @param {string} [options.studioRoot]
 * @param {string | null} [options.resourceRoot]
 */
export function searchTools({
  query = '',
  category = '',
  riskLevel = '',
  version,
  engine = '',
  limit,
  studioRoot,
  resourceRoot,
} = {}) {
  const catalog = loadToolCatalog(studioRoot, resourceRoot);
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || '').trim().toLowerCase();
  const risk = String(riskLevel || '').trim().toLowerCase();
  const engineScope = String(engine || '').trim().toLowerCase();
  const ver = version !== undefined && version !== '' && version !== null ? Number(String(version).replace(/^v/i, '')) : null;
  const maxItems = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Number(limit) : null;

  const filtered = catalog.items.filter((item) => {
    if (cat && item.category.toLowerCase() !== cat) {
      return false;
    }
    if (ver !== null && Number.isFinite(ver)) {
      if (item.minVersion > ver || item.maxVersion < ver) {
        return false;
      }
      // 严禁跨版本混用：V16–V19 仅返回 gateway 与 universal-bridge 工具，绝不混入 V20/V21 openness-mcp 工具
      if (ver < 20 && item.source === 'openness-mcp') {
        return false;
      }
    }
    if (engineScope === 'universal-bridge' && item.source === 'openness-mcp') {
      return false;
    }
    if (risk) {
      const itemRisk = String(item.riskLevel || '').toLowerCase();
      const riskMatched =
        itemRisk === risk ||
        ((risk === 'destructive' || risk === 'high-risk' || risk === 'high_risk') &&
          (itemRisk === 'high-risk' || itemRisk === 'high_risk' || itemRisk === 'destructive'));
      if (!riskMatched) {
        return false;
      }
    }
    if (q) {
      const haystack = `${item.name} ${item.category} ${item.description}`.toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const scopedCategories = Array.from(new Set(filtered.map((item) => item.category))).sort();
  const sliced = maxItems ? filtered.slice(0, maxItems) : filtered;

  return {
    total: filtered.length,
    returned: sliced.length,
    version: ver !== null && Number.isFinite(ver) ? ver : null,
    engineScope:
      engineScope ||
      (ver !== null && Number.isFinite(ver) ? (ver < 20 ? 'universal-bridge' : 'openness-mcp') : 'all'),
    categories: ver !== null && Number.isFinite(ver) ? scopedCategories : catalog.categories,
    items: sliced,
  };
}
