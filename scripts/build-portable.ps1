#!/usr/bin/env pwsh
<#
.SYNOPSIS
    构建 TIA MCP Studio 单目录便携分发包 (dist/TIA-MCP-Studio-Portable)
#>
param(
    [string]$OutDir = '',
    [switch]$Clean = $true
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = (Resolve-Path (Join-Path $ScriptDir '..')).Path

if ([string]::IsNullOrWhiteSpace($OutDir)) {
    $OutDir = Join-Path $ProjectRoot 'dist\TIA-MCP-Studio-Portable'
}

Write-Host "[build-portable] 项目根目录: $ProjectRoot" -ForegroundColor Cyan
Write-Host "[build-portable] 目标输出目录: $OutDir" -ForegroundColor Cyan

if ($Clean -and (Test-Path $OutDir)) {
    Remove-Item -Path $OutDir -Recurse -Force
}

New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

function Copy-RelativePath {
    param(
        [string]$RelativePath,
        [switch]$Optional
    )

    $src = Join-Path $ProjectRoot $RelativePath
    if (-not (Test-Path $src)) {
        if ($Optional) {
            Write-Warning "[build-portable] 可选路径不存在，已跳过: $RelativePath"
            return
        }
        throw "缺少必要文件或目录: $src"
    }

    $dest = Join-Path $OutDir $RelativePath
    $destParent = Split-Path -Parent $dest
    if (-not (Test-Path $destParent)) {
        New-Item -ItemType Directory -Path $destParent -Force | Out-Null
    }

    if (Test-Path $src -PathType Container) {
        Copy-Item -Path $src -Destination $destParent -Recurse -Force
    } else {
        Copy-Item -Path $src -Destination $dest -Force
    }
    Write-Host "[build-portable] 已复制: $RelativePath" -ForegroundColor Green
}

# 1. 核心源码与配置
Copy-RelativePath -RelativePath 'package.json'
Copy-RelativePath -RelativePath 'src'
Copy-RelativePath -RelativePath 'scripts'
Copy-RelativePath -RelativePath 'docs\V16_MCP_TOOL_GUIDE.md'
Copy-RelativePath -RelativePath 'docs\fixtures\v16-lad\templates'
Copy-RelativePath -RelativePath 'node_modules\@xmldom\xmldom'
Copy-RelativePath -RelativePath 'LICENSE' -Optional
Copy-RelativePath -RelativePath 'THIRD-PARTY-NOTICES.md' -Optional

# 2. 必要的上游运行时、模板、清单与预检脚本
Copy-RelativePath -RelativePath 'upstream\TIA_Portal_Openness_MCP\runtime\v21' -Optional
Copy-RelativePath -RelativePath 'upstream\TIA_Portal_Openness_MCP\templates' -Optional
Copy-RelativePath -RelativePath 'upstream\TIA_Portal_Openness_MCP\manifest' -Optional
Copy-RelativePath -RelativePath 'upstream\tiaopen-mcp\scripts\preflight-scl.ps1' -Optional

# 3. 生成双击即用的根目录启动脚本 TIA-MCP-Studio.cmd
$CmdContent = @'
@echo off
setlocal
chcp 65001 >nul

set "ROOT_DIR=%~dp0"
pushd "%ROOT_DIR%" >nul

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 24 或以上版本后再运行。
  popd >nul
  pause
  exit /b 1
)

echo [TIA MCP Studio] 正在启动便携版控制面服务与独立桌面窗口...
node src\desktop\launchWindow.js %*
set "EXIT_CODE=%errorlevel%"

popd >nul
exit /b %EXIT_CODE%
'@
Set-Content -Path (Join-Path $OutDir 'TIA-MCP-Studio.cmd') -Value $CmdContent -Encoding UTF8

# 4. 生成简体中文便携包说明文档 README_PORTABLE.txt
$ReadmeContent = @"
============================================================
TIA MCP Studio 便携版 (Portable Edition)
============================================================

一、运行要求
1. Windows 10 / 11 (x64)
2. 已安装 Node.js 24.0+（运行依赖已随包分发，无需联网 npm install）
3. 需控制本机博途时：已安装 TIA Portal（如 V21）及对应 Openness 组件，
   且当前 Windows 用户已加入 "Siemens TIA Portal Openness Users" 或 "Siemens TIA Openness" 组。

二、快速启动
1. 双击根目录下的 TIA-MCP-Studio.cmd 即可自动拉起本地服务与独立桌面窗口。
2. 命令行透传参数示例：
   - 仅启动无头服务：TIA-MCP-Studio.cmd --no-window --port 3847
   - 强制使用 Edge/Chrome 应用窗口：TIA-MCP-Studio.cmd --browser-only

三、内置默认安全策略
- 默认安全模式为 read-only（只读审计），所有写入/下载/删除操作默认物理拦截。
- 可在控制台「安全审核与风险审批」中按需切换为 read-write 或 full 模式。

四、目录说明
- src/          控制面后端、探测器、Universal Bridge、MCP 网关与 Web UI
- upstream/     精简集成的 V21 预编译运行时、工程蓝图模板、工具清单与预检脚本
- data/         首次运行后自动生成的本地配置、快照与审计日志目录
"@
Set-Content -Path (Join-Path $OutDir 'README_PORTABLE.txt') -Value $ReadmeContent -Encoding UTF8

$FileCount = (Get-ChildItem -Path $OutDir -Recurse -File).Count
Write-Host "[build-portable] 打包完成！共写入 $FileCount 个文件 -> $OutDir" -ForegroundColor Cyan
