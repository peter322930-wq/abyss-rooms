"""Abyss Rooms progress API (server-side record keeping).

The browser only shows the numbers; crystals, permanent upgrades, characters and best records live here,
so editing localStorage / DATA / game variables in the console changes nothing that is kept.

All endpoints are POST, JSON in / JSON out, mounted by the host web server under /api/abyss/:
  new    {migrate?}            -> {acct, meta}     create an account (optionally import an old local save, capped)
  me     {acct}                -> {meta}
  buy    {acct, kind, id}      -> {meta}           kind = "up" | "char"; prices come from the tables below, not the client
  set    {acct, char?, diff?}  -> {meta}           preferences
  start  {acct, endless, diff} -> {run, meta}      opens a run (server remembers when it started)
  end    {acct, run, got, depth, floor, win, endless, st?} -> {got, meta, capped}
         st = what the run added to the achievement stats (clamped by the real time the run was open, see STAT_CAP)
  lore   {acct, id, run?}      -> {meta}           a story fragment found (0..LORE_N-1); with an open run at most 4 per run
                                                   and the run must be 15 s old; without one (retry later) at most 2 a day
         got is clamped by a plausibility cap: the most crystals a run of that depth / difficulty can give,
         and depth is clamped by the time the run has really been open (a floor takes at least MIN_FLOOR_S seconds).

Keep PRICES / DIFF_MUL in sync with rogue_web/data.js (DATA.meta, DATA.chars, DATA.difficulty).
"""
import json, math, os, re as _re, secrets, threading, time, unicodedata

DATA_FILE = os.environ.get("ABYSS_DATA", "/root/webmap/abyss_accounts.json")
RUNS_FILE = os.environ.get("ABYSS_RUNS", "/root/webmap/abyss_runs.jsonl")   # 11-30 每局一行（種子碼查詢：abyss_admin.py seed <種子碼>）
BOARD_FILE = os.environ.get("ABYSS_BOARD", "/root/webmap/abyss_board.json")   # 12-02 每週「單局帶回最多結晶」排行榜

# ---- 12-02 排行榜：一般／無盡分開、每週一 00:00（台灣時間）重置；只用伺服器結算後的 got；每個帳號每週只留最好的一局
BOARD_TOP = 10
NAME_RE = _re.compile(r"^[0-9A-Za-z_一-鿿㐀-䶿]{1,12}$")
NAME_BAD = ("幹你", "幹妳", "幹林", "操你", "操妳", "操他", "屄", "屌", "雞巴", "鸡巴", "肏", "婊", "fuck", "shit", "bitch", "cunt", "nigg", "admin", "官方", "管理員", "gm")


def _week_key(t=None):
    s = int(t if t is not None else time.time()) + 8 * 3600   # 台灣時間（跟主機時區無關）
    tw = time.gmtime(s)
    return time.strftime("%Y-%m-%d", time.gmtime(s - s % 86400 - tw.tm_wday * 86400))


def _board_load():
    try:
        b = json.load(open(BOARD_FILE, encoding="utf-8"))
    except Exception:
        b = {}
    if b.get("week") != _week_key():
        b = {"week": _week_key(), "normal": {}, "endless": {}}
    b.setdefault("sys", {}); b.setdefault("sysl", {})   # 12-09 系統模式：結晶榜、輪數榜
    b.setdefault("rift", {})   # 12-16 失序世界榜：打倒「不存在之物」時的層數
    return b


def _rift_key(kv):   # 12-16 失序世界榜排序：層數深 → 難度高（DIFF_MUL）→ 這局花的時間短 → 早上榜
    v = kv[1]
    return (-v["depth"], -DIFF_MUL.get(v.get("diff"), 1.0), v.get("took", 0), v["at"])


# 12-15 主人：本週「打倒最深的幽幽之王／不存在之物」紀錄被刷新時，全服廣播（玩家的遊戲每 15 秒問一次 news，畫面上淡入淡出）
NEWS, NEWS_MAX, NEWS_TTL_MS = [], 30, 120000
def _news_push(kind, name, depth):
    now_ms = int(time.time() * 1000)
    if NEWS and NEWS[-1]["id"] >= now_ms:
        now_ms = NEWS[-1]["id"] + 1
    NEWS.append({"id": now_ms, "kind": kind, "name": name, "depth": int(depth)})
    NEWS[:] = NEWS[-NEWS_MAX:]


def _board_save(b):
    tmp = BOARD_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(b, f, ensure_ascii=False)
    os.replace(tmp, BOARD_FILE)


# 12-04 玩家社區（主人定）：社區名稱＝排行榜暱稱，全服不能重複（全形半形、大小寫算同一個）；官方用字保留；
# 7 天改一次（第一次取名不算）；改掉的舊名永久保留給原本的人（12-04 主人改：以前是 30 天），別人永遠不能拿。以前就重複的名字照舊，下次改名才檢查。
NAME_CD_S, NAME_HOLD_S = 7 * 86400, 100 * 365 * 86400   # 舊名保留 100 年＝永久
NAME_RESERVED = ("夜夜", "深淵房間", "無界", "abyss", "official", "system", "系統", "客服", "版主", "開發者")


def _name_key(n):
    return unicodedata.normalize("NFKC", str(n)).casefold()


def _name_owner(key, skip=None):
    """誰在用（或保留著）這個名字；沒人就回 None"""
    for k, v in DB["acct"].items():
        if k != skip and v.get("name") and _name_key(v["name"]) == key:
            return k
    h = DB.get("nameHold", {}).get(key)
    if h and h.get("acct") != skip and h.get("until", 0) > time.time():
        return h["acct"]
    return None


def _comm_media(acct, a, mine=False):
    """12-04 玩家社區的頭像／名片背景網址（自己看得到被隱藏的，別人看不到）"""
    try:
        import community_api
        m = community_api.media(acct, a, force=mine)
        if mine:
            m["mediaHidden"] = community_api.uhidden(acct)
        return m
    except Exception:
        return {}


def _name_next(a):
    """下次可以改名的時間（0＝現在就可以）"""
    t0 = a.get("nameAt", 0)
    return t0 + NAME_CD_S if t0 and t0 + NAME_CD_S > time.time() else 0


def _disp_name(acct, a):
    n = (a or {}).get("name")
    return n if n else "無名冒險者#" + acct[-4:]


# ---- 12-03 每日挑戰：每天（台灣時間）同一張地圖，排「最快通關」；沒通關的照「到第幾層」排在後面。時間用伺服器自己量的 took（防改）
DAILY_FILE = os.environ.get("ABYSS_DAILY", "/root/webmap/abyss_daily.json")
def _day_key(t=None):
    return time.strftime("%Y-%m-%d", time.gmtime(int(t if t is not None else time.time()) + 8 * 3600))
def _daily_load():
    try:
        d = json.load(open(DAILY_FILE, encoding="utf-8"))
    except Exception:
        d = {}
    keep = sorted(d.keys())[-7:]   # 只留最近 7 天
    return {k: d[k] for k in keep}
def _daily_save(d):
    tmp = DAILY_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False)
    os.replace(tmp, DAILY_FILE)
def _daily_key(v):   # 越小越前面：通關的依時間，沒通關的依層數（深的前面）再依時間
    return (0, v["took"], 0) if v.get("win") else (1, -v.get("depth", 0), v["took"])
def _daily_view(acct=None, day=None):
    day = day or _day_key(); rows = sorted(_daily_load().get(day, {}).items(), key=lambda kv: _daily_key(kv[1]))
    out = {"day": day, "daily": [{"name": _disp_name(k, DB["acct"].get(k)), "win": bool(v.get("win")), "took": v["took"], "depth": v.get("depth", 1), "me": k == acct} for k, v in rows[:BOARD_TOP]], "dailyN": len(rows)}
    if acct:
        out["dailyRank"] = next((i + 1 for i, (k, _) in enumerate(rows) if k == acct), 0)
    return out


# ---- 12-07 流浪商人（主人：不做每日簽到，改成「每天換貨」）：每天（台灣日期）三樣，花結晶買，放進包包，下一局開局用掉。
# MERCHANT 要跟 data.js 的 merchant.lists 一模一樣（順序也是；node tools/check_data.js 會比對）。今天賣哪三樣的算法＝04_run.js merchStock。
MERCHANT = [
    ("w", 8, ["sniper", "sword", "shotgun", "thunder", "flamer", "rail", "orbstaff", "smg", "laser", "bouncer", "rocket", "frost", "gatling", "shuriken", "trident", "orb"]),
    ("r", 12, ["split", "power", "pierce", "haste", "big", "seek", "bounce"]),
    ("r", 10, ["heart", "crit", "roll", "shield", "burn", "boots", "vamp", "magnet"]),
]
MERCH_BAG_MAX = 3
MERCH_TEST_ONLY = False   # 12-07 主人說上線 → 正式開放。以下是測試期間的說明：（本機測試設 ABYSS_MERCH_OPEN=1 跳過） 還在測試：只收從測試網址 /intro/rogue_shop/ 來的購買。主人說上線時改成 False（遊戲端 17_hub.js MERCH_ON 也要改）
def _merch_stock(t=None):
    n = (int(t if t is not None else time.time()) + 8 * 3600) // 86400
    c = n // len(MERCHANT[0][2])
    return [{"slot": i, "kind": k, "price": p, "id": ids[(n + c * i) % len(ids)]} for i, (k, p, ids) in enumerate(MERCHANT)]
def _merch_state(m):
    s = m.get("merch") if isinstance(m.get("merch"), dict) else {}
    day = _day_key()
    got = [x for x in (s.get("got") or []) if isinstance(x, int)] if s.get("day") == day else []
    bag = [dict({"k": x.get("k"), "id": x.get("id")}, **({"a": 1} if x.get("a") else {})) for x in (s.get("bag") or []) if isinstance(x, dict)][:MERCH_BAG_MAX]   # 12-18 a＝靈花祭壇換來的
    return {"day": day, "got": got, "bag": bag}


# ---- 12-18 田園（階段 B）：種子只從打怪來（結算時依真的打到的層數設上限）；種下的時間記在這裡，收成時用伺服器的時鐘檢查長好了沒。
# FARM 要跟 data.js 的 farm 一模一樣（node tools/check_data.js 會比對；寫成 JSON 能讀的樣子）
FARM = {
    "start": 4, "max": 10, "cost": [500, 800, 1200, 1800, 2500, 3500], "gift": {"bell": 2, "grain": 2}, "altarMax": 1,
    "drop": {"room": 0.12, "boss": 1, "spirit": 0.3}, "runCap": {"crop": 4, "spirit": 1},
    "crops": {
        "bell": {"floor": 1, "grow": 600, "yield": 2}, "grain": {"floor": 1, "grow": 900, "yield": 2},
        "crystal": {"floor": 2, "grow": 900, "yield": 2}, "frost": {"floor": 2, "grow": 1200, "yield": 2},
        "mush": {"floor": 3, "grow": 1200, "yield": 2}, "pepper": {"floor": 3, "grow": 1500, "yield": 2},
        "smoss": {"floor": 1, "grow": 1800, "yield": 1, "spirit": 1, "pool": [2]},
        "sfrost": {"floor": 2, "grow": 2700, "yield": 1, "spirit": 1, "pool": [1]},
        "slava": {"floor": 3, "grow": 3600, "yield": 1, "spirit": 1, "pool": [1, 2]}
    },
    "dishMax": 99,
    "dishes": {
        "soup": {"need": {"bell": 2, "grain": 1}}, "bread": {"need": {"grain": 3}}, "salad": {"need": {"crystal": 2, "bell": 1}},
        "jelly": {"need": {"frost": 2, "crystal": 1}}, "stew": {"need": {"mush": 2, "grain": 1}}, "fry": {"need": {"pepper": 2, "mush": 1}},
        "plate": {"need": {"bell": 1, "grain": 1, "crystal": 1, "frost": 1, "mush": 1, "pepper": 1}}
    }
}
FARM_INV_MAX = 9999
def _farm_state(m):
    f = m.get("farm") if isinstance(m.get("farm"), dict) else {}
    cr = FARM["crops"]
    op_ = max(FARM["start"], min(FARM["max"], _int(f.get("open"), FARM["start"], FARM["max"])))
    src = f.get("plots") if isinstance(f.get("plots"), list) else []
    plots = []
    for i in range(FARM["max"]):
        p = src[i] if i < len(src) else None
        ok_ = isinstance(p, dict) and p.get("c") in cr and i < op_ and isinstance(p.get("t"), int) and 0 < p["t"] < 2 ** 40   # 時間壞掉的不算（不然會變成馬上能收）
        plots.append({"c": p["c"], "t": p["t"]} if ok_ else None)
    inv = lambda d: {k: _int(v, 0, FARM_INV_MAX) for k, v in (d or {}).items() if k in cr and _int(v, 0, FARM_INV_MAX) > 0} if isinstance(d, dict) else {}
    ds = FARM["dishes"]
    dish = {k: _int(v, 0, FARM["dishMax"]) for k, v in (f.get("dish") or {}).items() if k in ds and _int(v, 0, FARM["dishMax"]) > 0} if isinstance(f.get("dish"), dict) else {}
    eat = f.get("eat") if f.get("eat") in dish else ""   # 12-18 階段 C：下一局要帶的料理（沒有存貨就自動取消）
    return {"open": op_, "plots": plots, "seeds": inv(f.get("seeds")), "bag": inv(f.get("bag")), "gift": 1 if f.get("gift") else 0, "dish": dish, "eat": eat}
def _farm_add(inv, k, n):
    inv[k] = min(FARM_INV_MAX, int(inv.get(k, 0)) + n)
def _farm_harvest(fs, i, now):
    p = fs["plots"][i]
    if not p:
        return False
    c = FARM["crops"][p["c"]]
    if now - p["t"] < c["grow"]:
        return False
    _farm_add(fs["bag"], p["c"], c["yield"])
    if not c.get("spirit"):
        _farm_add(fs["seeds"], p["c"], 1)   # 一般作物收成時還一顆種子（田不會斷種）；靈花只能再去打王拿
    fs["plots"][i] = None
    return True
def _farm_run_seeds(sd, depth_ok, daily):
    """結算帶回的種子：每打到 1 層最多 runCap.crop 顆作物＋runCap.spirit 朵靈花種子，種類只能是打到過的關卡的"""
    if daily or not isinstance(sd, dict):
        return {}
    top, out, nc, ns = min(3, max(1, depth_ok)), {}, 0, 0
    capc, caps = depth_ok * FARM["runCap"]["crop"], depth_ok * FARM["runCap"]["spirit"]
    for k, v in sd.items():
        c = FARM["crops"].get(k)
        if not c or c["floor"] > top:
            continue
        v = _int(v, 0, 999)
        if c.get("spirit"):
            v = min(v, caps - ns); ns += v
        else:
            v = min(v, capc - nc); nc += v
        if v > 0:
            out[k] = v
    return out


# 工坊。配方與 data.js 校驗，動作只接受種類與索引。時間、庫存、首殺由帳號計算。
FORGE = {"halo":{"kind":"weapon","gear":12,"core":1,"grain":1,"sec":300},"mortar":{"kind":"weapon","gear":22,"core":2,"mush":1,"sec":600},"quake":{"kind":"weapon","gear":30,"core":3,"pepper":1,"sec":900},"wolf":{"kind":"mount","gear":35,"core":3,"frost":2,"sec":1200},"titan":{"kind":"mech","gear":60,"core":5,"crystal":2,"sec":1800}}
def _forge(m):
    raw = m.get("forge")
    raw = raw if isinstance(raw, dict) else {}
    def owned(key, keys):
        d = raw.get(key)
        return {k: 1 for k in keys if isinstance(d, dict) and d.get(k)}
    s = {k: _int(raw.get(k), 0, 9999) for k in ("gear", "core", "sand")}
    s["plans"], s["made"] = owned("plans", FORGE), owned("made", FORGE)
    s["plans"].update(s["made"])
    s["cooked"] = owned("cooked", FARM["dishes"])
    s["cooked"].update({k: 1 for k in _farm_state(m)["dish"]})
    s["first"] = owned("first", ("1","2","3","4"))
    j = raw.get("job")
    s["job"] = j if isinstance(j,dict) and j.get("id") in FORGE and isinstance(j.get("end"),int) else None
    for kind in ("weapon","mount","mech"):
        k = raw.get(kind)
        s[kind] = k if isinstance(k,str) and k in s["made"] and FORGE[k]["kind"] == kind else ""
    return s

def _forge_act(m, d, now):
    now = int(now)
    s, f = _forge(m), _farm_state(m)
    op, k = d.get("act"), d.get("id")
    if not isinstance(k, str) or (op != "grow" and k not in FORGE):
        return False
    j = s["job"]
    if op == "craft":
        if j or k not in s["plans"] or k in s["made"]:
            return False
        for c, n in FORGE[k].items():
            if c in ("kind", "sec"):
                continue
            inv = s if c in ("gear", "core") else f["bag"]
            if inv.get(c, 0) < n:
                return False
            inv[c] -= n
            if not inv[c] and inv is f["bag"]:
                del inv[c]
        s["job"] = {"id": k, "end": now + FORGE[k]["sec"]}
    elif op == "collect" and j and j["id"] == k and now >= j["end"]:
        s["made"][k] = 1
        s["job"] = None
    elif op == "equip" and k in s["made"]:
        kind = FORGE[k]["kind"]
        s[kind] = "" if s[kind] == k else k
    elif op == "rush" and s["sand"] and j and j["id"] == k and now < j["end"]:
        s["sand"] -= 1
        s["job"] = {"id":k, "end":max(now, j["end"]-300)}
    elif op == "grow" and s["sand"]:
        i = d.get("plot")
        if type(i) is not int or not 0 <= i < f["open"] or not f["plots"][i]:
            return False
        p = f["plots"][i]
        if now >= p["t"] + FARM["crops"][p["c"]]["grow"]:
            return False
        s["sand"] -= 1
        p["t"] -= 300
    else:
        return False
    m["forge"], m["farm"] = s, f
    return True

def _forge_rewards(m, r, st, took, depth, ghost):
    if r.get("daily") or r.get("diff") == "ultra" or r.get("mod") or took < 8:
        return
    s = _forge(m)
    depth = min(depth, 999 if r.get("endless") else 3)
    # 不接受前端指定物資或已取得的藍圖。只取經局號、時間、樓層限制的戰績。
    kills = _int(st.get("kills"), 0, min(depth*110, int(took)*6))
    elite = _int(st.get("elites"), 0, min(kills, depth*18))
    bosses = _int(st.get("bosses"), 0, min(depth + depth//3, int(took)//8))
    # 同房的多隻守護者只結算一次。幽幽之王另計，不可充當下一層的守護者。
    legacy_ghost = int(3 <= ghost <= depth and ghost%3 == 0 and bosses >= 4)
    ghosts = _int(st.get("ghostKills", legacy_ghost), 0, min(depth//3, bosses//4))
    fallback = min(depth-1, bosses-ghosts) if r.get("sys") else bosses-ghosts
    cleared = _int(st.get("guardRooms", fallback), 0, min(depth, bosses-ghosts))
    levels = [1+i%3 for i in range(cleared)]
    levels += [4]*min(ghosts, cleared//3)
    roll = lambda p: secrets.randbelow(10000) < p
    n = min(kills-elite, depth*70)
    s["gear"] = min(9999,s["gear"] + min(64*depth,5*len(levels)+3*elite+sum(roll(4200) for _ in range(n))))
    s["core"] = min(9999,s["core"] + min(6*depth,len(levels)+sum(roll(2500) for _ in range(elite))))
    s["sand"] = min(9999,s["sand"] + sum((0,1,2,3,5)[lv] for lv in levels))
    if r.get("ordinal",0)>3:
        count = 0
        for lv in levels:
            if str(lv) not in s["first"] or roll(3800):
                count += 1
            s["first"][str(lv)] = 1
        count += sum(roll(450) for _ in range(elite)) + sum(roll(30) for _ in range(n))
        pool = [k for k in FORGE if k not in s["plans"]]
        for _ in range(min(len(pool),count,depth*2)):
            s["plans"][pool.pop(secrets.randbelow(len(pool)))] = 1
    m["forge"] = s

def _board_view(b, acct=None):
    out = {"week": b["week"]}
    for kind in ("normal", "endless"):
        rows = sorted(b[kind].items(), key=lambda kv: (-kv[1]["got"], kv[1]["at"]))
        out[kind] = [{"name": _disp_name(k, DB["acct"].get(k)), "got": v["got"], "depth": v["depth"], "diff": v["diff"], "me": k == acct} for k, v in rows[:BOARD_TOP]]
        if acct:
            rank = next((i + 1 for i, (k, _) in enumerate(rows) if k == acct), 0)
            out[kind + "Rank"] = rank
    for kind, key in (("sys", lambda kv: (-kv[1]["got"], kv[1]["at"])), ("sysl", lambda kv: (-kv[1]["loops"], -kv[1]["got"], kv[1]["at"]))):   # 12-09 系統模式兩個榜
        rows = sorted(b.get(kind, {}).items(), key=key)
        out[kind] = [{"name": _disp_name(k, DB["acct"].get(k)), "got": v["got"], "loops": v["loops"], "depth": v["depth"], "me": k == acct} for k, v in rows[:BOARD_TOP]]
        if acct:
            out[kind + "Rank"] = next((i + 1 for i, (k, _) in enumerate(rows) if k == acct), 0)
    rows = sorted(b.get("rift", {}).items(), key=_rift_key)   # 12-16 失序世界榜
    out["rift"] = [{"name": _disp_name(k, DB["acct"].get(k)), "depth": v["depth"], "diff": v.get("diff", ""), "took": v.get("took", 0), "me": k == acct} for k, v in rows[:BOARD_TOP]]
    if acct:
        out["riftRank"] = next((i + 1 for i, (k, _) in enumerate(rows) if k == acct), 0)
    out.update(_daily_view(acct))   # 12-03 每日挑戰
    return out
LOG_FILE = os.environ.get("ABYSS_LOG", "/root/webmap/abyss_api.log")
SURVEY_FILE = os.environ.get("ABYSS_SURVEY", "/root/webmap/abyss_survey.jsonl")   # 12-05 新手問卷（每個帳號送一次 100 結晶）
SURVEY_GIFT = 100
REF_FILE = os.environ.get("ABYSS_REF", "/root/webmap/abyss_ref.jsonl")   # 12-05 分享連結：朋友用連結第一次玩送 REF_GIFT
REF_GIFT = 50


def _refcode(acct):
    import hashlib
    return hashlib.sha256(("ref" + acct).encode()).hexdigest()[:8].upper()
SV_Q1 = ("fun", "ok", "meh", "bored")
SV_Q2 = ("feel", "lost", "hard", "easy", "touch", "art", "audio", "variety", "slow", "lag")
SV_Q3 = ("yes", "maybe", "no")


def _tier(base, growth, n):   # same as data.js tier(): Math.round(base * growth ** i)
    return [int(math.floor(base * growth ** i + 0.5)) for i in range(n)]


# 11-29 fix: data.js got 20x the levels (owner) but this table was still the old one, so the website refused level 4+
# 11-30 owner: revive back to max 1 level (accounts above it are refunded on start, see _shrink_upgrades)
UPGRADES = {"hp": _tier(10, 1.1, 60), "dmg": _tier(15, 1.1, 60), "relic": _tier(40, 1.25, 20), "revive": _tier(80, 1.25, 1), "coins": _tier(12, 1.12, 40), "mana": _tier(20, 1.15, 10)}   # 12-01 mana＝藍量模式初始 MP
OLD_COSTS = {"revive": _tier(80, 1.25, 20)}   # what the removed levels cost, for the refund
LORE_N = 12
LORE2 = range(100, 111)   # 12-06 second story 〈下一份宣告〉 fragments 100..110
def lore_ok(x):
    return isinstance(x, int) and (0 <= x < LORE_N or x in LORE2)
# 11-29 outfits (keep in sync with rogue_web/skins.js): id -> (price, "c" crystals | "r" rubies)
SKINS = {"explorer": (0, "c"), "ranger": (40, "c"), "frost": (60, "c"), "ember": (60, "c"), "ninja": (80, "c"), "engineer": (80, "c"), "astral": (100, "c"),
         "lantern": (3, "r"), "prism": (5, "r"), "abyss": (8, "r"), "foxfire": (5, "r"), "stardust": (5, "r"), "lily": (5, "r")}
# rubies = achievements reached (achieve.js, read by the server itself) - rubies already spent
_HERE = os.path.dirname(os.path.abspath(__file__))
ACH_FILE = os.environ.get("ABYSS_ACH", "/root/wujie-site/rogue/achieve.js" if os.path.exists("/root/wujie-site/rogue/achieve.js") else os.path.join(_HERE, "..", "achieve.js"))
def _ach_defs():
    try:
        import re as _re
        return [(k, float(v)) for k, v in _re.findall(r"stat:\s*\"(\w+)\",\s*n:\s*([\d.e]+)", open(ACH_FILE, encoding="utf-8").read())]
    except Exception:
        return []
def rubies_of(m):
    st = dict(m.get("stats") or {})
    st.update(runs=m.get("runs", 0), wins=m.get("wins", 0), best=m.get("best", 0), bestEndless=m.get("bestEndless", 0), lore=sum(1 for x in (m.get("lore") or []) if isinstance(x, int) and 0 <= x < LORE_N), lore2=sum(1 for x in (m.get("lore") or []) if x in LORE2),
              chars=sum(1 for k, v in (m.get("chars") or {}).items() if v and CHARS.get(k)), upTotal=sum(int(v) for v in (m.get("up") or {}).values()),
              gossip=bin(int(st.get("gmask", 0))).count("1"))
    st.update({"codex" + k.upper(): len((m.get("codex") or {}).get(k) or []) for k in CODEX_N})   # 12-02 收藏圖鑑成就
    collection = _forge(m)
    st.update(cookBook=len(collection["cooked"]), planBook=len(collection["plans"]))
    got =sum(1 for stat, need in _ach_defs() if st.get(stat, 0) >= need)
    return max(0, got - int(m.get("rubySpent", 0)))
# per-run stat caps: lambda took_seconds, depth -> max the run can add (generous - only stops nonsense; rubies are not spent on anything yet)
STAT_CAP = {"time": lambda t, d: t + 30, "kills": lambda t, d: t * 6 + 50, "elites": lambda t, d: t * 2 + 10, "bosses": lambda t, d: d + 1,
            "dmg": lambda t, d: t * 500000 + 1000, "chests": lambda t, d: d * 8 + 5, "crates": lambda t, d: t * 3 + 20, "coins": lambda t, d: t * 20 + 100,
            "relics": lambda t, d: d * 12 + 30, "buys": lambda t, d: d * 10 + 10, "curse": lambda t, d: d * 3, "talkXh": lambda t, d: 50,
            # 11-30 幽幽之王（每打完第三關最多挑戰一次）
            "manaRuns": lambda t, d: 1, "ramKills": lambda t, d: t * 3 + 20, "manaBoss0": lambda t, d: d + 1, "manaWins": lambda t, d: 1, "manaDeep10": lambda t, d: 1, "manaHell": lambda t, d: 1,
            "manaPotions": lambda t, d: d * 2 + 2, "manaNpc3": lambda t, d: 1, "springs": lambda t, d: d + 1, "manaGhost": lambda t, d: d // 3 + 1,   # 12-01 藍量模式成就
            "ghostTries": lambda t, d: d // 3 + 1, "ghostKills": lambda t, d: d // 3 + 1, "ghostNoSteal": lambda t, d: d // 3 + 1, "ghostBig": lambda t, d: d // 3 + 1,
            "ghostRetakes": lambda t, d: t * 3 + 10,
            # 12-01 終焉難度成就
            "doomRuns": lambda t, d: 1, "doomBosses": lambda t, d: d + 1, "doomTps": lambda t, d: t + 10, "doomKills": lambda t, d: t * 6 + 50,
            "doomExtract": lambda t, d: 1, "doomWins": lambda t, d: 1, "doomMana": lambda t, d: 1, "doomDeep10": lambda t, d: 1, "doomGhost": lambda t, d: d // 3 + 1,
            "sweeps": lambda t, d: t * 4 + 20,
            "riftEnters": lambda t, d: 1, "riftCores": lambda t, d: 1, "riftClears": lambda t, d: 1, "riftReal": lambda t, d: 1}   # 12-15 失序世界成就（一局最多進一次）   # 12-02 sweeps＝神器•掃帚擊飛次數
CHARS = {"rookie": 0, "walker": 15, "firex": 15, "druid": 15, "priest": 15}   # 12-04 新增牧師
ARTIFACTS = {"broom": 1000, "portalgun": 1000, "jetpack": 1000, "gravcannon": 1000, "wallgun": 1000}   # 12-07 加違建槍   # 12-05 加引力干涉炮   # 12-04 加傳送槍、反重力推進器   # 12-02 神器：大廳用結晶買斷（data.js artifacts 要同步）
# 12-13 主人：附魔台第一批（data.js ench 要同步）。價格：第 l 級（0 起）升到 l+1 ＝ round(1000 × 10000^(l/254))，第 1 級 1000、第 255 級 1000 萬
ENCH = ("sharp", "prot", "quick", "light", "mend", "smite", "bane", "crit", "fire", "thorns", "multi", "swift", "unbreak", "thunder", "shotward", "blastward", "flameward", "ocean", "lure", "seek", "tide", "fate", "evade")   # 12-13 batch 2
ENCH_MAX, ENCH_BASE, ENCH_TOP = 255, 1000, 10000000
def _ench_cost(l):
    return int(math.floor(ENCH_BASE * (ENCH_TOP / ENCH_BASE) ** (l / (ENCH_MAX - 1)) + 0.5))

ARMOR = {"circuit": 3, "night": 3, "moss": 1, "frost": 2, "lava": 3}   # 12-13 三套大關盔甲：套裝 -> 哪一大關的王掉（data.js gear.sets.*.floor 要同步）
ARMOR_SLOTS = ("head", "chest", "legs")
ARMOR_MIN_S = 10          # 打到第 f 大關的王最少要 f×這麼多秒（究極簡單很快，所以放很寬，只擋寫程式直接送）
CODEX_N = {"w": 60, "a": 20, "r": 80, "e": 80, "b": 10}   # 12-02 收藏圖鑑每類最多記幾個（防灌爆）
ULTRA_KEEP = 0.5   # 12-06 究極簡單一般模式結算帶回幾成（data.js difficulty.ultra.keep 同步）
DIFF_MUL = {"ultra": 0.5, "normal": 1.0, "hard": 1.6, "hell": 2.5, "doom": 4.0, "sys": 16.0}   # 12-09 sys＝系統模式（終焉的 4 倍；data.js difficulty.sys.crystals 要一致）
SYS_TTL = 30 * 86400      # 12-09 系統模式的局扣押著帳號結晶，沒打完的局留 30 天（一般的局 3 天）；過期＝放棄，扣押的結晶不還
DIFF_UNLOCK = {"doom": 5}   # 12-01 終焉難度：花幾顆紅寶石解鎖（data.js difficulty.doom.lock 要一致）
def diff_ok(m, k):
    return k in DIFF_MUL and (k not in DIFF_UNLOCK or bool((m.get("diffs") or {}).get(k)))
MIN_FLOOR_S = 45          # nobody clears a whole floor faster than this（12-03 從 20 調到 45：真實紀錄 325 局最快 82 秒／層，防寫程式假結算）
CAP_MUL = 3               # 12-01 每局結晶上限的放寬倍數（見 run_cap）
RUN_TTL = 3 * 86400       # an unfinished run can be ended up to 3 days later ("continue last run")
MIGRATE_MAX_CRYSTALS = 300
ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"   # no 0/O/1/I/L

lock = threading.Lock()
RATE = {}                 # (ip, bucket) -> [times]
DB = {"acct": {}}
if os.path.exists(DATA_FILE):
    try:
        DB = json.load(open(DATA_FILE, encoding="utf-8-sig"))
    except Exception:   # never start blank over an unreadable file: keep it aside for manual repair
        os.replace(DATA_FILE, DATA_FILE + time.strftime(".unreadable_%Y%m%d_%H%M%S"))


def _save():
    tmp = DATA_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(DB, f, ensure_ascii=False)
    os.replace(tmp, DATA_FILE)


def _shrink_upgrades():
    """Upgrade max lowered: put accounts back to the new max and refund the crystals of the removed levels."""
    changed = False
    for acct, a in DB.get("acct", {}).items():
        up = (a.get("meta") or {}).get("up") or {}
        for k, cost in UPGRADES.items():
            lv = int(up.get(k, 0) or 0)
            if lv > len(cost):
                back = sum(OLD_COSTS.get(k, [])[len(cost):lv])
                up[k] = len(cost)
                a["meta"]["crystals"] = int(a["meta"].get("crystals", 0)) + back
                changed = True
                _log("shrink_up", acct, k, lv, "->", len(cost), "refund", back)
    if changed:
        _save()


def _log(*a):
    try:
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S") + "\t" + "\t".join(str(x) for x in a) + "\n")
    except Exception:
        pass


_shrink_upgrades()


def _limited(ip, bucket, n, window):
    now = time.time()
    q = [t for t in RATE.get((ip, bucket), []) if now - t < window]
    RATE[(ip, bucket)] = q
    if len(q) >= n:
        return True
    q.append(now)
    return False


def _norm_acct(s):
    s = "".join(ch for ch in str(s or "").upper() if ch in ALPHA)
    return s if len(s) == 12 else ""


def _new_meta():
    return {"crystals": 0, "up": {}, "chars": {}, "char": "rookie", "diff": "normal",
            "best": 0, "bestEndless": 0, "runs": 0, "wins": 0, "lore": [], "stats": {}, "skins": {}, "skin": "explorer", "rubySpent": 0}


def _public(a):
    m = a["meta"]
    m.setdefault("lore", [])
    m.setdefault("stats", {})
    m.setdefault("skins", {}); m.setdefault("skin", "explorer"); m.setdefault("rubySpent", 0); m.setdefault("diffs", {})
    m.setdefault("arts", {}); m.setdefault("carry", ""); m.setdefault("codex", {})   # 12-02 神器、收藏圖鑑
    m.setdefault("armor", {}); m.setdefault("wear", {}); m.setdefault("armHide", False); m.setdefault("ench", {})   # 12-13 附魔等級 {"sharp": 3}   # 12-13 盔甲：擁有的（"moss.head": 1）、穿著的（{"head": "moss"}）
    out = {k: m[k] for k in ("crystals", "up", "chars", "char", "diff", "best", "bestEndless", "runs", "wins", "lore", "stats", "skins", "skin", "rubySpent", "diffs", "arts", "carry", "codex", "armor", "wear", "armHide", "ench")}
    out["survey"] = 1 if a.get("survey") else 0   # 12-05 填過新手問卷
    out["sysHold"] = sum(int(v.get("hold", 0) or 0) for v in (a.get("runs") or {}).values() if v.get("sys"))   # 12-09 系統模式扣押中的結晶
    out["bestSys"] = int(m.get("bestSys", 0) or 0)
    out["merch"] = _merch_state(m)   # 12-07 流浪商人：今天買過哪幾樣、包包裡還沒用的貨
    out["farm"] = dict(_farm_state(m), now=int(time.time()))   # 12-18 田園（now＝伺服器時間，畫面用它算還要多久長好）
    out["forge"] = _forge(m)
    return out


RUN_MAX = 10 ** 9          # 12-05 每局帶回結晶上限（client data.js crystalCap.run 同步）
HOLD_MAX = 9 * 10 ** 15    # 12-05 帳號持有上限 9000 兆（JS 能精確表示的整數到 9007 兆）


def run_cap(depth, diff, endless):
    """Most crystals a run that reached `depth` can give (about 3x a real full-clear run: test bot got 77 on normal 3 floors): every room cleared + elite / curse drops,
    every deeper floor with the strongest modifier (x1.4)."""
    total, mul = 0.0, DIFF_MUL.get(diff, 2.5)
    for d in range(1, max(1, depth) + 1):
        f = (d - 1) % 3 + 1
        loop = (d - 1) // 3 if endless else 0
        rooms = 6 * (3 + 2 * f) * (1 + 0.25 * loop)
        extra = 10 + 4 * (2 if diff in ("hell", "doom", "sys") else 1)      # elite crystals + curse rooms
        if diff == "sys":   # 12-09 系統模式：每關最多 3 隻王各掉一次、每輪必打幽幽之王、每關一個系統任務（最多 8 顆）
            extra += (2 * (3 + 2 * f) + 8 + (21 if f == 3 else 0)) * (1 + 0.25 * loop)
        total += (rooms + extra) * mul * (1.7 ** (d - 1))
    # 12-01 主人同意：放寬成 3 倍。11-29 訂的公式沒算到後來加的結晶來源（菁英、幽幽之王、依強度加成、藍量…），
    # 正常玩家被砍到（記錄裡 5 局 got 比 cap 多 4%～25%）；3 倍仍擋得住灌幾百倍的作弊。
    return int(total * CAP_MUL) + 10


def _ids(v, n):
    return [s for s in v if isinstance(s, str) and _re.fullmatch(r"\w{1,24}", s)][:n] if isinstance(v, list) else []

def _run_info(x):
    """玩家送來的這一局摘要只當紀錄用（不影響結晶），一樣要清乾淨：長度、型別都限制。"""
    if not isinstance(x, dict):
        return {}
    ps = []
    for p in (x.get("players") if isinstance(x.get("players"), list) else [])[:4]:
        if isinstance(p, dict):
            ps.append({"n": str(p.get("n", ""))[:24], "ch": (_ids([p.get("ch")], 1) or [""])[0], "w": _ids(p.get("w"), 2), "r": _ids(p.get("r"), 600)})
    return {"seed": _int(x.get("seed"), 0, 2 ** 32), "diff": (_ids([x.get("diff")], 1) or [""])[0], "loop": _int(x.get("loop"), 0, 999), "kills": _int(x.get("kills"), 0, 10 ** 7),
            "t": _int(x.get("t"), 0, 10 ** 7), "mods": [str(s)[:12] for s in (x.get("mods") if isinstance(x.get("mods"), list) else [])][:30], "extracted": bool(x.get("extracted")), "players": ps}

def _int(v, lo, hi):
    try:
        v = int(v)
    except Exception:
        return lo
    return max(lo, min(hi, v))


def handle(h, path):
    """h = the BaseHTTPRequestHandler (needs .ip(), .body(), .json_out()). Returns what json_out returns."""
    ip = h.ip()
    op = path[len("/api/abyss/"):]
    with lock:
        if _limited(ip, "all", 240, 60):
            return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
    d = h.body(21_000_000 if op == "comm/post" else 1100000 if op in ("comm/avatar", "comm/banner") else 20000)   # 12-04 發戰績卡要帶一張 PNG；12-14 可以帶影片（15MB，base64 後約 20MB）
    if not isinstance(d, dict):
        d = {}
    if op.startswith("comm/"):   # 12-04 玩家社區（community_api.py；用這裡的帳號和名字）
        import community_api
        with lock:
            if op in ("comm/post", "comm/del") and _limited(ip, op, 30, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if op in ("comm/like", "comm/fping", "comm/friends") and _limited(ip, op, 600, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if op in ("comm/fadd", "comm/finvite", "comm/fdel", "comm/fblock", "comm/faccept") and _limited(ip, op, 120, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if op == "comm/report" and _limited(ip, op, 10, 3600):
                return h.json_out(429, {"error": "檢舉太多次了，請稍後再試"})
            import sys as _sys
            return community_api.handle(h, op, d, ip, _sys.modules[__name__])
    if op.startswith("mod/"):   # 12-03 積木模組封閉測試（mod_api.py；不碰帳號）
        import mod_api
        with lock:
            if op in ("mod/save", "mod/want", "mod/code", "mod/avatar", "mod/name") and _limited(ip, op, 30, 3600):   # 12-04 頭像、取名也限次數
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if op in ("mod/report", "mod/start") and _limited(ip, op, 10 if op == "mod/report" else 200, 3600):   # 12-04 檢舉每小時 10 次、開局票每小時 200 張
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if op == "mod/play" and _limited(ip, op, 120, 3600):
                return h.json_out(429, {"error": "太頻繁了"})
            return mod_api.handle(h, op, d, ip)
    with lock:
        if op == "new":
            if _limited(ip, "new", 8, 3600):
                return h.json_out(429, {"error": "建立帳號太多次了，請一小時後再試"})
            acct = "".join(secrets.choice(ALPHA) for _ in range(12))
            a = {"meta": _new_meta(), "made": int(time.time()), "ip": ip, "runs": {}, "earned": 0}
            mig = d.get("migrate")
            if isinstance(mig, dict):   # one-time import of the old browser-only save (capped)
                m = a["meta"]
                m["crystals"] = _int(mig.get("crystals"), 0, MIGRATE_MAX_CRYSTALS)
                up = mig.get("up") if isinstance(mig.get("up"), dict) else {}
                for k, cost in UPGRADES.items():
                    m["up"][k] = _int(up.get(k), 0, len(cost))
                ch = mig.get("chars") if isinstance(mig.get("chars"), dict) else {}
                m["chars"] = {k: True for k in CHARS if CHARS[k] and ch.get(k)}
                m["best"] = _int(mig.get("best"), 0, 3)
                m["bestEndless"] = _int(mig.get("bestEndless"), 0, 200)
                m["runs"] = _int(mig.get("runs"), 0, 100000)
                m["wins"] = _int(mig.get("wins"), 0, m["runs"])
                if mig.get("char") in CHARS:
                    m["char"] = mig["char"]
                if mig.get("diff") in DIFF_MUL:
                    m["diff"] = mig["diff"]
                lo = mig.get("lore") if isinstance(mig.get("lore"), list) else []
                m["lore"] = sorted({x for x in lo if lore_ok(x)})
                _log("migrate", ip, acct, json.dumps(mig, ensure_ascii=False)[:500])
            DB["acct"][acct] = a
            _save()
            _log("new", ip, acct)
            return h.json_out(200, {"ok": True, "acct": acct, "meta": _public(a)})

        if op == "board":   # 12-02 排行榜：不用帳號也能看；有帶帳號就多回自己的名次和暱稱
            acct0 = _norm_acct(d.get("acct"))
            a0 = DB["acct"].get(acct0)
            v = _board_view(_board_load(), acct0 if a0 else None)
            if a0:
                v["myName"] = a0.get("name", "")
                v["myDefault"] = _disp_name(acct0, None)
            return h.json_out(200, {"ok": True, **v})

        if op == "news":   # 12-15 全服廣播：since＝上次拿到的 now；第一次（since=0）只回 now，不補舊的
            since, now_ms = _int(d.get("since"), 0, 10 ** 15), int(time.time() * 1000)
            ev = [e for e in NEWS if e["id"] > since and now_ms - e["id"] < NEWS_TTL_MS] if since else []
            return h.json_out(200, {"ok": True, "now": now_ms, "ev": ev})

        if op == "profile":   # 12-04 玩家社區：用名字查公開的個人資料（不用帳號、不回帳號碼）
            key = _name_key(str(d.get("name", "")).strip())
            hit = next(((k, v) for k, v in DB["acct"].items() if v.get("name") and _name_key(v["name"]) == key), None) if key else None
            if not hit:
                return h.json_out(404, {"error": "找不到這位玩家"})
            k, v = hit
            pm = v["meta"]
            return h.json_out(200, {"ok": True, "name": v["name"], "since": v.get("made", 0), "runs": pm.get("runs", 0), "wins": pm.get("wins", 0),
                                    "best": pm.get("best", 0), "bestEndless": pm.get("bestEndless", 0), "char": pm.get("char", "rookie"), "skin": pm.get("skin", "explorer"),
                                    "codex": sum(len(x) for x in (pm.get("codex") or {}).values() if isinstance(x, list)), "owner": k in DB.get("owners", []), **_comm_media(k, v)})

        if op == "survey_anon":   # 12-05 itch 版／離線版的新手問卷：沒有帳號、不發結晶（結晶記在玩家自己的瀏覽器），只收答案
            if _limited(ip, "survey_anon", 4, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            import hashlib
            vid = str(d.get("vid") or "")[:16]
            q1 = d.get("q1") if d.get("q1") in SV_Q1 else ""
            q2 = []
            for x in (d.get("q2") if isinstance(d.get("q2"), list) else []):
                if x in SV_Q2 and x not in q2:
                    q2.append(x)
            q3 = d.get("q3") if d.get("q3") in SV_Q3 else ""
            text = "".join(ch for ch in str(d.get("text") or "")[:200] if ch >= " " or ch == "\n").strip()
            if not (q1 or q2[:3] or q3 or text):
                return h.json_out(400, {"error": "至少回答一題"})
            cx = d.get("ctx") if isinstance(d.get("ctx"), dict) else {}
            ctx = {"depth": _int(cx.get("depth"), 0, 999), "floor": _int(cx.get("floor"), 0, 9), "diff": (_ids([cx.get("diff")], 1) or [""])[0],
                   "endless": bool(cx.get("endless")), "win": bool(cx.get("win")), "ch": (_ids([cx.get("ch")], 1) or [""])[0], "t": _int(cx.get("t"), 0, 10 ** 6),
                   "lang": (_ids([cx.get("lang")], 1) or [""])[0]}
            rec = {"t": int(time.time()), "u": hashlib.sha256(("sv" + vid + ip).encode()).hexdigest()[:10], "src": "itch" if d.get("src") == "itch" else "local",
                   "q1": q1, "q2": q2[:3], "q3": q3, "text": text, "ctx": ctx}
            try:
                with open(SURVEY_FILE, "a", encoding="utf-8") as fo:
                    fo.write(json.dumps(rec, ensure_ascii=False) + "\n")
            except Exception:
                pass
            return h.json_out(200, {"ok": True})

        acct = _norm_acct(d.get("acct"))
        a = DB["acct"].get(acct)
        if not a:
            if _limited(ip, "bad", 20, 600):
                return h.json_out(429, {"error": "帳號碼錯太多次了，請 10 分鐘後再試"})
            return h.json_out(404, {"error": "找不到這個帳號碼"})
        m = a["meta"]
        now = int(time.time())

        if op == "me":
            return h.json_out(200, {"ok": True, "acct": acct, "meta": _public(a), "name": a.get("name", ""), "nameNext": _name_next(a), "defName": _disp_name(acct, None), **_comm_media(acct, a, True)})

        if op == "buy":
            kind, k = d.get("kind"), d.get("id")
            if kind == "up" and k in UPGRADES:
                lv = m["up"].get(k, 0)
                if lv >= len(UPGRADES[k]):
                    return h.json_out(400, {"error": "已經滿級了", "meta": _public(a)})
                cost = UPGRADES[k][lv]
                if m["crystals"] < cost:
                    return h.json_out(400, {"error": "結晶不足", "meta": _public(a)})
                m["crystals"] -= cost
                m["up"][k] = lv + 1
            elif kind == "ench" and k in ENCH:   # 12-13 附魔：一次最多升 n 級（買得起幾級就升幾級，至少 1 級）
                en = m.setdefault("ench", {}); lv = _int(en.get(k), 0, ENCH_MAX); n = _int(d.get("n"), 1, ENCH_MAX); got = 0
                if lv >= ENCH_MAX:
                    return h.json_out(400, {"error": "已經滿級了", "meta": _public(a)})
                while got < n and lv < ENCH_MAX and m["crystals"] >= _ench_cost(lv):
                    m["crystals"] -= _ench_cost(lv); lv += 1; got += 1
                if not got:
                    return h.json_out(400, {"error": "結晶不足", "meta": _public(a)})
                en[k] = lv
            elif kind == "char" and k in CHARS:
                if not m["chars"].get(k) and CHARS[k]:
                    if m["crystals"] < CHARS[k]:
                        return h.json_out(400, {"error": "結晶不足", "meta": _public(a)})
                    m["crystals"] -= CHARS[k]
                    m["chars"][k] = True
                m["char"] = k
            elif kind == "skin" and k in SKINS:
                cost, cur = SKINS[k]; sk = m.setdefault("skins", {})
                if not sk.get(k) and cost:
                    if cur == "r":
                        if rubies_of(m) < cost:
                            return h.json_out(400, {"error": "紅寶石不足", "meta": _public(a)})
                        m["rubySpent"] = int(m.get("rubySpent", 0)) + cost
                    else:
                        if m["crystals"] < cost:
                            return h.json_out(400, {"error": "結晶不足", "meta": _public(a)})
                        m["crystals"] -= cost
                    sk[k] = True
                m["skin"] = k
            elif kind == "art" and k in ARTIFACTS:   # 12-02 神器：買過就永久擁有，買下後預設開場攜帶
                arts = m.setdefault("arts", {})
                if not arts.get(k):
                    if m["crystals"] < ARTIFACTS[k]:
                        return h.json_out(400, {"error": "結晶不足", "meta": _public(a)})
                    m["crystals"] -= ARTIFACTS[k]
                    arts[k] = True
                m["carry"] = k
            elif kind == "diff" and k in DIFF_UNLOCK:   # 12-01 終焉難度：花紅寶石解鎖
                dd = m.setdefault("diffs", {})
                if not dd.get(k):
                    if rubies_of(m) < DIFF_UNLOCK[k]:
                        return h.json_out(400, {"error": "紅寶石不足", "meta": _public(a)})
                    m["rubySpent"] = int(m.get("rubySpent", 0)) + DIFF_UNLOCK[k]
                    dd[k] = True
                m["diff"] = k
            else:
                return h.json_out(400, {"error": "不認得的項目"})
            _save()
            _log("buy", ip, acct, kind, k, m["crystals"])
            return h.json_out(200, {"ok": True, "meta": _public(a)})

        if op == "merch":   # 12-07 流浪商人：買今天的第 slot 樣貨，放進包包（下一局開局用掉）。價格和貨都由這裡算，玩家送來的只有「第幾樣」
            if _limited(acct, "merch", 30, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if MERCH_TEST_ONLY and "/rogue_shop/" not in str(getattr(h, "headers", {}).get("Referer", "") or ""):
                return h.json_out(400, {"error": "流浪商人還沒開張"})
            st, stock = _merch_state(m), _merch_stock(now)
            slot = _int(d.get("slot"), -1, 99)
            if d.get("day") != st["day"] or not (0 <= slot < len(stock)):
                return h.json_out(400, {"error": "商人已經換貨了，請重新打開看看", "meta": _public(a)})
            it = stock[slot]
            if slot in st["got"]:
                return h.json_out(400, {"error": "這樣今天已經買過了", "meta": _public(a)})
            if len(st["bag"]) >= MERCH_BAG_MAX:
                return h.json_out(400, {"error": "包包滿了，先去冒險用掉再來", "meta": _public(a)})
            if it["kind"] == "w" and any(x.get("k") == "w" for x in st["bag"]):
                return h.json_out(400, {"error": "包包裡已經有一把武器了，先去冒險用掉再來", "meta": _public(a)})
            if m["crystals"] < it["price"]:
                return h.json_out(400, {"error": "結晶不足", "meta": _public(a)})
            m["crystals"] -= it["price"]
            st["got"].append(slot)
            st["bag"].append({"k": it["kind"], "id": it["id"]})
            m["merch"] = st
            _save()
            _log("merch", ip, acct, slot, it["id"], it["price"], m["crystals"])
            return h.json_out(200, {"ok": True, "meta": _public(a)})

        if op == "forge":
            if _limited(acct, "forge", 400, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if not _forge_act(m, d, now):
                return h.json_out(400, {"error": "操作未完成，請確認材料與進度", "meta": _public(a)})
            _save()
            return h.json_out(200, {"ok": True, "meta": _public(a)})
        if op == "farm":   # 12-18 田園：送來的只有「做什麼、第幾塊田、哪一種」，時間和數量都由這裡算
            if _limited(acct, "farm", 400, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            fs, act, cr = _farm_state(m), d.get("act"), FARM["crops"]
            i = _int(d.get("plot"), -1, FARM["max"])
            c = d.get("c") if d.get("c") in cr else None
            got = 0
            if act == "gift":
                if fs["gift"]:
                    return h.json_out(400, {"error": "新手種子已經領過了", "meta": _public(a)})
                for k_, v_ in FARM["gift"].items():
                    _farm_add(fs["seeds"], k_, v_)
                fs["gift"] = 1
            elif act == "plant":
                if not (0 <= i < fs["open"]) or not c:
                    return h.json_out(400, {"error": "這塊田還沒開墾", "meta": _public(a)})
                if fs["plots"][i]:
                    return h.json_out(400, {"error": "這塊田已經種了東西", "meta": _public(a)})
                if fs["seeds"].get(c, 0) < 1:
                    return h.json_out(400, {"error": "沒有這種種子了", "meta": _public(a)})
                fs["seeds"][c] -= 1
                if not fs["seeds"][c]:
                    del fs["seeds"][c]
                fs["plots"][i] = {"c": c, "t": now}
            elif act == "harvest":   # plot＝-1：收全部長好的
                for j in (range(fs["open"]) if i < 0 else [i]):
                    if 0 <= j < fs["open"] and _farm_harvest(fs, j, now):
                        got += 1
                if not got:
                    return h.json_out(400, {"error": "還沒長好", "meta": _public(a)})
            elif act == "open":
                n_ = fs["open"] - FARM["start"]
                if fs["open"] >= FARM["max"]:
                    return h.json_out(400, {"error": "田都開墾完了", "meta": _public(a)})
                cost = FARM["cost"][n_]
                if m["crystals"] < cost:
                    return h.json_out(400, {"error": "結晶不足", "meta": _public(a)})
                m["crystals"] -= cost
                fs["open"] += 1
            elif act == "altar":   # 靈花換一個遺物，放進流浪商人的包包（下一局開場帶上）
                rid_ = d.get("id")
                if not c or not cr[c].get("spirit") or fs["bag"].get(c, 0) < 1:
                    return h.json_out(400, {"error": "倉庫裡沒有這種靈花", "meta": _public(a)})
                if not any(rid_ in MERCHANT[k_][2] for k_ in cr[c]["pool"] if MERCHANT[k_][0] == "r"):
                    return h.json_out(400, {"error": "這朵靈花換不到這個遺物", "meta": _public(a)})
                st_ = _merch_state(m)
                if len(st_["bag"]) >= MERCH_BAG_MAX:
                    return h.json_out(400, {"error": "包包滿了，先去冒險用掉再來", "meta": _public(a)})
                if sum(1 for x in st_["bag"] if x.get("a")) >= FARM["altarMax"]:
                    return h.json_out(400, {"error": "包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來", "meta": _public(a)})
                fs["bag"][c] -= 1
                if not fs["bag"][c]:
                    del fs["bag"][c]
                st_["bag"].append({"k": "r", "id": rid_, "a": 1})
                m["merch"] = st_
            elif act == "cook":   # 12-18 階段 C 料理鍋：用倉庫的作物煮 n 份（一次最多 10 份）
                dk = d.get("id") if d.get("id") in FARM["dishes"] else None
                n_ = _int(d.get("n"), 1, 10)
                if not dk:
                    return h.json_out(400, {"error": "不認得的料理", "meta": _public(a)})
                need = FARM["dishes"][dk]["need"]
                n_ = min(n_, FARM["dishMax"] - fs["dish"].get(dk, 0))
                if n_ < 1:
                    return h.json_out(400, {"error": "這道料理放滿了", "meta": _public(a)})
                if any(fs["bag"].get(k_, 0) < v_ * n_ for k_, v_ in need.items()):
                    return h.json_out(400, {"error": "材料不夠", "meta": _public(a)})
                for k_, v_ in need.items():
                    fs["bag"][k_] -= v_ * n_
                    if not fs["bag"][k_]:
                        del fs["bag"][k_]
                fs["dish"][dk] = fs["dish"].get(dk, 0) + n_
                got = n_
            elif act == "eat":   # 下一局要帶哪一道（空字串＝不帶）
                dk = d.get("id") or ""
                if dk and fs["dish"].get(dk, 0) < 1:
                    return h.json_out(400, {"error": "沒有這道料理", "meta": _public(a)})
                fs["eat"] = dk
            else:
                return h.json_out(400, {"error": "不認得的項目"})
            if act == "cook":
                collection = _forge(m)
                collection["cooked"][dk] = 1
                m["forge"] = collection
            m["farm"] = fs
            _save()
            _log("farm", acct, act, i, c or d.get("id", ""), got, m["crystals"])
            return h.json_out(200, {"ok": True, "got": got, "meta": _public(a)})

        if op == "survey":   # 12-05 新手問卷：答案只當紀錄；不管答什麼都送 SURVEY_GIFT（每個帳號一次）
            if _limited(ip, "survey", 6, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            if a.get("survey"):
                return h.json_out(409, {"error": "已經填過問卷了", "meta": _public(a), "ref": _refcode(acct)})
            q1 = d.get("q1") if d.get("q1") in SV_Q1 else ""
            q2 = []
            for x in (d.get("q2") if isinstance(d.get("q2"), list) else []):
                if x in SV_Q2 and x not in q2:
                    q2.append(x)
            q2 = q2[:3]
            q3 = d.get("q3") if d.get("q3") in SV_Q3 else ""
            text = "".join(ch for ch in str(d.get("text") or "")[:200] if ch >= " " or ch == "\n").strip()
            if not (q1 or q2 or q3 or text):
                return h.json_out(400, {"error": "至少回答一題"})
            cx = d.get("ctx") if isinstance(d.get("ctx"), dict) else {}
            ctx = {"depth": _int(cx.get("depth"), 0, 999), "floor": _int(cx.get("floor"), 0, 9), "diff": (_ids([cx.get("diff")], 1) or [""])[0],
                   "endless": bool(cx.get("endless")), "mana": bool(cx.get("mana")), "win": bool(cx.get("win")), "ex": bool(cx.get("ex")),
                   "ch": (_ids([cx.get("ch")], 1) or [""])[0], "t": _int(cx.get("t"), 0, 10 ** 6), "net": (_ids([cx.get("net")], 1) or [""])[0],
                   "lang": (_ids([cx.get("lang")], 1) or [""])[0], "runs": m.get("runs", 0)}
            import hashlib
            rec = {"t": now, "u": hashlib.sha256(("sv" + acct).encode()).hexdigest()[:10], "q1": q1, "q2": q2, "q3": q3, "text": text, "ctx": ctx}
            try:
                with open(SURVEY_FILE, "a", encoding="utf-8") as fo:
                    fo.write(json.dumps(rec, ensure_ascii=False) + "\n")
            except Exception:
                pass
            a["survey"] = now
            m["crystals"] = min(HOLD_MAX, m["crystals"] + SURVEY_GIFT)
            _save()
            _log("survey", ip, acct, m["crystals"])
            return h.json_out(200, {"ok": True, "gift": SURVEY_GIFT, "meta": _public(a), "ref": _refcode(acct)})

        if op == "refgift":   # 12-05 朋友用分享連結第一次玩：新帳號（建立 24 小時內、局數 ≤ 3）送一次 REF_GIFT，不能用自己的連結
            if _limited(ip, "refgift", 10, 3600):
                return h.json_out(429, {"error": "太頻繁了，請稍後再試"})
            ref = str(d.get("ref") or "").upper()
            if not _re.fullmatch(r"[0-9A-F]{8}", ref):
                return h.json_out(400, {"error": "連結不對"})
            if a.get("refgift"):
                return h.json_out(409, {"error": "已經領過了"})
            if now - int(a.get("made", 0)) > 86400 or m.get("runs", 0) > 3:
                return h.json_out(400, {"error": "只有第一次來玩的新玩家可以領"})
            if ref == _refcode(acct):
                return h.json_out(400, {"error": "不能用自己的連結"})
            a["refgift"] = now; a["refby"] = ref
            m["crystals"] = min(HOLD_MAX, m["crystals"] + REF_GIFT)
            _save()
            try:
                import hashlib
                with open(REF_FILE, "a", encoding="utf-8") as fo:
                    fo.write(json.dumps({"t": now, "ref": ref, "u": hashlib.sha256(("sv" + acct).encode()).hexdigest()[:10]}) + "\n")
            except Exception:
                pass
            _log("refgift", ip, acct, ref)
            return h.json_out(200, {"ok": True, "gift": REF_GIFT, "meta": _public(a)})

        if op == "set":
            if d.get("char") in CHARS and (CHARS[d["char"]] == 0 or m["chars"].get(d["char"])):
                m["char"] = d["char"]
            if diff_ok(m, d.get("diff")):
                m["diff"] = d["diff"]
            if "carry" in d:   # 12-02 開場要不要帶神器（只能選自己買過的；空字串＝不帶）
                c = d.get("carry")
                m["carry"] = c if c in ARTIFACTS and (m.get("arts") or {}).get(c) else ""
            if d.get("skin") in SKINS and (SKINS[d["skin"]][0] == 0 or (m.get("skins") or {}).get(d["skin"])):
                m["skin"] = d["skin"]
            if "armHide" in d:   # 12-13 隱藏盔甲外觀（效果照樣有）
                m["armHide"] = bool(d.get("armHide"))
            if isinstance(d.get("wear"), dict):   # 12-13 盔甲：每個部位只能穿自己擁有的
                own_ = m.get("armor") or {}
                m["wear"] = {k: v for k, v in d["wear"].items() if k in ARMOR_SLOTS and v in ARMOR and own_.get("%s.%s" % (v, k))}
            _save()
            return h.json_out(200, {"ok": True, "meta": _public(a)})

        if op == "armor":   # 12-13 盔甲掉落：王倒下那一刻由遊戲送來（這一局還在跑，或剛結算完 20 局內），伺服器檢查時間和每局件數
            if _limited(acct, "armor", 30, 3600):
                return h.json_out(429, {"error": "太頻繁了"})
            pid = str(d.get("id", "")); st_, _, sl_ = pid.partition(".")
            if st_ not in ARMOR or sl_ not in ARMOR_SLOTS:
                return h.json_out(400, {"error": "沒有這件盔甲", "meta": _public(a)})
            rid = str(d.get("run", ""))[:40]; r = (a.get("runs") or {}).get(rid)
            if r:
                took = now - r["t"]
            else:
                dn = next((x for x in reversed(a.get("done") or []) if x.get("id") == rid), None)
                if not dn or int(dn.get("depth", 0)) < ARMOR[st_]:
                    return h.json_out(400, {"error": "這一局沒有在伺服器登記", "meta": _public(a)})
                took = int(dn.get("took", 0))
            required_mode = {"circuit":"sys", "night":"doom"}.get(st_)
            if required_mode and (r or dn).get("diff") != required_mode:
                return h.json_out(400, {"error":"盔甲模式不符", "meta":_public(a)})
            if took < ARMOR_MIN_S * ARMOR[st_]:
                _log("armor_fast", acct, "%s took=%d" % (pid, took))
                return h.json_out(400, {"error": "這一局太快了，盔甲沒有登記", "meta": _public(a)})
            got_ = a.setdefault("armorRuns", {}); n_ = got_.get(rid, 0)
            if n_ >= 9:
                return h.json_out(400, {"error": "這一局掉太多件了", "meta": _public(a)})
            own_ = m.setdefault("armor", {})
            if not own_.get(pid):
                own_[pid] = 1; got_[rid] = n_ + 1
                for k_ in list(got_)[:-40]:
                    del got_[k_]
                _log("armor", acct, "%s run=%s took=%d" % (pid, rid, took))
                _save()
            return h.json_out(200, {"ok": True, "meta": _public(a)})

        if op == "start":
            if _limited(acct, "start", 60, 3600):
                return h.json_out(429, {"error": "開局太頻繁了"})
            runs = a.setdefault("runs", {})
            for rid in [r for r, v in runs.items() if now - v["t"] > (SYS_TTL if v.get("sys") else RUN_TTL)]:
                if runs[rid].get("sys"):
                    _log("sys_expire", acct, "hold=%s" % runs[rid].get("hold", 0))
                del runs[rid]
            while len(runs) >= 20:
                old_ = [r for r in runs if not runs[r].get("sys")] or list(runs)   # 12-09 先丟一般的局，扣押著結晶的系統局留到最後
                del runs[min(old_, key=lambda r: runs[r]["t"])]
            rid = secrets.token_hex(8)
            diff = d.get("diff") if diff_ok(m, d.get("diff")) else ("hell" if d.get("diff") not in DIFF_MUL or d.get("diff") in DIFF_UNLOCK else "normal")   # unknown (multiplayer guest) -> generous; 終焉沒解鎖的（例如當別人的隊友）照地獄算
            runs[rid] = {"t": now, "ordinal": m.get("runs",0)+1, "mod": bool(d.get("mod")), "diff": diff, "endless": bool(d.get("endless")), "mana": bool(d.get("mana"))}   # 12-03 主人改：究極簡單可以開無盡（結算時不給結晶）
            if d.get("daily") and diff == "normal" and not runs[rid]["endless"] and not runs[rid]["mana"]:   # 12-03 每日挑戰只認普通難度、非無盡、非藍量
                runs[rid]["daily"] = _day_key(now)
            if d.get("merch") and not runs[rid].get("daily"):   # 12-07 流浪商人：包包裡的貨這一局用掉（每日挑戰不帶，所以不清）
                ms_ = m.get("merch")
                if isinstance(ms_, dict) and ms_.get("bag"):
                    runs[rid]["merch"] = len(ms_["bag"])
                    ms_["bag"] = []
            if d.get("dish") and not runs[rid].get("daily"):   # 12-18 階段 C：帶的料理這一局吃掉（每日挑戰不帶）
                fs_ = _farm_state(m)
                if fs_["eat"] and fs_["dish"].get(fs_["eat"], 0) > 0:
                    m["forge"] = _forge(m)
                    runs[rid]["dish"] = fs_["eat"]
                    fs_["dish"][fs_["eat"]] -= 1
                    if not fs_["dish"][fs_["eat"]]:
                        del fs_["dish"][fs_["eat"]]
                        fs_["eat"] = ""
                    m["farm"] = fs_
            hold = 0
            if diff == "sys":   # 12-09 系統模式：一定是無盡、不算藍量和每日；帳號現有的結晶先扣押，那一局成功撤離才還（倒下、放棄、過期都不還）
                for old_rid in [r for r, v in runs.items() if v.get("sys") and r != rid]:   # 還有沒打完的系統局＝放棄它
                    _log("sys_abandon", acct, "hold=%s" % runs[old_rid].get("hold", 0))
                    del runs[old_rid]
                hold = int(m.get("crystals", 0) or 0)
                m["crystals"] = 0
                runs[rid].update({"endless": True, "mana": False, "sys": True, "hold": hold})
                runs[rid].pop("daily", None)
                _log("sys_start", acct, "hold=%d" % hold)
            m["runs"] += 1
            _save()
            return h.json_out(200, {"ok": True, "run": rid, "sys": diff == "sys", "hold": hold, "meta": _public(a)})

        if op == "end":
            runs = a.setdefault("runs", {})
            r = runs.pop(str(d.get("run", "")), None)
            if not r:
                return h.json_out(400, {"error": "這一局沒有在伺服器登記（可能已經結算過）", "meta": _public(a)})
            took = now - r["t"]
            depth = _int(d.get("depth"), 1, 999)
            if not r.get("endless") and not r.get("sys"):   # 12-13 修：一般模式最多 3 層（＋隱藏第 4 關），之前沒擋 → 掛機一小時謊報深度可領 10 億
                depth = min(depth, 4)
            depth_ok = min(depth, took // MIN_FLOOR_S + 1)
            got = _int(d.get("got"), 0, HOLD_MAX if r.get("sys") else RUN_MAX)   # 12-05 主人：每局最多帶回 10 億（排行榜才有得比）；12-09 主人：系統模式不設每局上限（輸了會歸零），照樣受下面依層數算的防作弊上限
            cap = int(run_cap(depth_ok, r["diff"], r["endless"]) * (1.5 if r.get("mana") else 1))   # 12-01 藍量模式結晶 ×1.5
            capped = got > cap or depth_ok < depth
            got = min(got, cap)
            if r["diff"] == "ultra" and r["endless"]:   # 12-03 究極簡單無盡：結算不帶回（12-06 主人：一般模式改成帶回 5 成，client 已經乘過 ULTRA_KEEP，cap 再擋一次）
                got = 0
            elif r["diff"] == "ultra":
                got = min(got, int(cap * ULTRA_KEEP) + 1)
            sys_run, sys_ok, hold_back, sys_loops = bool(r.get("sys")), False, 0, 0
            if sys_run:   # 12-09 系統模式：只有在幽幽之境（第 4 關）撤離才帶得走，扣押的結晶一起還；其他情況＝倒下，這局和扣押的全部歸零
                inf0 = d.get("info") if isinstance(d.get("info"), dict) else {}
                sys_ok = bool(inf0.get("extracted")) and _int(d.get("floor"), 1, 4) == 4 and depth_ok >= 3
                sys_loops = min(_int(d.get("loops"), 0, 999), depth_ok // 3)
                if sys_ok:
                    hold_back = int(r.get("hold", 0) or 0)
                    m["bestSys"] = max(int(m.get("bestSys", 0) or 0), sys_loops)
                else:
                    got = 0
                _log("sys_end", acct, "ok=%s hold=%s got=%s loops=%d depth=%d" % (sys_ok, r.get("hold", 0), got, sys_loops, depth_ok))
            m["crystals"] = min(HOLD_MAX, m["crystals"] + got + hold_back)   # 12-05 主人：帳號最多持有 9000 兆
            a["earned"] = a.get("earned", 0) + got
            st, ms = d.get("st") if isinstance(d.get("st"), dict) else {}, m.setdefault("stats", {})
            ultra = r["diff"] == "ultra"   # 12-03 究極簡單：不累積成就統計、不更新最佳紀錄、不上排行榜（圖鑑照收）
            if ultra:
                st = {}
            for k, capf in STAT_CAP.items():
                v = _int(st.get(k), 0, 10 ** 12)
                if v:
                    ms[k] = ms.get(k, 0) + min(v, int(capf(took, depth_ok)))
            ms["gmask"] = ms.get("gmask", 0) | (_int(st.get("gmask"), 0, 255))
            _forge_rewards(m, r, st, took, depth_ok, _int(d.get("ghostD"), 0, 999))
            seeds_got = _farm_run_seeds(d.get("seeds"), depth_ok, bool(r.get("daily")))   # 12-18 田園：這局撿到的種子（依真的打到的層數設上限）
            if seeds_got:
                fs_ = _farm_state(m)
                for k_, v_ in seeds_got.items():
                    _farm_add(fs_["seeds"], k_, v_)
                m["farm"] = fs_
            cxin = d.get("codex") if isinstance(d.get("codex"), dict) else {}   # 12-02 收藏圖鑑：只收合法格式的 id，每類有上限
            cx = m.setdefault("codex", {})
            for k, lim in CODEX_N.items():
                have = list(cx.get(k) or [])
                for i in _ids(cxin.get(k), lim):
                    if i not in have and len(have) < lim:
                        have.append(i)
                if have:
                    cx[k] = have
            if d.get("win") and not r["endless"] and depth_ok >= 3 and r["diff"] in ("hard", "hell"):
                key = "winsHard" if r["diff"] == "hard" else "winsHell"
                ms[key] = ms.get(key, 0) + 1
            if ultra:
                pass
            elif r["endless"]:
                m["bestEndless"] = max(m["bestEndless"], depth_ok)
            else:
                m["best"] = max(m["best"], min(3, _int(d.get("floor"), 1, 3), depth_ok))
                if d.get("win") and depth_ok >= 3:
                    m["wins"] += 1
            rank = sys_rank = sysl_rank = 0
            try:   # 12-02 排行榜：只記帶回 1 顆以上的局，每個帳號每週只留最好的一局
                if got > 0 and not ultra:
                    b = _board_load()
                    kind = "endless" if r["endless"] else "normal"
                    old = b[kind].get(acct)   # 12-09 主人：系統局進無盡榜也記完整數字（不砍到 10 億）
                    if not old or got > old["got"]:
                        b[kind][acct] = {"got": got, "depth": depth_ok, "diff": r["diff"], "at": int(now)}
                        _board_save(b)
                    rows = sorted(b[kind].items(), key=lambda kv: (-kv[1]["got"], kv[1]["at"]))
                    rank = next((i + 1 for i, (k, _) in enumerate(rows) if k == acct), 0)
                if sys_run and sys_ok:   # 12-09 系統模式：另外兩個榜（單局結晶、撤離時的輪數），每個帳號每週各留最好的一局
                    b = _board_load()
                    rec = {"got": got, "loops": sys_loops, "depth": depth_ok, "at": int(now)}
                    o1, o2 = b["sys"].get(acct), b["sysl"].get(acct)
                    if got > 0 and (not o1 or got > o1["got"]):
                        b["sys"][acct] = rec
                    if sys_loops > 0 and (not o2 or (sys_loops, got) > (o2["loops"], o2["got"])):
                        b["sysl"][acct] = rec
                    _board_save(b)
                    r1 = sorted(b["sys"].items(), key=lambda kv: (-kv[1]["got"], kv[1]["at"]))
                    r2 = sorted(b["sysl"].items(), key=lambda kv: (-kv[1]["loops"], -kv[1]["got"], kv[1]["at"]))
                    sys_rank = next((i + 1 for i, (k, _) in enumerate(r1) if k == acct), 0)
                    sysl_rank = next((i + 1 for i, (k, _) in enumerate(r2) if k == acct), 0)
            except Exception as e:
                _log("board_fail", acct, str(e)[:120])
            rec_g = rec_r = False
            rift_rank = 0
            try:   # 12-15 本週打倒最深的幽幽之王／不存在之物（層數＝打倒那時的層數，一定是 3 的倍數且不超過這局的層數）；刷新就全服廣播
                gd, rd = _int(d.get("ghostD"), 0, 999), _int(d.get("riftD"), 0, 999)
                gd = gd if 3 <= gd <= depth_ok and gd % 3 == 0 else 0
                rd = rd if 3 <= rd <= gd and rd % 3 == 0 else 0   # 不存在之物一定在幽幽之王之後
                if (gd or rd) and not ultra:
                    b = _board_load(); br = b.setdefault("bossRec", {})
                    for kind, dep in (("ghost", gd), ("rift", rd)):
                        old = br.get(kind)
                        if dep and (not old or dep > old["depth"]):
                            br[kind] = {"acct": acct, "depth": dep, "at": int(now)}
                            _news_push(kind, _disp_name(acct, a), dep)
                            if kind == "ghost":
                                rec_g = True
                            else:
                                rec_r = True
                    if rd:   # 12-16 失序世界榜：每個帳號每週留最好的一次（層數深 → 難度高 → 時間短）
                        o3 = b["rift"].get(acct)
                        nrec = {"depth": rd, "diff": r["diff"], "took": int(took), "at": int(now)}
                        if not o3 or _rift_key((acct, nrec)) < _rift_key((acct, o3)):
                            b["rift"][acct] = nrec
                        rift_rank = next((i + 1 for i, (k, _) in enumerate(sorted(b["rift"].items(), key=_rift_key)) if k == acct), 0)
                    if rec_g or rec_r or rd:
                        _board_save(b)
            except Exception as e:
                _log("bossrec_fail", acct, str(e)[:120])
            daily_rank = 0
            try:   # 12-03 每日挑戰：記這個帳號當天最好的一局（通關時間越短越好；沒通關比層數）
                if r.get("daily"):
                    dd = _daily_load(); day = dd.setdefault(r["daily"], {})
                    rec = {"win": bool(d.get("win")) and depth_ok >= 3, "took": int(took), "depth": int(depth_ok), "got": got, "at": int(now)}
                    old = day.get(acct)
                    if not old or _daily_key(rec) < _daily_key(old):
                        day[acct] = rec
                        _daily_save(dd)
                    rows = sorted(day.items(), key=lambda kv: _daily_key(kv[1]))
                    daily_rank = next((i + 1 for i, (k, _) in enumerate(rows) if k == acct), 0)
            except Exception as e:
                _log("daily_fail", acct, str(e)[:120])
            try:   # 12-04 玩家社區：記最近 20 局結算（伺服器量的時間／層數／結晶），發戰績卡只能從這裡挑 → 改不了假
                inf = _run_info(d.get("info"))
                p0 = (inf.get("players") or [{}])[0]
                done = a.setdefault("done", [])
                done.append({"id": str(d.get("run", ""))[:40], "at": int(now), "took": int(took), "depth": int(depth_ok), "floor": _int(d.get("floor"), 1, 4),
                             "win": bool(d.get("win")) and depth_ok >= 3 and not r["endless"], "ext": bool(inf.get("extracted")), "endless": bool(r["endless"]),
                             "diff": r["diff"], "mana": bool(r.get("mana")), "daily": bool(r.get("daily")), "got": int(got), "kills": int(inf.get("kills", 0)),
                             "loop": int(inf.get("loop", 0)), "ch": p0.get("ch", ""), "w": list(p0.get("w") or [])[:2], "mp": len(inf.get("players") or [])})
                del done[:-20]
            except Exception as e:
                _log("done_fail", acct, str(e)[:120])
            _save()
            _log("end", ip, acct, "took=%ds depth=%d/%d got=%s cap=%d%s" % (took, depth_ok, depth, d.get("got"), cap, " CAPPED" if capped else ""))
            try:   # 11-30 這一局的紀錄（種子碼查詢）；寫不進去也不影響結算
                rec = {"at": int(now), "acct": acct, "took": took, "depth": depth_ok, "floor": _int(d.get("floor"), 1, 4), "win": bool(d.get("win")), "endless": r["endless"], "srvDiff": r["diff"], "got": got, "capped": capped}
                rec.update(_run_info(d.get("info")))
                with open(RUNS_FILE, "a", encoding="utf-8") as f:
                    f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            except Exception as e:
                _log("runlog_fail", acct, str(e)[:120])
            return h.json_out(200, {"ok": True, "run": str(d.get("run", ""))[:40], "got": got, "capped": capped, "rank": rank, "dailyRank": daily_rank, "daily": bool(r.get("daily")), "endless": r["endless"], "hold": hold_back, "sysRank": sys_rank, "syslRank": sysl_rank, "recG": rec_g, "recR": rec_r, "riftRank": rift_rank, "seeds": seeds_got, "meta": _public(a)})

        if op == "name":   # 12-02 排行榜暱稱：1～12 字，中英數字底線；空字串＝改回匿名
            if _limited(acct, "name", 10, 86400):
                return h.json_out(429, {"error": "今天改名太多次了，明天再試"})
            n = unicodedata.normalize("NFKC", str(d.get("name", ""))).strip()
            if n and (not NAME_RE.match(n) or any(w in n.lower() for w in NAME_BAD)):
                return h.json_out(400, {"error": "名字只能用 1～12 個中文、英文、數字或底線，也不能有不雅字"})
            old = a.get("name", "")
            if n and _name_key(n) == _name_key(old):   # 一樣的名字（只改大小寫）：直接換、不算改名
                a["name"] = n
                _save()
                return h.json_out(200, {"ok": True, "name": n, "nameNext": _name_next(a), "meta": _public(a)})
            if n and any(_name_key(n) == _name_key(r) or _name_key(r) in _name_key(n) for r in NAME_RESERVED) and acct not in DB.get("owners", []):
                return h.json_out(400, {"error": "這個名字保留給官方，請換一個"})
            if n and _name_owner(_name_key(n), acct):
                return h.json_out(409, {"error": "這個名字已經有人用了，請換一個"})
            nx = _name_next(a)
            if n and old and nx:
                return h.json_out(429, {"error": f"名字 7 天只能改一次，還要 {max(1, math.ceil((nx - now) / 86400))} 天", "nameNext": nx})
            hold = DB.setdefault("nameHold", {})
            for k in [k for k, v in hold.items() if v.get("until", 0) < now]:   # 清掉過期的保留
                del hold[k]
            if old:
                hold[_name_key(old)] = {"acct": acct, "until": now + NAME_HOLD_S}
            if n:
                a["name"] = n
                a["nameAt"] = now
            else:
                a.pop("name", None)
            _save()
            _log("name", ip, acct, n)
            return h.json_out(200, {"ok": True, "name": a.get("name", ""), "meta": _public(a)})

        if op == "lore":
            i = d.get("id")
            if not lore_ok(i):
                return h.json_out(400, {"error": "不認得的紙條"})
            lo = m.setdefault("lore", [])
            if i not in lo:
                r = a.setdefault("runs", {}).get(str(d.get("run", "")))
                if r:
                    if now - r["t"] < 15 or r.get("lore", 0) >= 8:   # 12-06 兩個故事＋羅雯／小克各送一張，一局最多 8
                        return h.json_out(400, {"error": "這一局撿到的紙條太多或太快了", "meta": _public(a)})
                    r["lore"] = r.get("lore", 0) + 1
                elif _limited(acct, "lore_free", 2, 86400):
                    return h.json_out(429, {"error": "稍後再試", "meta": _public(a)})
                lo.append(i)
                lo.sort()
                _save()
                _log("lore", ip, acct, i, len(lo))
            return h.json_out(200, {"ok": True, "meta": _public(a)})

    return h.json_out(404, {"error": "unknown"})
