# Yarinfox Reforged

An Internet Explorer 7 / 8 look and feel for **Nocturne 3.6.0** (Firefox 140 ESR based), a continuation of
YarinFox (itself a fork of RinFox), which was already made for Nocturne 3.x. It restyles the browser and adds the behaviour of IE8's own interface:
Favorites Center, Favorites bar with its chevron and right-click menus, command bar, status bar, Manage Add-ons window,
Add a Favorite / Properties dialogs, IE8-style error pages, autoscroll, and more.

> Not affiliated with or endorsed by Microsoft or Mozilla. "Internet Explorer" and "Windows" are trademarks of Microsoft.
> See [NOTICE.md](NOTICE.md).

## What you get

- **Browser frame:** IE8 menu bar (File, Edit, View, Favorites, Tools, Help), the IE8 command bar
  (Home, Feeds, Mail, Print, Page, Safety, Tools, Help), tab strip, address bar and search box in IE8 style, with
  IE8's chevron overflow buttons, tooltips ("Home (Alt+M)") and the IE11 "Add" search-provider button.
- **Coloured address bar:** as in IE8, the address bar turns green for sites with an Extended Validation certificate
  (the lock button shows the owner, "Apple Inc. [US]", swapping to "Identified by <authority>" every 10 seconds) and red
  for certificate errors and unsafe sites. The lock sits at the right end of the address bar with no box around it, the
  Refresh and Stop buttons take the bar's colour, and the bar dims while you point at them. Clicking the lock of a secure
  site opens IE8's "Website Identification" report.
- **Status bar:** zone panel ("Internet | Protected Mode: On"), zoom, progress, pop-up blocker, audio and offline
  indicators. A click on the audio indicator mutes the tab.
- **Favorites:** Favorites Center (Favorites / Feeds / History), Favorites bar and Favorites menu, IE8's "Add a
  Favorite" and "Properties" windows, custom icons per favorite, and the right-click menu as IE8 shows it in the bar,
  in the Favorites menu and in the Favorites Center (including Customize Title Widths).
- **Manage Add-ons window** with Toolbars and Extensions, Search Providers, Accelerators and InPrivate Filtering pages.
- **Feeds:** IE8's subscribe and feed view pages (live with the FeedBro extension).
- **Downloads:** no downloads panel or button; "View downloads" opens the Downloads folder, as in IE8.
- **Error pages:** IE8-style "Internet Explorer cannot display the webpage" and certificate error pages.
- **Details:** IE8 autoscroll cursor, restored-session balloon, tab balloon, native Windows dropdowns and
  buttons in panels, IE page icons for error pages, address-bar search dropdown in IE8's layout.
- **Patched program files:** a `xul.dll` built from Nocturne 3.6.0 source with Windows theme transitions
  (the fades of Aero buttons), and IE icons on the executables. The source patch is in `source-patches/`.

## Requirements

- Windows 7 SP1 or later (made on Windows 10 with Aero-style controls). On Windows 7, 8 and 8.1 the installer adds a small shim (yfshim.dll, source in source-win7-shim/) and three byte edits to xul.dll, so no compatibility layer such as VxKex is needed.
- **Nocturne 3.6.0 exactly** (Firefox 140.17). The patched `xul.dll` only works with that build.
- PowerShell 5.1 (included with Windows 10). Windows 7 has 2.0: install .NET Framework 4.5.2 or newer and Windows Management Framework 5.1 first; Install.cmd tells you if it is missing.

## Add-ons from Mozilla

Two add-ons the theme builds on, Feedbro and Tip Tab:

- **Feedbro** (required for feeds): https://addons.mozilla.org/firefox/addon/feedbroreader/
  It powers the Feeds tab of the Favorites Center, the feed subscribe and view pages, and the Feeds button. It is
  pinned to the command bar, right after Home, where IE8's Feeds button is.
- **Tip Tab** (`tiptab@william.wong`, GPL-3.0-only, included with the theme and installed by itself):
  https://addons.mozilla.org/firefox/addon/tip-tab/ - it is IE8's Quick Tabs. Its button is pinned at the left end of the tab row, always in that position, and the theme
  hides its tab automatically.

Tip Tab and Suggested Sites are installed from files shipped with the theme the first time Nocturne starts after the setup
wizard; you do not see them in Manage Add-ons. Feedbro cannot be shipped (its author reserves all rights), so Nocturne opens
Mozilla's own install prompt for it (skipping it if you already have it). Accept it and it takes its place by itself. A
brand-new profile cannot always reach addons.mozilla.org in its first minutes, so the prompt can take a little while to
appear; if you decline or miss it, use the link above.

Optional, from the YarinFox project rather than Mozilla (the theme styles it if present, and works without it):

- **Suggested Sites** (`suggestedSites@bruni.com`): the IE "Suggested Sites" toolbar button.

Nothing else is needed. Add-ons you already use, such as uBlock Origin, work normally. Extensions can be pinned to the
command bar through the Add or Remove Commands window, or to the status bar with "Pin to Status Bar" in an extension's
menu; right-click an extension on the status bar for Move Left and Move Right.

## Install

If you have installed a theme before by dropping a `chrome` folder into your profile and a few files into the
program folder, this does the same for you in one step.

1. Install stock **Nocturne 3.6.0**, start it once, then close it completely.
2. Download **yarinfox-reforged-installer-nocturne-3.6.0.zip** from the [latest release](../../releases/latest) and extract
   it anywhere. It contains everything, including the patched program files.
3. Double-click **Install.cmd** and accept the administrator prompt. It searches every drive and the Windows registry for
   Nocturne installations, checks each one's version (3.6.0 only), asks you to pick if there are several, finds your
   profile, copies the theme and the patched program files, and needs no further download.
4. Start Nocturne, choose **Internet Explorer 8** in the RinFox setup wizard, and restart when it asks. (The installer has
   already told Nocturne to rebuild its caches, so there is nothing to clear by hand.)
5. After that restart, accept the Feedbro install prompt.

Why administrator: the patched files go into the program folder, which is under Program Files.

Advanced: run `powershell\Install-YarinfoxReforged.ps1` from an administrator PowerShell instead. Options:
`-NocturneDir`, `-ProfileDir`, `-BinariesZip` (use a downloaded release zip), `-SkipBinaries` (theme only, no
program files), `-ApplyToolbarLayout`, `-Force`.

Everything the installer replaces is first copied to `<Nocturne>\yarinfox-reforged-backup`.

### What the installer changes

| Where | What |
| --- | --- |
| Install folder | `xul.dll`, `nocturne.exe`, `private_browsing.exe`, `uninstall\helper.exe` replaced by the patched ones; loader block appended to `config.cfg`; `defaults\pref\config-prefs.js` added; branding images patched into `browser\omni.ja`; tile images in `browser\VisualElements`; on Windows 7/8 also `yfshim.dll` added and three imports in `xul.dll` changed |
| Profile | the `chrome` folder (your old one is kept as `chrome-before-yarinfox-reforged-<date>`); a few preferences added to `prefs.js` (a copy is saved as `prefs.js.before-yarinfox-reforged`) |

A fresh profile also gets the theme's toolbar layout, the menu bar and the Favorites bar shown, and a fixed internal address for Tip Tab (its page address would otherwise differ on every profile). On a profile you have already customised, pass
`-ApplyToolbarLayout` if you want it (it replaces your layout).

## Optional Upgrade!

Want YouTube to match the era too? The folder [`optional-upgrade/`](optional-upgrade/README.md) customises the two
userscripts that bring back the old YouTube, **Project VORAPIS** and **StarTube**, with a **Late 2009 player style**,
and each comes with an **updater** that rebuilds the customised script from the newest upstream version, so it keeps
working as they update. It needs Tampermonkey and Python 3.

It is **not included in the releases or the installer zip**. Get it from the repository itself (clone it or use
"Download repository"), then follow [optional-upgrade/README.md](optional-upgrade/README.md).

## Uninstall

Double-click **Uninstall.cmd** (or run `powershell\Uninstall-YarinfoxReforged.ps1` as Administrator) to put the original program files back, then
delete or rename the `chrome` folder in your profile.

## Building the patched xul.dll yourself

`source-patches/` contains the patch for `widget/windows/nsNativeThemeWin.cpp` and the `mozconfig` that was used.
Apply the patch to the Nocturne 3.6.0 source, build with mozilla-build, and replace `xul.dll`. The build is
about 160 MB and takes hours; the release zip contains the result.

## Known limits

- Tuned for Windows 10 with Aero-style controls (`widget.native-controls.override-win-version` = 7).
- The Feeds tab needs the Feedbro extension (see "Add-ons to install from Mozilla").
- Pages inside Nocturne that are not styled by the theme (some Firefox settings pages) keep their normal look.

## Credits and licence

See [CREDITS.md](CREDITS.md). The theme is released under **CC BY-NC-SA 4.0** (see `LICENSE`), because it
includes material from BeautyFox's beta archive under that licence; Mozilla-derived parts stay under MPL-2.0
(`LICENSES/MPL-2.0.txt`).
