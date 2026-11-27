@echo off
title Aegis AI - Backend Server
color 0A
echo.
echo  ===============================================
echo    Aegis AI - FastAPI Backend
echo    http://127.0.0.1:8000
echo    API Docs: http://127.0.0.1:8000/docs
echo  ===============================================
echo.
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment not found. Run setup_cpu.bat first.
    pause
    exit /b 1
)
".venv\Scripts\python.exe" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
pause
