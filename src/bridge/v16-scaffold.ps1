function Write-V16Xml {
  param([string]$File, [string]$Body)
  $header = '<?xml version="1.0" encoding="utf-8"?><Document><Engineering version="V16" />'
  [IO.File]::WriteAllText($File, $header + $Body + '</Document>', [Text.UTF8Encoding]::new($true))
}

function New-V16OpenLink {
  param([string]$Element, [string]$Name)
  return '<{0} TargetID="@OpenLink"><Name>{1}</Name></{0}>' -f $Element, [Security.SecurityElement]::Escape($Name)
}

function Get-V16CompileResult {
  param($Software, [string]$Name)
  $compiler = Invoke-GenericGetService $Software ([Siemens.Engineering.Compiler.ICompilable])
  if (-not $compiler) { throw "ICompilable is unavailable for $Name." }
  $result = $compiler.Compile()
  return @{
    name = $Name
    state = [string]$result.State
    errors = $result.ErrorCount
    warnings = $result.WarningCount
    messages = @(foreach ($msg in $result.Messages) { Flatten-CompileMsg -Msg $msg -OwnerName $Name })
  }
}

function Import-V16HmiTags {
  param($Hmi, $Spec, [string]$File)
  $id = 0
  $tags = @(foreach ($tag in $Spec.hmi.tags) {
    $id++
    $name = [Security.SecurityElement]::Escape($tag.name)
    $links = (New-V16OpenLink 'AcquisitionCycle' '1 s') +
      (New-V16OpenLink 'Connection' $Spec.hmi.connectionName) +
      (New-V16OpenLink 'ControllerTag' $tag.plcTag)
    '<Hmi.Tag.Tag ID="{0:X}" CompositionName="Tags"><AttributeList><Name>{1}</Name></AttributeList><LinkList>{2}</LinkList></Hmi.Tag.Tag>' -f $id, $name, $links
  })
  Write-V16Xml $File ('<Hmi.Tag.TagTable ID="0"><AttributeList><Name>PanelTags</Name></AttributeList><ObjectList>' + ($tags -join '') + '</ObjectList></Hmi.Tag.TagTable>')
  $null = $Hmi.TagFolder.TagTables.Import([IO.FileInfo]$File, [Siemens.Engineering.ImportOptions]::None)
}

function Import-V16HmiScreens {
  param($Hmi, $Spec, [string]$File)
  foreach ($screen in $Spec.hmi.screens) {
    $id = 2
    $controls = foreach ($field in $screen.fields) {
      $link = New-V16OpenLink 'Tag' ('"' + $field.tag + '"')
      @"
<Hmi.Screen.IOField ID="$($id.ToString('X'))" CompositionName="ScreenItems">
  <AttributeList><DataFormat>Decimal</DataFormat><FormatPattern>s99999</FormatPattern><Height>40</Height><Left>$($field.left)</Left><Mode>Output</Mode><ObjectName>$($field.name)</ObjectName><Top>$($field.top)</Top><Width>120</Width></AttributeList>
  <ObjectList>
    <Hmi.Screen.Property ID="$(($id+1).ToString('X'))" CompositionName="Properties">
      <AttributeList><Name>ProcessValue</Name></AttributeList>
      <ObjectList>
        <Hmi.Dynamic.TagConnectionDynamic ID="$(($id+2).ToString('X'))" CompositionName="Dynamic">
          <AttributeList><Indirect>false</Indirect></AttributeList><LinkList>$link</LinkList>
        </Hmi.Dynamic.TagConnectionDynamic>
      </ObjectList>
    </Hmi.Screen.Property>
  </ObjectList>
</Hmi.Screen.IOField>
"@
      $id += 3
    }
    $items = $controls -join ''
    Write-V16Xml $File @"
<Hmi.Screen.Screen ID="0">
  <AttributeList><Name>$($screen.name)</Name><Height>480</Height><Width>800</Width></AttributeList>
  <ObjectList>
    <Hmi.Screen.ScreenLayer ID="1" CompositionName="Layers">
      <AttributeList><Index>0</Index><VisibleES>true</VisibleES></AttributeList><ObjectList>$items</ObjectList>
    </Hmi.Screen.ScreenLayer>
  </ObjectList>
</Hmi.Screen.Screen>
"@
    $null = $Hmi.ScreenFolder.Screens.Import([IO.FileInfo]$File, [Siemens.Engineering.ImportOptions]::None)
  }
}

function Get-V16ExportXml {
  param($Object, [string]$File)
  [IO.File]::Delete($File)
  $Object.Export([IO.FileInfo]$File, [Siemens.Engineering.ExportOptions]::None)
  return [xml][IO.File]::ReadAllText($File)
}

function Read-V16Scaffold {
  param($Project, $Spec, [string]$File)
  $targets = Find-AllSoftwareTargets $Project
  $plcTarget = $targets.plcs | Where-Object deviceName -eq $Spec.plc.name
  $hmiTarget = $targets.hmis | Where-Object deviceName -eq $Spec.hmi.name
  if (-not $plcTarget -or -not $hmiTarget) { throw 'PLC and HMI software could not be read back.' }
  $plc = $plcTarget.software
  $hmi = $hmiTarget.software
  # V16 Connections omits integrated connections. Their resolved names are exported on tags.
  $connectionName = $Spec.hmi.connectionName
  $plcTable = $plc.TagTableGroup.TagTables.Find('PlcTags')
  $table = $hmi.TagFolder.TagTables.Find('PanelTags')
  if (-not $plcTable -or -not $table) { throw 'PLC or HMI tag table could not be read back.' }
  $tagXml = Get-V16ExportXml $table $File
  $tags = @(foreach ($tag in $Spec.hmi.tags) {
    $plcTag = $plcTable.Tags.Find($tag.plcTag)
    $exported = $tagXml.SelectSingleNode("//Hmi.Tag.Tag[AttributeList/Name='$($tag.name)']")
    if (-not $exported -or -not $plcTag -or
        [string]$exported.LinkList.Connection.Name -ne $connectionName -or
        [string]$exported.LinkList.ControllerTag.Name -ne $plcTag.Name) {
      throw "HMI tag '$($tag.name)' did not resolve PLC symbol '$($tag.plcTag)'."
    }
    @{ name = $tag.name; plcTag = $plcTag.Name; address = $plcTag.LogicalAddress; connection = $connectionName }
  })
  $screens = foreach ($screen in $Spec.hmi.screens) {
    $actual = $hmi.ScreenFolder.Screens.Find($screen.name)
    if (-not $actual) { throw "Screen '$($screen.name)' could not be read back." }
    $screenXml = Get-V16ExportXml $actual $File
    $fields = foreach ($field in $screen.fields) {
      $exported = $screenXml.SelectSingleNode("//Hmi.Screen.IOField[AttributeList/ObjectName='$($field.name)']//Hmi.Dynamic.TagConnectionDynamic/LinkList/Tag/Name")
      if (-not $exported -or $exported.InnerText.Trim('"') -ne $field.tag) {
        throw "Screen '$($screen.name)' field '$($field.name)' did not resolve '$($field.tag)'."
      }
      @{ name = $field.name; tag = $field.tag }
    }
    @{ name = $actual.Name; fields = @($fields) }
  }
  $blocks = @(foreach ($source in $Spec.plc.sources) {
    foreach ($name in $source.blocks) {
      $block = $plc.BlockGroup.Blocks.Find($name)
      if (-not $block) { throw "Expected PLC block '$name' could not be read back." }
      $block.Name
    }
  })
  return @{
    plc = $plcTarget.deviceName
    hmi = $hmiTarget.deviceName
    blocks = $blocks
    connection = [string]$tags[0].connection
    tags = @($tags)
    screens = @($screens)
  }
}

function Invoke-V16Scaffold {
  param($Portal, [string]$SpecPath)
  $result = @{ ok = $false; action = 'scaffold_project'; version = '16'; steps = [Collections.Generic.List[object]]::new() }
  $stage = 'validate'
  $project = $null
  $stagingDirectory = $null
  try {
    $spec = [IO.File]::ReadAllText($SpecPath) | ConvertFrom-Json
    $dir = [IO.Path]::GetFullPath($spec.directoryPath)
    $output = Join-Path $dir $spec.projectName
    $result.projectPath = Join-Path $output ($spec.projectName + '.ap16')
    if (Test-Path -LiteralPath $output) { throw "Project directory already exists: $output" }
    $temp = Split-Path -Parent $SpecPath
    $xml = Join-Path $temp 'hmi.xml'
    if (-not (Test-Path -LiteralPath $spec.templateProjectPath -PathType Leaf)) {
      throw "V16 template project was not found: $($spec.templateProjectPath)"
    }
    $stage = 'createProject'
    $stagingDirectory = Join-Path $dir ('.tia16-' + [Guid]::NewGuid().ToString('N'))
    $null = [IO.Directory]::CreateDirectory($stagingDirectory)
    $project = $Portal.Projects.Open([IO.FileInfo]$spec.templateProjectPath)
    $project.SaveAs([IO.DirectoryInfo](Join-Path $stagingDirectory $spec.projectName))
    $result.steps.Add(@{ name = $stage; ok = $true; template = $spec.templateProjectPath })

    $stage = 'addHardware'
    $plcDevice = $project.Devices.Find($spec.plc.name)
    $hmiDevice = $project.Devices.Find($spec.hmi.name)
    foreach ($setup in @(@($plcDevice, $spec.plc), @($hmiDevice, $spec.hmi))) {
      $device, $definition = $setup
      if (-not $device -or -not (Get-AllDeviceItems $device | Where-Object TypeIdentifier -eq $definition.typeIdentifier)) {
        throw "The template does not contain device '$($definition.name)' with type '$($definition.typeIdentifier)'."
      }
    }
    $targets = Find-AllSoftwareTargets $project
    $plc = ($targets.plcs | Where-Object deviceName -eq $plcDevice.Name).software
    $hmi = ($targets.hmis | Where-Object deviceName -eq $hmiDevice.Name).software
    if (-not $plc -or $hmi -isnot [Siemens.Engineering.Hmi.HmiTarget]) { throw 'The devices must expose PlcSoftware and classic HmiTarget.' }
    $result.steps.Add(@{ name = $stage; ok = $true; plc = $plcDevice.Name; hmi = $hmiDevice.Name })

    $stage = 'plcSoftware'
    $tagTable = $plc.TagTableGroup.TagTables.Create('PlcTags')
    foreach ($tag in $spec.plc.tags) {
      $created = $tagTable.Tags.Create($tag.name, $tag.dataType, $tag.address)
      if ($created.Name -ne $tag.name) { throw "PLC tag readback failed for '$($tag.name)'." }
    }
    foreach ($source in $spec.plc.sources) {
      $file = Join-Path $temp ($source.name + '.scl')
      [IO.File]::WriteAllText($file, [string]$source.content, [Text.UTF8Encoding]::new($true))
      $external = $plc.ExternalSourceGroup.ExternalSources.CreateFromFile($source.name, $file)
      $null = $external.GenerateBlocksFromSource()
      foreach ($name in $source.blocks) {
        if (-not $plc.BlockGroup.Blocks.Find($name)) { throw "Expected PLC block '$name' was not generated." }
      }
    }
    $result.steps.Add(@{ name = $stage; ok = $true })

    $stage = 'hmiSoftware'
    Import-V16HmiTags $hmi $spec $xml
    Import-V16HmiScreens $hmi $spec $xml
    $null = Read-V16Scaffold $project $spec $xml
    $result.steps.Add(@{ name = $stage; ok = $true })

    $stage = 'compile'
    $result.compile = @(Get-V16CompileResult $plc $plcDevice.Name; Get-V16CompileResult $hmi $hmiDevice.Name)
    foreach ($info in $result.compile) {
      if ($null -eq $info.errors -or $info.errors -gt 0 -or $info.state -eq 'Error') {
        throw "Compilation failed for $($info.name)."
      }
    }
    $result.steps.Add(@{ name = $stage; ok = $true })

    $stage = 'save'
    if (Test-Path -LiteralPath $output) { throw "Project directory already exists: $output" }
    $project.SaveAs([IO.DirectoryInfo]$output)
    if ($project.Path.FullName -ne $result.projectPath) { throw 'The project copy was saved at an unexpected path.' }
    $project.Close()
    $project = $null
    if (-not (Test-Path -LiteralPath $result.projectPath -PathType Leaf)) { throw 'Saved project file was not found.' }
    $result.steps.Add(@{ name = $stage; ok = $true })

    $stage = 'reopen'
    $project = $Portal.Projects.Open([IO.FileInfo]$result.projectPath)
    $result.readback = Read-V16Scaffold $project $spec $xml
    $result.steps.Add(@{ name = $stage; ok = $true })
    $result.ok = $true
  } catch {
    $result.error = $_.Exception.GetBaseException().Message
    $result.steps.Add(@{ name = $stage; ok = $false; error = $result.error })
  } finally {
    if ($project) { try { $project.Close() } catch {} }
    if ($stagingDirectory -and (Test-Path -LiteralPath $stagingDirectory -PathType Container)) {
      try {
        [IO.Directory]::Delete($stagingDirectory, $true)
      } catch {
        $result.cleanupWarning = $_.Exception.GetBaseException().Message
      }
    }
  }
  return $result
}
