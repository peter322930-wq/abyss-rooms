"""Local test server: serves the game folder and the progress API, like the real website.

  python server/dev_server.py [port]      -> http://127.0.0.1:8765/?api=1
(?api=1 is needed on localhost; without it the page falls back to the browser-only save used by the tests.)
Accounts go to server/_dev_accounts.json.
"""
import functools, json, os, sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("ABYSS_DATA", os.path.join(HERE, "_dev_accounts.json"))
os.environ.setdefault("ABYSS_LOG", os.path.join(HERE, "_dev_api.log"))
os.environ.setdefault("ABYSS_COMM_DB", os.path.join(HERE, "_dev_comm.db"))   # 12-04 玩家社區（本機測試用）
os.environ.setdefault("ABYSS_COMM_IMG", os.path.join(os.path.dirname(HERE), "_dev_comm_img"))
os.environ.setdefault("ABYSS_COMM_IMG_URL", "/_dev_comm_img/")
os.environ.setdefault("ABYSS_COMM_REPORTS", os.path.join(HERE, "_dev_comm_reports.jsonl"))
os.environ.setdefault("ABYSS_COMM_NOTIFY", "0")
os.environ.setdefault("ABYSS_COMM_PAGE", "/community/")
os.environ.setdefault("ABYSS_COMM_SITE", "http://127.0.0.1:8765")
os.environ.setdefault("ABYSS_MOD_NOTIFY", "0")
sys.path.insert(0, HERE)
import abyss_api  # noqa: E402


class H(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def ip(self): return self.client_address[0]

    def json_out(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def body(self, limit=200_000):
        n = int(self.headers.get("Content-Length") or 0)
        if n > limit: raise ValueError("too big")
        return json.loads(self.rfile.read(n) or b"{}")

    def do_POST(self):
        p = self.path.split("?")[0]
        if p.startswith("/api/abyss/"):
            try: return abyss_api.handle(self, p)
            except Exception as e: return self.json_out(400, {"error": str(e)[:200]})
        self.send_error(404)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    root = os.path.dirname(HERE)
    print("http://127.0.0.1:%d/?api=1" % port)
    ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=root)).serve_forever()
