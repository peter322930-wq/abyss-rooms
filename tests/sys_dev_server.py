"""12-09 系統模式整條流程測試用的本機伺服器：跟 server/dev_server.py 一樣，但資料放暫存資料夾、每層最短時間設 1 秒（不用真的等幾分鐘）。
跑：python -I -X utf8 tests/sys_dev_server.py 8769   → 瀏覽器開 http://127.0.0.1:8769/index.html?api=1
只聽 127.0.0.1，測完要關掉。
"""
import functools, os, sys, tempfile
from http.server import ThreadingHTTPServer

TMP = tempfile.mkdtemp(prefix="abyss_sys_e2e_")
for k, f in (("ABYSS_DATA", "acct.json"), ("ABYSS_RUNS", "runs.jsonl"), ("ABYSS_BOARD", "board.json"), ("ABYSS_DAILY", "daily.json"),
             ("ABYSS_LOG", "api.log"), ("ABYSS_SURVEY", "survey.jsonl"), ("ABYSS_REF", "ref.jsonl"), ("ABYSS_COMM_DB", "comm.db"), ("ABYSS_COMM_REPORTS", "comm_reports.jsonl")):
    os.environ[k] = os.path.join(TMP, f)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "server"))
import dev_server  # noqa: E402
dev_server.abyss_api.MIN_FLOOR_S = 1   # 每層至少 1 秒（設 0 會除以零）
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8769
print("http://127.0.0.1:%d/index.html?api=1  data=%s" % (port, TMP), flush=True)
ThreadingHTTPServer(("127.0.0.1", port), functools.partial(dev_server.H, directory=ROOT)).serve_forever()
