// ==UserScript==
// @name			IE8 Home button tooltip
// @description 	IE8's Home button says "Home (Alt+M)" (Firefox says "<name> Home Page"), and Alt+M goes home as in IE8.
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  const TEXT = "Home (Alt+M)";
  const IDS = ["home-button", "cBHomeButton"];

  function fix(el) {
    if (!el) return;
    // Fluent would put "<name> Home Page" back from data-l10n-id, so take it off first.
    if (el.hasAttribute("data-l10n-id")) el.removeAttribute("data-l10n-id");
    if (el.getAttribute("tooltiptext") !== TEXT) el.setAttribute("tooltiptext", TEXT);
    if (el.getAttribute("aria-label") !== TEXT) el.setAttribute("aria-label", TEXT);
  }

  function scan() {
    for (const id of IDS) fix(document.getElementById(id));
  }

  const observer = new MutationObserver(mutations => {
    for (const m of mutations) {
      if (m.type === "attributes" && IDS.includes(m.target.id)) fix(m.target);
      else if (m.type === "childList") scan();
    }
  });
  observer.observe(document.documentElement, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ["tooltiptext", "data-l10n-id", "aria-label"],
  });
  scan();

  // Alt+M = Home, as in IE8
  function onKey(ev) {
    if (!ev.altKey || ev.ctrlKey || ev.shiftKey || ev.metaKey) return;
    if ((ev.key || "").toLowerCase() !== "m") return;
    ev.preventDefault();
    ev.stopPropagation();
    try { BrowserCommands.home(ev); } catch (e) { try { BrowserHome(ev); } catch (e2) {} }
  }
  window.addEventListener("keydown", onKey, true);

  window.addEventListener("unload", () => {
    observer.disconnect();
    window.removeEventListener("keydown", onKey, true);
  }, { once: true });
})();
