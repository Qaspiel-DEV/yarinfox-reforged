"use strict";

const { NewTabUtils } = ChromeUtils.importESModule("resource://gre/modules/NewTabUtils.sys.mjs");
const FALLBACK_ICON = "chrome://userchrome/content/images/blank-page.png";
const top_ = () => window.browsingContext.topChromeWindow;

// Suggested Sites icons come from the browser's own icon store, with a plain page icon when it has none.
for (const img of document.querySelectorAll("img[data-icon]")) {
	img.src = "page-icon:" + img.dataset.icon;
	img.addEventListener("error", () => { img.src = FALLBACK_ICON; }, { once: true });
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
	container.replaceChildren();
	const note = text => {
		const s = document.createElement("span");
		s.className = "empty";
		s.textContent = text;
		container.appendChild(s);
	};
	try {
		const rows = await NewTabUtils.activityStreamProvider.getTopFrecentSites({ numItems: 8 });
		if (!rows.length) { note("Pages that you visit will appear here"); return; }
		for (const site of rows) {
			const a = document.createElement("a");
			a.href = site.url;
			a.title = site.url;
			const icon = document.createElement("img");
			icon.alt = "";
			icon.src = site.favicon || FALLBACK_ICON;
			icon.addEventListener("error", () => { icon.src = FALLBACK_ICON; }, { once: true });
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