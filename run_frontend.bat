@echo off
title VitalEdge - Frontend (Vite)
color 0B
echo.
echo  ===============================================
echo    VitalEdge Frontend
echo    http://localhost:5173
echo  ===============================================
echo.
cd /d "%~dp0frontend"
call npm run dev
pause
