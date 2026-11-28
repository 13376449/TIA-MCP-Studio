# 上游仓库能力与技术模式提炼清单（UPSTREAM_CAPABILITIES）

本文档汇总并提炼 `upstream/` 目录下全部 14 个上游参考仓库的核心功能、协议规范、架构模式与工程边界，供 `tia-mcp-studio` 的版本探测（`@detector`）、统一网关与预检（`@gateway`）、通用桥接（`@bridge`）及后续工具链演进参考。

---

## 1. 上游仓库清单与拉取状态

`upstream/` 共包含 14 个参考基线仓库，均已清理各自内部的嵌套 `.git` 目录：

| 仓库目录 | 上游来源 / 定位 | 状态 | 核心技术栈 | 许可证 |
|---|---|---|---|---|
| `upstream/tia-portal-openness-code-snippets` | `siemens/tia-portal-openness-code-snippets`（官方示例） | 已拉取（已删 `.git`） | C# / NUnit / Openness V20–V21 | Siemens Royalty-free |
| `upstream/totally-integrated-claude` | `Czarnak/totally-integrated-claude`（Agent Skill 路由框架） | 已拉取（已删 `.git`） | Skills / PowerShell / C# / Python | MIT |
| `upstream/tia-openness` | `renanlido/tia-openness`（PLCWare HTTP 桥接与文档中心） | 已拉取（已删 `.git`） | HTTP/JSON `serve` + Node MCP 客户端 | 引擎专有 / MCP 客户端 MIT |
| `upstream/SimaticML` | `caprican/SimaticML`（SimaticML XML 模型与 XSD） | 已拉取（已删 `.git`） | C# / XSD / XML 序列化 | 开源 |
| `upstream/OpennessProfinetEditor` | `SiemensIndustryPL/OpennessProfinetEditor`（V15.1/V16 PROFINET 批量编辑器） | v3.1 已拉取（已删 `.git`） | C# WinForms / Openness V16 | 开源 |
| `upstream/tia_auto_save` | `ajbrickhouse/tia_auto_save`（Python + pythonnet 自动保存守护） | v3.1 已拉取（已删 `.git`） | Python / `pythonnet` (`clr`) / `schedule` | 开源 |
| `upstream/tia-portal-openness-ai` | `huahaizo/tia-portal-openness-ai`（V15–V21 探测与延迟解析脚手架） | v3.1 已拉取（已删 `.git`） | PowerShell / C# / Skill | 开源 |
| `upstream/tia-portal-openness-unified-library` | `tia-portal-applications/tia-portal-openness-unified-library`（统一连接器封装） | v3.1 已拉取（已删 `.git`） | C# (`UnifiedOpennessConnector`) | 开源 |
| `upstream/tia-linter` | `Thomas-Schlangen/tia-linter`（PLC 项目静态质量检查器） | v3.2 新拉取（已删 `.git`） | Python / Pydantic v2 / `pythonnet` / YAML | GPL-3.0 |
| `upstream/tia-openness-api-client` | `Repsay/tia-openness-api-client`（Python Openness 客户端与 `.pyi` 类型存根） | v3.2 新拉取（已删 `.git`） | Python 3.11 / `Siemens.Engineering` Typings | MIT |
| `upstream/tia-portal-mcp` | `Czarnak/tia-portal-mcp`（高安全标准 V21 MCP Server） | 已有基线 | C# (.NET 10 + net48 Worker) | MIT |
| `upstream/tiaportal-mcp` | `tiaportal-mcp`（Git 风格 `tia` 工作流与 S7DCL） | 已有基线 | C# / Openness V21 / VCI / S7DCL | 开源 |
| `upstream/tiaopen-mcp` | `eponce00/tiaopen-mcp`（轻量 Node + PowerShell MCP） | 已有基线 | Node.js + Zod + PowerShell | MIT |
| `upstream/TIA_Portal_Openness_MCP` | `bulaofen0036-coder/TIA_Portal_Openness_MCP`（全量交付包 + CLI） | 已有基线 | C# (net48 V20/V21) + Skill + 模板 | MIT |

---

## 2. 核心技术特性提炼

### 2.1 官方 Openness 代码模式与版本差异

来自 `tia-portal-openness-code-snippets` 与 `TIA_Portal_Openness_MCP`：

1. **V20 与 V21 程序集架构差异**：
   - **V20 及更早版本**：绑定单体程序集 `Siemens.Engineering.dll`（位于 `PublicAPI\V<ver>`）。
   - **V21+**：采用模块化拆分程序集（`Siemens.Engineering.Base.dll`、`Siemens.Engineering.Step7.dll` 等，位于 `PublicAPI\V21\net48`）。因此 V20 与 V21 的 .NET Worker 可执行文件通常不可混用，需按版本分槽位构建或动态路由（如 `TIA_Portal_Openness_MCP` 的自路由重执行机制）。
2. **官方 Snippet 组织模式（`tia-portal-openness-code-snippets`）**：
   - 提供 **`Plain`**（原生 Openness API）与 **`WithExtensions`**（扩展方法封装）两套并行工程，按产品选件拆分为 `Step7`、`Startdrive`、`Startdrive.Dcc` 三个子集（`.slnf` 解决方案过滤器）。
   - 示例已覆盖 `Step7.zap21` 测试夹具与 `HardwareCatalog.Find`、`Setup` 基类自动拉起/附着 `TiaPortal` 实例等基础模式。
3. **Openness 能力边界（`TIA_Portal_Openness_MCP/手册/openness-limitations.md`）**：
   - Openness 本质是**工程态（Engineering）API**，不支持读取/切换 CPU 运行态模式（`RUN`/`STOP`）、清空所有强制值（`ClearForces`）、读取诊断缓冲区（`DiagnosticBuffer`）或在线模块健康状态。
   - 运行态监控与变量读写应明确引导至 **OPC UA** 或 **S7 通信通道**，避免用脆弱的反射存根伪造支持。

### 2.2 SimaticML XML 块结构与 Schema 体系

来自 `SimaticML`：

1. **根节点与文档封装（`Models/Document.cs`）**：
   - 根元素 `<Document>` 包含 `<Engineering>` 版本声明、可选 `<DocumentInfo>` 元数据，以及多态工程对象数组：
     - 程序块：`SW.Blocks.OB`、`SW.Blocks.FC`、`SW.Blocks.FB`、`SW.Blocks.GlobalDB`、`SW.Blocks.InstanceDB`、`SW.Blocks.ArrayDB`
     - 变量表与数据类型：`SW.Tags.PlcTagTable`、`SW.Types.PlcStruct`
     - 监控与强制表：`SW.WatchAndForceTables.PlcWatchTable`
2. **XSD Schema 分层（`Schemas/`）**：
   - `Commons/`：通用多语言文本（`MultilingualText`）、属性列表（`AttributeList`）等基础类型。
   - `InterfaceSections/`：块接口区（`Input`、`Output`、`InOut`、`Static`、`Temp`、`Constant`、`Return`）定义。
   - `PlcBlocks/`：按语言与功能细分为 `Access`、`CompileUnit`、`Graph`、`InstanceSupervision`、`LADFBD`、`SCL`、`STL`、`TypeSupervision`。
   - `TechnologicalObjects/`：工艺对象 XML Schema；另含 `IdentImportExport.xsd` 与 `SW_Interface_Snapshot.xsd`。
3. **工程化构造器（`Builders/PlcBlockBuilder.cs`、`PlcStructBuilder.cs`）**：
   - 通过强类型模型与 `TiaPortalVersion`（默认 `20`）/ `Culture` 参数生成可校验的 SimaticML XML；配合 `TIA_Portal_Openness_MCP` 的版本归一化逻辑，可在导入时将 XML 的 `Engineering version` 适配为当前已连接的 Portal 版本，避免 `"engineering version 'V21' is not supported"` 错误。

### 2.3 S7DCL 文本格式与 Git 友好工作流

来自 `tiaportal-mcp` 与 `TIA_Portal_Openness_MCP`：

1. **SIMATIC SD 文本格式（`.s7dcl` / `.s7res`）**：
   - 在 V20+（块）与 V21+（PLC 数据类型 UDT）上，通过 `ExportAsDocuments` / `ImportFromDocuments` 导出为面向 Git Diff 的纯文本格式，相比冗长的 SimaticML XML 更适合 AI 阅读与代码评审。
   - **限制与回退策略**：
     - 工程对象需先在 TIA Portal 中执行过 **Tools > Prepare for Simatic SD**，否则 Openness 会拒绝导出。
     - 含有 STL 网络的 LAD/FBD 块以及纯粹的 STL 块不支持 SIMATIC SD，需自动回退为 `.xml` 或 `.awl`。
2. **`tia.json` 格式清单与 Porcelain 工作流（`tiaportal-mcp`）**：
   - Openness 无法直接读取 TIA 全局设置中的 VCI 导出格式，因此通过导出根目录下的 `tia.json`（`version-control-interface` 字段）显式记录各类对象（`code-blocks-LAD/FBD/SCL/STL/GRAPH`、`data-blocks`、`plc-data-types` 等）的导出格式。
   - 提供类 Git 的 `tia init` / `tia connect` / `tia pull` / `tia push`（基于 `git status` 增量推送变更文件，支持多轮依赖重试导入）工作流。
3. **VCI 工作区自动映射（`TIA_Portal_Openness_MCP` v2.5.0）**：
   - 自动创建 VCI 工作区并映射整个软件树，结合 `tools/vci-watch/` 在编译成功后自动导出、生成 CHANGELOG 并提交 Git。

### 2.4 CLI / Skill 路由与工具分层

来自 `totally-integrated-claude` 与 `TIA_Portal_Openness_MCP`：

1. **多路径 Skill 路由框架（`totally-integrated-claude`）**：
   - 入口 Skill `tia-openness-roadmap` 根据用户约束与任务类型进行确定性路由：
     - **纯代码静态审查**：直接路由至独立 `plc-code-analysis`（支持 raw SCL/ST、SIMATIC SD、SimaticML，不触发写操作）。
     - **环境诊断**：路由至 `tia-doctor`（`probe.ps1`，只读探测 V21 `Siemens.Automation.Portal.exe`、`Siemens.Engineering.Base.dll`、模块化 API 元数据及 `Siemens TIA Openness` Windows 用户组）。
     - **Python 路径**：`tia-python`（封装 Siemens TIA Scripting Python V1.4.3）。
     - **C# Openness 路径**：强制先加载 `tia-csharp-common`（处理进程附着、`ExclusiveAccess`、`Transaction`、`Dispose`），再按域加载 11 个专业 Skill（`tia-project-general`、`tia-devices-general`、`tia-plc-operations`、`tia-hmi-operations`、`tia-networks`、`tia-simatic-drives`、`tia-import-export`、`tia-multiuser`、`tia-teamcenter`、`tia-testsuite`、`tia-sivarc`）。
     - **高级/扩展路径**：`tia-mac-module-builder`（MAC V21.0.5）与 `addin-operations`（TIA Portal Add-In）。
2. **工具分层与 Token 预算控制（`TIA_Portal_Openness_MCP`）**：
   - 全量 235+ 工具按 `[L0]`（核心生命周期）/ `[L1]`（常用读写与构建）/ `[L2]`（高阶专项）分层。
   - 默认启用 `lite` 配置（仅暴露 52–65 个核心工具，约 57 KB schema，避免触发 VS Code Copilot 128 工具上限或 Windsurf 100 工具上限），其余工具通过 `FindTools` + `CallTool` 按需动态发现与调用。
3. **双模式声明式 CLI（`TIA_Portal_Openness_MCP`）**：
   - 同一 `TiaMcpServer.exe` 既可作为 MCP Server，也可作为无客户端依赖的 CLI：`tia <verb>`（`gen` / `patch` / `compile` / `export` / `import` / `describe` / `prewarm` / `config` / `doctor` / `schema` / `version`），支持 YAML/JSON 规格输入与标准退出码（`0` 成功、`1` 部分步骤失败、`2` 错误）。

### 2.5 HTTP 桥接与本地服务化架构

来自 `tia-openness`（PLCWare）与 `TIA_Portal_Openness_MCP`：

1. **Engine + Thin MCP Client 分离架构（`tia-openness`）**：
   - **本地引擎 `serve`**：运行在 Windows（net48 / x64）上的守护进程（如 `TIAOpenness.exe serve 5000`），内部封装程序集解析与**单线程串行 Openness Worker**（独占 `TiaPortal` 实例），对外暴露标准 HTTP/JSON API 与系统托盘 GUI（启停、状态监控、一键配置 AI 客户端）。
   - **轻量 MCP 桥接 `@renanlido/tia-openness-mcp`**：纯 Node.js/stdio MCP 客户端，通过 `TIA_API_BASE`（如 `http://localhost:5000`）转发调用至 `serve`，支持跨机/容器/WSL 远程驱动 Windows 上的 TIA Portal。
2. **预热驻留优化（`TIA_Portal_Openness_MCP`）**：
   - 针对 TIA Portal 冷启动耗时约 3 分钟的痛点，提供 `prewarm` 机制保持无头 TIA 实例常驻，使后续连接与执行缩短至约 1 秒。

### 2.6 安全闸门、预检规则与写保护

来自 `tia-portal-mcp` 与 `tiaopen-mcp`：

1. **三级访问模式与解析优先级（`tia-portal-mcp/TiaMcpServer/Cli/AccessModeParser.cs`）**：
   - 支持 `read-only`（默认）、`read-write`、`full` 三级模式，解析优先级为 **CLI 参数（`--read-only` / `--read-write` / `--access-mode`） > 环境变量（`TIA_MCP_ACCESS_MODE`） > 默认 `read-only`**；互斥参数直接报错拒绝启动。
2. **写入安全闭环（`tia-portal-mcp`）**：
   - **严格工程绑定**：禁止隐式附着首个枚举到的工程，多候选时返回 `target_ambiguous`，身份漂移时返回 `binding_conflict` 并阻断写入。
   - **乐观锁与只读防截断**：`plc_read` 返回 `contentHash`（`xml:sha256:<hex>` / `source:sha256:<hex>`），`plc_write` 校验 `expectedContentHash`，状态变更则拒绝（`state_changed`）；超出预算的文本整块省略不截断且不提供 hash。
   - **批量语义与审计**：支持 `dryRun: true` 预览，遇错即停不回滚，所有写请求与拒绝记录写入 `writes-yyyy-MM-dd.jsonl`（Audit v2）。
3. **SCL 静态预检与 LAD JSON 生成（`tiaopen-mcp/scripts/preflight-scl.ps1`）**：
   - **非 ASCII 字符检测**：逐行逐列扫描 `code > 127` 的字符并给出行列号，防止 TIA Openness 导入无 BOM 中文或特殊字符时产生乱码或隐晦报错。
   - **保留字标识符冲突检测**：匹配声明语法 `^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(?![=])`（排除 `IN := ...` 等实参赋值），拦截与 IEC/TIA SCL 保留字（如 `IN`、`OUT`、`AT`、`MOD`、`STRING`、`TIME` 等）同名的变量声明。
   - **结构化 LAD 生成**：`build_lad_block` 支持从 JSON 流描述直接渲染符合 TIA XML 规范的梯形图（LAD）块。

---

## 3. 对 `tia-mcp-studio` 的参考建议

- **供 `@detector` 参考**：
  - 结合 `totally-integrated-claude/skills/tia-doctor/probe.ps1` 与 `TIA_Portal_Openness_MCP` 的注册表探测逻辑，精准区分 V20 单体 `Siemens.Engineering.dll` 与 V21 模块化 `PublicAPI\V21\net48\Siemens.Engineering.Base.dll`，并核验 `Siemens TIA Openness` / `Siemens TIA Portal Openness Users` 本地用户组及 AllowList 状态。
- **供 `@gateway` 参考**：
  - 沿用 `AccessModeParser` 的三级安全闸门与优先级语义，结合 `preflight-scl.ps1` 的非 ASCII / 保留字规则扩展至 `.s7dcl` 与 `.xml` 多格式预检（含 UTF-8 BOM 自动补齐）；参考 `TIA_Portal_Openness_MCP/manifest/tools-list.json` 的 L0/L1/L2 分层提供目录检索与按需激活，降低客户端上下文负载。
- **供 `@bridge` 参考**：
  - 参考 `tia-openness` 的串行 Worker + HTTP 桥接思想与 `tia-portal-openness-code-snippets` 的 `AssemblyResolve` / `ExclusiveAccess` / `Transaction` 模式，确保 V16–V20 降级桥接与 V21 原生 Worker 在单一工程写锁下安全协同。

---

## 4. v3.1 生态扩展精华（V16 API、PROFINET 批量编辑、Auto-Save 与 V15–V21 探测）

### 4.1 V16 API 与注册表/程序集特征（`OpennessProfinetEditor` & `UnifiedOpennessLibrary`）

1. **V16 注册表路径与无 `net48` 子目录结构**：
   - `OpennessProfinetEditor/NetEditor/Form1.cs` 揭示了 V16（及 V15.1）的注册表定位模式：直接读取 `HKLM\SOFTWARE\Siemens\Automation\Openness\16.0\PublicAPI\16.0.0.0`（或 `15.1\PublicAPI\15.1.0.0`）下的程序集键值，通过 `AppDomain.CurrentDomain.AssemblyResolve` 按需 `Assembly.LoadFrom`。
   - 与 V21 的 `PublicAPI\V21\net48\` 不同，V16 的 `PublicAPI\V16\` 目录下**无 `\net48` 子级**，直接存放 `Siemens.Engineering.dll`（`PublicKeyToken=d29ec89bac048f84`）与 `Siemens.Engineering.Hmi.dll`。
2. **统一连接器封装模式（`tia-portal-openness-unified-library`）**：
   - 通过可释放对象 `UnifiedOpennessConnector`（实现 `IDisposable`）统一管理 `TiaPortal` 实例生命周期，确保退出时通过 `using` 自动释放 COM/进程句柄，避免残留无头进程。

### 4.2 PROFINET 批量编辑与冲突校验（`OpennessProfinetEditor`）

来自 `OpennessProfinetEditor/NetEditor/`：

1. **三层拓扑抽象**：
   - 将网络视图拆分为 `ProjectLevel` → `SubnetLevel`（子网）→ `IoSystemLevel`（IO 系统：IO Controller + IO Devices）以及未分配设备的 `UnusedDeviceItems` 与 `NetworkDeviceItem`，清晰覆盖 PROFINET 设备全部网络属性（`InterfaceOperatingMode`、`DeviceName`、`PnDeviceName`、`autoGeneratePnName`、`PnDeviceNumber`、`IpAddress`、`AddressMask`、`RouterAddress`、`PnSubnetName`、`IoSystemName`）。
2. **预检与事务提交**：
   - **冲突高亮**：表格中实时检测整个工程内的重复 IP 地址并标红提醒，防止下发后编译报错。
   - **独占锁 + 事务原子性**：编辑期间通过 `ExclusiveAccess` 锁定 TIA Portal UI 并开启 `Transaction`，在用户点击 `Commit Changes` 前变更处于暂存态；提交后仍支持在 TIA Portal 内使用 `Ctrl+Z` 撤销，未提交前点击 `Disconnect` 可安全回滚。
3. **CSV 导出（`CSVExporter.cs`）**：
   - 以分号 `;` 分隔导出全部子网、IO 系统与未连接设备清单，便于离线批量规划与审计。

### 4.3 Auto-Save 防丢档守护机制（`tia_auto_save`）

来自 `tia_auto_save/TIA_Auto_Save_V0.1.py`：

1. **运行中进程发现与附着**：
   - 调用 `TiaPortal.GetProcesses()` 枚举本机所有活跃博途进程，提取 `ProjectPath` 供用户选择目标工程，并通过 `process.Attach()` 建立连接后获取 `mytia.Projects[0]`。
2. **定时保存与在线状态保护**：
   - 基于可配置间隔（分钟级）定时触发 `myproject.Save()`，配合倒计时进度状态提示。
   - **关键异常边界**：当 TIA Portal 与 PLC 或 PLCSIM 处于**在线（ONLINE）状态**时，`Save()` 会抛出 `Siemens.Engineering.EngineeringTargetInvocationException`。守护进程必须显式捕获该异常并提示用户先转离线（Offline），而不能静默失败或中断守护循环。

### 4.4 V15–V21 目录探测与 JIT 延迟加载精华（`tia-portal-openness-ai`）

来自 `tia-portal-openness-ai/scripts/new-openness-controller.ps1` 与 `references/openness-patterns.md`：

1. **跨版本 PublicAPI 目录自动探测**：
   - 统一扫描 `C:\Program Files\Siemens\Automation\Portal V*\PublicAPI\V*\Siemens.Engineering.dll`（覆盖 `V15`、`V15_1`/`V15.1`、`V16`、`V17`、`V18`、`V19`、`V20`、`V21`），解析主次版本号并按降序自动优选最高可用版本（`Auto` 模式）。
   - 同时检查当前用户是否属于本地组 `Siemens TIA Openness`（及提示添加后需注销重登录使 Token 生效）。
2. **规避 `Main` 方法 JIT 提前加载导致的 `FileNotFoundException`**：
   - 在 .NET Framework 中，若 `Main` 方法直接引用 `TiaPortal`、`TiaPortalMode` 或 `Project` 等 Siemens 类型，JIT 编译 `Main` 时会在第一行代码执行前就尝试解析 `Siemens.Engineering.dll`，导致 `AssemblyResolve` 注册过晚而崩溃。
   - **标准五步法**：`Main` 仅解析基础类型（字符串/布尔/路径）→ 注册 `AppDomain.CurrentDomain.AssemblyResolve` → 从选定 `PublicAPI` 显式预加载 `Siemens.Engineering.dll` → 通过反射或独立延迟方法调用 Runner → 仅在 Runner 内部引用 Siemens 类型。
3. **执行纪律与回读验证**：
   - 严禁仅凭进程退出码 `0` 或文件时间戳判定 Openness 修改成功；硬件创建或关键写入后必须通过只读查询或重开工程回读验证对象存在。

---

## 5. v3.2 生态扩展精华（`CrossReferenceService`、`Compressed` 归档与 PLC Linter 规则）

### 5.1 `CrossReferenceService` 查询约束与大工程内存控制（`tia-linter`）

来自 `tia-linter/src/tia_linter/checks/_tia_helpers.py` 与 `config/default.yaml`：

1. **服务挂载粒度（核心限制）**：
   - `GetService[CrossReferenceService]()` **不能在 `PlcSoftware` 整体上调用**，仅支持单个 STEP-7 工程对象：`OB`、`FB`、`FC`、`DB`（全局 DB / 实例 DB / 数组 DB）、`PLC Tag`、`PLC System Constant`、`PLC UDT`。
   - **Interface Member 特殊处理**：DB/FB/FC 内部接口成员不能直接调用 `GetService[CrossReferenceService]()`，而是作为文本子节点（`UnderlyingObject == null`）出现在所属块 `SourceObject.Children` 下，需通过名称匹配检索。
2. **调用与过滤范式**：
   - 通过 `service.GetCrossReferences(CrossReferenceFilter.AllObjects)`（或指定过滤枚举）获取 `result.Sources`，提取首项 `SourceObject` 后遍历其引用位置。
   - **安全/误报防护**：若 `GetService` 异常或返回 `null`，必须显式记录不可用状态，严禁将其等同于“无引用（Dead Code）”。
3. **500,000 句柄上限与 GC/重连防护**：
   - Openness 单会话对活跃 .NET 对象句柄存在硬上限（实测约 `500,000`，超出抛出 `EngineeringOutOfMemoryException`）。
   - 大工程遍历 `CrossReferenceService` 或批量导出 XML 时，需配合 **LRU 缓存**（如 `xml_cache_max_size: 500`、`xref_cache_max_size: 1000`）、周期性强制 `.NET GC.Collect()`（`gc_interval: 200`）以及按权重触发会话重连。

### 5.2 `ProjectArchivationMode::Compressed` 归档条件与 API 签名（`tia-openness-api-client`）

来自 `tia-openness-api-client/typings/Siemens/Engineering/__init__.pyi`：

1. **标准方法签名**：
   - `Project.Archive(DirectoryInfo targetDirectory, string targetName, ProjectArchivationMode archivationMode)`
2. **`ProjectArchivationMode` 枚举值**：
   - `None (0)`：不归档
   - `Compressed (1)`：生成 `.zapXX` 压缩归档包（推荐用于工程备份与交付）
   - `DiscardRestorableData (2)`：丢弃可恢复数据
   - `DiscardRestorableDataAndCompressed (3)`：丢弃可恢复数据并压缩
3. **实机归档前置条件**：
   - 归档前建议先执行 `project.Save()` 确保内存修改已落盘；
   - `targetDirectory` 必须指向**当前工程目录之外的独立目录**（避免“项目目录已存在，无法保存”或自锁冲突），且 `targetName` 应使用带时间戳的唯一文件名（`.zap<version>`）。

### 5.3 PLC Linter 静态检查规则体系（`tia-linter`）

来自 `tia-linter/config/default.yaml`（7 大类共 39 项可配置规则，支持 `warning` / `error` 分级与目录/块级白名单）：

| 类别 | 典型检查项 | 关键实现细节与阈值 |
|---|---|---|
| **1. 注释与文档（1–4）** | 变量/UDT/FB 成员注释、块头描述（`min_laenge: 20`）、网络标题/描述（`max_zeichen: 80`）、变更历史 | FB 的 `Interface.Members` 直接导航为空，须通过 `Block.Export()` 导出 SimaticML XML 解析 |
| **2. 命名规范（5–9）** | 全局/实例 DB 前缀（`^DB_[A-Za-z]`）、I/Q Tag 前缀（`^I_` / `^Q_`）、FB/FC 前缀、全大写常量、禁用 `TEST_`/`DEBUG_` 前缀 | 区分全局 DB 与自动生成的实例 DB 命名规则 |
| **3. 程序结构（10–16）** | 空网络检测（支持 `#` 章节标题白名单）、未使用变量/块（Dead Code）、输入未读/被写（`error`）、输出多处写入（`error`）、过时 STL/AWL、混用语言（默认豁免 FUP+SCL）、单网络最大元素数（`50`）或 SCL 行数（`50`） | 重度依赖 `CrossReferenceService` 与 SimaticML XML `SW.Blocks.CompileUnit` 解析 |
| **4. 硬件与安全（17–18c）** | I/O Tag 对应硬件模块存在性（需剔除 `Rack_0`、ET200SP 位置 `127` 总线适配器及末位服务器模块）、CPU 固件记录、F-CPU Safety 离线密码、通信证书剩余有效期（`min_restlaufzeit_monate: 6`） | 规避 `device_item.Parent` 仅返回 `IEngineeringObject` 的限制 |
| **5. 工程元数据（19–21）** | 必填英文属性（`Author`、`Version` 等）、最大激活语言数（`max: 2`）、编译错误/警告检查（`ICompilable` + 递归展平 `Messages` 叶子节点） | 编译检查宜置于独立隔离会话末尾执行 |
| **6. 库与类型（22–23）** | 过期库类型（`UpdateCheckMode`）、孤立实例 DB（源 FB 已缺失） | 兼容 V21 嵌套 `UpdateCheckResultMessage` |
| **7. 西门子 Styleguide（24–33）** | 注释语言一致性、外部直接读写 FB `Static` 变量（`static_zugriff_extern`）、`VAR_OUTPUT` 多处赋值、重复 `STRUCT` 未抽提为 UDT、OB1 逻辑网络数（`max: 5`）、Know-how 保护/写保护须在块头文档化、非优化块检测（`MemoryLayout`）、根目录块数上限（`20`） | `MemoryLayout` 替代了早期的 `IsOptimizedBlockAccess` 属性 |
