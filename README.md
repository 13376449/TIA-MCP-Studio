# TIA MCP Studio — 西门子博途（TIA Portal V16–V21）多版本 MCP 统一可视化桌面平台

**TIA MCP Studio** 是一款面向西门子博途（TIA Portal **V16–V21**）的一体化 Windows 桌面控制与 AI 工程协作平台。项目整合了 GitHub 社区 14 个优秀 Openness / MCP 开源项目核心能力，通过独立 Electron 桌面窗口提供：**多版本自动探测与严格版本隔离**、**24 项 Universal Openness Bridge 原生动作**、**三级安全审核闸门**、**内置多模型 AI Agent 工作台** 以及 **单文件便携版 `.exe` 开箱即用交付**。

- **GitHub 仓库**：[13376449/TIA-MCP-Studio](https://github.com/13376449/TIA-MCP-Studio)
- **最新便携版 EXE 下载**：[Releases v3.2.0 (`TIA-MCP-Studio-Portable-3.1.0.exe`)](https://github.com/13376449/TIA-MCP-Studio/releases/tag/v3.2.0)
- **项目进度与流程看板**：[当前版本 · TIA Project](https://github.com/users/13376449/projects/1)

> **版本状态：** `v3.1.0`。仓库已包含桌面入口、服务端、网关、探测器、桥接层、前端界面与端到端测试；项目仍主要面向 Windows + 本机 TIA Portal 环境。

## 一、核心特性总览

1. **多版本自动探测与严格版本隔离（V16–V21）**
   - 自动扫描 64/32 位注册表、运行中 `Siemens.Automation.Portal.exe` 进程、环境变量与标准磁盘目录，精准识别本机安装的博途版本与 Openness PublicAPI DLL（兼容 V16 无 `\net48` 目录结构与 V21 模块化 DLL 拆分）。
   - **严禁跨版本混用 MCP**：网关、工具目录（`searchTools`）、AI Agent 与 Stdio MCP 代理均内置版本隔离闸门。在 V16–V19 环境下自动锁定 `universal-bridge` 引擎，物理拦截任何 `minVersion >= 20` 的高版本 MCP 工具（如 `DeleteDevice`、`DeletePlcTagTable`），返回结构化 `VERSION_MISMATCH` 错误并自动推荐对应的 V16 原生 Bridge 动作；同时禁止在 V16 环境下拉起 V21 `TiaMcpServer.exe` Worker。
2. **24 项 Universal Openness Bridge 原生动作（V16–V21 全兼容）**
   - 基于纯 C# `OpennessAssemblyResolver`（`[ThreadStatic]` 防重入 + `-STA` 单线程单元 + `IDisposable` 释放），彻底根治 PowerShell 5.1 回调触发 `StackOverflowException` 的顽疾。
   - 覆盖工程连接、项目树深度下钻（PLC 块/变量表/UDT/HMI）、程序块导出（支持 `AutoCompile` 自动编译不一致块 + 离线逻辑解析）、内存源码导入（自动补 UTF-8 BOM + 语法预检，无需手动写磁盘文件）、压缩归档、交叉引用查询、PROFINET 规划下发与 **5 项受控删除动作**。
3. **三级安全审核与工程保护体系**
   - 默认冷启动为 **`read-only`（只读审计）**，可在标题栏一键切换 **`read-write`（受控写 + 高危操作人工审批队列）** 与 **`full`（完全模式）**。
   - 配套 **单项目写锁**、**SCL / S7DCL / SimaticML XML 多格式源码预检**、**工程快照备份与回滚**、**JSONL/Markdown 审计报告** 及 **TIA 防丢档定时自动保存守护**。
4. **独立 AI Agent 工作台与全局副驾抽屉**
   - 内置原生桌面端 AI 工作台（及 420px 全局右侧副驾），支持用户自行填写 API Key 接入任意主流大模型：**DeepSeek / OpenAI / 智谱 GLM / 通义千问 / 硅基流动 / Anthropic Claude / Google Gemini / 本地 Ollama**（原生 `fetch` SSE 流式 + 多轮函数调用 + 8 步 Agentic Loop + 审批挂起与续跑）。
5. **现代工业暗色原生桌面体验（Electron）**
   - 无边框融合标题栏（42px），5 大清晰功能分区（首页体检 / AI 工作台 / 引擎与路由 / 工程工具箱 / 系统与安全），支持独立 `.exe` 双击直接运行，无需手动启动浏览器。

---

## 二、系统架构

```mermaid
flowchart TD
    UI["Electron 独立桌面窗口 (src/desktop + src/ui)<br/>首页体检 | AI 工作台 | 引擎路由 | 工程工具箱 | 系统安全"]
    HTTP["控制面 HTTP + SSE 服务 (src/server)<br/>apiRouter / httpServer / store"]
    AGENT["独立 AI Agent 引擎 (src/agent)<br/>OpenAI / Anthropic / Gemini / Ollama<br/>ToolBridge + 8步编排 + 审批续跑"]
    STDIO["外部客户端 Stdio MCP 代理<br/>(src/gateway/mcpStdioServer.js)"]

    GW["统一安全网关与版本隔离闸门 (src/gateway)<br/>accessGate | VERSION_MISMATCH 隔离 | preflightSource<br/>writeLock | approvalQueue | snapshot | auditLogger | autoSaveGuard"]
    DET["环境探测与版本路由 (src/detector)<br/>windowsProbe | scanner | router | doctor | capabilityMatrix"]

    BRIDGE["Universal Openness Bridge (V16–V21)<br/>src/bridge/openness-runner.ps1 (纯 C# AssemblyResolver)<br/>24 项原生 Openness 动作"]
    V21["V20/V21 原生 Openness MCP Worker<br/>runtime/v21/TiaMcpServer.exe (238+ 工具)"]

    TIA["本地 TIA Portal 实例 (V16 / V17 / V18 / V19 / V20 / V21)"]

    UI --> HTTP
    HTTP --> AGENT
    HTTP --> GW
    HTTP --> DET
    AGENT --> GW
    AGENT --> DET
    STDIO --> GW

    GW -->|"V16–V19 强制隔离 / bridge_* 动作"| BRIDGE
    GW -->|"仅 V20/V21 且版本一致"| V21
    BRIDGE --> TIA
    V21 --> TIA
```

---

## 三、多版本支持与严格版本隔离策略

| 博途主版本 | 匹配引擎 | PublicAPI 目录特征 | 可用工具范围 | 跨版本混用防护 |
| :--- | :--- | :--- | :--- | :--- |
| **V16** | `universal-bridge`（原生槽位 `v16`） | `PublicAPI\V16\Siemens.Engineering.dll`（无 `net48`） | 网关内置工具 + **24 项 Bridge 动作** | 严禁调用 `minVersion>=20` 工具，拦截并返回 `VERSION_MISMATCH` + Bridge 替代建议 |
| **V17 – V19** | `universal-bridge`（槽位 `v16_19`） | `PublicAPI\V17..V19\Siemens.Engineering.dll` | 网关内置工具 + **24 项 Bridge 动作** | 同上，且禁止拉起 V21 `TiaMcpServer.exe` |
| **V20** | `universal-bridge` / 外部 V20 Worker | `PublicAPI\V20\`（兼容单体与模块化 DLL） | 按实际挂载引擎隔离 | Worker 版本与工程 `.apXX` 后缀不一致时拦截 |
| **V21** | `openness-mcp-v21`（内置主力）+ Bridge | `PublicAPI\V21\net48\Siemens.Engineering.*.dll` | 238+ Openness MCP 工具 + 24 项 Bridge 动作 | Worker 版本与请求版本必须严格一致 |

---

## 四、Universal Openness Bridge 24 项原生动作清单

所有动作均通过 [openness-runner.ps1](src/bridge/openness-runner.ps1) 与 [universalOpennessBridge.js](src/bridge/universalOpennessBridge.js) 实现，支持 `-DryRun` 预演：

| 类别 | 动作名（`action`） | 网关工具名 | 风险等级 | 核心能力说明 |
| :--- | :--- | :--- | :--- | :--- |
| **探测连接** | `probe` | `bridge_probe_openness` | `read` | 反射加载目标版本 Openness DLL 并验证 `TiaPortal` 类型可用性 |
| **探测连接** | `list_projects` | `bridge_list_projects` | `read` | 枚举运行中 TIA Portal 进程及已打开工程路径 |
| **工程管理** | `open_project` | `bridge_open_project` | `high-risk` | 打开指定 `.ap16`–`.ap21` 工程 |
| **工程管理** | `create_project` | `bridge_create_project` | `high-risk` | 创建新工程并初始化目录 |
| **工程管理** | `save` | `bridge_save_project` | `write` | 保存当前打开的工程 |
| **工程管理** | `archive_project` | `bridge_archive_project` | `high-risk` | 压缩归档（`ProjectArchivationMode::Compressed`），自动避开工程原目录冲突 |
| **结构浏览** | `get_tree` | `bridge_get_project_tree` | `read` | 深度下钻遍历设备、PLC 块、变量表、UDT 与 HMI 画面（支持 `includeBlocks/Tags/Details`） |
| **结构浏览** | `list_hardware` | `bridge_list_hardware` | `read` | 枚举硬件设备、机架与模块分类信息 |
| **块与代码** | `export_block` | `bridge_export_block` | `read` | 导出 SimaticML XML；支持 `AutoCompile` 自动编译不一致块，并附带离线逻辑解析 |
| **块与代码** | `import_block_xml` | `bridge_import_block_xml` | `write` | 导入 SimaticML XML 块（支持直接传内存 `content` 自动落盘导入） |
| **块与代码** | `import_scl` | `bridge_import_scl` | `write` | 导入 SCL 源码并生成块（支持内存 `content` + 自动补 UTF-8 BOM + 语法预检） |
| **变量/UDT** | `export_tags` | `bridge_export_tags` | `read` | 导出 PLC 变量表 XML |
| **变量/UDT** | `import_tags` | `bridge_import_tags` | `write` | 导入 PLC 变量表 XML（支持内存 `content`） |
| **变量/UDT** | `export_udt` | `bridge_export_udt` | `read` | 导出 PLC 数据类型（UDT） |
| **变量/UDT** | `import_udt` | `bridge_import_udt` | `write` | 导入 PLC 数据类型（UDT，支持内存 `content`） |
| **HMI/分析** | `export_hmi` | `bridge_export_hmi` | `read` | 导出 HMI 画面与变量表清单 |
| **HMI/分析** | `get_cross_references` | `bridge_get_cross_references` | `read` | 优先调用 `CrossReferenceService`，不支持时自动回退 XML 符号交叉引用扫描 |
| **网络/编译** | `set_profinet` | `bridge_set_profinet` | `high-risk` | 写入 PROFINET 设备名、IP 地址与子网掩码 |
| **网络/编译** | `compile` | `bridge_compile_project` | `write` | 编译 PLC 软件与硬件并返回结构化错误/警告列表 |
| **受控删除** | `delete_device` | `bridge_delete_device` | `high-risk` | 递归查找并删除指定设备（`read-only` 拦截，`read-write` 强制审批） |
| **受控删除** | `delete_block` | `bridge_delete_block` | `high-risk` | 删除指定 PLC 程序块 OB/FB/FC/DB |
| **受控删除** | `delete_tag_table` | `bridge_delete_tag_table` | `high-risk` | 删除指定 PLC 变量表（内置保护禁止删除 `DefaultTagTable`） |
| **受控删除** | `delete_tag` | `bridge_delete_tag` | `high-risk` | 删除指定变量（支持 `表名::变量名` 精准定位） |
| **受控删除** | `delete_udt` | `bridge_delete_udt` | `high-risk` | 删除指定 PLC 数据类型 UDT |

---

## 五、完整项目演进与排障流程报告

本项目历经 5 个阶段迭代并在真实博途 V21 本机与 V16 虚拟机环境下完成多轮实机验证：

| 阶段 | 版本 | 核心交付内容 | 关键问题根因与工程修复 |
| :--- | :--- | :--- | :--- |
| **Phase 1：生态调研与基线建设** | `v1.0` | 拉取整合 14 个 GitHub 开源仓库，编写 `docs/TASK_SPEC.md` 与 `docs/UPSTREAM_CAPABILITIES.md`，确立 Node.js v24 统一编排架构。 | 屏蔽闭源 EULA 的 `external/tiacommander-mcp`，严格隔离用户真实 `mcp_config.json`。 |
| **Phase 2：安全网关与多格式工具链** | `v2.0` | 实现 `accessGate` 三级安全闸门、`preflightSource` 多格式预检、`writeLock` 单项目写锁、`snapshotManager`、`auditLogger`、`blockAnalyzer`、`tableCodec` 与客户端配置同步。 | 统一前后端配置契约（`slots/slotsConfig`、`preflightEnabled/preflightSclEnabled`），确保默认冷启动 `read-only`。 |
| **Phase 3：Electron 独立桌面与 AI Agent** | `v3.0` | 构建 Electron 原生桌面壳（42px 融合标题栏 + 自举内嵌服务）、现代工业暗色 5 大分区 UI、内置多厂商流式 AI Agent 工作台与全局副驾抽屉。 | 修复 `agentPanel` 列表事件委托拦截删除按钮的 Bug，实现 Profile 脱敏存储与审批中断续跑。 |
| **Phase 4：V16 实机排障与 EXE 打包** | `v3.1` | 补齐 V16 原生槽位、多版本 Prewarm、PROFINET 规划校验与 Auto-Save 防丢档守护；通过 `electron-builder` 打包目录版与便携单文件 `.exe`。 | 1. **根治 `StackOverflowException`**：弃用 PowerShell ScriptBlock `AssemblyResolve`，改用纯 C# `OpennessAssemblyResolver`（`[ThreadStatic]` 防重入）+ `-STA` + `.Dispose()`；<br>2. **修复 V16 扫描误报**：`_InstalledSW` 路径为空时自动结合运行进程与标准磁盘路径兜底回填；<br>3. **打包外置资源**：`extraResources` 映射 `runtime/v21`、`bridge`、`manifest`、`templates`，解决 `asar` 无法 `spawn` 问题。 |
| **Phase 5：严格版本隔离与 Bridge 完备化** | `v3.2` | 1. 补齐 `import_scl` 内存 `content` 导入、`archive_project` 压缩归档避冲突、`export_block` 不一致自动编译、`get_cross_references` 真实实现；<br>2. **补齐 5 项 Bridge 删除动作**（19 → 24 项）；<br>3. **全链路版本隔离闸门**（Gateway / ToolCatalog / Agent / Stdio）。 | 1. 彻底杜绝 V16 环境下检索或混用 `minVersion=20` 的 `DeleteDevice`/`DeletePlcTagTable` 等高版本 MCP 工具；<br>2. 修复 `accessGate.js` 剥离 `bridge_` 前缀，确保 `bridge_delete_*` 100% 触发 `critical` 人工审批；<br>3. 清理 Git 历史大文件并发布 `v3.2.0` GitHub Release。 |

---

## 六、上游 14 个开源项目能力整合清单

所有开源仓库源码均位于 `upstream/` 目录（详见 [docs/UPSTREAM_CAPABILITIES.md](docs/UPSTREAM_CAPABILITIES.md) 与 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)）：

| 上游项目 | 借鉴与整合的核心能力 |
| :--- | :--- |
| `TIA_Portal_Openness_MCP` | V21 主力预编译运行时、238+ 工具目录清单（`tools-list.json`）与 41 个蓝图模板 |
| `tia-portal-mcp` | 三级访问控制策略（`read-only`/`read-write`/`full`）、`AssemblyResolve` 思路与注册表探测 |
| `tiaportal-mcp` | 轻量 Openness 错误模型与连接生命周期设计 |
| `tiaopen-mcp` | Node.js ESM + `preflight_scl` 编码 UTF-8 BOM 与关键字静态预检 |
| `tia-portal-openness-code-snippets` | Openness V16–V20 块/变量表/UDT/硬件/归档标准调用片段 |
| `totally-integrated-claude` | AI 辅助 PLC 工程工作流与安全提示词范式 |
| `tia-openness` / `tia-openness-api-client` | Python/跨版本 Openness 反射封装与对象树遍历模式 |
| `SimaticML` | SimaticML XML 块接口与网络逻辑离线解析模型 |
| `OpennessProfinetEditor` | PROFINET IP 冲突检测、子网一致性与 RFC 1123 设备名校验规则 |
| `tia_auto_save` | TIA Portal 防丢档定时自动保存守护机制 |
| `tia-portal-openness-ai` | AI 生成 SCL 源码与编译诊断反馈闭环 |
| `tia-portal-openness-unified-library` | WinCC Unified HMI 画面与库管理结构参考 |
| `tia-linter` | PLC 命名规范、注释与工程质量静态检查规则参考 |

---

## 七、快速上手与构建指南

### 方式 A：直接运行独立便携版 EXE（推荐）

1. 前往 [Releases v3.2.0](https://github.com/13376449/TIA-MCP-Studio/releases/tag/v3.2.0) 下载 `TIA-MCP-Studio-Portable-3.1.0.exe`。
2. 确保本机已安装对应版本的 TIA Portal Openness，且当前 Windows 用户已加入 `Siemens TIA Openness` 用户组。
3. 双击运行即可打开独立桌面窗口：
   - 在 **首页体检** 一键扫描本机博途版本与 Openness 完整性；
   - 在 **AI 工作台** 填入你的模型 API Key（或选择本地 Ollama）即可直接用自然语言操作博途；
   - 默认处于 **只读模式（`read-only`）**，执行导入、修改或删除前请在右上角切换至 **受控写（`read-write`）**。

### 方式 B：从源码开发、测试与打包

**前置环境**：Windows 10/11、Node.js `>= 24.0.0`、PowerShell 5.1（系统内置）、已安装 TIA Portal V16–V21 中任意版本。

```powershell
# 1. 克隆仓库并安装打包依赖（运行时零外部 npm 依赖，仅 Electron 为 devDependencies）
git clone https://github.com/13376449/TIA-MCP-Studio.git
cd TIA-MCP-Studio
npm install

# 2. 运行全量自动化测试（50/50 单元测试 + E2E 集成测试）
npm test

# 3. 启动独立桌面窗口（开发模式）
npm start

# 4. 仅启动无头控制面服务（HTTP API + Web UI，默认端口 19330）
npm run dev

# 5. 作为标准 Stdio MCP Server 供外部客户端（Claude Desktop / Cursor / Antigravity）接入
npm run mcp-stdio -- --read-only

# 6. 重新打包 Windows 目录版 + 单文件便携版 EXE（输出至 dist/release/）
npm run build:exe
```

---

## 八、目录结构

```text
tia-mcp-studio/
├── src/
│   ├── shared/          # 运行时路径兼容（开发态/打包态）与统一契约/错误码
│   ├── detector/        # Windows 注册表/进程/磁盘探测、多版本路由、Doctor 体检与能力矩阵
│   ├── bridge/          # V16–V21 Universal Openness Bridge（openness-runner.ps1）与离线块解析器
│   ├── gateway/         # 安全闸门、版本隔离、SCL/XML 预检、写锁、审批、快照、审计、PROFINET、Auto-Save、Stdio MCP
│   ├── agent/           # 多厂商流式 AI Agent 引擎（providerClient / toolBridge / agentService）
│   ├── server/          # HTTP + SSE 控制面服务与持久化配置存储
│   ├── desktop/         # Electron 原生桌面壳主进程、Preload 与窗口启动器
│   └── ui/              # 现代工业暗色 5 大分区前端界面与全局 AI 副驾抽屉
├── tests/               # 6 个测试套件（50 项用例：detector / bridge / gateway / agent / server / e2e）
├── scripts/             # 图标生成、便携打包与快捷启动脚本
├── docs/                # 项目任务书（TASK_SPEC.md）与上游能力提炼（UPSTREAM_CAPABILITIES.md）
├── upstream/            # 整合的 14 个开源上游项目参考源码
├── external/            # 外部闭源工具挂载说明（不纳入 Git 跟踪）
├── LICENSE              # MIT License
└── THIRD-PARTY-NOTICES.md
```

## 系统要求

## 九、测试覆盖与质量验证

执行 `npm test`（`node --test tests/*.test.js`）共运行 **6 个测试文件、50 项测试用例（50/50 全部通过）**：

- [tests/detector.test.js](tests/detector.test.js)：V16–V21 注册表/进程/磁盘兜底探测、无 `net48` 兼容、多版本路由与 Doctor 体检；
- [tests/bridge.test.js](tests/bridge.test.js)：24 项 Bridge 动作（含 5 项删除动作）DryRun、纯 C# `OpennessAssemblyResolver` 防重入校验、内存 `content` 补 BOM 落盘、离线块解析；
- [tests/gateway.test.js](tests/gateway.test.js)：三级安全闸门、V16 跨版本拦截 `VERSION_MISMATCH`、`bridge_delete_*` 审批闭环、单项目写锁、Worker 超时重启、PROFINET 校验、Auto-Save 与打包态路径解析；
- [tests/agent.test.js](tests/agent.test.js)：OpenAI / Anthropic / Gemini SSE 流式函数调用、Profile 脱敏、8 步 Agentic Loop 与审批续跑；
- [tests/server.test.js](tests/server.test.js)：全部 REST API 端点与 SSE 实时日志流契约；
- [tests/e2e.test.js](tests/e2e.test.js)：Electron 壳、Agent、Bridge、Gateway 与 EXE 打包产物全链路端到端集成测试。

---

## 十、开源协议

本项目主体代码基于 **MIT License** 开源，详见 [LICENSE](LICENSE)；所参考与整合的第三方开源项目版权归原作者所有，详见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
