// ==UserScript==
// @name			IE8 back/forward menu icons
// @description 	The menu of the Back and Forward buttons (right-click or hold) shows the same site icons as IE8's history (the icons from late 2009), and the blank page icon for pages with no icon, instead of today's icons and Nocturne's globe.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (window.__ie8NavMenuIcons) return;
	window.__ie8NavMenuIcons = true;

	const Era = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/eraicons.sys.mjs");
	const BLANK = Era.tabIcon("");
	const set = (item, icon) => {
		item.classList.add("menuitem-iconic");
		item.style.listStyleImage = 'url("' + icon + '")';
	};

	async function hasOwnIcon(uri) {
		try {
			const f = await PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(uri));
			return !!f;
		} catch (e) { return false; }
	}

	function fix(item) {
		const uri = item.getAttribute("uri");
		if (!uri) return;
		if (!/^https?:/i.test(uri)) { set(item, BLANK); return; }   // about:blank, error pages and the like
		const era = Era.iconFor(uri);
		if (era) { set(item, era); return; }
		if (era === undefined) {
			// not looked up yet: show the icon the page has until the 2009 one is found
			Era.lookup(uri).then(() => {
				const again = Era.iconFor(uri);
				if (again && item.isConnected) set(item, again);
			}).catch(() => {});
		}
		// the site had no icon in 2009 (or none is known yet): its own icon, or the blank page when it has none
		hasOwnIcon(uri).then(own => { if (!own && item.isConnected && !Era.iconFor(uri)) set(item, BLANK); });
	}

	function init() {
		const menu = document.getElementById("backForwardMenu");
		if (!menu) return;
		// Firefox fills the menu a moment after it starts to open, so the entries are fixed as they are added
		new MutationObserver(records => {
			for (const r of records) {
				for (const n of r.addedNodes) {
					if (n.localName === "menuitem" && n.hasAttribute("uri")) Era.ready().then(() => fix(n));
				}
			}
		}).observe(menu, { childList: true });
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
