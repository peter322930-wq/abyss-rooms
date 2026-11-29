"""Admin tool on the VPS (the web server keeps accounts in memory, so this stops it for a second while editing).
  python3 abyss_admin.py list
  python3 abyss_admin.py give <account code> <crystals>     (negative to take away)
"""
import json, subprocess, sys
P = "/root/webmap/abyss_accounts.json"
args = sys.argv[1:]
if not args or args[0] not in ("list", "give"):
    print(__doc__); sys.exit(1)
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
