// ==UserScript==
// @name			IE8 tab close button: one click
// @description 	A tab's close button (shown only on the selected tab) closes the tab with a single click, even right after the tab was selected by a click on the same spot
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabCloseClick) return;
	window.__ie8TabCloseClick = true;

	// A click is only a click on the close button when it was pressed and released on it.
	let downOnClose = null;
	function closeButtonOf(e) {
		const t = e.target;
		return t && t.closest ? t.closest(".tab-close-button") : null;
	}
	function tabOf(btn) {
		return btn && btn.closest ? btn.closest(".tabbrowser-tab") : null;
	}

	window.addEventListener("mousedown", e => {
		downOnClose = e.button === 0 ? closeButtonOf(e) : null;
	}, true);

	window.addEventListener("mouseup", e => {
		if (e.button !== 0) return;
		const btn = closeButtonOf(e);
		const down = downOnClose;
		downOnClose = null;
		if (!btn || btn !== down) return;
		const tab = tabOf(btn);
		if (!tab || tab.closing || !tab.isConnected) return;
		// Close it here, and keep Firefox's own handling from also seeing this click (it can ignore a click that comes right after the tab was selected).
		e.stopPropagation();
		e.preventDefault();
		const eat = ev => { ev.stopPropagation(); ev.preventDefault(); };
		window.addEventListener("click", eat, true);
		setTimeout(() => window.removeEventListener("click", eat, true), 50);   // the click follows the release at once; never keep eating clicks
		try { gBrowser.removeTab(tab, { animate: true, triggeringEvent: e }); } catch (err) { console.error("IE8 tab close", err); }
	}, true);
})();
