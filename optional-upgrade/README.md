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

## What you need

- Tampermonkey in Nocturne.
- Python 3 (any recent version; nothing to install with pip).
- Windows, with the files from this folder copied anywhere you like (they do not need the theme's install folder).

## Install

1. Install the original **Project VORAPIS** and **StarTube** userscripts the normal way if you have not already (the
   updater replaces them with the customised builds on the next update check).
2. Start the two updaters and leave them running while you use YouTube (or start them with Windows):

   ```
   python vorapis\vorapis_server.py      (listens on 127.0.0.1:8764)
   python startube\startube_server.py    (listens on 127.0.0.1:8765)
   ```

   They only answer requests from your own computer.
3. Install the customised scripts once from the updaters, in Nocturne's address bar:

   - `http://127.0.0.1:8764/vorapis.user.js`
   - `http://127.0.0.1:8765/startube.user.js`

   Tampermonkey offers to install each one. Remove the original copies so only the customised ones run.
4. In the VORAPIS and StarTube settings, turn on the **2009 player style**. From then on, Tampermonkey's normal update
   check asks the updater, which builds the newest upstream version with the 2009 player style in it.

To build a script once without running a server:

```
python vorapis\vorapis_patch.py build vorapis-2009.user.js
python startube\startube_patch.py build startube-2009.user.js
```

## When an update stops fitting

The updater writes a line to `server.log` next to it ("BUILD FAILED: ..." with the name of the change that did not
fit) and keeps serving the last build that worked. The customisation then has to be re-made against the new upstream
version: `startube.patch` is a plain unified diff of the script body, and `patches.json` holds the added blocks for
VORAPIS.

## Files

| File | What it is |
| --- | --- |
| `vorapis/vorapis_patch.py` | Fetches upstream VORAPIS and applies the 2009 player customisation. |
| `vorapis/vorapis_server.py` | Local update service for Tampermonkey (port 8764). |
| `vorapis/patches.json` | The added blocks (2009 player style and module). |
| `startube/startube_patch.py` | Fetches upstream StarTube and applies `startube.patch`; rewrites the header. |
| `startube/startube_server.py` | Local update service for Tampermonkey (port 8765). |
| `startube/startube.patch` | The customisation as a unified diff of the script body. |

Not affiliated with or endorsed by the authors of either script or by YouTube or Google.
