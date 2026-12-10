// ==UserScript==
// @name			IE8 Favorites Icons and Dialogs
// @description 	IE8's "Add a Favorite" and favorite "Properties" dialogs, and a custom icon per favorite (from a web address or a file) that replaces the site's own icon in the Favorites bar, the Favorites menu and the Favorites Center.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (window.__ie8FavIcons) return;
	window.__ie8FavIcons = true;

	const F = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs");
	const Era = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/eraicons.sys.mjs");
	const WATCH = ["PlacesToolbar", "bookmarksMenuPopup", "BMB_bookmarksPopup"];

	// ---- the dialogs replace Firefox's bookmark panel for "add this page" ----
	function hookCommand() {
		PlacesCommandHook.bookmarkPage = async function () {
			const browser = gBrowser.selectedBrowser;
			const url = URL.fromURI(Services.io.createExposableURI(browser.currentURI));
			const existing = await PlacesUtils.bookmarks.fetch({ url });
			if (existing) {
				// IE8 does not add a page twice; show the favorite's properties instead.
				await F.openProperties(window, existing.guid);
				return;
			}
			let title = "";
			try {
				if (/^about:(neterror|certerror|blocked)/.test(browser.documentURI?.spec || "")) {
					const h = await PlacesUtils.history.fetch(browser.currentURI);
					title = h && h.title;
				} else {
					title = browser.contentTitle;
				}
			} catch (e) { /* use the address */ }
			await F.openAdd(window, { url: url.href, title: title || url.href });
		};
	}

	const noIcon = new Map();   // page address -> true when the icon service has no icon for it
	// true when the icon service has no icon for the page (asked once; until the answer comes it says false, then calls again())
	function noStoredIcon(uri, again) {
		const known = noIcon.get(uri);
		if (known !== undefined) return known;
		noIcon.set(uri, false);
		const done = () => { noIcon.set(uri, true); try { again(); } catch (e) { /* closed */ } };
		try {
			PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(uri)).then(f => { if (!f) done(); }, done);
		} catch (e) { /* keep the icon */ }
		return false;
	}

	// ---- custom icons on the bar and in menus ----
	function apply(el, restore) {
		const node = el && el._placesNode;
		if (!node || !node.bookmarkGuid) return;
		let icon = F.iconFor(node.bookmarkGuid);
		const isLink = !!node.uri && !PlacesUtils.nodeIsContainer(node);
		if (!icon && isLink && typeof node.icon === "string" && node.icon.startsWith("page-icon:") && noStoredIcon(node.uri, () => apply(el))) icon = "chrome://userchrome/content/images/ie_page.png";
		// no icon (or Firefox's grey default): the blank page, as the tab shows it
		if (!icon && isLink && Era.tabIcon) {
			const t = Era.tabIcon(node.icon);
			if (t !== node.icon) icon = t;
		}
		if (icon) {
			if (el.getAttribute("image") !== icon) el.setAttribute("image", icon);
		} else if (restore) {
			if (node.icon) el.setAttribute("image", node.icon);
			else el.removeAttribute("image");
		}
	}

	function applyTree(root, restore) {
		if (root.nodeType !== 1) return;
		if (root._placesNode) apply(root, restore);
		for (const el of root.querySelectorAll(".bookmark-item")) apply(el, restore);
	}

	const observer = new MutationObserver(records => {
		for (const r of records) {
			if (r.type === "attributes") apply(r.target);
			else for (const n of r.addedNodes) if (n.nodeType === 1) { if (n._placesNode) apply(n); if (n.firstElementChild) applyTree(n); }
		}
	});

	function watch() {
		for (const id of WATCH) {
			const el = document.getElementById(id);
			if (!el || el.__ie8FavWatched) continue;
			el.__ie8FavWatched = true;
			observer.observe(el, { attributes: true, attributeFilter: ["image"], childList: true, subtree: true });
			applyTree(el);
		}
	}

	// ---- the Favorites Center list ----
	function patchSidebar() {
		try {
			const doc = document.getElementById("sidebar")?.contentDocument;
			if (!doc || !/(bookmarks|history)Sidebar\.xhtml$/.test(String(doc.location.href))) return;
			const isHistory = String(doc.location.href).endsWith("historySidebar.xhtml");
			const win = doc.defaultView;
			const proto = win.PlacesTreeView && win.PlacesTreeView.prototype;
			if (!proto) return;
			if (!proto.__ie8FavPatched) {
				proto.__ie8FavPatched = true;
				const orig = proto.getImageSrc;
				proto.getImageSrc = function (row, col) {
					const src = orig.call(this, row, col);
					try {
						const node = this._getNodeForRow(row);
						const g = node.bookmarkGuid;
						const icon = g && F.iconFor(g);
						if (icon) return icon;
						// History: the site's icon from late 2009 / early 2010 (looked up in the background the first time)
						if (!g && node.uri && /^https?:/.test(node.uri)) {
							const era = Era.iconFor(node.uri);
							if (era) return era;
							if (era === undefined) {
								const tree = this;
								Era.lookup(node.uri).then(() => { try { tree._tree?.invalidate(); } catch (e) {} }).catch(() => {});
							}
						}
						// a "page-icon:" address shows the browser's own icon when the page has no stored icon: use the blank page for those
						if (typeof src === "string" && src.startsWith("page-icon:") && node.uri && !PlacesUtils.nodeIsContainer(node)) {
							const tree = this;
							if (noStoredIcon(node.uri, () => { try { tree._tree?.invalidate(); } catch (e) {} })) return "chrome://userchrome/content/images/ie_page.png";
						}
						// no icon, or Firefox's grey default: the blank page, as the tab shows it
						if (node.uri && !PlacesUtils.nodeIsContainer(node) && Era.tabIcon) return Era.tabIcon(src);
					} catch (e) { /* default icon */ }
					return src;
				};
			}
			doc.getElementById("bookmarks-view")?.invalidate?.();
		} catch (e) {
			console.error("IE8 favorites icons: sidebar", e);
		}
	}

	const iconsChanged = {
		observe() {
			for (const id of WATCH) {
				const el = document.getElementById(id);
				if (el) applyTree(el, true);
			}
			try { document.getElementById("sidebar")?.contentDocument?.getElementById("bookmarks-view")?.invalidate?.(); } catch (e) { /* closed */ }
		},
	};

	async function init() {
		await F.ready();
		await Era.ready();
		F.installHooks();
		hookCommand();
		watch();
		// the bar and menus are built a little after start-up
		setTimeout(watch, 1500);
		setTimeout(watch, 5000);
		window.addEventListener("SidebarShown", patchSidebar);
		patchSidebar();
		Services.obs.addObserver(iconsChanged, F.ICONS_CHANGED);
		window.addEventListener("unload", () => {
			observer.disconnect();
			try { Services.obs.removeObserver(iconsChanged, F.ICONS_CHANGED); } catch (e) { /* ignore */ }
		}, { once: true });
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
