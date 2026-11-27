@echo off
title Aegis AI - Setup Router
color 0F
echo.
echo  ======================================================
echo    Aegis AI - Setup Router
echo  ======================================================
echo.
echo  This project supports two environment setups:
echo  1. CPU Deployment (default, fast, no PyTorch/CUDA needed)
echo  2. GPU Developer Setup (adds PyTorch + export tools)
echo.
echo  By default, we will run the CPU Deployment Setup (setup_cpu.bat).
echo  If you want the GPU developer setup instead, close this window and
echo  run setup_dev.bat directly.
echo.
pause
cd /d "%~dp0"
call setup_cpu.bat
