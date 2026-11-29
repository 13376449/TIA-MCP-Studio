# V16 LAD JSON DSL

The block DSL is a JSON object accepted by `validateLadBlockSpec` in
`src/bridge/ladSpec.js` and `buildLadBlockXml` in
`src/bridge/ladXmlBuilder.js`. `LAD_BLOCK_SCHEMA` is a JSON Schema Draft
2020-12 schema. The validator returns `{ valid, errors }` with JSON-style paths.
The builder throws a `TypeError` for invalid input and returns deterministic
SimaticML for valid input.

## Choose LAD or SCL

Use LAD for the complete routine program, including start and stop logic,
permissives, timers, counters, simple outputs, alarm latching and reset, and
sub-block calls. Use `bridge_instantiate_lad_template` when a native template
fits the task, `bridge_patch_lad_block` for a local change to an existing
block, and `bridge_build_lad_block` for new LAD topology. Use
`bridge_build_and_import_scl` to encapsulate complex state machines,
arithmetic, array or recipe loops, and string or message handling as FB/FC
blocks. LAD can call those blocks through their declared interface.

Native templates use V16 exports for the existing connections. A round-trip
patch can replace an `Access` operand, update the network title or comment,
and append the standard interlock network. It ranks networks from 1 and
preserves existing `Wires`. An appended network gets new XML object IDs and
decimal UIds with its connector references updated together.
[Tool guide](V16_MCP_TOOL_GUIDE.md) [Template manifest](fixtures/v16-lad/templates/manifest.json)

## V16 MCP tool

`bridge_build_lad_block` accepts this object as `spec`. The default call
validates it offline and returns `validation`, `xmlContent` and
`xmlValidation`. Each network may use the standard `rung` array or
`rungText`. The optional tool argument `callInterfaces` supplies formal
parameters for `CallFC` and `CallFB`. The tool expands text and checks the
generated XML against the supported V16 XSD and topology rules. Pass
`dryRun: false` to import into the V16 project. Specify `projectPath`
or open the project with `bridge_session_start`. Use `plcName` to select
a PLC when the project contains more than one.

The tool uses the existing session by default. Set `useSession: false`
and provide `projectPath` for a one-shot invocation. Actual imports use
Override and compile the selected PLC by default. A successful call can
save the project with `save: true`. To import without compiling, pass
`compile: false` in a persistent session and compile before saving.

The import response reports `stage`, `imported`, `compiled`, and `saved`.
Compile responses keep the native counters, message tree, and flat messages.
`parsedDiagnostics` adds `compiledOk`, `errorCount`, `warningCount`,
`diagnostics`, and `repairHint`. A failed compile leaves the project
unsaved and the response reports whether the imported block was rolled back.

## Blocks and interfaces

| Field | Value |
| --- | --- |
| `blockType` | `OB`, `FB`, or `FC` |
| `name`, `number` | Symbolic block name and integer block number from 1 to 65535. Device-specific number limits still apply. |
| `title`, `comment` | Optional text |
| `attributes` | Optional `memoryLayout` (`Optimized` or `Standard`), `iecCheck`, `setENOAutomatically`, `author`, `family`, `headerVersion`, and OB-only `secondaryType` (default `ProgramCycle`) |
| `interface` | Optional section map. A member has `name` and `dataType`. Optional fields are `version`, `startValue`, `comment`, `remanence` (`NonRetain` or `Retain`), `accessibility` (`Public` or `Private`), `externalAccessible`, `externalVisible`, `externalWritable`, `setPoint`, and `sections`. |
| `networks` | Ordered non-empty array of objects with a required `rung` and optional `title` and `comment` |

OB accepts `Temp` and `Constant`. FB accepts `Input`, `Output`, `InOut`,
`Static`, `Temp`, and `Constant`. FC accepts `Input`, `Output`, `InOut`,
`Temp`, `Constant`, and `Return`. An FC with no explicit return member emits
`Ret_Val` of type `Void`. Names within a block are compared case-insensitively
and use letters, digits, or underscores, with a letter or underscore first.

Operands are explicit about scope.

| Scope | Required fields |
| --- | --- |
| `local` | `path`, an array of symbol components. The first component must name a declared block member. |
| `global` | `path`, an array of project symbol components, such as `["RecipeDB", "Setpoint"]` |
| `literal` | `dataType` and `value`, such as `"Bool"` / `true`, `"Int"` / `12`, or `"Time"` / `"T#500ms"` |
| `address` | `area` (`Input`, `Output`, or `Memory`), `dataType`, and zero-based `bitOffset` |

Destinations accept local or global variables and Output or Memory addresses.
Input and Constant members are read-only. The validator checks the type of
direct local operands and typed literals or addresses where the instruction
requires a type. Project symbols and nested member types require the project
context at import or compile time.

## Rungs

Every rung or branch is a non-empty array of instructions in left-to-right
order. An `O` contains two or more branch arrays, and branches may contain
other `O` instructions. A branch that re-enters a following instruction must
provide a power-flow output. A group of parallel terminal coils occupies the
last position. A rung ends with a coil, an executable box, or parallel
branches with executable endpoints.

| Instruction | Fields besides `op` |
| --- | --- |
| `Contact`, `Negated` | `operand`. `Contact` also accepts `negated: true`. |
| `Coil`, `SCoil`, `RCoil` | Writable `operand` |
| `PBox`, `NBox` | `operand` to sample and persistent writable Bool `bit` for edge memory. Use a separate bit per edge instruction. |
| `O` | `branches`, an array of branch arrays |
| `TON`, `TOF`, `TP` | `instance`, `PT`, optional writable `Q` and `ET`, optional `timeType` (default `Time`) |
| `CTU` | `instance`, `R`, `PV`, optional writable `Q` and `CV` |
| `CTD` | `instance`, `LD`, `PV`, optional writable `Q` and `CV` |
| `CTUD` | `instance`, `CD`, `R`, `LD`, `PV`, optional writable `QU`, `QD` and `CV` |
| `Eq`, `Ne`, `Gt`, `Ge`, `Lt`, `Le` | `dataType`, `in1`, `in2` |
| `Move` | `in`, non-empty `outputs` array |
| `Convert` | `srcType`, `destType`, `in`, `out` |
| `Add`, `Sub`, `Mul`, `Div`, `Calc` | `dataType`, `inputs`, `out`. `Sub` and `Div` take two inputs. `Add` and `Mul` take at least two. `Calc` takes at least one and an `equation` such as `"ABS(IN1) + IN2"`. |
| `FC`, `FB` | Callee `name`, `parameters`, and optional writable `eno`. `FB` requires `instance`. |

Counter `valueType` defaults to `Int`. Previous power flow connects to a
timer's `IN`, to `CU` for `CTU` and `CTUD`, and to `CD` for `CTD`. The
following instruction receives `Q` or `QU`. An IEC `instance` is
`{ "scope": "local", "name": "Timer" }` for an FB Static member or
`{ "scope": "global", "name": "Timer_DB" }` for a project DB. The Static
declaration must match the instruction or the equivalent generic IEC type,
such as `TON_TIME` or `IEC_TIMER`. In FB Static, `TON_TIME`, `TOF_TIME`,
`TP_TIME`, `CTU_INT`, `CTD_INT`, and `CTUD_INT` default to member version `1.0` and have an
auto-generated `None` section with the native IEC members. Set
`remanence: "Retain"` explicitly when the value should survive a restart.
An explicit `sections` array of `{ name, members }` entries overrides the
default nested interface.

For a local FB call, use the quoted callee datatype (for example,
`"\"Golden_Helper_FB\""` in JSON) and use `sections` to declare the callee's
nested interface. Unquoted callee datatypes remain accepted. The builder
emits references to external DBs and blocks.

Call parameters have `name`, `section` (`Input`, `Output`, `InOut`, or
FC-only `Return`), `dataType`, and an optional `value`. `InOut` requires
a writable value. `EN` connects to the preceding rung power flow and `ENO`
can feed both the following instruction and an explicit `eno` destination.
A call with neither omits the `eno` wire.
FC return parameters use the name `Ret_Val`.

```json
{
  "blockType": "FB",
  "name": "MotorRequest",
  "number": 12,
  "interface": {
    "Input": [
      { "name": "Start", "dataType": "Bool" },
      { "name": "Stop", "dataType": "Bool" }
    ],
    "Output": [{ "name": "Request", "dataType": "Bool" }]
  },
  "networks": [{
    "title": "Hold request",
    "rung": [
      { "op": "Negated", "operand": { "scope": "local", "path": ["Stop"] } },
      { "op": "O", "branches": [
        [{ "op": "Contact", "operand": { "scope": "local", "path": ["Start"] } }],
        [{ "op": "Contact", "operand": { "scope": "local", "path": ["Request"] } }]
      ] },
      { "op": "Coil", "operand": { "scope": "local", "path": ["Request"] } }
    ]
  }]
}
```

## V16 export fixtures

`V16_LAD_PROFILE` supplies the Engineering version, interface and FlgNet
namespaces, IEC pin names, and per-instruction `Part.Version` values. Override
one or more fields with `buildLadBlockXml(spec, { profile, culture })` to test
an export variant. Decimal UIds restart at `21` in each FlgNet. Document
object IDs are hexadecimal. XML text and attributes are escaped.

The offline tests compare the interfaces and all 18 networks from the
[V16 native FC and FB exports](fixtures/v16-lad/README.md). The fixtures confirm
`V16` and `/v4` namespaces for `Interface/Sections` and `FlgNet`. They also
confirm `Part.Version="1.0"` for `TON`, `TOF`, `TP`, and `CTU`, and no
`Part.Version` for the other sampled instructions.

- Branch merges use `O` and `Card`, and terminal parallel coils share their
  upstream wire. `PBox` and `NBox` follow a contact and have a separate `bit` wire.
- The timer networks use a local Static instance, a typed `PT` constant,
  and `OpenCon` for unused `ET`. The `CTU` network connects `PV` and `CV` to
  variables, and `Q` to a coil.
- The standalone arithmetic and conversion boxes set `DisabledENO="true"`.
  `Calc` emits `Equation` before its `Card` and `SrcType` template values.
- The standalone FC and FB calls use `CallInfo`, a named `en` pin, and
  named parameter wires. The local FB call includes its Static instance.

The original fixtures were reimported and compiled in V16 with zero errors
and warnings. On CPU 1212C V4.4, both `CTD` and `CTUD` compiled with
`Part.Version` omitted or set to `1.0`. V16 re-exported both as `1.0`
in either case. The builder follows that native output. Other cases outside
the fixtures include global instance DBs, nested intermediate `O` merges,
connected call and arithmetic ENO, and the remaining comparison and
arithmetic instructions.
