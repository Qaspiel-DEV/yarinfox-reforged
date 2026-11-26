# Opens Internet Explorer's own Print Preview window for a saved copy of a page, and waits until it is closed.
# IE does the preview and the printing; this script only loads the saved page in an invisible IE window, uses IE's File menu
# (Print preview) and tidies up afterwards.  Works the same with IE8 (Windows 7) and IE11 (Windows 10).
# Exit codes: 0 = preview was shown and closed, 2 = it could not be shown (the caller then falls back).
param(
  [Parameter(Mandatory)][string]$Page,   # saved copy of the page (.htm)
  [string]$Url = "",                     # address of the original page, shown in the printed footer
  [string]$Dir = "",                     # temp folder to delete afterwards
  [switch]$Shot, [switch]$ShowIE                         # keep the IE window visible and take a screenshot when it fails
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @"
using System;using System.Collections.Generic;using System.Runtime.InteropServices;using System.Text;
public class YP {
  public delegate bool EP(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EP p, IntPtr l);
  [DllImport("user32.dll")] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint k, byte a, uint f);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool f);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  public static List<IntPtr> Find(string cls, string titlePrefix) {
    var r = new List<IntPtr>();
    EnumWindows((h, l) => {
      var c = new StringBuilder(256); var t = new StringBuilder(512);
      GetClassName(h, c, 256); GetWindowText(h, t, 512);
      if ((string.IsNullOrEmpty(cls) || c.ToString() == cls) && (string.IsNullOrEmpty(titlePrefix) || t.ToString().StartsWith(titlePrefix, StringComparison.Ordinal)) && IsWindowVisible(h)) r.Add(h);
      return true;
    }, IntPtr.Zero);
    return r;
  }
  public static List<string> Titles(string part) {
    var r = new List<string>();
    EnumWindows((h, l) => {
      var c = new StringBuilder(256); var t = new StringBuilder(512);
      GetClassName(h, c, 256); GetWindowText(h, t, 512);
      if (t.ToString().Contains(part)) r.Add(h + "|" + IsWindowVisible(h) + "|" + c + "|" + t);
      return true;
    }, IntPtr.Zero);
    return r;
  }
  public static bool Alive(IntPtr h) { return IsWindow(h); }
  public static void Close(IntPtr h) { PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); }
  // Invisible but still a real, focusable window; unlike moving it off screen this leaves IE's remembered window position alone.
  public static void Hide(IntPtr h) {
    int ex = GetWindowLong(h, -20);
    SetWindowLong(h, -20, ex | 0x80000 | 0x80);     // WS_EX_LAYERED | WS_EX_TOOLWINDOW (no taskbar button)
    SetLayeredWindowAttributes(h, 0, 0, 2);          // fully transparent
  }
  public static void Focus(IntPtr h) {
    // share input state with the current foreground window so Windows lets us take the focus (no key press, so no menu bar flashes)
    uint p; uint fg = GetWindowThreadProcessId(GetForegroundWindow(), out p); uint me = GetCurrentThreadId();
    if (fg != 0 && fg != me) AttachThreadInput(me, fg, true);
    ShowWindow(h, 9); SetForegroundWindow(h);
    if (fg != 0 && fg != me) AttachThreadInput(me, fg, false);
  }
  public static bool OnScreen(IntPtr h) { RECT r; GetWindowRect(h, out r); return r.R > 50 && r.B > 50 && r.L < 3000 && r.T < 3000 && r.L > -2000; }
  public static void Centre(IntPtr h) {
    RECT r; GetWindowRect(h, out r);
    var s = System.Windows.Forms.Screen.PrimaryScreen.WorkingArea;
    SetWindowPos(h, IntPtr.Zero, s.Left + Math.Max(0, (s.Width - (r.R - r.L)) / 2), s.Top + Math.Max(0, (s.Height - (r.B - r.T)) / 2), 0, 0, 0x1 | 0x4);
  }
}
"@

$ps = "HKCU:\Software\Microsoft\Internet Explorer\PageSetup"
$stateDir = Join-Path $env:TEMP "yarinfox-print"
$state = Join-Path $stateDir "footer.state.json"
New-Item -ItemType Directory -Force $stateDir | Out-Null

$logFile = Join-Path $stateDir "last-run.log"
"" | Set-Content $logFile
function Log($m) { try { "{0:HH:mm:ss.fff} {1}" -f (Get-Date), $m | Add-Content $logFile } catch {} }

function Restore-Footer {
  if (-not (Test-Path $state)) { return }
  try {
    $s = Get-Content $state -Raw | ConvertFrom-Json
    if (-not (Test-Path $ps)) { New-Item $ps -Force | Out-Null }
    if ($s.had) { Set-ItemProperty $ps -Name footer -Value $s.value } else { Remove-ItemProperty $ps -Name footer -ErrorAction SilentlyContinue }
  } catch {}
  Remove-Item $state -Force -ErrorAction SilentlyContinue
}

$ieFrame = [IntPtr]::Zero
$code = 2
try {
  Restore-Footer                       # a previous run may have been cut short
  # Footer: IE prints the address of the file it loaded, so put the real address in its place for this print job only.
  $had = $false; $old = $null
  if (Test-Path $ps) { $p = Get-ItemProperty $ps -ErrorAction SilentlyContinue; if ($p -and ($p.PSObject.Properties.Name -contains "footer")) { $had = $true; $old = $p.footer } }
  @{ had = $had; value = $old } | ConvertTo-Json | Set-Content $state
  if ($Url) {
    if (-not (Test-Path $ps)) { New-Item $ps -Force | Out-Null }
    $u = $Url; if ($u.Length -gt 200) { $u = $u.Substring(0, 200) }
    Set-ItemProperty $ps -Name footer -Value (($u -replace "&", "&&") + "&b&d")
  }

  $before = [YP]::Find("IEFrame", $null)
  $ie = Join-Path $env:ProgramFiles "Internet Explorer\iexplore.exe"
  $uri = ([Uri]$Page).AbsoluteUri
  Start-Process $ie -ArgumentList $uri | Out-Null

  # find the new IE window as soon as it exists and make it invisible
  $deadline = (Get-Date).AddSeconds(25)
  while ((Get-Date) -lt $deadline -and $ieFrame -eq [IntPtr]::Zero) {
    foreach ($h in [YP]::Find("IEFrame", $null)) { if ($before -notcontains $h) { $ieFrame = $h; break } }
    if ($ieFrame -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 25 }
  }
  if ($ieFrame -eq [IntPtr]::Zero) { throw "IE window did not appear" }
  Log "IE frame $ieFrame"
  if (-not $ShowIE) { [YP]::Hide($ieFrame) }

  # wait for the page to finish loading (Shell.Application lists the IE windows with their ReadyState)
  $shell = New-Object -ComObject Shell.Application
  $loaded = $false
  while ((Get-Date) -lt $deadline) {
    foreach ($w in @($shell.Windows())) {
      try { if ([IntPtr]$w.HWND -eq $ieFrame -and $w.ReadyState -eq 4 -and -not $w.Busy) { $loaded = $true } } catch {}
    }
    if ($loaded) { break }
    Start-Sleep -Milliseconds 150
  }
  Log "loaded=$loaded"
  Start-Sleep -Milliseconds 700

  # File > Print preview (Alt+F, V) is the same in IE8 and IE11
  $shown = [IntPtr]::Zero
  for ($try = 0; $try -lt 2 -and $shown -eq [IntPtr]::Zero; $try++) {
    Log "try $try"
    [YP]::Focus($ieFrame); Start-Sleep -Milliseconds 400
    [System.Windows.Forms.SendKeys]::SendWait("%f"); Start-Sleep -Milliseconds 500
    [System.Windows.Forms.SendKeys]::SendWait("v")
    $t2 = (Get-Date).AddSeconds(30)   # big pages take a while to lay out
    while ((Get-Date) -lt $t2 -and $shown -eq [IntPtr]::Zero) {
      $f = [YP]::Find($null, "Print Preview")
      if ($f.Count -gt 0) { $shown = $f[0] } else { Start-Sleep -Milliseconds 150 }
    }
    if ($shown -eq [IntPtr]::Zero -and $Shot) {
      Add-Type -AssemblyName System.Drawing
      $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp = New-Object Drawing.Bitmap $b.Width, $b.Height
      [Drawing.Graphics]::FromImage($bmp).CopyFromScreen(0, 0, 0, 0, $bmp.Size); $bmp.Save((Join-Path $stateDir "fail$try.png"))
    }
    if ($shown -eq [IntPtr]::Zero) { [System.Windows.Forms.SendKeys]::SendWait("{ESC}{ESC}") }
  }
  if ($shown -eq [IntPtr]::Zero) { throw "Print Preview did not open" }
  if (-not [YP]::OnScreen($shown)) { [YP]::Centre($shown) }
  [YP]::Focus($shown)
  $code = 0

  # IE owns the preview and the printing; wait until it is closed
  while ([YP]::Alive($shown)) { Start-Sleep -Milliseconds 300 }
} catch {
  Log ("error: " + $_.Exception.Message)
  $code = 2
} finally {
  if ($ieFrame -ne [IntPtr]::Zero -and [YP]::Alive($ieFrame)) {
    [YP]::Close($ieFrame)
    Start-Sleep -Milliseconds 800
    if ([YP]::Alive($ieFrame)) { [YP]::Close($ieFrame) }
  }
  Restore-Footer
  if ($Dir -and (Test-Path $Dir) -and $Dir -like "*yarinfox-print*") { Start-Sleep -Milliseconds 500; Remove-Item $Dir -Recurse -Force -ErrorAction SilentlyContinue }
}
exit $code
