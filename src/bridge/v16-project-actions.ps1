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
      Save-OpennessProject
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
    Save-OpennessProject
    $result.saved = $true
  }
  return $result
}

function Invoke-V16LadBuild {
  $targets = Find-AllSoftwareTargets $project
  $plc = Select-V16SoftwareTarget $targets.plcs $PlcName 'PLC'
  $rootGroup = $plc.software.BlockGroup
  $existing = Find-PlcBlockByName $rootGroup $BlockName
  $blocks = $rootGroup.Blocks
  if ($existing) { $blocks = $existing.Parent.Blocks }
  $override = [Siemens.Engineering.ImportOptions]::Override
  $result = @{ ok = $false; stage = 'import'; imported = @(); compiled = $false; saved = $false; blockName = $BlockName; name = $plc.name }
  $backup = $null
  $imported = $false
  $keep = $false
  try {
    $culture = $project.LanguageSettings.EditingLanguage.Culture.Name
    if ($culture -and $culture -ne 'en-US') {
      $xml = [xml][IO.File]::ReadAllText($SourcePath)
      foreach ($node in $xml.SelectNodes('//MultilingualTextItem/AttributeList/Culture')) {
        $node.InnerText = $culture
      }
      foreach ($node in $xml.SelectNodes('//*[local-name()="MultiLanguageText"]')) {
        $node.SetAttribute('Lang', $culture)
      }
      $xml.Save($SourcePath)
    }
    if ($existing -and $AutoCompile -ne 'false') {
      $backup = Join-Path ([IO.Path]::GetTempPath()) ("tia-v16-lad-backup-" + [Guid]::NewGuid().ToString('N') + ".xml")
      $existing.Export([IO.FileInfo]$backup, [Siemens.Engineering.ExportOptions]::WithDefaults)
    }
    $objects = $blocks.Import([IO.FileInfo]$SourcePath, $override)
    $imported = $true
    $result.imported = @(foreach ($item in $objects) { [string]$item.Name })
    if ($AutoCompile -ne 'false') {
      $result.stage = 'compile'
      $compiled = Get-V16CompileResult $plc.software $plc.name
      foreach ($key in $compiled.Keys) { $result[$key] = $compiled[$key] }
      $result.compiled = $compiled.errors -eq 0 -and $compiled.state -ne 'Error'
      if (-not $result.compiled) { return $result }
    }
    $keep = $true
    if ($saveRequested) {
      $result.stage = 'save'
      Save-OpennessProject
      $result.saved = $true
    }
    $result.ok = $true
  } catch {
    $result.error = $_.Exception.GetBaseException().Message
  } finally {
    try {
      if ($imported -and -not $keep) {
        if ($backup) { $null = $blocks.Import([IO.FileInfo]$backup, $override) }
        else { foreach ($item in $objects) { $item.Delete() } }
        $result.rolledBack = $true
        # Reimporting the original XML marks the block inconsistent until V16 compiles it again.
        $restored = Get-V16CompileResult $plc.software $plc.name
        $result.rollbackCompiled = $restored.errors -eq 0 -and $restored.state -ne 'Error'
      }
    } catch {
      $result.rollbackError = $_.Exception.GetBaseException().Message
      if ($Session) { $Session.saveBlocked = $true }
    } finally {
      if ($backup) { [IO.File]::Delete($backup) }
    }
  }
  return $result
}
