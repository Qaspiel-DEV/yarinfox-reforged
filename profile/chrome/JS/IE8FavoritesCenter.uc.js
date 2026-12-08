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

		// The arrow half: IE8's own menu (not Firefox's sidebar switcher), opened when the mouse goes down, under the whole button
		{
			const arrow = document.getElementById("sidebar-switcher-target");
			const addBtn = document.getElementById("ie8fc-add");
			if (arrow && addBtn && !document.getElementById("ie8fc-addmenu")) {
				const pop = document.createXULElement("menupopup");
				pop.id = "ie8fc-addmenu";
				pop.setAttribute("ie8ctx2", "true");
				const item = (label, fn) => {
					const mi = document.createXULElement("menuitem");
					mi.setAttribute("label", label);
					mi.addEventListener("command", () => { try { fn(); } catch (e) { console.error("IE8 Favorites Center menu", e); } });
					return mi;
				};
				const by = id => () => document.getElementById(id)?.doCommand();
				pop.append(
					item("Add to Favorites Bar", () => { if (typeof addToBookmarksBar === "function") addToBookmarksBar(); else PlacesCommandHook.bookmarkPage(); }),
					item("Add Current Tabs to Favorites...", by("menu_bookmarkAllTabs")),
					document.createXULElement("menuseparator"),
					item("Import and Export...", by("menu_importFromAnotherBrowser")),
					document.createXULElement("menuseparator"),
					item("Organize Favorites...", by("bookmarksShowAll"))
				);
				// Extension sidebars (Stylus and so on) and Firefox's other sidebars, listed live each time the menu opens.
					const sideSep = document.createXULElement("menuseparator");
					const sideMenu = document.createXULElement("menu");
					sideMenu.setAttribute("label", "Other Sidebars");
					const sidePop = document.createXULElement("menupopup");
					sidePop.setAttribute("ie8ctx2", "true");
					sideMenu.append(sidePop);
					pop.append(sideSep, sideMenu);
					pop.addEventListener("popupshowing", e => {
						if (e.target !== pop) return;
						sidePop.replaceChildren();
						const skip = new Set(["viewBookmarksSidebar", "viewHistorySidebar", FEEDS_ID]);
						const current = SidebarController.isOpen ? SidebarController.currentID : "";
						for (const [id, def] of SidebarController.sidebars) {
							if (skip.has(id)) continue;
							const title = def.title || def.label;
							if (!title) continue;
							const mi = document.createXULElement("menuitem");
							mi.setAttribute("label", title);
							mi.setAttribute("type", "radio");
							mi.setAttribute("name", "ie8fc-other-sidebar");
							if (id === current) mi.setAttribute("checked", "true");
							mi.addEventListener("command", () => {
								if (SidebarController.isOpen && SidebarController.currentID === id) { SidebarController.hide(); return; }
								SidebarController.show(id).catch(err => console.error("IE8 Favorites Center: sidebar", err));
							});
							sidePop.append(mi);
						}
						sideSep.hidden = sideMenu.hidden = !sidePop.childElementCount;
					});
					pop.addEventListener("popupshown", e => { if (e.target === pop) arrow.setAttribute("ie8fc-open", "true"); });
				pop.addEventListener("popuphidden", e => { if (e.target === pop) { arrow.removeAttribute("ie8fc-open"); pop._hiddenAt = Date.now(); } });
				document.getElementById("mainPopupSet").appendChild(pop);
				const swallow = e => {
					if (e.button !== 0) return;
					e.preventDefault();
					e.stopPropagation();
					if (e.type !== "mousedown") return;
					if (pop.state === "open" || pop.state === "showing") { pop.hidePopup(); return; }
					if (pop._hiddenAt && Date.now() - pop._hiddenAt < 200) return;
					pop.openPopup(addBtn, "after_start", 2, 0, false, false, e);
				};
				for (const t of ["mousedown", "mouseup", "click", "command"]) arrow.addEventListener(t, swallow, true);
			}
		}

		// IE8's two modes. Pressing Favorites normally opens the pane unpinned: a floating rectangle over the page
		// with the pin arrow where the X is. Pressing the pin docks it (the X returns); closing resets to unpinned.
		const closeBtn = document.getElementById("sidebar-close");
		let wasOpen = false;

		function setFloating(on) {
			if (on) box.setAttribute("ie8fc-float", "true");
			else box.removeAttribute("ie8fc-float");
			// The Favorites button stays pressed down for as long as the unpinned pane is showing; pinning or closing releases it.
			const favBtn = document.getElementById("bookmarksSidebarButton");
			if (favBtn) {
				if (on) favBtn.setAttribute("open", "true");
				else favBtn.removeAttribute("open");
			}
			if (closeBtn) {
				closeBtn.setAttribute("tooltiptext", on ? "Pin the Favorites Center" : "Close the Favorites Center");
			}
		}

		// The pin press must not close the sidebar: dock it instead.
		header.addEventListener("command", ev => {
			if (ev.target === closeBtn && box.hasAttribute("ie8fc-float")) {
				ev.stopImmediatePropagation();
				ev.preventDefault();
				setFloating(false); sync(); // remember the pin at once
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

		// Escape closes the unpinned pane on any page. When the pane is pinned and Escape has nothing else to do, the shell's beep sounds instead, as in IE8.
		window.addEventListener("keydown", ev => {
			if (ev.key !== "Escape" || ev.repeat || ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey) return;
			if (!SidebarController.isOpen || ev.defaultPrevented) return;
			if (box.hasAttribute("ie8fc-float")) {
				ev.preventDefault();
				ev.stopPropagation();
				closeIfFloating();
			}
		}, true);
		window.addEventListener("keydown", ev => {
			if (ev.key !== "Escape" || ev.repeat || ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey) return;
			if (!SidebarController.isOpen || box.hasAttribute("ie8fc-float") || ev.defaultPrevented) return;
			try {
				const sel = gBrowser.selectedBrowser;
				const busy = window.fullScreen || document.fullscreenElement || document.documentElement.hasAttribute("customizing") ||
					(sel && sel.webProgress && sel.webProgress.isLoadingDocument) ||
					(typeof gURLBar !== "undefined" && gURLBar.focused) ||
					document.querySelector("panel[panelopen], menupopup[state=open], findbar:not([hidden])") ||
					document.pointerLockElement;
				if (!busy) {
					// MessageBeep(MB_OK): the system's Default Beep, which is what the Windows shell plays
					const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
					const u32 = ctypes.open("user32.dll");
					try { u32.declare("MessageBeep", ctypes.winapi_abi, ctypes.int32_t, ctypes.uint32_t)(0); } finally { u32.close(); }
				}
			} catch (e) { Cu.reportError(e); }
		});

		// Ctrl+Shift+H / "Show All History": IE8 has no history manager window; it opens the History pane pinned.
		let pinNext = false;
		function showHistoryPinned() {
			if (SidebarController.isOpen) { setFloating(false); sync(); }
			else pinNext = true;
			SidebarController.show("viewHistorySidebar").catch(() => { pinNext = false; });
		}
		const origOrganizer = PlacesCommandHook.showPlacesOrganizer;
		PlacesCommandHook.showPlacesOrganizer = function (leftPane, ...rest) {
			if (leftPane === "History") return showHistoryPinned();
			return origOrganizer.call(this, leftPane, ...rest);
		};

		// Closing through SidebarController.hide() (the X, the Favorites button, Escape) is the user's doing; the window shutting down is not.
		let userHide = false;
		const origHide = SidebarController.hide;
		SidebarController.hide = function (...args) { userHide = true; return origHide.apply(this, args); };
		// Closing it ourselves (undoing the browser's own restore of the saved sidebar) is not the user's doing and must not forget a pin.
		const autoHide = () => origHide.call(SidebarController);
		// While the window is starting, a pane that opens without the user having touched anything is the browser restoring its saved state:
		// that is undone at once. As soon as the user presses a key or a mouse button, or after a few seconds, a pane is always theirs.
		const startedAt = Date.now();
		let userActed = false;
		for (const type of ["mousedown", "keydown", "pointerdown"]) window.addEventListener(type, () => { userActed = true; }, true);
		const restoring = () => !userActed && Date.now() - startedAt < 6000;

		function sync() {
			const open = SidebarController.isOpen;
			const current = open ? SidebarController.currentID : "";
			for (const t of TABS) {
				if (current === t.id) buttons[t.key].setAttribute("selected", "true");
				else buttons[t.key].removeAttribute("selected");
			}
			row.hidden = !open;
			if (open && !wasOpen && !pinNext && restoring()) { autoHide(); return; }
			if (open && !wasOpen) { setFloating(!pinNext); pinNext = false; }
			else if (!open) setFloating(false);
			wasOpen = open;
			// A pinned pane is remembered so that it is still there after a restart; closing it (not quitting) forgets it.
			if (open && !box.hasAttribute("ie8fc-float") && TABS.some(t => t.id === current)) Services.prefs.setStringPref(PINNED_PREF, current);
			// Only a close the user asked for forgets it: the pane being torn down as the window closes must not (it did, so the pin was lost on restart).
			else if (!open && userHide && !quitting) Services.prefs.clearUserPref(PINNED_PREF);
			userHide = false;
		}

		// The "Explorer Bars" menu entries (View menu, Tools menu of the command bar) open the pane pinned, not floating like the
		// Favorites button on the tab row does. Choosing the entry of the pane that is already showing closes it.
		window.ie8fcExplorerBar = async function (id) {
			if (id === FEEDS_ID) registerFeedsSidebar();
			if (SidebarController.isOpen && SidebarController.currentID === id) { SidebarController.hide(); return; }
			if (SidebarController.isOpen) { setFloating(false); sync(); }
			else pinNext = true;
			try { await SidebarController.show(id); } catch (e) { pinNext = false; }
		};

		// Keyboard (Ctrl+I / Ctrl+J / Ctrl+H): the pane opens floating like the Favorites button, and the same key closes it.
		// With Shift (Ctrl+Shift+I / J / H) it opens pinned.
		window.ie8fcKey = async function (id, pin) {
			if (pin) return window.ie8fcExplorerBar(id);
			if (id === FEEDS_ID) registerFeedsSidebar();
			if (SidebarController.isOpen && SidebarController.currentID === id) { SidebarController.hide(); return; }
			try { await SidebarController.show(id); } catch (e) { /* ignore */ }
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
			autoHide();
		}
		// the window's saved sidebar state can be applied a moment after this runs: look again while the window is starting
		for (const ms of [800, 2000, 4000]) {
			setTimeout(() => {
				if (restoring() && SidebarController.isOpen && box.hasAttribute("ie8fc-float")) autoHide();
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


