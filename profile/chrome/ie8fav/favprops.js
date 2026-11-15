"use strict";
// IE8 favorite "Properties". window.arguments[0] = { guid, name, url, created, visits, entry:{icon,src}|null, result }
const args = window.arguments[0];
const $ = id => document.getElementById(id);
const F = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs");
const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");

let entry = args.entry;      // the icon as currently chosen in this dialog (null = the site's own icon)
let saved = { name: args.name, url: args.url, entry: args.entry };
let anySaved = false;

function showIcon() {
  $("icon").src = entry ? entry.icon : "page-icon:" + $("url").value.trim();
  $("iconnote").textContent = entry ? "Custom icon" : "";
}

function dirty() {
  const same = $("name").value === saved.name && $("url").value === saved.url &&
    (entry ? entry.icon : "") === (saved.entry ? saved.entry.icon : "");
  $("apply").disabled = same;
}

$("name").value = args.name;
$("url").value = args.url;
$("created").textContent = args.created ? new Date(args.created).toLocaleString() : "";
$("visits").textContent = String(args.visits);
showIcon();
for (const id of ["name", "url"]) $(id).addEventListener("input", () => { if (id === "url" && !entry) showIcon(); dirty(); });

$("change").addEventListener("click", () => {
  const a = { entry, result: null };
  window.openDialog("chrome://userchrome/content/ie8fav/chicon.xhtml", "_blank",
    "chrome,dialog=yes,dependent,modal,titlebar,close,centerscreen,resizable=no", a);
  if (!a.result) return;
  entry = a.result.reset ? null : { icon: a.result.icon, src: a.result.src };
  showIcon();
  dirty();
});

async function save() {
  const name = $("name").value.trim();
  const url = $("url").value.trim();
  if (!name) { $("name").focus(); return false; }
  if (!URL.canParse(url)) {
    Services.prompt.alert(window, "Properties", "The address is not valid. Check the URL and try again.");
    $("url").focus();
    return false;
  }
  try {
    const upd = { guid: args.guid, title: name };
    if (url !== saved.url) upd.url = url;
    await PlacesUtils.bookmarks.update(upd);
    if ((entry ? entry.icon : "") !== (saved.entry ? saved.entry.icon : "")) await F.setIcon(args.guid, entry);
  } catch (e) {
    console.error(e);
    Services.prompt.alert(window, "Properties", "The favorite could not be saved.");
    return false;
  }
  $("name").value = name;
  $("url").value = url;
  saved = { name, url, entry };
  anySaved = true;
  args.result = { saved: true };
  dirty();
  return true;
}

$("ok").addEventListener("click", async () => { if (await save()) window.close(); });
$("apply").addEventListener("click", () => save());
$("cancel").addEventListener("click", () => window.close());
document.addEventListener("keydown", async e => {
  if (e.key === "Enter" && !/^(cancel|change|apply)$/.test(e.target.id)) { e.preventDefault(); if (await save()) window.close(); }
  else if (e.key === "Escape") window.close();
});
window.addEventListener("load", () => { window.sizeToContent(); $("name").focus(); $("name").select(); });
