// ==UserScript==
// @name			IE8 Favorites button placement
// @description 	When the Favorites bar is hidden in a window, that window's Favorites button sits at the left end of the tab row (left of the TipTab button), as in IE8; when the bar is shown it sits at the start of the bar. Done per window, so "Only show on new tab" works with several windows.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (window.__ie8FavBtnMove) return;
	window.__ie8FavBtnMove = true;

	const ID = "bookmarksSidebarButton";
	const BAR = "PersonalToolbar";
	const TABS = "TabsToolbar";

	const target = id => {
		const tb = document.getElementById(id);
		return tb && CustomizableUI.getCustomizationTarget(tb);
	};
	const btn = () => document.getElementById(ID);

	const NEWTAB = /^about:(tabs|inprivate|newtab|home|privatebrowsing)$/i;

	// Whether the Favorites bar is (or is about to be) hidden.  In "Only show on new tab" mode Firefox flips the bar a moment after the
	// tab changes, so the answer is worked out from the pages directly to avoid a visible shift.
	function barHidden() {
		const mode = Services.prefs.getStringPref("browser.toolbars.bookmarks.visibility", "newtab");
		if (mode === "never") return true;
		if (mode === "always") return false;
		try {
			return !NEWTAB.test(gBrowser.selectedBrowser.currentURI.spec);
		} catch (e) {
			const bar = document.getElementById(BAR);
			return !bar || bar.collapsed || bar.getAttribute("collapsed") === "true";
		}
	}

	// Put this window's button where the bar's visibility says.  Only this window's DOM is touched; the saved
	// placement always stays "start of the Favorites bar", so other windows are unaffected.
	// Keep the Favorites bar's items in their saved order (button, add-to-favorites, pinned extensions, bookmarks).  Moving the
	// button out of and back into the bar can leave a pinned extension (e.g. Suggested Sites) stranded after the bookmarks.
	let fixing = false;
	function fixOrder() {
		if (fixing) return;
		const bar = target(BAR);
		if (!bar) return;
		let ids;
		try { ids = CustomizableUI.getWidgetIdsInArea(BAR); } catch (e) { return; }
		const els = ids.map(id => document.getElementById(id)).filter(el => el && el.parentNode === bar);
		// The button may be parked in the tab row; only the items that are in the bar need to be in order.
		let ref = null;
		fixing = true;
		try {
			for (let i = els.length - 1; i >= 0; i--) {
				const el = els[i];
					// The bookmarks item holds the Places view of the bar and the double-arrow menu: taking it out of the document and
					// putting it back drops the view's command controller and closes the open menu. It is never moved here (the saved order
					// is repaired once in normaliseSavedOrder instead).
					if (el.id === "personal-bookmarks") { ref = el; continue; }
				if (ref && !(el.compareDocumentPosition(ref) & Node.DOCUMENT_POSITION_FOLLOWING)) {
						// Only touch the element if it is after its successor.  Non-widget nodes (toolbartabstop, the empty-bar hint) normally sit between them;
						// treating those as misplacement re-inserted the button every ~300 ms, which dropped its hover and made it flicker.
					bar.insertBefore(el, ref);
				}
				ref = el;
			}
		} finally {
			// Observers fire after this task; release the guard once they have run.
			setTimeout(() => { fixing = false; }, 0);
		}
	}

	function place() {
		const b = btn();
		if (!b) return;
		if (document.documentElement.hasAttribute("customizing")) return;
		const dest = target(barHidden() ? TABS : BAR);
		if (!dest) return;
		if (!(b.parentNode === dest && dest.firstElementChild === b)) dest.insertBefore(b, dest.firstElementChild);
		fixOrder();
	}

	function home() {
		const b = btn(), dest = target(BAR);
		if (b && dest && b.parentNode !== dest) dest.insertBefore(b, dest.firstElementChild);
	}

	// Run in the same task as the change that triggered it (MutationObserver callbacks run before the next paint),
	// so the button never appears in the old spot for a frame.  place() does nothing when the button is already right.
	const later = () => { place(); setTimeout(place, 300); };

	// Some profiles (older layouts) have the bookmarks item FIRST in the saved order of the Favorites bar, ahead of the Favorites and
	// Add to Favorites buttons. The two orders then fought each other every few hundred milliseconds, each round taking the bookmarks item
	// out of the document: the right-click menu of a favorite lost its command controller (items grey, or doing nothing) and the
	// double-arrow menu was closed by the move. IE8's order has the bookmarks item last, so the saved order is put right once.
	function normaliseSavedOrder() {
		try {
			const ids = CustomizableUI.getWidgetIdsInArea(BAR);
			const i = ids.indexOf("personal-bookmarks");
			if (i === -1 || i === ids.length - 1) return;
			CustomizableUI.moveWidgetWithinArea("personal-bookmarks", ids.length); // the position counts before the item is taken out, so "last" is the length
			// the move took the item out of the document and put it back: build the Places view again in its place
			const elt = document.getElementById("PlacesToolbar");
			if (elt && elt._placesView) {
				PlacesToolbarHelper.customizeStart();
				PlacesToolbarHelper.customizeDone();
			}
		} catch (e) {
			console.error("IE8 favorites button: saved order", e);
		}
	}

	function init() {
		normaliseSavedOrder();
		// An earlier version of this script saved the button's placement in the tab row; the saved placement is the bar again.
		try {
			const p = CustomizableUI.getPlacementOfWidget(ID);
			if (p && p.area === TABS) CustomizableUI.addWidgetToArea(ID, BAR, 0);
		} catch (e) { /* ignore */ }

		const bar = document.getElementById(BAR);
		if (bar) new MutationObserver(later).observe(bar, { attributes: true, attributeFilter: ["collapsed"] });
		// The toolbar can rebuild its items (customizing, area changes); put the button back where it belongs afterwards.
		const tabsTarget = target(TABS), barTarget = target(BAR);
		for (const t2 of [tabsTarget, barTarget]) if (t2) new MutationObserver(later).observe(t2, { childList: true });
		gBrowser.tabContainer.addEventListener("TabSelect", later);
		gBrowser.addTabsProgressListener({ onLocationChange(browser, wp) { if (wp.isTopLevel && browser === gBrowser.selectedBrowser) later(); } });
		window.addEventListener("customizationstarting", home);
		window.addEventListener("aftercustomization", later);
		place();
		setTimeout(place, 1500);
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
