// Site icons as they were in late 2009 / early 2010, for every list that shows pages (History, Frequent sites,
// Reopen closed tabs, the search providers). Google and Bing have fixed icons; any other site's icon is taken from the
// Internet Archive copy nearest to December 2009, and a site that had no icon then keeps its current one.
// Results are remembered in <profile>/ie8-engine-icons.json (shared with IE8EngineIcons.uc.js).

const { setTimeout, clearTimeout } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");

const TARGET = "20091215000000";
const FROM = 20090601, TO = 20100630;
const RECHECK_MS = 30 * 24 * 3600 * 1000;
const TOPIC = "ie8-era-icon-found";
const MAX_QUEUE = 60;
const STORE = () => PathUtils.join(PathUtils.profileDir, "ie8-engine-icons.json");

// The History list may only load chrome: images (its page forbids data: addresses), so each icon is also written as a
// PNG file in <profile>/chrome/eraicons and handed out as a chrome://userchrome address.
const DIR = () => PathUtils.join(PathUtils.profileDir, "chrome", "eraicons");
const fileURL = host => `chrome://userchrome/content/eraicons/${host}.png`;

const GOOGLE = "chrome://userchrome/content/images/google-2010-tile.ico";
const BING = "chrome://userchrome/content/images/bing-2010.ico";

let cache = null;
let loading = null;

function load() {
  if (!loading) {
    loading = (async () => {
      try { cache = await IOUtils.readJSON(STORE()); } catch (e) { cache = {}; }
      if (!cache || typeof cache !== "object") cache = {};
    })();
  }
  return loading;
}
export async function ready() {
  await load();
  // icons stored by an earlier version have no file yet
  for (const host of Object.keys(cache)) {
    const hit = cache[host];
    if (hit && hit.icon && !hit.file) writeFile(host, hit);
  }
}

async function writeFile(host, hit) {
  try {
    asPng(hit);
    if (!hit.icon.startsWith("data:image/png")) return;
    const bytes = Uint8Array.from(atob(hit.icon.split(",")[1]), c => c.charCodeAt(0));
    await IOUtils.makeDirectory(DIR(), { createAncestors: true, ignoreExisting: true });
    await IOUtils.write(PathUtils.join(DIR(), host + ".png"), bytes);
    hit.file = true;
    save();
    Services.obs.notifyObservers(null, TOPIC, host);
  } catch (e) { /* the data: address keeps working where it is allowed */ }
}

let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try { await IOUtils.writeJSON(STORE(), cache); } catch (e) { /* try again next time */ }
  }, 500);
}

export function hostOf(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname || u.hostname === "localhost" || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(":")) return null;
    return u.hostname;
  } catch (e) { return null; }
}

function fixedFor(host) {
  if (/^(www\.)?google\.[a-z.]+$/.test(host)) return GOOGLE;
  if (/^(www\.)?bing\.com$/.test(host)) return BING;
  if (/^(www\.|html\.|lite\.)?duckduckgo\.com$/.test(host)) return fileURL("duckduckgo.com");   // bundled: its 2009/2010 favicon from the Internet Archive
  return null;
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
  const hit = cache && cache[host];
  if (!hit) return undefined;
  if (hit.icon) { asPng(hit); return hit.file ? fileURL(host) : hit.icon; }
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
// The History list (a tree) shows nothing for an .ico inside a data: address, so every icon is kept as a PNG.
function icoToPng(bytes) {
  try {
    const tools = Cc["@mozilla.org/image/tools;1"].getService(Ci.imgITools);
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
    const img = tools.decodeImageFromArrayBuffer(buf, "image/x-icon");
    const stream = tools.encodeImage(img, "image/png");
    const bin = Cc["@mozilla.org/binaryinputstream;1"].createInstance(Ci.nsIBinaryInputStream);
    bin.setInputStream(stream);
    return new Uint8Array(bin.readByteArray(bin.available()));
  } catch (e) {
    return null;
  }
}
function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(s);
}
function toDataURI(bytes) {
  let mime = sniff(bytes);
  if (!mime || bytes.length > 100000) return null;
  if (mime === "image/x-icon") {
    const png = icoToPng(bytes);
    if (png) { bytes = png; mime = "image/png"; }
  }
  return `data:${mime};base64,${b64(bytes)}`;
}
// An icon stored by an earlier version as .ico: convert it once.
function asPng(hit) {
  if (hit.icon && hit.icon.startsWith("data:image/x-icon")) {
    try {
      const raw = atob(hit.icon.split(",")[1]);
      const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
      const png = icoToPng(bytes);
      if (png) { hit.icon = `data:image/png;base64,${b64(png)}`; save(); }
    } catch (e) { /* keep the .ico */ }
  }
  return hit.icon;
}

// Closest archived copy to TARGET: { r } when it lies inside the window, null when never archived then,
// throws when the archive cannot be reached (nothing is remembered, so it is tried again later).
async function archived(url, flag) {
  // (AbortSignal.timeout needs a window, which a module does not have)
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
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
  return a ? toDataURI(new Uint8Array(await a.r.arrayBuffer())) : null;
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

// ---- looking sites up, two at a time ----------------------------------------------------------------
const waiting = [];
const inFlight = new Map();   // host -> { promise, done }
let active = 0;

function pump() {
  while (active < 2 && waiting.length) {
    const host = waiting.shift();
    active++;
    (async () => {
      try {
        const icon = await iconFromThen(host);
        cache[host] = { icon: icon || null, checked: Date.now() };
        save();
        if (icon) { await writeFile(host, cache[host]); Services.obs.notifyObservers(null, TOPIC, host); }
      } catch (e) { /* offline or archive down: leave it for next time */ }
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
