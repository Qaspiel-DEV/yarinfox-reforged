// ==UserScript==
// @name			IE8 Autoscroll Cursors
// @description 	While middle-click scrolling, shows IE8's own direction cursors (captured from IE8), chosen the way IE8 chooses them.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	// IE8 switches from the centre cursor to a direction cursor once the pointer is 14px or more from where you clicked.
	const THRESHOLD = 14;
	const NAMES = ["center", "center_ns", "center_ew", "n", "s", "e", "w", "ne", "nw", "se", "sw"];
	// chrome/IE8Autoscroll holds one style sheet per cursor (cur_<name>.css, with IE8's cursor image inside)
	const dir = PathUtils.join(PathUtils.profileDir, "chrome", "IE8Autoscroll");

	// By default Nocturne turns image cursors off while any popup is open, and the autoscroll marker is a popup.
	try {
		Services.prefs.setBoolPref("layout.cursor.disable-for-popups", false);
	} catch (e) {
		console.error("IE8 autoscroll cursor pref", e);
	}

	const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
	let panel = null, startX = 0, startY = 0, currentName = null, currentSheet = null;

	function clearCursor() {
		if (currentSheet) {
			try { sss.unregisterSheet(currentSheet, sss.USER_SHEET); } catch (e) { /* already gone */ }
		}
		currentSheet = null;
		currentName = null;
	}

	function setCursor(name) {
		if (name === currentName || !NAMES.includes(name)) return;
		clearCursor();
		currentSheet = Services.io.newURI(PathUtils.toFileURI(PathUtils.join(dir, "cur_" + name + ".css")));
		sss.loadAndRegisterSheet(currentSheet, sss.USER_SHEET);
		currentName = name;
	}

	function pick(dx, dy) {
		const mode = panel ? panel.getAttribute("scrolldir") : "NSEW";
		let h = dx >= THRESHOLD ? "e" : dx <= -THRESHOLD ? "w" : "";
		let v = dy >= THRESHOLD ? "s" : dy <= -THRESHOLD ? "n" : "";
		if (mode === "NS") h = "";
		if (mode === "EW") v = "";
		const key = v + h;
		if (key) return key;
		return mode === "NS" ? "center_ns" : mode === "EW" ? "center_ew" : "center";
	}

	function onMove(event) {
		setCursor(pick(event.screenX - startX, event.screenY - startY));
	}

	window.addEventListener("popupshown", event => {
		if (!event.target || event.target.id !== "autoscroller") return;
		panel = event.target;
		try {
			const rect = panel.getOuterScreenRect();
			const scale = window.devicePixelRatio / window.desktopToDeviceScale;
			startX = (rect.x + rect.width / 2) / scale;
			startY = (rect.y + rect.height / 2) / scale;
		} catch (e) {
			console.error("IE8 autoscroll origin", e);
		}
		window.addEventListener("mousemove", onMove, true);
		setCursor(pick(0, 0));
	}, true);

	window.addEventListener("popuphidden", event => {
		if (!event.target || event.target.id !== "autoscroller") return;
		window.removeEventListener("mousemove", onMove, true);
		clearCursor();
		panel = null;
	}, true);
})();
