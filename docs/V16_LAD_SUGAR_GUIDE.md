# V16 LAD 梯级文本指南

在网络中填写 `rungText`，再用 `expandLadBlockSugar(spec, options)` 展开为标准 LAD JSON。也可以把 `parseRungExpression(text, options)` 的返回值直接放进 `networks[].rung`。同一块可以混用 JSON 网络和文本网络，每个网络只能指定其中一种。

通过 `bridge_build_lad_block` 调用时，工具自动展开梯级文本。`callInterfaces` 是与 `spec` 同级的可选参数。生成的 SimaticML 在导入前按工具覆盖的 V16 XSD 和拓扑规则校验，预览与实际执行返回 `xmlValidation`。通过 `bridge_get_tool_guide` 查询 `bridge_build_lad_block` 可复制完整 JSON-RPC 示例。 [MCP 工具手册](V16_MCP_TOOL_GUIDE.md#bridge_build_lad_block)

```js
const spec = expandLadBlockSugar(program);
const xml = buildLadBlockXml(spec, { validateXml: true });
const result = validateLadSimaticMlXml(xml);
```

## 优先级和操作数

| 写法 | 展开规则 |
| --- | --- |
| `(A \| B)` | 括号先分组。并联位置生成 `O`，每条支路有独立的指令数组。 |
| `!Stop` | 生成 `Negated` 常闭触点。`!` 作用于单个操作数。 |
| `A & B` | 串联，左侧先执行。`&` 的优先级高于并联。 |
| `A \| B` | 并联，支路保持书写顺序。`A \| B & C` 表示 `A \| (B & C)`。 |
| `A -> Coil(Run)` | 整个左侧逻辑接至输出线圈。`->` 可省略左侧，直接从电源轨接线。 |
| `A -> SCoil(Alarm), RCoil(Run)` | 末端并联线圈。也可写成 `A -> [SCoil(Alarm), RCoil(Run)]`。 |
| `#Start` 或 `#Position.X` | 局部绑定。路径首段对应块接口成员。 |
| `Run` 或 `Machine.Run` | 全局绑定。直接写裸名称作为触点时，按 Bool 触点处理。 |
| `T#5s`、`TIME#1m_2s`、`LT#100ms` | 时间字面量。`LT` 和 `LTIME` 生成 `LTime`。 |
| `100`、`-10`、`3.5`、`1e-2` | 数值字面量。有数据引脚类型时沿用其类型。无类型提示时，整数按范围归入 `Int`、`DInt` 或 `LInt`，小数和科学计数法归入 `Real`。 |
| `true`、`false` | Bool 字面量。 |

指令名使用下表中的大小写。网络须以线圈或可执行的盒结束。输出、沿记忆及写回引脚需要符号。`#` 局部实例属于 FB 的 `Static`，裸实例名引用项目中的全局实例 DB。

以下是表格使用的绑定简写。右列的 `G`、`L`、`K` 和 `I` 分别替换为对应的 JSON 对象。比如 `G("Start")` 是 `{"scope":"global","path":["Start"]}`，`L("Start")` 是 `{"scope":"local","path":["Start"]}`。`K("Int",100)` 是 `{"scope":"literal","dataType":"Int","value":100}`，`I("Timer")` 是 `{"scope":"local","name":"Timer"}`。

## 指令对照

| `rungText` | 展开的 `rung` 数组 |
| --- | --- |
| `(Start \| MotorRun) & !Stop -> Coil(MotorRun)` | `[{op:"O", branches:[[{op:"Contact",operand:G("Start")}],[{op:"Contact",operand:G("MotorRun")}]]},{op:"Negated",operand:G("Stop")},{op:"Coil",operand:G("MotorRun")}]` |
| `Fault -> SCoil(Alarm), RCoil(Run)` | `[{op:"Contact",operand:G("Fault")},{op:"O",branches:[[{op:"SCoil",operand:G("Alarm")}],[{op:"RCoil",operand:G("Run")}]]}]` |
| `PBox(Btn, EdgeMem) -> Coil(Pulse)` | `[{op:"PBox",operand:G("Btn"),bit:G("EdgeMem")},{op:"Coil",operand:G("Pulse")}]`。下降沿使用 `NBox`。 |
| `Run & TON(#Timer, PT:=T#5s, ET=>Elapsed) -> Coil(Delayed)` | `[{op:"Contact",operand:G("Run")},{op:"TON",instance:I("Timer"),PT:K("Time","T#5s"),ET:G("Elapsed")},{op:"Coil",operand:G("Delayed")}]`。`TOF` 和 `TP` 使用相同参数。 |
| `Pulse & CTU(#Counter, R:=Reset, PV:=100, CV=>Count) -> Coil(Full)` | `[{op:"Contact",operand:G("Pulse")},{op:"CTU",instance:I("Counter"),R:G("Reset"),PV:K("Int",100),CV:G("Count")},{op:"Coil",operand:G("Full")}]`。 |
| `CTD(#Down, LD:=Load, PV:=10, valueType:=DInt)` | `[{op:"CTD",instance:I("Down"),LD:G("Load"),PV:K("DInt",10),valueType:"DInt"}]`。 |
| `CTUD(#Both, CD:=DownPulse, R:=Reset, LD:=Load, PV:=10)` | `[{op:"CTUD",instance:I("Both"),CD:G("DownPulse"),R:G("Reset"),LD:G("Load"),PV:K("Int",10)}]`。 |
| `Gt(Int, Actual, 100) -> Coil(High)` | `[{op:"Gt",dataType:"Int",in1:G("Actual"),in2:K("Int",100)},{op:"Coil",operand:G("High")}]`。`Eq`、`Ne`、`Ge`、`Lt`、`Le` 使用相同布局。 |
| `Move(Src => Dst, Mirror)` | `[{op:"Move",in:G("Src"),outputs:[G("Dst"),G("Mirror")]}]`。 |
| `Convert(Int, Real, Normalized => DisplayValue)` | `[{op:"Convert",srcType:"Int",destType:"Real",in:G("Normalized"),out:G("DisplayValue")}]`。 |
| `Add(Real, A, 2.5 => Sum)` | `[{op:"Add",dataType:"Real",inputs:[G("A"),K("Real",2.5)],out:G("Sum")}]`。`Mul` 同样支持多个输入，`Sub` 和 `Div` 使用两个输入。`Calc` 可用标准 JSON。 |
| `CallFC(Scale, Raw:Int:=InputValue, Result:Real=>DisplayValue)` | `[{op:"FC",name:"Scale",parameters:[{name:"Raw",section:"Input",dataType:"Int",value:G("InputValue")},{name:"Result",section:"Output",dataType:"Real",value:G("DisplayValue")}]}]`。 |
| `CallFB(Check, #CheckInstance, EN:=Running, Done:Bool=>Ok)` | `[{op:"Contact",operand:G("Running")},{op:"FB",name:"Check",instance:I("CheckInstance"),parameters:[{name:"Done",section:"Output",dataType:"Bool",value:G("Ok")}]}]`。 |

IEC 定时器必填 `PT`，可用 `Q=>` 和 `ET=>` 接出结果，`timeType:=LTime` 选择长时间类型。计数器的计数脉冲来自左侧。`CTU` 必填 `R`、`PV`，`CTD` 必填 `LD`、`PV`，`CTUD` 必填 `CD`、`R`、`LD`、`PV`。`valueType` 默认 `Int`。顺接下一指令时，定时器和单向计数器使用 `Q`，双向计数器使用 `QU`。`CV=>`、`Q=>` 或 `QU=>`、`QD=>` 可以另外映射输出。

块调用的形参类型可以显式写为 `Pin:Type:=Value` 或 `Pin:Type=>Destination`。也可以通过 `options.callInterfaces` 按被调用块名提供 `{name, section, dataType}` 数组，随后写 `Pin:=Value` 或 `Pin=>Destination`。调用中使用类型已知的字面量或直接局部变量也可提供类型。`InOut` 由调用接口目录声明并使用 `:=` 绑定可写符号。`Ret_Val=>` 对应 FC 返回值。`EN:=` 插入串联触点，`ENO=>` 映射使能输出。

## 完整 FC 示例

启动、停止、互锁、延时报警与报警确认。目标项目须提供 `MotorTimerDB` 和示例中的全局标签。

```json
{
  "blockType": "FC",
  "name": "MotorControl",
  "number": 21,
  "interface": {
    "Input": [
      {
        "name": "Start",
        "dataType": "Bool"
      },
      {
        "name": "Stop",
        "dataType": "Bool"
      },
      {
        "name": "Permit",
        "dataType": "Bool"
      },
      {
        "name": "Ack",
        "dataType": "Bool"
      }
    ],
    "Output": [
      {
        "name": "MotorCommand",
        "dataType": "Bool"
      }
    ]
  },
  "networks": [
    {
      "title": "启保停",
      "rungText": "(#Start | MotorRun) & !#Stop & #Permit -> Coil(MotorRun)"
    },
    {
      "title": "延时报警",
      "rungText": "MotorRun & !MotorFeedback & TON(MotorTimerDB, PT:=T#5s) -> SCoil(MotorAlarm)"
    },
    {
      "title": "报警确认",
      "rungText": "#Ack & !MotorRun -> RCoil(MotorAlarm)"
    },
    {
      "title": "输出映射",
      "rungText": "MotorRun & !MotorAlarm -> Coil(#MotorCommand)"
    }
  ]
}
```

## 完整 FB 示例

本地延时、多重背景 SCL FB 调用和输出映射。目标项目须有接口相符的 `CheckSpeed` FB 和 `MeasuredSpeed` 全局标签。

```json
{
  "blockType": "FB",
  "name": "DriveMonitor",
  "number": 22,
  "interface": {
    "Input": [
      {
        "name": "Running",
        "dataType": "Bool"
      }
    ],
    "Output": [
      {
        "name": "Alarm",
        "dataType": "Bool"
      },
      {
        "name": "DisplaySpeed",
        "dataType": "Int"
      }
    ],
    "Static": [
      {
        "name": "Warmup",
        "dataType": "TON_TIME"
      },
      {
        "name": "Check",
        "dataType": "\"CheckSpeed\"",
        "sections": [
          {
            "name": "Input",
            "members": [
              {
                "name": "Speed",
                "dataType": "Int"
              }
            ]
          },
          {
            "name": "Output",
            "members": [
              {
                "name": "High",
                "dataType": "Bool"
              }
            ]
          },
          {
            "name": "InOut",
            "members": []
          },
          {
            "name": "Static",
            "members": []
          }
        ]
      }
    ],
    "Temp": [
      {
        "name": "Ready",
        "dataType": "Bool"
      },
      {
        "name": "High",
        "dataType": "Bool"
      }
    ]
  },
  "networks": [
    {
      "title": "投运延时",
      "rungText": "#Running & TON(#Warmup, PT:=T#3s) -> Coil(#Ready)"
    },
    {
      "title": "封装的 SCL 判断",
      "rungText": "CallFB(CheckSpeed, #Check, EN:=#Ready, Speed:Int:=MeasuredSpeed, High:Bool=>#High)"
    },
    {
      "title": "输出报警",
      "rungText": "#Ready & #High -> Coil(#Alarm)"
    },
    {
      "title": "显示速度",
      "rungText": "Move(MeasuredSpeed => #DisplaySpeed)"
    }
  ]
}
```

## 诊断速查

| 诊断 | 检查和修正 |
| --- | --- |
| `Network N: Line L, column C` | 用网络号定位 `rungText`。行、列从 1 开始，列按 JavaScript UTF-16 字符单元计数。检查括号、分隔符和指定指令名。 |
| `Expected a writable symbol` | 为线圈、写回引脚或沿记忆改用 `#Local` 或 `GlobalTag`。 |
| `Missing IEC pin` 或 `Invalid TIME literal` | 补齐指定形参，定时值写作 `T#5s` 等带单位的常量。 |
| `Specify the datatype` | 给调用形参添加 `:Type`，或在 `callInterfaces` 中声明。 |
| `Undeclared local member` 或 `Expected` 类型错误 | 核对 `interface` 声明及引脚类型。局部实例要有兼容的 FB Static 声明。 |
| `Expected namespace` 或 `Expected ProgrammingLanguage LAD` | 核对文档及网络的 V16 命名空间、语言和生成配置。 |
| `Duplicate UId` 或 `must reference` | 检查报错网络的 UId 定义和 `Wire` 引用。每个网络单独分配编号。 |
| `Part Version` 或 `TemplateValue` | 检查指令名、版本和类型参数。若有自定义 `profile`，向构建器和独立校验器传同一配置。 |

本地校验器按仓库中的 V16 XSD 检查所支持的 LAD 结构。项目符号解析、目标 CPU 兼容性和最终编译结果由 TIA Portal 验证。
