"""12-02 itch.io 打包：把線上版同一批檔案複製到 _itch/abyss_itch/，index.html 開頭插入「?api=0」（itch 版沒有我們的伺服器，
進度存在玩家瀏覽器，排行榜自動隱藏），再壓成 zip（路徑用 / ，itch 才認得）。用法：python -I tools/make_itch.py [輸出zip路徑]"""
import os, shutil, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "_itch", "abyss_itch")
FILES = ["achieve.js", "credits.html", "CREDITS.md", "data.js", "game.js", "gen.js", "i18n.js", "index.html", "lore.js", "net.js", "skins.js", "favicon.ico", "manifest.webmanifest"]
DIRS = ["art/claude", "lang", "music", "vendor", "icons"]
INJECT = ('<script>/* itch.io 版：進度存在玩家瀏覽器（沒有我們的伺服器） */try{var q=new URLSearchParams(location.search);'
          'if(!q.has("api")){q.set("api","0");history.replaceState(null,"",location.pathname+"?"+q.toString()+location.hash);}}catch(e){}'
          # 12-05 itch 版也把匿名遊玩紀錄＋新手問卷送回我們的伺服器（報表裡叫 abyss_itch），帳號／排行榜／社區照樣關
          'window.ABYSS_ITCH=1;window.ABYSS_API_BASE="https://abyss.wujiegames.com";</script>'
          # 12-04 玩家社區、好友、邀請連結都要我們的伺服器 → itch 版藏起來（12-05 起新手問卷開著，答案送回我們的伺服器）
          '<style>#bComm,#bFriends,#bMpInvite,#mpInvMsg,#bToComm{display:none!important}</style>')

if os.path.isdir(OUT_DIR):
    shutil.rmtree(OUT_DIR)
os.makedirs(OUT_DIR)
for f in FILES:
    shutil.copy2(os.path.join(ROOT, f), os.path.join(OUT_DIR, f))
for d in DIRS:
    shutil.copytree(os.path.join(ROOT, d), os.path.join(OUT_DIR, d), ignore=shutil.ignore_patterns("__pycache__", "*.py", "*_preview.png"))
p = os.path.join(OUT_DIR, "index.html")
html = open(p, encoding="utf-8").read()
assert "<head>" in html, "index.html 沒有 <head>"
html = html.replace("<head>", "<head>" + INJECT, 1)
open(p, "w", encoding="utf-8", newline="").write(html)

zip_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "_itch", "abyss_rooms_itch.zip")
n = 0
with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
    for base, _, files in os.walk(OUT_DIR):
        for f in files:
            full = os.path.join(base, f)
            z.write(full, os.path.relpath(full, OUT_DIR).replace(os.sep, "/"))
            n += 1
print(f"{n} files -> {zip_path} ({os.path.getsize(zip_path) // 1024} KB)")
