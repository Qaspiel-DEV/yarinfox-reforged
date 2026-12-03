@echo off
rem Stops both updaters and removes their start-with-Windows shortcuts.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Remove-Upgrade.ps1"
echo.
pause
