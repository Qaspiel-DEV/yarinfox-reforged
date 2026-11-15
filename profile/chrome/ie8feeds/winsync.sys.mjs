// Two-way sync between Feedbro's subscriptions and the Windows Common Feed List (the list IE, Outlook and the feed gadget share).
// Subscriptions and one level of folders are kept the same on both sides: adds, renames, moves and deletes on either side are
// carried over.  The last agreed state is remembered so that a missing feed is understood as a deletion rather than a new feed.
// Windows is reached through winfeeds.ps1 (the Windows feeds API is COM, which the browser cannot call itself).

import { setTimeout, setInterval, clearTimeout } from "resource://gre/modules/Timer.sys.mjs";
import { Subprocess } from "resource://gre/modules/Subprocess.sys.mjs";
import * as B from "chrome://userchrome/content/ie8feeds/bridge.sys.mjs";

const PS = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";
const LAST_PREF = "ie8feeds.winsync.last";
const ENABLED_PREF = "ie8feeds.winsync.enabled";

let running = false;
let queued = false;
let started = false;
let timer = null;

function scriptPath() {
  const reg = Cc["@mozilla.org/chrome/chrome-registry;1"].getService(Ci.nsIChromeRegistry);
  const uri = reg.convertChromeURL(Services.io.newURI("chrome://userchrome/content/ie8feeds/winfeeds.ps1"));
  return uri.QueryInterface(Ci.nsIFileURL).file.path;
}

async function run(...args) {
  const proc = await Subprocess.call({
    command: PS,
    arguments: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath(), ...args.map(a => (a === undefined || a === null ? "" : String(a)))],
    stderr: "stdout",
  });
  let out = "";
  let s;
  while ((s = await proc.stdout.readString())) out += s;
  await proc.wait();
  const line = out.trim().split(/\r?\n/).pop();
  const r = JSON.parse(line);
  if (r && r.ok === false) throw new Error("winfeeds: " + r.error);
  return r;
}

function loadLast() {
  try {
    const l = JSON.parse(Services.prefs.getStringPref(LAST_PREF, "null"));
    if (l && l.feeds) return l;
  } catch (e) { /* ignore */ }
  return null;
}

// Read both sides into comparable maps.
async function snapshot() {
  const wl = await run("list");
  if (!Array.isArray(wl)) throw new Error("winfeeds list failed");
  const tree = await B.tree();
  const nameOf = id => (tree.find(n => n.id === id) || {}).name || "";
  const F = new Map();
  const Ff = new Map();
  for (const n of tree) {
    if (n.type === 2) Ff.set(n.name, n.id);
    else F.set(n.url, { id: n.id, name: n.name, folder: n.folder === -1 ? "" : nameOf(n.folder) });
  }
  const W = new Map();
  const Wf = new Set();
  for (const x of wl) {
    if (x.type === "feed") W.set(x.url, { name: x.name, folder: x.folder || "" });
    else Wf.add(x.name);
  }
  return { W, Wf, F, Ff };
}

const toLast = ({ W, Wf, F, Ff }) => {
  // After a successful pass both sides agree, so either one describes the state; use Windows.
  const feeds = {};
  for (const [u, v] of W) feeds[u] = { name: v.name, folder: v.folder };
  return { feeds, folders: [...Wf] };
};

async function doSync() {
  if (!Services.prefs.getBoolPref(ENABLED_PREF, true)) return;
  if (!B.isInstalled() || !(await B.ready(10))) return;
  const snap = await snapshot();
  const { W, Wf, F, Ff } = snap;
  const last = loadLast();
  const lastFeeds = last ? last.feeds : {};
  const lastCount = Object.keys(lastFeeds).length;
  // Safety: an empty side after a populated sync is far more likely a read failure than a wish to delete everything.
  if (lastCount >= 3 && (W.size === 0 || F.size === 0)) {
    console.warn("IE8 feeds sync: one side is empty after a populated sync; skipped.");
    return;
  }

  const ensureFolderF = async name => {
    if (!name) return -1;
    if (!Ff.has(name)) {
      const r = await B.addFolder(name);
      Ff.set(name, r.id);
    }
    return Ff.get(name);
  };

  let changedF = false;
  const urls = new Set([...W.keys(), ...F.keys(), ...Object.keys(lastFeeds)]);
  for (const url of urls) {
    const w = W.get(url), f = F.get(url), l = lastFeeds[url];
    try {
      if (w && f) {
        if (w.name !== f.name) {
          if (!l || w.name !== l.name) { await B.rename(f.id, w.name); changedF = true; }
          else await run("rename", url, f.name);
        }
        if (w.folder !== f.folder) {
          if (!l || w.folder !== l.folder) { await B.moveNode(f.id, await ensureFolderF(w.folder)); changedF = true; }
          else await run("move", url, f.folder);
        }
      } else if (w && !f) {
        if (l) await run("delete", url);                        // removed in Feedbro
        else { await B.subscribe(url, w.name, await ensureFolderF(w.folder)); changedF = true; } // new in Windows
      } else if (f && !w) {
        if (l) { await B.deleteNode(f.id, false); changedF = true; } // removed in Windows
        else await run("add", url, f.name, f.folder);          // new in Feedbro
      }
    } catch (e) {
      console.error("IE8 feeds sync: could not sync", url, e);
    }
  }

  // Folders (feeds were handled first, so folders that still hold feeds exist on both sides by now).
  const lastFolders = new Set(last ? last.folders : []);
  const after = await snapshot();
  const names = new Set([...after.Wf, ...after.Ff.keys(), ...lastFolders]);
  for (const name of names) {
    const inW = after.Wf.has(name), inF = after.Ff.has(name), inL = lastFolders.has(name);
    try {
      if (inW && !inF) {
        if (inL) await run("deletefolder", name);
        else { await B.addFolder(name); changedF = true; }
      } else if (inF && !inW) {
        if (inL) { await B.deleteNode(after.Ff.get(name), true); changedF = true; }
        else await run("addfolder", name);
      }
    } catch (e) {
      console.error("IE8 feeds sync: could not sync folder", name, e);
    }
  }

  const final = await snapshot();
  Services.prefs.setStringPref(LAST_PREF, JSON.stringify(toLast(final)));
  if (changedF) Services.obs.notifyObservers(null, "ie8feeds-synced");
}

export async function sync() {
  if (running) { queued = true; return; }
  running = true;
  try {
    await doSync();
  } catch (e) {
    console.error("IE8 feeds sync failed", e);
  } finally {
    running = false;
    if (queued) { queued = false; schedule(2000); }
  }
}

function schedule(ms) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; sync(); }, ms);
}

// Sync shortly after start-up, every two minutes, and soon after any change made through the IE8 feed UI.
export function start() {
  if (started) return;
  started = true;
  schedule(8000);
  setInterval(() => sync(), 120000);
  Services.obs.addObserver({
    observe() { schedule(1500); },
    QueryInterface: ChromeUtils.generateQI(["nsIObserver"]),
  }, "ie8feeds-changed");
}
