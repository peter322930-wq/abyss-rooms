"""Unit test for abyss_api.py (no network): python -I server/test_api.py"""
import json, os, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp()
os.environ["ABYSS_DATA"] = os.path.join(tmp, "acc.json"); os.environ["ABYSS_LOG"] = os.path.join(tmp, "log.txt")
sys.path.insert(0, HERE)
import abyss_api as A  # noqa: E402


class FakeH:
    def __init__(self, body, ip="1.2.3.4"): self._b, self._ip, self.out = body, ip, None
    def ip(self): return self._ip
    def body(self, limit=0): return self._b
    def json_out(self, code, obj): self.out = (code, obj); return self.out


def call(op, **body):
    return A.handle(FakeH(body), "/api/abyss/" + op)


fails = 0
def check(name, cond, info=""):
    global fails
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  " + str(info)))
    fails += 0 if cond else 1


c, j = call("new", migrate={"crystals": 9999, "up": {"hp": 9, "dmg": 2}, "chars": {"druid": True}, "best": 3, "wins": 5, "runs": 2})
acct = j["acct"]; m = j["meta"]
check("new account", c == 200 and len(acct) == 12)
check("migration caps crystals at 300", m["crystals"] == 300, m)
check("migration clamps upgrade level", m["up"]["hp"] == 3 and m["up"]["dmg"] == 2, m["up"])
check("migration wins <= runs", m["wins"] == 2, m)
c, j = call("buy", acct=acct, kind="up", id="coins")
check("buy upgrade uses server price", c == 200 and j["meta"]["crystals"] == 288 and j["meta"]["up"]["coins"] == 1, j)
c, j = call("buy", acct=acct, kind="up", id="hp")
check("maxed upgrade refused", c == 400)
c, j = call("buy", acct=acct, kind="char", id="walker")
check("buy character", c == 200 and j["meta"]["chars"].get("walker") and j["meta"]["crystals"] == 273, j)
c, j = call("buy", acct=acct, kind="up", id="hacks")
check("unknown item refused", c == 400)
c, j = call("me", acct="AAAAAAAAAAAA")
check("unknown account 404", c == 404)

# run: claims 999999 crystals after 0 seconds at depth 50
c, j = call("start", acct=acct, endless=True, diff="normal"); rid = j["run"]
c, j = call("end", acct=acct, run=rid, got=999999, depth=50, floor=3, win=False, endless=True)
check("instant fake run is capped", c == 200 and j["capped"] and j["got"] == A.run_cap(1, "normal", True), j)
check("depth clamped by time", j["meta"]["bestEndless"] == 1, j["meta"])
c, j2 = call("end", acct=acct, run=rid, got=10, depth=1)
check("run cannot be ended twice", c == 400)

# honest run: 3 floors, 10 minutes, 120 crystals
c, j = call("start", acct=acct, endless=False, diff="hard"); rid = j["run"]
A.DB["acct"][acct]["runs"][rid]["t"] -= 600
before = j["meta"]["crystals"]
c, j = call("end", acct=acct, run=rid, got=120, depth=3, floor=3, win=True, endless=False)
check("honest run accepted in full", c == 200 and not j["capped"] and j["meta"]["crystals"] == before + 120 and j["meta"]["wins"] == 3, j)
check("saved to disk", json.load(open(os.environ["ABYSS_DATA"], encoding="utf-8"))["acct"][acct]["meta"]["crystals"] == before + 120)
print("caps: normal d1=%d d3=%d, hell d3=%d" % (A.run_cap(1, "normal", False), A.run_cap(3, "normal", False), A.run_cap(3, "hell", False)))
print("ALL PASS" if not fails else "%d FAILED" % fails)
sys.exit(1 if fails else 0)
