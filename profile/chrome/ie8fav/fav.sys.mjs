// IE8 favorites: the "Add a Favorite" and "Properties" dialogs, and per-favorite icons.
// Icons are kept by bookmark GUID in <profile>/ie8fav-icons.json as { guid: { icon: "data:image/png;...", src: "address the icon came from" } }.
const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");

const { setTimeout, clearTimeout } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");

const BASE ="chrome://userchrome/content/ie8fav/";
const FEATURES = "chrome,dialog=yes,dependent,modal,titlebar,close,centerscreen,resizable=no";
const STORE = () => PathUtils.join(PathUtils.profileDir, "ie8fav-icons.json");
const TOPIC = "ie8fav-icons-changed";

// ---- icon store ---------------------------------------------------------------------------------
let store = null;        // { guid: { icon, src } }
let loading = null;

function load() {
  if (!loading) {
    loading = (async () => {
      try { store = await IOUtils.readJSON(STORE()); } catch (e) { store = {}; }
      if (!store || typeof store !== "object") store = {};
    })();
  }
  return loading;
}

let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try { await IOUtils.writeJSON(STORE(), store); } catch (e) { console.error("IE8 favorites: saving icons failed", e); }
  }, 300);
}

export async function ready() { await load(); await buildUrlMap(); }

// ---- page address -> custom icon (the site's own icon is replaced by it on tabs and in the address bar) ----
let urlMap = new Map();    // page address (without #fragment) -> data: URI
let hostMap = new Map();   // site (host without "www.") -> data: URI, for favorites that are the site's front page
function pageKey(href) {
  try {
    const u = new URL(href);
    if (!/^https?:|^file:|^ftp:/.test(u.protocol)) return null;
    u.hash = "";
    // Cloudflare's "checking your browser" step adds these to the address of the page
    for (const k of [...u.searchParams.keys()]) if (k.startsWith("__cf_chl")) u.searchParams.delete(k);
    return u.href;
  } catch (e) { return null; }
}
function siteKey(href) {
  try { const u = new URL(href); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase().replace(/^www\./, "") : null; } catch (e) { return null; }
}
let building = null;
function buildUrlMap() {
  // one rebuild at a time; a request made while one runs triggers one more afterwards
  if (building) { building.again = true; return building.promise; }
  const job = { again: false };
  building = job;   // set before the first await below, so a job that finishes at once clears it afterwards
  job.promise = (async () => {
    do {
      job.again = false;
      const m = new Map(), h = new Map();
      for (const guid of Object.keys(store || {})) {
        if (!store[guid] || !store[guid].icon) continue;
        try {
          const b = await PlacesUtils.bookmarks.fetch(guid);
          const k = b && b.url && pageKey(b.url.href);
          if (!k) continue;
          m.set(k, store[guid].icon);
          // a favorite that is a site's front page gives its icon to every page of that site (the icon belongs to the site)
          const u = new URL(k);
          const sk = siteKey(k);
          if (sk && u.pathname === "/" && !u.search) h.set(sk, store[guid].icon);
        } catch (e) { /* bookmark gone */ }
      }
      urlMap = m;
      hostMap = h;
    } while (job.again);
    building = null;
  })();
  return job.promise;
}
// Synchronous after ready(): the custom icon of a favorite for this page (the very page, or its site if the favorite is the front page), or null.
export function iconForPage(href) {
  if (!href || (!urlMap.size && !hostMap.size)) return null;
  const k = pageKey(href);
  if (!k) return null;
  const sk = siteKey(k);
  return urlMap.get(k) || (sk && hostMap.get(sk)) || null;
}

// Synchronous after ready(); returns the stored data: URI or null.
export function iconFor(guid) {
  const e = store && guid ? store[guid] : null;
  return e && e.icon ? e.icon : null;
}

export function entryFor(guid) {
  const e = store && guid ? store[guid] : null;
  return e ? { icon: e.icon, src: e.src } : null;
}

export async function setIcon(guid, entry) {
  await load();
  if (entry && entry.icon) store[guid] = { icon: entry.icon, src: entry.src || "" };
  else delete store[guid];
  save();
  await buildUrlMap();
  Services.obs.notifyObservers(null, TOPIC, guid);
}

let removalListening = false;
function listenForRemovals() {
  if (removalListening) return;
  removalListening = true;
  PlacesUtils.observers.addListener(["bookmark-removed"], events => {
    let changed = false;
    for (const ev of events) {
      if (store && store[ev.guid]) { delete store[ev.guid]; save(); changed = true; }
    }
    if (changed) buildUrlMap().then(() => Services.obs.notifyObservers(null, TOPIC, ""));
  });
  PlacesUtils.observers.addListener(["bookmark-url-changed"], events => {
    if (events.some(ev => store && store[ev.guid])) buildUrlMap().then(() => Services.obs.notifyObservers(null, TOPIC, ""));
  });
}

// ---- fetching an icon from a web address or a file --------------------------------------------------
function sniff(b) {
  if (b.length > 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b.length > 4 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return "image/x-icon";
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  if (b.length > 2 && b[0] === 0x42 && b[1] === 0x4d) return "image/bmp";
  const head = new TextDecoder().decode(b.subarray(0, 300)).toLowerCase();
  if (head.includes("<svg")) return "image/svg+xml";
  return null;
}

function toDataURI(bytes, mime) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return "data:" + mime + ";base64," + btoa(bin);
}

// Accepts http(s) addresses, file:// addresses, data: images and plain Windows paths. Returns a data: URI.
export async function fetchIcon(input) {
  const src = String(input || "").trim().replace(/^"(.*)"$/, "$1");
  if (!src) throw new Error("Type a web address or the path of an image file.");
  let bytes;
  if (/^data:image\//i.test(src)) {
    return src;
  } else if (/^https?:\/\//i.test(src)) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(src, { signal: ctl.signal, credentials: "omit" });
      if (!r.ok) throw new Error("The address returned error " + r.status + ".");
      bytes = new Uint8Array(await r.arrayBuffer());
    } catch (e) {
      if (e.name === "AbortError") throw new Error("The address did not respond.");
      if (/^The address/.test(e.message || "")) throw e;
      throw new Error("The address could not be reached.");
    } finally { clearTimeout(timer); }
  } else {
    let path = src;
    if (/^file:/i.test(src)) path = Services.io.newURI(src).QueryInterface(Ci.nsIFileURL).file.path;
    try { bytes = await IOUtils.read(path); } catch (e) { throw new Error("The file could not be read."); }
  }
  if (!bytes.length || bytes.length > 4 * 1024 * 1024) throw new Error("That is not a usable image.");
  const mime = sniff(bytes);
  if (!mime) throw new Error("That is not a recognised image (use ico, png, gif, jpg, bmp, webp or svg).");
  return toDataURI(bytes, mime);
}

// ---- folders for the "Create in" list --------------------------------------------------------------------
async function foldersUnder(guid, depth, out) {
  const tree = await PlacesUtils.promiseBookmarksTree(guid);
  for (const c of tree.children || []) {
    if (c.typeCode === PlacesUtils.bookmarks.TYPE_FOLDER) {
      out.push({ guid: c.guid, name: c.title || "", depth });
      await foldersUnder(c.guid, depth + 1, out);
    }
  }
}

// The Favorites Bar folder is the root of the Favorites list; Other Favorites sits beside it.
export async function folderList() {
  const out = [{ guid: PlacesUtils.bookmarks.toolbarGuid, name: "Favorites", depth: 0 }];
  await foldersUnder(PlacesUtils.bookmarks.toolbarGuid, 1, out);
  out.push({ guid: PlacesUtils.bookmarks.unfiledGuid, name: "Other Favorites", depth: 1 });
  await foldersUnder(PlacesUtils.bookmarks.unfiledGuid, 2, out);
  return out;
}

// Runs fn once per browser session however many windows ask; every caller gets the same promise.
const onceRuns = {};
export function once(key, fn) {
  return (onceRuns[key] ||= Promise.resolve().then(fn));
}

export async function addFolder(parentGuid, name) {
  const f = await PlacesUtils.bookmarks.insert({ parentGuid, title: name, type: PlacesUtils.bookmarks.TYPE_FOLDER });
  return f.guid;
}

// ---- dialogs ---------------------------------------------------------------------------------------------
function parentWindow(win) {
  return win || Services.wm.getMostRecentWindow("navigator:browser");
}

// "Add a Favorite". Returns the new bookmark's guid, or null if cancelled.
export async function openAdd(win, { url, title, parentGuid }) {
  await load();
  listenForRemovals();
  const folders = await folderList();
  let def = parentGuid;
  if (!def) {
    try {
      const { PlacesUIUtils } = ChromeUtils.importESModule("resource:///modules/PlacesUIUtils.sys.mjs");
      def = await PlacesUIUtils.defaultParentGuid;
    } catch (e) { def = null; }
  }
  if (!def || !folders.some(f => f.guid === def)) def = PlacesUtils.bookmarks.toolbarGuid;
  const args = { url, title: title || url, folders, defaultGuid: def, result: null };
  parentWindow(win).openDialog(BASE + "addfav.xhtml", "_blank", FEATURES, args);
  if (!args.result) return null;
  const b = await PlacesUtils.bookmarks.insert({ parentGuid: args.result.parentGuid, url, title: args.result.name });
  return b.guid;
}

// "Properties" for one favorite. Returns true if it was saved.
export async function openProperties(win, guid) {
  await load();
  listenForRemovals();
  const b = await PlacesUtils.bookmarks.fetch(guid);
  if (!b) return false;
  let visits = 0;
  try {
    const h = await PlacesUtils.history.fetch(b.url.href, { includeVisits: true });
    if (h && h.visits) visits = h.visits.length;
  } catch (e) { /* no history */ }
  const args = {
    guid, name: b.title || "", url: b.url.href, created: b.dateAdded ? b.dateAdded.getTime() : 0, visits,
    entry: entryFor(guid), result: null,
  };
  parentWindow(win).openDialog(BASE + "favprops.xhtml", "_blank", FEATURES, args);
  return !!args.result;
}

// ---- hooks (installed once per process) ------------------------------------------------------------------------
let hooked = false;
export function installHooks() {
  if (hooked) return;
  hooked = true;
  load();
  listenForRemovals();
  const { PlacesUIUtils } = ChromeUtils.importESModule("resource:///modules/PlacesUIUtils.sys.mjs");
  const orig = PlacesUIUtils.showBookmarkDialog;
  PlacesUIUtils.showBookmarkDialog = async function (aInfo, aParentWindow = null) {
    try {
      // Firefox 140 calls this for "Edit" with { action: "edit", node, hiddenRows } and no `type`, so the
      // favorite is recognised by its node (a plain URI node with a bookmark guid) instead.
      const editNode = aInfo && aInfo.action === "edit" ? aInfo.node : null;
      const isFavoriteEdit = !!(editNode && editNode.bookmarkGuid &&
        editNode.type === Ci.nsINavHistoryResultNode.RESULT_TYPE_URI &&
        (!aInfo.type || aInfo.type === "bookmark"));
      if (isFavoriteEdit) {
        const ok = await openProperties(aParentWindow, editNode.bookmarkGuid);
        return ok ? editNode.bookmarkGuid : undefined;
      }
      if (aInfo && aInfo.type === "bookmark") {
        if (aInfo.action === "add" && aInfo.uri) {
          const g = await openAdd(aParentWindow, {
            url: aInfo.uri.spec, title: aInfo.title,
            parentGuid: aInfo.defaultInsertionPoint && aInfo.defaultInsertionPoint.guid,
          });
          return g || undefined;
        }
      }
    } catch (e) {
      console.error("IE8 favorites: dialog failed", e);
      return undefined;
    }
    return orig.call(this, aInfo, aParentWindow);
  };
}

export const ICONS_CHANGED = TOPIC;
