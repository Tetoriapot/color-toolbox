@echo off
chcp 65001 >nul
title Color Toolbox - Local Publish

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local-server.ps1" start -OpenBrowser
if errorlevel 1 (
  echo.
  echo ローカル公開を開始できませんでした。
  pause
)
