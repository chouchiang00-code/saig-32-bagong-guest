@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. Install Node.js and reopen this file.
  pause
  exit /b 1
)
node.exe --no-warnings -e "require('node:sqlite')" 2>nul
if errorlevel 1 (
  echo Node.js 22.13 or newer with SQLite is required.
  pause
  exit /b 1
)
set "LAUNCH=--open"
if "%BAGONG_NO_OPEN%"=="1" set "LAUNCH="
node.exe "%~dp0server.mjs" --port 8032 %LAUNCH%
if errorlevel 1 (
  echo Start failed. See README.md. To use another free port, run: node server.mjs --port 8132
  pause
)
endlocal
