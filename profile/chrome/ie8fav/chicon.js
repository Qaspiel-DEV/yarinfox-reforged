"use strict";
// IE8 "Change Icon" for a favorite. window.arguments[0] = { entry:{icon,src}|null, result }
// result becomes { icon, src } for a new icon, { reset: true } to go back to the site's own icon.
const args = window.arguments[0];
const $ = id => document.getElementById(id);
const F = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/fav.sys.mjs");
const Era = ChromeUtils.importESModule("chrome://userchrome/content/ie8fav/eraicons.sys.mjs");
const HTML = "http://www.w3.org/1999/xhtml";
const MAX = 64;

let loaded = args.entry ? { icon: args.entry.icon, src: args.entry.src } : null;
let loadedFor = loaded ? loaded.src : "";   // the text that produced `loaded`
let busy = null;

function setMsg(text, err) {
  $("msg").textContent = text || "";
  $("msg").classList.toggle("err", !!err);
}

function preview(icon) {
  if (icon) { $("big").src = icon; $("small").src = icon; }
  else { $("big").removeAttribute("src"); $("small").removeAttribute("src"); }
}

// Redraw the image as a PNG no bigger than 64 px, so ico, gif, svg and large pictures all end up as one small format.
async function rasterize(dataURI) {
  const img = document.createElementNS(HTML, "img");
  img.src = dataURI;
  await img.decode();
  let w = img.naturalWidth || MAX, h = img.naturalHeight || MAX;
  const s = Math.min(1, MAX / Math.max(w, h));
  w = Math.max(1, Math.round(w * s));
  h = Math.max(1, Math.round(h * s));
  const c = document.createElementNS(HTML, "canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  return c.toDataURL("image/png");
}

async function loadFrom(text) {
  const t = text.trim();
  if (!t) { setMsg("Type a web address or the path of an image file.", true); return false; }
  if (loaded && loadedFor === t) return true;
  setMsg("Loading...");
  try {
    const raw = await F.fetchIcon(t);
    const png = await rasterize(raw);
    loaded = { icon: png, src: t };
    loadedFor = t;
    preview(png);
    setMsg("");
    return true;
  } catch (e) {
    setMsg((e && e.message && !/^EncodingError|decode/i.test(e.name + e.message)) ? e.message : "That image could not be read.", true);
    return false;
  }
}

if (loaded) { $("src").value = loaded.src; preview(loaded.icon); }

$("src").addEventListener("change", () => { busy = loadFrom($("src").value); });
$("browse").addEventListener("click", () => {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Change Icon", Ci.nsIFilePicker.modeOpen);
  fp.appendFilter("Icons and pictures", "*.ico;*.png;*.gif;*.jpg;*.jpeg;*.bmp;*.webp;*.svg");
  fp.appendFilters(Ci.nsIFilePicker.filterAll);
  fp.open(r => {
    if (r !== Ci.nsIFilePicker.returnOK) return;
    $("src").value = fp.file.path;
    busy = loadFrom(fp.file.path);
  });
});

$("reset").addEventListener("click", () => { args.result = { reset: true }; window.close(); });
async function accept() {
  if (busy) await busy;
  const text = $("src").value.trim();
  if (!text) { args.result = { reset: true }; window.close(); return; }
  if (!(await loadFrom(text))) return;
  args.result = { icon: loaded.icon, src: loaded.src };
  window.close();
}
$("ok").addEventListener("click", accept);
$("cancel").addEventListener("click", () => window.close());
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && !/^(cancel|reset|browse)$/.test(e.target.id)) { e.preventDefault(); accept(); }
  else if (e.key === "Escape") window.close();
});
window.addEventListener("load", () => { window.sizeToContent(); $("src").focus(); $("src").select(); });

// The blue link: sets the icon this site had in IE8's time (the browser's own list of 2009/2010 icons, or the archive) when pressed, never on its
// own. It shows only while such an icon exists for the favorite's address and is not already the chosen icon.
const url = args.url || "";
async function updateEraLink() {
  let era = null;
  try {
    await Era.ready();
    era = Era.iconFor(url);
    if (era === undefined) { await Era.lookup(url); era = Era.iconFor(url); }
  } catch (e) { era = null; }
  const link = $("eralink");
  link._era = era;
  link.hidden = !(typeof era === "string" && !(loaded && loaded.src === era));
}
$("eralink").addEventListener("click", async e => {
  e.preventDefault();
  const era = $("eralink")._era;
  if (typeof era !== "string") return;
  try {
    const png = await rasterize(era);
    loaded = { icon: png, src: era };
    loadedFor = era;
    $("src").value = era;
    preview(png);
    setMsg("");
  } catch (err) { return; }
  $("eralink").hidden = true;
});
$("src").addEventListener("input", () => { if (loaded && $("src").value.trim() !== loaded.src) updateEraLink(); });
if (url) updateEraLink();
