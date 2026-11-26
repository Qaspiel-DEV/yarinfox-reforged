"use strict";
// IE's Print Preview window.  window.arguments[0] = { win: <browser window>, bc: <BrowsingContext to print>, url }.
// The toolbar and page buttons are IE's own PREVIEW.DLG and button images (pulled from the installed IE by
// extract-ie-preview.ps1 into ./ie/); the page area is a browser element showing Firefox's own print preview.
// IE's controls are wired to Firefox's print settings; Print and Page Setup use the Windows dialogs.

const args = window.arguments[0];
const opener = args.win;
const sourceBC = args.bc.top;
const IE_URL = "chrome://userchrome/content/ie8print/ie/";
const NS_PRINT = Ci.nsIPrintSettings;
const $ = id => ui.contentDocument.getElementById(id);

// kept so a problem can be read back from the window (window.ppLog / window.ppState())
const ppLog = [];
window.ppLog = ppLog;
window.ppState = () => ({ sheetCount, currentPage, rendering, paneHidden: pane?.hidden, hasFrameLoader: !!pane?.frameLoader, zoom: pane?.fullZoom });
function logErr(where, e) {
  ppLog.push(where + ": " + e + (e && e.stack ? " | " + e.stack : ""));
  console.error("IE8 Print Preview " + where + ":", e);
}

const ui = document.getElementById("ui");
const stack = document.getElementById("stack");

let pane = null;           // the <browser> that holds Firefox's print preview
let settings = null;
let sheetCount = 1;
let currentPage = 1;
let headersOn = true;
let rendering = false;
let pendingRender = false;
let pageWidthIn = 8.5, pageHeightIn = 11;
let orientationLocked = false;
let zoomMode = "page";      // "page" = View Full Page, "width" = View Full Width

function filePath(url) {
  const reg = Cc["@mozilla.org/chrome/chrome-registry;1"].getService(Ci.nsIChromeRegistry);
  return reg.convertChromeURL(Services.io.newURI(url)).QueryInterface(Ci.nsIFileURL).file.path;
}

// ---- IE's window, turned into a page Firefox can show -------------------------------------------------------------
async function buildUi() {
  const dir = filePath(IE_URL);
  let t = await IOUtils.readUTF8(PathUtils.join(dir, "preview.dlg"));
  t = t.replace(/^﻿/, "")
       .replace(/<\?import[^>]*\?>/gi, "")
       .replace(/<IE:[^>]*>/gi, "")                       // IE's printing behaviours (Trident only)
       .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "")   // IE's own preview script
       .replace(/\sonLoad="[^"]*"/i, "")
       .replace(/<html xmlns:ie>/i, "<html>");
  // the page area is Firefox's; IE's own page holders are not needed
  t = t.replace("</head>", `<style>
html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; background: ThreeDFace; }
body, td, select, input { font: 12px "Segoe UI", Tahoma, sans-serif; }
#idDivToolbar { position: absolute; top: 0; left: 0; width: 100%; z-index: 2; }
#tbCenterAlign { z-index: 0 !important; }
#idDivToolbar2 { visibility: visible !important; position: absolute !important; left: 0; bottom: 0; width: 100%; height: 48px; }
#OverflowContainer, .MarginAnchor, .MarginOutline { display: none !important; }
td.uiPane { font-size: 12px; }
input[type=image] { cursor: default; }
</style></head>`);
  await IOUtils.writeUTF8(PathUtils.join(dir, "preview.html"), t);
  ui.src = IE_URL + "preview.html";
  // wait until the IE page itself (not the blank page the frame starts with) has finished loading
  for (let i = 0; i < 200; i++) {
    const d = ui.contentDocument;
    if (d && d.readyState === "complete" && d.location.href.endsWith("/preview.html") && d.getElementById("idDivToolbar2")) return;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error("IE's preview page did not load");
}

// ---- IE's button images: normal / hover / down / disabled --------------------------------------------------------
const stateOf = new Map();   // img -> { disabled, hover, down, on }
function imgBase(img) { return img.dataset.base; }
function paintImg(img) {
  const s = stateOf.get(img);
  let suffix = "";
  if (s.disabled) suffix = "_disabled";
  else if (s.down) suffix = "_down";
  else if (s.hover) suffix = "_hover";
  img.src = imgBase(img) + suffix + ".png";
}
function setDisabled(img, d) { stateOf.get(img).disabled = d; img.disabled = d; paintImg(img); }
function wireImage(img, base, onClick) {
  img.dataset.base = base;
  stateOf.set(img, { disabled: false, hover: false, down: false });
  img.addEventListener("mouseenter", () => { stateOf.get(img).hover = true; paintImg(img); });
  img.addEventListener("mouseleave", () => { const s = stateOf.get(img); s.hover = false; s.down = false; paintImg(img); });
  img.addEventListener("mousedown", e => { if (e.button === 0) { stateOf.get(img).down = true; paintImg(img); } });
  img.addEventListener("mouseup", () => { stateOf.get(img).down = false; paintImg(img); });
  img.addEventListener("click", e => { e.preventDefault(); if (!stateOf.get(img).disabled) onClick(); });
  paintImg(img);
}

// ---- Firefox's print preview ---------------------------------------------------------------------------------------
function createPane() {
  const b = document.createXULElement("browser");
  const rt = sourceBC.currentRemoteType;
  const ctx = sourceBC.originAttributes.userContextId;
  if (ctx) b.setAttribute("usercontextid", ctx);
  b.setAttribute("initialBrowsingContextGroupId", sourceBC.group.id);
  b.setAttribute("type", "content");
  if (rt) { b.setAttribute("remoteType", rt); b.setAttribute("remote", "true"); }
  b.setAttribute("previewtype", "source");
  b.setAttribute("printpreview", "true");
  b.setAttribute("nodefaultsrc", "true");
  b.setAttribute("disablehistory", "true");
  b.addEventListener("contextmenu", e => e.preventDefault());
  b.addEventListener("DOMWindowClose", e => { e.stopPropagation(); e.preventDefault(); });
  stack.appendChild(b);
  return b;
}

function layoutPane() {
  const top = $("idDivToolbar").offsetHeight || 31;
  pane.style.marginTop = top + "px";
  pane.style.marginBottom = "48px";
}

function applySettings() {
  settings.orientation = $("portrait").dataset.active === "1" ? NS_PRINT.kPortraitOrientation : NS_PRINT.kLandscapeOrientation;
  const sel = $("selectScale").value;
  if (sel === "-1") {
    settings.shrinkToFit = true;
    settings.scaling = 1.0;
  } else {
    let pct = sel === "0" ? parseInt($("inputCustomScale").value, 10) : parseInt(sel, 10);
    if (!(pct >= 10 && pct <= 500)) pct = 100;
    settings.shrinkToFit = false;
    settings.scaling = pct / 100;
  }
  if (headersOn) {
    settings.headerStrLeft = "&T"; settings.headerStrCenter = ""; settings.headerStrRight = "&U";
    settings.footerStrLeft = "&PT"; settings.footerStrCenter = ""; settings.footerStrRight = "&D";
  } else {
    for (const k of ["headerStrLeft", "headerStrCenter", "headerStrRight", "footerStrLeft", "footerStrCenter", "footerStrRight"]) settings[k] = "";
  }
  // IE's preview shows the page as it is on screen: with its colours and background pictures
  settings.printBGColors = true;
  settings.printBGImages = true;
  settings.docURL = args.url;
  settings.title = "";
}

async function render() {
  if (rendering) { pendingRender = true; return; }
  rendering = true;
  try {
    do {
      pendingRender = false;
      applySettings();
      let r;
      if (!pane.dataset.started) {
        pane.dataset.started = "1";
        r = await pane.frameLoader.printPreview(settings, sourceBC);
      } else {
        r = await pane.frameLoader.printPreview(settings, null);
      }
      sheetCount = r.sheetCount || 1;
      pane.setAttribute("sheet-count", sheetCount);
      pane.setAttribute("current-page", 1);
      currentPage = 1;
      if (r.pageWidth && r.pageHeight) {
        pageWidthIn = r.pageWidth; pageHeightIn = r.pageHeight;
        if (r.orientation === "landscape" && pageWidthIn < pageHeightIn) [pageWidthIn, pageHeightIn] = [pageHeightIn, pageWidthIn];
      } else {
        const w = settings.paperWidth, h = settings.paperHeight;
        const landscape = settings.orientation === NS_PRINT.kLandscapeOrientation;
        pageWidthIn = landscape ? h : w; pageHeightIn = landscape ? w : h;
      }
      // a page that sets its own orientation (@page) locks IE's two orientation buttons, as IE does
      orientationLocked = r.orientation && r.orientation !== "unspecified";
      pane.hidden = false;
      updateOrientation();
      updateZoom();
      updateNav();
    } while (pendingRender);
  } catch (e) {
    logErr("render", e);
  } finally {
    rendering = false;
  }
}

function updateOrientation() {
  const portrait = $("portrait").dataset.active === "1";
  // IE shows the orientation that is in use as the pressed (disabled) button
  setDisabled($("portrait"), portrait || orientationLocked);
  setDisabled($("landscape"), !portrait || orientationLocked);
}

function updateZoom() {
  if (!pane) return;
  const paneW = stack.getBoundingClientRect().width;
  const paneH = stack.getBoundingClientRect().height - (parseInt(pane.style.marginTop, 10) || 0) - (parseInt(pane.style.marginBottom, 10) || 0);
  let z = 1;
  if (zoomMode === "page" && pageWidthIn && pageHeightIn) {
    // the preview fits the pane's width at 100%; to see a whole sheet its height must also fit
    const sheetH = paneW * (pageHeightIn / pageWidthIn);
    z = Math.max(0.2, Math.min(1, (paneH - 8) / sheetH));
  }
  try { pane.fullZoom = z; } catch (e) { /* not zoomable yet */ }
}

// ---- page navigation -----------------------------------------------------------------------------------------------
function updateNav() {
  $("spanPageTotal").textContent = String(sheetCount);
  $("inputPageNum").value = String(currentPage);
  setDisabled($("begin"), currentPage <= 1);
  setDisabled($("prev"), currentPage <= 1);
  setDisabled($("next"), currentPage >= sheetCount);
  setDisabled($("end"), currentPage >= sheetCount);
}

function navigate(navType, pageNum) {
  const P = Ci.nsIWebBrowserPrint;
  currentPage = pageNum;
  updateNav();
  pane.sendMessageToActor("Printing:Preview:Navigate", { navType, pageNum }, "Printing");
}
const gotoPage = n => navigate(Ci.nsIWebBrowserPrint.PRINTPREVIEW_GOTO_PAGENUM, Math.min(Math.max(1, n), sheetCount));

// ---- printing and page setup (the Windows dialogs, as IE uses) --------------------------------------------------
async function doPrint() {
  try {
    applySettings();
    const svc = Cc["@mozilla.org/widget/printdialog-service;1"].getService(Ci.nsIPrintDialogService);
    try {
      await svc.showPrintDialog(window, false, settings);
    } catch (e) {
      if (e.result === Cr.NS_ERROR_ABORT) return;
      throw e;
    }
    const PSSVC = Cc["@mozilla.org/gfx/printsettings-service;1"].getService(Ci.nsIPrintSettingsService);
    PSSVC.maybeSaveLastUsedPrinterNameToPrefs(settings.printerName);
    PSSVC.maybeSavePrintSettingsToPrefs(settings, NS_PRINT.kPrintDialogPersistSettings);
    await pane.browsingContext.print(settings);
    window.close();
  } catch (e) {
    logErr("print", e);
  }
}

function pageSetup() {
  try {
    applySettings();
    const svc = Cc["@mozilla.org/widget/printdialog-service;1"].getService(Ci.nsIPrintDialogService);
    svc.showPageSetupDialog(window, settings, null);
    // the dialog may have changed paper size or orientation
    const landscape = settings.orientation === NS_PRINT.kLandscapeOrientation;
    $("portrait").dataset.active = landscape ? "0" : "1";
    render();
  } catch (e) {
    if (e.result !== Cr.NS_ERROR_ABORT) console.error("IE8 Print Preview: page setup failed", e);
  }
}

// ---- start ---------------------------------------------------------------------------------------------------------
async function init() {
  ppLog.push("init");
  await buildUi();
  ppLog.push("ui built");
  const doc = ui.contentDocument;

  // only what the preview can really do: IE's other multi-page views are not available with Firefox's single-column preview
  const sp = $("selectPages");
  for (const o of [...sp.options]) if (o.value !== "1") o.remove();

  settings = opener.PrintUtils.getPrintSettings("", false, true);
  $("portrait").dataset.active = settings.orientation === NS_PRINT.kLandscapeOrientation ? "0" : "1";
  headersOn = !!(settings.headerStrLeft || settings.headerStrRight || settings.footerStrLeft || settings.footerStrRight);
  if (!headersOn && !settings.headerStrLeft && !settings.footerStrLeft) headersOn = true;

  wireImage($("printimg"), "printimg", doPrint);
  wireImage($("portrait"), "portrait", () => { $("portrait").dataset.active = "1"; updateOrientation(); render(); });
  wireImage($("landscape"), "landscape", () => { $("portrait").dataset.active = "0"; updateOrientation(); render(); });
  wireImage($("settings"), "settings", pageSetup);
  wireImage($("headerimg"), "headerimg", () => { headersOn = !headersOn; render(); });
  wireImage($("zoomWidth"), "zoomwidth", () => { zoomMode = "width"; updateZoom(); });
  wireImage($("zoomPage"), "zoompage", () => { zoomMode = "page"; updateZoom(); });
  wireImage($("helpimg"), "helpimg", () => {});
  wireImage($("begin"), "leftmost", () => navigate(Ci.nsIWebBrowserPrint.PRINTPREVIEW_HOME, 1));
  wireImage($("prev"), "left", () => gotoPage(currentPage - 1));
  wireImage($("next"), "right", () => gotoPage(currentPage + 1));
  wireImage($("end"), "rightmost", () => navigate(Ci.nsIWebBrowserPrint.PRINTPREVIEW_END, sheetCount));

  $("selectScale").addEventListener("change", () => {
    $("cellCustomScale").style.display = $("selectScale").value === "0" ? "" : "none";
    render();
  });
  $("inputCustomScale").addEventListener("change", render);
  $("inputPageNum").addEventListener("change", () => gotoPage(parseInt($("inputPageNum").value, 10) || 1));
  $("selectScale").value = settings.shrinkToFit ? "-1" : "100";

  doc.addEventListener("keydown", onKey, true);
  document.addEventListener("keydown", onKey, true);

  ppLog.push("wired");
  pane = createPane();
  ppLog.push("pane created");
  // Firefox tells the browser which sheet is showing
  new MutationObserver(() => {
    const n = parseInt(pane.getAttribute("current-page"), 10);
    if (n && n !== currentPage) { currentPage = n; updateNav(); }
  }).observe(pane, { attributes: true, attributeFilter: ["current-page"] });

  layoutPane();
  window.addEventListener("resize", () => { layoutPane(); updateZoom(); });
  updateOrientation();
  updateNav();
  ppLog.push("rendering");
  await render();
  ppLog.push("rendered");
  ui.contentWindow.focus();
}

function onKey(e) {
  if (e.key === "Escape") { window.close(); return; }
  if (e.key === "F1") { e.preventDefault(); return; }
  if (!e.altKey || e.ctrlKey) return;
  const clickId = { p: "printimg", o: "portrait", l: "landscape", u: "settings", e: "headerimg", w: "zoomWidth", 1: "zoomPage" }[e.key.toLowerCase()];
  if (clickId) { e.preventDefault(); $(clickId).click(); return; }
  const focusId = { n: "selectPages", s: "selectScale", t: "inputCustomScale", a: "inputPageNum" }[e.key.toLowerCase()];
  if (focusId) { e.preventDefault(); $(focusId).focus(); return; }
  if (e.key === "Home") { e.preventDefault(); $("begin").click(); }
  else if (e.key === "End") { e.preventDefault(); $("end").click(); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); $("prev").click(); }
  else if (e.key === "ArrowRight") { e.preventDefault(); $("next").click(); }
}

window.addEventListener("load", () => init().catch(e => { logErr("init", e); if (!window.ppKeepOpen) window.close(); }), { once: true });
window.addEventListener("unload", () => {
  try { pane?.frameLoader?.exitPrintPreview(); } catch (e) { /* already gone */ }
  try { args.onClose?.(); } catch (e) { /* the page may be gone */ }
}, { once: true });
