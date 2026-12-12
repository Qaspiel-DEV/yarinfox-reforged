// ==UserScript==
// @name			IE8 Favorite icon on its site
// @description 	A favorite's custom icon (set in its Properties) also replaces the site's own icon on the tab and in the address bar whenever that exact page is open. Like a resource override: the page's icon is swapped for the chosen one; removing the custom icon puts the site's own icon back.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8FavSiteIcons) return;
	window.__ie8FavSiteIcons = true;

	const F = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs");
	const system = Services.scriptSecurityManager.getSystemPrincipal();
	const applied = new WeakMap();   // tab -> custom icon currently shown on it

	const customFor = browser => {
		try { return F.iconForPage(browser.currentURI.spec); } catch (e) { return null; }
	};

	function show(tab, icon) {
		applied.set(tab, icon);
		gBrowser.setIcon(tab, icon, icon, system);
	}

	// An icon the site supplies is swapped for the custom one at the moment the browser sets it on the tab.
	function wrapSetIcon() {
		if (gBrowser.__ie8SiteIconsWrapped) return;
		gBrowser.__ie8SiteIconsWrapped = true;
		const orig = gBrowser.setIcon;
		gBrowser.setIcon = function (aTab, aIconURL = "", aOriginalURL = aIconURL, aLoadingPrincipal, aClearImageFirst) {
			try {
				const c = aTab && aTab.linkedBrowser && customFor(aTab.linkedBrowser);
				if (c) {
					applied.set(aTab, c);
					return orig.call(this, aTab, c, c, system, aClearImageFirst);
				}
				if (aTab) applied.delete(aTab);
			} catch (e) { console.error("IE8 favorite site icon", e); }
			return orig.call(this, aTab, aIconURL, aOriginalURL, aLoadingPrincipal, aClearImageFirst);
		};
	}

	// A page that has no icon of its own never makes the browser set one: put the custom icon on the tab when the page opens.
	const listener = {
		onLocationChange(browser, webProgress, request, uri) {
			try {
				if (!webProgress.isTopLevel) return;
				const tab = gBrowser.getTabForBrowser(browser);
				if (!tab) return;
				const c = customFor(browser);
				if (c) {
					if (tab.getAttribute("image") !== c) show(tab, c);
					// the browser clears the old icon a moment after a page change: set it again once that has happened
					setTimeout(() => { if (tab.isConnected && customFor(browser) === c && tab.getAttribute("image") !== c) show(tab, c); }, 50);
				}
			} catch (e) { console.error("IE8 favorite site icon", e); }
		},
	};

	// The custom icon was added, changed or removed: update the tabs that are open now.
	async function refreshTabs() {
		for (const tab of gBrowser.tabs) {
			try {
				const browser = tab.linkedBrowser;
				const c = customFor(browser);
				if (c) {
					if (tab.getAttribute("image") !== c) show(tab, c);
				} else if (applied.has(tab)) {
					// the custom icon is gone: the site's own icon again (or the blank page if it has none)
					applied.delete(tab);
					let stored = null;
					try { stored = await PlacesUtils.favicons.getFaviconForPage(browser.currentURI); } catch (e) { stored = null; }
					if (stored && stored.uri) {
						gBrowser.setIcon(tab, stored.uri.spec, stored.uri.spec, system);
					} else {
						gBrowser.setIcon(tab, null);
						tab.removeAttribute("image");
						tab.removeAttribute("iconloadingprincipal");
						const img = tab.querySelector(".tab-icon-image");
						if (img && img.hasAttribute("src")) img.removeAttribute("src");
						try { gBrowser._tabAttrModified(tab, ["image"]); } catch (e) { /* updated on the next change */ }
					}
				}
			} catch (e) { console.error("IE8 favorite site icon", e); }
		}
	}

	const iconsChanged = { observe() { refreshTabs(); } };

	async function install() {
		await F.ready();
		wrapSetIcon();
		gBrowser.addTabsProgressListener(listener);
		Services.obs.addObserver(iconsChanged, F.ICONS_CHANGED);
		window.addEventListener("unload", () => {
			try { gBrowser.removeTabsProgressListener(listener); } catch (e) { /* closing */ }
			try { Services.obs.removeObserver(iconsChanged, F.ICONS_CHANGED); } catch (e) { /* ignore */ }
		}, { once: true });
		refreshTabs();   // tabs restored before this script ran
	}

	// The script can run before the browser's tabs exist: wait for them.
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
