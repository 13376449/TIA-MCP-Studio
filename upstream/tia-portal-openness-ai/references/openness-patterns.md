# TIA Portal Openness Patterns

Use these patterns when implementing AI-assisted TIA Portal control through Siemens Openness. Keep the interface plain enough for any AI or automation runner to use. Check the installed version's official documentation before relying on version-specific members.

## Architecture

Recommended control boundary:

1. User request -> AI action plan.
2. Action plan -> validated JSON/YAML command document.
3. Command document -> C# Openness controller with a whitelist of allowed operations.
4. Controller -> `Siemens.Engineering` API.
5. Controller output -> structured result with changed objects, warnings, compile messages, and next manual steps.

Do not let a language model directly execute arbitrary C# snippets against TIA Portal. Generate code into a reviewable project or map actions to a small command set such as `OpenProject`, `ListDevices`, `ExportBlocks`, `ImportSources`, `CompilePlc`, and `ArchiveProject`.

## Universal AI Contract

Design the automation so any AI can participate:

- Input: JSON/YAML command file or explicit CLI flags.
- Execution: normal PowerShell/C#/.NET project that a human can inspect and run.
- Output: structured JSON/text logs with changed objects, diagnostics, and errors.
- Safety: whitelist operation names and validate paths before opening TIA Portal.
- Portability: avoid relying on a specific AI vendor's plugin, memory, browser state, or hidden tool protocol.

## Prerequisites

- Run on Windows with TIA Portal V15 through V21 installed.
- Confirm the Windows user belongs to the `Siemens TIA Openness` group.
- Detect the matching PublicAPI directory automatically when possible. Examples:
  `C:\Program Files\Siemens\Automation\Portal V15\PublicAPI\V15`
  `C:\Program Files\Siemens\Automation\Portal V15_1\PublicAPI\V15_1`
  `C:\Program Files\Siemens\Automation\Portal V20\PublicAPI\V20`
- Reference `Siemens.Engineering.dll` and required Siemens assemblies from that directory.
- Keep `Copy Local` disabled for Siemens assemblies.
- Use the same bitness/runtime expectations as the installed TIA Portal version.

## First-Time User Group Setup

TIA Portal Openness requires the Windows account to belong to the local `Siemens TIA Openness` group. If this is not configured yet, use an elevated PowerShell session:

```powershell
net localgroup "Siemens TIA Openness" "$env:USERNAME" /add
```

For another account:

```powershell
net localgroup "Siemens TIA Openness" "UserName" /add
```

The user should sign out and sign in again, or restart Windows, before running Openness. Group membership changes often do not apply to the current logon token.

## Assembly Resolution

Prefer one of these approaches:

- In a `.csproj`, reference assemblies with `HintPath` pointing at the installed `PublicAPI` folder and set `<Private>false</Private>`.
- In code, attach `AppDomain.CurrentDomain.AssemblyResolve` before constructing `TiaPortal`, and load missing Siemens assemblies from the selected `PublicAPI` folder.

The V20 documentation gives this representative path:
`C:\Program Files\Siemens\Automation\Portal V20\PublicAPI\V20\Siemens.Engineering.dll`

### Avoid FileNotFoundException At Main

If a generated controller fails with an error like:

```text
System.IO.FileNotFoundException: Could not load file or assembly 'Siemens.Engineering, Version=16.0.0.0...'
   at TiaOpennessController.Program.Main(String[] args)
```

the resolver was registered too late. In .NET Framework, JIT compilation of `Main` can require `Siemens.Engineering` before the first line of `Main` runs when that method directly references Siemens types.

Use this pattern:

1. `Main` parses only strings, booleans, and file paths.
2. `Main` registers `AppDomain.CurrentDomain.AssemblyResolve`.
3. `Main` explicitly loads `Siemens.Engineering.dll` from the selected `PublicAPI` folder.
4. `Main` calls the runner by reflection, or calls a separate runner method only after the resolver is registered and the Siemens assembly is preloaded.
5. Only the runner references `TiaPortal`, `TiaPortalMode`, `Project`, `Device`, or other Siemens types.

Do not put `TiaPortalMode` properties on the `Options` class if `Options.Parse()` is called from `Main`. Store a plain `bool Headless` or string mode and convert it inside the delayed runner.

## Execution Discipline

Every automation run should capture:

- exact command,
- working directory,
- selected TIA version and PublicAPI path,
- project path,
- stdout,
- stderr,
- exit code,
- log file path if available.

Never claim an Openness change succeeded from exit code alone. Reopen the project or run a read-only inspection action after the write. For device creation, list devices after saving and reopening the project, and include the created device name/type in the result.

Do not use file timestamps as proof that a PLC, block, or tag was added. Timestamps only prove that some project files changed.

## Device Creation Notes

Adding PLC hardware is version-sensitive. The exact order number, device type identifier, firmware/catalog version, and `Devices.CreateWithItem(...)` arguments can differ by installed TIA Portal version and hardware catalog.

When adding S7-1200 devices:

1. Prefer exporting or inspecting an existing matching CPU from the same TIA version.
2. Use exact MLFB/order numbers such as `6ES7 ...` only when confirmed for the installed catalog.
3. After creation, save, close, reopen, and list devices.
4. If read-back does not show the device, report failure even if the process exited with code 0.

## Version Detection

Prefer automatic detection before asking the user for a version. Scan:

```text
C:\Program Files\Siemens\Automation\Portal V*\PublicAPI\V*\Siemens.Engineering.dll
```

Support these versions:

```text
V15, V15_1/V15.1, V16, V17, V18, V19, V20, V21
```

When multiple supported versions are installed, default to the highest installed version unless the project extension, user request, or project metadata clearly indicates another version. Allow explicit override through `-TiaVersion` during scaffolding or `--api` at runtime.

## Starting TIA Portal

Typical startup shape:

```csharp
using Siemens.Engineering;

using (TiaPortal tiaPortal = new TiaPortal(TiaPortalMode.WithUserInterface))
{
    // Use visible TIA Portal for debugging and operations that need user inspection.
}

using (TiaPortal tiaPortal = new TiaPortal(TiaPortalMode.WithoutUserInterface))
{
    // Use headless mode for deterministic batch work.
}
```

Use `WithUserInterface` first when creating new automation. Switch to `WithoutUserInterface` after logging, errors, and validations are stable.

## Opening A Project

Typical pattern:

```csharp
using System.IO;
using Siemens.Engineering;

using (TiaPortal tiaPortal = new TiaPortal(TiaPortalMode.WithUserInterface))
{
    Project project = tiaPortal.Projects.Open(new FileInfo(projectPath));
    try
    {
        // Inspect or modify project.
        project.Save();
    }
    finally
    {
        project.Close();
    }
}
```

Always report whether the project was saved, closed, or left open for user inspection.

## Finding PLC Software

The general traversal is:

1. Iterate `project.Devices`.
2. Iterate each device's `DeviceItems`.
3. Use the relevant service, commonly `SoftwareContainer`, to reach PLC/HMI software.
4. Cast the returned software to the expected type, such as `PlcSoftware`, before touching blocks or tag tables.

Keep traversal defensive: many device items do not contain PLC software.

## Import/Export First

For AI-generated PLC logic, prefer source workflows:

1. Export an existing block/source as a format sample.
2. Generate a new source using the same conventions.
3. Import through Openness.
4. Compile and parse diagnostics.
5. Save/archive only after compile status is understood.

This is usually safer than trying to synthesize every nested block object directly through the object model.

## Command Schema

Keep command documents explicit and small:

```json
{
  "tiaVersion": "auto",
  "projectPath": "D:/Projects/Line1.ap20",
  "mode": "WithUserInterface",
  "dryRun": true,
  "actions": [
    { "type": "ListDevices" },
    { "type": "ExportBlocks", "plcName": "PLC_1", "outputDir": "D:/Exports/PLC_1" }
  ]
}
```

Validate all paths, object names, action types, and write flags before opening TIA Portal.

## Diagnostics

Return structured results:

- `status`: `ok`, `warning`, or `error`
- `tiaVersion`
- `projectPath`
- `mode`
- `changedObjects`
- `diagnostics`
- `logPath`
- `manualSteps`

On errors, include exception type, message, and the active operation. Do not hide Openness exceptions behind generic failure text.

## Operations Requiring Explicit Approval

Require a fresh user confirmation before:

- downloading to PLC/HMI,
- going online,
- changing device addresses in a production project,
- deleting devices, blocks, libraries, or tags,
- modifying safety-related or protected objects,
- writing credentials or know-how protection settings,
- running code against a non-backed-up project.
