// ==UserScript==
// @name			IE8 Manage Add-ons
// @description 	Opens IE8's Manage Add-ons window (chrome://userchrome/content/ie8addons/) in place of the add-ons page. The window is owned by the browser window, so it has no taskbar button of its own. Also enforces "Prevent programs from suggesting changes to my default search provider".
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const URL = "chrome://userchrome/content/ie8addons/addons.xhtml";

	// view (optional): "ext", "search", "acc" or "inp" - the page to show.
	window.ie8ManageAddons = function (view) {
		const open = Services.wm.getMostRecentWindow("ie8:manageaddons");
		if (open && !open.closed) {
			if (view && open.ie8SetView) open.ie8SetView(view);
			open.focus();
			return open;
		}
		return window.openDialog(URL, "_blank", "chrome,dialog=yes,modal,dependent,titlebar,close,centerscreen,resizable=no", view);
	};

	// "Prevent programs from suggesting changes to my default search provider": while ticked, a default-engine change
	// that did not come from the Manage Add-ons window (which updates the stored name first) is put back.
	{
		const guard = {
			async observe(subject, topic, data) {
				if (data !== "engine-default") return;
				if (!Services.prefs.getBoolPref("ie8.addons.lockDefaultSearch", false)) return;
				const want = Services.prefs.getStringPref("ie8.addons.lockedEngine", "");
				const cur = await Services.search.getDefault();
				if (want && cur.name !== want) {
					const eng = Services.search.getEngineByName(want);
					if (eng) await Services.search.setDefault(eng, Ci.nsISearchService.CHANGE_REASON_USER);
				}
			},
		};
		try {
			Services.obs.addObserver(guard, "browser-search-engine-modified");
			window.addEventListener("unload", () => Services.obs.removeObserver(guard, "browser-search-engine-modified"), { once: true });
		} catch (e) { /* ignore */ }
	}
})();
