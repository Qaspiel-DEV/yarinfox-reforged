# Changelog

Key: + added, - removed, * changed. The first entry is measured against YarinFox by ImSwordQueen, the base of this project.

## v1.0.15
* Smaller Inner Borders: the top edge now uses the system frame like the sides and bottom, so it can be grabbed to resize, also when snapped, instead of the pointer falling through to the desktop
+ Update check: on every start the browser looks for a newer release on Codeberg. If there is one, a balloon drops from the Help button (which is shown at the right end of the command bar for the moment if it is hidden), "What's New in Internet Explorer 8" becomes "Update Available for Internet Explorer 8", and the update downloads in the background. Choosing it closes the browser (with its close prompt), runs Install.cmd, and starts the browser again with the caches cleared on the release's changelog
* New Tab button behaves like IE8's (measured in the IE8 shell): the dotted focus rectangle shows while it is pressed and stays if the press ends off the button; holding it or right-clicking it shows no containers menu; the middle button does nothing

## v1.0.14
+ Dragging a tab shows IE8's two black arrows where it will land, using IE8's own rules for where they appear; the tab moves when you let go
+ A tab can be dropped onto another window's tab strip
+ Pressing a tab that is already selected, or focusing it with the keyboard, shows IE8's dotted focus rectangle
* While dragging, the pointer is IE8's own tab-drag cursor over the tab strip and its red circle elsewhere (original cursors from ieframe.dll)
* Smaller Inner Borders: the sides and bottom can be grabbed to resize again
* Closing several windows at once from the taskbar: a minimized window is restored so its "close all tabs" question can be seen

## v1.0.13
* Feeds button: dropdown arrow is centred in its hover frame, as on Home and Print
* Reopen closed tabs, the home page list and the tab list show the same icon as the tab for pages without an icon (New Tab, Troubleshooting Information)

## v1.0.12
* Error-page address bar button is IE8's red shield
* Settings in Manage Add-ons opens the extension's own options page
- Gear icon on extension pages

## v1.0.11
+ Icons for addons.mozilla.org and translate.google.com
* Certificate transparency off
* Installer downloads binaries from v1.0.10

## v1.0.10
+ Suggested Sites: 510 sites in 64 groups, with bundled icons
* Security report uses IE8's wording and icons from ieframe.dll
* Certificate error text follows the actual error
* Website Identification: white report for ordinary sites, green only for Extended Validation
* Pressing a button while its menu or report is down closes it
* Bundled add-ons update from disk when newer

## v1.0.9
+ Tip Tab bundled (GPL-3.0-only, unmodified)
+ Client Edge item in View > Style
+ Installer detects and clears other themes' settings
* New tab page: Reopen closed tabs lists this session's closed tabs
* Address bar arrow opens and closes the address list, with IE8's grey border when lit
* Floating Explorer bar is no longer restored in new windows
* Disabled checked menu items no longer draw a doubled tick

## v1.0.8
+ IE8-style security warning report
+ Sunken 2px page edge, and Page > Style > Client Edge tick box
+ Pin an unpinned add-on again from Manage Add-ons
* Tab dragging, add-on lists, full screen, status bar menu and Explorer bars fixed
* Tab drag cursor is IE8's own Aero cursor and follows the mouse scheme
* Lock button matches IE8 pixel for pixel
* Reader view in plain 2009 Microsoft style
* Only IE8's address bar buttons remain
* Tip Tab, Feedbro and Suggested Sites hidden from Manage Add-ons and Add or Remove Commands (Feedbro stays listed)
- Tab groups
- Session restore suggestion bar

## v1.0.7
+ DuckDuckGo era icon

## v1.0.6
* Installer fix

## v1.0.5
* Installer and first-run layout fixes

## v1.0.4
* Installer fix

## v1.0.3
+ Suggested Sites bundled, with first-run layout
* Installer fix

## v1.0.2
* Default toolbar layout
* Installer fix

## v1.0.1
* Address bar button style fix
* Installer fix

## v1.0.0
+ Patched xul.dll built from Nocturne 3.6.0 source, with Aero button fades
+ Installer with Nocturne detection, plus Install.cmd and Uninstall.cmd
+ Favorites Center, Favorites bar with chevron and right-click menus, Add a Favorite and Properties windows
+ Manage Add-ons window: Toolbars and Extensions, Search Providers, Accelerators, InPrivate Filtering
+ IE8 command bar, status bar zone panel, Website Identification report
+ Green (EV) and red (unsafe) address bar, with the lock showing the owner
+ Feeds subscribe and view pages through Feedbro
+ IE8-style error pages
+ Autoscroll cursor and restored-session balloon
* Downloads panel replaced: View downloads opens the Downloads folder
