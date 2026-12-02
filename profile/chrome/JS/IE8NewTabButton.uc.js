// ==UserScript==
// @name			IE8 New Tab Button
// @description 	Makes the New Tab button behave like IE8's (measured in the IE8 shell): no container menu on hold or right-click, no new tab from the middle button, and the dotted focus rectangle while it is pressed.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8NewTabButton) return;
	window.__ie8NewTabButton = true;

	const IDS = ["new-tab-button", "tabs-newtab-button", "vertical-tabs-newtab-button"];
	const buttonOf = e => e.target && e.target.closest ? e.target.closest("#new-tab-button, #tabs-newtab-button, #vertical-tabs-newtab-button") : null;

	// IE8 has no containers: holding the button or right-clicking it shows nothing.
	function strip() {
		for (const id of IDS) {
			const b = document.getElementById(id);
			if (!b) continue;
			b.removeAttribute("type");
			b.removeAttribute("context");
			for (const p of b.querySelectorAll(":scope > menupopup")) p.remove();
			try { gClickAndHoldListenersOnElement.remove(b); } catch (e) { /* not set */ }
		}
	}
	const later = () => { for (const ms of [0, 1500, 4000]) setTimeout(strip, ms); };
	try { Services.prefs.addObserver("privacy.userContext.", { observe: later }); } catch (e) { /* ignore */ }
	window.addEventListener("aftercustomization", later);
	later();

	// Only the left button does anything: the middle button opened a tab in Firefox, not in IE8.
	for (const type of ["click", "auxclick", "contextmenu"]) {
		window.addEventListener(type, e => {
			if (!buttonOf(e) || (type === "click" && e.button === 0)) return;
			e.preventDefault();
			e.stopImmediatePropagation();
		}, true);
	}

	// Pressing the button shows the dotted focus rectangle. It stays when the press ends elsewhere (no tab opens, the button keeps the focus)
	// and goes when the focus moves on: a click anywhere else, or the new tab being selected after a click.
	function clear() { for (const id of IDS) { const b = document.getElementById(id); b?.removeAttribute("ie8focus"); b?.removeAttribute("ie8pressed"); } }
	window.addEventListener("mousedown", e => {
		const b = buttonOf(e);
		if (b && e.button === 0) { clear(); b.setAttribute("ie8focus", "true"); b.setAttribute("ie8pressed", "true"); }
		else if (!b) clear();
	}, true);
	// the pressed look lasts as long as the mouse button is held, wherever the pointer goes
	window.addEventListener("mouseup", () => { for (const id of IDS) document.getElementById(id)?.removeAttribute("ie8pressed"); }, true);
	window.addEventListener("TabSelect", clear);
	window.addEventListener("blur", clear);
	// the page (or any other part of the window) being clicked moves the focus away without a press reaching this window
	window.addEventListener("focus", e => { if (!buttonOf(e)) clear(); }, true);
})();
