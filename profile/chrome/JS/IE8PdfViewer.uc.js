// ==UserScript==
// @name			IE8 PDF viewer
// @description 	The PDF viewer's Find button opens IE8's Find window (the one Ctrl+F opens). With Adobe Acrobat / Reader installed, the two comment tools (Free Text and Ink) hand the PDF to Acrobat, the way IE with the Adobe add-on did; without it they stay the viewer's own tools.
// @author			Cortana
// @include			main
// ==/UserScript==

(function () {
	if (location != "chrome://browser/content/browser.xhtml") return;
	if (window.__ie8PdfViewer) return;
	window.__ie8PdfViewer = true;

	// ---- the PDF program the system has for .pdf, when it is Adobe's ----
	function acrobatExe() {
		try {
			const open = (root, path) => {
				try {
					const k = Cc["@mozilla.org/windows-registry-key;1"].createInstance(Ci.nsIWindowsRegKey);
					k.open(root, path, k.ACCESS_READ);
					return k;
				} catch (e) { return null; }
			};
			const R = Ci.nsIWindowsRegKey;
			let progId = "";
			for (const [root, p] of [[R.ROOT_KEY_CURRENT_USER, "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.pdf\\UserChoice"]]) {
				const k = open(root, p);
				if (k) { try { progId = k.readStringValue("ProgId"); } catch (e) {} k.close(); }
			}
			const cands = [];
			if (/^AcroExch\./i.test(progId)) cands.push(progId);
			const k = open(R.ROOT_KEY_CLASSES_ROOT, ".pdf");
			if (k) { try { cands.push(k.readStringValue("")); } catch (e) {} k.close(); }
			cands.push("AcroExch.Document", "AcroExch.Document.DC", "AcroExch.Document.7");
			for (const id of cands) {
				if (!/^AcroExch\./i.test(id || "")) continue;
				const c = open(R.ROOT_KEY_CLASSES_ROOT, id + "\\shell\\open\\command");
				if (!c) continue;
				let cmd = "";
				try { cmd = c.readStringValue(""); } catch (e) {}
				c.close();
				const m = cmd.match(/^\s*"([^"]+)"/) || cmd.match(/^\s*(\S+\.exe)/i);
				if (!m) continue;
				const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
				f.initWithPath(m[1]);
				if (f.exists()) return f;
			}
		} catch (e) { console.error("IE8 PDF viewer: looking for Acrobat failed", e); }
		return null;
	}
	const ACROBAT = acrobatExe();

	async function openInAcrobat(url) {
		if (!ACROBAT) return;
		try {
			let path;
			const uri = Services.io.newURI(url);
			if (uri.schemeIs("file")) {
				path = uri.QueryInterface(Ci.nsIFileURL).file.path;
			} else {
				// a PDF from the web: keep a copy in the temp folder for Acrobat to open
				const name = (decodeURIComponent((uri.filePath || "").split("/").pop() || "") || "document.pdf").replace(/[\\/:*?"<>|]/g, "_");
				path = PathUtils.join(PathUtils.tempDir, /\.pdf$/i.test(name) ? name : name + ".pdf");
				const resp = await fetch(url);
				await IOUtils.write(path, new Uint8Array(await resp.arrayBuffer()));
			}
			const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
			proc.init(ACROBAT);
			proc.run(false, [path], 1);
		} catch (e) { console.error("IE8 PDF viewer: could not open in Acrobat", e); }
	}

	// Runs in every tab's content process. Clicks on the viewer's Find button (and on Free Text / Ink when Acrobat is there)
	// are taken before the viewer sees them.
	const FRAME = `
		const hasAcrobat = (sendSyncMessage("ie8pdf:hasAcrobat")[0]) === true;
		addEventListener("click", ev => {
			try {
				const t = ev.target;
				if (!t || !t.closest) return;
				const doc = t.ownerDocument;
				if (!doc.getElementById("viewerContainer")) return;
				if (t.closest("#viewFindButton")) {
					ev.stopImmediatePropagation();
					ev.preventDefault();
					sendAsyncMessage("ie8pdf:find");
				} else if (hasAcrobat && t.closest("#editorFreeTextButton, #editorInkButton")) {
					ev.stopImmediatePropagation();
					ev.preventDefault();
					sendAsyncMessage("ie8pdf:acrobat");
				}
			} catch (e) {}
		}, true);
	`;

	function init() {
		window.messageManager.addMessageListener("ie8pdf:find", msg => {
			if (msg.target !== gBrowser.selectedBrowser) return;
			window.gLazyFindCommand("onFindCommand");
		});
		window.messageManager.addMessageListener("ie8pdf:hasAcrobat", () => !!ACROBAT);
		window.messageManager.addMessageListener("ie8pdf:acrobat", msg => {
			openInAcrobat(msg.target.currentURI.spec.replace(/#.*$/, ""));
		});
		window.messageManager.loadFrameScript("data:application/javascript," + encodeURIComponent(FRAME), true);
	}

	if (document.readyState === "complete") init();
	else window.addEventListener("load", init, { once: true });
})();
