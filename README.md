# Yarinfox Reforged

An Internet Explorer 7 / 8 look and feel for **Nocturne 3.6.0** (Firefox 140 ESR based), built on the RinFox / YarinFox
themes and rebuilt for a modern Firefox. It restyles the browser and adds the behaviour of IE8's own interface:
Favorites Center, Favorites bar with its chevron and right-click menus, command bar, status bar, Manage Add-ons window,
Add a Favorite / Properties dialogs, IE8-style error pages, autoscroll, and more.

> Not affiliated with or endorsed by Microsoft or Mozilla. "Internet Explorer" and "Windows" are trademarks of Microsoft.
> See [NOTICE.md](NOTICE.md).

## What you get

- **Browser frame:** IE8 menu bar (File, Edit, View, Favorites, Tools, Help), the IE8 command bar
  (Home, Feeds, Mail, Print, Page, Safety, Tools, Help), tab strip, address bar and search box in IE8 style, with
  IE8's chevron overflow buttons, tooltips ("Home (Alt+M)") and the IE11 "Add" search-provider button.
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

- Windows 7 or later (made and tested on Windows 10 with Aero-style controls).
- **Nocturne 3.6.0 exactly** (Firefox 140.17). The patched `xul.dll` only works with that build.
- PowerShell 5.1 (included with Windows).

## Add-ons to install from Mozilla

The theme itself needs only one add-on from [addons.mozilla.org](https://addons.mozilla.org/):

- **Feedbro** (required for feeds): https://addons.mozilla.org/firefox/addon/feedbroreader/
  It powers the Feeds tab of the Favorites Center, the feed subscribe and view pages, and the Feeds button.
  Without it those parts stay empty. The theme already styles Feedbro's toolbar button.

After installing it, open Feedbro once so it creates its storage.

Optional, from the YarinFox project rather than Mozilla (the theme styles them if present, and works without them):

- **Suggested Sites** (`suggestedSites@bruni.com`): the IE "Suggested Sites" toolbar button.
- **Tip Tab** (`tiptab@william.wong`): the theme hides its tab automatically.

Nothing else is needed. Add-ons you already use, such as uBlock Origin, work normally.

## Install

If you have installed a theme before by dropping a `chrome` folder into your profile and a few files into the
program folder, this does the same for you in one step.

1. Install stock **Nocturne 3.6.0**, start it once, then close it completely.
2. Download **yarinfox-reforged-installer-nocturne-3.6.0.zip** from the [latest release](../../releases/latest) and extract
   it anywhere. It contains everything, including the patched program files.
3. Double-click **Install.cmd** and accept the administrator prompt. It searches every drive and the Windows registry for
   Nocturne installations, checks each one's version (3.6.0 only), asks you to pick if there are several, finds your
   profile, copies the theme and the patched program files, and needs no further download.
4. Start Nocturne, choose **Internet Explorer 8** in the RinFox setup wizard, and restart when it asks.
5. Open `about:support` and click **Clear startup cache...**.

Why administrator: the patched files go into the program folder, which is under Program Files.

Advanced: run `powershell\Install-YarinfoxReforged.ps1` from an administrator PowerShell instead. Options:
`-NocturneDir`, `-ProfileDir`, `-BinariesZip` (use a downloaded release zip), `-SkipBinaries` (theme only, no
program files), `-ApplyToolbarLayout`, `-Force`.

Everything the installer replaces is first copied to `<Nocturne>\yarinfox-reforged-backup`.

### What the installer changes

| Where | What |
| --- | --- |
| Install folder | `xul.dll`, `nocturne.exe`, `private_browsing.exe`, `uninstall\helper.exe` replaced by the patched ones; loader block appended to `config.cfg`; `defaults\pref\config-prefs.js` added; branding images patched into `browser\omni.ja`; tile images in `browser\VisualElements` |
| Profile | the `chrome` folder (your old one is kept as `chrome-before-yarinfox-reforged-<date>`); a few preferences added to `prefs.js` (a copy is saved as `prefs.js.before-yarinfox-reforged`) |

A fresh profile also gets the author's toolbar layout. On a profile you have already customised, pass
`-ApplyToolbarLayout` if you want it (it replaces your layout).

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
