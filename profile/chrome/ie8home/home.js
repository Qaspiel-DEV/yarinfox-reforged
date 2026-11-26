"use strict";
// IE8 "Add or Change Home Page" dialog. Opened modally by IE8CommandDropdowns.uc.js with
// window.arguments[0] = { url, tabCount, choice }; sets args.choice to "only" | "add" | "tabs" on Yes.
const args = window.arguments[0];
const $ = id => document.getElementById(id);
$("url").textContent = args.url;
if (!args.tabCount) {
  $("tabsopt").classList.add("off");
  $("tabsopt").querySelector("input").disabled = true;
}
function yes() {
  args.choice = document.querySelector("input[name=c]:checked").value;
  window.close();
}
$("yes").addEventListener("click", yes);
$("no").addEventListener("click", () => window.close());
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { window.close(); return; }
  if (e.key === "Enter") { e.preventDefault(); yes(); return; }
  if (e.altKey && !e.ctrlKey) {
    const k = e.key.toLowerCase();
    const pick = v => { const r = document.querySelector(`input[value=${v}]`); if (!r.disabled) r.checked = true; };
    const map = { o: () => pick("only"), a: () => pick("add"), c: () => pick("tabs"), y: yes, n: () => window.close() };
    if (map[k]) { e.preventDefault(); map[k](); }
  }
}, true);
window.addEventListener("load", () => { window.sizeToContent(); });
