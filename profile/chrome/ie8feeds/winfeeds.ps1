# Helper for the IE8 feeds sync: reads and edits the Windows Common Feed List (the list IE, Outlook and the feed gadget share).
# Usage: winfeeds.ps1 list | add <url> <name> [folder] | rename <url> <name> | move <url> [folder] | delete <url>
#        | addfolder <name> | renamefolder <name> <newname> | deletefolder <name>
# Output is JSON on one line.  Folders are addressed by their name (one level).
param([string]$Cmd, [string]$A, [string]$B, [string]$C)
$ErrorActionPreference = 'Stop'
$m = New-Object -ComObject Microsoft.FeedsManager
$root = $m.RootFolder
function FindFeed($f, $url) {
  foreach ($x in $f.Feeds) { if ($x.DownloadUrl -eq $url -or $x.Url -eq $url) { return $x } }
  foreach ($s in $f.Subfolders) { $r = FindFeed $s $url; if ($r) { return $r } }
}
function Folder($name) { if ([string]::IsNullOrEmpty($name)) { return $root } try { return $root.GetSubfolder($name) } catch { return $null } }
try {
  switch ($Cmd) {
    'list' {
      $out = @()
      function Walk($f, $parent) {
        foreach ($x in $f.Feeds) { $script:out += [pscustomobject]@{ type = 'feed'; name = $x.Name; url = $x.DownloadUrl; folder = $parent; unread = [int]$x.UnreadItemCount } }
        foreach ($s in $f.Subfolders) { $script:out += [pscustomobject]@{ type = 'folder'; name = $s.Name; url = ''; folder = $parent; unread = 0 }; Walk $s $s.Name }
      }
      Walk $root ''
      ConvertTo-Json -InputObject @($out) -Compress
    }
    'add' {
      $f = Folder $C
      if (-not $f) { $f = $root.CreateSubfolder($C) }
      if (-not (FindFeed $root $A)) { $nf = $f.CreateFeed($B, $A); try { $nf.Download() } catch {} }
      '{"ok":true}'
    }
    'rename' { $x = FindFeed $root $A; if ($x) { $x.Rename($B) }; '{"ok":true}' }
    'move' {
      $x = FindFeed $root $A
      if ($x) { $f = Folder $B; if (-not $f) { $f = $root.CreateSubfolder($B) }; $x.Move($f.Path) }
      '{"ok":true}'
    }
    'delete' { $x = FindFeed $root $A; if ($x) { $x.Delete() }; '{"ok":true}' }
    'addfolder' { if (-not (Folder $A)) { [void]$root.CreateSubfolder($A) }; '{"ok":true}' }
    'renamefolder' { $f = Folder $A; if ($f) { $f.Rename($B) }; '{"ok":true}' }
    'deletefolder' { $f = Folder $A; if ($f) { $f.Delete() }; '{"ok":true}' }
    default { '{"ok":false,"error":"unknown command"}' }
  }
} catch {
  ConvertTo-Json -Compress @{ ok = $false; error = $_.Exception.Message }
  exit 1
}
