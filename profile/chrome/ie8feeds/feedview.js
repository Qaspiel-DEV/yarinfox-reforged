"use strict";
// IE8 feed view.  Shows a feed (subscribed in Feedbro, a folder of feeds, everything, or an unsubscribed feed URL as a preview)
// using the markup and styles of IE8's own feed view (FeedBase.htm / FeedDisplay.xsl / FeedUI.css from ieframe.dll).

const B = ChromeUtils.importESModule("chrome://userchrome/content/ie8feeds/bridge.sys.mjs");
const SYSTEM = Services.scriptSecurityManager.getSystemPrincipal();
const XHTML = "http://www.w3.org/1999/xhtml";
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

const state = {
  mode: "preview",          // "feed" | "folder" | "all" | "preview"
  id: null,                 // Feedbro node id for feed / folder
  url: "",                  // feed address
  title: "",
  link: "",
  pubDate: 0,
  items: [],
  subscribed: false,        // is this a subscribed feed (read state is real)?
  filter: "all",            // "all" | "new"
  category: null,
  sort: "date",
  sortAsc: false,
  search: "",
  error: "",
};

// ---------- helpers ----------
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(XHTML, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (v !== undefined && v !== null) e.setAttribute(k, v);
  }
  for (const k of kids) e.append(k);
  return e;
};
const text = s => document.createTextNode(s);

function longDate(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  const day = d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return day + " " + time;
}

function ownerBrowser() {
  try { return window.browsingContext.top.embedderElement; } catch (e) { return null; }
}

function navigate(url, newTab, background) {
  const browser = ownerBrowser();
  const win = browser && browser.ownerGlobal;
  if (!win || !win.gBrowser) return;
  if (newTab) {
    const tab = win.gBrowser.addTab(url, { triggeringPrincipal: SYSTEM });
    if (!background) win.gBrowser.selectedTab = tab;
  } else {
    browser.fixupAndLoadURIString(url, { triggeringPrincipal: SYSTEM });
  }
}

function clean(html, base) {
  const pu = Cc["@mozilla.org/parserutils;1"].getService(Ci.nsIParserUtils);
  const flags = pu.SanitizerAllowStyle | pu.SanitizerDropForms;
  let baseURI = null;
  try { baseURI = base ? Services.io.newURI(base) : null; } catch (e) { /* ignore */ }
  try {
    return pu.parseFragment(html || "", flags, false, baseURI, document.documentElement);
  } catch (e) {
    const f = document.createDocumentFragment();
    f.append(text(html || ""));
    return f;
  }
}

const stripTags = h => {
  const t = el("div");
  t.append(clean(h || ""));
  return t.textContent;
};

// ---------- reading a feed document (preview of an unsubscribed feed) ----------
const NS_ATOM = "http://www.w3.org/2005/Atom";
function kids(node, name) {
  return Array.from(node.children).filter(c => c.localName === name);
}
function firstText(node, ...names) {
  for (const n of names) {
    const c = kids(node, n)[0];
    if (c && c.textContent.trim()) return c.textContent.trim();
  }
  return "";
}
function parseDate(s) {
  if (!s) return 0;
  const t = Date.parse(s.trim());
  return isNaN(t) ? 0 : t;
}

function parseFeed(xml, url) {
  const root = xml.documentElement;
  const out = { title: "", link: "", pubDate: 0, items: [] };
  if (!root || root.localName === "parsererror") throw new Error("not a feed");
  if (root.localName === "rss" || root.localName === "RDF") {
    const channel = root.localName === "rss" ? kids(root, "channel")[0] : kids(root, "channel")[0];
    if (!channel) throw new Error("no channel");
    out.title = firstText(channel, "title");
    out.link = firstText(channel, "link");
    out.pubDate = parseDate(firstText(channel, "lastBuildDate", "pubDate", "date"));
    const itemNodes = root.localName === "rss" ? kids(channel, "item") : kids(root, "item");
    for (const it of itemNodes) {
      const body = firstText(it, "encoded") || firstText(it, "description");
      const enc = kids(it, "enclosure")[0];
      out.items.push({
        key: firstText(it, "guid", "link", "title") + "|" + out.items.length,
        title: firstText(it, "title"),
        link: firstText(it, "link"),
        date: parseDate(firstText(it, "pubDate", "date")),
        author: firstText(it, "author", "creator"),
        body,
        cats: kids(it, "category").map(c => c.textContent.trim()).filter(Boolean),
        comments: firstText(it, "comments"),
        enclosure: enc ? { url: enc.getAttribute("url") || "", type: enc.getAttribute("type") || "" } : null,
        unread: null,
      });
    }
  } else if (root.localName === "feed") {
    out.title = firstText(root, "title");
    const links = kids(root, "link");
    const alt = links.find(l => (l.getAttribute("rel") || "alternate") === "alternate") || links[0];
    out.link = alt ? alt.getAttribute("href") || "" : "";
    out.pubDate = parseDate(firstText(root, "updated"));
    for (const e of kids(root, "entry")) {
      const ls = kids(e, "link");
      const a = ls.find(l => (l.getAttribute("rel") || "alternate") === "alternate") || ls[0];
      const enc = ls.find(l => l.getAttribute("rel") === "enclosure");
      const cm = ls.find(l => l.getAttribute("rel") === "replies");
      const authorEl = kids(e, "author")[0];
      const contentEl = kids(e, "content")[0] || kids(e, "summary")[0];
      let body = "";
      if (contentEl) {
        const ty = contentEl.getAttribute("type") || "text";
        body = ty === "xhtml" ? contentEl.innerHTML : (ty === "html" ? contentEl.textContent : escapeHTML(contentEl.textContent));
      }
      out.items.push({
        key: firstText(e, "id", "title") + "|" + out.items.length,
        title: firstText(e, "title"),
        link: a ? a.getAttribute("href") || "" : "",
        date: parseDate(firstText(e, "published", "updated")),
        author: authorEl ? firstText(authorEl, "name") : "",
        body,
        cats: kids(e, "category").map(c => c.getAttribute("term") || "").filter(Boolean),
        comments: cm ? cm.getAttribute("href") || "" : "",
        enclosure: enc ? { url: enc.getAttribute("href") || "", type: enc.getAttribute("type") || "" } : null,
        unread: null,
      });
    }
  } else {
    throw new Error("unsupported feed type");
  }
  if (!out.title) out.title = "Untitled";
  return out;
}

function escapeHTML(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function fetchPreview(url) {
  const res = await fetch(url, { credentials: "omit", cache: "no-cache" });
  if (!res.ok && res.status !== 0) throw new Error("HTTP " + res.status);
  const txt = await res.text();
  let xml = new DOMParser().parseFromString(txt, "application/xml");
  if (xml.querySelector("parsererror")) {
    // tolerate stray leading junk
    xml = new DOMParser().parseFromString(txt.trim().replace(/^[^<]*/, ""), "application/xml");
  }
  return parseFeed(xml, url);
}

// ---------- loading ----------
function fromEntry(e) {
  return {
    key: "e" + e.id, id: e.id, feedid: e.feedid, title: e.title, link: e.link, date: e.date,
    author: e.author, body: e.body, cats: [], comments: "", enclosure: null, unread: !!e.unread, feedTitle: e.feedTitle,
  };
}

async function loadSubscribed() {
  if (!B.isInstalled() || !(await B.ready())) throw new Error("Feedbro is not running.");
  const tree = await B.tree();
  const node = state.mode === "all" ? null : tree.find(n => n.id === state.id);
  if (state.mode !== "all" && !node) throw new Error("This feed no longer exists.");
  if (node) {
    state.title = node.name;
    state.url = node.url;
    state.link = node.link || "";
    state.pubDate = node.lastupdate || 0;
  } else {
    state.title = "All Feeds";
  }
  const q = state.mode === "feed" ? { feed: state.id } : (state.mode === "folder" ? { folder: state.id } : { all: true });
  q.count = 300;
  let entries = await B.entries(q);
  // A feed that was subscribed a moment ago may not have been downloaded yet.
  for (let i = 0; i < 20 && !entries.length && params.has("subscribed"); i++) {
    await new Promise(r => setTimeout(r, 1000));
    entries = await B.entries(q);
  }
  state.items = entries.map(fromEntry);
  state.subscribed = true;
}

async function load() {
  if (params.has("feed")) { state.mode = "feed"; state.id = +params.get("feed"); return loadSubscribed(); }
  if (params.has("folder")) { state.mode = "folder"; state.id = +params.get("folder"); return loadSubscribed(); }
  if (params.has("all")) { state.mode = "all"; return loadSubscribed(); }
  state.mode = "preview";
  state.url = params.get("url") || "";
  if (!state.url) throw new Error("No feed address.");
  // Already subscribed?  Then show it as the subscribed feed.
  if (B.isInstalled() && (await B.ready(4))) {
    try {
      const f = await B.find(state.url);
      if (f) {
        const q = new URLSearchParams({ feed: f.id });
        if (params.has("subscribed")) q.set("subscribed", "1");
        location.replace("chrome://userchrome/content/ie8feeds/feedview.xhtml?" + q);
        return new Promise(() => {});
      }
    } catch (e) { /* preview anyway */ }
  }
  const p = await fetchPreview(state.url);
  Object.assign(state, { title: p.title, link: p.link, pubDate: p.pubDate, items: p.items });
}

// ---------- rendering ----------
function visibleItems() {
  let list = state.items.slice();
  if (state.filter === "new") list = list.filter(i => i.unread);
  if (state.category) list = list.filter(i => i.cats.includes(state.category));
  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter(i => (i.title + " " + stripTags(i.body) + " " + i.author).toLowerCase().includes(q));
  }
  const dir = state.sortAsc ? 1 : -1;
  const cmp = {
    date: (a, b) => (a.date - b.date) * dir,
    title: (a, b) => a.title.localeCompare(b.title) * -dir,
    author: (a, b) => a.author.localeCompare(b.author) * -dir,
  }[state.sort];
  return list.sort(cmp);
}

function renderHeader() {
  const h = $("header");
  h.textContent = "";
  if (state.error) {
    h.append(el("div", { class: "__feedview__inlineerror" }, el("span", { class: "__feedview__loctxt" }, text(state.error))));
    return;
  }
  if (!state.subscribed && state.mode === "preview") {
    const title = state.link
      ? el("div", { class: "__feedview__subscribeheadertitle" }, el("a", { href: state.link, title: state.link }, text(state.title)))
      : el("div", { class: "__feedview__subscribeheadertitle" }, text(state.title));
    const can = B.isInstalled();
    const btn = el("p", { class: "__feedview__subscribeheaderbutton" },
      el("a", { id: "_subscribe_", href: "#" },
        el("img", { border: "0", src: "img/subscribe_feed.gif", id: "_subscribe_", alt: "Plus Button" }),
        el("span", { id: "_subscribe_", class: "__feedview__loctxt" }, text("Subscribe to this feed"))));
    h.append(el("div", { class: "__feedview__subscribeheader" },
      title,
      el("p", {}, el("span", { class: "__feedview__loctxt" },
        el("b", {}, text("You are viewing a feed that contains frequently updated content.")),
        text(" When you subscribe to a feed, it is added to the Common Feed List. Updated information from the feed is automatically downloaded to your computer and can be viewed in Internet Explorer and other programs. "),
        el("a", { href: "#", id: "_aboutfeedshelp_" }, text("Learn more about feeds.")))),
      can ? btn : el("p", {}, el("span", { class: "__feedview__loctxt" }, text("Feedbro is not installed, so this feed cannot be subscribed to.")))));
  } else if (params.has("subscribed") && state.subscribed) {
    h.append(el("div", { class: "__feedview__justsubscribedhelpheader" },
      el("p", {}, el("b", {}, el("span", { class: "__feedview__loctxt" }, text("You've successfully subscribed to this feed!")))),
      el("p", {}, el("span", { class: "__feedview__loctxt" }, text("Updated content can be viewed in Internet Explorer and other programs that use the Common Feed List."))),
      el("p", { class: "__feedview__justsubscribedbutton" },
        el("a", { href: "#", id: "_viewminiexpfeeds_" },
          el("img", { id: "_viewminiexpfeeds_", src: "img/favcenter.png", border: "0" }),
          el("span", { id: "_viewminiexpfeeds_", class: "__feedview__loctxt" }, text("View my feeds"))))));
  }
  // feed header
  const fh = el("div", { id: "_feedheader_", class: "__feedview__feedHeader" });
  fh.append(state.link
    ? el("div", { class: "__feedview__feedTitle" }, el("a", { href: state.link }, text(state.title)))
    : el("div", { class: "__feedview__feedTitle" }, text(state.title)));
  if (state.pubDate) fh.append(el("div", { class: "__feedview__feedPubDate" }, text(longDate(state.pubDate))));
  const zone = el("div", { id: "htmlNonSecureZone" }, fh);
  h.append(zone, el("div", { class: "__feedview__feedContentDelimiter" }));
}

function renderItem(i) {
  const read = i.unread === false;
  const tl = read ? "__feedview__feedItemReadTitleLink" : "__feedview__feedItemUnreadTitleLink";
  const ts = read ? "__feedview__feedItemReadTitleSpan" : "__feedview__feedItemUnreadTitleSpan";
  const box = el("div", { "data-key": i.key });
  if (i.title) {
    box.append(el("h2", { class: "__feedview__feedItemTitle" },
      i.link ? el("a", { class: tl, href: i.link, "data-key": i.key }, text(i.title)) : el("span", { class: ts }, text(i.title))));
  }
  box.append(el("div", { class: read ? "__feedview__feedItemTitleDelimiterRead" : "__feedview__feedItemTitleDelimiterUnread" }));
  const meta = el("div", { class: "__feedview__feedItemPubDateAndAuthor" });
  if (i.date) meta.append(el("span", {}, text(longDate(i.date))));
  if (i.date && i.author) meta.append(el("span", {}, text(" | ")));
  if (i.author) meta.append(el("span", {}, text(i.author)));
  if (i.link) {
    meta.append(el("span", { class: read ? "__feedview__arrowread" : "__feedview__arrowunread" },
      el("a", { class: tl, href: i.link, "data-key": i.key },
        el("img", { src: "img/feedarrowtrans.png", border: "0", alt: "Go to full article" }))));
  }
  box.append(meta);
  const body = el("div", { class: "__feedview__feedItemBody" });
  body.append(clean(i.body, i.link || state.link || state.url));
  box.append(body);
  if (i.comments) {
    box.append(el("div", { class: "__feedview__feedItemComments" },
      el("a", { href: i.comments }, el("img", { src: "img/feedcomments.png", border: "0", width: "15", height: "16", alt: "Go to comments" }),
        el("span", { class: "__feedview__loctxt" }, text("Comments")))));
  }
  if (i.enclosure && i.enclosure.url) {
    const ext = (i.enclosure.url.split("?")[0].split(".").pop() || "").toLowerCase();
    let icon = "icon_enclosure.png";
    if (["doc", "xls", "ppt"].includes(ext)) icon = "icon_enclosure_doc.png";
    else if (["jpg", "gif", "png", "jpeg", "bmp"].includes(ext)) icon = "icon_enclosure_picture.png";
    else if (["avi", "mov", "wmv", "mpg", "mpe", "mpeg"].includes(ext)) icon = "icon_enclosure_movie.png";
    const name = decodeURIComponent(i.enclosure.url.split("?")[0].split("/").pop() || "");
    box.append(el("div", { class: "__feedview__feedItemEnclosure" },
      el("a", { href: i.enclosure.url },
        el("img", { border: "0", width: "16", height: "16", alt: "Open attached file", src: "img/" + icon }), text(name))));
  }
  const wrap = document.createDocumentFragment();
  wrap.append(box, el("div", { class: "__feedview__feedItemDelimiter" }));
  return wrap;
}

function renderContent() {
  const c = $("content");
  c.textContent = "";
  const list = visibleItems();
  for (const i of list) c.append(renderItem(i));
  if (!list.length) {
    c.append(el("div", { class: "__feedview__feedItemBody" }, text(state.items.length ? "There are no items that match your search or filter." : "There are no items in this feed.")));
  }
  renderCounts(list.length);
}

function setDisplay(id, shown) { $(id).style.display = shown ? "" : "none"; }

function renderCounts(shownCount) {
  const total = state.items.length;
  const unread = state.items.filter(i => i.unread).length;
  $("_totalcntnew_").textContent = total;
  setDisplay("_showunread_div_", state.subscribed);
  $("_unreadcnt_").textContent = unread;
  const filtered = state.filter !== "all" || state.category || state.search;
  setDisplay("_cntgroup_", !!filtered);
  $("_displaycnt_").textContent = shownCount;
  $("_totalcnt_").textContent = total;
  $("_arrow_showall_").style.visibility = state.filter === "all" && !state.category ? "visible" : "hidden";
  $("_arrow_showunread_").style.visibility = state.filter === "new" && !state.category ? "visible" : "hidden";
  for (const k of ["date", "title", "author"]) {
    const a = $("_arrow_sa_" + k + "_");
    a.style.visibility = state.sort === k ? "visible" : "hidden";
    a.className = state.sort === k && state.sortAsc ? "__feedview__arrowsortup" : "__feedview__arrowsortdown";
  }
  setDisplay("_markread_div_", state.subscribed && unread > 0 || (state.subscribed && false));
  // category filters
  const cats = new Map();
  for (const i of state.items) for (const c of i.cats) cats.set(c, (cats.get(c) || 0) + 1);
  const holder = $("_slxfilterdiv_");
  holder.textContent = "";
  setDisplay("_categorylabel_", cats.size > 0);
  setDisplay("_filterbydivsep_", cats.size > 0);
  for (const [name, n] of [...cats].sort((a, b) => a[0].localeCompare(b[0]))) {
    const active = state.category === name;
    const row = el("div", { class: "__feedview__sidebaritem", title: name },
      el("div", { class: "__feedview__arrowfilter", style: "visibility:" + (active ? "visible" : "hidden") }),
      el("div", { class: "__feedview__filter_label" }, el("span", { class: "__feedview__loctxt" }, el("a", { href: "#", "data-cat": name }, text(name)))),
      el("div", { class: "__feedview__itemcount" }, el("span", {}, text(n))));
    holder.append(row);
  }
}

function renderAll() {
  document.title = state.title || "Feed";
  renderHeader();
  renderContent();
  const showSide = !state.error;
  setDisplay("_sidebar_", showSide);
  setDisplay("_viewfeedprop_div_", state.subscribed && state.mode === "feed");
}

// ---------- actions ----------
async function markRead(key) {
  const it = state.items.find(i => i.key === key);
  if (!it || !state.subscribed || it.unread === false || it.id === undefined) return;
  it.unread = false;
  try { await B.mark(it.id, 0); } catch (e) { /* ignore */ }
  Services.obs.notifyObservers(null, "ie8feeds-changed");
  renderContent();
}

async function markAllRead() {
  if (!state.subscribed) return;
  try {
    if (state.mode === "all") await B.markAllRead(); else await B.markNodeRead(state.id);
  } catch (e) { console.error(e); }
  for (const i of state.items) i.unread = false;
  Services.obs.notifyObservers(null, "ie8feeds-changed");
  renderContent();
}

async function subscribeNow() {
  try {
    const win = ownerBrowser()?.ownerGlobal || window;
    const r = await B.subscribeWithDialog(win, state.url, state.title);
    if (!r) return;
    location.replace("chrome://userchrome/content/ie8feeds/feedview.xhtml?feed=" + r.id + "&subscribed=1");
  } catch (e) {
    console.error(e);
    Services.prompt.alert(window, "Windows Internet Explorer", "Error subscribing to feed.");
  }
}
function openFeedbroOptions() {
  const u = B.extensionURL("options.html");
  if (u) navigate(u, true);
}

document.addEventListener("click", e => {
  const a = e.target.closest("a, img[id]");
  if (!a) return;
  const id = a.id || "";
  if (id === "_subscribe_") { e.preventDefault(); subscribeNow(); return; }
  if (id === "_viewminiexpfeeds_") {
    e.preventDefault();
    const w = ownerBrowser()?.ownerGlobal;
    if (w) { w.SidebarController.show("viewIE8FeedsSidebar"); }
    return;
  }
  if (id === "_aboutfeedshelp_") { e.preventDefault(); navigate("https://support.microsoft.com/en-us/windows/about-feeds", true); return; }
  if (id === "_showall_") { e.preventDefault(); state.filter = "all"; state.category = null; renderContent(); return; }
  if (id === "_showunread_") { e.preventDefault(); state.filter = "new"; state.category = null; renderContent(); return; }
  if (id === "_markasreadtoggle_") { e.preventDefault(); markAllRead(); return; }
  if (id === "_viewfeedprop_") {
    e.preventDefault();
    const win = ownerBrowser()?.ownerGlobal || window;
    B.editProperties(win, state.id).then(changed => { if (changed) location.reload(); }).catch(err => console.error(err));
    return;
  }
  const m = /^_sa_(date|title|author)_$/.exec(id);
  if (m) {
    e.preventDefault();
    if (state.sort === m[1]) state.sortAsc = !state.sortAsc; else { state.sort = m[1]; state.sortAsc = m[1] !== "date"; }
    renderContent();
    return;
  }
  if (a.dataset.cat !== undefined) {
    e.preventDefault();
    state.category = state.category === a.dataset.cat ? null : a.dataset.cat;
    renderContent();
    return;
  }
  const href = a.getAttribute("href");
  if (!href || href === "#") { e.preventDefault(); return; }
  if (/^(https?|ftp|mailto|file):/i.test(href)) {
    e.preventDefault();
    if (a.dataset.key) markRead(a.dataset.key);
    navigate(a.href, e.ctrlKey || e.button === 1, e.shiftKey);
  } else {
    e.preventDefault();
  }
}, true);

document.addEventListener("auxclick", e => {
  if (e.button !== 1) return;
  const a = e.target.closest("a[href]");
  if (!a || !/^(https?|ftp):/i.test(a.getAttribute("href"))) return;
  e.preventDefault();
  if (a.dataset.key) markRead(a.dataset.key);
  navigate(a.href, true, false);
});

$("_wordwheel_").addEventListener("input", e => { state.search = e.target.value.trim(); renderContent(); });

// ---------- start ----------
(async () => {
  try {
    await load();
  } catch (e) {
    console.error("IE8 feed view:", e); document.documentElement.setAttribute("data-error", String(e) + (e && e.stack ? " @ " + e.stack : ""));
    state.error = state.mode === "preview"
      ? "Internet Explorer cannot display this feed."
      : (e && e.message ? e.message : "Internet Explorer cannot display this feed.");
    state.title = state.title || "Feed";
  }
  renderAll();
})();
