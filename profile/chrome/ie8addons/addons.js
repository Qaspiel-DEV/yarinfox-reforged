// IE8 "Manage Add-ons" window, driven by what this browser has installed.
"use strict";

const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
const HTMLNS = "http://www.w3.org/1999/xhtml";
const IMG = "chrome://userchrome/content/ie8addons/";

const PREF_ACCEL = "ie8.addons.accelerators";
const PREF_RULES = "ie8.addons.inprivateRules";
const PREF_LOCK = "ie8.addons.lockDefaultSearch";
const PREF_LOCKNAME = "ie8.addons.lockedEngine";

const FROM = "http://go.microsoft.com/fwlink/?LinkID=99193";
const ACCEL = [
  { id: "blog", name: "Blog with Windows Live", address: "live.com", category: "Blog", avail: "Document, Selection, Link", home: "http://spaces.live.com/" },
  { id: "mail", name: "E-mail with Windows Live", address: "live.com", category: "Email", avail: "Document, Selection, Link", home: "http://mail.live.com/" },
  { id: "map", name: "Map with Live Search", address: "live.com", category: "Map", avail: "Selection", home: "http://maps.live.com/" },
  { id: "translate", name: "Translate with Live Search", address: "live.com", category: "Translate", avail: "Document, Selection, Link", home: "http://translator.live.com/?ref=IE8Activity" },
];
const CATEGORIES = ["Blog", "Define", "Email", "Map", "Search", "Share", "Translate"];

// Part of the theme itself, so not listed (and not removable) here: Tip Tab, Suggested Sites. Feedbro stays an ordinary add-on that can be installed and removed.
const THEME_ADDONS = new Set(["tiptab@william.wong", "suggestedSites@bruni.com"]);

const SHOW = ["All add-ons", "Currently loaded add-ons", "Run without permission", "Downloaded controls"];

const browserWin = () => Services.wm.getMostRecentWindow("navigator:browser");

function h(tag, props, ...kids) {
  const e = document.createElementNS(HTMLNS, tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === "class") e.className = v;
    else if (k === "style") e.style.cssText = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}

// Every button here that goes to a page opens it in a new browser window (this window is modal, so a tab in the main window would be hidden behind it).
function openLink(url) {
  const w = browserWin();
  if (w) w.openTrustedLinkIn(url, "window");
}

// The add-on's own details page in the Add-ons Manager, in a new window.
function openAddonDetail(id) {
  const w = browserWin();
  if (!w) return;
  const before = new Set(Array.from(Services.wm.getEnumerator("navigator:browser")));
  w.openTrustedLinkIn("about:addons", "window");
  let tries = 0;
  const t = setInterval(() => {
    try {
      const win = Array.from(Services.wm.getEnumerator("navigator:browser")).find(x => !before.has(x));
      const cw = win && win.gBrowser.selectedBrowser.contentWindow;
      const o = cw && cw.location.href === "about:addons" && cw.wrappedJSObject;
      if (o && o.document.readyState === "complete" && typeof o.loadView === "function") { clearInterval(t); o.loadView("addons://detail/" + encodeURIComponent(id)); return; }
    } catch (e) { /* page not ready yet */ }
    if (++tries > 50) clearInterval(t);
  }, 200);
}

const link = (text, fn, extra) => h("span", { class: "link" + (extra || ""), onclick: fn }, text);
function btn(text, fn, off) {
  const b = h("div", { class: "btn" + (off ? " off" : ""), onclick: fn }, text);
  return b;
}

// ---------------------------------------------------------------- state
const VIEWS = {
  ext: {
    label: "Toolbars and Extensions", icon: "type-tb.png", selstart: 20,
    cols: [["name", "Name", 200], ["publisher", "Publisher", 150], ["status", "Status", 80], ["load", "Load time", 80]],
    sort: "publisher", group: true,
    hint: "Select an add-on to modify status or view details.",
    links: [["Find more toolbars and extensions...", "https://addons.mozilla.org/extensions/"],
            ["Learâ€‹n more about toolbars and extensions", "https://support.mozilla.org/kb/find-and-install-add-ons-add-features-to-firefox"]],
  },
  search: {
    label: "Search Providers", icon: "type-se.png", selstart: 20,
    cols: [["name", "Name", 200], ["status", "Status", 120], ["order", "Listing order", 120], ["suggest", "Search suggestions", 120]],
    sort: "order", group: false,
    hint: "Select the search provider you want to view or change.",
    links: [["Find more search providers...", "https://addons.mozilla.org/search-tools/"],
            ["Learn more about search provider preferences", "https://support.mozilla.org/kb/add-or-remove-search-engine-firefox"]],
  },
  acc: {
    label: "Accelerators", icon: "type-ac.png", selstart: 4,
    cols: [["name", "Name", 200], ["address", "Address", 200], ["category", "Category", 200], ["status", "Status", 80]],
    sort: "name", group: "category",
    hint: "Select the accelerator you want to view or change.",
    links: [["Find More Accelerators...", "https://addons.mozilla.org/extensions/"],
            ["Learn more about Accelerators", "https://support.mozilla.org/kb/find-and-install-add-ons-add-features-to-firefox"]],
  },
  inp: {
    label: "InPrivate Filtering", icon: "type-ip.png", selstart: 20,
    cols: [["name", "Rule", 200], ["status", "Status", 80], ["address", "Address", 200], ["imported", "Imported", 80]],
    sort: "name", group: false,
    hint: "Select the InPrivate Filtering item you want to view.",
    links: [["Learn more about InPrivate Filtering", "https://support.mozilla.org/kb/tracking-protection"]],
  },
};
const ORDER = ["ext", "search", "acc", "inp"];

const S = {
  // The window can be opened straight onto one of the pages, e.g. openDialog(url, name, features, "search").
  view: (window.arguments && ORDER.includes(window.arguments[0])) ? window.arguments[0] : "ext",
  show: 1,
  sortKey: {}, sortDir: {},
  selected: {},
  loaded: new Set(),
  items: [],
};

let app, headText, typesEl, listHead, rowsEl, detailsEl, footLinks, comboEl, showLabel, openPopupEl;

// ---------------------------------------------------------------- data
const accelState = () => { try { return JSON.parse(Services.prefs.getStringPref(PREF_ACCEL, "{}")); } catch (e) { return {}; } };
const saveAccel = st => Services.prefs.setStringPref(PREF_ACCEL, JSON.stringify(st));
const ruleList = () => { try { return JSON.parse(Services.prefs.getStringPref(PREF_RULES, "[]")); } catch (e) { return []; } };
const saveRules = r => Services.prefs.setStringPref(PREF_RULES, JSON.stringify(r));

function widgetFor(addon) {
  try {
    const w = browserWin();
    const { ExtensionCommon } = ChromeUtils.importESModule("resource://gre/modules/ExtensionCommon.sys.mjs");
    const id = ExtensionCommon.makeWidgetId(addon.id) + "-browser-action";
    const place = w.CustomizableUI.getPlacementOfWidget(id);
    if (!place) {
      // unpinned from everywhere (e.g. removed in Add or Remove Commands): the button still exists, so it can be pinned again
      return w.CustomizableUI.getWidget(id) ? { id, pinned: false, CUI: w.CustomizableUI } : null;
    }
    return { id, pinned: place.area !== w.CustomizableUI.AREA_ADDONS, CUI: w.CustomizableUI };
  } catch (e) {
    return null;
  }
}

function iconOf(addon) {
  try {
    if (addon.iconURL) return addon.iconURL;
    const ic = addon.icons;
    if (ic) return ic[16] || ic[32] || ic[48] || Object.values(ic)[0] || null;
  } catch (e) { /* none */ }
  return null;
}

async function loadItems() {
  const v = S.view;
  if (v === "ext") {
    const all = (await AddonManager.getAddonsByTypes(["extension"])).filter(a => !a.hidden && !THEME_ADDONS.has(a.id));
    // An add-on disabled from this window stays listed (as Disabled) until the window is closed, like IE8, which only unloads it at restart.
    for (const a of all) if (a.isActive) S.loaded.add(a.id);
    const keep = a => {
      if (S.show === 1) return a.isActive || S.loaded.has(a.id);
      if (S.show === 2) return a.isBuiltin || a.isSystem;
      if (S.show === 3) return !a.isBuiltin && !a.isSystem;
      return true;
    };
    S.items = all.filter(keep).map(a => ({
      id: a.id, addon: a, icon: iconOf(a),
      name: a.name, publisher: a.creator?.name || "Not Available",
      status: a.isActive ? "Enabled" : "Disabled", load: "",
    }));
  } else if (v === "search") {
    const engines = await Services.search.getVisibleEngines();
    const def = await Services.search.getDefault();
    const suggestOn = Services.prefs.getBoolPref("browser.search.suggest.enabled", true);
    const out = [];
    for (let i = 0; i < engines.length; i++) {
      const e = engines[i];
      let icon = null;
      try { icon = await e.getIconURL(); } catch (x) { /* none */ }
      const sug = e.getSubmission("%%", "application/x-suggestions+json")?.uri.spec || "";
      out.push({
        id: e.name, engine: e, icon: icon || "chrome://global/skin/icons/search-glass.svg",
        name: e.name, status: e.name === def.name ? "Default" : "", order: i + 1,
        suggest: sug && suggestOn ? "Enabled" : "Disabled",
        address: (e.getSubmission("%%")?.uri.spec || "").replace(/%25%25|%%/g, ""),
        sugAddress: sug.replace(/%25%25|%%/g, ""), canSuggest: !!sug, isDefault: e.name === def.name,
      });
    }
    S.items = out;
  } else if (v === "acc") {
    const st = accelState();
    S.items = ACCEL.filter(a => !st[a.id]?.removed).map(a => ({
      ...a, icon: IMG + "acc-" + a.id + ".png",
      category: st[a.id]?.category || a.category, status: st[a.id]?.status || "Default",
    }));
  } else {
    S.items = ruleList().map(d => ({ id: d, name: d, status: "Blocked", address: d, imported: "Yes" }));
  }
}

// ---------------------------------------------------------------- rendering
function sortItems(items, view) {
  const key = S.sortKey[view] || VIEWS[view].sort;
  const dir = S.sortDir[view] === "desc" ? -1 : 1;
  const val = it => (key === "order" ? it.order : String(it[key] ?? "").toLowerCase());
  return [...items].sort((a, b) => {
    const x = val(a), y = val(b);
    const c = typeof x === "number" ? x - y : x.localeCompare(y);
    return (c || String(a.name).toLowerCase().localeCompare(String(b.name).toLowerCase())) * dir;
  });
}

function renderTypes() {
  typesEl.textContent = "";
  typesEl.append(h("div", { id: "types-label" }, "Add-on Types"));
  ORDER.forEach((k, i) => {
    const v = VIEWS[k];
    typesEl.append(h("div", {
      class: "type" + (S.view === k ? " sel" : ""), style: `top:${27 + i * 24}px`,
      onclick: () => setView(k),
    }, h("img", { src: IMG + v.icon, alt: "" }), h("span", {}, v.label)));
  });
  const showing = S.view === "ext";
  showLabel.classList.toggle("hide", !showing);
  comboEl.classList.toggle("hide", !showing);
  comboEl.firstChild.nodeValue = SHOW[S.show];
}

function renderHead() {
  const v = VIEWS[S.view];
  listHead.textContent = "";
  const key = S.sortKey[S.view] || v.sort;
  let x = 0;
  for (const [k, label, w] of v.cols) {
    const sorted = k === key;
    listHead.append(h("div", {
      class: "col" + (sorted ? " sorted" : "") + (sorted && S.sortDir[S.view] === "desc" ? " desc" : ""),
      style: `left:${x}px;width:${w}px`,
      onclick: () => {
        if (S.sortKey[S.view] === k || (!S.sortKey[S.view] && v.sort === k)) S.sortDir[S.view] = S.sortDir[S.view] === "desc" ? "asc" : "desc";
        else S.sortDir[S.view] = "asc";
        S.sortKey[S.view] = k;
        renderList();
      },
    }, label));
    x += w;
  }
}

// IE cuts a text that does not fit at the last whole character that leaves room for "..." (no trailing space before it).
const fitCtx = document.createElementNS(HTMLNS, "canvas").getContext("2d");
function fitCells() {
  for (const cell of rowsEl.querySelectorAll(".row .cell")) {
    const tn = cell.lastChild;
    if (!tn || tn.nodeType !== 3) continue;
    const cs = getComputedStyle(cell), full = tn.nodeValue;
    const avail = cell.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - FIT_SLACK;
    fitCtx.font = cs.font;
    if (fitCtx.measureText(full).width <= avail) continue;
    let lo = 0, hi = full.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (fitCtx.measureText(full.slice(0, mid).trimEnd() + "...").width <= avail) lo = mid; else hi = mid - 1;
    }
    tn.nodeValue = full.slice(0, lo).trimEnd() + "...";
  }
}
const FIT_SLACK = 6;

function renderList() {
  const v = VIEWS[S.view];
  renderHead();
  rowsEl.textContent = "";
  const total = v.cols.reduce((n, c) => n + c[2], 0);
  const items = sortItems(S.items, S.view);
  const key = S.sortKey[S.view] || v.sort;
  const groupKey = v.group === "category" ? "category" : v.group ? key : null;
  let last = null;
  for (const it of items) {
    if (groupKey) {
      const g = String(it[groupKey] === "" || it[groupKey] == null ? (groupKey === "status" ? "" : "Not Available") : it[groupKey]);
      if (g !== last && !(groupKey === "load")) {
        rowsEl.append(h("div", { class: "group" }, h("span", {}, g || "(none)")));
        last = g;
      }
    }
    const row = h("div", {
      class: "row" + (S.selected[S.view] === it.id ? " sel" : ""),
      style: `width:${total}px;--selstart:${v.selstart}px;--rowwidth:${total - v.selstart}px`,
      onmousedown: () => select(it.id),
    });
    let x = 0;
    v.cols.forEach(([k, , w], i) => {
      const cell = h("div", { class: "cell" + (i === 0 ? " first" : ""), style: `left:${x}px;width:${w}px` }, i === 0 && it.icon ? h("img", { src: it.icon, alt: "" }) : null, String(it[k] ?? ""));
      row.append(cell);
      x += w;
    });
    row.dataset.id = it.id;
    rowsEl.append(row);
  }
  // A scroll frame turns Firefox's ClearType text into plain grey smoothing, so only keep one when the list really needs to scroll.
  rowsEl.style.overflow = "";
  if (rowsEl.scrollHeight <= rowsEl.clientHeight) rowsEl.style.overflow = "visible";
  listHead.style.right = Math.max(0, rowsEl.offsetWidth - rowsEl.clientWidth) + "px";
  fitCells();
  renderDetails();
}

function select(id) {
  S.selected[S.view] = id;
  for (const r of rowsEl.querySelectorAll(".row")) r.classList.toggle("sel", r.dataset.id === id);
  renderDetails();
}

const lbl = (text, left, top) => h("div", { class: "lbl", style: `left:${left}px;top:${top}px` }, text);
const val = (content, left, top) => h("div", { class: "val", style: `left:${left}px;top:${top}px` }, content);

function renderDetails() {
  const v = VIEWS[S.view];
  detailsEl.textContent = "";
  const it = S.items.find(i => i.id === S.selected[S.view]);

  // footer links
  footLinks.textContent = "";
  for (const [text, url] of v.links) footLinks.append(h("div", {}, link(text.replace("â€‹", ""), () => openLink(url))));

  if (S.view === "inp") {
    const box = h("div", { class: "btns" },
      btn("Import...", importRules), btn("Export...", exportRules, !S.items.length), btn("Delete all", deleteRules, false));
    detailsEl.append(box);
  }

  if (!it) {
    detailsEl.append(h("div", { class: "title" }, v.hint));
    if (S.view === "search") detailsEl.append(lockCheck(166));
    return;
  }

  detailsEl.append(h("div", { class: "title" }, it.name));

  if (S.view === "ext") {
    const a = it.addon;
    detailsEl.append(h("div", { class: "sub" }, it.publisher === "Not Available" ? "" : it.publisher));
    detailsEl.append(h("div", { class: "rule", style: "top:45px" }));
    detailsEl.append(lbl("Version:", 8, 47), val(a.version || "", 129, 47));
    detailsEl.append(lbl("File date:", 8, 64), val(a.installDate ? a.installDate.toLocaleString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }) : "", 129, 64));
    detailsEl.append(val(link("More information", () => openAddonDetail(a.id)), 8, 81));
    detailsEl.append(lbl("Type:", 494, 47), val(a.isBuiltin || a.isSystem ? "Built-in Extension" : "Browser Extension", 616, 47));
    detailsEl.append(val(link("Search for this add-on via default search provider", async () => {
      const eng = await Services.search.getDefault();
      openLink(eng.getSubmission(a.name)?.uri.spec);
    }), 494, 64));
    const canDisable = !!(a.permissions & AddonManager.PERM_CAN_DISABLE) || !a.isActive;
    const canEnable = !!(a.permissions & AddonManager.PERM_CAN_ENABLE) || a.isActive;
    const box = h("div", { class: "btns" });
    const wf = widgetFor(a);
    if (wf) {
      box.append(btn(wf.pinned ? "Unpin from toolbar" : "Pin to toolbar", () => {
        wf.CUI.addWidgetToArea(wf.id, wf.pinned ? wf.CUI.AREA_ADDONS : wf.CUI.AREA_NAVBAR);
        renderDetails();
      }));
    }
    // the same Options the normal add-ons page offers, for add-ons that have them
    if (a.optionsURL) {
      box.append(btn("Settings", () => openLink(a.optionsURL), !a.isActive));
    }
    if (a.permissions & AddonManager.PERM_CAN_UNINSTALL) {
      box.append(btn("Remove", async () => {
        if (!Services.prompt.confirm(window, "Manage Add-ons", `Are you sure you want to remove ${a.name}?`)) return;
        await a.uninstall();
        await refresh();
      }));
    }
    box.append(btn(a.isActive ? "Disable" : "Enable", async () => {
      if (a.isActive) await a.disable(); else await a.enable();
      await refresh();
    }, a.isActive ? !canDisable : !canEnable));
    detailsEl.append(box);
  } else if (S.view === "search") {
    const e = it.engine;
    detailsEl.append(lbl("Status:", 12, 32), val(it.isDefault ? "Default" : "", 254, 32));
    detailsEl.append(lbl("Search address:", 12, 49), val(it.address, 254, 49));
    detailsEl.append(lbl("Search suggestions:", 12, 66), val([it.suggest + " ", it.canSuggest ? link(it.suggest === "Enabled" ? "Disable suggestions" : "Enable suggestions", () => {
      Services.prefs.setBoolPref("browser.search.suggest.enabled", it.suggest !== "Enabled");
      refresh();
    }) : ""], 254, 66));
    detailsEl.append(lbl("Search suggestions address:", 12, 83), val(it.sugAddress, 254, 83));
    const idx = S.items.findIndex(i => i.id === it.id);
    const order = h("div", { class: "right", style: "top:34px" },
      "Listing order: ",
      link("Move up", () => move(e, idx - 1), idx > 0 ? "" : " off"), h("span", { class: "sep" }, "|"),
      link("Move down", () => move(e, idx + 1), idx < S.items.length - 1 ? "" : " off"), h("span", { class: "sep" }, "|"),
      link("Alphabetic sort", alphaSort));
    order.firstChild.nodeValue = "Listing order: ";
    detailsEl.append(order);
    detailsEl.append(lockCheck(113));
    detailsEl.append(h("div", { class: "btns" },
      btn("Set as default", async () => {
        if (Services.prefs.getBoolPref(PREF_LOCK, false)) Services.prefs.setStringPref(PREF_LOCKNAME, e.name);
        await Services.search.setDefault(e, Ci.nsISearchService.CHANGE_REASON_USER);
        await refresh();
      }, it.isDefault),
      btn("Remove", async () => { await Services.search.removeEngine(e); S.selected.search = null; await refresh(); }, it.isDefault)));
  } else if (S.view === "acc") {
    detailsEl.append(h("div", { class: "rule", style: "top:30px" }));
    detailsEl.append(lbl("Status:", 8, 32), val(it.status, 154, 32));
    detailsEl.append(lbl("Available on:", 8, 49), val(it.avail, 154, 49));
    detailsEl.append(lbl("Category:", 8, 66), val([it.category + " ", link("change", ev => categoryMenu(ev, it))], 154, 66));
    detailsEl.append(lbl("Home page:", 494, 32), val(link(it.home, () => openLink(it.home)), 640, 32));
    detailsEl.append(lbl("Installed from:", 494, 49), val(link(FROM, () => openLink(FROM)), 640, 49));
    const setState = patch => { const st = accelState(); st[it.id] = { ...(st[it.id] || {}), ...patch }; saveAccel(st); refresh(); };
    detailsEl.append(h("div", { class: "btns" },
      btn(it.status === "Default" ? "Remove as default" : "Make default", () => setState({ status: it.status === "Default" ? "Enabled" : "Default" }), it.status === "Disabled"),
      btn(it.status === "Disabled" ? "Enable" : "Disable", () => setState({ status: it.status === "Disabled" ? "Enabled" : "Disabled" })),
      btn("Remove", () => { S.selected.acc = null; setState({ removed: true }); })));
  } else {
    detailsEl.append(lbl("Address:", 12, 32), val(it.address, 154, 34));
  }
}

function lockCheck(top) {
  const on = Services.prefs.getBoolPref(PREF_LOCK, false);
  return h("div", {
    class: "check" + (on ? " on" : ""), style: `left:7px;top:${top - 7}px;height:16px`,
    onclick: async () => {
      const now = !Services.prefs.getBoolPref(PREF_LOCK, false);
      if (now) Services.prefs.setStringPref(PREF_LOCKNAME, (await Services.search.getDefault()).name);
      Services.prefs.setBoolPref(PREF_LOCK, now);
      renderDetails();
    },
  }, h("div", { class: "box" }), "Prevent programs from suggesting changes to my default search provider");
}

async function move(engine, to) {
  await Services.search.moveEngine(engine, to);
  await refresh();
}
async function alphaSort() {
  const engines = [...await Services.search.getVisibleEngines()].sort((a, b) => a.name.localeCompare(b.name));
  for (let i = 0; i < engines.length; i++) await Services.search.moveEngine(engines[i], i);
  await refresh();
}

// ---------------------------------------------------------------- InPrivate Filtering
function importRules() {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Import", Ci.nsIFilePicker.modeOpen);
  fp.appendFilters(Ci.nsIFilePicker.filterXML | Ci.nsIFilePicker.filterAll);
  fp.open(async rv => {
    if (rv !== Ci.nsIFilePicker.returnOK) return;
    const text = await IOUtils.readUTF8(fp.file.path);
    const found = text.match(/[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)+/gi) || [];
    saveRules([...new Set([...ruleList(), ...found.map(s => s.toLowerCase())])]);
    await refresh();
  });
}
function exportRules() {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Export", Ci.nsIFilePicker.modeSave);
  fp.appendFilters(Ci.nsIFilePicker.filterXML);
  fp.defaultString = "InPrivateFilteringRules.xml";
  fp.open(async rv => {
    if (rv === Ci.nsIFilePicker.returnCancel) return;
    const body = ruleList().map(d => `  <rule domain="${d}" action="block" />`).join("\n");
    await IOUtils.writeUTF8(fp.file.path, `<?xml version="1.0" encoding="utf-8"?>\n<rules>\n${body}\n</rules>\n`);
  });
}
async function deleteRules() {
  saveRules([]);
  S.selected.inp = null;
  await refresh();
}

// ---------------------------------------------------------------- dropdowns
function closePopup() {
  if (openPopupEl) { openPopupEl.remove(); openPopupEl = null; comboEl.classList.remove("open"); }
}

function popupList(x, y, w, labels, current, onPick) {
  closePopup();
  const list = h("div", { class: "popup-list", style: `left:${x}px;top:${y}px;width:${w}px` });
  labels.forEach((t, i) => {
    const d = h("div", { class: i === current ? "on" : "", onmouseover: () => { for (const o of list.children) o.classList.toggle("on", o === d); }, onmousedown: ev => { ev.stopPropagation(); closePopup(); onPick(i); } }, t);
    list.append(d);
  });
  app.append(list);
  openPopupEl = list;
}

function categoryMenu(ev, it) {
  const r = ev.target.getBoundingClientRect();
  const a = app.getBoundingClientRect();
  popupList(r.left - a.left, r.bottom - a.top + 1, 110, CATEGORIES, CATEGORIES.indexOf(it.category), i => {
    const st = accelState();
    st[it.id] = { ...(st[it.id] || {}), category: CATEGORIES[i] };
    saveAccel(st);
    refresh();
  });
}

function openShow() {
  if (openPopupEl) { closePopup(); return; }
  comboEl.classList.add("open");
  popupList(4, 67 + 282 + 24, 401, SHOW, S.show, async i => { S.show = i; renderTypes(); await refresh(); });
}

// ---------------------------------------------------------------- flow
let refreshChain = Promise.resolve();
function refresh() {
  refreshChain = refreshChain.then(doRefresh, doRefresh);
  return refreshChain;
}
// A view whose data cannot be loaded (or loads too slowly) must still switch, and must never leave the queue stuck: otherwise every later click on the left list does nothing.
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timed out")), ms))]);
async function doRefresh() {
  try { await withTimeout(loadItems(), 6000); }
  catch (e) { console.error("Manage Add-ons: could not load the " + S.view + " list:", e); S.items = []; }
  if (S.selected[S.view] && !S.items.some(i => i.id === S.selected[S.view])) S.selected[S.view] = null;
  renderTypes();
  renderList();
}

async function setView(k) {
  closePopup();
  S.view = k;
  headText.textContent = "View and manage your Internet Explorer add-ons";
  await refresh();
}

function build() {
  app = document.getElementById("app");
  headText = h("div", { id: "head-text" }, "View and manage your Internet Explorer add-ons");
  typesEl = h("div", { id: "types" });
  showLabel = h("div", { id: "show-label" }, "Show:");
  comboEl = h("div", { class: "combo", onmousedown: ev => { ev.stopPropagation(); openShow(); } }, "");
  listHead = h("div", { id: "lhead" });
  rowsEl = h("div", { id: "rows" });
  detailsEl = h("div", { id: "details" });
  footLinks = h("div", { class: "links" });
  const close = h("div", { id: "close", class: "btn", onclick: () => window.close() }, "Close");
  app.append(
    h("div", { id: "head" }, headText),
    h("div", { id: "main" }, typesEl, showLabel, comboEl, h("div", { id: "listwrap" }, listHead, rowsEl)),
    detailsEl,
    h("div", { id: "foot" }, footLinks, close));
  // the Show label and combo belong to the types pane (positioned inside #main)
  const main = app.querySelector("#main");
  main.append(showLabel, comboEl);
  window.addEventListener("mousedown", () => closePopup(), true);
  window.addEventListener("keydown", ev => {
    if (ev.key === "Escape") { if (openPopupEl) closePopup(); else window.close(); return; }
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      const ids = [...rowsEl.querySelectorAll(".row")].map(r => r.dataset.id);
      if (!ids.length) return;
      const i = ids.indexOf(S.selected[S.view]);
      select(ids[Math.max(0, Math.min(ids.length - 1, i + (ev.key === "ArrowDown" ? 1 : -1)))]);
      rowsEl.querySelector(".row.sel")?.scrollIntoView({ block: "nearest" });
      ev.preventDefault();
    }
  });
}

// IE8's dialog has no icon in its title bar: give the window the dialog-frame style, which hides it
try {
  const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
  const u32 = ctypes.open("user32.dll");
  const hwnd = ctypes.voidptr_t(ctypes.UInt64(window.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).nativeHandle));
  const getLong = u32.declare("GetWindowLongPtrW", ctypes.winapi_abi, ctypes.intptr_t, ctypes.voidptr_t, ctypes.int);
  const setLong = u32.declare("SetWindowLongPtrW", ctypes.winapi_abi, ctypes.intptr_t, ctypes.voidptr_t, ctypes.int, ctypes.intptr_t);
  const setPos = u32.declare("SetWindowPos", ctypes.winapi_abi, ctypes.int, ctypes.voidptr_t, ctypes.voidptr_t, ctypes.int, ctypes.int, ctypes.int, ctypes.int, ctypes.uint32_t);
  const ex = getLong(hwnd, -20);
  setLong(hwnd, -20, ctypes.intptr_t(Number(ex.toString()) | 0x1));   // WS_EX_DLGMODALFRAME
  // ... and no icon at all (Windows' own dialogs have none, and then the title text starts at the edge):
  // clear the window's icons and, while this window lives, the icons of its window class
  const send = u32.declare("SendMessageW", ctypes.winapi_abi, ctypes.intptr_t, ctypes.voidptr_t, ctypes.uint32_t, ctypes.uintptr_t, ctypes.intptr_t);
  const getClass = u32.declare("GetClassLongPtrW", ctypes.winapi_abi, ctypes.intptr_t, ctypes.voidptr_t, ctypes.int);
  const setClass = u32.declare("SetClassLongPtrW", ctypes.winapi_abi, ctypes.intptr_t, ctypes.voidptr_t, ctypes.int, ctypes.intptr_t);
  const savedBig = getClass(hwnd, -14), savedSmall = getClass(hwnd, -34);
  setClass(hwnd, -14, ctypes.intptr_t(0));
  setClass(hwnd, -34, ctypes.intptr_t(0));
  send(hwnd, 0x80, 0, ctypes.intptr_t(0));
  send(hwnd, 0x80, 1, ctypes.intptr_t(0));
  window.addEventListener("unload", () => {
    try { setClass(hwnd, -14, savedBig); setClass(hwnd, -34, savedSmall); } catch (e) { /* window already gone */ }
  });  setPos(hwnd, ctypes.voidptr_t(0), 0, 0, 0, 0, 0x27);
} catch (e) {
  window.ie8IconError = String(e); console.error("IE8 Manage Add-ons: could not hide the title-bar icon", e);
}

window.ie8AddonsState = S;
window.ie8SetView = view => { if (ORDER.includes(view)) return setView(view); };
build();
refresh().then(() => window.sizeToContent());

// keep the lists current while the window is open
const addonListener = { onEnabled: refresh, onDisabled: refresh, onInstalled: refresh, onUninstalled: refresh };
AddonManager.addAddonListener(addonListener);
const searchObs = () => refresh();
Services.obs.addObserver(searchObs, "browser-search-engine-modified");
window.addEventListener("unload", () => {
  AddonManager.removeAddonListener(addonListener);
  Services.obs.removeObserver(searchObs, "browser-search-engine-modified");
});






