@echo off
echo ============================================
echo   Product Build Framework - Starting Up
echo ============================================
echo.

echo [1/2] Starting Backend (port 3001)...
start "PBF Backend" cmd /k "cd /d %~dp0backend && node server.js"

timeout /t 2 /nobreak >nul

echo [2/2] Starting Frontend (port 3000)...
start "PBF Frontend" cmd /k "cd /d %~dp0frontend && npm start"

echo.
echo ✅ Both servers starting!
echo.
echo    Backend  → http://localhost:3001/api/health
echo    Frontend → http://localhost:3000
echo.
echo Close the terminal windows to stop the servers.
pause
