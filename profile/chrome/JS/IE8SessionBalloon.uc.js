// ==UserScript==
// @name			IE8 Session Balloon and Tab Tooltip
// @description 	Turns off the tab hover preview card (IE8 shows a plain tooltip) and shows an IE8-style information bar when a session is restored.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const TEXT = "Windows Internet Explorer restored your last browsing session.";

	// IE8 asks its questions in separate Windows dialog boxes, not in a panel laid over the page.
	// 1) web-page and tab prompts: with tab-modal prompts off they are real window dialogs
	try {
		Services.prefs.setBoolPref("prompts.tab_modal.enabled", false);
	} catch (e) {
		console.error("IE8 session balloon: dialog pref", e);
	}
	// 2) the browser's own questions (and those of about: pages such as "Restart to clear startup cache?") use an
	//    in-window dialog box (gDialogBox). IE8 asks these as real Windows task dialogs: no question-mark icon,
	//    the question as a blue main instruction, and the choices as command links with green arrows.
	//    This calls the same Windows TaskDialog that IE8 uses; anything it cannot show falls back to a plain window dialog.
	const TITLE = "Windows Internet Explorer";
	let TaskDialogIndirect = null;
	try {
		const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
		window._ie8ctypes = ctypes;
		TaskDialogIndirect = ctypes.open("comctl32.dll").declare(
			"TaskDialogIndirect", ctypes.winapi_abi, ctypes.int32_t,
			ctypes.voidptr_t, ctypes.int32_t.ptr, ctypes.int32_t.ptr, ctypes.int32_t.ptr
		);
	} catch (e) {
		console.error("IE8 session balloon: TaskDialog unavailable", e);
	}

	function getArg(args, name, fallback) {
		try { return args.getProperty(name); } catch (e) { return fallback; }
	}

	function plain(s) {
		return String(s ?? "").replace(/&(?!\s)/g, "");
	}

	function showTaskDialog(args) {
		const ctypes = window._ie8ctypes;
		if (!TaskDialogIndirect || !ctypes) return false;
		const type = getArg(args, "promptType", "");
		if (!["alert", "alertCheck", "confirm", "confirmCheck", "confirmEx"].includes(type)) return false;

		let title = plain(getArg(args, "title", ""));
		let text = plain(getArg(args, "text", ""));
		// the question is the main instruction; a page's own alert text (title like "example.com says") becomes the instruction itself
		let instruction = title, content = text;
		if (!title || /javascript|says|^about:|^https?:/i.test(title)) { instruction = text; content = ""; }

		let labels = [];
		let common = 0;
		let asLinks = false;
		if (type === "confirmEx") {
			for (let i = 0; i < 4; i++) {
				const l = getArg(args, "button" + i + "Label", null);
				if (l) labels.push({ label: plain(l), index: i });
			}
			asLinks = labels.length >= 2;
			if (labels.length === 1) common = 0x1; // a lone OK-style button
		} else if (type === "confirm" || type === "confirmCheck") {
			common = 0x1 | 0x8; // OK + Cancel
		} else {
			common = 0x1; // OK
		}
		const checkLabel = plain(getArg(args, "checkLabel", ""));
		const checked = !!getArg(args, "checked", false);

		// TASKDIALOGCONFIG is declared with 1-byte packing, so it is filled in byte by byte (x64 layout, 160 bytes)
		const keep = [];
		const wide = s => {
			// a NUL-terminated UTF-16 copy that stays alive until the call returns
			s = String(s);
			const a = ctypes.jschar.array(s.length + 1)();
			for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
			a[s.length] = 0;
			keep.push(a);
			return ctypes.cast(a.addressOfElement(0), ctypes.voidptr_t);
		};
		const cfg = ctypes.uint8_t.array(160)();
		const u32 = (off, v) => { ctypes.cast(cfg.addressOfElement(off), ctypes.uint32_t.ptr).contents = v; };
		const ptr = (off, p) => { ctypes.cast(cfg.addressOfElement(off), ctypes.voidptr_t.ptr).contents = p; };

		let flags = 0x8 /* allow Esc / the close button */ | 0x1000 /* centre on the window */ | 0x1000000 /* size to content */;
		if (asLinks) flags |= 0x10; /* command links (green arrows) */
		if (checkLabel && checked) flags |= 0x100;

		u32(0, 160);
		try {
			const handle = window.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle;
			if (handle) ptr(4, ctypes.voidptr_t(ctypes.UInt64("0x" + handle)));
		} catch (e) { /* no parent window: the dialog is simply not centred on the browser */ }
		u32(20, flags);
		u32(24, common);
		ptr(28, wide(TITLE));
		// no main icon at all (offset 36 stays null)
		ptr(44, wide(instruction));
		if (content) ptr(52, wide(content));
		if (asLinks) {
			const btn = ctypes.uint8_t.array(12 * labels.length)();
			labels.forEach((l, i) => {
				ctypes.cast(btn.addressOfElement(i * 12), ctypes.int32_t.ptr).contents = 100 + i;
				ctypes.cast(btn.addressOfElement(i * 12 + 4), ctypes.voidptr_t.ptr).contents = wide(l.label);
			});
			keep.push(btn);
			u32(60, labels.length);
			ptr(64, ctypes.cast(btn.address(), ctypes.voidptr_t));
			const def = Number(getArg(args, "defaultButtonNum", 0)) || 0;
			u32(72, 100 + Math.min(def, labels.length - 1));
		}
		if (checkLabel) ptr(92, wide(checkLabel));

		const pressed = ctypes.int32_t(0), radio = ctypes.int32_t(0), verified = ctypes.int32_t(0);
		const hr = TaskDialogIndirect(ctypes.cast(cfg.address(), ctypes.voidptr_t), pressed.address(), radio.address(), verified.address());
		if (hr !== 0) return false;

		const id = pressed.value;
		let clicked;
		if (asLinks) clicked = id >= 100 ? labels[id - 100].index : 1;
		else clicked = (id === 1 || id === 6) ? 0 : 1; // OK / Yes = first button, Cancel / closed = second
		if (type === "alert" || type === "alertCheck") clicked = 0;
		args.setProperty("buttonNumClicked", clicked);
		args.setProperty("checked", !!verified.value);
		args.setProperty("ok", clicked === 0);
		return true;
	}

	try {
		const box = window.gDialogBox;
		if (box && typeof box.open === "function" && !box._ie8Patched) {
			const original = box.open.bind(box);
			box.open = function (uri, args, ...rest) {
				if (/\/(commonDialog|selectDialog)\.xhtml$/.test(String(uri))) {
					return new Promise(resolve => {
						let done = false;
						try { done = showTaskDialog(args); } catch (e) { console.error("IE8 session balloon: task dialog", e); }
						if (!done) {
							try {
								Services.ww.openWindow(window, uri, "_blank", "centerscreen,chrome,modal,titlebar", args);
							} catch (e) {
								console.error("IE8 session balloon: window dialog", e);
							}
						}
						resolve();
					});
				}
				return original(uri, args, ...rest);
			};
			box._ie8Patched = true;
		}
	} catch (e) {
		console.error("IE8 session balloon: dialog box patch", e);
	}
	// IE8 has no thumbnail card on tab hover, only the standard tooltip
	try {
		Services.prefs.setBoolPref("browser.tabs.hoverPreview.enabled", false);
	} catch (e) {
		console.error("IE8 session balloon: tab preview pref", e);
	}

	// Real IE8 shows no notice after a session is restored (only the "closed unexpectedly" dialog before it),
	// so this deliberately does nothing. It stays defined because Tools > Reopen Last Browsing Session calls it.
	function balloon() {}
	window.ie8SessionBalloon = balloon; // also used by Tools > Reopen Last Browsing Session

	// restored automatically after an unexpected close, or when the Restore button on the restore page is used
	const observer = { observe() { setTimeout(balloon, 500); } };
	for (const topic of ["sessionstore-browser-state-restored", "sessionstore-last-session-re-save"]) {
		try { Services.obs.addObserver(observer, topic); } catch (e) { /* ignore */ }
	}
	window.addEventListener("unload", () => {
		for (const topic of ["sessionstore-browser-state-restored", "sessionstore-last-session-re-save"]) {
			try { Services.obs.removeObserver(observer, topic); } catch (e) { /* ignore */ }
		}
	}, { once: true });

	try {
		const { SessionStartup } = ChromeUtils.importESModule("resource:///modules/sessionstore/SessionStartup.sys.mjs");
		if (SessionStartup.sessionType === SessionStartup.RECOVER_SESSION) {
			window.addEventListener("load", () => setTimeout(balloon, 3000), { once: true });
		}
	} catch (e) { /* not available: the observers above still cover manual restores */ }

	// IE8 after an unexpected close: a task dialog asks whether to restore the last session
	// (no automatic restore, no notice afterwards).
	try {
		// from the next start on, Nocturne itself must not restore a crashed session silently
		Services.prefs.setBoolPref("browser.sessionstore.resume_from_crash", false);
	} catch (e) { /* ignore */ }
	try {
		const { SessionStartup } = ChromeUtils.importESModule("resource:///modules/sessionstore/SessionStartup.sys.mjs");
		const { SessionStore } = ChromeUtils.importESModule("resource:///modules/sessionstore/SessionStore.sys.mjs");
		SessionStartup.onceInitialized.then(() => {
			if (SessionStartup._ie8Prompted) return;
			SessionStartup._ie8Prompted = true;
			// the crashed session is either kept as "last session" or, when the start page overrides it,
			// held back as the startup state
			const held = SessionStartup.state && SessionStartup.state.windows && SessionStartup.state.windows.length;
			if (!SessionStartup.previousSessionCrashed || !(SessionStore.canRestoreLastSession || held)) return;
			setTimeout(() => {
				const props = {
					promptType: "confirmEx",
					title: "",
					text: "Your last browsing session closed unexpectedly",
					button0Label: "Restore your last session\nReopens all tabs that were open when your browser closed.",
					button1Label: "Go to your home page",
					defaultButtonNum: 0
				};
				const args = {
					getProperty(name) { if (name in props) return props[name]; throw new Error("no property " + name); },
					setProperty(name, value) { props[name] = value; }
				};
				let shown = false;
				try { shown = showTaskDialog(args); } catch (e) { console.error("IE8 session restore dialog", e); }
				if (shown && props.buttonNumClicked === 0) {
					try {
						if (SessionStore.canRestoreLastSession) SessionStore.restoreLastSession();
						else SessionStore.setBrowserState(JSON.stringify(SessionStartup.state));
					} catch (e) { console.error("IE8 session restore", e); }
				}
			}, 1500);
		});
	} catch (e) {
		console.error("IE8 session restore prompt", e);
	}

	// IE8 when a tab's page crashes: the tab is closed and reopened by itself, and a balloon drops from the tab:
	// "This tab has been recovered / A problem with this webpage caused Internet Explorer to close and reopen the tab."
	function tabRecoveredBalloon(tab) {
		(async () => {
			try {
				const doc = document;
				const NS = "http://www.w3.org/1999/xhtml";
				doc.getElementById("ie8-tab-balloon")?.remove();
				// the balloon is IE8's own: pixels (shape, shadow, gradient, icon, text, X) captured from IE8 itself
				const dir = PathUtils.join(PathUtils.profileDir, "chrome");
				const load = async name => URL.createObjectURL(new Blob([await IOUtils.read(PathUtils.join(dir, name))], { type: "image/png" }));
				const normal = await load("IE8TabBalloon.png");
				const hover = await load("IE8TabBalloonHover.png");
				const div = doc.createElementNS(NS, "div");
				div.id = "ie8-tab-balloon";
				div.style.cssText = "position:fixed;z-index:2147483000;width:484px;height:77px;opacity:0;transition:opacity .15s linear;" +
					"background:url(" + normal + ") no-repeat 0 0;image-rendering:pixelated;-moz-user-select:none;user-select:none;";
				const x = doc.createElementNS(NS, "div");
				x.style.cssText = "position:absolute;left:452px;top:26px;width:17px;height:16px;";
				div.appendChild(x);
				// the tip points at the tab: IE8 puts it 61px in from the tab's left edge, just under the tab strip
				const rect = tab.getBoundingClientRect();
				div.style.left = Math.round(rect.left + 61 - 17) + "px";
				div.style.top = Math.round(rect.bottom + 2) + "px";
				doc.documentElement.appendChild(div);
				const close = () => {
					div.style.opacity = "0";
					setTimeout(() => { div.remove(); URL.revokeObjectURL(normal); URL.revokeObjectURL(hover); }, 200);
				};
				x.addEventListener("mouseenter", () => { div.style.backgroundImage = "url(" + hover + ")"; });
				x.addEventListener("mouseleave", () => { div.style.backgroundImage = "url(" + normal + ")"; });
				x.addEventListener("click", close);
				requestAnimationFrame(() => requestAnimationFrame(() => { div.style.opacity = "1"; }));
				setTimeout(close, 6000);
			} catch (e) {
				console.error("IE8 tab balloon", e);
			}
		})();
	}
	window.ie8TabRecoveredBalloon = tabRecoveredBalloon;
	try {
		const { SessionStore } = ChromeUtils.importESModule("resource:///modules/sessionstore/SessionStore.sys.mjs");
		window.addEventListener("oop-browser-crashed", event => {
			try {
				if (event.detail && event.detail.isTopFrame === false) return;
				const tab = gBrowser.getTabForBrowser(event.target);
				if (!tab) return;
				// IE8 closes and reopens the tab by itself instead of showing a crash page
				setTimeout(() => {
					try { SessionStore.reviveCrashedTab(tab); } catch (e) { console.error("IE8 tab recover", e); }
					setTimeout(() => tabRecoveredBalloon(tab), 400);
				}, 150);
			} catch (e) {
				console.error("IE8 tab crash handler", e);
			}
		}, true);
	} catch (e) {
		console.error("IE8 tab balloon setup", e);
	}
})();
