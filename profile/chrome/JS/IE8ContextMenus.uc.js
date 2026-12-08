// ==UserScript==
// @name			IE8 context menus
// @description 	Right-click menus as IE8 shows them: the toolbar menu (Favorites bar, command bar, menu bar), tabs, the address bar and search box, and the page (blank, link, image, selection, text box). Replaces Firefox's entries while a menu is open.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8ctxMenus) return;
	window.__ie8ctxMenus = true;

	const F = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs");
	const LABEL_PREF = "RinFox.CommandBar.LabelMode"; // 0 default, 1 all text, 2 selective, 3 icons only
	const LARGE_PREF = "RinFox.CommandBar.LargeIcons";
	const STOPBEFORE_PREF = "RinFox.CommandBar.StopRefreshBefore";
	const flip = p => Services.prefs.setBoolPref(p, !Services.prefs.getBoolPref(p, false));
	const $ = id => document.getElementById(id);
	const el = (tag, attrs) => { const e = document.createXULElement(tag); for (const k in attrs || {}) if (attrs[k] != null && attrs[k] !== false) e.setAttribute(k, attrs[k]); return e; };
	const sep = () => el("menuseparator");
	function item(label, fn, o = {}) {
		const m = el("menuitem", { label, acceltext: o.accel, disabled: o.disabled ? "true" : null, default: o.bold ? "true" : null,
			type: o.type, checked: o.checked ? "true" : null, name: o.name, autocheck: o.type ? "false" : null });
		if (fn && !o.disabled) m.addEventListener("command", () => { try { fn(); } catch (e) { console.error("IE8 context menu", e); } });
		return m;
	}
	function sub(label, children, o = {}) {
		const m = el("menu", { label, disabled: o.disabled ? "true" : null });
		const p = el("menupopup", { ie8ctx2: "true" });
		for (const c of children) p.appendChild(c);
		m.appendChild(p);
		return m;
	}
	const stock = (id, extra) => { const e = $(id); return e ? () => e.doCommand() : () => {}; };
	const tab = () => gBrowser.selectedTab;
	const url = () => gBrowser.currentURI.spec;

	// ---- the menus ---------------------------------------------------------------------------------------------------
	const bar = id => { const t = $(id); return !!t && !t.collapsed && t.getAttribute("collapsed") !== "true" && !t.hasAttribute("inactive"); };
	const toggleBar = id => { const t = $(id); if (t) setToolbarVisibility(t, !bar(id), true, false); };

	// whether the last right button press had Shift held (the toolbar menu has an extra entry then)
	let shiftMenu = false;
	for (const t of ["mousedown", "mouseup", "contextmenu"]) window.addEventListener(t, e => { if (e.button === 2) shiftMenu = e.shiftKey; }, true);

	function toolbarMenu() {
		const mode = Services.prefs.getIntPref(LABEL_PREF, 0);
		const setMode = m => Services.prefs.setIntPref(LABEL_PREF, m);
		return [
			item("Menu Bar", () => toggleBar("toolbar-menubar"), { type: "checkbox", checked: bar("toolbar-menubar") }),
			item("Favorites Bar", () => toggleBar("PersonalToolbar"), { type: "checkbox", checked: bar("PersonalToolbar") }),
			item("Compatibility View Button", null, { type: "checkbox" }),
			item("Command Bar", () => window.cbToggleCommandBar && window.cbToggleCommandBar(), { type: "checkbox", checked: window.cbCommandBarShown ? window.cbCommandBarShown() : true }),
			item("Status Bar", () => window.ie8ToggleStatusBar && window.ie8ToggleStatusBar(), { type: "checkbox", checked: !$("addonbar")?.collapsed }),
			sep(),
			sub("Customize", [
				item("Use Large Icons", () => flip(LARGE_PREF), { type: "checkbox", checked: Services.prefs.getBoolPref(LARGE_PREF, false) }),
				item("Show Stop and Refresh Buttons before Address Bar", () => flip(STOPBEFORE_PREF), { type: "checkbox", checked: Services.prefs.getBoolPref(STOPBEFORE_PREF, false) }),
				sep(),
				item("Show All Text Labels", () => setMode(1), { type: "radio", name: "ie8cb", checked: mode === 1 }),
				item("Show Selective Text", () => setMode(2), { type: "radio", name: "ie8cb", checked: mode === 0 || mode === 2 }),
				item("Show Only Icons", () => setMode(3), { type: "radio", name: "ie8cb", checked: mode === 3 }),
				sep(),
				item("Add or Remove Commands...", () => { if (window.ie8cbOpenDialog) window.ie8cbOpenDialog(); else { try { gCustomizeMode.enter(); } catch (e) {} } }, { disabled: window.cbCommandBarShown ? !window.cbCommandBarShown() : false }),
				// not in IE8: only offered when the menu was opened with Shift + right-click
				...(shiftMenu ? [sep(), item("Hide Favorites Buttons", () => flip("Yarinfox.HideFavButtons"), { type: "checkbox", checked: Services.prefs.getBoolPref("Yarinfox.HideFavButtons", false) })] : []),
			]),
		];
	}

	function tabMenu() {
		const t = (typeof TabContextMenu !== "undefined" && TabContextMenu.contextTab) || tab();
		const canReopen = SessionStore.getClosedTabCountForWindow(window) > 0;
		return [
			item("Close Tab", () => gBrowser.removeTab(t, { animate: true }), { accel: "Ctrl+W" }),
			item("Close This Tab Group", null, { disabled: true }),
			item("Close Other Tabs", () => gBrowser.removeAllTabsBut(t), { disabled: gBrowser.visibleTabs.length < 2 }),
			sep(),
			item("Ungroup This Tab", null, { disabled: true }),
			item("Refresh", () => gBrowser.reloadTab(t), { accel: "F5" }),
			item("Refresh All", () => gBrowser.reloadAllTabs(), { disabled: gBrowser.visibleTabs.length < 2 }),
			sep(),
			item("New Tab", () => BrowserCommands.openTab(), { accel: "Ctrl+T" }),
			item("Duplicate Tab", () => duplicateTabIn(t, "tab"), { accel: "Ctrl+K" }),
			sep(),
			item("Reopen Closed Tab", () => undoCloseTab(), { accel: "Ctrl+Shift+T", disabled: !canReopen }),
		];
	}

	// Edit menu of the address bar and search box: Windows' edit control menu (Unicode entries left out).
	function editMenu(popup) {
		const by = cmd => popup.querySelector(`[cmd="${cmd}"]`);
		const mk = (label, cmd) => { const o = by(cmd); return item(label, () => o && o.doCommand(), { disabled: !o || o.disabled || o.hasAttribute("disabled") }); };
		return [mk("Undo", "cmd_undo"), sep(), mk("Cut", "cmd_cut"), mk("Copy", "cmd_copy"), mk("Paste", "cmd_paste"), mk("Delete", "cmd_delete"), sep(), mk("Select All", "cmd_selectAll")];
	}

	function pageMenu() {
		const g = window.gContextMenu;
		if (!g) return null;
		const uri = url();
		const tail = [
			item("Print...", () => goDoCommand("cmd_print")),
			item("Print preview...", () => (window.ie8PrintPreview ? window.ie8PrintPreview() : goDoCommand("cmd_print"))),
			item("Refresh", () => BrowserCommands.reload()),
		];
		const encoding = sub("Encoding", [item("Auto-Select", null, { type: "checkbox", checked: true })]);
		const props = item("Properties", () => BrowserCommands.pageInfo ? BrowserCommands.pageInfo() : BrowserPageInfo());
		const addFav = (u, t) => item("Add to favorites...", () => F.openAdd(window, { url: u, title: t }));
		const shortcut = (u, t) => item("Create shortcut", async () => {
			const desk = Services.dirsvc.get("Desk", Ci.nsIFile).path;
			const name = (t || "Shortcut").replace(/[\\/:*?"<>|]/g, "_").slice(0, 80);
			await IOUtils.writeUTF8(desk + "\\" + name + ".url", `[InternetShortcut]\r\nURL=${u}\r\n`);
		});
		const paste = item("Paste", stock("context-paste"), { disabled: !g.onTextInput });
		const copyLinkShortcut = () => g.copyLink && g.copyLink();
		const editing = g.onTextInput || g.onEditable;

		if (editing && !g.onLink) {
			const by = id => { const e = $(id); return item(id.replace("context-", "").replace(/^./, c => c.toUpperCase()).replace("Selectall", "Select all"), () => e && e.doCommand(), { disabled: !e || e.disabled || e.hasAttribute("disabled") }); };
			// Spelling as IE10 shows it: suggestions in bold, Add to dictionary, then the edit entries; plus the on/off tick.
			const pop = $("contentAreaContextMenu");
			const spell = [];
			const sugg = pop ? Array.from(pop.querySelectorAll("menuitem.spell-suggestion")).filter(m => !m.hidden) : [];
			if (sugg.length) {
				for (const s of sugg) spell.push(item(s.getAttribute("label"), () => s.doCommand(), { bold: true }));
			} else {
				const none = ($("spell-no-suggestions") || $("context-spell-no-suggestions"));
				if (none && !none.hidden) spell.push(item("(No spelling suggestions)", null, { disabled: true }));
			}
			const add = ($("spell-add-to-dictionary") || $("context-spell-add-to-dictionary"));
			if (add && !add.hidden) spell.push(item("Add to dictionary", () => add.doCommand()));
			if (spell.length) spell.push(sep());
			const tail2 = [];
			const chk = ($("spell-check-enabled") || $("context-spell-check-enabled"));
			if (chk && !chk.hidden) tail2.push(sep(), item("Check spelling", () => chk.doCommand(), { type: "checkbox", checked: chk.getAttribute("checked") === "true" }));
			return [...spell, by("context-undo"), sep(), by("context-cut"), by("context-copy"), by("context-paste"), by("context-delete"), sep(), by("context-selectall"), ...tail2];
		}
		if (g.onLink && !g.onImage) {
			return [
				item("Open", () => openLinkIn(g.linkURL, "current", { triggeringPrincipal: g.principal, csp: g.csp }), { bold: true }),
				item("Open in new window", () => openLinkIn(g.linkURL, "window", { triggeringPrincipal: g.principal, csp: g.csp })),
				item("Save target as...", stock("context-savelink")),
				item("Print target", null, { disabled: true }),
				sep(),
				item("Cut", null, { disabled: true }),
				item("Copy", null, { disabled: true }),
				item("Copy shortcut", copyLinkShortcut),
				paste,
				sep(),
				addFav(g.linkURL, g.linkTextStr || g.linkURL),
				sep(),
				props,
			];
		}
		if (g.onImage) {
			return [
				item("Open link", () => openLinkIn(g.linkURL, "current", { triggeringPrincipal: g.principal, csp: g.csp }), { disabled: !g.onLink }),
				item("Open link in new window", () => openLinkIn(g.linkURL, "window", { triggeringPrincipal: g.principal, csp: g.csp }), { disabled: !g.onLink }),
				item("Save target as...", stock("context-savelink"), { disabled: !g.onLink }),
				item("Print target", null, { disabled: true }),
				sep(),
				item("Show picture", null, { disabled: true }),
				item("Save picture as...", stock("context-saveimage")),
				item("E-mail picture...", () => MailIntegration.sendMessage(g.imageURL || g.mediaURL, "")),
				item("Print picture...", null, { disabled: true }),
				item("Go to My Pictures", () => { try { const f = Services.dirsvc.get("Home", Ci.nsIFile); f.append("Pictures"); f.launch(); } catch (e) {} }),
				item("Set as background", null, { disabled: true }),
				sep(),
				item("Cut", null, { disabled: true }),
				item("Copy", stock("context-copyimage-contents")),
				item("Copy shortcut", stock("context-copyimage")),
				paste,
				item("Select all", stock("context-selectall")),
				sep(),
				item("View source", stock("context-viewsource")),
				encoding,
				sep(),
				...tail,
				sep(),
				props,
			];
		}
		const sel = g.isContentSelected || g.isTextSelected;
		return [
			item("Back", () => BrowserCommands.back(), { disabled: !gBrowser.canGoBack }),
			item("Forward", () => BrowserCommands.forward(), { disabled: !gBrowser.canGoForward }),
			sep(),
			item("Save background as...", null, { disabled: true }),
			item("Set as background", null, { disabled: true }),
			item("Copy background", null, { disabled: true }),
			sep(),
			...(sel ? [item("Copy", () => goDoCommand("cmd_copy")), item("Select all", stock("context-selectall"))] : [item("Select all", stock("context-selectall")), paste]),
			sep(),
			shortcut(uri, gBrowser.contentTitle),
			addFav(uri, gBrowser.contentTitle),
			item("View source", stock("context-viewsource")),
			sep(),
			encoding,
			sep(),
			...tail,
			sep(),
			props,
		];
	}

	// ---- swapping the stock entries for the IE8 ones while a menu is open ------------------------------------------------
	function swap(popup, nodes) {
		if (!nodes || !nodes.length) return;
		const saved = { hidden: [], mine: nodes };
		for (const c of Array.from(popup.children)) { if (!c.hidden) { saved.hidden.push(c); c.hidden = true; } }
		for (const n of nodes) popup.appendChild(n);
		popup.setAttribute("ie8ctx2", "true");
		popup._ie8swap = saved;
	}
	function unswap(popup) {
		const s = popup._ie8swap;
		if (!s) return;
		popup._ie8swap = null;
		popup.removeAttribute("ie8ctx2");
		for (const n of s.mine) n.remove();
		for (const c of s.hidden) c.hidden = false;
	}

	function emptyFavBar(popup) {
		const t = popup.triggerNode;
		return !!t && (["PersonalToolbar", "PlacesToolbar", "PlacesToolbarItems", "personal-bookmarks"].includes(t.id) || t.localName === "toolbarspring" || (t.closest && !t.closest("toolbarbutton, .bookmark-item, #PlacesChevron, menuitem") && t.closest("#PersonalToolbar") && !t._placesNode));
	}

	// Status bar: the plain toolbar menu; on an extension button pinned there, with Move Left / Move Right added.
	function pinnedWidgetId(node) {
		for (let n = node; n && n.id !== "addonbar"; n = n.parentNode) {
			if (n.id && /-browser-action$/.test(n.id)) return n.id;
			const w = n.getAttribute && n.getAttribute("widget-id");
			if (w && /-browser-action$/.test(w)) return w;
		}
		return null;
	}
	function statusBarMenu(t) {
		const nodes = toolbarMenu();
		const wid = pinnedWidgetId(t);
		const ids = CustomizableUI.getWidgetIdsInArea("addonbar");
		const i = wid ? ids.indexOf(wid) : -1;
		if (i >= 0) {
			// CustomizableUI inserts before the widget at the given position of the list as it was, so moving right needs one more
			nodes.push(sep(),
				item("Move Left", () => CustomizableUI.moveWidgetWithinArea(wid, i - 1), { disabled: i <= 0 }),
				item("Move Right", () => CustomizableUI.moveWidgetWithinArea(wid, i + 2), { disabled: i >= ids.length - 1 }));
		}
		return nodes;
	}

	// Firefox adds its extension entries (Manage / Remove / Report Extension, Pin to ...) to the menu after this runs: hide those too.
	function hideStrays(p) {
		const hide = () => {
			const s = p._ie8swap;
			if (!s) return;
			for (const c of Array.from(p.children)) if (!c.hidden && !s.mine.includes(c)) { c.hidden = true; s.hidden.push(c); }
		};
		setTimeout(hide, 0);
		p.addEventListener("popupshown", hide, { once: true });
	}

	function onShowing(e) {
		const p = e.target;
		if (!p || p.localName !== "menupopup" || p._ie8swap) return;
		try {
			if (p.id === "unified-extensions-context-menu") {
				// extension buttons pinned to the status bar get the same plain toolbar menu (plus Move Left / Move Right)
				const t = p.triggerNode;
				if (t && t.closest && t.closest("#addonbar")) { swap(p, statusBarMenu(t)); hideStrays(p); }
			} else if (p.id === "toolbar-context-menu") {
				const t = p.triggerNode;
				if (t && t.closest && t.closest("#addonbar")) { swap(p, statusBarMenu(t)); hideStrays(p); return; }
				// the tab menu only on a tab itself; the empty part of the tab row gets the toolbar menu, as in IE8
				if (t && t.closest && t.closest(".tabbrowser-tab")) { swap(p, tabMenu()); return; }
				swap(p, toolbarMenu());
			} else if (p.id === "placesContext") {
				if (emptyFavBar(p)) swap(p, toolbarMenu());
			} else if (p.id === "tabContextMenu") {
				swap(p, tabMenu());
			} else if (p.id === "contentAreaContextMenu") {
				swap(p, pageMenu());
			} else if (p.classList.contains("textbox-contextmenu")) {
				swap(p, editMenu(p));
			}
		} catch (err) { console.error("IE8 context menus", err); }
	}
	function onHidden(e) {
		const p = e.target;
		if (p && p._ie8swap && p.localName === "menupopup") unswap(p);
	}
	// Right-clicking a command bar button (Home, Feeds, Read Mail, Print, Page, Safety, Tools, Help, add-on buttons) gives the plain
	// toolbar menu, as in IE8; some of these buttons had a menu of their own or none at all.
	const isCbTarget = t => !!t && !!t.closest && !!t.closest("#TabsToolbar") && !t.closest(".tabbrowser-tab") && !!t.closest("toolbarbutton, toolbaritem");
	let ctxAt = 0;
	function openToolbarMenu(e) {
		const m = $("toolbar-context-menu");
		if (!m) return;
		ctxAt = Date.now();
		m.openPopupAtScreen(e.screenX, e.screenY, true); // no trigger node, so no add-on entries are added to it
	}
	// Page / Safety / Tools / Help are menu buttons that swallow the right mouse button, so they never send a contextmenu event:
	// take the right button down and up ourselves.
	function onMouseDown(e) { if (e.button === 2 && isCbTarget(e.target)) { e.preventDefault(); e.stopPropagation(); } }
	function onMouseUp(e) {
		if (e.button !== 2 || !isCbTarget(e.target)) return;
		e.preventDefault(); e.stopPropagation();
		openToolbarMenu(e);
	}
	function onContext(e) {
		if (!isCbTarget(e.target)) return;
		e.preventDefault(); e.stopPropagation();
		if (Date.now() - ctxAt > 400) openToolbarMenu(e);
	}
	window.addEventListener("mousedown", onMouseDown, true);
	window.addEventListener("mouseup", onMouseUp, true);
	window.addEventListener("contextmenu", onContext, true);
	window.addEventListener("popupshowing", onShowing, false);
	window.addEventListener("popuphidden", onHidden, false);
	window.addEventListener("unload", () => {
		window.removeEventListener("mousedown", onMouseDown, true);
		window.removeEventListener("mouseup", onMouseUp, true);
		window.removeEventListener("contextmenu", onContext, true);
		window.removeEventListener("popupshowing", onShowing, false);
		window.removeEventListener("popuphidden", onHidden, false);
	}, { once: true });
})();
