@echo off
chcp 65001 >nul
title Color Toolbox - Local Publish Status

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local-server.ps1" status
echo.
pause
