# StarTube 2009-player patcher: turns the newest upstream StarTube userscript (by lightbeam24, MIT) into the
# customised version with the "Late 2009 embedded player" style. The customisation lives in startube.patch (a plain
# unified diff of the script body); the header is rewritten here. Nothing from upstream is stored in this repository.
import re, sys, os, urllib.request

UPSTREAM = "https://github.com/lightbeam24/StarTube/raw/refs/heads/main/StarTube.user.js"
HERE = os.path.dirname(os.path.abspath(__file__))
PATCH = os.path.join(HERE, "startube.patch")
END = "// ==/UserScript=="
EMBED_MATCH = "// @match        *://*.youtube-nocookie.com/embed/*"

def parse(patch_text):
    hunks, cur = [], None
    for line in patch_text.replace("\r\n", "\n").split("\n"):
        m = re.match(r"@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@", line)
        if m:
            cur = {"at": int(m.group(1)) - 1, "old": [], "new": []}; hunks.append(cur); continue
        if cur is None or line.startswith("\\"): continue
        if line.startswith(" "):   cur["old"].append(line[1:]); cur["new"].append(line[1:])
        elif line.startswith("-"): cur["old"].append(line[1:])
        elif line.startswith("+"): cur["new"].append(line[1:])
    return hunks

def find(lines, block, near):
    n, hits = len(block), []
    if n == 0: return []
    first = block[0]
    for i in range(len(lines) - n + 1):
        if lines[i] == first and lines[i:i + n] == block: hits.append(i)
    hits.sort(key=lambda i: abs(i - near))
    return hits

def apply(body, hunks):
    lines = body.replace("\r\n", "\n").split("\n")
    shift = 0
    for k, h in enumerate(hunks, 1):
        old, new = h["old"], h["new"]
        # Prefer the full block; if neighbours changed upstream, trim up to 3 context lines from each side.
        done = False
        for trim in range(0, 4):
            lead = 0
            while lead < len(old) and lead < len(new) and old[lead] == new[lead] and lead < trim: lead += 1
            trail = 0
            while trail < len(old) - lead and trail < len(new) - lead and old[-1 - trail] == new[-1 - trail] and trail < trim: trail += 1
            o = old[lead:len(old) - trail]; nw = new[lead:len(new) - trail]
            hits = find(lines, o, h["at"] + shift + lead)
            if hits and (len(hits) == 1 or trim == 0 or abs(hits[0] - (h["at"] + shift + lead)) < abs(hits[1] - (h["at"] + shift + lead))):
                i = hits[0]
                lines[i:i + len(o)] = nw
                shift += len(nw) - len(o)
                done = True
                break
        if not done:
            raise ValueError("hunk %d of %d does not fit the new upstream script (starts near line %d)" % (k, len(hunks), h["at"] + 1))
    return "\n".join(lines)

def build(upstream_text, patch_text, service_url=None):
    t = upstream_text.replace("\r\n", "\n")
    i = t.index(END)
    head, body = t[:i], t[i + len(END):]
    new_body = apply(body, parse(patch_text))
    ver = re.search(r"@version\s+(\S+)", head).group(1)
    head = re.sub(r"(// @version\s+)(\S+)", lambda m: m.group(1) + "99." + m.group(2), head, count=1)   # 99. keeps it above upstream's own version
    head = re.sub(r"// @(?:downloadURL|updateURL)\s+.*\n", "", head)
    if "youtube-nocookie.com/embed" not in head:
        head = re.sub(r"(// @match\s+\*://\*\.youtube\.com/\*\n)", r"\1" + EMBED_MATCH + "\n", head, count=1)
    if service_url:   # point Tampermonkey's update check at the local patching service
        head += "// @downloadURL  %s\n// @updateURL    %s\n" % (service_url, service_url)
    out = head + END + new_body
    # failsafes: never hand out a build that lost the customisation or that is smaller than upstream
    if "st-embed-2009" not in out:
        raise ValueError("the 2009 player customisation is missing from the result")
    if len(out) < len(t):
        raise ValueError("the result is smaller than the upstream script")
    if not out.lstrip().startswith("// ==UserScript=="):
        raise ValueError("the result has no userscript header")
    return out, ver

def fetch_upstream():
    req = urllib.request.Request(UPSTREAM, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "surrogateescape")

if __name__ == "__main__":
    # usage: startube_patch.py build <out.user.js> [service_url] [upstream-file]
    patch = open(PATCH, encoding="utf-8", errors="surrogateescape").read()
    up = open(sys.argv[4], encoding="utf-8", errors="surrogateescape").read() if len(sys.argv) > 4 else fetch_upstream()
    out, ver = build(up, patch, sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] != "-" else None)
    open(sys.argv[2], "w", encoding="utf-8", errors="surrogateescape", newline="").write(out)
    print("upstream version", ver, "-> patched", "99." + ver, "bytes", len(out))
