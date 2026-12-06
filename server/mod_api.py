"""12-03 深淵房間積木模組（封閉測試）伺服器端：邀請碼、存模組、讀模組、遊玩數字、「我想要但做不到」。
abyss_api.handle 看到 /api/abyss/mod/... 就轉給這裡 handle(h, op, d, ip)。
- 邀請碼：MOD_CODES 檔 {"ABYS-XXXX": {"on": true, "uses": 0, "mods": 0}}；主人收回某組就把 on 改 false（或 python mod_api.py revoke <碼>）。
  只記使用次數和做了幾個模組，不記個資；朋友對應名單只在主人電腦 rogue_web/plans/mod_blocks/beta_codes.txt。
- 模組：MOD_DIR/<id>.json {id, code, mod, t, ver, consentLaunch, stats}；只有同一組邀請碼能改。讀取不用邀請碼（分享連結＝方案 A：可試玩、不能進編輯器）。
- 有模組的局不會呼叫帳號的開局／結算 API，所以不可能拿到結晶；這裡也不碰帳號資料。
"""
import base64, json, os, re, secrets, struct, sys, time, hashlib

MOD_DIR = os.environ.get("ABYSS_MODS", "/root/webmap/abyss_mods")
MOD_CODES = os.environ.get("ABYSS_MOD_CODES", "/root/webmap/abyss_beta_codes.json")
WANT_FILE = os.environ.get("ABYSS_MOD_WANT", "/root/webmap/abyss_mod_want.jsonl")
REPORT_FILE = os.environ.get("ABYSS_MOD_REPORTS", "/root/webmap/abyss_mod_reports.jsonl")   # 12-04 檢舉紀錄
NOTIFY = os.environ.get("ABYSS_MOD_NOTIFY", "1") == "1"   # 測試時關掉，不傳 TG
REPORT_WHY = {"nsfw": "不雅／色情", "ip": "侵權（別人的作品）", "hate": "歧視／霸凌", "spam": "廣告／洗版", "other": "其他"}
TICKETS = {}   # 12-04 遊玩數據防造假：開局拿票 {票: (模組編號, 開始時間)}，結算要交回同一張票
CODE_RE = re.compile(r"^ABYS-[A-Z2-9]{4}$")
ID_RE = re.compile(r"^[a-z0-9]{8}$")
ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
BAD = ("幹你", "幹妳", "幹他", "幹拎", "幹林", "操你", "操妳", "操他", "肏", "屄", "屌", "雞巴", "鸡巴", "雞掰", "機掰", "靠北", "靠杯", "他媽", "你媽", "媽的", "婊", "賤人", "智障", "腦殘", "白癡", "白痴", "低能", "去死", "強姦", "性交", "陰莖", "陰道", "色情", "支那", "黑鬼",
       "fuck", "shit", "bitch", "cunt", "nigg", "fag", "rape", "porn", "dick", "pussy", "whore", "slut", "retard", "kys")   # 12-04 加強
CONTACT_RE = re.compile(r"(https?:|www\.|\.(com|net|org|tw|cn|io|gg|me|xyz)\b|discord\.gg|line\s*id|加line|加賴|t\.me|@\w{3,}|\d[\d\s-]{6,}\d)", re.I)   # 12-04 網址、聯絡方式、電話
EVENTS = {"start", "every", "hpBelow", "hurt", "kill", "fire", "bhit", "hitP"}   # 12-04 fire＝每開 N 槍、bhit＝子彈打中敵人（只能用在玩家規則）
W_LOOK = {"pistol", "shotgun", "smg", "rail", "rocket", "flamer", "gatling", "sniper", "bouncer", "frost", "orb", "thunder", "laser", "shuriken", "trident"}
W_FX = {"none", "ice", "fire", "blast", "homing"}
W_COL = {"#ffd25a", "#ff5a5a", "#ff9a3a", "#7aff9a", "#6ae0ff", "#c89aff", "#ffffff"}
W_NUM = {"dmg": (0.5, 30), "rate": (0.5, 12), "count": (1, 6), "spread": (0, 35), "speed": (200, 1400), "size": (3, 12), "range": (200, 1400), "pierce": (0, 5)}
W_DPS = 40
CONDS = {"chance", "hp", "count", "flag", "cvar"}
ACTS = {"bullets", "summon", "heal", "speed", "power", "hit", "say", "flag", "wait", "cset"}
NAME_RE = re.compile(r"^[0-9A-Za-z_\u4e00-\u9fff\u3400-\u4dbf]{1,12}$")   # 跟 abyss_api 的暱稱規則一樣
NAME_BAD = BAD + ("\u5e79\u6797", "\u64cd\u59b3", "\u64cd\u4ed6", "admin", "\u5b98\u65b9", "\u7ba1\u7406\u54e1", "gm")
AV_PRE = {"player", "abyss", "astral", "ember", "engineer", "frost", "inkmiko", "lanternmaid", "lantern", "ninja", "prism", "ranger"}
LIM = {"rules": 12, "conds": 3, "acts": 4, "branches": 4, "bytes": 12000, "mods_per_code": 30}
PLAYER_ONLY = {"kill", "fire", "bhit"}
BOSS_ONLY = {"hitP"}   # 12-05 hit player (boss rules only)
# 12-04 學 GDevelop／Blockly：積木清單直接讀遊戲產生的 mod_spec.json（node tools/mod_spec.js 從 src/16_mods.js 產生，跟遊戲同一份），
# 遊戲加新積木只要重產這個檔、跟 mod_api.py 放同一個資料夾，不用再改這裡。讀不到才用上面寫死的備用清單（不夾參數）。
SPEC_FILE = os.environ.get("ABYSS_MOD_SPEC", os.path.join(os.path.dirname(os.path.abspath(__file__)), "mod_spec.json"))
_SPEC = {"mt": None, "ev": None, "cond": None, "act": None}


def _spec():
    global EVENTS, CONDS, ACTS, PLAYER_ONLY, BOSS_ONLY
    try:
        mt = os.path.getmtime(SPEC_FILE)
    except OSError:
        return None
    if _SPEC["mt"] != mt:
        try:
            s = json.load(open(SPEC_FILE, encoding="utf-8"))
            b = s["blocks"]
            _SPEC.update(mt=mt, ev=b["events"], cond=b["conditions"], act=b["actions"])
            EVENTS, CONDS, ACTS = set(b["events"]), set(b["conditions"]), set(b["actions"])
            PLAYER_ONLY = {k for k, v in b["events"].items() if v.get("onlyFor") == "player"}
            BOSS_ONLY = {k for k, v in b["events"].items() if v.get("onlyFor") == "boss"}
            for k in ("rules", "conds", "acts", "branches"):
                if isinstance(s.get("limits", {}).get(k), int):
                    LIM[k] = s["limits"][k]
        except Exception:
            _SPEC.update(mt=mt, ev=None, cond=None, act=None)
    return _SPEC if _SPEC["ev"] else None


def _clean_block(o, tbl, idk):
    """照規格檔清一個積木：只留認得的參數；數字夾到上下限（算式 {v,k,b}／{op,a,b} 原樣留給遊戲算完再夾）；選項不在清單就用預設；文字過濾"""
    d = tbl[o[idk]]
    out = {idk: o[idk]}
    if o.get("neg") is True:
        out["neg"] = True
    for p in d.get("params", []):
        k, v = p["key"], o.get(p["key"])
        if p["type"] == "number":
            if isinstance(v, dict) and len(v) <= 3:
                out[k] = v
            else:
                x = _f(v, p.get("default", p.get("min", 0)))
                out[k] = max(p.get("min", x), min(p.get("max", x), x))
        elif p["type"] == "choice":
            out[k] = v if v in (p.get("choices") or []) else p.get("default")
        else:
            out[k] = _text(v, 20) or p.get("default", "")
    return out


def _load(p, dflt):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return dflt


def _save(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + ".tmp"
    json.dump(obj, open(tmp, "w", encoding="utf-8"), ensure_ascii=False)
    os.replace(tmp, p)


def _text(s, n):
    s = str(s or "").encode("utf-8", "ignore").decode("utf-8")   # 12-04 Codex 模糊測試：落單的代理字元（\ud800）存檔會出錯 → 先丟掉
    s = re.sub(r"[<>\x00-\x1f]", "", re.sub(r"<[^>]*>", "", str(s or ""))).strip()[:n]
    return "" if any(b in s.lower() for b in BAD) or CONTACT_RE.search(s) else s


def _code_ok(code):
    codes = _load(MOD_CODES, {})
    c = codes.get(code) if isinstance(code, str) and CODE_RE.match(code) else None
    return codes, (c if c and c.get("on") else None)


def clean_weapon(w):
    """12-04 自訂武器：外觀／效果／顏色白名單、數值夾範圍、傷害×射速×發數最多 W_DPS（超過就把傷害調低）"""
    if not isinstance(w, dict):
        return None
    o = {"look": w.get("look") if w.get("look") in W_LOOK else "pistol", "name": _text(w.get("name"), 10) or "自訂武器",
         "color": w.get("color") if w.get("color") in W_COL else "#ffd25a", "fx": w.get("fx") if w.get("fx") in W_FX else "none"}
    for k, (lo, hi) in W_NUM.items():
        try:
            v = float(w.get(k))
        except Exception:
            v = 1.0 if k == "count" else lo
        if v != v:
            v = lo
        o[k] = max(lo, min(hi, v))
    o["count"] = int(round(o["count"]))
    o["pierce"] = int(round(o["pierce"]))
    if o["dmg"] * o["rate"] * o["count"] > W_DPS:
        o["dmg"] = max(0.5, int(W_DPS / (o["rate"] * o["count"]) * 10) / 10)
    return o


def _f(v, d):
    """轉成有限的數字，轉不了就用預設值"""
    try:
        x = float(v)
        return x if x == x and abs(x) != float("inf") else d
    except Exception:
        return d


def validate(m):
    """結構檢查（數值範圍由遊戲裡的檢查器夾）：只收認得的積木、限制數量和大小、文字過濾。不合格回 None。"""
    if not isinstance(m, dict):
        return None
    sp = _spec()   # 12-04 有規格檔就照它的積木清單和參數範圍清（同時更新 EVENTS／CONDS／ACTS／LIM）
    try:   # 12-04 Codex 模糊測試：NaN／Infinity 會存成瀏覽器讀不了的 JSON → 整包拒收
        size = len(json.dumps(m, ensure_ascii=False, allow_nan=False))
    except (ValueError, TypeError):
        return None
    if size > LIM["bytes"]:
        return None
    bs = m.get("boss") if isinstance(m.get("boss"), dict) else {}   # 12-04 boss 不是物件（null、數字、字串）以前會讓伺服器出錯
    rules = m.get("rules")
    if not isinstance(rules, list) or not rules or len(rules) > LIM["rules"]:
        return None
    out = {"format": 1, "name": _text(m.get("name"), 16) or "未命名模組", "desc": _text(m.get("desc"), 40),
           "boss": {"floor": bs.get("floor") if bs.get("floor") in (1, 2, 3) else 1,
                    "hp": max(0.5, min(3.0, _f(bs.get("hp"), 1.0)))}, "rules": []}
    for r in rules:
        if not isinstance(r, dict) or r.get("who") not in ("boss", "player"):
            return None
        on, conds, acts = r.get("on"), r.get("if") or [], r.get("do") or []
        if not isinstance(on, dict) or on.get("e") not in EVENTS or not isinstance(conds, list) or not isinstance(acts, list):
            return None
        if len(conds) > LIM["conds"] or not acts or len(acts) > LIM["acts"]:
            return None
        clean0 = lambda o: {k: (_text(v, 20) if isinstance(v, str) else v) for k, v in o.items() if isinstance(k, str) and len(k) <= 8 and isinstance(v, (int, float, str, dict)) and not (isinstance(v, dict) and len(v) > 3)}
        clean = lambda o: _clean_block(o, sp["act"], "a") if sp else clean0(o)
        cleanc = lambda o: _clean_block(o, sp["cond"], "c") if sp else clean0(o)
        one_ok = lambda c: isinstance(c, dict) and (c.get("c") in CONDS or (c.get("c") == "any" and isinstance(c.get("of"), list) and 0 < len(c["of"]) <= LIM["conds"] and all(isinstance(x, dict) and x.get("c") in CONDS for x in c["of"])))   # 12-03 any＝或（只一層）
        ok_c = lambda L: isinstance(L, list) and len(L) <= LIM["conds"] and all(one_ok(c) for c in L)
        clean_c = lambda c: {"c": "any", "of": [cleanc(x) for x in c["of"]], "neg": bool(c.get("neg"))} if c.get("c") == "any" else cleanc(c)
        ok_a = lambda L: isinstance(L, list) and len(L) <= LIM["acts"] and all(isinstance(a, dict) and a.get("a") in ACTS for a in L)   # 分支裡不准再放分支（ACTS 沒有 if）
        if not ok_c(conds):
            return None
        do = []
        for a in acts:   # 12-03 分支 { a: "if", if: [...], do: [...], else: [...] }，每條規則最多 4 個、只一層
            if isinstance(a, dict) and a.get("a") == "if":
                b_if, b_do, b_else = a.get("if") or [], a.get("do") or [], a.get("else") or []
                if not (ok_c(b_if) and ok_a(b_do) and ok_a(b_else)) or not (b_do or b_else):
                    return None
                do.append({"a": "if", "if": [clean_c(c) for c in b_if], "do": [clean(x) for x in b_do], "else": [clean(x) for x in b_else]})
            elif isinstance(a, dict) and a.get("a") == "repeat":   # 12-03 重複 N 次（只一層）
                r_do = a.get("do") or []
                if not ok_a(r_do) or not r_do:
                    return None
                do.append({"a": "repeat", "n": a.get("n") if isinstance(a.get("n"), (int, float, dict)) else 1, "do": [clean(x) for x in r_do]})
            elif isinstance(a, dict) and a.get("a") in ACTS:
                do.append(clean(a))
            else:
                return None
        if sum(1 for a in do if a["a"] in ("if", "repeat")) > LIM["branches"]:
            return None
        if on.get("e") in PLAYER_ONLY and r["who"] != "player":
            return None
        if on.get("e") in BOSS_ONLY and r["who"] != "boss":
            return None
        out["rules"].append({"who": r["who"], "on": _clean_block(on, sp["ev"], "e") if sp else clean0(on), "if": [clean_c(c) for c in conds], "do": do})
    w = clean_weapon(m.get("weapon"))
    if w:
        out["weapon"] = w
    return out


def clean_av(av):
    """12-04 頭像：p:<造型> 或 32×32 的 PNG（data URL，最多 6KB）。其他一律拒收。"""
    av = str(av or "")
    if av.startswith("p:"):
        return av if av[2:] in AV_PRE else None
    pre = "data:image/png;base64,"
    if not av.startswith(pre) or len(av) > 8200:
        return None
    try:
        raw = base64.b64decode(av[len(pre):], validate=True)
    except Exception:
        return None
    if len(raw) < 24 or len(raw) > 6000 or raw[:8] != b"\x89PNG\r\n\x1a\n" or raw[12:16] != b"IHDR":
        return None
    w, hh = struct.unpack(">II", raw[16:24])
    return av if (w, hh) == (32, 32) else None


def handle(h, op, d, ip):
    now = int(time.time())
    if not isinstance(d, dict):   # 12-04 Codex 模糊測試：送來的不是物件（null、陣列、數字）以前會 500
        return h.json_out(400, {"error": "格式不對"})
    if op == "mod/code":
        codes, c = _code_ok(str(d.get("code", "")).strip().upper())
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        c["uses"] = c.get("uses", 0) + 1
        _save(MOD_CODES, codes)
        return h.json_out(200, {"ok": True})
    if op == "mod/save":
        code = str(d.get("code", "")).strip().upper()
        codes, c = _code_ok(code)
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        via = "editor" if d.get("via") == "editor" else "api"   # 12-03 主人：封閉測試開放 Agent 接口；記來源，收錄進正式版時可以把 api 做的分開審或整批排除
        m = validate(d.get("mod"))
        if not m:
            return h.json_out(400, {"error": "模組格式不對（積木太多或有不認得的積木）"})
        mid = str(d.get("id", ""))
        if mid:
            if not ID_RE.match(mid):
                return h.json_out(400, {"error": "編號不對"})
            old = _load(os.path.join(MOD_DIR, mid + ".json"), None)
            if not old or old.get("code") != code:
                return h.json_out(403, {"error": "只能改自己做的模組"})
            old.update({"mod": m, "t": now, "ver": old.get("ver", 1) + 1, "consentLaunch": bool(d.get("consent", True)), "via": via, "apiTouched": old.get("apiTouched", False) or via == "api"})
            _save(os.path.join(MOD_DIR, mid + ".json"), old)
            return h.json_out(200, {"ok": True, "id": mid})
        if c.get("mods", 0) >= LIM["mods_per_code"]:
            return h.json_out(429, {"error": f"每組邀請碼最多存 {LIM['mods_per_code']} 個模組"})
        mid = "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(8))
        _save(os.path.join(MOD_DIR, mid + ".json"), {"id": mid, "code": code, "mod": m, "t": now, "made": now, "ver": 1, "consentLaunch": bool(d.get("consent", True)), "via": via, "apiTouched": via == "api",
                                                       "stats": {"plays": 0, "wins": 0, "sec": 0, "devs": []}})
        c["mods"] = c.get("mods", 0) + 1
        _save(MOD_CODES, codes)
        return h.json_out(200, {"ok": True, "id": mid})
    if op == "mod/list":   # 12-03 給 Agent／自己看：這組邀請碼存過的模組
        code = str(d.get("code", "")).strip().upper()
        codes, c = _code_ok(code)
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        out = []
        for f in sorted(os.listdir(MOD_DIR)) if os.path.isdir(MOD_DIR) else []:
            x = _load(os.path.join(MOD_DIR, f), None)
            if x and x.get("code") == code:
                s = x.get("stats", {})
                out.append({"id": x["id"], "name": x["mod"].get("name", ""), "ver": x.get("ver", 1), "via": x.get("via", "editor"), "plays": s.get("plays", 0), "players": len(s.get("devs", [])), "t": x.get("t", 0), "hidden": bool(x.get("hidden"))})
        out.sort(key=lambda m: -m["t"])   # 12-04 最近改的排前面（我的模組列表）
        return h.json_out(200, {"ok": True, "mods": out})
    if op == "mod/get":
        mid = str(d.get("id", ""))
        x = _load(os.path.join(MOD_DIR, mid + ".json"), None) if ID_RE.match(mid) else None
        if not x:
            return h.json_out(404, {"error": "找不到這個模組"})
        if x.get("hidden") and str(d.get("code", "")).strip().upper() != x.get("code"):   # 12-04 被檢舉的先隱藏（作者自己還看得到、改得到）
            return h.json_out(403, {"error": "這個模組被檢舉了，暫時隱藏，等管理員看過"})
        s = x.get("stats", {})
        cc = _load(MOD_CODES, {}).get(x.get("code"), {}) or {}
        author = cc.get("name", "")   # 12-03 作者名用這組邀請碼目前取的名字（改名會跟著變）
        return h.json_out(200, {"ok": True, "mod": x["mod"], "hidden": bool(x.get("hidden")), "author": author, "authorAv": cc.get("av", ""), "plays": s.get("plays", 0), "players": len(s.get("devs", [])),
                                "clear": round(100 * s.get("wins", 0) / max(1, s.get("plays", 0))), "avgSec": round(s.get("sec", 0) / max(1, s.get("plays", 0)))})
    if op == "mod/play":   # 只記數字：遊玩次數、不重複玩過人數（裝置碼的雜湊，最多 5000 個）、通關次數、總秒數
        mid = str(d.get("id", ""))
        p = os.path.join(MOD_DIR, mid + ".json")
        x = _load(p, None) if ID_RE.match(mid) else None
        if not x:
            return h.json_out(404, {"error": "找不到這個模組"})
        tk = TICKETS.pop(str(d.get("tk", "")), None)   # 12-04 沒有開局票、票不是這個模組的、或時間對不上 → 不算
        sec = max(0, min(3600, int(_f(d.get("sec"), 0))))
        if not tk or tk[0] != mid or sec > time.time() - tk[1] + 10:
            return h.json_out(200, {"ok": True, "counted": False})
        s = x.setdefault("stats", {"plays": 0, "wins": 0, "sec": 0, "devs": []})
        s["plays"] += 1
        s["wins"] += 1 if d.get("win") else 0
        s["sec"] += sec
        dev = hashlib.sha256(("abyssmod:" + str(d.get("dev", ""))[:32]).encode()).hexdigest()[:12]
        if dev not in s["devs"] and len(s["devs"]) < 5000:
            s["devs"].append(dev)
        _save(p, x)
        return h.json_out(200, {"ok": True})
    if op == "mod/start":   # 12-04 開局票：試玩開始時拿，結算 mod/play 交回才算一局（擋直接灌數字）
        mid = str(d.get("id", ""))
        if not ID_RE.match(mid) or not os.path.exists(os.path.join(MOD_DIR, mid + ".json")):
            return h.json_out(404, {"error": "找不到這個模組"})
        if len(TICKETS) > 5000:
            for k in [k for k, v in TICKETS.items() if time.time() - v[1] > 7200]:
                TICKETS.pop(k, None)
        tk = secrets.token_hex(8)
        TICKETS[tk] = (mid, time.time())
        return h.json_out(200, {"ok": True, "tk": tk})
    if op == "mod/report":   # 12-04 檢舉：記下來、模組先隱藏、通知主人 TG；主人用 python3 mod_api.py unhide／hide／del <編號> 處理
        mid = str(d.get("id", ""))
        p = os.path.join(MOD_DIR, mid + ".json")
        x = _load(p, None) if ID_RE.match(mid) else None
        if not x:
            return h.json_out(404, {"error": "找不到這個模組"})
        why = d.get("why") if d.get("why") in REPORT_WHY else "other"
        note = _text(d.get("text"), 100)
        os.makedirs(os.path.dirname(REPORT_FILE), exist_ok=True)
        open(REPORT_FILE, "a", encoding="utf-8").write(json.dumps({"t": now, "id": mid, "why": why, "text": note, "ip": hashlib.sha256(("r:" + ip).encode()).hexdigest()[:10]}, ensure_ascii=False) + "\n")
        first = not x.get("hidden")
        x["hidden"] = True
        x["reports"] = x.get("reports", 0) + 1
        _save(p, x)
        if NOTIFY and first:
            try:
                import threading, webgame_notify
                msg = ("🚩 積木模組被檢舉，已先隱藏\n模組：%s（%s）\n原因：%s%s\n處理：ssh 進 VPS，cd /root/webmap\n  看內容 python3 mod_api.py show %s\n  沒問題 python3 mod_api.py unhide %s\n  刪掉 python3 mod_api.py del %s"
                       % (x["mod"].get("name", ""), mid, REPORT_WHY[why], ("：" + note) if note else "", mid, mid, mid))
                threading.Thread(target=webgame_notify.send, args=(msg,), daemon=True).start()
            except Exception:
                pass
        return h.json_out(200, {"ok": True})
    if op == "mod/name":   # 12-03 創作者自己取名（沿用遊戲暱稱規則：1～12 個中英數字或底線、擋不雅字），存在這組邀請碼底下
        codes, c = _code_ok(str(d.get("code", "")).strip().upper())
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        name = str(d.get("name", "")).strip()
        if not NAME_RE.match(name) or any(b in name.lower() for b in NAME_BAD) or CONTACT_RE.search(name):
            return h.json_out(400, {"error": "名字要 1～12 個中英文、數字或底線，不能有不雅字"})
        c["name"] = name
        _save(MOD_CODES, codes)
        return h.json_out(200, {"ok": True, "name": name})
    if op == "mod/me":   # 這組碼目前的創作者名字
        codes, c = _code_ok(str(d.get("code", "")).strip().upper())
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        return h.json_out(200, {"ok": True, "name": c.get("name", ""), "av": c.get("av", "")})
    if op == "mod/avatar":   # 12-04 創作者頭像（主人移除：python3 mod_api.py rmav <碼>）
        codes, c = _code_ok(str(d.get("code", "")).strip().upper())
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        av = clean_av(d.get("av"))
        if not av:
            return h.json_out(400, {"error": "頭像格式不對（要 32×32 的圖）"})
        c["av"] = av
        _save(MOD_CODES, codes)
        return h.json_out(200, {"ok": True, "av": av})
    if op == "mod/want":   # RISKS_PLAN 第 12 項：「我想要但做不到」
        t = _text(d.get("text"), 200)
        if not t:
            return h.json_out(400, {"error": "沒有內容"})
        os.makedirs(os.path.dirname(WANT_FILE), exist_ok=True)
        open(WANT_FILE, "a", encoding="utf-8").write(json.dumps({"t": now, "code": str(d.get("code", ""))[:9], "text": t}, ensure_ascii=False) + "\n")
        return h.json_out(200, {"ok": True})
    return h.json_out(404, {"error": "unknown"})


def make_codes(n=20):
    """產生 n 組邀請碼（例 ABYS-7K2M，排除易混字）"""
    codes = set()
    while len(codes) < n:
        codes.add("ABYS-" + "".join(secrets.choice(ALPHA) for _ in range(4)))
    return sorted(codes)


if __name__ == "__main__":   # 主人用：python3 mod_api.py revoke ABYS-XXXX ／ list ／ init <碼檔>
    cmd = sys.argv[1] if len(sys.argv) > 1 else "list"
    codes = _load(MOD_CODES, {})
    if cmd == "revoke":
        codes[sys.argv[2]]["on"] = False; _save(MOD_CODES, codes); print("revoked", sys.argv[2])
    elif cmd in ("hide", "unhide", "del", "show"):   # 12-04 檢舉處理
        p = os.path.join(MOD_DIR, sys.argv[2] + ".json"); x = _load(p, None)
        if not x: print("找不到"); sys.exit(1)
        if cmd == "show": print(json.dumps(x, ensure_ascii=False, indent=1)[:4000])
        elif cmd == "del": os.makedirs(MOD_DIR + "_removed", exist_ok=True); os.replace(p, os.path.join(MOD_DIR + "_removed", sys.argv[2] + ".json")); print("removed (moved to abyss_mods_removed)")
        else: x["hidden"] = cmd == "hide"; _save(p, x); print(cmd, sys.argv[2])
    elif cmd == "reports":
        for l in open(REPORT_FILE, encoding="utf-8").read().splitlines()[-30:]: print(l)
    elif cmd == "rmav":   # 12-04 移除某組碼的頭像
        codes.get(sys.argv[2].strip().upper(), {}).pop("av", None); _save(MOD_CODES, codes); print("avatar removed", sys.argv[2])
    elif cmd == "init":
        for c in open(sys.argv[2], encoding="utf-8").read().split():
            if CODE_RE.match(c): codes.setdefault(c, {"on": True, "uses": 0, "mods": 0})
        _save(MOD_CODES, codes); print(len(codes), "codes")
    else:
        for k, v in sorted(codes.items()): print(k, v)
        print("mods:", len([f for f in os.listdir(MOD_DIR)] if os.path.isdir(MOD_DIR) else []))
