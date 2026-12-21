@echo off
setlocal
cd /d "%~dp0"
echo Starting Petopia's local Supabase services...
wsl.exe -d PetopiaLocal -u petopia -- env SUPABASE_EXPERIMENTAL_STACK_ENABLED=1 /opt/supabase/package/bin/supabase start --runtime native --exclude realtime,studio,analytics,pooler --eager >nul
if errorlevel 1 goto failed
findstr /x /l /c:"VITE_SUPABASE_URL=http://127.0.0.1:54321" web\.env.development.local >nul
if errorlevel 1 goto failed
curl.exe --silent --fail --max-time 5 http://127.0.0.1:54321/auth/v1/settings >nul
if errorlevel 1 goto failed
curl.exe --silent --fail --max-time 3 http://localhost:5173/login >nul
if not errorlevel 1 (
  start "" http://localhost:5173/login
  exit /b 0
)
cd web
call npm.cmd run dev -- --open /login
exit /b %errorlevel%

:failed
echo Check the PetopiaLocal WSL installation and local settings in docs\setup-guide.md.
pause
exit /b 1
