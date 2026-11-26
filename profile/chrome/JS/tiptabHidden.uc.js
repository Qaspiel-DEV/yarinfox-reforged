// ==UserScript==
// @name			Hidden Tip Tab
// @description 	Hides the Tip Tab tab from the tab strip, closes it as soon as you leave it, and (as in IE8) keeps showing the previous page's address, title and icon while it is open
// @include			main
// ==/UserScript==

(function () {
	const TIPTAB_FALLBACK_URL = "moz-extension://341c506d-66e5-4e72-ac85-5a29352a0a70/tiptab.html";
	// The address of Tip Tab's page contains a random id that differs per profile: ask the browser for it.
	function tipTabUrl() {
		try { const p = WebExtensionPolicy.getByID("tiptab@william.wong"); if (p) return p.getURL("tiptab.html"); } catch (e) { }
		return TIPTAB_FALLBACK_URL;
	}

	function isTipTab(tab) {
		try {
			return !!(tab && tab.linkedBrowser && tab.linkedBrowser.currentURI.spec.startsWith(tipTabUrl()));
		} catch (e) {
			return false;
		}
	}

	function mark(tab) {
		if (!tab) return;
		if (isTipTab(tab)) tab.setAttribute("tiptab-hidden", "true");
		else tab.removeAttribute("tiptab-hidden");
	}


	// IE8 Quick Tabs does not change the address bar, title or icon: they keep showing the page
	// that was open before the button was pressed. History of selected tabs lets us find that page.
	const history = [];
	function remember(tab) {
		const i = history.indexOf(tab);
		if (i >= 0) history.splice(i, 1);
		history.push(tab);
		if (history.length > 10) history.shift();
	}
	function displayTab() {
		const sel = gBrowser.selectedTab;
		if (!isTipTab(sel)) return sel;
		for (let i = history.length - 1; i >= 0; i--) {
			const t = history[i];
			if (t !== sel && t.parentNode && !t.closing && !isTipTab(t)) return t;
		}
		return sel;
	}
	window.rinfoxDisplayTab = displayTab;

	function updateActiveState() {
		document.documentElement.toggleAttribute("tiptab-active", isTipTab(gBrowser.selectedTab));
	}

	function patchDisplay() {
		const origSetURI = gURLBar.setURI;
		gURLBar.setURI = function (uri, ...rest) {
			const sel = gBrowser.selectedTab;
			if (isTipTab(sel)) {
				const d = displayTab();
				if (d !== sel) uri = d.linkedBrowser.currentURI;
			}
			return origSetURI.call(this, uri, ...rest);
		};
		const origTitle = gBrowser.getWindowTitleForBrowser;
		gBrowser.getWindowTitleForBrowser = function (browser) {
			const t = gBrowser.getTabForBrowser(browser);
			if (t && isTipTab(t)) {
				const d = displayTab();
				if (d !== t) browser = d.linkedBrowser;
			}
			return origTitle.call(this, browser);
		};
	}

	function refreshDisplay() {
		updateActiveState();
		try { gURLBar.setURI(null, true); } catch (e) {}
		try { gBrowser.updateTitlebar(); } catch (e) {}
	}

	function init() {
		remember(gBrowser.selectedTab);
		patchDisplay();
		updateActiveState();
		Array.from(gBrowser.tabs).forEach(mark);

		gBrowser.tabContainer.addEventListener("TabOpen", (e) => mark(e.target));

		gBrowser.addTabsProgressListener({
			onLocationChange(browser) {
				const tab = gBrowser.getTabForBrowser(browser);
				mark(tab);
				if (tab === gBrowser.selectedTab) setTimeout(refreshDisplay, 0);
			},
		});

		// Close the Tip Tab tab as soon as another tab is selected
		gBrowser.tabContainer.addEventListener("TabSelect", (e) => {
			remember(e.target);
			updateActiveState();
			setTimeout(refreshDisplay, 0);
			const prev = e.detail && e.detail.previousTab;
			if (prev && isTipTab(prev) && !prev.closing && gBrowser.tabs.length > 1) {
				setTimeout(() => {
					if (!prev.selected && !prev.closing) gBrowser.removeTab(prev);
				}, 50);
			}
		});
	}

	// gBrowser only exists once the window has finished starting up
	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
		init();
	} else {
		const obs = {
			observe(subject, topic) {
				if (subject === window) {
					Services.obs.removeObserver(obs, topic);
					init();
				}
			},
		};
		Services.obs.addObserver(obs, "browser-delayed-startup-finished");
	}
})();