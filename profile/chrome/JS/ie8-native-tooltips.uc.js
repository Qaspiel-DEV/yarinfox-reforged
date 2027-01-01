// ==UserScript==
// @name			IE8 native tooltips
// @description 	Shows tooltips in Windows' own tooltip control (tooltips_class32, the one IE8 uses: rounded, with a drop shadow) instead of Firefox's tooltip popup.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8NativeTips) return;

	let ctypes, user32, hTip = null, ownerHwnd = null;
	let CreateWindowExW, DestroyWindow, SendMessageW, SetWindowPos, GetWindowRect;
	let TOOLINFO;
	const WM_USER = 0x400;
	const TTM_TRACKACTIVATE = WM_USER + 17, TTM_TRACKPOSITION = WM_USER + 18, TTM_SETMAXTIPWIDTH = WM_USER + 24,
		TTM_ADDTOOLW = WM_USER + 50, TTM_NEWTOOLRECTW = WM_USER + 52, TTM_UPDATETIPTEXTW = WM_USER + 57, TTM_DELTOOLW = WM_USER + 51, TTM_GETBUBBLESIZE = WM_USER + 30;
	const TTF_ABSOLUTE = 0x80, TTF_TRACK = 0x20;
	const TOOL_ID = 1;
	let textBuf = null;

	function init() {
		try {
			({ ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs"));
			user32 = ctypes.open("user32.dll");
			const comctl = ctypes.open("comctl32.dll");
			try { comctl.declare("InitCommonControls", ctypes.winapi_abi, ctypes.void_t)(); } catch (e) {}
			CreateWindowExW = user32.declare("CreateWindowExW", ctypes.winapi_abi, ctypes.voidptr_t,
				ctypes.uint32_t, ctypes.char16_t.ptr, ctypes.char16_t.ptr, ctypes.uint32_t,
				ctypes.int32_t, ctypes.int32_t, ctypes.int32_t, ctypes.int32_t,
				ctypes.voidptr_t, ctypes.voidptr_t, ctypes.voidptr_t, ctypes.voidptr_t);
			GetWindowRect = user32.declare("GetWindowRect", ctypes.winapi_abi, ctypes.int32_t, ctypes.voidptr_t, ctypes.int32_t.array(4).ptr);
			DestroyWindow = user32.declare("DestroyWindow", ctypes.winapi_abi, ctypes.int32_t, ctypes.voidptr_t);
			SendMessageW = user32.declare("SendMessageW", ctypes.winapi_abi, ctypes.intptr_t,
				ctypes.voidptr_t, ctypes.uint32_t, ctypes.uintptr_t, ctypes.voidptr_t);
			SetWindowPos = user32.declare("SetWindowPos", ctypes.winapi_abi, ctypes.int32_t,
				ctypes.voidptr_t, ctypes.voidptr_t, ctypes.int32_t, ctypes.int32_t, ctypes.int32_t, ctypes.int32_t, ctypes.uint32_t);
			TOOLINFO = new ctypes.StructType("TOOLINFOW", [
				{ cbSize: ctypes.uint32_t }, { uFlags: ctypes.uint32_t }, { hwnd: ctypes.voidptr_t }, { uId: ctypes.uintptr_t },
				{ left: ctypes.int32_t }, { top: ctypes.int32_t }, { right: ctypes.int32_t }, { bottom: ctypes.int32_t },
				{ hinst: ctypes.voidptr_t }, { lpszText: ctypes.char16_t.ptr }, { lParam: ctypes.intptr_t }, { lpReserved: ctypes.voidptr_t },
			]);
			const handle = window.docShell.treeOwner.QueryInterface(Ci.nsIInterfaceRequestor).getInterface(Ci.nsIBaseWindow).nativeHandle;
			ownerHwnd = ctypes.voidptr_t(ctypes.UInt64("0x" + String(handle).replace(/^0x/i, "")));
			// WS_POPUP | TTS_NOPREFIX | TTS_ALWAYSTIP, WS_EX_TOPMOST
			hTip = CreateWindowExW(0x8, "tooltips_class32", null, ((0x80000000 | 0x02 | 0x01) >>> 0),
				-0x80000000, -0x80000000, -0x80000000, -0x80000000, ownerHwnd, null, null, null);
			if (!hTip || hTip.isNull()) throw new Error("tooltip window not created");
			SendMessageW(hTip, TTM_SETMAXTIPWIDTH, 0, ctypes.cast(ctypes.intptr_t(600), ctypes.voidptr_t));
			return true;
		} catch (e) {
			console.error("IE8 native tooltips: not available, Firefox tooltips stay", e); window.__ie8NativeTipsErr = String(e) + " @ " + (e && e.stack);
			hTip = null;
			return false;
		}
	}

	function toolInfo(text) {
		textBuf = ctypes.char16_t.array()(String(text) + "\0");
		const ti = new TOOLINFO();
		ti.cbSize = TOOLINFO.size;
		ti.uFlags = TTF_TRACK | TTF_ABSOLUTE;
		ti.hwnd = ownerHwnd;
		ti.uId = TOOL_ID;
		ti.lpszText = ctypes.cast(textBuf.address(), ctypes.char16_t.ptr);
		return ti;
	}

	let shown = false, trigger = null, autoHide = null, haveTool = false, lastText = null, sx = 0, sy = 0;
	// Diagnostics, off unless the pref RinFox.Tooltips.Log is true: every tooltip is noted in %TEMP%\ie8tips.log (what it says, which element it belongs to, where the pointer is)
	function logTip(text, via) {
		try {
			if (!Services.prefs.getBoolPref("RinFox.Tooltips.Log", false)) return;
			const n = window.__ie8TipCtx || {};
			const d = n.node ? (n.node.localName + "#" + (n.node.id || "") + "." + (n.node.className || "")).slice(0, 80) : "none";
			IOUtils.writeUTF8(PathUtils.join(PathUtils.tempDir, "ie8tips.log"), new Date().toISOString() + " " + via + " tt=" + (n.tt ? n.tt.id : "?") + " node=" + d + " over=" + n.over + " ptr=" + mx + "," + my + " text=" + JSON.stringify(String(text).slice(0, 80)) + String.fromCharCode(10), { mode: "appendOrCreate" });
		} catch (e) { /* ignore */ }
	}
	function show(text, x, y) {
		if (!hTip) return;
		const dpr = window.devicePixelRatio || 1;
		const ti = toolInfo(text);
		if (!haveTool) { SendMessageW(hTip, TTM_ADDTOOLW, 0, ctypes.cast(ti.address(), ctypes.voidptr_t)); haveTool = true; }
		else SendMessageW(hTip, TTM_UPDATETIPTEXTW, 0, ctypes.cast(ti.address(), ctypes.voidptr_t));
		const px = Math.round(x * dpr), py = Math.round((y + 21) * dpr); // IE8 puts the tip 21px under the pointer, left edge at the pointer
		// (screen-edge clamping happens below, once the tooltip's size is known)
		SendMessageW(hTip, TTM_TRACKPOSITION, 0, ctypes.cast(ctypes.intptr_t(((py & 0xFFFF) << 16) | (px & 0xFFFF)), ctypes.voidptr_t));
		SendMessageW(hTip, TTM_TRACKACTIVATE, 1, ctypes.cast(ti.address(), ctypes.voidptr_t));
		// Windows keeps a tooltip on the screen: shifted left at the right edge, above the pointer at the bottom edge (TTF_ABSOLUTE switches that off, so it is done here)
		try {
			const r = new (ctypes.int32_t.array(4))();
			GetWindowRect(hTip, r.address());
			const tw = r[2] - r[0], th = r[3] - r[1];
			const sc = window.screen, full = window.fullScreen;
			const L = Math.round((full ? sc.left : sc.availLeft) * dpr), T = Math.round((full ? sc.top : sc.availTop) * dpr);
			const R = L + Math.round((full ? sc.width : sc.availWidth) * dpr), B = T + Math.round((full ? sc.height : sc.availHeight) * dpr);
			let nx = px, ny = py;
			if (nx + tw > R) nx = Math.max(L, R - tw);
			if (ny + th > B) ny = Math.max(T, Math.round(y * dpr) - th - 1);
			if (nx !== px || ny !== py) SendMessageW(hTip, TTM_TRACKPOSITION, 0, ctypes.cast(ctypes.intptr_t(((ny & 0xFFFF) << 16) | (nx & 0xFFFF)), ctypes.voidptr_t));
		} catch (e) { /* stays where it was put */ }
		shown = true;
		lastText = text; sx = x; sy = y;
		clearTimeout(autoHide);
		autoHide = setTimeout(hide, 5000); // as IE8: a tooltip goes away by itself after a few seconds
	}
	function hide() {
		clearTimeout(autoHide);
		if (!hTip || !haveTool) { shown = false; trigger = null; lastText = null; return; } // always switched off, whatever `shown` says
		try {
			const ti = toolInfo("");
			SendMessageW(hTip, TTM_TRACKACTIVATE, 0, ctypes.cast(ti.address(), ctypes.voidptr_t));
		} catch (e) {}
		shown = false; trigger = null; lastText = null;
	}

	// ---- take over Firefox's tooltips -----------------------------------------------------------------------------------
	let mx = 0, my = 0;
	window.addEventListener("mousemove", e => {
		mx = e.screenX; my = e.screenY;
		if (!shown) return;
		if (trigger) { if (!(trigger.contains && trigger.contains(e.target)) && e.target !== trigger) hide(); }
		// a page's tooltip has no trigger element: it goes when the pointer has moved away from where it was shown
		else if (Math.hypot(e.screenX - sx, e.screenY - sy) > 6) hide();
	}, true);
	for (const t of ["mousedown", "keydown", "wheel", "blur", "dragstart"]) window.addEventListener(t, hide, true);
	document.addEventListener("mouseleave", hide, true);

	function tipText(tt) {
		let s = tt.label || tt.getAttribute("label") || "";
		if (s) return s;
		// tooltips with their own contents (Back / Forward, tab tooltips): one line per label / description that has text
		const lines = [];
		for (const n of tt.querySelectorAll("label, description")) {
			if (n.hidden || n.collapsed) continue;
			const v = (n.value || n.textContent || "").trim();
			if (v) lines.push(v);
		}
		if (lines.length) return lines.join("\n");
		return (tt.textContent || "").trim();
	}

	// IE8's tab tooltip has two lines: the page's title, then its address (checked on the IE8 shell). Firefox's tab tooltip has the title only.
	// IE8's tab tooltip has two lines for a web page: the page's title, then its address (checked on the IE8 shell). Pages of the browser itself (about:) get the title only,
	// and so does Firefox's own tooltip.
	function withTabAddress(node, text) {
		try {
			const tab = node && node.closest && node.closest(".tabbrowser-tab");
			if (!tab || !text || tab.hasAttribute("tiptab-hidden")) return text;
			const url = tab.linkedBrowser && tab.linkedBrowser.currentURI && tab.linkedBrowser.currentURI.spec;
			if (!url || /^about:/i.test(url) || text.includes(String.fromCharCode(10)) || text === url) return text;
			return text + String.fromCharCode(10) + url;
		} catch (e) { return text; }
	}

	// a tooltip that opens after the pointer has already left its element (it was waiting to appear) must not show: its text would sit over empty space
	function pointerOver(node) {
		if (!node || !node.getBoundingClientRect) return true;
		try {
			const r = node.getBoundingClientRect();
			const x = mx - window.mozInnerScreenX, y = my - window.mozInnerScreenY;
			return x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2;
		} catch (err) { return true; }
	}

	// Which tooltips may show: one for an element the pointer is still over, or a web page's own tooltip (no trigger element) while the pointer is over the page.
	// Anything else is a leftover (a tab tooltip whose tab has since gone, for example) and its text would be about something the pointer is not on.
	function acceptable(tt, node) {
		// an element inside a page (the Welcome page, New Tab page) has coordinates of its own document, so they cannot be compared with the pointer here;
		// Firefox has decided about those itself and a tooltip it refused never gets this far
		if (node && node.ownerDocument && node.ownerDocument !== document) return true;
		if (node) return pointerOver(node);
		if (tt.id === "remoteBrowserTooltip" || tt.id === "aHTMLTooltip") return pointerOver(window.gBrowser && gBrowser.selectedBrowser);
		return false;
	}

	// The page tooltip (aHTMLTooltip) keeps the text of the last tooltip it showed in its label, and Firefox opens it again for things that have no tooltip at all
	// (blank page space) or without updating it (moving from one item to the next). So its text is not trusted: for an element inside a page, the text is the
	// element's own title (or its nearest parent's), and for the page itself (no element) there is no tooltip. Returns null for every other kind of tooltip.
	function pageTipText(tt, node) {
		if (tt.id !== "aHTMLTooltip") return null;
		if (!node || node.localName === "browser" || !node.ownerDocument || node.ownerDocument === document) return node && node.localName !== "browser" ? null : "";
		const t = node.closest && node.closest("[title]");
		return t ? (t.getAttribute("title") || "").trim() : "";
	}

	// Firefox's default (anonymous) tooltip keeps the label of the last tooltip it showed, and it also opens over toolbar space that has no tooltip at all
	// (the glass between buttons). Like Firefox itself, only trust it when the hovered element or a parent has a tooltiptext or title of its own.
	function staleDefault(tt, node) {
		if (tt.id || !node || !node.closest || node.ownerDocument !== document) return false;
		return !node.closest("[tooltiptext],[title]");
	}

	function onShowing(e) {
		// Firefox's default tooltip is an anonymous <tooltip>; the event is re-targeted to the window, so use originalTarget
		const tt = e.originalTarget && e.originalTarget.localName === "tooltip" ? e.originalTarget : e.target;
		if (!tt || tt.localName !== "tooltip") return;
		if (!hTip) return;
		// Firefox's own handler already refused it (the hovered thing has no tooltip text): the label it leaves behind is old text from an earlier tooltip
		if (e.defaultPrevented) return;
		const node = tt.triggerNode || null;
		if (staleDefault(tt, node)) { e.preventDefault(); hide(); logTip(tipText(tt), "NO-TIP-HERE"); return; }
		const own = pageTipText(tt, node);
		let text = own !== null ? own : withTabAddress(node, tipText(tt));
		if (own !== null && !own) { e.preventDefault(); logTip(tipText(tt), "NO-TITLE"); return; } // nothing to say here, and no Firefox tooltip either
		if (!text) return;
		e.preventDefault(); // no Firefox tooltip
		window.__ie8TipCtx = { tt, node, over: acceptable(tt, node) };
		if (!acceptable(tt, node)) { logTip(text, "BLOCKED"); return; }
		if (node && shown && trigger === node && text === lastText) return;
		trigger = node;
		logTip(text, "show");
		show(text, mx, my);
	}
	// some tooltips (the tab tooltip) are not announced by a popupshowing that can be cancelled: close them as soon as they open
	function onShown(e) {
		const tt = e.originalTarget;
		if (!hTip || !tt || tt.localName !== "tooltip") return;
		const node = tt.triggerNode || null;
		if (staleDefault(tt, node)) { try { tt.hidePopup(); } catch (err) {} hide(); return; }
		const own = pageTipText(tt, node);
		const text = own !== null ? own : withTabAddress(node, tipText(tt));
		if (!text && own === null) return;
		try { tt.hidePopup(); } catch (err) {}
		if (!text) return;
		window.__ie8TipCtx = { tt, node, over: acceptable(tt, node) };
		if (!acceptable(tt, node)) { logTip(text, "BLOCKED"); return; }
		if (node && shown && trigger === node && text === lastText) return;
		trigger = node;
		logTip(text, "show");
		show(text, mx, my);
	}
	// bubbling phase: the tooltip's own handlers (the tab and page tooltips fill in their text on popupshowing) have run by then
	function install() {
		if (!init()) return;
		window.__ie8NativeTips = true;
		window.addEventListener("popupshowing", onShowing, false);
		window.addEventListener("popupshown", onShown, false);
	}
	window.addEventListener("unload", () => {
		window.removeEventListener("popupshowing", onShowing, false);
		window.removeEventListener("popupshown", onShown, false);
		hide();
		try { if (hTip) DestroyWindow(hTip); } catch (e) {}
	}, { once: true });
	install();
})();
