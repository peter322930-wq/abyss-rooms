import { artLabel } from './11_panels.js';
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
    ART.ok[set] = true; artLabel?.();
    for (const [p, info] of Object.entries(m)) {
      const img = new Image();
      img.onload = () => { const fr = info.frames || Math.max(1, Math.round(img.width / (info.w || img.height))); ART.S[set][p.replace(/\.png$/i, "")] = { img, frames: fr, w: info.w || img.width / fr, h: info.h || img.height }; };
      img.src = def.base + p;
    }
  }).catch(() => { });
}
const spr = (k) => ART.S[ART.mode]?.[k] ?? null;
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

export { $, ART, ART_SETS, CTRL, G, RH, RW, T, TAU, VH, VW, animF, blit, clamp, cv, cx, dist, isTouch, saveCtrl, spr, tinted };
