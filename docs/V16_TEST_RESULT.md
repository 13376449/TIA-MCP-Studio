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
