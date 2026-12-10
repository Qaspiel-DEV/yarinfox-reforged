// ==UserScript==
// @name			IE8 search box dropdown
// @description 	The search box's dropdown arrow opens IE8's menu: the search providers (default in bold), Find on this Page, Find More Providers and Manage Search Providers
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8SearchMenu) return;
	window.__ie8SearchMenu = true;

	const POPUP_ID = "ie8search-popup";
	const PROVIDERS_URL = "https://addons.mozilla.org/search-tools/";

	function item(popup, label, opts = {}) {
		const mi = document.createXULElement("menuitem");
		mi.setAttribute("class", "menuitem-iconic");
		mi.setAttribute("label", label);
		if (opts.image) mi.setAttribute("image", opts.image);
		if (opts.bold) mi.setAttribute("data-default", "true");
		if (opts.command) mi.addEventListener("command", opts.command);
		popup.appendChild(mi);
		return mi;
	}
	const sep = popup => popup.appendChild(document.createXULElement("menuseparator"));

	async function fill(popup) {
		popup.textContent = "";
		let engines = [], def = null;
		try { await Services.search.init(); } catch (e) {}
		try { engines = await Services.search.getVisibleEngines(); def = await Services.search.getDefault(); } catch (e) {}
		for (const en of engines) {
			let icon = "";
			try { icon = (await en.getIconURL?.()) || en.iconURI?.spec || ""; } catch (e) {}
			const isDef = def && en.id === def.id;
			item(popup, isDef ? en.name + " (Default)" : en.name, {
				image: icon, bold: isDef,
				command: () => { try { Services.search.setDefault(en, Ci.nsISearchService.CHANGE_REASON_USER); } catch (e) {} },
			});
		}
		if (engines.length) sep(popup);
		item(popup, "Find on this Page...", { command: () => window.gLazyFindCommand?.("onFindCommand") });
		sep(popup);
		item(popup, "Find More Providers...", { command: () => openTrustedLinkIn(PROVIDERS_URL, "tab") });
		item(popup, "Manage Search Providers", { command: () => window.ie8ManageAddons?.("search") });
	}

	function ensurePopup(btn) {
		let p = document.getElementById(POPUP_ID);
		if (p) return p;
		p = document.createXULElement("menupopup");
		p.id = POPUP_ID;
		p.setAttribute("ie8fade", "true");
		p.addEventListener("popuphidden", e => {
			if (e.target !== p) return;
			lastHidden = Date.now();
			document.querySelectorAll(".searchbar-search-button[open]").forEach(b => b.removeAttribute("open"));
		});
		document.getElementById("mainPopupSet").appendChild(p);
		return p;
	}

	let lastHidden = 0;
	let busy = false;
	async function open(btn) {
		if (busy) return;
		busy = true;
		try {
			const p = ensurePopup(btn);
			if (p.state === "open" || p.state === "showing") { p.hidePopup(); return; }
			// The click that closes the menu first rolls it up, then arrives here: it must not reopen it.
			if (Date.now() - lastHidden < 300) { btn.removeAttribute("open"); return; }
			try { document.getElementById("PopupSearchAutoComplete")?.hidePopup(); } catch (e) {}
			await fill(p);
			btn.setAttribute("open", "true");
			p.openPopup(btn, "after_end");
		} finally { busy = false; }
	}

	function onMouse(e) {
		if (e.button !== 0) return;
		const btn = e.target.closest && e.target.closest(".searchbar-search-button");
		if (!btn) return;
		e.preventDefault();
		e.stopPropagation();
		e.stopImmediatePropagation();
		if (e.type === "mousedown") open(btn);
	}
	for (const t of ["mousedown", "mouseup", "click"]) window.addEventListener(t, onMouse, true);

	// Firefox sets aria-expanded on the chevron when the suggestions open but only clears it on a chevron
	// mousedown or a keypress. We swallow the mousedown, so it stayed "true" (chevron stuck pressed) after
	// the dropdown closed by blur, Escape or deleting the text. Mirror the popup's real state instead.
	function syncExpanded(e) {
		if (!e.target || e.target.id !== "PopupSearchAutoComplete") return;
		const open = e.type === "popupshown";
		document.querySelectorAll(".searchbar-search-button").forEach(b => b.setAttribute("aria-expanded", open ? "true" : "false"));
	}
	for (const t of ["popupshown", "popuphidden"]) window.addEventListener(t, syncExpanded, true);

	// IE8: clicking the empty search box drops down the provider strip (no suggestions yet), as it does
	// when there is text. Firefox only opens it on a click when the box has text.
	function onBoxMouseDown(e) {
		if (e.button !== 0) return;
		const bar = document.getElementById("searchbar");
		if (!bar || !e.target.closest || !e.target.closest("#searchbar")) return;
		if (e.target.closest(".searchbar-search-button, .search-go-button, .search-go-container")) return;
		const tb = bar.textbox || bar._textbox;
		if (!tb || tb.value || tb.popupOpen) return;
		setTimeout(() => {
			try { bar.openSuggestionsPanel(true); } catch (err) {}
			// If nothing opened, Firefox has still marked the chevron expanded: undo that.
			setTimeout(() => {
				const p = document.getElementById("PopupSearchAutoComplete");
				if (p && p.state !== "open" && p.state !== "showing") document.querySelectorAll(".searchbar-search-button").forEach(b => b.setAttribute("aria-expanded", "false"));
			}, 600);
		}, 0);
	}
	window.addEventListener("mousedown", onBoxMouseDown, true);

	window.addEventListener("unload", () => {
		for (const t of ["popupshown", "popuphidden"]) window.removeEventListener(t, syncExpanded, true);
		for (const t of ["mousedown", "mouseup", "click"]) window.removeEventListener(t, onMouse, true);
	}, { once: true });
})();
