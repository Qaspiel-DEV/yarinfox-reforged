# Undoes what the old Install-Upgrade.cmd (the Python updaters, removed from this folder) set up: stops both updaters and removes their start-with-Windows shortcuts.
# The userscripts inside Tampermonkey are not touched (remove them there if you want).
$startup = [Environment]::GetFolderPath('Startup')
Get-ChildItem $startup -Filter 'Yarinfox Upgrade - *.lnk' -ErrorAction SilentlyContinue | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force; Write-Host "Removed $($_.Name)" }
foreach ($n in 'vorapis_server.py', 'startube_server.py') {
    Get-WmiObject Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'" | Where-Object { $_.CommandLine -like "*$n*" } | ForEach-Object { [void]$_.Terminate(); Write-Host "Stopped $n" }
}
Write-Host 'Done.'
