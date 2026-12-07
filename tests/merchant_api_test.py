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

code, j = call("new", {}); acct = j["acct"]; a = A.DB["acct"][acct]; m = a["meta"]
day = A._day_key(); stock = A._merch_stock()
chk("stock 3 items", len(stock) == 3 and stock[0]["kind"] == "w", json.dumps(stock))
chk("public has merch", j["meta"]["merch"] == {"day": day, "got": [], "bag": []})
c, j = call("merch", {"acct": acct, "slot": 0, "day": day}); chk("no crystals -> 400", c == 400 and j["error"] == "結晶不足")
m["crystals"] = 100
# 12-07 正式開放後 MERCH_TEST_ONLY＝False：這一項只在閘門還開著（測試期間）才檢查
if A.MERCH_TEST_ONLY:
    c, j = call("merch", {"acct": acct, "slot": 0, "day": day}, ref="https://abyss.wujiegames.com/"); chk("test-only gate blocks prod referer", c == 400 and m["crystals"] == 100, j.get("error"))
else:
    chk("gate is open (live)", True)
c, j = call("merch", {"acct": acct, "slot": 0, "day": "2020-01-01"}); chk("wrong day", c == 400)
c, j = call("merch", {"acct": acct, "slot": 7, "day": day}); chk("bad slot", c == 400)
c, j = call("merch", {"acct": acct, "slot": -1, "day": day}); chk("neg slot", c == 400)
c, j = call("merch", {"acct": acct, "slot": "abc", "day": day}); chk("str slot", c == 400)
c, j = call("merch", {"acct": acct, "slot": 0, "day": day}); chk("buy weapon", c == 200 and m["crystals"] == 92 and j["meta"]["merch"]["bag"] == [{"k": "w", "id": stock[0]["id"]}], str(m["crystals"]))
c, j = call("merch", {"acct": acct, "slot": 0, "day": day}); chk("repeat same slot", c == 400 and m["crystals"] == 92, j.get("error"))
c, j = call("merch", {"acct": acct, "slot": 1, "day": day}); chk("buy relic A", c == 200 and m["crystals"] == 80)
c, j = call("merch", {"acct": acct, "slot": 2, "day": day}); chk("buy relic B", c == 200 and m["crystals"] == 70 and len(j["meta"]["merch"]["bag"]) == 3)
c, j = call("start", {"acct": acct, "diff": "normal", "daily": True, "merch": True}); chk("daily start keeps bag", len(j["meta"]["merch"]["bag"]) == 3)
c, j = call("start", {"acct": acct, "diff": "normal"}); chk("start without flag keeps bag", len(j["meta"]["merch"]["bag"]) == 3)
c, j = call("start", {"acct": acct, "diff": "normal", "merch": True}); chk("start clears bag", j["meta"]["merch"]["bag"] == [] and j["meta"]["merch"]["got"] == [0, 1, 2])
m["merch"] = {"day": "2020-01-01", "got": [0, 1, 2], "bag": [{"k": "w", "id": "sword"}]}
c, j = call("me", {"acct": acct}); chk("new day resets got, keeps bag", j["meta"]["merch"] == {"day": day, "got": [], "bag": [{"k": "w", "id": "sword"}]})
c, j = call("merch", {"acct": acct, "slot": 0, "day": day}); chk("second weapon refused", c == 400 and m["crystals"] == 70, j.get("error"))
m["merch"] = {"day": "2020-01-01", "got": [], "bag": [{"k": "r", "id": "power"}, {"k": "r", "id": "heart"}, {"k": "r", "id": "crit"}]}
c, j = call("merch", {"acct": acct, "slot": 1, "day": day}); chk("bag full refused", c == 400 and m["crystals"] == 70, j.get("error"))
m["merch"] = "garbage"; c, j = call("me", {"acct": acct}); chk("garbage state tolerated", j["meta"]["merch"]["bag"] == [])
t0 = int(time.time()); prev = None; bad = 0; combos = set()
for d in range(400):
    s = A._merch_stock(t0 + d * 86400); ids = [x["id"] for x in s]
    if ids[1] == ids[2] or (prev and any(a_ == b_ for a_, b_ in zip(ids, prev))): bad += 1
    prev = ids; combos.add(tuple(ids))
chk("rotation: no same-day dup / no next-day repeat", bad == 0, "combos=%d" % len(combos))
print(json.dumps([[x["id"] for x in A._merch_stock(t0 + d * 86400)] for d in range(7)]))
print("ALL OK" if ok else "SOME FAILED")