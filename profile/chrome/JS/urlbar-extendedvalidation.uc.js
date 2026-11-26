// ==UserScript==
// @name			IE8 green address bar (Extended Validation)
// @description 	Sites with an Extended Validation certificate get IE8's green address bar: the lock button shows the owner "Apple Inc. [US]" and, every 10 seconds, "Identified by <certificate authority>". Firefox 140 has no EV indicator of its own, so this reads the certificate directly. The look is in userChrome.css (attribute ie8-ev on #urlbar-container and #urlbar).
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8ev) return;
	window.__ie8ev = true;

	const LABEL_ID = "custom-text-label-ev";
	// IE8 alternates the owner ("Apple Inc. [US]") and "Identified by <issuer>" every 10 seconds while its window is active,
	// starting with the owner whenever a page with an EV certificate loads.
	const SWAP_MS = 10000;
	let label = null, info = null, timer = 0, showIssuer = false;

	function evInfo() {
		try {
			const h = window.gIdentityHandler;
			if (!h || !h._isEV || !h._secInfo) return null;
			const d = h.getIdentityData();
			let issuer = "";
			try {
				const chain = h._secInfo.succeededCertChain;
				if (chain && chain.length) issuer = chain[chain.length - 1].commonName || chain[chain.length - 1].organization || "";
			} catch (e) { }
			if (!issuer) issuer = d.caOrg || "";
			const org = d.subjectOrg || "";
			if (!org) return null;
			return { text: d.country ? org + " [" + d.country + "]" : org, issuer };
		} catch (e) { return null; }
	}

	function paintLabel() {
		if (!label) return;
		if (info) label.textContent = showIssuer && info.issuer ? "Identified by " + info.issuer : info.text;
	}

	function apply() {
		const urlbar = document.getElementById("urlbar"), cont = document.getElementById("urlbar-container");
		const idBox = document.getElementById("identity-box");
		const next = evInfo();
		const was = !!info;
		info = next;
		for (const el of [urlbar, cont, idBox]) {
			if (!el) continue;
			if (info) el.setAttribute("ie8-ev", "true"); else el.removeAttribute("ie8-ev");
		}
		const native = document.getElementById("identity-icon-label");
		if (info) {
			if (!was) { showIssuer = false; schedule(); }
			paintLabel();
			if (label) label.style.display = "block";
			if (native) { native.style.display = "none"; native.style.visibility = "hidden"; }
		} else {
			if (label) { label.textContent = ""; label.style.display = "none"; }
			if (native && !idBox?.classList.contains("certErrorPage")) { native.style.display = ""; native.style.visibility = ""; }
			clearTimeout(timer); timer = 0; showIssuer = false;
		}
	}

	function schedule() {
		clearTimeout(timer);
		timer = setTimeout(() => {
			timer = 0;
			if (!info) return;
			if (info.issuer && document.hasFocus()) { showIssuer = !showIssuer; paintLabel(); }
			schedule();
		}, SWAP_MS);
	}

	function init() {
		const iconBox = document.getElementById("identity-icon-box");
		const idBox = document.getElementById("identity-box");
		if (!iconBox || !idBox) return;
		label = document.createXULElement("label");
		label.id = LABEL_ID;
		label.setAttribute("flex", "1");
		label.setAttribute("crop", "end");
		label.style.display = "none";
		iconBox.appendChild(label);

		const listener = {
			onSecurityChange(browser) { if (browser === gBrowser.selectedBrowser) setTimeout(apply, 0); },
			onLocationChange(browser) { if (browser === gBrowser.selectedBrowser) setTimeout(apply, 0); },
			QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
		};
		gBrowser.addTabsProgressListener(listener);
		window.addEventListener("TabSelect", () => setTimeout(apply, 0));
		new MutationObserver(() => apply()).observe(idBox, { attributes: true, attributeFilter: ["class"] });
		apply();
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
