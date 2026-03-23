$ErrorActionPreference = "Stop"
$backendDir = "C:\Users\kalai\OneDrive\Desktop\UPIVerseAI\Featuremodule\backend-py"
$python = "C:\Users\kalai\AppData\Local\Programs\Python\Python311\python.exe"

Set-Location $backendDir

# Create venv if missing
if (-not (Test-Path ".\venv\Scripts\python.exe")) {
    Write-Host "[SETUP] Creating virtual environment..."
    & $python -m venv venv
    Write-Host "[OK] venv created"
}

# Install requirements
Write-Host "[SETUP] Installing requirements..."
& .\venv\Scripts\pip.exe install -r requirements.txt --quiet
Write-Host "[OK] Requirements installed"

# Start uvicorn
Write-Host "[OK] Starting uvicorn on port 3001..."
& .\venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 3001 --reload
