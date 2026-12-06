// ==UserScript==
// @name			IE8 Command bar dropdowns
// @description 	The arrow halves of IE8's Home and Print command bar buttons open their own menus instead of running the button: Home lists the home pages, "Add or Change Home Page..." and "Remove"; Print has Print..., Print Preview... and Page Setup.... While a menu is open the whole button (icon, divider and arrow) stays highlighted.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8CmdDropdowns) return;
	window.__ie8CmdDropdowns = true;

	const HOME_PREF = "browser.startup.homepage";
	const DIVIDER_X = 29;   // the divider between the icon half and the arrow half, from the button's left edge
	const ICON = "chrome://userchrome/content/images/ie_page.png";
	const PRINT_ICON = "chrome://global/skin/icons/print.svg";
	const DLG = "chrome://userchrome/content/ie8home/home.xhtml";

	function homePages() {
		let v = "";
		try { v = Services.prefs.getStringPref(HOME_PREF, "about:home"); } catch (e) { /* default */ }
		return v.split("|").map(s => s.trim()).filter(Boolean);
	}
	function setHomePages(list) {
		Services.prefs.setStringPref(HOME_PREF, list.length ? list.join("|") : "about:blank");
	}
	const hasHome = () => homePages().some(u => u !== "about:blank");

	function item(popup, label, opts = {}) {
		const mi = document.createXULElement("menuitem");
		if (opts.id) mi.id = opts.id;
		mi.setAttribute("class", "menuitem-iconic");
		mi.setAttribute("label", label);
		if (opts.image) mi.setAttribute("image", opts.image);
		if (opts.accel) mi.setAttribute("acceltext", opts.accel);
		if (opts.disabled) mi.setAttribute("disabled", "true");
		if (opts.command) mi.addEventListener("command", opts.command);
		popup.appendChild(mi);
		return mi;
	}
	// Page icon for a home page entry: its stored favicon if there is one, otherwise IE's page icon (never the globe)
	function pageIcon(mi, u) {
		mi.setAttribute("image", ICON);
		if (!/^https?:/i.test(u)) return mi;
		try {
			PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(u)).then(f => {
				if (f && mi.isConnected !== false) mi.setAttribute("image", f.dataURI.spec);
			}, () => {});
		} catch (e) {}
		return mi;
	}
	const sep = popup => popup.appendChild(document.createXULElement("menuseparator"));

	function openURL(url) {
		gBrowser.selectedBrowser.fixupAndLoadURIString(url, {
			triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
		});
	}

	// ---- Home ----
	function addOrChangeHome() {
		const url = gBrowser.currentURI.spec;
		const tabs = gBrowser.visibleTabs
			.map(t => t.linkedBrowser.currentURI.spec)
			.filter(u => /^(https?|ftp|file):/i.test(u) || u === "about:home");
		const args = { url, tabCount: tabs.length, choice: null };
		window.openDialog(DLG, "_blank", "chrome,dialog=yes,modal,centerscreen,titlebar,close,resizable=no", args);
		if (!args.choice) return;
		if (args.choice === "only") setHomePages([url]);
		else if (args.choice === "add") {
			const list = homePages().filter(u => u !== "about:blank");
			if (!list.includes(url)) list.push(url);
			setHomePages(list);
		} else if (args.choice === "tabs") setHomePages([...new Set(tabs)]);
	}

	function fillHome(popup) {
		popup.textContent = "";
		const list = homePages().filter(u => u !== "about:blank");
		for (const u of list) pageIcon(item(popup, u, { command: () => openURL(u) }), u);
		if (list.length) sep(popup);
		item(popup, "Add or change home page...", { command: addOrChangeHome });
		const rm = document.createXULElement("menu");
		rm.setAttribute("label", "Remove");
		if (!list.length) rm.setAttribute("disabled", "true");
		const rp = document.createXULElement("menupopup");
		for (const u of list) pageIcon(item(rp, u, { command: () => setHomePages(homePages().filter(x => x !== u)) }), u);
		if (list.length) sep(rp);
		item(rp, "Remove all", { command: () => setHomePages([]) });
		rm.appendChild(rp);
		popup.appendChild(rm);
	}

	// ---- Print ----
	function fillPrint(popup) {
		popup.textContent = "";
		item(popup, "Print...", { id: "ie8print_print", image: PRINT_ICON, accel: "Ctrl+P", command: () => goDoCommand("cmd_print") });
		item(popup, "Print preview...", { id: "ie8print_preview", image: PRINT_ICON, command: () => (window.ie8PrintPreview ? window.ie8PrintPreview() : goDoCommand("cmd_print")) });
		sep(popup);
		item(popup, "Page setup...", { id: "ie8print_setup", image: PRINT_ICON, command: () => (window.ie8PrintPreview ? window.ie8PrintPreview() : goDoCommand("cmd_print")) });
	}

	const MENUS = {
		"home-button": { popupId: "ie8home-popup", fill: fillHome },
		"print-button": { popupId: "ie8print-popup", fill: fillPrint },
	};

	function ensurePopup(btn, def) {
		let p = document.getElementById(def.popupId);
		if (p) return p;
		p = document.createXULElement("menupopup");
		p.id = def.popupId;
		p.addEventListener("popupshowing", e => {
			if (e.target !== p) return;
			def.fill(p);
			btn.setAttribute("open", "true");
		});
		// pressing the arrow while its menu is down: the press rolls the menu up first, and the click that follows must not reopen it
		p.addEventListener("popuphiding", e => { if (e.target === p) p._hideAt = Date.now(); });
		p.addEventListener("popuphidden", e => {
			if (e.target !== p) return;
			btn.removeAttribute("open");
		});
		document.getElementById("mainPopupSet").appendChild(p);
		return p;
	}

	function onClick(e) {
		if (e.button !== 0) return;
		if (!document.documentElement.hasAttribute("data-rinfox-ie8")) return;
		const btn = e.target.closest && e.target.closest("#home-button, #print-button");
		if (!btn) return;
		const r = btn.getBoundingClientRect();
		if (r.width < 40 || e.clientX < r.left + DIVIDER_X) return;   // the icon half keeps running the button
		e.preventDefault();
		e.stopPropagation();
		const def = MENUS[btn.id];
		const p = ensurePopup(btn, def);
		if (p.state === "open" || p.state === "showing") { p.hidePopup(); return; }
		if (Date.now() - (p._hideAt || 0) < 350) { p._hideAt = 0; return; }
		p.openPopup(btn, "after_start");
	}

	// IE opens its command bar menus with the first entry already highlighted.
	const HIGHLIGHT_FIRST = new Set(["cBPageMenuPopUp", "cBSafetyMenuPopUp", "cBToolsMenuPopUp", "cBHelpMenuPopUp", "ie8home-popup", "ie8print-popup"]);
	document.addEventListener("popupshown", e => {
		const p = e.target;
		if (!p || !HIGHLIGHT_FIRST.has(p.id)) return;
		const first = p.querySelector(":scope > menuitem, :scope > menu");
		if (!first) return;
		try { p.activeChild = first; } catch (err) { /* the highlight below is still set */ }
		first.setAttribute("_moz-menuactive", "true");
	});
	// A sub-menu overlaps the menu it opens from by 3px when it opens to the left and by 6px when it opens to the right (Windows menus). Gecko places both with a 3px overlap, so the ones opening to the right are moved 3px further left.
	const SUB_OWNERS = new Set(["cBPageMenuPopUp", "cBSafetyMenuPopUp", "cBToolsMenuPopUp", "cBHelpMenuPopUp", "ie8home-popup", "ie8print-popup", "ie8search-popup", "ie8feeds-popup"]);
	document.addEventListener("popupshown", e => {
		const sub = e.target;
		if (!sub || sub.localName !== "menupopup" || !sub.parentNode || sub.parentNode.localName !== "menu") return;
		const owner = sub.parentNode.parentNode;
		if (!owner || !SUB_OWNERS.has(owner.id)) return;
		try {
			if (sub.screenX > owner.screenX) sub.moveTo(sub.screenX - 3, sub.screenY);
		} catch (err) { /* stays where Gecko put it */ }
	});
	document.addEventListener("click", onClick, true);
	window.addEventListener("unload", () => document.removeEventListener("click", onClick, true), { once: true });
})();
