param(
  [ValidateSet(
    'probe',
    'list_projects',
    'open_project',
    'create_project',
    'save',
    'archive_project',
    'get_tree',
    'export_block',
    'import_block_xml',
    'import_scl',
    'export_tags',
    'import_tags',
    'export_udt',
    'import_udt',
    'list_hardware',
    'set_profinet',
    'get_cross_references',
    'export_hmi',
    'compile',
    'delete_device',
    'delete_block',
    'delete_tag_table',
    'delete_tag',
    'delete_udt',
    'scaffold_project',
    'session_start',
    'build_and_import_scl',
    'import_hmi_tags',
    'import_hmi_screen',
    'compile_hmi',
    'build_lad_block',
    'build_classic_hmi'
  )]
  [string]$Action = 'probe',
  [string]$Version = '21',
  [string]$ProjectPath = '',
  [string]$BlockName = '',
  [string]$ExpectedLadPath = '',
  [string]$NativeLad = 'false',
  [string]$OutputPath = '',
  [string]$SourcePath = '',
  [string]$TargetName = '',
  [string]$IpAddress = '',
  [string]$SubnetMask = '255.255.255.0',
  [string]$DeviceName = '',
  [string]$PlcName = '',
  [string]$IncludeBlocks = 'true',
  [string]$IncludeTags = 'true',
  [string]$IncludeDetails = 'false',
  [string]$AutoCompile = 'true',
  [switch]$DryRun,
  [switch]$Headless,
  [string]$SpecPath = '',
  [string]$HmiName = '',
  [string]$Save = 'false',
  [hashtable]$Session
)

[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$ErrorActionPreference = 'Stop'

function Write-JsonResult {
  param([hashtable]$Payload)
  if ($Payload.ok -and -not $DryRun -and $owned -and $useV16Session -and $project -and $Action -in @(
    'import_scl','import_block_xml','import_tags','import_udt','set_profinet',
    'delete_device','delete_block','delete_tag_table','delete_tag','delete_udt'
  )) {
    Save-OpennessProject
    $Payload.saved = $true
  }
  $Payload | ConvertTo-Json -Depth 24 -Compress
}

function Save-OpennessProject {
  if ($Session -and $Session.saveBlocked) {
    throw 'Close the V16 session before saving because a build rollback failed.'
  }
  $project.Save()
}

function Find-OpennessTarget {
  param([string]$TargetVersion)

  $normalizedVer = ($TargetVersion -replace '^[^\d]*', '')
  if (-not $normalizedVer) { $normalizedVer = '21' }

  $inferPortalBinDir = {
    param([string]$OpennessDir)
    if (-not $OpennessDir) { return '' }
    $root = $OpennessDir -replace '[\\\/]PublicAPI[\\\/]V\d+.*$', ''
    if ($root -and ($root -ne $OpennessDir)) {
      $binDir = Join-Path $root 'Bin'
      if (Test-Path $binDir) { return $binDir }
    }
    return ''
  }

  $opennessRoots = @(
    'HKLM:\SOFTWARE\Siemens\Automation\Openness',
    'HKLM:\SOFTWARE\WOW6432Node\Siemens\Automation\Openness'
  )

  foreach ($opennessRoot in $opennessRoots) {
    if (-not (Test-Path $opennessRoot)) { continue }

    $candidates = Get-ChildItem $opennessRoot -ErrorAction SilentlyContinue | Where-Object {
      $_.PSChildName -ne 'AllowList' -and (
        $_.PSChildName -eq $normalizedVer -or
        $_.PSChildName -eq "$normalizedVer.0" -or
        $_.PSChildName -like "$normalizedVer.*"
      )
    }

    foreach ($verKey in $candidates) {
      $pubRoot = Join-Path $verKey.PSPath 'PublicAPI'
      if (-not (Test-Path $pubRoot)) { continue }

      $asmKeys = Get-ChildItem $pubRoot -ErrorAction SilentlyContinue
      foreach ($asmKey in $asmKeys) {
        $net48Key = Join-Path $asmKey.PSPath 'net48'
        $targetKey = if (Test-Path $net48Key) { $net48Key } else { $asmKey.PSPath }
        $props = Get-ItemProperty $targetKey -ErrorAction SilentlyContinue
        if (-not $props) { continue }

        $dllPath = [string]($props.'Siemens.Engineering.Base')
        if (-not $dllPath) {
          $dllPath = [string]($props.'Siemens.Engineering')
        }
        if ($dllPath -and (Test-Path $dllPath)) {
          $openDir = Split-Path -Parent $dllPath
          return @{
            version = $normalizedVer
            registryVersion = $verKey.PSChildName
            assemblyVersion = if ($props.AssemblyVersion) { [string]$props.AssemblyVersion } else { $asmKey.PSChildName }
            publicKeyToken = [string]$props.PublicKeyToken
            baseDllPath = $dllPath
            opennessDir = $openDir
            portalBinDir = (& $inferPortalBinDir $openDir)
          }
        }
      }
    }
  }

  # 兜底：环境变量、运行中博途进程、InstalledApps（64/32位）与标准磁盘路径
  $fallbackDirs = @()

  $envVerDir = [Environment]::GetEnvironmentVariable("TiaPortalV$normalizedVer`Dir")
  if ($envVerDir) {
    $fallbackDirs += $envVerDir.Trim().Trim('"')
  }
  $envLocation = [Environment]::GetEnvironmentVariable('TiaPortalLocation')
  if ($envLocation) {
    $loc = $envLocation.Trim().Trim('"')
    $fallbackDirs += (Join-Path $loc "PublicAPI\V$normalizedVer\net48")
    $fallbackDirs += (Join-Path $loc "PublicAPI\V$normalizedVer")
  }

  Get-Process -Name 'Siemens.Automation.Portal' -ErrorAction SilentlyContinue | ForEach-Object {
    try {
      $exePath = [string]$_.Path
      if ($exePath -and ($exePath -match "Portal\s*V$normalizedVer")) {
        $portalRoot = Split-Path -Parent (Split-Path -Parent $exePath)
        $fallbackDirs += (Join-Path $portalRoot "PublicAPI\V$normalizedVer\net48")
        $fallbackDirs += (Join-Path $portalRoot "PublicAPI\V$normalizedVer")
      }
    } catch {}
  }

  $appKeys = @(
    "HKLM:\SOFTWARE\Siemens\Automation\InstalledApps\TIAP$normalizedVer",
    "HKLM:\SOFTWARE\WOW6432Node\Siemens\Automation\InstalledApps\TIAP$normalizedVer",
    "HKLM:\SOFTWARE\Siemens\Automation\InstalledApps\Totally Integrated Automation Portal V$normalizedVer",
    "HKLM:\SOFTWARE\WOW6432Node\Siemens\Automation\InstalledApps\Totally Integrated Automation Portal V$normalizedVer"
  )
  foreach ($appKey in $appKeys) {
    if (-not (Test-Path $appKey)) { continue }
    $appProps = Get-ItemProperty $appKey -ErrorAction SilentlyContinue
    $appBase = if ($appProps.Path) { [string]$appProps.Path } elseif ($appProps.INSTALLPATH) { [string]$appProps.INSTALLPATH } elseif ($appProps.InstallPath) { [string]$appProps.InstallPath } else { '' }
    if ($appBase) {
      $fallbackDirs += (Join-Path $appBase "PublicAPI\V$normalizedVer\net48")
      $fallbackDirs += (Join-Path $appBase "PublicAPI\V$normalizedVer")
    }
  }

  $stdRoots = @(
    "C:\Program Files\Siemens\Automation\Portal V$normalizedVer",
    "D:\Program Files\Siemens\Automation\Portal V$normalizedVer",
    "D:\TIA\Portal V$normalizedVer",
    "C:\TIA\Portal V$normalizedVer"
  )
  foreach ($sr in $stdRoots) {
    $fallbackDirs += (Join-Path $sr "PublicAPI\V$normalizedVer\net48")
    $fallbackDirs += (Join-Path $sr "PublicAPI\V$normalizedVer")
  }

  foreach ($dir in ($fallbackDirs | Select-Object -Unique)) {
    if (-not $dir -or -not (Test-Path $dir)) { continue }
    foreach ($dllName in @('Siemens.Engineering.Base.dll', 'Siemens.Engineering.dll')) {
      $candidateDll = Join-Path $dir $dllName
      if (Test-Path $candidateDll) {
        return @{
          version = $normalizedVer
          registryVersion = "$normalizedVer.0"
          assemblyVersion = "$normalizedVer.0.0.0"
          publicKeyToken = ''
          baseDllPath = $candidateDll
          opennessDir = $dir
          portalBinDir = (& $inferPortalBinDir $dir)
        }
      }
    }
  }

  return $null
}

function Register-OpennessResolver {
  param(
    [string]$OpennessDir,
    [string]$PortalBinDir = ''
  )

  if (-not $OpennessDir -or -not (Test-Path $OpennessDir)) {
    return
  }

  if (-not ('TiaMcpStudio.OpennessAssemblyResolver' -as [type])) {
    $csharpCode = @"
using System;
using System.IO;
using System.Reflection;

namespace TiaMcpStudio
{
    public static class OpennessAssemblyResolver
    {
        private static string _opennessDir = string.Empty;
        private static string _portalBinDir = string.Empty;
        private static bool _registered = false;

        [ThreadStatic]
        private static int _resolveDepth;

        public static void Register(string opennessDir, string portalBinDir)
        {
            _opennessDir = opennessDir ?? string.Empty;
            _portalBinDir = portalBinDir ?? string.Empty;
            if (!_registered)
            {
                AppDomain.CurrentDomain.AssemblyResolve += OnAssemblyResolve;
                _registered = true;
            }
        }

        private static Assembly OnAssemblyResolve(object sender, ResolveEventArgs args)
        {
            if (_resolveDepth > 1 || string.IsNullOrEmpty(args.Name))
            {
                return null;
            }

            _resolveDepth++;
            try
            {
                string shortName = new AssemblyName(args.Name).Name;
                if (string.IsNullOrEmpty(shortName))
                {
                    return null;
                }

                // 仅处理 Siemens.Engineering 相关程序集，跳过卫星资源与序列化程序集防止递归
                if (!shortName.StartsWith("Siemens.Engineering", StringComparison.OrdinalIgnoreCase) ||
                    shortName.EndsWith(".resources", StringComparison.OrdinalIgnoreCase) ||
                    shortName.EndsWith(".XmlSerializers", StringComparison.OrdinalIgnoreCase))
                {
                    return null;
                }

                Assembly[] loaded = AppDomain.CurrentDomain.GetAssemblies();
                for (int i = 0; i < loaded.Length; i++)
                {
                    if (string.Equals(loaded[i].GetName().Name, shortName, StringComparison.OrdinalIgnoreCase))
                    {
                        return loaded[i];
                    }
                }

                if (!string.IsNullOrEmpty(_opennessDir))
                {
                    string candidate = Path.Combine(_opennessDir, shortName + ".dll");
                    if (File.Exists(candidate))
                    {
                        return Assembly.LoadFrom(candidate);
                    }
                }

                if (!string.IsNullOrEmpty(_portalBinDir))
                {
                    string binCandidate = Path.Combine(_portalBinDir, shortName + ".dll");
                    if (File.Exists(binCandidate))
                    {
                        return Assembly.LoadFrom(binCandidate);
                    }
                }
            }
            catch
            {
                // 吞掉异常返回 null，交由 CLR 继续标准探测
            }
            finally
            {
                _resolveDepth--;
            }

            return null;
        }
    }
}
"@
    Add-Type -TypeDefinition $csharpCode -Language CSharp | Out-Null
  }

  [TiaMcpStudio.OpennessAssemblyResolver]::Register($OpennessDir, $PortalBinDir)
}

try {
  $target = if ($Session -and $Session.target) { $Session.target } else { Find-OpennessTarget -TargetVersion $Version }

  if ($DryRun) {
    $dryOpennessPath = if ($target) { $target.opennessDir } else { "PublicAPI\V$Version" }
    Write-JsonResult @{
      ok = $true
      dryRun = $true
      action = $Action
      version = ($Version -replace '^[^\d]*', '')
      opennessPath = $dryOpennessPath
      registryDetected = ($null -ne $target)
      params = @{
        projectPath = $ProjectPath
        blockName = $BlockName
        outputPath = $OutputPath
        sourcePath = $SourcePath
        targetName = $TargetName
        ipAddress = $IpAddress
        subnetMask = $SubnetMask
        deviceName = $DeviceName
      }
      message = "Dry-Run 自检通过，已生成 V$Version Openness 动作 [$Action] 的执行计划。"
    }
    return
  }

  if (-not $target) {
    Write-JsonResult @{
      ok = $false
      action = $Action
      version = $Version
      error = "未在注册表找到 TIA Portal V$Version 的 Openness PublicAPI 程序集。"
    }
    return
  }

  if ($Session -and $Session.assembly) {
    $baseAsm = $Session.assembly
    $loadedAssemblies = $Session.loadedAssemblies
  } else {
    Register-OpennessResolver -OpennessDir $target.opennessDir -PortalBinDir $target.portalBinDir

    $baseAsm = [System.Reflection.Assembly]::LoadFrom($target.baseDllPath)
    $loadedAssemblies = @($baseAsm.GetName().Name)
    foreach ($extraName in @('Siemens.Engineering.Step7.dll', 'Siemens.Engineering.Hmi.dll')) {
      $extraDll = Join-Path $target.opennessDir $extraName
      if (Test-Path $extraDll) {
        $extraAsm = [System.Reflection.Assembly]::LoadFrom($extraDll)
        $loadedAssemblies += $extraAsm.GetName().Name
      }
    }
    if ($Session) {
      if ($baseAsm.GetName().Version.ToString() -ne '16.0.0.0') {
        throw 'The persistent worker requires Siemens.Engineering 16.0.0.0.'
      }
      $Session.target = $target
      $Session.assembly = $baseAsm
      $Session.loadedAssemblies = $loadedAssemblies
    }
  }

  $tiaPortalType = $baseAsm.GetType('Siemens.Engineering.TiaPortal', $false)

  if ($Action -eq 'probe') {
    $procCount = @(Get-Process -Name 'Siemens.Automation.Portal' -ErrorAction SilentlyContinue).Count
    $token = ($baseAsm.GetName().GetPublicKeyToken() | ForEach-Object { $_.ToString('x2') }) -join ''
    Write-JsonResult @{
      ok = $true
      action = 'probe'
      version = $target.version
      assemblyVersion = $target.assemblyVersion
      publicKeyToken = $token
      opennessPath = $target.opennessDir
      baseDllPath = $target.baseDllPath
      loadedAssemblies = $loadedAssemblies
      tiaPortalTypeAvailable = ($null -ne $tiaPortalType)
      runningProcessCount = $procCount
    }
    return
  }

  $useV16Session = $target.version -eq '16'
  if ($Action -in @('scaffold_project','session_start','build_and_import_scl','import_hmi_tags','import_hmi_screen','compile_hmi','build_lad_block','build_classic_hmi') -and -not $useV16Session) {
    throw "$Action requires TIA Portal V16."
  }
  $owned = $Headless -or $Session -or ($useV16Session -and $Action -eq 'scaffold_project')
  $processes = @()
  if ($tiaPortalType -and (-not $owned -or $Action -eq 'list_projects')) {
    try {
      $processes = @($tiaPortalType::GetProcesses())
    } catch {
      if (-not ($useV16Session -and ($ProjectPath -or $Action -eq 'create_project'))) { throw }
    }
  }

  if ($Action -eq 'list_projects') {
    $items = @()
    foreach ($proc in $processes) {
      $projPath = ''
      $tiaInst = $null
      try {
        $tiaInst = $proc.Attach()
        if ($tiaInst -and $tiaInst.Projects.Count -gt 0) {
          $projPath = [string]$tiaInst.Projects[0].Path.FullName
        }
      } catch {
      } finally {
        if ($tiaInst -is [System.IDisposable]) {
          try { $tiaInst.Dispose() } catch {}
        }
      }
      $items += @{
        id = [int]$proc.Id
        mode = [string]$proc.Mode
        tiaVersion = $target.version
        projectPath = $projPath
      }
    }
    Write-JsonResult @{
      ok = $true
      action = 'list_projects'
      version = $target.version
      projects = $items
    }
    return
  }

  $portal = $null
  $project = $null
  if (-not $owned -and $useV16Session -and $ProjectPath -and $Action -ne 'create_project') {
    $requestedPath = [IO.Path]::GetFullPath($ProjectPath)
    foreach ($proc in $processes) {
      $candidate = $null
      try {
        $candidate = $proc.Attach()
        foreach ($openedProject in $candidate.Projects) {
          if ($openedProject.Path.FullName -eq $requestedPath) {
            $portal = $candidate
            $project = $openedProject
            break
          }
        }
      } catch {
        continue
      } finally {
        if ($candidate -and -not $portal) { $candidate.Dispose() }
      }
      if ($portal) { break }
    }
    $owned = -not $portal
  } elseif ($useV16Session -and $processes.Count -eq 0 -and $Action -eq 'create_project') {
    $owned = $true
  }
  if ($processes.Count -eq 0 -and -not $owned) {
    Write-JsonResult @{
      ok = $false
      action = $Action
      version = $target.version
      error = '当前未检测到运行中的 TIA Portal Openness 进程，请先启动博途并打开目标工程。'
    }
    return
  }

  if ($Session -and $Session.portal) {
    $portal = $Session.portal
    $project = $Session.project
  } elseif ($owned) {
    $modeType = $baseAsm.GetType('Siemens.Engineering.TiaPortalMode', $true)
    $mode = [Enum]::Parse($modeType, 'WithoutUserInterface')
    $portal = [Activator]::CreateInstance($tiaPortalType, @($mode))
  } elseif (-not $portal) {
    $portal = $processes[0].Attach()
  }
  try {

  if ($Session -and -not $Session.portal) {
    $Session.portalId = $portal.GetCurrentProcess().Id
    $Session.job = [V16PortalProcessJob]::new($Session.portalId)
    $Session.portal = $portal
  }

  if ($Session -and $project -and $Action -eq 'create_project') {
    throw 'Close the persistent V16 session before creating another project.'
  }
  if ($owned -and $ProjectPath -and $Action -notin @('create_project', 'scaffold_project')) {
    $requestedPath = [IO.Path]::GetFullPath($ProjectPath)
    if ($project -and $project.Path.FullName -ne $requestedPath) {
      throw "The persistent V16 session has another project open: $($project.Path.FullName)"
    }
    if (-not $project) {
      $project = $portal.Projects.Open([IO.FileInfo]$requestedPath)
      if ($Session) { $Session.project = $project }
    }
  }

  if ($Action -eq 'session_start') {
    Write-JsonResult @{
      ok = $true
      action = $Action
      version = $target.version
      assemblyVersion = $baseAsm.GetName().Version.ToString()
      portalId = $portal.GetCurrentProcess().Id
      projectPath = if ($project) { $project.Path.FullName } else { $null }
    }
    return
  }

  if ($Action -eq 'open_project') {
    if (-not $ProjectPath -or -not (Test-Path $ProjectPath)) {
      Write-JsonResult @{
        ok = $false
        action = $Action
        version = $target.version
        error = "工程路径不存在：$ProjectPath"
      }
      return
    }
    $opened = if ($project) { $project } else { $portal.Projects.Open([IO.FileInfo]$ProjectPath) }
    Write-JsonResult @{
      ok = $true
      action = $Action
      version = $target.version
      projectName = [string]$opened.Name
      projectPath = [string]$opened.Path.FullName
    }
    return
  }

  if ($Action -eq 'create_project') {
    $dirInfo = New-Object System.IO.DirectoryInfo($(if ($OutputPath) { $OutputPath } else { Split-Path -Parent $ProjectPath }))
    $projName = if ($TargetName) { $TargetName } else { 'TiaStudioProject' }
    $created = $portal.Projects.Create($dirInfo, $projName)
    if ($Session) { $Session.project = $created }
    if ($owned) { $created.Save() }
    Write-JsonResult @{
      ok = $true
      action = $Action
      version = $target.version
      projectName = [string]$created.Name
      projectPath = [string]$created.Path.FullName
    }
    return
  }

  if ($Action -ne 'scaffold_project' -and $portal.Projects.Count -eq 0) {
    Write-JsonResult @{
      ok = $false
      action = $Action
      version = $target.version
      error = '已连接到 TIA Portal 实例，但当前未打开任何工程。'
    }
    return
  }

  if (-not $project -and $Action -ne 'scaffold_project') { $project = $portal.Projects[0] }
  $incBlocks = ($IncludeBlocks -ne 'false' -and $IncludeBlocks -ne '0')
  $incTags = ($IncludeTags -ne 'false' -and $IncludeTags -ne '0')
  $incDetails = ($IncludeDetails -eq 'true' -or $IncludeDetails -eq '1')

  function Invoke-GenericGetService {
    param($Instance, [Type]$ServiceType)
    if ($null -eq $Instance -or $null -eq $ServiceType) { return $null }
    try {
      $method = $Instance.GetType().GetMethods() |
        Where-Object { $_.Name -eq 'GetService' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 0 } |
        Select-Object -First 1
      if (-not $method) { return $null }
      return $method.MakeGenericMethod($ServiceType).Invoke($Instance, $null)
    } catch {
      return $null
    }
  }

  function Get-SafeProp {
    param($Obj, [string]$PropName)
    if ($null -eq $Obj) { return $null }
    try {
      $p = $Obj.GetType().GetProperty($PropName)
      if ($p) { return $p.GetValue($Obj, $null) }
    } catch {}
    return $null
  }

  function Find-SoftwareInDeviceItems {
    param($Items, [Type]$ContainerType, [int]$Depth = 0)
    $found = @()
    if ($null -eq $Items -or $Depth -gt 12) { return $found }
    foreach ($item in $Items) {
      if ($ContainerType) {
        $svc = Invoke-GenericGetService -Instance $item -ServiceType $ContainerType
        if ($svc) {
          $sw = Get-SafeProp $svc 'Software'
          if ($sw) {
            $swType = $sw.GetType().FullName
            if ($swType -match 'PlcSoftware') {
              $found += @{ kind = 'plc'; software = $sw; itemName = [string](Get-SafeProp $item 'Name') }
            } elseif ($swType -match 'HmiTarget|HmiSoftware') {
              $found += @{ kind = 'hmi'; software = $sw; itemName = [string](Get-SafeProp $item 'Name') }
            }
          }
        }
      }
      $children = Get-SafeProp $item 'DeviceItems'
      if ($children) {
        $found += Find-SoftwareInDeviceItems -Items $children -ContainerType $ContainerType -Depth ($Depth + 1)
      }
    }
    return $found
  }

  function Collect-AllDevicesRecursive {
    param($Proj)
    $all = @()
    foreach ($d in $Proj.Devices) { $all += $d }
    function Walk-DeviceGroups {
      param($Groups, [int]$Depth = 0)
      $res = @()
      if ($null -eq $Groups -or $Depth -gt 12) { return $res }
      foreach ($g in $Groups) {
        $devs = Get-SafeProp $g 'Devices'
        if ($devs) { foreach ($d in $devs) { $res += $d } }
        $subG = Get-SafeProp $g 'Groups'
        if ($subG) { $res += Walk-DeviceGroups -Groups $subG -Depth ($Depth + 1) }
      }
      return $res
    }
    $devGroups = Get-SafeProp $Proj 'DeviceGroups'
    if ($devGroups) { $all += Walk-DeviceGroups -Groups $devGroups }
    return $all
  }

  function Get-AllDeviceItems {
    param($Device)
    foreach ($item in $Device.DeviceItems) {
      $item
      Get-AllDeviceItems $item
    }
  }

  function Find-AllSoftwareTargets {
    param($Proj)
    $containerType = $null
    foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
      $t = $asm.GetType('Siemens.Engineering.HW.Features.SoftwareContainer', $false)
      if ($t) { $containerType = $t; break }
    }
    $plcs = @()
    $hmis = @()
    $allDevices = Collect-AllDevicesRecursive -Proj $Proj
    foreach ($dev in $allDevices) {
      $swList = Find-SoftwareInDeviceItems -Items (Get-SafeProp $dev 'DeviceItems') -ContainerType $containerType
      foreach ($entry in $swList) {
        $swName = [string](Get-SafeProp $entry.software 'Name')
        if ($entry.kind -eq 'plc') {
          $plcs += @{ deviceName = [string]$dev.Name; typeIdentifier = [string]$dev.TypeIdentifier; name = $swName; software = $entry.software }
        } elseif ($entry.kind -eq 'hmi') {
          $hmis += @{ deviceName = [string]$dev.Name; typeIdentifier = [string]$dev.TypeIdentifier; name = $swName; software = $entry.software }
        }
      }
    }
    return @{ devices = $allDevices; plcs = $plcs; hmis = $hmis }
  }

  function Collect-PlcBlocks {
    param($Group, [string]$GroupPath = '', [int]$Depth = 0)
    $results = @()
    if ($null -eq $Group -or $Depth -gt 12) { return $results }
    $blocks = Get-SafeProp $Group 'Blocks'
    if ($blocks) {
      foreach ($b in $blocks) {
        $lang = Get-SafeProp $b 'ProgrammingLanguage'
        $num = Get-SafeProp $b 'Number'
        $cons = Get-SafeProp $b 'IsConsistent'
        $results += @{
          name = [string]$b.Name
          type = [string]$b.GetType().Name
          language = if ($lang) { $lang.ToString() } else { '' }
          number = if ($null -ne $num) { [int]$num } else { $null }
          isConsistent = if ($null -ne $cons) { [bool]$cons } else { $null }
          group = if ($GroupPath) { $GroupPath } else { '/' }
        }
      }
    }
    $subGroups = Get-SafeProp $Group 'Groups'
    if ($subGroups) {
      foreach ($sg in $subGroups) {
        $subPath = if ($GroupPath) { "$GroupPath/$($sg.Name)" } else { [string]$sg.Name }
        $results += Collect-PlcBlocks -Group $sg -GroupPath $subPath -Depth ($Depth + 1)
      }
    }
    return $results
  }

  function Find-PlcBlockByName {
    param($Group, [string]$Name, [int]$Depth = 0)
    if ($null -eq $Group -or -not $Name -or $Depth -gt 12) { return $null }
    $blocks = Get-SafeProp $Group 'Blocks'
    if ($blocks) {
      foreach ($b in $blocks) {
        if ([string]$b.Name -eq $Name -or [string]::Equals([string]$b.Name, $Name, [System.StringComparison]::OrdinalIgnoreCase)) {
          return $b
        }
      }
    }
    $subGroups = Get-SafeProp $Group 'Groups'
    if ($subGroups) {
      foreach ($sg in $subGroups) {
        $hit = Find-PlcBlockByName -Group $sg -Name $Name -Depth ($Depth + 1)
        if ($hit) { return $hit }
      }
    }
    return $null
  }

  function Collect-PlcTagTables {
    param($Group, [string]$GroupPath = '', [bool]$WithTags = $false, [int]$Depth = 0)
    $results = @()
    if ($null -eq $Group -or $Depth -gt 12) { return $results }

    $extractTable = {
      param($Tbl, [string]$Grp, [bool]$IsDefault)
      $item = @{
        name = [string]$Tbl.Name
        group = if ($Grp) { $Grp } else { '/' }
        isDefault = $IsDefault
      }
      $tagsCol = Get-SafeProp $Tbl 'Tags'
      if ($tagsCol) {
        $item.tagCount = [int]$tagsCol.Count
        if ($WithTags) {
          $tagList = @()
          foreach ($tg in $tagsCol) {
            $tagList += @{
              name = [string]$tg.Name
              dataType = [string](Get-SafeProp $tg 'DataTypeName')
              logicalAddress = [string](Get-SafeProp $tg 'LogicalAddress')
              comment = [string](Get-SafeProp $tg 'Comment')
            }
          }
          $item.tags = $tagList
        }
      }
      return $item
    }

    if (-not $GroupPath) {
      $defTbl = Get-SafeProp $Group 'DefaultTagTable'
      if ($defTbl) { $results += (& $extractTable $defTbl '/' $true) }
    }
    $tables = Get-SafeProp $Group 'TagTables'
    if ($tables) {
      foreach ($t in $tables) { $results += (& $extractTable $t $GroupPath $false) }
    }
    $subGroups = Get-SafeProp $Group 'Groups'
    if ($subGroups) {
      foreach ($sg in $subGroups) {
        $subPath = if ($GroupPath) { "$GroupPath/$($sg.Name)" } else { [string]$sg.Name }
        $results += Collect-PlcTagTables -Group $sg -GroupPath $subPath -WithTags $WithTags -Depth ($Depth + 1)
      }
    }
    return $results
  }

  function Collect-PlcUdts {
    param($Group, [string]$GroupPath = '', [int]$Depth = 0)
    $results = @()
    if ($null -eq $Group -or $Depth -gt 12) { return $results }
    $types = Get-SafeProp $Group 'Types'
    if ($types) {
      foreach ($tp in $types) {
        $results += @{
          name = [string]$tp.Name
          group = if ($GroupPath) { $GroupPath } else { '/' }
        }
      }
    }
    $subGroups = Get-SafeProp $Group 'Groups'
    if ($subGroups) {
      foreach ($sg in $subGroups) {
        $subPath = if ($GroupPath) { "$GroupPath/$($sg.Name)" } else { [string]$sg.Name }
        $results += Collect-PlcUdts -Group $sg -GroupPath $subPath -Depth ($Depth + 1)
      }
    }
    return $results
  }

  function Collect-HmiInfo {
    param($HmiSw, [bool]$WithDetails = $false, [int]$Depth = 0)
    $screens = @()
    $hmiTags = @()

    function Walk-Screens {
      param($Folder, [string]$FolderPath = '', [int]$D = 0)
      $out = @()
      if ($null -eq $Folder -or $D -gt 12) { return $out }
      $scCol = Get-SafeProp $Folder 'Screens'
      if ($scCol) {
        foreach ($sc in $scCol) {
          $out += @{
            name = [string]$sc.Name
            folder = if ($FolderPath) { $FolderPath } else { '/' }
          }
        }
      }
      $subF = Get-SafeProp $Folder 'Folders'
      if ($subF) {
        foreach ($sf in $subF) {
          $sp = if ($FolderPath) { "$FolderPath/$($sf.Name)" } else { [string]$sf.Name }
          $out += Walk-Screens -Folder $sf -FolderPath $sp -D ($D + 1)
        }
      }
      return $out
    }

    $scRoot = Get-SafeProp $HmiSw 'ScreenFolder'
    if ($scRoot) { $screens = Walk-Screens -Folder $scRoot }

    $tagFolder = Get-SafeProp $HmiSw 'TagFolder'
    if ($tagFolder) {
      $defTagTbl = Get-SafeProp $tagFolder 'DefaultTagTable'
      if ($defTagTbl) {
        $tCol = Get-SafeProp $defTagTbl 'Tags'
        $hmiTags += @{ name = [string]$defTagTbl.Name; isDefault = $true; tagCount = $(if ($tCol) { [int]$tCol.Count } else { 0 }) }
      }
      $tbls = Get-SafeProp $tagFolder 'TagTables'
      if ($tbls) {
        foreach ($t in $tbls) {
          $tCol = Get-SafeProp $t 'Tags'
          $hmiTags += @{ name = [string]$t.Name; isDefault = $false; tagCount = $(if ($tCol) { [int]$tCol.Count } else { 0 }) }
        }
      }
    }
    return @{ screens = $screens; tagTables = $hmiTags }
  }

  function Flatten-CompileMsg {
    param($Msg, [string]$OwnerName = 'PLC', [int]$Depth = 0)
    $out = @()
    if ($null -eq $Msg -or $Depth -gt 12) { return $out }
    $st = [string](Get-SafeProp $Msg 'State')
    $desc = [string](Get-SafeProp $Msg 'Description')
    $p = [string](Get-SafeProp $Msg 'Path')
    if ($desc -and $desc.Trim() -ne '') {
      $out += @{ state = $st; owner = $OwnerName; path = $p; description = $desc }
    }
    $kids = Get-SafeProp $Msg 'Messages'
    if ($kids) {
      foreach ($k in $kids) { $out += Flatten-CompileMsg -Msg $k -OwnerName $OwnerName -Depth ($Depth + 1) }
    }
    return $out
  }

  function Get-CompileMessageTree {
    param($Message)
    return @{
      state = [string]$Message.State
      path = [string]$Message.Path
      description = [string]$Message.Description
      children = @(foreach ($child in $Message.Messages) { Get-CompileMessageTree $child })
    }
  }

  function Get-V16CompileResult {
    param($Software, [string]$Name)
    $compiler = Invoke-GenericGetService $Software ([Siemens.Engineering.Compiler.ICompilable])
    if (-not $compiler) { throw "ICompilable is unavailable for $Name." }
    $compiled = $compiler.Compile()
    return @{
      name = $Name
      state = [string]$compiled.State
      errors = $compiled.ErrorCount
      warnings = $compiled.WarningCount
      messages = @(foreach ($msg in $compiled.Messages) { Flatten-CompileMsg -Msg $msg -OwnerName $Name })
      messageTree = @(foreach ($msg in $compiled.Messages) { Get-CompileMessageTree $msg })
    }
  }

  function Select-PrimaryPlc {
    param($Targets, [string]$PreferredName)
    if ($Targets.plcs.Count -eq 0) { return $null }
    if ($PreferredName) {
      $hit = $Targets.plcs | Where-Object { $_.name -eq $PreferredName -or $_.deviceName -eq $PreferredName } | Select-Object -First 1
      if ($hit) { return $hit }
    }
    return $Targets.plcs[0]
  }

  if ($Action -eq 'scaffold_project') {
    . (Join-Path $PSScriptRoot 'v16-scaffold.ps1')
    Write-JsonResult (Invoke-V16Scaffold $portal $SpecPath)
    return
  }
  if ($Action -in @('build_and_import_scl','import_hmi_tags','import_hmi_screen','compile_hmi','build_lad_block','build_classic_hmi')) {
    . (Join-Path $PSScriptRoot 'v16-project-actions.ps1')
    $saveRequested = $Save -eq 'true'
    $result = switch ($Action) {
      'build_and_import_scl' { Invoke-V16SclBuild }
      'build_lad_block' { Invoke-V16LadBuild }
      'build_classic_hmi' { Invoke-V16HmiBuild }
      default { Invoke-V16HmiAction }
    }
    $result.action = $Action
    $result.version = $target.version
    $result.projectName = [string]$project.Name
    Write-JsonResult $result
    return
  }

  switch ($Action) {
    'get_tree' {
      $targets = Find-AllSoftwareTargets -Proj $project
      $devices = @()
      $totalBlocks = 0
      $totalTagTables = 0
      $totalUdts = 0

      foreach ($dev in $targets.devices) {
        $devName = [string]$dev.Name
        $devEntry = @{
          name = $devName
          typeIdentifier = [string]$dev.TypeIdentifier
        }

        $plcMatch = $targets.plcs | Where-Object { $_.deviceName -eq $devName } | Select-Object -First 1
        if ($plcMatch) {
          $plcSw = $plcMatch.software
          $blocks = if ($incBlocks) { Collect-PlcBlocks -Group (Get-SafeProp $plcSw 'BlockGroup') } else { @() }
          $tagTables = if ($incTags) { Collect-PlcTagTables -Group (Get-SafeProp $plcSw 'TagTableGroup') -WithTags $incDetails } else { @() }
          $udts = if ($incBlocks) { Collect-PlcUdts -Group (Get-SafeProp $plcSw 'TypeGroup') } else { @() }
          $totalBlocks += $blocks.Count
          $totalTagTables += $tagTables.Count
          $totalUdts += $udts.Count
          $devEntry.plcSoftware = @{
            name = $plcMatch.name
            blocks = $blocks
            tagTables = $tagTables
            udts = $udts
          }
        }

        $hmiMatch = $targets.hmis | Where-Object { $_.deviceName -eq $devName } | Select-Object -First 1
        if ($hmiMatch) {
          $hmiInfo = Collect-HmiInfo -HmiSw $hmiMatch.software -WithDetails $incDetails
          $devEntry.hmiTarget = @{
            name = $hmiMatch.name
            screens = $hmiInfo.screens
            tagTables = $hmiInfo.tagTables
          }
        }
        $devices += $devEntry
      }

      Write-JsonResult @{
        ok = $true
        action = 'get_tree'
        version = $target.version
        projectName = [string]$project.Name
        projectPath = [string]$project.Path.FullName
        includeBlocks = $incBlocks
        includeTags = $incTags
        includeDetails = $incDetails
        summary = @{
          deviceCount = $devices.Count
          plcCount = $targets.plcs.Count
          hmiCount = $targets.hmis.Count
          blockCount = $totalBlocks
          tagTableCount = $totalTagTables
          udtCount = $totalUdts
        }
        devices = $devices
      }
    }
    'export_block' {
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'export_block'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $allBlocks = Collect-PlcBlocks -Group (Get-SafeProp $plcItem.software 'BlockGroup')
      $targetBlockName = if ($BlockName) { $BlockName } else { $TargetName }
      $blockObj = Find-PlcBlockByName -Group (Get-SafeProp $plcItem.software 'BlockGroup') -Name $targetBlockName
      if (-not $blockObj) {
        Write-JsonResult @{
          ok = $false
          action = 'export_block'
          version = $target.version
          blockName = $targetBlockName
          availableBlocks = @($allBlocks | ForEach-Object { $_.name })
          error = "未找到程序块 '$targetBlockName'，请从 availableBlocks 中选择真实块名重试。"
        }
        break
      }
      $exportFile = if ($OutputPath) { $OutputPath } else { Join-Path ([System.IO.Path]::GetTempPath()) ("tia_export_" + [string]$blockObj.Name + "_" + [Guid]::NewGuid().ToString('N').Substring(0, 8) + ".xml") }
      $exportDir = Split-Path -Parent $exportFile
      if ($exportDir -and -not (Test-Path $exportDir)) { New-Item -ItemType Directory -Force -Path $exportDir | Out-Null }
      if (Test-Path $exportFile) { Remove-Item $exportFile -Force }

      $exportOptType = $null
      foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        $t = $asm.GetType('Siemens.Engineering.ExportOptions', $false)
        if ($t) { $exportOptType = $t; break }
      }
      $withDefaults = if ($exportOptType) { [System.Enum]::Parse($exportOptType, 'WithDefaults') } else { 1 }
      $shouldAutoCompile = ($AutoCompile -ne 'false' -and $AutoCompile -ne '0')
      $autoCompiled = $false

      $compileTargetForExport = {
        $compileType = $null
        foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
          $t = $asm.GetType('Siemens.Engineering.Compiler.ICompilable', $false)
          if ($t) { $compileType = $t; break }
        }
        $compiler = $null
        if ($compileType) {
          $compiler = Invoke-GenericGetService -Instance $blockObj -ServiceType $compileType
          if (-not $compiler) {
            $compiler = Invoke-GenericGetService -Instance $plcItem.software -ServiceType $compileType
          }
        }
        if (-not $compiler) {
          return @{ ok = $false; errors = @(@{ state = 'Error'; description = '未找到 ICompilable 编译服务，无法自动编译不一致块。' }) }
        }
        $cRes = $compiler.Compile()
        $cState = [string](Get-SafeProp $cRes 'State')
        $cErrors = @()
        foreach ($m in (Get-SafeProp $cRes 'Messages')) {
          foreach ($flat in (Flatten-CompileMsg -Msg $m -OwnerName $targetBlockName)) {
            if ($flat.state -eq 'Error') { $cErrors += $flat }
          }
        }
        return @{ ok = ($cState -ne 'Error' -and $cErrors.Count -eq 0); errors = $cErrors }
      }

      $isConsistent = Get-SafeProp $blockObj 'IsConsistent'
      if ($isConsistent -eq $false -and $shouldAutoCompile) {
        $compOutcome = & $compileTargetForExport
        $autoCompiled = $true
        if (-not $compOutcome.ok) {
          Write-JsonResult @{
            ok = $false
            action = 'export_block'
            version = $target.version
            blockName = [string]$blockObj.Name
            autoCompiled = $true
            compileErrors = $compOutcome.errors
            error = "程序块 '$([string]$blockObj.Name)' 处于不一致状态且自动编译失败。"
          }
          break
        }
      }

      try {
        $blockObj.Export((New-Object System.IO.FileInfo($exportFile)), $withDefaults)
      } catch {
        $errMsg = $_.Exception.Message
        if ($shouldAutoCompile -and -not $autoCompiled -and ($errMsg -match 'inconsistent|consistent|一致')) {
          $compOutcome = & $compileTargetForExport
          $autoCompiled = $true
          if (-not $compOutcome.ok) {
            Write-JsonResult @{
              ok = $false
              action = 'export_block'
              version = $target.version
              blockName = [string]$blockObj.Name
              autoCompiled = $true
              compileErrors = $compOutcome.errors
              error = "程序块 '$([string]$blockObj.Name)' 导出前自动编译失败。"
            }
            break
          }
          if (Test-Path $exportFile) { Remove-Item $exportFile -Force }
          $blockObj.Export((New-Object System.IO.FileInfo($exportFile)), $withDefaults)
        } else {
          throw
        }
      }

      $xmlText = [System.IO.File]::ReadAllText($exportFile, [System.Text.Encoding]::UTF8)
      $truncated = $false
      if ($xmlText.Length -gt 80000) {
        $xmlText = $xmlText.Substring(0, 80000)
        $truncated = $true
      }
      Write-JsonResult @{
        ok = $true
        action = 'export_block'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        blockName = [string]$blockObj.Name
        blockType = [string]$blockObj.GetType().Name
        language = [string](Get-SafeProp $blockObj 'ProgrammingLanguage')
        filePath = $exportFile
        autoCompiled = $autoCompiled
        truncated = $truncated
        xmlContent = $xmlText
      }
    }
    'export_tags' {
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'export_tags'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $tagTables = Collect-PlcTagTables -Group (Get-SafeProp $plcItem.software 'TagTableGroup') -WithTags $true
      if ($TargetName) {
        $tagTables = @($tagTables | Where-Object { $_.name -eq $TargetName })
      }
      Write-JsonResult @{
        ok = $true
        action = 'export_tags'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        tagTables = $tagTables
      }
    }
    'export_udt' {
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'export_udt'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $udts = Collect-PlcUdts -Group (Get-SafeProp $plcItem.software 'TypeGroup')
      Write-JsonResult @{
        ok = $true
        action = 'export_udt'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        udts = $udts
      }
    }
    'export_hmi' {
      $targets = Find-AllSoftwareTargets -Proj $project
      $hmiList = @()
      foreach ($h in $targets.hmis) {
        $info = Collect-HmiInfo -HmiSw $h.software -WithDetails $true
        $hmiList += @{
          deviceName = $h.deviceName
          name = $h.name
          screens = $info.screens
          tagTables = $info.tagTables
        }
      }
      Write-JsonResult @{
        ok = $true
        action = 'export_hmi'
        version = $target.version
        projectName = [string]$project.Name
        hmis = $hmiList
      }
    }
    'import_scl' {
      if (-not $SourcePath -or -not (Test-Path $SourcePath)) {
        Write-JsonResult @{ ok = $false; action = 'import_scl'; version = $target.version; error = "SCL 源文件不存在：$SourcePath" }
        break
      }
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'import_scl'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $extGroup = Get-SafeProp $plcItem.software 'ExternalSourceGroup'
      $srcName = [System.IO.Path]::GetFileNameWithoutExtension($SourcePath)
      $existing = $extGroup.ExternalSources | Where-Object { $_.Name -eq $srcName } | Select-Object -First 1
      if ($existing) { $existing.Delete() }
      $extSrc = $extGroup.ExternalSources.CreateFromFile($srcName, (Resolve-Path $SourcePath).Path)
      $null = $extSrc.GenerateBlocksFromSource()
      Write-JsonResult @{
        ok = $true
        action = 'import_scl'
        version = $target.version
        projectName = [string]$project.Name
        sourceName = $srcName
        generated = $true
        message = "SCL 外部源码 [$srcName] 已导入并生成程序块。"
      }
    }
    'import_block_xml' {
      if (-not $SourcePath -or -not (Test-Path $SourcePath)) {
        Write-JsonResult @{ ok = $false; action = 'import_block_xml'; version = $target.version; error = "XML 源文件不存在：$SourcePath" }
        break
      }
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'import_block_xml'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $impOptType = $null
      foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        $t = $asm.GetType('Siemens.Engineering.ImportOptions', $false)
        if ($t) { $impOptType = $t; break }
      }
      $overrideOpt = if ($impOptType) { [System.Enum]::Parse($impOptType, 'Override') } else { 1 }
      $null = $plcItem.software.BlockGroup.Blocks.Import((New-Object System.IO.FileInfo((Resolve-Path $SourcePath).Path)), $overrideOpt)
      Write-JsonResult @{
        ok = $true
        action = 'import_block_xml'
        version = $target.version
        projectName = [string]$project.Name
        sourcePath = $SourcePath
        message = 'XML 程序块已导入（Override 模式）。'
      }
    }
    'compile' {
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'compile'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $compileType = $null
      foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        $t = $asm.GetType('Siemens.Engineering.Compiler.ICompilable', $false)
        if ($t) { $compileType = $t; break }
      }
      $compiler = Invoke-GenericGetService -Instance $plcItem.software -ServiceType $compileType
      if (-not $compiler) {
        Write-JsonResult @{ ok = $false; action = 'compile'; version = $target.version; error = '未在 PlcSoftware 上找到 ICompilable 编译服务。' }
        break
      }
      $cRes = $compiler.Compile()
      $state = [string](Get-SafeProp $cRes 'State')
      $msgList = @()
      $errCount = 0
      $warnCount = 0
      foreach ($m in (Get-SafeProp $cRes 'Messages')) {
        foreach ($flat in (Flatten-CompileMsg -Msg $m -OwnerName $plcItem.name)) {
          if ($flat.state -eq 'Error') { $errCount++ }
          elseif ($flat.state -eq 'Warning') { $warnCount++ }
          $msgList += $flat
        }
      }
      Write-JsonResult @{
        ok = ($state -ne 'Error')
        action = 'compile'
        version = $target.version
        projectName = [string]$project.Name
        state = $state
        errors = $errCount
        warnings = $warnCount
        messages = $msgList
      }
    }
    'save' {
      Save-OpennessProject
      Write-JsonResult @{
        ok = $true
        action = 'save'
        version = $target.version
        projectName = [string]$project.Name
        message = '工程已保存。'
      }
    }
    'archive_project' {
      Save-OpennessProject
      $projDir = $project.Path.Directory.FullName
      $defaultParent = if ($project.Path.Directory.Parent) { $project.Path.Directory.Parent.FullName } else { [System.IO.Path]::GetTempPath() }
      $defaultArchiveRoot = Join-Path $defaultParent 'TIA_Archives'

      $requestedDir = if ($OutputPath) { Split-Path -Parent $OutputPath } else { $defaultArchiveRoot }
      if (-not $requestedDir) { $requestedDir = $defaultArchiveRoot }
      # 严格避开当前工程目录及其子目录，防止报“项目目录已存在，无法保存”
      $normProj = [System.IO.Path]::GetFullPath($projDir).TrimEnd('\').ToLowerInvariant()
      $normReq = [System.IO.Path]::GetFullPath($requestedDir).TrimEnd('\').ToLowerInvariant()
      if ($normReq -eq $normProj -or $normReq.StartsWith($normProj + '\')) {
        $requestedDir = Join-Path ([System.IO.Path]::GetTempPath()) 'TIA_Archives'
      }
      if (-not (Test-Path $requestedDir)) {
        New-Item -ItemType Directory -Force -Path $requestedDir | Out-Null
      }

      $archiveDir = New-Object System.IO.DirectoryInfo($requestedDir)
      $stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
      $archiveName = if ($OutputPath) { Split-Path -Leaf $OutputPath } else { "$($project.Name)_$stamp.zap$($target.version)" }
      if (-not $archiveName.EndsWith(".zap$($target.version)")) {
        $archiveName = "$archiveName.zap$($target.version)"
      }
      $project.Archive($archiveDir, $archiveName, [Siemens.Engineering.ProjectArchivationMode]::Compressed)
      Write-JsonResult @{
        ok = $true
        action = 'archive_project'
        version = $target.version
        projectName = [string]$project.Name
        mode = 'Compressed'
        archivePath = (Join-Path $archiveDir.FullName $archiveName)
      }
    }
    'list_hardware' {
      $hw = @()
      foreach ($dev in (Collect-AllDevicesRecursive -Proj $project)) {
        $items = @()
        foreach ($item in (Get-SafeProp $dev 'DeviceItems')) {
          $items += @{
            name = [string]$item.Name
            classification = [string](Get-SafeProp $item 'Classification')
          }
        }
        $hw += @{
          deviceName = [string]$dev.Name
          typeIdentifier = [string](Get-SafeProp $dev 'TypeIdentifier')
          items = $items
        }
      }
      Write-JsonResult @{
        ok = $true
        action = 'list_hardware'
        version = $target.version
        projectName = [string]$project.Name
        hardware = $hw
      }
    }
    'import_tags' {
      if (-not $SourcePath -or -not (Test-Path $SourcePath)) {
        Write-JsonResult @{ ok = $false; action = 'import_tags'; version = $target.version; error = "变量表 XML 源文件不存在：$SourcePath" }
        break
      }
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'import_tags'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $impOptType = $null
      foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        $t = $asm.GetType('Siemens.Engineering.ImportOptions', $false)
        if ($t) { $impOptType = $t; break }
      }
      $overrideOpt = if ($impOptType) { [System.Enum]::Parse($impOptType, 'Override') } else { 1 }
      $null = $plcItem.software.TagTableGroup.TagTables.Import((New-Object System.IO.FileInfo((Resolve-Path $SourcePath).Path)), $overrideOpt)
      Write-JsonResult @{ ok = $true; action = 'import_tags'; version = $target.version; projectName = [string]$project.Name; sourcePath = $SourcePath; message = '变量表 XML 已导入。' }
    }
    'import_udt' {
      if (-not $SourcePath -or -not (Test-Path $SourcePath)) {
        Write-JsonResult @{ ok = $false; action = 'import_udt'; version = $target.version; error = "UDT XML 源文件不存在：$SourcePath" }
        break
      }
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'import_udt'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $impOptType = $null
      foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        $t = $asm.GetType('Siemens.Engineering.ImportOptions', $false)
        if ($t) { $impOptType = $t; break }
      }
      $overrideOpt = if ($impOptType) { [System.Enum]::Parse($impOptType, 'Override') } else { 1 }
      $null = $plcItem.software.TypeGroup.Types.Import((New-Object System.IO.FileInfo((Resolve-Path $SourcePath).Path)), $overrideOpt)
      Write-JsonResult @{ ok = $true; action = 'import_udt'; version = $target.version; projectName = [string]$project.Name; sourcePath = $SourcePath; message = 'UDT XML 已导入。' }
    }
    'set_profinet' {
      $devFilter = if ($DeviceName) { $DeviceName } else { $TargetName }
      $updated = $false
      $netSvcType = $null
      foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        $t = $asm.GetType('Siemens.Engineering.HW.Features.NetworkInterface', $false)
        if ($t) { $netSvcType = $t; break }
      }
      foreach ($dev in (Collect-AllDevicesRecursive -Proj $project)) {
        if ($devFilter -and $dev.Name -ne $devFilter) { continue }
        $items = if ($useV16Session) { Get-AllDeviceItems $dev } else { Get-SafeProp $dev 'DeviceItems' }
        foreach ($item in $items) {
          if (-not $netSvcType) { continue }
          $netIf = Invoke-GenericGetService -Instance $item -ServiceType $netSvcType
          if ($netIf -and $netIf.Nodes -and $netIf.Nodes.Count -gt 0) {
            if ($useV16Session -and [string]$netIf.InterfaceType -ne 'Ethernet') { continue }
            $node = $netIf.Nodes[0]
            if ($IpAddress) { $node.SetAttribute('Address', $IpAddress) }
            if ($SubnetMask) { $node.SetAttribute('SubnetMask', $SubnetMask) }
            if ($DeviceName) { try { $node.SetAttribute('PnDeviceName', $DeviceName) } catch {} }
            if ($useV16Session -and (
              ($IpAddress -and [string]$node.GetAttribute('Address') -ne $IpAddress) -or
              ($SubnetMask -and [string]$node.GetAttribute('SubnetMask') -ne $SubnetMask)
            )) {
              throw 'V16 PROFINET node readback differs from the requested address or subnet mask.'
            }
            $updated = $true
            break
          }
        }
        if ($updated) { break }
      }
      Write-JsonResult @{
        ok = $updated
        action = 'set_profinet'
        version = $target.version
        projectName = [string]$project.Name
        deviceName = $devFilter
        ipAddress = $IpAddress
        subnetMask = $SubnetMask
        message = $(if ($updated) { 'PROFINET 网络参数已写入。' } else { "未找到设备 [$devFilter] 的 PROFINET NetworkInterface 节点。" })
      }
    }
    'get_cross_references' {
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'get_cross_references'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }

      $targetBlockName = if ($BlockName) { $BlockName } else { $TargetName }
      $blockObj = $null
      if ($targetBlockName) {
        $blockObj = Find-PlcBlockByName -Group (Get-SafeProp $plcItem.software 'BlockGroup') -Name $targetBlockName
      }

      $references = @()
      $methodUsed = ''

      # 1. 优先尝试 Siemens.Engineering.CrossReference.CrossReferenceService
      $xrefSvcType = $null
      foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        $t = $asm.GetType('Siemens.Engineering.CrossReference.CrossReferenceService', $false)
        if ($t) { $xrefSvcType = $t; break }
      }

      $serviceTarget = if ($blockObj) { $blockObj } else { $plcItem.software }
      if ($xrefSvcType -and $serviceTarget) {
        try {
          $xrefSvc = Invoke-GenericGetService -Instance $serviceTarget -ServiceType $xrefSvcType
          if ($xrefSvc) {
            $rawXrefs = $null
            $filterType = $null
            foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
              $ft = $asm.GetType('Siemens.Engineering.CrossReference.CrossReferenceFilter', $false)
              if ($ft) { $filterType = $ft; break }
            }
            try {
              if ($filterType) {
                $allFilter = [System.Enum]::Parse($filterType, 'AllObjects')
                $rawXrefs = $xrefSvc.GetCrossReferences($allFilter)
              } else {
                $rawXrefs = $xrefSvc.GetCrossReferences()
              }
            } catch {
              try { $rawXrefs = $xrefSvc.GetCrossReferences() } catch {}
            }

            if ($rawXrefs) {
              $sourcesProp = Get-SafeProp $rawXrefs 'Sources'
              $itemsToScan = if ($sourcesProp) { $sourcesProp } else { $rawXrefs }
              foreach ($src in $itemsToScan) {
                $srcName = [string](Get-SafeProp $src 'Name')
                $srcType = [string](Get-SafeProp $src 'TypeName')
                $refsProp = Get-SafeProp $src 'References'
                if ($refsProp) {
                  foreach ($refItem in $refsProp) {
                    $references += @{
                      source = $srcName
                      sourceType = $srcType
                      target = [string](Get-SafeProp $refItem 'Name')
                      address = [string](Get-SafeProp $refItem 'Address')
                      access = [string](Get-SafeProp $refItem 'Access')
                      location = [string](Get-SafeProp $refItem 'Location')
                    }
                  }
                } elseif ($srcName) {
                  $references += @{
                    source = $srcName
                    sourceType = $srcType
                    target = [string](Get-SafeProp $src 'Target')
                    address = [string](Get-SafeProp $src 'Address')
                    access = [string](Get-SafeProp $src 'Access')
                    location = [string](Get-SafeProp $src 'Location')
                  }
                }
                if ($references.Count -ge 500) { break }
              }
              if ($references.Count -gt 0) {
                $methodUsed = 'CrossReferenceService'
              }
            }
          }
        } catch {}
      }

      # 2. 若 CrossReferenceService 不支持或返回空，自动回退对一致块导出临时 XML 扫描符号引用
      if ($references.Count -eq 0) {
        $methodUsed = 'StaticSymbolFallback'
        $scanBlocks = @()
        if ($blockObj) {
          $scanBlocks = @($blockObj)
        } else {
          $allBlockInfos = Collect-PlcBlocks -Group (Get-SafeProp $plcItem.software 'BlockGroup')
          foreach ($bi in ($allBlockInfos | Select-Object -First 8)) {
            $b = Find-PlcBlockByName -Group (Get-SafeProp $plcItem.software 'BlockGroup') -Name $bi.name
            if ($b) { $scanBlocks += $b }
          }
        }

        $exportOptType = $null
        foreach ($asm in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
          $t = $asm.GetType('Siemens.Engineering.ExportOptions', $false)
          if ($t) { $exportOptType = $t; break }
        }
        $withDefaults = if ($exportOptType) { [System.Enum]::Parse($exportOptType, 'WithDefaults') } else { 1 }

        foreach ($blk in $scanBlocks) {
          if ((Get-SafeProp $blk 'IsConsistent') -eq $false) { continue }
          $tmpXml = Join-Path ([System.IO.Path]::GetTempPath()) ("tia_xref_" + [Guid]::NewGuid().ToString('N').Substring(0, 8) + ".xml")
          try {
            $blk.Export((New-Object System.IO.FileInfo($tmpXml)), $withDefaults)
            if (Test-Path $tmpXml) {
              $xmlBody = [System.IO.File]::ReadAllText($tmpXml, [System.Text.Encoding]::UTF8)
              $seen = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
              $compMatches = [regex]::Matches($xmlBody, '<Component\s+Name="([^"]+)"')
              foreach ($m in $compMatches) {
                $sym = $m.Groups[1].Value.Trim()
                if ($sym -and $seen.Add($sym)) {
                  $references += @{
                    source = [string]$blk.Name
                    sourceType = [string]$blk.GetType().Name
                    target = $sym
                    address = ''
                    access = 'Symbol'
                    location = [string]$blk.Name
                  }
                }
                if ($references.Count -ge 500) { break }
              }
            }
          } catch {
          } finally {
            if (Test-Path $tmpXml) { Remove-Item $tmpXml -Force -ErrorAction SilentlyContinue }
          }
          if ($references.Count -ge 500) { break }
        }
      }

      Write-JsonResult @{
        ok = $true
        action = 'get_cross_references'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        blockName = $targetBlockName
        method = $methodUsed
        count = $references.Count
        references = $references
      }
    }
    'delete_device' {
      $devFilter = if ($DeviceName) { $DeviceName } else { $TargetName }
      if (-not $devFilter) {
        Write-JsonResult @{ ok = $false; action = 'delete_device'; version = $target.version; error = '请指定要删除的设备名称（DeviceName 或 TargetName）。' }
        break
      }
      $allDevs = Collect-AllDevicesRecursive -Proj $project
      $matchedDev = $null
      foreach ($d in $allDevs) {
        if ([string]$d.Name -eq $devFilter -or [string]::Equals([string]$d.Name, $devFilter, [System.StringComparison]::OrdinalIgnoreCase)) {
          $matchedDev = $d
          break
        }
      }
      if (-not $matchedDev) {
        $avail = @($allDevs | ForEach-Object { [string]$_.Name })
        Write-JsonResult @{
          ok = $false
          action = 'delete_device'
          version = $target.version
          deviceName = $devFilter
          availableDevices = $avail
          error = "未找到名为 [$devFilter] 的设备。"
        }
        break
      }
      $deletedName = [string]$matchedDev.Name
      $matchedDev.Delete()
      Write-JsonResult @{
        ok = $true
        action = 'delete_device'
        version = $target.version
        projectName = [string]$project.Name
        deviceName = $deletedName
        message = "设备 [$deletedName] 已从工程中删除。"
      }
    }
    'delete_block' {
      $blkName = if ($BlockName) { $BlockName } else { $TargetName }
      if (-not $blkName) {
        Write-JsonResult @{ ok = $false; action = 'delete_block'; version = $target.version; error = '请指定要删除的程序块名称（BlockName 或 TargetName）。' }
        break
      }
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'delete_block'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $blockObj = Find-PlcBlockByName -Group (Get-SafeProp $plcItem.software 'BlockGroup') -Name $blkName
      if (-not $blockObj) {
        Write-JsonResult @{
          ok = $false
          action = 'delete_block'
          version = $target.version
          plcName = $plcItem.name
          blockName = $blkName
          error = "在 PLC [$($plcItem.name)] 中未找到程序块 [$blkName]。"
        }
        break
      }
      $deletedName = [string]$blockObj.Name
      $blockObj.Delete()
      Write-JsonResult @{
        ok = $true
        action = 'delete_block'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        blockName = $deletedName
        message = "程序块 [$deletedName] 已删除。"
      }
    }
    'delete_tag_table' {
      $tblName = if ($TargetName) { $TargetName } else { $BlockName }
      if (-not $tblName) {
        Write-JsonResult @{ ok = $false; action = 'delete_tag_table'; version = $target.version; error = '请指定要删除的变量表名称（TargetName）。' }
        break
      }
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'delete_tag_table'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }
      $tagGroup = Get-SafeProp $plcItem.software 'TagTableGroup'
      $defTbl = Get-SafeProp $tagGroup 'DefaultTagTable'
      if ($defTbl -and [string]::Equals([string]$defTbl.Name, $tblName, [System.StringComparison]::OrdinalIgnoreCase)) {
        Write-JsonResult @{
          ok = $false
          action = 'delete_tag_table'
          version = $target.version
          plcName = $plcItem.name
          targetName = $tblName
          error = "不能删除 PLC 默认变量表 [$($defTbl.Name)]。"
        }
        break
      }

      function Find-TagTableByName {
        param($Group, [string]$Name, [int]$Depth = 0)
        if ($null -eq $Group -or $Depth -gt 12) { return $null }
        $tbls = Get-SafeProp $Group 'TagTables'
        if ($tbls) {
          foreach ($t in $tbls) {
            if ([string]$t.Name -eq $Name -or [string]::Equals([string]$t.Name, $Name, [System.StringComparison]::OrdinalIgnoreCase)) {
              return $t
            }
          }
        }
        $sgs = Get-SafeProp $Group 'Groups'
        if ($sgs) {
          foreach ($sg in $sgs) {
            $hit = Find-TagTableByName -Group $sg -Name $Name -Depth ($Depth + 1)
            if ($hit) { return $hit }
          }
        }
        return $null
      }

      $matchedTbl = Find-TagTableByName -Group $tagGroup -Name $tblName
      if (-not $matchedTbl) {
        Write-JsonResult @{
          ok = $false
          action = 'delete_tag_table'
          version = $target.version
          plcName = $plcItem.name
          targetName = $tblName
          error = "在 PLC [$($plcItem.name)] 中未找到变量表 [$tblName]。"
        }
        break
      }
      $deletedName = [string]$matchedTbl.Name
      $matchedTbl.Delete()
      Write-JsonResult @{
        ok = $true
        action = 'delete_tag_table'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        targetName = $deletedName
        message = "变量表 [$deletedName] 已删除。"
      }
    }
    'delete_tag' {
      $rawSpec = if ($TargetName) { $TargetName } else { $BlockName }
      if (-not $rawSpec) {
        Write-JsonResult @{ ok = $false; action = 'delete_tag'; version = $target.version; error = '请指定要删除的变量名称（TargetName，支持 "表名::变量名" 或直接传变量名）。' }
        break
      }
      $tableFilter = ''
      $tagFilter = $rawSpec
      if ($rawSpec -match '^(.*)::(.*)$') {
        $tableFilter = $Matches[1].Trim()
        $tagFilter = $Matches[2].Trim()
      } elseif ($BlockName -and $TargetName -and $BlockName -ne $TargetName) {
        $tableFilter = $BlockName.Trim()
        $tagFilter = $TargetName.Trim()
      }

      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'delete_tag'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }

      function Collect-TagTableObjects {
        param($Group, [int]$Depth = 0)
        $list = @()
        if ($null -eq $Group -or $Depth -gt 12) { return $list }
        if ($Depth -eq 0) {
          $dt = Get-SafeProp $Group 'DefaultTagTable'
          if ($dt) { $list += $dt }
        }
        $ts = Get-SafeProp $Group 'TagTables'
        if ($ts) { foreach ($t in $ts) { $list += $t } }
        $sgs = Get-SafeProp $Group 'Groups'
        if ($sgs) { foreach ($sg in $sgs) { $list += Collect-TagTableObjects -Group $sg -Depth ($Depth + 1) } }
        return $list
      }

      $allTables = Collect-TagTableObjects -Group (Get-SafeProp $plcItem.software 'TagTableGroup')
      $matchedTag = $null
      $ownerTableName = ''
      foreach ($tbl in $allTables) {
        if ($tableFilter -and -not [string]::Equals([string]$tbl.Name, $tableFilter, [System.StringComparison]::OrdinalIgnoreCase)) {
          continue
        }
        $tagsCol = Get-SafeProp $tbl 'Tags'
        if (-not $tagsCol) { continue }
        foreach ($tg in $tagsCol) {
          if ([string]$tg.Name -eq $tagFilter -or [string]::Equals([string]$tg.Name, $tagFilter, [System.StringComparison]::OrdinalIgnoreCase)) {
            $matchedTag = $tg
            $ownerTableName = [string]$tbl.Name
            break
          }
        }
        if ($matchedTag) { break }
      }

      if (-not $matchedTag) {
        Write-JsonResult @{
          ok = $false
          action = 'delete_tag'
          version = $target.version
          plcName = $plcItem.name
          targetName = $tagFilter
          tableName = $tableFilter
          error = "在 PLC [$($plcItem.name)] 中未找到变量 [$tagFilter]。"
        }
        break
      }
      $deletedTagName = [string]$matchedTag.Name
      $matchedTag.Delete()
      Write-JsonResult @{
        ok = $true
        action = 'delete_tag'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        tableName = $ownerTableName
        targetName = $deletedTagName
        message = "变量 [$deletedTagName]（表：$ownerTableName）已删除。"
      }
    }
    'delete_udt' {
      $udtName = if ($TargetName) { $TargetName } else { $BlockName }
      if (-not $udtName) {
        Write-JsonResult @{ ok = $false; action = 'delete_udt'; version = $target.version; error = '请指定要删除的 PLC 数据类型（UDT）名称（TargetName）。' }
        break
      }
      $targets = Find-AllSoftwareTargets -Proj $project
      $plcItem = Select-PrimaryPlc -Targets $targets -PreferredName $PlcName
      if (-not $plcItem) {
        Write-JsonResult @{ ok = $false; action = 'delete_udt'; version = $target.version; error = '工程中未找到 PlcSoftware。' }
        break
      }

      function Find-PlcUdtByName {
        param($Group, [string]$Name, [int]$Depth = 0)
        if ($null -eq $Group -or $Depth -gt 12) { return $null }
        $types = Get-SafeProp $Group 'Types'
        if ($types) {
          foreach ($tp in $types) {
            if ([string]$tp.Name -eq $Name -or [string]::Equals([string]$tp.Name, $Name, [System.StringComparison]::OrdinalIgnoreCase)) {
              return $tp
            }
          }
        }
        $sgs = Get-SafeProp $Group 'Groups'
        if ($sgs) {
          foreach ($sg in $sgs) {
            $hit = Find-PlcUdtByName -Group $sg -Name $Name -Depth ($Depth + 1)
            if ($hit) { return $hit }
          }
        }
        return $null
      }

      $matchedUdt = Find-PlcUdtByName -Group (Get-SafeProp $plcItem.software 'TypeGroup') -Name $udtName
      if (-not $matchedUdt) {
        Write-JsonResult @{
          ok = $false
          action = 'delete_udt'
          version = $target.version
          plcName = $plcItem.name
          targetName = $udtName
          error = "在 PLC [$($plcItem.name)] 中未找到 UDT [$udtName]。"
        }
        break
      }
      $deletedUdtName = [string]$matchedUdt.Name
      $matchedUdt.Delete()
      Write-JsonResult @{
        ok = $true
        action = 'delete_udt'
        version = $target.version
        projectName = [string]$project.Name
        plcName = $plcItem.name
        targetName = $deletedUdtName
        message = "PLC 数据类型（UDT）[$deletedUdtName] 已删除。"
      }
    }
  }
  } finally {
    if ((-not $Session -or -not $Session.portal) -and $portal -is [System.IDisposable]) {
      try { $portal.Dispose() } catch {}
    }
  }
} catch {
  Write-JsonResult @{
    ok = $false
    action = $Action
    version = $Version
    error = $_.Exception.Message
  }
  return
}
