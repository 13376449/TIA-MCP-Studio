# TIA MCP Studio

**TIA MCP Studio** 是面向西门子 SIMATIC TIA Portal 的本地桌面应用与 MCP 统一集成平台。项目整合多个 TIA Openness / MCP 开源实现，提供版本探测、MCP 路由、安全权限控制、SCL 预检、桌面调试、运行日志和客户端配置同步等能力。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D24.0.0-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078D6?logo=windows&logoColor=white)](#系统要求)

> **版本状态：** `v3.1.0`。仓库已包含桌面入口、服务端、网关、探测器、桥接层、前端界面与端到端测试；项目仍主要面向 Windows + 本机 TIA Portal 环境。

## 核心能力

- 🔍 **本机环境探测**：识别 TIA Portal 与 Openness 版本、程序集、运行进程和用户权限。
- 🧭 **统一 MCP 网关**：通过统一入口路由和编排多个工具引擎。
- 🛡️ **分级安全模式**：支持只读、受控写入和完全模式；写操作可通过项目级互斥锁隔离。
- ✅ **SCL 导入预检**：在调用 Openness 导入前检查编码、文件格式与常见语法风险。
- 🖥️ **桌面控制台**：提供环境体检、实例管理、工具调试、日志流和配置中心。
- 🔌 **外部引擎挂载**：保留扩展接口，并对闭源或需授权工具进行明确隔离。
- 🤖 **AI 客户端配置同步**：支持备份与更新本机 MCP 客户端配置。

## 系统要求

- Windows
- Node.js 24 或更高版本
- 已安装并可运行的西门子 TIA Portal
- 对应版本的 TIA Portal Openness PublicAPI
- 当前用户具备所需的 TIA Openness / Windows 权限

> 首次连接时，Windows 或 TIA Portal 可能要求确认 Openness AllowList / 授权。是否能够连接，取决于本机安装状态、用户组、注册表白名单和 TIA Portal 许可证等环境因素。

## 快速开始

### 1. 安装依赖

```powershell
npm install
```

### 2. 启动桌面应用

```powershell
npm start
```

开发模式（不自动打开桌面窗口）：

```powershell
npm run dev
```

### 3. 启动 MCP stdio 服务

```powershell
npm run mcp-stdio
```

该命令启动统一 MCP stdio 网关，可由兼容 Model Context Protocol 的本地 AI 客户端作为子进程调用。

### 4.运行测试

```powershell
npm test
```

测试使用 Node.js 原生测试运行器，覆盖网关、探测器、桥接、Agent、服务器及端到端场景。

## 构建 Windows 程序

### 便携包

```powershell
npm run build:portable
```

### Electron 安装/便携产物

```powershell
npm run build:exe
```

构建产物默认输出至 `dist/release/`。

## 仓库结构

```text
TIA-open/
├── src/
│   ├── agent/       # Agent 与工具编排逻辑
│   ├── bridge/      # Node.js 与 TIA Openness 引擎之间的桥接层
│   ├── desktop/     # Electron 桌面入口与窗口启动逻辑
│   ├── detector/    # TIA Portal、Openness、用户权限与环境探测
│   ├── gateway/     # MCP 路由、权限闸门与单项目写锁
│   ├── server/      # 本地管理与控制服务
│   ├── shared/      # 公共模型、工具与配置模块
│   └── ui/          # 桌面控制台界面
├── tests/           # 单元、集成与端到端测试
├── docs/            # 任务书及上游能力说明
├── scripts/         # 构建与辅助脚本
├── upstream/        # 已纳入整理的 MIT / 开源上游工程
├── external/        # 外部授权工具挂载说明，不随仓库分发受限二进制
├── package.json
├── package-lock.json
├── LICENSE
└── THIRD-PARTY-NOTICES.md
```

## 架构概览

```mermaid
flowchart LR
    UI[桌面控制台] --> Server[本地管理服务]
    Client[AI MCP 客户端] -->|stdio / HTTP| Gateway[统一 MCP 网关]
    Server --> Gateway

    Gateway --> Security[权限与预检闸门]
    Security --> Lock[单项目写会话锁]
    Lock --> Detector[TIA / Openness 探测器]

    Lock --> Engine1[TIA_Portal_Openness_MCP]
    Lock --> Engine2[其他 MIT 上游引擎]
    Lock -.可选.-> External[用户自备授权引擎]

    Engine1 --> PublicAPI[版本匹配的 Siemens.Engineering DLL]
    Engine2 --> PublicAPI
    PublicAPI --> TIA[TIA Portal 工程]
```

## 安全与并发说明

- 写入操作应在明确授权和目标工程匹配后执行。
- 平台使用项目级写锁，防止多个入口同时修改同一个 TIA 工程。
- Openness 工作进程、执行超时和崩溃恢复应以本机进程状态为准进行诊断。
- 仓库不包含闭源商业引擎；`external/` 仅保存挂载说明和本地集成方式。
- 对生产工程执行写入、编译、下载或导入前，应先创建项目备份。

## 开源上游项目

本仓库整理了多个 TIA Portal / Openness 生态项目，主要用于能力对比、参考和集成：

- `TIA_Portal_Openness_MCP`
- `tia-portal-mcp`
- `tiaportal-mcp`
- `tiaopen-mcp`
- `tia-linter`
- `tia-openness-api-client`
- `tia-openness`
- `tia-portal-openness-ai`
- `tia-portal-openness-code-snippets`
- `tia-portal-openness-unified-library`
- `tia_auto_save`
- `totally-integrated-claude`
- `OpennessProfinetEditor`
- `SimaticML`

完整协议与版权信息请参阅：

- [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
- [docs/UPSTREAM_CAPABILITIES.md](docs/UPSTREAM_CAPABILITIES.md)
- [docs/TASK_SPEC.md](docs/TASK_SPEC.md)

## 开发路线

详细规划、架构决策和里程碑见 [docs/TASK_SPEC.md](docs/TASK_SPEC.md)。当前版本聚焦以下基础能力：

- [x] 项目骨架与桌面入口
- [x] 本机检测与环境体检模块
- [x] MCP 网关、桥接与安全控制模块
- [x] 桌面界面与调试入口
- [x] 自动化测试套件
- [ ] 更广泛的 TIA Portal 多版本实机验证
- [ ] 外部引擎的稳定兼容层
- [ ] 客户端配置的完整自动同步与回滚

## 许可证

本项目采用 [MIT License](LICENSE)。

仓库中的上游项目保留各自原始许可证；商业或闭源工具不会从本仓库分发。请在使用、修改和重新分发前核对 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
