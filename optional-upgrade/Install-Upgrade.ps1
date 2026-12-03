# One-click installer for the Optional Upgrade (2009-player Project VORAPIS + StarTube).
# It starts both updaters, makes them start with Windows, waits until each has built its script, then opens both
# userscripts in Nocturne so Tampermonkey offers to install them. No administrator rights needed.
param([switch]$NoStartup, [switch]$NoOpen)

$ErrorActionPreference = 'Stop'
trap { Write-Host ''; Write-Host ('Something went wrong: ' + $_.Exception.Message) -ForegroundColor Red; Write-Host 'Nothing was installed in Tampermonkey. Run this again, or see README.md.'; exit 1 }
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$servers = @(
    @{ Name = 'Project VORAPIS'; Dir = Join-Path $root 'vorapis';  Script = 'vorapis_server.py';  Port = 8764; Url = 'http://127.0.0.1:8764/vorapis.user.js' },
    @{ Name = 'StarTube';        Dir = Join-Path $root 'startube'; Script = 'startube_server.py'; Port = 8765; Url = 'http://127.0.0.1:8765/startube.user.js' }
)

foreach ($s in $servers) {
    foreach ($f in @($s.Script, ($s.Script -replace '_server', '_patch'))) {
        if (-not (Test-Path (Join-Path $s.Dir $f))) { Write-Host "Missing $($s.Dir)\$f. Download the whole optional-upgrade folder and run this again." -ForegroundColor Red; exit 1 }
    }
}

function Say($t, $c = 'Gray') { Write-Host $t -ForegroundColor $c }
function Fail($t) { Write-Host ''; Write-Host $t -ForegroundColor Red; Write-Host ''; return }

# ---- Python (a real one, not the Microsoft Store stub) ----------------------------------------------------------
$python = $null
foreach ($c in @(@('py', '-3'), @('python'), @('python3'))) {
    try {
        $exe = (Get-Command $c[0] -ErrorAction Stop).Source
        $args2 = @($c | Select-Object -Skip 1) + @('-c', 'import sys; print(sys.executable)')
        $out = (& $exe @args2 2>$null | Select-Object -First 1)
        if ($out -and (Test-Path $out)) { $python = $out; break }
    } catch { }
}
if ($python) {
    $v = (& $python -c 'import sys; print(sys.version_info.major, sys.version_info.minor)' 2>$null)
    if ($v -match '^(\d+) (\d+)$' -and ([int]$Matches[1] -lt 3 -or ([int]$Matches[1] -eq 3 -and [int]$Matches[2] -lt 8))) { Fail ('Python ' + $Matches[1] + '.' + $Matches[2] + ' is too old; Python 3.8 or newer is needed.'); exit 1 }
}
if (-not $python) { Fail 'Python 3 was not found. Install it from https://www.python.org/downloads/ (tick "Add python.exe to PATH"), then run this again.'; return }
$pythonw = Join-Path (Split-Path $python) 'pythonw.exe'
if (-not (Test-Path $pythonw)) { $pythonw = $python }
Say "Python: $python"

# ---- Nocturne ---------------------------------------------------------------------------------------------------
$nocturne = $null
$cands = @("$env:ProgramFiles\Nocturne\nocturne.exe", "${env:ProgramFiles(x86)}\Nocturne\nocturne.exe", "$env:LOCALAPPDATA\Programs\Nocturne\nocturne.exe")
foreach ($k in 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\nocturne.exe', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\nocturne.exe') {
    $e = (Get-ItemProperty $k -ErrorAction SilentlyContinue).'(default)'
    if ($e) { $cands += $e.Trim('"') }
}
foreach ($c in $cands) { if ($c -and (Test-Path $c)) { $nocturne = $c; break } }
if (-not $nocturne -and -not $NoOpen) { Say 'Nocturne was not found; the scripts will not be opened for you (install links are in README.md).' 'Yellow' }

# ---- start the updaters (hidden) ---------------------------------------------------------------------------------
function Test-Port($port) {
    try { $c = New-Object Net.Sockets.TcpClient; $r = $c.BeginConnect('127.0.0.1', $port, $null, $null); $ok = $r.AsyncWaitHandle.WaitOne(500); if ($ok) { $c.EndConnect($r) }; $c.Close(); return $ok } catch { return $false }
}
foreach ($s in $servers) {
    if (Test-Port $s.Port) {
        $ours = $false
        try { $ours = ((Invoke-WebRequest -Uri ($s.Url -replace 'user\.js$', 'meta.js') -UseBasicParsing -TimeoutSec 120).StatusCode -eq 200) } catch { $ours = ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 503) }
        if (-not $ours) { Fail "Port $($s.Port) is used by another program, so the $($s.Name) updater cannot start. Close that program and run this again."; exit 1 }
        Say "$($s.Name) updater is already running."
    }
    else {
        Start-Process -FilePath $pythonw -ArgumentList ('"' + (Join-Path $s.Dir $s.Script) + '"') -WorkingDirectory $s.Dir -WindowStyle Hidden
        Say "Started the $($s.Name) updater."
    }
}

# ---- start with Windows ------------------------------------------------------------------------------------------
if (-not $NoStartup) {
    $startup = [Environment]::GetFolderPath('Startup')
    $sh = New-Object -ComObject WScript.Shell
    foreach ($s in $servers) {
        $l = $sh.CreateShortcut((Join-Path $startup ("Yarinfox Upgrade - $($s.Name) updater.lnk")))
        $l.TargetPath = $pythonw
        $l.Arguments = '"' + (Join-Path $s.Dir $s.Script) + '"'
        $l.WorkingDirectory = $s.Dir
        $l.WindowStyle = 7
        $l.Save()
    }
    Say 'Both updaters will start with Windows (Remove-Upgrade.cmd undoes this).'
}

# ---- wait until each updater has built its script ----------------------------------------------------------------
Say 'Building the customised scripts from the newest upstream versions (the first time can take a minute)...'
$ready = @()
foreach ($s in $servers) {
    $ok = $false
    for ($i = 0; $i -lt 60 -and -not $ok; $i++) {
        try {
            $r = Invoke-WebRequest -Uri ($s.Url -replace 'user\.js$', 'meta.js') -UseBasicParsing -TimeoutSec 120
            if ($r.StatusCode -eq 200 -and $r.Content -match '==UserScript==' -and $r.Content -match '@version\s+(\S+)') { $ok = $true; Say ("  {0}: version {1}" -f $s.Name, $Matches[1]) 'Green' }
        } catch { Start-Sleep 2 }
    }
    if (-not $ok) {
        $log = Join-Path $s.Dir 'server.log'
        $last = if (Test-Path $log) { (Get-Content $log -Tail 1) } else { 'no log' }
        Say ("  {0}: not ready ({1})" -f $s.Name, $last) 'Red'
    } else { $ready += $s }
}
if ($ready.Count -eq 0) { Fail 'Neither updater built its script, so nothing was opened. Check your internet connection and server.log in each folder.'; return }

# ---- open both scripts in Nocturne -------------------------------------------------------------------------------
if ($nocturne -and -not $NoOpen) {
    $a = @()
    foreach ($s in $ready) { $a += @('-new-tab', $s.Url) }
    try { Start-Process -FilePath $nocturne -ArgumentList $a } catch { Say "Could not open Nocturne: $($_.Exception.Message). Open the two links in README.md yourself." 'Yellow' }
    Say 'Opened the scripts in Nocturne. Click Install in each Tampermonkey tab, then remove the original copies of both.' 'Green'
}
Say 'Done.' 'Green'
