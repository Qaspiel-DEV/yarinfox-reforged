// ==UserScript==
// @name			IE8 Suggested Sites address
// @description 	Anything opened on ieonline.microsoft.com (the site IE8's Suggested Sites lived on: https://ieonline.microsoft.com/#ieslice and its other addresses), typed or followed from a link, is replaced by the full Suggested Sites page of the add-on, for the page that was being viewed. The full Suggested Sites page (the Open button of the flyout) is a page of the Suggested Sites add-on, so Firefox would show a moz-extension:// address. IE8 showed https://ieonline.microsoft.com/ with its padlock, so the address bar shows that instead (the same way about:Tabs is shown with capitals). Only the text shown and the padlock are changed; the page itself, Reload, history and everything else keep using the real address.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (window.__ie8SuggestedSitesAddress) return;
	window.__ie8SuggestedSitesAddress = true;

	const ADDON_ID = "suggestedSites@bruni.com";
	const SHOWN = "https://ieonline.microsoft.com/";

	let host = null;
	function addonHost() {
		if (host) return host;
		try { host = WebExtensionPolicy.getByID(ADDON_ID)?.mozExtensionHostname || null; } catch (e) { host = null; }
		return host;
	}

	function isOurPage() {
		try {
			const u = gBrowser.selectedBrowser.currentURI;
			return !!u && u.scheme === "moz-extension" && u.host === addonHost() && u.filePath === "/popup.html";
		} catch (e) { return false; }
	}

	// the padlock of a verified https page
	function lock() {
		const box = document.getElementById("identity-box");
		if (!box) return;
		box.classList.remove("unknownIdentity", "notSecure", "extensionPage");
		box.classList.add("verifiedDomain");
		box.setAttribute("pageproxystate", "valid");
	}

	function fix() {
		try {
			if (!isOurPage()) return;
			if (!gURLBar.focused && gURLBar.value !== SHOWN) {
				gURLBar.value = SHOWN;
				if (gURLBar.inputField.value !== SHOWN) gURLBar.inputField.value = SHOWN;
			}
			lock();
		} catch (e) { /* leave the address as Firefox shows it */ }
	}

	// ieonline.microsoft.com is gone; its Suggested Sites page is rebuilt in the add-on and takes its place.
	const IEONLINE = /^(?:www\.)?ieonline\.microsoft\.com$/i;
	function pageUrlFor(browser) {
		// the page that was being viewed (the new address has not been committed yet): the suggestions are for that page
		const cur = browser.currentURI;
		if (cur && cur.scheme === "moz-extension" && cur.host === addonHost() && cur.filePath === "/popup.html") {
			const keep = new URLSearchParams(cur.query || "");
			return "moz-extension://" + addonHost() + "/popup.html?" + keep.toString();
		}
		let u = "", t = "", i = "";
		if (cur && /^https?$/.test(cur.scheme)) {
			u = cur.spec;
			try { t = browser.contentTitle || ""; } catch (e) {}
			try { i = gBrowser.getTabForBrowser(browser)?.image || ""; } catch (e) {}
			if (!/^(https?|data):/i.test(i)) i = "";
		}
		return "moz-extension://" + addonHost() + "/popup.html?" + new URLSearchParams({ u, t, i }).toString();
	}

	function init() {
		const origSetURI = gURLBar.setURI;
		gURLBar.setURI = function (...args) {
			const r = origSetURI.apply(this, args);
			fix();
			return r;
		};
		gBrowser.addTabsProgressListener({
			onLocationChange() { for (const t of [0, 150, 500, 1200]) setTimeout(fix, t); },
			onSecurityChange() { setTimeout(fix, 0); },
			onStateChange(browser, webProgress, request, flags) {
				if (flags & Ci.nsIWebProgressListener.STATE_STOP) { setTimeout(fix, 0); setTimeout(fix, 300); }
			},
		});
		gURLBar.inputField.addEventListener("blur", () => setTimeout(fix, 0));
		gBrowser.tabContainer.addEventListener("TabSelect", () => setTimeout(fix, 0));

		// Every top-level load of an ieonline.microsoft.com address (typed, or from a link) is stopped before it goes out and the add-on's page opens instead.
		const observer = {
			observe(subject) {
				try {
					const ch = subject.QueryInterface(Ci.nsIHttpChannel);
					if (!IEONLINE.test(ch.URI.host)) return;
					const li = ch.loadInfo;
					if (!li || li.externalContentPolicyType !== Ci.nsIContentPolicy.TYPE_DOCUMENT) return;
					const browser = li.browsingContext && li.browsingContext.top && li.browsingContext.top.embedderElement;
					if (!browser || browser.ownerGlobal !== window || !addonHost()) return;
					let to;
					try { to = pageUrlFor(browser); } catch (e) { to = "moz-extension://" + addonHost() + "/popup.html?u=&t=&i="; }
					ch.cancel(0x804B0002);   // NS_BINDING_ABORTED
					// after the aborted load has finished unwinding, or it takes the new load down with it
					setTimeout(() => browser.fixupAndLoadURIString(to, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }), 0);
				} catch (e) { /* not an http channel, or not ours */ }
			},
		};
		Services.obs.addObserver(observer, "http-on-modify-request");
		window.addEventListener("unload", () => { try { Services.obs.removeObserver(observer, "http-on-modify-request"); } catch (e) {} }, { once: true });
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
