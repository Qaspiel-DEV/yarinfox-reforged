# Releasing

Releases are hosted on Codeberg (https://codeberg.org/qaspiel/yarinfox-reforged), which the browser's update check reads. GitHub (https://github.com/Qaspiel-DEV/yarinfox-reforged) is a mirror: after a Codeberg release, push `main` and the tag to `origin` and create the same release there with the same description and zip. The v1.0.0 tag on GitHub predates the Codeberg one and is left as it is; never force-push it.

1. Add a section for the new version at the top of `CHANGELOG.md`. Use `+` for added, `-` for removed, `*` for changed.
   Also set the version in `profile/chrome/yarinfox-version.txt` to the new version (no `v`): the update check in the browser compares it with the latest Codeberg release, and the release must carry the installer zip and its SHA-256 in the description.
2. Commit, tag `vX.Y.Z` and push `main` and the tag to the `codeberg` remote.
3. Create the Codeberg release. Start its description with `Changes:` and that version's changelog section, then the SHA-256 of the files.
4. Attach `yarinfox-reforged-installer-nocturne-3.6.0.zip` (the repository plus `release/yarinfox-reforged-binaries-nocturne-3.6.0.zip`).
5. Binaries: only the newest binaries zip is kept on Codeberg (currently on v1.0.10). Attach it to a release only when the binaries change, then delete the older one and point `$ReleaseUrl` in `powershell/Install-YarinfoxReforged.ps1` at the new release. Releases that do not change the binaries do not carry one.
6. Every release must have a changelog in its description.
7. Only after the Codeberg release is complete, mirror it on GitHub: push `main` and the tag to `origin`, then create the same release there with the same description and installer zip (`gh release create vX.Y.Z --verify-tag`). Codeberg first, GitHub second, always: installs older than v1.0.17 only look at Codeberg. Add GitHub releases one at a time, not in bulk.
8. Codeberg's release storage is capped at 1.5 GB, so Codeberg keeps only the newest installer zip (plus the binaries zip on v1.0.10 and the v1.0.0 zip, which GitHub does not have identically). After publishing on both sites, delete the previous release's installer zip from Codeberg (the tag and release notes stay); every older zip stays on GitHub.
