// ==UserScript==
// @name			IE8 warm start
// @description 	Keeps the browser ready in the background, as IE11 does, so the next launch shows its window at once
// @include			main
// ==/UserScript==

// With the environment variable MOZ_APP_ALLOW_WINDOWLESS set (the installer sets it for the user), the browser process stays alive when its
// last window is closed, and launching it again opens a new window in that process (about 0.15 s instead of the full start-up).
// The start-up entry that Yarinfox Reforged adds to the Startup folder opens the browser on about:blank#yarinfox-warm; this script then
// closes that window as soon as start-up has finished, leaving the process ready and invisible.
(async () => {
  try {
    if (!Services.env.exists('MOZ_APP_ALLOW_WINDOWLESS')) return;
    // the launch argument: the address the browser was asked to open
    let arg = '';
    const first = window.arguments && window.arguments[0];
    if (typeof first === 'string') arg = first;
    else if (first) {
      try { arg = first.QueryInterface(Ci.nsIArray).queryElementAt(0, Ci.nsISupportsString).data; } catch (e) { /* no address */ }
    }
    if (!arg.includes('yarinfox-warm')) return;
    await window.delayedStartupPromise;
    let count = 0;
    for (const e = Services.wm.getEnumerator('navigator:browser'); e.hasMoreElements(); e.getNext()) count++;
    if (count > 1) return;
    try { await SessionStore.promiseAllWindowsRestored; } catch (e) { /* closing anyway */ }
    window.closeWindow(true);
    // Idle slimming: once the window is gone, make every process release its caches and trim its working set, so the hidden
    // browser sits at a fraction of its start-up memory (it grows back only as pages are opened).  This runs in a sandbox of
    // its own, because code belonging to the closed window stops running with it.
    const sb = Cu.Sandbox(Services.scriptSecurityManager.getSystemPrincipal(), { sandboxName: 'IE8WarmStart trim' });
    sb.Services = Services;
    sb.ChromeUtils = ChromeUtils;
    Cu.evalInSandbox(`(async () => {
      const { setTimeout } = ChromeUtils.importESModule('resource://gre/modules/Timer.sys.mjs');
      const wait = ms => new Promise(r => setTimeout(r, ms));
      await wait(3000);
      Services.obs.notifyObservers(null, 'memory-pressure', 'heap-minimize');
      await wait(4000);
      const { ctypes } = ChromeUtils.importESModule('resource://gre/modules/ctypes.sys.mjs');
      const k32 = ctypes.open('kernel32.dll');
      try {
        const OpenProcess = k32.declare('OpenProcess', ctypes.winapi_abi, ctypes.voidptr_t, ctypes.uint32_t, ctypes.int32_t, ctypes.uint32_t);
        const Empty = k32.declare('K32EmptyWorkingSet', ctypes.winapi_abi, ctypes.int32_t, ctypes.voidptr_t);
        const Close = k32.declare('CloseHandle', ctypes.winapi_abi, ctypes.int32_t, ctypes.voidptr_t);
        const info = await ChromeUtils.requestProcInfo();
        for (const pid of [info.pid, ...info.children.map(c => c.pid)]) {
          const h = OpenProcess(0x0100 | 0x0400, 0, pid);   // SET_QUOTA | QUERY_INFORMATION
          if (!h.isNull()) { Empty(h); Close(h); }
        }
      } finally { k32.close(); }
    })().catch(e => Cu.reportError(e));`, sb);
  } catch (e) {
    console.error('IE8WarmStart', e);
  }
})();
