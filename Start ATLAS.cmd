@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and then reopen this file.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  if not exist "node_modules\vite" (
    call npm ci
    if errorlevel 1 goto fail
  )
  call npm run build
  if errorlevel 1 goto fail
)
node scripts\open.mjs
if errorlevel 1 goto fail
exit /b 0
:fail
echo Atlas could not start. See the message above.
pause
exit /b 1

