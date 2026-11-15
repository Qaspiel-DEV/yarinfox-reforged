// ==UserScript==
// @name			Hidden Tip Tab
// @description 	Hides the Tip Tab tab from the tab strip and closes it as soon as you leave it
// @include			main
// ==/UserScript==

(function () {
	const TIPTAB_URL = "moz-extension://341c506d-66e5-4e72-ac85-5a29352a0a70/tiptab.html";

	function isTipTab(tab) {
		try {
			return !!(tab && tab.linkedBrowser && tab.linkedBrowser.currentURI.spec.startsWith(TIPTAB_URL));
		} catch (e) {
			return false;
		}
	}

	function mark(tab) {
		if (!tab) return;
		if (isTipTab(tab)) tab.setAttribute("tiptab-hidden", "true");
		else tab.removeAttribute("tiptab-hidden");
	}

	function init() {
		Array.from(gBrowser.tabs).forEach(mark);

		gBrowser.tabContainer.addEventListener("TabOpen", (e) => mark(e.target));

		gBrowser.addTabsProgressListener({
			onLocationChange(browser) {
				mark(gBrowser.getTabForBrowser(browser));
			},
		});

		// Close the Tip Tab tab as soon as another tab is selected
		gBrowser.tabContainer.addEventListener("TabSelect", (e) => {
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