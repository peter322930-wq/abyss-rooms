@echo off
setlocal DisableDelayedExpansion
title Abyss Rooms - Local Play
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo This launcher requires Node.js 18 or newer on PATH.
  echo No npm packages are needed.
  pause
  exit /b 1
)
node.exe "%~dp0local-play.cjs" --open
if errorlevel 1 (
  pause
  exit /b 1
)
