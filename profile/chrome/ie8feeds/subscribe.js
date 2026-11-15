"use strict";
// Controller for the IE8 "Subscribe to this Feed" dialog.  Arguments (window.arguments[0]): { title, url, folders:[{id,name,depth}] };
// result is written back as args.result = { name, folderId, addToBar } or left null when cancelled.
const args = window.arguments[0];
const $ = id => document.getElementById(id);

function fillFolders(selectId) {
  const sel = $("folder");
  sel.textContent = "";
  const root = document.createElementNS("http://www.w3.org/1999/xhtml", "option");
  root.value = "-1";
  root.textContent = "Feeds";
  sel.append(root);
  for (const f of args.folders) {
    const o = document.createElementNS("http://www.w3.org/1999/xhtml", "option");
    o.value = String(f.id);
    o.textContent = "\u00A0\u00A0".repeat(f.depth + 1) + f.name;
    sel.append(o);
  }
  sel.value = String(selectId === undefined ? -1 : selectId);
}

$("name").value = args.title || args.url || "";
fillFolders(args.lastFolder);

$("newfolder").addEventListener("click", async () => {
  const name = { value: "New Folder" };
  if (!Services.prompt.prompt(window, "New Folder", "Folder Name:", name, null, {})) return;
  const n = name.value.trim();
  if (!n) return;
  try {
    const B = ChromeUtils.importESModule("chrome://userchrome/content/ie8feeds/bridge.sys.mjs");
    const r = await B.addFolder(n);
    args.folders.push({ id: r.id, name: n, depth: 0 });
    fillFolders(r.id);
  } catch (e) { console.error(e); }
});

function accept() {
  const name = $("name").value.trim();
  if (!name) { $("name").focus(); return; }
  args.result = { name, folderId: +$("folder").value, addToBar: $("bar").checked };
  window.close();
}
$("ok").addEventListener("click", accept);
$("cancel").addEventListener("click", () => window.close());
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id !== "cancel" && e.target.id !== "newfolder") { e.preventDefault(); accept(); }
  else if (e.key === "Escape") window.close();
});
window.addEventListener("load", () => { window.sizeToContent(); $("name").focus(); $("name").select(); });
