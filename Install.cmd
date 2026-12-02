@echo off
rem Double-click to install Yarinfox Reforged. Asks for administrator rights itself.
net session >nul 2>&1
if %errorlevel% neq 0 (
  powershell -NoProfile -Command "Start-Process -Verb RunAs -FilePath cmd.exe -ArgumentList '/c','\"%~f0\"'"
  exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0powershell\Install-YarinfoxReforged.ps1"
if /i not "%~1"=="/auto" pause
