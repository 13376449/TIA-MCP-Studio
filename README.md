# TIA MCP Studio — 西门子博途（TIA Portal）多版本 MCP 统一可视化集成平台

**TIA MCP Studio** 旨在将开源社区中优秀的西门子 TIA Portal（博途）Openness MCP 项目整合为一个统一的可视化集成平台：自动探测本机已安装的博途版本与 Openness 程序集，提供分级安全闸门（`read-only` / `read-write` / `full`）、SCL 导入前预检、单项目写会话锁及多客户端配置一键同步能力。

> 当前仓库已完成上游仓库整编与项目任务书归档，准备就绪，可在 GitHub 上直接开展后续里程碑开发。详细规划请参阅 [docs/TASK_SPEC.md](docs/TASK_SPEC.md)。

---

## 目录结构

```text
tia-mcp-studio/
├── docs/
│   └── TASK_SPEC.md                 # 项目任务书（环境基线、架构设计、里程碑与待定决策）
├── upstream/                        # 纳入整合的 MIT 开源上游项目源码
│   ├── TIA_Portal_Openness_MCP/     # 主力底座：200+ 工具、S7DCL、ScaffoldProject、WinCC Unified、VCI
│   ├── tia-portal-mcp/              # 架构与安全参考：.NET 10 + .NET 4.8 双进程隔离、三级权限、注册表探测
│   ├── tiaportal-mcp/               # 轻量 .sln 结构与错误模型参考
│   └── tiaopen-mcp/                 # Node.js ESM + Zod + preflight_scl 导入预检参考
├── external/                        # 外部可选工具挂载说明（闭源 EULA 项目不纳入 Git 跟踪）
│   └── README.md
├── src/                             # TIA MCP Studio 后续可视化平台与统一网关开发目录
│   └── README.md
├── .gitignore
├── LICENSE                          # MIT License
├── README.md
└── THIRD-PARTY-NOTICES.md           # 上游 MIT 开源项目版权与协议声明
```

---

## 上游项目整合说明

| 项目 | 协议 | 定位与复用价值 |
| :--- | :--- | :--- |
| [bulaofen0036-coder/TIA_Portal_Openness_MCP](https://github.com/bulaofen0036-coder/TIA_Portal_Openness_MCP) | MIT | 主力引擎底座（V20/V21、200+ 工具、`FindTools`、`DescribeBlockLogic`、`ScaffoldProject`） |
| [Czarnak/tia-portal-mcp](https://github.com/Czarnak/tia-portal-mcp) | MIT | 双进程隔离守护、`AssemblyResolve` 动态绑定、`read-only/read-write/full` 安全模型 |
| [heilingbrunner/tiaportal-mcp](https://github.com/heilingbrunner/tiaportal-mcp) | MIT | 标准 `.sln` 结构与错误码模型参考 |
| [eponce00/tiaopen-mcp](https://github.com/eponce00/tiaopen-mcp) | MIT | Node.js MCP SDK + `preflight_scl` 编码/关键字预检 |
| [a4webdev/tiacommander-mcp](https://github.com/a4webdev/tiacommander-mcp) | Proprietary EULA | **未纳入 Git 版本控制**；仅作为用户自备授权后兼容 V17–V20 的外部独立挂载参考 |

完整版权声明请见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

---

## 推送至你的 GitHub 仓库

在本地完成开发或直接推送当前初始化仓库到 GitHub：

```powershell
cd C:\Users\lenovo\.gemini\antigravity\scratch\tia-mcp-studio

# 如尚未配置 Git 提交身份，请先设置（按需替换）
git config user.name "你的名字"
git config user.email "你的邮箱@example.com"

# 关联你在 GitHub 新建的空仓库并推送 main 分支
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```
