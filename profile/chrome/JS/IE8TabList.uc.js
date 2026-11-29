// ==UserScript==
// @name			IE8 tab list dropdown
// @description 	The small arrow beside the TipTab button opens IE8's tab list: one entry per open tab (icon and title, the current tab in bold) instead of Firefox's All Tabs panel
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabList) return;
	window.__ie8TabList = true;

	const POPUP_ID = "ie8tabs-popup";
	const Era = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/eraicons.sys.mjs");
	const MAX_LEN = 40;

	function fill(popup) {
		popup.textContent = "";
		for (const tab of gBrowser.tabs) {
			if (tab.hasAttribute("tiptab-hidden") || tab.closing || tab.hidden) continue;
			let title = tab.label || "";
			if (title.length > MAX_LEN) title = title.slice(0, MAX_LEN - 3) + "...";
			const mi = document.createXULElement("menuitem");
			mi.setAttribute("class", "menuitem-iconic");
			mi.setAttribute("label", title);
			mi.setAttribute("image", Era.tabIcon(tab.image));
			if (tab === (window.rinfoxDisplayTab ? window.rinfoxDisplayTab() : gBrowser.selectedTab)) mi.setAttribute("data-default", "true");
			mi.addEventListener("command", () => { gBrowser.selectedTab = tab; });
			popup.appendChild(mi);
		}
	}

	let lastHidden = 0;
	function ensurePopup() {
		let p = document.getElementById(POPUP_ID);
		if (p) return p;
		p = document.createXULElement("menupopup");
		p.id = POPUP_ID;
		p.setAttribute("ie8ctx2", "true"); // same plain Windows menu look as the other IE8 menus
		p.addEventListener("popuphidden", e => {
			if (e.target !== p) return;
			lastHidden = Date.now();
			const b = document.getElementById("alltabs-button");
			if (b) b.removeAttribute("open");
		});
		document.getElementById("mainPopupSet").appendChild(p);
		return p;
	}

	function open(btn) {
		const p = ensurePopup();
		if (p.state === "open" || p.state === "showing") { p.hidePopup(); return; }
		// The click that closes the menu first rolls it up, then arrives here: it must not reopen it.
		if (Date.now() - lastHidden < 300) { btn.removeAttribute("open"); return; }
		fill(p);
		btn.setAttribute("open", "true");
		p.openPopup(btn, "after_start");
	}

	function onMouse(e) {
		const btn = e.target.closest && e.target.closest("#alltabs-button");
		if (!btn) return;
		if (e.type !== "click" && e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		e.stopImmediatePropagation();
		if (e.type === "mousedown" || (e.type === "click" && e.detail === 0)) open(btn);
	}
	for (const t of ["mousedown", "mouseup", "click"]) window.addEventListener(t, onMouse, true);
	window.addEventListener("unload", () => {
		for (const t of ["mousedown", "mouseup", "click"]) window.removeEventListener(t, onMouse, true);
	}, { once: true });
})();
