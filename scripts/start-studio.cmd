@echo off
setlocal
chcp 65001 >nul

set "SCRIPT_DIR=%~dp0"
pushd "%SCRIPT_DIR%.." >nul

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 24 或以上版本。
  popd >nul
  exit /b 1
)

echo [TIA MCP Studio] 正在启动控制面服务与 Electron 原生独立桌面窗口...
node src\desktop\launchWindow.js %*
set "EXIT_CODE=%errorlevel%"

popd >nul
exit /b %EXIT_CODE%
