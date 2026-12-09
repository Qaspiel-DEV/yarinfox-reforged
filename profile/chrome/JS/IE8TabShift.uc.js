// ==UserScript==
// @name			IE8 tab row beside the docked Favorites pane
// @description 	While the Favorites Center is docked (pinned), IE8 lays the window out in two columns: the pane on the left and, to its right, the tab row with the command bar above the page. This moves the tab row to the right of the pane, and (with the Favorites bar shown) lifts the pane up beside the tab row. Floating panes are not affected.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8TabShift) return;
	window.__ie8TabShift = true;

	const $ = id => document.getElementById(id);
	// IE8: the first tab starts this far right of the page area's left edge
	const TAB_INSET = 11;
	// with only one tab there is no Quick Tabs button: IE8's tab then starts right at the page area's left edge
	const TAB_ONLY_INSET = 1;
	// ...but with the Favorites bar shown, IE8 keeps a gap of 9px between the pane line and the lone tab
	const TAB_ONLY_INSET_BAR = 10;
	let queued = false;

	const GROUP = ["tiptab_william_wong-browser-action", "alltabs-button", "tabbrowser-tabs"];
	function firstOfGroup() {
		for (const id of GROUP) {
			const e = $(id);
			if (!e) continue;
			const cs = getComputedStyle(e);
			if (cs.display !== "none" && cs.visibility !== "hidden" && e.getBoundingClientRect().width > 0) return e;
		}
		return null;
	}

	function apply() {
		queued = false;
		const root = document.documentElement;
		const box = $("sidebar-box"), tabs = $("tabbrowser-tabs"), tb = $("TabsToolbar"), bar = $("PersonalToolbar"), panels = $("tabbrowser-tabpanels");
		if (!box || !tabs || !tb || !panels) return;
		const docked = !box.hidden && !box.hasAttribute("ie8fc-float") && box.getBoundingClientRect().width > 0 && !root.hasAttribute("customizing");
		const barOn = !!bar && !bar.collapsed && bar.getAttribute("collapsed") !== "true" && getComputedStyle(bar).display !== "none";
		const want = docked ? (barOn ? "bar" : "nobar") : "";
		if (want) root.setAttribute("ie8fc-docked", want); else root.removeAttribute("ie8fc-docked");

		// The theme's own style sheet (a user sheet) outranks inline styles, so the amounts go in as variables that ie8fc.css uses.
		for (const e of document.querySelectorAll("[ie8fc-shift-first]")) e.removeAttribute("ie8fc-shift-first");
		root.style.setProperty("--ie8fc-tab-shift", "0px");
		root.style.setProperty("--ie8fc-pane-lift", "0px");
		if (docked) {
			// the group "TipTab button, Quick Tabs button, tab strip" moves as one: its first visible member starts TAB_INSET to the right of the page area
			const first = firstOfGroup();
			if (first) {
				first.setAttribute("ie8fc-shift-first", "");
				const natural = first.getBoundingClientRect().left;
				const left = panels.getBoundingClientRect().left + (first.id === "tabbrowser-tabs" ? (barOn ? TAB_ONLY_INSET_BAR : TAB_ONLY_INSET) : TAB_INSET);
				root.style.setProperty("--ie8fc-tab-shift", Math.max(0, Math.round(left - natural)) + "px");
			}
			// IE8: the pane starts at the Favorites bar's lower edge, or (bar hidden) two rows above the lower edge of the tab row (one row of it covers the tab row's bottom line)
			const target = barOn ? bar.getBoundingClientRect().bottom : tb.getBoundingClientRect().bottom - 2;
			const lift = Math.round(box.getBoundingClientRect().top - target);
			if (lift > 0) root.style.setProperty("--ie8fc-pane-lift", (-lift) + "px");
		}
	}
	const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
	window.ie8fcTabShift = schedule;

	function start() {
		const box = $("sidebar-box"), bar = $("PersonalToolbar"), tb = $("TabsToolbar");
		if (!box) return;
		const ro = new ResizeObserver(schedule);
		for (const e of [box, bar, tb, $("tabbrowser-tabpanels"), ...GROUP.map($)]) if (e) ro.observe(e);
		const mo = new MutationObserver(schedule);
		for (const e of [box, bar]) if (e) mo.observe(e, { attributes: true, attributeFilter: ["hidden", "collapsed", "ie8fc-float", "width", "inactive"] });
		mo.observe(document.documentElement, { attributes: true, attributeFilter: ["customizing", "sizemode"] });
		window.addEventListener("resize", schedule);
		schedule();
		for (const ms of [500, 1500, 4000]) setTimeout(schedule, ms);
	}
	if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
})();
