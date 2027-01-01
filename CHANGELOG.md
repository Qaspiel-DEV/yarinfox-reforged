# Changelog

Key: + added, - removed, * changed. The first entry is measured against YarinFox by ImSwordQueen, the base of this project.

## v1.0.54
* PDF viewer: the toolbar and the sidebar strip are drawn in IE's blue and light-blue with plain CSS, so a PDF from a website looks the same as one from your computer (before, a PDF from the web had a white bar with white, unreadable text, because Windows only draws the themed bar for local files)
* PDF viewer: the custom icons (Print, Save, Zoom in and out, Find, Sidebar) are attached to the buttons of the PDF viewer in Nocturne 3.6, which had different names, so most of them showed the plain black viewer icons; the dividers are one dark and one light pixel on the centre line of the icons, the arrows sit on the icon centre line, and the selected sidebar view is a tab joined to the page list again
* PDF viewer: the Signature, Highlight and Stamp editing buttons and the image alt-text entry in the tools menu are removed; only Free Text and Ink remain, with Adobe Acrobat's Text Box and Pencil icons
* PDF viewer: the Find button opens IE8's Find window (the one Ctrl+F opens) instead of the viewer's own find bar
* PDF viewer: with Adobe Acrobat or Adobe Reader installed, the Free Text and Ink buttons open the PDF in it, as IE with the Adobe add-on did; without it they remain the viewer's own tools
* Print: the Print button, Ctrl+P, the Print drop-down and the PDF viewer's own Print button open the Windows print dialog for a PDF too, and all pages print (before, a PDF opened the browser's own print panel)

## v1.0.53
* Command bar: the commands added with Customize Toolbar (New Window, Cut, Copy, Paste, Full Screen, Developer Tools, Print Preview, Page Setup, Save As, Send Page or Link by E-mail, View Source, Webpage Privacy Policy, Delete Browsing History, Internet Options, Online Support, Manage Add-ons, InPrivate Browsing, Zoom) did nothing once the window that first started the browser was closed, and in every other window they acted on the wrong one; each now runs in the window it was pressed in. The icon half of the Zoom button, which did nothing, now steps through the zoom levels
* Tooltips: a tooltip no longer runs past the edge of the screen (it did in fullscreen, and in a window next to the screen edge); as in Windows it moves left at the right edge and above the pointer at the bottom edge
* New Tab: pages deleted from History no longer appear in the list of closed tabs to reopen
- Optional Upgrade: the old method (Install-Upgrade.cmd and the Python updaters and servers for VORAPIS and StarTube) is removed; the self-patching userscripts replace it, need only Tampermonkey, and the README now describes only them. Remove-Upgrade.cmd stays for anyone who had installed the old updaters

## v1.0.52
* Downloads: the Cancel Downloads button in the warning shown when you close the window or quit with downloads running now really cancels them: each running download is stopped, its partial file is deleted and it is dropped from the list, so it does not restart at the next start
* Manage Add-ons now opens as a modal dialog, so clicking the browser window behind it flashes the dialog and plays the system sound, as in IE8
* Manage Add-ons: every link or button that goes to a web page (the Find more and Learn more links, an add-on's Settings, Home page, Installed from, the search link) opens the page in a new browser window; More information opens the Add-ons Manager on that add-on's page in a new window
* Manage Add-ons: a list that fails to load, or loads too slowly, no longer leaves the left-hand list stuck on the old view (it shows empty and the next click still works)
* Manage Add-ons: the window now matches IE8's Manage Add-ons dialog measured pixel for pixel: the header text, the column headers (one grey line under them, the band running across the whole width), the list rows and group lines, the scroll bar running up beside the column headers, IE8's way of cutting long text with "...", the blue selected item in the Add-on Types list, the drop-down, the details pane gradient and the footer and button sizes; the search-provider check box is IE8's own picture. Delete all in InPrivate Filtering is enabled even when the list is empty, as in IE8
* Manage Add-ons: the four Add-on Types icons were saved with a solid background and cut off one pixel at the right; they are rebuilt from IE8's own dialog with proper transparency, so a hover or selection shows through them
+ Optional Upgrade: two self-patching Tampermonkey scripts, `Vorapis-self-patching.user.js` and `StarTube-self-patching.user.js`, that download the newest VORAPIS or StarTube, apply the 2009 player customisation in the browser and run it, so no Python or local server is needed (the local updaters stay as an alternative); in the repository only, in `optional-upgrade/`, and not part of the zip

## v1.0.51
* Start-up: the browser now opens like IE11. It stays ready in the background when its last window is closed (Exit still quits it) and starts ready at sign-in, so the next launch shows its window in about 0.15 s instead of 0.8 s or more. The installer sets the user environment variable MOZ_APP_ALLOW_WINDOWLESS and adds a Startup entry (the IE8WarmStart script closes the window that entry opens); the uninstaller removes both. Costs a background process of about 570 MB of memory while no browser window is open (Ctrl+Shift+Q or Exit quits it completely)
* Start-up: while no browser window is open, the background instance now releases its caches and spare helper processes shortly after the hidden window closes, so it idles at roughly half the memory it did (445 MB instead of 564 MB measured on a test profile; a profile with many tabs saved holds more)
* Print: the Print button, Print... in its drop-down and in the context menus, File > Print and Ctrl+P now go straight to the system print dialog, as in IE, instead of opening the print preview; Print Preview... still opens the preview. PDFs keep the browser's own print panel
* Print: a printer that saves to a file (Microsoft Print to PDF, XPS, Journal Note Writer) now offers the page's title as the file name in its Save Print Output As window; before, the name was empty in the preview's Print button
* Print Preview: the gear button (Page Setup) no longer opens a dialog
* Engine: a second binaries zip, yarinfox-reforged-binaries-pgo-nocturne-3.6.0.zip, is attached to the GitHub release only. It holds an engine (xul.dll) rebuilt with profile-guided optimisation, about 8 to 9 percent faster to the first paint and the restored session (measured 858 ms before and 784 ms after on one computer). The installer zip still carries the previous engine, and the Windows 7 and 8 fix does not apply to the new one yet

## v1.0.50
* Status bar: pressing the zoom arrow a second time quickly (within 600 ms of the first press) no longer fades the menu out; as in IE11 the menu closes at once and fades in again with the arrow still pressed. A slower second press still fades the menu out

## v1.0.49
* Status bar: the zoom control now follows IE11's, measured frame by frame against a real IE11 window. Pressing the magnifier half shows IE11's pressed frame at once (content one pixel down and right) and fades back to the hover frame in 4 steps on release; pressing the arrow half opens the menu on the press (not on release) and keeps the arrow pressed, with the hover frame behind it, while the menu is open
* Status bar: pressing the arrow again while the menu is open fades the menu out in a straight line over 165 ms and leaves the arrow looking pressed, whatever the mouse does, until the next press (as IE11 does); closing the menu any other way (choosing an item, Esc, clicking elsewhere) takes the pressed look away at once
* Status bar: the zoom menu is IE11's: 176 px wide, Ctrl +, Ctrl - and Ctrl+0 shown in a right-aligned shortcut column, the levels as radio items and a Custom... entry with a percentage dialog (10 to 1000)
* Status bar: the zoom control and its menu now match IE11 pixel for pixel: the percentage and the menu text are drawn from strips cut from IE11 (the browser's own text is not ClearType), for the common zoom levels (30, 50, 67, 75, 80, 90, 100, 110, 120, 125, 133, 150, 170, 175, 200, 240, 250, 300, 400 and 500%; other levels use the browser's text), and the highlighted menu item is IE11's picture of it, also for the checked level
* Status bar: pressing the arrow again while the arrow is pressed no longer breaks it: a press while the menu is still opening or just after it closed was lost or left the arrow stuck pressed with no menu, and the browser's refusal to reopen the menu right after it closed is now retried
* Status bar: the zoom control writes its events to zoomdebug.log in the profile folder when the preference yarinfox.zoomdebug is true (off by default)

## v1.0.48
* A favorite's custom icon now also reaches sites behind a browser check (Cloudflare adds a long code to the address, which stopped the match), and a favorite that is a site's front page gives its icon to every page of that site (www and non-www alike); a favorite for a deeper page still applies to that page only
* Start-up cache: the installer already clears the browser's start-up cache, so the new loader and the favorite icon code take effect at the first start after an update (a profile that keeps an old cache can need one extra restart)

## v1.0.47
* Start-up: about twice as fast on a warm start (first paint measured at about 850 ms before and about 435 ms after, on the same computer). The theme's scripts are now read from the browser's script cache instead of being compiled again from disk on every start (the loader had bypassed the cache for every script), and the "Favorites" wording strings are registered before the first window exists, so the window no longer translates all its text a second time while starting (that alone cost about 150 ms). After any change to the theme's scripts, the next two starts are slower while the cache is rebuilt
+ A favorite's custom icon (Properties > Change Icon) now also replaces the site's own icon on the tab and in the address bar whenever that exact page is open, as a resource override would. Removing the custom icon, or the favorite, puts the site's own icon back
* Home page: the Suggested Sites list is now built from the Suggested Sites add-on's suggestions for each of your frequent sites, merged into one list of 4 (a site suggested for several of them, or for one you visit more, ranks higher; the frequent sites themselves are left out). With no frequent sites yet, the standard four stay

## v1.0.46
* Favorites bar: fixed the right-click menu of a favorite (items greyed out, or doing nothing when chosen) and the double-arrow menu closing the moment it opened, on profiles whose saved order of the Favorites bar has the bookmarks first. The Favorites button script and the saved order disagreed and took the bookmarks out of the window and back every few hundred milliseconds; the bookmarks are no longer moved by that script, and an older saved order is put right once at start-up

## v1.0.45
* Favorites bar: after the bar is moved at start-up, its bookmarks view is built again in its new place (the 1.0.44 repair put the old command controller back, which on some computers left the menu's items enabled but doing nothing)
* Favorites bar, double-arrow button: its whole box, drawn or not, no longer drags the window, maximizes it by double-click or shows the window menu on right-click (a press on the undrawn part of the box started a window drag, which closed the menu the button had just opened). A hidden button has no box, so nothing changes then

## v1.0.44
* Favorites bar: its right-click menu no longer opens with Open, Cut, Copy, Delete, New Folder and Properties greyed out. Moving the bar at start-up could lose the command controller of its bookmarks view on some computers (it depends on how fast the start-up is), and a safety net now puts it back before the menu is built

## v1.0.43
* Installer: the preferences the theme needs (native menus, the tab manager, the private-window theme, drag images, tabs below the title bar, the old address bar and two rows of top sites) are now set on every install, also on a profile that had already finished the setup wizard, so an installation behaves like the author's own profile (context menus, favorites properties, copy and paste)

## v1.0.42
+ Suggested Sites: rebuilt as IE8's Web Slice flyout, measured from a real IE8 screenshot: the 330 x 281 frame (1px #afb8ca border, 4px #f8f8f8 padding, 3px corners), the green "Top N websites that are similar to" heading and page title, blue site links in Segoe UI, "Other Suggestions", and the bottom bar with the Open and Refresh icons (IE8's own tooltips), the address, the padlock and the resize grip
+ Suggested Sites: Refresh shows IE8's own Loading page (its spinner, taken from ieframe.dll.mui); Open goes to a full Suggested Sites page in the tab, laid out like Microsoft's Suggested Sites page; no suggestions shows the popular sites
+ Suggested Sites: the flyout hangs from the left edge of its button and appears at once, without the fade and the jump
+ Suggested Sites: 64 categories and 510 sites, with each site's IE8-era icon where the Internet Archive has one and otherwise the oldest from 2009 on
+ Suggested Sites: any address on ieonline.microsoft.com, typed or followed from a link, opens the full Suggested Sites page for the page being viewed, and the address bar shows https://ieonline.microsoft.com/ with its padlock
* about: pages: about:Tabs and about:InPrivate are IE8's names (about:newtab and about:privatebrowsing stay as aliases) and show with capitals in the address bar
* Suggested Sites panel: the mouse press does the work (the panel never receives the release, which left buttons stuck down)

## v1.0.41
* Favorites pane: with the Favorites bar hidden, the floating pane no longer covers the tab row; its top border is 5px above the page area and its bottom edge stops 78px above the status bar, as measured in the IE8 shell

## v1.0.40
+ Home button menu: "Add or Change New Tab Page..." (one new tab page only: this webpage, or the default New Tab page), and the Remove submenu has three groups with dividers: the home pages, the new tab page and Remove All
* Add or Change Home Page dialog: rebuilt from IE8's own dialog template (its wording, accelerator letters U, A, C, Y and N shown only after Alt is pressed, its icon, layout and button sizes); Yes is the default button
* Home and Print buttons: they are let go before a dialog from their menu opens (they stayed pressed while the dialog was up)
* Tab tooltips: a web page's tooltip shows its title and, under it, its address as in IE8; pages of the browser itself (about:) show the title only
* InPrivate popup: the "Learn more about InPrivate" link opens Mozilla's page on private browsing
* Address bar and tab: they no longer flash red for a moment when the custom New Tab page opens
* Tab icon: going Back to a page without an icon drops the old icon at once (it took a second)

## v1.0.39
+ InPrivate indicator: pressing the blue InPrivate indicator in the address bar opens IE8's "InPrivate Browsing is On" popup (its texts, icon and layout are IE8's, including the 1px border and Windows' drop shadow, with the X button and the "Learn more about InPrivate" link). The indicator itself has IE8's three looks: resting, hover (fades in and out in four steps) and pressed (at once), each drawn from pictures taken from the IE8 shell
* InPrivate windows: the browser's own "Private Browsing" mask and label, shown on the right of the command bar, are hidden (their style rule looked for an id that does not exist)
* Search box: the arrow's dropdown menu fades in as IE8's menus do
* Tabs: a tab's close button is shown on the selected tab only, and it closes the tab with one click (the first click right after selecting the tab used to do nothing)
* Quick Tabs: opening it no longer plays the navigation sound
* Tabs: going Back to a page that has no icon of its own (the Welcome page, for one) no longer leaves the icon of the page you came from on the tab and in the address bar; the old icon is dropped at once, and a page that does have an icon on file gets it
* Favorites pane, arrow menu: Synced Tabs is gone from the sidebars, and the extension sidebars (Stylus and so on) are listed as plain items with their icon on the left, under a divider, instead of in an Other Sidebars submenu
* Welcome and New Tab pages: add-on pages (moz-extension: addresses, the add-ons manager) can no longer appear in the frequent sites and recent pages lists

## v1.0.38
* Middle-click scroll marker: the circle is no longer cut off at the edges of its square, and it shows on every installation (its picture was looked up in the wrong folder, so it could be missing altogether)

## v1.0.37
* Favorites: a favorite with no icon of its own shows IE8's own default icon (the "e" on a page sheet, taken from IE8's url.dll) in the Favorites pane, the Favorites bar, the Favorites menu and the favorite's Properties dialog, instead of the browser's own default icon; Suggested Sites shows the same icon
* Floating Favorites pane: it now starts at the top of the tab row and covers it, as in IE8 (it was drawn below the row)
* Menus: the Tab List and Add to Favorites arrow menus show again; the zoom menu's way of finding its window (v1.0.36) made them invisible
* Favorites bar: the highlight of Add to Favorites Bar, Suggested Sites and every favorite now fades out in IE8's four steps as well (only the fade in was there); the double chevron button was checked against IE8 and already matches
* Change Icon (a favorite's Properties): a blue link in the empty space beside the preview, "Use an icon from IE8's time", sets the icon the site had in 2009/2010 for that favorite when you press it (nothing is changed on its own); it shows only when such an icon exists
* Favorites button: its inside no longer differs between the Favorites bar and the tab row (the text sat 1px further right and 1px lower on the bar, and the frame was narrower than IE8's); the frame is now IE8's 85 x 24 with the star 10px and the text 29px from its left edge, in both places, and the hover fade is unchanged

## v1.0.36
* Status bar: the zoom menu fades in as IE8's does (a straight 155 ms fade, the same as the right-click menus), also when it opens again after a second press on the arrow; its window is found by position when the system does not report it under the menu's middle

## v1.0.35
* Status bar: the zoom menu opens when the mouse button is let go on the arrow (not when it goes down), and the hover frame fades out as it opens, as in IE8; pressing the arrow while the menu is open closes it at once and letting go opens it again, with no highlight coming back
* Docked pane: the X button's hot frame and red X fade in and out over the grey X in IE8's four 62 ms steps (they appeared at once); pressed is still drawn at once, and the X ends 6px before the pane's line as in IE8 (it was 5px)
* Status bar: the zoom control's hover frame now fades out in IE8's four steps and then goes with the last one; the native toolbar-button theme under it kept its own fade and made the frame vanish one step late
* Status bar: the zoom control's frame, magnifier, percentage and arrow sit exactly where IE8's do (the frame was 3px too low, so its bottom was cut off by the window edge)
* Status bar: the divider in front of the zoom control is IE8's (1px #D7D7D7, 2px before the frame), the zoom arrow is IE8's #282828 instead of black, and the bar has IE8's white line along its right edge
* Status bar: the whole arrow half of the zoom control opens the zoom menu (only the 7px glyph did)
* Docked pane: the line along its right edge, up beside the tab row, no longer has a second, lighter line (#CCD5E1) next to it; IE8 draws only the one #8B919F line
* Docked pane: the gap between the pane's right-edge line and the first tab or Quick Tabs button is IE8's (a lone tab is 10px from the line with the Favorites bar shown, 1px with it hidden; the Quick Tabs button 11px; the lone tab was 11px and the button 10px)
+ Status bar: the zoom control is now IE8's two-part button (reported by Codeberg issue #2): the magnifier and percentage cycle 100, 125, 150 and 75% when clicked, and the arrow opens the zoom menu (Zoom in, Zoom out, 400% to 50%, the current size checked). Its frame appears on hover and fades in and out in 4 steps of 62 ms like IE8's, drawn from the exact pixels of the IE8 shell
* Menu bar: the inactive-window grey now matches the IE8 shell exactly (#A0A0A0, measured; it was a darker #6D6D6D)

## v1.0.34
* Menu bar: the menu names turn grey while the window is not in front, as in IE8 (they stayed black)

## v1.0.33
* Docked pane: the address bar's suggestion dropdown now shows above it instead of underneath
+ Add to Favorites (pane): the arrow menu has an "Other Sidebars" submenu listing extension sidebars (such as Stylus) and Firefox's other sidebars; it is hidden when there are none

## v1.0.32
* Favorites pane: the list is white all the way down with a bottom border, level with the Feeds and History panes
* Docked pane: it can be resized again (its splitter was hidden under the raised pane); the tab row follows as it is dragged
* Window drag: any empty space on the Favorites bar (not only the strip beside the Favorites button) drags the window and double-click maximizes it; bookmarks still behave as before
* Add to Favorites (pane): the arrow half is a real split button: separate pressed looks for each half as drawn by IE8 (the Add half moves its content 1px; the arrow half stays pressed while its menu is open, the Add half stays hot), and it opens IE8's own menu (Add to Favorites Bar, Add Current Tabs to Favorites..., Import and Export..., Organize Favorites...) on mouse down, instead of Firefox's sidebar switcher
* Large icons: the tab-list arrow is no taller than the Quick Tabs button, the tabs end on the row's bottom line, and the selected tab no longer has a line under it
* Favorites Center (docked): the tab row now sits to the right of the pane, as in IE8, with the first tab 11px from the page's left edge; with the Favorites bar shown the pane starts beside the tab row. The TipTab and Quick Tabs buttons move with the tabs. The pane has IE8's 231px width, 33px title row, #898C95 list edges (all three panes) with 5px / 7px gutters, the 1px page edge line, and the Favorites / Feeds / History tab widths. The dropdown arrow is near black. The Favorites button on the tab row has IE8's position
* Add to Favorites icon (pane and page menu): IE8's own icon (star with the plus at lower right); it was mirrored
* Status bar: showing or hiding it is remembered (in its own preference) and applied to every window; it no longer comes back or disappears after a restart
* Sub-menus: Home > Remove is now as wide and as tall as IE8's (its entries and "Add or Change Home Page..." / "Remove All..." worded as in IE8); every sub-menu is at least 150px wide; Tools > Explorer Bars lists Favorites, History and Feeds with IE8's shortcuts (Ctrl+Shift+I / H / J, right-aligned)
* Shortcuts: Ctrl+I / J / H open the Favorites, Feeds and History panes (with Shift, pinned), Ctrl+K duplicates the tab, Ctrl+Q shows Quick Tabs, Alt+C opens Favorites; Page Info, Downloads, the Library windows (Ctrl+Shift+O, Ctrl+Shift+Y) and the bookmarks sidebar (Ctrl+B) no longer have a shortcut

## v1.0.31
* Favorites: a bookmark with no icon, or with Firefox's grey default, shows IE8's blank page icon (as the tab does) on the Favorites bar, in the menus and in the Favorites and History sidebars, instead of the grey globe
* Favorites: the old-era site icon lookup is for History only; Favorites in the sidebar no longer use it, so the sidebar and the toolbar show the same icon

## v1.0.30
* Tip Tab button: the command bar button highlights (v1.0.29) were also applied to it and broke its look; it is left alone again

## v1.0.29
* Feeds and History side panels: their list boxes now have the same edges as the Favorites panel. The border colour is #828790, the box runs to the same right edge (the 2px white strip outside it is gone), and the Feeds box ends at the same row as the others, with the panel background below it
* History panel: its box started one row higher than the Favorites and Feeds boxes; the tab row is 1px taller so everything below it sits where it does there, with no gap
* Command bar, all text labels: the arrows of Home, Feeds and Print were 1px too far right, and the arrows of Page, Safety and Tools sat off-centre in frames 4px too narrow. They now sit where IE8's do
* Toolbar menu: Customize > Hide Favorites Buttons only appears when the menu is opened with Shift + right-click

## v1.0.28
* Menu bar: pixel-matched to the IE8 shell. The bar is 20 rows plus its grey line, items touch and have 8px of text padding each side, and a hovered, keyboard-selected or open item is solid #0078D7 with white text over the full height. Underlined letters now follow Windows: hidden until Alt is pressed (or a key is used in an open menu) and hidden again when menu mode ends, so menus opened with the mouse show none
* Menu bar: it no longer shows as a thin strip of menu names over the page in full screen (F11 or a page's video player)
* Command bar buttons (Home, Feeds, Read Mail, Print, Page, Safety, Tools, Help, the added commands and extension buttons): the hover, pressed and menu-open frames are drawn in CSS from the exact pixels of IE8's own frames (_ie8hl.css) instead of stretched pictures. The same frame is now correct at every width and in every label mode (all text labels, selective text, no text labels) and with small or large icons, down to the divider and arrow half of Home, Feeds and Print. Checked pixel for pixel against the IE8 shell in all of those modes
* Command bar buttons: the frame fades in and out in 4 steps of 62 ms, the same timing as IE8's, pressed and menu-open frames appear and go at once, and the frame no longer moves up or down during the fade
* Command bar buttons: with all text labels, Home, Feeds, Read Mail and Print have IE8's widths and text position; with no text labels, Page, Safety and Tools are an icon and an arrow (33px, 41px large) as in IE8
* Command bar buttons: the icon and label move 1px right and down while a button is pressed, as in IE8 (in a button with an arrow half, only the icon half moves). The arrow half of Home, Print, Feeds and the added commands is drawn pressed from the moment the mouse goes down on it, and its menu opens then, not when the mouse is let go
* Command bar buttons: the translucent grey box behind a label while a button was pressed, and the pale box behind labels in all-text-labels mode, are gone
* Home / Print arrow: the arrow half is the last 16px of the button in every mode (it was a fixed 29px from the left, so with text labels most of the button opened the menu)
## v1.0.27
* Favorites button: hovering it no longer flickers. The script that places the button kept re-inserting it into the Favorites bar about 13 times a second, which dropped its hover state and restarted the highlight fade every third of a second
## v1.0.26
+ Toolbar menu: Customize now has "Hide Favorites Buttons". It hides the Favorites button, the divider and the Add to Favorites button, whether or not the Favorites bar is shown. The choice is saved and applies to every window after a restart (asked for on Codeberg issue #2)
+ Right-click menus: the page, tab, toolbar and text-box menus now fade in as IE8's do (a linear fade of about 175 ms; sub-menus and closing stay instant)
* Command bar menus: the Page, Safety, Tools, Help, Home, Print, Search and Feeds menus and their sub-menus are matched to IE8 pixel by pixel: widths (Safety and Help were too long), row and separator heights, hover bar, frame and sub-menu placement (reported by Codeberg issue #2)
## v1.0.25
* Menus: the command bar menus, their sub-menus and the right-click menus now have Windows' own drop shadow and a single thin grey border, with no extra frame (reported by Codeberg issue #2)
* Status bar: turning it off from Tools > Toolbars, the menu bar or the right-click menu no longer leaves an empty strip at the bottom of the window
* New tab page: add-on pages (Stylus, Tip Tab and other extension pages, the add-ons manager) no longer appear under Reopen closed tabs
## v1.0.24
* Right-click menus (page, tab, toolbar and text boxes): the thick black frame around them is gone. v1.0.23 gave them a drop shadow, but Windows makes the window of a right-click menu opaque, so the shadow's margin was drawn black. They have the flat IE look again; the command bar menus keep their shadow (reported by Codeberg issue #2)
## v1.0.23
+ Menus: the command bar menus (Page, Safety, Tools, Help, Home, Print, Search, Feeds), their sub-menus and the IE8 right-click menus now have IE8's soft drop shadow at the right and bottom (reported by Codeberg issue #2)
* Error pages: the web error pages (about:neterror, about:certerror) were being styled by two overlapping style sheets, which gave a broken gradient background and a boxed "Refresh the page." button. The old copy is removed, so they now show IE8's red cross, blue heading, white-to-grey gradient down the whole page and the blue bulleted "Refresh the page." link (reported by Codeberg issue #2)
* Address bar: while its dropdown is open, the pressed arrow button now has its grey right edge too, so no side is missing when there is a lock, shield or other item next to it
* Error pages: the web error pages are now IE8's own pages, built from the markup, style sheet and strings in ieframe.dll: page not found and the other network errors (the globe with the red cross, "What you can try:", the Diagnose Connection Problems button, and "More information" that opens the list of causes), "The address is not valid", "Navigation to the webpage was canceled", "The webpage cannot be displayed", "The webpage is unavailable because you are offline", the certificate error page (red shield, pink top, close and continue links) and the reported unsafe website page. Errors that need Firefox's own controls keep Firefox's page in IE8's colours. Diagnose Connection Problems runs the Windows network troubleshooter and then refreshes the page when the computer is online
* Back and Forward menus: the pages in the menu of the Back and Forward buttons use the same site icons as the history (the icons from late 2009), and the blank page icon for pages with no icon, instead of today's icons and the browser's globe
* Site icons from 2009: 65 well-known sites (YouTube, Yahoo, Wikipedia, MSN, Amazon, eBay, Facebook, GitHub and more) now come with their 2009 icon inside the browser and show at once, with no lookup. Every other site is looked up in the background, four at a time, and kept as one small file in the profile. The cache is read from memory, so using an icon takes no time, and one call empties it; it is emptied by itself whenever the browsing history is cleared. It now lives outside the browser's chrome folder, so it is never copied into a release or the project (earlier versions kept it inside, and it recorded which sites you visit). Icons already collected are carried over
* Home, Print and Feeds buttons: their dropdown arrows open again. The window drag script was treating the arrow half of these buttons as empty glass and swallowing the click
## v1.0.22
- Window drag: pulling a maximized window down from empty space on the tab row or command bar no longer restores it (the pointer jumped onto the glass). Pulling the glass (the address bar row), moving a restored window from the tab row and command bar, and double-clicking empty space to maximize or restore are unchanged
* Favorites button: it stays pressed down for as long as the unpinned Favorites Center is showing, and returns to normal when the pane is pinned or closed. Its hover highlight fades as before, but the pressed (shadowed) frame now appears and goes at once, as on the command bar buttons
+ Favorites Center: Escape closes the unpinned pane on any page. With the pane pinned, Escape beeps (the shell's beep) when it has nothing else to do, as in IE8
* Favorites Center: the Feeds tab now has the white inner box and edge the Favorites and History tabs have, and the pane's light blue fades to grey towards the bottom
* Favorites Center: pressing the pin now remembers it, so the pane comes back pinned after a restart (closing the browser no longer forgets it), and a pane opened by hand while the window is starting is no longer closed again
## v1.0.21
* Update: no more silent wait. Clicking the update balloon asks "Install the update?" at once, even while the update is still downloading; if it is, a balloon shows the download progress and the install carries on when it finishes
* Update: the update is unpacked in the background as soon as it has downloaded, so the installer and its permission prompt start right after the browser closes instead of after a long pause
## v1.0.20
* Update balloon: the shape is fixed. The top corners and the tail were drawn wrongly (the top edge ran past the right corner). The balloon is now put together from the captured IE8 balloon with its corners, edges and tail intact, the tail on the left or, near the window edge, on the right. It is the same balloon as "This tab has been recovered"
## v1.0.19
* Update balloon: it is now the same IE8 balloon as "This tab has been recovered" (IE8's own shape, shadow, gradient, icon and close button, the close button lighting up red under the pointer) instead of a yellow tooltip-style box. It sizes itself to the text and points up at the Help button, with its tail on the right when the button is near the edge of the window

## v1.0.18
+ Windows 7, 8 and 8.1: the patched xul.dll now works there without a compatibility layer such as VxKex. The installer detects the Windows version, copies a small shim (yfshim.dll, source in source-win7-shim/) next to nocturne.exe and makes three byte edits to the installed xul.dll, after checking its SHA-256 and with the original put back if the result is not the expected file. Windows 10 and later are not touched
+ Install.cmd and Uninstall.cmd tell you straight away when PowerShell is older than 5.0 (Windows 7 has 2.0) and what to install, instead of failing with a parse error
* Uninstall removes yfshim.dll
## v1.0.17
+ Window drag: press and drag empty space on the glass (the address bar row), the tab row or the command bar to move the window. Before, only the title row moved it. Buttons, the address bar, the search box and tabs behave as before; a plain click stays a click
+ On the glass the drag is a real title bar drag: Aero Snap, pulling a maximized window down to restore it, and the window going back to the top edge when let go above the screen all work exactly as on the title bar
+ On the tab row and command bar the drag moves the window without Aero Snap; a window let go above the top of the screen goes back to the top edge, and a maximized window is restored when pulled
+ Double-clicking empty space maximizes or restores the window
+ Right-clicking the glass opens the real Windows system menu (Restore, Move, Size, Minimize, Maximize, Close), the same as on the title bar. Empty space on the tab row and command bar keeps its own menu
* History dropdown: only the arrow is the button now; the glass around it moves the window instead of opening the menu
* Tooltips: glass between buttons no longer shows the tooltip of the last button used
* Favorites button: pressing it no longer lays a yellow tint over the button, which hid its pressed shadow
* Search providers: clicking a provider in the address bar or search box dropdown only switches to it. The dropdown stays open so the search can go on, and the empty box shows the new provider's name at once. Nothing is searched by the click
* Update check: looks on GitHub and Codeberg, uses the newest release, and uses the other one alone if one of them cannot be reached. Download and SHA-256 check as before
+ Optional Upgrade (Project VORAPIS and StarTube 2009-player customisations, with one-click installer): in the repository only, in `optional-upgrade/`, and not part of this zip

## v1.0.16
* Tooltips: the old address of a bookmark or site (for example from "Your frequent sites") no longer follows the pointer over blank page space, headings or other pages. Items on the Welcome and New Tab pages show their own tooltip, each one its own, and nothing else on a page shows one
* Tooltips: one for something the pointer has already left (a closed tab's, for example) is not shown, a tooltip over a web page updates and hides when the pointer moves, and the tooltip is always switched off when it hides

## v1.0.15
+ Update check: on every start the browser looks for a newer release on Codeberg. When there is one:
+ A balloon drops from the Help button. If that button is hidden in "Add or remove commands", it shows at the right end of the command bar until the balloon is gone, then goes back
+ "What's New in Internet Explorer 8" becomes "Update Available for Internet Explorer 8", in the Help button's menu and in the menu bar. Without a newer release it stays as it was
+ The update downloads in the background and is checked against the SHA-256 in the release. Choosing the item asks first, then closes the browser (with its normal close prompt), runs Install.cmd, and starts the browser again with the caches cleared on the new release's changelog
* New Tab button behaves like IE8's, measured pixel by pixel in the IE8 shell: pressing it shows its icon, the hover background (even if the pointer moves off while held) and the dotted focus rectangle; if the press ends off the button, no tab opens and the rectangle stays
- New Tab button: holding it or right-clicking it no longer shows the containers menu, and the middle button no longer opens a tab (IE8 does neither)
* The dotted focus rectangle (on a pressed tab or the New Tab button) goes as soon as the focus moves anywhere else: a press on another part of the window or the page, or another window or program, as in Windows
* Smaller Inner Borders: the top edge now uses the system frame like the sides and bottom, so it can be grabbed to resize, also when the window is snapped, instead of the pointer falling through to the desktop
* Install.cmd takes /auto (no "press any key" at the end), used by the updater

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
