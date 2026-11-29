import { V16_SCAFFOLD_SCHEMA, V16_SCAFFOLD_TOOL } from './v16ScaffoldSpec.js';
import { LAD_BLOCK_SCHEMA } from './ladSpec.js';
import { CLASSIC_HMI_SCHEMA } from './classicHmiSpec.js';
import { identifierPattern } from './ladNativeXml.js';

const string = { type: 'string' };
const boolean = { type: 'boolean' };
const describe = (schema, description) => ({ ...schema, description });
const plcName = describe(string, 'PLC 设备名或软件名，例如 PLC_1。工程仅有一台 PLC 时可省略。');
const hmiName = describe(string, '经典 HMI 设备名或软件名，例如 Panel_1。工程仅有一个经典 HMI 时可省略。');
const timeoutMs = describe({ type: 'integer', minimum: 1, default: 120000 }, '单次 Openness 请求超时毫秒数，默认 120000。');
const sourcePath = describe(string, '网关主机可读的绝对源文件路径。与 content 二选一。');
const save = describe({ ...boolean, default: false }, '是否保存工程，默认 false。编译工具要求编译成功。');
const useSession = describe({ ...boolean, default: true }, '默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。');
const dryRun = describe({ ...boolean, default: true }, '默认 true，仅离线校验和预览。false 实际修改工程。');
const compile = describe({ ...boolean, default: true }, '默认 true。false 跳过编译，且不可同时传 save:true。');
const project = {
  version: describe({ enum: ['16', 'V16', 16], default: '16' }, '目标 TIA Portal V16，建议显式填写字符串 "16"。'),
  projectPath: describe(string, '网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。'),
};
const settings = { ...project, save, useSession, timeoutMs };
const xml = {
  ...settings, save: describe({ ...boolean, default: true }, '默认导入成功后保存。false 仅更新当前工程会话。'),
  hmiName, sourcePath, content: describe(string, '完整的 V16 经典 HMI 原生 SimaticML XML。与 sourcePath 二选一。'),
};
const { $defs: ladDefinitions, $schema: ladSchemaVersion, ...ladSpec } = LAD_BLOCK_SCHEMA;
const networkSchema = ladDefinitions.network;
const ladToolDefinitions = {
  ...ladDefinitions,
  network: {
    ...networkSchema,
    required: [],
    properties: {
      ...networkSchema.properties,
      rungText: describe({ ...string, minLength: 1 }, '梯级表达式，每个网络与 rung 二选一。例如 #Start & !#Stop -> Coil(#Run)。'),
    },
    oneOf: [{ required: ['rung'] }, { required: ['rungText'] }],
  },
};
const callInterfaces = describe({
  type: 'object',
  propertyNames: { pattern: identifierPattern },
  additionalProperties: {
    type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['name', 'section', 'dataType'],
      properties: {
        name: describe({ ...string, pattern: identifierPattern }, '被调块的形参名称。'),
        section: describe({ enum: ['Input', 'Output', 'InOut', 'Return'] }, '形参区段。Return 用于 FC 的 Ret_Val。'),
        dataType: describe(LAD_BLOCK_SCHEMA.$defs.parameter.properties.dataType, '形参在被调块中声明的数据类型，例如 Int。'),
      },
    },
  },
}, '可选的 CallFC / CallFB 形参目录，键为被调用块名称，值为形参数组。省略时可在 rungText 内写 Pin:Type 或使用可推断的类型。');
const hmiSpec = {
  type: 'object', additionalProperties: false, required: ['tagTable', 'screen'],
  properties: {
    tagTable: { $ref: '#/$defs/tagTable', description: '经典 HMI 变量表 DSL，kind 为 tagTable。' },
    screen: { $ref: '#/$defs/screen', description: '经典 HMI 画面 DSL，kind 为 screen。默认使用本次变量表中的标签引用。' },
  },
};
const templateId = describe(string, '模板 ID，例如 start_stop_interlock。省略时可离线列举模板及参数。');
const parameters = describe({ type: 'object' }, '按模板清单中的槽位填写，成员名为 PLC 标识符，未填写的槽位保留原值。');
const network = describe({ type: 'integer', minimum: 1 }, '现有网络的 1-based 位置。');
const fieldText = describe({ type: 'string', maxLength: 4000 }, '要写入的标题或注释，空字符串清空。');
const symbolPath = describe({
  anyOf: [{ type: 'string', pattern: identifierPattern },
    { type: 'array', minItems: 1, maxItems: 16, items: { type: 'string', pattern: identifierPattern } }],
}, '符号名或由标识符组成的路径。local 限定为单个标量成员。');
const operation = (op, properties, required = Object.keys(properties)) => ({
  type: 'object', additionalProperties: false, required: ['op', ...required],
  properties: { op: { const: op, description: 'LAD 增量操作类型。' }, ...properties },
});

const definitions = [
  ['session_start', 'write', '预热 V16 无界面会话，可同时打开工程。', { ...project, timeoutMs: settings.timeoutMs }],
  ['session_status', 'read', '查询 V16 常驻会话、Portal PID 和工程路径。', { version: project.version }],
  ['session_close', 'write', '关闭 V16 常驻会话并释放工程句柄。先调用保存工具保留工程改动。', { version: project.version }],
  ['build_and_import_scl', 'write', '将复杂状态机、数学运算、数组/配方循环或报文处理封装为 SCL FB/FC。预检、生成、编译并返回诊断。', {
    ...settings, plcName, sourcePath,
    content: describe(string, '完整的 SCL 源码。通过 JSON 提交时使用正常的换行转义。与 sourcePath 二选一。'),
    dryRun: describe({ ...boolean, default: false }, 'true 只做离线预检，默认 false，实际生成并编译。'),
  }],
  ['build_lad_block', 'write', '用 LAD 完整实现常规控制。每个网络可用 JSON rung 或梯级 rungText，生成的 V16 SimaticML 在导入前离线校验。', {
    ...settings, plcName, callInterfaces,
    spec: describe(ladSpec, 'LAD 块定义，包含块类型、块名、块号、接口和网络。每个网络填写 rung 或 rungText。'),
    dryRun, compile,
  }, ['spec'], { $schema: ladSchemaVersion, $defs: ladToolDefinitions }],
  ['instantiate_lad_template', 'write', '基于 V16 原生 LAD 模板实现启保停、联锁、报警锁存复位或子块调用。省略模板 ID 可列出模板。', {
    ...settings, plcName, templateId, parameters, dryRun, compile,
  }],
  ['patch_lad_block', 'write', '按网络增量修改 V16 LAD 操作数、文字或追加标准网络，保留现有接线。', {
    ...settings, plcName, dryRun, compile,
    validateXml: describe({ ...boolean, default: false }, 'true 对修改后的 XML 应用生成器所覆盖的 V16 XSD 规则。默认 false，以支持其他原生指令和扩展。'),
    blockName: describe(string, '实时修改必填，填写工程中的现有块名。离线时可省略。'),
    xmlContent: describe(string, '离线预览必填，填写完整 V16 原生导出 XML。实时修改时省略，由工具重新导出。'),
    operations: describe({
      type: 'array', minItems: 1, maxItems: 100, items: { oneOf: [
        operation('replaceOperand', {
          network, scope: describe({ enum: ['local', 'global'] }, '局部接口符号或全局符号。'), from: symbolPath, to: symbolPath,
          accessUid: describe({ type: 'integer', minimum: 0 }, '指定一个 Access 的十进制 UId，省略时替换该网络内所有匹配项。'),
        }, ['network', 'scope', 'from', 'to']),
        operation('setNetworkText', { network, title: fieldText, comment: fieldText }, ['network']),
        operation('appendNetwork', { templateId, parameters }, ['templateId']),
      ] },
    }, '依次执行的局部修改。每项包含 op 和该操作所需字段。'),
  }, ['operations']],
  ['build_classic_hmi', 'write', '从 JSON DSL 生成 V16 经典 HMI 变量表和画面。默认离线预览，可导入、编译并保存。', {
    ...settings, hmiName, spec: describe(hmiSpec, '含 tagTable 和 screen 的经典 HMI JSON DSL。'), dryRun, compile,
  }, ['spec'], { $schema: CLASSIC_HMI_SCHEMA.$schema, $defs: CLASSIC_HMI_SCHEMA.$defs }],
  ['import_hmi_tags', 'write', '导入或更新 V16 经典 HMI 变量表 XML。', xml],
  ['import_hmi_screen', 'write', '导入或更新 V16 经典 HMI 画面 XML。', xml],
  ['compile_hmi', 'write', '独立编译 V16 经典 HMI，返回编译状态和诊断。', { ...settings, hmiName }],
  ['get_tool_guide', 'read', '离线查询 V16 MCP 选型、参数和可复制的 JSON-RPC 示例。', {
    version: project.version, toolName: describe(string, '填写完整 MCP 工具名。省略时返回选型和工具索引。'),
  }],
];

const nestedDescriptions = {
  name: 'TIA 对象、成员、端口或引用的符号名。引用须与目标声明一致。',
  blockType: 'PLC 块类型，FC、FB 或 OB。多重背景实例属于 FB。',
  number: '工程内块号或画面编号。显式指定时须在适用范围内唯一。',
  projectName: '待生成的新工程名称，也用于输出的 .ap16 文件名。',
  plc: '样板中的 PLC 设备、源码及变量定义。',
  hmi: '样板中的经典 HMI 设备、连接和画面定义。',
  typeIdentifier: '硬件目录标识，包含订货号和版本，例如 OrderNumber:6ES7 212-1AE40-0XB0/V4.4。',
  connectionName: '工程中已存在的 HMI 连接名，例如 PLC_Link。内部 HMI 变量可以省略。',
  sources: '将导入到 PLC 的 SCL 外部源数组。',
  content: '完整 SCL 源码文本，块声明与结束语句须配对。',
  blocks: '从此源码生成并在回读时核验的 PLC 块名数组。',
  tags: '变量定义数组。每个名称在对应变量表中唯一。',
  tag: '已声明的标签名。',
  plcTag: '由 HMI 变量引用的 PLC 标签名。',
  address: 'PLC 标签绝对地址，例如 %MW10。',
  screens: '生成的经典 HMI 画面数组。',
  fields: '画面内关联指定标签的 I/O 域数组。',
  networks: '按顺序执行的 LAD 网络列表。',
  rung: '从左到右的指令序列。末端须为线圈、可执行指令盒或终止型并联输出。',
  branches: '并联支路数组，每项为一个有序指令列表。各支路须全部汇合或全部终止。',
  op: 'LAD 指令类型，决定必须提供的操作数、实参与实例信息。',
  operand: '符号、绝对地址或常量。线圈等写端要求可写目标。',
  bit: '边沿检测使用的可写 Bool 存储位。',
  scope: '操作数或实例的作用域，取值由对应对象的枚举定义。',
  path: '符号路径分段数组，例如 ["Machine", "Ready"]。',
  area: '绝对地址存储区，Input、Output 或 Memory。',
  bitOffset: '字节内的位偏移，从 0 起。',
  attributes: '可选块属性，如访问布局、头部版本或 IEC 检查。',
  author: '块头作者文本。',
  family: '块头家族文本。',
  headerVersion: '块头主次版本，格式如 0.1。',
  secondaryType: '可选的次级块类型标识。',
  memoryLayout: '选择 Optimized 或 Standard 的块访问布局。',
  iecCheck: '是否开启 IEC 检查。',
  setENOAutomatically: '是否自动生成块的 ENO。',
  interface: '按 PLC 块允许的接口区段声明成员。',
  Input: '输入成员数组。',
  Output: '输出成员数组。',
  InOut: '可读写的输入输出成员数组。',
  Static: 'FB 的持久实例成员数组。',
  Temp: '块本次调用内的临时成员数组。',
  Constant: '常量成员数组。',
  Return: 'FC 返回值成员，最多一项。',
  members: '此嵌套区段中的成员定义数组。',
  section: '接口成员或调用形参所属的区段。',
  sections: '复杂成员的嵌套接口区段数组。',
  dataType: 'TIA 数据类型，例如 Bool、Int、DInt。实际绑定的类型须兼容。',
  valueType: 'IEC 计数器的整数类型。',
  srcType: '转换指令的源操作数类型。',
  destType: '转换指令的输出类型。',
  timeType: '定时器时间类型，Time 或 LTime。',
  version: '成员指令的实例版本，例如 1.0。',
  startValue: '接口成员的初始值文本，格式须匹配数据类型。',
  remanence: '成员保持属性，Retain 或 NonRetain。',
  accessibility: '成员访问性，Public 或 Private。',
  externalAccessible: '是否允许外部访问此成员。',
  externalVisible: '是否在外部接口显示此成员。',
  externalWritable: '是否允许外部写入此成员。',
  setPoint: '是否将成员标记为设定值。',
  title: '块或网络的显示标题。',
  comment: '块、网络或成员的说明文字。',
  negated: 'true 使用常闭触点，默认普通常开。',
  in: '传送或转换指令的输入操作数。',
  in1: '第一个比较操作数。',
  in2: '第二个比较操作数。',
  inputs: '数学指令输入操作数，按公式参数顺序填写。',
  out: '接收计算或转换结果的可写操作数。',
  outputs: '接收传送结果的可写操作数数组。',
  equation: 'Calc 公式，例如 IN1 + IN2。输入编号对应 inputs 中的位置。',
  instance: '定时器、计数器或 FB 的实例。局部多重背景须在 Static 声明。',
  parameters: '被调用块的形参与实参绑定列表。',
  eno: '可选的可写 Bool 输出，用于接收子块 ENO。',
  CD: 'IEC 计数器向下计数输入。',
  CV: 'IEC 计数器当前计数值输出。',
  ET: 'IEC 定时器已逝时间输出。',
  LD: 'IEC 计数器装载预设值的 Bool 输入。',
  PT: 'IEC 定时器预设时间。',
  PV: 'IEC 计数器预设值。',
  Q: '定时器或计数器的 Bool 状态输出。',
  QD: 'IEC 双向计数器向下状态输出。',
  QU: 'IEC 双向计数器向上状态输出。',
  R: 'IEC 计数器复位输入。',
  kind: '经典 HMI DSL 对象类型，tagTable 或 screen。',
  controls: '画面控件数组，包括 I/O 域、按钮、文本和状态指示。',
  type: '控件、动画或事件动作的精确类型，由对应 schema 枚举限制。',
  tagReferences: '可选的画面标签声明列表，条目含名称和数据类型。',
  screenReferences: '允许在导航事件中使用的已有画面名数组。',
  screen: '导航事件使用的目标画面名。',
  left: '控件左边缘距画面原点的像素数。',
  top: '控件上边缘距画面原点的像素数。',
  width: '画面或控件宽度，单位像素。',
  height: '画面或控件高度，单位像素。',
  mode: 'I/O 域工作模式，例如 input_output 表示读写。',
  fontSize: '控件字体大小，单位磅。',
  styleItem: '经典 WinCC 样式项名。',
  tabIndex: '控件的键盘 Tab 顺序索引。',
  enabled: '控件是否启用。',
  text: '显示文本或默认按钮文本。',
  textOn: '按钮打开状态的显示文本。',
  backgroundColor: '背景颜色，由三个 0–255 的 RGB 整数组成。',
  borderColor: '边框颜色，由三个 0–255 的 RGB 整数组成。',
  borderWidth: '边框宽度，单位像素。',
  color: '颜色值，由三个 0–255 的 RGB 整数组成。',
  foreColor: '前景颜色，由三个 0–255 的 RGB 整数组成。',
  animation: '控件的单个动画对象。',
  animations: '控件的动画数组，同类动画须符合 DSL 的唯一性约束。',
  actions: '按钮事件绑定数组。',
  event: '触发按钮动作的 WinCC 事件，例如 Press。',
  objectNumber: 'ActivateScreen 的对象编号，省略使用 0。',
  ranges: '外观动画区间列表，由下界、上界和配色组成。',
  lower: '外观动画范围下界，包含此值。',
  upper: '外观动画范围上界，包含此值。',
  value: '绑定实参或动画状态，按所在对象的 schema 选择操作数、布尔或整数。',
  endValue: '可见性区间的结束值，省略时等于开始值。',
  visible: '命中指定条件时是否显示控件。',
  fieldLength: 'I/O 字段的显示长度。',
  format: 'I/O 字段显示格式，取值由控件 DSL 枚举定义。',
  formatPattern: 'I/O 值的显示格式模板。',
  dataFormat: '标签在经典 HMI XML 中使用的数据格式。',
  hmiDataType: '原生经典 HMI 数据类型选项。',
  acquisitionCycle: '经典 HMI 标签采集周期名称。',
  length: '标签长度，按所选数据类型填写。',
};

function describeNestedFields(schema) {
  if (Array.isArray(schema)) return schema.map(describeNestedFields);
  if (!schema || typeof schema !== 'object') return schema;
  return Object.fromEntries(Object.entries(schema).map(([key, value]) => {
    if (key !== 'properties') return [key, describeNestedFields(value)];
    return [key, Object.fromEntries(Object.entries(value).map(([name, field]) => [
      name, { description: field.description ?? nestedDescriptions[name], ...describeNestedFields(field) },
    ]))];
  }));
}

export const V16_PROJECT_TOOLS = definitions.map(([action, riskLevel, description, properties, required, schemaOptions]) => ({
  name: `bridge_${action}`,
  category: 'Bridge',
  description,
  riskLevel,
  minVersion: 16,
  maxVersion: 16,
  parameters: Object.keys(properties),
  source: 'universal-bridge',
  inputSchema: describeNestedFields({ type: 'object', properties, ...(required ? { required } : {}), ...schemaOptions }),
}));

export const V16_TOOL_SCHEMAS = new Map([
  [V16_SCAFFOLD_TOOL, describeNestedFields(V16_SCAFFOLD_SCHEMA)],
  ...V16_PROJECT_TOOLS.map(({ name, inputSchema }) => [name, inputSchema]),
]);

export const V16_ONLY_ACTIONS = new Set([...V16_TOOL_SCHEMAS.keys()].map((name) => name.slice('bridge_'.length)));
