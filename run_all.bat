@echo off
title VitalEdge - Complete System Launcher
color 0A
echo ========================================================
echo   Launching VitalEdge (FastAPI Backend + Frontend)
echo   Backend API:  http://127.0.0.1:8000
echo   Frontend Web: http://localhost:5173
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/2] Starting FastAPI Backend on port 8000...
start "VitalEdge Backend" cmd /k "title VitalEdge Backend && .venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"

echo [2/2] Starting Vite Frontend on port 5173...
cd "frontend"
start "VitalEdge Frontend" cmd /k "title VitalEdge Frontend && npm run dev"

echo.
echo Both servers have been launched in separate console windows.
echo Opening browser at http://localhost:5173 ...
timeout /t 3 >nul
start http://localhost:5173
