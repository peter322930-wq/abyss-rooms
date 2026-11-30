# Placeholder sprite set with the exact names/sizes of the Grok commission (abyss_pixel_v2.task.json),
# only to test the loader/renderer before the real art arrives. Output: art/_placeholder/ (never deploy).
import json, os, sys
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_placeholder")
man = {}

def hexc(h, a=255): h = h.lstrip("#"); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def save(path, w, h, frames, painter):
    img = Image.new("RGBA", (w * frames, h), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    for f in range(frames): painter(d, f * w, w, h, f)
    full = os.path.join(OUT, path); os.makedirs(os.path.dirname(full), exist_ok=True); img.save(full)
    man[path] = {"w": w, "h": h, "frames": frames}

def blob(col):
    def p(d, ox, w, h, f):
        k = 1 + (f % 2)
        d.ellipse([ox + 2, 2 + k, ox + w - 3, h - 3], fill=hexc(col), outline=(20, 20, 30, 255))
        d.rectangle([ox + w // 2 + 2, h // 2 - 3, ox + w // 2 + 4, h // 2], fill=(10, 10, 10, 255))
    return p

def rect(col, inset=0):
    return lambda d, ox, w, h, f: d.rectangle([ox + inset, inset, ox + w - 1 - inset, h - 1 - inset], fill=hexc(col), outline=(15, 15, 20, 255) if inset else None)

stages = {1: ("#232b24", "#3b4a3a", "#5a7a52"), 2: ("#1c2630", "#3a5a70", "#6ac0e0"), 3: ("#2a1a18", "#5a2a20", "#ff7a3a")}
for s, (fl, wl, ac) in stages.items():
    for i in range(4):
        save(f"tiles/s{s}_floor_{i}.png", 20, 20, 1, lambda d, ox, w, h, f, i=i, fl=fl: (d.rectangle([0, 0, 19, 19], fill=hexc(fl)), d.point([(3 + i * 4, 5), (12, 3 + i * 3)], fill=hexc(ac))))
    save(f"tiles/s{s}_wall_top.png", 20, 20, 1, rect(wl))
    save(f"tiles/s{s}_wall_front.png", 20, 20, 1, lambda d, ox, w, h, f, wl=wl: (d.rectangle([0, 0, 19, 19], fill=hexc(wl)), d.rectangle([0, 12, 19, 19], fill=(0, 0, 0, 120))))
    save(f"tiles/s{s}_door_open.png", 20, 20, 1, rect(ac, 2))
    save(f"tiles/s{s}_door_locked.png", 20, 20, 1, rect("#8a2a2a", 2))
    save(f"tiles/s{s}_crate.png", 20, 20, 1, rect("#7a5a32", 3))
    save(f"tiles/s{s}_pit.png", 20, 20, 1, rect("#07070c", 1))
save("tiles/s2_ice.png", 20, 20, 1, lambda d, ox, w, h, f: d.rectangle([0, 0, 19, 19], fill=hexc("#a8dcf0", 150)))
save("tiles/s3_vent_idle.png", 20, 20, 1, rect("#3a1a12", 1))
save("tiles/s3_vent_warn.png", 20, 20, 2, lambda d, ox, w, h, f: d.rectangle([ox + 1, 1, ox + 18, 18], fill=hexc("#ff8a2a" if f else "#3a1a12")))
save("tiles/s3_lava.png", 20, 20, 4, lambda d, ox, w, h, f: d.rectangle([ox, 0, ox + 19, 19], fill=(255, 120 + f * 20, 40, 255)))
for n, fr in (("idle", 2), ("walk", 4), ("roll", 4), ("hurt", 1)): save(f"player/player_{n}.png", 24, 24, fr, blob("#4a8aff"))
W = {"pistol": "#ffd25a", "shotgun": "#ff8a5a", "smg": "#9dff6a", "rail": "#6ae0ff", "rocket": "#ff5a7a", "trident": "#c48aff", "sword": "#7affff", "flamer": "#ff9a3a", "gatling": "#ffe066", "sniper": "#e8f0ff", "thunder": "#a8b8ff", "bouncer": "#ff7ad8", "frost": "#9adfff", "orb": "#5affc8"}
for k, c in W.items(): save(f"weapons/{k}.png", 24, 12, 1, rect(c, 2))
sys.path.insert(0, os.path.dirname(OUT))
E = {"slime": ("#6cd46c", 32), "slimelet": ("#9be89b", 20), "archer": ("#e8e0c8", 28), "charger": ("#d4884a", 36), "turret": ("#8a8ad4", 34), "wisp": ("#b8a8ff", 26), "sporecap": ("#c87ad4", 32), "bomber": ("#ff6a4a", 26), "icebat": ("#9adfff", 24), "frostgolem": ("#7ab0d4", 42), "icemage": ("#cfe8ff", 28), "magmaslime": ("#ff7a3a", 32), "magmalet": ("#ffb05a", 20), "salamander": ("#ff5a3a", 34), "cultist": ("#d44a6a", 28), "firewisp": ("#ffb04a", 26)}
for k, (c, s) in E.items(): save(f"enemies/{k}.png", s, s, 4, blob(c))
for i, c in ((1, "#7ab87a"), (2, "#bfefff"), (3, "#ff5a2a")):
    save(f"bosses/boss{i}_idle.png", 76, 76, 4, blob(c)); save(f"bosses/boss{i}_attack.png", 76, 76, 2, blob("#ffffff"))
save("items/coin.png", 10, 10, 4, blob("#ffd25a")); save("items/crystal.png", 12, 16, 4, blob("#7ae8ff"))
save("items/heart_small.png", 12, 12, 1, blob("#ff4a6a")); save("items/heart_big.png", 18, 18, 1, blob("#ff4a6a"))
save("items/chest_closed.png", 24, 20, 1, rect("#b8801a", 1)); save("items/chest_open.png", 24, 20, 1, rect("#ffd25a", 1))
save("items/portal.png", 40, 40, 6, blob("#8a6aff")); save("items/shop_mat.png", 24, 12, 1, rect("#6a3a5a"))
for k in ["power", "haste", "split", "pierce", "bounce", "seek", "vamp", "heart", "shield", "boots", "crit", "burn", "big", "magnet", "frostheart", "lavaheart", "roll"]: save(f"relics/{k}.png", 16, 16, 1, blob("#ffd25a"))
save("fx/bullet_player.png", 8, 8, 1, blob("#ffffff")); save("fx/bullet_enemy.png", 10, 10, 1, blob("#ff5a8a")); save("fx/bullet_frost.png", 10, 10, 1, blob("#9adfff"))
for n, c in (("heart_full", "#ff4a6a"), ("heart_empty", "#442530"), ("shield_full", "#7ad0ff"), ("shield_empty", "#223040")): save(f"ui/{n}.png", 9, 9, 1, blob(c))
json.dump(man, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
print(len(man), "placeholder sprites ->", OUT)
