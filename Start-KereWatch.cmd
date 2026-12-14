@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
if exist "node_modules\.bin\vite.cmd" goto launch
echo Installing dependencies from the project lockfile...
call npm.cmd ci --include=dev --no-fund
if errorlevel 1 goto failed
:launch
echo The first launch downloads MongoDB. Keep this window open.
call npm.cmd run demo
if errorlevel 1 goto failed
exit /b 0
:failed
echo Setup did not finish. Check the error above and README.md.
pause
exit /b 1
