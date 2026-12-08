// ==UserScript==
// @name			IE8 status bar state
// @description 	Showing or hiding the status bar (right-click menu, menu bar, Tools > Toolbars) is remembered in the Yarinfox.StatusBar.Shown preference and applied again when a window opens, so it survives restarts and new windows.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8StatusBar) return;
	window.__ie8StatusBar = true;

	// a preference of its own (browser.addonbar.enabled has a default, and a value equal to its default is not saved)
	const PREF = "Yarinfox.StatusBar.Shown";
	const bar = () => document.getElementById("addonbar");
	window.ie8StatusBarShown = () => Services.prefs.getBoolPref(PREF, true);
	const apply = () => {
		const b = bar();
		if (!b) return;
		// persisted too: the browser restores the toolbar's own saved state when it registers it, which would otherwise undo this
		try { setToolbarVisibility(b, window.ie8StatusBarShown(), true, false); } catch (e) { console.error("IE8 status bar", e); }
	};
	window.ie8ToggleStatusBar = () => {
		Services.prefs.setBoolPref(PREF, !window.ie8StatusBarShown());
		apply();
	};
	// the bar is created by another script a moment after the window opens; the browser may also restore its old state: look again
	for (const ms of [0, 500, 1500, 3000, 6000]) setTimeout(apply, ms);
})();
