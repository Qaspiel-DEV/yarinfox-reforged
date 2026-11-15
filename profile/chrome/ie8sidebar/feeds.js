"use strict";
// IE8 Favorites Center - Feeds tab.  Shows Feedbro's feeds and folders the way IE8 does: folders that open in place,
// feeds in bold while they have unread articles, a click opening the feed in IE8's feed view.
// Feedbro itself is only read through ie8feeds/bridge.sys.mjs; when Feedbro is missing the pane says so.

const B = ChromeUtils.importESModule("chrome://userchrome/content/ie8feeds/bridge.sys.mjs");
const SYSTEM = Services.scriptSecurityManager.getSystemPrincipal();
const HTML = "http://www.w3.org/1999/xhtml";
const FOLDER_ICON = "chrome://userchrome/content/ie8sidebar/folder.png";
const FEED_ICON = "chrome://userchrome/content/ie8sidebar/rss.png";
const OPEN_PREF = "ie8feeds.openfolders";

const list = document.getElementById("ie8-feeds");
let nodes = [];            // flat list from Feedbro: { id, type, name, url, unread, folder }
let selected = null;       // id of the selected row
let openFolders = new Set();
try { openFolders = new Set(JSON.parse(Services.prefs.getStringPref(OPEN_PREF, "[]"))); } catch (e) { /* ignore */ }

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(HTML, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (v !== undefined && v !== null) e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
};

function note(text) {
  list.textContent = "";
  list.append(h("li", { class: "note" }, document.createTextNode(text)));
}

function saveOpen() {
  try { Services.prefs.setStringPref(OPEN_PREF, JSON.stringify([...openFolders])); } catch (e) { /* ignore */ }
}

function browserWin() {
  try { return window.top; } catch (e) { return null; }
}

function openView(url, where) {
  const w = browserWin();
  if (!w || !w.gBrowser) return;
  if (where === "tab") {
    w.gBrowser.selectedTab = w.gBrowser.addTab(url, { triggeringPrincipal: SYSTEM });
  } else if (where === "window") {
    w.openTrustedLinkIn(url, "window");
  } else {
    w.gBrowser.selectedBrowser.fixupAndLoadURIString(url, { triggeringPrincipal: SYSTEM });
  }
}

const childrenOf = parent => nodes.filter(n => n.folder === parent);
function unreadIn(node) {
  if (node.type !== 2) return node.unread;
  return childrenOf(node.id).reduce((s, c) => s + unreadIn(c), 0);
}

function viewFor(node) {
  return node.type === 2 ? B.viewURL({ folder: node.id }) : B.viewURL({ feed: node.id });
}

// ---------- rendering ----------
function render() {
  list.textContent = "";
  if (!nodes.length) {
    note("You have not subscribed to any feeds yet.");
    return;
  }
  const add = (parent, depth) => {
    for (const n of childrenOf(parent)) {
      list.append(row(n, depth));
      if (n.type === 2 && openFolders.has(n.id)) add(n.id, depth + 1);
    }
  };
  add(-1, 0);
}

function row(n, depth) {
  const unread = unreadIn(n) > 0;
  const li = h("li", { class: (n.type === 2 ? "folder" : "feed") + (unread ? " unread" : ""), "data-id": n.id });
  li.style.paddingInlineStart = (6 + depth * 16) + "px";
  if (n.id === selected) li.setAttribute("selected", "true");
  li.title = n.type === 2 ? n.name : n.name + (n.url ? "\n" + n.url : "");
  li.append(h("img", { src: n.type === 2 ? FOLDER_ICON : FEED_ICON }), h("span", {}, document.createTextNode(n.name)));
  li.addEventListener("click", e => {
    selected = n.id;
    if (n.type === 2) {
      if (openFolders.has(n.id)) openFolders.delete(n.id); else openFolders.add(n.id);
      saveOpen();
      render();
    } else {
      for (const s of list.querySelectorAll("li[selected]")) s.removeAttribute("selected");
      li.setAttribute("selected", "true");
      openView(viewFor(n), e.ctrlKey ? "tab" : "current");
    }
  });
  li.addEventListener("auxclick", e => {
    if (e.button === 1 && n.type !== 2) openView(viewFor(n), "tab");
  });
  li.addEventListener("contextmenu", e => {
    e.preventDefault();
    selected = n.id;
    for (const s of list.querySelectorAll("li[selected]")) s.removeAttribute("selected");
    li.setAttribute("selected", "true");
    showMenu(n, li, e);
  });
  return li;
}

// ---------- context menu ----------
function menuitem(label, fn, disabled) {
  const mi = document.createXULElement("menuitem");
  mi.setAttribute("label", label);
  if (disabled) mi.setAttribute("disabled", "true");
  mi.addEventListener("command", fn);
  return mi;
}

function showMenu(n, li, e) {
  let pop = document.getElementById("ie8-feeds-menu");
  if (pop) pop.remove();
  pop = document.createXULElement("menupopup");
  pop.id = "ie8-feeds-menu";
  document.documentElement.append(pop);
  if (n.type === 2) {
    pop.append(menuitem("Open", () => openView(viewFor(n), "current")));
    pop.append(menuitem("Open in New Tab", () => openView(viewFor(n), "tab")));
  } else {
    pop.append(menuitem("Open", () => openView(viewFor(n), "current")));
    pop.append(menuitem("Open in New Window", () => openView(viewFor(n), "window")));
    pop.append(menuitem("Open in New Tab", () => openView(viewFor(n), "tab")));
  }
  pop.append(document.createXULElement("menuseparator"));
  pop.append(menuitem("Mark as Read", async () => { await B.markNodeRead(n.id); await refresh(); }, unreadIn(n) === 0));
  if (n.type !== 2) pop.append(menuitem("Update Now", async () => { await B.refresh(n.id); setTimeout(refresh, 4000); }));
  pop.append(document.createXULElement("menuseparator"));
  pop.append(menuitem("Delete", () => remove(n)));
  pop.append(menuitem("Rename", () => rename(n, li)));
  if (n.type !== 2) {
    pop.append(document.createXULElement("menuseparator"));
    pop.append(menuitem("Properties...", async () => {
      try { await B.editProperties(browserWin(), n.id); } catch (e) { console.error(e); }
      await refresh();
    }));
  }
  pop.openPopupAtScreen(e.screenX, e.screenY, true);
}

async function remove(n) {
  const msg = n.type === 2
    ? "This will delete all feeds in the folder.\n\nAre you sure you want to delete this folder?"
    : "Are you sure you want to delete this feed?\n\nThis will delete all items in this feed including any associated enclosures.";
  if (!Services.prompt.confirm(window, "Windows Internet Explorer", msg)) return;
  try { await B.deleteNode(n.id, n.type === 2); } catch (e) { console.error(e); }
  Services.obs.notifyObservers(null, "ie8feeds-changed");
  await refresh();
}

function rename(n, li) {
  const span = li.querySelector("span");
  const input = h("input", { type: "text", value: n.name, class: "rename" });
  span.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async ok => {
    if (done) return;
    done = true;
    const name = input.value.trim();
    if (ok && name && name !== n.name) {
      try { await B.rename(n.id, name); } catch (e) { console.error(e); }
      Services.obs.notifyObservers(null, "ie8feeds-changed");
    }
    await refresh();
  };
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") finish(true);
    else if (e.key === "Escape") finish(false);
    e.stopPropagation();
  });
  input.addEventListener("blur", () => finish(true));
  input.addEventListener("click", e => e.stopPropagation());
}

// ---------- data ----------
async function refresh() {
  if (!B.isInstalled()) {
    note("FeedBro is not installed. Install FeedBro to read feeds here.");
    return;
  }
  try {
    if (!(await B.ready(12))) throw new Error("Feedbro is not running");
    nodes = await B.tree();
    render();
  } catch (e) {
    console.warn("IE8 feeds: cannot read Feedbro", e);
    note("Feedbro's feed list could not be read. Try again in a moment.");
  }
}

const observer = {
  observe() { refresh(); },
  QueryInterface: ChromeUtils.generateQI(["nsIObserver"]),
};
Services.obs.addObserver(observer, "ie8feeds-changed");
Services.obs.addObserver(observer, "ie8feeds-synced");
window.addEventListener("unload", () => {
  Services.obs.removeObserver(observer, "ie8feeds-changed");
  Services.obs.removeObserver(observer, "ie8feeds-synced");
  clearInterval(timer);
}, { once: true });
// Unread counts change when Feedbro downloads new articles.
const timer = setInterval(() => { if (!document.hidden && !document.querySelector("input.rename")) refresh(); }, 30000);

refresh();
