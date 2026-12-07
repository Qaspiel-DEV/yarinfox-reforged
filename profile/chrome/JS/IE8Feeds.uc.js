// ==UserScript==
// @name			IE8 Feeds
// @description 	IE8's Feeds command bar button and dropdown, driven by Feedbro. The button is grey until the page offers a feed, orange when it does; its dropdown lists the page's feeds and "Subscribe to ..." entries; a feed opens in IE8's feed view (a tab).
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (window.__ie8Feeds) return;
	window.__ie8Feeds = true;

	const B = ChromeUtils.importESModule("chrome://userchrome/content/ie8feeds/bridge.sys.mjs");
	const BTN_ID = "_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP"; // the pinned Feedbro button, which this script turns into IE8's Feeds button
	const POPUP_ID = "ie8feeds-popup";
	const SHEET = "chrome://userchrome/content/ie8feeds/ie8feeds.css";
	const PAGE_SCRIPT = "chrome://userchrome/content/ie8feeds/pagefeeds.js";
	const SYSTEM = Services.scriptSecurityManager.getSystemPrincipal();
	const TT_HAS = "View feeds on this page (Alt+J)";
	const TT_NONE = "No feeds detected on this page (Alt+J)";

	function registerSheet() {
		const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
		const uri = Services.io.newURI(SHEET);
		if (!sss.sheetRegistered(uri, sss.USER_SHEET)) sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
	}

	const button = () => document.getElementById(BTN_ID);
	const feedsOfSelected = () => (gBrowser.selectedBrowser._ie8Feeds && gBrowser.selectedBrowser._ie8Feeds.links) || [];

	function feedTitle(f, st) {
		if (f.title) return f.title;
		const kind = /atom/i.test(f.type) ? "Atom" : (/json/i.test(f.type) ? "JSON" : "RSS");
		return (st && st.title ? st.title + " " : "") + "(" + kind + ")";
	}

	// ---- state: grey when there is nothing to show, orange otherwise ----
	let watched = null;
	function update() {
		const btn = button();
		if (!btn) return;
		const n = feedsOfSelected().length;
		btn.setAttribute("ie8feeds", n ? "has" : "none");
		applyTooltip(btn);
		if (watched !== btn) {
			// Firefox re-applies the extension's own tooltip from time to time; keep ours.
			watched = btn;
			new MutationObserver(() => applyTooltip(btn)).observe(btn, { attributes: true, attributeFilter: ["tooltiptext", "data-l10n-id", "label"] });
		}
	}

	function applyTooltip(btn) {
		const want = feedsOfSelected().length ? TT_HAS : TT_NONE;
		if (btn.hasAttribute("data-l10n-id")) btn.removeAttribute("data-l10n-id");
		if (btn.getAttribute("tooltiptext") !== want) btn.setAttribute("tooltiptext", want);
	}

	// ---- opening things ----
	function openURL(url, where) {
		if (where === "tab" || where === "tabshifted") {
			const tab = gBrowser.addTab(url, { triggeringPrincipal: SYSTEM });
			if (where === "tab") gBrowser.selectedTab = tab;
		} else {
			gBrowser.selectedBrowser.fixupAndLoadURIString(url, { triggeringPrincipal: SYSTEM });
		}
	}

	function openFeed(feed, where) {
		openURL(B.viewURL({ url: feed.href }), where);
	}

	async function subscribe(feed) {
		try {
			// IE8 keeps the entry for a feed that is already subscribed and answers with a message.
			try {
				if (await B.ready(3) && await B.find(feed.href)) {
					Services.prompt.alert(window, "Windows Internet Explorer", "You are already subscribed to this feed.");
					return;
				}
			} catch (e) { /* fall through to the normal dialog */ }
			const st = gBrowser.selectedBrowser._ie8Feeds;
			const r = await B.subscribeWithDialog(window, feed.href, feedTitle(feed, st));
			if (r) openURL(B.viewURL({ feed: r.id, subscribed: r.isNew }), "current");
		} catch (e) {
			console.error("IE8 feeds: subscribe failed", e);
			Services.prompt.alert(window, "Windows Internet Explorer", "Error subscribing to feed.");
		}
	}
	// ---- the dropdown ----
	function ensurePopup() {
		let p = document.getElementById(POPUP_ID);
		if (p) return p;
		p = document.createXULElement("menupopup");
		p.id = POPUP_ID;
		// line the menu up with the left edge of the button, as IE8 does
		p.addEventListener("popupshown", e => {
			if (e.target !== p) return;
			const b = button();
			const dx = b ? b.screenX - p.screenX : 0;
			// IE8 leaves a 3px gap between the button and its menu
			if (!p._ie8Placed) { p._ie8Placed = true; p.moveTo(p.screenX + dx, p.screenY + 3); }
		});
		p.addEventListener("popupshowing", e => { if (e.target === p) { fill(p); button()?.setAttribute("open", "true"); } });
		p.addEventListener("popuphidden", e => { if (e.target === p) { p._ie8Placed = false; lastHidden = Date.now(); button()?.removeAttribute("open"); } });
		document.getElementById("mainPopupSet").appendChild(p);
		return p;
	}

	function fill(popup) {
		popup.textContent = "";
		const st = gBrowser.selectedBrowser._ie8Feeds;
		const feeds = feedsOfSelected();
		for (const f of feeds) {
			const mi = document.createXULElement("menuitem");
			mi.setAttribute("label", feedTitle(f, st));
			mi.setAttribute("class", "menuitem-iconic ie8feeds-item");
			mi.addEventListener("command", e => openFeed(f, e.ctrlKey ? "tab" : "current"));
			popup.appendChild(mi);
		}
		popup.appendChild(document.createXULElement("menuseparator"));
		const subs = [];
		for (const f of feeds) {
			const mi = document.createXULElement("menuitem");
			mi.setAttribute("label", feeds.length === 1 ? "Subscribe to this Feed" : "Subscribe to " + feedTitle(f, st));
			mi.setAttribute("class", "menuitem-iconic ie8feeds-item");
			if (!B.isInstalled()) mi.setAttribute("disabled", "true");
			mi.addEventListener("command", () => subscribe(f));
			popup.appendChild(mi);
			subs.push({ f, mi });
		}
	}

	let lastHidden = 0;
	function showPopup(btn) {
		const p = ensurePopup();
		if (Date.now() - lastHidden < 300) return; // the click that closed the menu must not reopen it
		p.openPopup(btn, "after_start");
	}

	// ---- clicks on the button (captured so Feedbro's own popup does not open) ----
	function inArrow(btn, e) {
		const r = btn.getBoundingClientRect();
		return e.clientX >= r.right - 15;
	}

	// As in IE8 the menu opens when the mouse goes down on the arrow half (or on the button when the page has several feeds); the click that follows does nothing.
	let swallow = false;
	function onMouseDown(e) {
		const btn = button();
		if (!btn || e.button !== 0 || !btn.contains(e.target) && e.target !== btn) return;
		const feeds = feedsOfSelected();
		if (!feeds.length || !(inArrow(btn, e) || feeds.length > 1)) return;
		e.preventDefault();
		e.stopPropagation();
		swallow = true;
		showPopup(btn);
	}
	window.addEventListener("mouseup", () => { if (swallow) setTimeout(() => { swallow = false; }, 40); }, true);

	function onClick(e) {
		const btn = button();
		if (!btn || !btn.contains(e.target) && e.target !== btn) return;
		if (e.button === 2) return; // context menu is left alone
		e.preventDefault();
		e.stopPropagation();
		if (e.button === 0 && swallow) return;
		const feeds = feedsOfSelected();
		if (!feeds.length) return;
		if (e.button === 1) { openFeed(feeds[0], "tab"); return; }
		if (e.button !== 0) return;
		if (inArrow(btn, e) || feeds.length > 1) showPopup(btn);
		else openFeed(feeds[0], e.ctrlKey ? "tab" : "current");
	}

	function onCommand(e) {
		const btn = button();
		if (btn && e.target === btn) { e.preventDefault(); e.stopPropagation(); }
	}

	function onKey(e) {
		const btn = button();
		if (!btn || !(e.altKey && !e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "j")) return;
		e.preventDefault();
		const feeds = feedsOfSelected();
		if (!feeds.length) return;
		if (feeds.length === 1) openFeed(feeds[0], "current"); else showPopup(btn);
	}

	// ---- Tools > Explorer bars gets IE8's third entry, Feeds ----
	function addExplorerBarEntry(e) {
		if (e.target.id !== "cBToolsMenuPopUp") return;
		const sub = document.getElementById("cBTools_explorerBars");
		const pop = sub && sub.querySelector("menupopup");
		if (!pop) return;
		let item = document.getElementById("cBTools_feeds");
		if (!item) {
			item = document.createXULElement("menuitem");
			item.id = "cBTools_feeds";
			item.setAttribute("class", "menuitem-iconic");
			item.setAttribute("label", "Feeds");
			item.addEventListener("command", () => (window.ie8fcExplorerBar ? ie8fcExplorerBar("viewIE8FeedsSidebar") : SidebarController.toggle("viewIE8FeedsSidebar")));
			const hist = document.getElementById("cBTools_history");
			pop.insertBefore(item, hist ? hist.nextSibling : null);
		}
		item.toggleAttribute("disabled", !B.isInstalled());
	}

	// ---- messages from pages ----
	// IE8 plays the "Feed Discovered" sound of the user's sound scheme when the page in front offers a feed.
	function playFeedSound() {
		try {
			const key = Cc["@mozilla.org/windows-registry-key;1"].createInstance(Ci.nsIWindowsRegKey);
			key.open(key.ROOT_KEY_CURRENT_USER, "AppEvents\\Schemes\\Apps\\Explorer\\FeedDiscovered\\.Current", key.ACCESS_READ);
			const path = key.readStringValue("");
			key.close();
			if (!path) return;
			const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
			f.initWithPath(path);
			if (!f.exists()) return;
			Cc["@mozilla.org/sound;1"].createInstance(Ci.nsISound).play(Services.io.newFileURI(f));
		} catch (e) { console.error("IE8 feeds: sound failed", e); }
	}

	function onPage(msg) {
		const browser = msg.target;
		const d = msg.data;
		const had = browser._ie8Feeds && browser._ie8Feeds.url === d.url && browser._ie8Feeds.links.length;
		browser._ie8Feeds = { url: d.url, title: d.title, links: d.links || [] };
		if (!had && d.links && d.links.length && !d.isFeed && browser === gBrowser.selectedBrowser) playFeedSound();
		// The page is itself a feed document: show it in IE8's feed view, replacing the history entry.
		if (d.isFeed && d.url && browser._ie8FeedRedirect !== d.url) {
			browser._ie8FeedRedirect = d.url;
			try {
				browser.fixupAndLoadURIString(B.viewURL({ url: d.url }), {
					triggeringPrincipal: SYSTEM,
					loadFlags: Ci.nsIWebNavigation.LOAD_FLAGS_REPLACE_HISTORY,
				});
			} catch (err) { console.error("IE8 feeds: redirect failed", err); }
			return;
		}
		if (browser === gBrowser.selectedBrowser) update();
	}

	const progress = {
		onLocationChange(browser, webProgress, request, location, flags) {
			if (!webProgress.isTopLevel) return;
			if (flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT) return;
			browser._ie8Feeds = null;
			if (browser === gBrowser.selectedBrowser) update();
		},
	};

	function init() {
		registerSheet();
		try { ChromeUtils.importESModule("chrome://userchrome/content/ie8feeds/winsync.sys.mjs").start(); } catch (e) { console.error("IE8 feeds: sync not started", e); }
		ensurePopup();
		window.messageManager.addMessageListener("ie8feeds:page", onPage);
		window.messageManager.loadFrameScript(PAGE_SCRIPT, true);
		gBrowser.addTabsProgressListener(progress);
		gBrowser.tabContainer.addEventListener("TabSelect", update);
		document.addEventListener("mousedown", onMouseDown, true);
		document.addEventListener("click", onClick, true);
		document.addEventListener("command", onCommand, true);
		document.addEventListener("keydown", onKey, true);
		document.addEventListener("popupshowing", addExplorerBarEntry);
		// the button may be created a little later when the toolbar is built
		update();
		setTimeout(update, 1500);
		window.addEventListener("unload", () => {
			try { gBrowser.removeTabsProgressListener(progress); } catch (e) { /* ignore */ }
		}, { once: true });
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
