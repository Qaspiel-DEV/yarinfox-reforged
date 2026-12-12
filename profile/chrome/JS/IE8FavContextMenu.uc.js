// ==UserScript==
// @name			IE8 Favorites context menu
// @description 	Right-click menu of a favorite as IE8 shows it: one layout for the Favorites bar, one for the Favorites menu (IE8 uses the Windows Explorer menu there) and one for the Favorites Center. Stock Firefox items are reused (so every command keeps working), relabelled, reordered and trimmed while the menu is open, then put back.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8FavCtx) return;
	window.__ie8FavCtx = true;

	const F = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs");
	const PREF_TITLES = "ie8.favbar.titlewidth"; // "long" | "short" | "icons"
	const SHIELD = "chrome://userchrome/content/images/permissions-granted.png"; // the blue/yellow UAC shield

	// ---- what each location shows, top to bottom (stock id, or a custom key) ----------------------------------------
	const S = (id, label, extra) => Object.assign({ stock: id, label }, extra);
	const C = (key, label, extra) => Object.assign({ custom: key, label }, extra);
	const SPECS = {
		// Favorites bar (read from IE8's own bar menu)
		toolbar: [
			S("placesContext_open", "Open", { bold: true, force: true }),
			S("placesContext_open:newtab", "Open in New Tab"),
			S("placesContext_open:newwindow", "Open in New Window"),
			"sep",
			S("placesContext_cut", "Cut"),
			S("placesContext_copy", "Copy"),
			"sep",
			S("placesContext_deleteBookmark", "Delete"),
			C("rename", "Rename"),
			S("placesContext_new:folder", "New Folder"),
			"sep",
			C("titlewidths", "Customize Title Widths"),
			"sep",
			S("placesContext_show_bookmark:info", "Properties"),
		],
		// Favorites menu: IE8 shows the Windows shell menu for the favorite's file
		menu: [
			C("print", "Print", { bold: true }),
			C("restore", "Restore previous versions"),
			C("sendto", "Send to"),
			"sep",
			S("placesContext_cut", "Cut"),
			S("placesContext_copy", "Copy"),
			"sep",
			C("createshortcut", "Create shortcut"),
			S("placesContext_deleteBookmark", "Delete", { shield: true }),
			C("rename", "Rename", { shield: true }),
			"sep",
			C("sortbyname", "Sort by Name"),
			S("placesContext_show_bookmark:info", "Properties"),
		],
		// Favorites Center
		sidebar: [
			S("placesContext_open", "Open", { bold: true, force: true }),
			S("placesContext_open:newtab", "Open in New Tab"),
			S("placesContext_new:folder", "Create New Folder"),
			C("sortbyname", "Sort by Name"),
			"sep",
			C("print", "Print"),
			"sep",
			S("placesContext_cut", "Cut"),
			S("placesContext_copy", "Copy"),
			"sep",
			S("placesContext_deleteBookmark", "Delete"),
			C("rename", "Rename"),
			"sep",
			S("placesContext_show_bookmark:info", "Properties"),
		],
	};

	// ---- the actions behind the custom items -------------------------------------------------------------------------
	const sysPrincipal = () => Services.scriptSecurityManager.getSystemPrincipal();

	function printFavorite(node) {
		const tab = gBrowser.addTab(node.uri, { triggeringPrincipal: sysPrincipal() });
		gBrowser.selectedTab = tab;
		const browser = tab.linkedBrowser;
		const listener = {
			onStateChange(b, webProgress, request, flags) {
				if (b !== browser || !webProgress.isTopLevel) return;
				const L = Ci.nsIWebProgressListener;
				if ((flags & L.STATE_STOP) && (flags & L.STATE_IS_WINDOW)) {
					gBrowser.removeTabsProgressListener(listener);
					try { PrintUtils.startPrintWindow(browser.browsingContext); } catch (e) { console.error("IE8 favorites: print", e); }
				}
			},
		};
		gBrowser.addTabsProgressListener(listener);
	}

	async function createShortcut(node) {
		try {
			const desktop = Services.dirsvc.get("Desk", Ci.nsIFile).path;
			const name = (node.title || node.uri).replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 100) || "Favorite";
			await IOUtils.writeUTF8(PathUtils.join(desktop, name + ".url"), `[InternetShortcut]\r\nURL=${node.uri}\r\n`);
		} catch (e) {
			console.error("IE8 favorites: create shortcut", e);
		}
	}

	function mailRecipient(node) {
		const uri = Services.io.newURI("mailto:?subject=" + encodeURIComponent(node.title || node.uri) + "&body=" + encodeURIComponent(node.uri));
		Cc["@mozilla.org/uriloader/external-protocol-service;1"].getService(Ci.nsIExternalProtocolService).loadURI(uri, sysPrincipal());
	}

	async function sortParentByName(node) {
		try {
			const parent = node.parent && node.parent.bookmarkGuid ? node.parent.bookmarkGuid : (await PlacesUtils.bookmarks.fetch(node.bookmarkGuid)).parentGuid;
			const kids = [];
			await PlacesUtils.bookmarks.fetch({ parentGuid: parent }, b => kids.push(b));
			// folders first (as Windows does), then by name
			kids.sort((a, b) => (b.type === 2) - (a.type === 2) || (a.title || "").localeCompare(b.title || "", undefined, { sensitivity: "base" }));
			await PlacesUtils.bookmarks.reorder(parent, kids.map(k => k.guid));
		} catch (e) {
			console.error("IE8 favorites: sort by name", e);
		}
	}

	function applyTitleWidth() {
		const v = Services.prefs.getStringPref(PREF_TITLES, "long");
		document.getElementById("PersonalToolbar")?.setAttribute("ie8-titlewidth", v);
	}

	function makeCustom(doc, spec, node) {
		const el = (name, attrs = {}) => {
			const e = doc.createXULElement(name);
			for (const k in attrs) e.setAttribute(k, attrs[k]);
			return e;
		};
		const item = (label, onCommand, attrs = {}) => {
			const m = el("menuitem", Object.assign({ label }, attrs));
			if (onCommand) m.addEventListener("command", onCommand);
			return m;
		};
		let m;
		switch (spec.custom) {
			case "rename":
				m = item(spec.label, () => F.openProperties(window, node.bookmarkGuid));
				break;
			case "restore":
				m = item(spec.label, () => F.openProperties(window, node.bookmarkGuid));
				break;
			case "print":
				m = item(spec.label, () => printFavorite(node));
				break;
			case "createshortcut":
				m = item(spec.label, () => createShortcut(node));
				break;
			case "sortbyname":
				m = item(spec.label, () => sortParentByName(node));
				break;
			case "sendto": {
				m = el("menu", { label: spec.label });
				const p = el("menupopup");
				p.appendChild(item("Desktop (create shortcut)", () => createShortcut(node)));
				p.appendChild(item("Mail recipient", () => mailRecipient(node)));
				m.appendChild(p);
				break;
			}
			case "titlewidths": {
				m = el("menu", { label: spec.label });
				const p = el("menupopup");
				const cur = Services.prefs.getStringPref(PREF_TITLES, "long");
				for (const [v, l] of [["long", "Long Titles"], ["short", "Short Titles"], ["icons", "Icons Only"]]) {
					p.appendChild(item(l, () => { Services.prefs.setStringPref(PREF_TITLES, v); applyTitleWidth(); },
						{ type: "radio", name: "ie8-titlewidth", checked: v === cur ? "true" : "false" }));
				}
				m.appendChild(p);
				break;
			}
		}
		return m;
	}

	// ---- turning the stock popup into IE8's for as long as it is open ------------------------------------------------
	function nodeFor(popup, loc) {
		try {
			if (loc === "sidebar") return popup.ownerDocument.getElementById("bookmarks-view")?.selectedNode;
			return popup.triggerNode && (popup.triggerNode._placesNode || popup.triggerNode.parentNode?._placesNode);
		} catch (e) {
			return null;
		}
	}

	function locationOf(popup) {
		const doc = popup.ownerDocument;
		if (doc.documentURI.includes("bookmarksSidebar.xhtml")) return "sidebar";
		const t = popup.triggerNode;
		if (!t || !t.closest) return null;
		if (t.closest("#PlacesToolbarItems, #PersonalToolbar, #PlacesChevronPopup")) return "toolbar";
		if (t.closest("#bookmarksMenuPopup, #BMB_bookmarksPopup, #main-menubar, #ie8-menubar, menubar, #menu_FavoritesPopup")) return "menu";
		return null;
	}

	const stockOpen = (doc, id) => doc.getElementById(id);

	function onShowing(ev) {
		const popup = ev.currentTarget;
		if (ev.target !== popup) return; // sub-menus
		restore(popup);
		const doc = popup.ownerDocument;
		const loc = locationOf(popup);
		if (!loc) return;
		const node = nodeFor(popup, loc);
		// only a single plain favorite (not a folder, separator or search)
		if (!node || !node.bookmarkGuid || node.type !== Ci.nsINavHistoryResultNode.RESULT_TYPE_URI) return;
		const edit = stockOpen(doc, "placesContext_show_bookmark:info");
		const multi = stockOpen(doc, "placesContext_openLinks:tabs");
		if (!edit || edit.hidden || (multi && !multi.hidden)) return;

		const saved = { order: Array.from(popup.childNodes), hidden: new Map(), l10n: new Map(), labels: new Map(), def: new Map(), temp: [] };
		popup.__ie8ctx = saved;
		popup.setAttribute("ie8ctx", loc);

		const keep = [];
		for (const entry of SPECS[loc]) {
			if (entry === "sep") {
				const s = doc.createXULElement("menuseparator");
				saved.temp.push(s);
				keep.push(s);
				continue;
			}
			let el;
			if (entry.stock) {
				el = doc.getElementById(entry.stock);
				if (!el || (el.hidden && !entry.force)) continue; // the stock rules said this does not apply here (Open is hidden when a single click already opens it)
				if (entry.shield) {
					// stock items do not take an icon, so show a plain item with the shield that runs the stock command
					const stockEl = el;
					el = doc.createXULElement("menuitem");
					el.setAttribute("label", entry.label);
					el.classList.add("menuitem-iconic");
					el.setAttribute("image", SHIELD);
					el.addEventListener("command", () => stockEl.doCommand());
					saved.temp.push(el);
					keep.push(el);
					continue;
				}
				saved.l10n.set(el, el.getAttribute("data-l10n-id"));
				saved.labels.set(el, el.getAttribute("label"));
				saved.def.set(el, el.getAttribute("default"));
				el.removeAttribute("data-l10n-id");
				el.removeAttribute("accesskey");
				el.setAttribute("label", entry.label);
			} else {
				el = makeCustom(doc, entry, node);
				if (!el) continue;
				saved.temp.push(el);
			}
			if (entry.bold) el.setAttribute("default", "true"); else el.removeAttribute("default");
			if (entry.shield) { el.classList.add("menuitem-iconic"); el.setAttribute("image", SHIELD); el.style.listStyleImage = `url("${SHIELD}")`; saved.shield = (saved.shield || []).concat(el); }
			keep.push(el);
		}
		// no leading / trailing / doubled separators
		const isSep = e => e.localName === "menuseparator";
		const clean = [];
		for (const e of keep) {
			if (isSep(e) && (!clean.length || isSep(clean[clean.length - 1]))) continue;
			clean.push(e);
		}
		while (clean.length && isSep(clean[clean.length - 1])) clean.pop();

		const keepSet = new Set(clean);
		for (const c of saved.order) {
			if (!keepSet.has(c) && c.nodeType === 1 && !c.hidden) { saved.hidden.set(c, false); c.hidden = true; }
		}
		for (const e of clean) { popup.appendChild(e); if (saved.l10n.has(e) || saved.temp.includes(e)) e.hidden = false; }
	}

	function restore(popup) {
		const s = popup.__ie8ctx;
		if (!s) return;
		popup.__ie8ctx = null;
		popup.removeAttribute("ie8ctx");
		for (const t of s.temp) t.remove();
		for (const c of s.order) popup.appendChild(c); // original order
		for (const [c] of s.hidden) c.hidden = false;
		for (const [el, id] of s.l10n) {
			const lbl = s.labels.get(el);
			if (id) el.setAttribute("data-l10n-id", id);
			if (lbl === null) el.removeAttribute("label"); else el.setAttribute("label", lbl);
			const d = s.def.get(el);
			if (d === null) el.removeAttribute("default"); else el.setAttribute("default", d);
			el.classList.remove("menuitem-iconic");
			el.removeAttribute("image");
			el.style.listStyleImage = "";
		}
	}

	// ---- the double-chevron overflow menu of the Favorites bar: IE8 ends it with "Customize Title Widths" ---------
	function chevronShowing(ev) {
		const popup = ev.currentTarget;
		if (ev.target !== popup) return;
		chevronCleanup(popup);
		const doc = popup.ownerDocument;
		const sep = doc.createXULElement("menuseparator");
		sep.setAttribute("ie8-chevron-extra", "true");
		const menu = makeCustom(doc, { custom: "titlewidths", label: "Customize Title Widths" }, null);
		menu.setAttribute("ie8-chevron-extra", "true");
		const putLast = () => {
			// the overflowed favorites are added by Firefox's own handler, which can run after this one:
			// keep our two items at the very end whenever the list changes
			const kids = popup.children;
			if (kids.length >= 2 && kids[kids.length - 1] === menu && kids[kids.length - 2] === sep) return;
			popup.appendChild(sep);
			popup.appendChild(menu);
		};
		putLast();
		popup.__ie8ChevronObserver = new popup.ownerGlobal.MutationObserver(putLast);
		popup.__ie8ChevronObserver.observe(popup, { childList: true });
	}

	function chevronCleanup(popup) {
		if (popup.__ie8ChevronObserver) { popup.__ie8ChevronObserver.disconnect(); popup.__ie8ChevronObserver = null; }
		for (const e of popup.querySelectorAll("[ie8-chevron-extra]")) e.remove();
	}
	function hookChevron() {
		const popup = document.getElementById("PlacesChevronPopup");
		if (!popup || popup.__ie8ChevronHooked) return;
		popup.__ie8ChevronHooked = true;
		popup.addEventListener("popupshowing", chevronShowing);
		popup.addEventListener("popuphidden", ev => { if (ev.target === popup) chevronCleanup(popup); });
	}

	function hook(popup) {
		if (!popup || popup.__ie8ctxHooked) return;
		popup.__ie8ctxHooked = true;
		popup.addEventListener("popupshowing", onShowing);
		popup.addEventListener("popuphidden", ev => { if (ev.target === popup) restore(popup); });
	}

	// ---- hook-up -----------------------------------------------------------------------------------------------------
	function hookSidebar() {
		try {
			const doc = document.getElementById("sidebar")?.contentDocument;
			if (!doc || !String(doc.location.href).endsWith("bookmarksSidebar.xhtml")) return;
			hook(doc.getElementById("placesContext"));
		} catch (e) {
			console.error("IE8 favorites context menu: sidebar", e);
		}
	}

	// Safety net: when a script (or Firefox itself) has moved the Favorites bar after its Places view was made, the view's command
	// controller is gone and every stock item of the menu opens greyed out. Put it back before Firefox builds the menu (a capturing
	// listener on the window runs before the menu's own).
	function restoreController(ev) {
		const p = ev.target;
		if (!p || p.id !== "placesContext") return;
		try {
			const t = p.triggerNode;
			const view = t && PlacesUIUtils.getViewForNode(t);
			if (view && view._controller && view.controllers && !view.controllers.getControllerCount()) view.controllers.appendController(view._controller);
		} catch (e) {
			console.error("IE8 favorites context menu: controller", e);
		}
	}
	window.addEventListener("popupshowing", restoreController, true);

	function init() {
		hook(document.getElementById("placesContext"));
		hookChevron();
		applyTitleWidth();
		window.addEventListener("SidebarShown", hookSidebar);
		hookSidebar();
		// the sidebar document can be rebuilt without the event, so look again shortly
		setTimeout(hookSidebar, 1500);
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
