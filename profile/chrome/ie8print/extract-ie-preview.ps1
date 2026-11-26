# Pulls Internet Explorer's own Print Preview window (its layout, strings and button images) out of the IE that is installed
# on this computer, so the theme looks the same on Windows 7 with IE8 and Windows 10 with IE11 without shipping any
# Microsoft files.  Writes preview.dlg and the button PNGs into the folder given by -Out.
param([Parameter(Mandatory)][string]$Out)
$ErrorActionPreference = "Stop"
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class YRes {
  delegate bool EnumTypes(IntPtr h, IntPtr type, IntPtr l);
  delegate bool EnumNames(IntPtr h, IntPtr type, IntPtr name, IntPtr l);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibraryEx(string f, IntPtr h, uint flags);
  [DllImport("kernel32.dll")] static extern bool FreeLibrary(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool EnumResourceTypes(IntPtr h, EnumTypes p, IntPtr l);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool EnumResourceNames(IntPtr h, IntPtr type, EnumNames p, IntPtr l);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindResource(IntPtr h, IntPtr name, IntPtr type);
  [DllImport("kernel32.dll")] static extern IntPtr LoadResource(IntPtr h, IntPtr r);
  [DllImport("kernel32.dll")] static extern IntPtr LockResource(IntPtr r);
  [DllImport("kernel32.dll")] static extern uint SizeofResource(IntPtr h, IntPtr r);
  static string Str(IntPtr p) { return ((long)p) > 0xFFFF ? Marshal.PtrToStringUni(p) : null; }
  // returns name -> bytes for every resource whose name is in 'want' (case-insensitive), whatever its type
  public static Dictionary<string, byte[]> Pull(string file, HashSet<string> want) {
    var res = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
    IntPtr h = LoadLibraryEx(file, IntPtr.Zero, 0x2 | 0x20);
    if (h == IntPtr.Zero) return res;
    try {
      var types = new List<IntPtr>();
      EnumResourceTypes(h, (hm, t, l) => { types.Add(t); return true; }, IntPtr.Zero);
      foreach (var t in types) {
        // the name pointers are only valid inside the callback, so copy the string out there
        var names = new List<KeyValuePair<string, IntPtr>>();
        EnumResourceNames(h, t, (hm, ty, n, l) => { string s = Str(n); if (s != null && want.Contains(s)) names.Add(new KeyValuePair<string, IntPtr>(s, n)); return true; }, IntPtr.Zero);
        foreach (var kv in names) {
          IntPtr r = FindResource(h, Marshal.StringToHGlobalUni(kv.Key), t);
          if (r == IntPtr.Zero) continue;
          uint sz = SizeofResource(h, r);
          IntPtr p = LockResource(LoadResource(h, r));
          var b = new byte[sz];
          Marshal.Copy(p, b, 0, (int)sz);
          res[kv.Key] = b;
        }
      }
    } finally { FreeLibrary(h); }
    return res;
  }
}
"@

$names = @("PREVIEW.DLG")
foreach ($b in "PRINTIMG","PORTRAIT","LANDSCAPE","SETTINGS","HEADERIMG","ZOOMWIDTH","ZOOMPAGE","HELPIMG","LEFT","LEFTMOST","RIGHT","RIGHTMOST") {
  foreach ($s in "", "_DISABLED", "_DOWN", "_HOVER") { $names += "$b$s.PNG" }
}
$names += "DIVIDER.PNG", "TB_BACK.PNG", "TB_CENTRE.PNG", "RESIZE_HORIZONTAL.PNG", "RESIZE_VERTICAL.PNG"
$want = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
$names | % { [void]$want.Add($_) }

$sys = Join-Path $env:SystemRoot "System32"
$files = @()
foreach ($c in @((Get-UICulture).Name, "en-US")) { $m = Join-Path $sys "$c\ieframe.dll.mui"; if (Test-Path $m) { $files += $m } }
$files += Join-Path $sys "ieframe.dll"

# earlier files win: the translated window text first, then whatever the main DLL holds (IE11 keeps the images there)
$got = @{}
foreach ($f in $files) {
  $r = [YRes]::Pull($f, $want)
  foreach ($k in $r.Keys) { if (-not $got.ContainsKey($k.ToUpper())) { $got[$k.ToUpper()] = $r[$k] } }
}
if (-not $got.ContainsKey("PREVIEW.DLG")) { Write-Output "missing"; exit 2 }

New-Item -ItemType Directory -Force $Out | Out-Null
foreach ($k in $got.Keys) { [IO.File]::WriteAllBytes((Join-Path $Out $k.ToLower()), $got[$k]) }
Write-Output ("ok " + $got.Count)
exit 0
