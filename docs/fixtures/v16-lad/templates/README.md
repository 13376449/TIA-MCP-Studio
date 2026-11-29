# V16 原生 LAD 模板

在 VMware Windows 10 中使用 TIA Portal V16 PublicAPI `16.0.0.0` 和 S7-1200 CPU 1212C DC/DC/DC 固件 V4.4。由现有 LAD DSL 生成初始网络后导入 V16 工程，在 Portal 编译为 0 错误、0 警告，再使用 `PlcBlock.Export(..., ExportOptions.WithDefaults)` 原生导出。仓库中的四份 XML 是这次原生导出的文件。

| 模板 | 块 | 网络 | 用途 |
| --- | --- | ---: | --- |
| `start_stop_interlock` | `StartStopInterlock` | 1 | 启停及自保持，串入工艺许可信号 |
| `scl_fb_call_wrapper` | `SclFbCallWrapper` | 1 | 使能触点与 SCL FB 调用，使用 FB Static 多重背景 |
| `alarm_latch_reset` | `AlarmLatchReset` | 2 | 故障锁存，故障解除后可手动复位 |
| `interlock_network` | `InterlockNetwork` | 1 | 两个许可触点与输出线圈，可追加至接口兼容的现有块 |

四份导出均使用 `Engineering version="V16"`、`Interface/v4` 与 `FlgNet/v4`。完整槽位、默认签名和示例参数见 [manifest.json](manifest.json)。SCL 调用模板的 `ValueIn`／`ValueOut` 必须与目标 FB 同名同类型。`valueType` 可统一调整为 `Int`、`DInt` 或 `Real`，现有网络接线保持原样。

使用 `bridge_instantiate_lad_template` 查询模板或预览整块。使用 `bridge_patch_lad_block` 的 `appendNetwork` 追加 `interlock_network`。 [MCP 手册](../../../V16_MCP_TOOL_GUIDE.md)
