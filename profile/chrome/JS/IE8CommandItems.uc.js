// ==UserScript==
// @name			IE8 command bar items
// @description 	The command bar buttons IE8 offers under "Add or Remove Commands" (Text Size, Encoding, Edit, Cut, Copy, Paste, Full Screen, Developer Tools, Print Preview, Page Setup, New Window, Save As, Send Page / Link by E-mail, View Source, Webpage Privacy Policy, Delete Browsing History, Internet Options, Online Support, Manage Add-ons, SmartScreen Filter, Pop-up Blocker, Zoom, InPrivate Browsing) plus separators, the "Customize Toolbar" window that adds, removes and reorders them, and the placement API behind it. Buttons follow the label and icon-size options of the command bar's context menu.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8cmdItems) return;
	window.__ie8cmdItems = true;

	const AREA = "TabsToolbar";
	const DLG = "chrome://userchrome/content/ie8cmdbar/cmdbar.xhtml";
	const FEEDS_WIDGET = "_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_-browser-action";
	const $ = id => document.getElementById(id);
	const sep = () => document.createXULElement("menuseparator");

	// ---- the commands, in the order IE8's "Available toolbar buttons" list gives them ----
	// type: simple (one button) | attached (button that is itself the drop-down) | split (button + separate arrow half)
	const T = { simple: "simple", attached: "attached", split: "split" };
	const run = fn => () => { try { fn(); } catch (e) { console.error("IE8 command", e); } };
	const mailLink = () => MailIntegration.sendLinkForBrowser(gBrowser.selectedBrowser);
	const zoomCycle = [1, 1.25, 1.5, 0.75];
	const ITEMS = [
		// existing buttons (they keep their own widgets); they only take part in the list
		{ key: "home", id: "home-button", label: "Home", existing: true },
		{ key: "feeds", id: FEEDS_WIDGET, label: "Feeds", existing: true },
		{ key: "mail", id: "email-link-button", label: "Read Mail", existing: true },
		{ key: "print", id: "print-button", label: "Print", existing: true },
		{ key: "page", id: "cBPageMenuButton", label: "Page", existing: true, noIcon: true },
		{ key: "safety", id: "cBSafetyMenuButton", label: "Safety", existing: true, noIcon: true },
		{ key: "tools", id: "cBToolsMenuButton", label: "Tools", existing: true, noIcon: true },
		{ key: "help", id: "cBHelpMenuButton", label: "Help", existing: true },
		// new ones
		{ key: "textsize", label: "Text Size", type: T.attached, tip: "Text Size", menu: "textsize" },
		{ key: "encoding", label: "Encoding", type: T.attached, tip: "Encoding", menu: "encoding" },
		{ key: "edit", label: "Edit", type: T.split, tip: "Edit", disabled: true },
		{ key: "cut", label: "Cut", type: T.simple, tip: "Cut", cmd: () => goDoCommand("cmd_cut") },
		{ key: "copy", label: "Copy", type: T.simple, tip: "Copy", cmd: () => goDoCommand("cmd_copy") },
		{ key: "paste", label: "Paste", type: T.simple, tip: "Paste", cmd: () => goDoCommand("cmd_paste") },
		{ key: "fullscreen", label: "Full Screen", type: T.simple, tip: "Full Screen", cmd: () => (window.BrowserCommands?.fullScreen ? BrowserCommands.fullScreen() : BrowserFullScreen()) },
		{ key: "devtools", label: "Developer Tools", type: T.simple, tip: "Developer Tools (F12)", cmd: () => window.cbDevTools && window.cbDevTools() },
		{ key: "printpreview", label: "Print Preview...", type: T.simple, tip: "Print Preview", cmd: () => (window.ie8PrintPreview ? window.ie8PrintPreview() : goDoCommand("cmd_print")) },
		{ key: "pagesetup", label: "Page Setup...", type: T.simple, tip: "Page Setup", cmd: () => (window.ie8PrintPreview ? window.ie8PrintPreview() : goDoCommand("cmd_print")) },
		{ key: "newwindow", label: "New Window", type: T.simple, tip: "New Window", cmd: () => OpenBrowserWindow() },
		{ key: "saveas", label: "Save As...", type: T.simple, tip: "Save As", cmd: () => saveBrowser(gBrowser.selectedBrowser) },
		{ key: "sendpage", label: "Send Page by E-mail...", type: T.simple, tip: "Send Page by E-mail", cmd: mailLink },
		{ key: "sendlink", label: "Send Link by E-mail...", type: T.simple, tip: "Send Link by E-mail", cmd: mailLink },
		{ key: "viewsource", label: "View Source", type: T.simple, tip: "View Source", cmd: () => BrowserCommands.viewSource(gBrowser.selectedBrowser) },
		{ key: "privacy", label: "Webpage Privacy Policy...", type: T.simple, tip: "Webpage Privacy Policy", cmd: () => (window.cbPageInfo ? window.cbPageInfo("permTab") : BrowserCommands.pageInfo(null, "permTab")) },
		{ key: "delhistory", label: "Delete Browsing History...", type: T.simple, tip: "Delete Browsing History", cmd: () => Sanitizer.showUI(window) },
		{ key: "internetoptions", label: "Internet Options", type: T.simple, tip: "Internet Options", cmd: () => (window.openInternetOptions ? window.openInternetOptions() : runFile("control.exe", "inetcpl.cpl")) },
		{ key: "onlinesupport", label: "Online Support", type: T.simple, tip: "Online Support", cmd: () => window.sendFeedbackLink && window.sendFeedbackLink() },
		{ key: "manageaddons", label: "Manage Add-ons", type: T.simple, tip: "Manage Add-ons", cmd: () => (window.ie8OpenAddons ? window.ie8OpenAddons() : _ucUtils.loadURI(window, { url: "about:addons", where: "tab" })) },
		{ key: "smartscreen", label: "SmartScreen Filter", type: T.attached, tip: "SmartScreen Filter", menu: "smartscreen" },
		{ key: "popup", label: "Pop-up Blocker", type: T.attached, tip: "Pop-up Blocker", menu: "popup" },
		{ key: "zoom", label: "Zoom", type: T.split, tip: "Change zoom level", menu: "zoom",
			cmd: () => { const z = ZoomManager.zoom; const i = zoomCycle.findIndex(v => Math.abs(v - z) < 0.01); FullZoom.setZoom(zoomCycle[(i + 1) % zoomCycle.length]); } },
		{ key: "inprivate", label: "InPrivate Browsing", type: T.simple, tip: "InPrivate Browsing", cmd: () => OpenBrowserWindow({ private: true }) },
	];
	for (const it of ITEMS) if (!it.existing) it.id = "ie8cb-" + it.key;
	const byId = new Map(ITEMS.map(i => [i.id, i]));
	const byKey = new Map(ITEMS.map(i => [i.key, i]));
	const DEFAULT = ["home", "feeds", "mail", "print", "page", "safety", "tools", "help"];

	// ---- the drop-down menus ---------------------------------------------------------------------------------------
	function mi(label, fn, o = {}) {
		const m = document.createXULElement("menuitem");
		m.setAttribute("label", label);
		if (o.accel) m.setAttribute("acceltext", o.accel);
		if (o.type) { m.setAttribute("type", o.type); m.setAttribute("autocheck", "false"); }
		if (o.name) m.setAttribute("name", o.name);
		if (o.checked) m.setAttribute("checked", "true");
		if (o.disabled) m.setAttribute("disabled", "true");
		if (fn && !o.disabled) m.addEventListener("command", run(fn));
		return m;
	}
	const TEXT_SIZES = [["Largest", 1.5], ["Larger", 1.25], ["Medium", 1], ["Smaller", 0.85], ["Smallest", 0.7]];
	const textSize = () => { try { return gBrowser.selectedBrowser.browsingContext.textZoom || 1; } catch (e) { return 1; } };
	const setTextSize = f => { try { gBrowser.selectedBrowser.browsingContext.textZoom = f; } catch (e) { gBrowser.selectedBrowser.textZoom = f; } };
	const prefBool = (p, d) => Services.prefs.getBoolPref(p, d);
	const MENUS = {
		textsize: p => {
			const cur = textSize();
			for (const [n, f] of TEXT_SIZES) p.appendChild(mi(n, () => setTextSize(f), { type: "radio", name: "ie8cbts", checked: Math.abs(f - cur) < 0.01 }));
		},
		encoding: p => {
			p.appendChild(mi("Auto-Select", () => { try { BrowserCommands.forceEncodingDetection(); } catch (e) { BrowserForceEncodingDetection(); } }));
			p.appendChild(sep());
			p.appendChild(mi("Western European (Windows)", null, { type: "radio", name: "ie8cbenc", disabled: true }));
			p.appendChild(mi("Unicode (UTF-8)", null, { type: "radio", name: "ie8cbenc", checked: true, disabled: true }));
			const more = document.createXULElement("menu"); more.setAttribute("label", "More"); more.setAttribute("disabled", "true");
			p.appendChild(more);
		},
		zoom: p => {
			p.appendChild(mi("Zoom in", () => FullZoom.enlarge(), { accel: "Ctrl +" }));
			p.appendChild(mi("Zoom out", () => FullZoom.reduce(), { accel: "Ctrl -" }));
			p.appendChild(sep());
			for (const z of [400, 300, 250, 200, 175, 150, 125, 100, 75, 50]) p.appendChild(mi(z + "%", () => FullZoom.setZoom(z / 100), z === 100 ? { accel: "Ctrl+0" } : {}));
			p.appendChild(sep());
			p.appendChild(mi("Custom...", () => window.customZoom && window.customZoom()));
		},
		smartscreen: p => {
			const url = () => gBrowser.selectedBrowser.currentURI.spec;
			p.appendChild(mi("Check this website", () => _ucUtils.loadURI(window, { url: "https://transparencyreport.google.com/safe-browsing/search?url=" + encodeURIComponent(url()), where: "tab" })));
			const on = prefBool("browser.safebrowsing.malware.enabled", true);
			p.appendChild(mi((on ? "Turn off" : "Turn on") + " SmartScreen Filter...", () => { const v = prefBool("browser.safebrowsing.malware.enabled", true); Services.prefs.setBoolPref("browser.safebrowsing.malware.enabled", !v); Services.prefs.setBoolPref("browser.safebrowsing.phishing.enabled", !v); }));
			p.appendChild(mi("Report unsafe website", () => window.reportUnsafeWebsite && window.reportUnsafeWebsite()));
		},
		popup: p => {
			const blocking = prefBool("dom.disable_open_during_load", true);
			p.appendChild(mi(blocking ? "Turn off Pop-up Blocker" : "Turn on Pop-up Blocker", () => Services.prefs.setBoolPref("dom.disable_open_during_load", !prefBool("dom.disable_open_during_load", true))));
			p.appendChild(mi("Pop-up Blocker settings", () => _ucUtils.loadURI(window, { url: "about:preferences#privacy", where: "tab" })));
		},
	};
	function popupFor(btn, name) {
		const id = "ie8cb-popup-" + name;
		let p = $(id);
		if (!p) {
			p = document.createXULElement("menupopup");
			p.id = id;
			p.setAttribute("ie8ctx2", "true");
			p.addEventListener("popupshowing", e => {
				if (e.target !== p) return;
				p.textContent = "";
				MENUS[name](p);
				(p._btn || btn).setAttribute("open", "true");
			});
			p.addEventListener("popuphiding", e => { if (e.target === p) p._hideAt = Date.now(); });
			p.addEventListener("popuphidden", e => {
				if (e.target !== p) return;
				(p._btn || btn).removeAttribute("open");
			});
			p.addEventListener("popupshown", e => {
				if (e.target !== p) return;
				const first = p.querySelector(":scope > menuitem, :scope > menu");
				if (!first) return;
				try { p.activeChild = first; } catch (err) { }
				first.setAttribute("_moz-menuactive", "true");
			});
			$("mainPopupSet").appendChild(p);
		}
		p._btn = btn;
		return p;
	}

	// ---- the widgets -------------------------------------------------------------------------------------------------
	function makeWidget(it) {
		if (CustomizableUI.getWidget(it.id)?.provider === CustomizableUI.PROVIDER_API) return;
		try {
			CustomizableUI.createWidget({
				id: it.id,
				type: "button",
				removable: true,
				label: it.label,
				tooltiptext: it.tip,
				onCommand: it.disabled || (it.menu && !it.cmd) ? null : e => { const w = (e && e.target && e.target.ownerGlobal) || window; try { (w.ie8cbRun || window.ie8cbRun)(it.key); } catch (err) { console.error("IE8 command " + it.key, err); } },
				onCreated(node) {
					node.classList.add("toolbarbutton-1", "ie8cb");
					node.setAttribute("ie8cb-type", it.type);
					node.setAttribute("ie8cb-key", it.key);
					if (it.disabled) node.setAttribute("disabled", "true");
					return node;
				},
			});
		} catch (e) { console.error("IE8 command widget " + it.id, e); }
	}
	for (const it of ITEMS) if (!it.existing) makeWidget(it);
		// The widget is created once, by the first window; each window runs the commands with its own globals.
		window.ie8cbRun = key => { const it = byKey.get(key); if (it && it.cmd) run(it.cmd)(); };

	// An "attached" button always opens its menu; a "split" button runs its command on the icon half and opens the menu on the arrow half.
	// As in IE8 the menu opens when the mouse goes down; the click that follows does nothing.
	function menuTarget(e) {
		if (e.button !== 0) return null;
		const btn = e.target.closest && e.target.closest("toolbarbutton.ie8cb");
		if (!btn) return null;
		const it = byKey.get(btn.getAttribute("ie8cb-key"));
		if (!it || btn.disabled || btn.getAttribute("disabled") === "true") return null;
		let wantMenu = false;
		if (it.type === T.attached) wantMenu = true;
		else if (it.type === T.split && it.menu) {
			const r = btn.getBoundingClientRect();
			wantMenu = e.clientX >= r.right - 16;
		}
		return wantMenu ? { btn, it } : null;
	}
	function toggleMenu(btn, it) {
		const p = popupFor(btn, it.menu);
		if (p.state === "open" || p.state === "showing") { p.hidePopup(); return; }
		if (Date.now() - (p._hideAt || 0) < 350) { p._hideAt = 0; return; }   // the press that rolled the menu up must not reopen it
		p.openPopup(btn, "after_start");
	}
	let swallow = null;
	function onMouseDown(e) {
		const t = menuTarget(e);
		if (!t) return;
		e.preventDefault();
		e.stopPropagation();
		swallow = t.btn;
		toggleMenu(t.btn, t.it);
	}
	function onClick(e) {
		const t = menuTarget(e);
		if (!t) return;
		e.preventDefault();
		e.stopPropagation();
		if (swallow === t.btn) return;
		toggleMenu(t.btn, t.it);
	}
	window.addEventListener("mouseup", () => { if (swallow) setTimeout(() => { swallow = null; }, 40); }, true);
	document.addEventListener("mousedown", onMouseDown, true);
	document.addEventListener("click", onClick, true);
	window.addEventListener("unload", () => { document.removeEventListener("click", onClick, true); document.removeEventListener("mousedown", onMouseDown, true); }, { once: true });

	// ---- placement API (used by the Customize Toolbar window) ------------------------------------------------------
	const isSep = id => /^customizableui-special-separator/.test(id);
	const cmdIds = new Set(ITEMS.map(i => i.id));
	// Extensions (their toolbar buttons) are offered in the list too, so they can be pinned to the command bar directly.
	const TIPTAB = "tiptab_william_wong-browser-action";
	const EXT_RE = /-browser-action$/;
	let extIds = new Set();
	function extIcon(id) {
		try {
			for (const pol of WebExtensionPolicy.getActiveExtensions()) {
				if (pol.id.toLowerCase().replace(/[^a-z0-9_-]/g, "_") + "-browser-action" !== id) continue;
				const mf = pol.extension.manifest, a = mf.action || mf.browser_action || {};
				let ic = a.default_icon || mf.icons;
				if (ic && typeof ic === "object") { const k = Object.keys(ic).map(Number).sort((x, y) => x - y); ic = ic[k.find(n => n >= 16) || k[k.length - 1]]; }
				if (ic) return pol.getURL(ic);
			}
		} catch (e) { }
		try {
			const node = CustomizableUI.getWidget(id).forWindow(window).node;
			const cs = getComputedStyle(node);
			const v = cs.getPropertyValue("--webextension-toolbar-image") || cs.getPropertyValue("--webextension-menupanel-image") || node.getAttribute("image") || "";
			const m = /url\(["']?([^"')]+)/.exec(v);
			if (m) return m[1];
			const img = node.querySelector(".toolbarbutton-icon"); if (img && img.src) return img.src;
		} catch (e) { }
		return "";
	}
	function refreshExt() {
		extIds = new Set();
		// Buttons placed in an area, plus extension buttons that are in no area at all (after "Remove" they are only in the palette).
		const unused = [];
		try { for (const w of CustomizableUI.getUnusedWidgets(gNavToolbox.palette)) unused.push(w.id); } catch (e) { }
		for (const ids of [...Array.from(CustomizableUI.areas, a => CustomizableUI.getWidgetIdsInArea(a)), unused]) {
			for (const id of ids) {
				if (!EXT_RE.test(id) || id === TIPTAB || id === FEEDS_WIDGET || id === "suggestedsites_bruni_com-browser-action" || byId.has(id)) { if (byId.get(id)?.ext) extIds.add(id); continue; }
				let label = id; try { label = CustomizableUI.getWidget(id).label || id; } catch (e) { }
				const it = { key: "ext:" + id, id, label, existing: true, ext: true };
				ITEMS.push(it); byId.set(id, it); byKey.set(it.key, it); cmdIds.add(id); extIds.add(id);
			}
		}
	}
	const isCmd = id => cmdIds.has(id) || isSep(id);
	function placements() { return CustomizableUI.getWidgetIdsInArea(AREA); }
	const live = it => !it.ext || extIds.has(it.id);
	// The command bar is the run of command buttons and separators after the tab strip's own buttons.
	function listRange() {
		const ids = placements();
		let after = -1;
		for (const k of ["tabbrowser-tabs", "new-tab-button", "downloads-button"]) after = Math.max(after, ids.indexOf(k));
		const out = [];
		ids.forEach((id, i) => { if (i > after && id !== TIPTAB && isCmd(id)) out.push({ id, index: i }); });
		return { ids, after, out };
	}
	function entry(id) {
		if (isSep(id)) return { id, key: "sep", label: "Separator" };
		const it = byId.get(id);
		return { id, key: it.key, label: it.label, noIcon: !!it.noIcon && !it.ext, icon: it.ext ? extIcon(id) : "" };
	}
	const api = {
		items: ITEMS.filter(i => true).map(i => ({ key: i.key, label: i.label, noIcon: !!i.noIcon })),
		current() { refreshExt(); return listRange().out.map(o => entry(o.id)); },
		// master order of IE8's list: items not on the bar, always with Separator first
		available() {
			refreshExt();
			const have = new Set(listRange().out.map(o => o.id));
			return [{ key: "sep", label: "Separator" }].concat(ITEMS.filter(i => !have.has(i.id) && live(i)).map(i => ({ key: i.key, label: i.label, noIcon: !!i.noIcon && !i.ext, icon: i.ext ? extIcon(i.id) : "" })));
		},
		add(key, at) {
			refreshExt();
			const { ids, after, out } = listRange();
			const pos = at < out.length ? out[at].index : (out.length ? out[out.length - 1].index + 1 : after + 1);
			if (key === "sep") {
				const before = new Set(placements());
				CustomizableUI.addWidgetToArea("separator", AREA, pos);
			} else {
				CustomizableUI.addWidgetToArea(byKey.get(key).id, AREA, pos);
			}
		},
		remove(at) {
			const { out } = listRange();
			if (out[at]) CustomizableUI.removeWidgetFromArea(out[at].id);
		},
		move(at, to) {
			const { out } = listRange();
			if (!out[at] || !out[to]) return;
			CustomizableUI.moveWidgetWithinArea(out[at].id, to > at ? out[to].index + 1 : out[to].index);
		},
		reset() {
			const { out, after } = listRange();
			for (const o of out) CustomizableUI.removeWidgetFromArea(o.id);
			let pos = after + 1;
			for (const k of DEFAULT) CustomizableUI.addWidgetToArea(byKey.get(k).id, AREA, pos++);
		},
		large: () => Services.prefs.getBoolPref("RinFox.CommandBar.LargeIcons", false),
	};
	window.ie8cb = api;

	// ---- Tip Tab always sits first on the tab row, followed by the All Tabs arrow ----
	let fixing = false;
	function enforceTipTab() {
		if (fixing) return;
		fixing = true;
		try {
			const want = [TIPTAB, "alltabs-button"];
			want.forEach((id, i) => {
				const ids = placements();
				if (ids[i] === id) return;
				if (ids.includes(id)) CustomizableUI.moveWidgetWithinArea(id, i);
				else if (CustomizableUI.getWidget(id)) CustomizableUI.addWidgetToArea(id, AREA, i);
			});
		} catch (e) { console.error("IE8 tiptab position", e); }
		fixing = false;
	}
	let fixT = 0;
	const scheduleFix = () => { clearTimeout(fixT); fixT = setTimeout(enforceTipTab, 50); };
	// ---- "Pin to Toolbar" on an extension puts it on the status bar instead ----
	const toStatusBar = (id, area) => {
		if (area === "nav-bar" && EXT_RE.test(id) && id !== TIPTAB) setTimeout(() => { try { CustomizableUI.addWidgetToArea(id, "addonbar"); } catch (e) { console.error("IE8 pin to status bar", e); } }, 0);
	};
	// Feedbro's button is pinned to the command bar (after Home, where IE8's Feeds button is) the first time it appears.
	function pinFeedbro(area) {
		if (Services.prefs.getBoolPref("yarinfox.feedbroPinned", false)) return;
		Services.prefs.setBoolPref("yarinfox.feedbroPinned", true);
		if (area === AREA) return;
		setTimeout(() => {
			try {
				const ids = placements(), h = ids.indexOf("home-button");
				CustomizableUI.addWidgetToArea(FEEDS_WIDGET, AREA, h >= 0 ? h + 1 : listRange().after + 1);
			} catch (e) { console.error("IE8 pin Feedbro", e); }
		}, 0);
	}
	const listener = {
		onWidgetAdded(id, area) {
			if (area === AREA || id === TIPTAB) scheduleFix();
			if (id === FEEDS_WIDGET) pinFeedbro(area);
			toStatusBar(id, area);
		},
		onWidgetMoved(id, area) { if (area === AREA) scheduleFix(); },
		onWidgetRemoved(id, area) { if (area === AREA) scheduleFix(); },
	};
	CustomizableUI.addListener(listener);
	window.addEventListener("unload", () => CustomizableUI.removeListener(listener), { once: true });
	enforceTipTab();
	document.addEventListener("popupshowing", e => {
		if (!e.target.querySelectorAll) return;
		for (const m of e.target.querySelectorAll('menuitem[id$="pin-to-toolbar"]')) { m.removeAttribute("data-l10n-id"); m.setAttribute("label", "Pin to Status Bar"); }
	}, true);

	window.ie8cbOpenDialog = function () {
		window.openDialog(DLG, "_blank", "chrome,dialog=yes,dependent,titlebar,close,resizable=no", { api });
	};
})();
