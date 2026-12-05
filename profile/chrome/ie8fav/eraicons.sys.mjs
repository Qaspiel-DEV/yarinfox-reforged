// Site icons as they were in late 2009 / early 2010, for every list that shows pages (History, Frequent sites,
// Reopen closed tabs, the search providers). Google and Bing have fixed icons; any other site's icon is taken from the
// Internet Archive copy nearest to December 2009, and a site that had no icon then keeps its current one.
//
// The icon cache is built to be instant:
//  - one small PNG per site in <profile>/ie8-era-icons/<host>.png, plus index.json (which sites were looked up, and when: no icon data in it);
//  - the index is a Map in memory, so asking for an icon is a lookup that returns an address at once, with no reading or decoding;
//  - the lists load the file by a chrome://ie8eraicons/ address (the History list shows only chrome: images);
//  - clearAll() removes the whole folder in one call, and the cache clears itself whenever the browsing history is cleared.
// The folder is outside the chrome folder on purpose: it records which sites you visit, so it is never synced into the project or shipped.

const { setTimeout, clearTimeout } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
import { HOSTS as BUNDLED } from "chrome://userchrome/content/ie8fav/eraicons-bundled.sys.mjs";

const TARGET = "20091215000000";
const FROM = 20090601, TO = 20100630;
const RECHECK_MS = 30 * 24 * 3600 * 1000;
const TOPIC = "ie8-era-icon-found";
const MAX_QUEUE = 60;
const PARALLEL = 4;
const MAX_BYTES = 100000;

const DIR = () => PathUtils.join(PathUtils.profileDir, "ie8-era-icons");
const INDEX = () => PathUtils.join(DIR(), "index.json");
const MANIFEST = () => PathUtils.join(DIR(), "chrome.manifest");
const LEGACY = () => PathUtils.join(PathUtils.profileDir, "ie8-engine-icons.json");   // the single file earlier versions used
const iconURL = host => `chrome://ie8eraicons/content/${host}.png`;

const GOOGLE = "chrome://userchrome/content/images/google-2010-tile.ico";
const BING = "chrome://userchrome/content/images/bing-2010.ico";
const DUCKDUCKGO = "chrome://userchrome/content/images/duckduckgo-2010.png";   // bundled: its 2009/2010 favicon from the Internet Archive

let index = null;       // host -> { has: boolean, checked: ms }
let loading = null;
let generation = 0;     // bumped by clearAll() so a lookup that finishes afterwards is dropped
let registered = false;

async function prepareFolder() {
  await IOUtils.makeDirectory(DIR(), { createAncestors: true, ignoreExisting: true });
  if (!(await IOUtils.exists(MANIFEST()))) await IOUtils.writeUTF8(MANIFEST(), "content ie8eraicons ./\n");
  if (!registered) {
    const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    f.initWithPath(MANIFEST());
    Components.manager.QueryInterface(Ci.nsIComponentRegistrar).autoRegister(f);
    registered = true;
  }
}

function load() {
  if (!loading) {
    loading = (async () => {
      await prepareFolder();
      try {
        index = new Map(Object.entries(await IOUtils.readJSON(INDEX())));
      } catch (e) {
        index = new Map();
        await migrate();
      }
      watchHistory();
    })();
  }
  return loading;
}
export async function ready() { await load(); }

// Icons kept by earlier versions in one JSON file (as data: addresses) become files, once. The old file is left where it is.
async function migrate() {
  let old;
  try { old = await IOUtils.readJSON(LEGACY()); } catch (e) { return; }
  if (!old || typeof old !== "object") return;
  for (const [host, hit] of Object.entries(old)) {
    if (!hit || !/^[\w.-]+$/.test(host)) continue;
    const checked = hit.checked || Date.now();
    let bytes = null;
    if (hit.icon && hit.icon.startsWith("data:image/")) {
      try {
        const raw = Uint8Array.from(atob(hit.icon.split(",")[1]), c => c.charCodeAt(0));
        bytes = toPng(raw);
      } catch (e) { /* skipped */ }
    }
    if (bytes) {
      try { await IOUtils.write(PathUtils.join(DIR(), host + ".png"), bytes); index.set(host, { has: true, checked }); } catch (e) { /* skipped */ }
    } else if (!hit.icon) {
      index.set(host, { has: false, checked });
    }
  }
  save();
}

let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try { await IOUtils.writeJSON(INDEX(), Object.fromEntries(index)); } catch (e) { /* try again next time */ }
  }, 500);
}

async function store(host, bytes, gen) {
  if (gen !== generation) return;
  if (bytes) {
    await IOUtils.write(PathUtils.join(DIR(), host + ".png"), bytes);
    if (gen !== generation) { try { await IOUtils.remove(PathUtils.join(DIR(), host + ".png"), { ignoreAbsent: true }); } catch (e) { /* gone */ } return; }
  }
  index.set(host, { has: !!bytes, checked: Date.now() });
  save();
  if (bytes) Services.obs.notifyObservers(null, TOPIC, host);
}

// Forgets every icon in one step: the folder is removed and the index emptied. Nothing is looked up again until a page asks.
export async function clearAll() {
  await load();
  generation++;
  waiting.length = 0;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  index = new Map();
  try { await IOUtils.remove(DIR(), { recursive: true, ignoreAbsent: true }); } catch (e) { /* in use: the index is empty, so the files are never used */ }
  try { await IOUtils.makeDirectory(DIR(), { createAncestors: true, ignoreExisting: true }); await IOUtils.writeUTF8(MANIFEST(), "content ie8eraicons ./\n"); } catch (e) { /* made again on the next write */ }
  Services.obs.notifyObservers(null, TOPIC, "*");
}

// Forgets one site's icon.
export async function forget(urlOrHost) {
  await load();
  const host = urlOrHost.includes("/") ? hostOf(urlOrHost) : urlOrHost;
  if (!host || !index.delete(host)) return;
  save();
  try { await IOUtils.remove(PathUtils.join(DIR(), host + ".png"), { ignoreAbsent: true }); } catch (e) { /* gone */ }
  Services.obs.notifyObservers(null, TOPIC, host);
}

// "Delete browsing history" (and clearing history on shutdown) clears the icons too.
let watching = false;
const historyWatcher = { observe() { clearAll(); }, QueryInterface: ChromeUtils.generateQI(["nsIObserver", "nsISupportsWeakReference"]) };
function watchHistory() {
  if (watching) return;
  watching = true;
  Services.obs.addObserver(historyWatcher, "places-history-cleared");
  Services.obs.addObserver(historyWatcher, "browser:purge-session-history");
}

export function hostOf(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname || u.hostname === "localhost" || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(":")) return null;
    return u.hostname;
  } catch (e) { return null; }
}

// Well-known sites come with their 2009 icons in the browser itself (ie8fav/eraicons-bundled): shown at once, no lookup, nothing stored.
// A site matches by its name or the name of any parent (www.youtube.com and m.youtube.com both use youtube.com).
function bundledFor(host) {
  const labels = host.split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const key = labels.slice(i).join(".");
    if (BUNDLED.has(key)) return `chrome://userchrome/content/ie8fav/eraicons-bundled/${key}.png`;
  }
  return null;
}

function fixedFor(host) {
  if (/^(www\.)?google\.[a-z.]+$/.test(host)) return GOOGLE;
  if (/^(www\.)?bing\.com$/.test(host)) return BING;
  if (/^(www\.|html\.|lite\.)?duckduckgo\.com$/.test(host)) return DUCKDUCKGO;
  return bundledFor(host);
}

// The icon the tab strip shows for a page's own icon (same mapping as the .tab-icon-image rules in _tabs.css and userChrome.css), so lists
// (Reopen closed tabs, the tab list) show the same picture as the tab: no icon or Firefox's default / branding icon -> IE8's page icon,
// Firefox's info / warning icon (error pages) -> the error page icon, anything else -> the page's own icon.
const BLANK_PAGE = "chrome://userchrome/content/images/blank-page.png";
const ERROR_PAGE = "chrome://userchrome/content/images/ie_page.png";
const DEFAULT_FAVICONS = new Set([
  "chrome://branding/content/icon32.png",
  "chrome://branding/content/favicon.ico",
  "chrome://global/skin/icons/defaultFavicon.svg",
  "chrome://browser/skin/defaultFavicon.svg",
  "chrome://mozapps/skin/places/defaultFavicon.svg",
]);
export function tabIcon(favicon) {
  if (!favicon || DEFAULT_FAVICONS.has(favicon)) return BLANK_PAGE;
  if (/^chrome:\/\/global\/skin\/icons\/(info|warning)\.svg$/.test(favicon)) return ERROR_PAGE;
  return favicon;
}

// Synchronous. Returns the era icon for a page or site, null when it should keep its own icon,
// and undefined when it has not been looked up yet (call lookup()).
export function iconFor(url) {
  const host = url.includes("/") ? hostOf(url) : url;
  if (!host) return null;
  const fixed = fixedFor(host);
  if (fixed) return fixed;
  const hit = index && index.get(host);
  if (!hit) return undefined;
  if (hit.has) return iconURL(host);
  return Date.now() - hit.checked < RECHECK_MS ? null : undefined;
}

// ---- the archive ---------------------------------------------------------------------------------
function sniff(b) {
  if (b.length > 4 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return "image/x-icon";
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return "image/png";
  if (b.length > 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (b.length > 3 && b[0] === 0xFF && b[1] === 0xD8) return "image/jpeg";
  return null;
}
// Every icon is kept as a PNG (the History list shows nothing for an .ico).
function recode(bytes, mime) {
  try {
    const tools = Cc["@mozilla.org/image/tools;1"].getService(Ci.imgITools);
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
    const img = tools.decodeImageFromArrayBuffer(buf, mime);
    const stream = tools.encodeImage(img, "image/png");
    const bin = Cc["@mozilla.org/binaryinputstream;1"].createInstance(Ci.nsIBinaryInputStream);
    bin.setInputStream(stream);
    return new Uint8Array(bin.readByteArray(bin.available()));
  } catch (e) {
    return null;
  }
}
function toPng(bytes) {
  const mime = sniff(bytes);
  if (!mime || bytes.length > MAX_BYTES) return null;
  return mime === "image/png" ? bytes : recode(bytes, mime);
}

// Closest archived copy to TARGET: { r } when it lies inside the window, null when never archived then,
// throws when the archive cannot be reached (nothing is remembered, so it is tried again later).
async function archived(url, flag) {
  // (AbortSignal.timeout needs a window, which a module does not have)
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  let r;
  try {
    r = await fetch(`https://web.archive.org/web/${TARGET}${flag}/http://${url}`, { credentials: "omit", signal: ctl.signal });
  } finally { clearTimeout(timer); }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("archive " + r.status);
  const m = r.url.match(/\/web\/(\d{8})\d*\w*\//);
  const day = m ? parseInt(m[1], 10) : 0;
  if (day < FROM || day > TO) return null;
  return { r };
}
async function iconAt(url) {
  const a = await archived(url, "im_");
  return a ? toPng(new Uint8Array(await a.r.arrayBuffer())) : null;
}
async function iconFromThen(host) {
  const d = await iconAt(`${host}/favicon.ico`);
  if (d) return d;
  const home = await archived(host + "/", "id_");
  if (!home) return null;
  const html = await home.r.text();
  const m = html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*>/i);
  const href = m && (m[0].match(/href=["']([^"']+)["']/i) || [])[1];
  if (!href) return null;
  let abs;
  try { abs = new URL(href, `http://${host}/`).href; } catch (e) { return null; }
  return iconAt(abs.replace(/^https?:\/\//, ""));
}

// ---- looking sites up, a few at a time ----------------------------------------------------------------
const waiting = [];
const inFlight = new Map();   // host -> { promise, done }
let active = 0;

function pump() {
  while (active < PARALLEL && waiting.length) {
    const host = waiting.shift();
    const gen = generation;
    active++;
    (async () => {
      try { await store(host, await iconFromThen(host), gen); } catch (e) { /* offline or archive down: leave it for next time */ }
    })().finally(() => {
      active--;
      const f = inFlight.get(host);
      inFlight.delete(host);
      if (f) f.done();
      pump();
    });
  }
}

// Looks the site up (once) if nobody has yet. Resolves when done; does nothing for sites that have a fixed icon.
export async function lookup(urlOrHost) {
  await load();
  const host = urlOrHost.includes("/") ? hostOf(urlOrHost) : urlOrHost;
  if (!host || fixedFor(host) || iconFor(host) !== undefined) return;
  if (inFlight.has(host)) return inFlight.get(host).promise;
  if (waiting.length >= MAX_QUEUE) return;
  let done;
  const promise = new Promise(r => { done = r; });
  inFlight.set(host, { promise, done });
  waiting.push(host);
  pump();
  return promise;
}

export const ERA_ICON_FOUND = TOPIC;
