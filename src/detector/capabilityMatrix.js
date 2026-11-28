/**
 * 博途全版本能力定义模板（V16-V21）
 */
const FEATURE_CATALOG = [
  {
    id: 'project-tree',
    category: '工程导航',
    name: '工程结构树读取 (GetProjectTree)',
    minVersion: 16,
    nativeFrom: 21,
    note: 'V21 由内置 TiaMcpServer 原生提供；V16-V20 通过 Universal Openness Bridge 适配。'
  },
  {
    id: 'scl-import',
    category: '代码生成与导入',
    name: 'SCL 源码预检与导入编译',
    minVersion: 16,
    nativeFrom: 21,
    note: '统一经过 preflight 编码与语法预检后，按版本路由至原生引擎或 Bridge 执行导入。'
  },
  {
    id: 'block-export-xml',
    category: '逆向与审计',
    name: 'SimaticML XML 块导出',
    minVersion: 16,
    nativeFrom: 21,
    note: '支持将 FB/FC/OB/DB 导出为 SimaticML XML 供离线审计与版本比对。'
  },
  {
    id: 'block-logic-analyze',
    category: '逆向与审计',
    name: '离线块逻辑解析 (XML / S7DCL / SCL)',
    minVersion: 16,
    nativeFrom: 16,
    note: '纯 Node.js 离线解析器，无需连接博途即可提取接口、网络表达式与常通/常断触点警告。'
  },
  {
    id: 's7dcl-text',
    category: '代码生成与导入',
    name: 'S7DCL 文本块读写与逻辑还原',
    minVersion: 20,
    nativeFrom: 21,
    note: 'S7DCL 文本格式需 TIA Portal V20 及以上版本支持，V21 具备完整原生工具支持。'
  },
  {
    id: 'scaffold-project',
    category: '自动化建模',
    name: '一站式 PLC 站点与硬件建站 (ScaffoldProject)',
    minVersion: 16,
    nativeFrom: 21,
    note: 'V16 使用带经典 HMI 集成连接的样板工程。V20/V21 使用对应运行时。'
  },
  {
    id: 'wincc-unified',
    category: 'HMI 集成',
    name: 'WinCC Unified ES 画面与变量联动',
    minVersion: 18,
    nativeFrom: 21,
    requiredOption: 'WinCC Unified ES',
    note: '需本机安装 WinCC Unified ES 选件及 Siemens.Engineering.WinCCUnified.dll。'
  },
  {
    id: 'safety-fblock',
    category: '安全系统',
    name: 'STEP 7 Safety 安全程序读写',
    minVersion: 17,
    nativeFrom: 21,
    requiredOption: 'STEP 7 Safety',
    note: '需本机安装 STEP 7 Safety 选件及 Siemens.Engineering.Safety.dll。'
  },
  {
    id: 'vci-git',
    category: '版本控制',
    name: 'VCI (Version Control Interface) Git 映射',
    minVersion: 17,
    nativeFrom: 21,
    note: 'V21 原生支持 VCI 工作区同步与映射。'
  },
  {
    id: 'headless-prewarm',
    category: '性能优化',
    name: '无界面实例预热 (冷启动加速)',
    minVersion: 20,
    nativeFrom: 21,
    note: '通过内置 V21 运行时保持预热会话，将冷启动时间从分钟级缩短至秒级。'
  }
];

/**
 * 根据环境扫描结果生成 V16-V21 各版本与本机实际安装的能力矩阵
 * @param {object} [environmentScan] scanEnvironment() 的返回值
 * @returns {{
 *   detectedVersions: number[],
 *   activeVersion: number | null,
 *   features: Array<{
 *     id: string,
 *     category: string,
 *     name: string,
 *     status: 'native' | 'bridge' | 'unsupported',
 *     engine: string,
 *     minVersion: number,
 *     note: string
 *   }>
 * }}
 */
export function getCapabilityMatrix(environmentScan = {}) {
  const installations = Array.isArray(environmentScan?.installations)
    ? environmentScan.installations
    : [];
  const runningProcesses = Array.isArray(environmentScan?.runningProcesses)
    ? environmentScan.runningProcesses
    : [];

  const detectedVersions = installations
    .map((item) => item.majorVersion)
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => b - a);

  const runningVersion = runningProcesses.find((p) => Number.isFinite(p?.inferredVersion))?.inferredVersion ?? null;
  const activeVersion = runningVersion ?? (detectedVersions.includes(21) ? 21 : detectedVersions[0] ?? null);
  const activeInstall = installations.find((item) => item.majorVersion === activeVersion) || null;
  const activeOptions = new Set(activeInstall?.options || []);

  const features = FEATURE_CATALOG.map((item) => {
    if (item.id === 'block-logic-analyze') {
      return {
        id: item.id,
        category: item.category,
        name: item.name,
        status: 'native',
        engine: 'Node.js 离线解析引擎 (blockAnalyzer)',
        minVersion: item.minVersion,
        note: item.note
      };
    }

    if (activeVersion === null) {
      return {
        id: item.id,
        category: item.category,
        name: item.name,
        status: 'unsupported',
        engine: '未检测到博途实例',
        minVersion: item.minVersion,
        note: `本机未检测到已安装的博途版本；${item.note}`
      };
    }

    if (item.id === 'scaffold-project' && [17, 18, 19].includes(activeVersion)) {
      return {
        id: item.id,
        category: item.category,
        name: item.name,
        status: 'unsupported',
        engine: '当前版本无对应的 ScaffoldProject 工具',
        minVersion: item.minVersion,
        note: item.note,
      };
    }
    if (activeVersion < item.minVersion) {
      return {
        id: item.id,
        category: item.category,
        name: item.name,
        status: 'unsupported',
        engine: `当前版本 V${activeVersion} 低于最低要求 V${item.minVersion}`,
        minVersion: item.minVersion,
        note: item.note
      };
    }

    if (item.requiredOption && !activeOptions.has(item.requiredOption)) {
      return {
        id: item.id,
        category: item.category,
        name: item.name,
        status: 'unsupported',
        engine: `缺少选件: ${item.requiredOption}`,
        minVersion: item.minVersion,
        note: item.note
      };
    }

    if (activeVersion === 16) {
      return {
        id: item.id,
        category: item.category,
        name: item.name,
        status: 'bridge',
        engine: 'Universal Openness Bridge (V16 原生内置)',
        minVersion: item.minVersion,
        note: item.note
      };
    }

    if (activeVersion >= item.nativeFrom && activeInstall?.dllStatus?.complete !== false) {
      return {
        id: item.id,
        category: item.category,
        name: item.name,
        status: 'native',
        engine: `TIA_Portal_Openness_MCP (V${activeVersion})`,
        minVersion: item.minVersion,
        note: item.note
      };
    }

    return {
      id: item.id,
      category: item.category,
      name: item.name,
      status: 'bridge',
      engine: `Universal Openness Bridge (V${activeVersion})`,
      minVersion: item.minVersion,
      note: item.note
    };
  });

  return {
    detectedVersions,
    activeVersion,
    features
  };
}
