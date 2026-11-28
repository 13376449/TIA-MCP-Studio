# V16 LAD JSON DSL

The block DSL is a JSON object accepted by `validateLadBlockSpec` in
`src/bridge/ladSpec.js` and `buildLadBlockXml` in
`src/bridge/ladXmlBuilder.js`. `LAD_BLOCK_SCHEMA` is a JSON Schema Draft
2020-12 schema. The validator returns `{ valid, errors }` with JSON-style paths.
The builder throws a `TypeError` for invalid input and returns deterministic
SimaticML for valid input.

## Blocks and interfaces

| Field | Value |
| --- | --- |
| `blockType` | `OB`, `FB`, or `FC` |
| `name`, `number` | Symbolic block name and integer block number from 1 to 65535. Device-specific number limits still apply. |
| `title`, `comment` | Optional text |
| `attributes` | Optional `memoryLayout` (`Optimized` or `Standard`), `iecCheck`, `setENOAutomatically`, `author`, `family`, `headerVersion`, and OB-only `secondaryType` (default `ProgramCycle`) |
| `interface` | Optional section map. A member has `name`, `dataType`, and optional `version`, `startValue`, and `comment`. |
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
such as `TON_TIME` or `IEC_TIMER`. For an FB call, use the callee's type
for the Static member. The builder emits references to external DBs and blocks.

Call parameters have `name`, `section` (`Input`, `Output`, `InOut`, or
FC-only `Return`), `dataType`, and an optional `value`. `InOut` requires
a writable value. `EN` connects to the preceding rung power flow and `ENO`
can feed both the following instruction and an explicit `eno` destination.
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
an export variant. Network UIds are decimal and document object IDs are
hexadecimal. Branch merges use `O` and `Card`. Terminal output branches share
their upstream wire. XML text and attributes are escaped.

The initial profile uses the checked-in SimaticML schemas and newer
export recipes. V16 import and compile still need validation against V16
exports of the namespaces, IEC versions and optional pins, PBox/NBox,
arithmetic ENO and Calculate, and FC/FB call parameters and instances.
