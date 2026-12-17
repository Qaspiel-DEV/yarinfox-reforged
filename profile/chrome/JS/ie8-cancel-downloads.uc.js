// ==UserScript==
// @name			IE8 Cancel Downloads
// @description 	Makes the "Cancel Downloads" button of the close/quit warning really cancel: stops each running download, deletes its partial file and drops it from the list, so it does not restart at the next launch
// @include			main
// ==/UserScript==

(function() {
  if (location != "chrome://browser/content/browser.xhtml") return;

  // The patch is installed from a system sandbox, so it keeps working after this window has closed.
  const proto = Object.getPrototypeOf(ChromeUtils.importESModule("resource://gre/modules/DownloadUIHelper.sys.mjs").DownloadUIHelper.getPrompter());
  if (proto._yfCancelPatched) return;

  const sb = Cu.Sandbox(Services.scriptSecurityManager.getSystemPrincipal(), { wantGlobalProperties: ["ChromeUtils"] });
  Cu.evalInSandbox(`
    this.install = function (proto, Services) {
      const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
      const original = proto.confirmCancelDownloads;
      async function cancelAll() {
        for (const kind of [Downloads.PUBLIC, Downloads.PRIVATE]) {
          const list = await Downloads.getList(kind);
          for (const d of await list.getAll()) {
            if (d.succeeded || d.stopped) continue;
            try { await d.cancel(); } catch (e) {}
            try { await d.removePartialData(); } catch (e) {}
            try { await list.remove(d); } catch (e) {}
          }
        }
      }
      proto.confirmCancelDownloads = function (count, type) {
        const abort = original.call(this, count, type);
        // false = the user chose "Cancel Downloads" (continue); true = "Don't Quit"
        if (!abort && count > 0 && type === this.ON_QUIT) {
          let done = false;
          cancelAll().catch(() => {}).finally(() => { done = true; });
          Services.tm.spinEventLoopUntil("ie8-cancel-downloads", () => done);
        }
        return abort;
      };
    };
  `, sb);
  sb.install(proto, Services);
  proto._yfCancelPatched = true;
  proto._yfCancelSandbox = sb; // keep the sandbox alive
})();
