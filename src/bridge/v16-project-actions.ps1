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

function Get-V16HmiTarget {
  $targets = Find-AllSoftwareTargets $project
  $classic = @($targets.hmis | Where-Object { $_.software -is [Siemens.Engineering.Hmi.HmiTarget] })
  return Select-V16SoftwareTarget $classic $HmiName 'classic HMI'
}

function Invoke-V16HmiAction {
  $hmi = Get-V16HmiTarget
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

function Find-V16ScreenWithNumber {
  param($Folder, [int]$Number, [string]$TargetName, [IO.FileInfo]$ExportFile)
  foreach ($screen in $Folder.Screens) {
    if ($screen.Name -eq $TargetName) { continue }
    # V16 exposes screen numbers in SimaticML but not through GetAttribute.
    $screen.Export($ExportFile, [Siemens.Engineering.ExportOptions]::WithDefaults)
    $screenXml = [xml][IO.File]::ReadAllText($ExportFile.FullName)
    [IO.File]::Delete($ExportFile.FullName)
    $existingNumber = $screenXml.SelectSingleNode('/Document/Hmi.Screen.Screen/AttributeList/Number')
    if ($existingNumber -and [int]$existingNumber.InnerText -eq $Number) { return $screen }
  }
  foreach ($child in $Folder.Folders) {
    $match = Find-V16ScreenWithNumber $child $Number $TargetName $ExportFile
    if ($match) { return $match }
  }
}

function Invoke-V16HmiBuild {
  $hmi = Get-V16HmiTarget
  $folder = Split-Path -Parent $SpecPath
  $spec = Get-Content -LiteralPath $SpecPath -Encoding UTF8 -Raw | ConvertFrom-Json
  $tagsFile = Join-Path $folder 'tags.xml'
  $screenFile = Join-Path $folder 'screen.xml'
  $originalTags = Join-Path $folder 'original-tags.xml'
  $originalScreen = Join-Path $folder 'original-screen.xml'
  $tables = $hmi.software.TagFolder.TagTables
  $screens = $hmi.software.ScreenFolder.Screens
  $override = [Siemens.Engineering.ImportOptions]::Override
  $result = @{
    ok = $false; stage = 'prepare'; name = $hmi.name; deviceName = $hmi.deviceName
    importedTagTables = @(); importedScreens = @(); compiled = $false; saved = $false
  }
  $attemptedTags = $false
  $attemptedScreen = $false
  $keep = $false
  try {
    $priorTags = $tables.Find($spec.tagTableName)
    $priorScreen = $screens.Find($spec.screenName)
    $exportOptions = [Siemens.Engineering.ExportOptions]::WithDefaults
    if ($priorTags) { $priorTags.Export([IO.FileInfo]$originalTags, $exportOptions) }
    if ($priorScreen) { $priorScreen.Export([IO.FileInfo]$originalScreen, $exportOptions) }
    $culture = $project.LanguageSettings.EditingLanguage.Culture.Name
    $xml = [xml][IO.File]::ReadAllText($screenFile)
    if ($culture -and $culture -ne 'zh-CN') {
      foreach ($node in $xml.SelectNodes('//AttributeList/Culture')) { $node.InnerText = $culture }
    }
    $screenAttributes = $xml.SelectSingleNode('/Document/Hmi.Screen.Screen/AttributeList')
    $number = $screenAttributes.SelectSingleNode('Number')
    if ($number) {
      $numberCheckFile = Join-Path $folder 'screen-number-check.xml'
      $conflict = Find-V16ScreenWithNumber $hmi.software.ScreenFolder ([int]$number.InnerText) $spec.screenName $numberCheckFile
      if ($conflict) { throw "Screen number $($number.InnerText) is already used by '$($conflict.Name)'." }
    } elseif ($priorScreen) {
      $original = [xml][IO.File]::ReadAllText($originalScreen)
      $number = $original.SelectSingleNode('/Document/Hmi.Screen.Screen/AttributeList/Number')
      if ($number) { $null = $screenAttributes.AppendChild($xml.ImportNode($number, $true)) }
    }
    $xml.Save($screenFile)
    $result.stage = 'import_tags'
    $attemptedTags = $true
    $result.importedTagTables = @(foreach ($item in $tables.Import([IO.FileInfo]$tagsFile, $override)) { [string]$item.Name })
    $result.stage = 'import_screen'
    $attemptedScreen = $true
    $result.importedScreens = @(foreach ($item in $screens.Import([IO.FileInfo]$screenFile, $override)) { [string]$item.Name })
    if ($AutoCompile -ne 'false') {
      $result.stage = 'compile'
      $compiled = Get-V16CompileResult $hmi.software $hmi.name
      foreach ($key in $compiled.Keys) { $result[$key] = $compiled[$key] }
      $result.compiled = $compiled.errors -eq 0 -and $compiled.state -ne 'Error'
      if (-not $result.compiled) { return $result }
    }
    if ($saveRequested) {
      $result.stage = 'save'
      Save-OpennessProject
      $result.saved = $true
    }
    $keep = $true
    $result.ok = $true
  } catch {
    $result.error = $_.Exception.GetBaseException().Message
  } finally {
    if (-not $keep -and $attemptedTags) {
      try {
        # A failed Openness import can invalidate the original composition handles.
        $hmi = Get-V16HmiTarget
        $tables = $hmi.software.TagFolder.TagTables
        $screens = $hmi.software.ScreenFolder.Screens
        if ($attemptedScreen -and -not $priorScreen) {
          $created = $screens.Find($spec.screenName)
          if ($created) { $created.Delete() }
        }
        if ($priorTags) { $null = $tables.Import([IO.FileInfo]$originalTags, $override) }
        else {
          $created = $tables.Find($spec.tagTableName)
          if ($created) { $created.Delete() }
        }
        if ($attemptedScreen -and $priorScreen) {
          $null = $screens.Import([IO.FileInfo]$originalScreen, $override)
        }
        $result.rolledBack = $true
        if ($result.stage -eq 'compile') {
          $restored = Get-V16CompileResult $hmi.software $hmi.name
          $result.rollbackCompiled = $restored.errors -eq 0 -and $restored.state -ne 'Error'
        }
      } catch {
        $result.rollbackError = $_.Exception.GetBaseException().Message
        if ($Session) { $Session.saveBlocked = $true }
      }
    }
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
  $attempted = $false
  $imported = $false
  $keep = $false
  try {
    $culture = $project.LanguageSettings.EditingLanguage.Culture.Name
    if (-not $ExpectedLadPath -and $culture -and $culture -ne 'en-US') {
      $xml = [xml][IO.File]::ReadAllText($SourcePath)
      foreach ($node in $xml.SelectNodes('//MultilingualTextItem/AttributeList/Culture')) {
        $node.InnerText = $culture
      }
      foreach ($node in $xml.SelectNodes('//*[local-name()="MultiLanguageText"]')) {
        $node.SetAttribute('Lang', $culture)
      }
      $xml.Save($SourcePath)
    }
    if ($ExpectedLadPath -and -not $existing) {
      throw 'The source block no longer exists. Export it again before retrying.'
    }
    if ($existing -and ($AutoCompile -ne 'false' -or $NativeLad -eq 'true')) {
      $backup = Join-Path ([IO.Path]::GetTempPath()) ("tia-v16-lad-backup-" + [Guid]::NewGuid().ToString('N') + ".xml")
      $existing.Export([IO.FileInfo]$backup, [Siemens.Engineering.ExportOptions]::WithDefaults)
    }
    if ($ExpectedLadPath) {
      $creationTimestamp = '(?s)(<DocumentInfo>\s*<Created>)[^<]*(</Created>)'
      $expected = [IO.File]::ReadAllText($ExpectedLadPath) -creplace $creationTimestamp, '$1$2'
      $current = [IO.File]::ReadAllText($backup) -creplace $creationTimestamp, '$1$2'
      if ($expected -cne $current) { throw 'The source LAD block changed after export. Export it again before retrying.' }
    }
    $attempted = $true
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
    $keep = $NativeLad -ne 'true'
    if ($saveRequested) {
      $result.stage = 'save'
      Save-OpennessProject
      $result.saved = $true
    }
    $keep = $true
    $result.ok = $true
  } catch {
    $result.error = $_.Exception.GetBaseException().Message
  } finally {
    try {
      if (($imported -or ($attempted -and $NativeLad -eq 'true')) -and -not $keep) {
        if ($backup) { $null = $blocks.Import([IO.FileInfo]$backup, $override) }
        elseif ($imported) { foreach ($item in $objects) { $item.Delete() } }
        else {
          $created = Find-PlcBlockByName $rootGroup $BlockName
          if ($created) { $created.Delete() }
        }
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
