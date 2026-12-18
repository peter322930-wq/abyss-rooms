"""Unit test for abyss_api.py (no network): python -I server/test_api.py"""
import json, os, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.mkdtemp()
os.environ["ABYSS_DATA"] = os.path.join(tmp, "acc.json"); os.environ["ABYSS_LOG"] = os.path.join(tmp, "log.txt"); os.environ["ABYSS_BOARD"] = os.path.join(tmp, "board.json"); os.environ["ABYSS_RUNS"] = os.path.join(tmp, "runs.jsonl"); os.environ["ABYSS_COMM_DB"] = os.path.join(tmp, "comm.db"); os.environ["ABYSS_COMM_IMG"] = os.path.join(tmp, "img")
os.environ["ABYSS_DAILY"] = os.path.join(tmp, "daily.json")
os.environ["ABYSS_SURVEY"] = os.path.join(tmp, "survey.jsonl")
os.environ["ABYSS_REF"] = os.path.join(tmp, "ref.jsonl")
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


c, j = call("new", migrate={"crystals": 9999, "up": {"hp": 99, "dmg": 2}, "chars": {"druid": True}, "best": 3, "wins": 5, "runs": 2})
acct = j["acct"]; m = j["meta"]
check("new account", c == 200 and len(acct) == 12)
check("migration caps crystals at 300", m["crystals"] == 300, m)
check("migration clamps upgrade level", m["up"]["hp"] == 60 and m["up"]["dmg"] == 2, m["up"])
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
# 11-29 story fragments + achievement stats
c, j = call("lore", acct=acct, id=99)
check("lore: bad id refused", c == 400)
c, j = call("start", acct=acct, endless=False, diff="hard"); rid2 = j["run"]
c, j = call("lore", acct=acct, id=3, run=rid2)
check("lore: too soon after run start refused", c == 400 and 3 not in j["meta"]["lore"], j)
A.DB["acct"][acct]["runs"][rid2]["t"] -= 400
for i in (3, 4, 5, 6, 100, 101, 102, 103):   # 12-06 一局最多 8 張（兩個故事）
    c, j = call("lore", acct=acct, id=i, run=rid2)
check("lore: 8 per run kept", j["meta"]["lore"] == [3, 4, 5, 6, 100, 101, 102, 103], j)
c, j = call("lore", acct=acct, id=7, run=rid2)
check("lore: 9th in one run refused", c == 400 and 7 not in j["meta"]["lore"], j)
c, j = call("lore", acct=acct, id=3, run=rid2)
check("lore: already known is ok", c == 200 and j["meta"]["lore"].count(3) == 1, j)
c, j = call("end", acct=acct, run=rid2, got=10, depth=3, floor=3, win=True, endless=False, st={"kills": 10 ** 9, "time": 380, "gmask": 5, "dmg": 1234})
s = j["meta"]["stats"]
check("stats: kills clamped by run time", 0 < s["kills"] <= 400 * 6 + 50 + 10, s)
check("stats: time, dmg, gmask, hard win", s["time"] == 380 and s["dmg"] == 1234 and s["gmask"] == 5 and s.get("winsHard", 0) >= 1, s)
c, j = call("lore", acct=acct, id=8)
c, j = call("lore", acct=acct, id=9)
c, j = call("lore", acct=acct, id=10)
check("lore: without a run only 2 a day", j["meta"]["lore"] == [3, 4, 5, 6, 8, 9, 100, 101, 102, 103], j)
# 11-29 outfits
c, j = call("buy", acct=acct, kind="skin", id="ranger")
check("skin: bought with crystals", c == 200 and j["meta"]["skins"].get("ranger") and j["meta"]["skin"] == "ranger", j)
r_now = A.rubies_of(A.DB["acct"][acct]["meta"])
c, j = call("buy", acct=acct, kind="skin", id="abyss")
check("skin: ruby skin refused without enough rubies", (c == 400 and r_now < 8) or (c == 200 and r_now >= 8), (c, r_now))
A.DB["acct"][acct]["meta"]["stats"].update(kills=20000, dmg=2e8, time=40000, bosses=60, elites=60, chests=30, crates=300, coins=2000, relics=200, buys=40, curse=10)
r2 = A.rubies_of(A.DB["acct"][acct]["meta"]); sp0 = A.DB["acct"][acct]["meta"].get("rubySpent", 0)
c, j = call("buy", acct=acct, kind="skin", id="lantern")
check("skin: ruby skin bought when rubies are enough", c == 200 and j["meta"]["rubySpent"] == sp0 + 3 and A.rubies_of(A.DB["acct"][acct]["meta"]) == r2 - 3, (c, r2, j.get("meta", {}).get("rubySpent")))
c, j = call("set", acct=acct, skin="frost")
check("skin: cannot wear an outfit not bought", j["meta"]["skin"] != "frost", j["meta"]["skin"])

# Reissued skins keep the original account keys. Exercise real prices and a saved
# account with no rubies left, using only the temporary database above.
returning = ("foxfire", "stardust", "lily")
_, buyer = call("new", migrate={"crystals": 200})
buyer_id = buyer["acct"]
wallet = A.DB["acct"][buyer_id]["meta"]
wallet["stats"] = A.DB["acct"][acct]["meta"]["stats"].copy()
earned = A.rubies_of(wallet)
check("skin: test account earned at least 15 rubies", earned >= 15, earned)
wallet["rubySpent"] = earned - 4
for skin in returning:
    c, j = call("set", acct=buyer_id, skin=skin)
    check(f"skin: {skin} locked before purchase", c == 200 and j["meta"]["skin"] == "explorer")
    c, j = call("buy", acct=buyer_id, kind="skin", id=skin, price=0)
    check(f"skin: {skin} refused at four rubies", c == 400 and not wallet["skins"].get(skin)
          and wallet["rubySpent"] == earned - 4 and wallet["crystals"] == 200, j)
wallet["rubySpent"] = earned - 15
for i, skin in enumerate(returning, 1):
    c, j = call("buy", acct=buyer_id, kind="skin", id=skin, price=0)
    check(f"skin: {skin} costs five rubies", c == 200 and j["meta"]["skins"].get(skin)
          and j["meta"]["skin"] == skin and A.rubies_of(wallet) == 15 - 5 * i and wallet["crystals"] == 200, j)
with open(A.DATA_FILE, encoding="utf-8") as saved:
    A.DB["acct"][buyer_id] = json.load(saved)["acct"][buyer_id]
for skin in returning:
    c, j = call("set", acct=buyer_id, skin=skin)
    check(f"skin: saved owner can equip {skin}", c == 200 and j["meta"]["skin"] == skin
          and j["meta"]["rubySpent"] == earned and j["meta"]["crystals"] == 200, j)
    c, j = call("buy", acct=buyer_id, kind="skin", id=skin)
    check(f"skin: {skin} repeat request free at zero rubies", c == 200 and j["meta"]["skins"].get(skin)
          and j["meta"]["rubySpent"] == earned and j["meta"]["crystals"] == 200, j)

# 12-02 weekly board + nickname
c, j = call("board")
check("board: public view without account", c == 200 and isinstance(j["normal"], list) and "normalRank" not in j, j)
c, j = call("board", acct=acct)
mine = [x for x in j["endless"] + j["normal"] if x["me"]]
check("board: my best runs are listed with a default name", c == 200 and mine and mine[0]["name"].startswith("無名冒險者#") and acct not in json.dumps(j, ensure_ascii=False), j)
check("board: rank given", j["normalRank"] >= 1, j)
c, j = call("name", acct=acct, name="幹你")
check("name: bad word refused", c == 400, j)
c, j = call("name", acct=acct, name="a b<script>")
check("name: bad chars refused", c == 400, j)
c, j = call("name", acct=acct, name="深淵勇者_01")
c, j = call("board", acct=acct)
check("name: shows on board", any(x["name"] == "深淵勇者_01" and x["me"] for x in j["normal"]), j)
check("week key is a Monday", time.strptime(A._week_key(), "%Y-%m-%d").tm_wday == 0 and A._week_key(1764547200 - 8 * 3600 - 1) == "2025-11-24" and A._week_key(1764547200 - 8 * 3600) == "2025-12-01", A._week_key())
# 12-02 artifacts + collection codex
A.DB["acct"][acct]["meta"]["crystals"] = 999
c, j = call("buy", acct=acct, kind="art", id="broom")
check("art: refused without 1000 crystals", c == 400 and not j["meta"]["arts"].get("broom"), j)
A.DB["acct"][acct]["meta"]["crystals"] = 1500
c, j = call("buy", acct=acct, kind="art", id="broom")
check("art: bought, carried by default", c == 200 and j["meta"]["arts"]["broom"] and j["meta"]["carry"] == "broom" and j["meta"]["crystals"] == 500, j)
c, j = call("buy", acct=acct, kind="art", id="broom")
check("art: buying again is free", j["meta"]["crystals"] == 500, j)
c, j = call("set", acct=acct, carry="")
check("art: carry off", j["meta"]["carry"] == "", j)
c, j = call("set", acct=acct, carry="nuke")
check("art: cannot carry an unknown artifact", j["meta"]["carry"] == "", j)
c, j = call("set", acct=acct, carry="broom")
check("art: carry on", j["meta"]["carry"] == "broom", j)
c, j = call("start", acct=acct, endless=False, diff="normal")
rid3 = j["run"]
r0 = A.rubies_of(A.DB["acct"][acct]["meta"])
c, j = call("end", acct=acct, run=rid3, got=0, depth=1, codex={"w": ["pistol", "rail", "bad id!", "x" * 40], "a": ["broom"], "e": ["slime"] * 3 + ["archer"], "zz": ["hack"]})
cx = j["meta"]["codex"]
check("codex: merged and cleaned", cx.get("w") == ["pistol", "rail"] and cx.get("a") == ["broom"] and cx.get("e") == ["slime", "archer"] and "zz" not in cx, cx)
check("codex: counts feed achievements (codexA 1 -> +1 ruby)", A.rubies_of(A.DB["acct"][acct]["meta"]) >= r0 + 1, (r0, A.rubies_of(A.DB["acct"][acct]["meta"])))
c, j = call("start", acct=acct, endless=False, diff="normal")
c, j = call("end", acct=acct, run=j["run"], got=0, depth=1, codex={"w": ["pistol", "sniper"] + ["w%d" % i for i in range(100)]})
check("codex: no duplicates, capped per kind", j["meta"]["codex"]["w"].count("pistol") == 1 and len(j["meta"]["codex"]["w"]) <= 60, len(j["meta"]["codex"]["w"]))
# 12-03 究極簡單（Codex 寫的測試，Claude 調整）：不用解鎖、強制不能無盡、結晶上限減半、不進排行榜／最佳紀錄／成就統計，圖鑑照收
c, uj = call("new")
ua = uj["acct"]
c, sj = call("start", acct=ua, endless=True, diff="ultra")
urid = sj["run"]
check("ultra: diff accepted, endless allowed", A.DB["acct"][ua]["runs"][urid]["diff"] == "ultra" and A.DB["acct"][ua]["runs"][urid]["endless"], A.DB["acct"][ua]["runs"][urid])
A.DB["acct"][ua]["runs"][urid]["t"] -= 600
c, ue = call("end", acct=ua, run=urid, got=500, depth=5, floor=2, win=False)
check("ultra endless: no crystals", ue["got"] == 0 and ue["meta"]["crystals"] == 0, (ue["got"], ue["meta"]["crystals"]))
c, sj = call("start", acct=ua, endless=False, diff="ultra"); urid = sj["run"]
A.DB["acct"][ua]["runs"][urid]["t"] -= 600
before_board = open(os.environ["ABYSS_BOARD"], encoding="utf-8").read() if os.path.exists(os.environ["ABYSS_BOARD"]) else ""
c, uj = call("end", acct=ua, run=urid, got=10 ** 9, depth=3, floor=3, win=True, st={"kills": 500, "time": 600, "gmask": 7, "winsHard": 9}, codex={"w": ["rail"]})
ultra_cap = A.run_cap(3, "ultra", False)
check("ultra normal: keeps half, capped (12-06)", uj["got"] == int(ultra_cap * A.ULTRA_KEEP) + 1 and uj["meta"]["crystals"] == uj["got"], (uj["got"], ultra_cap))
after_board = open(os.environ["ABYSS_BOARD"], encoding="utf-8").read() if os.path.exists(os.environ["ABYSS_BOARD"]) else ""
check("ultra: no board rank or board update", uj["rank"] == 0 and after_board == before_board, uj["rank"])
um = uj["meta"]
check("ultra: no best, wins, or per-run stats; codex merged", um["best"] == 0 and um["bestEndless"] == 0 and um["wins"] == 0 and not any(um["stats"].values()) and um["codex"].get("w") == ["rail"], um)
check("ultra: run count still increments", um["runs"] == 2, um["runs"])
check("ultra: analytics log retains srvDiff", '"srvDiff": "ultra"' in open(os.environ["ABYSS_RUNS"], encoding="utf-8").read())
# 12-03 每日挑戰：普通難度才算；通關的依伺服器量的時間排、比沒通關的前面；每個帳號只留當天最好的一局
c, d1 = call("new"); da = d1["acct"]; c, d2 = call("new"); db_ = d2["acct"]
c, s = call("start", acct=da, endless=False, diff="normal", daily=True); ra = s["run"]
check("daily: run tagged with today", A.DB["acct"][da]["runs"][ra].get("daily") == A._day_key(), A.DB["acct"][da]["runs"][ra])
A.DB["acct"][da]["runs"][ra]["t"] -= 900
c, e = call("end", acct=da, run=ra, got=50, depth=3, floor=3, win=True)
check("daily: winner ranked 1", e.get("daily") and e.get("dailyRank") == 1, e.get("dailyRank"))
c, s = call("start", acct=db_, endless=False, diff="normal", daily=True); rb = s["run"]; A.DB["acct"][db_]["runs"][rb]["t"] -= 300
c, e2 = call("end", acct=db_, run=rb, got=5, depth=2, floor=2, win=False)
check("daily: non-winner after winner", e2.get("dailyRank") == 2, e2.get("dailyRank"))
c, s = call("start", acct=da, endless=False, diff="hell", daily=True)
check("daily: only normal difficulty counts", not A.DB["acct"][da]["runs"][s["run"]].get("daily"))
c, bv = call("board", acct=da)
check("daily: board shows today", bv.get("day") == A._day_key() and bv["daily"][0]["me"] and bv["daily"][0]["win"] and bv.get("dailyN") == 2, bv.get("daily"))
# ---- 12-04 玩家社區：名字不能重複、保留字、7 天改一次、舊名保留 30 天、公開個人頁
_, n1 = call("new"); _, n2 = call("new"); u1, u2 = n1["acct"], n2["acct"]
c, j = call("name", acct=u1, name="Night_Fox")
check("uniq: first claim ok", c == 200 and j["name"] == "Night_Fox", j)
c, j = call("name", acct=u2, name="night_fox")
check("uniq: same name other case refused", c == 409, (c, j))
c, j = call("name", acct=u2, name="Ｎｉｇｈｔ_Ｆｏｘ")
check("uniq: fullwidth counts as same", c == 409, (c, j))
c, j = call("name", acct=u2, name="夜夜")
check("uniq: reserved name refused", c == 400, (c, j))
c, j = call("name", acct=u1, name="NIGHT_FOX")
check("uniq: own name case change allowed anytime", c == 200 and j["name"] == "NIGHT_FOX", j)
c, j = call("name", acct=u1, name="Other1")
check("uniq: 7-day cooldown", c == 429 and j.get("nameNext"), (c, j))
A.DB["acct"][u1]["nameAt"] -= 8 * 86400
c, j = call("name", acct=u1, name="Other1")
check("uniq: rename after cooldown", c == 200 and j["name"] == "Other1", j)
c, j = call("name", acct=u2, name="Night_Fox")
check("uniq: old name held 30 days", c == 409, (c, j))
A.DB["nameHold"][A._name_key("Night_Fox")]["until"] = 0
c, j = call("name", acct=u2, name="Night_Fox")
check("uniq: old name free after hold", c == 200, (c, j))
c, j = call("me", acct=u2)
check("me: returns name and nameNext", j.get("name") == "Night_Fox" and j.get("nameNext", 0) > time.time(), j)
c, j = call("profile", name="night_fox")
check("profile: public lookup by name, no account code", c == 200 and j["name"] == "Night_Fox" and u2 not in json.dumps(j), j)
c, j = call("profile", name="nobody_here")
check("profile: unknown 404", c == 404)
print("caps: normal d1=%d d3=%d, hell d3=%d" % (A.run_cap(1, "normal", False), A.run_cap(3, "normal", False), A.run_cap(3, "hell", False)))
print("ALL PASS" if not fails else "%d FAILED" % fails)
sys.exit(1 if fails else 0)
