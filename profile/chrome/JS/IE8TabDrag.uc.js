// ==UserScript==
// @name			IE8 tab dragging
// @description 	Dragging a tab to reorder it shows IE8's own tab-drag cursor (the arrow with a small tab, taken from IE8's ieframe.dll) and keeps the tab strip layout intact. Dragging a tab well away from the strip pulls it out into its own window.
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabDrag) return;
	window.__ie8TabDrag = true;

	// IE8's tab-drag cursor is the arrow of the current mouse scheme with a small tab beside it. The small tab is cut from IE8's own
	// cursor (resource 641 of ieframe.dll); the arrow is read from the cursor file the user's scheme names, so it follows Windows.
	const TAB_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABJ0lEQVR4nGNgGAWjYBSMglEwCgYYMBKrcPf+4/8vXbnJ8O7dR4osFBLiZ9DTUWdwdbTEa/d/GACxa1sn/z924sL/L19+/KcUgMwAmQUyE18IQO1mYGBkZGQ4e/EGg5GeOgM1wblLNxnWrN/OwIRDnhFkMdQlDMb6GgzUBjAPsRCr4R+VLEb3MQsetaBQAEcFCINC5Dc0WigB/5AsBplGdAiAwB8G6gC4xf8JOwAcCiDGp///GX5TyQEIh/wnHAJFlb0M3W1FDCefk1Bo4LUUYo6ZJAPD719EOICRCaKJ4S8YUQ2AHcJEZBoAKf7znzohgGwmCBAOAXh5AMEUA0ZUs1mIzTr//iJcTQ03wLIjE8MAAxZiFVop0sYBjIQUlNT0USvkR8HgBABZqKq8x3vC5AAAAABJRU5ErkJggg==";
	// fallback: IE8's own cursor as it is (classic arrow)
	let CURSOR = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABdElEQVR4nO2XvUoDQRDHZ4bthXSWVrGQCAqCdha+ULARtNRGtPE1BEsLCzs/CkWDhXkCu4CSQrzkRmZzeznv9Hbhdm8b/2TJZXaY+e3s7hwBAGCIKMq+OSoAM0eDIPMQC4KKP2JAUNnQNgT9ZmwTgv6aaAuC6ibbgCCbQ2gIcnEKCaHqJhGxwiLmoBXAalIsjXAVwGryXFfXtzx4GcJo9N4oYaezAL2VLuxsb+bJWFTaY20z9oPDM765e+Lx+JObSmJILImpF11IXFx+lntWlYfnV1jrdcGnHgdDOL+4zM9AufZotkNA1leXwbfMgpTrwUoDnXpV4ytV0FshQyqSZNvSRGkhsUSr7QNlTcCP8sRsB9BVkIcPZkg8AcxB2F6B/t4JHB/14f7NTxcyrXRjESD5cgBAyu7pVH+8SYOQ4xkQ5wn77cPmOCub47wfzEZj4c/YyvXqpFN/72MsXEeCyFKujltLYQDQ5rC7fxr1v+O/ILS+AYlc2Lyql1NRAAAAAElFTkSuQmCC";
	let HOT = "2 2";

	async function buildCursor() {
		try {
			const key = Cc["@mozilla.org/windows-registry-key;1"].createInstance(Ci.nsIWindowsRegKey);
			key.open(key.ROOT_KEY_CURRENT_USER, "Control Panel\\Cursors", key.ACCESS_READ);
			let path = key.readStringValue("Arrow");
			key.close();
			path = path.replace(/%([^%]+)%/g, (m, v) => Services.env.get(v) || m);
			const bytes = await IOUtils.read(path);
			const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
			const count = dv.getUint16(4, true);
			let best = null;
			for (let i = 0; i < count; i++) {
				const o = 6 + i * 16;
				const w = dv.getUint8(o) || 256;
				const e = { w, hx: dv.getUint16(o + 4, true), hy: dv.getUint16(o + 6, true), size: dv.getUint32(o + 8, true), off: dv.getUint32(o + 12, true) };
				if (!best || Math.abs(w - 32) < Math.abs(best.w - 32)) best = e;
			}
			if (!best || best.w > 48) return;
			// the entry is a 32-bit BMP (BGRA, bottom-up, the AND mask after the pixels is not needed): decode it by hand
			const o = best.off;
			const bw = dv.getInt32(o + 4, true), bh = Math.abs(dv.getInt32(o + 8, true)) / 2, bpp = dv.getUint16(o + 14, true), hdr = dv.getUint32(o, true);
			if (bpp !== 32 || bw !== best.w || bh !== best.w) return;
			const img = new ImageData(bw, bh);
			for (let y = 0; y < bh; y++) {
				for (let x = 0; x < bw; x++) {
					const src = o + hdr + ((bh - 1 - y) * bw + x) * 4, dst = (y * bw + x) * 4;
					img.data[dst] = bytes[src + 2]; img.data[dst + 1] = bytes[src + 1]; img.data[dst + 2] = bytes[src]; img.data[dst + 3] = bytes[src + 3];
				}
			}
			const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
			const tab = await load(TAB_PNG);
			const c = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
			c.width = c.height = 32;
			const g = c.getContext("2d");
			g.drawImage(tab, 0, 0);
			const a = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
			a.width = bw; a.height = bh;
			a.getContext("2d").putImageData(img, 0, 0);
			g.drawImage(a, 0, 0);
			CURSOR = c.toDataURL("image/png");
			HOT = Math.min(best.hx, 31) + " " + Math.min(best.hy, 31);
		} catch (e) { console.error("IE8 tab drag cursor", e); }
	}
	const cursorReady = buildCursor();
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
