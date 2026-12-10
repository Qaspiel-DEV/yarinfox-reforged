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

configureToggle("sitesToggle", "sites");
configureToggle("frequentToggle", "frequentSites", showFrequentSites);
showFrequentSites();

// "Accelerators for instant access to information" opens the Accelerators page of Manage Add-ons when it is available.
document.querySelector('[data-tour="accel"]').addEventListener("click", event => {
	event.preventDefault();
	const w = top_();
	if (w && w.ie8ManageAddons) w.ie8ManageAddons();
});