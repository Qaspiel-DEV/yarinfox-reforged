// ==UserScript==
// @name			IE8 InPrivate indicator popup
// @description 	In an InPrivate window the blue "InPrivate" indicator in the address bar opens IE8's "InPrivate Browsing is On" popup (layout measured on the IE8 shell). The indicator itself has no hover or pressed look in IE8.
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8InPrivate) return;
	window.__ie8InPrivate = true;
	if (!PrivateBrowsingUtils.isWindowPrivate(window)) return;

	const HTML = "http://www.w3.org/1999/xhtml";
	const h = (tag, cls, text) => {
		const e = document.createElementNS(HTML, tag);
		if (cls) e.className = cls;
		if (text) e.textContent = text;
		return e;
	};

	let popup = null;
	function ensurePopup() {
		if (popup) return popup;
		popup = document.createXULElement("menupopup");   // a menu popup gets the native Windows drop shadow, as IE8's popup has
		popup.id = "ie8inprivate-popup";
		const box = h("div", "ie8ip-box");
		box.append(
			h("div", "ie8ip-icon"),
			h("div", "ie8ip-title", "InPrivate Browsing is On"),
			h("div", "ie8ip-text", "InPrivate Browsing helps prevent Internet Explorer from storing data about your browsing session. This includes cookies, temporary Internet files, history, and other data. Toolbars and extensions are disabled by default."),
			h("div", "ie8ip-footer"),
			h("div", "ie8ip-link", "Learn more about InPrivate"),
			h("div", "ie8ip-close"),
		);
		box.querySelector(".ie8ip-close").addEventListener("click", () => popup.hidePopup());
		box.querySelector(".ie8ip-link").addEventListener("click", () => {
			popup.hidePopup();
			try { openTrustedLinkIn("https://support.mozilla.org/kb/private-browsing-use-firefox-without-history", "tab")   /* IE8 opened a Windows 7 Help and Support topic; Mozilla's own page on private browsing is the equivalent here */; } catch (e) { console.error("IE8 InPrivate", e); }
		});
		popup.appendChild(box);
		document.getElementById("mainPopupSet").appendChild(popup);
		return popup;
	}

	let lastHidden = 0;
	function toggle(ind) {
		const p = ensurePopup();
		if (p.state === "open" || p.state === "showing") { p.hidePopup(); return; }
		if (Date.now() - lastHidden < 300) return;   // the click that closed it must not reopen it
		p.openPopup(ind, "after_start", 1, -1);   // the window carries a 1px border strip of its own, so the visible border is 1px right of and 1px below this point
	}

	function install() {
		const cont = document.querySelector("#urlbar .urlbar-input-container");
		if (!cont || cont.querySelector(".ie8-inprivate-indicator")) return !!cont;
		const ind = h("div", "ie8-inprivate-indicator");
		ind.id = "ie8-inprivate-indicator";
		ind.addEventListener("mousedown", e => {
			e.preventDefault(); e.stopPropagation();
			if (e.button !== 0) return;
			ind.setAttribute("pressed", "true");   // :active is not set when the press is cancelled, so the pressed look is its own attribute
			const up = () => { ind.removeAttribute("pressed"); window.removeEventListener("mouseup", up, true); window.removeEventListener("blur", up, true); };
			window.addEventListener("mouseup", up, true);
			window.addEventListener("blur", up, true);
		});
		ind.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); toggle(ind); });
		cont.insertBefore(ind, cont.firstChild);
		document.addEventListener("popuphidden", e => { if (e.target && e.target.id === "ie8inprivate-popup") lastHidden = Date.now(); }, true);
		return true;
	}

	if (!install()) {
		let n = 0;
		const t = setInterval(() => { if (install() || ++n > 40) clearInterval(t); }, 250);
	}
})();
