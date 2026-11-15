// ==UserScript==
// @name			IE8 Favorites Root
// @description 	One list of favorites: the Favorites Bar folder is the root of the Favorites Center and of the Favorites menu, so nothing is duplicated between them. "Other Favorites" stays as a folder inside it (kept off the bar itself). On first run the old, duplicate Bookmarks Menu folder is merged into the bar folder after a backup.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const PREF_MERGED = "ie8fc.barMerged";
	const OTHER_URL = "place:parent=unfiled_____";
	const OLD_BAR_URL = "place:parent=toolbar_____";
	const ROOT_ATTR = "ie8-favroot";
	const HIDE_ATTR = "ie8-hidden";

	const root = () => PlacesUtils.bookmarks.toolbarGuid;
	const merged = () => Services.prefs.getBoolPref(PREF_MERGED, false);

	// What identifies a favorite for the merge: a bookmark by address, a folder by its name and contents.
	function sig(n) {
		if (n.children) return "F:" + (n.title || "") + "[" + n.children.map(sig).sort().join("|") + "]";
		return "B:" + n.uri;
	}

	// One time, and only once per profile: fold the Bookmarks Menu folder into the Favorites Bar folder.
	async function merge() {
		if (merged()) return;
		const { PlacesBackups } = ChromeUtils.importESModule("resource://gre/modules/PlacesBackups.sys.mjs");
		const stamp = new Date().toISOString().replace(/[:.]/g, "-");
		await PlacesBackups.saveBookmarksToJSONFile(PathUtils.join(PathUtils.profileDir, "bookmarks-before-merge-" + stamp + ".json"));

		const menu = await PlacesUtils.promiseBookmarksTree(PlacesUtils.bookmarks.menuGuid);
		const bar = await PlacesUtils.promiseBookmarksTree(root());
		const have = new Set((bar.children || []).map(sig));
		let hasOther = (bar.children || []).some(c => c.uri === OTHER_URL);
		for (const c of menu.children || []) {
			if (c.uri === OLD_BAR_URL) {
				await PlacesUtils.bookmarks.remove(c.guid);
			} else if (c.uri === OTHER_URL) {
				if (hasOther) await PlacesUtils.bookmarks.remove(c.guid);
				else { await PlacesUtils.bookmarks.update({ guid: c.guid, parentGuid: root(), index: PlacesUtils.bookmarks.DEFAULT_INDEX }); hasOther = true; }
			} else if (have.has(sig(c))) {
				await PlacesUtils.bookmarks.remove(c.guid);      // an exact copy of something already on the bar
			} else {
				await PlacesUtils.bookmarks.update({ guid: c.guid, parentGuid: root(), index: PlacesUtils.bookmarks.DEFAULT_INDEX }); // exists only in the old root: keep it
				have.add(sig(c));
			}
		}
		if (!hasOther) {
			await PlacesUtils.bookmarks.insert({ parentGuid: root(), url: OTHER_URL, title: "Other Favorites" });
		}
		Services.prefs.setStringPref("browser.bookmarks.defaultLocation", root());
		Services.prefs.setBoolPref(PREF_MERGED, true);
	}

	// The Favorites Center lists the Favorites Bar folder directly instead of the three Firefox roots.
	function applyRoot() {
		try {
			if (!merged()) return;
			const doc = document.getElementById("sidebar")?.contentDocument;
			if (!doc || !String(doc.location.href).endsWith("bookmarksSidebar.xhtml")) return;
			const view = doc.getElementById("bookmarks-view");
			if (!view) return;
			const want = "place:parent=" + root();
			if (view.place !== want) view.place = want;
		} catch (e) {
			console.error("IE8 Favorites Root: pane", e);
		}
	}

	// The Favorites menu lists the same folder (Firefox would build it from the Bookmarks Menu folder).
	function onMenuShowing(e) {
		if (!merged() || e.target.id !== "bookmarksMenuPopup") return;
		const menu = e.target.parentNode;
		if (menu && !menu._placesView) new PlacesMenu(e, "place:parent=" + root());
	}

	// "Other Favorites" is in the folder so the Favorites Center and the menu show it, but not as a button on the bar.
	function hideOtherOnBar(el) {
		if (el && el._placesNode && el._placesNode.uri === OTHER_URL) el.setAttribute(HIDE_ATTR, "true");
	}
	function watchBar() {
		const items = document.getElementById("PlacesToolbarItems");
		if (!items || items.__ie8FavRootWatched) return;
		items.__ie8FavRootWatched = true;
		for (const el of items.children) hideOtherOnBar(el);
		new MutationObserver(recs => {
			for (const r of recs) for (const n of r.addedNodes) hideOtherOnBar(n);
		}).observe(items, { childList: true });
	}

	async function start() {
		try {
			await ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs").once("barMerge", merge); // all windows share one run
		} catch (e) {
			console.error("IE8 Favorites Root: merge failed", e);
		}
		if (merged()) document.documentElement.setAttribute(ROOT_ATTR, "true");
		document.addEventListener("popupshowing", onMenuShowing, true);
		window.addEventListener("SidebarShown", applyRoot);
		applyRoot();
		watchBar();
		setTimeout(watchBar, 1500);
		setTimeout(watchBar, 5000);
	}

	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
		start();
	} else {
		window.addEventListener("load", () => setTimeout(start, 0), { once: true });
	}
})();
