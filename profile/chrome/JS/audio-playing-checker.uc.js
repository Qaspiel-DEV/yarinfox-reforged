(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  const STATUS_ICON_SELECTOR = "#addonbar .separator-4";
  let currentPlayingTabs = []; // Tabs that are producing audio (muted or not)

  function isTabPlaying(tab) {
    // A muted tab stays listed so the icon can still be clicked to unmute it.
    return !!(tab && (tab.soundPlaying || tab.hasAttribute?.("soundplaying") || tab.hasAttribute?.("muted")));
  }

  function isTabMuted(tab) {
    return !!(tab && tab.hasAttribute?.("muted"));
  }

  function updateMediaStatus() {
    try {
      let win = document.getElementById("main-window");
      if (!win) return;

      let targets = document.querySelectorAll(STATUS_ICON_SELECTOR);
      let tabs = (window.gBrowser && window.gBrowser.tabs) ? Array.from(window.gBrowser.tabs) : [];

      currentPlayingTabs = tabs.filter(isTabPlaying);

      if (currentPlayingTabs.length > 0) {
        win.setAttribute("data-media-playing", "true");

        let allMuted = currentPlayingTabs.every(isTabMuted);
        let many = currentPlayingTabs.length > 1;
        let msg;
        if (allMuted) {
          msg = many ? "Audio from multiple tabs is muted. Click here to unmute." : "This tab's audio is muted. Click here to unmute.";
        } else {
          msg = many ? "Multiple tabs are playing audio. Click here to mute them." : "This tab is playing audio. Click here to mute it.";
        }

        targets.forEach(el => {
          el.setAttribute("data-audio-state", allMuted ? "muted" : "playing");
          el.setAttribute("title", msg);
          el.setAttribute("tooltiptext", msg);
          el.oncontextmenu = (e) => { e.preventDefault(); return false; };

          if (!el.hasAttribute("data-click-bound")) {
            el.setAttribute("data-click-bound", "true");
            el.addEventListener("click", handleIconClick);
          }
        });
      } else {
        win.removeAttribute("data-media-playing");

        targets.forEach(el => {
          el.removeAttribute("data-audio-state");
          el.removeAttribute("title");
          el.removeAttribute("tooltiptext");
          el.oncontextmenu = null;
          el.removeAttribute("data-click-bound");
          el.removeEventListener("click", handleIconClick);
        });
      }
    } catch (e) {}
  }

  function handleIconClick(e) {
    if (e.button !== 0 || !currentPlayingTabs.length) return; // Only primary left-click

    try {
      e.preventDefault();
      e.stopPropagation();

      // If every audible tab is already muted, unmute them; otherwise mute them all.
      let wantMuted = !currentPlayingTabs.every(isTabMuted);
      for (let tab of currentPlayingTabs) {
        if (isTabMuted(tab) !== wantMuted) tab.toggleMuteAudio();
      }
      updateMediaStatus();
    } catch (err) {}
  }

  let updateInterval = null;

  function init() {
    window.gBrowser.tabContainer.addEventListener("TabSelect", updateMediaStatus);
    window.gBrowser.tabContainer.addEventListener("TabClose", updateMediaStatus);
    window.gBrowser.tabContainer.addEventListener("TabAttrModified", updateMediaStatus);
    updateInterval = setInterval(updateMediaStatus, 400);
    updateMediaStatus();
  }

  let mountAttempts = 0;
  let checkInterval = setInterval(() => {
    mountAttempts++;
    if (document.querySelector(STATUS_ICON_SELECTOR) || mountAttempts > 40) {
      clearInterval(checkInterval);
      init();
    }
  }, 50);

  window.addEventListener("unload", () => {
    clearInterval(checkInterval);
    clearInterval(updateInterval);
    try {
      window.gBrowser.tabContainer.removeEventListener("TabSelect", updateMediaStatus);
      window.gBrowser.tabContainer.removeEventListener("TabClose", updateMediaStatus);
      window.gBrowser.tabContainer.removeEventListener("TabAttrModified", updateMediaStatus);

      let targets = document.querySelectorAll(STATUS_ICON_SELECTOR);
      targets.forEach(el => el.removeEventListener("click", handleIconClick));
    } catch (e) {}
  }, { once: true });
})();
