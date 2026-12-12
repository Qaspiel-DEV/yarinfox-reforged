// ==UserScript==
// @name			IE8 Suggested Sites flyout position
// @description 	IE8's Suggested Sites flyout hung from the left edge of its button, directly under it. Firefox hangs an extension panel from the button's icon, so the panel is moved to the button's left edge each time it opens.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (window.__ie8SuggestedSitesFlyout) return;
	window.__ie8SuggestedSitesFlyout = true;

	const isFlyout = (panel) => panel && panel.id === "customizationui-widget-panel" && String(panel.getAttribute("viewId") || "").includes("suggestedsites");

	// IE8's flyout appeared in place at once: no fade or slide (which also ended in a small jump to its final spot).
	document.addEventListener("popupshowing", function (ev) {
		if (!isFlyout(ev.target)) return;
		ev.target.setAttribute("animate", "false");
		ev.target.style.opacity = "0";   // not drawn until it has been moved to its place (it would first show a few pixels off)
	}, true);

	document.addEventListener("popuphidden", function (ev) {
		if (ev.target && ev.target.id === "customizationui-widget-panel") ev.target.style.opacity = "";
	}, true);

	// The panel is created the first time an extension panel opens, so listen on the document for it.
	document.addEventListener("popupshown", function (ev) {
		const panel = ev.target;
		if (!isFlyout(panel)) return;
		let a = panel.anchorNode;
		a = (a && a.closest && a.closest("toolbarbutton")) || a;
		if (!a || !a.getBoundingClientRect) return;
		// the panel's frame has a 1px border: its outer edge meets the button's left edge, just below the button
		const place = () => {
			try { panel.moveToAnchor(a, "bottomleft topleft", 0, 0, true); }
			catch (e) {
				const r = a.getBoundingClientRect();
				panel.moveTo(Math.round(window.mozInnerScreenX + r.left), Math.round(window.mozInnerScreenY + r.bottom));
			}
		};
		place();
		setTimeout(place, 0);
		setTimeout(() => { place(); panel.style.opacity = ""; }, 40);
		setTimeout(place, 150);   // once the panel has settled at the size of its page
	}, true);
})();
