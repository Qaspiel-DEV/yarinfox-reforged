// ==UserScript==
// @name			IE8 keyboard shortcuts
// @description 	Browser shortcuts as in Internet Explorer 8: Ctrl+I / Ctrl+J / Ctrl+H open the Favorites, Feeds and History panes (with Shift, pinned), Ctrl+K duplicates the tab, Ctrl+Q shows Quick Tabs, Alt+C opens the Favorites pane. Firefox's own meanings of those keys (Page Info, Downloads, History sidebar, Bookmarks sidebar, Library windows, developer tools) are switched off, so no shortcut opens the Library window.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8Keys) return;
	window.__ie8Keys = true;

	const FEEDS_ID = "viewIE8FeedsSidebar";
	const pane = (id, pin) => () => window.ie8fcKey ? window.ie8fcKey(id, pin) : SidebarController.toggle(id);

	// key (lower case), ctrl, shift, alt  ->  action (null = the key does nothing)
	const KEYS = [
		["i", true, false, false, pane("viewBookmarksSidebar", false)],
		["j", true, false, false, pane(FEEDS_ID, false)],
		["h", true, false, false, pane("viewHistorySidebar", false)],
		["i", true, true, false, pane("viewBookmarksSidebar", true)],
		["j", true, true, false, pane(FEEDS_ID, true)],
		["h", true, true, false, pane("viewHistorySidebar", true)],
		["c", false, false, true, pane("viewBookmarksSidebar", false)],
		["k", true, false, false, () => gBrowser.duplicateTab(gBrowser.selectedTab)],
		["q", true, false, false, () => (window.gTabsPanel ? gTabsPanel.showAllTabsPanel() : document.getElementById("alltabs-button")?.click())],
		// Firefox's Library windows and bookmarks sidebar: IE8 has no such shortcuts
		["b", true, false, false, null],
		["o", true, true, false, null],
		["y", true, true, false, null],
	];

	window.addEventListener("keydown", e => {
		if (e.defaultPrevented || e.metaKey || e.repeat) return;
		const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
		const hit = KEYS.find(r => r[0] === k && r[1] === e.ctrlKey && r[2] === e.shiftKey && r[3] === e.altKey);
		if (!hit) return;
		e.preventDefault();
		e.stopPropagation();
		if (hit[4]) { try { hit[4](); } catch (err) { console.error("IE8 keys", err); } }
	}, true);
})();
