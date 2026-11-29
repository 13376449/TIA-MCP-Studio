# TIA Portal V16 MCP 工具使用手册

## 选型与调用约定

1. 常规控制完整使用 LAD。启保停、外围联锁、延时计数、简单条件输出、报警锁存复位和子块调用可以直接写成梯形图。有匹配结构选 `bridge_instantiate_lad_template`，既有块局部改动选 `bridge_patch_lad_block`，新拓扑选 `bridge_build_lad_block`。
2. 复杂状态机、密集运算、数组或配方遍历、字符串及报文处理用 `bridge_build_and_import_scl` 封装为 FB/FC，通过 LAD 调用。外围急停状态可以作为普通许可链输入，安全功能由工程的安全系统负责。
3. 重复操作通过 `bridge_session_start` 预热。切换工程前关闭会话。显式使用 `version: "16"`，路径是网关所在 Windows 主机可见的绝对路径。示例的 `C:\TIA` 路径按实际工程调整。独立 runner 需要目标工程可打开。
4. `dryRun: true` 对新构建工具返回离线预览，通用 Bridge 返回执行计划。未公开 DryRun 的工具示例直接调用其实际功能。工具响应的 `content[0].text` 是 JSON 文本，检查 `isError` 和内容中的 `ok`。执行写入前将网关切到获准的写模式。

### 工具索引

- [`bridge_session_start`](#bridge_session_start)
- [`bridge_session_status`](#bridge_session_status)
- [`bridge_session_close`](#bridge_session_close)
- [`bridge_build_and_import_scl`](#bridge_build_and_import_scl)
- [`bridge_build_lad_block`](#bridge_build_lad_block)
- [`bridge_instantiate_lad_template`](#bridge_instantiate_lad_template)
- [`bridge_patch_lad_block`](#bridge_patch_lad_block)
- [`bridge_build_classic_hmi`](#bridge_build_classic_hmi)
- [`bridge_import_hmi_tags`](#bridge_import_hmi_tags)
- [`bridge_import_hmi_screen`](#bridge_import_hmi_screen)
- [`bridge_compile_hmi`](#bridge_compile_hmi)
- [`bridge_get_tool_guide`](#bridge_get_tool_guide)
- [`bridge_scaffold_project`](#bridge_scaffold_project)
- [`preflight_scl`](#preflight_scl)
- [`preflight_source`](#preflight_source)
- [`gateway_status`](#gateway_status)
- [`bridge_probe_openness`](#bridge_probe_openness)
- [`bridge_list_projects`](#bridge_list_projects)
- [`bridge_open_project`](#bridge_open_project)
- [`bridge_create_project`](#bridge_create_project)
- [`bridge_save_project`](#bridge_save_project)
- [`bridge_archive_project`](#bridge_archive_project)
- [`bridge_get_project_tree`](#bridge_get_project_tree)
- [`bridge_export_block`](#bridge_export_block)
- [`bridge_import_block_xml`](#bridge_import_block_xml)
- [`bridge_import_scl`](#bridge_import_scl)
- [`bridge_export_tags`](#bridge_export_tags)
- [`bridge_import_tags`](#bridge_import_tags)
- [`bridge_export_udt`](#bridge_export_udt)
- [`bridge_import_udt`](#bridge_import_udt)
- [`bridge_list_hardware`](#bridge_list_hardware)
- [`bridge_compile_project`](#bridge_compile_project)
- [`bridge_set_profinet`](#bridge_set_profinet)
- [`bridge_export_hmi`](#bridge_export_hmi)
- [`bridge_get_cross_references`](#bridge_get_cross_references)
- [`bridge_delete_device`](#bridge_delete_device)
- [`bridge_delete_block`](#bridge_delete_block)
- [`bridge_delete_tag_table`](#bridge_delete_tag_table)
- [`bridge_delete_tag`](#bridge_delete_tag)
- [`bridge_delete_udt`](#bridge_delete_udt)
- [`tia_profinet_validate`](#tia_profinet_validate)
- [`tia_autosave_control`](#tia_autosave_control)

## bridge_session_start

### 定位与选型

启动 V16 无界面会话，适合需要连续导入、编译、导出和保存的操作。仅查状态用 bridge_session_status。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |

### JSON 请求

本工具以所列参数直接执行。请先满足相应门禁和前置条件。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_session_start",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16"
    }
  }
}
```

### 典型返回

返回 portalId 和已打开的 projectPath。

### 常见误用

session_start 会实际启动 Portal。目标工程被桌面实例或另一个会话占用时，先解除占用。

## bridge_session_status

### 定位与选型

查看常驻 worker、Portal 与当前工程。检查是否应复用会话或关闭后切换。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |

### JSON 请求

本工具以所列参数直接执行。该调用用于查询或离线校验。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_session_status",
    "arguments": {
      "version": "16"
    }
  }
}
```

### 典型返回

active、workerPid、portalId 和 projectPath。

### 常见误用

active 表示 Portal 已预热。projectPath 仍可能为空。

## bridge_session_close

### 定位与选型

释放当前网关的 V16 常驻会话和工程句柄。需要切换工程时先关闭。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |

### JSON 请求

本工具以所列参数直接执行。请先满足相应门禁和前置条件。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_session_close",
    "arguments": {
      "version": "16"
    }
  }
}
```

### 典型返回

返回会话状态，关闭后 active=false。

### 常见误用

如需保留当前修改，先调用 bridge_save_project。重复关闭可安全重试。

## bridge_build_and_import_scl

### 定位与选型

将复杂状态机、数组和配方循环、密集数学运算以及报文处理封装为 SCL FB/FC。简单控制直接用 LAD。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `false` | `true` | 是否保存工程，默认 false。编译工具要求编译成功。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | PLC 设备名或软件名，例如 PLC_1。工程仅有一台 PLC 时可省略。 |
| `sourcePath` | string | 二选一 | — | 见字段说明 | 网关主机可读的绝对源文件路径。与 content 二选一。 |
| `content` | string | 二选一 | — | `"FUNCTION \"GuideCalc\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\nEND_FUNCTION\r\n"` | 完整的 SCL 源码。通过 JSON 提交时使用正常的换行转义。与 sourcePath 二选一。 |
| `dryRun` | boolean | 可选 | `false` | `true` | true 只做离线预检，默认 false，实际生成并编译。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_and_import_scl",
    "arguments": {
      "version": "16",
      "content": "FUNCTION \"GuideCalc\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\nEND_FUNCTION\r\n",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_and_import_scl",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "content": "FUNCTION \"GuideCalc\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\nEND_FUNCTION\r\n",
      "dryRun": false,
      "save": true
    }
  }
}
```

### 典型返回

preflight、blocks、errors、warnings、messages、messageTree、parsedDiagnostics、saved。

### 常见误用

dryRun 默认 false。复杂代码应以完整 FB/FC 为单位。先检查预检和编译诊断，再交给 LAD 调用。

## bridge_build_lad_block

### 定位与选型

为常规延时、计数、条件输出、启保停、联锁或子块调用生成全新的 LAD。重复的受支持结构优先用模板，局部改动用 patch。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `false` | `true` | 是否保存工程，默认 false。编译工具要求编译成功。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | PLC 设备名或软件名，例如 PLC_1。工程仅有一台 PLC 时可省略。 |
| `spec` | object | 必填 | — | 见请求示例 | LAD 块定义，包含块类型、块名、块号、接口和网络。每个网络填写 JSON `rung` 或梯级 `rungText`。 |
| `callInterfaces` | object | 可选 | — | `{"LadBatch2Core":[{"name":"ValueIn","section":"Input","dataType":"Int"}]}` | 以被调块名称为键。每个形参填写 `name`、`section` 和 `dataType`，供 `CallFC`／`CallFB` 解析。也可在表达式中显式写 `Pin:Type`。 |
| `dryRun` | boolean | 可选 | `true` | `true` | 默认 true，仅离线校验和预览。false 实际修改工程。 |
| `compile` | boolean | 可选 | `true` | `true` | 默认 true。false 跳过编译，且不可同时传 save:true。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_lad_block",
    "arguments": {
      "version": "16",
      "spec": {
        "blockType": "FC",
        "name": "GuidePermissive",
        "number": 710,
        "interface": {
          "Input": [
            {
              "name": "Permit",
              "dataType": "Bool"
            }
          ],
          "Output": [
            {
              "name": "Ready",
              "dataType": "Bool"
            }
          ]
        },
        "networks": [
          {
            "rung": [
              {
                "op": "Contact",
                "operand": {
                  "scope": "local",
                  "path": [
                    "Permit"
                  ]
                }
              },
              {
                "op": "Coil",
                "operand": {
                  "scope": "local",
                  "path": [
                    "Ready"
                  ]
                }
              }
            ]
          }
        ]
      },
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_lad_block",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "spec": {
        "blockType": "FC",
        "name": "GuidePermissive",
        "number": 710,
        "interface": {
          "Input": [
            {
              "name": "Permit",
              "dataType": "Bool"
            }
          ],
          "Output": [
            {
              "name": "Ready",
              "dataType": "Bool"
            }
          ]
        },
        "networks": [
          {
            "rung": [
              {
                "op": "Contact",
                "operand": {
                  "scope": "local",
                  "path": [
                    "Permit"
                  ]
                }
              },
              {
                "op": "Coil",
                "operand": {
                  "scope": "local",
                  "path": [
                    "Ready"
                  ]
                }
              }
            ]
          }
        ]
      },
      "dryRun": false,
      "save": true
    }
  }
}
```

以下两条请求使用纯 `rungText`，覆盖启保停、自保持、联锁、TON、CTU、比较、Move 和 SCL FB 多重背景调用。真实执行前先用 `bridge_build_and_import_scl` 在目标 PLC 编译 `LadBatch2Core`。其输入 `ValueIn` 和输出 `ValueOut` 均为 `Int`。

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_lad_block",
    "arguments": {
      "version": "16",
      "callInterfaces": {
        "LadBatch2Core": [
          {
            "name": "ValueIn",
            "section": "Input",
            "dataType": "Int"
          },
          {
            "name": "ValueOut",
            "section": "Output",
            "dataType": "Int"
          }
        ]
      },
      "spec": {
        "blockType": "FB",
        "name": "LadBatch2Line",
        "number": 760,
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
              "name": "CountPulse",
              "dataType": "Bool"
            },
            {
              "name": "Reset",
              "dataType": "Bool"
            },
            {
              "name": "ValueRequest",
              "dataType": "Int"
            }
          ],
          "Output": [
            {
              "name": "Running",
              "dataType": "Bool"
            },
            {
              "name": "Timed",
              "dataType": "Bool"
            },
            {
              "name": "Full",
              "dataType": "Bool"
            },
            {
              "name": "Count",
              "dataType": "Int"
            },
            {
              "name": "Selected",
              "dataType": "Int"
            },
            {
              "name": "Computed",
              "dataType": "Int"
            }
          ],
          "Static": [
            {
              "name": "Delay",
              "dataType": "TON_TIME"
            },
            {
              "name": "Counter",
              "dataType": "CTU_INT"
            },
            {
              "name": "Core",
              "dataType": "\"LadBatch2Core\"",
              "sections": [
                {
                  "name": "Input",
                  "members": [
                    {
                      "name": "ValueIn",
                      "dataType": "Int"
                    }
                  ]
                },
                {
                  "name": "Output",
                  "members": [
                    {
                      "name": "ValueOut",
                      "dataType": "Int"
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
          ]
        },
        "networks": [
          {
            "title": "Run permissive and seal-in",
            "rungText": "(#Start | #Running) & !#Stop & #Permit -> Coil(#Running)"
          },
          {
            "title": "Run delay",
            "rungText": "#Running & TON(#Delay, PT:=T#500ms) -> Coil(#Timed)"
          },
          {
            "title": "Count permitted pulses",
            "rungText": "#CountPulse & #Timed & CTU(#Counter, R:=#Reset, PV:=5, CV=>#Count) -> Coil(#Full)"
          },
          {
            "title": "Compare count and move value",
            "rungText": "Gt(Int, #Count, 2) & #Timed & Move(#ValueRequest => #Selected)"
          },
          {
            "title": "Call SCL processing FB",
            "rungText": "CallFB(LadBatch2Core, #Core, EN:=#Timed, ValueIn:=#Selected, ValueOut=>#Computed)"
          }
        ]
      },
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_lad_block",
    "arguments": {
      "version": "16",
      "callInterfaces": {
        "LadBatch2Core": [
          {
            "name": "ValueIn",
            "section": "Input",
            "dataType": "Int"
          },
          {
            "name": "ValueOut",
            "section": "Output",
            "dataType": "Int"
          }
        ]
      },
      "spec": {
        "blockType": "FB",
        "name": "LadBatch2Line",
        "number": 760,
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
              "name": "CountPulse",
              "dataType": "Bool"
            },
            {
              "name": "Reset",
              "dataType": "Bool"
            },
            {
              "name": "ValueRequest",
              "dataType": "Int"
            }
          ],
          "Output": [
            {
              "name": "Running",
              "dataType": "Bool"
            },
            {
              "name": "Timed",
              "dataType": "Bool"
            },
            {
              "name": "Full",
              "dataType": "Bool"
            },
            {
              "name": "Count",
              "dataType": "Int"
            },
            {
              "name": "Selected",
              "dataType": "Int"
            },
            {
              "name": "Computed",
              "dataType": "Int"
            }
          ],
          "Static": [
            {
              "name": "Delay",
              "dataType": "TON_TIME"
            },
            {
              "name": "Counter",
              "dataType": "CTU_INT"
            },
            {
              "name": "Core",
              "dataType": "\"LadBatch2Core\"",
              "sections": [
                {
                  "name": "Input",
                  "members": [
                    {
                      "name": "ValueIn",
                      "dataType": "Int"
                    }
                  ]
                },
                {
                  "name": "Output",
                  "members": [
                    {
                      "name": "ValueOut",
                      "dataType": "Int"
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
          ]
        },
        "networks": [
          {
            "title": "Run permissive and seal-in",
            "rungText": "(#Start | #Running) & !#Stop & #Permit -> Coil(#Running)"
          },
          {
            "title": "Run delay",
            "rungText": "#Running & TON(#Delay, PT:=T#500ms) -> Coil(#Timed)"
          },
          {
            "title": "Count permitted pulses",
            "rungText": "#CountPulse & #Timed & CTU(#Counter, R:=#Reset, PV:=5, CV=>#Count) -> Coil(#Full)"
          },
          {
            "title": "Compare count and move value",
            "rungText": "Gt(Int, #Count, 2) & #Timed & Move(#ValueRequest => #Selected)"
          },
          {
            "title": "Call SCL processing FB",
            "rungText": "CallFB(LadBatch2Core, #Core, EN:=#Timed, ValueIn:=#Selected, ValueOut=>#Computed)"
          }
        ]
      },
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "dryRun": false,
      "save": true
    }
  }
}
```

### 典型返回

预览返回 `validation`、`blockName`、`xmlContent` 和 `xmlValidation`。实际执行也返回 `xmlValidation`，并保留 `imported`、`compiled`、`saved`、编译诊断及回滚状态。生成的 XML 先按工具覆盖的 V16 XSD 和拓扑规则离线校验。`xmlValidation.valid=false` 时停止导入，`errors` 含 XML 路径和错误信息。

### 常见误用

网络必须具有支持的谓词和执行终点。`#Name` 是在块接口声明的局部符号。普通名称引用工程中的全局符号。`!` 生成常闭触点，`&` 串联，`|` 并联，`-> Coil(...)` 指定线圈。数组中的网络可混用两种输入形式，每个网络填写其中一种。语法错误在 `validation.errors` 中返回从 1 开始的 `network`、`line`、`column`。`save: true` 需要 `compile: true`。 [梯级文本指南](V16_LAD_SUGAR_GUIDE.md)

## bridge_instantiate_lad_template

### 定位与选型

从 V16 原生梯形图构建常规控制块，可列出启保停、SCL 调用、报警锁存与单网络模板及参数。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `false` | `true` | 是否保存工程，默认 false。编译工具要求编译成功。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | PLC 设备名或软件名，例如 PLC_1。工程仅有一台 PLC 时可省略。 |
| `templateId` | string | 可选 | — | `"start_stop_interlock"` | 模板 ID，例如 start_stop_interlock。省略时可离线列举模板及参数。 |
| `parameters` | object | 可选 | — | 见请求示例 | 按模板清单中的槽位填写，成员名为 PLC 标识符，未填写的槽位保留原值。 |
| `dryRun` | boolean | 可选 | `true` | `true` | 默认 true，仅离线校验和预览。false 实际修改工程。 |
| `compile` | boolean | 可选 | `true` | `true` | 默认 true。false 跳过编译，且不可同时传 save:true。 |

模板枚举返回每项 `slots`、`example` 和适用场景。块参数可用 `blockName`、`blockNumber`、`title`、`comment`，以及模板声明的操作数槽位。SCL 调用模板可用 `valueType` 选择 Int、DInt 或 Real，SCL 实参和形参类型必须一致。`blockNumber` 为 1–65535。 [模板清单](fixtures/v16-lad/templates/manifest.json)

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_instantiate_lad_template",
    "arguments": {
      "version": "16"
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_instantiate_lad_template",
    "arguments": {
      "version": "16",
      "templateId": "start_stop_interlock",
      "parameters": {
        "blockName": "GuideLineRun",
        "blockNumber": 740,
        "start": "StartButton",
        "running": "RunCommand"
      },
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_instantiate_lad_template",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "templateId": "start_stop_interlock",
      "parameters": {
        "blockName": "GuideLineRun",
        "blockNumber": 740,
        "start": "StartButton",
        "running": "RunCommand"
      },
      "dryRun": false,
      "save": true
    }
  }
}
```

### 典型返回

无模板 ID 时返回 templates。预览返回模板 ID、块身份与 xmlContent。执行返回导入、编译、诊断和保存状态。

### 常见误用

模板槽位按 manifest 传入。重命名 callee 会同步改写多重背景类型，调用签名仍须符合模板。块名与块号应选用目标工程中预定的值。

## bridge_patch_lad_block

### 定位与选型

对既有 LAD 块按网络换操作数、改标题和注释或追加标准网络。大范围重写用新块或模板。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `false` | `true` | 是否保存工程，默认 false。编译工具要求编译成功。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | PLC 设备名或软件名，例如 PLC_1。工程仅有一台 PLC 时可省略。 |
| `dryRun` | boolean | 可选 | `true` | `true` | 默认 true，仅离线校验和预览。false 实际修改工程。 |
| `compile` | boolean | 可选 | `true` | `true` | 默认 true。false 跳过编译，且不可同时传 save:true。 |
| `blockName` | string | 真实执行必填 | — | `"InterlockNetwork"` | 实时修改必填，填写工程中的现有块名。离线时可省略。 |
| `xmlContent` | string | 离线必填 | — | 见请求示例 | 离线预览必填，填写完整 V16 原生导出 XML。实时修改时省略，由工具重新导出。 |
| `validateXml` | boolean | 可选 | `false` | `true` | 对修改后的 XML 执行生成器覆盖的 V16 XSD 和拓扑检查，并返回 `xmlValidation`。 |
| `operations` | array | 必填 | — | 见请求示例 | 依次执行的局部修改。每项包含 op 和该操作所需字段。 |

| 操作 | 字段和约束 |
| --- | --- |
| `replaceOperand` | `network` 从 1 开始，`scope` 为 local 或 global，`from` 和 `to` 接受名称或路径数组，`accessUid` 可限制到一个操作数。 |
| `setNetworkText` | `network` 加 `title` 或 `comment`，空字符串清空文本。 |
| `appendNetwork` | `templateId: "interlock_network"`，可传 `parameters`，含 request、permit、output、title、comment。复用同名同类型且同区段的接口成员，其余成员会补入。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_patch_lad_block",
    "arguments": {
      "version": "16",
      "dryRun": true,
      "xmlContent": "<?xml version=\"1.0\" encoding=\"utf-8\"?><Document><Engineering version=\"V16\" /><SW.Blocks.FB ID=\"0\"><AttributeList><AutoNumber>false</AutoNumber><HeaderAuthor /><HeaderFamily /><HeaderName /><HeaderVersion>0.1</HeaderVersion><Interface><Sections xmlns=\"http://www.siemens.com/automation/Openness/SW/Interface/v4\"><Section Name=\"Input\"><Member Name=\"Request\" Datatype=\"Bool\" Remanence=\"NonRetain\" Accessibility=\"Public\"><AttributeList><BooleanAttribute Name=\"ExternalAccessible\" SystemDefined=\"true\">true</BooleanAttribute><BooleanAttribute Name=\"ExternalVisible\" SystemDefined=\"true\">true</BooleanAttribute><BooleanAttribute Name=\"ExternalWritable\" SystemDefined=\"true\">true</BooleanAttribute></AttributeList></Member><Member Name=\"Permit\" Datatype=\"Bool\" Remanence=\"NonRetain\" Accessibility=\"Public\"><AttributeList><BooleanAttribute Name=\"ExternalAccessible\" SystemDefined=\"true\">true</BooleanAttribute><BooleanAttribute Name=\"ExternalVisible\" SystemDefined=\"true\">true</BooleanAttribute><BooleanAttribute Name=\"ExternalWritable\" SystemDefined=\"true\">true</BooleanAttribute></AttributeList></Member></Section><Section Name=\"Output\"><Member Name=\"Permitted\" Datatype=\"Bool\" Remanence=\"NonRetain\" Accessibility=\"Public\"><AttributeList><BooleanAttribute Name=\"ExternalAccessible\" SystemDefined=\"true\">true</BooleanAttribute><BooleanAttribute Name=\"ExternalVisible\" SystemDefined=\"true\">true</BooleanAttribute><BooleanAttribute Name=\"ExternalWritable\" SystemDefined=\"true\">true</BooleanAttribute></AttributeList></Member></Section><Section Name=\"InOut\" /><Section Name=\"Static\" /><Section Name=\"Temp\" /><Section Name=\"Constant\" /></Sections></Interface><IsIECCheckEnabled>false</IsIECCheckEnabled><IsRetainMemResEnabled>false</IsRetainMemResEnabled><MemoryLayout>Optimized</MemoryLayout><MemoryReserve>100</MemoryReserve><Name>InterlockNetwork</Name><Number>743</Number><ProgrammingLanguage>LAD</ProgrammingLanguage><SetENOAutomatically>false</SetENOAutomatically><UDABlockProperties /><UDAEnableTagReadback>false</UDAEnableTagReadback></AttributeList><ObjectList><MultilingualText ID=\"1\" CompositionName=\"Comment\"><ObjectList><MultilingualTextItem ID=\"2\" CompositionName=\"Items\"><AttributeList><Culture>zh-CN</Culture><Text /></AttributeList></MultilingualTextItem></ObjectList></MultilingualText><SW.Blocks.CompileUnit ID=\"3\" CompositionName=\"CompileUnits\"><AttributeList><NetworkSource><FlgNet xmlns=\"http://www.siemens.com/automation/Openness/SW/NetworkSource/FlgNet/v4\"><Parts><Access Scope=\"LocalVariable\" UId=\"21\"><Symbol><Component Name=\"Request\" /></Symbol></Access><Access Scope=\"LocalVariable\" UId=\"22\"><Symbol><Component Name=\"Permit\" /></Symbol></Access><Access Scope=\"LocalVariable\" UId=\"23\"><Symbol><Component Name=\"Permitted\" /></Symbol></Access><Part Name=\"Contact\" UId=\"24\" /><Part Name=\"Contact\" UId=\"25\" /><Part Name=\"Coil\" UId=\"26\" /></Parts><Wires><Wire UId=\"27\"><Powerrail /><NameCon UId=\"24\" Name=\"in\" /></Wire><Wire UId=\"28\"><IdentCon UId=\"21\" /><NameCon UId=\"24\" Name=\"operand\" /></Wire><Wire UId=\"29\"><IdentCon UId=\"22\" /><NameCon UId=\"25\" Name=\"operand\" /></Wire><Wire UId=\"30\"><NameCon UId=\"24\" Name=\"out\" /><NameCon UId=\"25\" Name=\"in\" /></Wire><Wire UId=\"31\"><IdentCon UId=\"23\" /><NameCon UId=\"26\" Name=\"operand\" /></Wire><Wire UId=\"32\"><NameCon UId=\"25\" Name=\"out\" /><NameCon UId=\"26\" Name=\"in\" /></Wire></Wires></FlgNet></NetworkSource><ProgrammingLanguage>LAD</ProgrammingLanguage></AttributeList><ObjectList><MultilingualText ID=\"4\" CompositionName=\"Comment\"><ObjectList><MultilingualTextItem ID=\"5\" CompositionName=\"Items\"><AttributeList><Culture>zh-CN</Culture><Text /></AttributeList></MultilingualTextItem></ObjectList></MultilingualText><MultilingualText ID=\"6\" CompositionName=\"Title\"><ObjectList><MultilingualTextItem ID=\"7\" CompositionName=\"Items\"><AttributeList><Culture>zh-CN</Culture><Text>Filter the request</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText></ObjectList></SW.Blocks.CompileUnit><MultilingualText ID=\"8\" CompositionName=\"Title\"><ObjectList><MultilingualTextItem ID=\"9\" CompositionName=\"Items\"><AttributeList><Culture>zh-CN</Culture><Text>InterlockNetwork</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText></ObjectList></SW.Blocks.FB></Document>",
      "operations": [
        {
          "op": "setNetworkText",
          "network": 1,
          "title": "Auxiliary interlock"
        }
      ]
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_patch_lad_block",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "blockName": "InterlockNetwork",
      "operations": [
        {
          "op": "setNetworkText",
          "network": 1,
          "title": "Auxiliary interlock"
        },
        {
          "op": "replaceOperand",
          "network": 1,
          "scope": "local",
          "from": "Request",
          "to": "Permit"
        },
        {
          "op": "appendNetwork",
          "templateId": "interlock_network",
          "parameters": {
            "request": "Request",
            "permit": "AuxPermit",
            "output": "AuxAllowed"
          }
        }
      ],
      "dryRun": false,
      "save": true
    }
  }
}
```

### 典型返回

预览返回块身份、interface、networks、changes、analysis 和 xmlContent。真实执行还返回 compiled、saved、parsedDiagnostics 以及失败时的回滚结果。

### 常见误用

真实执行重新导出工程中当前已编译的块，须省略 xmlContent。网络号从 1 开始。局部操作数要求已有同类型标量，追加网络使用兼容的接口区段。

## bridge_build_classic_hmi

### 定位与选型

一次生成经典 WinCC 变量表与画面。已准备两份原生 XML 时可使用独立导入/编译工具。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `false` | `true` | 是否保存工程，默认 false。编译工具要求编译成功。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `hmiName` | string | 可选 | — | `"Panel_1"` | 经典 HMI 设备名或软件名，例如 Panel_1。工程仅有一个经典 HMI 时可省略。 |
| `spec` | object | 必填 | — | 见请求示例 | 含 tagTable 和 screen 的经典 HMI JSON DSL。 |
| `dryRun` | boolean | 可选 | `true` | `true` | 默认 true，仅离线校验和预览。false 实际修改工程。 |
| `compile` | boolean | 可选 | `true` | `true` | 默认 true。false 跳过编译，且不可同时传 save:true。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_classic_hmi",
    "arguments": {
      "version": "16",
      "spec": {
        "tagTable": {
          "kind": "tagTable",
          "name": "GuideTags",
          "tags": [
            {
              "name": "Enable",
              "dataType": "Bool"
            }
          ]
        },
        "screen": {
          "kind": "screen",
          "name": "GuideOverview",
          "width": 800,
          "height": 480,
          "controls": [
            {
              "name": "Value",
              "type": "ioField",
              "mode": "input_output",
              "tag": "Enable",
              "left": 20,
              "top": 20,
              "width": 100,
              "height": 40
            }
          ]
        }
      },
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_build_classic_hmi",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "hmiName": "Panel_1",
      "spec": {
        "tagTable": {
          "kind": "tagTable",
          "name": "GuideTags",
          "tags": [
            {
              "name": "Enable",
              "dataType": "Bool"
            }
          ]
        },
        "screen": {
          "kind": "screen",
          "name": "GuideOverview",
          "width": 800,
          "height": 480,
          "controls": [
            {
              "name": "Value",
              "type": "ioField",
              "mode": "input_output",
              "tag": "Enable",
              "left": 20,
              "top": 20,
              "width": 100,
              "height": 40
            }
          ]
        }
      },
      "dryRun": false,
      "save": true
    }
  }
}
```

### 典型返回

预览返回 validation、tagTableXml、screenXml。执行返回导入对象列表、编译状态、parsedDiagnostics 和 saved。

### 常见误用

指定画面编号时须唯一。省略画面标记引用时采用本次变量表。该工具用于经典 WinCC 面板。

## bridge_import_hmi_tags

### 定位与选型

向已有经典面板导入原生变量表 XML。还要一起生成画面时使用 bridge_build_classic_hmi。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `true` | `false` | 默认导入成功后保存。false 仅更新当前工程会话。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `hmiName` | string | 可选 | — | `"Panel_1"` | 经典 HMI 设备名或软件名，例如 Panel_1。工程仅有一个经典 HMI 时可省略。 |
| `sourcePath` | string | 二选一 | — | `"C:\\TIA\\Imports\\Tags.xml"` | 网关主机可读的绝对源文件路径。与 content 二选一。 |
| `content` | string | 二选一 | — | 见字段说明 | 完整的 V16 经典 HMI 原生 SimaticML XML。与 sourcePath 二选一。 |

### JSON 请求

本工具以所列参数直接执行。请先满足相应门禁和前置条件。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_hmi_tags",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "hmiName": "Panel_1",
      "sourcePath": "C:\\TIA\\Imports\\Tags.xml",
      "save": false
    }
  }
}
```

### 典型返回

name、deviceName、imported 和 saved。

### 常见误用

工具直接调用导入。输入 XML 已由原生导出或构建预览生成。save 默认 true。

## bridge_import_hmi_screen

### 定位与选型

向已有经典面板导入原生画面 XML。需预览画面和变量表时使用 bridge_build_classic_hmi。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `true` | `false` | 默认导入成功后保存。false 仅更新当前工程会话。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `hmiName` | string | 可选 | — | `"Panel_1"` | 经典 HMI 设备名或软件名，例如 Panel_1。工程仅有一个经典 HMI 时可省略。 |
| `sourcePath` | string | 二选一 | — | `"C:\\TIA\\Imports\\Screen.xml"` | 网关主机可读的绝对源文件路径。与 content 二选一。 |
| `content` | string | 二选一 | — | 见字段说明 | 完整的 V16 经典 HMI 原生 SimaticML XML。与 sourcePath 二选一。 |

### JSON 请求

本工具以所列参数直接执行。请先满足相应门禁和前置条件。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_hmi_screen",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "hmiName": "Panel_1",
      "sourcePath": "C:\\TIA\\Imports\\Screen.xml",
      "save": false
    }
  }
}
```

### 典型返回

name、deviceName、imported 和 saved。

### 常见误用

先确保画面引用的变量、目标画面和编号在工程中有效。save:false 的修改须在同一个会话中保存。

## bridge_compile_hmi

### 定位与选型

单独编译经典 HMI，供两次独立导入后检查或保存。不处理 PLC 编译。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。已打开目标工程的常驻会话可省略。切换工程前先关闭会话。 |
| `save` | boolean | 可选 | `false` | `true` | 是否保存工程，默认 false。编译工具要求编译成功。 |
| `useSession` | boolean | 可选 | `true` | `true` | 默认复用已打开的 V16 会话。false 使用单次 runner，须给出 projectPath。 |
| `timeoutMs` | integer | 可选 | `120000` | `120000` | 单次 Openness 请求超时毫秒数，默认 120000。 |
| `hmiName` | string | 可选 | — | `"Panel_1"` | 经典 HMI 设备名或软件名，例如 Panel_1。工程仅有一个经典 HMI 时可省略。 |

### JSON 请求

本工具以所列参数直接执行。请先满足相应门禁和前置条件。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_compile_hmi",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "hmiName": "Panel_1",
      "save": true
    }
  }
}
```

### 典型返回

errors、warnings、state、messages、messageTree、parsedDiagnostics、saved。

### 常见误用

编译获取工程写锁。save:true 只有在编译成功后生效。

## bridge_get_tool_guide

### 定位与选型

从网关读取 V16 工具选型、参数与完整 JSON 请求。省略工具名时返回索引。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | 枚举 | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16，建议显式填写字符串 "16"。 |
| `toolName` | string | 可选 | — | `"bridge_patch_lad_block"` | 填写完整 MCP 工具名。省略时返回选型和工具索引。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_get_tool_guide",
    "arguments": {
      "version": "16"
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_get_tool_guide",
    "arguments": {
      "version": "16",
      "toolName": "bridge_patch_lad_block"
    }
  }
}
```

### 典型返回

索引返回 decisionTree 和 tools。单条返回 toolName、markdown 和 requests。

### 常见误用

填写工具实际 MCP 名称，包含 bridge_ 前缀。

## bridge_scaffold_project

### 定位与选型

从已接线的 V16 样板生成一个新的 PLC 与经典 HMI 联合工程。已有工程的单块修改用构建或导入工具。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | `"16"` | `"16"` | 目标 TIA Portal V16。填写字符串 "16"。 |
| `dryRun` | boolean | 可选 | `true` | `true` | 默认 true，校验后返回输出路径。false 复制样板、生成、编译、保存和重开。 |
| `spec` | object | 必填 | — | 见请求示例 | 工程名、绝对输出目录、绝对 .ap16 样板路径、PLC 源码与标签以及经典 HMI 画面定义。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_scaffold_project",
    "arguments": {
      "version": "16",
      "dryRun": true,
      "spec": {
        "projectName": "V16PanelDemo",
        "directoryPath": "C:\\TIA\\Generated",
        "templateProjectPath": "C:\\TIA\\Templates\\V16PanelTemplate\\V16PanelTemplate.ap16",
        "plc": {
          "name": "PLC_1",
          "typeIdentifier": "OrderNumber:6ES7 212-1AE40-0XB0/V4.4",
          "sources": [
            {
              "name": "Demo",
              "blocks": [
                "Demo"
              ],
              "content": "FUNCTION \"Demo\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\n    \"DemoValue\" := 42;\r\nEND_FUNCTION\r\n"
            }
          ],
          "tags": [
            {
              "name": "DemoValue",
              "dataType": "Int",
              "address": "%MW10"
            }
          ]
        },
        "hmi": {
          "name": "Panel_1",
          "typeIdentifier": "OrderNumber:6AV2 124-0GC01-0AX0/16.0.0.0",
          "connectionName": "PLC_Link",
          "tags": [
            {
              "name": "ReadValue",
              "plcTag": "DemoValue"
            }
          ],
          "screens": [
            {
              "name": "Overview",
              "fields": [
                {
                  "name": "ValueField",
                  "tag": "ReadValue",
                  "left": 30,
                  "top": 40
                }
              ]
            }
          ]
        }
      }
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_scaffold_project",
    "arguments": {
      "version": "16",
      "dryRun": false,
      "spec": {
        "projectName": "V16PanelDemo",
        "directoryPath": "C:\\TIA\\Generated",
        "templateProjectPath": "C:\\TIA\\Templates\\V16PanelTemplate\\V16PanelTemplate.ap16",
        "plc": {
          "name": "PLC_1",
          "typeIdentifier": "OrderNumber:6ES7 212-1AE40-0XB0/V4.4",
          "sources": [
            {
              "name": "Demo",
              "blocks": [
                "Demo"
              ],
              "content": "FUNCTION \"Demo\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\n    \"DemoValue\" := 42;\r\nEND_FUNCTION\r\n"
            }
          ],
          "tags": [
            {
              "name": "DemoValue",
              "dataType": "Int",
              "address": "%MW10"
            }
          ]
        },
        "hmi": {
          "name": "Panel_1",
          "typeIdentifier": "OrderNumber:6AV2 124-0GC01-0AX0/16.0.0.0",
          "connectionName": "PLC_Link",
          "tags": [
            {
              "name": "ReadValue",
              "plcTag": "DemoValue"
            }
          ],
          "screens": [
            {
              "name": "Overview",
              "fields": [
                {
                  "name": "ValueField",
                  "tag": "ReadValue",
                  "left": 30,
                  "top": 40
                }
              ]
            }
          ]
        }
      }
    }
  }
}
```

### 典型返回

预览返回 projectPath。真实执行返回工程路径、PLC/HMI 编译、分步状态和重开验证。

### 常见误用

先解压交付样板到网关主机。样板的 CPU、面板和 PLC_Link 应与 spec 一致，输出目录须可写。

## preflight_scl

### 定位与选型

检查 SCL 编码、块结构和常见语法问题。要取得真实编译结论用 bridge_build_and_import_scl。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `content` | string | 可选 | — | `"FUNCTION \"GuideCalc\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\nEND_FUNCTION\r\n"` | 完整内联源码或 XML 字符串。导入时可代替 sourcePath。 |
| `filePath` | string | 可选 | — | `"C:\\TIA\\Imports\\Demo.scl"` | 可读文件的绝对路径，用于预检读取或帮助识别格式。 |
| `hasBom` | boolean | 可选 | — | `true` | 可选 UTF-8 BOM 提示。省略时根据文件内容检查。 |

### JSON 请求

本工具以所列参数直接执行。该调用用于查询或离线校验。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "preflight_scl",
    "arguments": {
      "content": "FUNCTION \"GuideCalc\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\nEND_FUNCTION\r\n",
      "hasBom": true
    }
  }
}
```

### 典型返回

ok、预检问题、警告和编码检查结果。

### 常见误用

内联文本的 hasBom 说明源文本的编码状态。将源文件交给 TIA 时实际保存为 UTF-8 BOM。

## preflight_source

### 定位与选型

统一检查 SCL、SimaticML XML、S7DCL。已知只用 SCL 时也可直接调用 preflight_scl。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `content` | string | 可选 | — | `"FUNCTION \"GuideCalc\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\nEND_FUNCTION\r\n"` | 完整内联源码或 XML 字符串。导入时可代替 sourcePath。 |
| `format` | string | 可选 | `"scl"` | `"scl"` | 源码预检格式，默认 scl。auto 按文本及文件名判断。 |
| `filePath` | string | 可选 | — | `"C:\\TIA\\Imports\\Demo.scl"` | 可读文件的绝对路径，用于预检读取或帮助识别格式。 |
| `hasBom` | boolean | 可选 | — | `true` | 可选 UTF-8 BOM 提示。省略时根据文件内容检查。 |
| `autoFix` | boolean | 可选 | `false` | `false` | 为支持的格式提供修复后的文本。默认 false，预检不会修改磁盘文件。 |

### JSON 请求

本工具以所列参数直接执行。该调用用于查询或离线校验。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "preflight_source",
    "arguments": {
      "content": "FUNCTION \"GuideCalc\" : Void\r\nVERSION : 0.1\r\nBEGIN\r\nEND_FUNCTION\r\n",
      "format": "scl",
      "hasBom": true,
      "autoFix": false
    }
  }
}
```

### 典型返回

预检状态、识别格式、问题和可选修复文本。

### 常见误用

format 默认 scl。按源文本类型指定 xml、s7dcl 或 auto。

## gateway_status

### 定位与选型

查询网关安全模式、写锁、Worker 与运行统计。V16 Portal 会话用 bridge_session_status。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| — | — | 无参数 | — | `{}` | 使用空对象。 |

### JSON 请求

本工具以所列参数直接执行。该调用用于查询或离线校验。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "gateway_status",
    "arguments": {}
  }
}
```

### 典型返回

网关 config、worker、statistics 和写锁等状态。

### 常见误用

调用没有工程副作用。

## bridge_probe_openness

### 定位与选型

检查 V16 Openness 安装和程序集可用性。检查工程内容使用 bridge_get_project_tree。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_probe_openness",
    "arguments": {
      "version": "16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_probe_openness",
    "arguments": {
      "version": "16"
    }
  }
}
```

### 典型返回

ok、version 和 Openness 路径或错误。

### 常见误用

目标版本须与工程一致。

## bridge_list_projects

### 定位与选型

列出当前版本可发现的 Portal 工程。新建工程使用 bridge_create_project。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_list_projects",
    "arguments": {
      "version": "16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_list_projects",
    "arguments": {
      "version": "16"
    }
  }
}
```

### 典型返回

已运行 Portal 实例及工程信息。

### 常见误用

这是一次发现操作。常驻会话的归属与路径可直接通过 bridge_session_status 查询。

## bridge_open_project

### 定位与选型

打开指定既有工程。会话可由 bridge_session_start 一并启动。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_open_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_open_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16"
    }
  }
}
```

### 典型返回

projectName 和工程路径。

### 常见误用

路径用已有 .ap16。若已经打开另一个工程，先关闭该常驻会话。

## bridge_create_project

### 定位与选型

新建空工程。需要从预配置 PLC/HMI 样板生成时使用 bridge_scaffold_project。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 必填 | — | `"C:\\TIA\\NewDemo\\NewDemo.ap16"` | 创建用的绝对 .ap16 路径，也决定工程名称。目标工程应尚未存在。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `true` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_create_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\NewDemo\\NewDemo.ap16",
      "headless": true,
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_create_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\NewDemo\\NewDemo.ap16",
      "headless": true
    }
  }
}
```

### 典型返回

创建后的工程名、路径和 saved。

### 常见误用

路径决定工程名称和位置。建议在空的目标上执行。

## bridge_save_project

### 定位与选型

保存当前工程的未落盘修改。需要可移动的完整归档用 bridge_archive_project。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_save_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_save_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16"
    }
  }
}
```

### 典型返回

ok、projectName 和保存消息。

### 常见误用

先检查编译状态。若原生增量回滚失败并禁止当前会话保存，关闭会话后重新打开已保存工程。

## bridge_archive_project

### 定位与选型

先保存工程再生成压缩 .zap16 归档。只保存用 bridge_save_project。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `outputPath` | string | 可选 | — | `"C:\\TIA\\Backups\\Demo.zap16"` | 网关主机上的绝对输出文件路径，例如 XML 或 .zap16。省略时由 runner 选择。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_archive_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "outputPath": "C:\\TIA\\Backups\\Demo.zap16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_archive_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "outputPath": "C:\\TIA\\Backups\\Demo.zap16"
    }
  }
}
```

### 典型返回

archivePath、mode 和 projectName。

### 常见误用

输出文件建议放在工程目录之外，不要将 zip 改扩展名充当 .zap16。

## bridge_get_project_tree

### 定位与选型

读取工程里的设备、PLC 和 HMI 结构。需读实际 LAD XML 使用 bridge_export_block。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_get_project_tree",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_get_project_tree",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16"
    }
  }
}
```

### 典型返回

项目结构、设备、块、标签表和 HMI 摘要。

### 常见误用

先确认目标项目与 V16 会话一致。

## bridge_export_block

### 定位与选型

导出现有程序块的原生 SimaticML。可供 LAD 增量离线预览。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `blockName` | string | 必填 | — | `"Main"` | 程序块的工程名称。大小写不影响 V16 现有块查找。 |
| `outputPath` | string | 可选 | — | `"C:\\TIA\\Exports\\Main.xml"` | 网关主机上的绝对输出文件路径，例如 XML 或 .zap16。省略时由 runner 选择。 |
| `autoCompile` | boolean | 可选 | `true` | `false` | 遇到不一致的程序块时先尝试编译再导出。默认 true。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_block",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "blockName": "Main",
      "autoCompile": false,
      "outputPath": "C:\\TIA\\Exports\\Main.xml",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_block",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "blockName": "Main",
      "autoCompile": false,
      "outputPath": "C:\\TIA\\Exports\\Main.xml"
    }
  }
}
```

### 典型返回

blockName、blockType、language、filePath、xmlContent、truncated、analysis。

### 常见误用

响应 XML 可能截断，此时读取 filePath 的完整文件。读取一致的现场块时可传 autoCompile:false。

## bridge_import_block_xml

### 定位与选型

直接 Override 导入已有的整块 SimaticML。需编译和回滚的 LAD 增量修改用专用工具。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `sourcePath` | string | 二选一 | — | `"C:\\TIA\\Imports\\Main.xml"` | 网关主机可读的绝对源文件路径，与 content 二选一。 |
| `content` | string | 二选一 | — | `"FUNCTION \"Demo\" : Void\nBEGIN\nEND_FUNCTION"` | 完整内联源码或 XML 字符串。导入时可代替 sourcePath。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_block_xml",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\Main.xml",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_block_xml",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\Main.xml"
    }
  }
}
```

### 典型返回

sourcePath、projectName、message。

### 常见误用

原生 XML 与目标 TIA 版本一致。同名块可能被覆盖。

## bridge_import_scl

### 定位与选型

从已有 SCL 源生成 PLC 程序块。V16 建议用闭环工具获得完整编译诊断。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `sourcePath` | string | 二选一 | — | `"C:\\TIA\\Imports\\GuideCalc.scl"` | 网关主机可读的绝对源文件路径，与 content 二选一。 |
| `content` | string | 二选一 | — | `"FUNCTION \"Demo\" : Void\nBEGIN\nEND_FUNCTION"` | 完整内联源码或 XML 字符串。导入时可代替 sourcePath。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_scl",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\GuideCalc.scl",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_scl",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\GuideCalc.scl"
    }
  }
}
```

### 典型返回

sourceName、generated 和 projectName。

### 常见误用

SCL 文件使用 UTF-8 BOM，上传同名外部源码会替换现有项。

## bridge_export_tags

### 定位与选型

读取 PLC 变量表及标签元数据。筛选一个变量表使用 targetName。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `targetName` | string | 可选 | — | `"DemoTable"` | 工程里的精确对象名。删除标签时支持 TableName::TagName。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_tags",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "DemoTable",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_tags",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "DemoTable"
    }
  }
}
```

### 典型返回

plcName、tagTables 及表内标签。

### 常见误用

这里返回变量表 JSON 清单。将已有变量表 XML 导入工程使用 bridge_import_tags。

## bridge_import_tags

### 定位与选型

导入原生 PLC 变量表 XML。经典 HMI 的变量表使用 bridge_import_hmi_tags。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `sourcePath` | string | 二选一 | — | `"C:\\TIA\\Imports\\PlcTags.xml"` | 网关主机可读的绝对源文件路径，与 content 二选一。 |
| `content` | string | 二选一 | — | `"FUNCTION \"Demo\" : Void\nBEGIN\nEND_FUNCTION"` | 完整内联源码或 XML 字符串。导入时可代替 sourcePath。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_tags",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\PlcTags.xml",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_tags",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\PlcTags.xml"
    }
  }
}
```

### 典型返回

sourcePath 和 projectName。

### 常见误用

使用 PLC 变量表导出格式和对应版本。

## bridge_export_udt

### 定位与选型

列出 PLC 用户定义类型。导入原生类型文件使用 bridge_import_udt。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_udt",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_udt",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1"
    }
  }
}
```

### 典型返回

plcName 和 udts。

### 常见误用

返回类型清单，导入需要完整原生 UDT XML。

## bridge_import_udt

### 定位与选型

Override 导入 PLC 用户定义类型 XML。变量表文件用 bridge_import_tags。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `sourcePath` | string | 二选一 | — | `"C:\\TIA\\Imports\\MotorType.xml"` | 网关主机可读的绝对源文件路径，与 content 二选一。 |
| `content` | string | 二选一 | — | `"FUNCTION \"Demo\" : Void\nBEGIN\nEND_FUNCTION"` | 完整内联源码或 XML 字符串。导入时可代替 sourcePath。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_udt",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\MotorType.xml",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_import_udt",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "sourcePath": "C:\\TIA\\Imports\\MotorType.xml"
    }
  }
}
```

### 典型返回

sourcePath、projectName 和导入状态。

### 常见误用

引用 UDT 的 PLC 块应在导入后编译检查。

## bridge_list_hardware

### 定位与选型

查询项目设备和模块，适合先确认目标设备名。详细工程对象使用 bridge_get_project_tree。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_list_hardware",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_list_hardware",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16"
    }
  }
}
```

### 典型返回

hardware、设备类型标识和模块分类。

### 常见误用

用项目树里返回的真实设备名定位修改对象。

## bridge_compile_project

### 定位与选型

编译选中的 PLC 软件。经典 HMI 使用 bridge_compile_hmi。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_compile_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_compile_project",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1"
    }
  }
}
```

### 典型返回

state、errors、warnings、messages。

### 常见误用

返回的是工程离线编译诊断。调用后需要持久化时再保存。

## bridge_set_profinet

### 定位与选型

修改工程中的指定 PROFINET 节点。先用 tia_profinet_validate 校验规划。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `deviceName` | string | 必填 | — | `"PLC_1"` | 工程中的设备名称。PROFINET 更新时以此定位设备。 |
| `ipAddress` | string | 可选 | — | `"192.168.10.20"` | 工程 PROFINET 节点的 IPv4 地址。至少填写 ipAddress 或 subnetMask。 |
| `subnetMask` | string | 可选 | — | `"255.255.255.0"` | IPv4 点分十进制子网掩码。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_set_profinet",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "deviceName": "PLC_1",
      "ipAddress": "192.168.10.20",
      "subnetMask": "255.255.255.0",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_set_profinet",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "deviceName": "PLC_1",
      "ipAddress": "192.168.10.20",
      "subnetMask": "255.255.255.0"
    }
  }
}
```

### 典型返回

deviceName、ipAddress、subnetMask 和修改状态。

### 常见误用

MCP 标准动作按设备逐次调用。deviceName 为工程设备名。

## bridge_export_hmi

### 定位与选型

读取经典 HMI 软件、变量表名与画面清单。生成 XML 预览使用 bridge_build_classic_hmi。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_hmi",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_export_hmi",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16"
    }
  }
}
```

### 典型返回

hmis，每项包含 devices/software 名称、screens 和 tagTables。

### 常见误用

返回 HMI 清单，适合在重开工程后核对画面和变量表。

## bridge_get_cross_references

### 定位与选型

查询 PLC 程序块的交叉引用，可在改名或删除前检查调用关系。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `blockName` | string | 可选 | — | `"Main"` | 程序块的工程名称。大小写不影响 V16 现有块查找。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_get_cross_references",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "blockName": "Main",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_get_cross_references",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "blockName": "Main"
    }
  }
}
```

### 典型返回

plcName、blockName 和交叉引用条目。

### 常见误用

优先传工程中实际存在的 blockName。可受 Portal 提供的交叉引用能力限制。

## bridge_delete_device

### 定位与选型

从工程删除整个设备。删除单个 PLC 块用 bridge_delete_block。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `deviceName` | string | 必填 | — | `"SparePanel"` | 工程中的设备名称。PROFINET 更新时以此定位设备。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_device",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "deviceName": "SparePanel",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_device",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "deviceName": "SparePanel"
    }
  }
}
```

### 典型返回

deviceName、projectName 和删除状态。

### 常见误用

高危动作，需按网关返回的审批流程执行。先核对设备名。

## bridge_delete_block

### 定位与选型

删除 PLC 块。仅修改其局部 LAD 网络时用 bridge_patch_lad_block。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `blockName` | string | 必填 | — | `"UnusedBlock"` | 程序块的工程名称。大小写不影响 V16 现有块查找。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_block",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "blockName": "UnusedBlock",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_block",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "blockName": "UnusedBlock"
    }
  }
}
```

### 典型返回

plcName、blockName 和删除状态。

### 常见误用

高危动作，先检查交叉引用及审批状态。

## bridge_delete_tag_table

### 定位与选型

删除整个 PLC 变量表。仅移除一项用 bridge_delete_tag。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `targetName` | string | 必填 | — | `"UnusedTable"` | 工程里的精确对象名。删除标签时支持 TableName::TagName。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_tag_table",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "UnusedTable",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_tag_table",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "UnusedTable"
    }
  }
}
```

### 典型返回

plcName、targetName 和删除状态。

### 常见误用

先核对变量表名称和其中所有引用。

## bridge_delete_tag

### 定位与选型

删除 PLC 变量表内的一项标签。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `targetName` | string | 必填 | — | `"DemoTable::UnusedFlag"` | 工程里的精确对象名。删除标签时支持 TableName::TagName。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_tag",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "DemoTable::UnusedFlag",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_tag",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "DemoTable::UnusedFlag"
    }
  }
}
```

### 典型返回

plcName、targetName、tableName 和删除状态。

### 常见误用

不同表有同名标签时使用 表名::变量名。

## bridge_delete_udt

### 定位与选型

删除 PLC 用户定义数据类型。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `plcName` | string | 可选 | — | `"PLC_1"` | 工程内 PLC 软件名或设备名。建议明确填写以避免默认选择首台 PLC。 |
| `targetName` | string | 必填 | — | `"UnusedMotorType"` | 工程里的精确对象名。删除标签时支持 TableName::TagName。 |
| `dryRun` | boolean | 可选 | `false` | `true` | 默认 false。true 只返回 runner 执行计划，安全门禁按原动作执行。 |
| `headless` | boolean | 可选 | `false` | `false` | true 由 runner 打开给定路径。false 时可附加 Portal 或复用 V16 会话。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_udt",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "UnusedMotorType",
      "dryRun": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "bridge_delete_udt",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "plcName": "PLC_1",
      "targetName": "UnusedMotorType"
    }
  }
}
```

### 典型返回

plcName、targetName 和删除状态。

### 常见误用

先确认无在用标签和程序块引用此类型。

## tia_profinet_validate

### 定位与选型

离线校验名称、地址冲突和子网规划。要改工程组态用 bridge_set_profinet。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `devices` | array | 必填 | — | 见请求示例 | 待离线校验的 PROFINET 设备列表。每条记录填写名称和 IPv4 地址。 |

### JSON 请求

本工具以所列参数直接执行。该调用用于查询或离线校验。

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "tia_profinet_validate",
    "arguments": {
      "devices": [
        {
          "name": "line-plc",
          "ip": "192.168.10.20",
          "subnetMask": "255.255.255.0"
        }
      ]
    }
  }
}
```

### 典型返回

ok、errorCount、warningCount、items 和 suggestedDevices。

### 常见误用

设备名和 IP 必填。先处理冲突及子网问题再执行写入。

## tia_autosave_control

### 定位与选型

查询、配置或触发网关自动保存。单次明确保存也可用 bridge_save_project。

### 参数

| 参数 | 类型 | 必填或条件 | 默认 | 合法示例 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `action` | 枚举 | 可选 | `"status"` | `"status"` | 分别为查询、更新、启用、停用和立即执行自动保存。 |
| `enabled` | boolean | 可选 | — | `true` | 仅 update 使用。缺省保留当前开关。 |
| `intervalMinutes` | number | 可选 | — | `10` | 自动保存间隔分钟数。缺省保留当前值。 |
| `version` | string | 可选 | — | `"16"` | 目标工程的 TIA 主版本。V16 请显式填写 "16"。缺省由工程扩展名或网关活跃版本推断。 |
| `projectPath` | string | 可选 | — | `"C:\\TIA\\Demo\\Demo.ap16"` | 网关主机上的绝对 .ap16 路径。V16 已打开目标工程的常驻会话可省略。 |
| `snapshotBeforeSave` | boolean | 可选 | — | `true` | 保存前是否建立快照，省略时沿用配置。 |

### JSON 请求

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "tia_autosave_control",
    "arguments": {
      "action": "status"
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "tia_autosave_control",
    "arguments": {
      "version": "16",
      "action": "update",
      "enabled": true,
      "intervalMinutes": 10,
      "snapshotBeforeSave": true
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "tia_autosave_control",
    "arguments": {
      "version": "16",
      "projectPath": "C:\\TIA\\Demo\\Demo.ap16",
      "action": "trigger"
    }
  }
}
```

### 典型返回

自动保存当前配置、最近执行状态及触发结果。

### 常见误用

该入口由写门禁保护。触发需有可访问的目标工程。
