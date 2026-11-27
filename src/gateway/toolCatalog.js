/**
 * MCP 工具目录加载与检索模块
 * 解析 upstream/TIA_Portal_Openness_MCP/manifest/tools-list.json 并合并网关/桥接内置工具
 */

import fs from 'node:fs';
import path from 'node:path';
import { classifyToolRisk } from './accessGate.js';

/** 网关与 Universal Bridge 内置工具清单 */
const BUILTIN_CATALOG_TOOLS = [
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
    description: '通过 Universal Openness Bridge 探测并反射验证指定博途版本的 PublicAPI 程序集。',
    riskLevel: 'read',
    minVersion: 16,
    parameters: ['version'],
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
    name: 'bridge_import_scl',
    category: 'Bridge',
    description: '通过 Universal Openness Bridge 向 V16–V21 工程导入 SCL 源文件。',
    riskLevel: 'write',
    minVersion: 16,
    parameters: ['version', 'projectPath', 'plcName', 'filePath'],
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
  const candidates = [
    resourceRoot
      ? path.resolve(resourceRoot, 'upstream', 'TIA_Portal_Openness_MCP', 'manifest', 'tools-list.json')
      : null,
    path.resolve(studioRoot, 'resources', 'upstream', 'TIA_Portal_Openness_MCP', 'manifest', 'tools-list.json'),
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

  for (const builtin of BUILTIN_CATALOG_TOOLS) {
    if (seen.has(builtin.name)) continue;
    seen.add(builtin.name);
    items.push({
      ...builtin,
      sampleArgs: buildSampleArgs(builtin.parameters),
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
 * 检索工具目录
 * @param {object} [options={}]
 * @param {string} [options.query]
 * @param {string} [options.category]
 * @param {number | string} [options.version]
 * @param {string} [options.studioRoot]
 */
export function searchTools({ query = '', category = '', version, studioRoot, resourceRoot } = {}) {
  const catalog = loadToolCatalog(studioRoot, resourceRoot);
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || '').trim().toLowerCase();
  const ver = version !== undefined && version !== '' && version !== null ? Number(version) : null;

  const filtered = catalog.items.filter((item) => {
    if (cat && item.category.toLowerCase() !== cat) {
      return false;
    }
    if (ver !== null && Number.isFinite(ver) && item.minVersion > ver) {
      return false;
    }
    if (q) {
      const haystack = `${item.name} ${item.category} ${item.description}`.toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }
    return true;
  });

  return {
    total: filtered.length,
    categories: catalog.categories,
    items: filtered,
  };
}
