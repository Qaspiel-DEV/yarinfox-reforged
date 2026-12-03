# Vorapis 2009-player patcher: turns the newest upstream Project VORAPIS userscript into Qaspiel's patched version.
# Patches (taken from his customised 0.9.7.46 script): four small edits, one 871-line block and one 2453-line block.
import re, sys, json, os, urllib.request

UPSTREAM = "https://vorapis.pages.dev/auto_redirect_js_revision"
HERE = os.path.dirname(os.path.abspath(__file__))
PATCHES = os.path.join(HERE, "patches.json")   # {"block_mid": "...", "block_end": "..."}  (normalised text)
FLAG = "FLASH2009_PLAYER_STYLE"

def norm(s):   return re.sub(r'([;{},])', r'\1\n', s)
def unnorm(s): return re.sub(r'([;{},])\n', r'\1', s)

def split_header(s):
    i = s.index('// ==/UserScript==') + len('// ==/UserScript==')
    return s[:i], s[i:]

def apply(body, patches):
    """body: the upstream script body. Returns the patched body or raises ValueError naming the patch that did not fit."""
    lines = norm(body).split('\n')
    def find(pred, what, want=1):
        hits = [i for i, l in enumerate(lines) if pred(l)]
        if len(hits) != want:
            raise ValueError(f"patch anchor '{what}': found {len(hits)} place(s), expected {want}")
        return hits
    # 1, 2: the two conditions that look for the Flash 7 player style also accept the 2009 style
    for i in find(lambda l: l == 'if(n&&tn("FLASH7_PLAYER_STYLE"))try{', 'quality attribute'):
        lines[i] = f'if(n&&(tn("FLASH7_PLAYER_STYLE")||tn("{FLAG}")))try{{'
    for i in find(lambda l: l == 'if(tn("FLASH7_PLAYER_STYLE"))try{', 'flash7 condition'):
        lines[i] = f'if((tn("FLASH7_PLAYER_STYLE")||tn("{FLAG}")))try{{'
    # 3, 4: the new setting (default off) and its entry in the saved-settings list
    i = find(lambda l: l == 'FLASH7_PLAYER_STYLE:!1,', 'setting default')[0];  lines.insert(i + 1, f'{FLAG}:!1,')
    i = find(lambda l: l == '"FLASH7_PLAYER_STYLE",', 'setting list')[0];     lines.insert(i + 1, f'"{FLAG}",')
    # 5: the 2009 stylesheet + markup block goes right after the Flash 7 player stylesheet statement
    i = find(lambda l: l.startswith('tn("FLASH7_PLAYER_STYLE")?\'<link class="www-flash7player v3"'), 'flash7 stylesheet')[0]
    if lines[i + 1] != '">\':""),':
        raise ValueError("patch anchor 'flash7 stylesheet end' not where expected")
    lines[i + 2:i + 2] = patches["block_mid"].split('\n')
    # 6: the late-2009 player module is appended
    return unnorm('\n'.join(lines).rstrip('\n')) + '\n' + unnorm(patches["block_end"])

def build(upstream_text, patches, service_url=None):
    head, body = split_header(upstream_text)
    new_body = apply(body, patches)
    if service_url:   # point Tampermonkey's update check at the patching service
        head = re.sub(r'(// @(?:downloadURL|updateURL)\s+).*', r'\1' + service_url, head)
        if '@updateURL' not in head:
            head = head.replace('// ==/UserScript==', f'// @downloadURL  {service_url}\n// @updateURL    {service_url}\n// ==/UserScript==')
    out = head + new_body
    # failsafes: never hand out a build that lost the customisation or that is far smaller than upstream
    if FLAG not in out or out.count(FLAG) < 4:
        raise ValueError("the 2009 player customisation is missing from the result")
    if len(out) < 0.8 * len(upstream_text):
        raise ValueError("the result is much smaller than the upstream script")
    if not out.lstrip().startswith('// ==UserScript=='):
        raise ValueError("the result has no userscript header")
    return out

def fetch_upstream():
    req = urllib.request.Request(UPSTREAM, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "surrogateescape")

if __name__ == "__main__":
    # usage: vorapis_patch.py build <out.user.js> [service_url]
    patches = json.load(open(PATCHES, encoding="utf-8"))
    up = fetch_upstream()
    out = build(up, patches, sys.argv[3] if len(sys.argv) > 3 else None)
    open(sys.argv[2], "w", encoding="utf-8", errors="surrogateescape", newline="").write(out)
    print("version", re.search(r'@version\s+(\S+)', out).group(1), "bytes", len(out))
