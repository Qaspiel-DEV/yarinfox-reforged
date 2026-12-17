# Optional Upgrade: YouTube with the 2009 look

This folder is **not part of any release**. It is only in the repository, and the installer zip does not contain it.
Install the theme first (see the main README), then add this if you want YouTube to match the era.

It customises two Tampermonkey userscripts that bring back the old YouTube:

- **Project VORAPIS** (the "V3" YouTube front end). The customisation adds a **Late 2009 Flash player style** to its
  player settings (a new option next to the Flash 7 style, off by default).
- **StarTube** (extra layouts and options for V3, by lightbeam24). The customisation adds the same **Late 2009 embedded
  player style** for videos embedded on other sites, and makes StarTube run on `youtube-nocookie.com/embed`.

Each one has its own **updater**. Upstream updates often, so a fixed copy would go out of date. Instead the updater
downloads the newest upstream script on your computer, applies the customisation to it and hands the result to
Tampermonkey's update check. If upstream changes so much that a change no longer fits, the updater says which one and
keeps serving the last good build.

No copy of either script is stored here (see each `NOTICE.md`).

## Recommended: the self-patching userscripts (no Python, no server)

Two ready-made Tampermonkey scripts do the same job inside the browser, so nothing has to run on your computer:

- **`Vorapis-self-patching.user.js`**
- **`StarTube-self-patching.user.js`**

Each one downloads the newest upstream script (VORAPIS from its own site, StarTube from GitHub), applies the 2009
player customisation to it in the browser, stores the result in Tampermonkey and runs it. Every 12 hours it checks
upstream again, so an upstream update is picked up and patched by itself. There is no update button to press and no
server to keep running.

1. Open each file in Nocturne and click **Install** in Tampermonkey. Allow the two cross-site requests Tampermonkey
   asks about (VORAPIS's site, and GitHub for StarTube).
2. Disable or remove the original VORAPIS and StarTube scripts, so only the self-patching ones run.
3. Turn on the **2009 player style** in the VORAPIS and StarTube settings.

The first load after installing shows the plain site for a moment while the scripts download and patch; later loads
use the stored copy. If a change no longer fits a new upstream version, the script keeps the last good patched copy and
says so in the browser console (lines starting with `[VORAPIS loader]` or `[StarTube loader]`); with no stored copy it
runs the plain upstream script. The VORAPIS script also hides VORAPIS's red "version no longer supported" banner,
whose update link would replace the customised script.

StarTube runs in Tampermonkey's own sandbox. If the page's Trusted Types rules block that, it falls back to running in
the page, where the saved embed style is kept per site instead of being shared.

The scripts are generated: `loader/build-loaders.js` builds them from the same customisation files the updaters below
use (`vorapis/patches.json`, `startube/startube.patch`). Run `node loader/build-loaders.js` after changing either.
They contain only the customisation, never a copy of the upstream scripts (see each `NOTICE.md`).

## Alternative: the local updaters

The older method below still works if you prefer it: a small Python updater per script, answering Tampermonkey's update
check on your own computer.

## What you need

- Tampermonkey in Nocturne.
- Python 3 (any recent version; nothing to install with pip).
- Windows, with the files from this folder copied anywhere you like (they do not need the theme's install folder).

## Install

1. Double-click **`Install-Upgrade.cmd`**. In one go it:
   - starts both updaters (hidden; they only answer requests from your own computer) and makes them start with
     Windows,
   - waits until each has built its customised script from the newest upstream version,
   - opens both scripts in Nocturne (`http://127.0.0.1:8764/vorapis.user.js` and
     `http://127.0.0.1:8765/startube.user.js`), so Tampermonkey offers to install each one.
2. Click **Install** in each Tampermonkey tab, and remove the original copies of the two scripts so only the customised
   ones run.
3. In the VORAPIS and StarTube settings, turn on the **2009 player style**. From then on, Tampermonkey's normal update
   check asks the updater, which builds the newest upstream version with the 2009 player style in it.

`Remove-Upgrade.cmd` stops both updaters and removes their start-with-Windows shortcuts (the scripts in Tampermonkey stay
until you remove them there).

To build a script once without running a server:

```
python vorapis\vorapis_patch.py build vorapis-2009.user.js
python startube\startube_patch.py build startube-2009.user.js
```

## Failsafes

- The installer checks that Python 3.8 or newer is present, that the folder is complete, and that nothing else is using
  the two ports. It stops with a plain message instead of half-installing, and it does nothing outside this folder
  except the two start-with-Windows shortcuts.
- Each updater checks its result before serving it: the 2009 player customisation must be inside, the header must be
  intact and the size must be sane. A build that fails any check is thrown away and the last good build keeps being
  served. A build is written to a temporary file first, so a half-written script is never served.
- The updaters listen on `127.0.0.1` only.
- The release builder refuses to produce a zip that contains this folder.

## When an update stops fitting

The updater writes a line to `server.log` next to it ("BUILD FAILED: ..." with the name of the change that did not
fit) and keeps serving the last build that worked. The customisation then has to be re-made against the new upstream
version: `startube.patch` is a plain unified diff of the script body, and `patches.json` holds the added blocks for
VORAPIS.

## Files

| File | What it is |
| --- | --- |
| `Install-Upgrade.cmd` | One click: starts both updaters, adds them to startup, opens both scripts in Nocturne. |
| `Remove-Upgrade.cmd` | Stops both updaters and removes their startup shortcuts. |
| `vorapis/vorapis_patch.py` | Fetches upstream VORAPIS and applies the 2009 player customisation. |
| `vorapis/vorapis_server.py` | Local update service for Tampermonkey (port 8764). |
| `vorapis/patches.json` | The added blocks (2009 player style and module). |
| `startube/startube_patch.py` | Fetches upstream StarTube and applies `startube.patch`; rewrites the header. |
| `startube/startube_server.py` | Local update service for Tampermonkey (port 8765). |
| `startube/startube.patch` | The customisation as a unified diff of the script body. |

Not affiliated with or endorsed by the authors of either script or by YouTube or Google.
