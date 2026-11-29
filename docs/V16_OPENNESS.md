# TIA Portal V16 Openness MCP

## 运行样例

在安装了 TIA Portal V16 和经典 WinCC 工程组件的 Windows 主机上运行。开发测试使用 VMware 客户机内的 V16 PublicAPI 16.0.0.0 和 Node.js 24.14.1。MCP 客户端可以使用以下 stdio 启动命令。

```powershell
node src/gateway/mcpStdioServer.js --read-write
```

仓库提供 [V16PanelTemplate.zip](../examples/V16PanelTemplate.zip)。样例 spec 指向测试虚拟机中已验证的样板位置。重新部署时，从仓库根目录解包，保留项目目录结构。

```powershell
$templateRoot = Join-Path $env:USERPROFILE 'Documents\TiaV16Discovery'
Expand-Archive -LiteralPath examples/V16PanelTemplate.zip -DestinationPath $templateRoot
Join-Path $templateRoot 'V16PanelTemplate\V16PanelTemplate.ap16'
```

将输出的 .ap16 绝对路径写入 spec.templateProjectPath，并按实际环境设置 directoryPath。projectName 决定输出工程名，重复执行时使用新名称。保存并关闭样板后运行。

```powershell
node scripts/test-v16-scaffold.mjs examples/v16-scaffold.json
node scripts/test-v16-scaffold.mjs examples/v16-scaffold.json --apply
```

脚本通过 MCP 执行 initialize、tools/list 和 tools/call。bridge_scaffold_project 默认执行离线 DryRun，检查 spec 的字段、命名和 PLC/HMI 引用关系并返回输出路径。显式传入 dryRun=false 后，V16 以无界面模式复制样板，生成 PLC 标签和 SCL 块、HMI 变量表、画面和只读 I/O 域，编译两套软件，保存并重新打开工程，回读对象和绑定。编译成功前工程保存在临时子目录，响应中包含分步结果和编译诊断。

## 样板和设备

| 对象 | V16 硬件目录标识 |
| --- | --- |
| PLC_1，CPU 1212C DC/DC/DC | OrderNumber:6ES7 212-1AE40-0XB0/V4.4 |
| Panel_1，TP700 Comfort | OrderNumber:6AV2 124-0GC01-0AX0/16.0.0.0 |

西门子《Openness: Automating creation of projects》V16 手册的 Connections 一节列出经典 HMI Openness 对非集成连接的支持。样板在 V16 的设备与网络编辑器中预置 PLC_Link 集成连接，同时在 WinCC 中配置好启动画面。MCP 生成的 Overview 画面独立于样板的启动画面。复用其他样板时，spec 中的设备名、硬件标识和连接名应与样板一致。生成内容的命名应避开样板已有对象。

## 支持清单

表格列出原有 24 个通用 Bridge 动作及 V16 专有的编排动作。V16 打开工程和操作已保存工程时使用明确的 .ap16 路径。在无可附加会话时启动本次调用专用的 headless 实例，调用结束后释放。需要独立创建工程时可传 headless=true。

| 动作 | 输入重点 | 输出及行为 |
| --- | --- | --- |
| probe | version | PublicAPI 目录、程序集版本、已加载程序集 |
| list_projects | version | Openness 可见实例和各实例的首个打开工程 |
| open_project | projectPath | 打开并读取工程名、绝对路径 |
| create_project | outputPath、targetName、headless | 新 .ap16，headless 模式返回前保存 |
| get_tree | projectPath、includeBlocks、includeTags、includeDetails | 硬件及 PLC/HMI 工程树 |
| save | projectPath | 保存已选择的工程 |
| archive_project | projectPath、outputPath | 生成 .zap16 归档 |
| list_hardware | projectPath | 已组态的设备和硬件项 |
| export_block | projectPath、plcName、blockName、outputPath、autoCompile | SimaticML 文件及结构化分析 |
| import_block_xml | projectPath、plcName、sourcePath 或 content | 以 Override 模式导入 PLC 块 |
| import_scl | projectPath、plcName、sourcePath 或 content | 由 SCL 外部源生成 PLC 块 |
| export_tags | projectPath、plcName、targetName | PLC 标签表清单和标签明细 |
| import_tags | projectPath、plcName、sourcePath 或 content | 导入原生 V16 PLC 标签表 XML |
| export_udt | projectPath、plcName | PLC 类型清单 |
| import_udt | projectPath、plcName、sourcePath 或 content | 导入原生 V16 PLC 类型 XML |
| compile | projectPath、plcName | PLC 软件编译状态与诊断 |
| set_profinet | projectPath、deviceName、ipAddress、subnetMask | 修改工程中指定设备的以太网节点地址并回读 |
| get_cross_references | projectPath、plcName、blockName 或 targetName | 引用清单，使用可用服务或块 XML |
| export_hmi | projectPath | HMI 画面和变量表清单 |
| delete_device | projectPath、deviceName | 删除指定设备 |
| delete_block | projectPath、plcName、blockName | 删除指定块 |
| delete_tag_table | projectPath、plcName、targetName | 删除指定 PLC 标签表 |
| delete_tag | projectPath、plcName、targetName | 删除指定 PLC 标签，支持按表匹配 |
| delete_udt | projectPath、plcName、targetName | 删除指定 PLC 类型 |
| scaffold_project | version=16、spec、dryRun | MCP 工具名 bridge_scaffold_project。返回 .ap16、分步结果、PLC/HMI 编译和绑定回读 |

原有写动作的 dryRun=true 返回执行计划。V16 由 runner 自行打开并关闭的工程在成功写入后保存，返回 saved=true。附加到现有实例时，使用 bridge_save_project 保存修改。

## V16 专用 MCP 工具

启保停、外围联锁、延时、计数、简单输出、报警锁存复位及子块调用可完整使用 LAD。已有标准结构时实例化原生模板，修改已存在的网络时用增量修补，需要新拓扑时用 LAD DSL。多步复杂状态机、密集运算、配方或数组遍历及报文处理使用 SCL FB/FC，现场调用可放在 LAD 网络。 [完整 MCP 工具手册](V16_MCP_TOOL_GUIDE.md)

| MCP 工具 | 输入 | 返回与行为 |
| --- | --- | --- |
| `bridge_session_start` | 可选 `projectPath`、`timeoutMs` | 预热 Openness `16.0.0.0`，按需打开工程。返回 Portal PID 及打开的工程 |
| `bridge_session_status` | `version` | 返回 `active`、`workerPid`、`portalId` 和 `projectPath` |
| `bridge_session_close` | `version` | 释放常驻实例并返回关闭后的会话状态。需要保留修改时，先用 `bridge_save_project` 保存 |
| `bridge_build_and_import_scl` | `sourcePath` 或 `content`，可选 `plcName`、`dryRun`、`save` | 预检、生成或覆写块并编译。`dryRun: true` 只做离线预检。返回 `preflight`、生成的 `blocks`、编译诊断和 `saved` |
| `bridge_build_lad_block` | `spec` 的网络使用 `rung` 或 `rungText`，可选 `callInterfaces`、`plcName`、`dryRun`、`compile`、`save` | 预览返回 `validation`、`blockName`、`xmlContent` 和 `xmlValidation`。实际执行先校验 XML，再返回导入、保存与编译结果 |
| `bridge_instantiate_lad_template` | `templateId`、`parameters`，或省略两者列举模板 | 预览返回块身份与原生 XML。真实执行导入、编译并按需保存 |
| `bridge_patch_lad_block` | `operations`，离线用 `xmlContent`，真实执行用 `blockName` | 预览返回接口、网络、修改摘要及 XML。真实执行检查导出以来块是否有变化，再覆写、编译并按需保存 |
| `bridge_get_tool_guide` | 可选 `toolName` | 返回 V16 选型和 42 项工具索引，或指定工具的参数说明和完整 JSON-RPC 请求 |
| `bridge_build_classic_hmi` | `spec` 包含 `tagTable` 和 `screen`，可选 `hmiName`、`dryRun`、`compile`、`save` | 默认返回离线 `validation`、`tagTableXml` 和 `screenXml`，以及对象名称。真实执行依次导入或覆写根变量表和画面，返回 `stage`、`importedTagTables`、`importedScreens`、`compiled`、`saved` 和编译诊断 |
| `bridge_import_hmi_tags` | `sourcePath` 或 `content`，可选 `hmiName`、`save` | 导入或覆写根变量表，返回 `imported` 和 `saved`。`save` 默认为 `true` |
| `bridge_import_hmi_screen` | `sourcePath` 或 `content`，可选 `hmiName`、`save` | 导入或覆写根画面，返回 `imported` 和 `saved`。`save` 默认为 `true` |
| `bridge_compile_hmi` | 可选 `hmiName`、`save` | 独立编译目标面板，返回原始计数、消息、消息树、`parsedDiagnostics` 和 `saved` |

工具接受 `version: '16'`。工程操作还接受 `projectPath`、`useSession` 和 `timeoutMs`。每个网关可以预热一个 V16 常驻实例，请求在同一个 worker 中串行执行。常驻会话已打开目标工程时可省略 `projectPath`。切换工程前先关闭会话。网关退出或关闭 stdio 时释放常驻实例。`useSession: false` 强制使用单次 runner，目标工程需要可由单次 runner 打开。旧客户端的 `oneShot: true` 会映射到这个行为，显式 `useSession` 优先。

LAD 和经典 HMI 构建默认 `dryRun: true`。传 `dryRun: false` 才会修改工程。默认 `compile: true`、`save: false`。传 `save: true` 时，以成功编译为保存条件。导入或编译失败时尝试恢复原对象，响应以 `rolledBack` 或 `rollbackError` 表明恢复结果。SCL、LAD 和经典 HMI 构建以及 HMI 独立编译都保留原始编译字段，并追加 `parsedDiagnostics`，包含 `compiledOk`、错误和警告计数、诊断条目及 `repairHint`。构建跳过编译且导入成功时，`compiledOk` 为 `null`。

`hmiName` 可填写设备名或软件名。工程只有一个经典 HMI 时可省略。`bridge_build_classic_hmi` 会在缺省 `screen.tagReferences` 时使用本次变量表中的变量名和数据类型。新画面省略 `number` 时由 Portal 分配，覆写画面时沿用原编号。显式编号若已被其他画面占用，构建在导入前报错。独立操作如需编译后再统一保存，先开启常驻会话，两次导入传 `save: false`，再调用 `bridge_compile_hmi` 并传 `save: true`。主 DSL 和样本分别见 [LAD DSL](V16_LAD_DSL_SPEC.md)、[经典 HMI DSL](V16_CLASSIC_HMI_DSL_SPEC.md)及 [V16 HMI 原生 XML](fixtures/v16-hmi/README.md)。

## 联调证据

见 V16_TEST_RESULT.md。最终工程验收由使用方执行，本次联调范围为 V16 工程侧编译、保存及回读。
