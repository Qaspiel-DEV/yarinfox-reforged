// ==UserScript==
// @name			IE8 hide Favorites buttons
// @description 	Customize > "Hide Favorites Buttons" in the toolbar menu hides the Favorites button, the divider and the Add to Favorites button, whether or not the Favorites bar is shown. Saved in the Yarinfox.HideFavButtons preference, so it survives restarts and applies to every window.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8HideFavBtns) return;
	window.__ie8HideFavBtns = true;

	const PREF = "Yarinfox.HideFavButtons";
	const css = `
		:root[ie8-hidefavbtns] #bookmarksSidebarButton,
		:root[ie8-hidefavbtns] #addToBookmarksBarButton,
		:root[ie8-hidefavbtns] #PersonalToolbar toolbarseparator,
		:root[ie8-hidefavbtns] #PersonalToolbar #customizableui-special-spring1 { display: none !important; }`;
	const style = document.createElementNS("http://www.w3.org/1999/xhtml", "style");
	style.textContent = css;
	document.documentElement.appendChild(style);

	const apply = () => {
		if (Services.prefs.getBoolPref(PREF, false)) document.documentElement.setAttribute("ie8-hidefavbtns", "true");
		else document.documentElement.removeAttribute("ie8-hidefavbtns");
	};
	apply();
	Services.prefs.addObserver(PREF, apply);
	window.addEventListener("unload", () => Services.prefs.removeObserver(PREF, apply), { once: true });
})();
