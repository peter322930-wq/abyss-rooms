# 12-03 積木模組伺服器測試：python -I test_mod_api.py（用暫存資料夾，不碰正式資料）
import json, os, sys, tempfile
D = tempfile.mkdtemp()
os.environ.update(ABYSS_MODS=os.path.join(D, "mods"), ABYSS_MOD_CODES=os.path.join(D, "codes.json"), ABYSS_MOD_WANT=os.path.join(D, "want.jsonl"))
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
call("mod/play", {"id": mid, "sec": 60, "win": True, "dev": "a" * 16}); call("mod/play", {"id": mid, "sec": 30, "win": False, "dev": "a" * 16}); call("mod/play", {"id": mid, "sec": 30, "win": False, "dev": "b" * 16})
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
print("ALL PASS" if ok else "SOME FAILED")