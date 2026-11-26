"use strict";
// window.arguments[0] = { result }  ->  "all" | "current" | null (closed with the X or Esc)
const args = window.arguments[0];
const $ = id => document.getElementById(id);
// "Close all tabs" is the default button (blue fill) until focus moves to the other one.
$("current").addEventListener("focus", () => { $("all").classList.remove("def"); });
function done(r) { args.result = r; args.always = $("always").checked; window.close(); }
$("all").addEventListener("click", () => done("all"));
$("current").addEventListener("click", () => done("current"));
window.addEventListener("keydown", e => {
  if (e.key === "Alt") $("app").classList.add("alt");
  if (e.key === "Escape") { done(null); return; }
  if (e.altKey) {
    const k = e.key.toLowerCase();
    if (k === "t") { e.preventDefault(); done("all"); }
    else if (k === "c") { e.preventDefault(); done("current"); }
    else if (k === "a") { e.preventDefault(); $("always").checked = !$("always").checked; }
  }
});
// IE's dialog is a plain modal-frame dialog, which has no icon in its caption (a Firefox window shows its own icon).
function hideCaptionIcon() {
  try {
    const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
    const hwnd = ctypes.voidptr_t(ctypes.UInt64(window.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle));
    const user32 = ctypes.open("user32.dll");
    const SetWindowPos = user32.declare("SetWindowPos", ctypes.winapi_abi, ctypes.int, ctypes.voidptr_t, ctypes.voidptr_t, ctypes.int, ctypes.int, ctypes.int, ctypes.int, ctypes.unsigned_int);
    const SendMessageW = user32.declare("SendMessageW", ctypes.winapi_abi, ctypes.voidptr_t, ctypes.voidptr_t, ctypes.unsigned_int, ctypes.uintptr_t, ctypes.intptr_t);
    // The window is already a modal-frame dialog; it only shows an icon because Firefox set one explicitly. Take it away.
    for (const which of [0, 1]) SendMessageW(hwnd, 0x80 /* WM_SETICON */, which, 0);
    SetWindowPos(hwnd, null, 0, 0, 0, 0, 0x2 | 0x1 | 0x4 | 0x20 | 0x10); // NOMOVE | NOSIZE | NOZORDER | FRAMECHANGED | NOACTIVATE
    user32.close();
  } catch (e) { console.error("closetabs caption icon", e); }
}
// Windows centres a dialog over the window that opened it.
function centreOnOpener() {
  try {
    const o = window.opener;
    if (!o || o.closed) return;
    window.moveTo(Math.round(o.screenX + (o.outerWidth - window.outerWidth) / 2), Math.round(o.screenY + (o.outerHeight - window.outerHeight) / 2));
  } catch (e) {}
}
window.addEventListener("load", () => {
  if (args.viaAlt) $("app").classList.add("alt");
  if (args.viaKeyboard) $("app").classList.add("kb");
  window.sizeToContent(); centreOnOpener(); hideCaptionIcon(); // Windows only draws the dotted focus rectangle when the keyboard is in use (Alt+F4, then Tab and so on).
  $("all").focus({ focusVisible: false });
});
