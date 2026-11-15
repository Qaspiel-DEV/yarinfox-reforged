// Parent-process bridge to Feedbro.  Shared by the command bar button, the feed view tab and the Favorites Center pane.
// Reads and writes Feedbro's data through a frame script running inside Feedbro's own background page.

import { setTimeout, clearTimeout } from "resource://gre/modules/Timer.sys.mjs";

export const FB_ID ="{a9c2ad37-e940-4892-8dce-cd73c6cbbc0c}";
const BRIDGE_VERSION = 7; // bump when bridge.js changes so a stale cached copy is not reused
const SCRIPT = "chrome://userchrome/content/ie8feeds/bridge.js?v=" + BRIDGE_VERSION;

let seq = 0;
const pending = new Map();
const hooked = new WeakMap(); // browser -> true once listeners and script are installed

function policy() {
  try {
    const p = WebExtensionPolicy.getByID(FB_ID);
    return p && p.active ? p : null;
  } catch (e) {
    return null;
  }
}

export function isInstalled() {
  return !!policy();
}

export function extensionURL(path) {
  const p = policy();
  return p ? p.getURL(path || "") : null;
}

function bgBrowser() {
  const p = policy();
  const ext = p && p.extension;
  if (!ext) return null;
  for (const v of ext.views) {
    if (v.viewType === "background" && v.xulBrowser) return v.xulBrowser;
  }
  return null;
}

function hook(browser) {
  if (hooked.has(browser)) return;
  hooked.set(browser, true);
  const mm = browser.messageManager;
  mm.addMessageListener("ie8fb:res", msg => {
    const { id, res, err } = msg.data;
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    if (err) p.reject(new Error(err));
    else p.resolve(res === null || res === undefined ? null : JSON.parse(res));
  });
  mm.loadFrameScript(SCRIPT, false);
}

// Call an operation in Feedbro's background page.  Rejects when Feedbro is missing or does not answer.
export function call(op, ...args) {
  const browser = bgBrowser();
  if (!browser) return Promise.reject(new Error("Feedbro is not available"));
  hook(browser);
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => {
      if (pending.delete(id)) reject(new Error("Feedbro did not answer (" + op + ")"));
    }, 8000);
    pending.set(id, {
      resolve: v => { clearTimeout(timer); resolve(v); },
      reject: e => { clearTimeout(timer); reject(e); },
    });
    browser.messageManager.sendAsyncMessage("ie8fb:req", { id, op, args });
  });
}

// Wait until the bridge answers (the background page may still be starting).
export async function ready(tries = 20) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await call("ping");
      if (r && r.ok) return true;
    } catch (e) { /* retry */ }
    await new Promise(r => setTimeout(r, 300));
  }
  return false;
}

export const tree = () => call("tree");
export const entries = q => call("entries", q);
export const mark = (id, unread) => call("mark", id, unread);
export const markNodeRead = id => call("markNodeRead", id);
export const markAllRead = () => call("markAllRead");
export const find = url => call("find", url);
export const subscribe = (url, title, folderId) => call("subscribe", url, title, folderId);
export const refresh = id => call("refresh", id);
export const folders = () => call("folders");
export const rename = (id, name) => call("rename", id, name);
export const deleteNode = (id, isFolder) => call("deleteNode", id, !!isFolder);
export const addFolder = name => call("addFolder", name);
export const moveNode = (id, folderId) => call("moveNode", id, folderId);
export const props = id => call("props", id);
export const setProps = (id, p) => call("setProps", id, p);

// IE8's "Subscribe to this Feed" dialog, then the subscription itself.  Returns { id, isNew } or null when cancelled.
export async function subscribeWithDialog(parentWin, url, title) {
  if (!(await ready())) throw new Error("Feedbro is not running");
  const t = await tree();
  const folderList = [];
  const walk = (parent, depth) => {
    for (const n of t.filter(x => x.folder === parent && x.type === 2)) {
      folderList.push({ id: n.id, name: n.name, depth });
      walk(n.id, depth + 1);
    }
  };
  walk(-1, 0);
  const args = {
    title, url, folders: folderList, result: null,
    lastFolder: Services.prefs.getIntPref("ie8feeds.lastfolder", -1),
  };
  parentWin.openDialog("chrome://userchrome/content/ie8feeds/subscribe.xhtml", "_blank",
    "chrome,dialog=yes,dependent,modal,titlebar,close,centerscreen,resizable=no", args);
  if (!args.result) return null;
  const r = args.result;
  Services.prefs.setIntPref("ie8feeds.lastfolder", r.folderId);
  const res = await subscribe(url, r.name, r.folderId);
  const id = res.id !== undefined ? res.id : res.dup;
  if (r.addToBar) {
    try {
      const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
      await PlacesUtils.bookmarks.insert({
        parentGuid: PlacesUtils.bookmarks.toolbarGuid, url: viewURL({ feed: id }), title: r.name,
      });
    } catch (e) { console.error("IE8 feeds: could not add to the Favorites bar", e); }
  }
  Services.obs.notifyObservers(null, "ie8feeds-changed");
  return { id, isNew: res.id !== undefined };
}
// IE8's "Feed Properties" dialog for a subscribed feed.  Returns true when something was changed.
export async function editProperties(parentWin, id) {
  if (!(await ready())) throw new Error("Feedbro is not running");
  const p = await props(id);
  if (!p) return false;
  const args = { props: p, result: null };
  parentWin.openDialog("chrome://userchrome/content/ie8feeds/properties.xhtml", "_blank",
    "chrome,dialog=yes,dependent,modal,titlebar,close,centerscreen,resizable=no", args);
  if (!args.result) return false;
  await setProps(id, args.result);
  Services.obs.notifyObservers(null, "ie8feeds-changed");
  return true;
}
// Address of the feed view tab for a subscribed feed, a folder, or an unsubscribed feed URL.
export function viewURL({ feed, folder, url, all, subscribed } = {}) {
  const base = "chrome://userchrome/content/ie8feeds/feedview.xhtml";
  const extra = subscribed ? "&subscribed=1" : "";
  if (feed !== undefined && feed !== null) return base + "?feed=" + feed + extra;
  if (folder !== undefined && folder !== null) return base + "?folder=" + folder;
  if (url) return base + "?url=" + encodeURIComponent(url) + extra;
  return base + (all ? "?all=1" : "");
}