"use strict";
// Controller for the IE8 "Feed Properties" dialog.  window.arguments[0] = { props, result }.
const args = window.arguments[0];
const p = args.props;
const $ = id => document.getElementById(id);
const fmt = m => (m % 1440 === 0 ? (m / 1440) + (m === 1440 ? " day" : " days") : (m % 60 === 0 ? (m / 60) + (m === 60 ? " hour" : " hours") : m + " minutes"));

$("name").value = p.name;
$("last").textContent = p.lastupdate
  ? new Date(p.lastupdate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) + " " + new Date(p.lastupdate).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
  : "Never";
$("defsched").textContent = "(" + fmt(p.defDelay) + ")";
const custom = p.scandelay > 0;
$("sdef").checked = !custom;
$("scus").checked = custom;
if (custom) {
  const sel = $("every");
  if (![...sel.options].some(o => +o.value === p.scandelay)) {
    const o = document.createElementNS("http://www.w3.org/1999/xhtml", "option");
    o.value = String(p.scandelay);
    o.textContent = fmt(p.scandelay);
    sel.append(o);
  }
  sel.value = String(p.scandelay);
}
$("every").disabled = !custom;
const maxv = p.maxitems > 0 ? p.maxitems : p.defMax;
$("max").value = String(maxv);
$("maxval").textContent = String(maxv);

for (const r of [$("sdef"), $("scus")]) r.addEventListener("change", () => { $("every").disabled = !$("scus").checked; });
$("max").addEventListener("input", () => { $("maxval").textContent = $("max").value; });

function accept() {
  const name = $("name").value.trim();
  if (!name) { Services.prompt.alert(window, "Windows Internet Explorer", "Please enter a valid feed name."); return; }
  const maxitems = +$("max").value;
  args.result = {
    name,
    scandelay: $("scus").checked ? +$("every").value : 0,
    maxitems: maxitems === p.defMax && !(p.maxitems > 0) ? 0 : maxitems,
  };
  window.close();
}
$("ok").addEventListener("click", accept);
$("cancel").addEventListener("click", () => window.close());
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id !== "cancel") { e.preventDefault(); accept(); }
  else if (e.key === "Escape") window.close();
});
window.addEventListener("load", () => { window.sizeToContent(); $("name").focus(); $("name").select(); });
