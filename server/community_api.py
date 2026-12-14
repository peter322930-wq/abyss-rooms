"""12-04 深淵房間 玩家社區：戰績牆（發文一定要有圖＝戰績卡，可附 100 字）、讚、刪自己的、檢舉（3 次自動隱藏＋通知主人）。
不做回覆（主人定）。帳號、名字都用 abyss_api 的（A＝abyss_api 模組，呼叫時已經拿著 A.lock）。
戰績只能從伺服器記下的最近 20 局（帳號的 done）挑，所以改不了假；圖片是玩家瀏覽器畫好的 PNG，伺服器只檢查格式不重新轉檔。

主人管理（ssh 進 VPS，cd /root/webmap）：
  python3 community_api.py list            最近 30 篇（含被隱藏的）
  python3 community_api.py reports         檢舉紀錄
  python3 community_api.py hide <編號>      隱藏
  python3 community_api.py unhide <編號>    取消隱藏、檢舉歸零
  python3 community_api.py del <編號>       刪掉（連圖）
  python3 community_api.py news <名字> <圖.png> <文字.txt>      開發者公告（只限管理員帳號）
  python3 community_api.py newsedit <編號> <文字.txt> [新圖.png]  改開發者公告
"""
import base64, hashlib, json, os, re, secrets, sqlite3, struct, sys, time, zlib

DB_FILE = os.environ.get("ABYSS_COMM_DB", "/root/webmap/community.db")
IMG_DIR = os.environ.get("ABYSS_COMM_IMG", "/root/wujie-site/comm_img")   # 網址 /intro/comm_img/<編號>.png
IMG_URL = os.environ.get("ABYSS_COMM_IMG_URL", "/intro/comm_img/")
REPORT_FILE = os.environ.get("ABYSS_COMM_REPORTS", "/root/webmap/community_reports.jsonl")
NOTIFY = os.environ.get("ABYSS_COMM_NOTIFY", "1") == "1"
SITE = os.environ.get("ABYSS_COMM_SITE", "https://abyss.wujiegames.com")
COMM_PAGE = os.environ.get("ABYSS_COMM_PAGE", "/community/")   # 12-04 正式開放：abyss.wujiegames.com/community/
POSTS_PER_DAY, TEXT_MAX, HIDE_AT = 10, 100, 3
NEWS_MAX = 400   # 12-06 開發者公告的文字上限（只有主人帳號、從 VPS 指令發）
AV_SIZE, BG_SIZE = (256, 256), (900, 300)   # 12-04 第三階段：頭像 256×256、名片背景 900×300（瀏覽器先裁好）
MEDIA_PER_DAY = 10
IMG_MAX_BYTES, IMG_MAX_W, IMG_MAX_H = 800_000, 1280, 1280
ID_RE = re.compile(r"^[a-z0-9]{10}$")
REPORT_WHY = {"nsfw": "不雅／色情", "ip": "侵權", "hate": "歧視／霸凌", "spam": "廣告／洗版", "cheat": "假戰績", "other": "其他"}
CONTACT2 = re.compile(r"(line|賴|ig|instagram|fb|facebook|telegram|tg|微信|wechat|qq|dc|discord)\s*(id)?\s*[:：]?\s*[A-Za-z0-9_.@-]{4,}|加我", re.I)   # 12-04 社區另外擋「加我 line xxx」這種
# 12-14 主人：「讓大家都能發影片」。影片跟著一局戰績發（跟截圖一樣），封面＝瀏覽器從影片抓一格畫成 PNG（走原本的 PNG 檢查）。
# VPS 只有 20GB 硬碟、1 核 1GB、沒有 ffmpeg → 不轉檔，只檢查格式、大小、長度（mp4/mov 讀 mvhd），全部影片加起來有上限。
VID_MAX_BYTES, VID_MAX_S, VID_PER_DAY = 15_000_000, 60, 3
VID_TOTAL_MAX, VID_DISK_MIN = 3_000_000_000, 1_500_000_000   # 全站影片最多 3GB；硬碟剩不到 1.5GB 就先不收
VID_EXT = {"video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov"}
PNG_OK_CHUNKS = {b"IHDR", b"PLTE", b"IDAT", b"IEND", b"tRNS", b"sRGB", b"gAMA", b"pHYs", b"cHRM", b"iCCP", b"sBIT", b"bKGD"}

_con = None


def db():
    global _con
    if _con is None:
        os.makedirs(os.path.dirname(DB_FILE) or ".", exist_ok=True)
        _con = sqlite3.connect(DB_FILE, check_same_thread=False)
        _con.executescript("""
        CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, acct TEXT, run TEXT, at INTEGER, text TEXT, stats TEXT,
            likes INTEGER DEFAULT 0, reports INTEGER DEFAULT 0, hidden INTEGER DEFAULT 0, UNIQUE(acct, run));
        CREATE INDEX IF NOT EXISTS posts_at ON posts(at);
        CREATE TABLE IF NOT EXISTS likes(post TEXT, acct TEXT, PRIMARY KEY(post, acct));
        CREATE TABLE IF NOT EXISTS reports(post TEXT, who TEXT, PRIMARY KEY(post, who));
        CREATE TABLE IF NOT EXISTS ureports(acct TEXT, who TEXT, PRIMARY KEY(acct, who));
        CREATE TABLE IF NOT EXISTS uhide(acct TEXT PRIMARY KEY, at INTEGER);
        CREATE TABLE IF NOT EXISTS friends(a TEXT, b TEXT, at INTEGER, PRIMARY KEY(a, b));
        CREATE TABLE IF NOT EXISTS freqs(frm TEXT, too TEXT, at INTEGER, PRIMARY KEY(frm, too));
        CREATE TABLE IF NOT EXISTS blocks(a TEXT, b TEXT, PRIMARY KEY(a, b));
        """)
        _con.commit()
    return _con


def png_size(raw):
    """回 PNG 的 (寬, 高)，不檢查範圍；格式不乾淨回 None"""
    return png_ok(raw, any_size=True)


def png_ok(raw, any_size=False):
    """只收乾淨的 PNG：檔頭對、每個區塊 CRC 對、只有圖片用的區塊、IEND 之後沒有東西、尺寸在範圍內。回 (寬, 高) 或 None"""
    if len(raw) < 60 or len(raw) > IMG_MAX_BYTES or raw[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    i, size, seen_end = 8, None, False
    while i + 12 <= len(raw):
        n = struct.unpack(">I", raw[i:i + 4])[0]
        typ = raw[i + 4:i + 8]
        if i + 12 + n > len(raw) or typ not in PNG_OK_CHUNKS:
            return None
        body = raw[i + 8:i + 8 + n]
        if struct.unpack(">I", raw[i + 8 + n:i + 12 + n])[0] != (zlib.crc32(typ + body) & 0xFFFFFFFF):
            return None
        if typ == b"IHDR":
            if n != 13 or size is not None:
                return None
            size = struct.unpack(">II", body[:8])
        i += 12 + n
        if typ == b"IEND":
            seen_end = True
            break
    if not seen_end or i != len(raw) or not size:
        return None
    w, hh = size
    if any_size:
        return (w, hh)
    return (w, hh) if 200 <= w <= IMG_MAX_W and 120 <= hh <= IMG_MAX_H else None


def _data_png(s):
    pre = "data:image/png;base64,"
    s = str(s or "")
    try:
        return base64.b64decode(s[len(pre):], validate=True) if s.startswith(pre) else b""
    except Exception:
        return b""


def _mp4_secs(raw):
    """mp4／mov：找 moov 裡的 mvhd 讀長度（秒）；讀不到回 None"""
    i = raw.find(b"mvhd")
    if i < 4 or i + 28 > len(raw):
        return None
    ver = raw[i + 4]
    try:
        if ver == 1:
            ts, du = struct.unpack(">IQ", raw[i + 24:i + 36])
        else:
            ts, du = struct.unpack(">II", raw[i + 16:i + 24])
    except struct.error:
        return None
    return du / ts if ts else None


def _data_vid(s):
    """data:video/...;base64,... → (位元組, 副檔名, 錯誤訊息)"""
    s = str(s or "")
    m = re.match(r"^data:(video/[a-z0-9.+-]+)(;[^,]*)?;base64,", s)
    ext = VID_EXT.get(m.group(1)) if m else None
    if not ext:
        return b"", None, "只收 mp4、webm、mov 影片"
    try:
        raw = base64.b64decode(s[m.end():], validate=True)
    except Exception:
        return b"", None, "影片讀不到，請重新選一次"
    if len(raw) > VID_MAX_BYTES:
        return b"", None, "影片太大了（最多 %d MB）" % (VID_MAX_BYTES // 1_000_000)
    if ext in ("mp4", "mov"):
        if raw[4:8] != b"ftyp":
            return b"", None, "這不是 mp4／mov 影片"
        secs = _mp4_secs(raw)
        if secs is None or secs > VID_MAX_S + 1:
            return b"", None, "影片太長了（最多 %d 秒）" % VID_MAX_S
    elif raw[:4] != b"\x1a\x45\xdf\xa3":
        return b"", None, "這不是 webm 影片"
    return raw, ext, ""


def _vid_room():
    """全站影片總量、硬碟剩多少；不夠就回錯誤訊息"""
    tot = 0
    try:
        for e in os.scandir(IMG_DIR):
            if e.name.rsplit(".", 1)[-1] in ("mp4", "webm", "mov"):
                tot += e.stat().st_size
        free = os.statvfs(IMG_DIR).f_bavail * os.statvfs(IMG_DIR).f_frsize if hasattr(os, "statvfs") else 10 ** 12
    except OSError:
        free = 10 ** 12
    if tot + VID_MAX_BYTES > VID_TOTAL_MAX or free < VID_DISK_MIN:
        return "影片空間暫時滿了，先用截圖或戰績卡發，我們會盡快處理"
    return ""


def uhidden(acct):
    return db().execute("SELECT 1 FROM uhide WHERE acct=?", (acct,)).fetchone() is not None


def media(acct, a, force=False):
    """頭像／名片背景的網址（被檢舉隱藏、或主人刪掉檔案，就不給）"""
    if not a or (not force and uhidden(acct)):
        return {"av": "", "bg": ""}
    f = lambda k: IMG_URL + a[k] if a.get(k) and os.path.exists(os.path.join(IMG_DIR, a[k])) else ""
    return {"av": f("cav"), "bg": f("cbg")}


def _og_page(pid, name, text, stats):
    """分享網址用的小網頁：給 X／LINE／Threads 抓預覽圖（og:image），人點進來就跳到社區那一篇"""
    import html
    esc = lambda s: html.escape(str(s or ""), quote=True)
    news = isinstance(stats, dict) and stats.get("news")   # 12-06 開發者公告
    title = "深淵房間 開發者公告" if news else "%s 的深淵房間戰績" % name
    text = (text or "").split("\n")[0][:80] if news else text
    desc = (text + "｜" if text else "") + "免下載、手機打開就能玩的像素射擊肉鴿"
    img = SITE + IMG_URL + pid + ".png"
    go = COMM_PAGE + "?p=" + pid
    body = ('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>%s</title>'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta property="og:type" content="article"><meta property="og:site_name" content="深淵房間">'
            '<meta property="og:title" content="%s"><meta property="og:description" content="%s">'
            '<meta property="og:image" content="%s"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675">'
            '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="%s"><meta name="twitter:image" content="%s">'
            '<meta http-equiv="refresh" content="0;url=%s"></head><body style="background:#0b0c14;color:#f0ead0">'
            '<p><a href="%s" style="color:#ffd25a">看 %s 的戰績</a></p><img src="%s" alt="" style="max-width:100%%"></body></html>'
            ) % (esc(title), esc(title), esc(desc), esc(img), esc(title), esc(img), esc(go), esc(go), esc(name), esc(img))
    with open(os.path.join(IMG_DIR, "p_" + pid + ".html"), "w", encoding="utf-8") as f:
        f.write(body)


def _text(s):
    """發文文字：最多 100 字，拿掉標籤和控制字元；有不雅字或聯絡方式就回 None（叫玩家改）"""
    import mod_api
    s = str(s or "").encode("utf-8", "ignore").decode("utf-8")
    s = re.sub(r"[<>\x00-\x09\x0b-\x1f]", "", re.sub(r"<[^>]*>", "", s)).strip()
    s = re.sub(r"\n{3,}", "\n\n", s)[:TEXT_MAX]
    if any(b in s.lower() for b in mod_api.BAD) or mod_api.CONTACT_RE.search(s) or CONTACT2.search(s):
        return None
    return s


def _row(r, A, me):
    pid, acct, run, at, text, stats, likes, reports, hidden = r
    a = A.DB["acct"].get(acct) or {}
    liked = bool(me) and db().execute("SELECT 1 FROM likes WHERE post=? AND acct=?", (pid, me)).fetchone() is not None
    if not os.path.exists(os.path.join(IMG_DIR, "p_" + pid + ".html")):   # 12-04 舊貼文（分享預覽頁上線前發的）沒有預覽頁 → 現在補
        try:
            _og_page(pid, a.get("name") or A._disp_name(acct, None), text, json.loads(stats or "{}"))
        except Exception:
            pass
    st = json.loads(stats or "{}")
    return {"id": pid, "name": a.get("name") or A._disp_name(acct, None), "skin": (a.get("meta") or {}).get("skin", "explorer"), "at": at, "text": text,
            "img": IMG_URL + pid + ".png", "vid": (IMG_URL + pid + "." + st["vid"]) if st.get("vid") in ("mp4", "webm", "mov") else "", "stats": st, "likes": likes, "liked": liked, "mine": acct == me,
            "owner": acct in A.DB.get("owners", []), "av": media(acct, a)["av"], "share": IMG_URL + "p_" + pid + ".html"}


COLS = "id, acct, run, at, text, stats, likes, reports, hidden"


def _notify(msg):
    if not NOTIFY:
        return
    try:
        import threading, webgame_notify
        threading.Thread(target=webgame_notify.send, args=(msg,), daemon=True).start()
    except Exception:
        pass


def handle(h, op, d, ip, A):
    now = int(time.time())
    acct = A._norm_acct(d.get("acct"))
    a = A.DB["acct"].get(acct) if acct else None
    me = acct if a else None

    if op == "comm/feed":   # 不用帳號也能看；by＝只看某位玩家（名字）
        lim = A._int(d.get("limit"), 1, 30)
        before = A._int(d.get("before"), 0, 2 ** 40) or 2 ** 40
        boss = bool(me) and me in A.DB.get("owners", [])
        if boss and d.get("sort") == "hidden":   # 12-04 主人：只看被隱藏（被檢舉）的貼文
            rows = db().execute("SELECT " + COLS + " FROM posts WHERE hidden=1 ORDER BY at DESC LIMIT 50").fetchall()
            return h.json_out(200, {"ok": True, "posts": [dict(_row(r, A, me), hidden=True, reports=r[7]) for r in rows]})
        q, args = "SELECT " + COLS + " FROM posts WHERE hidden=0 AND at<?", [before]
        by = str(d.get("by", "")).strip()
        if by:
            key = A._name_key(by)
            accts = [k for k, v in A.DB["acct"].items() if v.get("name") and A._name_key(v["name"]) == key]
            if not accts:
                return h.json_out(200, {"ok": True, "posts": []})
            q += " AND acct=?"
            args.append(accts[0])
        if d.get("sort") == "top":   # 本週最多讚
            q += " AND at>? ORDER BY likes DESC, at DESC LIMIT ?"
            args += [now - 7 * 86400, lim]
        else:
            q += " ORDER BY at DESC LIMIT ?"
            args.append(lim)
        rows = db().execute(q, args).fetchall()
        return h.json_out(200, {"ok": True, "posts": [dict(_row(r, A, me), reports=r[7]) if boss else _row(r, A, me) for r in rows], "boss": boss})

    if op == "comm/one":   # 分享網址：單篇
        pid = str(d.get("id", ""))
        r = db().execute("SELECT " + COLS + " FROM posts WHERE id=?", (pid,)).fetchone() if ID_RE.match(pid) else None
        if not r or (r[8] and r[1] != me):
            return h.json_out(404, {"error": "找不到這篇（可能被刪掉了）"})
        return h.json_out(200, {"ok": True, "post": _row(r, A, me)})

    if op == "comm/report":
        pid = str(d.get("id", ""))
        r = db().execute("SELECT " + COLS + " FROM posts WHERE id=?", (pid,)).fetchone() if ID_RE.match(pid) else None
        if not r:
            return h.json_out(404, {"error": "找不到這篇"})
        why = d.get("why") if d.get("why") in REPORT_WHY else "other"
        who = hashlib.sha256(("c:" + (me or ip)).encode()).hexdigest()[:12]
        try:
            db().execute("INSERT INTO reports(post, who) VALUES(?,?)", (pid, who))
        except sqlite3.IntegrityError:
            return h.json_out(200, {"ok": True, "dup": True})
        n = r[7] + 1
        hide = n >= HIDE_AT and not r[8]
        db().execute("UPDATE posts SET reports=?, hidden=CASE WHEN ? THEN 1 ELSE hidden END WHERE id=?", (n, hide, pid))
        db().commit()
        os.makedirs(os.path.dirname(REPORT_FILE) or ".", exist_ok=True)
        open(REPORT_FILE, "a", encoding="utf-8").write(json.dumps({"t": now, "id": pid, "why": why, "who": who}, ensure_ascii=False) + "\n")
        if hide:
            nm = (A.DB["acct"].get(r[1]) or {}).get("name", "")
            _notify("🚩 玩家社區貼文被檢舉 %d 次，已自動隱藏\n作者：%s\n最後一次原因：%s\n文字：%s\n圖：%s%s%s.png\n處理：用你的帳號開 %s%s?admin=1 （「被檢舉」分頁可以恢復或刪除）"
                    % (n, nm, REPORT_WHY[why], r[4] or "（沒有）", SITE, IMG_URL, pid, SITE, COMM_PAGE))
        return h.json_out(200, {"ok": True})

    if op == "comm/ureport":   # 12-04 檢舉某位玩家的頭像／名片：3 個不同的人檢舉就先隱藏，通知主人
        key = A._name_key(str(d.get("name", "")).strip())
        tgt = next((k for k, v in A.DB["acct"].items() if key and v.get("name") and A._name_key(v["name"]) == key), None)
        if not tgt:
            return h.json_out(404, {"error": "找不到這位玩家"})
        why = d.get("why") if d.get("why") in REPORT_WHY else "other"
        who = hashlib.sha256(("u:" + (me or ip)).encode()).hexdigest()[:12]
        try:
            db().execute("INSERT INTO ureports(acct, who) VALUES(?,?)", (tgt, who))
            db().commit()
        except sqlite3.IntegrityError:
            return h.json_out(200, {"ok": True, "dup": True})
        n = db().execute("SELECT COUNT(*) FROM ureports WHERE acct=?", (tgt, )).fetchone()[0]
        ta = A.DB["acct"][tgt]
        os.makedirs(os.path.dirname(REPORT_FILE) or ".", exist_ok=True)
        open(REPORT_FILE, "a", encoding="utf-8").write(json.dumps({"t": now, "user": ta.get("name", ""), "why": why, "who": who}, ensure_ascii=False) + "\n")
        if n >= HIDE_AT and not uhidden(tgt):
            db().execute("INSERT OR IGNORE INTO uhide(acct, at) VALUES(?,?)", (tgt, now))
            db().commit()
            m = media(tgt, ta, force=True)
            _notify("🚩 玩家社區：「%s」的頭像／名片被檢舉 %d 次，已先隱藏\n原因：%s\n頭像：%s\n名片：%s\n處理：用你的帳號開 %s%s 找玩家「%s」，可以恢復或刪掉圖"
                    % (ta.get("name", ""), n, REPORT_WHY[why], (SITE + m["av"]) if m["av"] else "（沒有）", (SITE + m["bg"]) if m["bg"] else "（沒有）", SITE, COMM_PAGE, ta.get("name", "")))
        return h.json_out(200, {"ok": True})

    if not a:
        return h.json_out(404, {"error": "找不到這個帳號，先進遊戲玩一局"})

    if op == "comm/admin":   # 12-04 主人在社區頁直接處理：貼文 hide／unhide／del，玩家頭像名片 uhide／uunhide／urm
        if acct not in A.DB.get("owners", []):
            return h.json_out(403, {"error": "只有管理員能用"})
        act, pid, uname = str(d.get("act", "")), str(d.get("id", "")), str(d.get("name", "")).strip()
        if act in ("hide", "unhide", "del"):
            if not ID_RE.match(pid) or not db().execute("SELECT 1 FROM posts WHERE id=?", (pid,)).fetchone():
                return h.json_out(404, {"error": "找不到這篇"})
            if act == "del":
                _delete(pid)
            else:
                db().execute("UPDATE posts SET hidden=?" + (", reports=0" if act == "unhide" else "") + " WHERE id=?", (1 if act == "hide" else 0, pid))
                if act == "unhide":
                    db().execute("DELETE FROM reports WHERE post=?", (pid,))
                db().commit()
        elif act in ("uhide", "uunhide", "urm"):
            key = A._name_key(uname)
            tgt = next((k for k, v in A.DB["acct"].items() if key and v.get("name") and A._name_key(v["name"]) == key), None)
            if not tgt:
                return h.json_out(404, {"error": "找不到這位玩家"})
            if act == "uhide":
                db().execute("INSERT OR IGNORE INTO uhide(acct, at) VALUES(?,?)", (tgt, now))
            else:
                db().execute("DELETE FROM uhide WHERE acct=?", (tgt,))
                db().execute("DELETE FROM ureports WHERE acct=?", (tgt,))
                if act == "urm":
                    ta = A.DB["acct"][tgt]
                    for f in ("cav", "cbg"):
                        fn = ta.pop(f, None)
                        if fn:
                            try:
                                os.remove(os.path.join(IMG_DIR, fn))
                            except OSError:
                                pass
                    A._save()
            db().commit()
        else:
            return h.json_out(400, {"error": "不認得的動作"})
        A._log("comm_admin", ip, acct, act, pid or uname)
        return h.json_out(200, {"ok": True})

    if op == "comm/wipe":   # 12-04 玩家自己刪掉在社區的所有資料（貼文、按過的讚、頭像、名片背景；名字留著，排行榜要用）
        for (pid,) in db().execute("SELECT id FROM posts WHERE acct=?", (acct,)).fetchall():
            _delete(pid)
        for (pid,) in db().execute("SELECT post FROM likes WHERE acct=?", (acct,)).fetchall():
            db().execute("DELETE FROM likes WHERE post=? AND acct=?", (pid, acct))
            db().execute("UPDATE posts SET likes=(SELECT COUNT(*) FROM likes WHERE post=?) WHERE id=?", (pid, pid))
        for f in ("cav", "cbg"):
            fn = a.pop(f, None)
            if fn:
                try:
                    os.remove(os.path.join(IMG_DIR, fn))
                except OSError:
                    pass
        db().execute("DELETE FROM uhide WHERE acct=?", (acct,))
        db().commit()
        A._save()
        A._log("comm_wipe", ip, acct)
        return h.json_out(200, {"ok": True})

    if op in ("comm/avatar", "comm/banner"):   # 12-04 上傳／清掉頭像、名片背景（先公開，被檢舉再處理＝主人定）
        field, size = ("cav", AV_SIZE) if op == "comm/avatar" else ("cbg", BG_SIZE)
        if d.get("img") in (None, ""):
            old = a.pop(field, None)
            if old:
                try:
                    os.remove(os.path.join(IMG_DIR, old))
                except OSError:
                    pass
            A._save()
            return h.json_out(200, {"ok": True, **media(acct, a)})
        day = time.strftime("%Y-%m-%d", time.gmtime(now + 8 * 3600))
        cnt = a.setdefault("cmUp", {})
        if cnt.get("d") != day:
            cnt.clear(); cnt["d"] = day; cnt["n"] = 0
        if cnt["n"] >= MEDIA_PER_DAY:
            return h.json_out(429, {"error": "今天換圖太多次了，明天再試"})
        raw = _data_png(d.get("img"))
        if len(raw) > IMG_MAX_BYTES or png_size(raw) != size:
            return h.json_out(400, {"error": "圖片格式不對，請重新選一次"})
        fn = ("av_" if field == "cav" else "bg_") + secrets.token_hex(6) + ".png"
        os.makedirs(IMG_DIR, exist_ok=True)
        with open(os.path.join(IMG_DIR, fn), "wb") as f:
            f.write(raw)
        old = a.get(field)
        a[field] = fn
        cnt["n"] += 1
        if old:
            try:
                os.remove(os.path.join(IMG_DIR, old))
            except OSError:
                pass
        A._save()
        A._log("comm_" + field, ip, acct, fn)
        return h.json_out(200, {"ok": True, **media(acct, a, force=True), "hidden": uhidden(acct)})

    if op in ("comm/fping", "comm/friends", "comm/fadd", "comm/faccept", "comm/fdel", "comm/fblock", "comm/finvite"):
        return friend_op(h, op, d, A, acct, a, now, ip)

    if op == "comm/runs":   # 我最近的結算（挑一局發）
        posted = {x[0] for x in db().execute("SELECT run FROM posts WHERE acct=?", (acct,))}
        runs = [dict(x, posted=x["id"] in posted) for x in reversed(a.get("done", []))]
        return h.json_out(200, {"ok": True, "runs": runs, "name": a.get("name", ""), "skin": a["meta"].get("skin", "explorer")})

    if op == "comm/post":
        if not a.get("name"):
            return h.json_out(400, {"error": "先取一個玩家名稱才能發文"})
        run = str(d.get("run", ""))
        rec = next((x for x in a.get("done", []) if x.get("id") == run), None)
        if not rec:
            return h.json_out(400, {"error": "找不到這一局的結算紀錄（只能發最近 20 局）"})
        if db().execute("SELECT 1 FROM posts WHERE acct=? AND run=?", (acct, run)).fetchone():
            return h.json_out(409, {"error": "這一局已經發過了"})
        if db().execute("SELECT COUNT(*) FROM posts WHERE acct=? AND at>?", (acct, now - 86400)).fetchone()[0] >= POSTS_PER_DAY:
            return h.json_out(429, {"error": "一天最多發 %d 篇，明天再來" % POSTS_PER_DAY})
        text = _text(d.get("text"))
        if text is None:
            return h.json_out(400, {"error": "文字裡有不雅字或聯絡方式（網址、帳號、電話），請改一下"})
        img = str(d.get("img", ""))
        pre = "data:image/png;base64,"
        try:
            raw = base64.b64decode(img[len(pre):], validate=True) if img.startswith(pre) else b""
        except Exception:
            raw = b""
        if not png_ok(raw):
            return h.json_out(400, {"error": "圖片格式不對（太大或尺寸不對），請重新選一次"})
        vraw, vext = b"", None
        if d.get("vid"):   # 12-14 影片貼文
            n = db().execute("SELECT COUNT(*) FROM posts WHERE acct=? AND at>? AND stats LIKE '%\"vid\":%'", (acct, now - 86400)).fetchone()[0]
            if n >= VID_PER_DAY:
                return h.json_out(429, {"error": "影片一天最多發 %d 支，明天再來" % VID_PER_DAY})
            vraw, vext, err = _data_vid(d.get("vid"))
            if not vext:
                return h.json_out(400, {"error": err})
            err = _vid_room()
            if err:
                _notify("⚠️ 深淵房間社區：影片空間滿了（上限 %.1f GB 或硬碟剩不到 %.1f GB），玩家發影片被擋" % (VID_TOTAL_MAX / 1e9, VID_DISK_MIN / 1e9))
                return h.json_out(507, {"error": err})
        rec = dict(rec, shot=bool(d.get("shot")))   # 12-04 用自己的截圖發（戰績數字一樣是伺服器記的）
        if vext:
            rec["vid"] = vext
        pid = "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(10))
        os.makedirs(IMG_DIR, exist_ok=True)
        with open(os.path.join(IMG_DIR, pid + ".png"), "wb") as f:
            f.write(raw)
        if vext:
            with open(os.path.join(IMG_DIR, pid + "." + vext), "wb") as f:
                f.write(vraw)
        db().execute("INSERT INTO posts(id, acct, run, at, text, stats) VALUES(?,?,?,?,?,?)", (pid, acct, run, now, text, json.dumps(rec, ensure_ascii=False)))
        db().commit()
        try:
            _og_page(pid, a.get("name", ""), text, rec)
        except Exception as e:
            A._log("comm_og_fail", acct, str(e)[:120])
        A._log("comm_post", ip, acct, pid)
        r = db().execute("SELECT " + COLS + " FROM posts WHERE id=?", (pid,)).fetchone()
        return h.json_out(200, {"ok": True, "post": _row(r, A, me)})

    if op == "comm/like":   # 按一次讚、再按一次收回
        pid = str(d.get("id", ""))
        r = db().execute("SELECT hidden FROM posts WHERE id=?", (pid,)).fetchone() if ID_RE.match(pid) else None
        if not r or r[0]:
            return h.json_out(404, {"error": "找不到這篇"})
        had = db().execute("SELECT 1 FROM likes WHERE post=? AND acct=?", (pid, acct)).fetchone()
        if had:
            db().execute("DELETE FROM likes WHERE post=? AND acct=?", (pid, acct))
        else:
            db().execute("INSERT INTO likes(post, acct) VALUES(?,?)", (pid, acct))
        n = db().execute("SELECT COUNT(*) FROM likes WHERE post=?", (pid,)).fetchone()[0]
        db().execute("UPDATE posts SET likes=? WHERE id=?", (n, pid))
        db().commit()
        return h.json_out(200, {"ok": True, "liked": not had, "likes": n})

    if op == "comm/del":   # 刪自己的
        pid = str(d.get("id", ""))
        r = db().execute("SELECT acct FROM posts WHERE id=?", (pid,)).fetchone() if ID_RE.match(pid) else None
        if not r or r[0] != acct:
            return h.json_out(404, {"error": "找不到這篇"})
        _delete(pid)
        return h.json_out(200, {"ok": True})

    return h.json_out(404, {"error": "沒有這個功能"})


# ---- 12-04 好友：加好友要對方同意；在線狀態和邀請只放記憶體（伺服器重開就清掉，沒關係）
FRIEND_MAX, FREQ_PER_DAY, INVITE_TTL, ONLINE_S = 100, 30, 300, 75
PRESENCE = {}   # acct -> (最後 ping 時間, 狀態 lobby/mp/play, 房間代碼)
INVITES = {}    # 被邀請的 acct -> [{frm, code, at}]


def _acct_by_name(A, name):
    key = A._name_key(str(name or "").strip())
    return next((k for k, v in A.DB["acct"].items() if key and v.get("name") and A._name_key(v["name"]) == key), None)


def _is_friend(a, b):
    return db().execute("SELECT 1 FROM friends WHERE a=? AND b=?", (a, b)).fetchone() is not None


def _blocked(a, b):   # 兩邊任一邊封鎖就不能互動
    return db().execute("SELECT 1 FROM blocks WHERE (a=? AND b=?) OR (a=? AND b=?)", (a, b, b, a)).fetchone() is not None


def _presence(acct, now):
    p = PRESENCE.get(acct)
    if not p or now - p[0] > ONLINE_S:
        return "off"
    return p[1]


def _friend_view(A, me, now):
    out = []
    for (b,) in db().execute("SELECT b FROM friends WHERE a=? ORDER BY at", (me,)).fetchall():
        v = A.DB["acct"].get(b) or {}
        out.append({"name": v.get("name") or A._disp_name(b, None), "skin": (v.get("meta") or {}).get("skin", "explorer"), "av": media(b, v)["av"], "st": _presence(b, now)})
    order = {"mp": 0, "lobby": 1, "play": 2, "off": 3}
    out.sort(key=lambda x: order.get(x["st"], 3))
    reqs = [(A.DB["acct"].get(f) or {}).get("name", "") for (f,) in db().execute("SELECT frm FROM freqs WHERE too=? ORDER BY at DESC", (me,)).fetchall()]
    sent = [(A.DB["acct"].get(f) or {}).get("name", "") for (f,) in db().execute("SELECT too FROM freqs WHERE frm=? ORDER BY at DESC", (me,)).fetchall()]
    blocked = [(A.DB["acct"].get(f) or {}).get("name", "") for (f,) in db().execute("SELECT b FROM blocks WHERE a=?", (me,)).fetchall()]
    return {"friends": out, "reqs": [x for x in reqs if x], "sent": [x for x in sent if x], "blocked": [x for x in blocked if x]}


def friend_op(h, op, d, A, acct, a, now, ip):
    """comm/f* 好友相關（已經確定帳號存在）"""
    if op == "comm/fping":   # 遊戲開著時每 30 秒報一次：狀態＋（房主）房間代碼；回傳有沒有新邀請、好友申請數
        st = d.get("st") if d.get("st") in ("lobby", "mp", "play") else "lobby"
        code = str(d.get("code", ""))[:6].upper() if st == "mp" else ""
        PRESENCE[acct] = (now, st, code)
        inv = [x for x in INVITES.get(acct, []) if now - x["at"] < 86400]
        INVITES[acct] = inv
        fresh = [x for x in inv if now - x["at"] < INVITE_TTL and not x.get("seen")]
        for x in fresh:
            x["seen"] = True
        nreq = db().execute("SELECT COUNT(*) FROM freqs WHERE too=?", (acct,)).fetchone()[0]
        return h.json_out(200, {"ok": True, "invites": [{"name": (A.DB["acct"].get(x["frm"]) or {}).get("name", ""), "code": x["code"]} for x in fresh], "reqs": nreq})
    if op == "comm/friends":
        return h.json_out(200, {"ok": True, **_friend_view(A, acct, now), "me": a.get("name", "")})
    tgt = _acct_by_name(A, d.get("name"))
    if not tgt:
        return h.json_out(404, {"error": "找不到這位玩家"})
    if tgt == acct:
        return h.json_out(400, {"error": "不能加自己"})
    if op == "comm/fadd":   # 送好友邀請；如果對方也邀過我，直接成為好友
        if not a.get("name"):
            return h.json_out(400, {"error": "先取一個玩家名稱才能加好友"})
        if _blocked(acct, tgt):
            return h.json_out(403, {"error": "沒辦法加這位玩家"})
        if _is_friend(acct, tgt):
            return h.json_out(200, {"ok": True, "already": True})
        n = db().execute("SELECT COUNT(*) FROM friends WHERE a=?", (acct,)).fetchone()[0]
        if n >= FRIEND_MAX:
            return h.json_out(400, {"error": "好友最多 %d 位" % FRIEND_MAX})
        if db().execute("SELECT 1 FROM freqs WHERE frm=? AND too=?", (tgt, acct)).fetchone():
            return friend_op(h, "comm/faccept", d, A, acct, a, now, ip)
        if db().execute("SELECT COUNT(*) FROM freqs WHERE frm=? AND at>?", (acct, now - 86400)).fetchone()[0] >= FREQ_PER_DAY:
            return h.json_out(429, {"error": "今天送出的好友邀請太多了，明天再試"})
        db().execute("INSERT OR REPLACE INTO freqs(frm, too, at) VALUES(?,?,?)", (acct, tgt, now))
        db().commit()
        return h.json_out(200, {"ok": True, "sent": True})
    if op == "comm/faccept":
        if not db().execute("SELECT 1 FROM freqs WHERE frm=? AND too=?", (tgt, acct)).fetchone():
            return h.json_out(404, {"error": "對方沒有送好友邀請給你"})
        db().execute("DELETE FROM freqs WHERE (frm=? AND too=?) OR (frm=? AND too=?)", (tgt, acct, acct, tgt))
        db().execute("INSERT OR IGNORE INTO friends(a, b, at) VALUES(?,?,?)", (acct, tgt, now))
        db().execute("INSERT OR IGNORE INTO friends(a, b, at) VALUES(?,?,?)", (tgt, acct, now))
        db().commit()
        return h.json_out(200, {"ok": True, "friend": True})
    if op == "comm/fdel":   # 刪好友／拒絕邀請／收回邀請
        db().execute("DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)", (acct, tgt, tgt, acct))
        db().execute("DELETE FROM freqs WHERE (frm=? AND too=?) OR (frm=? AND too=?)", (acct, tgt, tgt, acct))
        db().commit()
        return h.json_out(200, {"ok": True})
    if op == "comm/fblock":   # 封鎖（順便刪好友、清邀請）；unblock＝解除
        if d.get("off"):
            db().execute("DELETE FROM blocks WHERE a=? AND b=?", (acct, tgt))
        else:
            db().execute("INSERT OR IGNORE INTO blocks(a, b) VALUES(?,?)", (acct, tgt))
            db().execute("DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)", (acct, tgt, tgt, acct))
            db().execute("DELETE FROM freqs WHERE (frm=? AND too=?) OR (frm=? AND too=?)", (acct, tgt, tgt, acct))
            INVITES[acct] = [x for x in INVITES.get(acct, []) if x["frm"] != tgt]
        db().commit()
        return h.json_out(200, {"ok": True})
    if op == "comm/finvite":   # 邀請好友進我的房間（只能邀好友、要有房間代碼）
        if not _is_friend(acct, tgt):
            return h.json_out(403, {"error": "只能邀請好友"})
        code = str(d.get("code", "")).strip().upper()
        if not (4 <= len(code) <= 6) or not code.isalnum():
            return h.json_out(400, {"error": "先建立房間再邀請"})
        lst = [x for x in INVITES.get(tgt, []) if x["frm"] != acct and now - x["at"] < 86400][-9:]
        lst.append({"frm": acct, "code": code, "at": now})
        INVITES[tgt] = lst
        return h.json_out(200, {"ok": True, "online": _presence(tgt, now) != "off"})
    return h.json_out(404, {"error": "沒有這個功能"})


def day_stats(t0, t1):
    """12-04 每日數據：某段時間的新貼文、按讚（目前總數）、被檢舉、被隱藏"""
    c = db()
    return {"posts": c.execute("SELECT COUNT(*) FROM posts WHERE at>=? AND at<?", (t0, t1)).fetchone()[0],
            "posters": c.execute("SELECT COUNT(DISTINCT acct) FROM posts WHERE at>=? AND at<?", (t0, t1)).fetchone()[0],
            "likes": c.execute("SELECT COUNT(*) FROM likes").fetchone()[0],
            "total": c.execute("SELECT COUNT(*) FROM posts").fetchone()[0],
            "hidden": c.execute("SELECT COUNT(*) FROM posts WHERE hidden=1").fetchone()[0],
            "uhidden": c.execute("SELECT COUNT(*) FROM uhide").fetchone()[0]}


def _delete(pid):
    db().execute("DELETE FROM posts WHERE id=?", (pid,))
    db().execute("DELETE FROM likes WHERE post=?", (pid,))
    db().execute("DELETE FROM reports WHERE post=?", (pid,))
    db().commit()
    for fn in (pid + ".png", "p_" + pid + ".html", pid + ".mp4", pid + ".webm", pid + ".mov"):   # 12-14 影片也一起刪
        try:
            os.remove(os.path.join(IMG_DIR, fn))
        except OSError:
            pass


if __name__ == "__main__":
    cmd, arg = (sys.argv + ["", ""])[1:3]
    if cmd == "list":
        for r in db().execute("SELECT id, at, likes, reports, hidden, text FROM posts ORDER BY at DESC LIMIT 30"):
            print(r[0], time.strftime("%m-%d %H:%M", time.localtime(r[1])), "讚%d 檢舉%d%s" % (r[2], r[3], " 隱藏" if r[4] else ""), (r[5] or "")[:40])
    elif cmd == "reports":
        print(open(REPORT_FILE, encoding="utf-8").read()[-4000:] if os.path.exists(REPORT_FILE) else "（沒有）")
    elif cmd in ("hide", "unhide") and ID_RE.match(arg):
        db().execute("UPDATE posts SET hidden=?" + (", reports=0" if cmd == "unhide" else "") + " WHERE id=?", (1 if cmd == "hide" else 0, arg))
        if cmd == "unhide":
            db().execute("DELETE FROM reports WHERE post=?", (arg,))
        db().commit()
        print("ok")
    elif cmd in ("uunhide", "urm") and arg:   # 玩家頭像／名片：取消隱藏（檢舉歸零），或刪掉圖檔（只動 SQLite 和圖檔，不碰網站在管的帳號檔）
        acc = json.load(open(os.environ.get("ABYSS_DATA", "/root/webmap/abyss_accounts.json"), encoding="utf-8-sig"))["acct"]
        import unicodedata
        nk = lambda s: unicodedata.normalize("NFKC", str(s)).casefold()
        k = next((k for k, v in acc.items() if v.get("name") and nk(v["name"]) == nk(arg)), None)
        if not k:
            print("找不到", arg)
        else:
            db().execute("DELETE FROM uhide WHERE acct=?", (k,))
            db().execute("DELETE FROM ureports WHERE acct=?", (k,))
            db().commit()
            if cmd == "urm":
                for f in ("cav", "cbg"):
                    if acc[k].get(f):
                        try:
                            os.remove(os.path.join(IMG_DIR, acc[k][f]))
                        except OSError:
                            pass
            print("ok")
    elif cmd == "del" and ID_RE.match(arg):
        _delete(arg)
        print("deleted")
    elif cmd in ("news", "newsedit") and len(sys.argv) >= 4:
        # 12-06 開發者公告：主人授權 Claude 用主人的遊戲帳號發（圖＋說明，不綁戰績），只能在 VPS 上跑，不需要帳號代碼
        #   python3 community_api.py news <玩家名稱> <圖.png> <文字檔.txt>
        #   python3 community_api.py newsedit <編號> <文字檔.txt> [新圖.png]
        def _ntext(fn):
            s = open(fn, encoding="utf-8-sig").read().replace("\r", "")
            s = re.sub(r"[<>\x00-\x09\x0b-\x1f]", "", s).strip()
            return re.sub(r"\n{3,}", "\n\n", s)[:NEWS_MAX]
        def _nimg(fn):
            raw = open(fn, "rb").read()
            sz = png_size(raw) if len(raw) <= IMG_MAX_BYTES else None
            if not sz or not (200 <= sz[0] <= IMG_MAX_W and 120 <= sz[1] <= IMG_MAX_H):
                sys.exit("圖片要是乾淨的 PNG、200～1280 寬、120～1280 高、800KB 以內")
            return raw
        if cmd == "news":
            accs = json.load(open(os.environ.get("ABYSS_DATA", "/root/webmap/abyss_accounts.json"), encoding="utf-8-sig"))
            import unicodedata
            nk = lambda s: unicodedata.normalize("NFKC", str(s)).casefold()
            k = next((k for k, v in accs["acct"].items() if v.get("name") and nk(v["name"]) == nk(sys.argv[2])), None)
            if not k or k not in accs.get("owners", []):
                sys.exit("找不到這個名字，或不是管理員帳號")
            raw, text = _nimg(sys.argv[3]), _ntext(sys.argv[4]) if len(sys.argv) > 4 else ""
            pid = "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(10))
            os.makedirs(IMG_DIR, exist_ok=True)
            open(os.path.join(IMG_DIR, pid + ".png"), "wb").write(raw)
            st = {"news": 1}
            if len(sys.argv) > 5:   # 12-14 公告附影片：news <名稱> <封面.png> <文字.txt> <影片.mp4>
                vfn = sys.argv[5]; vext = vfn.rsplit(".", 1)[-1].lower()
                if vext not in VID_EXT.values() or os.path.getsize(vfn) > VID_MAX_BYTES:
                    sys.exit("影片要是 mp4/webm/mov、15MB 以內")
                import shutil
                shutil.copyfile(vfn, os.path.join(IMG_DIR, pid + "." + vext))
                st["vid"] = vext
            db().execute("INSERT INTO posts(id, acct, run, at, text, stats) VALUES(?,?,?,?,?,?)", (pid, k, "news:" + pid, int(time.time()), text, json.dumps(st)))
            db().commit()
            _og_page(pid, accs["acct"][k]["name"], text, st)
            print("posted", pid, SITE + COMM_PAGE + "?p=" + pid)
        elif ID_RE.match(sys.argv[2]):
            pid = sys.argv[2]
            r = db().execute("SELECT stats FROM posts WHERE id=?", (pid,)).fetchone()
            if not r or not json.loads(r[0] or "{}").get("news"):
                sys.exit("找不到這篇開發者公告")
            text = _ntext(sys.argv[3])
            db().execute("UPDATE posts SET text=? WHERE id=?", (text, pid))
            db().commit()
            if len(sys.argv) > 4:
                open(os.path.join(IMG_DIR, pid + ".png"), "wb").write(_nimg(sys.argv[4]))
            _og_page(pid, "", text, {"news": 1})
            print("edited", pid)
    else:
        print(__doc__)
