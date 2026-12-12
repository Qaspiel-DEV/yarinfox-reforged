// ==UserScript==
// @name			IE8 about: names
// @description 	Uses IE8's about:Tabs and about:InPrivate. A tab that lands on Firefox's own names (about:newtab, about:privatebrowsing) is moved to the IE8 name, replacing the history entry; a private window never shows the New Tab page. The pages are blank-address pages, as the Firefox ones are.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (window.__ie8AboutRedirect) return;
	window.__ie8AboutRedirect = true;

	const TABS = "about:tabs", INPRIVATE = "about:inprivate";

	// Treated like Firefox's own new tab pages: empty address bar, address bar focused on a new tab.
	try {
		for (const u of [TABS, INPRIVATE]) if (!gInitialPages.includes(u)) gInitialPages.push(u);
	} catch (e) { /* older layout: nothing to extend */ }

	const isPrivate = PrivateBrowsingUtils.isWindowPrivate(window);

	function target(spec) {
		spec = spec.replace(/[?#].*$/, "").toLowerCase();
		if (spec === "about:newtab") return isPrivate ? INPRIVATE : TABS;
		if (spec === "about:privatebrowsing") return INPRIVATE;
		if (spec === TABS && isPrivate) return INPRIVATE;
		return null;
	}

	// Firefox lowercases about: addresses; IE8 shows these two with capitals.  Only the text shown is changed.
	const SHOWN = { "about:tabs": "about:Tabs", "about:inprivate": "about:InPrivate" };
	function fixShown() {
		try {
			const shown = SHOWN[gURLBar.value.trim().toLowerCase()];
			if (shown && gURLBar.value !== shown && !gURLBar.focused) gURLBar.value = shown;
		} catch (e) { /* leave the address as Firefox shows it */ }
	}

	function init() {
		const origSetURI = gURLBar.setURI;
		gURLBar.setURI = function (...args) {
			const r = origSetURI.apply(this, args);
			fixShown();
			return r;
		};
		gBrowser.addTabsProgressListener({
			onLocationChange() { setTimeout(fixShown, 0); },
		});
		gURLBar.inputField.addEventListener("blur", () => setTimeout(fixShown, 0));
		gBrowser.addTabsProgressListener({
			onLocationChange(browser, webProgress, request, location, flags) {
				if (!webProgress.isTopLevel || (flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT)) return;
				const to = location && target(location.spec);
				if (!to) return;
				browser.fixupAndLoadURIString(to, {
					triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
					loadFlags: Ci.nsIWebNavigation.LOAD_FLAGS_REPLACE_HISTORY,
				});
			},
		});
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
