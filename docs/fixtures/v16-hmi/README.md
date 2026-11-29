# V16 经典 HMI 黄金 XML

样本来自 TIA Portal V16 的 TP700 Comfort 样板副本 `Panel_1`（设备版本和 Openness 程序集均为 `16.0.0.0`）。通过 V16 Openness 的 `ExportOptions.WithDefaults` 导出。XML 根为无命名空间的 `Document`，版本由 `Engineering version="V16"` 标记。

- [Golden_HMI_Tags.xml](Golden_HMI_Tags.xml) 的 `GoldenPanelTags` 包含内部变量 `GoldenValue`（Int）和 `GoldenFlag`（Bool）。
- [Golden_HMI_Screen.xml](Golden_HMI_Screen.xml) 的 `GoldenPanel` 包含 `InOutput` I/O 域，`ProcessValue` 绑定 `GoldenValue`。静态文本 `TitleLabel` 使用 `zh-CN` 多语言富文本。
- `SetFlag` 按钮的 `Press` 事件调用 `SetBit`，通过 `Tag` 参数引用 `GoldenFlag`。 `Navigate` 按钮的 `Press` 事件调用 `ActivateScreen`，参数为引用样板中 `画面_1` 的 `Screen name` 和 `System.Int32` 类型的 `Object number`（0）。
- `Hmi.Dynamic.VisibilityAnimation` 在 `GoldenFlag=1` 时显示 I/O 域。`Hmi.Dynamic.RangeAppearanceAnimation` 绑定 `GoldenValue`，在 `RangeValues` 下记录 0–9 和 10–100 两个颜色状态。两种动画均属于控件的 `Animations` 组合。

在 [V16PanelTemplate.zip](../../../examples/V16PanelTemplate.zip) 的副本中，先导入变量表，再导入画面。工程语言需包含 `zh-CN`，画面 `画面_1` 用于解析导航引用。
