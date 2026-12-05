@echo off
rem Double-click to install Yarinfox Reforged. Asks for administrator rights itself.
net session >nul 2>&1
if %errorlevel% neq 0 (
  powershell -NoProfile -Command "Start-Process -Verb RunAs -FilePath cmd.exe -ArgumentList '/c','\"%~f0\"'"
  exit /b
)
powershell -NoProfile -Command "exit [int]$PSVersionTable.PSVersion.Major" >nul 2>&1
if %errorlevel% geq 5 goto psok
echo.
echo This needs PowerShell 5.1 or newer, and this computer has an older one (Windows 7 comes with 2.0).
echo Install "Windows Management Framework 5.1" from Microsoft ^(Win7AndW2K8R2-KB3191566-x64.zip, or the x86 one^),
echo which needs .NET Framework 4.5.2 or newer first. Restart, then run this again.
if /i not "%~1"=="/auto" pause
exit /b 1
:psok
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0powershell\Install-YarinfoxReforged.ps1"
if /i not "%~1"=="/auto" pause
