@echo off
chcp 65001 >nul
title Color Toolbox - Stop Local Publish

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local-server.ps1" stop
if errorlevel 1 (
  echo.
  echo 停止処理でエラーが発生しました。
)
pause
