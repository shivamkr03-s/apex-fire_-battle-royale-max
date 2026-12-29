@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 or newer. Reopen this file after setup.
 pause
 exit /b 1
)
node.exe -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)"
if errorlevel 1 (
 echo Node.js 24 or newer is required.
 pause
 exit /b 1
)
set "PORT=3077"
set "APEX_ORIGIN="
echo Apex Fire V8. Leave this window open during play.
echo Local address is http://127.0.0.1:3077/
node.exe server/launch.mjs
if errorlevel 1 (
 echo The server could not start. Check that port 3077 is free.
 pause
)
