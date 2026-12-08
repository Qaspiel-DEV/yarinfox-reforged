// ==UserScript==
// @name			IE8 Menu Bar
// @description 	Menu bar in IE8's order and layout: File, Edit, View, Favorites, Tools, Help. The Firefox menus are kept (hidden) so nothing that points at them breaks; Favorites is the native Bookmarks menu, reordered like IE8's.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const XUL = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";
	const FEEDS_ID = "viewIE8FeedsSidebar";

	function $(id) {
		return document.getElementById(id);
	}

	function safe(fn) {
		return function (...args) {
			try {
				return fn.apply(this, args);
			} catch (e) {
				console.error("IE8 Menu Bar:", e);
			}
		};
	}

	// click a Firefox menu item that already does the job (keeps its behaviour, enabled state and dialogs)
	function proxy(origId) {
		return safe(() => {
			const orig = $(origId);
			if (orig) orig.doCommand();
		});
	}

	// ---- tiny menu builder -------------------------------------------------------------------------
	// item: { label, key, accel, run, orig, sub, check, id }   "-" is a separator
	function build(items, popup) {
		for (const it of items) {
			if (it === "-") {
				popup.appendChild(document.createXULElement("menuseparator"));
				continue;
			}
			const isMenu = Array.isArray(it.sub);
			const el = document.createXULElement(isMenu ? "menu" : "menuitem");
			el.setAttribute("label", it.label);
			if (it.key) el.setAttribute("accesskey", it.key);
			if (it.id) el.id = it.id;
			if (it.accel) el.setAttribute("acceltext", it.accel);
			if (it.check) el.setAttribute("type", "checkbox");
			if (it.disabled) el.setAttribute("disabled", "true");
			if (isMenu) {
				const sub = document.createXULElement("menupopup");
				build(it.sub, sub);
				el.appendChild(sub);
			} else {
				const run = it.orig ? proxy(it.orig) : safe(it.run || (() => {}));
				el.addEventListener("command", run);
			}
			if (it.onshow) el._ie8Show = it.onshow;
			popup.appendChild(el);
		}
	}

	function makeMenu(id, label, accesskey, items) {
		const menu = document.createXULElement("menu");
		menu.id = id;
		menu.setAttribute("label", label);
		menu.setAttribute("accesskey", accesskey);
		const popup = document.createXULElement("menupopup");
		popup.id = id + "Popup";
		build(items, popup);
		popup.addEventListener("popupshowing", e => {
			if (e.target !== popup) return;
			for (const el of popup.querySelectorAll("*")) {
				if (typeof el._ie8Show === "function") safe(el._ie8Show)(el);
			}
		});
		menu.appendChild(popup);
		return menu;
	}

	function toggleBar(id, attr) {
		const bar = $(id);
		if (!bar) return;
		if (id === "toolbar-menubar") {
			setToolbarVisibility(bar, !!bar.getAttribute("inactive"), true, false);
		} else {
			setToolbarVisibility(bar, bar.getAttribute(attr) === "true", true, false);
		}
	}

	function barShown(id, attr) {
		const bar = $(id);
		if (!bar) return false;
		if (id === "toolbar-menubar") return bar.getAttribute("autohide") !== "true" || bar.getAttribute("inactive") !== "true";
		return bar.getAttribute(attr) !== "true";
	}

	function zoomItems() {
		const levels = [[400, "4"], [200, "2"], [150, "1.5"], [125, "1.25"], [100, "1"], [75, ".75"], [50, ".5"]];
		return [
			{ label: "Zoom In", accel: "Ctrl +", run: () => FullZoom.enlarge() },
			{ label: "Zoom Out", accel: "Ctrl -", run: () => FullZoom.reduce() },
			"-",
			...levels.map(([pct, z]) => ({ label: pct + "%", accel: pct === 100 ? "Ctrl+0" : undefined, run: () => FullZoom.setZoom(parseFloat(z)) })),
		];
	}

	function textSizeItems() {
		return [
			{ label: "Largest", run: () => FullZoom.setZoom(2) },
			{ label: "Larger", run: () => FullZoom.setZoom(1.5) },
			{ label: "Medium", run: () => FullZoom.setZoom(1) },
			{ label: "Smaller", run: () => FullZoom.setZoom(0.75) },
			{ label: "Smallest", run: () => FullZoom.setZoom(0.5) },
		];
	}

	function callGlobal(name, ...args) {
		const f = window[name];
		if (typeof f === "function") return f(...args);
		console.warn("IE8 Menu Bar: missing", name);
	}

	function openTab(url) {
		gBrowser.selectedTab = gBrowser.addTrustedTab(url);
	}

	// ---- the menus ---------------------------------------------------------------------------------
	function fileMenu() {
		return makeMenu("ie8-file-menu", "File", "F", [
			{ label: "New Tab", key: "T", accel: "Ctrl+T", orig: "menu_newNavigatorTab" },
			{ label: "Duplicate Tab", key: "l", accel: "Ctrl+K", run: () => gBrowser.duplicateTab(gBrowser.selectedTab) },
			{ label: "New Window", key: "N", accel: "Ctrl+N", orig: "menu_newNavigator" },
			{ label: "New Session", key: "S", run: () => OpenBrowserWindow({ private: true }) },
			{ label: "Open...", key: "O", accel: "Ctrl+O", orig: "menu_openFile" },
			{ label: "Save As...", key: "A", accel: "Ctrl+S", orig: "menu_savePage" },
			{ label: "Close Tab", key: "C", accel: "Ctrl+W", orig: "menu_close" },
			"-",
			{ label: "Print...", key: "P", accel: "Ctrl+P", orig: "menu_print" },
			{ label: "Print Preview...", key: "v", run: () => (window.ie8PrintPreview ? window.ie8PrintPreview() : $("menu_print")?.doCommand()) },
			"-",
			{
				label: "Send", key: "e", sub: [
					{ label: "Page by E-mail...", key: "P", run: () => MailIntegration.sendLinkForBrowser(gBrowser.selectedBrowser) },
					{ label: "Link by E-mail...", key: "L", orig: "menu_sendLink" },
				],
			},
			"-",
			{ label: "Import and Export...", key: "m", orig: "menu_importFromAnotherBrowser" },
			"-",
			{ label: "Properties", key: "r", orig: "menu_pageInfo" },
			{
				label: "Work Offline", key: "W", check: true,
				run: () => BrowserOffline.toggleOfflineStatus(),
				onshow: el => el.toggleAttribute("checked", Services.io.offline),
			},
			{ label: "Exit", key: "x", orig: "menu_FileQuitItem" },
		]);
	}

	function editMenu() {
		const mirror = origId => el => {
			const o = $(origId);
			if (o) el.toggleAttribute("disabled", o.hasAttribute("disabled"));
		};
		return makeMenu("ie8-edit-menu", "Edit", "E", [
			{ label: "Cut", key: "t", accel: "Ctrl+X", orig: "menu_cut", onshow: mirror("menu_cut") },
			{ label: "Copy", key: "C", accel: "Ctrl+C", orig: "menu_copy", onshow: mirror("menu_copy") },
			{ label: "Paste", key: "P", accel: "Ctrl+V", orig: "menu_paste", onshow: mirror("menu_paste") },
			"-",
			{ label: "Select All", key: "l", accel: "Ctrl+A", orig: "menu_selectAll" },
			"-",
			{ label: "Find on this Page...", key: "F", accel: "Ctrl+F", orig: "menu_find" },
		]);
	}

	function viewMenu() {
		const barItem = (label, key, id, attr) => ({
			label, key, check: true,
			run: () => toggleBar(id, attr),
			onshow: el => el.toggleAttribute("checked", barShown(id, attr)),
		});
		const sidebarItem = (label, key, accel, sid) => ({
			label, key, accel, check: true,
			run: () => (window.ie8fcExplorerBar ? ie8fcExplorerBar(sid) : SidebarController.toggle(sid)),
			onshow: el => el.toggleAttribute("checked", SidebarController.isOpen && SidebarController.currentID === sid),
		});
		return makeMenu("ie8-view-menu", "View", "V", [
			{
				label: "Toolbars", key: "T", sub: [
					barItem("Menu Bar", "M", "toolbar-menubar", "inactive"),
					barItem("Favorites Bar", "F", "PersonalToolbar", "collapsed"),
					{
						label: "Command Bar", key: "C", check: true,
						run: () => callGlobal("cbToggleCommandBar"),
						onshow: el => el.toggleAttribute("checked", window.cbCommandBarShown ? cbCommandBarShown() : true),
					},
					{
						label: "Status Bar", key: "S", check: true,
						run: () => {
							if (window.ie8ToggleStatusBar) window.ie8ToggleStatusBar();
						},
						onshow: el => el.toggleAttribute("checked", !($("addonbar")?.collapsed)),
					},
				],
			},
			{ label: "Quick Tabs", key: "Q", accel: "Ctrl+Q", run: () => (window.gTabsPanel ? gTabsPanel.showAllTabsPanel() : $("alltabs-button")?.click()) },
			{
				label: "Explorer Bars", key: "E", sub: [
					sidebarItem("Favorites", "F", "Ctrl+Shift+I", "viewBookmarksSidebar"),
					sidebarItem("History", "H", "Ctrl+Shift+H", "viewHistorySidebar"),
					{
						...sidebarItem("Feeds", "e", "Ctrl+Shift+J", FEEDS_ID),
						onshow: async el => {
							el.toggleAttribute("checked", SidebarController.isOpen && SidebarController.currentID === FEEDS_ID);
							// the Feeds pane is available only when FeedBro is installed
							let ok = false;
							try {
								const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
								ok = (await AddonManager.getAllAddons()).some(a => a.isActive && /feedbro/i.test((a.name || "") + (a.id || "")));
							} catch (e) { /* ignore */ }
							el.toggleAttribute("disabled", !ok);
						},
					},
				],
			},
			"-",
			{
				label: "Go To", key: "G", sub: [
					{ label: "Back", key: "B", accel: "Alt+Left Arrow", run: () => BrowserCommands.back() },
					{ label: "Forward", key: "F", accel: "Alt+Right Arrow", run: () => BrowserCommands.forward() },
					{ label: "Home Page", key: "H", accel: "Alt+Home", run: () => callGlobal("BrowserHome") },
				],
			},
			{ label: "Stop", key: "o", accel: "Esc", run: () => BrowserCommands.stop() },
			{ label: "Refresh", key: "R", accel: "F5", run: () => BrowserCommands.reload() },
			"-",
			{ label: "Zoom", key: "Z", sub: zoomItems() },
			{ label: "Text Size", key: "x", sub: textSizeItems() },
			{
				label: "Encoding", key: "n", sub: [
					{ label: "Auto-Select", key: "A", run: () => gBrowser.selectedBrowser.forceEncodingDetection?.() },
				],
			},
			{
				label: "Style", key: "y", sub: [
					{ label: "Client Edge", key: "E", check: true,
						run: () => Services.prefs.setBoolPref("yarinfox.pageClientEdge", !Services.prefs.getBoolPref("yarinfox.pageClientEdge", true)),
						onshow: el => el.toggleAttribute("checked", Services.prefs.getBoolPref("yarinfox.pageClientEdge", true)) },
					"-",
					{ label: "No Style", key: "N", orig: "menu_pageStyleNoStyle" },
					{ label: "Basic Page Style", key: "B", orig: "menu_pageStylePersistentOnly" },
				],
			},
			{ label: "Caret Browsing", key: "B", accel: "F7", run: () => gBrowser.toggleCaretBrowsing?.() },
			"-",
			{ label: "Source", key: "c", orig: "menu_pageSource" },
			{ label: "Full Screen", key: "F", accel: "F11", run: () => BrowserCommands.fullScreen?.() ?? BrowserFullScreen() },
		]);
	}

	function toolsMenu() {
		return makeMenu("ie8-tools-menu", "Tools", "T", [
			{ label: "Delete Browsing History...", key: "D", accel: "Ctrl+Shift+Del", run: () => Sanitizer.showUI(window) },
			{ label: "InPrivate Browsing", key: "I", accel: "Ctrl+Shift+P", run: () => OpenBrowserWindow({ private: true }) },
			{
				label: "Diagnose Connection Problems...", key: "C",
				run: () => callGlobal("runFile", "msdt.exe", "-skip TRUE -path C:\\Windows\\diagnostics\\system\\networking -ep NetworkDiagnosticsConnectivity"),
			},
			{ label: "Reopen Last Browsing Session", key: "R", run: () => { SessionStore.restoreLastSession(); setTimeout(() => window.ie8SessionBalloon?.(), 800); } },
			"-",
			{ label: "InPrivate Filtering", key: "F", accel: "Ctrl+Shift+F", run: () => openTab("about:preferences#privacy") },
			{ label: "InPrivate Filtering Settings", key: "S", run: () => openTab("about:preferences#privacy") },
			"-",
			{
				label: "Pop-up Blocker", key: "P", sub: [
					{ label: "Turn Off Pop-up Blocker", key: "T", run: () => openTab("about:preferences#privacy") },
					{ label: "Pop-up Blocker Settings", key: "S", run: () => openTab("about:preferences#privacy") },
				],
			},
			{
				label: "Windows Defender SmartScreen Filter", key: "t", sub: [
					{ label: "Report Unsafe Website", key: "R", run: () => callGlobal("reportUnsafeWebsite") },
				],
			},
			{
					label: "Manage Add-ons", key: "A",
					// the Add-ons panel (where extensions can be pinned), not the about:addons page
					run: () => window.ie8OpenAddons(),
				},
			"-",
			{ label: "Windows Update", key: "U", run: () => callGlobal("openWindowsUpdate") },
			"-",
			{ label: "Developer Tools", key: "L", accel: "F12", run: () => window.gDevToolsBrowser?.toggleToolboxCommand(gBrowser) },
			"-",
			{ label: "Internet Options", key: "O", run: () => callGlobal("openInternetOptions") },
		]);
	}

	function helpMenu() {
		return makeMenu("ie8-help-menu", "Help", "H", [
			{ label: "Internet Explorer Help", key: "I", accel: "F1", run: () => callGlobal("openHelpLink", "firefox-help") },
			"-",
			{ label: "What's New in Internet Explorer 8", key: "W", run: () => callGlobal("openWhatsNewIE") },
			{ label: "Online Support", key: "O", run: () => callGlobal("sendFeedbackLink") },
			"-",
			{ label: "About Internet Explorer", key: "A", run: () => callGlobal("openAboutDialog") },
		]);
	}

	// ---- Favorites: the native Bookmarks menu in IE8's order ----------------------------------------
	function arrangeFavorites() {
		const popup = $("bookmarksMenuPopup");
		if (!popup || popup.dataset.ie8Arranged) return;
		popup.dataset.ie8Arranged = "true";

		const add = $("menu_bookmarkThisPage");
		const addAll = $("menu_bookmarkAllTabs");
		const organize = $("bookmarksShowAll");
		const sepA = $("organizeBookmarksSeparator");
		const sepB = $("bookmarksToolbarSeparator");
		const search = $("menu_searchBookmarks");
		const toolbarMenu = $("bookmarksToolbarFolderMenu");
		const otherMenu = $("menu_unsortedBookmarks");
		const mobileMenu = $("menu_mobileBookmarks");
		const anchor = $("bookmarksMenuItemsSeparator");

		// "Add to Favorites Bar": same action as the Favorites bar's own button
		const addBar = document.createXULElement("menuitem");
		addBar.id = "ie8-addToFavoritesBar";
		addBar.setAttribute("label", "Add to Favorites Bar");
		addBar.setAttribute("accesskey", "B");
		addBar.addEventListener("command", safe(() => {
			if (typeof addToBookmarksBar === "function") addToBookmarksBar();
			else PlacesCommandHook.bookmarkPage();
		}));

		// IE8: Add to Favorites... / Add to Favorites Bar / Add Current Tabs to Favorites... | Organize Favorites... | Favorites Bar ...
		// (all static entries are placed in this order in front of the places-managed list)
		for (const node of [add, addBar, addAll, sepA, organize, sepB, toolbarMenu, otherMenu, mobileMenu]) {
			if (node && anchor) popup.insertBefore(node, anchor);
		}
		if (search) search.hidden = true;
		if (addAll) addAll.classList.remove("show-only-for-keyboard");
	}
	// ---- put it together ----------------------------------------------------------------------------
	// Manage Add-ons (menu bar and command bar): the Add-ons panel, where extensions can be pinned
	window.ie8OpenAddons = function () {
		// IE8's own Manage Add-ons window (IE8AddonsManager.uc.js); the panel code below is only a fallback
		if (window.ie8ManageAddons) return window.ie8ManageAddons();
		const b = $("unified-extensions-button");
		try {
			if (b && window.gUnifiedExtensions) {
				// no event argument: with one, Firefox jumps to about:addons whenever the panel lists no extensions
				// The theme hides the Add-ons button (zero width), and a panel cannot open on an anchor with no size,
				// so while Firefox opens the panel it is handed a visible control to hang from instead.
				const r = b.getBoundingClientRect();
				const anchor = (r.width > 4 && r.height > 4) ? null : ["cBToolsMenu", "PanelUI-button", "nav-bar"].map($).find(n => n && n.getBoundingClientRect().width > 4);
				const real = PanelMultiView.openPopup;
				if (anchor) {
					PanelMultiView.openPopup = function (panel, _a, options) {
						PanelMultiView.openPopup = real;
						return real.call(PanelMultiView, panel, anchor, options);
					};
					setTimeout(() => { if (PanelMultiView.openPopup !== real) PanelMultiView.openPopup = real; }, 3000);
				}
				gUnifiedExtensions.togglePanel();
				return;
			}
		} catch (e) {
			console.error("IE8 menu bar: Add-ons panel failed", e);
		}
		if (b) b.click();
		else BrowserAddonUI.openAddonsMgr();
	};

	// Underlined access keys, as in Windows: hidden until the keyboard is used (Alt pressed, or a key pressed while the
	// menus are open), hidden again when menu mode ends. Hiding means taking the accesskey attribute off the element and
	// keeping it in data-ie8-ak, then putting it back when the keyboard is used (before the key press is handled).
	function cuesSetup() {
		const bar = $("main-menubar");
		if (!bar || bar._ie8Cues) return;
		bar._ie8Cues = true;
		let shown = true;
		let menuMode = false;
		let altOnly = false;

		function apply(show, root) {
			const scope = root || bar;
			if (show) {
				for (const el of scope.querySelectorAll("[data-ie8-ak]:not(label)")) {
					el.setAttribute("accesskey", el.getAttribute("data-ie8-ak"));
					el.removeAttribute("data-ie8-ak");
				}
			} else {
				for (const el of scope.querySelectorAll("[accesskey]:not(label)")) {
					el.setAttribute("data-ie8-ak", el.getAttribute("accesskey"));
					el.removeAttribute("accesskey");
				}
			}
		}
		function setCues(show) {
			if (show === shown) return;
			shown = show;
			apply(show);
		}

		window.addEventListener("keydown", safe(e => {
			if (e.key === "Alt" && !e.ctrlKey && !e.shiftKey && !e.metaKey) {
				altOnly = true;
				setCues(true);
			} else if (e.key === "Alt") {
				altOnly = false;
			} else {
				altOnly = false;
				if (menuMode || e.altKey) setCues(true);
			}
		}), true);
		window.addEventListener("keyup", safe(e => {
			if (e.key !== "Alt") return;
			altOnly = false;
			// Alt used with another key (Alt+Left...) and no menu mode started: the cues go again
			setTimeout(() => { if (!menuMode && !bar.querySelector("[open]")) setCues(false); }, 80);
		}), true);
		window.addEventListener("mousedown", safe(() => { altOnly = false; if (!menuMode) setCues(false); }), true);
		document.addEventListener("DOMMenuBarActive", safe(() => { menuMode = true; }), true);
		document.addEventListener("DOMMenuBarInactive", safe(() => { menuMode = false; setCues(false); }), true);
		// popups of the menu bar built later (Favorites) follow the current state
		bar.addEventListener("popupshowing", safe(e => { if (!shown) apply(false, e.target); }), true);
		setCues(false);
	}

	function start() {
		const bar = $("main-menubar");
		if (!bar || $("ie8-file-menu")) return;

		const pairs = [
			["file-menu", fileMenu()],
			["edit-menu", editMenu()],
			["view-menu", viewMenu()],
			["tools-menu", toolsMenu()],
			["helpMenu", helpMenu()],
		];
		for (const [origId, menu] of pairs) {
			const orig = $(origId);
			if (!orig) continue;
			orig.before(menu);
			orig.hidden = true;
			orig.setAttribute("ie8-hidden", "true");
		}
		const history = $("history-menu");
		if (history) {
			history.hidden = true;
			history.setAttribute("ie8-hidden", "true");
		}
		arrangeFavorites();
		cuesSetup();
	}

	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
		start();
	} else {
		window.addEventListener("load", () => setTimeout(start, 0), { once: true });
	}
})();
