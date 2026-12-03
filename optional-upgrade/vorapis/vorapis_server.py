# Local update service for Qaspiel's patched Project VORAPIS. Tampermonkey's update check asks this server;
# it fetches the newest upstream userscript, applies the 2009-player patches (vorapis_patch.py) and returns the result.
import http.server, socketserver, time, os, re, json, threading
import vorapis_patch as V

PORT = 8764
URL = f"http://127.0.0.1:{PORT}/vorapis.user.js"
HERE = os.path.dirname(os.path.abspath(__file__))
GOOD = os.path.join(HERE, "vorapis-patched.user.js")      # last build that applied cleanly
LOG = os.path.join(HERE, "server.log")
TTL = 20 * 60
state = {"t": 0, "text": None}
lock = threading.Lock()

def log(msg):
    with open(LOG, "a", encoding="utf-8") as f: f.write(time.strftime("%F %T ") + msg + "\n")

def current():
    with lock:
        if state["text"] and time.time() - state["t"] < TTL: return state["text"]
        try:
            patches = json.load(open(V.PATCHES, encoding="utf-8", errors="surrogateescape"))
            out = V.build(V.fetch_upstream(), patches, URL)
            if os.path.exists(GOOD) and len(out) < 0.7 * os.path.getsize(GOOD):
                raise ValueError("new build is much smaller than the last good one; keeping the last good one")
            tmp = GOOD + ".tmp"
            open(tmp, "w", encoding="utf-8", errors="surrogateescape", newline="").write(out)
            os.replace(tmp, GOOD)                         # a half-written file is never served
            state.update(t=time.time(), text=out)
            log("built version " + re.search(r"@version\s+(\S+)", out).group(1))
        except Exception as e:          # upstream changed shape or no network: keep serving the last good build
            log("BUILD FAILED: " + str(e))
            if os.path.exists(GOOD) and not state["text"]:
                state.update(t=time.time() - TTL + 120, text=open(GOOD, encoding="utf-8", errors="surrogateescape").read())
        return state["text"]

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] not in ("/vorapis.user.js", "/vorapis.meta.js"):
            self.send_response(404); self.end_headers(); return
        text = current()
        if not text:
            self.send_response(503); self.end_headers(); return
        if self.path.startswith("/vorapis.meta.js"):
            text = text[:text.index("// ==/UserScript==") + len("// ==/UserScript==")] + "\n"
        data = text.encode("utf-8", "surrogateescape")
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def log_message(self, *a): pass

class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True

if __name__ == "__main__":
    log("server starting")
    S(("127.0.0.1", PORT), H).serve_forever()
