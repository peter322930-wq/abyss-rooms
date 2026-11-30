"""Admin tool on the VPS (the web server keeps accounts in memory, so this stops it for a second while editing).
  python3 abyss_admin.py list
  python3 abyss_admin.py give <account code> <crystals>     (negative to take away)
  python3 abyss_admin.py seed <種子碼>        查這個種子碼的每一局（11-30 起才有紀錄）
  python3 abyss_admin.py runs [筆數]          最近幾局（預設 10）
"""
import json, subprocess, sys
P = "/root/webmap/abyss_accounts.json"
args = sys.argv[1:]
if not args or args[0] not in ("list", "give", "seed", "runs"):
    print(__doc__); sys.exit(1)
if args[0] in ("seed", "runs"):   # 11-30 種子碼查詢（唯讀，不用停服務）
    import os, re, time
    RF, DJ = os.environ.get("ABYSS_RUNS", "/root/webmap/abyss_runs.jsonl"), os.environ.get("ABYSS_DATAJS", "/root/wujie-site/rogue/data.js")
    src = open(DJ, encoding="utf-8").read() if os.path.exists(DJ) else ""
    NAME = dict(re.findall(r"(\w+)\s*:\s*\{\s*name:\s*\"([^\"]+)\"", src))
    DIFF = {"normal": "普通", "hard": "困難", "hell": "地獄"}
    nm = lambda k: NAME.get(k, k)
    recs = [json.loads(l) for l in open(RF, encoding="utf-8") if l.strip()] if os.path.exists(RF) else []
    if args[0] == "seed":
        want = int(args[1]) if len(args) > 1 and args[1].isdigit() else -1
        recs = [r for r in recs if r.get("seed") == want]
        if not recs: print("找不到種子碼", args[1] if len(args) > 1 else "", "的紀錄（11-30 之前結算的局沒有存種子碼）"); sys.exit(0)
    else:
        recs = recs[-(int(args[1]) if len(args) > 1 and args[1].isdigit() else 10):]
        if not recs: print("還沒有任何一局的紀錄（11-30 新版上線後結算的局才會記）"); sys.exit(0)
    for r in recs:
        when = time.strftime("%m-%d %H:%M", time.gmtime(r["at"] + 8 * 3600))
        res = "通關" if r.get("win") else "撤離" if r.get("extracted") else "倒下"
        mode = ("無盡 第 %d 層" % r["depth"]) if r.get("endless") else ("一般 第 %d 層" % r["depth"])
        print("=" * 40)
        print("%s（台灣時間）種子 %s｜%s｜%s｜%s｜帶回 %d 結晶%s｜用時 %d 分｜擊殺 %d" % (when, r.get("seed"), DIFF.get(r.get("diff"), r.get("diff") or r.get("srvDiff")), mode, res, r.get("got", 0), "（被上限擋）" if r.get("capped") else "", r.get("took", 0) // 60, r.get("kills", 0)))
        print("帳號碼末 4 碼：", str(r.get("acct", ""))[-4:], "｜深入修飾：", "、".join(r.get("mods") or []) or "無")
        for p in r.get("players") or []:
            cnt = {}
            for k in p.get("r") or []: cnt[k] = cnt.get(k, 0) + 1
            print("  %s（角色 %s）武器：%s" % (p.get("n") or "?", nm(p.get("ch", "")), "、".join(nm(w) for w in p.get("w") or []) or "無"))
            print("    遺物 %d 個：%s" % (len(p.get("r") or []), "、".join("%s×%d" % (nm(k), n) if n > 1 else nm(k) for k, n in sorted(cnt.items(), key=lambda kv: -kv[1])) or "無"))
    sys.exit(0)
if args[0] == "list":
    d = json.load(open(P, encoding="utf-8"))
    for a, v in d["acct"].items():
        m = v["meta"]
        print(a, "crystals=%d best=%d endless=%d runs=%d wins=%d earned=%d" % (m["crystals"], m["best"], m["bestEndless"], m["runs"], m["wins"], v.get("earned", 0)))
    sys.exit(0)
acct = "".join(ch for ch in args[1].upper() if ch.isalnum())
n = int(args[2])
subprocess.run(["systemctl", "stop", "webmap"], check=True)
try:
    d = json.load(open(P, encoding="utf-8"))
    m = d["acct"][acct]["meta"]
    m["crystals"] = max(0, m["crystals"] + n)
    json.dump(d, open(P, "w", encoding="utf-8"), ensure_ascii=False)
    print(acct, "crystals ->", m["crystals"])
finally:
    subprocess.run(["systemctl", "start", "webmap"], check=True)
