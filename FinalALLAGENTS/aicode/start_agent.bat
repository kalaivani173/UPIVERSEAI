@echo off
cd /d "%~dp0"
echo Starting NPCI Agent on port 8000...
C:\Users\kalai\AppData\Local\Programs\Python\Python311\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
pause
