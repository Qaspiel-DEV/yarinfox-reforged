// ==UserScript==
// @name			IE8 search providers in the dropdowns
// @description 	As in IE8: the search box and address bar dropdowns list every provider, the current one is highlighted, and clicking a provider makes it the current one (and searches with it if there is text)
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8SearchProviders) return;
	window.__ie8SearchProviders = true;

	const ITEM = ".searchbar-engine-one-off-item";

	// Make the one-off strips (search box and address bar share this class) list the current provider too.
	// Done on the shared prototype so nothing has to touch the lazily created address bar view.
	try {
		const { SearchOneOffs } = ChromeUtils.importESModule("moz-src:///browser/components/search/SearchOneOffs.sys.mjs");
		const proto = SearchOneOffs.prototype;
		if (!proto.__ie8Patched) {
			const orig = proto.getEngineInfo;
			proto.getEngineInfo = function(...args) {
				try { this.setAttribute("includecurrentengine", "true"); } catch (e) {}
				return orig.apply(this, args);
			};
			proto.__ie8Patched = true;
			window.addEventListener("unload", () => { proto.getEngineInfo = orig; proto.__ie8Patched = false; }, { once: true });
		}
	} catch (e) { console.error("IE8SearchProviders: cannot patch one-offs", e); }

	function currentId() {
		try { return (PrivateBrowsingUtils.isWindowPrivate(window) ? Services.search.defaultPrivateEngine : Services.search.defaultEngine)?.id; } catch (e) { return null; }
	}

	function markButtons(btns) {
		const id = currentId();
		btns.forEach(btn => {
			if (btn.engine && id && btn.engine.id === id) btn.setAttribute("data-ie8-current", "true");
			else btn.removeAttribute("data-ie8-current");
		});
	}
	const markAll = () => markButtons(document.querySelectorAll(ITEM));

	// Buttons are rebuilt whenever a dropdown opens, so mark them as they appear.
	let pending = false;
	const observer = new MutationObserver(muts => {
		if (pending) return;
		for (const m of muts) {
			for (const n of m.addedNodes) {
				if (n.nodeType === 1 && (n.matches?.(ITEM) || n.querySelector?.(ITEM))) {
					pending = true;
					setTimeout(() => { pending = false; markAll(); }, 0);
					return;
				}
			}
		}
	});
	observer.observe(document.documentElement, { childList: true, subtree: true });
	window.addEventListener("popupshown", markAll, true);

	// Once an engine has been added, its "Add" button must not stay in a dropdown that is still open.
	function dropAddButtons(name) {
		document.querySelectorAll(".searchbar-engine-one-off-add-engine").forEach(b => {
			if (!name || b.getAttribute("engine-name") === name) b.remove();
		});
	}
	const engObserver = { observe(s, topic, data) {
		if (topic !== "browser-search-engine-modified") return;
		if (data === "engine-default" || data === "engine-default-private") markAll();
		if (data === "engine-added") {
			let name = null;
			try { name = s.QueryInterface(Ci.nsISearchEngine).name; } catch (e) {}
			dropAddButtons(name);
			setTimeout(() => dropAddButtons(name), 300);
		}
	} };
	Services.obs.addObserver(engObserver, "browser-search-engine-modified");

	// Clicking a provider makes it the current one. With text it then searches with it (Firefox's own handler);
	// with an empty box it only switches and closes the dropdown.
	function onClick(e) {
		if (e.button !== 0) return;
		const btn = e.target.closest?.(ITEM);
		const engine = btn?.engine;
		if (!engine) return;
		try {
			if (PrivateBrowsingUtils.isWindowPrivate(window)) Services.search.setDefaultPrivate(engine, Ci.nsISearchService.CHANGE_REASON_USER);
			else Services.search.setDefault(engine, Ci.nsISearchService.CHANGE_REASON_USER);
		} catch (err) {}
		const inUrlbar = !!btn.closest("#urlbar");
		let hasText = false;
		try {
			hasText = inUrlbar
				? !!(window.gURLBar.value && window.gURLBar.getAttribute("pageproxystate") !== "valid")
				: !!document.getElementById("searchbar")?.textbox?.value;
		} catch (err) {}
		if (!hasText) {
			e.stopImmediatePropagation();
			e.preventDefault();
			try { inUrlbar ? window.gURLBar.view.close() : document.getElementById("PopupSearchAutoComplete").hidePopup(); } catch (err) {}
		} else if (inUrlbar) {
			// Firefox would turn the address bar into a search-mode chip ("Google" tag). As in the search box,
			// just switch to that provider and search with it.
			e.stopImmediatePropagation();
			e.preventDefault();
			try {
				const text = window.gURLBar.value.trim();
				const sub = engine.getSubmission(text);
				window.gURLBar.view.close();
				openTrustedLinkIn(sub.uri.spec, window.whereToOpenLink(e), { postData: sub.postData });
			} catch (err) { console.error("IE8SearchProviders: address bar search", err); }
		}
		setTimeout(markAll, 0);
	}
	window.addEventListener("click", onClick, true);

	// IE has no menu on the provider icons: block the right-click menu ("Open in New Tab", "Set as Default") in both dropdowns.
	function onContextMenu(e) {
		if (e.target.closest?.(".searchbar-engine-one-off-item")) {
			e.preventDefault();
			e.stopImmediatePropagation();
		}
	}
	window.addEventListener("contextmenu", onContextMenu, true);

	// The address bar's icons said "Google (@google)": show only the provider's name, as the search box does.
	function patchTooltips() {
	try {
		const { UrlbarSearchOneOffs } = ChromeUtils.importESModule("moz-src:///browser/components/urlbar/UrlbarSearchOneOffs.sys.mjs");
		const tp = UrlbarSearchOneOffs.prototype;
		if (!tp.__ie8TipPatched) {
			const origTip = tp.setTooltipForEngineButton;
			tp.setTooltipForEngineButton = function(button) {
				button.removeAttribute("data-l10n-id");
				button.removeAttribute("data-l10n-args");
				button.setAttribute("tooltiptext", button.engine.name);
			};
			tp.__ie8TipPatched = true;
			window.addEventListener("unload", () => { tp.setTooltipForEngineButton = origTip; tp.__ie8TipPatched = false; }, { once: true });
		}
	} catch (e) { console.error("IE8SearchProviders: cannot patch address bar tooltips", e); }
	}

	// The address bar text ("Search with Google or enter address") has to follow the current provider at once.
	// Firefox only does that for its own engines and waits until you type; here every provider counts, immediately.
	async function updateUrlbarPlaceholder() {
		try {
			const eng = PrivateBrowsingUtils.isWindowPrivate(window) ? Services.search.defaultPrivateEngine : Services.search.defaultEngine;
			if (eng && window.gURLBar && !window.gURLBar.searchMode) window.gURLBar._setPlaceholder(eng.name);
		} catch (e) {}
	}
	const placeholderObserver = { observe(s, topic, data) {
		if (topic === "browser-search-engine-modified" && (data === "engine-default" || data === "engine-default-private")) updateUrlbarPlaceholder();
	} };
	Services.obs.addObserver(placeholderObserver, "browser-search-engine-modified");
	function patchPlaceholder() {
		try {
			if (window.gURLBar && !window.gURLBar.__ie8PlaceholderPatched) {
				window.gURLBar._updatePlaceholder = function(name) { if (!this.searchMode && name) this._setPlaceholder(name); };
				window.gURLBar.__ie8PlaceholderPatched = true;
			}
		} catch (e) {}
	}

	// Nothing here may touch the address bar (gURLBar) before the window has finished starting up.
	function afterStartup() {
		patchTooltips();
		patchPlaceholder();
		updateUrlbarPlaceholder();
		setTimeout(updateUrlbarPlaceholder, 2000);
	}
	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) afterStartup();
	else {
		const startObs = { observe(subject, topic) {
			if (subject === window) { Services.obs.removeObserver(startObs, topic); afterStartup(); }
		} };
		Services.obs.addObserver(startObs, "browser-delayed-startup-finished");
	}

	window.addEventListener("unload", () => {
		observer.disconnect();
		Services.obs.removeObserver(engObserver, "browser-search-engine-modified");
		window.removeEventListener("click", onClick, true);
		window.removeEventListener("contextmenu", onContextMenu, true);
		Services.obs.removeObserver(placeholderObserver, "browser-search-engine-modified");
		window.removeEventListener("popupshown", markAll, true);
	}, { once: true });
})();
