@echo off
title Aegis AI - Dev Setup (GPU training machine)
color 0D
echo.
echo  ===============================================
echo    Aegis AI - Dev / Training Setup
echo    (Adds PyTorch + timm for training/export)
echo  ===============================================
echo.
cd /d "%~dp0"

echo [1/3] Creating virtual environment (.venv)...
py -3.11 --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python 3.11 not found. Install it from https://www.python.org/downloads/
    pause
    exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
    py -3.11 -m venv .venv
)

echo [2/3] Installing dev dependencies (CPU stack + PyTorch)...
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install -r requirements-dev.txt

echo [3/3] Creating required directories...
if not exist "data\uploads" mkdir "data\uploads"
if not exist "models" mkdir "models"

echo.
echo  -----------------------------------------------
echo   Dev setup complete.
echo   NOTE: requirements-dev.txt pins CUDA torch.
echo   For a CPU-only dev box, install the CPU build:
echo     .venv\Scripts\python -m pip install torch==2.3.0 torchvision==0.18.0 ^
echo       --index-url https://download.pytorch.org/whl/cpu
echo  -----------------------------------------------
echo.
pause
