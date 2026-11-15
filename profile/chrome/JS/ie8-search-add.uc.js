// ==UserScript==
// @name			IE11 Search "Add" button
// @description 	The gear ("Change search settings") button in the address bar / search box dropdowns becomes IE11's "Add" button, which opens the Search Providers page of the Manage Add-ons window
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  const SELECTOR = ".search-setting-button";

  function convert(button) {
    if (button.hasAttribute("data-ie8-add")) return;
    button.setAttribute("data-ie8-add", "true");
    // Stop Fluent putting "Change search settings" back.
    button.removeAttribute("data-l10n-id");
    button.setAttribute("label", "Add");
    button.setAttribute("tooltiptext", "Add search providers");
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.matches?.(SELECTOR)) convert(root);
    root.querySelectorAll(SELECTOR).forEach(convert);
  }

  const observer = new MutationObserver(mutations => {
    for (let m of mutations) {
      for (let node of m.addedNodes) if (node.nodeType === 1) scan(node);
      // Fluent re-applies its id/tooltip when the dropdown is shown.
      if (m.type === "attributes" && m.target.matches?.(SELECTOR)) {
        let t = m.target;
        if (t.hasAttribute("data-l10n-id")) { t.removeAttribute("data-l10n-id"); }
        if (t.getAttribute("label") !== "Add") t.setAttribute("label", "Add");
        if (t.getAttribute("tooltiptext") !== "Add search providers") t.setAttribute("tooltiptext", "Add search providers");
      }
    }
  });
  observer.observe(document.documentElement, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ["data-l10n-id", "label", "tooltiptext"],
  });
  scan(document.documentElement);


  // The one-offs container swallows mousedown, so :active never applies. Track the pressed look ourselves.
  function pressed(on) {
    document.querySelectorAll(SELECTOR + "[data-pressed]").forEach(b => b.removeAttribute("data-pressed"));
    return on;
  }
  window.addEventListener("mousedown", ev => {
    let b = ev.target?.closest?.(SELECTOR);
    if (b && ev.button === 0) { pressed(); b.setAttribute("data-pressed", "true"); }
  }, true);
  window.addEventListener("mouseup", () => pressed(), true);
  window.addEventListener("blur", () => pressed(), true);
  // Pressing it (mouse or keyboard) opens Manage Add-ons on the Search Providers page.
  function onCommand(event) {
    let target = event.target;
    if (!target?.matches?.(SELECTOR)) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    try { window.gURLBar?.view?.close(); } catch (e) {}
    try { document.getElementById("PopupSearchAutoComplete")?.hidePopup(); } catch (e) {}
    if (window.ie8ManageAddons) window.ie8ManageAddons("search");
  }
  window.addEventListener("command", onCommand, true);

  window.addEventListener("unload", () => {
    observer.disconnect();
    window.removeEventListener("command", onCommand, true);
  }, { once: true });
})();
