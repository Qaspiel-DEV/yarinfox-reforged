// ==UserScript==
// @name			Native Permission Dropdowns
// @description 	Site permissions panel: native Windows dropdowns, and a dropdown in place of the "Blocked x" / "Allowed x" buttons
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  // ---- 1. Every dropdown in the panel gets the native Windows look ----
  // Firefox's XUL menulist always opens a Firefox-styled menu, so it can't look
  // native. Swap each one for a real HTML <select>, which Windows draws as a
  // genuine combo box (the same control web pages get), and relay changes back
  // to the hidden menulist so Firefox's own code keeps working.
  const XHTML = "http://www.w3.org/1999/xhtml";

  function swapForSelect(list) {
    if (list.hasAttribute("data-native-select")) return;
    list.setAttribute("data-native-select", "true");

    let select = document.createElementNS(XHTML, "select");
    select.classList.add("permission-native-select");
    for (let item of list.querySelectorAll("menuitem")) {
      let opt = document.createElementNS(XHTML, "option");
      opt.value = item.getAttribute("value");
      opt.textContent = item.getAttribute("label");
      select.appendChild(opt);
    }
    select.value = list.value;
    select.addEventListener("change", () => {
      list.value = select.value;
      list.dispatchEvent(new CustomEvent("command", { bubbles: true }));
    });
    list.hidden = true;
    list.after(select);
  }

  function nativeify(root) {
    if (!root || !root.querySelectorAll) return;
    let lists = root.matches?.("menulist") ? [root] : [];
    lists.push(...root.querySelectorAll("menulist"));
    for (let list of lists) {
      if (!list.closest("#permission-popup")) continue;
      try { swapForSelect(list); } catch (e) { console.error("native-permission-dropdown:", e); }
    }
  }

  // The panel rebuilds its items each time it opens, so watch for new ones.
  const observer = new MutationObserver(mutations => {
    for (let m of mutations) {
      for (let node of m.addedNodes) {
        if (node.nodeType === 1) nativeify(node);
      }
    }
  });

  function startObserver() {
    let panel = document.getElementById("permission-popup");
    if (!panel) return false;
    observer.observe(panel, { childList: true, subtree: true });
    nativeify(panel);
    return true;
  }

  // ---- 2. Replace the "state + x" button with a dropdown, as IE8 would ----
  const KEEP_ORIGINAL_BUTTON = ["geo", "xr"]; // these also stop live sharing

  function stateLabel(id, state) {
    try {
      let l = SitePermissions.getMultichoiceStateLabel(id, state);
      if (l) return l;
    } catch (e) {}
    switch (state) {
      case SitePermissions.ALLOW: return "Allow";
      case SitePermissions.BLOCK: return "Block";
      case SitePermissions.PROMPT: return "Always Ask";
      default: return "Default";
    }
  }

  function buildDropdown(permission, idNoSuffix, originalButton, currentLabelText) {
    const REMOVE = "remove";
    let menulist = document.createXULElement("menulist");
    let menupopup = document.createXULElement("menupopup");
    menulist.classList.add("permission-dropdown");
    menulist.setAttribute("native", "true");
    menulist.setAttribute("sizetopopup", "none");

    let states = [];
    try { states = Array.from(SitePermissions.getAvailableStates(idNoSuffix)); } catch (e) {}
    let current = permission.state;
    let defaultState;
    try { defaultState = SitePermissions.getDefault(idNoSuffix); } catch (e) {}

    let added = new Set();
    function addItem(value, label) {
      if (added.has(String(value))) return;
      added.add(String(value));
      let item = document.createXULElement("menuitem");
      item.setAttribute("value", String(value));
      item.setAttribute("label", label);
      menupopup.appendChild(item);
    }

    // The current state first, labelled as it is today ("Blocked", "Allowed"...).
    addItem(current, currentLabelText || stateLabel(idNoSuffix, current));
    for (let s of states) {
      if (s === current) continue;
      // The default state is stored as "unknown" (0), which means "remove".
      addItem(s === defaultState ? REMOVE : s, stateLabel(idNoSuffix, s));
    }
    if (!added.has(REMOVE)) addItem(REMOVE, "Remove");

    menulist.appendChild(menupopup);
    menulist.value = String(current);

    menulist.addEventListener("command", () => {
      let value = menulist.selectedItem?.value;
      if (value === String(current)) return;
      if (value === REMOVE) {
        // Reuse Firefox's own removal handler (also removes the row).
        originalButton.dispatchEvent(new CustomEvent("command"));
        return;
      }
      SitePermissions.setForPrincipal(
        gBrowser.contentPrincipal,
        permission.id,
        Number(value)
      );
      current = Number(value);
      let reload = document.getElementById("permission-popup-permission-reload-hint");
      if (reload) reload.hidden = false;
    });
    return menulist;
  }

  function patchPanel() {
    let panel = window.gPermissionPanel;
    if (!panel || panel._nativeDropdownPatched) return !!panel?._nativeDropdownPatched;
    let original = panel._createPermissionClearButton;
    if (typeof original !== "function") return true;

    panel._createPermissionClearButton = function(options) {
      let originalButton = original.call(this, options);
      let id = options.idNoSuffix || options.permission?.id;
      if (KEEP_ORIGINAL_BUTTON.includes(id)) return originalButton;

      // The caller appends its state label to the returned element, then adds
      // the element to the row. Return a wrapper that swallows that label and
      // turns it into the dropdown's current entry.
      let wrapper = document.createXULElement("hbox");
      wrapper.classList.add("permission-dropdown-wrapper");
      let dropdown = null;
      wrapper.appendChild = function(child) {
        if (child.classList?.contains("permission-popup-permission-state-label")) {
          if (!dropdown) {
            try {
              dropdown = buildDropdown(options.permission, id, originalButton, child.textContent);
              Node.prototype.appendChild.call(wrapper, dropdown);
            } catch (e) {
              Node.prototype.appendChild.call(wrapper, originalButton);
              Node.prototype.appendChild.call(wrapper, child);
            }
          }
          return child;
        }
        return Node.prototype.appendChild.call(wrapper, child);
      };
      // No label was supplied: still provide the dropdown.
      Promise.resolve().then(() => {
        if (!dropdown && !wrapper.firstChild) {
          try {
            dropdown = buildDropdown(options.permission, id, originalButton, null);
            Node.prototype.appendChild.call(wrapper, dropdown);
          } catch (e) {
            Node.prototype.appendChild.call(wrapper, originalButton);
          }
        }
      });
      return wrapper;
    };
    panel._nativeDropdownPatched = true;
    return true;
  }

  let tries = 0;
  let timer = setInterval(() => {
    let a = document.getElementById("permission-popup") ? (observer.takeRecords(), startObserverOnce()) : false;
    let b = patchPanel();
    if ((a && b) || ++tries > 100) clearInterval(timer);
  }, 100);

  let observing = false;
  function startObserverOnce() {
    if (!observing) observing = startObserver();
    return observing;
  }

  window.addEventListener("unload", () => { observer.disconnect(); clearInterval(timer); }, { once: true });
})();
