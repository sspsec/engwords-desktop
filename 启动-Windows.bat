@echo off
chcp 65001 >nul
title 词根拼词
cd /d "%~dp0"

where python >nul 2>nul
if %errorlevel% neq 0 (
  echo [错误] 未检测到 Python，请先安装 Python 3.9 或更高版本：https://www.python.org/downloads/
  pause
  exit /b 1
)

echo 正在启动「词根拼词」独立桌面窗口…
start /b python server.py --port 8765
timeout /t 2 /nobreak >nul

set URL=http://127.0.0.1:8765

where msedge >nul 2>nul
if %errorlevel% equ 0 (
  start "" msedge --app=%URL% --window-size=1280,820
  exit /b 0
)

where chrome >nul 2>nul
if %errorlevel% equ 0 (
  start "" chrome --app=%URL% --window-size=1280,820
  exit /b 0
)

start "" %URL%
