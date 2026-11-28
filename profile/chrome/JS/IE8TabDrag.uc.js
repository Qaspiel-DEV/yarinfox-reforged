// ==UserScript==
// @name			IE8 tab dragging
// @description 	Dragging a tab to reorder it shows IE8's own tab-drag cursor (taken from IE8's ieframe.dll) and keeps the tab strip layout intact. Dragging a tab well away from the strip pulls it out into its own window.
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabDrag) return;
	window.__ie8TabDrag = true;

	// IE8's tab-drag cursor, resource 643 of IE8's ieframe.dll (the Aero arrow with the small tab; 641 is the classic-scheme one), hot spot 2,2
	const CURSOR = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACTElEQVR4nO2U32vTUBTHT3LTTKkwbLeHBV/8gU7XzoLgmD7IVhTBf8C/wL9AHwQFX/RJHGOPexj7E8YefBibQ2FbUcZYdWuZQww1LT4MCi2WJDdH7k1SYunasiSND/vC5Yabc8/3k5NzLxBZKRNZmYCIJDrzm8ggiKyUf2kVJLKyGgkEkZUyImJkEMQBiAyCeAAigSAtAH2HIG0AKKWoqqX+QJAWAGZuGAY2Gg38fvgjfAjiAfCa1+t1rFaruLdXCBVCdB8sy+KDUsqHaZp8HhpKwJfc++mwLiuxkzmb2Ugmz8PGpyUOETSA5AK45qWSBsPDSW48ciGzFrRhWwDqMb+RvldfXJiNT0/dZa8QAGapri2vfNjE3a9FODqqsrUTK5EYhPHUNbg/NSnwBdaErOGKxQPWbDX2n4ms5FVVxVzuM1vLv3w9hxtbO1irNdCvWA6Wi+VsVsD9cgDIUl3LEVn5ub2dT42NXYXLVy6lkoPnYHLiZhAVh3h8gOcaOHsGTGMGwTli/MvdIKcK+4VCAdfXP2LmVhbD0PNXMyhRXcu2UjpVOKxUfo+yExCLxZrvrKDOvSOpQ+yT7IPHq+nx9OjC/FswIRhZHmPWBMcCUF3TAOD6w0fPMJNJwR8AsNvWv5rG2LkCTrB96oKqQGtuqVuQoSMv27eyTe63Cm6O2yN2bqnbBkG0N1Hq07kdiNjDL3CD0df91z4nU/cKCHbRLXeHXxDh39xSL3tYD1jUv7eXwTrmXui7pF4D71wMB0DoFvD0xbuA2+9U/5n+AgmFGB4lBT+cAAAAAElFTkSuQmCC";
	const HOT = "2 2";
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
		const uri = "data:text/css," + encodeURIComponent("*, *::before, *::after { cursor: url(" + CURSOR + ") " + HOT + ", default !important; }");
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
