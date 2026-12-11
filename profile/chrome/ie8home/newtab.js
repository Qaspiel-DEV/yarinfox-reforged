"use strict";
// "Add or Change New Tab Page" dialog (the home page dialog's layout). Opened modally by IE8CommandDropdowns.uc.js with
// window.arguments[0] = { url, usable, choice }; sets args.choice to "only" | "default" on Yes.
// There is only ever one new tab page, so there is no "add" and no "use the current tabs" choice (unlike the home page dialog).
const args = window.arguments[0];
const $ = id => document.getElementById(id);
const app = $("app");
$("url").textContent = args.url;
if (!args.usable) {
  $("o1").classList.add("off");
  $("o1").querySelector("input").disabled = true;
  document.querySelector("input[value=default]").checked = true;
}
function yes() {
  args.choice = document.querySelector("input[name=c]:checked").value;
  window.close();
}
$("yes").addEventListener("command", yes);
$("no").addEventListener("command", () => window.close());
document.addEventListener("mousedown", () => app.classList.remove("alt"), true);
document.addEventListener("keydown", e => {
  if (["Tab","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Alt"].includes(e.key)) app.classList.add("kbd");
  if (e.key === "Alt") { app.classList.add("alt"); return; }
  if (e.key === "Escape") { window.close(); return; }
  if (e.key === "Enter") {
    const f = document.activeElement;
    if (f && (f.localName === "button")) return;
    e.preventDefault(); yes(); return;
  }
  if (e.altKey && !e.ctrlKey) {
    const k = e.key.toLowerCase();
    app.classList.add("alt");
    const pick = v => { const r = document.querySelector("input[value=" + v + "]"); if (r && !r.disabled) { r.checked = true; r.focus(); } };
    const map = { u: () => pick("only"), d: () => pick("default"), y: yes, n: () => window.close() };
    if (map[k]) { e.preventDefault(); map[k](); }
  }
}, true);
window.addEventListener("load", () => { window.sizeToContent(); });
