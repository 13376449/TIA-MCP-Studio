# TIA MCP Studio

**TIA MCP Studio** 是一个面向西门子博途（TIA Portal **V16–V21**）的 Windows 统一 MCP 网关、Openness 自动化桥接层与 Electron 桌面控制平台。项目基于 Node.js（ESM，运行时零第三方 npm 依赖）与 PowerShell/C# Openness 桥接实现，支持外部 MCP 客户端（通过 Stdio）以及内置多模型 AI 工作台，以受控方式完成博途工程探测、代码生成、编译诊断与归档。

- **GitHub 仓库**：[13376449/TIA-MCP-Studio](https://github.com/13376449/TIA-MCP-Studio)
- **历史便携版发布页**：[Releases](https://github.com/13376449/TIA-MCP-Studio/releases)（注：当前 `main` 已合入 V16 常驻会话、LAD 与经典 HMI 构建闭环，便携版 `.exe` 需按本文指南重新打包）

---

## 一、项目整体评估

对当前 `main` 分支全量代码、测试与实机联调结果的客观评估如下：

### 1. 已跑通并具备实用价值的能力
- **多版本探测与严格版本隔离（V16–V21）**：通过注册表、运行进程与磁盘路径兜底识别本机博途版本与 Openness PublicAPI（兼容 V16 无 `\net48` 结构与 V21 模块化拆分）。在 V16–V19 环境下自动锁定 `universal-bridge`，物理拦截 `minVersion >= 20` 的工具调用并返回结构化 `VERSION_MISMATCH` 错误。
- **V16 离线自动编程完整闭环**：在原有 24 项通用 Bridge 动作基础上，新增 **13 项 V16 专用工具**，打通 **常驻无界面会话 → 梯级文本/JSON DSL/原生模板 → IR 自动布线与 SimaticML 离线预检 → 导入 → 编译 → 归一化诊断与失败回滚 → 保存重开回读** 的完整链路：
  - **性能可用**：借助长驻 PowerShell Worker 与 Windows Job Object（`v16PortalProcessJob.cs`），工程读取从冷启 `15.79s` 降至同会话 `0.20s`，SCL/LAD/经典 HMI 覆写编译稳定在 `1.2s–3.0s`，关闭或异常终止无僵尸 `Siemens.Automation.Portal` 进程残留。
  - **LAD 架构重构评估（从硬编码 XML 演进为分流与多层编译）**：针对手写 SimaticML `FlgNet` 复杂度高的问题，现已确立 **“SCL 为主、LAD 分层实现”** 架构：复杂状态机与算法下沉至 `bridge_build_and_import_scl`，LAD 侧支持 **原生模板实例化（`bridge_instantiate_lad_template`）**、**Round-trip 网络级增量补丁（`bridge_patch_lad_block`）** 以及 **指令注册表（`ladInstructionRegistry.js`）+ 两阶段 IR 路由（`ladIrRouter.js`）+ `rungText` 梯级文本语法糖（`ladRungSugar.js`）+ 离线 SimaticML 预检（`ladXmlValidator.js`）**；在 V16 虚拟机实测含 SCL FB 多重背景调用的 5 网络 LAD 编译 **0 错误、0 警告**，悬空 `IdentCon` 与语法错误可在毫秒级离线拦截。
  - **经典 WinCC Advanced/Comfort HMI 自动化**：通过 `classicHmiXmlBuilder.js` 支持变量表及 4 类常用控件（只读/读写 I/O 域、静态文本、带 `SetBit`/`ResetBit`/`InvertBit`/`ActivateScreen` 事件按钮、可见性与两段颜色外观动画），内置画面编号冲突预检，在 TP700 Comfort 样板实测编译 **0 错误、0 警告**。
- **工程安全与治理底座**：默认 `read-only` 冷启动、三级安全模式（`read-only` / `read-write` / `full`）、高危删除强制人工审批、单项目写锁、多格式源码预检（SCL/S7DCL/XML 自动补 UTF-8 BOM 与保留字检查）、快照备份与审计日志。
- **可验证的自动化测试基线**：`tests/` 共 16 个测试文件，其中 **15 组纯离线单元测试（135 项用例）全部通过（135/135）**，覆盖探测、桥接、网关门禁、Agent 协议、HTTP/SSE 服务、常驻会话边界、LAD IR/语法糖/模板/XML 校验、HMI 编译器及编译诊断解析器。

### 2. 当前已知边界与待演进项
- **V16 硬件与集成连接仍基于样板起步**：受限于 V16 经典 HMI Openness 对集成连接的原生限制，`bridge_scaffold_project` 及经典 HMI 联调基于随仓库交付的 `examples/V16PanelTemplate.zip`（CPU 1212C V4.4 + TP700 Comfort），尚不支持纯 API 从零组装复杂第三方硬件机架与集成连接。
- **聚焦离线工程态，未覆盖在线调试**：V16 侧尚未实现 `DownloadToPlc`、PLCSIM 在线监控、WatchTable 强置值与 WinCC Runtime 运行时读写（另注：读取诊断缓冲区与切换 CPU `RUN`/`STOP` 属于 Openness API 本身限制，需走 OPC UA / S7 通道）。
- **桌面前端尚未专项适配 V16 新高阶工具**：`src/ui/` 当前提供 5 大基础分区与 AI 副驾抽屉，界面排版美化及针对 LAD/经典 HMI 构建器、V16 常驻会话的专用可视面板仍待下一阶段前端开发补齐。
- **打包基线与版本同步**：`package.json` 版本号目前为 `3.1.0`，`tests/e2e.test.js` 依赖本地 Electron 二进制及 `dist/release` 打包产物；合并 V16 新特性后需运行 `npm run build:exe` 生成新版便携 EXE。

---

## 二、系统架构

```mermaid
flowchart TD
    UI["Electron 桌面端 / Web UI (src/desktop + src/ui)<br/>首页体检 | AI 助手 | 博途引擎 | PLC 工具箱 | 安全与系统"]
    HTTP["HTTP + SSE 控制面服务 (src/server)<br/>httpServer / apiRouter / store"]
    AGENT["内置 AI Agent 引擎 (src/agent)<br/>OpenAI / Anthropic / Gemini / Ollama 流式调用与审批续跑"]
    STDIO["外部客户端 Stdio MCP 入口<br/>src/gateway/mcpStdioServer.js"]

    GW["统一安全网关与版本隔离层 (src/gateway)<br/>accessGate | VERSION_MISMATCH 隔离 | preflightSource<br/>writeLock | approvalQueue | snapshot | auditLogger | autoSaveGuard"]
    DET["环境探测与能力矩阵 (src/detector)<br/>windowsProbe | scanner | router | doctor | capabilityMatrix"]

    subgraph V16_CORE["Universal Openness Bridge 与 V16 专用闭环 (src/bridge)"]
        DSL["LAD/HMI 分层编译、模板与预检<br/>ladRungSugar + ladIrRouter + ladXmlBuilder<br/>ladTemplateEngine | ladRoundtrip | ladXmlValidator | classicHmiXmlBuilder"]
        SESS["V16 常驻无界面会话底座<br/>v16SessionManager + v16-session-worker.ps1 + v16PortalProcessJob.cs"]
        RUN["单次 Openness Runner (V16–V21 24项动作)<br/>openness-runner.ps1 + v16-project-actions.ps1 + v16-scaffold.ps1"]
    end

    V21["V20/V21 原生 MCP Worker<br/>upstream/.../runtime/v21/TiaMcpServer.exe (238+ 工具)"]
    TIA["本地 TIA Portal 实例 (V16 – V21)"]

    UI --> HTTP
    HTTP --> AGENT
    HTTP --> GW
    HTTP --> DET
    AGENT --> GW
    AGENT --> DET
    STDIO --> GW

    GW -->|"V16–V19 强制隔离 / bridge_* 工具"| V16_CORE
    GW -->|"仅 V20/V21 且版本一致"| V21
    DSL --> SESS
    DSL --> RUN
    SESS --> TIA
    RUN --> TIA
    V21 --> TIA
```

---

## 三、多版本支持与隔离策略

| 博途主版本 | 引擎路由 | PublicAPI 目录特征 | 可用能力范围 | 跨版本防护 |
| :--- | :--- | :--- | :--- | :--- |
| **V16** | `universal-bridge`（原生槽位 `v16`） | `PublicAPI\V16\Siemens.Engineering.dll`（无 `net48`） | 网关内置工具 + **24 项通用 Bridge 动作** + **13 项 V16 专用工具**（常驻会话 / LAD / 模板与增量 / 经典 HMI / SCL / Scaffold） | 拦截 `minVersion >= 20` 工具，返回 `VERSION_MISMATCH`；禁止拉起 V21 Worker |
| **V17 – V19** | `universal-bridge`（槽位 `v16_19`） | `PublicAPI\V17..V19\Siemens.Engineering.dll` | 网关内置工具 + **24 项通用 Bridge 动作** | 拦截 `minVersion >= 20` 及 `V16-only` 工具 |
| **V20** | `universal-bridge` / 外部 V20 Worker | `PublicAPI\V20\` | 按实际挂载引擎能力暴露 | 校验工程 `.apXX` 后缀与 Worker 版本一致 |
| **V21** | `openness-mcp-v21` + Bridge | `PublicAPI\V21\net48\Siemens.Engineering.*.dll` | **238+ V21 原生 MCP 工具** + 24 项通用 Bridge 动作 | 隐藏并拒绝 `V16-only` 工具，要求版本严格匹配 |

---

## 四、MCP 工具清单

### 1. V16 专用自动化闭环工具（13 项，仅 V16 暴露）

全部定义见 [src/bridge/v16Tools.js](src/bridge/v16Tools.js)、[docs/V16_OPENNESS.md](docs/V16_OPENNESS.md) 与 [docs/V16_MCP_TOOL_GUIDE.md](docs/V16_MCP_TOOL_GUIDE.md)：

| MCP 工具名 | 风险等级 | 核心能力与行为 |
| :--- | :--- | :--- |
| `bridge_session_start` | `write` | 预热 V16 PublicAPI `16.0.0.0` 无界面常驻实例并按需打开工程，返回 `workerPid`、`portalId` |
| `bridge_session_status` | `read` | 查询当前 V16 常驻会话状态、Portal PID 与已打开工程路径 |
| `bridge_session_close` | `write` | 关闭常驻会话并借助 Windows Job Object 干净释放 Portal 进程 |
| `bridge_build_lad_block` | `write`（预览时 `read`） | 接收 [LAD JSON DSL](docs/V16_LAD_DSL_SPEC.md) 或 [rungText 梯级表达式](docs/V16_LAD_SUGAR_GUIDE.md)，经 IR 自动布线与离线 XML 预检后预览/导入、编译、自动回滚与条件保存 |
| `bridge_instantiate_lad_template` | `write`（预览时 `read`） | 基于 V16 原生 LAD 模板（启保停、联锁、报警锁存复位、SCL FB 调用封装）做参数化实例化（省略模板 ID 可列出可用模板） |
| `bridge_patch_lad_block` | `write`（预览时 `read`） | 按网络对现有 LAD 块做 Round-trip 增量修改（替换操作数、修改标题注释或追加标准网络），保留既有接线 |
| `bridge_build_and_import_scl` | `write`（预览时 `read`） | 一键完成 SCL 预检、生成/覆写 PLC 块、编译、归一化诊断与可选保存，编译失败不保存 |
| `bridge_build_classic_hmi` | `write`（预览时 `read`） | 接收 [经典 HMI JSON DSL](docs/V16_CLASSIC_HMI_DSL_SPEC.md)，默认离线预览变量表与画面 XML；真实执行导入、画面编号防冲突检查、编译诊断与条件保存 |
| `bridge_import_hmi_tags` | `write` | 独立导入/覆写 V16 经典 HMI 根变量表 XML（支持 `save: false` 暂存会话） |
| `bridge_import_hmi_screen` | `write` | 独立导入/覆写 V16 经典 HMI 画面 XML（支持 `save: false` 暂存会话） |
| `bridge_compile_hmi` | `write` | 独立编译指定经典 HMI 软件并返回原始消息树及 `parsedDiagnostics` |
| `bridge_scaffold_project` | `write`（预览时 `read`） | 基于样板工程一次性创建 PLC + 经典 HMI 工程、导入对象、双侧编译、保存并重开回读校验 |
| `bridge_get_tool_guide` | `read` | 离线查询 V16 MCP 工具选型建议、参数约束与可直接复制的 JSON-RPC 请求示例 |

### 2. Universal Openness Bridge 通用动作（24 项，V16–V21 全兼容）

通过 [openness-runner.ps1](src/bridge/openness-runner.ps1)（纯 C# `OpennessAssemblyResolver` 防重入 + `-STA`）与 [universalOpennessBridge.js](src/bridge/universalOpennessBridge.js) 实现：

| 类别 | 网关工具名（对应 `action`） | 风险等级 |
| :--- | :--- | :--- |
| **探测与工程** | `bridge_probe_openness` (`probe`), `bridge_list_projects` (`list_projects`) | `read` |
| **工程生命周期** | `bridge_open_project` (`open_project`), `bridge_create_project` (`create_project`), `bridge_archive_project` (`archive_project`) | `high-risk` |
| **工程保存** | `bridge_save_project` (`save`) | `write` |
| **结构与导出** | `bridge_get_project_tree` (`get_tree`), `bridge_list_hardware` (`list_hardware`), `bridge_export_block` (`export_block`), `bridge_export_tags` (`export_tags`), `bridge_export_udt` (`export_udt`), `bridge_export_hmi` (`export_hmi`), `bridge_get_cross_references` (`get_cross_references`) | `read` |
| **代码与编译** | `bridge_import_block_xml` (`import_block_xml`), `bridge_import_scl` (`import_scl`), `bridge_import_tags` (`import_tags`), `bridge_import_udt` (`import_udt`), `bridge_compile_project` (`compile`) | `write` |
| **网络配置** | `bridge_set_profinet` (`set_profinet`) | `high-risk` |
| **受控删除** | `bridge_delete_device` (`delete_device`), `bridge_delete_block` (`delete_block`), `bridge_delete_tag_table` (`delete_tag_table`), `bridge_delete_tag` (`delete_tag`), `bridge_delete_udt` (`delete_udt`) | `high-risk` |

### 3. 网关内置辅助工具
- `preflight_scl` / `preflight_source`：SCL、S7DCL、SimaticML XML 静态编码与语法预检（自动补 UTF-8 BOM、检测非 ASCII 与保留字冲突）
- `tia_profinet_validate`：PROFINET IP 冲突、子网一致性与 RFC 1123 设备名校验
- `tia_autosave_control`：TIA 防丢档定时自动保存守护
- `gateway_status`：查询安全模式、写锁、待审批队列与运行状态

---

## 五、V16 实机联调与性能数据

在 VMware Windows 10 客户机（TIA Portal V16 PublicAPI `16.0.0.0` + Node.js `24.14.1`，CPU 1212C V4.4 + TP700 Comfort 样板）完成的开发侧实机测试结果摘录（完整记录见 [docs/V16_TEST_RESULT.md](docs/V16_TEST_RESULT.md)）：

| 验证环节 | 实测指标与结果 |
| :--- | :--- |
| **常驻会话加速** | `get_tree` 冷启 `15.794s` → `bridge_session_start` 预热开工程 `9.477s` → 同 Portal PID 复用读取 `4.027s` / `0.201s`；关闭、EOF、强杀均零进程残留 |
| **LAD 梯形图闭环** | 离线预览 `8ms`；8 网络 FC 导入编译保存 `3.147s`，10 网络 FB `3.096s`，含 `CTD`/`CTUD` 12 网络覆写 `1.327s`，均 **0 错误、0 警告**；故意未定义符号 `0.963s` 精准定位至 Network 1 并自动回滚（`saved=false, rolledBack=true`） |
| **SCL 一键闭环** | 新建 `9.008s`、覆写 `1.196s`（**0 错误、0 警告**）；故意语法错误 `0.405s` 返回结构化诊断且保留原编译块未污染 |
| **经典 HMI 闭环** | 离线预览 `5ms`；首次导入变量表+4类控件画面编译保存 `18.024s`，同会话覆写 `2.974s`（均 **0 错误、0 警告**）；重复画面编号 `0.178s` 拦截不落盘；重开回读再编译 **0 错误、0 警告** |
| **全链路 Scaffold** | 从交付包 [examples/V16PanelTemplate.zip](examples/V16PanelTemplate.zip) 解包生成 PLC + HMI 工程，双侧编译 **0 错误、0 警告**，重开回读 `ValueField → ReadValue → PLC_Link → DemoValue` 绑定链一致 |
| **LAD 模板与增量补丁** | 原生模板实例化调用 `DInt` SCL 多重背景实例 `2.482s`（**0 错误、0 警告**）；局部换符号、改标题与追加网络 `1.322s`（**0 错误、0 警告**）；重开导出与再编译 `2.555s` 均一致 |
| **LAD `rungText` 与 IR/预检** | 语法错误离线预检 `4.21ms`、悬空 `IdentCon` 拦截 `14.54ms`；`rungText` 展开与 IR 布线约 `9ms`；5 网络 LAD FB（含 SCL FB 多重背景、IEC 定时器/计数器）编译保存 `4.985s`（**0 错误、0 警告**） |
| **24 项通用动作回归** | 探测、建工程、归档、导出/导入、交叉引用、PROFINET 修改及 5 项受控删除均在独立工程副本逐项通过 |

---

## 六、快速上手与运行指南

### 1. 系统要求
- **操作系统**：Windows 10 / 11（x64）
- **运行环境**：Node.js `>= 24.0.0`、Windows PowerShell 5.1（系统内置）
- **博途环境**：已安装 TIA Portal V16–V21 及其 Openness 组件，且当前 Windows 用户已加入本地组 `Siemens TIA Openness`（修改用户组后需重新登录生效）

### 2. 安装与启动

```powershell
# 1. 克隆仓库（运行时零第三方 npm 依赖，npm install 仅用于 Electron 桌面壳与打包）
git clone https://github.com/13376449/TIA-MCP-Studio.git
cd TIA-MCP-Studio
npm install

# 2. 启动 Electron 独立桌面窗口
npm start

# 3. 仅启动本地控制面服务（HTTP API + Web UI，默认端口 19330）
npm run dev

# 4. 作为标准 Stdio MCP Server 供外部 AI 客户端接入（默认只读，写入需显式传入 --read-write）
node src/gateway/mcpStdioServer.js --read-only
node src/gateway/mcpStdioServer.js --read-write

# 5. 重新打包 Windows 目录版与单文件便携版 EXE（输出至 dist/release/）
npm run build:exe
```

### 3. V16 样板解包与端到端脚本复跑

```powershell
# 解包仓库内置的 V16 样板工程（保留完整工程目录结构）
$templateRoot = Join-Path $env:USERPROFILE 'Documents\TiaV16Discovery'
Expand-Archive -LiteralPath examples/V16PanelTemplate.zip -DestinationPath $templateRoot

# 将解压后的 .ap16 绝对路径写入 examples/v16-scaffold.json 的 templateProjectPath 后运行：
node scripts/test-v16-scaffold.mjs examples/v16-scaffold.json          # 离线 DryRun 校验
node scripts/test-v16-scaffold.mjs examples/v16-scaffold.json --apply  # 真实执行并重开回读
```

---

## 七、目录结构

```text
tia-mcp-studio/
├── src/
│   ├── bridge/          # V16–V21 通用桥接、V16 常驻会话、LAD/经典 HMI XML 编译器与编译诊断解析器
│   ├── gateway/         # 三级安全闸门、版本隔离、多格式预检、写锁、审批、快照、审计、Stdio MCP 服务
│   ├── detector/        # 注册表/进程/磁盘探测、多版本路由、Doctor 体检与能力矩阵
│   ├── agent/           # 多厂商流式 AI Agent 引擎（OpenAI / Anthropic / Gemini / Ollama）
│   ├── server/          # HTTP + SSE 控制面服务与持久化配置存储
│   ├── desktop/         # Electron 桌面主进程、Preload 与启动器
│   ├── ui/              # 桌面/Web 前端界面（5 大分区 + 右侧 AI 副驾抽屉）
│   └── shared/          # 开发态/打包态路径解析与共享契约
├── docs/
│   ├── V16_OPENNESS.md              # V16 专用工具清单、会话语义与操作指南
│   ├── V16_TEST_RESULT.md           # V16 VMware 实机联调与回归证据
│   ├── V16_LAD_DSL_SPEC.md          # LAD 梯形图 JSON DSL 规范
│   ├── V16_LAD_SUGAR_GUIDE.md       # LAD rungText 梯级文本语法糖指南
│   ├── V16_MCP_TOOL_GUIDE.md        # V16 MCP 工具选型、参数与 JSON-RPC 完整手册
│   ├── V16_CLASSIC_HMI_DSL_SPEC.md  # 经典 WinCC Advanced/Comfort HMI JSON DSL 规范
│   ├── UPSTREAM_CAPABILITIES.md     # 14 个上游开源仓库能力提炼
│   └── fixtures/                    # V16 原生导出的 LAD（含原生模板）与经典 HMI 黄金 XML 样本
├── examples/            # V16 样例 spec 与 V16PanelTemplate.zip 样板工程包
├── scripts/             # V16 端到端验证脚本、图标生成与便携打包脚本
├── tests/               # 16 个测试套件（15 组离线单测 135 项 + 1 组 Electron/打包 E2E 测试）
├── upstream/            # 整合参考的 14 个开源上游项目（详见 THIRD-PARTY-NOTICES.md）
└── LICENSE              # MIT License
```

---

## 八、测试验证

### 离线单元测试（无需 Electron 打包产物，当前 `main` 实测 `135/135` 通过）

```powershell
node --test tests/agent.test.js tests/bridge.test.js tests/classicHmiBuilder.test.js tests/compileDiagnosticsParser.test.js tests/detector.test.js tests/gateway.test.js tests/ladBuilder.test.js tests/ladIrAndValidator.test.js tests/ladMcpIntegration.test.js tests/ladRungSugar.test.js tests/ladTemplateRoundtrip.test.js tests/server.test.js tests/v16ProjectActions.test.js tests/v16Scaffold.test.js tests/v16ScaffoldIntegration.test.js
```

涵盖模块：
- `tests/ladBuilder.test.js`（11 项）：LAD 三层指令编译、非法拓扑拦截及 18 网络 V16 黄金样本逐网络比对；
- `tests/ladIrAndValidator.test.js`、`tests/ladRungSugar.test.js`、`tests/ladTemplateRoundtrip.test.js`、`tests/ladMcpIntegration.test.js`（24 项）：指令注册表、IR 自动布线、`rungText` 语法糖、原生模板实例化、Round-trip 增量补丁、SimaticML 离线校验与 MCP 集成；
- `tests/classicHmiBuilder.test.js`（9 项）：经典 HMI 变量表与 4 类控件/事件/动画编译及 V16 黄金样本深度比对；
- `tests/compileDiagnosticsParser.test.js`（12 项）：嵌套 Openness 消息树、文本日志、错误归类、`repairHint` 及循环引用边界；
- `tests/v16ProjectActions.test.js`（11 项）：V16 工具版本隔离、`read-only` 阻断、常驻会话预热失败回收、关闭超时与迟到行防护；
- `tests/v16Scaffold.test.js` & `tests/v16ScaffoldIntegration.test.js`（26 项）：V16 脚手架 spec 校验、DryRun 与工具目录/能力矩阵集成；
- `tests/detector.test.js`、`tests/bridge.test.js`、`tests/gateway.test.js`、`tests/agent.test.js`、`tests/server.test.js`（42 项）：多版本探测、24 项通用 Bridge 动作、安全闸门、流式 Agent 与 HTTP/SSE 契约。

### 完整套件（含 Electron 桌面壳与 EXE 打包产物校验）

在完成 `npm install` 并执行 `npm run build:exe` 后运行：

```powershell
npm test
```

---

## 九、参考上游与开源协议

- 仓库在 `upstream/` 目录整合参考了 14 个开源项目（`TIA_Portal_Openness_MCP`、`tia-portal-mcp`、`tiaportal-mcp`、`tiaopen-mcp`、`SimaticML`、`OpennessProfinetEditor`、`tia-linter`、`tia_auto_save`、`tia-portal-openness-code-snippets`、`totally-integrated-claude`、`tia-openness`、`tia-openness-api-client`、`tia-portal-openness-ai`、`tia-portal-openness-unified-library`），能力提炼见 [docs/UPSTREAM_CAPABILITIES.md](docs/UPSTREAM_CAPABILITIES.md)，第三方版权声明见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
- 本项目主体代码基于 **MIT License** 开源，详见 [LICENSE](LICENSE)。
