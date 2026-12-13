# 12-03 積木模組伺服器測試：python -I test_mod_api.py（用暫存資料夾，不碰正式資料）
import json, os, sys, tempfile, subprocess
temp = tempfile.TemporaryDirectory()
D = temp.name
# 從當前積木定義產生規格，不依賴未收進 Git 的 plans 資料夾。
generator = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools", "mod_spec.js")
subprocess.run(["node", generator, D], check=True)
os.environ.update(ABYSS_MOD_NOTIFY="0", ABYSS_MOD_REPORTS=os.path.join(D, "rep.jsonl"), ABYSS_MODS=os.path.join(D, "mods"), ABYSS_MOD_CODES=os.path.join(D, "codes.json"), ABYSS_MOD_WANT=os.path.join(D, "want.jsonl"), ABYSS_MOD_SPEC=os.path.join(D, "mod_spec.json"))   # 12-04 用遊戲產生的規格檔
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mod_api
json.dump({"ABYS-TEST": {"on": True, "uses": 0, "mods": 0}, "ABYS-GONE": {"on": False}}, open(os.path.join(D, "codes.json"), "w"))
class H:
    def json_out(self, code, obj): return (code, obj)
h = H()
def call(op, d): return mod_api.handle(h, op, d, "1.2.3.4")
M = {"format": 1, "name": "火球 Boss", "desc": "測試", "boss": {"floor": 1, "hp": 1}, "rules": [{"who": "boss", "on": {"e": "every", "sec": 5}, "if": [], "do": [{"a": "bullets", "n": 8, "aim": "ring", "kind": "fire", "speed": 200, "dmg": 1}]}]}
ok = True
def chk(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and cond
chk("bad code rejected", call("mod/code", {"code": "ABYS-NOPE"})[0] == 403)
chk("revoked code rejected", call("mod/code", {"code": "ABYS-GONE"})[0] == 403)
chk("good code ok", call("mod/code", {"code": "abys-test"})[0] == 200)
c, r = call("mod/save", {"code": "ABYS-TEST", "mod": M}); chk("save ok", c == 200 and len(r.get("id", "")) == 8); mid = r.get("id")
chk("save needs code", call("mod/save", {"code": "ABYS-GONE", "mod": M})[0] == 403)
bad = dict(M, rules=[{"who": "boss", "on": {"e": "eval"}, "do": [{"a": "say"}]}])
chk("unknown block rejected", call("mod/save", {"code": "ABYS-TEST", "mod": bad})[0] == 400)
chk("too many rules rejected", call("mod/save", {"code": "ABYS-TEST", "mod": dict(M, rules=M["rules"] * 13)})[0] == 400)
json.dump({"ABYS-TEST": {"on": True, "uses": 1, "mods": 1}, "ABYS-OTHR": {"on": True}}, open(os.path.join(D, "codes.json"), "w"))
chk("other code cannot edit", call("mod/save", {"code": "ABYS-OTHR", "id": mid, "mod": M})[0] == 403)
chk("owner can edit", call("mod/save", {"code": "ABYS-TEST", "id": mid, "mod": dict(M, name="改名")})[0] == 200)
c, g = call("mod/get", {"id": mid}); chk("get works without code", c == 200 and g["mod"]["name"] == "改名")
import time as _t
def tk(): return call("mod/start", {"id": mid})[1]["tk"]
for _k in mod_api.TICKETS: pass
_a, _b, _c = tk(), tk(), tk()
for _x in (_a, _b, _c): mod_api.TICKETS[_x] = (mid, _t.time() - 100)   # 假裝開局 100 秒前
call("mod/play", {"id": mid, "sec": 60, "win": True, "dev": "a" * 16, "tk": _a}); call("mod/play", {"id": mid, "sec": 30, "win": False, "dev": "a" * 16, "tk": _b}); call("mod/play", {"id": mid, "sec": 30, "win": False, "dev": "b" * 16, "tk": _c})
chk("play without ticket not counted", call("mod/play", {"id": mid, "sec": 30, "win": True, "dev": "z"})[1].get("counted") is False)
chk("ticket reuse not counted", call("mod/play", {"id": mid, "sec": 30, "win": True, "dev": "z", "tk": _a})[1].get("counted") is False)
_d = tk(); chk("too long sec not counted", call("mod/play", {"id": mid, "sec": 999, "win": True, "dev": "z", "tk": _d})[1].get("counted") is False)
c, g = call("mod/get", {"id": mid}); chk("stats", g["plays"] == 3 and g["players"] == 2 and g["clear"] == 33 and g["avgSec"] == 40)
chk("want saved", call("mod/want", {"code": "ABYS-TEST", "text": "我想要讓 Boss 分身"})[0] == 200)
chk("html stripped from name", mod_api.validate(dict(M, name="<b>x</b>"))["name"] == "x")
c, r1 = call("mod/save", {"code": "ABYS-TEST", "mod": M, "via": "editor"}); x1 = json.load(open(os.path.join(D, "mods", r1["id"] + ".json"), encoding="utf-8"))
c, r2 = call("mod/save", {"code": "ABYS-TEST", "mod": M}); x2 = json.load(open(os.path.join(D, "mods", r2["id"] + ".json"), encoding="utf-8"))
chk("via editor vs api", x1["via"] == "editor" and not x1["apiTouched"] and x2["via"] == "api" and x2["apiTouched"])
call("mod/save", {"code": "ABYS-TEST", "id": r1["id"], "mod": M}); x1b = json.load(open(os.path.join(D, "mods", r1["id"] + ".json"), encoding="utf-8"))
chk("api edit marks apiTouched", x1b["apiTouched"] is True)
c, L = call("mod/list", {"code": "ABYS-TEST"}); chk("list own mods", c == 200 and len(L["mods"]) >= 3 and all("via" in m for m in L["mods"]))
chk("list needs code", call("mod/list", {"code": "ABYS-NOPE"})[0] == 403)
B = dict(M, rules=[{"who": "boss", "on": {"e": "every", "sec": 3}, "if": [], "do": [{"a": "if", "if": [{"c": "hp", "who": "self", "pct": 50}], "do": [{"a": "say", "msg": "a"}], "else": [{"a": "say", "msg": "b"}]}]}])
c, rb = call("mod/save", {"code": "ABYS-TEST", "mod": B}); chk("branch saved", c == 200)
nested = dict(M, rules=[{"who": "boss", "on": {"e": "start"}, "if": [], "do": [{"a": "if", "if": [], "do": [{"a": "if", "if": [], "do": [{"a": "say"}]}]}]}])
chk("nested branch rejected", call("mod/save", {"code": "ABYS-TEST", "mod": nested})[0] == 400)
S = dict(M, rules=[{"who": "boss", "on": {"e": "every", "sec": 2}, "if": [{"c": "any", "of": [{"c": "chance", "pct": 50}, {"c": "cvar", "v": "A", "cmp": "gt", "n": 3}], "neg": True}], "do": [{"a": "repeat", "n": 3, "do": [{"a": "cset", "v": "A", "op": "add", "n": 1}, {"a": "wait", "sec": 0.5}]}, {"a": "bullets", "n": {"op": "+", "a": 4, "b": {"v": "cA"}}}]}])
c, rs = call("mod/save", {"code": "ABYS-TEST", "mod": S}); chk("scratch blocks saved", c == 200)
x = json.load(open(os.path.join(D, "mods", rs["id"] + ".json"), encoding="utf-8"))["mod"]["rules"][0]; chk("any/neg/repeat kept", x["if"][0]["c"] == "any" and x["if"][0]["neg"] and x["do"][0]["a"] == "repeat" and len(x["do"][0]["do"]) == 2)
json.dump({"ABYS-TEST": {"on": True, "uses": 1, "mods": 3}}, open(os.path.join(D, "codes.json"), "w"))
chk("bad name rejected", call("mod/name", {"code": "ABYS-TEST", "name": "a b<c>"})[0] == 400)
chk("name saved", call("mod/name", {"code": "ABYS-TEST", "name": "小魚_1"})[0] == 200 and call("mod/me", {"code": "ABYS-TEST"})[1]["name"] == "小魚_1")
chk("author shown on get", call("mod/get", {"id": mid})[1]["author"] == "小魚_1")
# 12-04 頭像
import base64, struct, zlib
def png(w, h):
    raw = b"".join(b"\x00" + b"\x10\x20\x30\xff" * w for _ in range(h))
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")).decode()
chk("preset avatar ok", call("mod/avatar", {"code": "ABYS-TEST", "av": "p:ninja"})[0] == 200 and call("mod/me", {"code": "ABYS-TEST"})[1]["av"] == "p:ninja")
chk("unknown preset rejected", call("mod/avatar", {"code": "ABYS-TEST", "av": "p:../x"})[0] == 400)
chk("32x32 png ok", call("mod/avatar", {"code": "ABYS-TEST", "av": png(32, 32)})[0] == 200)
chk("64x64 png rejected", call("mod/avatar", {"code": "ABYS-TEST", "av": png(64, 64)})[0] == 400)
chk("not png rejected", call("mod/avatar", {"code": "ABYS-TEST", "av": "data:image/png;base64,PHN2Zz4="})[0] == 400)
chk("avatar needs code", call("mod/avatar", {"code": "ABYS-NOPE", "av": "p:ninja"})[0] == 403)
chk("authorAv on get", call("mod/get", {"id": mid})[1]["authorAv"].startswith("data:image/png"))
# 12-04 自訂武器
WM = dict(M, weapon={"look": "frost", "name": "冰槍", "color": "#6ae0ff", "fx": "ice", "dmg": 30, "rate": 12, "count": 6, "spread": 4, "speed": 620, "size": 6, "range": 800, "pierce": 9}, rules=M["rules"] + [{"who": "player", "on": {"e": "fire", "n": 6}, "if": [], "do": [{"a": "say", "msg": "x"}]}, {"who": "player", "on": {"e": "bhit"}, "if": [], "do": [{"a": "heal", "who": "self", "amt": 1}]}])
c, rw = call("mod/save", {"code": "ABYS-TEST", "mod": WM}); chk("weapon mod saved", c == 200)
xw = json.load(open(os.path.join(D, "mods", rw["id"] + ".json"), encoding="utf-8"))["mod"]["weapon"]
chk("weapon dps capped", xw["dmg"] * xw["rate"] * xw["count"] <= 40.01 and xw["pierce"] == 5 and xw["look"] == "frost")
chk("weapon bad look fixed", mod_api.clean_weapon({"look": "../x", "fx": "nuke", "color": "red"})["look"] == "pistol")
chk("fire event only for player", call("mod/save", {"code": "ABYS-TEST", "mod": dict(M, rules=[{"who": "boss", "on": {"e": "fire", "n": 3}, "if": [], "do": [{"a": "say", "msg": "x"}]}])})[0] == 400)
# 12-04 Codex 模糊測試找到的
chk("boss null rejected or fixed", call("mod/save", {"code": "ABYS-TEST", "mod": dict(M, boss=None)})[0] in (200, 400))
chk("non-dict body 400", mod_api.handle(h, "mod/save", None, "1.2.3.4")[0] == 400 and mod_api.handle(h, "mod/get", [1], "1.2.3.4")[0] == 400)
chk("nan rejected", call("mod/save", {"code": "ABYS-TEST", "mod": dict(M, rules=[{"who": "boss", "on": {"e": "start"}, "if": [], "do": [{"a": "bullets", "n": float("nan")}]}])})[0] == 400)
# 12-04 檢舉／隱藏、文字過濾
c, rr = call("mod/save", {"code": "ABYS-TEST", "mod": M}); rid = rr["id"]
chk("report ok", call("mod/report", {"id": rid, "why": "nsfw", "text": "test"})[0] == 200)
chk("hidden for others", call("mod/get", {"id": rid})[0] == 403)
chk("author still sees", call("mod/get", {"id": rid, "code": "ABYS-TEST"})[0] == 200)
chk("url text stripped", mod_api._text("來玩 www.abc.com", 40) == "" and mod_api._text("加賴 abc123", 40) == "" and mod_api._text("電話 0912 345 678", 40) == "")
chk("normal text kept", mod_api._text("火焰的怒吼！傷害 999", 40) == "火焰的怒吼！傷害 999")
chk("bad words blocked", mod_api._text("你這個智障", 40) == "" and mod_api._text("靠北喔", 40) == "")
chk("name with url rejected", call("mod/name", {"code": "ABYS-TEST", "name": "abc_com"})[0] == 200 and call("mod/name", {"code": "ABYS-TEST", "name": "智障王"})[0] == 400)
# 12-04 伺服器直接讀 mod_spec.json：數字夾範圍、選項白名單、不認得的參數丟掉
chk("spec loaded", mod_api._spec() is not None and "bhit" in mod_api.EVENTS and "kill" in mod_api.PLAYER_ONLY)
V = mod_api.validate(dict(M, rules=[{"who": "boss", "on": {"e": "every", "sec": 0, "evil": 1}, "if": [{"c": "chance", "pct": 500}], "do": [{"a": "bullets", "n": 999, "aim": "xx", "kind": "fire", "speed": 200, "dmg": 1, "zz": "<x>"}, {"a": "bullets", "n": {"v": "cA", "k": 1, "b": 2}}]}]))
r0 = V["rules"][0]
chk("spec clamps numbers", r0["on"]["sec"] == 1 and r0["if"][0]["pct"] == 100 and r0["do"][0]["n"] == 24)
chk("hitP boss only", mod_api.validate(dict(M, rules=[{"who": "player", "on": {"e": "hitP"}, "if": [], "do": [{"a": "say", "msg": "x"}]}])) is None and mod_api.validate(dict(M, rules=[{"who": "boss", "on": {"e": "hitP"}, "if": [], "do": [{"a": "heal", "who": "self", "amt": {"v": "dmg", "k": 2, "b": 1}}]}])) is not None)   # 12-05
chk("spec fixes choices, drops unknown keys", r0["do"][0]["aim"] == "ring" and "zz" not in r0["do"][0] and "evil" not in r0["on"])
chk("spec keeps expressions", r0["do"][1]["n"] == {"v": "cA", "k": 1, "b": 2} and r0["do"][1]["kind"] == "fire")
print("ALL PASS" if ok else "SOME FAILED")

sys.exit(0 if ok else 1)
