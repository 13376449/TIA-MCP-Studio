# TIA Portal MCP 统一可视化集成平台（TIA MCP Studio）— 项目任务书

> **文档状态**：待审核（Phase 0：仓库拉取与规划完成，尚未进入业务代码开发）  
> **工作区目录**：`C:\Users\lenovo\.gemini\antigravity\scratch\tia-mcp-studio`  
> **编写日期**：2026-11-27

---

## 1. 项目概述与核心目标

当前开源社区围绕西门子博途（SIMATIC TIA Portal）Openness API 已有多个 MCP（Model Context Protocol）服务端实现，但各自存在明显割裂：
- 有的工具矩阵最全（`TIA_Portal_Openness_MCP`），但缺乏统一的图形化安全管控与多版本路由界面；
- 有的双进程稳定性与只读权限隔离设计极佳（`tia-portal-mcp`），但工具覆盖面相对精简且仅面向 V21；
- 有的覆盖 V17–V20 老版本或提供轻量级 SCL 预检（`tiacommander-mcp`、`tiaopen-mcp`），但协议、技术栈与启动方式各异，手动维护 `mcp_config.json` 极易出现版本不匹配或并发写锁冲突。

**本项目核心目标**：构建一款本地桌面/Web 可视化集成平台（暂定名 **TIA MCP Studio**），实现：
1. **多版本博途 Openness 自动探测与适配**：自动扫描本机已安装的所有 TIA Portal 版本及对应 `PublicAPI\Vxx\net48` 程序集，按目标工程版本自动路由并加载匹配的 Openness 运行时。
2. **多源能力融合与安全编排**：以 MIT 开源项目为底座，整合全量工程工具、双进程隔离守护、三级权限闸门（只读/受控写/完全）与 SCL 预检机制，同时为闭源商业工具保留合规的外部配置挂载位。
3. **可视化管控与一键配置同步**：提供环境体检、实例绑定、工具调试台、实时日志与客户端配置（Antigravity / Claude / Cursor / VS Code）一键同步。

---

## 2. 本机环境实测基线

通过只读注册表与命令行探测，当前开发机的真实基线如下：

| 检查项 | 实测结果 | 说明与影响 |
| :--- | :--- | :--- |
| **已安装博途软件** | `TIAP21`（TIA Portal V21，安装于 `D:\TIA\Portal V21\`） | 含 STEP 7、STEP 7 Safety、WinCC Basic ES、WinCC Unified ES、SINAMICS Startdrive、PLCSIM V21；注册表另存在 `TIAP12` 占位键 |
| **Openness V21 注册表** | `HKLM:\SOFTWARE\Siemens\Automation\Openness\21.0\PublicAPI\21.0.0.0\net48` | `PublicKeyToken=29bfe5fdf4ba5d3b`，指向 `D:\TIA\Portal V21\PublicAPI\V21\net48\Siemens.Engineering.Base.dll` |
| **Openness DLL 完整性** | `D:\TIA\Portal V21\PublicAPI\V21\net48\` 目录齐全 | 实测包含 `Siemens.Engineering.Base.dll`、`Step7.dll`、`Safety.dll`、`Startdrive.dll`、`WinCCUnified.dll` 等完整程序集 |
| **Openness AllowList** | `HKLM:\SOFTWARE\Siemens\Automation\Openness\AllowList\TiaMcpServer.exe` | 已有 3 条记录指向桌面 `tia-mcp` 与 `TIA_MCP_Delivery_v2.7.11\runtime\v21\TiaMcpServer.exe` |
| **Openness 用户组** | `whoami /groups` 未检出 Openness 组 | **风险提示**：当前登录会话未检测到 `Siemens TIA Portal Openness Users` / `Siemens TIA Openness` 组权限，运行态需体检并引导补齐/注销重登 |
| **Node.js / Git 环境** | Node.js `v24.14.1`、`npm`、Git `2.53.0` | **立即可用**：可直接承接本地 Web 后端、MCP 编排层或 Electron/Web UI 开发 |
| **.NET 运行时** | `.NET 6 / 8 / 9 / 10`（含 `AspNetCore 8` 与 `WindowsDesktop 6/8/9/10`） | 可直接运行预编译的 `.NET 10` / `.NET 8` / `.NET Framework 4.8` 二进制程序 |
| **.NET 编译工具链缺口** | `dotnet --list-sdks` 为空；无 Visual Studio；无 `.NET 4.8 Developer Pack` | **关键缺口**：仅凭当前环境无法直接从源码编译 C# `.csproj`（`TIA_Portal_Openness_MCP` 与 `tia-portal-mcp`），若选“源码级重编译融合”需先安装 `.NET 10 SDK` 与 `.NET 4.8 Targeting Pack` |
| **现有 MCP 配置** | [mcp_config.json](file:///C:/Users/lenovo/.gemini/config/mcp_config.json) 已配 `tia-portal` | 当前指向 `TIA_MCP_Delivery_v2.7.11\runtime\v21\TiaMcpServer.exe --tia-major-version 21` |

---

## 3. 已拉取 GitHub 仓库源码盘点与能力拆解

5 个目标仓库已全部拉取并按开源协议分类整理至 `C:\Users\lenovo\.gemini\antigravity\scratch\tia-mcp-studio\`（MIT 项目位于 `upstream/`，闭源商业参考位于 `external/`）：

| 仓库名称与本地路径 | 最新 Commit / 日期 | 开源协议 | 技术栈 | 支持博途版本 | 核心可复用能力与实测结论 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **[TIA_Portal_Openness_MCP](file:///C:/Users/lenovo/.gemini/antigravity/scratch/tia-mcp-studio/upstream/TIA_Portal_Openness_MCP)** | `70764a1` (2026-11-07) | **MIT** | C# (.NET 4.8) + 预编译运行时 | V20 / V21 | **主力底座**：200+ 工具、`FindTools` 动态发现、`ScaffoldProject` 一站式建站、`DescribeBlockLogic` 梯形图逻辑可读化、S7DCL 文本格式、WinCC Unified、VCI Git 映射及中文 UTF-8 BOM 处理；仓库内含 `tools\tiaportal-mcp\src\TiaMcpServer` 源码与 `runtime\v21` 二进制（与本机桌面 `v2.7.11` 一致） |
| **[tia-portal-mcp](file:///C:/Users/lenovo/.gemini/antigravity/scratch/tia-mcp-studio/upstream/tia-portal-mcp)** (`Czarnak`) | `e19e465` (2026-11-26) | **MIT** | C# (`.NET 10` 宿主 + `.NET 4.8` Worker) | V21 | **架构与安全标杆**：双进程隔离（`TiaMcpServer` + `TiaMcpServer.OpennessWorker`）、Worker 超时/崩溃自恢复；`TiaPortalInstallationLocator`（环境变量 → 64/32位注册表 → 默认路径）多级探测；`AccessModeParser` 支持 `read-only` / `read-write` / `full`；支持单次最多 50 操作批量读取 |
| **[tiaportal-mcp](file:///C:/Users/lenovo/.gemini/antigravity/scratch/tia-mcp-studio/upstream/tiaportal-mcp)** (`heilingbrunner`) | `7ce669d` (2026-11-16, v0.5.0) | **MIT** | C# (.NET 4.8) | V20 / 通用 | 标准单进程 `.sln` 结构与错误处理模型（`docs/error-model.md`），适合参考轻量级错误码映射 |
| **[tiaopen-mcp](file:///C:/Users/lenovo/.gemini/antigravity/scratch/tia-mcp-studio/upstream/tiaopen-mcp)** (`eponce00`) | `e2b26de` (2026-05-08) | **MIT** | Node.js ESM + Zod + PowerShell | 通用（附加已打开实例） | **轻量预检亮点**：`preflight_scl` 在导入前拦截非 ASCII 字符与关键字冲突；Node.js `@modelcontextprotocol/sdk` + `zod` 结构清晰，可直接复用到 Node 编排层 |
| **[tiacommander-mcp](file:///C:/Users/lenovo/.gemini/antigravity/scratch/tia-mcp-studio/external/tiacommander-mcp)** (`a4webdev`) | `3818c28` (2026-11-20, v3.46.0) | **Proprietary EULA（闭源商业）** | .NET 4.8（仅文档与配置） | V17 – V20 | **合规红线**：仓库不含 C# 源码，EULA 明确禁止反编译、修改、二次分发及用于开发竞品。**不可进行源码融合**（已移至 `external/` 且不纳入 Git），仅可作为用户自备授权后的外部可选独立挂载项（用于兼容 V17–V20 老项目） |

---

## 4. 系统总体架构设计

针对博途 Openness API 的特殊性（基于 .NET Framework 4.8 程序集且同一打开项目不允许并发写入），平台采用**“可视化控制面 + 多版本 Openness 路由与隔离数据面”**架构：

```mermaid
flowchart TD
    UI["可视化控制面板 (Web UI / 桌面壳)"] --> API["本地管理与编排服务 (Node.js / .NET Host)"]
    Client["外部 AI 客户端 (Antigravity / Cursor / Claude)"] -->|Stdio / HTTP MCP| Router["统一 MCP 路由与安全闸门"]
    API --> Router

    Router --> Gate["权限与预检闸门 (read-only / read-write / full + preflight_scl)"]
    Gate --> Lock["单项目写会话互斥锁 (防止并发写冲突)"]

    Lock --> Probe["博途版本与 Openness 探测引擎"]
    Probe -->|扫描| Reg["注册表 Openness/PublicAPI 与 _InstalledSW"]

    Lock -->|V20 / V21 主力路径| W_Main["TIA_Portal_Openness_MCP 引擎 (200+ 工具 / S7DCL / HMI)"]
    Lock -->|V21 隔离审计路径| W_Guard["Czarnak OpennessWorker 守护进程 (只读批量 / 崩溃自启)"]
    Lock -->|V17-V20 外部可选挂载| W_Ext["用户自备外部通道 (如 TiaCommander 独立配置)"]

    W_Main -->|AssemblyResolve 动态绑定| DLL["对应版本 Siemens.Engineering*.dll"]
    W_Guard -->|AssemblyResolve 动态绑定| DLL
    DLL --> TIA["本机运行的 TIA Portal V21 / Vxx 实例"]
```

### 4.1 博途版本与 Openness 自动探测绑定机制
1. **全版本扫描**：
   - 扫描 `HKLM:\SOFTWARE\Siemens\Automation\Openness\<Major.Minor>\PublicAPI\<Version>\net48` 获取 `Siemens.Engineering.Base` / `Siemens.Engineering` 路径与 `PublicKeyToken`；
   - 交叉核对 `HKLM:\SOFTWARE\Siemens\Automation\InstalledApps\*` 与 `_InstalledSW\*`，识别已安装的博途版本（V16–V21+）及配套选件（STEP 7、Safety、WinCC Unified、Startdrive、PLCSIM）；
   - 探测当前正在运行的 `Siemens.Automation.Portal.exe` 进程、窗口标题及已打开的 `.apXX` 工程版本。
2. **动态绑定与防错**：
   - 根据目标工程后缀（`.ap21` / `.ap20` / `.ap19` 等）或用户选定版本，自动匹配对应版本的 Openness 目录与 `TiaMcpServer` 运行时（如 `runtime\v21` 或 `runtime\v20`）；
   - 通过 `AppDomain.CurrentDomain.AssemblyResolve`（参考 `tia-portal-mcp` 实现）按版本精准加载 `Siemens.Engineering*.dll`，杜绝跨版本程序集加载异常。
3. **环境一键体检（Doctor）**：
   - 自动检测 Windows 本地组 `Siemens TIA Portal Openness Users` / `Siemens TIA Openness` 成员资格；
   - 检测 `AllowList` 注册表条目路径与可执行文件哈希一致性；
   - 发现缺失时输出精确修复命令或一键提权修复脚本。

### 4.2 能力融合与并发安全策略
- **能力融合（MIT 开源合流）**：
  - 主干工具集沿用 `TIA_Portal_Openness_MCP`（`Bootstrap`、`Doctor`、`FindTools`、`CallTool`、`ScaffoldProject`、`DescribeBlockLogic`、S7DCL 读写、WinCC Unified、VCI）；
  - 吸收 `tia-portal-mcp` 的**双进程隔离 + Worker 崩溃自启**和 **`read-only` / `read-write` / `full` 权限模型**；
  - 吸收 `tiaopen-mcp` 的 **`preflight_scl` 预检规则**（非 ASCII/BOM 校验、保留字与常见语法坑拦截），在真正调用 Openness 导入前拦截低级错误。
- **单项目写会话锁**：平台层维护活跃 TIA 进程 PID 与项目路径锁，确保同一时间仅允许一个写入通道连接同一博途项目，彻底规避 Openness 并发写入异常。

---

## 5. 可视化软件功能模块规划

1. **环境体检与仪表盘（Dashboard & Doctor）**
   - 实时展示本机检测到的博途版本矩阵（例如当前实测 `V21` 及选件清单）、Openness DLL 状态、Windows 用户组状态、AllowList 白名单状态，支持一键执行 `Doctor` 诊断与修复指引。
2. **博途版本与 Openness 映射中心**
   - 列出本机所有可用的博途版本与运行中实例，支持按工程自动匹配或手动切换绑定版本，一键启动“无界面预热实例”（复用 `TIA_Portal_Openness_MCP` 的预热能力，将冷启动 ~3 分钟降至 ~1 秒）。
3. **MCP 引擎编排与安全权限闸门**
   - 可视化切换全局安全模式：`只读审计 (read-only)`、`受控写入 (read-write)`、`完全模式 (full)`；
   - 工具 Profile 管理（`lite` 按需发现 vs `full` 全量暴露）及 `preflight_scl` 编码/语法预检开关；
   - 外部工具挂载位（支持按规范独立挂载用户自备的 V17–V20 工具）。
4. **交互式工具调试台与实时日志流**
   - 无需启动外部 AI 客户端，直接在界面中勾选/填写参数测试核心工具（如 `Bootstrap`、`GetProjectTree`、`DescribeBlockLogic`、`preflight_scl`）；
   - 实时查看 MCP JSON-RPC 通信报文、Openness Worker 进程状态与崩溃自动重启记录。
5. **AI 客户端配置一键同步中心**
   - 一键读取、备份并更新本机 Antigravity（[mcp_config.json](file:///C:/Users/lenovo/.gemini/config/mcp_config.json)）、Claude Desktop、Cursor、VS Code Copilot 的配置文件，确保指向统一入口且参数合法。

---

## 6. 技术选型对比与待审核决策项

结合本机实测环境（**Node.js v24.14.1 已就绪；.NET 6/8/9/10 运行时已就绪，但未安装 .NET SDK 与 .NET 4.8 Developer Pack**），提供两种技术实现路线供审核：

| 对比维度 | 路线 A：Node.js 统一编排宿主 + 本地 Web UI + 预编译 .NET Worker（推荐） | 路线 B：纯 C# WPF 桌面端 + 源码级重编译融合 |
| :--- | :--- | :--- |
| **前端界面** | 现代化本地 Web UI（React/Vite 或原生轻量前端，浏览器/可选 Electron 壳） | WPF / WinUI 3 原生桌面窗口 |
| **后端与 MCP 网关** | Node.js v24（原生复用 `tiaopen-mcp` 的 MCP SDK / Zod 与 `preflight_scl`），通过进程调度管理 `TIA_Portal_Openness_MCP` 与 `tia-portal-mcp` 的运行态 | C# `.NET 10` + `.NET 4.8` 双进程，需将 MIT 仓库源码合并到同一 `.sln` 编译 |
| **环境前置依赖** | **零额外安装**（本机 Node v24 + .NET 运行时已满足） | 需先在本机安装 `.NET 10 SDK` + `.NET Framework 4.8 Developer Pack`（或 VS Build Tools） |
| **交付速度与维护性** | **极快**，前后端解耦，保留各 MIT 仓库原有二进制更新能力，升级上游版本无痛 | 源码深度耦合，上游更新需手工解决 C# 合并冲突，但最终可打包为单个 `.exe` |

---

## 7. 分阶段实施里程碑与验收标准

- **M1：基础工程与本机环境探测引擎（第 1 阶段）**
  - 完成项目骨架搭建、注册表与运行进程探测器（精确识别本机 V21 及多版本扩展结构）、Windows Openness 用户组与 AllowList 体检器。
  - **验收**：能准确输出本机 `V21` 路径、`PublicAPI\V21\net48` 完整性及用户组缺失告警。
- **M2：统一 MCP 路由、多版本适配与能力融合（第 2 阶段）**
  - 打通 `TIA_Portal_Openness_MCP`（`v2.7.11` 引擎）与权限闸门、`preflight_scl` 预检、单项目写锁、Worker 健康守护。
  - **验收**：`read-only` 模式下物理拦截一切写入调用；`preflight_scl` 能准确拦截非 ASCII/非法编码 SCL 文件；支持按工程版本选择对应引擎。
- **M3：可视化控制面板与配置同步中心（第 3 阶段）**
  - 完成仪表盘、版本映射、工具调试台、日志流与客户端配置备份/一键同步功能。
  - **验收**：可在 UI 内完成体检、调试 `GetProjectTree`/`DescribeBlockLogic`，并安全生成/回滚客户端配置。
- **M4：TIA Portal V21 实机端到端验收（第 4 阶段）**
  - 在本机 `TIA Portal V21` 环境下完成：新建/附加项目 → `preflight_scl` 校验 → 导入并编译 → `DescribeBlockLogic` 逻辑回读 → 全流程只读/受控写入切换验证。

---

## 8. 开源协议合规与工程风险提示

1. **开源协议边界**：`TIA_Portal_Openness_MCP`、`tia-portal-mcp`、`tiaportal-mcp`、`tiaopen-mcp` 均为 **MIT License**，允许修改、整合与打包，但需在最终软件的 `THIRD-PARTY-NOTICES` 中保留原作者版权声明；`tiacommander-mcp` 为 **闭源商业 EULA**，严禁反编译或源码吸收，仅可保留外部可执行路径配置项。
2. **Openness 首次连接弹窗与组权限**：博途 Openness 首次接入新路径 exe 时会弹出防火墙/授权确认框（需人工点击“Yes to all”写入 `AllowList`），且当前 Windows 用户必须属于 `Siemens TIA Portal Openness Users`（或 `Siemens TIA Openness`）组并注销重登后方可生效。
3. **单实例写锁**：任何时刻不可让两个 MCP 客户端同时对同一个打开的博途项目执行写入操作，否则将引发 COM/Openness 超时或工程锁死。

---

## 9. 请你审核并拍板以下 4 项决策

请审阅本任务书后确认以下选项，确认后我将立即进入 **M1 阶段开发**：
1. **技术路线选择**：采用 **路线 A（Node.js + 本地 Web UI，零额外 SDK 依赖、快速落地）**，还是 **路线 B（安装 .NET SDK + .NET 4.8 Dev Pack 后做 C# 源码级重编译融合与 WPF 桌面端）**？
2. **UI 运行形态**：偏好 **浏览器打开的本地 Web 控制台（如 `http://localhost:xxxx`）**，还是 **独立桌面窗口（Electron / WPF）**？
3. **博途版本支持范围**：首发重点验证本机已装的 **V21**，是否需要同时预留 **V20 / V17–V19（外部挂载）** 的多版本切换界面？
4. **默认安全模式**：启动统一 MCP 入口时，默认启用 **`read-only`（只读审计，最安全）** 还是 **`read-write`（受控写入）**？
