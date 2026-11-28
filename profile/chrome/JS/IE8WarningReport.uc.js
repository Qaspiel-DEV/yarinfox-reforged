// ==UserScript==
// @name			IE8 security warning report
// @description 	Clicking the red tag in the address bar (Certificate Error, Unsafe Website, Insecure Connection, Mixed Content, Security Exception) opens a report box in IE8's style, with the same frame and shadow as the Website Identification report, instead of Firefox's page-info panel.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8warn) return;
	window.__ie8warn = true;

	const HTML = "http://www.w3.org/1999/xhtml";
	const IMG = "chrome://userchrome/content/images/";
	const W = 280, SH = 5;
	const TRUST = "https://support.mozilla.org/kb/how-do-i-tell-if-my-connection-is-secure-firefox";
	const CERTHELP = "https://support.mozilla.org/kb/error-codes-secure-websites";

	// one entry per state of the address bar's tag; "certs" adds the View certificates footer
	const KINDS = {
		certErrorPage: {
			title: "Certificate Error", certs: true,
			text: ["The security certificate presented by this website was not issued by a trusted certificate authority.",
				"Security certificate problems may indicate an attempt to fool you or intercept any data you send to the server.",
				"We recommend that you close this webpage."],
			link: ["About certificate errors", CERTHELP],
		},
		unknownIdentity: {
			title: "Unsafe Website", certs: true,
			text: ["Windows Internet Explorer could not verify who owns this website.",
				"Information you send to it might be seen or changed by someone else."],
			link: ["Should I trust this site?", TRUST],
		},
		notSecure: {
			title: "Insecure Connection", certs: false,
			text: ["This webpage is not encrypted.",
				"Information you send or receive, such as passwords or card numbers, can be seen by other people on the network."],
			link: ["Should I trust this site?", TRUST],
		},
		mixedDisplayContent: {
			title: "Mixed Content", certs: true,
			text: ["Some content on this webpage is not encrypted.",
				"Information in the unencrypted parts, such as pictures, can be seen or changed by other people."],
			link: ["Should I trust this site?", TRUST],
		},
		mixedActiveContent: {
			title: "Mixed Content", certs: true,
			text: ["Parts of this webpage that can change its behavior are not encrypted.",
				"Other people on the network could change what the page does."],
			link: ["Should I trust this site?", TRUST],
		},
		certUserOverridden: {
			title: "Security Exception", certs: true,
			text: ["You chose to open this website although there is a problem with its security certificate.",
				"Information you send to it might be seen or changed by someone else."],
			link: ["About certificate errors", CERTHELP],
		},
	};
	// when several apply, the most serious comes first
	const ORDER = ["certErrorPage", "unknownIdentity", "certUserOverridden", "mixedActiveContent", "mixedDisplayContent", "notSecure"];

	const css = `
#ie8-warn { appearance: none !important; -moz-window-shadow: none !important; background: transparent !important; border: 0 !important; margin: 0 !important; padding: 0 !important; --panel-background: transparent; --panel-border-color: transparent; --panel-shadow: none; --panel-shadow-margin: 0px; --panel-padding: 0px; --panel-border-radius: 0px; }
#ie8-warn .wrap { position: relative; width: ${W + SH}px; padding-bottom: ${SH}px; font: 12px "Segoe UI", Tahoma, sans-serif; color: #3b3b3b; cursor: default; -moz-user-select: none; user-select: none; }
#ie8-warn .box { position: relative; box-sizing: border-box; width: ${W}px; border: 1px solid #646464; background: linear-gradient(to bottom, #fee3e1 0, #fefefe 214px, #fefefe 100%); overflow: hidden; padding: 14px 20px 0 20px; }
#ie8-warn .shield { position: absolute; left: 20px; top: 14px; width: 28px; height: 33px; }
#ie8-warn .title { margin: 0 0 14px 38px; min-height: 28px; font-size: 15.33px; line-height: 20px; padding-top: 4px; color: #4565a2; font-weight: normal; }
#ie8-warn p { margin: 0 0 10px 0; line-height: 15px; white-space: normal; }
#ie8-warn .x { position: absolute; left: 259px; top: 6px; width: 14px; height: 13px; cursor: pointer; }
#ie8-warn .link { color: #00008b; cursor: pointer; display: inline-block; margin-bottom: 14px; }
#ie8-warn .link:hover { text-decoration: underline; }
#ie8-warn .foot { margin: 0 -20px; background: #f0f0f0; border-top: 1px solid #e3e3e3; text-align: center; height: 35px; line-height: 35px; position: relative; }
#ie8-warn .foot::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 1px; background: #f9f9f9; }
#ie8-warn .foot .link { margin: 0; }
#ie8-warn .sh { position: absolute; background-repeat: no-repeat; pointer-events: none; }
#ie8-warn .sh-r { background-image: url(${IMG}ie8-siteid-sh-r.png); background-size: ${SH}px 100%; width: ${SH}px; left: ${W}px; top: 10px; bottom: ${SH}px; }
#ie8-warn .sh-b { background-image: url(${IMG}ie8-siteid-sh-b.png); background-size: 100% ${SH}px; height: ${SH}px; left: 10px; width: ${W - 10}px; bottom: 0; }
#ie8-warn .sh-c { background-image: url(${IMG}ie8-siteid-sh-c.png); width: 5px; height: 5px; left: ${W}px; bottom: 0; }
#ie8-warn .sh-bl { background-image: url(${IMG}ie8-siteid-sh-bl.png); width: 5px; height: 5px; left: 5px; bottom: 0; }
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
		st.id = "ie8-warn-css"; st.textContent = css;
		document.documentElement.appendChild(st);
		panel = document.createXULElement("panel");
		panel.id = "ie8-warn";
		panel.setAttribute("noautofocus", "true");
		panel.setAttribute("consumeoutsideclicks", "never");
		const wrap = mk("div", "wrap", panel);
		els.box = mk("div", "box", wrap);
		const xb = mk("img", "x", els.box); xb.src = IMG + "ie8-siteid-x.png"; xb.alt = ""; xb.addEventListener("click", () => panel.hidePopup());
		const sh = mk("img", "shield", els.box); sh.src = IMG + "cert-error.svg"; sh.alt = "";
		els.title = mk("div", "title", els.box);
		els.body = mk("div", "body", els.box);
		els.link = mk("span", "link", els.box);
		els.foot = mk("div", "foot", els.box);
		els.cert = mk("span", "link", els.foot, "View certificates");
		["sh-r", "sh-b", "sh-c", "sh-bl"].forEach(c => mk("div", "sh " + c, wrap));
		els.link.addEventListener("click", () => { panel.hidePopup(); openTrustedLinkIn(els.url, "tab"); });
		els.cert.addEventListener("click", () => { panel.hidePopup(); showCerts(); });
		panel.addEventListener("popuphidden", e => { if (e.target === panel) document.getElementById("identity-icon-box")?.removeAttribute("open"); });
		document.getElementById("mainPopupSet").appendChild(panel);
	}

	function showCerts() {
		try {
			const si = gIdentityHandler._secInfo;
			const chain = si.succeededCertChain || si.failedCertChain || [si.serverCert];
			const q = Array.from(chain).map(c => "cert=" + encodeURIComponent(c.getBase64DERString())).join("&");
			openTrustedLinkIn("about:certificate?" + q, "tab");
		} catch (e) { console.error("IE8 warning report certificates", e); }
	}

	function kindNow() {
		const b = document.getElementById("identity-box");
		if (!b) return null;
		for (const k of ORDER) if (b.classList.contains(k)) return k;
		return null;
	}

	function open() {
		const k = KINDS[kindNow()];
		if (!k) return false;
		if (!panel) build();
		els.title.textContent = k.title;
		els.body.textContent = "";
		for (const t of k.text) mk("p", "", els.body, t);
		els.link.textContent = k.link[0]; els.url = k.link[1];
		let certs = k.certs;
		try { if (!gIdentityHandler._secInfo) certs = false; } catch (e) { certs = false; }
		els.foot.style.display = certs ? "" : "none";
		els.link.style.marginBottom = certs ? "14px" : "16px";
		const box = document.getElementById("identity-icon-box");
		box.setAttribute("open", "true");
		panel.openPopup(box, "after_end", 8, -3);
		return true;
	}

	function init() {
		const h = window.gIdentityHandler;
		if (!h || h.__ie8warn) return;
		h.__ie8warn = true;
		const orig = h._openPopup.bind(h);
		h._openPopup = function (event) {
			if (open()) return;
			return orig(event);
		};
	}
	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
