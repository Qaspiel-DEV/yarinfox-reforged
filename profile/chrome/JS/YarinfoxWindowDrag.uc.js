// ==UserScript==
// @name			Yarinfox window drag
// @description 	Drag the window by empty toolbar/tab-strip space, double-click it to maximize or restore, and right-click the glass for the real Windows system menu. With the native title bar on, the browser ignores -moz-window-dragging, so this does it in script.
// @include			main
// ==/UserScript==

(function() {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__yfrWindowDrag) return;
	window.__yfrWindowDrag = true;

	const INTERACTIVE = "toolbarbutton, toolbaritem, .tabbrowser-tab, tab, input, textbox, menulist, menu, menuitem, button, " +
		".titlebar-button, .titlebar-buttonbox, scrollbar, splitter, resizer, #urlbar, #searchbar, #urlbar-container, #search-container";

	// Some toolbar buttons (the history dropdown, for one) have a hit box much larger than what is drawn, so the glass around them belongs to the button.
	// Only the drawn part (icon, text, arrow) counts as the button; the rest of its box counts as glass.
	function overArt(btn, e) {
		// the split buttons (Home, Print, Feeds) draw their arrow half as a background, not as a part, so the whole button counts
		if (btn.matches("#home-button, #print-button, [id^='_a9c2ad37-e940-4892-8dce-cd73c6cbbc0c_']")) return true;
		const parts = btn.querySelectorAll(".toolbarbutton-icon, .toolbarbutton-text, .toolbarbutton-menu-dropmarker, image, label");
		if (!parts.length) return true;
		for (const p of parts) {
			let r = p.getBoundingClientRect();
			// the history dropdown's icon image is a 24x29 box with a small arrow in the middle: only the middle counts
			if (btn.id == "history-panelmenu" && r.width > 14 && r.height > 14) {
				const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
				r = { left: cx - 7, right: cx + 7, top: cy - 7, bottom: cy + 7, width: 14, height: 14 };
			}
			if (r.width && r.height && e.clientX >= r.left - 3 && e.clientX <= r.right + 3 && e.clientY >= r.top - 3 && e.clientY <= r.bottom + 3) return true;
		}
		return false;
	}

	function isBlank(e) {
		const t = e.target;
		if (!t || !t.closest) return false;
		if (document.documentElement.hasAttribute("customizing")) return false;
		if (!t.closest("#navigator-toolbox")) return false;
		// The double-arrow (chevron) button of the Favorites bar: its whole box, drawn or not, is never glass (no drag, no maximize
		// by double-click, no press that opens its menu and lets it go again). A hidden chevron has no box, so nothing changes then.
		if (t.closest("#PlacesChevron")) return false;
		const hit = t.closest(INTERACTIVE);
		if (!hit) return true;
		// The Favorites bar's own item (it spans all the free width of the bar): anything in it that is not a bookmark, folder or button is empty space.
		if (hit.id == "personal-bookmarks" || hit.id == "PlacesToolbar") {
			return !t.closest("toolbarbutton, menu, menuitem, .bookmark-item, #PlacesChevron");
		}
		return hit.localName == "toolbarbutton" && !hit.closest(".tabbrowser-tab, tab") && !overArt(hit, e);
	}

	const box = document.getElementById("navigator-toolbox");
	if (!box) return;
	let drag = null;

	// On the glass (the address bar row) a drag is handed to Windows as a real title bar drag: Aero Snap, being pulled down from the top edge,
	// restoring a maximized window and the stop at the top of the screen all behave exactly as on the title bar.
	// On the other empty space (tab row, command bar) the window is moved by script: no Aero Snap, but a window let go above the top of the screen
	// goes back to the top edge as on the title bar. A maximized window is not restored by pulling it from there (double-click does that).
	box.addEventListener("pointerdown", e => {
		if (e.button !== 0 || !isBlank(e)) return;
		if (e.target.closest("toolbarbutton")) e.preventDefault(); // glass inside a button's box: no menu opening on the press
		if (window.windowState == window.STATE_FULLSCREEN) return;
		const glass = !!e.target.closest("#nav-bar") && Services.appinfo.OS == "WINNT";
		// Off the glass, a maximized window is not pulled out by dragging: the pointer would jump onto the glass. Double-click still restores it.
		if (!glass && window.windowState == window.STATE_MAXIMIZED) return;
		drag = { id: e.pointerId, glass, sx: e.screenX, sy: e.screenY, wx: window.screenX, wy: window.screenY, moved: false };
		try { box.setPointerCapture(e.pointerId); } catch (ex) {}
	});

	function nativeMove(e) {
		const a = api(), w = hwnd();
		if (!w) return false;
		const dpr = window.devicePixelRatio || 1;
		const x = Math.round(e.screenX * dpr), y = Math.round(e.screenY * dpr);
		a.ReleaseCapture();
		a.PostMessageW(w, 0x00A1, 2, (((y & 0xFFFF) << 16) | (x & 0xFFFF)) >>> 0); // WM_NCLBUTTONDOWN, HTCAPTION
		return true;
	}

	box.addEventListener("pointermove", e => {
		if (!drag || e.pointerId !== drag.id) return;
		if (!(e.buttons & 1)) { drag = null; return; }
		const dx = e.screenX - drag.sx, dy = e.screenY - drag.sy;
		if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
		drag.moved = true;
		e.preventDefault();
		if (drag.glass) {
			let ok = false;
			try { ok = nativeMove(e); } catch (ex) { Cu.reportError(ex); }
			if (ok) {
				try { box.releasePointerCapture(e.pointerId); } catch (ex) {}
				drag = null;
				return;
			}
			drag.glass = false; // no native route: fall back to moving by script
		}
		if (window.windowState == window.STATE_MAXIMIZED) {
			// pulled out of the maximized state: the window comes back at its normal size with the pointer at the same relative spot on it
			const frac = (e.screenX - window.screenX) / Math.max(1, window.outerWidth);
			window.restore();
			drag.wx = Math.round(e.screenX - frac * window.outerWidth);
			drag.wy = Math.round(e.screenY - 15);
			drag.sx = e.screenX; drag.sy = e.screenY;
			return;
		}
		window.moveTo(drag.wx + dx, drag.wy + dy);
	});

	// Like the title bar: a window let go with its top above the screen is put back at the top edge at once.
	function settle() {
		const top = (window.screen && window.screen.availTop) || 0;
		if (window.screenY < top) window.moveTo(window.screenX, top);
	}

	function end(e) {
		if (!drag || e.pointerId !== drag.id) return;
		try { box.releasePointerCapture(e.pointerId); } catch (ex) {}
		const moved = drag.moved;
		drag = null;
		if (moved) settle();
	}
	box.addEventListener("pointerup", end);
	box.addEventListener("pointercancel", end);

	box.addEventListener("dblclick", e => {
		if (e.button !== 0 || !isBlank(e)) return;
		if (window.windowState == window.STATE_MAXIMIZED) window.restore();
		else window.maximize();
	});

	// Real Windows system menu (Restore, Move, Size, Minimize, Maximize, Close) on right-click of empty space.
	let u32 = null, fn = null;
	function api() {
		if (fn) return fn;
		const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
		u32 = ctypes.open("user32.dll");
		const A = ctypes.winapi_abi, P = ctypes.uintptr_t, I = ctypes.int32_t, U = ctypes.uint32_t;
		fn = {
			ctypes,
			GetSystemMenu: u32.declare("GetSystemMenu", A, P, P, I),
			EnableMenuItem: u32.declare("EnableMenuItem", A, I, P, U, U),
			TrackPopupMenu: u32.declare("TrackPopupMenu", A, I, P, U, I, I, I, P, P),
			PostMessageW: u32.declare("PostMessageW", A, I, P, U, P, P),
			SetForegroundWindow: u32.declare("SetForegroundWindow", A, I, P),
			ReleaseCapture: u32.declare("ReleaseCapture", A, I),
		};
		return fn;
	}

	function hwnd() {
		const h = window.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle;
		return h ? parseInt(h, 16) : 0;
	}

	function showSystemMenu(e) {
		const a = api(), w = hwnd();
		if (!w) return false;
		const menu = a.GetSystemMenu(w, 0);
		if (!menu) return false;
		const max = window.windowState == window.STATE_MAXIMIZED;
		const min = window.windowState == window.STATE_MINIMIZED;
		const en = (cmd, on) => a.EnableMenuItem(menu, cmd, on ? 0 : 3); // MF_BYCOMMAND | MF_ENABLED / MF_GRAYED|MF_DISABLED
		en(0xF120, max || min);  // SC_RESTORE
		en(0xF010, !max);        // SC_MOVE
		en(0xF000, !max);        // SC_SIZE
		en(0xF020, !min);        // SC_MINIMIZE
		en(0xF030, !max);        // SC_MAXIMIZE
		en(0xF060, true);        // SC_CLOSE
		const dpr = window.devicePixelRatio || 1;
		a.SetForegroundWindow(w);
		// TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_NONOTIFY
		const cmd = a.TrackPopupMenu(menu, 0x0100 | 0x0002 | 0x0080, Math.round(e.screenX * dpr), Math.round(e.screenY * dpr), 0, w, 0);
		if (cmd) a.PostMessageW(w, 0x0112, cmd, 0); // WM_SYSCOMMAND
		return true;
	}

	box.addEventListener("contextmenu", e => {
		if (!isBlank(e)) return;
		// only the glass (the address bar row) gets the system menu; empty space on the white rows keeps its normal toolbar menu
		if (!e.target.closest("#nav-bar")) return;
		if (Services.appinfo.OS != "WINNT") return;
		let ok = false;
		try { ok = showSystemMenu(e); } catch (ex) { Cu.reportError(ex); }
		if (ok) {
			e.preventDefault();
			e.stopPropagation();
		}
	}, true);
})();
