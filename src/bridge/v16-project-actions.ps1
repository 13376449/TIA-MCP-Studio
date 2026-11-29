function Select-V16SoftwareTarget {
  param($Candidates, [string]$Name, [string]$Kind)
  $matches = @($Candidates | Where-Object { -not $Name -or $_.name -eq $Name -or $_.deviceName -eq $Name })
  if ($matches.Count -eq 0) { throw "$Kind target not found: $Name" }
  if ($matches.Count -gt 1) { throw "Specify a unique $Kind device or software name." }
  return $matches[0]
}

function Invoke-V16SclBuild {
  $targets = Find-AllSoftwareTargets $project
  $plc = Select-V16SoftwareTarget $targets.plcs $PlcName 'PLC'
  $source = $null
  $result = @{ ok = $false; stage = 'generate'; generated = $false; saved = $false; name = $plc.name }
  $stage = 'generate'
  try {
    try {
      $name = 'scl_' + [Guid]::NewGuid().ToString('N')
      $source = $plc.software.ExternalSourceGroup.ExternalSources.CreateFromFile($name, (Resolve-Path -LiteralPath $SourcePath).Path)
      $blocks = $source.GenerateBlocksFromSource([Siemens.Engineering.SW.ExternalSources.GenerateBlockOption]::None)
      $result.blocks = @(foreach ($block in $blocks) { [string]$block.Name })
      $result.generated = $true
    } finally {
      if ($source) { $source.Delete() }
    }
    $stage = 'compile'
    $compiled = Get-V16CompileResult $plc.software $plc.name
    foreach ($key in $compiled.Keys) { $result[$key] = $compiled[$key] }
    $result.stage = $stage
    $result.ok = $compiled.errors -eq 0 -and $compiled.state -ne 'Error'
    if ($result.ok -and $saveRequested) {
      $stage = 'save'
      $project.Save()
      $result.saved = $true
    }
  } catch {
    $result.ok = $false
    $result.stage = $stage
    $result.state = 'Error'
    $cause = $_.Exception
    $result.error = $cause.GetBaseException().Message
    if ($stage -eq 'generate' -and $result.error -match '(?i)(\d+)\s*(?:个错误|errors?)\s*[,;，；]\s*(\d+)\s*(?:个警告|warnings?)') {
      $result.errors = [int]$Matches[1]
      $result.warnings = [int]$Matches[2]
    } else {
      $result.errors = 1 + [int]$result.errors
      $result.warnings = [int]$result.warnings
    }
    $result.messages = @($result.messages | Where-Object { $_ })
    $result.messages += @{
      state = 'Error'; owner = $plc.name; path = $SourcePath; description = $result.error; stage = $stage
    }
    $result.messageTree = @($result.messageTree | Where-Object { $_ })
    $result.messageTree += @{
      state = 'Error'; path = $SourcePath; description = $result.error; children = @()
    }
  }
  return $result
}

function Invoke-V16HmiAction {
  $targets = Find-AllSoftwareTargets $project
  $classic = @($targets.hmis | Where-Object { $_.software -is [Siemens.Engineering.Hmi.HmiTarget] })
  $hmi = Select-V16SoftwareTarget $classic $HmiName 'classic HMI'
  if ($Action -eq 'compile_hmi') {
    $result = Get-V16CompileResult $hmi.software $hmi.name
    $result.ok = $result.errors -eq 0 -and $result.state -ne 'Error'
  } else {
    $file = [IO.FileInfo](Resolve-Path -LiteralPath $SourcePath).Path
    $objects = if ($Action -eq 'import_hmi_tags') {
      $hmi.software.TagFolder.TagTables.Import($file, [Siemens.Engineering.ImportOptions]::Override)
    } else {
      $hmi.software.ScreenFolder.Screens.Import($file, [Siemens.Engineering.ImportOptions]::Override)
    }
    $result = @{ ok = $true; name = $hmi.name; imported = @(foreach ($item in $objects) { [string]$item.Name }) }
  }
  $result.deviceName = $hmi.deviceName
  $result.saved = $false
  if ($result.ok -and $saveRequested) {
    $project.Save()
    $result.saved = $true
  }
  return $result
}
