<#
.SYNOPSIS
  Puts the original Nocturne files back (from the backups made by Install-YarinfoxReforged.ps1).
.DESCRIPTION
  Restores every file saved in <Nocturne>\yarinfox-reforged-backup. Added files that had no original
  (the three omni.ja branding images) stay inside omni.ja but are unused by stock Nocturne.
  Your profile's chrome folder is left alone; delete it (or rename it) yourself to remove the theme.
#>
[CmdletBinding()]
param([string]$NocturneDir)

$ErrorActionPreference = 'Stop'
if (-not $NocturneDir) {
  $NocturneDir = @("$env:ProgramFiles\Nocturne", "${env:ProgramFiles(x86)}\Nocturne", "$env:LOCALAPPDATA\Programs\Nocturne") |
    Where-Object { $_ -and (Test-Path (Join-Path $_ 'nocturne.exe')) } | Select-Object -First 1
}
if (-not $NocturneDir) { throw 'Could not find nocturne.exe. Pass -NocturneDir.' }
if (Get-Process -Name nocturne -ErrorAction SilentlyContinue) { throw 'Close Nocturne first.' }

$backup = Join-Path $NocturneDir 'yarinfox-reforged-backup'
if (-not (Test-Path $backup)) { throw "No backup folder found at $backup" }
foreach ($f in Get-ChildItem -LiteralPath $backup -Recurse -File) {
  $rel = $f.FullName.Substring($backup.Length).TrimStart('\')
  Copy-Item -LiteralPath $f.FullName -Destination (Join-Path $NocturneDir $rel) -Force
  Write-Host "restored $rel"
}
# Windows 7 / 8: the shim the installer added next to nocturne.exe (the stock xul.dll restored above does not use it)
$shim = Join-Path $NocturneDir 'yfshim.dll'
if (Test-Path $shim) { Remove-Item -LiteralPath $shim -Force; Write-Host 'removed yfshim.dll' }
$cache = Join-Path $env:LOCALAPPDATA 'Nocturne\Profiles'
if (Test-Path $cache) { Get-ChildItem $cache -Directory | ForEach-Object { $sc = Join-Path $_.FullName 'startupCache'; if (Test-Path $sc) { Remove-Item -Recurse -Force $sc } } }
Write-Host 'Done. The backup folder was left in place.'
