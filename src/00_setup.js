import { artLabel } from './11_panels.js';
import { last } from './15_main.js';
// 11-30 共用遊戲狀態：各模組之間會互相改的狀態都放在這裡（玩家 P、這一局 R、目前房間 room、子彈／敵人清單…）
const G = {};
// 11-29 anti-tamper (owner's engineer friend changed DATA.weapons from the browser console): the game tables are frozen, so
// console edits such as DATA.weapons.pistol.dmg = 999 do nothing. Everything else (player, run, saves) already lives inside this
// closure; the test hook below is only exposed when the page is opened from disk (file://), never on the website.
// NOTE: this stops casual console cheats only - a determined player can still edit the code; real rewards need a server check.
(function deepFreeze(o) { if (!o || typeof o !== "object" || Object.isFrozen(o)) return; Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); })(DATA);
const T = 40, RW = GEN.RW, RH = GEN.RH, VW = RW * T, VH = RH * T;
const cv = document.getElementById("game"), cx = cv.getContext("2d");
const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
// 11-30 操作設定（存在這台裝置）：按鈕大小、左手模式、受傷震動、畫質（auto 會在卡頓時自動降級）
const CTRL = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem("abyss_ctrl") || "{}") || {}; } catch { } return Object.assign({ size: 1, left: false, vib: true, quality: "auto" }, o); })();
function applyCtrl() { document.body.classList.toggle("ctl-left", !!CTRL.left); document.documentElement.style.setProperty("--bs", String(CTRL.size)); }
function saveCtrl() { try { localStorage.setItem("abyss_ctrl", JSON.stringify(CTRL)); } catch { } applyCtrl(); }
applyCtrl(); try { document.fonts?.load?.("16px Cubic11"); } catch { }   // 先載入像素字型，畫布第一幀就用得到

// ---------------------------------------------------------------- 11-29 pixel art v2 (Grok sprites in art/v2/, manifest.json).
// Any sprite that is missing falls back to the original canvas drawing, so the old look is always one toggle away (?art=classic).
// 11-29: only Claude's pixel set is kept (owner's choice). Missing sprites still fall back to the old canvas drawing.
const QS = new URLSearchParams(location.search);
const ART_SETS = { claude: { label: "像素・Claude 版", base: QS.get("artbase2") || "art/claude/" } };   // artbase2= only for tests
const ART = { mode: "claude", S: {}, ok: {} };
for (const [set, def] of Object.entries(ART_SETS)) {
  ART.S[set] = {};
  if (location.protocol === "file:") break;   // file:// cannot fetch (and stalls headless virtual time) -> classic look
  fetch(def.base + "manifest.json", { cache: "no-cache" }).then((r) => r.ok ? r.json() : null).then((m) => {
    if (!m) return;
    ART.ok[set] = true; artLabel?.(); setTimeout(() => icNode(document.body), 0);   // 12-01 已經在畫面上的文字也換成像素圖示
    for (const [p, info] of Object.entries(m)) {
      const img = new Image();
      img.onload = () => { const fr = info.frames || Math.max(1, Math.round(img.width / (info.w || img.height))); ART.S[set][p.replace(/\.png$/i, "")] = { img, frames: fr, w: info.w || img.width / fr, h: info.h || img.height }; };
      img.src = def.base + p;
    }
  }).catch(() => { });
}
const spr = (k) => ART.S[ART.mode]?.[k] ?? null;
// 12-01 主人：Emoji 換成自製像素圖示（art/claude_src/icons_1201.py 畫的）；沒載入（原版畫風／file://）就照舊顯示字元。新增遺物圖示兩邊都要加
const ICON = { "✦": "power", "⚙": "haste", "◈": "split", "➹": "pierce", "↯": "bounce", "◉": "seek", "♥": "vamp", "❤": "heart", "⬡": "shield", "»": "boots", "⚅": "crit", "♨": "burn", "●": "big", "⊕": "magnet", "❄": "frost", "▮": "beam", "◠": "reach", "⟲": "mirror", "💧": "manamag", "🌀": "siphon", "🔋": "thrift", "☾": "roll", "💰": "coin", "💎": "gem", "🔫": "gun",
  // 12-01 第二批：大廳／選單／成就／外觀／提示文字
  "⚠": "warn", "👑": "crown", "☠": "skull", "🏆": "trophy", "⚔": "swords", "🔥": "burn", "💥": "blast", "🔴": "ruby", "📖": "book", "🚪": "door", "✚": "heal", "☁": "cloud", "📱": "phone", "🎵": "note", "♪": "note", "💾": "save", "⏱": "timer", "📜": "scroll", "🏮": "lantern", "✔": "check", "🔄": "refresh", "💣": "bomb", "🧙": "wizard", "🎭": "masks", "👥": "party", "🔊": "sound", "🔇": "mute", "🌿": "vine", "🔒": "lock", "🔵": "blue_orb", "▶": "play", "☢": "hazard", "🎨": "palette", "🧊": "ice_cube", "🧲": "magnet", "⏳": "hourglass", "🎚": "slider", "🙂": "smile", "🫗": "potion", "🧪": "potion", "💬": "speech", "⛲": "fountain", "🛡": "shield", "🪞": "mirror", "🎁": "gift", "📦": "crate", "🔮": "orb", "🛒": "cart", "🍃": "leaf", "🥷": "ninja", "✨": "sparkles", "🌈": "rainbow", "☀": "sun", "🐱": "cat" };
const ICON_RE = new RegExp("(" + Object.keys(ICON).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")️?", "gu");
// 12-01 網頁上（大廳、選單、成就、外觀…）的文字：出現上面的字元就自動換成像素圖（之後新加的選單文字也會自動換）
function icNode(root) {
  if (!ART.ok[ART.mode] || !root) return;
  const base = ART_SETS[ART.mode].base, list = [];
  if (root.nodeType === 3) list.push(root);
  else { const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (tw.nextNode()) list.push(tw.currentNode); }
  for (const n of list) {
    const p = n.parentElement, s = n.nodeValue; if (!p || !s || p.closest("script,style,textarea,input,option,title,#hud-touch")) continue;
    ICON_RE.lastIndex = 0; if (!ICON_RE.test(s)) continue;
    const frag = document.createDocumentFragment(); let last = 0, m; ICON_RE.lastIndex = 0;
    while ((m = ICON_RE.exec(s))) { if (m.index > last) frag.append(s.slice(last, m.index)); const img = document.createElement("img"); img.className = "ic1"; img.src = base + "icons/" + ICON[m[1]] + ".png"; img.alt = m[1]; frag.append(img); last = m.index + m[0].length; }
    if (last < s.length) frag.append(s.slice(last)); n.replaceWith(frag);
  }
}
new MutationObserver((ms) => { for (const m of ms) { if (m.type === "characterData") icNode(m.target); else for (const n of m.addedNodes) icNode(n); } }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
// 12-01 畫布上的文字（橫幅、飄字、狀態）：字元換成像素圖示，照目前 textAlign 對齊；黑色字影那一次只留位置不畫圖
function fillTextIc(t, x, y, size = parseInt(cx.font) || 14) {
  ICON_RE.lastIndex = 0; if (!ART.ok[ART.mode] || !ICON_RE.test(String(t))) { cx.fillText(t, x, y); return; }
  const parts = String(t).split(ICON_RE), sz = Math.round(size * 1.1), shadow = cx.fillStyle === "#000000";
  const seg = parts.map((p, i) => i % 2 ? { ic: p, w: icSpr(p) ? sz + 1 : cx.measureText(p).width } : { t: p, w: cx.measureText(p).width });
  const w = seg.reduce((a, s) => a + s.w, 0), al = cx.textAlign; let x0 = al === "center" ? x - w / 2 : al === "right" || al === "end" ? x - w : x; cx.textAlign = "left";
  for (const s of seg) { if (s.ic !== undefined) { const sp = icSpr(s.ic); if (sp) { if (!shadow) cx.drawImage(sp.img, 0, 0, sp.w, sp.h, Math.round(x0), Math.round(y - sz * 0.85), sz, sz); } else cx.fillText(s.ic, x0, y); } else if (s.t) cx.fillText(s.t, x0, y); x0 += s.w; }
  cx.textAlign = al;
}
const icSpr = (g) => ICON[g] ? spr("icons/" + ICON[g]) : null;
function icDraw(g, x, y, size) { const s = icSpr(g); if (s) { cx.drawImage(s.img, 0, 0, s.w, s.h, Math.round(x), Math.round(y), size, size); return size; } cx.fillText(g, x, y + size * 0.8); return cx.measureText(g).width; }   // 畫在 (x, y) 左上角；回傳佔的寬度
function icHtml(g, cls = "pic") { return ICON[g] && ART.ok[ART.mode] ? `<img class="${cls}" src="${ART_SETS[ART.mode].base}icons/${ICON[g]}.png" alt="${g}">` : g; }
const tintCache = new Map();
function tinted(s, color) {   // solid-color silhouette (hit flash / wind-up blink / player bullet colors), cached per sprite+color
  const key = s.img.src + color; let c = tintCache.get(key); if (c) return c;
  c = document.createElement("canvas"); c.width = s.img.width; c.height = s.img.height; const g = c.getContext("2d");
  g.drawImage(s.img, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  tintCache.set(key, c); return c;
}
// draw frame `f` of sprite s centred on (x,y) at width `dw` (keeps aspect); flip = mirror horizontally
function blit(s, x, y, f, dw, flip = false, src = null, ay = 0.5) {
  const dh = dw * s.h / s.w; f = ((f % s.frames) + s.frames) % s.frames;
  cx.save(); cx.translate(x, y); if (flip) cx.scale(-1, 1);
  cx.drawImage(src || s.img, f * s.w, 0, s.w, s.h, -dw / 2, -dh * ay, dw, dh); cx.restore();
}
const animF = (fps, off = 0) => Math.floor(performance.now() / 1000 * fps + off);

export { $, ART, ART_SETS, CTRL, G, RH, RW, T, TAU, VH, VW, animF, blit, clamp, cv, cx, dist, fillTextIc, icDraw, icHtml, icSpr, isTouch, saveCtrl, spr, tinted };
