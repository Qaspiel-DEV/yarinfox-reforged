// ==UserScript==
// @name			IE8 Recent Pages
// @description 	The small arrow beside Back / Forward opens IE8's "Recent Pages" menu: this tab's own page history (newest first, current page ticked and bold), then History. It replaces the Firefox history panel.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const MAX_ENTRIES = 9;   // how many pages the menu lists
	const MAX_CHARS = 39;    // IE8 cuts long titles at this length, without an ellipsis

	function start() {
		const btn = document.getElementById("history-panelmenu");
		const popupSet = document.getElementById("mainPopupSet");
		if (!btn || !popupSet || btn.dataset.ie8Recent) return;
		btn.dataset.ie8Recent = "true";

		const popup = document.createXULElement("menupopup");
		popup.id = "ie8-recent-pages";
		popupSet.appendChild(popup);

		function history() {
			try {
				return gBrowser.selectedBrowser.browsingContext?.sessionHistory;
			} catch (e) {
				return null;
			}
		}

		function item(label, cls) {
			const mi = document.createXULElement("menuitem");
			mi.setAttribute("label", label);
			mi.className = "menuitem-iconic " + cls;
			return mi;
		}

		function fill() {
			popup.textContent = "";
			const sh = history();
			const count = sh?.count || 0;
			const current = sh ? sh.index : -1;

			// newest first, so pages you could go forward to are on top and the oldest is at the bottom
			let order = [];
			for (let i = count - 1; i >= 0; i--) order.push(i);
			if (order.length > MAX_ENTRIES) {
				const at = Math.max(0, order.indexOf(current));
				const start = Math.min(Math.max(0, at - Math.floor(MAX_ENTRIES / 2)), order.length - MAX_ENTRIES);
				order = order.slice(start, start + MAX_ENTRIES);
			}

			for (const i of order) {
				let title = "";
				try {
					const e = sh.getEntryAtIndex(i);
					title = (e.title || "").trim() || e.URI?.spec || "";
				} catch (e) { /* entry gone */ }
				if (title.length > MAX_CHARS) title = title.slice(0, MAX_CHARS).trimEnd();
				const kind = i === current ? "ie8-current" : i < current ? "ie8-back" : "ie8-fwd";
				const mi = item(title, "ie8-recent-item " + kind);
				if (i === current) {
					mi.setAttribute("type", "checkbox");
					mi.setAttribute("checked", "true");
					mi.setAttribute("autocheck", "false");
				}
				mi.addEventListener("command", () => {
					if (i !== current) gBrowser.selectedBrowser.gotoIndex(i);
				});
				popup.appendChild(mi);
			}

			popup.appendChild(document.createXULElement("menuseparator"));
			const hist = item("History", "ie8-recent-history");
			hist.setAttribute("acceltext", "Ctrl+Shift+H");
			hist.addEventListener("command", () => SidebarController.show("viewHistorySidebar"));
			popup.appendChild(hist);
		}

		function open() {
			if (btn.hasAttribute("disabled")) return;
			fill();
			const nav = document.getElementById("nav-bar");
			const b = btn.getBoundingClientRect();
			// IE8 puts the menu against the left edge of the window, directly under the toolbar row
			const dx = -Math.round(b.left);
			const dy = nav ? Math.round(nav.getBoundingClientRect().bottom - b.bottom) : 0;
			popup.openPopup(btn, "after_start", dx, dy);
		}

		// the theme draws its pressed look from the [open] attribute of this button
		popup.addEventListener("popupshown", () => btn.setAttribute("open", "true"));
		popup.addEventListener("popuphidden", () => btn.removeAttribute("open"));

		// take over the button: open this menu instead of Firefox's history panel
		const block = ev => {
			ev.stopImmediatePropagation();
			ev.preventDefault();
		};
		btn.addEventListener("mousedown", ev => { if (ev.button === 0) block(ev); }, true);
		btn.addEventListener("click", ev => {
			if (ev.button !== 0) return;
			block(ev);
			if (popup.state === "open" || popup.state === "showing") popup.hidePopup();
			else open();
		}, true);
		btn.addEventListener("command", block, true);
		btn.addEventListener("keypress", ev => {
			if (ev.key === "Enter" || ev.key === " " || ev.key === "ArrowDown") { block(ev); open(); }
		}, true);
	}

	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
		start();
	} else {
		window.addEventListener("load", () => setTimeout(start, 500), { once: true });
	}
})();
