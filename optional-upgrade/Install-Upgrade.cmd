@echo off
rem One click: starts both updaters, makes them start with Windows, then opens both scripts in Nocturne.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Upgrade.ps1"
echo.
pause
