# TIA Portal V16 原生 LAD 样本

使用 VMware Windows 10 客户机内的 TIA Portal V16，加载 `Siemens.Engineering.dll` 16.0.0.0。测试 PLC 为 CPU 1212C DC/DC/DC，订货号 `6ES7 212-1AE40-0XB0`，固件 V4.4。两份样块均使用 V16 Openness 的 `PlcBlock.Export(..., ExportOptions.WithDefaults)` 导出，编译结果均为 0 错误、0 警告。

| XML 位置 | V16 导出值 |
| --- | --- |
| `Engineering/@version` | `V16` |
| `Interface/Sections` 的默认命名空间 | `http://www.siemens.com/automation/Openness/SW/Interface/v4` |
| `NetworkSource/FlgNet` 的默认命名空间 | `http://www.siemens.com/automation/Openness/SW/NetworkSource/FlgNet/v4` |

## 指令和网络

表中的「省略」表示 V16 导出的 `Part` 没有 `Version` 属性。网络号从 1 起算。

| 样块和网络 | 指令或结构 | `Part/@Name` | `Part/@Version` |
| --- | --- | --- | --- |
| [FC](Golden_FC_LAD.xml) 1 | 常开、常闭触点，串联、并联汇合及双并联输出 | `Contact`、`O`、`Coil` | 省略 |
| FC 2–3 | 等于、大于 | `Eq`、`Gt` | 省略 |
| FC 4–6 | 加法、减法、公式计算 | `Add`、`Sub`、`Calc` | 省略 |
| FC 7–8 | 传送、Int 转 Real | `Move`、`Convert` | 省略 |
| [FB](Golden_FB_LAD.xml) 1–2 | 置位、复位 | `SCoil`、`RCoil` | 省略 |
| FB 3–4 | 上升沿、下降沿 | `PBox`、`NBox` | 省略 |
| FB 5–7 | 接通延时、关断延时、脉冲 | `TON`、`TOF`、`TP` | `1.0` |
| FB 8 | 向上计数 | `CTU` | `1.0` |
| FB 9–10 | 自定义 FC、FB 调用 | `Call/CallInfo`，见下文 | 省略 |

- FC 网络 1 的常闭触点使用 `Contact/Negated[@Name="operand"]`。OR 汇合采用 `O`，`Card` 为 2。两个线圈的 `in` 与 `O` 的 `out` 在同一条 `Wire` 中。
- FC 网络 6 的 `Calc/Equation` 为 `IN1 + IN2`，结果经 `out` 接线。FB 网络 3–4 的 `bit` 引脚接入各自的 Static Bool。
- FB 网络 5–8 的 `Instance/@Scope` 均为 `LocalVariable`，依次对应 Static 成员类型 `TON_TIME`、`TOF_TIME`、`TP_TIME`、`CTU_INT`。这四个 `Member` 的 `Version` 均为 `1.0`。
- FB 网络 9–10 的 `CallInfo/@BlockType` 分别为 `FC` 和 `FB`，`Parameter` 保留形参名称、段和类型。FB 调用通过 Static 成员 `Helper` 使用多重背景。实参由 `Wire` 连接到具名端口。

## 在 V16 复验

已在另一份 V16 工程按以下顺序重新导入原始导出文件，两份样块再次编译，均为 0 错误、0 警告。先通过 SCL 外部源生成以下辅助 FB，再按顺序导入 `Golden_FC_LAD.xml` 和 `Golden_FB_LAD.xml`，编译 PLC 软件。

```scl
FUNCTION_BLOCK "Golden_Helper_FB"
VERSION : 0.1
VAR_INPUT
    ValueIn : Int;
END_VAR
VAR_OUTPUT
    ValueOut : Int;
END_VAR
BEGIN
    #ValueOut := #ValueIn;
END_FUNCTION_BLOCK
```
