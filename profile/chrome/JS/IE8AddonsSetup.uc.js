// ==UserScript==
// @name			IE8 add-ons setup
// @description 	Once, after the RinFox setup wizard has finished and Nocturne has restarted, installs Tip Tab and Suggested Sites from the files shipped with the theme and opens Mozilla's own install prompt for Feedbro (skipping any that are installed). Their buttons take their places from the saved layout and from JS\IE8CommandItems.uc.js (Tip Tab first on the tab row, Feedbro on the command bar after Home).
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8addonsSetup) return;
	window.__ie8addonsSetup = true;

	const DONE = "yarinfox.addonsOffered";
	const AMO = "https://addons.mozilla.org/";
	const ADDONS = [
		{ id: "{a9c2ad37-e940-4892-8dce-cd73c6cbbc0c}", url: AMO + "firefox/downloads/latest/feedbroreader/latest.xpi" },
	];
	const wait = ms => new Promise(r => setTimeout(r, ms));

	// If the wizard has not been completed when this window opens, it is shown in this session and Nocturne restarts
	// afterwards: the offer then happens in the next session, so a restart cannot throw the prompts away.
	const wizardWasDone = Services.prefs.getBoolPref("RinFox.parameter.isFirstRunFinished", false);

	// A brand-new profile cannot always reach addons.mozilla.org in its first minutes (its certificate list is still
	// being downloaded), so check quietly first and try again later instead of showing an error.
	async function reachable() {
		try {
			const r = await fetch(AMO + "api/v5/site/", { cache: "no-store" });
			return r.ok;
		} catch (e) { return false; }
	}
	async function syncSettings() {
		try {
			const { RemoteSettings } = ChromeUtils.importESModule("resource://services-settings/remote-settings.sys.mjs");
			await RemoteSettings.pollChanges();
		} catch (e) { }
	}
	async function offerOne(a) {
		let have = null;
		try { have = await AddonManager.getAddonByID(a.id); } catch (e) { }
		if (have) return;
		const install = await AddonManager.getInstallForURL(a.url, { telemetryInfo: { source: "amo" } });
		const principal = Services.scriptSecurityManager.createContentPrincipal(Services.io.newURI(AMO), {});
		AddonManager.installAddonFromWebpage("application/x-xpinstall", gBrowser.selectedBrowser, principal, install);
		// leave time for the prompt before the next one
		await wait(2500);
	}


	// Tip Tab and Suggested Sites ship inside the installer (resources\*.xpi): install them from disk, no network needed.
	async function installBundledOne(id) {
		try {
			const f = Services.dirsvc.get("UChrm", Ci.nsIFile);
			f.append("resources"); f.append(id + ".xpi");
			if (!f.exists()) return;
			const inst = await AddonManager.getInstallForFile(f, "application/x-xpinstall", { source: "file-url" });
			// installed already: only replace it with a newer bundled version
			const have = await AddonManager.getAddonByID(id);
			if (have && Services.vc.compare(have.version, inst.version) >= 0) return;
			await inst.install();
		} catch (e) { console.error("IE8 bundled add-on", id, e); }
	}
	async function installBundled() {
		if (!Services.prefs.getBoolPref("RinFox.parameter.isFirstRunFinished", false)) return;
		for (const id of ["tiptab@william.wong", "suggestedSites@bruni.com"]) await installBundledOne(id);
	}

	async function run() {
		installBundled();
		if (!wizardWasDone || Services.prefs.getBoolPref(DONE, false)) return;
		for (let attempt = 0; attempt < 12; attempt++) {
			if (window.closed) return;
			if (await reachable()) {
				if (Services.prefs.getBoolPref(DONE, false)) return;   // another window got there first
				Services.prefs.setBoolPref(DONE, true);
				for (const a of ADDONS) {
					try { await offerOne(a); } catch (e) { console.error("IE8 add-ons setup", a.id, e); }
				}
				return;
			}
			if (attempt === 1) syncSettings();
			await wait(attempt < 3 ? 20000 : 120000);
		}
	}

	const start = () => setTimeout(run, 4000);
	if (window.gBrowserInit && !window.gBrowserInit.delayedStartupFinished) {
		Services.obs.addObserver(function obs(s) { if (s !== window) return; Services.obs.removeObserver(obs, "browser-delayed-startup-finished"); start(); }, "browser-delayed-startup-finished");
	} else start();
})();
