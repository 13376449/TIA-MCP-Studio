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

$opennessRoots = @(
  'HKLM:\\SOFTWARE\\Siemens\\Automation\\Openness',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Siemens\\Automation\\Openness'
)
foreach ($opennessRoot in $opennessRoots) {
  if (-not (Test-Path $opennessRoot)) { continue }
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
          if (-not $dllPath -and $props) {
            foreach ($p in $props.PSObject.Properties) {
              if ($p.Value -is [string] -and $p.Value -match 'Siemens\\.Engineering.*\\.dll$') {
                $dllPath = [string]$p.Value
                break
              }
            }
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

$appsRoots = @(
  'HKLM:\\SOFTWARE\\Siemens\\Automation\\InstalledApps',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Siemens\\Automation\\InstalledApps'
)
foreach ($appsRoot in $appsRoots) {
  if (-not (Test-Path $appsRoot)) { continue }
  Get-ChildItem $appsRoot | ForEach-Object {
    $props = Get-ItemProperty $_.PSPath
    $instPath = if ($props.Path) { [string]$props.Path } elseif ($props.INSTALLPATH) { [string]$props.INSTALLPATH } elseif ($props.InstallPath) { [string]$props.InstallPath } elseif ($props.InstallDir) { [string]$props.InstallDir } else { '' }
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
    $swInstallPath = ''
    $swProps = Get-ItemProperty $swKey.PSPath -ErrorAction SilentlyContinue
    if ($swProps) {
      $swInstallPath = if ($swProps.Path) { [string]$swProps.Path } elseif ($swProps.INSTALLPATH) { [string]$swProps.INSTALLPATH } elseif ($swProps.InstallPath) { [string]$swProps.InstallPath } else { '' }
    }
    Get-ChildItem $swKey.PSPath | ForEach-Object {
      $subNames += $_.PSChildName
      if (-not $swInstallPath) {
        $subProps = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
        if ($subProps) {
          $cand = if ($subProps.Path) { [string]$subProps.Path } elseif ($subProps.INSTALLPATH) { [string]$subProps.INSTALLPATH } elseif ($subProps.InstallPath) { [string]$subProps.InstallPath } else { '' }
          if ($cand) { $swInstallPath = $cand }
        }
      }
    }
    $result.installedSw += [ordered]@{
      keyName = $swKey.PSChildName
      installPath = $swInstallPath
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
