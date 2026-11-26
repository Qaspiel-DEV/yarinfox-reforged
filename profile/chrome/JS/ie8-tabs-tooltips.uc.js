// ==UserScript==
// @name			IE8 Quick Tabs / Tab List tooltips
// @description 	The Tip Tab button on the tab row says "Quick Tabs (Ctrl+Q)" and the drop-down arrow says "Tab List", as in IE8 (checked against the IE8 shell).
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  const TEXTS = {
    "tiptab_william_wong-BAP": "Quick Tabs (Ctrl+Q)",
    "tiptab_william_wong-browser-action": "Quick Tabs (Ctrl+Q)",
    "alltabs-button": "Tab List",
  };

  function fix(el) {
    if (!el) return;
    const want = TEXTS[el.id];
    if (!want) return;
    // Fluent / the extension would put its own name back from data-l10n-id or the label, so take that off first.
    if (el.hasAttribute("data-l10n-id")) el.removeAttribute("data-l10n-id");
    if (el.getAttribute("tooltiptext") !== want) el.setAttribute("tooltiptext", want);
    if (el.getAttribute("aria-label") !== want) el.setAttribute("aria-label", want);
  }

  function scan() {
    for (const id of Object.keys(TEXTS)) fix(document.getElementById(id));
  }

  const observer = new MutationObserver(mutations => {
    for (const m of mutations) {
      if (m.type === "attributes" && TEXTS[m.target.id]) fix(m.target);
      else if (m.type === "childList") scan();
    }
  });
  observer.observe(document.documentElement, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ["tooltiptext", "data-l10n-id", "aria-label", "label"],
  });
  scan();

  window.addEventListener("unload", () => observer.disconnect(), { once: true });
})();
