// ==UserScript==
// @name			IE8 Wording
// @description 	Shows "Favorites" wherever the browser says "Bookmarks" (menus, sidebar, dialogs, preferences). Text only: the data and the Places features are unchanged.
// @author			Cortana
// @include			main
// @manifest		ie8wording
// ==/UserScript==

(function () {
	const SOURCE = "ie8-favorites-wording";

	try {
		// L10nRegistry / L10nFileSource are globals in chrome windows in this Firefox version.
		const reg = L10nRegistry.getInstance();
		let fresh = false;
		if (!reg.hasSource(SOURCE)) {
			const src = new L10nFileSource(SOURCE, "app", ["en-US"], "chrome://userchrome/content/ie8l10n/{locale}/");
			reg.registerSources([src]);
			fresh = true;
		}
		// The early module (IE8Wording.sys.mjs) normally registers the source before any window exists. Only if it did not, translate the strings already on screen again.
		if (fresh) {
			Services.obs.notifyObservers(null, "intl:app-locales-changed");
		}
	} catch (e) {
		console.error("IE8 Wording:", e);
	}
})();
