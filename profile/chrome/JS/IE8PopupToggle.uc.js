// ==UserScript==
// @name			IE8 popup toggle
// @description 	Pressing a button while its menu is down closes the menu, as in IE8. The press rolls the menu up first, and the click that follows used to open it again (Home, Print and Feeds arrows, search providers, recent pages, tab list).
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8popuptoggle) return;
	window.__ie8popuptoggle = true;

	let down = { t: 0, target: null };
	document.addEventListener("mousedown", e => { down = { t: Date.now(), target: e.target }; }, true);
	// the popup's own id decides; every popup this theme builds for a button starts with "ie8"
	document.addEventListener("popuphiding", e => {
		const p = e.target;
		if (p && p.id && /^ie8/.test(p.id) && p.localName === "menupopup") p._ie8HideAt = Date.now();
	}, true);

	const proto = window.XULPopupElement && window.XULPopupElement.prototype;
	if (!proto) return;
	const orig = proto.openPopup;
	proto.openPopup = function (anchor, ...rest) {
		try {
			if (this._ie8HideAt && Date.now() - this._ie8HideAt < 350 && Date.now() - down.t < 500 &&
				anchor && anchor.contains && down.target && anchor.contains(down.target)) {
				this._ie8HideAt = 0;
				return;
			}
		} catch (e) { /* fall through and open */ }
		return orig.call(this, anchor, ...rest);
	};
})();
