"""12-09 系統模式伺服器端測試（不連 VPS、不碰正式資料）：把 abyss_api 指到暫存資料夾，直接呼叫 handle()。
跑：python -I -X utf8 tests/sys_server_test.py   → 最後一行 ALL PASS 才算過
"""
import json, os, sys, tempfile, time

TMP = tempfile.mkdtemp(prefix="abyss_sys_test_")
for k, f in (("ABYSS_DATA", "acct.json"), ("ABYSS_RUNS", "runs.jsonl"), ("ABYSS_BOARD", "board.json"), ("ABYSS_DAILY", "daily.json"),
             ("ABYSS_LOG", "api.log"), ("ABYSS_SURVEY", "survey.jsonl"), ("ABYSS_REF", "ref.jsonl")):
    os.environ[k] = os.path.join(TMP, f)
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
import abyss_api as A  # noqa: E402

FAILS = []


class H:
    def __init__(self, body): self._b, self.out = body, None
    def ip(self): return "127.0.0.9"
    def body(self, limit=0): return self._b
    def json_out(self, code, obj): self.out = (code, obj); return self.out


def call(op, **body):
    A.RATE.clear()
    h = H(body); A.handle(h, "/api/abyss/" + op)
    return h.out


def ok(cond, name, v=None):
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else "  -> " + json.dumps(v, ensure_ascii=False, default=str)))
    if not cond:
        FAILS.append(name)


def acct_meta(acct): return A.DB["acct"][acct]["meta"]
def age_run(acct, rid, sec): A.DB["acct"][acct]["runs"][rid]["t"] -= sec


c, j = call("new"); acct = j["acct"]; ok(c == 200 and len(acct) == 12, "new account", j)
acct_meta(acct)["crystals"] = 500

# 1) 開局：帳號結晶被扣押、強制無盡、不算藍量
c, j = call("start", acct=acct, endless=False, diff="sys", mana=True, daily=True)
rid = j.get("run"); r = A.DB["acct"][acct]["runs"][rid]
ok(c == 200 and j.get("sys") is True and j.get("hold") == 500, "start returns sys+hold", j)
ok(j["meta"]["crystals"] == 0 and j["meta"]["sysHold"] == 500, "crystals escrowed", j["meta"])
ok(r["endless"] is True and r["mana"] is False and r.get("sys") and "daily" not in r, "run forced endless/no mana/no daily", r)

# 2) 倒下：這局 0、扣押的不還
age_run(acct, rid, 3600)
c, j = call("end", acct=acct, run=rid, got=9999, depth=5, floor=2, win=False, endless=True, sys=1, loops=1, info={"extracted": False})
ok(c == 200 and j["got"] == 0 and j["hold"] == 0 and j["meta"]["crystals"] == 0 and j["meta"]["sysHold"] == 0, "death wipes run + hold", j)

# 3) 「撤離」但不在幽幽之境（第 4 關）＝不認，照倒下算
acct_meta(acct)["crystals"] = 300
c, j = call("start", acct=acct, endless=True, diff="sys"); rid = j["run"]; age_run(acct, rid, 3600)
c, j = call("end", acct=acct, run=rid, got=50, depth=3, floor=2, win=False, endless=True, sys=1, loops=1, info={"extracted": True})
ok(j["got"] == 0 and j["hold"] == 0 and j["meta"]["crystals"] == 0, "extract outside ghost floor refused", j)

# 4) 太快（時間不夠打到第 3 層）＝不認
acct_meta(acct)["crystals"] = 300
c, j = call("start", acct=acct, endless=True, diff="sys"); rid = j["run"]; age_run(acct, rid, 30)
c, j = call("end", acct=acct, run=rid, got=50, depth=3, floor=4, win=False, endless=True, sys=1, loops=1, info={"extracted": True})
ok(j["got"] == 0 and j["hold"] == 0 and j["meta"]["crystals"] == 0, "too-fast extract refused", j)

# 5) 正常撤離：這局的結晶＋扣押的一起回來、上三個榜、記最多幾輪；結晶有上限
acct_meta(acct)["crystals"] = 300
c, j = call("start", acct=acct, endless=True, diff="sys"); rid = j["run"]; age_run(acct, rid, 3600)
cap = A.run_cap(6, "sys", True)
c, j = call("end", acct=acct, run=rid, got=1234, depth=6, floor=4, win=False, endless=True, sys=1, loops=9, info={"extracted": True, "loop": 1})
ok(j["got"] == 1234 and j["hold"] == 300 and j["meta"]["crystals"] == 1534 and j["meta"]["sysHold"] == 0, "extract returns hold + got", j)
ok(j["meta"]["bestSys"] == 2, "loops clamped to depth//3", j["meta"].get("bestSys"))
ok(j["rank"] == 1 and j["sysRank"] == 1 and j["syslRank"] == 1, "on endless + sys + loops boards", [j.get("rank"), j.get("sysRank"), j.get("syslRank")])
c, b = call("board", acct=acct)
ok(len(b.get("sys", [])) == 1 and b["sys"][0]["got"] == 1234 and b["sys"][0]["loops"] == 2 and b["sysl"][0]["loops"] == 2 and b["sysRank"] == 1 and b["syslRank"] == 1 and b["endless"][0]["diff"] == "sys", "board view", {k: b.get(k) for k in ("sys", "sysl", "endless")})
ok(cap > A.run_cap(6, "doom", True) * 3.9, "sys cap is at least 4x doom", [cap, A.run_cap(6, "doom", True)])
acct_meta(acct)["crystals"] = 0
c, j = call("start", acct=acct, endless=True, diff="sys"); rid = j["run"]; age_run(acct, rid, 3600)
c, j = call("end", acct=acct, run=rid, got=10 ** 9, depth=3, floor=4, win=False, endless=True, sys=1, loops=1, info={"extracted": True})
ok(j["capped"] is True and j["got"] == A.run_cap(3, "sys", True), "crystals capped by depth", [j["got"], A.run_cap(3, "sys", True)])

# 6) 開新的系統局＝放棄還沒打完的那局（扣押的不還）；同一局不能結算兩次
acct_meta(acct)["crystals"] = 700
c, j = call("start", acct=acct, endless=True, diff="sys"); rid1 = j["run"]
acct_meta(acct)["crystals"] = 40
c, j = call("start", acct=acct, endless=True, diff="sys"); rid2 = j["run"]
ok(rid1 not in A.DB["acct"][acct]["runs"] and j["hold"] == 40 and j["meta"]["sysHold"] == 40, "new sys run abandons the old one", j)
c, j = call("end", acct=acct, run=rid1, got=5, depth=3, floor=4, endless=True, sys=1, info={"extracted": True})
ok(c == 400, "abandoned run cannot be ended", [c, j])
age_run(acct, rid2, 3600)
c, j = call("end", acct=acct, run=rid2, got=5, depth=3, floor=4, endless=True, sys=1, loops=1, info={"extracted": True})
c2, j2 = call("end", acct=acct, run=rid2, got=5, depth=3, floor=4, endless=True, sys=1, loops=1, info={"extracted": True})
ok(j["hold"] == 40 and c2 == 400 and acct_meta(acct)["crystals"] == 45, "no double payout", [j, c2, acct_meta(acct)["crystals"]])

# 7) 系統局留 30 天（一般的局 3 天）；過期＝扣押的不還
acct_meta(acct)["crystals"] = 60
c, j = call("start", acct=acct, endless=True, diff="sys"); rid = j["run"]; age_run(acct, rid, 10 * 86400)
call("start", acct=acct, endless=False, diff="normal")
ok(rid in A.DB["acct"][acct]["runs"], "sys run kept past 3 days", list(A.DB["acct"][acct]["runs"]))
age_run(acct, rid, 21 * 86400)
c, j = call("start", acct=acct, endless=False, diff="normal")
ok(rid not in A.DB["acct"][acct]["runs"] and j["meta"]["sysHold"] == 0 and j["meta"]["crystals"] == 0, "sys run expires after 30 days, hold gone", j["meta"])

# 8) 一般模式不受影響：不扣押、死亡照樣由用戶端送 30%
acct_meta(acct)["crystals"] = 100
c, j = call("start", acct=acct, endless=True, diff="normal"); rid = j["run"]; age_run(acct, rid, 3600)
ok(j.get("sys") is False and j["hold"] == 0 and j["meta"]["crystals"] == 100, "normal start untouched", j)
c, j = call("end", acct=acct, run=rid, got=30, depth=4, floor=1, win=False, endless=True, info={"extracted": False})
ok(j["got"] == 30 and j["hold"] == 0 and j["meta"]["crystals"] == 130 and j["sysRank"] == 0, "normal end untouched", j)
c, j = call("set", acct=acct, diff="sys")
ok(c == 200 and j["meta"]["diff"] == "sys", "can select sys difficulty", j.get("meta", {}).get("diff"))

# 9) 12-09 系統模式沒有每局 10 億上限（還是受依層數算的防作弊上限、帳號 9000 兆上限）；一般模式照舊 10 億；系統局進無盡榜最多算 10 億
acct_meta(acct)["crystals"] = 300
c, j = call("start", acct=acct, endless=True, diff="sys"); rid = j["run"]; age_run(acct, rid, 7200)
big = 5 * 10 ** 9
ok(A.run_cap(60, "sys", True) > big, "deep sys cap is above 5e9", A.run_cap(60, "sys", True))
c, j = call("end", acct=acct, run=rid, got=big, depth=60, floor=4, win=False, endless=True, sys=1, loops=20, info={"extracted": True})
ok(j["got"] == big and j["capped"] is False and j["hold"] == 300 and j["meta"]["crystals"] == big + 300, "sys run keeps more than 1e9", [j["got"], j["capped"], j["meta"]["crystals"]])
c, b = call("board", acct=acct)
ok(b["sys"][0]["got"] == big and b["sysl"][0]["got"] == big and b["endless"][0]["got"] == big and b["endless"][0]["diff"] == "sys", "sys + endless boards all show the full number", {k: b.get(k) for k in ("sys", "sysl", "endless")})
acct_meta(acct)["crystals"] = 0
c, j = call("start", acct=acct, endless=True, diff="doom"); rid = j["run"]; age_run(acct, rid, 7200)
c, j = call("end", acct=acct, run=rid, got=big, depth=60, floor=1, win=False, endless=True, info={"extracted": True})
ok(j["got"] == A.RUN_MAX and j["meta"]["crystals"] == A.RUN_MAX, "normal modes still capped at 1e9", [j["got"], j["meta"]["crystals"]])
c, b = call("board", acct=acct)
ok(b["endless"][0]["got"] == big and b["endless"][0]["diff"] == "sys", "capped doom run does not replace the sys record", b.get("endless"))
acct_meta(acct)["crystals"] = A.HOLD_MAX - 10
c, j = call("start", acct=acct, endless=True, diff="sys"); rid = j["run"]; age_run(acct, rid, 7200)
c, j = call("end", acct=acct, run=rid, got=big, depth=60, floor=4, win=False, endless=True, sys=1, loops=20, info={"extracted": True})
ok(j["meta"]["crystals"] == A.HOLD_MAX, "account cap 9e15 still applies", j["meta"]["crystals"])

print("FAIL: " + ", ".join(FAILS) if FAILS else "ALL PASS")
