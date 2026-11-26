"use strict";
// IE8 "Find" window. Opened by IE8FindBar.uc.js with window.arguments[0] = { win: <browser window>, text }.
// It drives Firefox's own Finder on the selected tab, as IE8's find window drives the page: find as you type,
// Previous / Next, Match whole word only, Match case, Highlight all matches, "No matches found".
const args = window.arguments[0];
const owner = args.win;
const $ = id => document.getElementById(id);
let finder = null;
let lastNotFound = false;

const listener = {
  onFindResult(r) {
    lastNotFound = r.result === Ci.nsITypeAheadFind.FIND_NOTFOUND;
    $("status").classList.toggle("show", lastNotFound && !!$("text").value);
    updateButtons();
  },
  onHighlightFinished() {},
  onMatchesCountResult() {},
  onCurrentSelection() {},
  onRangeStart() {},
};

function updateButtons() {
  const off = !$("text").value || lastNotFound;
  $("prev").disabled = off;
  $("next").disabled = off;
}

function attach() {
  const b = owner.gBrowser.selectedBrowser;
  if (finder && finder === b.finder) return;
  detach();
  finder = b.finder;
  finder.addResultListener(listener);
}
function detach() {
  if (!finder) return;
  try { finder.highlight(false); finder.removeResultListener(listener); } catch (e) {}
  finder = null;
}

function apply() {
  attach();
  finder.caseSensitive = $("case").checked;
  finder.entireWord = $("word").checked;
  return finder;
}

function search() {
  const text = $("text").value;
  if (!text) {
    lastNotFound = false;
    $("status").classList.remove("show");
    updateButtons();
    try { apply().highlight(false); finder.removeSelection(); } catch (e) {}
    return;
  }
  const f = apply();
  f.fastFind(text, false, false);
  if ($("hl").checked) f.highlight(true, text, false);
  else f.highlight(false);
}

function again(backwards) {
  const text = $("text").value;
  if (!text) return;
  const f = apply();
  f.findAgain(text, backwards, false, false);
}

$("text").addEventListener("input", search);
for (const id of ["case", "word", "hl"]) $(id).addEventListener("change", search);
$("prev").addEventListener("click", () => again(true));
$("next").addEventListener("click", () => again(false));

document.addEventListener("keydown", e => {
  if (e.key === "Escape") { window.close(); return; }
  if (e.key === "Enter" && e.target.localName !== "button") {
    e.preventDefault();
    again(e.shiftKey);
    return;
  }
  if (e.altKey && !e.ctrlKey) {
    const k = e.key.toLowerCase();
    const map = { f: () => { $("text").focus(); $("text").select(); }, w: () => $("word").click(), c: () => $("case").click(),
                  h: () => $("hl").click(), p: () => $("prev").click(), n: () => $("next").click() };
    if (map[k]) { e.preventDefault(); map[k](); }
  }
}, true);

// Moving to another tab: take the highlights off the old page and search the new one.
const onTab = () => { detach(); if ($("text").value) search(); };
owner.gBrowser.tabContainer.addEventListener("TabSelect", onTab);

// Ctrl+F again (or F3 with no search) calls this to bring the window back.
window.ie8FindRefocus = text => {
  if (text) $("text").value = text;
  $("text").focus();
  $("text").select();
  if ($("text").value) search();
};

window.addEventListener("load", () => {
  window.sizeToContent();
  if (args.text) $("text").value = args.text;
  $("text").focus();
  $("text").select();
  if ($("text").value) search();
});
window.addEventListener("unload", () => {
  try { owner.gBrowser.tabContainer.removeEventListener("TabSelect", onTab); } catch (e) {}
  detach();
}, { once: true });
