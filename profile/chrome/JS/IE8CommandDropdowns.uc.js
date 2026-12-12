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
	const ARROW_W = 16;   // the arrow half is the last 16px of the button (the divider sits 15px from the right edge), whatever the label mode or icon size
	const ICON = "chrome://userchrome/content/images/ie_page.png";
	const PRINT_ICON = "chrome://global/skin/icons/print.svg";
	const DLG = "chrome://userchrome/content/ie8home/home.xhtml";
	const NEWTAB_DLG = "chrome://userchrome/content/ie8home/newtab.xhtml";
	const NEWTAB_PREF = "yarinfox.newtab.url";   // the one new tab page; empty = IE8's own New Tab page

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

	// ---- New tab page: only ever one ----
	function applyNewTab() {
		try {
			const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
			const url = Services.prefs.getStringPref(NEWTAB_PREF, "").trim();
			// no page chosen: IE8's own New Tab page, about:Tabs (about:newtab stays registered as an alias; IE8AboutRedirect.uc.js handles it)
			AboutNewTab.newTabURL = url || "about:tabs";
		} catch (e) { console.error("IE8 new tab page", e); }
	}
	function addOrChangeNewTab() {
		const url = gBrowser.currentURI.spec;
		const current = Services.prefs.getStringPref(NEWTAB_PREF, "").trim();
		const usable = /^(https?|ftp|file):/i.test(url);
		const args = { url: usable ? url : (current || "about:Tabs"), usable, choice: null };
		window.openDialog(NEWTAB_DLG, "_blank", "chrome,dialog=yes,modal,centerscreen,titlebar,close,resizable=no", args);
		if (!args.choice) return;
		// one page only: "only" replaces whatever was set, "default" goes back to IE8's New Tab page
		Services.prefs.setStringPref(NEWTAB_PREF, args.choice === "only" ? url : "");
		applyNewTab();
	}
	applyNewTab();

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

	// Runs a command that opens a dialog only after the menu has closed and the Home button has been let go (it stayed pressed while the dialog was up)
	function afterMenu(fn, buttonId = "home-button") {
		setTimeout(() => {
			const b = document.getElementById(buttonId);
			if (b) { b.removeAttribute("open"); b.removeAttribute("ie8-arrowpress"); }
			setTimeout(fn, 60);
		}, 0);
	}

	function fillHome(popup) {
		popup.textContent = "";
		const list = homePages().filter(u => u !== "about:blank");
		for (const u of list) pageIcon(item(popup, u, { command: () => openURL(u) }), u);
		if (list.length) sep(popup);
		// the dialogs open on the next turn: a dialog opened inside the menu's own command keeps the menu from finishing its closing, and the button stayed highlighted while the dialog was up
		item(popup, "Add or Change Home Page...", { command: () => afterMenu(addOrChangeHome) });
		item(popup, "Add or Change New Tab Page...", { command: () => afterMenu(addOrChangeNewTab) });
		const rm = document.createXULElement("menu");
		rm.setAttribute("label", "Remove");
		const newTab = Services.prefs.getStringPref(NEWTAB_PREF, "").trim();
		if (!list.length && !newTab) rm.setAttribute("disabled", "true");
		const rp = document.createXULElement("menupopup");
		// three rows, as the divider lines show: the home pages, the new tab page, Remove All
		for (const u of list) pageIcon(item(rp, u, { command: () => setHomePages(homePages().filter(x => x !== u)) }), u);
		if (list.length) sep(rp);
		if (newTab) {
			pageIcon(item(rp, newTab, { command: () => { Services.prefs.setStringPref(NEWTAB_PREF, ""); applyNewTab(); } }), newTab);
			sep(rp);
		}
		item(rp, "Remove All...", { command: () => { setHomePages([]); Services.prefs.setStringPref(NEWTAB_PREF, ""); applyNewTab(); } });
		rm.appendChild(rp);
		popup.appendChild(rm);
	}

	// ---- Print ----
	function fillPrint(popup) {
		popup.textContent = "";
		item(popup, "Print...", { id: "ie8print_print", image: PRINT_ICON, accel: "Ctrl+P", command: () => afterMenu(() => goDoCommand("cmd_print"), "print-button") });
		item(popup, "Print preview...", { id: "ie8print_preview", image: PRINT_ICON, command: () => afterMenu(() => (window.ie8PrintPreview ? window.ie8PrintPreview() : goDoCommand("cmd_print")), "print-button") });
		sep(popup);
		item(popup, "Page setup...", { id: "ie8print_setup", image: PRINT_ICON, command: () => afterMenu(() => (window.ie8PrintPreview ? window.ie8PrintPreview() : goDoCommand("cmd_print")), "print-button") });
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
		p.addEventListener("popuphiding", e => {
			if (e.target !== p) return;
			p._hideAt = Date.now();
			setTimeout(() => { if (p.state !== "open" && p.state !== "showing") { btn.removeAttribute("open"); btn.removeAttribute("ie8-arrowpress"); } }, 0);   // let go of the button at once, not when the popup's last event has been handled
		});
		p.addEventListener("popuphidden", e => {
			if (e.target !== p) return;
			btn.removeAttribute("open");
		});
		document.getElementById("mainPopupSet").appendChild(p);
		return p;
	}

	// IE8 opens the menu of an arrow half when the mouse goes down on it (not when it is let go), and the click that follows does nothing.
	let swallow = null;
	function toggleMenu(btn) {
		const def = MENUS[btn.id];
		const p = ensurePopup(btn, def);
		if (p.state === "open" || p.state === "showing") { p.hidePopup(); return; }
		if (Date.now() - (p._hideAt || 0) < 350) { p._hideAt = 0; return; }
		p.openPopup(btn, "after_start");
	}
	function inArrow(e) {
		if (e.button !== 0) return null;
		if (!document.documentElement.hasAttribute("data-rinfox-ie8")) return null;
		const btn = e.target.closest && e.target.closest("#home-button, #print-button");
		if (!btn) return null;
		const r = btn.getBoundingClientRect();
		if (r.width < 40 || e.clientX < r.right - ARROW_W) return null;   // the icon half keeps running the button
		return btn;
	}
	function onMouseDown(e) {
		const btn = inArrow(e);
		if (!btn) return;
		e.preventDefault();
		e.stopPropagation();
		swallow = btn;
		toggleMenu(btn);
	}
	window.addEventListener("mouseup", () => { if (swallow) setTimeout(() => { swallow = null; }, 40); }, true);
	function onClick(e) {
		const btn = inArrow(e);
		if (!btn) return;
		e.preventDefault();
		e.stopPropagation();
		if (swallow === btn) return;   // the press already did it
		toggleMenu(btn);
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
	// The arrow half of a split button (Home, Print, Feeds, the added commands with a menu) is drawn pressed from the moment the mouse
	// goes down on it, as in IE8 (the frame code reads [ie8-arrowpress]); it stays until the menu it opens has closed.
	const SPLIT = "#home-button, #print-button, #_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-BAP, #TabsToolbar toolbarbutton.ie8cb[ie8cb-type=\"split\"]";
	let pressed = null;
	function releaseArrow(btn) {
		if (btn && !btn.hasAttribute("open")) btn.removeAttribute("ie8-arrowpress");
	}
	document.addEventListener("mousedown", e => {
		if (e.button !== 0) return;
		const btn = e.target.closest && e.target.closest(SPLIT);
		if (!btn || btn.getAttribute("disabled") === "true" || btn.getAttribute("ie8feeds") === "none") return;
		const r = btn.getBoundingClientRect();
		if (e.clientX < r.right - ARROW_W) return;
		btn.setAttribute("ie8-arrowpress", "true");
		pressed = btn;
	}, true);
	window.addEventListener("mouseup", () => {
		const btn = pressed; pressed = null;
		if (btn) setTimeout(() => releaseArrow(btn), 150);
	}, true);
	// a menu that closes (or never opens) ends the pressed look
	document.addEventListener("popuphidden", () => {
		pressed = null;   // the menu took the mouse-up, so the window never saw it
		for (const b of document.querySelectorAll("[ie8-arrowpress]")) setTimeout(() => releaseArrow(b), 0);
	}, true);
	document.addEventListener("mousedown", onMouseDown, true);
	document.addEventListener("click", onClick, true);
	window.addEventListener("unload", () => { document.removeEventListener("click", onClick, true); document.removeEventListener("mousedown", onMouseDown, true); }, { once: true });
})();
