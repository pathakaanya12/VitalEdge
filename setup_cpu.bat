@echo off
title Aegis AI - CPU Setup (deployment / friend's laptop)
color 0E
echo.
echo  ===============================================
echo    Aegis AI - CPU-only Setup
echo    (No GPU / PyTorch needed - runs via ONNX)
echo  ===============================================
echo.
cd /d "%~dp0"

echo [1/4] Locating Python 3.11...
py -3.11 --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python 3.11 not found. Install it from https://www.python.org/downloads/
    echo         Then re-run this script.
    pause
    exit /b 1
)

echo [2/4] Creating virtual environment (.venv)...
if not exist ".venv\Scripts\python.exe" (
    py -3.11 -m venv .venv
)

echo [3/4] Installing CPU dependencies (this may take a few minutes)...
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install -r requirements-cpu.txt

echo [4/4] Creating required directories...
if not exist "data\uploads" mkdir "data\uploads"
if not exist "models" mkdir "models"

echo.
echo  -----------------------------------------------
echo   Setup complete. To run the project:
echo    Terminal 1: run_backend.bat
echo    Terminal 2: run_frontend.bat
echo  -----------------------------------------------
echo   Note: on first run, the InsightFace model pack
echo   (~300 MB) downloads automatically.
echo.
pause
