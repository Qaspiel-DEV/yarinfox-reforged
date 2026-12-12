// ==UserScript==
// @name			IE8 tab icon on Back / Forward
// @description 	Going Back or Forward to a page that has no icon of its own (the Welcome page, for one) no longer leaves the icon of the page you came from on the tab (and in the address bar). The tab shows the page's own stored icon if there is one, and the blank page otherwise.
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabIconFix) return;
	window.__ie8TabIconFix = true;
	if (PrivateBrowsingUtils.isWindowPrivate(window)) return;   // no stored icons to look up there

	// The tab keeps the icon of the page it has just left. Found on a tab sent Back to the Welcome page (about:home), which has no icon of its own: the
	// browser had already forgotten the icon (its own record of the tab's icon was empty) but the tab still showed the old picture. Another case is a page
	// restored from the back/forward cache: nothing loads, so the browser never clears the icon, and a page with no icon of its own never replaces it.
	// Each icon is remembered together with the page it was set for.
	const owner = new WeakMap();    // browser -> address of the page its current tab icon was set for
	const WAIT = 1200;              // ms after the change for the second check
	const PAGES = /^(https?:|about:(home|newtab|privatebrowsing|welcome|tabs|inprivate)(?![\w-]))/i;

	const listener = {
		onLinkIconAvailable(browser) {
			try { owner.set(browser, browser.currentURI.spec); } catch (e) { /* no address yet */ }
		},
		onLocationChange(browser, webProgress, request, uri, flags) {
			try {
				if (!webProgress.isTopLevel) return;
				if (flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT) return;
				const tab = gBrowser.getTabForBrowser(browser);
				if (!tab || tab.hasAttribute("pending") || !uri) return;
				const spec = uri.spec;
				if (!PAGES.test(spec)) return;
				if (flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_RELOAD) return;   // the same page again: its icon is still right
				// Checked at once (the next turn of the event loop, after the browser's own handling of this change), and once more later in case the old icon comes back.
				setTimeout(() => check(browser, tab, uri, spec), 0);
				setTimeout(() => check(browser, tab, uri, spec), WAIT);
			} catch (e) { console.error("IE8 tab icon fix", e); }
		},
	};

	function dropIcon(tab) {
		tab.removeAttribute("image");
		tab.removeAttribute("iconloadingprincipal");
		const img = tab.querySelector(".tab-icon-image");
		if (img && img.hasAttribute("src")) img.removeAttribute("src");
		try { gBrowser._tabAttrModified(tab, ["image"]); } catch (e) { /* the tab strip updates itself on the next change */ }
	}

	async function check(browser, tab, uri, spec) {
		try {
			if (!tab.isConnected || browser.currentURI.spec !== spec) return;   // the tab has moved on
			if (!browser.mIconURL) {
				// the browser has no icon for this page, yet the tab still shows one
				const img = tab.querySelector(".tab-icon-image");
				if (tab.hasAttribute("image") || (img && img.hasAttribute("src"))) dropIcon(tab);
				return;
			}
			if (owner.get(browser) === spec) return;                             // this page supplied the icon itself
			let stored = null;
			try { stored = await PlacesUtils.favicons.getFaviconForPage(uri); } catch (e) { stored = null; }
			if (!tab.isConnected || browser.currentURI.spec !== spec || owner.get(browser) === spec) return;
			if (stored && stored.uri) {
				// the page does have an icon of its own on file
				gBrowser.setIcon(tab, stored.uri.spec, stored.uri.spec, Services.scriptSecurityManager.getSystemPrincipal());
				owner.set(browser, spec);
			} else {
				gBrowser.setIcon(tab, null);   // no icon of its own: the tab shows the blank page
				dropIcon(tab);
			}
		} catch (e) { console.error("IE8 tab icon fix", e); }
	}

	// The script can run before the browser's tabs exist: wait for them, as the other scripts that need the tab strip do.
	function install() {
		gBrowser.addTabsProgressListener(listener);
		window.addEventListener("unload", () => { try { gBrowser.removeTabsProgressListener(listener); } catch (e) { /* closing */ } }, { once: true });
	}
	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
		install();
	} else {
		const obs = {
			observe(subject, topic) {
				if (subject === window) {
					Services.obs.removeObserver(obs, topic);
					install();
				}
			},
		};
		Services.obs.addObserver(obs, "browser-delayed-startup-finished");
	}
})();
