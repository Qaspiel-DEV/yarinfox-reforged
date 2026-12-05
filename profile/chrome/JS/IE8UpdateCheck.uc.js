// ==UserScript==
// @name			IE8 Update Check
// @description 	On every start, looks for a newer Yarinfox Reforged release on GitHub and Codeberg. When there is one: a balloon drops from the Help button, "What's New in Internet Explorer 8" becomes "Update Available for Internet Explorer 8", the update downloads in the background, and choosing the item closes the browser, runs Install.cmd, and starts the browser again (startup cache cleared) on the release's changelog.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8UpdateCheck) return;
	window.__ie8UpdateCheck = true;

	// GitHub first, Codeberg as the second source: both are asked, the newest release wins (GitHub on a tie), and if one of them is
	// unreachable (down, blocked, suspended) the other one alone is used. The zip is also tried from both, and its SHA-256 must match.
	const SOURCES = [
		{ api: "https://api.github.com/repos/Qaspiel-DEV/yarinfox-reforged/releases/latest", page: "https://github.com/Qaspiel-DEV/yarinfox-reforged/releases/tag/" },
		{ api: "https://codeberg.org/api/v1/repos/qaspiel/yarinfox-reforged/releases/latest", page: "https://codeberg.org/qaspiel/yarinfox-reforged/releases/tag/" },
	];
	const BUTTON = "cBHelpMenuButton";
	const TITLE = "Update Available for Internet Explorer 8";
	// Prefs for testing: RinFox.Update.Check (false = never look), RinFox.Update.TestFromVersion (pretend this version is installed),
	// RinFox.Update.DryRun (everything except the install: closes, restarts, opens the changelog)
	const PREF = "RinFox.Update.";

	// one state for all windows
	const { XPCOMUtils } = ChromeUtils.importESModule("resource://gre/modules/XPCOMUtils.sys.mjs");
	const S = (XPCOMUtils._yfrUpdate ||= { started: false, latest: null, ready: false, downloading: false, wantInstall: false, installing: false, observer: false });

	const parse = v => String(v).replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
	function newer(a, b) {
		const x = parse(a), y = parse(b);
		for (let i = 0; i < Math.max(x.length, y.length); i++) {
			const d = (x[i] || 0) - (y[i] || 0);
			if (d) return d > 0;
		}
		return false;
	}

	async function localVersion() {
		const test = Services.prefs.getStringPref(PREF + "TestFromVersion", "");
		if (test) return test;
		try { return (await IOUtils.readUTF8(PathUtils.join(PathUtils.profileDir, "chrome", "yarinfox-version.txt"))).trim(); } catch (e) { return ""; }
	}

	// ---- menu items: "What's New in Internet Explorer 8" turns into the update item ---------------------------------------------
	function swapItems(root) {
		if (!S.latest) return;
		for (const el of root.querySelectorAll("#cBHelp_whatsNewInIE, menuitem[label^=\"What's New in Internet Explorer\"]")) {
			if (el.hasAttribute("ie8update")) continue;
			el.setAttribute("ie8update", "true");
			el.removeAttribute("locale");
			el.setAttribute("label", TITLE);
			el.setAttribute("accesskey", "U");
		}
	}
	document.addEventListener("popupshowing", e => { if (S.latest && e.target.localName === "menupopup") swapItems(e.target); });
	window.addEventListener("command", e => {
		const t = e.target;
		if (t && t.getAttribute && t.getAttribute("ie8update") === "true") {
			e.stopImmediatePropagation();
			e.preventDefault();
			startInstall();
		}
	}, true);

	// ---- the check and the download ----------------------------------------------------------------------------------------------
	async function fetchRelease(src) {
		const ctl = new AbortController();
		const timer = setTimeout(() => ctl.abort(), 20000);
		try {
			const r = await fetch(src.api, { signal: ctl.signal, cache: "no-store", headers: { Accept: "application/json" } });
			if (!r.ok) return null;
			const rel = await r.json();
			const asset = rel && (rel.assets || []).find(a => /installer.*\.zip$/i.test(a.name));
			return rel && rel.tag_name && asset ? { rel, src, url: asset.browser_download_url } : null;
		} catch (e) { return null; } finally { clearTimeout(timer); }
	}

	async function check() {
		const found = (await Promise.all(SOURCES.map(fetchRelease))).filter(Boolean);
		const local = await localVersion();
		if (!found.length || !local) return;
		let best = found[0];
		for (const f of found.slice(1)) if (newer(f.rel.tag_name, best.rel.tag_name)) best = f;
		const rel = best.rel;
		if (!newer(rel.tag_name, local)) return;
		S.tag = rel.tag_name;
		S.latest = rel.tag_name.replace(/^v/i, "");
		S.page = best.src.page;
		// the zip of the chosen release first, then the same version from the other source
		S.urls = [best.url].concat(found.filter(f => f !== best && f.rel.tag_name === rel.tag_name).map(f => f.url));
		S.shas = ((rel.body || "").match(/\b[0-9A-Fa-f]{64}\b/g) || []).map(h => h.toUpperCase());
		S.dir = PathUtils.join(PathUtils.tempDir, "yarinfox-reforged-update");
		S.zip = PathUtils.join(S.dir, "installer-" + S.latest + ".zip");
		for (const w of Services.wm.getEnumerator("navigator:browser")) {
			try { w.document.querySelectorAll("#cBHelpMenuButton menupopup, #ie8-help-menuPopup").forEach(p => w.__ie8UpdateSwap?.(p)); } catch (e) { /* ignore */ }
		}
		showBalloon();
		download();
	}
	window.__ie8UpdateSwap = swapItems;

	async function sha256(path) {
		const bytes = await IOUtils.read(path);
		const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
		return Array.from(d, b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
	}

	async function download() {
		if (S.downloading || S.ready) return;
		S.downloading = true;
		S.progress = 0;
		try {
			await IOUtils.makeDirectory(S.dir, { ignoreExisting: true });
			for (const f of ["extracted.ok", "extracting"]) await IOUtils.remove(PathUtils.join(S.dir, f), { ignoreAbsent: true });
			let ok = false;
			if (await IOUtils.exists(S.zip)) ok = !S.shas.length || S.shas.includes(await sha256(S.zip));
			if (!ok) {
				const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
				for (const u of S.urls) {
					try {
						const dl = await Downloads.createDownload({ source: u, target: S.zip });
						dl.onchange = () => { S.progress = dl.progress; S.onProgress?.(); };
						await dl.start();
						ok = !S.shas.length || S.shas.includes(await sha256(S.zip));
					} catch (e) { ok = false; }
					if (ok) break;
					await IOUtils.remove(S.zip, { ignoreAbsent: true });
				}
			}
			if (!ok) { await IOUtils.remove(S.zip, { ignoreAbsent: true }); throw new Error("checksum does not match"); }
			await IOUtils.writeUTF8(PathUtils.join(S.dir, "update.ps1"), HELPER);
			await IOUtils.writeUTF8(PathUtils.join(S.dir, "extract.ps1"), PREEXTRACT);
			S.ready = true;
			preExtract();
		} catch (e) {
			console.error("IE8 update download", e);
		}
		S.downloading = false;
		S.onProgress?.();
		if (S.ready && S.wantInstall) proceed();
	}

	// Unpacks the update in the background as soon as it is downloaded, so that after the browser closes the installer can start at once
	// (unpacking 900 files first left a long silent gap before the permission prompt).
	function preExtract() {
		try {
			const ps = Services.dirsvc.get("SysD", Ci.nsIFile);
			ps.append("WindowsPowerShell"); ps.append("v1.0"); ps.append("powershell.exe");
			const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", PathUtils.join(S.dir, "extract.ps1"), "-Zip", S.zip];
			const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
			proc.init(ps);
			proc.run(false, args, args.length);
		} catch (e) {
			console.error("IE8 update pre-extract", e);
		}
	}

	// ---- choosing the update: ask, close the browser (with its own close prompt), install, start again ------------------------
	async function startInstall() {
		if (S.installing || S.asking) return;
		// asked at once, even while the download is still running: a click that seems to do nothing looks like a hang
		S.asking = true;
		const win = Services.wm.getMostRecentWindow("navigator:browser") || window;
		const p = Services.prompt;
		const flags = p.BUTTON_TITLE_IS_STRING * p.BUTTON_POS_0 + p.BUTTON_TITLE_IS_STRING * p.BUTTON_POS_1 + p.BUTTON_POS_0_DEFAULT;
		const answer = p.confirmEx(win, "", "Install the update for Internet Explorer 8?", flags,
			"Close and install the update\nInternet Explorer 8 closes, installs version " + S.latest + " and starts again.", "Not now", null, null, {});
		S.asking = false;
		if (answer !== 0) return;
		if (!S.ready) {
			// still downloading: say so, and carry on by itself when it is done
			S.wantInstall = true;
			if (!S.downloading) download();
			const pct = () => "Downloading the update... " + Math.min(100, Math.round(S.progress || 0)) + "%";
			const b = await showBalloon({ title: "Preparing the update", body: pct(), measure: "Downloading the update... 100%", sticky: true, onClick: () => {} });
			if (b) S.onProgress = () => { if (S.ready || !S.downloading) { S.onProgress = null; b.close(); } else b.setBody(pct()); };
			return;
		}
		proceed();
	}

	function proceed() {
		if (S.installing) return;
		S.wantInstall = false;
		S.installing = true;
		if (!S.observer) {
			S.observer = true;
			Services.obs.addObserver({ observe() { if (S.installing) launchHelper(); } }, "quit-application");
		}
		// quitting goes through every window's own close prompt; if it is cancelled the browser stays open and nothing is installed
		// Closing is not finished when quit() returns, so a cancelled close prompt is noticed on each window's close handler instead
		const wrapped = [];
		for (const w of Services.wm.getEnumerator("navigator:browser")) {
			const orig = w.onclose;
			w.onclose = function (event) {
				const result = typeof orig === "function" ? orig.call(w, event) : true;
				if (result === false) S.installing = false;
				return result;
			};
			wrapped.push([w, orig]);
		}
		// a vetoed quit leaves nothing running: undo the wrapping and the flag after a while at the latest
		setTimeout(() => {
			for (const [w, orig] of wrapped) { try { w.onclose = orig; } catch (e) { /* window gone */ } }
			S.installing = false;
		}, 10 * 60 * 1000);
		Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
	}

	function launchHelper() {
		try {
			S.installing = false;
			const ps = Services.dirsvc.get("SysD", Ci.nsIFile);
			ps.append("WindowsPowerShell"); ps.append("v1.0"); ps.append("powershell.exe");
			const exe = Services.dirsvc.get("XREExeF", Ci.nsIFile).path;
			const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", PathUtils.join(S.dir, "update.ps1"),
				"-ProcId", String(Services.appinfo.processID), "-Zip", S.zip, "-Exe", exe, "-Version", S.latest,
				"-VersionFile", PathUtils.join(PathUtils.profileDir, "chrome", "yarinfox-version.txt"), "-Url", S.page + S.tag];
			if (Services.prefs.getBoolPref(PREF + "DryRun", false)) args.push("-DryRun");
			const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
			proc.init(ps);
			proc.run(false, args, args.length);
		} catch (e) {
			console.error("IE8 update helper", e);
		}
	}

	// Runs after the browser has closed: waits for it, installs, starts it again with the caches cleared on the changelog page.
	const HELPER = [
		"param([int]$ProcId,[string]$Zip,[string]$Exe,[string]$Version,[string]$VersionFile,[string]$Url,[switch]$DryRun)",
		"$dir = Split-Path -Parent $Zip",
		"$log = Join-Path $dir 'update.log'",
		"function Log($m) { Add-Content -LiteralPath $log -Value ((Get-Date -Format s) + ' ' + $m) }",
		"try {",
		"  try { Wait-Process -Id $ProcId -Timeout 90 -ErrorAction SilentlyContinue } catch { }",
		"  $name = [IO.Path]::GetFileNameWithoutExtension($Exe)",
		"  $t = 0; while ((Get-Process -Name $name -ErrorAction SilentlyContinue) -and $t -lt 60) { Start-Sleep -Seconds 1; $t++ }",
		"  if (-not $DryRun) {",
		"    $dest = Join-Path $dir 'extracted'",
		"    $done = Join-Path $dir 'extracted.ok'; $busy = Join-Path $dir 'extracting'",
		"    $w = 0; while ((Test-Path -LiteralPath $busy) -and -not (Test-Path -LiteralPath $done) -and $w -lt 120) { Start-Sleep -Seconds 1; $w++ }",
		"    if (-not (Test-Path -LiteralPath $done)) {",
		"      if (Test-Path -LiteralPath $dest) { Remove-Item -LiteralPath $dest -Recurse -Force }",
		"      Expand-Archive -LiteralPath $Zip -DestinationPath $dest -Force",
		"    }",
		"    $cmd = Get-ChildItem -LiteralPath $dest -Recurse -Filter Install.cmd | Select-Object -First 1",
		"    if (-not $cmd) { throw 'Install.cmd not found in the update' }",
		"    $q = [string][char]34",
		"    Start-Process -FilePath cmd.exe -ArgumentList ('/c ' + $q + $q + $cmd.FullName + $q + ' /auto' + $q) -Verb RunAs -Wait",
		"  }",
		"} catch { Log $_.Exception.Message }",
		"$ok = $DryRun.IsPresent",
		"try { if ((Get-Content -LiteralPath $VersionFile -Raw).Trim() -eq $Version) { $ok = $true } } catch { }",
		"$a = @('-purgecaches')",
		"if ($ok) { $a += @('-new-tab', $Url) }",
		"Start-Process -FilePath $Exe -ArgumentList $a",
		"try { Remove-Item -LiteralPath (Join-Path $dir 'extracted') -Recurse -Force -ErrorAction SilentlyContinue } catch { }",
	].join("\r\n");

	const PREEXTRACT = [
		"param([string]$Zip)",
		"$dir = Split-Path -Parent $Zip",
		"$dest = Join-Path $dir 'extracted'; $done = Join-Path $dir 'extracted.ok'; $busy = Join-Path $dir 'extracting'",
		"try {",
		"  Set-Content -LiteralPath $busy -Value '1'",
		"  Remove-Item -LiteralPath $done -Force -ErrorAction SilentlyContinue",
		"  if (Test-Path -LiteralPath $dest) { Remove-Item -LiteralPath $dest -Recurse -Force }",
		"  Expand-Archive -LiteralPath $Zip -DestinationPath $dest -Force",
		"  Set-Content -LiteralPath $done -Value '1'",
		"} catch { } finally { Remove-Item -LiteralPath $busy -Force -ErrorAction SilentlyContinue }",
	].join("\r\n");

	// ---- the balloon from the Help button ------------------------------------------------------------------------------------------
	async function showBalloon(opt = {}) {
		try {
			let btn = document.getElementById(BUTTON);
			let temp = false;
			if (!btn) {
				// the button is in "Add or remove commands": put it at the right end of the command bar until the balloon is gone
				btn = gNavToolbox.palette && gNavToolbox.palette.querySelector("#" + BUTTON);
				const target = document.getElementById("TabsToolbar-customization-target");
				if (!btn || !target) return;
				target.appendChild(btn);
				temp = true;
			}
			const putBack = () => {
				if (!temp) return;
				temp = false;
				const move = () => { try { gNavToolbox.palette.appendChild(btn); } catch (e) { /* ignore */ } };
				if (btn.open) btn.addEventListener("popuphidden", () => setTimeout(move, 0), { once: true });
				else move();
			};
			await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
			const rect = btn.getBoundingClientRect();
			if (!rect.width) { putBack(); return; }

			const NS = "http://www.w3.org/1999/xhtml";
			// the balloon is the same IE8 balloon as the "This tab has been recovered" one (shape, shadow, gradient, icon and X
			// captured from IE8 itself); only the text is ours. It is stretched to the text, and its tail points up at the button:
			// on the left when there is room to the right of the button, on the right when the button is near the window's edge.
			const dir = PathUtils.join(PathUtils.profileDir, "chrome");
			const urls = [];
			const load = async name => {
				const u = URL.createObjectURL(new Blob([await IOUtils.read(PathUtils.join(dir, name))], { type: "image/png" }));
				urls.push(u);
				return u;
			};
			const [imgBase, imgIcon, imgX, imgXHover] = await Promise.all([
				load("IE8UpdateBalloon.png"), load("IE8UpdateBalloonIcon.png"),
				load("IE8UpdateBalloonX.png"), load("IE8UpdateBalloonXHover.png"),
			]);
			const base = new Image();
			await new Promise((ok, no) => { base.onload = ok; base.onerror = no; base.src = imgBase; });
			document.getElementById("ie8-update-balloon")?.remove();
			const box = document.createElementNS(NS, "div");
			box.id = "ie8-update-balloon";
			const title = document.createElementNS(NS, "div");
			title.textContent = opt.title || TITLE;
			title.style.cssText = "position:absolute;left:33px;top:25px;white-space:nowrap;font:16px/21px 'Segoe UI',Tahoma,sans-serif;color:#003399;";
			const text = document.createElementNS(NS, "div");
			text.textContent = opt.body || ("Version " + S.latest + " is available. Click here to install it.");
			text.style.cssText = "position:absolute;left:33px;top:46px;white-space:nowrap;font:12px/16px 'Segoe UI',Tahoma,sans-serif;color:#000;";
			const icon = document.createElementNS(NS, "div");
			icon.style.cssText = "position:absolute;left:10px;top:27px;width:20px;height:20px;background:url(" + imgIcon + ") no-repeat;";
			box.style.cssText = "position:fixed;visibility:hidden;left:0;top:0;height:77px;";
			box.append(title, text, icon);
			document.documentElement.appendChild(box);
			// the width follows the text; the title also keeps clear of the X
			let bodyW = text.getBoundingClientRect().width;
			if (opt.measure) {
				// room for the longest text it will show
				const keep = text.textContent;
				text.textContent = opt.measure;
				bodyW = Math.max(bodyW, text.getBoundingClientRect().width);
				text.textContent = keep;
			}
			const W = Math.max(250, Math.ceil(Math.max(bodyW, title.getBoundingClientRect().width + 24)) + 33 + 14);
			const tipX = rect.left + rect.width / 2;
			const tailRight = tipX - 16 + W > window.innerWidth - 4;
			const left = Math.max(4, Math.round(tailRight ? tipX - (W - 20) : tipX - 16));
			// the balloon is assembled from the captured one: its corners and edges as they are (the middle stretched to the width),
			// and its tail, mirrored when the tail is on the right
			const cv = document.createElementNS(NS, "canvas");
			cv.width = W;
			cv.height = 77;
			const g = cv.getContext("2d");
			g.imageSmoothingEnabled = false;
			g.drawImage(base, 0, 16, 12, 61, 0, 16, 12, 61);
			for (let px = 12; px < W - 12; px += 8) { const pw = Math.min(8, W - 12 - px); g.drawImage(base, 100, 16, pw, 61, px, 16, pw, 61); }
			g.drawImage(base, 472, 16, 12, 61, W - 12, 16, 12, 61);
			if (tailRight) {
				g.save();
				g.translate(W - 39 + 22, 0);
				g.scale(-1, 1);
				g.drawImage(base, 14, 0, 22, 23, 0, 0, 22, 23);
				g.restore();
			} else {
				g.drawImage(base, 14, 0, 22, 23, 14, 0, 22, 23);
			}
			const shape = await new Promise(r => cv.toBlob(r, "image/png"));
			const imgShape = URL.createObjectURL(shape);
			urls.push(imgShape);
			box.style.cssText = "position:fixed;z-index:2147483000;box-sizing:border-box;width:" + W + "px;height:77px;left:" + left + "px;top:" + Math.round(rect.bottom + 2) + "px;" +
				"background:url(" + imgShape + ") no-repeat;" +
				"opacity:0;transition:opacity .15s linear;cursor:default;-moz-user-select:none;user-select:none;";
			const x = document.createElementNS(NS, "div");
			x.style.cssText = "position:absolute;left:" + (W - 36) + "px;top:24px;width:26px;height:22px;background:url(" + imgX + ") no-repeat;";
			box.appendChild(x);
			x.addEventListener("mouseenter", () => { x.style.backgroundImage = "url(" + imgXHover + ")"; });
			x.addEventListener("mouseleave", () => { x.style.backgroundImage = "url(" + imgX + ")"; });
			requestAnimationFrame(() => requestAnimationFrame(() => { box.style.opacity = "1"; }));

			let closed = false;
			const close = () => {
				if (closed) return;
				closed = true;
				box.style.opacity = "0";
				setTimeout(() => { box.remove(); urls.forEach(u => URL.revokeObjectURL(u)); putBack(); }, 200);
			};
			x.addEventListener("click", e => { e.stopPropagation(); close(); });
			box.addEventListener("click", () => { close(); (opt.onClick || startInstall)(); });
			if (!opt.sticky) setTimeout(close, 12000);
			return { close, setBody(t) { text.textContent = t; } };
		} catch (e) {
			console.error("IE8 update balloon", e);
		}
	}

	// ---- start: once per launch, a few seconds after the first window is up ----------------------------------------------
	function go() {
		if (S.started) return;
		S.started = true;
		if (!Services.prefs.getBoolPref(PREF + "Check", true)) return;
		setTimeout(() => check().catch(e => console.error("IE8 update check", e)), 4000);
	}
	if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) {
		go();
	} else {
		const obs = {
			observe(subject, topic) {
				if (subject === window) {
					Services.obs.removeObserver(obs, topic);
					go();
				}
			},
		};
		Services.obs.addObserver(obs, "browser-delayed-startup-finished");
	}
})();
