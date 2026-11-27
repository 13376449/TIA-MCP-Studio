import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * 在 Windows 平台执行只读 PowerShell 探测脚本并解析 JSON 结果
 * @param {string} script
 * @param {number} [timeoutMs]
 * @returns {Promise<any>}
 */
async function runPowerShellJson(script, timeoutMs = 12000) {
  if (process.platform !== 'win32') {
    return null;
  }

  const wrappedScript = [
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    '$ErrorActionPreference = "SilentlyContinue"',
    script
  ].join('\n');

  const encodedCommand = Buffer.from(wrappedScript, 'utf16le').toString('base64');

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodedCommand],
      {
        timeout: timeoutMs,
        windowsHide: true,
        maxBuffer: 4 * 1024 * 1024
      }
    );

    const trimmed = (stdout || '').trim();
    if (!trimmed) {
      return null;
    }
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/**
 * 探测 Windows 注册表、运行中 TIA 进程及当前用户 Openness 组归属
 * @returns {Promise<object>}
 */
export async function probeWindowsEnvironment() {
  const psScript = `
$result = [ordered]@{
  opennessEntries = @()
  installedApps = @()
  installedSw = @()
  allowList = @()
  runningProcesses = @()
  userGroups = @()
}

$opennessRoot = 'HKLM:\\SOFTWARE\\Siemens\\Automation\\Openness'
if (Test-Path $opennessRoot) {
  Get-ChildItem $opennessRoot | ForEach-Object {
    $verKey = $_
    $verName = $verKey.PSChildName
    if ($verName -eq 'AllowList') {
      Get-ChildItem $verKey.PSPath | ForEach-Object {
        $exeKey = $_
        $exeName = $exeKey.PSChildName
        Get-ChildItem $exeKey.PSPath | ForEach-Object {
          $entryProps = Get-ItemProperty $_.PSPath
          $result.allowList += [ordered]@{
            exeName = $exeName
            entryName = $_.PSChildName
            path = [string]$entryProps.Path
            dateModified = [string]$entryProps.DateModified
            fileHash = [string]$entryProps.FileHash
          }
        }
      }
    } else {
      $pubRoot = Join-Path $verKey.PSPath 'PublicAPI'
      if (Test-Path $pubRoot) {
        Get-ChildItem $pubRoot | ForEach-Object {
          $asmKey = $_
          $asmVer = $asmKey.PSChildName
          $net48Key = Join-Path $asmKey.PSPath 'net48'
          $targetPath = if (Test-Path $net48Key) { $net48Key } else { $asmKey.PSPath }
          $props = Get-ItemProperty $targetPath
          $dllPath = [string]($props.'Siemens.Engineering.Base')
          if (-not $dllPath) {
            $dllPath = [string]($props.'Siemens.Engineering')
          }
          $asmVerValue = if ($props.AssemblyVersion) { [string]$props.AssemblyVersion } else { [string]$asmVer }
          $result.opennessEntries += [ordered]@{
            registryVersion = $verName
            assemblyVersion = $asmVerValue
            publicKeyToken = [string]$props.PublicKeyToken
            engineeringDllPath = $dllPath
          }
        }
      }
    }
  }
}

$appsRoot = 'HKLM:\\SOFTWARE\\Siemens\\Automation\\InstalledApps'
if (Test-Path $appsRoot) {
  Get-ChildItem $appsRoot | ForEach-Object {
    $props = Get-ItemProperty $_.PSPath
    $instPath = if ($props.Path) { [string]$props.Path } elseif ($props.InstallPath) { [string]$props.InstallPath } else { '' }
    $dispName = if ($props.Name) { [string]$props.Name } elseif ($props.DisplayName) { [string]$props.DisplayName } else { '' }
    $result.installedApps += [ordered]@{
      keyName = $_.PSChildName
      installPath = $instPath
      displayName = $dispName
      version = [string]$props.Version
    }
  }
}

$swRoot = 'HKLM:\\SOFTWARE\\Siemens\\Automation\\_InstalledSW'
if (Test-Path $swRoot) {
  Get-ChildItem $swRoot | ForEach-Object {
    $swKey = $_
    $subNames = @()
    Get-ChildItem $swKey.PSPath | ForEach-Object {
      $subNames += $_.PSChildName
    }
    $result.installedSw += [ordered]@{
      keyName = $swKey.PSChildName
      subKeys = $subNames
    }
  }
}

Get-Process -Name 'Siemens.Automation.Portal' | ForEach-Object {
  $result.runningProcesses += [ordered]@{
    pid = [int]$_.Id
    name = [string]$_.ProcessName
    windowTitle = [string]$_.MainWindowTitle
    executablePath = [string]$_.Path
  }
}

$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
if ($identity -and $identity.Groups) {
  foreach ($sid in $identity.Groups) {
    try {
      $nt = $sid.Translate([System.Security.Principal.NTAccount])
      if ($nt.Value) {
        $result.userGroups += [string]$nt.Value
      }
    } catch {}
  }
}

$result | ConvertTo-Json -Depth 6 -Compress
`;

  const parsed = await runPowerShellJson(psScript);
  if (!parsed) {
    return {
      opennessEntries: [],
      installedApps: [],
      installedSw: [],
      allowList: [],
      runningProcesses: [],
      userGroups: []
    };
  }

  return {
    opennessEntries: ensureArray(parsed.opennessEntries),
    installedApps: ensureArray(parsed.installedApps),
    installedSw: ensureArray(parsed.installedSw),
    allowList: ensureArray(parsed.allowList),
    runningProcesses: ensureArray(parsed.runningProcesses),
    userGroups: ensureArray(parsed.userGroups)
  };
}

/**
 * 将 ConvertTo-Json 可能产生的单对象或 null 规范化为数组
 * @param {any} value
 * @returns {Array}
 */
function ensureArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}
