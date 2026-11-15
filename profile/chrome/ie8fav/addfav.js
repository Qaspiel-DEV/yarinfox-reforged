"use strict";
// IE8 "Add a Favorite". window.arguments[0] = { url, title, folders:[{guid,name,depth}], defaultGuid, result }
// result becomes { name, parentGuid } when accepted.
const args = window.arguments[0];
const $ = id => document.getElementById(id);
const F = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs");

function fillFolders(selectGuid) {
  const sel = $("folder");
  sel.textContent = "";
  for (const f of args.folders) {
    const o = document.createElementNS("http://www.w3.org/1999/xhtml", "option");
    o.value = f.guid;
    o.textContent = "  ".repeat(f.depth) + f.name;
    sel.append(o);
  }
  sel.value = selectGuid;
}

$("name").value = args.title || args.url || "";
fillFolders(args.defaultGuid);

$("newfolder").addEventListener("click", async () => {
  const name = { value: "New Folder" };
  if (!Services.prompt.prompt(window, "Create a Folder", "Folder Name:", name, null, {})) return;
  const n = name.value.trim();
  if (!n) return;
  try {
    const parent = $("folder").value;
    const guid = await F.addFolder(parent, n);
    args.folders = await F.folderList();
    fillFolders(guid);
  } catch (e) { console.error(e); }
});

function accept() {
  const name = $("name").value.trim();
  if (!name) { $("name").focus(); return; }
  args.result = { name, parentGuid: $("folder").value };
  window.close();
}
$("ok").addEventListener("click", accept);
$("cancel").addEventListener("click", () => window.close());
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id !== "cancel" && e.target.id !== "newfolder") { e.preventDefault(); accept(); }
  else if (e.key === "Escape") window.close();
});
window.addEventListener("load", () => { window.sizeToContent(); $("name").focus(); $("name").select(); });
