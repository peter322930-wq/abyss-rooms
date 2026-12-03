"""12-03 深淵房間積木模組（封閉測試）伺服器端：邀請碼、存模組、讀模組、遊玩數字、「我想要但做不到」。
abyss_api.handle 看到 /api/abyss/mod/... 就轉給這裡 handle(h, op, d, ip)。
- 邀請碼：MOD_CODES 檔 {"ABYS-XXXX": {"on": true, "uses": 0, "mods": 0}}；主人收回某組就把 on 改 false（或 python mod_api.py revoke <碼>）。
  只記使用次數和做了幾個模組，不記個資；朋友對應名單只在主人電腦 rogue_web/plans/mod_blocks/beta_codes.txt。
- 模組：MOD_DIR/<id>.json {id, code, mod, t, ver, consentLaunch, stats}；只有同一組邀請碼能改。讀取不用邀請碼（分享連結＝方案 A：可試玩、不能進編輯器）。
- 有模組的局不會呼叫帳號的開局／結算 API，所以不可能拿到結晶；這裡也不碰帳號資料。
"""
import json, os, re, secrets, sys, time, hashlib

MOD_DIR = os.environ.get("ABYSS_MODS", "/root/webmap/abyss_mods")
MOD_CODES = os.environ.get("ABYSS_MOD_CODES", "/root/webmap/abyss_beta_codes.json")
WANT_FILE = os.environ.get("ABYSS_MOD_WANT", "/root/webmap/abyss_mod_want.jsonl")
CODE_RE = re.compile(r"^ABYS-[A-Z2-9]{4}$")
ID_RE = re.compile(r"^[a-z0-9]{8}$")
ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
BAD = ("幹你", "幹妳", "操你", "屄", "屌", "雞巴", "鸡巴", "肉", "婊", "fuck", "shit", "bitch", "cunt", "nigg")
EVENTS = {"start", "every", "hpBelow", "hurt", "kill"}
CONDS = {"chance", "hp", "count", "flag", "cvar"}
ACTS = {"bullets", "summon", "heal", "speed", "power", "hit", "say", "flag", "wait", "cset"}
NAME_RE = re.compile(r"^[0-9A-Za-z_\u4e00-\u9fff\u3400-\u4dbf]{1,12}$")   # 跟 abyss_api 的暱稱規則一樣
NAME_BAD = BAD + ("\u5e79\u6797", "\u64cd\u59b3", "\u64cd\u4ed6", "admin", "\u5b98\u65b9", "\u7ba1\u7406\u54e1", "gm")
LIM = {"rules": 12, "conds": 3, "acts": 4, "branches": 4, "bytes": 12000, "mods_per_code": 30}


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
    s = re.sub(r"[<>\x00-\x1f]", "", re.sub(r"<[^>]*>", "", str(s or ""))).strip()[:n]
    return "" if any(b in s.lower() for b in BAD) else s


def _code_ok(code):
    codes = _load(MOD_CODES, {})
    c = codes.get(code) if isinstance(code, str) and CODE_RE.match(code) else None
    return codes, (c if c and c.get("on") else None)


def validate(m):
    """結構檢查（數值範圍由遊戲裡的檢查器夾）：只收認得的積木、限制數量和大小、文字過濾。不合格回 None。"""
    if not isinstance(m, dict) or len(json.dumps(m, ensure_ascii=False)) > LIM["bytes"]:
        return None
    rules = m.get("rules")
    if not isinstance(rules, list) or not rules or len(rules) > LIM["rules"]:
        return None
    out = {"format": 1, "name": _text(m.get("name"), 16) or "未命名模組", "desc": _text(m.get("desc"), 40),
           "boss": {"floor": m.get("boss", {}).get("floor") if m.get("boss", {}).get("floor") in (1, 2, 3) else 1,
                    "hp": max(0.5, min(3.0, float(m.get("boss", {}).get("hp") or 1)))}, "rules": []}
    for r in rules:
        if not isinstance(r, dict) or r.get("who") not in ("boss", "player"):
            return None
        on, conds, acts = r.get("on"), r.get("if") or [], r.get("do") or []
        if not isinstance(on, dict) or on.get("e") not in EVENTS or not isinstance(conds, list) or not isinstance(acts, list):
            return None
        if len(conds) > LIM["conds"] or not acts or len(acts) > LIM["acts"]:
            return None
        clean = lambda o: {k: (_text(v, 20) if isinstance(v, str) else v) for k, v in o.items() if isinstance(k, str) and len(k) <= 8 and isinstance(v, (int, float, str, dict)) and not (isinstance(v, dict) and len(v) > 3)}
        one_ok = lambda c: isinstance(c, dict) and (c.get("c") in CONDS or (c.get("c") == "any" and isinstance(c.get("of"), list) and 0 < len(c["of"]) <= LIM["conds"] and all(isinstance(x, dict) and x.get("c") in CONDS for x in c["of"])))   # 12-03 any＝或（只一層）
        ok_c = lambda L: isinstance(L, list) and len(L) <= LIM["conds"] and all(one_ok(c) for c in L)
        clean_c = lambda c: {"c": "any", "of": [clean(x) for x in c["of"]], "neg": bool(c.get("neg"))} if c.get("c") == "any" else clean(c)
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
        out["rules"].append({"who": r["who"], "on": clean(on), "if": [clean_c(c) for c in conds], "do": do})
    return out


def handle(h, op, d, ip):
    now = int(time.time())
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
                out.append({"id": x["id"], "name": x["mod"].get("name", ""), "ver": x.get("ver", 1), "via": x.get("via", "editor"), "plays": s.get("plays", 0), "players": len(s.get("devs", []))})
        return h.json_out(200, {"ok": True, "mods": out})
    if op == "mod/get":
        mid = str(d.get("id", ""))
        x = _load(os.path.join(MOD_DIR, mid + ".json"), None) if ID_RE.match(mid) else None
        if not x:
            return h.json_out(404, {"error": "找不到這個模組"})
        s = x.get("stats", {})
        author = (_load(MOD_CODES, {}).get(x.get("code"), {}) or {}).get("name", "")   # 12-03 作者名用這組邀請碼目前取的名字（改名會跟著變）
        return h.json_out(200, {"ok": True, "mod": x["mod"], "author": author, "plays": s.get("plays", 0), "players": len(s.get("devs", [])),
                                "clear": round(100 * s.get("wins", 0) / max(1, s.get("plays", 0))), "avgSec": round(s.get("sec", 0) / max(1, s.get("plays", 0)))})
    if op == "mod/play":   # 只記數字：遊玩次數、不重複玩過人數（裝置碼的雜湊，最多 5000 個）、通關次數、總秒數
        mid = str(d.get("id", ""))
        p = os.path.join(MOD_DIR, mid + ".json")
        x = _load(p, None) if ID_RE.match(mid) else None
        if not x:
            return h.json_out(404, {"error": "找不到這個模組"})
        s = x.setdefault("stats", {"plays": 0, "wins": 0, "sec": 0, "devs": []})
        s["plays"] += 1
        s["wins"] += 1 if d.get("win") else 0
        s["sec"] += max(0, min(3600, int(d.get("sec") or 0)))
        dev = hashlib.sha256(("abyssmod:" + str(d.get("dev", ""))[:32]).encode()).hexdigest()[:12]
        if dev not in s["devs"] and len(s["devs"]) < 5000:
            s["devs"].append(dev)
        _save(p, x)
        return h.json_out(200, {"ok": True})
    if op == "mod/name":   # 12-03 創作者自己取名（沿用遊戲暱稱規則：1～12 個中英數字或底線、擋不雅字），存在這組邀請碼底下
        codes, c = _code_ok(str(d.get("code", "")).strip().upper())
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        name = str(d.get("name", "")).strip()
        if not NAME_RE.match(name) or any(b in name.lower() for b in NAME_BAD):
            return h.json_out(400, {"error": "名字要 1～12 個中英文、數字或底線，不能有不雅字"})
        c["name"] = name
        _save(MOD_CODES, codes)
        return h.json_out(200, {"ok": True, "name": name})
    if op == "mod/me":   # 這組碼目前的創作者名字
        codes, c = _code_ok(str(d.get("code", "")).strip().upper())
        if not c:
            return h.json_out(403, {"error": "邀請碼不對，或已經收回了"})
        return h.json_out(200, {"ok": True, "name": c.get("name", "")})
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
    elif cmd == "init":
        for c in open(sys.argv[2], encoding="utf-8").read().split():
            if CODE_RE.match(c): codes.setdefault(c, {"on": True, "uses": 0, "mods": 0})
        _save(MOD_CODES, codes); print(len(codes), "codes")
    else:
        for k, v in sorted(codes.items()): print(k, v)
        print("mods:", len([f for f in os.listdir(MOD_DIR)] if os.path.isdir(MOD_DIR) else []))
