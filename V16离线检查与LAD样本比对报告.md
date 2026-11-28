# V16 离线检查与 LAD 样本比对报告

- 报告时间：2026-11-28（批次 1 基线 commit `e94b9d3` 之后）
- 检查方：`v16测试` 工作区（验证角色）
- 严格边界遵守情况：
  - **未连接/操作 VMware 虚拟机**（VM 独占权归 `v16开发`）
  - **未运行任何触发本机 TIA/Openness 或 Electron 实测的脚本**
  - **未修改 `v16开发` 或 `v16开发2` 任何文件**；所有报告写入 `v16测试`

---

## 一、检查范围

1. `v16开发` 批次 1 基线离线闭环：P2（模板包）、N3（debug.log）、黄金样本 XML、改动 JS 语法、离线单测
2. `v16开发2` 离线产出：新增 JS 语法检查、静态审查、离线单测
3. 交叉比对：`ladXmlBuilder.js` 渲染 XML vs `Golden_FC_LAD.xml`/`Golden_FB_LAD.xml`

---

## 二、v16开发 基线核验结果

| 项 | 结论 |
|---|---|
| HEAD commit | `e94b9d3 feat(v16): 固化 Openness 基线与原生 LAD 样本` ✓ |
| P2 — `examples/V16PanelTemplate.zip` | **已闭环**。ZIP 4.77 MB，含 `V16PanelTemplate.ap16`（7736 字节）及 `AdditionalFiles`/`IM`/`Logs`/`TMP`/`UserFiles` 完整工程目录，与 `docs/V16_OPENNESS.md`、`examples/v16-scaffold.json` 的 `templateProjectPath` 描述一致 |
| N3 — `debug.log` | 文件仍存在（130 字节），内容为 Electron crashpad 报错 `CreateFile: 拒绝访问 (0x5)`，敏感词计数 0，**无凭据/临时垃圾**；建议清理但未清，不作为阻塞 |
| 黄金样本 XML 良构性 | `Golden_FC_LAD.xml`（673 行）、`Golden_FB_LAD.xml`（981 行）均通过 XML 解析 |
| Engineering/@version | 两份均为 `V16` ✓ |
| 命名空间 | Interface `.../SW/Interface/v4`、FlgNet `.../NetworkSource/FlgNet/v4` ✓ 与 README 一致 |
| 改动 JS `node --check` | 7 个文件全部 OK |
| 离线单测 | `tests/v16Scaffold.test.js` + `tests/v16ScaffoldIntegration.test.js`：**26 通过 / 0 失败** |

---

## 三、v16开发2 离线检查结果

### 3.1 语法检查

`ladSpec.js`、`ladXmlBuilder.js`、`classicHmiSpec.js`、`classicHmiXmlBuilder.js`、`compileDiagnosticsParser.js` 全部 `node --check` **OK**。

### 3.2 离线单测

`node --test tests/ladBuilder.test.js tests/classicHmiBuilder.test.js`：**15 项，14 通过 / 1 失败**。

失败项：`builds the four classic screen controls with mode and variable tag bindings`。失败断言在观测期间随并行改动变化（先为 `<Name>TextOff</Name>`，后为 `<Name>HealthyBit</Name>`），表明 `v16开发2` 正在持续调整测试与实现。独立复现 `buildClassicHmiTagTableXml`（用合法 spec）返回 `valid:true` 且正常生成，未见产品级 bug。结论：**测试/实现同步中的瞬时不一致，非确定性产品缺陷**。

补充：`--test-isolation=none` 模式下曾出现 2 项失败，其中 `name`/`connectionName` 校验失败系测试间共享 schema 状态污染所致；独立运行消失，故按默认隔离结果为准。

### 3.3 静态审查（边界与健壮性）

- 转义：`escapeXml` 覆盖 `< > & " ' \r \n \t` ✓，含 XML 特殊字符与换行控制
- UId：`nextUid` 从 21 递增，`Wire`/`OpenCon`/`Instance`/`Part` 共用单一计数器，十进制唯一 ✓
- 空网络/非法拓扑：`validateLadBlockSpec` 对 `O` 分支数（2）、IEC 引脚必填、instance 合法性、`Calc` equation 等有拦截 ✓
- `CallInfo` 不分配 UId，`Call` 分配 UId，与黄金样本一致 ✓
- PBox/NBox 展开为前置 `Contact` + 独立 `bit` 连接 ✓

---

## 四、LAD 渲染 XML vs V16 黄金样本 — 精确差异清单

比对方法：用 `buildLadBlockXml()` 渲染覆盖全指令的 spec，程序化提取特征与黄金样本对照。

### 4.1 完全一致项 ✓

| 维度 | 黄金样本 | builder 渲染 | 结论 |
|---|---|---|---|
| `Engineering/@version` | `V16` | `V16` | 一致 |
| Interface 命名空间 | `.../SW/Interface/v4` | 同 | 一致 |
| FlgNet 命名空间 | `.../NetworkSource/FlgNet/v4` | 同 | 一致 |
| `Powerrail`/`Parts`/`Wires` | 每网络各 1 组 | 每网络各 1 组 | 一致 |
| `IdentCon`/`NameCon`/`OpenCon` | 黄金 FC=24/46/0，FB=40/81/3 | 渲染结构同型（数量随 spec 指令数变化） | 一致 |
| `Negated` | `<Negated Name="operand" />` | 同 | 一致 |
| PBox/NBox | 前置 `Contact` + `PBox`/`NBox` 独立 Part | 同 | 一致 |
| `Instance` | `<Instance Scope="LocalVariable" UId="n"><Component Name="..."/></Instance>` | 同 | 一致 |
| `Call`/`CallInfo` | `<Call UId="n"><CallInfo Name=".." BlockType="FC/FB">`，CallInfo 无 UId | 同 | 一致 |
| Part Version（已覆盖指令） | 仅 `TON`/`TOF`/`TP`/`CTU` = `1.0`，其余无 | 渲染 `TON`/`CTU` = `1.0`，`Contact`/`Eq`/`Add` 等无 | 一致 |

### 4.2 差异 / 待确认项

| # | 维度 | 黄金样本 | builder 当前 | 影响与建议 |
|---|---|---|---|---|
| D1 | `CTD`/`CTUD` Part Version | 黄金样本未覆盖这两个指令，无法判定 | `V16_LAD_PROFILE.partVersions` 给 `CTD`/`CTUD` 也设 `1.0` | **待 V16 实测确认**：若 V16 导出 CTD/CTUD 不带 Version，需移除；当前不影响已覆盖样本，属潜在偏差 |
| D2 | HMI 文本 `CompositionName` | 无 HMI 黄金样本可比 | builder 输出 `CompositionName="TextOff"/"TextOn"`，测试曾期望 `<Name>TextOff</Name>` | **待 V16 实测确认**：需在客户机导出真实 HMI 画面 XML，确定文本对象是 CompositionName 还是 `<Name>` 元素 |

### 4.3 给 `v16开发2` 的校准要点

1. 保留现有 `Engineering=V16`、`Interface/FlgNet=v4`、Part Version（TON/TOF/TP/CTU=1.0）、PBox/NBox、Negated、Instance、Call/CallInfo、OpenCon 结构——均与黄金样本一致，**无需改动**。
2. 仅就 D1（CTD/CTUD Version）、D2（HMI 文本元素）在 V16 实机导出样本后再定稿；当前无可证伪证据，不建议盲改。
3. 修正 `classicHmiBuilder.test.js` 中随并行改动漂移的断言，使其与当前实现同步（属测试维护，非产品缺陷）。

---

## 五、结论

- `v16开发` 基线闭环：**P2 已闭环**；N3 无敏感信息但文件未清理；黄金样本与语法/单测全部通过。
- `v16开发2`：语法全通过；离线单测 14/15，1 项为测试/实现同步中的瞬时不一致；静态审查未见确定性 bug。
- LAD 交叉比对：核心结构（命名空间、版本、Part Version、PBox/NBox、Negated、Instance、Call/CallInfo、OpenCon）**与 V16 黄金样本一致**；仅 CTD/CTUD Version 与 HMI 文本元素两项待 V16 实测确认。

---

## 六、遗留阻塞项

1. D1（CTD/CTUD Version）、D2（HMI 文本元素）需 V16 实机导出样本后确认——本次受"禁连 VM"约束未做。
2. `v16开发2` 的 1 项离线单测失败需其开发方同步测试与实现后复测。
3. `debug.log`（无敏感信息）可由 `v16开发` 清理以闭环 N3。

---

## 七、第二轮离线代码复核（全部 3 个离线模块）

复核时间：2026-11-28，边界同前（未连 VM、未跑实机、未改 `v16开发`/`v16开发2`）。

### 7.1 复核文件与语法/隔离

- 新增文件 9 个（5 JS + 3 测试 + 1 文档 `docs/V16_LAD_DSL_SPEC.md`），`git status` 仅 `package-lock.json` 修改 + 上述新增，公共文件（openness-runner.ps1、universalOpennessBridge.js、toolCatalog.js、capabilityMatrix.js）**均未误改** ✓
- 5 个新增 JS `node --check` 全 OK ✓
- 离线单测（ladBuilder + classicHmiBuilder + compileDiagnosticsParser）：**25 通过 / 0 失败** ✓
- **上轮漂移断言已彻底消除**：`classicHmiBuilder.test.js` 当前断言与实现同步，25/25 稳定通过。

### 7.2 静态审查结论

- **classicHmiSpec/XmlBuilder**：转义覆盖完整（`& < > " ' \r \n \t`），变量表 `AcquisitionTriggerMode=Visible`/`AddressAccessMode=Symbolic`、I/O 域 `Mode=Output/InOutput`、四种事件 `SetBit`/`ResetBit`/`InvertBit`/`ActivateScreen`、静态文本、布尔/整型值映射动画结构齐全；边界校验（标识符/重复名/长度/依赖）完整。
- **ladSpec/XmlBuilder**：上轮已核对，本轮无新增改动。
- **compileDiagnosticsParser**：纯文本日志解析、循环引用防护（`visited` Set）、深层空节点、数字 severity、位置提取（network/line/column）、repairHint 分类覆盖均验证正常。

### 7.3 新发现的潜在 bug（附精确位置与证据）

| # | 文件:行号 | 问题 | 证据 | 影响 |
|---|---|---|---|---|
| B1 | `src/bridge/compileDiagnosticsParser.js:208-209`、`:237` | `severityKeys` 包含 `'State'`，顶层 `State='Error'` 被识别为 severity 并作为 `inherited` 传播给所有子消息 | 实测 `{State:'Error', Messages:[{Text:'Warning: unused variable at line 10'},{Text:'Info: compilation started'}]}` → 两条子消息 severity 均变 `error`，`errorCount` 虚增为 2 | **高**：warning/info 被误判为 error，`compiledOk=false` 假阴性，可能误导 Agent 放弃有效编译结果 |
| B2 | `src/bridge/compileDiagnosticsParser.js:238` | 子消息仅有 `Message`/`Text` 而无 `Severity`/`State` 字段时被丢弃（`if (!message || !severity) return`） | 实测 `{State:'Success', Messages:[{Text:'Warning: unused variable at line 10'}]}` → diagnostics 为空，该 warning 丢失 | **中**：真实 Openness 编译结果中若子项不带 severity 字段则诊断丢失 |
| B3 | `src/bridge/compileDiagnosticsParser.js:271-272` | `hasMessageContainer` 为真即判 `compiledOk=true`，即使无任何有效消息或状态 | 实测纯循环引用对象 → `compiledOk=true` | **低**：异常/损坏输入被误判为编译成功 |

说明：现有测试用例中所有子消息均显式带 `State`/`Severity`（如测试 `:31`、`:33`），未覆盖上述"顶层 State + 子消息仅 Message/Text"的真实 Openness 形态，故 25/25 通过仍漏检。

建议修复方向（供 `v16开发2` 参考，未擅自改动）：
1. 从 `severityKeys` 移除 `'State'`，State 仅用于 `collectMetadata` 的失败判定，不作为消息 severity 继承源。
2. 子消息无显式 severity 时，从消息文本前缀（Error/Warning/Info）推断 severity，而非丢弃。
3. `compiledOk=true` 的判定不应仅凭 `hasMessageContainer`，应要求有明确 State=Success 或 errorCount=0 且有可解析消息。
