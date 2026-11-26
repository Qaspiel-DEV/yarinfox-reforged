"use strict";
// IE8's "Customize Toolbar" window. window.arguments[0].api = window.ie8cb of the browser window (see JS\IE8CommandItems.uc.js).
// Behaviour copied from the real window: Add puts the chosen button before the selected one (at the end if the end marker is selected) and the
// selection stays on the same button; Remove keeps the selection at the same place; Move Up / Move Down keep the moved button selected;
// the last entry of "Current toolbar buttons" is an end marker that can be selected but not removed or moved; the push button that has the focus is
// drawn as the default button (blue), otherwise Close is.
const args = window.arguments[0];
const api = args.api;
const $ = id => document.getElementById(id);
const IMG = "chrome://userchrome/content/images/ie8cb/";
const large = api.large();
// list box geometry measured in the real window: rows are 18px (26px with large icons), 7 (5) rows fit, the horizontal extent is 215 (223) px
const G = large ? { rowH: 26, page: 5, ext: 223 } : { rowH: 18, page: 7, ext: 215 };
const VIEW_H = 144;
const STEP = VIEW_H / G.page;      // scroll-bar pixels for one row
if (large) { $("avail").classList.add("large"); $("cur").classList.add("large"); }

let avail = [], cur = [], availSel = 0, curSel = 0;

function row(e, sel, dummy) {
  const d = document.createElement("div");
  d.className = "item" + (sel ? " sel" : "") + (dummy ? " dummy" : "");
  if (e.key !== "sep" && !e.noIcon && !dummy) {
    if (!e.key.startsWith("ext:") || e.icon) { const im = document.createElement("img"); im.className = "ic"; im.src = e.icon ? e.icon : IMG + e.key + (large ? "-l" : "") + ".png"; im.alt = ""; d.appendChild(im); }
  }
  d.appendChild(document.createTextNode(e.label));
  return d;
}

// ---- list box ----
function topRow(el) { return Math.round(el.scrollTop / STEP); }
function applyScroll(el) { el.querySelector(".rows").style.transform = "translateY(" + (-topRow(el) * G.rowH) + "px)"; }
function setTop(el, r) { el.scrollTop = Math.max(0, r) * STEP; applyScroll(el); }
function layout(el, count) {
  const inner = el.querySelector(".inner");
  inner.style.height = Math.round(STEP * count) + "px";
  inner.style.width = G.ext + "px";
  el.querySelector(".view").style.width = G.ext + "px";
  el.querySelector(".rows").style.width = G.ext + "px";
}
function keepVisible(id, sel) {
  const el = $(id), r = topRow(el);
  if (sel < r) setTop(el, sel);
  else if (sel > r + G.page - 1) setTop(el, sel - G.page + 1);
}
for (const id of ["avail", "cur"]) $(id).addEventListener("scroll", () => applyScroll($(id)));

function render(scroll = true) {
  const A = $("avail").querySelector(".rows"), C = $("cur").querySelector(".rows");
  A.textContent = ""; C.textContent = "";
  avail.forEach((e, i) => {
    const r = row(e, i === availSel, false);
    r.addEventListener("mousedown", ev => { availSel = i; setFocus("avail"); render(false); ev.preventDefault(); $("avail").focus(); });
    r.addEventListener("dblclick", () => doAdd());
    A.appendChild(r);
  });
  cur.forEach((e, i) => {
    const r = row(e, i === curSel, false);
    r.addEventListener("mousedown", ev => { curSel = i; setFocus("cur"); render(false); ev.preventDefault(); $("cur").focus(); });
    r.addEventListener("dblclick", () => doRemove());
    C.appendChild(r);
  });
  const end = row({ key: "sep", label: "Separator" }, curSel === cur.length, true);
  end.addEventListener("mousedown", ev => { curSel = cur.length; setFocus("cur"); render(false); ev.preventDefault(); $("cur").focus(); });
  C.appendChild(end);
  layout($("avail"), avail.length);
  layout($("cur"), cur.length + 1);
  $("remove").disabled = $("up").disabled = $("down").disabled = curSel >= cur.length;
  if (curSel === 0) $("up").disabled = true;
  if (curSel === cur.length - 1) $("down").disabled = true;
  applyScroll($("avail")); applyScroll($("cur"));
  if (scroll) { keepVisible("avail", availSel); keepVisible("cur", curSel); }
}

// the push button that has the focus is the default button (blue); otherwise Close is
const BTNS = ["add", "remove", "up", "down", "reset", "close"];
function setDef(id) { for (const b of BTNS) $(b).classList.toggle("def", b === id); }
function setFocus(l) { setDef("close"); $("avail").classList.toggle("focus", l === "avail"); $("cur").classList.toggle("focus", l === "cur"); }
function load() { avail = api.available(); cur = api.current(); }
function clamp() { availSel = Math.max(0, Math.min(availSel, avail.length - 1)); curSel = Math.max(0, Math.min(curSel, cur.length)); }

function doAdd() {
  const e = avail[availSel]; if (!e) return;
  api.add(e.key, curSel);
  load(); curSel = curSel + 1; clamp();
  render(); $("add").focus();
}
function doRemove() {
  if (curSel >= cur.length) return;
  api.remove(curSel);
  load(); clamp(); render();
}
function doMove(d) {
  if (curSel >= cur.length) return;
  const to = curSel + d; if (to < 0 || to >= cur.length) return;
  api.move(curSel, to); load(); curSel = to; render();
}
function doReset() { api.reset(); load(); availSel = 0; curSel = 0; render(); setTop($("avail"), 0); setTop($("cur"), 0); }
$("add").addEventListener("click", doAdd);
$("remove").addEventListener("click", doRemove);
$("up").addEventListener("click", () => doMove(-1));
$("down").addEventListener("click", () => doMove(1));
$("reset").addEventListener("click", doReset);
$("close").addEventListener("click", () => window.close());
for (const id of BTNS) {
  $(id).addEventListener("mousedown", () => { $("avail").classList.remove("focus"); $("cur").classList.remove("focus"); });
  $(id).addEventListener("focus", () => setDef(id));
}
for (const id of ["avail", "cur"]) {
  $(id).addEventListener("focus", () => setFocus(id));
  $(id).addEventListener("blur", () => { $(id).classList.remove("focus"); });
  $(id).addEventListener("keydown", e => {
    const isA = id === "avail";
    const n = isA ? avail.length : cur.length + 1;
    let v = isA ? availSel : curSel;
    if (e.key === "ArrowDown") v++; else if (e.key === "ArrowUp") v--; else if (e.key === "Home") v = 0; else if (e.key === "End") v = n - 1;
    else if (e.key === "PageDown") v += G.page - 1; else if (e.key === "PageUp") v -= G.page - 1; else return;
    e.preventDefault();
    v = Math.max(0, Math.min(v, n - 1));
    if (isA) availSel = v; else curSel = v;
    render();
  });
}
window.addEventListener("keydown", e => {
  if (e.key === "Alt") $("app").classList.add("alt");
  if (e.key === "Escape") { window.close(); return; }
  if (e.altKey) {
    const k = e.key.toLowerCase();
    const map = { a: () => $("add").click(), r: () => $("remove").click(), c: () => window.close(), e: () => $("reset").click(), u: () => $("up").click(), d: () => $("down").click(), v: () => $("avail").focus(), t: () => $("cur").focus() };
    if (map[k]) { e.preventDefault(); map[k](); }
  }
});
// IE's window is a plain modal-frame dialog without a caption icon.
function hideCaptionIcon() {
  try {
    const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
    const hwnd = ctypes.voidptr_t(ctypes.UInt64(window.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle));
    const user32 = ctypes.open("user32.dll");
    const SetWindowPos = user32.declare("SetWindowPos", ctypes.winapi_abi, ctypes.int, ctypes.voidptr_t, ctypes.voidptr_t, ctypes.int, ctypes.int, ctypes.int, ctypes.int, ctypes.unsigned_int);
    const SendMessageW = user32.declare("SendMessageW", ctypes.winapi_abi, ctypes.voidptr_t, ctypes.voidptr_t, ctypes.unsigned_int, ctypes.uintptr_t, ctypes.intptr_t);
    for (const which of [0, 1]) SendMessageW(hwnd, 0x80, which, 0);
    SetWindowPos(hwnd, null, 0, 0, 0, 0, 0x2 | 0x1 | 0x4 | 0x20 | 0x10);
    user32.close();
  } catch (e) { console.error("cmdbar caption icon", e); }
}
// IE puts the window at a fixed offset from the browser window (+23, +63 from its top-left corner).
function place() {
  try { const o = window.opener; if (o && !o.closed) window.moveTo(o.screenX + 23, o.screenY + 63); } catch (e) { }
}
window.addEventListener("load", () => {
  load(); availSel = 0; curSel = cur.length; render();
  window.sizeToContent(); place(); hideCaptionIcon();
  setFocus("cur"); $("cur").focus();
  keepVisible("cur", curSel);
});
