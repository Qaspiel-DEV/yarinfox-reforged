// ==UserScript==
// @name			IE8 error pages
// @description 	Loads the content script that shows IE8's own error pages (ie8err/errpage.js) and runs the Windows network diagnostics for the "Diagnose Connection Problems" button.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8ErrPages) return;
	window.__ie8ErrPages = true;
	const SCRIPT = "chrome://userchrome/content/ie8err/errpage.js";
	const SHEET = "chrome://userchrome/content/ie8err/pages.css";

	// the pages' CSP blocks style elements and chrome:// images inside the page, so IE8's style sheet is a user sheet (it only applies to the error pages)
	try {
		const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
		const uri = Services.io.newURI(SHEET);
		if (!sss.sheetRegistered(uri, sss.USER_SHEET)) sss.loadAndRegisterSheet(uri, sss.USER_SHEET);
	} catch (e) { console.error("IE8 error pages: style sheet", e); }

	function retry(browser) {
		try { browser.messageManager.sendAsyncMessage("ie8err:retry"); } catch (e) { browser.reload(); }
	}

	// IE8's button runs the Windows network troubleshooter and then refreshes the page when the computer is online
	function diagnose(browser) {
		try {
			const root = Services.env.get("SystemRoot") || "C:\\Windows";
			const exe = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
			exe.initWithPath(root + "\\System32\\msdt.exe");
			if (!exe.exists()) { retry(browser); return; }
			const p = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
			p.init(exe);
			const args = ["-skip", "TRUE", "-path", root + "\\diagnostics\\system\\networking", "-ep", "NetworkDiagnosticsWeb"];
			p.runAsync(args, args.length, {
				observe(subject, topic) {
					if (topic === "process-finished" && window.navigator.onLine) retry(browser);
				},
			});
		} catch (e) {
			console.error("IE8 error pages: diagnostics not started", e);
			retry(browser);
		}
	}

	window.messageManager.addMessageListener("ie8err:diagnose", msg => diagnose(msg.target));
	window.messageManager.addMessageListener("ie8err:open", msg => {
		try { openTrustedLinkIn(msg.data.url, "tab"); } catch (e) { console.error(e); }
	});
	// The scripts are cached compiled under their address, so an edited script would not be seen: the address carries the files' modified time.
	function version() {
		let v = 0;
		try {
			const reg = Cc["@mozilla.org/chrome/chrome-registry;1"].getService(Ci.nsIChromeRegistry);
			for (const name of ["errpage.js", "pages.js"]) {
				const u = reg.convertChromeURL(Services.io.newURI("chrome://userchrome/content/ie8err/" + name));
				v = Math.max(v, u.QueryInterface(Ci.nsIFileURL).file.lastModifiedTime);
			}
		} catch (e) { /* no version: the plain address is used */ }
		return v;
	}
	const v = version();
	window.messageManager.loadFrameScript("data:application/javascript," + encodeURIComponent(
		"var __IE8ERR_VER = " + JSON.stringify(String(v)) + ";" +
		"Services.scriptloader.loadSubScript(" + JSON.stringify(SCRIPT + (v ? "?v=" + v : "")) + ");"), true);
})();
