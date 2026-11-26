// ==UserScript==
// @name			IE8 status bar extension order
// @description 	Right-click an extension button on the status bar: "Move Left" / "Move Right" change its position (saved with the status bar's placements).
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8sbMove) return;
	window.__ie8sbMove = true;

	const AREA = "addonbar";
	const POPUPS = ["unified-extensions-context-menu", "toolbar-context-menu"];

	function widgetIdOf(node) {
		for (let n = node; n && n.id !== AREA; n = n.parentNode) {
			if (n.id && /-browser-action$/.test(n.id) && n.parentNode && (n.parentNode.id === AREA || n.parentNode.closest?.("#" + AREA))) return n.id;
			if (n.getAttribute && n.getAttribute("widget-id") && /-browser-action$/.test(n.getAttribute("widget-id"))) return n.getAttribute("widget-id");
		}
		return null;
	}

	function setup(popup) {
		if (popup.__ie8sb) return;
		popup.__ie8sb = true;
		const mk = (id, label, dir) => {
			const m = document.createXULElement("menuitem");
			m.id = id; m.setAttribute("label", label); m.hidden = true;
			m.addEventListener("command", () => {
				const wid = m._wid; if (!wid) return;
				const ids = CustomizableUI.getWidgetIdsInArea(AREA);
				const i = ids.indexOf(wid), to = i + dir;
				if (i < 0 || to < 0 || to >= ids.length) return;
				// CustomizableUI inserts before the widget at the given index of the list as it was, so moving right needs one more
				CustomizableUI.moveWidgetWithinArea(wid, dir > 0 ? to + 1 : to);
			});
			return m;
		};
		const sep = document.createXULElement("menuseparator"); sep.hidden = true;
		const left = mk(popup.id + "-ie8sb-left", "Move Left", -1), right = mk(popup.id + "-ie8sb-right", "Move Right", 1);
		popup.append(sep, left, right);
		popup.addEventListener("popupshowing", e => {
			if (e.target !== popup) return;
			const wid = widgetIdOf(popup.triggerNode);
			const show = !!wid && CustomizableUI.getAreaType(AREA) !== null && CustomizableUI.getWidgetIdsInArea(AREA).includes(wid);
			sep.hidden = left.hidden = right.hidden = !show;
			left._wid = right._wid = show ? wid : null;
			if (show) {
				const ids = CustomizableUI.getWidgetIdsInArea(AREA), i = ids.indexOf(wid);
				left.disabled = i <= 0;
				right.disabled = i >= ids.length - 1;
			}
		});
	}

	for (const id of POPUPS) {
		const p = document.getElementById(id);
		if (p) setup(p);
	}
	// the unified-extensions menu may be created lazily
	document.addEventListener("popupshowing", e => { if (POPUPS.includes(e.target.id)) setup(e.target); }, true);
})();
