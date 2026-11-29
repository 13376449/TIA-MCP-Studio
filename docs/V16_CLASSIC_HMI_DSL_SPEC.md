# V16 经典 HMI XML DSL

`validateClassicHmiSpec(spec)` 校验变量表或画面，返回 `{ valid, errors }`。
`buildClassicHmiTagTableXml(spec, options)` 和 `buildClassicHmiScreenXml(spec, options)`
生成确定性的 SimaticML。`CLASSIC_HMI_SCHEMA` 是 JSON Schema Draft 2020-12 规范。
`options.profile` 可覆盖 `V16_CLASSIC_HMI_PROFILE` 中的版本、对象类型和默认值。

## 变量表

`kind` 为 `tagTable`，必填 `name` 和 `tags`。变量包含 `name` 和 `dataType`，可选
`length` 和 `hmiDataType`。原生样本中，内部 `Int` 的 `Length` 为 `2`，内部 `Bool`
的 `Length` 为 `1`。两者的 `HmiDataType` 都链接到 `Int`，`DataType` 分别链接到
`Int` 和 `Bool`。其他类型采用生成器的默认长度和类型映射，可以按需显式指定。

外部变量使用 `plcTag` 提供 PLC 符号名。`connectionName` 可设在变量或变量表上，
`acquisitionCycle` 默认为 `1 s`。外部连接按项目内的 `AcquisitionCycle`、
`Connection` 和 `ControllerTag` 开放链接解析，PLC 变量提供源类型。显式的 `length`
和 `hmiDataType` 会写入外部变量 XML。

## 画面

`kind` 为 `screen`，必填 `name`、`width`、`height` 和 `controls`。可以设置 `number`
和 RGB 数组形式的 `backgroundColor`。在 `tagReferences` 声明 `{ name, dataType }`，
在 `screenReferences` 声明导航目标的名称。引用检查忽略大小写，生成器使用引用表中的拼写。

每个控件需要 `name`、`left`、`top`、`width` 和 `height`。`styleItem` 可引用项目内的样式。

| 控件 `type` | 字段及 XML |
| --- | --- |
| `ioField` | `mode` 为 `output` 或 `input_output`，对应 `Mode` 的 `Output` 或 `InOutput`。`tag` 通过 `ProcessValue` 的 `TagConnectionDynamic` 链接。`dataFormat`、`formatPattern` 和 `fieldLength` 分别默认为 `Decimal`、`s99999` 和 `10`。旧字段 `format: "decimal"` 使用默认格式，其他 `format` 值可作为旧式格式模式输入。 |
| `textField` | `text` 写入 `MultilingualText` 的 `Text` 组合，内容为 `zh-CN` 的 `<Text><body><p>…</p></body></Text>`。这就是 D2 在原生静态文本样本中确认的结构。 |
| `button` | `text` 写入 `TextOff`，`textOn` 默认沿用 `text`。`actions` 可按 `Press`、`Release`、`Click` 绑定，同一事件里的动作依声明顺序生成。 |
| `statusIndicator` | 使用矩形控件和必填的 `animation`。控件也可使用 `animations` 数组绑定动画，原生画面在一个 I/O 域上同时绑定两种动画。 |

`SetBit`、`ResetBit` 和 `InvertBit` 的 `tag` 必须引用 Bool 变量，生成名为 `Tag` 的
链接参数。`ActivateScreen` 的 `screen` 生成 `Screen name` 链接参数，可选
`objectNumber` 生成 `System.Int32` 类型的 `Object number`，默认 `0`。

| 动画 `type` | 字段及 XML |
| --- | --- |
| `visibility` | `tag`、`value`、可选 `endValue` 和 `visible`。生成 `VisibilityAnimation` 和 `VisibilityTag`。`RangeStart` 取 `value`，`RangeEnd` 默认与之相同。 |
| `appearance` | `tag` 和 `ranges`。每段用 `lower`、`upper`、RGB 数组 `color` 和可选 `foreColor`。生成 `RangeAppearanceAnimation`、`RangeTag` 及各段 `RangeValues` 的 `LowerLimit` 和 `UpperLimit`。 |
| `backgroundColor` | `tag`、`value` 和 `color`，以单值范围生成 `RangeAppearanceAnimation`。 |

布尔动画边界用 `false` 或 `true`，分别写为 `0` 和 `1`。整型变量使用有符号 32 位整数边界，
每个范围的上限须大于或等于下限。

## V16 样本覆盖

原生 XML 使用无命名空间的 `Document`、`Engineering version="V16"`、
`ExportSetting=WithDefaults` 和十六进制对象 ID。离线回归核对内部变量表以及画面、图层、
四个画面对象、文本、标签链接、事件和动画。I/O 域的只读模式和 PLC 集成连接沿用仓库内
V16 Scaffold 的导入结构。矩形状态指示、`ResetBit`、`InvertBit` 和其他事件组合由离线测试
覆盖。批次 3B 通过 `bridge_build_classic_hmi` 导入并编译变量表与画面，保存重开后回读两者并再次编译。新画面可省略 `number` 由 Portal 分配，构建工具覆写时沿用原画面编号。 [原生 V16 样本](fixtures/v16-hmi/README.md) [实测记录](V16_TEST_RESULT.md)
