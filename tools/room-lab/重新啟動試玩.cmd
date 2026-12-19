@echo off
chcp 65001 >nul
where.exe node.exe >nul 2>&1
if errorlevel 1 goto fallback
node.exe "%~dp0restart.cjs"
goto done
:fallback
"%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" "%~dp0restart.cjs"
:done
echo http://127.0.0.1:41849/
echo http://127.0.0.1:41848/
pause
