// ==UserScript==
// @name			IE8 Wording (early registration)
// @description 	Registers the "Favorites" wording strings before the first window is built, so no window has to translate its text a second time at start-up.
// @author			Cortana
// ==/UserScript==

export const SOURCE = "ie8-favorites-wording";

try {
	const reg = L10nRegistry.getInstance();
	if (!reg.hasSource(SOURCE)) {
		reg.registerSources([new L10nFileSource(SOURCE, "app", ["en-US"], "chrome://userchrome/content/ie8l10n/{locale}/")]);
	}
} catch (e) {
	console.error("IE8 Wording (early):", e);
}
