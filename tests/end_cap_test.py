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
code, j = call("new", {}); acct = j["acct"]
def run(endless, depth, idle):
    c, j = call("start", {"acct": acct, "code": code, "diff": "normal", "endless": endless})
    rid = j["run"]; A.DB["acct"][acct]["runs"][rid]["t"] -= idle
    before = A.DB["acct"][acct]["meta"]["crystals"]
    c, j = call("end", {"acct": acct, "code": code, "run": rid, "got": 10**9, "depth": depth, "floor": 3, "win": True, "endless": endless, "st": {}})
    return A.DB["acct"][acct]["meta"]["crystals"] - before
g = run(False, 999, 3600); chk("normal idle 1h depth 999 capped small", g < 5000, g)
g2 = run(False, 3, 600); chk("normal honest 3 floors still ok", g2 > 100, g2)
g3 = run(True, 10, 3600); chk("endless depth 10 allowed", g3 > g2, g3)
print("ALL OK" if ok else "SOME FAIL")