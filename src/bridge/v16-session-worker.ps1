[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$ErrorActionPreference = 'Stop'

$session = @{ portal = $null; project = $null }
$runner = Join-Path $PSScriptRoot 'openness-runner.ps1'
Add-Type -Path (Join-Path $PSScriptRoot 'v16PortalProcessJob.cs')

try {
  while ($null -ne ($line = [Console]::ReadLine())) {
    $request = ConvertFrom-Json -InputObject $line
    try {
      $arguments = @{}
      foreach ($property in $request.parameters.PSObject.Properties) {
        $arguments[$property.Name] = $property.Value
      }
      $json = & $runner -Action $request.action -Version '16' -Session $session @arguments
      $result = ConvertFrom-Json -InputObject $json
    } catch {
      $result = @{ ok = $false; action = $request.action; version = '16'; error = $_.Exception.Message }
    }
    $reply = @{
      id = $request.id
      result = $result
      portalId = $session.portalId
      projectPath = if ($session.project) { $session.project.Path.FullName } else { $null }
    }
    [Console]::WriteLine(($reply | ConvertTo-Json -Compress -Depth 32))
  }
} finally {
  $process = if ($session.portalId) { Get-Process -Id $session.portalId -ErrorAction SilentlyContinue }
  try {
    try {
      if ($session.project) { $session.project.Close() }
    } finally {
      if ($session.portal) { $session.portal.Dispose() }
    }
  } finally {
    if ($session.job) { $session.job.Dispose() }
    if ($process) { $null = $process.WaitForExit(5000) }
  }
}
