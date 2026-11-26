// ==UserScript==
// @name			IE8 first-run layout guard
// @description 	Once per profile, after every button has registered, puts the history dropdown, Favorites bar items and command bar buttons where the shipped layout has them (they can be missing or out of order on a new machine).
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const FLAG = "yarinfox.layoutGuardDone2";
	if (window.__ie8LayoutGuard) return;
	window.__ie8LayoutGuard = true;
	if (Services.prefs.getBoolPref(FLAG, false)) return;

	function place(area, ids) {
		let pos = 0;
		for (const id of ids) {
			let exists = false;
			try { exists = !!CustomizableUI.getWidget(id); } catch (e) { }
			if (!exists) continue;
			try {
				const p = CustomizableUI.getPlacementOfWidget(id);
				if (!p || p.area !== area) CustomizableUI.addWidgetToArea(id, area, pos);
				else CustomizableUI.moveWidgetWithinArea(id, pos);
				pos++;
			} catch (e) { console.error("layout guard", id, e); }
		}
	}

	function run() {
		try {
			// history dropdown right after the Back/Forward buttons
			place("nav-bar", ["back-button", "forward-button", "history-panelmenu"]);
			// search box before the extensions button, if it is registered but not placed
			try {
				if (CustomizableUI.getWidget("search-container") && !CustomizableUI.getPlacementOfWidget("search-container")) {
					const ids = CustomizableUI.getWidgetIdsInArea("nav-bar"), u = ids.indexOf("unified-extensions-button");
					CustomizableUI.addWidgetToArea("search-container", "nav-bar", u >= 0 ? u : ids.length);
				}
			} catch (e) { }
			// Favorites bar: Favorites button, divider, Add to Favorites Bar, Suggested Sites, then the favorites
			const bar = "PersonalToolbar";
			try { if (CustomizableUI.getPlacementOfWidget("import-button")?.area === bar) CustomizableUI.removeWidgetFromArea("import-button"); } catch (e) { }
			let sep = CustomizableUI.getWidgetIdsInArea(bar).find(id => id.startsWith("customizableui-special-separator"));
			if (!sep && CustomizableUI.getWidget("bookmarksSidebarButton")) {
				CustomizableUI.addWidgetToArea("separator", bar, 1);
				sep = CustomizableUI.getWidgetIdsInArea(bar).find(id => id.startsWith("customizableui-special-separator"));
			}
			place(bar, ["bookmarksSidebarButton", sep, "addToBookmarksBarButton", "suggestedsites_bruni_com-browser-action"].filter(Boolean));
			// command bar: if it holds no command buttons yet, fill it with IE8's defaults (the same as pressing Reset)
			const cb = window.ie8cb;
			if (cb && cb.current().length === 0) cb.reset();
			Services.prefs.setBoolPref(FLAG, true);
		} catch (e) { console.error("layout guard", e); }
	}
	// wait for the other scripts and for extensions to register their buttons
	setTimeout(run, 6000);
})();
