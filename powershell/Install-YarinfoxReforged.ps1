<#
.SYNOPSIS
  Installs Yarinfox Reforged into a stock Nocturne 3.6.0 (Firefox 140.17) install and profile.

.DESCRIPTION
  1. Patched program files (xul.dll with Windows theme transitions, IE icons on the executables)
     from the release zip "yarinfox-reforged-binaries-nocturne-3.6.0.zip".
  2. Install-folder changes: loader block in config.cfg, config-prefs.js, IE branding images
     patched into browser\omni.ja, Start-menu tile images.
  3. The theme itself (chrome folder) and a few preferences in your profile.

  Every file that is replaced is first copied to a "yarinfox-reforged-backup" folder, so
  Uninstall-YarinfoxReforged.ps1 can put the originals back.

  Close Nocturne first. Run from an elevated (Administrator) PowerShell if Nocturne is in Program Files.

.PARAMETER NocturneDir
  The folder containing nocturne.exe. Found automatically in the usual places.
.PARAMETER ProfileDir
  The profile to install the theme into. Defaults to the profile Nocturne starts with.
.PARAMETER BinariesZip
  Path to the binaries zip. If omitted, the script looks next to itself and then downloads it from
  the GitHub release of this project.
.PARAMETER SkipBinaries
  Install only the theme and preferences (no patched xul.dll / executables).
.PARAMETER ApplyToolbarLayout
  Also copies the author's toolbar layout (Favorites bar buttons, command bar, tab strip) into prefs.js.
  This replaces your current layout.
.PARAMETER ForceOldWindowsPatch
  Apply the Windows 7/8 xul.dll fix even on a newer Windows (for testing).
.PARAMETER Force
  Replace files even if they are not the stock Nocturne 3.6.0 originals.
#>
[CmdletBinding()]
param(
  [string]$NocturneDir,
  [string]$ProfileDir,
  [string]$BinariesZip,
  [switch]$SkipBinaries,
  [switch]$ApplyToolbarLayout,
  [switch]$Force,
  [switch]$ForceOldWindowsPatch
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$Repo = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$ReleaseUrl = 'https://codeberg.org/qaspiel/yarinfox-reforged/releases/download/v1.0.10/yarinfox-reforged-binaries-nocturne-3.6.0.zip'
$ExpectedVersion = '140.17.0'
$LoaderMarker = 'fx-autoconfig loader'
# Windows 7, 8 and 8.1: the patched xul.dll imports functions only Windows 10 has. yfshim.dll supplies them and three byte edits point xul.dll at it.
$OldWindows = ([Environment]::OSVersion.Version.Major -lt 10) -or $ForceOldWindowsPatch
$OldWinXulSha = 'A0E6F5DFA2DF33D6BC7D8E3E2EA1E56A95D97EF62C4F08460D71D978F39D638E'
$OldWinShimSha = '79B694133C0479A137D94E5CD8F6D4BF0085705EC5A763C32CB0E459A552CA31'
$OldWinEdits = @(
  @{ Off = 0x86E06B3; Old = '50726563697365417346696c6554696d65'; New = '417346696c6554696d6500000000000000' },
  @{ Off = 0x86EB251; Old = '6263727970747072696d6974697665732e646c6c'; New = '79667368696d2e646c6c00000000000000000000' },
  @{ Off = 0x86EB266; Old = '6170692d6d732d77696e2d636f72652d73796e63682d6c312d322d302e646c6c'; New = '79667368696d2e646c6c00000000000000000000000000000000000000000000' }
)
function Hex2Bytes([string]$h) { $b = New-Object byte[] ($h.Length / 2); for ($i = 0; $i -lt $b.Length; $i++) { $b[$i] = [Convert]::ToByte($h.Substring($i * 2, 2), 16) }; ,$b }
function Apply-OldWindowsPatch($xul) {
  $fs = [IO.File]::Open($xul, 'Open', 'ReadWrite', 'None')
  try {
    foreach ($e in $OldWinEdits) {                      # check every spot first, so nothing is changed unless all of them match
      $old = Hex2Bytes $e.Old; $buf = New-Object byte[] $old.Length
      $fs.Position = $e.Off; [void]$fs.Read($buf, 0, $buf.Length)
      if ([BitConverter]::ToString($buf) -ne [BitConverter]::ToString($old)) { throw 'xul.dll is not the expected patched file' }
    }
    foreach ($e in $OldWinEdits) { $new = Hex2Bytes $e.New; $fs.Position = $e.Off; $fs.Write($new, 0, $new.Length) }
  } finally { $fs.Close() }
}

function Step($t) { Write-Host "==> $t" -ForegroundColor Cyan }
function Note($t) { Write-Host "    $t" }
function Sha($p)  { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash }

# ---- locate Nocturne --------------------------------------------------------------------------------------------
function Get-NocturneVersion($dir) {
  $f = Join-Path $dir 'application.ini'
  if (-not (Test-Path $f)) { return $null }
  $m = Select-String -Path $f -Pattern '^Version=(.+)$' | Select-Object -First 1
  if ($m) { $m.Matches.Groups[1].Value.Trim() } else { $null }
}
if (-not $NocturneDir) {
  Step 'Looking for Nocturne installations'
  $found = New-Object System.Collections.Generic.List[string]
  $paths = @("$env:ProgramFiles\Nocturne", "${env:ProgramFiles(x86)}\Nocturne", "$env:LOCALAPPDATA\Programs\Nocturne")
  foreach ($d in (Get-PSDrive -PSProvider FileSystem)) {
    $paths += (Join-Path $d.Root 'Program Files\Nocturne'), (Join-Path $d.Root 'Nocturne'), (Join-Path $d.Root 'Programs\Nocturne')
  }
  foreach ($k in 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*') {
    Get-ItemProperty $k -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '*Nocturne*' -and $_.InstallLocation } | ForEach-Object { $paths += $_.InstallLocation.Trim('"') }
  }
  foreach ($k in 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\nocturne.exe', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\nocturne.exe') {
    $e = (Get-ItemProperty $k -ErrorAction SilentlyContinue).'(default)'
    if ($e) { $paths += Split-Path $e.Trim('"') }
  }
  Get-Process -Name nocturne -ErrorAction SilentlyContinue | ForEach-Object { if ($_.Path) { $paths += Split-Path $_.Path } }
  foreach ($p in $paths) {
    if ($p -and (Test-Path (Join-Path $p 'nocturne.exe'))) {
      $r = (Resolve-Path $p).Path
      if (-not ($found | Where-Object { $_ -ieq $r })) { $found.Add($r) }
    }
  }
  if ($found.Count -eq 0) { throw 'Could not find nocturne.exe. Pass the install folder with -NocturneDir.' }
  Note "found $($found.Count) installation(s):"
  $i = 0
  foreach ($d in $found) { $i++; $v = Get-NocturneVersion $d; $tag = if ($v -eq $ExpectedVersion) { 'compatible' } else { 'not Nocturne 3.6.0' }; Note ("  [{0}] {1}  (Firefox {2}, {3})" -f $i, $d, $v, $tag) }
  $ok = @($found | Where-Object { (Get-NocturneVersion $_) -eq $ExpectedVersion })
  if ($found.Count -eq 1) { $NocturneDir = $found[0] }
  elseif ($ok.Count -eq 1) { $NocturneDir = $ok[0]; Note "using the only compatible one" }
  else {
    $n = Read-Host "Which one? (1-$($found.Count))"
    if ($n -notmatch '^\d+$' -or [int]$n -lt 1 -or [int]$n -gt $found.Count) { throw 'No valid choice made.' }
    $NocturneDir = $found[[int]$n - 1]
  }
}
if (-not $NocturneDir -or -not (Test-Path (Join-Path $NocturneDir 'nocturne.exe'))) {
  throw 'Could not find nocturne.exe. Pass the install folder with -NocturneDir.'
}
$NocturneDir = (Resolve-Path $NocturneDir).Path
Step "Nocturne install: $NocturneDir"

$ini = Join-Path $NocturneDir 'application.ini'
if (Test-Path $ini) {
  $ver = (Select-String -Path $ini -Pattern '^Version=(.+)$' | Select-Object -First 1).Matches.Groups[1].Value.Trim()
  Note "version $ver"
  if ($ver -ne $ExpectedVersion -and -not $Force) {
    throw "This is built for Nocturne 3.6.0 (Firefox $ExpectedVersion); found $ver. Use -Force to try anyway."
  }
}

$running = Get-Process -Name nocturne -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($NocturneDir, 'OrdinalIgnoreCase') }
if ($running) { throw 'Nocturne is running. Close it completely (check Task Manager) and run this again.' }

# ---- locate the profile -----------------------------------------------------------------------------------------
if (-not $ProfileDir) {
  $iniPath = Join-Path $env:APPDATA 'Nocturne\profiles.ini'
  if (Test-Path $iniPath) {
    $text = Get-Content -LiteralPath $iniPath -Raw
    $m = [regex]::Match($text, '\[Install[0-9A-F]+\][^\[]*?Default=([^\r\n]+)')
    $rel = $null; $isRel = $true
    if ($m.Success) { $rel = $m.Groups[1].Value.Trim() }
    else {
      foreach ($sec in ($text -split '(?m)^\[' | Where-Object { $_ -match '^Profile\d+\]' })) {
        if ($sec -match 'Default=1') { $rel = [regex]::Match($sec, 'Path=([^\r\n]+)').Groups[1].Value.Trim(); $isRel = ($sec -match 'IsRelative=1'); break }
      }
    }
    if ($rel) { $ProfileDir = if ($isRel) { Join-Path (Split-Path $iniPath) ($rel -replace '/', '\') } else { $rel } }
  }
}
if (-not $ProfileDir -or -not (Test-Path $ProfileDir)) {
  throw 'Could not find your profile. Start Nocturne once, close it, or pass -ProfileDir (about:profiles shows the root folder).'
}
$ProfileDir = (Resolve-Path $ProfileDir).Path
Step "Profile: $ProfileDir"

$BackupDir = Join-Path $NocturneDir 'yarinfox-reforged-backup'
New-Item -ItemType Directory -Force $BackupDir | Out-Null
function Backup-File($path) {
  $rel = $path.Substring($NocturneDir.Length).TrimStart('\')
  $dest = Join-Path $BackupDir $rel
  if (Test-Path $dest) { return }               # keep the first (stock) copy
  New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
  Copy-Item -LiteralPath $path -Destination $dest -Force
}

# ---- 1. patched program files -----------------------------------------------------------------------------------
if (-not $SkipBinaries) {
  Step 'Patched program files (xul.dll, executables)'
  if (-not $BinariesZip) {
    $local = Get-ChildItem -Path $Repo, (Join-Path $Repo 'release') -Filter 'yarinfox-reforged-binaries-*.zip' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($local) { $BinariesZip = $local.FullName }
    else {
      $BinariesZip = Join-Path $env:TEMP 'yarinfox-reforged-binaries-nocturne-3.6.0.zip'
      Note "downloading $ReleaseUrl"
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      Invoke-WebRequest -Uri $ReleaseUrl -OutFile $BinariesZip -UseBasicParsing
    }
  }
  $tmp = Join-Path $env:TEMP ('yfr-bin-' + [guid]::NewGuid().ToString('N'))
  [IO.Compression.ZipFile]::ExtractToDirectory($BinariesZip, $tmp)
  $manifest = Get-Content -LiteralPath (Join-Path $tmp 'manifest.json') -Raw | ConvertFrom-Json
  foreach ($f in $manifest.files) {
    $target = Join-Path $NocturneDir $f.path
    $source = Join-Path $tmp $f.path
    if ((Sha $source) -ne $f.patchedSha256) { throw "Download is damaged: $($f.path)" }
    $cur = Sha $target
    if ($cur -eq $f.patchedSha256) { Note "$($f.path): already patched"; continue }
    if ($OldWindows -and $f.path -eq 'xul.dll' -and $cur -eq $OldWinXulSha) { Note 'xul.dll: already patched for this Windows'; continue }
    # The Nocturne version was already checked above. A file that is neither the stock nor the patched one (an earlier Yarinfox build, a repair, a previous install) is simply replaced; the first copy found is kept in the backup folder.
    if ($cur -ne $f.stockSha256) { Note "$($f.path): not the stock file (earlier build or modified); replacing it with the patched one" }
    Backup-File $target
    Copy-Item -LiteralPath $source -Destination $target -Force
    Note "$($f.path): replaced"
  }
  Remove-Item -Recurse -Force $tmp
  if ($OldWindows) {
    Step 'Windows 7 / 8 fix for xul.dll (no compatibility layer needed)'
    $xul = Join-Path $NocturneDir 'xul.dll'
    $shimSrc = Join-Path $Repo 'nocturne\win7\yfshim.dll'
    $shimDst = Join-Path $NocturneDir 'yfshim.dll'
    if (-not (Test-Path $shimSrc) -or (Sha $shimSrc) -ne $OldWinShimSha) { throw 'nocturne\win7\yfshim.dll is missing or damaged' }
    if ((Sha $xul) -ne $OldWinXulSha) {
      if ((Sha $xul) -ne ($manifest.files | Where-Object { $_.path -eq 'xul.dll' }).patchedSha256) { throw 'xul.dll is not the patched file the fix expects' }
      Apply-OldWindowsPatch $xul
      if ((Sha $xul) -ne $OldWinXulSha) {
        Copy-Item -LiteralPath (Join-Path $BackupDir 'xul.dll') -Destination $xul -Force
        throw 'The Windows 7 fix did not give the expected file; the original xul.dll was put back'
      }
      Note 'xul.dll: three imports changed'
    }
    Copy-Item -LiteralPath $shimSrc -Destination $shimDst -Force
    Note 'yfshim.dll: copied next to nocturne.exe'
  }
}

# ---- 2. install-folder changes ----------------------------------------------------------------------------------
Step 'Install-folder changes'
$ov = Join-Path $Repo 'nocturne'

$cfg = Join-Path $NocturneDir 'config.cfg'
$cfgText = Get-Content -LiteralPath $cfg -Raw
if ($cfgText -notmatch [regex]::Escape($LoaderMarker)) {
  Backup-File $cfg
  $block = Get-Content -LiteralPath (Join-Path $ov 'config.cfg.loader-block.txt') -Raw
  [IO.File]::WriteAllText($cfg, $cfgText.TrimEnd() + "`r`n`r`n" + $block + "`r`n", (New-Object Text.UTF8Encoding $false))
  Note 'config.cfg: loader block added'
} else { Note 'config.cfg: loader block already present' }

$cp = Join-Path $NocturneDir 'defaults\pref\config-prefs.js'
New-Item -ItemType Directory -Force (Split-Path $cp) | Out-Null
if (Test-Path $cp) { Backup-File $cp }
Copy-Item -LiteralPath (Join-Path $ov 'defaults\pref\config-prefs.js') -Destination $cp -Force
Note 'defaults\pref\config-prefs.js'

foreach ($png in Get-ChildItem -LiteralPath (Join-Path $ov 'VisualElements') -Filter *.png) {
  $t = Join-Path $NocturneDir ('browser\VisualElements\' + $png.Name)
  if (Test-Path $t) { Backup-File $t }
  Copy-Item -LiteralPath $png.FullName -Destination $t -Force
}
Note 'browser\VisualElements images'

# omni.ja: replace / add the branding entries
$omni = Join-Path $NocturneDir 'browser\omni.ja'
$patchRoot = Join-Path $ov 'omni-patch'
$patchFiles = Get-ChildItem -LiteralPath $patchRoot -Recurse -File
function Crc32([byte[]]$b) {
  $tbl = New-Object 'uint32[]' 256
  for ($i = 0; $i -lt 256; $i++) { $c = [uint32]$i; for ($k = 0; $k -lt 8; $k++) { if ($c -band 1) { $c = [uint32]3988292384 -bxor ($c -shr 1) } else { $c = $c -shr 1 } }; $tbl[$i] = $c }
  $crc = [uint32]4294967295
  foreach ($x in $b) { $crc = $tbl[($crc -bxor $x) -band 255] -bxor ($crc -shr 8) }
  return [uint32]($crc -bxor [uint32]4294967295)
}
$needs = $false
$zr = [IO.Compression.ZipFile]::OpenRead($omni)
try {
  foreach ($pf in $patchFiles) {
    $name = $pf.FullName.Substring($patchRoot.Length + 1) -replace '\\', '/'
    $e = $zr.GetEntry($name)
    $want = Crc32 ([IO.File]::ReadAllBytes($pf.FullName))
    if (-not $e -or [uint32]$e.Crc32 -ne $want) { $needs = $true; break }
  }
} finally { $zr.Dispose() }
if ($needs) {
  Backup-File $omni
  $za = [IO.Compression.ZipFile]::Open($omni, 'Update')
  try {
    foreach ($pf in $patchFiles) {
      $name = $pf.FullName.Substring($patchRoot.Length + 1) -replace '\\', '/'
      $old = $za.GetEntry($name); if ($old) { $old.Delete() }
      [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($za, $pf.FullName, $name, 'Optimal')
    }
  } finally { $za.Dispose() }
  Note "omni.ja: $($patchFiles.Count) entries patched"
  # make Nocturne rebuild its caches
  $cache = Join-Path $env:LOCALAPPDATA ('Nocturne\Profiles\' + (Split-Path $ProfileDir -Leaf) + '\startupCache')
  if (Test-Path $cache) { Remove-Item -Recurse -Force $cache; Note 'startup cache cleared' }
} else { Note 'omni.ja: already patched' }

# ---- 3. the theme -----------------------------------------------------------------------------------------------
Step 'Theme (chrome folder)'
$chrome = Join-Path $ProfileDir 'chrome'
# Other Firefox themes (Geckium, Lepton, Cascade, ShyFox, ...) leave files and preferences that clash with this theme.
# Names of other themes are looked for in the existing chrome folder; their files go aside with the chrome folder below,
# and their preferences are removed in the Preferences step.
$OtherThemes = 'geckium|lepton|cascade|shyfox|edge-?frfox|waterfall|firefox-?csshacks|fluent-?(fox|reveal)|safari-?style|arcfox|sweetfox|potatofox|floorp|textfox|simplefox|oneline'
$ForeignPrefPattern = '^user_pref\("(geckium\.|userChrome\.|uc\.|shyfox\.|lepton\.|cascade\.|textfox\.|extensions\.(geckium|lepton|shyfox)[^"]*")'
$foundThemes = @()
if (Test-Path $chrome) {
  foreach ($it in Get-ChildItem -LiteralPath $chrome -Force -ErrorAction SilentlyContinue) {
    if ($it.Name -match $OtherThemes) { $foundThemes += $it.Name }
  }
  foreach ($f in Get-ChildItem -LiteralPath $chrome -Force -File -ErrorAction SilentlyContinue | Where-Object { $_.Extension -in '.css','.js' -and $_.Length -lt 3MB }) {
    $head = (Get-Content -LiteralPath $f.FullName -TotalCount 40 -ErrorAction SilentlyContinue) -join "`n"
    if ($head -match $OtherThemes) { $foundThemes += $f.Name }
  }
}
foreach ($t in @('prefs.js','user.js')) {
  $pp = Join-Path $ProfileDir $t
  if (Test-Path $pp) {
    $hit = Select-String -LiteralPath $pp -Pattern 'user_pref\("(geckium|lepton|shyfox|cascade|textfox|uc)\.' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hit) { $foundThemes += "settings in $t" }
  }
}
$foundThemes = @($foundThemes | Select-Object -Unique)
if ($foundThemes.Count -gt 0) {
  Write-Host ''
  Write-Host 'Another Firefox theme was found in this profile:' -ForegroundColor Yellow
  foreach ($t in $foundThemes) { Write-Host "    $t" -ForegroundColor Yellow }
  Write-Host '  Two themes in one profile break each other. Its files are moved aside with your old chrome folder and its settings are removed (prefs.js and user.js are copied first).' -ForegroundColor Yellow
  Write-Host ''
}
if (Test-Path $chrome) {
  $keep = Join-Path $ProfileDir ('chrome-before-yarinfox-reforged-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
  Rename-Item -LiteralPath $chrome -NewName (Split-Path $keep -Leaf)
  Note "your existing chrome folder was kept as $(Split-Path $keep -Leaf)"
}
Copy-Item -LiteralPath (Join-Path $Repo 'profile\chrome') -Destination $chrome -Recurse -Force
Note "copied to $chrome"

# ---- 4. preferences --------------------------------------------------------------------------------------------
Step 'Preferences'
$prefsPath = Join-Path $ProfileDir 'prefs.js'
$prefsText = if (Test-Path $prefsPath) { Get-Content -LiteralPath $prefsPath -Raw } else { '' }
if (Test-Path $prefsPath) { Copy-Item -LiteralPath $prefsPath -Destination "$prefsPath.before-yarinfox-reforged" -Force }
# remove other themes' settings (prefs.js was copied above; user.js is copied here)
$ujPath = Join-Path $ProfileDir 'user.js'
foreach ($pp in @($prefsPath, $ujPath)) {
  if (-not (Test-Path $pp)) { continue }
  $lines = @(Get-Content -LiteralPath $pp)
  $kept = @($lines | Where-Object { $_ -notmatch $ForeignPrefPattern })
  if ($kept.Count -lt $lines.Count) {
    if ($pp -eq $ujPath) { Copy-Item -LiteralPath $pp -Destination "$pp.before-yarinfox-reforged" -Force }
    [IO.File]::WriteAllText($pp, (($kept -join "`r`n") + "`r`n"), (New-Object Text.UTF8Encoding $false))
    Note "$(Split-Path $pp -Leaf): removed $($lines.Count - $kept.Count) setting(s) of other themes"
  }
}
$prefsText = if (Test-Path $prefsPath) { Get-Content -LiteralPath $prefsPath -Raw } else { '' }
function Set-Prefs($file, [bool]$overwrite) {
  foreach ($line in Get-Content -LiteralPath $file) {
    $m = [regex]::Match($line, '^\s*user_pref\("([^"]+)"')
    if (-not $m.Success) { continue }
    $name = [regex]::Escape($m.Groups[1].Value)
    $pat = "(?m)^user_pref\(`"$name`".*\r?\n?"
    if ($script:prefsText -match $pat) {
      if ($overwrite) { $script:prefsText = [regex]::Replace($script:prefsText, $pat, '') } else { continue }
    }
    $script:prefsText = $script:prefsText.TrimEnd() + "`r`n" + $line.Trim() + "`r`n"
  }
}
Set-Prefs (Join-Path $Repo 'profile\prefs\yarinfox-reforged-prefs.js') $false
# the preferences the theme needs (native menus and so on) are set even when the profile has other values, so an install matches a profile that went through the setup wizard
Set-Prefs (Join-Path $Repo 'profile\prefs\yarinfox-reforged-required-prefs.js') $true
# a fresh profile (no saved toolbar layout yet) gets the layout automatically; an existing one only with -ApplyToolbarLayout
# "Fresh" = no saved layout, or the layout Nocturne writes on its first start (tab strip with just tabs / new tab / all tabs, Favorites bar with just the bookmarks)
$freshProfile = ($prefsText -notmatch 'browser\.uiCustomization\.state')
if (-not $freshProfile) {
  $sm = [regex]::Match($prefsText, '(?m)^user_pref\(\x22browser\.uiCustomization\.state\x22, \x22((?:[^\x22\\]|\\.)*)\x22\);')
  if ($sm.Success) {
    try {
      $st = ConvertFrom-Json ([regex]::Unescape($sm.Groups[1].Value))
      $freshProfile = (@($st.placements.TabsToolbar) -notcontains 'cBPageMenuButton') -and (@($st.placements.PersonalToolbar) -notcontains 'bookmarksSidebarButton')
    } catch { }
  }
}
if ($ApplyToolbarLayout -or $freshProfile) { Set-Prefs (Join-Path $Repo 'profile\prefs\toolbar-layout.js') $true; Note 'toolbar layout applied' }
# Tip Tab's page address contains a per-profile random id that userContent.css refers to: give the extension a fixed one
$tipTabId = 'tiptab@william.wong'; $tipTabUuid = '341c506d-66e5-4e72-ac85-5a29352a0a70'
$q = [char]34; $bs = [char]92
$um = [regex]::Match($prefsText, '(?m)^user_pref\(\x22extensions\.webextensions\.uuids\x22, \x22((?:[^\x22\\]|\\.)*)\x22\);\r?$')
$map = [ordered]@{}
if ($um.Success) {
  $json = [regex]::Unescape($um.Groups[1].Value)
  try { (ConvertFrom-Json $json).PSObject.Properties | ForEach-Object { $map[$_.Name] = $_.Value } } catch { }
  $prefsText = $prefsText.Remove($um.Index, $um.Length).TrimEnd() + "`r`n"
}
if (-not $map.Contains($tipTabId)) { $map[$tipTabId] = $tipTabUuid }
$esc = ($map | ConvertTo-Json -Compress).Replace([string]$bs, [string]$bs + $bs).Replace([string]$q, [string]$bs + $q)
$prefsText = $prefsText.TrimEnd() + "`r`n" + 'user_pref(' + $q + 'extensions.webextensions.uuids' + $q + ', ' + $q + $esc + $q + ');' + "`r`n"
[IO.File]::WriteAllText($prefsPath, $prefsText.TrimStart(), (New-Object Text.UTF8Encoding $false))
Note 'prefs.js updated'
# user.js is read on every start: keeps the search box in the command row even where prefs.js settings get reset
$uj = Join-Path $ProfileDir 'user.js'
$ujLine = 'user_pref("browser.search.widget.inNavBar", true);'
$ujText = if (Test-Path $uj) { Get-Content -LiteralPath $uj -Raw } else { '' }
if ($ujText -notmatch 'browser\.search\.widget\.inNavBar') { [IO.File]::WriteAllText($uj, $ujText + $ujLine + "`r`n", (New-Object Text.UTF8Encoding $false)); Note 'user.js: search box enabled' }
# make Nocturne rebuild its startup cache on the next start (same as about:support > Clear startup cache)
[IO.File]::WriteAllText((Join-Path $ProfileDir '.purgecaches'), '')
Note 'startup cache will be rebuilt on the next start'

# A fresh profile also gets IE8's default bars: menu bar and Favorites bar shown (Nocturne hides both by default)
if ($freshProfile) {
  try {
    $xs = Join-Path $ProfileDir 'xulstore.json'
    $xo = $null
    if (Test-Path $xs) { try { $xo = Get-Content -LiteralPath $xs -Raw | ConvertFrom-Json } catch { $xo = $null } }
    if (-not $xo) { $xo = [pscustomobject]@{} }
    $bk = 'chrome://browser/content/browser.xhtml'
    if (-not $xo.PSObject.Properties[$bk]) { $xo | Add-Member -NotePropertyName $bk -NotePropertyValue ([pscustomobject]@{}) }
    $bw = $xo.PSObject.Properties[$bk].Value
    $bw | Add-Member -NotePropertyName 'toolbar-menubar' -NotePropertyValue ([pscustomobject]@{ autohide = 'false' }) -Force
    $bw | Add-Member -NotePropertyName 'PersonalToolbar' -NotePropertyValue ([pscustomobject]@{ collapsed = 'false' }) -Force
    [IO.File]::WriteAllText($xs, ($xo | ConvertTo-Json -Depth 20 -Compress), (New-Object Text.UTF8Encoding $false))
    Note 'menu bar and Favorites bar shown'
  } catch { Note "could not set the bar visibility: $($_.Exception.Message)" }
}

# Fast start (as IE11 does): the browser stays ready in the background when its last window is closed, and starts ready at sign-in,
# so the next launch shows its window at once. MOZ_APP_ALLOW_WINDOWLESS keeps the process alive after the last window closes; the
# Startup entry opens the browser at sign-in and the theme's IE8WarmStart script closes that window again.
Step 'Fast start'
try {
  [Environment]::SetEnvironmentVariable('MOZ_APP_ALLOW_WINDOWLESS', '1', 'User')
  $startupDir = [Environment]::GetFolderPath('Startup')
  $wsh = New-Object -ComObject WScript.Shell
  $lnk = $wsh.CreateShortcut((Join-Path $startupDir 'Yarinfox Reforged (warm start).lnk'))
  $lnk.TargetPath = (Join-Path $NocturneDir 'nocturne.exe')
  $lnk.Arguments = 'about:blank#yarinfox-warm'
  $lnk.WorkingDirectory = $NocturneDir
  $lnk.WindowStyle = 1
  $lnk.Description = 'Keeps Nocturne ready in the background so it opens instantly'
  $lnk.Save()
  Note 'fast start on: Nocturne now stays ready in the background and starts ready at sign-in (Uninstall turns it off)'
} catch { Note "could not set up fast start: $($_.Exception.Message)" }

Write-Host ''
Write-Host 'Done. Start Nocturne: the RinFox setup wizard appears on first start - choose Internet Explorer 8 and' -ForegroundColor Green
Write-Host 'restart when asked. After that restart, Mozilla''s install prompt for Feedbro opens once; accept' -ForegroundColor Green
Write-Host 'both and they take their places on the tab strip and command bar by themselves.' -ForegroundColor Green
Write-Host "Originals of every replaced file are in: $BackupDir" -ForegroundColor Green
