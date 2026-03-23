@echo off
echo ================================================
echo  Feature Builder -- Python FastAPI Backend
echo  Port: 3001
echo ================================================
echo.

:: Fix Windows console encoding for UTF-8 output
set PYTHONIOENCODING=utf-8
chcp 65001 >nul 2>&1

:: Change to this script's directory
cd /d "%~dp0"

:: Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Install Python 3.9+ from https://python.org
    pause
    exit /b 1
)

:: Check if venv exists; create if not
if not exist "venv\" (
    echo [SETUP] Creating virtual environment...
    python -m venv venv
    if errorlevel 1 (
        echo [ERROR] Failed to create virtual environment.
        pause
        exit /b 1
    )
    echo [SETUP] Virtual environment created.
)

:: Activate venv
call venv\Scripts\activate.bat

:: Install / upgrade dependencies
echo [SETUP] Installing dependencies from requirements.txt...
pip install -r requirements.txt --quiet
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies.
    pause
    exit /b 1
)

echo.
echo [OK] Dependencies ready.
echo [OK] Context files folder: context-files\

:: Kill any previous Python/Node instances on port 3001
echo [SETUP] Stopping any existing server on port 3001...
powershell -Command "Get-Process python* -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue" 2>nul
powershell -Command "Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue" 2>nul
timeout /t 2 /nobreak >nul

echo [OK] Starting FastAPI server on http://localhost:3001
echo.
echo  Press Ctrl+C to stop the server.
echo.

:: Start the server with UTF-8 encoding
set PYTHONIOENCODING=utf-8
python -m uvicorn main:app --host 0.0.0.0 --port 3001

pause
