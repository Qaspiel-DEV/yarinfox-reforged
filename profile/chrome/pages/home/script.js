"use strict";

const { NewTabUtils } = ChromeUtils.importESModule("resource://gre/modules/NewTabUtils.sys.mjs");
const FALLBACK_ICON = "chrome://userchrome/content/images/blank-page.png";
const top_ = () => window.browsingContext.topChromeWindow;

const Era = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/eraicons.sys.mjs");

// Same icon rule as the History list: the site's late 2009 icon when there was one, otherwise its current icon.
// Pages without an icon of their own get the same picture as their tab (Era.tabIcon).
function applyIcon(img, url, current) {
	const era = Era.iconFor(url);
	img.src = era || Era.tabIcon(current);
	img.addEventListener("error", () => { img.src = FALLBACK_ICON; }, { once: true });
	if (era === undefined) {
		Era.lookup(url).then(() => {
			const found = Era.iconFor(url);
			if (found) img.src = found;
		}).catch(() => {});
	}
}

// Suggested Sites icons.
for (const img of document.querySelectorAll("img[data-icon]")) {
	applyIcon(img, img.dataset.icon, "page-icon:" + img.dataset.icon);
}

function configureToggle(id, contentId, loader) {
	const button = document.getElementById(id);
	const content = document.getElementById(contentId);
	const image = button.querySelector(".expando");
	const state = () => (button.getAttribute("aria-expanded") === "true" ? "collapse" : "expand");

	button.addEventListener("click", async () => {
		const expanded = button.getAttribute("aria-expanded") === "true";
		button.setAttribute("aria-expanded", String(!expanded));
		content.hidden = expanded;
		image.src = `chrome://userchrome/content/pages/shared/${state()}_hvr.png`;
		if (!expanded && loader) await loader();
	});
	button.addEventListener("mouseenter", () => { image.src = `chrome://userchrome/content/pages/shared/${state()}_hvr.png`; });
	button.addEventListener("mouseleave", () => { image.src = `chrome://userchrome/content/pages/shared/${state()}_nor.png`; });
}

async function showFrequentSites() {
	const container = document.getElementById("frequentSites");
	try { await Era.ready(); } catch (_e) {}
	container.replaceChildren();
	const note = text => {
		const s = document.createElement("span");
		s.className = "empty";
		s.textContent = text;
		container.appendChild(s);
	};
	try {
		// Add-on pages (moz-extension:, the add-ons manager) are never listed: ask for more sites and keep the first 8 that are left
		const rows = (await NewTabUtils.activityStreamProvider.getTopFrecentSites({ numItems: 40 }))
			.filter(site => !/^(moz-extension:|about:addons|about:debugging)/i.test(site.url || "")).slice(0, 8);
		showSuggestedSites(rows);
		if (!rows.length) { note("Pages that you visit will appear here"); return; }
		for (const site of rows) {
			const a = document.createElement("a");
			a.href = site.url;
			a.title = site.url;
			const icon = document.createElement("img");
			icon.alt = "";
			applyIcon(icon, site.url, site.favicon);
			const label = document.createElement("span");
			label.textContent = site.title || site.url;
			a.append(icon, label);
			container.appendChild(a);
		}
	} catch (error) {
		console.error("rinfox could not load frequent sites", error);
		note("Your frequent sites are unavailable");
	}
}

// Suggested Sites: the suggestions of the Suggested Sites add-on for each of the frequent sites, merged into one list.
// A site suggested for several frequent sites, or for a site that is visited more, ranks higher; the frequent sites themselves are left out.
let suggestionData = null;
function suggestionsFor(data, url) {
	let host;
	try { host = new URL(url).hostname.toLowerCase(); } catch (_e) { return []; }
	let h = host;
	while (h && h.includes(".")) {
		for (const t of h.startsWith("www.") ? [h] : [h, "www." + h]) {
			const key = data.suggestions[t] ? t : data.aliases[t];
			if (key && data.suggestions[key]) return data.suggestions[key];
		}
		h = h.slice(h.indexOf(".") + 1);
	}
	return [];
}
const bareHost = url => { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch (_e) { return ""; } };

async function showSuggestedSites(frequentRows) {
	try {
		if (!suggestionData) suggestionData = await (await fetch("chrome://userchrome/content/pages/home/suggestions.json")).json();
		const frequentHosts = new Set(frequentRows.map(r => bareHost(r.url)));
		const scored = new Map();   // host -> { url, title, score }
		frequentRows.forEach((site, i) => {
			suggestionsFor(suggestionData, site.url).forEach((s, j) => {
				const host = bareHost(s.url);
				if (!host || frequentHosts.has(host)) return;
				const e = scored.get(host) || { url: s.url, title: s.title, score: 0 };
				e.score += (frequentRows.length - i) * (4 - j);
				scored.set(host, e);
			});
		});
		if (!scored.size) return;   // nothing to base it on yet: the standard list stays
		const list = [...scored.values()].sort((a, b) => b.score - a.score).slice(0, 4);
		const container = document.getElementById("sites");
		container.replaceChildren();
		for (const s of list) {
			const a = document.createElement("a");
			a.href = s.url;
			a.title = s.url;
			const icon = document.createElement("img");
			icon.alt = "";
			// the add-on's own picture of the site (from 2009/2010), else the usual icon rule
			icon.addEventListener("error", () => applyIcon(icon, s.url, "page-icon:" + s.url), { once: true });
			icon.src = "chrome://userchrome/content/pages/home/ssicons/" + new URL(s.url).hostname + ".png";
			a.append(icon, document.createTextNode(s.title));
			container.appendChild(a);
		}
	} catch (error) {
		console.error("rinfox could not build suggested sites", error);
	}
}

configureToggle("sitesToggle", "sites");
configureToggle("frequentToggle", "frequentSites", showFrequentSites);
showFrequentSites();

// "Accelerators for instant access to information" opens the Accelerators page of Manage Add-ons when it is available.
document.querySelector('[data-tour="accel"]').addEventListener("click", event => {
	event.preventDefault();
	const w = top_();
	if (w && w.ie8ManageAddons) w.ie8ManageAddons();
});