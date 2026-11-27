#!/usr/bin/env pwsh
$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Resolve-Path (Join-Path $ScriptDir '..')

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error '未检测到 Node.js，请先安装 Node.js 24 或以上版本。'
    exit 1
}

Push-Location $ProjectRoot
try {
    Write-Host '[TIA MCP Studio] 正在启动控制面服务与独立桌面窗口...' -ForegroundColor Cyan
    & node 'src/desktop/launchWindow.js' @args
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
