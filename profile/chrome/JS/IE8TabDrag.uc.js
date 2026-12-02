// ==UserScript==
// @name			IE8 tab dragging
// @description 	Dragging a tab to reorder it shows IE8's own tab-drag cursor (taken from IE8's ieframe.dll) and keeps the tab strip layout intact. Dragging a tab well away from the strip pulls it out into its own window.
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabDrag) return;
	window.__ie8TabDrag = true;

	// IE8's tab-drag cursor: cursor group 643 of IE8's ieframe.dll (the Aero arrow with the small tab; 641 is the classic-scheme one), the original bytes as a .cur file, hot spot 2,2
	const CURSOR = "data:image/x-icon;base64,AAACAAEAIABAAAIAAgCoEAAAFgAAACgAAAAgAAAAQAAAAAEAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAI58dP+OfHT/jnx0/458dP+OfHT/jnx0/458dP+OfHT/jnx0/458dP+OfHT/jnx0/458dP+OfHT/jnx0/458dP+OfHT/jnx0/458dP+OfHT/jnx0/458dP+OfHT/jnx0/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjnx0////+f////n////5////+f////n////5////+f////n////5////+f////n////5////+f////n////5////+f////n////5////+f////n////5////+f+OfHT/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACOfHT////5///ev///3r7//96+///evv//3r7//96+///evv//3r7//96+///evv//3r7//96+///evv//3r7//96+///evv//3r7//96+///evv//3r/////5/458dP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAI58dP////n//96////evv//3r7//96+///evv//3r7//96+///evv//3r7//96+///evv//3r7//96+///evv//3r7//96+///evv//3r7//96+///ev/////n/jnx0/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjnx0////+///4cH//+HB///gwf//4MH//+DB///gwf//4MH//+DB///gwf//4MH//+DB///gwf//4MH//+DB///gwf//4MH//+DB///gwf//4cH//+HB////+/+OfHT/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACNe3P////7///iw///4sP//+LD///iw///4sP//+LD///iw///4sP//+LD///iw///4sP//+LD///iw///4sP//+LD///iw///4sP//+LD///iw///4sP////7/417c/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAI17c/////z//+PE///jxP//48T//+PE///jxP//48T//+PE///jxP//48T//+PE///jxP//48T//+PE///jxP//48T//+PE///jxP//48T//+PE///jxP////z/jXtz/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjXly/////f//5sf//+bG///mx///5sf//+bH///mx///5sf//+bH///mx///5sf//+bH///mx///5sf//+bH///mx///5sf//+bH///mx///5sb//+bH/////f+NeXL/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACOf3f/////////8v////L////y////8v////L////y////8v////L////y////8v////L////y////8v////L////y////8v////L////y////8v////L//////45/d/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAI9/eP/////////2////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9v//////j394/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABoGAxoaBgPXRzQw/9PPz/////v////7////+/////v////7////+/////v////7////+/////v////7////+/////v////7////+/////v////7////+/////v////7//////+PgHj/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGgYDtMLAwP/T09P/SDg1///////////////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////////////////4+Aef8aBgO9GgYD9BoGAzcAAAAAAAAAABoGAzcaBgPX2NjY/8LAwP9DMzD/////////////////////////////////////////////////////////////////////////////////////////////////////////////////j4B5/xoGA+fb2dn/GgYD9BoGAzcAAAAAGgYDtLWwsP/b29v/PCom/5+UkP///////////////////////////////////////////////////////////////////////////////////////////////////////////9jRzf+PgHn/GgYD5/X19f/b2dn/GgYD9BoGAzcaBgPT4uLi/8vJyf8aBgPTk4V9/9DIxv/49PT///////////////////////////////////////////////////////////////////////////////////////j09P/QyMb/k4V9/wAAAAAaBgPn+Pj4//X19f/b2dn/GgYD9KulpP/m5ub/GgYDvBoGA00AAAAAx7+7/6CTjf+RgXv/kYF7/5GBe/+RgXv/kYF7/5GBe/+RgXv/kYF7/5GBe/+RgXv/kYF7/5GBe/+RgXv/kYF7/5GBe/+RgXv/oJON/8e/u/8AAAAAAAAAABoGA+f7+/v/+Pj4//X19f/b2dn/7u7u/+rq6v8aBgO9GgYDvRoGA70aBgO9GgYDvQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGgYD5/39/f/7+/v/+Pj4//X19f/x8fH/7u7u/+rq6v/m5ub/4uLi/8vJyf8aBgO9AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAaBgPn//////39/f/7+/v/+Pj4//X19f/x8fH/7u7u/+rq6v/Rz8//GgYDvRoGAzcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABoGA+f///////////39/f/7+/v/+Pj4//X19f/x8fH/2NbW/xoGA70aBgM3AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGgYD5/////////////////39/f/7+/v/+Pj4/9/d3P8aBgO9GgYDNwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAaBgPn//////////////////////39/f/k4uL/GgYDvRoGAzcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABoGA+f/////////////////////6Obl/xoGA70aBgM3AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGgYD5////////////////+jm5f8aBgO9GgYDNwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAaBgPn///////////o5uX/GgYDvRoGAzcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABoGA+f/////6Obl/xoGA70aBgM3AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGgYD5+jm5f8aBgO9GgYDNwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAaBgPnGgYDvRoGAzcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABoGA+caBgM3AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////wAAAP8AAAD/AAAA/wAAAP8AAAD/AAAA/wAAAP8AAAD/AAAA/wAAAPwAAAD8AAAAGAAAAAgAAAAAAAABAEAAAwAP//8AD///AA///wAf//8AP///AH///wD///8B////A////wf///8P////H////z////8=";
	const HOT = "2 2";
	// IE8''s own drag cursor for the page area: red circle with a slash: cursor group 642 of IE8's ieframe.dll, the original bytes as a .cur file (32x32, hot spot 2,2)
	const NO_CURSOR = "data:image/x-icon;base64,AAACAAEAIABAAAIAAgCoEAAAFgAAACgAAAAgAAAAQAAAAAEAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFBb5RNQWuXMTVjl/0tX6f9JVef/Li+KuiEiaxwAABsFAAAAABQSVAsjJoM9MzrFxDpE7P84Q+f/IySTYQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFBa5DhPWeToTFjl/0tW5f8+Rbv+KiyA4yEjZ7ofIGOsLDGexjhCz/c9Sev/PEbo/zM7zIkdHX8CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFBb5TlPWubLTVjl/0xY6/9KWPD/SFXx/0ZS8P9FUe//Qk7r/0BK5+g5Q9puAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAE9b5RJPWuVsTljmu0tW5etJVObtR1Lm7UVP5dBCTueGQEnkKwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////////////////////////////////////////////////////////////////////////AH///gA///gAH//4AA//8HgP//DwD//w4A//8cEP//CDD//wBw//8A8P//AeD//wCB//+AAf//wAf//+AP//8=";
	const THRESHOLD = 5;      // px of movement before a press turns into a drag
	const TEAR_OFF = 40;      // px beyond the tab strip (up or down) that makes the drop open a new window

	let st = null;            // { tab, x, y, active, sheet, torn }

	function tabOf(e) {
		let n = e.target; // a drag can start on the label's text node
		if (n && n.nodeType !== 1) n = n.parentElement;
		const t = n && n.closest && n.closest("tab.tabbrowser-tab");
		return t && t.parentNode && gBrowser.tabContainer.contains(t) ? t : null;
	}

	// Measured in the IE8 shell: while a tab is dragged, the pointer is IE8's drag cursor (arrow with a small tab) over the tab strip and the system
	// "not allowed" cursor (red circle with a slash) everywhere else, over the page, the toolbars and beyond the window.
	const SHEETS = {
		drag: "data:text/css," + encodeURIComponent("*, *::before, *::after { cursor: url(" + CURSOR + ") " + HOT + ", default !important; }"),
		no: "data:text/css," + encodeURIComponent("*, *::before, *::after { cursor: url(" + NO_CURSOR + ") 2 2, not-allowed !important; }"),
	};
	let curSheet = null, overlay = null;
	function setCursor(kind) {
		// A transparent layer over the whole window carries the cursor, because the page area is drawn by a separate process that ignores the window's own style sheets.
		if (kind && !overlay) {
			overlay = document.createElement("div");
			overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:transparent;";
			document.documentElement.appendChild(overlay);
		} else if (!kind && overlay) {
			overlay.remove();
			overlay = null;
		}
		if (overlay) overlay.style.cursor = kind === "drag" ? "url(" + CURSOR + ") " + HOT + ", default" : "url(" + NO_CURSOR + ") 2 2, not-allowed";
		const uri = kind ? SHEETS[kind] : null;
		if (uri === curSheet) return;
		const wu = window.windowUtils;
		try {
			if (curSheet) wu.removeSheetUsingURIString(curSheet, wu.USER_SHEET);
			if (uri) wu.loadSheetUsingURIString(uri, wu.USER_SHEET);
		} catch (e) {}
		curSheet = uri;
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
		setCursor("drag");
	}

	function end() {
		if (!st) return;
		if (st.active) {
			hideMarker(window);
			hideMarker(st.target);
			setCursor(null);
			document.documentElement.removeAttribute("ie8tabdrag");
		}
		st = null;
	}

	// IE8 does not slide the tabs while dragging: a pair of black arrows (one above the strip pointing down, one below pointing up)
	// marks where the tab will land, and the tab moves when the mouse is released. The strip may belong to another window.
	function insertionIn(w, px, tab) {
		const wb = w.gBrowser, same = w === window;
		let group = wb.visibleTabs.filter(t => same ? !!t.pinned === !!tab.pinned : !t.pinned);
		if (!group.length) group = wb.visibleTabs;
		// Positions are the left edge of every tab, with the new-tab button counting as one more "tab" at the end (slot === group.length).
		// Measured in the IE8 shell: over a tab to the LEFT of the dragged one the arrows go before it until its last quarter, then after it;
		// over a tab to the RIGHT of the dragged one they go before it only for its first 30 percent, then after it. A drop that would change
		// nothing is not hidden: the arrows sit at the dragged tab's own left edge.
		const di = same ? group.indexOf(tab) : -1;
		let h = -1, f = 0;
		for (let i = 0; i < group.length; i++) {
			const b = group[i].getBoundingClientRect();
			if (px < b.right) { h = i; f = Math.max(0, (px - b.left) / b.width); break; }
		}
		let slot;
		if (h < 0) slot = group.length;
		else if (di < 0) slot = f > 0.5 ? h + 1 : h;
		else if (h === di) slot = di;
		else slot = f > (h < di ? 0.75 : 0.30) ? h + 1 : h;
		const noop = di >= 0 && (slot === di || slot === di + 1);
		return { before: slot < group.length ? group[slot] : null, group, noop, own: noop ? group[di] : null };
	}

	function showMarker(w, ins) {
		const tc = w.gBrowser.tabContainer, ind = tc._tabDropIndicator;
		if (!ind || !ins.group.length) return;
		const rect = tc.arrowScrollbox.getBoundingClientRect();
		const btn = tc.newTabButton || w.document.getElementById("tabs-newtab-button");
		const btnRect = btn && btn.getBoundingClientRect();
		let margin = ins.before ? ins.before.getBoundingClientRect().left - rect.left
			: btnRect && btnRect.width ? btnRect.left - rect.left
			: ins.group[ins.group.length - 1].getBoundingClientRect().right - rect.left - 1;
		ind.hidden = false;
		margin += ind.clientWidth / 2;
		ind.style.transform = "translate(" + Math.round(margin) + "px)";
		ind.style.marginInlineStart = -ind.clientWidth + "px";
	}

	// The part of the window that counts as "over the tab strip" while dragging. Measured in the IE8 shell: from the left edge of the strip to where the
	// command bar begins (the empty strip and the new-tab button included), and from about 3px above the tabs to about 5px below them. The command bar,
	// the toolbars above and the page below are not part of it.
	function inStrip(w, px, py) {
		const d = w.document, tb = d.getElementById("TabsToolbar").getBoundingClientRect(), tc = w.gBrowser.tabContainer.getBoundingClientRect();
		return px >= tb.left && px < tc.right && py >= tc.top - 3 && py <= tc.bottom + 5;
	}

	function hideMarker(w) {
		try { if (w && !w.closed) w.gBrowser.tabContainer._tabDropIndicator.hidden = true; } catch (e) {}
	}

	// Another browser window of the same kind (private or not) whose tab strip is under the mouse, with the pointer in that window's coordinates.
	function foreignStripAt(e) {
		const sx = e.screenX * window.devicePixelRatio, sy = e.screenY * window.devicePixelRatio;
		for (const w of Services.wm.getEnumerator("navigator:browser")) {
			if (w === window || w.closed || !w.gBrowser) continue;
			try {
				if (PrivateBrowsingUtils.isWindowPrivate(w) !== PrivateBrowsingUtils.isWindowPrivate(window)) continue;
				const px = sx / w.devicePixelRatio - w.mozInnerScreenX, py = sy / w.devicePixelRatio - w.mozInnerScreenY;
				if (inStrip(w, px, py)) return { w, px };
			} catch (err) {}
		}
		return null;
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
		let target = null, ins = null;
		if (inStrip(window, px, py)) {
			target = window;
			ins = insertionIn(window, px, tab);
		} else {
			const f = foreignStripAt(e);
			if (f) { target = f.w; ins = insertionIn(f.w, f.px, tab); }
		}
		setCursor(target ? "drag" : "no");
		if (st.target && st.target !== target) hideMarker(st.target);
		if (target && ins) showMarker(target, ins.noop ? { before: ins.own, group: ins.group } : ins);
		st.target = target;
		st.ins = ins;
		st.torn = !target && gBrowser.visibleTabs.length > 1 && (py < r.top - TEAR_OFF || py > r.bottom + TEAR_OFF);
	}

	function onUp(e) {
		if (!st) return;
		const wasActive = st.active, torn = st.torn, tab = st.tab, target = st.target, ins = st.ins;
		end();
		if (!wasActive) return;
		e.preventDefault();
		if (!tab.parentNode) return;
		if (target === window && ins) {
			if (ins.noop) {
				// dropped where it already is
			} else if (ins.before) {
				if (ins.before !== tab) gBrowser.moveTabBefore(tab, ins.before);
			} else {
				const last = ins.group[ins.group.length - 1];
				if (last && last !== tab) gBrowser.moveTabAfter(tab, last);
			}
		} else if (target && ins) {
			const idx = ins.before ? ins.before._tPos : target.gBrowser.tabs.length;
			target.gBrowser.adoptTab(tab, { tabIndex: idx, selectTab: true });
			target.focus();
		} else if (torn) {
			gBrowser.replaceTabWithWindow(tab);
		}
	}

	function onDragStart(e) {
		// A plain press-and-drag on one tab is handled here instead of by Firefox's own drag session, which cannot show a custom cursor.
		if (!st || st.tab !== tabOf(e)) return;
		e.preventDefault();
		e.stopImmediatePropagation();
	}

	function onKey(e) { if (st && e.key === "Escape") end(); }

	// Measured in the IE8 shell: pressing a tab that is NOT selected only selects it (no dotted rectangle, even if you keep dragging). Pressing a tab
	// that is ALREADY selected shows the dotted focus rectangle at the moment of the press; it stays through the drag and after the drop,
	// and goes when another tab becomes the selected one.
	function clearFocusRect() { for (const x of gBrowser.tabs) x.removeAttribute("ie8focus"); }
	window.addEventListener("mousedown", e => {
		if (e.button !== 0) return;
		const t = tabOf(e);
		if (!t) { clearFocusRect(); return; } // pressing anywhere but a tab takes the focus away from it, as in Windows
		if (e.target.closest && e.target.closest(".tab-close-button")) return;
		if (t === gBrowser.selectedTab) t.setAttribute("ie8focus", "true");
	}, true);
	// the focus also moves away without a press in the chrome: the page being clicked, another window or program being used
	window.addEventListener("blur", clearFocusRect);
	window.addEventListener("focus", e => { if (!(e.target && e.target.closest && e.target.closest(".tabbrowser-tab"))) clearFocusRect(); }, true);
	window.addEventListener("TabSelect", clearFocusRect);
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
