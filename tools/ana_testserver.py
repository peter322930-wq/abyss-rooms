# 本機測試用：提供 rogue_web 靜態檔＋把 POST /api/ev 收到的內容寫到 tools/_ana_test.jsonl（只測試用）
import http.server, os, sys
ROOT = sys.argv[2] if len(sys.argv) > 2 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_ana_test.jsonl")
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def do_POST(s):
        n = int(s.headers.get("Content-Length") or 0); b = s.rfile.read(n)
        if s.path.startswith("/api/ev"): open(LOG, "ab").write(b + b"\n")
        s.send_response(200); s.send_header("Content-Type", "application/json"); s.end_headers(); s.wfile.write(b'{"ok":true}')
    def log_message(s, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8767), H).serve_forever()
