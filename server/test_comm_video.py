"""12-14 社區影片貼文 unit test（不連網）：python -I -X utf8 server/test_comm_video.py"""
import base64, os, struct, sys, tempfile, zlib
HERE = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp()
for k, v in {"ABYSS_DATA": "acc.json", "ABYSS_LOG": "log.txt", "ABYSS_BOARD": "board.json", "ABYSS_RUNS": "runs.jsonl", "ABYSS_DAILY": "daily.json",
             "ABYSS_COMM_DB": "comm.db", "ABYSS_COMM_IMG": "img", "ABYSS_COMM_REPORTS": "rep.jsonl"}.items():
    os.environ[k] = os.path.join(tmp, v)
os.environ["ABYSS_COMM_NOTIFY"] = "0"; os.environ["ABYSS_MOD_NOTIFY"] = "0"
sys.path.insert(0, HERE)
import abyss_api as A  # noqa: E402
import community_api as C  # noqa: E402


class FakeH:
    def __init__(self, body, ip="1.2.3.4"): self._b, self._ip = body, ip
    def ip(self): return self._ip
    def body(self, limit=0): return self._b
    def json_out(self, code, obj): return (code, obj)


def call(op, ip="1.2.3.4", **body): return A.handle(FakeH(body, ip), "/api/abyss/" + op)


fails = 0
def check(name, cond, info=""):
    global fails
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  " + str(info)[:300])); fails += 0 if cond else 1


def png(w=400, h=225):
    raw = b"".join(b"\x00" + b"\x10\x20\x30" * w for _ in range(h))
    def ch(t, b): return struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")


def mp4(secs, pad=0):
    ftyp = struct.pack(">I", 20) + b"ftypisom" + b"\x00\x00\x02\x00" + b"isom"
    mvhd_body = b"\x00\x00\x00\x00" + struct.pack(">IIII", 0, 0, 1000, int(secs * 1000)) + b"\x00" * 80
    mvhd = struct.pack(">I", 8 + len(mvhd_body)) + b"mvhd" + mvhd_body
    moov = struct.pack(">I", 8 + len(mvhd)) + b"moov" + mvhd
    return ftyp + moov + b"\x00" * pad


durl = lambda b: "data:image/png;base64," + base64.b64encode(b).decode()
vurl = lambda b, m="video/mp4": "data:%s;base64,%s" % (m, base64.b64encode(b).decode())


def play(acct):
    _, s = call("start", acct=acct, diff="normal")
    A.DB["acct"][acct]["runs"][s["run"]]["t"] -= 900
    call("end", acct=acct, run=s["run"], depth=3, floor=3, win=True, got=50, info={"kills": 1, "extracted": False, "players": []})
    return s["run"]


_, u = call("new"); ua = u["acct"]; call("name", acct=ua, name="影片測試A")
runs = [play(ua) for _ in range(6)]
c, j = call("comm/post", acct=ua, run=runs[0], text="", img=durl(png()), shot=True, vid=vurl(b"not a video"))
check("garbage video refused", c == 400, j)
c, j = call("comm/post", acct=ua, run=runs[0], text="", img=durl(png()), shot=True, vid=vurl(mp4(90)))
check("90s video refused", c == 400 and "長" in j["error"], j)
c, j = call("comm/post", acct=ua, run=runs[0], text="", img=durl(png()), shot=True, vid=vurl(mp4(10), "video/x-msvideo"))
check("wrong type refused", c == 400, j)
c, j = call("comm/post", acct=ua, run=runs[0], text="", img=durl(png()), shot=True, vid=vurl(mp4(10, pad=C.VID_MAX_BYTES)))
check("too big refused", c == 400 and "大" in j["error"], j)
c, j = call("comm/post", acct=ua, run=runs[0], text="看我", img=durl(png()), shot=True, vid=vurl(mp4(30)))
pid = j.get("post", {}).get("id", "")
check("valid mp4 posted", c == 200 and j["post"]["vid"].endswith(pid + ".mp4") and j["post"]["stats"]["vid"] == "mp4", j)
check("mp4 file saved", os.path.exists(os.path.join(os.environ["ABYSS_COMM_IMG"], pid + ".mp4")))
c, j = call("comm/post", acct=ua, run=runs[1], text="", img=durl(png()), shot=True, vid=vurl(b"\x1a\x45\xdf\xa3" + b"\x00" * 100, "video/webm"))
check("webm posted", c == 200 and j["post"]["vid"].endswith(".webm"), j)
c, j = call("comm/post", acct=ua, run=runs[2], text="", img=durl(png()), shot=True, vid=vurl(mp4(5), "video/quicktime"))
check("mov posted (3rd today)", c == 200 and j["post"]["vid"].endswith(".mov"), j)
c, j = call("comm/post", acct=ua, run=runs[3], text="", img=durl(png()), shot=True, vid=vurl(mp4(5)))
check("4th video today refused", c == 429, j)
c, j = call("comm/post", acct=ua, run=runs[3], text="", img=durl(png()))
check("normal post still ok after video cap", c == 200 and j["post"]["vid"] == "", j)
c, j = call("comm/feed", sort="new", limit=15)
check("feed has vid urls", c == 200 and sum(1 for p in j["posts"] if p.get("vid")) == 3, [(p["vid"], p["stats"].get("vid")) for p in j.get("posts", [])])
c, j = call("comm/del", acct=ua, id=pid)
check("delete removes mp4", c == 200 and not os.path.exists(os.path.join(os.environ["ABYSS_COMM_IMG"], pid + ".mp4")), j)
old = C.VID_TOTAL_MAX; C.VID_TOTAL_MAX = 1000
_, v = call("new"); va = v["acct"]; call("name", acct=va, name="影片測試B"); r = play(va)
c, j = call("comm/post", acct=va, run=r, text="", img=durl(png()), shot=True, vid=vurl(mp4(5)))
check("storage full refused", c == 507, j)
C.VID_TOTAL_MAX = old
print("ALL PASS" if not fails else "%d FAIL" % fails)
sys.exit(1 if fails else 0)

