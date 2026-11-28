// ==UserScript==
// @name			IE8 Favorites Center Tabs
// @description 	Adds IE8's Favorites / Feeds / History tab row to the sidebar and IE8 icons for its trees. The Feeds tab is live only when FeedBro is installed, otherwise it is greyed out.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const HTML = "http://www.w3.org/1999/xhtml";
	const FEEDS_ID = "viewIE8FeedsSidebar";
	const PINNED_PREF = "yarinfox.explorerBar.pinned";
	const FEEDS_URL = "chrome://userchrome/content/ie8sidebar/feeds.xhtml";
	const SHEET = "chrome://userchrome/content/ie8sidebar/ie8fc.css";
	const TABS = [
		{ id: "viewBookmarksSidebar", label: "Favorites", key: "fav" },
		{ id: FEEDS_ID, label: "Feeds", key: "feeds" },
		{ id: "viewHistorySidebar", label: "History", key: "hist" },
	];

	const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");

	function registerSheet() {
		const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
		const uri = Services.io.newURI(SHEET);
		if (!sss.sheetRegistered(uri, sss.USER_SHEET)) {
			sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
		}
	}

	function registerFeedsSidebar() {
		if (!SidebarController.sidebars.has(FEEDS_ID)) {
			SidebarController.sidebars.set(FEEDS_ID, { title: "Feeds", label: "Feeds", url: FEEDS_URL });
		}
	}

	async function feedBroInstalled() {
		try {
			const addons = await AddonManager.getAllAddons();
			return addons.some(a => a.isActive && (/feedbro/i.test(a.name || "") || /feedbro/i.test(a.id || "")));
		} catch (e) {
			return false;
		}
	}

	function build() {
		const box = document.getElementById("sidebar-box");
		const header = document.getElementById("sidebar-header");
		if (!box || !header || document.getElementById("ie8fc-tabrow")) return;

		const row = document.createElementNS(HTML, "div");
		row.id = "ie8fc-tabrow";
		const buttons = {};
		for (const t of TABS) {
			const b = document.createElementNS(HTML, "button");
			b.type = "button";
			b.textContent = t.label;
			b.dataset.sidebar = t.id;
			b.addEventListener("click", () => {
				if (b.hasAttribute("disabled")) return;
				if (t.id === FEEDS_ID) registerFeedsSidebar();
				SidebarController.show(t.id);
			});
			buttons[t.key] = b;
			row.append(b);
		}
		header.after(row);

		// "Add to Favorites..." in place of the pane title. The existing switcher button stays and is
		// restyled (CSS) into the small dropdown arrow beside it, so it still opens Firefox's own sidebar menu.
		if (!document.getElementById("ie8fc-add")) {
			const add = document.createElementNS(HTML, "button");
			add.id = "ie8fc-add";
			add.type = "button";
			add.title = "Add to Favorites";
			const img = document.createElementNS(HTML, "img");
			img.src = "chrome://userchrome/content/images/add-favorite.png";
			img.alt = "";
			add.append(img, document.createTextNode("Add to Favorites..."));
			add.addEventListener("click", () => {
				// IE8's Add to Favorites... asks where to put it and defaults to the root of the Favorites list
				// (the Bookmarks Menu folder); "Add to Favorites Bar" in the Favorites menu still goes to the bar.
				// The star in the address bar is hidden by this theme, so the edit panel is anchored to this button.
				(async () => {
					let action = null;
					let previous;
					try {
						action = PageActions.actionForID(PageActions.ACTION_ID_BOOKMARK);
						previous = action._anchorIDOverride;
						action._anchorIDOverride = "ie8fc-add";
						await PlacesCommandHook.bookmarkPage();
					} catch (e) {
						console.error("IE8 Favorites Center Tabs: add favorite failed", e);
					} finally {
						if (action) action._anchorIDOverride = previous;
					}
				})();
			});
			header.prepend(add);
		}

		// IE8's two modes. Pressing Favorites normally opens the pane unpinned: a floating rectangle over the page
		// with the pin arrow where the X is. Pressing the pin docks it (the X returns); closing resets to unpinned.
		const closeBtn = document.getElementById("sidebar-close");
		let wasOpen = false;

		function setFloating(on) {
			if (on) box.setAttribute("ie8fc-float", "true");
			else box.removeAttribute("ie8fc-float");
			if (closeBtn) {
				closeBtn.setAttribute("tooltiptext", on ? "Pin the Favorites Center" : "Close the Favorites Center");
			}
		}

		// The pin press must not close the sidebar: dock it instead.
		header.addEventListener("command", ev => {
			if (ev.target === closeBtn && box.hasAttribute("ie8fc-float")) {
				ev.stopImmediatePropagation();
				ev.preventDefault();
				setFloating(false);
			}
		}, true);

		function closeIfFloating() {
			if (box.hasAttribute("ie8fc-float") && SidebarController.isOpen) SidebarController.hide();
		}

		// Clicking elsewhere closes the unpinned pane (the Favorites buttons themselves toggle it, menus are left alone).
		window.addEventListener("mousedown", ev => {
			if (!box.hasAttribute("ie8fc-float") || !SidebarController.isOpen) return;
			const t = ev.target;
			if (!(t instanceof Element) || box.contains(t)) return;
			if (t.closest("#bookmarksSidebarButton, #library-button, menupopup, panel, tooltip")) return;
			closeIfFloating();
		}, true);

		// Content clicks do not reach the window as DOM events, so also watch for focus moving into the page.
		window.addEventListener("focusin", ev => {
			if (ev.target instanceof Element && ev.target.localName === "browser" && ev.target.id !== "sidebar") closeIfFloating();
		}, true);

		// Choosing a favorite (the page navigates) closes the unpinned pane, as in IE8.
		gBrowser.addTabsProgressListener({
			onLocationChange(browser, webProgress, request, location, flags) {
				if (!webProgress.isTopLevel || browser !== gBrowser.selectedBrowser) return;
				if (flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT) return;
				closeIfFloating();
			},
		});

		window.addEventListener("keydown", ev => {
			if (ev.key === "Escape" && box.hasAttribute("ie8fc-float") && box.contains(document.activeElement)) closeIfFloating();
		}, true);

		// Ctrl+Shift+H / "Show All History": IE8 has no history manager window; it opens the History pane pinned.
		let pinNext = false;
		function showHistoryPinned() {
			if (SidebarController.isOpen) setFloating(false);
			else pinNext = true;
			SidebarController.show("viewHistorySidebar").catch(() => { pinNext = false; });
		}
		const origOrganizer = PlacesCommandHook.showPlacesOrganizer;
		PlacesCommandHook.showPlacesOrganizer = function (leftPane, ...rest) {
			if (leftPane === "History") return showHistoryPinned();
			return origOrganizer.call(this, leftPane, ...rest);
		};

		function sync() {
			const open = SidebarController.isOpen;
			const current = open ? SidebarController.currentID : "";
			for (const t of TABS) {
				if (current === t.id) buttons[t.key].setAttribute("selected", "true");
				else buttons[t.key].removeAttribute("selected");
			}
			row.hidden = !open;
			if (open && !wasOpen) { setFloating(!pinNext); pinNext = false; }
			else if (!open) setFloating(false);
			wasOpen = open;
			// A pinned pane is remembered so that it is still there after a restart; closing it (not quitting) forgets it.
			if (open && !box.hasAttribute("ie8fc-float") && TABS.some(t => t.id === current)) Services.prefs.setStringPref(PINNED_PREF, current);
			else if (!open && !quitting) Services.prefs.clearUserPref(PINNED_PREF);
		}

		// The "Explorer Bars" menu entries (View menu, Tools menu of the command bar) open the pane pinned, not floating like the
		// Favorites button on the tab row does. Choosing the entry of the pane that is already showing closes it.
		window.ie8fcExplorerBar = async function (id) {
			if (id === FEEDS_ID) registerFeedsSidebar();
			if (SidebarController.isOpen && SidebarController.currentID === id) { SidebarController.hide(); return; }
			if (SidebarController.isOpen) setFloating(false);
			else pinNext = true;
			try { await SidebarController.show(id); } catch (e) { pinNext = false; }
		};

		let quitting = false;
		window.addEventListener("unload", ev => { if (ev.target === document) quitting = true; }, true);
		Services.obs.addObserver({ observe() { quitting = true; } }, "quit-application-granted");
		// first window of a start: bring back the pane that was pinned when the browser was closed
		const lastPinned = Services.prefs.getStringPref(PINNED_PREF, "");
		const firstWindow = Array.from(Services.wm.getEnumerator("navigator:browser")).length === 1;
		if (firstWindow && lastPinned && TABS.some(t => t.id === lastPinned)) {
			pinNext = true;
			if (lastPinned === FEEDS_ID) registerFeedsSidebar();
			if (!SidebarController.isOpen || SidebarController.currentID !== lastPinned) {
				SidebarController.show(lastPinned).catch(() => { pinNext = false; });
			}
		} else if (SidebarController.isOpen) {
			// only a pinned pane is remembered: a floating one never comes back, after a restart or in a new or restored window
			SidebarController.hide();
		}
		// the window's saved sidebar state can be applied a moment after this runs: look again while the window is starting
		for (const ms of [800, 2000, 4000]) {
			setTimeout(() => {
				if (SidebarController.isOpen && box.hasAttribute("ie8fc-float")) SidebarController.hide();
			}, ms);
		}

		async function syncFeeds() {
			const ok = await feedBroInstalled();
			if (ok) {
				buttons.feeds.removeAttribute("disabled");
				buttons.feeds.title = "";
			} else {
				buttons.feeds.setAttribute("disabled", "true");
				buttons.feeds.title = "Install FeedBro to use Feeds";
			}
			// FeedBro was removed while the Feeds pane was showing: fall back to Favorites.
			if (!ok && SidebarController.isOpen && SidebarController.currentID === FEEDS_ID) {
				SidebarController.show("viewBookmarksSidebar");
			}
		}

		new MutationObserver(sync).observe(box, {
			attributes: true,
			attributeFilter: ["sidebarcommand", "hidden", "checked"],
		});
		window.addEventListener("SidebarShown", sync);
		sync();
		syncFeeds();

		const listener = {
			onInstalled: syncFeeds,
			onUninstalled: syncFeeds,
			onEnabled: syncFeeds,
			onDisabled: syncFeeds,
		};
		AddonManager.addAddonListener(listener);
		window.addEventListener("unload", () => AddonManager.removeAddonListener(listener), { once: true });
	}

	function start() {
		try {
			registerSheet();
			registerFeedsSidebar();
			build();
		} catch (e) {
			console.error("IE8 Favorites Center Tabs:", e);
		}
	}

	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
		start();
	} else {
		window.addEventListener("load", () => setTimeout(start, 0), { once: true });
	}
})();


