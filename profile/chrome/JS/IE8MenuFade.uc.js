// ==UserScript==
// @name			IE8 menu fade
// @description 	Right-click menus fade in the way Windows fades its own menus (Display > "Fade or slide menus into view"): the whole menu window goes from nearly clear to opaque in a straight line over about 160 ms. Sub-menus and closing are instant, as in IE8. Follows the system setting.
// @author			Cortana
// @include			main
// ==/UserScript==

// Measured on the IE8 shell (page menu, 60 Hz): the menu window's alpha is 0.16 on the first frame it is visible and rises by about 0.09
// per frame (0.0056 per ms, straight) to 1.0, i.e. about 177 ms from 0 to 1; sub-menus appear in one frame and a menu goes away in one frame.
// A CSS opacity animation cannot do this: Gecko's popup window is opaque, so it would fade to black instead of to what is behind the menu.
// So the popup's own window is made a layered window for the duration and its window alpha is stepped, which is what Windows does.
//
// Two things keep the first frame from showing at full strength (which looks like a pop, not a fade):
//  - a menu window that is shown for the first time, or that was turned into a layered window while visible, is shown by the desktop
//    compositor as a black box at full strength for one frame. So the window is cloaked (DwmSetWindowAttribute DWMWA_CLOAK) from the first
//    moment the script can reach it, converted and set to a near-clear alpha while it is cloaked, and shown again only when the fade starts.
//  - a menu window that is shown again after being closed has the same problem, so once it is layered it is parked at a near-clear alpha
//    whenever its menu is closed, and only raised by the fade.
// The very first translucent popup window of a session is slower still, so a 1 px menu is shown once shortly after start-up to take that
// hit instead of the first real menu; ctypes is loaded at the same time, since doing that on the first menu is also too slow.

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8MenuFade) return;
	window.__ie8MenuFade = true;
	if (Services.appinfo.OS != "WINNT") return;

	const START = 0.14;       // alpha where the line starts
	const PARK = 1 / 255;     // alpha of a closed menu's window: not 0, because Windows skips fully clear windows when it looks for the window under a point
	const DURATION = 155;     // ms to reach 1 (measured 0 -> 1 on Windows: about 177 ms with the first frame landing at 0.16)
	const GWL_EXSTYLE = -20, WS_EX_LAYERED = 0x80000, LWA_ALPHA = 2, GA_ROOT = 2, DWMWA_CLOAK = 13;

	let api = null;
	function init() {
		if (api) return api;
		const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
		const u32 = ctypes.open("user32.dll");
		const A = ctypes.winapi_abi, P = ctypes.uintptr_t, I = ctypes.int32_t, U = ctypes.uint32_t;
		api = {
			ctypes,
			// POINT is passed by value: it travels as one 64-bit value (x low, y high)
			WindowFromPoint: u32.declare("WindowFromPoint", A, P, ctypes.int64_t),
			GetAncestor: u32.declare("GetAncestor", A, P, P, U),
			GetWindowLongPtrW: u32.declare("GetWindowLongPtrW", A, ctypes.intptr_t, P, I),
			SetWindowLongPtrW: u32.declare("SetWindowLongPtrW", A, ctypes.intptr_t, P, I, ctypes.intptr_t),
			SetLayeredWindowAttributes: u32.declare("SetLayeredWindowAttributes", A, I, P, U, ctypes.uint8_t, U),
			IsWindow: u32.declare("IsWindow", A, I, P),
			GetClassNameW: u32.declare("GetClassNameW", A, I, P, ctypes.char16_t.ptr, I),
			IsWindowVisible: u32.declare("IsWindowVisible", A, I, P),
			GetWindowRect: u32.declare("GetWindowRect", A, I, P, ctypes.int32_t.array(4).ptr),
			EnumWindows: u32.declare("EnumWindows", A, I, ctypes.FunctionType(ctypes.stdcall_abi, I, [P, P]).ptr, P),
			SystemParametersInfoW: u32.declare("SystemParametersInfoW", A, I, U, U, ctypes.int32_t.ptr, U),
		};
		try {
			const dwm = ctypes.open("dwmapi.dll");
			api.DwmSetWindowAttribute = dwm.declare("DwmSetWindowAttribute", A, ctypes.int32_t, P, U, ctypes.int32_t.ptr, U);
		} catch (e) { api.DwmSetWindowAttribute = null; }
		return api;
	}

	function fadeEnabled(a) {
		try {
			const C = a.ctypes, v = C.int32_t(0);
			// SPI_GETMENUANIMATION (0x1002), then SPI_GETMENUFADE (0x1012): both must be on
			if (!a.SystemParametersInfoW(0x1002, 0, v.address(), 0) || !v.value) return false;
			return !!a.SystemParametersInfoW(0x1012, 0, v.address(), 0) && !!v.value;
		} catch (e) { return true; }
	}

	function topLevelPopup(popup) {
		const a = api;
		const r = popup.getOuterScreenRect();
		const s = (window.devicePixelRatio || 1);
		const mainH = window.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle;
		const mainN = mainH ? parseInt(mainH, 16) : 0;
		const x = Math.round((r.x + r.width / 2) * s), y = Math.round((r.y + r.height / 2) * s);
		const h = a.WindowFromPoint(a.ctypes.Int64.join(y, x >>> 0));
		const root = h ? a.GetAncestor(h, GA_ROOT) : 0;
		if (root && Number(root) !== mainN) return root;
		// only the zoom menu and the menus marked ie8fade need this; for the other menus the windows found this way are not ones the fade can drive
		if (popup.id !== "ie8zoom-popup" && !popup.hasAttribute("ie8fade")) return 0;
		try {
			const C = a.ctypes;
			let found = 0;
			const cb = C.FunctionType(C.stdcall_abi, C.int32_t, [C.uintptr_t, C.uintptr_t]).ptr(function (hh, l) {
				try {
					if (Number(hh) === mainN || !a.IsWindowVisible(hh)) return 1;
					const buf = new (C.ArrayType(C.char16_t, 64))();
					a.GetClassNameW(hh, buf, 64);
					if (!/^Mozilla/.test(buf.readString())) return 1;
					const rc = new (C.ArrayType(C.int32_t, 4))();
					a.GetWindowRect(hh, rc.address());
					if (Math.abs(rc[0] - r.x * s) <= 14 && Math.abs(rc[1] - r.y * s) <= 14 && Math.abs(rc[2] - rc[0] - r.width * s) <= 28 && Math.abs(rc[3] - rc[1] - r.height * s) <= 28) { found = hh; return 0; }
				} catch (e) { /* skip */ }
				return 1;
			});
			a.EnumWindows(cb, 0);
			if (found) return found;
		} catch (e) { /* none */ }
		return root;
	}

	const alphaByte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
	function cloak(hwnd, on) {
		try { if (api.DwmSetWindowAttribute) api.DwmSetWindowAttribute(hwnd, DWMWA_CLOAK, api.ctypes.int32_t(on ? 1 : 0).address(), 4); } catch (e) { /* not available */ }
	}
	// sets the alpha of a window we have made layered, after making sure the handle is still one of ours
	function setWindowAlpha(hwnd, v) {
		const a = api;
		if (!a || !hwnd || !a.IsWindow(hwnd)) return false;
		const buf = new (a.ctypes.ArrayType(a.ctypes.char16_t, 64))();
		a.GetClassNameW(hwnd, buf, 64);
		if (!/^Mozilla/.test(buf.readString())) return false;   // the handle was recycled for a window that is not ours
		if (!(Number(a.GetWindowLongPtrW(hwnd, GWL_EXSTYLE)) & WS_EX_LAYERED)) return false;
		a.SetLayeredWindowAttributes(hwnd, 0, alphaByte(v), LWA_ALPHA);
		return true;
	}

	const running = new Set();
	const known = new Map();     // popup -> its window, once that has been made layered
	const prepared = new Map();  // popup -> its window, while it is cloaked and waiting for the fade
	const WAIT = "ie8fadewait";   // CSS keeps the (transparent) menu window empty while this is set, so there is no frame at full strength before the fade starts

	// Takes hold of the menu's window: cloaked, layered, and at a near-clear alpha. Called as early as possible after the window is shown.
	function prepare(popup) {
		if (prepared.has(popup)) return prepared.get(popup);
		const a = init();
		if (popup.state === "closed" || popup.state === "hiding") return 0;
		let hwnd;
		try { hwnd = topLevelPopup(popup); } catch (e) { return 0; }
		if (!hwnd) return 0;
		const mainH = window.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle;
		if (mainH && parseInt(mainH, 16) === Number(hwnd)) return 0;   // never touch the browser window itself
		cloak(hwnd, true);
		const ex = a.GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
		if (!(Number(ex) & WS_EX_LAYERED)) a.SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED);
		a.SetLayeredWindowAttributes(hwnd, 0, alphaByte(PARK), LWA_ALPHA);
		known.set(popup, hwnd);
		prepared.set(popup, hwnd);
		return hwnd;
	}
	function release(popup) {
		const hwnd = prepared.get(popup);
		if (!hwnd) return;
		prepared.delete(popup);
		try { if (api.IsWindow(hwnd)) cloak(hwnd, false); } catch (e) { /* the window is gone */ }
	}

	function fadeIn(popup) {
		const a = init();
		const hwnd = prepare(popup);
		if (!hwnd) return false;
		const set = v => a.SetLayeredWindowAttributes(hwnd, 0, alphaByte(v), LWA_ALPHA);
		running.add(popup);
		let t0 = 0;
		const finish = () => {
			running.delete(popup);
			release(popup);
			try { if (a.IsWindow(hwnd)) set(popup.state === "closed" || popup.state === "hiding" ? PARK : 1); } catch (e) { /* the window is gone */ }
		};
		const step = () => {
			if (!running.has(popup) || popup.state === "closed" || popup.state === "hiding") return finish();
			const k = (performance.now() - t0) / DURATION;
			if (k >= 1) return finish();
			try { set(START + (1 - START) * k); } catch (e) { return finish(); }
			requestAnimationFrame(step);
		};
		// the menu is painted only a frame after it is unhidden, so the window stays cloaked for that frame and the next one
		requestAnimationFrame(() => {
			popup.removeAttribute(WAIT);
			requestAnimationFrame(() => {
				if (!running.has(popup)) return release(popup);
				try { set(START); } catch (e) { /* the window is gone */ }
				release(popup);
				t0 = performance.now();
				requestAnimationFrame(step);
			});
		});
		return true;
	}

	// IE11's zoom button fades its menu out (a straight line over about 165 ms) when the arrow is pressed again. The caller cancels the roll-up of the
	// popup (popuphiding) and passes the popup here; the menu's window is faded to clear and done() is called, from which the caller closes the popup.
	// If the menu is closed by something else meanwhile, done() is not called.
	window.__ie8MenuFadeOut = function (popup, duration, done) {
		let hwnd = 0;
		try { init(); hwnd = known.get(popup) || 0; if (!hwnd || !setWindowAlpha(hwnd, 1)) hwnd = 0; } catch (e) { hwnd = 0; }
		if (!hwnd) { done(); return; }
		const t0 = performance.now();
		const step = () => {
			if (popup.state !== "open") return;
			const k = (performance.now() - t0) / duration;
			if (k >= 1) { try { setWindowAlpha(hwnd, PARK); } catch (e) { /* the window is gone */ } return done(); }
			try { setWindowAlpha(hwnd, 1 - k); } catch (e) { return done(); }
			requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	};

	const wants = p => p.hasAttribute("ie8ctx2") || p.hasAttribute("ie8fade");
	const isSub = p => !!(p.parentNode && p.parentNode.localName === "menu" && p.parentNode.parentNode && p.parentNode.parentNode.localName === "menupopup");
	const topLevel = p => !!p && p.localName === "menupopup" && !p.__ie8fadeWarm && (p.hasAttribute("ie8fade") ? !isSub(p) : !(p.parentNode && p.parentNode.localName === "menu"));
	function onShowing(e) {
		const p = e.target;
		if (!topLevel(p)) return;
		// A menu whose window was parked at a near-clear alpha, but that is not going to be faded this time (the same popup serves
		// as an IE8 menu and as a plain one), gets its window back to full strength before it is shown, which is a moment after this.
		if (known.has(p)) setTimeout(() => {
			try { if (window.__ie8MenuFadeOff || !wants(p)) setWindowAlpha(known.get(p), 1); } catch (err) { /* ignore */ }
		}, 0);
		if (!window.__ie8MenuFadeOff) p.setAttribute(WAIT, "true");
	}
	function onShown(e) {
		const p = e.target;
		if (!topLevel(p)) return;
		if (!p.hasAttribute(WAIT)) {
			try { if (known.has(p)) setWindowAlpha(known.get(p), 1); } catch (err) { /* ignore */ }
			return;
		}
		let took = false;
		try {
			if (!window.__ie8MenuFadeOff && wants(p) && fadeEnabled(init())) took = fadeIn(p);
		} catch (err) { console.error("IE8 menu fade", err); }
		finally {
			if (!took) {
				p.removeAttribute(WAIT);   // otherwise fadeIn lifts it a frame later
				try { release(p); if (known.has(p)) setWindowAlpha(known.get(p), 1); } catch (err) { /* ignore */ }   // never leave a menu at the parked alpha
			}
		}
	}
	function onHiding(e) {
		const p = e.target;
		running.delete(p);
		if (p.removeAttribute) p.removeAttribute(WAIT);
		try { release(p); } catch (err) { /* ignore */ }
	}
	function onHidden(e) {
		const p = e.target;
		try { if (known.has(p)) setWindowAlpha(known.get(p), PARK); } catch (err) { /* the window is gone */ }
	}
	// Loading ctypes and declaring the functions takes tens of milliseconds, which, if it were done on the first menu, would let the
	// compositor put that menu's black first frame on screen before the window could be cloaked. So it is done up front.
	// The first translucent popup window of a session is slower to come up still (the compositor sets up its surface for it), so one
	// is shown once, as a 1 px menu in the corner of the screen, for a moment; then a real menu's window is not the first.
	function warmWindow() {
		try {
			if (document.querySelector("menupopup[state=open], panel[state=open]")) return;
			const pop = document.createXULElement("menupopup");
			pop.id = "ie8fade-warm";
			pop.setAttribute("ie8ctx2", "true");
			pop.setAttribute("style", "min-width: 1px !important; max-width: 1px !important; min-height: 1px !important; max-height: 1px !important; padding: 0 !important; margin: 0 !important; border: 0 !important; overflow: hidden !important;");
			pop.__ie8fadeWarm = true;
			(document.getElementById("mainPopupSet") || document.documentElement).appendChild(pop);
			pop.addEventListener("popupshown", () => pop.hidePopup(), { once: true });
			pop.addEventListener("popuphidden", () => pop.remove(), { once: true });
			pop.openPopupAtScreen(0, 0, false);
		} catch (e) { /* not essential */ }
	}
	const warm = () => { try { fadeEnabled(init()); } catch (e) { /* the menu will try again */ } setTimeout(warmWindow, 500); };
	if (window.requestIdleCallback) window.requestIdleCallback(warm, { timeout: 3000 }); else setTimeout(warm, 1000);
	window.addEventListener("popupshowing", onShowing, false);
	window.addEventListener("popupshown", onShown, false);
	window.addEventListener("popuphiding", onHiding, false);
	window.addEventListener("popuphidden", onHidden, false);
	window.addEventListener("unload", () => {
		window.removeEventListener("popupshowing", onShowing, false);
		window.removeEventListener("popupshown", onShown, false);
		window.removeEventListener("popuphiding", onHiding, false);
		window.removeEventListener("popuphidden", onHidden, false);
	}, { once: true });
})();
