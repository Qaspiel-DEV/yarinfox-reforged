// ==UserScript==
// @name			IE8 Print Preview
// @description 	The Print button, Ctrl+P and File > Print / Print Preview open Internet Explorer's Print Preview window (IE's own toolbar and buttons, pulled from the installed IE) showing Firefox's own print preview, instead of Firefox's print panel inside the page.
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
  const PS = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";
  const BASE = "chrome://userchrome/content/ie8print/";
  const FEATURES = "chrome,dialog=no,dependent=no,titlebar,close,minimizable,resizable,centerscreen";
  let busy = false;

  function pathOf(url) {
    const reg = Cc["@mozilla.org/chrome/chrome-registry;1"].getService(Ci.nsIChromeRegistry);
    return reg.convertChromeURL(Services.io.newURI(url)).QueryInterface(Ci.nsIFileURL).file.path;
  }

  // IE's preview window and its button images come from the IE installed on this PC; fetch them the first time.
  async function ensureIeAssets() {
    const dir = PathUtils.join(pathOf(BASE), "ie");
    if (await IOUtils.exists(PathUtils.join(dir, "preview.dlg"))) return true;
    const proc = await Subprocess.call({
      command: PS,
      arguments: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden",
                  "-File", pathOf(BASE + "extract-ie-preview.ps1"), "-Out", dir],
      stderr: "stdout",
    });
    const { exitCode } = await proc.wait();
    return exitCode === 0 && await IOUtils.exists(PathUtils.join(dir, "preview.dlg"));
  }

  // Makes the copy of the page that Firefox lays out for printing look like the page on screen.  Both changes are undone
  // when the preview closes, and neither changes how the page looks on screen in the meantime:
  //  1. Style rules for print only ("@media print") are switched off, and rules for screen only ("@media screen") are
  //     widened to "all", because sites hide buttons, players and menus for print and put most of their design in screen rules.
  //  2. Videos are drawn by the player, so the copy would have an empty box; the picture showing now goes into each
  //     video's poster.
  // (This function runs inside the page's process as a frame script.)
  function pageFrameScript() {
    let mediaSaved = [];   // [MediaList, old text]
    let videoSaved = [];   // [video, old poster]
    const widen = text => {
      let t = text;
      if (/\bscreen\b/i.test(t)) t = t.replace(/\bscreen\b/gi, "all");
      else if (/\bprint\b/i.test(t) && !/\ball\b/i.test(t)) t = "not all";
      return t;
    };
    function fixList(list) {
      try {
        const old = list.mediaText;
        const now = widen(old);
        if (now !== old) { list.mediaText = now; mediaSaved.push([list, old]); }
      } catch (e) {}
    }
    function fixRules(rules) {
      for (const r of rules) {
        try {
          if (r.media) fixList(r.media);
          if (r.styleSheet) fixSheet(r.styleSheet);          // @import
          if (r.cssRules && r.cssRules.length) fixRules(r.cssRules);
        } catch (e) {}
      }
    }
    function fixSheet(sheet) {
      try { fixList(sheet.media); } catch (e) {}
      try { fixRules(sheet.cssRules); } catch (e) {}
    }
    function walk(doc, fn) {
      fn(doc);
      for (const f of doc.querySelectorAll("iframe, frame")) { try { if (f.contentDocument) walk(f.contentDocument, fn); } catch (e) {} }
    }
    addMessageListener("YP:snap", () => {
      let sheets = 0;
      try {
        walk(content.document, doc => {
          for (const sheet of doc.styleSheets) { fixSheet(sheet); sheets++; }
          try { for (const sheet of Array.from(doc.adoptedStyleSheets || [])) { fixSheet(sheet); sheets++; } } catch (e) { /* not readable from here */ }
          for (const v of doc.querySelectorAll("video")) {
            if (!v.videoWidth || v.readyState < 2) continue;
            try {
              const k = Math.min(1, 1280 / v.videoWidth);
              const c = doc.createElement("canvas");
              c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
              c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
              const url = c.toDataURL("image/jpeg", 0.88);
              videoSaved.push([v, v.getAttribute("poster")]);
              v.setAttribute("poster", url);
            } catch (e) { /* protected video: leave it */ }
          }
        });
      } catch (e) {}
      sendAsyncMessage("YP:snapped", { sheets, media: mediaSaved.length, videos: videoSaved.length });
    });
    addMessageListener("YP:restore", () => {
      for (const [list, old] of mediaSaved) { try { list.mediaText = old; } catch (e) {} }
      for (const [v, old] of videoSaved) { try { old === null ? v.removeAttribute("poster") : v.setAttribute("poster", old); } catch (e) {} }
      mediaSaved = []; videoSaved = [];
    });
  }
  const FRAME_SCRIPT = "data:application/javascript," + encodeURIComponent("(" + pageFrameScript.toString() + ")();");

  async function snapshotVideos(browser) {
    const mm = browser.messageManager;
    if (!mm) return () => {};
    if (!browser._ypFrameScript) { mm.loadFrameScript(FRAME_SCRIPT, false); browser._ypFrameScript = true; }
    await new Promise(resolve => {
      const done = msg => { mm.removeMessageListener("YP:snapped", done); window.ypLastSnap = msg?.data; resolve(); };
      mm.addMessageListener("YP:snapped", done);
      mm.sendAsyncMessage("YP:snap");
      setTimeout(done, 1500);   // never hold the window up for a page that does not answer
    });
    return () => { try { mm.sendAsyncMessage("YP:restore"); } catch (e) {} };
  }

  function nativePrint() {
    try { (window.ie8NativePrint || PrintUtils.startPrintWindow)(gBrowser.selectedBrowser.browsingContext, {}); } catch (e) { console.error(e); }
  }

  async function printPreview() {
    if (busy) return;
    const browser = gBrowser.selectedBrowser;
    const spec = browser.currentURI.spec;
    // PDFs keep Firefox's own printing
    if (browser.contentPrincipal.spec === "resource://pdf.js/web/viewer.html" || /\.pdf($|[?#])/i.test(spec)) {
      return nativePrint();
    }
    busy = true;
    try {
      const existing = Services.wm.getMostRecentWindow("ie8:printpreview");
      if (existing && existing.arguments?.[0]?.win === window) { existing.focus(); return; }
      if (!await ensureIeAssets()) { nativePrint(); return; }
      const restore = await snapshotVideos(browser);
      window.openDialog(BASE + "ppwin.xhtml", "_blank", FEATURES, { win: window, bc: browser.browsingContext, url: spec, title: browser.contentTitle, onClose: restore });
    } catch (e) {
      console.error("IE8 Print Preview:", e);
      nativePrint();
    } finally {
      busy = false;
    }
  }
  window.ie8PrintPreview = printPreview;

  // Print buttons, Print... items and Ctrl+P skip the preview and go straight to the Windows print dialog, as IE does.
  let printing = false;
  async function printDirect() {
    if (printing) return;
    const browser = gBrowser.selectedBrowser;
    const spec = browser.currentURI.spec;
    // PDFs print through the same Windows print dialog as every other page (the PDF viewer's own Print button lands here too),
    // but the pages are laid out by the PDF viewer, so it goes through the browser's own print job (see pdfSystemPrint).
    if (browser.contentPrincipal.spec === "resource://pdf.js/web/viewer.html" || /\.pdf($|[?#])/i.test(spec)) {
      pdfSystemPrint(browser.browsingContext, {});
      return;
    }
    printing = true;
    let restore = () => {};
    try {
      restore = await snapshotVideos(browser);
      const settings = PrintUtils.getPrintSettings("", false, true);
      settings.printBGColors = true;
      settings.printBGImages = true;
      settings.docURL = spec;
      settings.title = browser.contentTitle;   // the document name: file printers offer it as the file name
      const svc = Cc["@mozilla.org/widget/printdialog-service;1"].getService(Ci.nsIPrintDialogService);
      try {
        await svc.showPrintDialog(window, false, settings);
      } catch (e) {
        if (e.result === Cr.NS_ERROR_ABORT) return;
        throw e;
      }
      const PSSVC = Cc["@mozilla.org/gfx/printsettings-service;1"].getService(Ci.nsIPrintSettingsService);
      PSSVC.maybeSaveLastUsedPrinterNameToPrefs(settings.printerName);
      PSSVC.maybeSavePrintSettingsToPrefs(settings, Ci.nsIPrintSettings.kPrintDialogPersistSettings);
      await browser.browsingContext.print(settings);
    } catch (e) {
      console.error("IE8 Print:", e);
    } finally {
      try { restore(); } catch (e) {}
      printing = false;
    }
  }
  window.ie8PrintDirect = printDirect;

  // Anything else that asks for the in-page print panel (page menus, other scripts) gets the Windows dialog instead.
  const origStart = PrintUtils.startPrintWindow.bind(PrintUtils);
  let allowNative = false;
  PrintUtils.startPrintWindow = function(bc, opts) {
    if (allowNative || opts?.printSelectionOnly || opts?.isPreview === false) return origStart(bc, opts);
    if (bc?.currentWindowGlobal?.documentPrincipal?.spec === "resource://pdf.js/web/viewer.html") return pdfSystemPrint(bc, opts);
    return printDirect();
  };

  // A PDF is laid out for printing by the PDF viewer, which only works inside the browser's own print job. So the browser's print
  // panel is opened out of sight and told to hand over to the Windows print dialog (its "Print using the system dialog" link),
  // which then prints every page of the PDF.
  function pdfSystemPrint(bc, opts) {
    let hide = document.getElementById("ie8-pdfprint-hide");
    if (!hide) {
      hide = document.createElement("style");
      hide.id = "ie8-pdfprint-hide";
      hide.textContent = ".dialogStack, .dialogOverlay, .tab-dialog-box { visibility: hidden !important; }";
      document.documentElement.appendChild(hide);
    }
    const unhide = () => { try { hide.remove(); } catch (e) {} };
    let result;
    allowNative = true;
    try { result = origStart(bc, opts); } catch (e) { unhide(); throw e; } finally { allowNative = false; }
    (async () => {
      try {
        const src = bc.top.embedderElement;
        const t0 = Date.now();
        while (Date.now() - t0 < 15000) {
          const mgr = PrintUtils.getTabDialogBox(src).getTabDialogManager();
          for (const d of mgr._dialogs) {
            const w = d._frame?.contentWindow;
            if (w && w.PrintEventHandler?.settings && w.document.readyState === "complete") {
              w.document.dispatchEvent(new w.Event("open-system-dialog", { bubbles: true }));
              // keep the browser's panel out of sight until the print job has finished ("Printing..." is shown in it meanwhile)
              await new Promise(r => setTimeout(r, 500));
              const t1 = Date.now();
              while (Date.now() - t1 < 1800000 && PrintUtils.getTabDialogBox(src).getTabDialogManager()._dialogs.length) {
                await new Promise(r => setTimeout(r, 300));
              }
              return;
            }
          }
          await new Promise(r => setTimeout(r, 50));
        }
      } catch (e) {
        console.error("IE8 Print (PDF):", e);
      } finally {
        unhide();
      }
    })();
    return result;
  }
  window.ie8NativePrint = (bc, opts) => { allowNative = true; try { return origStart(bc, opts); } finally { allowNative = false; } };

  // The Print button runs cmd_printPreviewToggle (its command attribute fires it on the <command> element);
  // Ctrl+P and File > Print run cmd_print.
  const onCommand = ev => {
    if (ev.target?.id !== "cmd_printPreviewToggle" && ev.target?.id !== "cmd_print") return;
    ev.stopImmediatePropagation();
    ev.preventDefault();
    printDirect();
  };
  window.addEventListener("command", onCommand, true);
  window.addEventListener("unload", () => window.removeEventListener("command", onCommand, true), { once: true });
})();
