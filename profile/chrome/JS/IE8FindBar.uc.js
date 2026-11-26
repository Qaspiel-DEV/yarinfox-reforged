// ==UserScript==
// @name			IE8 Find window
// @description 	Ctrl+F (and Edit > Find on this Page) opens IE8's Find window instead of Firefox's find bar. Ctrl+G and Ctrl+Shift+G (Firefox's Find Again) do nothing, as in IE8.
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  const URL = "chrome://userchrome/content/ie8find/find.xhtml";
  const FEATURES = "chrome,dialog=yes,dependent,titlebar,close,resizable=no";
  const W = 337, H = 176;   // outer size of IE8's window; the real size is set by sizeToContent

  let dlg = null;

  function selectedText() {
    try { return (BrowserUtils.getSelectionDetails(window).text || "").replace(/\s+/g, " ").trim().slice(0, 200); }
    catch (e) { return ""; }
  }

  // IE8 puts the window at the top right of the page area.
  function place() {
    const b = gBrowser.selectedBrowser.getBoundingClientRect();
    const x = Math.round(window.mozInnerScreenX + b.right - W - 8);
    const y = Math.round(window.mozInnerScreenY + b.top + 4);
    return `left=${x},top=${y}`;
  }

  function openFind(withSelection) {
    const text = withSelection ? selectedText() : "";
    if (dlg && !dlg.closed) {
      dlg.focus();
      dlg.ie8FindRefocus?.(text);
      return;
    }
    dlg = window.openDialog(URL, "_blank", `${FEATURES},${place()}`, { win: window, text });
  }

  // Ctrl+F, Edit > Find on this Page and F3 all go through gLazyFindCommand.
  const origLazy = window.gLazyFindCommand;
  window.gLazyFindCommand = function(cmd, ...args) {
    if (cmd === "onFindCommand") { openFind(false); return Promise.resolve(); }
    if (cmd === "onFindSelectionCommand") { openFind(true); return Promise.resolve(); }
    if (cmd === "onFindAgainCommand") {
      // F3 / Shift+F3: with the window open, Next / Previous in it; otherwise open it.
      if (dlg && !dlg.closed) {
        dlg.document.getElementById(args[0] ? "prev" : "next")?.click();
      } else openFind(false);
      return Promise.resolve();
    }
    return origLazy.call(this, cmd, ...args);
  };

  // Ctrl+G / Ctrl+Shift+G are not Find Again in IE8. (F3 and Shift+F3 still are.)
  for (const id of ["key_findAgain", "key_findPrevious"]) {
    const k = document.getElementById(id);
    if (k) k.setAttribute("disabled", "true");
  }
  for (const id of ["menu_findAgain", "menu_findPrevious"]) {
    document.getElementById(id)?.removeAttribute("key");
  }

  window.addEventListener("unload", () => { try { dlg?.close(); } catch (e) {} }, { once: true });
})();
