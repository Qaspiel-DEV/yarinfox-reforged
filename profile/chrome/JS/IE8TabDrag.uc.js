// ==UserScript==
// @name			IE8 tab dragging
// @description 	Dragging a tab to reorder it shows IE8's own tab-drag cursor (the arrow with a small tab, taken from IE8's ieframe.dll) and keeps the tab strip layout intact. Dragging a tab well away from the strip pulls it out into its own window.
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabDrag) return;
	window.__ie8TabDrag = true;

	// IE8 cursor resource 641 from ieframe.dll (hot spot 2,2)
	const CURSOR = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABdElEQVR4nO2XvUoDQRDHZ4bthXSWVrGQCAqCdha+ULARtNRGtPE1BEsLCzs/CkWDhXkCu4CSQrzkRmZzeznv9Hbhdm8b/2TJZXaY+e3s7hwBAGCIKMq+OSoAM0eDIPMQC4KKP2JAUNnQNgT9ZmwTgv6aaAuC6ibbgCCbQ2gIcnEKCaHqJhGxwiLmoBXAalIsjXAVwGryXFfXtzx4GcJo9N4oYaezAL2VLuxsb+bJWFTaY20z9oPDM765e+Lx+JObSmJILImpF11IXFx+lntWlYfnV1jrdcGnHgdDOL+4zM9AufZotkNA1leXwbfMgpTrwUoDnXpV4ytV0FshQyqSZNvSRGkhsUSr7QNlTcCP8sRsB9BVkIcPZkg8AcxB2F6B/t4JHB/14f7NTxcyrXRjESD5cgBAyu7pVH+8SYOQ4xkQ5wn77cPmOCub47wfzEZj4c/YyvXqpFN/72MsXEeCyFKujltLYQDQ5rC7fxr1v+O/ILS+AYlc2Lyql1NRAAAAAElFTkSuQmCC";
	const THRESHOLD = 5;      // px of movement before a press turns into a drag
	const TEAR_OFF = 40;      // px beyond the tab strip (up or down) that makes the drop open a new window

	let st = null;            // { tab, x, y, active, sheet, torn }

	function tabOf(e) {
		let n = e.target; // a drag can start on the label's text node
		if (n && n.nodeType !== 1) n = n.parentElement;
		const t = n && n.closest && n.closest("tab.tabbrowser-tab");
		return t && t.parentNode && gBrowser.tabContainer.contains(t) ? t : null;
	}

	function setSheet(on) {
		const wu = window.windowUtils;
		const uri = "data:text/css," + encodeURIComponent("*, *::before, *::after { cursor: url(" + CURSOR + ") 2 2, default !important; }");
		try {
			if (on) wu.loadSheetUsingURIString(uri, wu.USER_SHEET);
			else wu.removeSheetUsingURIString(uri, wu.USER_SHEET);
		} catch (e) {}
	}

	function stripRect() { return document.getElementById("TabsToolbar").getBoundingClientRect(); }

	function onDown(e) {
		if (e.button !== 0 || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
		const tab = tabOf(e);
		if (!tab || (e.target.closest && e.target.closest(".tab-close-button"))) return;
		if (tab.multiselected) return; // leave multi-tab drags to Firefox
		st = { tab, x: e.screenX, y: e.screenY, active: false, torn: false };
	}

	function begin() {
		st.active = true;
		document.documentElement.setAttribute("ie8tabdrag", "true");
		setSheet(true);
	}

	function end() {
		if (!st) return;
		if (st.active) {
			setSheet(false);
			document.documentElement.removeAttribute("ie8tabdrag");
		}
		st = null;
	}

	function onMove(e) {
		if (!st) return;
		if (!(e.buttons & 1)) { end(); return; }
		if (!st.active) {
			if (Math.hypot(e.screenX - st.x, e.screenY - st.y) < THRESHOLD) return;
			begin();
		}
		const r = stripRect();
		const tab = st.tab;
		const px = e.clientX, py = e.clientY;
		st.torn = gBrowser.visibleTabs.length > 1 && (py < r.top - TEAR_OFF || py > r.bottom + TEAR_OFF);
		if (py < r.top - 4 || py > r.bottom + 4) return;
		for (const t of gBrowser.visibleTabs) {
			if (t === tab || !!t.pinned !== !!tab.pinned) continue;
			const b = t.getBoundingClientRect();
			if (px >= b.left && px < b.right) {
				gBrowser.moveTabTo(tab, { tabIndex: t._tPos, forceUngrouped: true });
				break;
			}
		}
	}

	function onUp(e) {
		if (!st) return;
		const wasActive = st.active, torn = st.torn, tab = st.tab;
		end();
		if (wasActive) {
			e.preventDefault();
			if (torn && tab.parentNode) gBrowser.replaceTabWithWindow(tab);
		}
	}

	function onDragStart(e) {
		// A plain press-and-drag on one tab is handled here instead of by Firefox's own drag session, which cannot show a custom cursor.
		if (!st || st.tab !== tabOf(e)) return;
		e.preventDefault();
		e.stopImmediatePropagation();
	}

	function onKey(e) { if (st && e.key === "Escape") end(); }

	window.addEventListener("mousedown", onDown, true);
	window.addEventListener("mousemove", onMove, true);
	window.addEventListener("mouseup", onUp, true);
	window.addEventListener("dragstart", onDragStart, true);
	window.addEventListener("keydown", onKey, true);
	window.addEventListener("unload", () => {
		end();
		window.removeEventListener("mousedown", onDown, true);
		window.removeEventListener("mousemove", onMove, true);
		window.removeEventListener("mouseup", onUp, true);
		window.removeEventListener("dragstart", onDragStart, true);
		window.removeEventListener("keydown", onKey, true);
	}, { once: true });
})();
