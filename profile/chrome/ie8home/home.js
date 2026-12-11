"use strict";
// IE8 "Add or Change Home Page" dialog. Opened modally by IE8CommandDropdowns.uc.js with
// window.arguments[0] = { url, tabCount, choice }; sets args.choice to "only" | "add" | "tabs" on Yes.
// The first radio button is selected when it opens, and Yes is the default button (the one that has the focus and that Enter presses).
const args = window.arguments[0];
const $ = id => document.getElementById(id);
const app = $("app");
$("url").textContent = args.url;
if (!args.tabCount) {
  $("o3").classList.add("off");
  $("o3").querySelector("input").disabled = true;
}
function yes() {
  args.choice = document.querySelector("input[name=c]:checked").value;
  window.close();
}
$("yes").addEventListener("command", yes);
$("no").addEventListener("command", () => window.close());
// The accelerator letters appear when Alt is pressed and stay until the mouse is used, as Windows does.
document.addEventListener("mousedown", () => app.classList.remove("alt"), true);
document.addEventListener("keydown", e => {
  if (["Tab","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Alt"].includes(e.key)) app.classList.add("kbd");
  if (e.key === "Alt") { app.classList.add("alt"); return; }
  if (e.key === "Escape") { window.close(); return; }
  if (e.key === "Enter") {
    // Enter presses the button that has the focus, otherwise the default button (Yes)
    const f = document.activeElement;
    if (f && (f.localName === "button")) return;
    e.preventDefault(); yes(); return;
  }
  if (e.altKey && !e.ctrlKey) {
    const k = e.key.toLowerCase();
    app.classList.add("alt");
    const pick = v => { const r = document.querySelector("input[value=" + v + "]"); if (r && !r.disabled) { r.checked = true; r.focus(); } };
    const map = { u: () => pick("only"), a: () => pick("add"), c: () => pick("tabs"), y: yes, n: () => window.close() };
    if (map[k]) { e.preventDefault(); map[k](); }
  }
}, true);
window.addEventListener("load", () => { window.sizeToContent(); });
