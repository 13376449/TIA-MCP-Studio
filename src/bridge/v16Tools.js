import { V16_SCAFFOLD_SCHEMA, V16_SCAFFOLD_TOOL } from './v16ScaffoldSpec.js';

const string = { type: 'string' };
const boolean = { type: 'boolean' };
const project = {
  version: { enum: ['16', 'V16', 16] },
  projectPath: string,
};
const settings = { ...project, save: boolean, oneShot: boolean, timeoutMs: { type: 'integer', minimum: 1 } };
const xml = { ...settings, hmiName: string, sourcePath: string, content: string };

const definitions = [
  ['session_start', 'write', '预热 V16 无界面会话，可同时打开工程。', { ...project, timeoutMs: settings.timeoutMs }],
  ['session_status', 'read', '查询 V16 常驻会话、Portal PID 和工程路径。', { version: project.version }],
  ['session_close', 'write', '关闭 V16 常驻会话并释放工程句柄。先调用保存工具保留工程改动。', { version: project.version }],
  ['build_and_import_scl', 'write', '预检 SCL、生成或覆写 PLC 块、编译并返回诊断，可选保存。', {
    ...settings, plcName: string, sourcePath: string, content: string, dryRun: boolean,
  }],
  ['import_hmi_tags', 'write', '导入或更新 V16 经典 HMI 变量表 XML。', xml],
  ['import_hmi_screen', 'write', '导入或更新 V16 经典 HMI 画面 XML。', xml],
  ['compile_hmi', 'write', '独立编译 V16 经典 HMI，返回编译状态和诊断。', { ...settings, hmiName: string }],
];

export const V16_PROJECT_TOOLS = definitions.map(([action, riskLevel, description, properties]) => ({
  name: `bridge_${action}`,
  category: 'Bridge',
  description,
  riskLevel,
  minVersion: 16,
  maxVersion: 16,
  parameters: Object.keys(properties),
  source: 'universal-bridge',
  inputSchema: { type: 'object', properties },
}));

export const V16_TOOL_SCHEMAS = new Map([
  [V16_SCAFFOLD_TOOL, V16_SCAFFOLD_SCHEMA],
  ...V16_PROJECT_TOOLS.map(({ name, inputSchema }) => [name, inputSchema]),
]);

export const V16_ONLY_ACTIONS = new Set([...V16_TOOL_SCHEMAS.keys()].map((name) => name.slice('bridge_'.length)));
