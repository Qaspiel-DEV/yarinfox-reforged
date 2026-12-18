# Optional Upgrade: YouTube with the 2009 look

This folder is **not part of any release**. It is only in the repository, and the installer zip does not contain it.
Install the theme first (see the main README), then add this if you want YouTube to match the era.

It customises two Tampermonkey userscripts that bring back the old YouTube:

- **Project VORAPIS** (the "V3" YouTube front end). The customisation adds a **Late 2009 Flash player style** to its
  player settings (a new option next to the Flash 7 style, off by default).
- **StarTube** (extra layouts and options for V3, by lightbeam24). The customisation adds the same **Late 2009 embedded
  player style** for videos embedded on other sites, and makes StarTube run on `youtube-nocookie.com/embed`.

Upstream updates often, so a fixed copy would go out of date. Instead each customised script is a small **self-patching
userscript**: it downloads the newest upstream script (VORAPIS from its own site, StarTube from GitHub), applies the
customisation to it in your browser, stores the result in Tampermonkey and runs it. Nothing has to run on your computer
and nothing has to be installed besides Tampermonkey.

No copy of either script is stored here (see each `NOTICE.md`).

## What you need

- Tampermonkey in Nocturne. Nothing else (no Python, no server).

## Install

1. Open each script in Nocturne and click **Install** in Tampermonkey. Allow the cross-site requests Tampermonkey asks
   about (VORAPIS's site for the first script, GitHub for the second).
   - Project VORAPIS: `https://raw.githubusercontent.com/Qaspiel-DEV/yarinfox-reforged/main/optional-upgrade/Vorapis-self-patching.user.js`
     (or the copy on Codeberg: `https://codeberg.org/qaspiel/yarinfox-reforged/raw/branch/main/optional-upgrade/Vorapis-self-patching.user.js`)
   - StarTube: `https://raw.githubusercontent.com/Qaspiel-DEV/yarinfox-reforged/main/optional-upgrade/StarTube-self-patching.user.js`
     (or `https://codeberg.org/qaspiel/yarinfox-reforged/raw/branch/main/optional-upgrade/StarTube-self-patching.user.js`)
2. Disable or remove the original VORAPIS and StarTube scripts, so only the self-patching ones run. Running both
   copies of a script makes them conflict.
3. In the VORAPIS and StarTube settings, turn on the **2009 player style**.

The first load after installing shows the plain site for a moment while the scripts download and patch; later loads use
the stored copy. Every 12 hours each script checks upstream again, so an upstream update is picked up and patched by
itself: there is no update button to press. (The VORAPIS script also hides VORAPIS's red "version no longer supported"
banner, whose update link would replace the customised script.)

If you used the old Python updaters (an earlier version of this folder), run **`Remove-Upgrade.cmd`** once. It stops
them and removes their start-with-Windows shortcuts. Then remove the two old scripts in Tampermonkey (the ones that
were installed from `http://127.0.0.1:8764` and `http://127.0.0.1:8765`).

## When an update stops fitting

If upstream changes so much that a change no longer fits, the script keeps the last good patched copy and writes a line
to the browser console (open it with F12 and look for `[VORAPIS loader]` or `[StarTube loader]`), naming the change that
did not fit. With no stored copy yet, it runs the plain upstream script without the 2009 player style. The
customisation then has to be re-made against the new upstream version: `startube/startube.patch` is a plain unified
diff of the script body, and `vorapis/patches.json` holds the added blocks for VORAPIS. After changing either, run
`node loader/build-loaders.js` (Node.js) to rebuild the two scripts, then reinstall them.

StarTube runs in Tampermonkey's own sandbox. If the page's Trusted Types rules block that, it falls back to running in
the page, where the saved embed style is kept per site instead of being shared.

## Files

| File | What it is |
| --- | --- |
| `Vorapis-self-patching.user.js` | The self-patching Project VORAPIS script to install. |
| `StarTube-self-patching.user.js` | The self-patching StarTube script to install. |
| `loader/build-loaders.js` | Builds the two scripts above from the customisation files below. |
| `loader/engine.js` | The patch engine shared by both scripts. |
| `vorapis/patches.json` | The VORAPIS customisation: the added blocks (2009 player style and module). |
| `startube/startube.patch` | The StarTube customisation as a unified diff of the script body. |
| `Remove-Upgrade.cmd` | Only for people who used the old Python updaters: stops them and removes their startup shortcuts. |

Not affiliated with or endorsed by the authors of either script or by YouTube or Google.
