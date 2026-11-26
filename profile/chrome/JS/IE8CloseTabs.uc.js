// ==UserScript==
// @name			IE8 close all tabs prompt
// @description 	Closing the window (X button, Alt+F4) with more than one tab open asks "Do you want to close all tabs or the current tab?" with Close all tabs / Close current tab, and an "Always close all tabs" check box, as IE8 does
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8CloseTabs) return;
	window.__ie8CloseTabs = true;

	const PREF = "yarinfox.ie8.alwaysCloseAllTabs";
	const URL = "chrome://userchrome/content/ie8closetabs/closetabs.xhtml";
	let approved = false;

	function realTabs() {
		return Array.from(gBrowser.tabs).filter(t => !t.hasAttribute("tiptab-hidden") && !t.closing && !t.hidden);
	}

	function install() {
		// browser-main.js sets window.onclose when the window starts up, so this has to run after that.
		const origClose = window.onclose;

		// Firefox's own "warn when closing multiple tabs" prompt must not appear after ours.
		const origWarn = gBrowser.warnAboutClosingTabs;
		gBrowser.warnAboutClosingTabs = function(...args) {
			if (approved) return true;
			return origWarn.apply(this, args);
		};

		function closeAll(event) {
			approved = true;
			try { return origClose ? origClose.call(window, event) : true; }
			finally { approved = false; }
		}

		// Windows only shows the dotted focus rectangle in the dialog if it was opened from the keyboard (Alt+F4).
		let lastKey = 0, lastMouse = 0, lastAlt = 0;
		window.addEventListener("keydown", e => { lastKey = Date.now(); if (e.key === "Alt") lastAlt = lastKey; }, true);
		window.addEventListener("mousedown", () => { lastMouse = Date.now(); }, true);

		window.onclose = function(event) {
			if (realTabs().length < 2) return origClose ? origClose.call(window, event) : true;
			if (Services.prefs.getBoolPref(PREF, false)) return closeAll(event);

			const args = { result: null, always: false, viaKeyboard: lastKey > lastMouse && Date.now() - lastKey < 1500, viaAlt: lastAlt > lastMouse && Date.now() - lastAlt < 1500 };
			window.openDialog(URL, "_blank", "chrome,dialog=yes,modal,dependent,titlebar,close,resizable=no", args);
			if (args.result === "all") {
				if (args.always) Services.prefs.setBoolPref(PREF, true);
				return closeAll(event);
			}
			if (args.result === "current") {
				const cur = window.rinfoxDisplayTab ? window.rinfoxDisplayTab() : gBrowser.selectedTab;
				gBrowser.removeTab(cur, { animate: true });
			}
			return false;
		};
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
