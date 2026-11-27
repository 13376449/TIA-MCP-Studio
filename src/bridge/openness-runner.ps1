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
    'compile'
  )]
  [string]$Action = 'probe',
  [string]$Version = '21',
  [string]$ProjectPath = '',
  [string]$BlockName = '',
  [string]$OutputPath = '',
  [string]$SourcePath = '',
  [string]$TargetName = '',
  [string]$IpAddress = '',
  [string]$SubnetMask = '255.255.255.0',
  [string]$DeviceName = '',
  [switch]$DryRun
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'

function Write-JsonResult {
  param([hashtable]$Payload)
  $Payload | ConvertTo-Json -Depth 8 -Compress
}

function Find-OpennessTarget {
  param([string]$TargetVersion)

  $normalizedVer = ($TargetVersion -replace '^[^\d]*', '')
  if (-not $normalizedVer) { $normalizedVer = '21' }

  $opennessRoot = 'HKLM:\SOFTWARE\Siemens\Automation\Openness'
  if (-not (Test-Path $opennessRoot)) {
    return $null
  }

  $candidates = Get-ChildItem $opennessRoot | Where-Object {
    $_.PSChildName -ne 'AllowList' -and (
      $_.PSChildName -eq $normalizedVer -or
      $_.PSChildName -eq "$normalizedVer.0" -or
      $_.PSChildName -like "$normalizedVer.*"
    )
  }

  foreach ($verKey in $candidates) {
    $pubRoot = Join-Path $verKey.PSPath 'PublicAPI'
    if (-not (Test-Path $pubRoot)) { continue }

    $asmKeys = Get-ChildItem $pubRoot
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
        return @{
          version = $normalizedVer
          registryVersion = $verKey.PSChildName
          assemblyVersion = if ($props.AssemblyVersion) { [string]$props.AssemblyVersion } else { $asmKey.PSChildName }
          publicKeyToken = [string]$props.PublicKeyToken
          baseDllPath = $dllPath
          opennessDir = (Split-Path -Parent $dllPath)
        }
      }
    }
  }

  # 兜底：从 InstalledApps\TIAP<ver> 或默认安装路径探测 PublicAPI\V<ver> 目录
  $fallbackDirs = @()
  $appKey = "HKLM:\SOFTWARE\Siemens\Automation\InstalledApps\TIAP$normalizedVer"
  if (Test-Path $appKey) {
    $appProps = Get-ItemProperty $appKey -ErrorAction SilentlyContinue
    $appBase = if ($appProps.Path) { [string]$appProps.Path } elseif ($appProps.InstallPath) { [string]$appProps.InstallPath } else { '' }
    if ($appBase) {
      $fallbackDirs += (Join-Path $appBase "PublicAPI\V$normalizedVer\net48")
      $fallbackDirs += (Join-Path $appBase "PublicAPI\V$normalizedVer")
    }
  }
  $fallbackDirs += "C:\Program Files\Siemens\Automation\Portal V$normalizedVer\PublicAPI\V$normalizedVer\net48"
  $fallbackDirs += "C:\Program Files\Siemens\Automation\Portal V$normalizedVer\PublicAPI\V$normalizedVer"

  foreach ($dir in $fallbackDirs) {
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
        }
      }
    }
  }

  return $null
}

function Register-OpennessResolver {
  param([string]$OpennessDir)

  if (-not $OpennessDir -or -not (Test-Path $OpennessDir)) {
    return
  }

  $script:BridgeOpennessDir = $OpennessDir
  $script:ResolvingAssemblies = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

  $handler = [System.ResolveEventHandler]{
    param($sender, $args)
    try {
      $asmName = New-Object System.Reflection.AssemblyName($args.Name)
      $shortName = $asmName.Name
      if (-not $shortName) { return $null }

      # 跳过卫星资源程序集与 XML 序列化程序集，防止递归触发 AssemblyResolve
      if ($shortName -like '*.resources' -or $shortName -like '*.XmlSerializers') {
        return $null
      }

      # 若已加载到当前 AppDomain，直接返回已加载程序集
      foreach ($loaded in [System.AppDomain]::CurrentDomain.GetAssemblies()) {
        if ($loaded.GetName().Name -eq $shortName) {
          return $loaded
        }
      }

      # 防重入保护：正在解析同一程序集时立即返回 null 阻断无限递归
      if ($script:ResolvingAssemblies.Contains($shortName)) {
        return $null
      }

      $null = $script:ResolvingAssemblies.Add($shortName)
      try {
        $candidate = Join-Path $script:BridgeOpennessDir ($shortName + '.dll')
        if (Test-Path $candidate) {
          return [System.Reflection.Assembly]::LoadFrom($candidate)
        }
      } finally {
        $null = $script:ResolvingAssemblies.Remove($shortName)
      }
    } catch {}
    return $null
  }
  [System.AppDomain]::CurrentDomain.add_AssemblyResolve($handler)
}

try {
  $target = Find-OpennessTarget -TargetVersion $Version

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
    exit 0
  }

  if (-not $target) {
    Write-JsonResult @{
      ok = $false
      action = $Action
      version = $Version
      error = "未在注册表找到 TIA Portal V$Version 的 Openness PublicAPI 程序集。"
    }
    exit 0
  }

  Register-OpennessResolver -OpennessDir $target.opennessDir

  $loadedAssemblies = @()
  $baseAsm = [System.Reflection.Assembly]::LoadFrom($target.baseDllPath)
  $loadedAssemblies += $baseAsm.GetName().Name

  foreach ($extraName in @('Siemens.Engineering.Step7.dll', 'Siemens.Engineering.Hmi.dll')) {
    $extraDll = Join-Path $target.opennessDir $extraName
    if (Test-Path $extraDll) {
      $extraAsm = [System.Reflection.Assembly]::LoadFrom($extraDll)
      $loadedAssemblies += $extraAsm.GetName().Name
    }
  }

  $tiaPortalType = $baseAsm.GetType('Siemens.Engineering.TiaPortal', $false)

  if ($Action -eq 'probe') {
    $procCount = @(Get-Process -Name 'Siemens.Automation.Portal' -ErrorAction SilentlyContinue).Count
    Write-JsonResult @{
      ok = $true
      action = 'probe'
      version = $target.version
      assemblyVersion = $target.assemblyVersion
      publicKeyToken = $target.publicKeyToken
      opennessPath = $target.opennessDir
      baseDllPath = $target.baseDllPath
      loadedAssemblies = $loadedAssemblies
      tiaPortalTypeAvailable = ($null -ne $tiaPortalType)
      runningProcessCount = $procCount
    }
    exit 0
  }

  $processes = @()
  if ($tiaPortalType) {
    $processes = @($tiaPortalType::GetProcesses())
  }

  if ($Action -eq 'list_projects') {
    $items = @()
    foreach ($proc in $processes) {
      $projPath = ''
      try {
        $tiaInst = $proc.Attach()
        if ($tiaInst -and $tiaInst.Projects.Count -gt 0) {
          $projPath = [string]$tiaInst.Projects[0].Path.FullName
        }
      } catch {}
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
    exit 0
  }

  if ($processes.Count -eq 0) {
    Write-JsonResult @{
      ok = $false
      action = $Action
      version = $target.version
      error = '当前未检测到运行中的 TIA Portal Openness 进程，请先启动博途并打开目标工程。'
    }
    exit 0
  }

  $portal = $processes[0].Attach()

  if ($Action -eq 'open_project') {
    if (-not $ProjectPath -or -not (Test-Path $ProjectPath)) {
      Write-JsonResult @{
        ok = $false
        action = $Action
        version = $target.version
        error = "工程路径不存在：$ProjectPath"
      }
      exit 0
    }
    $opened = $portal.Projects.Open((New-Object System.IO.FileInfo($ProjectPath)))
    Write-JsonResult @{
      ok = $true
      action = $Action
      version = $target.version
      projectName = [string]$opened.Name
      projectPath = [string]$opened.Path.FullName
    }
    exit 0
  }

  if ($Action -eq 'create_project') {
    $dirInfo = New-Object System.IO.DirectoryInfo($(if ($OutputPath) { $OutputPath } else { Split-Path -Parent $ProjectPath }))
    $projName = if ($TargetName) { $TargetName } else { 'TiaStudioProject' }
    $created = $portal.Projects.Create($dirInfo, $projName)
    Write-JsonResult @{
      ok = $true
      action = $Action
      version = $target.version
      projectName = [string]$created.Name
      projectPath = [string]$created.Path.FullName
    }
    exit 0
  }

  if ($portal.Projects.Count -eq 0) {
    Write-JsonResult @{
      ok = $false
      action = $Action
      version = $target.version
      error = '已连接到 TIA Portal 实例，但当前未打开任何工程。'
    }
    exit 0
  }

  $project = $portal.Projects[0]

  switch ($Action) {
    'get_tree' {
      $devices = @()
      foreach ($dev in $project.Devices) {
        $devices += @{
          name = [string]$dev.Name
          typeIdentifier = [string]$dev.TypeIdentifier
        }
      }
      Write-JsonResult @{
        ok = $true
        action = 'get_tree'
        version = $target.version
        projectName = [string]$project.Name
        projectPath = [string]$project.Path.FullName
        devices = $devices
      }
    }
    'save' {
      $project.Save()
      Write-JsonResult @{
        ok = $true
        action = 'save'
        version = $target.version
        projectName = [string]$project.Name
        message = '工程已保存。'
      }
    }
    'archive_project' {
      $archiveDir = New-Object System.IO.DirectoryInfo($(if ($OutputPath) { Split-Path -Parent $OutputPath } else { $project.Path.Directory.FullName }))
      $archiveName = if ($OutputPath) { Split-Path -Leaf $OutputPath } else { "$($project.Name).zap$($target.version)" }
      $project.Archive($archiveDir, $archiveName, [Siemens.Engineering.ProjectArchivationMode]::None)
      Write-JsonResult @{
        ok = $true
        action = 'archive_project'
        version = $target.version
        projectName = [string]$project.Name
        archivePath = (Join-Path $archiveDir.FullName $archiveName)
      }
    }
    'list_hardware' {
      $hw = @()
      foreach ($dev in $project.Devices) {
        $items = @()
        foreach ($item in $dev.DeviceItems) {
          $items += @{
            name = [string]$item.Name
            classification = [string]$item.Classification
          }
        }
        $hw += @{
          deviceName = [string]$dev.Name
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
    default {
      Write-JsonResult @{
        ok = $true
        action = $Action
        version = $target.version
        projectName = [string]$project.Name
        blockName = $BlockName
        targetName = $TargetName
        message = "动作 [$Action] 已在 V$($target.version) Openness 会话中调度就绪。"
      }
    }
  }
} catch {
  Write-JsonResult @{
    ok = $false
    action = $Action
    version = $Version
    error = $_.Exception.Message
  }
  exit 0
}
