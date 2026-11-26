// ==UserScript==
// @name			IE8 era engine icons
// @description 	Every search provider other than Google and Bing (which have fixed icons) gets the favicon its site had in late 2009 / early 2010, taken from the Internet Archive; a provider that did not exist then keeps its current icon. Results are remembered in the profile.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8EngineIcons) return;
	window.__ie8EngineIcons = true;

	const E = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/eraicons.sys.mjs");
	const FIXED = new Set(["Google", "Bing"]);          // handled by retroEngineIcons.uc.js

	function hostOf(engine) {
		try { return new URL(engine.searchForm || engine.getSubmission("x").uri.spec).hostname; } catch (e) { return null; }
	}

	function apply(engine, icon) {
		const e = engine.wrappedJSObject;
		Object.defineProperty(e, "getIconURL", { value: async () => icon, configurable: true, writable: true });
		try { e._iconURI = Services.io.newURI(icon); } catch (err) {}
		// If this is the current provider, the search box icon has to follow straight away.
		try { if (Services.search.defaultEngine?.name === engine.name) window.rinfoxRefreshSearchIcon?.(); } catch (err) {}
	}

	async function handle(engine) {
		if (!engine || FIXED.has(engine.name) || engine.hidden) return;
		const host = hostOf(engine);
		if (!host) return;
		let icon = E.iconFor(host);
		if (icon === undefined) {
			await E.lookup(host);
			icon = E.iconFor(host);
		}
		if (icon) apply(engine, icon);
	}

	async function all() {
		await Services.search.init();
		for (const en of await Services.search.getEngines()) await handle(en);
	}

	async function start() {
		await E.ready();
		await all();
	}

	const obs = { async observe(subject, topic, data) {
		if (topic !== "browser-search-engine-modified") return;
		if (data === "engine-added" || data === "engine-loaded") {
			try { await handle(subject.QueryInterface(Ci.nsISearchEngine)); } catch (e) {}
		}
	} };
	Services.obs.addObserver(obs, "browser-search-engine-modified");
	window.addEventListener("unload", () => Services.obs.removeObserver(obs, "browser-search-engine-modified"), { once: true });

	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) start();
	else {
		const o = { observe(subject, topic) {
			if (subject === window) { Services.obs.removeObserver(o, topic); start(); }
		} };
		Services.obs.addObserver(o, "browser-delayed-startup-finished");
	}
})();
