# Run on the VPS (python3): mounts server/abyss_api.py under /api/abyss/ in /root/webmap/webmap_server.py
import shutil, sys, time
P = "/root/webmap/webmap_server.py"
src = open(P, encoding="utf-8").read()
if "abyss_api" in src:
    print("already patched"); sys.exit(0)
shutil.copy(P, P + time.strftime(".bak_%Y%m%d_%H%M%S"))
old = '''        path = self.path.split("?")[0]
        try:
            if path == "/api/push":'''
assert src.count(old) == 1
src = src.replace(old, '''        path = self.path.split("?")[0]
        try:
            if path.startswith("/api/abyss/"):     # Abyss Rooms progress API (abyss_api.py)
                import abyss_api
                return abyss_api.handle(self, path)
            if path == "/api/push":''')
open(P, "w", encoding="utf-8").write(src)
print("patched")
