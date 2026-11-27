import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveStudioPaths } from '../shared/runtimePaths.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 推导 TIA MCP Studio 项目根目录
 */
export const DEFAULT_STUDIO_ROOT = path.resolve(__dirname, '..', '..');

/**
 * 默认多版本引擎槽位配置
 * - v21：主力内置引擎，指向仓库内置的预编译 TIA_Portal_Openness_MCP V21 运行时
 * - v20：预留槽位，供后续扩展 V20 运行时（未配置时也可降级由 Universal Openness Bridge 接管）
 * - v16：原生内置 Universal Openness Bridge 槽位，支持 TIA Portal V16 全生命周期操作
 * - v17_19：V17-V19 外部挂载槽位（同时保留 v16_19 别名以兼容旧配置）
 * @param {string} [studioRoot]
 * @param {string} [resourceRoot]
 */
export function createDefaultSlots(studioRoot = DEFAULT_STUDIO_ROOT, resourceRoot = undefined) {
  const paths = resolveStudioPaths({ studioRoot, resourceRoot });
  const v17To19Slot = {
    slotKey: 'v17_19',
    label: 'TIA Portal V17-V19（外部挂载 / Bridge 槽位）',
    engineType: 'external-v17-19',
    supportedVersions: [17, 18, 19],
    enabled: false,
    executablePath: '',
    args: [],
    notes: '合规外部挂载槽位，用于用户自备 V17-V19 独立工具或通过 Universal Openness Bridge 接管。'
  };

  return {
    v21: {
      slotKey: 'v21',
      label: 'TIA Portal V21（主力内置引擎）',
      engineType: 'builtin-v21',
      supportedVersions: [21],
      enabled: true,
      executablePath: paths.v21RuntimeExe,
      args: ['--tia-major-version', '21'],
      notes: '默认内置主力通道，支持 V21 全量 Openness 工具与无界面预热。'
    },
    v20: {
      slotKey: 'v20',
      label: 'TIA Portal V20（预留槽位）',
      engineType: 'reserved-v20',
      supportedVersions: [20],
      enabled: false,
      executablePath: '',
      args: ['--tia-major-version', '20'],
      notes: '预留 V20 运行时槽位，配置可执行文件路径后即可启用，或由 Universal Openness Bridge 降级接管。'
    },
    v16: {
      slotKey: 'v16',
      label: 'TIA Portal V16（原生内置 Bridge 引擎）',
      engineType: 'builtin-bridge-v16',
      supportedVersions: [16],
      enabled: true,
      executablePath: paths.bridgeRunnerPs1,
      args: ['-Action', 'probe', '-Version', '16'],
      notes: '原生内置 Universal Openness Bridge 支持 V16（无 net48 子键、直接加载 PublicAPI\\V16\\Siemens.Engineering.dll），无需外挂。'
    },
    v17_19: v17To19Slot,
    // 保留 v16_19 兼容旧配置键
    v16_19: {
      ...v17To19Slot,
      slotKey: 'v16_19',
      engineType: 'external-v16-19',
      supportedVersions: [16, 17, 18, 19]
    }
  };
}

/**
 * Openness 用户权限组名称列表
 */
export const OPENNESS_USER_GROUPS = [
  'Siemens TIA Portal Openness Users',
  'Siemens TIA Openness'
];

/**
 * 各版本 Openness 核心必需 DLL 清单
 */
export const REQUIRED_OPENNESS_DLLS = {
  v20Plus: [
    'Siemens.Engineering.Base.dll',
    'Siemens.Engineering.Step7.dll'
  ],
  legacy: [
    'Siemens.Engineering.dll'
  ]
};

/**
 * 常见 Openness 扩展程序集清单（用于完整性与能力展示）
 */
export const OPTIONAL_OPENNESS_DLLS = [
  'Siemens.Engineering.Hmi.dll',
  'Siemens.Engineering.Safety.dll',
  'Siemens.Engineering.Startdrive.dll',
  'Siemens.Engineering.WinCC.dll',
  'Siemens.Engineering.WinCCUnified.dll'
];
