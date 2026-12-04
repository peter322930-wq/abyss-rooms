"""12-04 玩家社區 unit test（不連網）：python -I -X utf8 server/test_community.py"""
import base64, json, os, struct, sys, tempfile, zlib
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


def call(op, ip="1.2.3.4", **body):
    return A.handle(FakeH(body, ip), "/api/abyss/" + op)


fails = 0
def check(name, cond, info=""):
    global fails
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  " + str(info)[:300]))
    fails += 0 if cond else 1


def png(w=400, h=225, extra=b""):
    raw = b"".join(b"\x00" + b"\x10\x20\x30" * w for _ in range(h))
    def ch(t, b): return struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"") + extra


def durl(b): return "data:image/png;base64," + base64.b64encode(b).decode()


def play(acct, got=50, win=True):
    _, s = call("start", acct=acct, diff="normal")
    A.DB["acct"][acct]["runs"][s["run"]]["t"] -= 900   # 假裝打了 15 分鐘
    c, j = call("end", acct=acct, run=s["run"], depth=3, floor=3, win=win, got=got, info={"kills": 123, "extracted": False, "players": [{"n": "x", "ch": "druid", "w": ["smg", "broom"]}]})
    return s["run"], c, j


_, u = call("new"); _, v = call("new"); ua, va = u["acct"], v["acct"]
run1, c, j = play(ua)
check("end returns run id", c == 200 and j.get("run") == run1, j)
check("end stores done record", A.DB["acct"][ua]["done"][-1]["id"] == run1 and A.DB["acct"][ua]["done"][-1]["kills"] == 123 and A.DB["acct"][ua]["done"][-1]["ch"] == "druid")
c, j = call("comm/runs", acct=ua)
check("runs lists my run", c == 200 and j["runs"][0]["id"] == run1 and not j["runs"][0]["posted"], j)
c, j = call("comm/post", acct=ua, run=run1, text="hi", img=durl(png()))
check("post needs a name", c == 400 and "名稱" in j["error"], j)
call("name", acct=ua, name="社區測試A")
c, j = call("comm/post", acct=ua, run=run1, text="打完了 <b>耶</b>", img=durl(b"notpng"))
check("bad image refused", c == 400, j)
c, j = call("comm/post", acct=ua, run=run1, text="x", img=durl(png(extra=b"<script>")))
check("png with trailing data refused", c == 400, j)
c, j = call("comm/post", acct=ua, run=run1, text="加我line abc123", img=durl(png()))
check("contact info refused", c == 400, j)
c, j = call("comm/post", acct=ua, run="nope", text="", img=durl(png()))
check("unknown run refused", c == 400, j)
c, j = call("comm/post", acct=ua, run=run1, text="打完了 <b>耶</b>", img=durl(png()))
pid = j.get("post", {}).get("id")
check("post ok, tags stripped, stats from server", c == 200 and j["post"]["text"] == "打完了 耶" and j["post"]["stats"]["got"] == 50 and os.path.exists(os.path.join(tmp, "img", pid + ".png")), j)
c, j = call("comm/post", acct=ua, run=run1, text="again", img=durl(png()))
check("same run only once", c == 409, j)
c, j = call("comm/feed")
check("feed without account", c == 200 and j["posts"][0]["id"] == pid and j["posts"][0]["name"] == "社區測試A" and ua not in json.dumps(j), j)
c, j = call("comm/like", acct=va, id=pid)
check("like", c == 200 and j["liked"] and j["likes"] == 1, j)
c, j = call("comm/feed", acct=va)
check("feed shows liked", j["posts"][0]["liked"] and j["posts"][0]["likes"] == 1 and not j["posts"][0]["mine"], j)
c, j = call("comm/like", acct=va, id=pid)
check("unlike", j["likes"] == 0 and not j["liked"], j)
c, j = call("comm/feed", by="社區測試a")
check("feed by name", len(j["posts"]) == 1, j)
c, j = call("comm/one", id=pid)
check("single post", c == 200 and j["post"]["id"] == pid, j)
c, j = call("comm/del", acct=va, id=pid)
check("cannot delete others", c == 404, j)
for i, ip in enumerate(("9.9.9.1", "9.9.9.2", "9.9.9.2")):
    call("comm/report", ip=ip, id=pid, why="spam")
c, j = call("comm/feed")
check("2 different reporters: still visible", len(j["posts"]) == 1, j)
call("comm/report", ip="9.9.9.3", id=pid, why="nsfw")
c, j = call("comm/feed")
check("3 reports: auto hidden", len(j["posts"]) == 0, j)
c, j = call("comm/one", id=pid)
check("hidden post 404 for others", c == 404)
c, j = call("comm/one", acct=ua, id=pid)
check("hidden post still visible to owner", c == 200)
c, j = call("comm/del", acct=ua, id=pid)
check("delete own", c == 200 and not os.path.exists(os.path.join(tmp, "img", pid + ".png")), j)
runs = [play(ua)[0] for _ in range(11)]
codes = [call("comm/post", acct=ua, run=r, text="", img=durl(png()))[0] for r in runs]
check("10 posts per day", codes.count(200) == 10 and codes[-1] == 429, codes)
check("done keeps 20", len(A.DB["acct"][ua]["done"]) <= 20)
# ---- 12-04 第三階段：頭像／名片背景上傳、檢舉玩家、截圖發文、分享預覽頁
c, j = call("comm/avatar", acct=ua, img=durl(png(100, 100)))
check("avatar wrong size refused", c == 400, j)
c, j = call("comm/avatar", acct=ua, img=durl(png(256, 256)))
check("avatar upload", c == 200 and j["av"].startswith(C.IMG_URL + "av_"), j)
av1 = j["av"]
c, j = call("comm/banner", acct=ua, img=durl(png(900, 300)))
check("banner upload", c == 200 and j["bg"].startswith(C.IMG_URL + "bg_"), j)
c, j = call("comm/avatar", acct=ua, img=durl(png(256, 256)))
check("avatar replace deletes old file", c == 200 and j["av"] != av1 and not os.path.exists(os.path.join(tmp, "img", av1.split("/")[-1])), j)
c, j = call("profile", name="社區測試A")
check("profile shows avatar+banner", j.get("av") and j.get("bg"), j)
c, j = call("me", acct=ua)
check("me shows avatar", j.get("av") and j.get("mediaHidden") is False, j)
for ip in ("8.8.8.1", "8.8.8.2", "8.8.8.3"):
    call("comm/ureport", ip=ip, name="社區測試a", why="nsfw")
c, j = call("profile", name="社區測試A")
check("3 user reports hide avatar for others", not j.get("av") and not j.get("bg"), j)
c, j = call("me", acct=ua)
check("owner still sees own avatar + hidden flag", j.get("av") and j.get("mediaHidden") is True, j)
C.db().execute("DELETE FROM uhide"); C.db().commit()
c, j = call("comm/avatar", acct=ua, img="")
check("clear avatar", c == 200 and not j["av"], j)
A.DB["acct"][ua]["done"].append(dict(A.DB["acct"][ua]["done"][-1], id="shotrun1"))
C.db().execute("DELETE FROM posts WHERE acct=?", (ua,)); C.db().commit()
c, j = call("comm/post", acct=ua, run="shotrun1", text="我的截圖", img=durl(png(800, 600)), shot=True)
check("screenshot post", c == 200 and j["post"]["stats"]["shot"] is True, j)
og = os.path.join(tmp, "img", "p_" + j["post"]["id"] + ".html")
check("share preview page written", os.path.exists(og) and "og:image" in open(og, encoding="utf-8").read() and j["post"]["share"].endswith(".html"), j)
call("comm/del", acct=ua, id=j["post"]["id"])
check("share page deleted with post", not os.path.exists(og))
# ---- 12-04 第四階段：管理員、刪除自己的社區資料、每日數據
A.DB.setdefault("owners", []).append(va)
call("name", acct=va, name="管理員測試")
A.DB["acct"][ua]["done"].append(dict(A.DB["acct"][ua]["done"][-1], id="admrun1"))
C.db().execute("DELETE FROM posts WHERE acct=?", (ua,)); C.db().commit()
c, j = call("comm/post", acct=ua, run="admrun1", text="", img=durl(png()))
ap = j["post"]["id"]
c, j = call("comm/admin", acct=ua, act="hide", id=ap)
check("non-owner cannot admin", c == 403, j)
c, j = call("comm/admin", acct=va, act="hide", id=ap)
check("owner hides post", c == 200 and not call("comm/feed")[1]["posts"], j)
c, j = call("comm/feed", acct=va, sort="hidden")
check("owner sees hidden tab", c == 200 and j["posts"][0]["id"] == ap and j["posts"][0]["hidden"], j)
c, j = call("comm/admin", acct=va, act="unhide", id=ap)
check("owner unhides", c == 200 and call("comm/feed")[1]["posts"][0]["id"] == ap, j)
call("comm/avatar", acct=ua, img=durl(png(256, 256)))
c, j = call("comm/admin", acct=va, act="uhide", name="社區測試A")
check("owner hides user media", c == 200 and not call("profile", name="社區測試A")[1].get("av"), j)
c, j = call("comm/admin", acct=va, act="urm", name="社區測試A")
check("owner removes user media", c == 200 and not A.DB["acct"][ua].get("cav"), j)
call("comm/like", acct=ua, id=ap)
c, j = call("comm/wipe", acct=ua)
check("wipe removes posts/likes/media", c == 200 and not C.db().execute("SELECT 1 FROM posts WHERE acct=?", (ua,)).fetchone() and not C.db().execute("SELECT 1 FROM likes WHERE acct=?", (ua,)).fetchone(), j)
check("wipe keeps name", A.DB["acct"][ua].get("name") == "社區測試A")
st = C.day_stats(0, 2 ** 40)
check("day stats", isinstance(st["posts"], int) and "likes" in st, st)
# ---- 12-04 好友：申請、同意、在線、邀請、封鎖
_, f1 = call("new"); _, f2 = call("new"); _, f3 = call("new"); x1, x2, x3 = f1["acct"], f2["acct"], f3["acct"]
c, j = call("comm/fadd", acct=x1, name="好友乙")
check("fadd needs my name / target exists", c in (400, 404), j)
call("name", acct=x1, name="好友甲"); call("name", acct=x2, name="好友乙"); call("name", acct=x3, name="好友丙")
c, j = call("comm/fadd", acct=x1, name="好友乙")
check("send friend request", c == 200 and j.get("sent"), j)
c, j = call("comm/friends", acct=x2)
check("target sees request", j["reqs"] == ["好友甲"] and not j["friends"], j)
c, j = call("comm/fping", acct=x2, st="lobby")
check("ping shows request count", j["reqs"] == 1, j)
c, j = call("comm/finvite", acct=x1, name="好友乙", code="ABCD")
check("cannot invite non-friend", c == 403, j)
c, j = call("comm/faccept", acct=x2, name="好友甲")
check("accept", c == 200 and j.get("friend"), j)
c, j = call("comm/friends", acct=x1)
check("both are friends, online status", j["friends"][0]["name"] == "好友乙" and j["friends"][0]["st"] == "lobby" and not j["sent"], j)
c, j = call("comm/finvite", acct=x1, name="好友乙", code="ab12")
check("invite friend", c == 200 and j["online"], j)
c, j = call("comm/fping", acct=x2, st="lobby")
check("invite delivered once", j["invites"] == [{"name": "好友甲", "code": "AB12"}], j)
c, j = call("comm/fping", acct=x2, st="lobby")
check("invite not repeated", j["invites"] == [], j)
call("comm/fadd", acct=x3, name="好友甲"); c, j = call("comm/fadd", acct=x1, name="好友丙")
check("mutual request = instant friend", c == 200 and j.get("friend"), j)
c, j = call("comm/fblock", acct=x2, name="好友甲")
check("block removes friend", c == 200 and not call("comm/friends", acct=x1)[1]["friends"][-1]["name"] == "好友乙", j)
c, j = call("comm/fadd", acct=x1, name="好友乙")
check("blocked cannot re-add", c == 403, j)
c, j = call("comm/fblock", acct=x2, name="好友甲", off=True)
check("unblock", c == 200 and call("comm/fadd", acct=x1, name="好友乙")[0] == 200)
c, j = call("comm/fdel", acct=x2, name="好友甲")
check("decline request", c == 200 and not call("comm/friends", acct=x2)[1]["reqs"], j)
print("ALL PASS" if not fails else "%d FAILED" % fails)
sys.exit(1 if fails else 0)
