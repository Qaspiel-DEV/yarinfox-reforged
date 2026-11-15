// ==UserScript==
// @name			IE8 History Pane
// @description 	IE8's History pane: a "Search History" button and a "View" dropdown (By Date, By Site, By Most Visited, By Order Visited Today). Search results and the Today list are newest first.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	const HTML = "http://www.w3.org/1999/xhtml";
	const SIDEBAR_ID = "viewHistorySidebar";
	const VIEWS = [
		{ id: "byday", sort: "day", label: "By Date" },
		{ id: "bysite", sort: "site", label: "By Site" },
		{ id: "byvisited", sort: "visited", label: "By Most Visited" },
		{ id: "bytoday", sort: "today", label: "By Order Visited Today" },
	];

	async function patch(win) {
		const doc = win.document;
		if (!doc || doc.documentElement?.getAttribute("ie8-history") === "1") return;
		const view = doc.getElementById("viewButton");
		const box = doc.getElementById("search-box");
		const tree = doc.getElementById("historyTree");
		const bar = doc.getElementById("sidebar-search-container");
		if (!view || !box || !tree || !bar || typeof win.searchHistory !== "function") return;
		doc.documentElement.setAttribute("ie8-history", "1");

		// let Firefox's own label translation finish first so it cannot overwrite the labels below
		try { await doc.l10n?.ready; } catch (e) { /* no l10n */ }

		const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
		const NHQO = Ci.nsINavHistoryQueryOptions;
		const NHQ = Ci.nsINavHistoryQuery;
		let searching = false;

		// ---- one dropdown, as in IE8: View By Date / Site / Most Visited / Order Visited Today, then Search History ----
		const popup = view.querySelector("menupopup");
		popup.textContent = "";
		for (const v of VIEWS) {
			const mi = doc.createXULElement("menuitem");
			mi.id = v.id;
			mi.setAttribute("type", "radio");
			mi.setAttribute("label", "View " + v.label);
			popup.appendChild(mi);
		}
		popup.appendChild(doc.createXULElement("menuseparator"));
		const searchItem = doc.createXULElement("menuitem");
		searchItem.id = "bysearch";
		searchItem.setAttribute("type", "radio"); // same layout as the views above (never ticked)
		searchItem.setAttribute("label", "Search History");
		// IE8's list is as wide as the box it drops from
		popup.addEventListener("popupshowing", () => {
			popup.style.minWidth = Math.round(view.getBoundingClientRect().width) + "px";
		});
		popup.appendChild(searchItem);

		function setView(sort) {
			if (!VIEWS.some(v => v.sort === sort)) sort = "day";
			win.gHistoryGrouping = sort;
			view.setAttribute("selectedsort", sort);
			for (const v of VIEWS) {
				const mi = doc.getElementById(v.id);
				if (v.sort === sort) mi.setAttribute("checked", "true");
				else mi.removeAttribute("checked");
			}
			view.setAttribute("label", "View " + VIEWS.find(v => v.sort === sort).label);
		}
		view.removeAttribute("data-l10n-id");
		view.removeAttribute("accesskey");
		setView(view.getAttribute("selectedsort"));
		// text at the left of the bar (XUL's own pack="center" cannot be overridden from CSS)
		for (const e of [view, ...view.querySelectorAll(".button-box, .button-box > .box-inherit")]) e.setAttribute("pack", "start");

		// ---- the search row (shown while Search History is chosen): label, plain box, then Search Now / Stop, as in IE8 ----
		const label = doc.createElementNS(HTML, "div");
		label.id = "ie8h-search-label";
		label.textContent = "Search for:";
		const inp = doc.createElementNS(HTML, "input");
		inp.id = "ie8h-input";
		inp.type = "text";
		const btns = doc.createElementNS(HTML, "div");
		btns.id = "ie8h-buttons";
		const go = doc.createElementNS(HTML, "button");
		go.id = "ie8h-search-now";
		go.type = "button";
		go.textContent = "Search Now";
		go.disabled = true;
		const stop = doc.createElementNS(HTML, "button");
		stop.id = "ie8h-stop";
		stop.type = "button";
		stop.textContent = "Stop";
		stop.disabled = true; // results appear at once, so there is never a search to stop
		btns.append(go, stop);
		box.before(label, inp, btns);

		// before a search has run the tree is hidden; this plain white box takes its place so no tree scrollbar shows
		const filler = doc.createElementNS(HTML, "div");
		filler.id = "ie8h-filler";
		filler.style.margin = win.getComputedStyle(tree).margin;
		tree.after(filler);

		function setSearching(on) {
			searching = on;
			if (on) {
				bar.setAttribute("searching", "true");
				view.setAttribute("label", "Search History");
			} else {
				bar.removeAttribute("searching");
			}
		}

		const runSearch = () => { if (inp.value.trim()) win.searchHistory(inp.value); };
		inp.addEventListener("input", () => { go.disabled = !inp.value.trim(); });
		inp.addEventListener("keydown", ev => { if (ev.key === "Enter") runSearch(); });
		go.addEventListener("click", runSearch);

		// Captured so it runs before Firefox's own handler. Search History is handled here alone;
		// choosing a view leaves search and Firefox's handler then reloads the tree.
		popup.addEventListener("command", ev => {
			if (ev.target === searchItem) {
				ev.stopPropagation();
				setSearching(true);
				inp.value = "";
				go.disabled = true;
				win.searchHistory("");
				inp.focus();
				return;
			}
			setSearching(false);
			inp.value = "";
		}, true);
		// the original handler stores the id minus its first two letters ("bytoday" -> "today"); setView keeps the checks and label in step
		popup.addEventListener("command", ev => setView(ev.target.id.slice(2)));
		// ---- the query: every flat list is newest first ----
		win.searchHistory = function (input) {
			const query = PlacesUtils.history.getNewQuery();
			const options = PlacesUtils.history.getNewQueryOptions();
			const term = searching ? (input || "").trim() : "";
			const grouping = win.gHistoryGrouping;

			if (searching) {
				// Search History: a flat list of matches, most recent visit first
				tree.hidden = !term;
				if (!term) return;
				query.searchTerms = term;
				options.resultType = NHQO.RESULTS_AS_URI;
				options.sortingMode = NHQO.SORT_BY_DATE_DESCENDING;
				options.includeHidden = true;
			} else {
				tree.hidden = false;
				options.includeHidden = false;
				switch (grouping) {
					case "visited":
						options.resultType = NHQO.RESULTS_AS_URI;
						options.sortingMode = NHQO.SORT_BY_VISITCOUNT_DESCENDING;
						break;
					case "today":
						// everything visited since midnight, latest first
						query.beginTimeReference = NHQ.TIME_RELATIVE_TODAY;
						query.beginTime = 0;
						query.endTimeReference = NHQ.TIME_RELATIVE_NOW;
						query.endTime = 0;
						options.resultType = NHQO.RESULTS_AS_URI;
						options.sortingMode = NHQO.SORT_BY_DATE_DESCENDING;
						break;
					case "site":
						options.resultType = NHQO.RESULTS_AS_SITE_QUERY;
						options.sortingMode = NHQO.SORT_BY_TITLE_ASCENDING;
						break;
					default:
						// Firefox leaves the pages inside each date alphabetical; IE8 lists the latest first
						options.resultType = NHQO.RESULTS_AS_DATE_QUERY;
						options.sortingMode = NHQO.SORT_BY_DATE_DESCENDING;
						break;
				}
			}
			tree.load(query, options);
		};

		win.searchHistory("");
	}

	function onShown() {
		if (!SidebarController.isOpen || SidebarController.currentID !== SIDEBAR_ID) return;
		const win = document.getElementById("sidebar")?.contentWindow;
		if (win) patch(win).catch(e => console.error("IE8 History Pane:", e));
	}

	window.addEventListener("SidebarShown", onShown);
	if (document.readyState === "complete") setTimeout(onShown, 0);
	else window.addEventListener("load", () => setTimeout(onShown, 0), { once: true });
})();
