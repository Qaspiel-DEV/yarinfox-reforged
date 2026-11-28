// ==UserScript==
// @name			IE8 "Website Identification" report
// @description 	Clicking the lock of a secure site opens IE8's Website Identification report (who identified the site, owner details, "This connection to the server is encrypted.", Should I trust this site?, View certificates) instead of Firefox's site-information panel. Other states (HTTP, certificate errors, mixed content) still use Firefox's panel.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8siteid) return;
	window.__ie8siteid = true;

	const HTML = "http://www.w3.org/1999/xhtml";
	// a press on the lock while its report is down closes it (the panel does not close itself on a press of its own anchor)
	if (!window.__ie8lockToggle) window.__ie8lockToggle = () => { let was = false; for (const id of ["ie8-siteid", "ie8-warn"]) { const q = document.getElementById(id); if (q && (q.state === "open" || q.state === "showing")) { q.hidePopup(); was = true; } } return was || Date.now() - (window.__ie8lockHide || 0) < 350; };
	const IMG = "chrome://userchrome/content/images/";
	const HELP = "https://support.mozilla.org/kb/how-do-i-tell-if-my-connection-is-secure-firefox";
	// geometry measured on IE8's own report: 280px wide, 1px border; tops are relative to the outer edge of the box
	const G = { w: 280, title: 21, ca: 65, has: 80, ownerTop: 105, ownerStep: 15, afterOwner: 10, linkGap: 25, footGap: 57, footH: 36, shadow: 5 };

	const css = `
#ie8-siteid { appearance: none !important; -moz-window-shadow: none !important; background: transparent !important; border: 0 !important; margin: 0 !important; padding: 0 !important; --panel-background: transparent; --panel-border-color: transparent; --panel-shadow: none; --panel-padding: 0; --panel-border-radius: 0; }
#ie8-siteid .wrap { position: relative; width: ${G.w + G.shadow}px; font: 12px "Segoe UI", Tahoma, sans-serif; color: #3b3b3b; cursor: default; -moz-user-select: none; user-select: none; }
#ie8-siteid .box { position: relative; box-sizing: border-box; width: ${G.w}px; border: 1px solid #646464; background: #fff; overflow: hidden; }
#ie8-siteid .box.ev { background: linear-gradient(to bottom, #e4fedf 0, #fefefe 214px, #fefefe 100%); }
#ie8-siteid .box > * { position: absolute; margin: 0; white-space: nowrap; }
#ie8-siteid .chk { left: 18px; top: 14px; width: 35px; height: 35px; }
#ie8-siteid .title { left: 56.5px; font-size: 15.33px; line-height: 20px; margin-top: -2px; color: #4565a2; font-weight: normal; }
#ie8-siteid .t { left: 20px; line-height: 15px; }
#ie8-siteid .grey { color: #929292; }
#ie8-siteid .x { left: 259px; top: 6px; width: 14px; height: 13px; cursor: pointer; }
#ie8-siteid .link { color: #00008b; cursor: pointer; }
#ie8-siteid .link:hover { text-decoration: underline; }
#ie8-siteid .foot { left: 0; right: 0; bottom: 0; background: #f0f0f0; border-top: 1px solid #e3e3e3; text-align: center; }
#ie8-siteid .foot::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: #f9f9f9; }
#ie8-siteid .foot .link { position: absolute; left: 0; right: 0; line-height: 15px; }
#ie8-siteid .sh { position: absolute; background-repeat: no-repeat; pointer-events: none; }
#ie8-siteid .sh-r { background-image: url(${IMG}ie8-siteid-sh-r.png); background-size: 5px 100%; width: ${G.shadow}px; left: ${G.w}px; top: 10px; }
#ie8-siteid .sh-b { background-image: url(${IMG}ie8-siteid-sh-b.png); background-size: 100% 5px; height: ${G.shadow}px; left: 10px; width: ${G.w - 10}px; }
#ie8-siteid .sh-c { background-image: url(${IMG}ie8-siteid-sh-c.png); width: 5px; height: 5px; left: ${G.w}px; }
#ie8-siteid .sh-bl { background-image: url(${IMG}ie8-siteid-sh-bl.png); width: 5px; height: 5px; left: 5px; }
`;

	let panel, els = {};

	function mk(tag, cls, parent, text) {
		const e = document.createElementNS(HTML, tag);
		if (cls) e.className = cls;
		if (text != null) e.textContent = text;
		if (parent) parent.appendChild(e);
		return e;
	}

	function build() {
		const st = document.createElementNS(HTML, "style");
		st.id = "ie8-siteid-css"; st.textContent = css;
		document.documentElement.appendChild(st);
		panel = document.createXULElement("panel");
		panel.id = "ie8-siteid";
		panel.setAttribute("noautofocus", "true");
		panel.setAttribute("consumeoutsideclicks", "never");
		const wrap = mk("div", "wrap", panel);
		const box = els.box = mk("div", "box", wrap);
		const xb = mk("img", "x", box); xb.src = IMG + "ie8-warn-x.png"; xb.alt = ""; xb.addEventListener("click", () => panel.hidePopup());
		const chk = els.chk = mk("img", "chk", box); chk.src = IMG + "ie8-siteid-check.png"; chk.alt = "";
		els.title = mk("div", "title", box, "Website Identification");
		els.ca = mk("div", "t", box); els.has = mk("div", "t grey", box, "has identified this site as:");
		els.owner = [mk("div", "t", box), mk("div", "t", box), mk("div", "t", box)];
		els.enc = mk("div", "t", box, "This connection to the server is encrypted.");
		els.trust = mk("div", "t link", box, "Should I trust this site?");
		els.foot = mk("div", "foot", box); els.cert = mk("div", "link", els.foot, "View certificates");
		els.sh = ["sh-r", "sh-b", "sh-c", "sh-bl"].map(c => mk("div", "sh " + c, wrap));
		els.trust.addEventListener("click", () => { panel.hidePopup(); openTrustedLinkIn(HELP, "tab"); });
		els.cert.addEventListener("click", () => { panel.hidePopup(); showCerts(); });
		panel.addEventListener("popuphiding", e => { if (e.target === panel) window.__ie8lockHide = Date.now(); });
		panel.addEventListener("popuphidden", e => { if (e.target === panel) document.getElementById("identity-icon-box")?.removeAttribute("open"); });
		document.getElementById("mainPopupSet").appendChild(panel);
	}

	function secInfo() { try { return gIdentityHandler._secInfo; } catch (e) { return null; } }

	function showCerts() {
		try {
			const si = secInfo();
			const chain = si.succeededCertChain || si.failedCertChain || [si.serverCert];
			const q = Array.from(chain).map(c => "cert=" + encodeURIComponent(c.getBase64DERString())).join("&");
			openTrustedLinkIn("about:certificate?" + q, "tab");
		} catch (e) { console.error("IE8 report certificates", e); }
	}

	function isSecure() {
		const b = document.getElementById("identity-box");
		if (!b) return false;
		const c = b.classList;
		if (c.contains("notSecure") || c.contains("certErrorPage") || c.contains("certUserOverridden") || c.contains("mixedActiveContent") || c.contains("mixedDisplayContent") || c.contains("unknownIdentity") || c.contains("httpsOnlyErrorPage") || c.contains("weakCipher")) return false;
		return c.contains("verifiedDomain") && !!secInfo();
	}

	function fill() {
		const si = secInfo(), h = window.gIdentityHandler, ev = !!h._isEV;
		// IE8: only an Extended Validation site gets the green report with the tick; an ordinary verified site gets a white one with a question mark
		els.box.classList.toggle("ev", ev);
		els.chk.src = IMG + (ev ? "ie8-siteid-check.png" : "ie8-siteid-q.png");
		let ca = "";
		try { const ch = si.succeededCertChain; if (ch && ch.length) ca = ch[ch.length - 1].commonName || ch[ch.length - 1].organization || ""; } catch (e) { }
		if (!ca) ca = h.getIdentityData().caOrg || "";
		const d = h.getIdentityData();
		els.ca.textContent = ca;
		const lines = [];
		if (ev && d.subjectOrg) {
			lines.push(d.subjectOrg);
			const loc = [d.city, d.state].filter(Boolean).join(", ");
			if (loc) lines.push(loc);
			if (d.country) lines.push(d.country);
		} else {
			lines.push(h.getHostForDisplay ? h.getHostForDisplay() : gBrowser.currentURI.host);
		}
		els.owner.forEach((e, i) => { e.textContent = lines[i] || ""; e.style.display = lines[i] ? "" : "none"; });
		const n = lines.length;
		els.owner.forEach((e, i) => { e.style.top = Math.round(G.ownerTop + G.ownerStep * i) + "px"; });
		const enc = Math.round(160 - G.ownerStep * (3 - n));      // EV (3 owner lines) -> 160
		els.title.style.top = G.title + "px"; els.ca.style.top = G.ca + "px"; els.has.style.top = G.has + "px";
		els.enc.style.top = enc + "px";
		els.trust.style.top = (enc + G.linkGap) + "px";
		const sepTop = enc + G.footGap;               // top border of the footer
		const total = sepTop + G.footH;               // outer height incl. borders
		els.box.style.height = total + "px";
		els.foot.style.height = (total - sepTop - 1) + "px";
		els.cert.style.top = "9px"; els.cert.style.marginLeft = "-2px";
		els.sh[0].style.height = (total - 10) + "px";
		els.sh[1].style.top = total + "px"; els.sh[2].style.top = total + "px"; els.sh[3].style.top = total + "px";
		panel.querySelector(".wrap").style.height = (total + G.shadow) + "px";
	}

	function open(event) {
		if (!panel) build();
		fill();
		const box = document.getElementById("identity-icon-box");
		box.setAttribute("open", "true");
		// with an owner label (EV) the lock button is as wide as the label; otherwise it is just the lock, whose button edge is ~4px past the icon
		const ev = !!window.gIdentityHandler._isEV;
		const anchor = ev ? box : (document.getElementById("identity-icon") || box);
		panel.openPopup(anchor, "after_end", ev ? 8 : 12, -3);
	}

	function init() {
		const h = window.gIdentityHandler;
		if (!h || h.__ie8sid) return;
		h.__ie8sid = true;
		const orig = h._openPopup.bind(h);
		h._openPopup = function (event) {
			if (window.__ie8lockToggle && window.__ie8lockToggle()) return;
			if (isSecure()) return open(event);
			return orig(event);
		};
	}
	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
	window.__ie8sidOpen = open;
})();
