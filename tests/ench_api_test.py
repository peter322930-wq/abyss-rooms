# -*- coding: utf-8 -*-
import os, sys, json, time
tmp = sys.argv[1]
for k, f in (("ABYSS_DATA", "acc.json"), ("ABYSS_LOG", "api.log"), ("ABYSS_RUNS", "runs.jsonl"), ("ABYSS_BOARD", "board.json"), ("ABYSS_DAILY", "daily.json"), ("ABYSS_SURVEY", "sv.jsonl"), ("ABYSS_REF", "ref.jsonl")):
    os.environ[k] = os.path.join(tmp, f)
sys.path.insert(0, sys.argv[2])
import abyss_api as A

class H:
    def __init__(self, body, ref=""):
        self._b = body; self.headers = {"Referer": ref}; self.out = None
    def ip(self): return "1.2.3.4"
    def body(self, n=0): return self._b
    def json_out(self, code, obj): self.out = (code, obj); return self.out

def call(op, body, ref="https://abyss.wujiegames.com/intro/rogue_shop/"):
    h = H(body, ref); A.handle(h, "/api/abyss/" + op); return h.out

ok = True
def chk(name, cond, extra=""):
    global ok
    print(("PASS " if cond else "FAIL ") + name, extra); ok = ok and cond


# 12-13 附魔台：伺服器扣結晶、等級上限、一次升 n 級
code, j = call("new", {}); acct = j["acct"]; a = A.DB["acct"][acct]; m = a["meta"]
chk("public has ench", j["meta"].get("ench") == {})
c, j = call("buy", {"acct": acct, "kind": "ench", "id": "sharp", "n": 1}); chk("no crystals -> 400", c == 400 and j["error"] == "結晶不足")
c, j = call("buy", {"acct": acct, "kind": "ench", "id": "nope", "n": 1}); chk("bad id -> 400", c == 400)
m["crystals"] = 1000
c, j = call("buy", {"acct": acct, "kind": "ench", "id": "sharp", "n": 1}); chk("buy lv1 1000", c == 200 and j["meta"]["ench"]["sharp"] == 1 and j["meta"]["crystals"] == 0, str(j["meta"].get("crystals")))
m["crystals"] = sum(A._ench_cost(l) for l in range(1, 11)) + 5
c, j = call("buy", {"acct": acct, "kind": "ench", "id": "sharp", "n": 50}); chk("n=50 buys only affordable 10", c == 200 and j["meta"]["ench"]["sharp"] == 11 and j["meta"]["crystals"] == 5, json.dumps(j["meta"]["ench"]))
m["crystals"] = 10 ** 10
c, j = call("buy", {"acct": acct, "kind": "ench", "id": "prot", "n": 9999}); chk("cap 255", c == 200 and j["meta"]["ench"]["prot"] == 255)
c, j = call("buy", {"acct": acct, "kind": "ench", "id": "prot", "n": 1}); chk("maxed -> 400", c == 400 and j["error"] == "已經滿級了")
chk("cost ends 10M", A._ench_cost(0) == 1000 and A._ench_cost(254) == 10000000)
chk("full cost ~2.8e8", abs(sum(A._ench_cost(l) for l in range(255)) - 280780131) < 5)
print("ALL OK" if ok else "SOME FAILED")