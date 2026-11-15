// ==UserScript==
// @name			IE8 Downloads
// @description 	IE8 had no downloads panel or button: after Save, nothing pops up, and "View downloads" just opens the Downloads folder
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  async function openDownloadsFolder() {
    try {
      const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
      let dir = await Downloads.getPreferredDownloadsDirectory();
      let folder = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
      folder.initWithPath(dir);
      folder.launch();
    } catch (e) {
      console.error("ie8-downloads: could not open the Downloads folder", e);
    }
  }
  window.ie8OpenDownloadsFolder = openDownloadsFolder;

  function patch() {
    let ok = true;

    // Never pop the downloads panel (the thing that appears after Save).
    try {
      if (window.DownloadsPanel && !window.DownloadsPanel._ie8Patched) {
        window.DownloadsPanel.showPanel = function() {};
        window.DownloadsPanel._ie8Patched = true;
      }
    } catch (e) { ok = false; }

    // Ctrl+J and any other "Downloads" command go to the folder instead.
    try {
      if (window.BrowserCommands && !window.BrowserCommands._ie8Patched) {
        window.BrowserCommands.downloadsUI = openDownloadsFolder;
        window.BrowserCommands._ie8Patched = true;
      }
    } catch (e) { ok = false; }

    return ok && window.DownloadsPanel?._ie8Patched && window.BrowserCommands?._ie8Patched;
  }

  let tries = 0;
  let timer = setInterval(() => {
    if (patch() || ++tries > 100) clearInterval(timer);
  }, 100);
  window.addEventListener("unload", () => clearInterval(timer), { once: true });
})();
