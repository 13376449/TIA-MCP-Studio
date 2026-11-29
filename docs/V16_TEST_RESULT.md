# TIA Portal V16 联调结果

2026 年 11 月 28 日，在 VMware Windows 10 客户机使用 TIA Portal V16 PublicAPI 16.0.0.0 和 Node.js 24.14.1 完成测试。

## MCP 端到端

通过测试脚本启动 stdio 网关，依次执行 initialize、tools/list、bridge_probe_openness、bridge_scaffold_project 的 DryRun 和真实执行，最后用 bridge_get_project_tree 独立重开回读。测试脚本退出码为 0。最终一轮从交付样板压缩包解包后运行。

虚拟机工程路径为 C:\Users\ZSS\Documents\TiaMcpV16\V16PanelDemo_220910\V16PanelDemo_220910.ap16。

| 工程步骤 | 结果 |
| --- | --- |
| 建立工程副本和校验样板硬件 | 通过，CPU 1212C DC/DC/DC V4.4，TP700 Comfort 16.0.0.0 |
| PLC 生成 | 读回 Demo FC 和 DemoValue（Int，%MW10） |
| HMI 生成 | 读回 PanelTags、Overview 和只读 I/O 域 ValueField |
| PLC_1 编译 | 0 错误，0 警告 |
| Panel_1 编译 | 0 错误，0 警告 |
| 保存后关闭再打开 | 读回 ValueField → ReadValue → PLC_Link → DemoValue |
| 独立工具调用 | bridge_get_project_tree 读回 CPU、面板、PLC 块和 HMI 画面 |

集成连接与启动画面来自样板。工程自动化从这份已预置组态的 V16 样板开始。WinCC Runtime 和 PLCSIM 运行时读写按约定留待后续。

## 原有动作回归

在同一 V16 客户机对原有动作逐项执行。修改和删除测试使用独立项目副本。

| 动作范围 | 实测结果 |
| --- | --- |
| probe、list_projects、create_project、open_project、get_tree、save、archive_project | 通过，其中真实归档文件存在 |
| list_hardware、export_hmi、export_block、export_tags、export_udt | 通过 |
| import_scl、import_block_xml、import_tags、import_udt | 通过，XML 导入内容重新打开工程后可回读 |
| compile、set_profinet、get_cross_references | 通过，离线 PROFINET 地址配置回读一致 |
| delete_device、delete_block、delete_tag_table、delete_tag、delete_udt | 通过，headless 调用返回 saved=true |

宿主机的 V16 spec、桥接与网关定向测试全部通过。附带运行的两条 V21 安装检测用例未检测到本机 V21，V16 工程测试在虚拟机完成。

## 批次 2 常驻会话、SCL 和独立 HMI

在同一 V16 虚拟机使用样板副本。`get_tree` 冷启调用耗时 15.794 秒，`bridge_session_start` 预热并开工程耗时 9.477 秒。两次复用同一 Portal 的读取分别耗时 4.027 秒和 0.201 秒。显式关闭、stdio EOF 和强制结束 PowerShell worker 均释放了测试 Portal。

`bridge_build_and_import_scl` 的离线预检通过。创建和覆写 `Batch2Scl` 分别耗时 9.008 秒、1.196 秒，PLC 两次均为 0 错误、0 警告。缺失表达式的源码返回 1 错误、1 警告和消息明细，`saved=false`。随后导出确认原值 43 保留。

`bridge_import_hmi_tags` 和 `bridge_import_hmi_screen` 分别导入变量表与画面。`bridge_compile_hmi` 编译并保存，重开工程读回 `GoldenPanel` 和包含两项变量的 `GoldenPanelTags`，再次编译，两次均为 0 错误、0 警告。 [经典 HMI 原生 XML](fixtures/v16-hmi/README.md)

## 批次 3A LAD 与诊断

`bridge_build_lad_block` 以同一个常驻会话执行，启动并打开工程耗时 13.385 秒。离线预览耗时 8 毫秒。导入、编译和保存 `Golden_FC_LAD` 耗时 3.147 秒，`Golden_FB_LAD` 耗时 3.096 秒，带 `CTD` 和 `CTUD` 的 FB 覆写耗时 1.327 秒，三次均为 0 错误、0 警告。保存重开后读回 FC 和 FB，PLC 再编译为 0 错误、0 警告。`CTD`、`CTUD` 原生导出的 `Part.Version` 均为 `1.0`，生成器采用原生值。 [LAD 原生 XML](fixtures/v16-lad/README.md)

故意给 `Golden_FC_LAD` 的 Network 1 引用未定义符号。0.963 秒返回 1 错误、0 警告，`parsedDiagnostics` 定位到 Network 1，并提供检查符号声明与作用域的 `repairHint`。响应为 `saved=false`、`rolledBack=true`、`rollbackCompiled=true`。重开后的原生 XML 保留原网络。SCL 与 HMI 编译成功时也收到了归一化诊断。

## 批次 3B 经典 HMI 构建

2026 年 11 月 29 日，在 VMware Windows 10 客户机使用 V16 PublicAPI `16.0.0.0`、Node.js `24.14.1` 和 `V16PanelTemplate.zip` 中的 TP700 Comfort 样板副本。通过 MCP stdio 调用 `bridge_build_classic_hmi`，测试覆盖读写 I/O 域、静态文本、带 `SetBit` 和 `ActivateScreen` 事件的按钮、可见性动画、两段颜色外观动画和矩形状态指示。保存并关闭后重新打开，通过 `bridge_export_hmi` 读回 `Batch3BOverview` 与含两项变量的 `Batch3BTags`，再调用 `bridge_compile_hmi`。

| MCP 操作 | 实测耗时 | 结果 |
| --- | --- | --- |
| 离线预览 | 5 毫秒 | 两份 XML 生成通过 |
| 预热并打开样板副本 | 12.853 秒 | 常驻 Portal 启动成功 |
| 首次构建 | 18.024 秒 | 导入两份 XML，编译 0 错误、0 警告，`saved=true` |
| 同一 Portal 覆写 | 2.974 秒 | 编译 0 错误、0 警告，`saved=true` |
| 拒绝重复画面编号 | 0.178 秒 | 导入前拒绝，`saved=false`。原有变量表保留，会话可继续编译保存 |
| 重开、回读、再编译 | 13.458 秒、2.720 秒、7.347 秒 | 两个保存对象均存在，再编译 0 错误、0 警告 |

`bridge_import_hmi_tags` 和 `bridge_import_hmi_screen` 显式传入 `save: false`，返回 `saved=false`。会话内可读回两个临时对象，关闭重开后两者均未落盘。端到端脚本返回退出码 0。复查临时传输文件、HMI 请求目录和测试工程副本均为 0，Portal 进程列表恢复到测试前的两个 PID。

宿主机离线测试 111 项全部通过，V16–V21 通用 Bridge 动作计数为 24。离线统计的范围为 `tests/` 中除依赖 Electron 和 Windows 打包产物的 `e2e.test.js` 外的测试文件。

## LAD 架构重构 P0

2026 年 11 月 29 日在 VMware 中使用 TIA Portal V16 PublicAPI `16.0.0.0`、Node.js `24.14.1` 和带 S7-1200 CPU 1212C V4.4 的样板工程副本。四个模板由 V16 Openness 原生导出，导出前逐个编译均为 0 错误、0 警告。 [模板清单和来源](fixtures/v16-lad/templates/README.md)

| MCP 操作 | 耗时 | 验证 |
| --- | ---: | --- |
| 预热并打开样板副本 | 13.839 秒 | 冷启常驻 Portal |
| SCL 生成 `P0ValueCore` | 13.282 秒 | 0 错误、0 警告，保存成功 |
| 模板生成 `P0LineLogic` | 2.482 秒 | LAD 调用 `DInt` SCL 多重背景实例，0 错误、0 警告，保存成功 |
| 局部换符号、改标题和追加许可网络 | 1.322 秒 | 复用 `AlternateEnable`，新增 `AuxPermit` 和 `AuxAuthorized`，0 错误、0 警告，保存成功 |
| 未声明全局操作数 | 0.649 秒 | 1 错误、0 警告。诊断定位 `P0RollbackProbe` 的网络 1，含 `repairHint`。`saved=false`、`rolledBack=true`、`rollbackCompiled=true` |
| 重开、导出回读、再编译 | 12.583 秒、7.002 秒、2.555 秒 | 读回 2 个网络、修改后的标题和操作数，再编译 0 错误、0 警告 |

上述提交前测试经 MCP stdio 执行，测试脚本退出码为 0。增量预览给新网络分配新十进制 UId。V16 导入后原生导出会按网络重编号，连接关系和符号回读一致。客户机临时传输文件、请求目录、备份和测试副本均为 0，Portal 进程列表恢复到测试前状态。

宿主机 120 项离线测试全部通过，其中 9 项覆盖模板、增量操作、门禁和手册。通用 Bridge 仍为 24 项。便携目录包验证可以加载 4 个模板和 42 项工具手册。 [工具手册](V16_MCP_TOOL_GUIDE.md)

## LAD 架构重构批次 2

2026 年 11 月 29 日在 VMware Windows 10 客户机，使用 TIA Portal V16 PublicAPI `16.0.0.0`、Node.js `24.14.1` 和 S7-1200 CPU 1212C V4.4 的样板工程副本。通过 MCP stdio 编译 SCL FB `LadBatch2Core`，再用纯 `rungText` 创建 `LadBatch2Line`（FB760）。五个网络覆盖启保停自保持、工艺联锁、TON、CTU、比较、Move 和 SCL FB 多重背景调用。`callInterfaces` 为调用网络提供形参名称、区段和类型。

| MCP 操作 | 耗时 | 结果 |
| --- | ---: | --- |
| 语法错误拦截 | 4.21 毫秒 | 真实执行请求在预检阶段失败。返回网络 2、第 2 行、第 3 列 |
| 语法糖展开、IR 布线和 XML 预览 | 约 9 毫秒 | `xmlValidation.valid=true`，错误列表为空 |
| 悬空 `IdentCon` 引用拦截 | 14.54 毫秒 | `bridge_patch_lad_block` 离线开启 `validateXml`，在网络 1 的第 2 条 `Wire` 返回无效引用诊断 |
| 预热并打开样板 | 13.088 秒 | 常驻 Portal 启动 |
| 生成 SCL FB | 13.118 秒 | 0 错误、0 警告 |
| 生成、导入、编译并保存 LAD FB | 4.985 秒 | 0 错误、0 警告，`xmlValidation.valid=true` |
| 重开、导出回读、再编译 | 12.866、7.978、2.252 秒 | 回读原生 LAD 五个网络、IEC 指令和 SCL 多重背景调用。再次编译 0 错误、0 警告 |

两次负向调用发生在预热前，前后会话均未启动。端到端脚本退出码为 0。清理后复查临时传输文件、请求、源码、备份和工程副本均为 0，Portal 进程恢复至测试前的 PID 列表。

宿主机全量离线测试 135 项全部通过，包含原有 111 项、P0 9 项、P1/P2 9 项和本批次 6 项。通用 Bridge 动作仍为 24 项。四份原生模板通过离线检查，原生增量修改可通过 `validateXml: true` 启用相同规则。 [工具手册](V16_MCP_TOOL_GUIDE.md#bridge_build_lad_block)
