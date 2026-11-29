// 深淵房間 - game engine. Original code. Credits: see CREDITS.md
(() => {
"use strict";
const T = 40, RW = GEN.RW, RH = GEN.RH, VW = RW * T, VH = RH * T;
const cv = document.getElementById("game"), cx = cv.getContext("2d");
const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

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

// ---------------------------------------------------------------- save (meta progression, localStorage, debounced like abyssal-walker's autosave)
const SAVE_KEY = "abyss_rooms_v1";
const meta = Object.assign({ crystals: 0, up: {}, best: 0, runs: 0, wins: 0 }, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"));
let saveT = 0; const saveSoon = () => { saveT = 0.8; };
const saveNow = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch { } };
const lv = (id) => meta.up[id] ?? 0;

// ---------------------------------------------------------------- audio (tiny synth)
let AC = null, muted = false;
function beep(f, d = 0.06, type = "square", vol = 0.05, slide = 0) {
  if (muted) return; try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), AC.currentTime + d);
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch { }
}
const SFX = { shoot: () => beep(660, 0.04, "square", 0.025, -200), hit: () => beep(220, 0.05, "sawtooth", 0.04, -80), boom: () => beep(90, 0.25, "sawtooth", 0.08, -60),
  coin: () => beep(1200, 0.05, "triangle", 0.04, 300), hurt: () => beep(140, 0.2, "square", 0.08, -60), pick: () => beep(520, 0.15, "triangle", 0.06, 400), door: () => beep(300, 0.1, "triangle", 0.05, 100) };

// ---------------------------------------------------------------- input
const keys = new Set(); const mouse = { x: VW / 2, y: VH / 2, down: false }; let usingMouse = !isTouch;
// 11-29 fix: read the PHYSICAL key (e.code). With the Bopomofo IME on, e.key is "ㄋ"/"Process" instead of "s", so a key could go
// down as one name and up as another and stay "held" forever (S seemed to move up / sideways). Also drop every held key on blur.
const CODE = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyE: "e", KeyJ: "j", Space: " ", Escape: "escape", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright" };
const keyName = (e) => CODE[e.code] ?? (e.key || "").toLowerCase();
addEventListener("keydown", (e) => { const k = keyName(e); if (CODE[e.code] || k === " ") e.preventDefault(); if (e.repeat) return; keys.add(k); if (state === "play") { if (k === "q") swapWeapon(); if (k === "e") interact(); if (k === " ") roll(); if (k === "escape") togglePause(); } });
addEventListener("keyup", (e) => keys.delete(keyName(e)));
const releaseAll = () => { keys.clear(); mouse.down = false; };
addEventListener("blur", releaseAll); document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });
function toView(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
cv.addEventListener("mousemove", (e) => { const p = toView(e); mouse.x = p.x; mouse.y = p.y; usingMouse = true; });
cv.addEventListener("mousedown", () => { mouse.down = true; usingMouse = true; });
addEventListener("mouseup", () => { mouse.down = false; });
// touch: left half = floating joystick, buttons on the right
const stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 }; const touchBtn = { fire: false };
const stickEl = $("stick"), knobEl = $("knob");
document.addEventListener("touchstart", (e) => {
  for (const t of e.changedTouches) {
    if (t.target.closest?.(".btn") || t.target.closest?.(".panel")) continue;
    if (t.clientX < innerWidth * 0.5 && stick.id === null) { stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; stick.dx = stick.dy = 0; stickEl.style.display = "block"; stickEl.style.left = t.clientX - 60 + "px"; stickEl.style.top = t.clientY - 60 + "px"; knobEl.style.transform = "translate(0px,0px)"; }
  }
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  for (const t of e.changedTouches) if (t.identifier === stick.id) {
    let dx = t.clientX - stick.ox, dy = t.clientY - stick.oy; const m = Math.hypot(dx, dy), R = 55;
    if (m > R) { dx = dx / m * R; dy = dy / m * R; }
    stick.dx = dx / R; stick.dy = dy / R; knobEl.style.transform = `translate(${dx}px,${dy}px)`;
  }
}, { passive: true });
const endTouch = (e) => { for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.id = null; stick.dx = stick.dy = 0; stickEl.style.display = "none"; } };
document.addEventListener("touchend", endTouch); document.addEventListener("touchcancel", endTouch);
function holdBtn(id, on, off) { const b = $(id); b.addEventListener("touchstart", (e) => { e.preventDefault(); on(); }, { passive: false }); b.addEventListener("touchend", (e) => { e.preventDefault(); off?.(); }); b.addEventListener("mousedown", (e) => { e.preventDefault(); on(); }); b.addEventListener("mouseup", () => off?.()); }
holdBtn("bFire", () => { touchBtn.fire = true; }, () => { touchBtn.fire = false; });
holdBtn("bRoll", () => roll()); holdBtn("bSwap", () => swapWeapon()); holdBtn("bUse", () => interact()); holdBtn("bPause", () => togglePause());

// ---------------------------------------------------------------- run state
let state = "lobby", R = null, P = null, room = null, floorMap = null;
let temps = [], lines = [], bullets = [], enemies = [], parts = [], texts = [], pickups = [], shake = 0, fade = 0, fadeTo = null, hitstop = 0, bannerT = 0, bannerTxt = "";

function newPlayer() {
  const p = { x: VW / 2, y: VH / 2, r: 12, hp: 6, maxHp: 6, shield: 2, maxShield: 2, shieldDelay: 3, shieldT: 0, inv: 0, speed: 190,
    dmgMul: 1, rateMul: 1, extraShots: 0, pierce: 0, bounce: 0, homing: 0, lifesteal: 0, crit: 0.05, burn: 0, sizeMul: 1, magnet: false, coinMul: 1,
    rollCd: 1, rollBuff: false, burnMul: 1, spin: 0, slowT: 0, frostImmune: false, lavaImmune: false, freezeHit: false, rollT: 0, rollCdT: 0, buffT: 0, rx: 0, ry: 0, aim: 0,
    weapons: ["pistol"], wi: 0, fireT: 0, relics: [], coins: 0, revive: lv("revive") > 0, face: 1 };
  p.maxHp += lv("hp"); p.hp = p.maxHp; p.dmgMul *= 1 + 0.08 * lv("dmg"); p.coins += 15 * lv("coins");
  return p;
}
function startRun(endless = false) {
  R = { endless, depth: 1, loop: 0, seed: Math.floor(Math.random() * 1e9), floor: 1, crystals: 0, mult: 1, mods: [], kills: 0, t: 0, eliteBonus: 0, hpMul: 1, countBonus: 0, bulletMul: 1,
    relicDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.relics).filter((k) => !DATA.relics[k].stage).map((k) => [k, 2]))),
    weaponDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.weapons).filter((k) => k !== "pistol").map((k) => [k, 2]))) };
  R.rng = GEN.rng(R.seed);
  P = newPlayer();
  if (lv("relic")) giveRelic(R.relicDeck.draw(R.rng), true);
  meta.runs++; saveSoon();
  enterFloor(1);
  setState("play");
}
// 11-29 endless mode: depth counts up forever, the three themes repeat (loop = how many times round). Enemies and bosses scale with
// depth without a cap (HP grows faster than linear, +1 damage per loop); the player grows after every boss and relics can stack.
function scale() {
  if (!R.endless) return { hp: 1 + 0.35 * (R.floor - 1), dmg: 0, count: 0, elite: 0, bullet: 1, boss: 1 };
  const D = R.depth, L = R.loop;
  return { hp: (1 + 0.35 * (D - 1)) * Math.pow(1.06, D - 1), dmg: L, count: Math.min(6, L), elite: Math.min(0.4, 0.03 * L), bullet: Math.min(1.5, 1 + 0.04 * L), boss: (1 + 0.5 * L) * Math.pow(1.06, D - 1) };
}
function enterFloor(depth) {
  R.depth = depth; R.loop = Math.floor((depth - 1) / 3); const n = ((depth - 1) % 3) + 1;
  R.floor = n; floorMap = GEN.floor(R.seed, depth, DATA.floors[n].rooms);
  for (const c of floorMap.values()) { c.visited = false; c.cleared = c.type !== "normal" && c.type !== "boss"; c.items = []; c.grid = GEN.roomGrid(c.layout, c.doors, DATA.floors[n].trap, c.seed, c.type); c.crateHp = {}; }
  const start = [...floorMap.values()].find((c) => c.type === "start");
  goRoom(start, null);
  const tr = DATA.floors[n].trap;
  if (tr) setTimeout(() => banner(tr === "frost" ? "❄ 冰霜地板會讓你大幅減速，繞開它！（寒霜之心可以免疫）" : "♨ 發光的地板會噴出岩漿，等它退了再走！（熔心護符可以免疫）"), 2700);
  banner(R.endless ? `∞ 第 ${depth} 層　${DATA.floors[n].name}（第 ${R.loop + 1} 輪）` : `第 ${n} 層　${DATA.floors[n].name}`);
}
function banner(t) { bannerTxt = t; bannerT = 2.6; }

// ---------------------------------------------------------------- rooms
const DOOR = { n: { x: VW / 2, y: 10 }, s: { x: VW / 2, y: VH - 10 }, w: { x: 10, y: VH / 2 }, e: { x: VW - 10, y: VH / 2 } };
function goRoom(c, fromDir) {
  room = c; bullets = []; parts = []; texts = []; temps = []; lines = [];
  enemies = []; pickups = c.items;
  if (fromDir) { const d = GEN.OPP[fromDir], p = DOOR[d]; P.x = p.x + (d === "w" ? 50 : d === "e" ? -50 : 0); P.y = p.y + (d === "n" ? 50 : d === "s" ? -50 : 0); }
  else { P.x = VW / 2; P.y = VH / 2 + 60; }
  const first = !c.visited; c.visited = true;
  for (const [d, [dx, dy]] of Object.entries(GEN.DIRS)) { const o = floorMap.get(GEN.key(c.x + dx, c.y + dy)); if (o) o.seen = true; }
  c.seen = true;
  if (!c.cleared) {
    if (c.type === "boss") spawnBoss(); else spawnWave(c);
    if (enemies.length) SFX.door();
  }
  if (first && c.type === "treasure") { c.items.push({ kind: "chest", x: VW / 2, y: VH / 2 - 30, r: 22 }); }
  if (first && c.type === "shop") stockShop(c);
  if (first && c.type === "start" && R.depth === 1 && !c.hinted) { c.hinted = true; c.items.push({ kind: "weapon", id: R.weaponDeck.draw(R.rng), x: VW / 2 + 90, y: VH / 2 - 40, r: 16 }); }
}
function locked() { return !room.cleared && enemies.some((e) => !e.dead); }
function spawnWave(c) {
  const r = GEN.rng(c.seed), F = DATA.floors[R.floor], n = Math.min(14, 3 + R.floor + r.int(3) + R.countBonus + scale().count);
  for (let i = 0; i < n; i++) {
    let x, y, ok = false;
    for (let t = 0; t < 40 && !ok; t++) { x = T * (2 + r.int(RW - 4)) + T / 2; y = T * (2 + r.int(RH - 4)) + T / 2; ok = c.grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && Math.hypot(x - P.x, y - P.y) > 170; }
    if (ok) addEnemy(r.pick(F.pool), x, y, r);
  }
}
function pickElite(r) {
  const cand = Object.entries(DATA.elites).filter(([, e]) => e.minFloor <= R.floor);
  const tot = cand.reduce((s, [, e]) => s + e.weight, 0); let x = r() * tot;
  for (const [k, e] of cand) { x -= e.weight; if (x <= 0) return k; }
  return cand[0][0];
}
function addEnemy(type, x, y, r, opts = {}) {
  const d = DATA.enemies[type], hpScale = scale().hp * R.hpMul;
  const e = { type, d, x, y, r: d.r, hp: d.hp * hpScale, maxHp: d.hp * hpScale, speed: d.speed, spawn: opts.instant ? 0 : 0.7, t: r() * 2, flash: 0, burn: 0, burnT: 0, vx: 0, vy: 0, st: "idle", stT: 0, elite: null };
  const ec = 0.06 + 0.05 * R.floor + R.eliteBonus + scale().elite;
  if (!opts.noElite && r() < ec) {
    const a = pickElite(r), b = r() < 0.25 * R.floor ? pickElite(r) : null, list = [a];
    if (b && b !== a && !DATA.elites[a].incompatible.includes(b) && !DATA.elites[b].incompatible.includes(a)) list.push(b);
    e.elite = list;
    for (const k of list) { const m = DATA.elites[k].mods; if (m.hp) { e.hp *= m.hp; e.maxHp *= m.hp; } if (m.speed) e.speed *= m.speed; if (m.r) e.r *= m.r; if (m.regen) e.regen = m.regen; if (m.deathBurst) e.deathBurst = m.deathBurst; }
  }
  enemies.push(e); return e;
}
function spawnBoss() {
  const b = DATA.bosses[R.floor], hp = b.hp * R.hpMul * scale().boss;
  enemies.push({ type: "boss", boss: true, d: { name: b.name, color: b.color, touch: 2, coins: 12 }, name: b.name, x: VW / 2, y: VH / 2 - 60, r: b.r, hp, maxHp: hp, speed: 70,
    spawn: 1.2, t: 0, flash: 0, burn: 0, burnT: 0, patterns: b.patterns, pi: 0, st: "move", stT: 2, ang: 0, vx: 0, vy: 0 });
  banner(`⚠ ${b.name}`);
}
function stockShop(c) {
  const r = GEN.rng(c.seed), xs = [VW / 2 - 140, VW / 2, VW / 2 + 140];
  const sr = stageRelic(), relic = sr && !hasRelic(sr) && r() < 0.45 ? sr : R.relicDeck.draw(r, R.endless ? [] : P.relics), weapon = R.weaponDeck.draw(r, P.weapons);
  c.items.push({ kind: "relic", id: relic, x: xs[0], y: VH / 2, r: 16, price: 28 + 6 * R.depth });
  c.items.push({ kind: "heart", x: xs[1], y: VH / 2, r: 14, price: 10 });
  if (weapon) c.items.push({ kind: "weapon", id: weapon, x: xs[2], y: VH / 2, r: 16, price: DATA.weapons[weapon].price + 4 * R.depth });
}

// ---------------------------------------------------------------- 11-29 stage traps
// frost (4): slows the player to 40%. lava vent (5): every 5 s it warns (0.5 s) then is lava for 1.2 s; two staggered groups.
// temps: boss-made temporary frost / lava patches {tx, ty, kind, warn, life}
function ventPhase(tx, ty) { return (R.t + ((tx + ty) % 2) * 2.5) % 5; }
function floorKind(x, y) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T), v = room.grid[ty]?.[tx];
  for (const t of temps) if (t.tx === tx && t.ty === ty) { if (t.warn > 0) return "warn"; return t.kind; }
  if (v === 4) return "frost";
  if (v === 5) { const ph = ventPhase(tx, ty); return ph >= 3.8 ? "lava" : ph >= 3.3 ? "warn" : "vent"; }
  return "";
}
function addTemp(tx, ty, kind, warn, life) { if (tx < 1 || ty < 1 || tx > RW - 2 || ty > RH - 2) return; const v = room.grid[ty][tx]; if (v === 1 || v === 2 || v === 3) return; if (temps.some((t) => t.tx === tx && t.ty === ty)) return; temps.push({ tx, ty, kind, warn, life }); }
function stageRelic() { return Object.keys(DATA.relics).find((k) => DATA.relics[k].stage === R.floor) ?? null; }
function hasRelic(id) { return P.relics.includes(id); }

// ---------------------------------------------------------------- collision
function tileAt(x, y) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= RW || ty >= RH) return 1; return room.grid[ty][tx]; }
function isDoorTile(tx, ty) { return (ty === 0 || ty === RH - 1) && (tx === 9 || tx === 10) || (tx === 0 || tx === RW - 1) && (ty === 5 || ty === 6); }
function solidAt(tx, ty, mode) {
  if (tx < 0 || ty < 0 || tx >= RW || ty >= RH) return mode !== "player";   // the player may step into the doorway edge
  const v = room.grid[ty][tx];
  if (v === 0 && isDoorTile(tx, ty) && (mode !== "player" || locked())) return true;
  if (mode === "ghost") return v === 1;
  if (mode === "bullet") return v === 1 || v === 2;
  return v === 1 || v === 2 || v === 3;
}
function hits(x, y, r, mode) {
  for (let ty = Math.floor((y - r) / T); ty <= Math.floor((y + r) / T); ty++) for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) {
    if (!solidAt(tx, ty, mode)) continue;
    const nx = clamp(x, tx * T, tx * T + T), ny = clamp(y, ty * T, ty * T + T);
    if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
  }
  return false;
}
function move(o, dx, dy, mode) {
  let hitW = false;
  if (!hits(o.x + dx, o.y, o.r, mode)) o.x += dx; else hitW = true;
  if (!hits(o.x, o.y + dy, o.r, mode)) o.y += dy; else hitW = true;
  return hitW;
}
function los(a, b) { const n = Math.ceil(dist(a, b) / 16); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; const v = tileAt(x, y); if (v === 1 || v === 2) return false; } return true; }

// ---------------------------------------------------------------- combat
function weapon() { return DATA.weapons[P.weapons[P.wi]]; }
function nearestEnemy() { let best = null, bd = 1e9; for (const e of enemies) { if (e.dead || e.spawn > 0) continue; const d = dist(P, e); if (d < bd && los(P, e)) { bd = d; best = e; } } if (!best) for (const e of enemies) { if (e.dead || e.spawn > 0) continue; const d = dist(P, e); if (d < bd) { bd = d; best = e; } } return best; }
function shoot(dt) {
  P.fireT -= dt;
  const want = mouse.down || keys.has("j") || touchBtn.fire || (isTouch && !usingMouse && autoFire());
  const w = weapon();
  if (w.spinup) P.spin = want ? Math.min(1.5, P.spin + dt) : Math.max(0, P.spin - dt * 2);
  if (!want || P.fireT > 0 || P.rollT > 0) return;
  P.fireT = 1 / (w.rate * P.rateMul * (w.spinup ? 1 + (w.spinup - 1) * P.spin / 1.5 : 1));
  if (w.melee) { slash(w); return; }
  const n = w.count + P.extraShots, baseA = P.aim;
  for (let i = 0; i < n; i++) {
    let a = baseA;
    if (w.fan) a += (i - (n - 1) / 2) * w.fan; else if (n > 1) a += (i - (n - 1) / 2) * (w.spread > 0.2 ? w.spread / n : 0.12);
    a += (Math.random() - 0.5) * w.spread;
    const crit = Math.random() < P.crit, buff = P.buffT > 0 ? 1.5 : 1;
    bullets.push({ x: P.x + Math.cos(baseA) * 18, y: P.y + Math.sin(baseA) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size * P.sizeMul, dmg: w.dmg * P.dmgMul * buff * (crit ? 2 : 1), crit,
      own: "p", life: w.range / w.speed, pierce: (w.pierce ?? 0) + P.pierce, bounce: P.bounce + (w.bounceW ?? 0), chain: w.chain ?? 0, ignite: !!w.ignite, chill: w.chill ?? 0, homing: (w.homing ?? 0) + P.homing, blast: w.blast ?? 0, color: w.color, hit: new Set() });
  }
  for (let i = 0; i < 3; i++) parts.push({ x: P.x + Math.cos(baseA) * 20, y: P.y + Math.sin(baseA) * 20, vx: Math.cos(baseA + (Math.random() - 0.5)) * 120, vy: Math.sin(baseA + (Math.random() - 0.5)) * 120, life: 0.12, c: w.color, s: 3 });
  SFX.shoot();
}
// 11-29 光劍: arc slash in front of the player; hits every enemy in the arc once and cuts enemy bullets
function slash(w) {
  const crit = Math.random() < P.crit, buff = P.buffT > 0 ? 1.5 : 1, dmg = w.dmg * P.dmgMul * buff * (crit ? 2 : 1), R2 = w.melee * Math.sqrt(P.sizeMul);
  const inArc = (x, y, r = 0) => { const d = Math.hypot(x - P.x, y - P.y); if (d > R2 + r) return false; let da = Math.atan2(y - P.y, x - P.x) - P.aim; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= w.arc / 2 + (r / Math.max(d, 1)); };
  for (const e of enemies) if (!e.dead && e.spawn <= 0 && inArc(e.x, e.y, e.r)) damageEnemy(e, dmg, crit, true, { ignite: false });
  let cut = 0; for (const b of bullets) if (b.own === "e" && inArc(b.x, b.y)) { b.life = 0; cut++; }
  for (let ty = Math.floor((P.y - R2) / T); ty <= Math.floor((P.y + R2) / T); ty++) for (let tx = Math.floor((P.x - R2) / T); tx <= Math.floor((P.x + R2) / T); tx++) if (room.grid[ty]?.[tx] === 2 && inArc(tx * T + 20, ty * T + 20)) breakCrate(tx, ty);
  for (let i = 0; i <= 10; i++) { const a = P.aim - w.arc / 2 + w.arc * i / 10; parts.push({ x: P.x + Math.cos(a) * R2 * 0.85, y: P.y + Math.sin(a) * R2 * 0.85, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: 0.18, c: w.color, s: 5 }); }
  if (cut) texts.push({ x: P.x, y: P.y - 26, t: `斬斷 ${cut} 發`, c: "#7affff", life: 0.6 });
  beep(820, 0.06, "sawtooth", 0.03, -500);
}
function autoFire() { return false; }   // touch players hold the fire button (auto-aim picks the target)
function enemyShot(e, a, speed, dmg = 1, r = 6, color = "#ff5a8a", fx = {}) { bullets.push({ slow: fx.slow ?? 0, life2: fx.life, x: e.x, y: e.y, vx: Math.cos(a) * speed * R.bulletMul * scale().bullet, vy: Math.sin(a) * speed * R.bulletMul * scale().bullet, r, dmg, own: "e", life: fx.life ?? 4, color: fx.slow ? "#9adfff" : color, hit: new Set(), pierce: 0, bounce: 0 }); }
function hurtPlayer(n) {
  if (P.inv > 0 || P.rollT > 0 || state !== "play") return;
  if (n > 0) n += scale().dmg;
  P.shieldT = P.shieldDelay;
  if (P.shield > 0) { P.shield--; } else { P.hp -= n; }
  P.inv = 1; shake = 8; SFX.hurt();
  burst(P.x, P.y, "#ff4a4a", 12);
  if (P.hp <= 0) {
    if (P.revive) { P.revive = false; P.hp = Math.ceil(P.maxHp / 2); P.inv = 2; banner("✚ 復活！"); for (const e of enemies) if (!e.boss) e.hp -= 30; return; }
    die();
  }
}
function damageEnemy(e, dmg, crit, src, b) {
  if (e.dead || e.spawn > 0) return;
  if (src && b?.chill) e.slowT = b.chill;
  if (src && P.freezeHit && (e.freezeCd ?? 0) <= 0) { e.frozenT = e.boss ? 0.3 : 0.8; e.freezeCd = e.boss ? 3 : 1.6; }
  e.hp -= dmg; e.flash = 0.08;
  texts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - e.r, t: crit ? "✦" + Math.round(dmg) : String(Math.round(dmg * 10) / 10), c: crit ? "#ffd25a" : "#fff", life: 0.6 });
  if (src && (P.burn || b?.ignite)) { e.burn = 2.5; }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; R.kills++; burst(e.x, e.y, e.d.color, e.boss ? 60 : 16); shake = Math.max(shake, e.boss ? 14 : 3); SFX.hit();
  const coins = Math.round((e.d.coins ?? 1) * P.coinMul * (e.elite ? 2 : 1));
  for (let i = 0; i < coins; i++) pickups.push({ kind: "coin", x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, r: 7 });
  if (e.elite) pickups.push({ kind: "crystal", n: 1, x: e.x, y: e.y, r: 8 });
  if (Math.random() < 0.06 && !e.boss) pickups.push({ kind: "heartsmall", x: e.x, y: e.y, r: 9 });
  if (Math.random() < P.lifesteal) { P.hp = Math.min(P.maxHp, P.hp + 1); texts.push({ x: P.x, y: P.y - 20, t: "+1❤", c: "#ff7a9a", life: 0.8 }); }
  if (e.d.splitInto) for (let i = 0; i < 2; i++) { const s = addEnemy(e.d.splitInto, e.x + (i ? 10 : -10), e.y, Math.random, { instant: true, noElite: true }); s.spawn = 0; }
  if (e.deathBurst) for (let i = 0; i < e.deathBurst; i++) enemyShot(e, i / e.deathBurst * TAU, 160);
  if (e.boss) bossDown();
}
function explode(x, y, rad, dmgE, hurtsPlayer) {
  burst(x, y, "#ffb04a", 30); shake = Math.max(shake, 10); SFX.boom();
  if (dmgE > 0) for (const e of enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) < rad + e.r) damageEnemy(e, dmgE, false, true);
  if (hurtsPlayer && Math.hypot(P.x - x, P.y - y) < rad + P.r) hurtPlayer(2);
  // crates in the blast break
  for (let ty = Math.floor((y - rad) / T); ty <= Math.floor((y + rad) / T); ty++) for (let tx = Math.floor((x - rad) / T); tx <= Math.floor((x + rad) / T); tx++) if (room.grid[ty]?.[tx] === 2) breakCrate(tx, ty);
}
function breakCrate(tx, ty) {
  room.grid[ty][tx] = 0; burst(tx * T + 20, ty * T + 20, "#a07a4a", 10);
  const r = Math.random();
  if (r < 0.35) pickups.push({ kind: "coin", x: tx * T + 20, y: ty * T + 20, r: 7 });
  else if (r < 0.42) pickups.push({ kind: "heartsmall", x: tx * T + 20, y: ty * T + 20, r: 9 });
  else if (r < 0.45) pickups.push({ kind: "weapon", id: R.weaponDeck.draw(R.rng, P.weapons) ?? "smg", x: tx * T + 20, y: ty * T + 20, r: 16 });
}
function burst(x, y, c, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 40 + Math.random() * 180; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4, c, s: 2 + Math.random() * 3 }); } }

// ---------------------------------------------------------------- enemy AI
function updateEnemy(e, dt) {
  if (e.spawn > 0) { e.spawn -= dt; return; }
  e.t += dt; e.flash -= dt;
  e.freezeCd = (e.freezeCd ?? 0) - dt; e.slowT = (e.slowT ?? 0) - dt;
  if (!e.boss && floorKind(e.x, e.y) === "lava" && !e.d.color.startsWith("#ff")) e.burn = Math.max(e.burn, 1);   // non-fire monsters get burnt by lava too
  if (e.burn > 0) { e.burn -= dt; e.burnT -= dt; if (e.burnT <= 0) { e.burnT = 0.5; damageEnemy(e, 1.2 * Math.max(1, P.burn) * (P.burnMul ?? 1), false, false); parts.push({ x: e.x, y: e.y - e.r, vx: 0, vy: -40, life: 0.4, c: "#ff8a2a", s: 3 }); } if (e.dead) return; }
  if (e.regen) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);
  const toP = Math.atan2(P.y - e.y, P.x - e.x), dP = dist(e, P), mode = e.d.ghost ? "ghost" : "walk";
  if (e.frozenT > 0) { e.frozenT -= dt; return; }
  const sp = e.speed * dt * (e.slowT > 0 ? 0.5 : 1);
  if (e.boss) return updateBoss(e, dt, toP);
  const SH = e.d.shot, fire = (a) => { const n = SH.count ?? 1; for (let i = 0; i < n; i++) enemyShot(e, a + (n > 1 ? (i - (n - 1) / 2) * (SH.spread ?? 0.3) / Math.max(1, n - 1) : 0), SH.speed, SH.dmg ?? 1, SH.size ?? 6, e.d.color, { slow: SH.slow }); };
  if (SH && (e.d.ai === "chase" || e.d.ai === "swoop")) { e.shT = (e.shT ?? 1 + Math.random()) - dt; if (e.shT <= 0 && los(e, P)) { e.shT = 1 / SH.rate; fire(toP); } }
  switch (e.d.ai) {
    case "chase": move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode); break;
    case "wisp": { const a = toP + Math.sin(e.t * 3) * 0.9; move(e, Math.cos(a) * sp, Math.sin(a) * sp, mode); break; }
    case "kite": {
      const want = dP < 170 ? -1 : dP > 260 ? 1 : 0, side = Math.sin(e.t * 0.9) > 0 ? 1 : -1;
      move(e, (Math.cos(toP) * want + Math.cos(toP + Math.PI / 2) * side * 0.6) * sp, (Math.sin(toP) * want + Math.sin(toP + Math.PI / 2) * side * 0.6) * sp, mode);
      e.stT -= dt;
      if (e.stT <= 0 && los(e, P)) { e.st = "aim"; e.stT = 0.45; e.aimA = toP; }
      if (e.st === "aim" && e.stT <= 0.05) { e.st = "idle"; fire(e.aimA); e.stT = 1 / e.d.shot.rate + Math.random() * 0.5; }
      break;
    }
    case "turret": {
      e.stT -= dt;
      if (e.stT <= 0) { e.ang = (e.ang ?? 0) + 0.2; if (SH.ring !== false && !SH.spread) for (let i = 0; i < SH.count; i++) enemyShot(e, e.ang + i / SH.count * TAU, SH.speed); else if (los(e, P)) fire(toP); e.stT = 1 / SH.rate; }
      break;
    }
    case "charge": {
      e.stT -= dt;
      if (e.st === "idle") { move(e, Math.cos(toP) * sp * 0.6, Math.sin(toP) * sp * 0.6, mode); if (e.stT <= 0 && dP < 320 && los(e, P)) { e.st = "wind"; e.stT = 0.6; e.aimA = toP; } }
      else if (e.st === "wind") { if (e.stT <= 0) { e.st = "dash"; e.stT = 0.55; } }
      else if (e.st === "dash") { if (move(e, Math.cos(e.aimA) * 420 * dt, Math.sin(e.aimA) * 420 * dt, mode)) { e.st = "stun"; e.stT = 0.7; shake = Math.max(shake, 4); } else if (e.stT <= 0) { e.st = "idle"; e.stT = 1.2; } }
      else if (e.st === "stun" && e.stT <= 0) { e.st = "idle"; e.stT = 1; }
      break;
    }
    case "swoop": {   // 冰晶蝙蝠: circles the player, then dives straight through
      e.stT -= dt;
      if (e.st === "dive") { move(e, Math.cos(e.aimA) * e.speed * 2.4 * dt, Math.sin(e.aimA) * e.speed * 2.4 * dt, mode); if (e.stT <= 0) { e.st = "idle"; e.stT = 1.6 + Math.random(); } }
      else { const a = toP + Math.PI / 2 * (e.t % 4 < 2 ? 1 : -1), want = dP > 130 ? 1 : -0.4; move(e, (Math.cos(a) * 0.8 + Math.cos(toP) * want) * sp, (Math.sin(a) * 0.8 + Math.sin(toP) * want) * sp, mode); if (e.stT <= 0) { e.st = "dive"; e.stT = 0.5; e.aimA = toP; } }
      break;
    }
    case "blink": {   // 霜術士: keeps away, blinks to a new spot, then fires a slowing orb
      e.stT -= dt;
      const want = dP < 200 ? -1 : dP > 300 ? 1 : 0; move(e, Math.cos(toP) * want * sp, Math.sin(toP) * want * sp, mode);
      if (e.stT <= 0) {
        for (let k = 0; k < 20; k++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20, d = Math.hypot(x - P.x, y - P.y); if (d > 150 && d < 320 && room.grid[Math.floor(y / T)][Math.floor(x / T)] === 0) { burst(e.x, e.y, "#cfe8ff", 10); e.x = x; e.y = y; burst(x, y, "#cfe8ff", 10); break; } }
        if (los(e, P)) fire(Math.atan2(P.y - e.y, P.x - e.x));
        e.stT = 1 / SH.rate + 0.8;
      }
      break;
    }
    case "bomber": {
      if (e.st === "fuse") { e.stT -= dt; if (e.stT <= 0) { e.dead = true; explode(e.x, e.y, e.d.blast, 10, true); } }
      else { move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode); if (dP < 46) { e.st = "fuse"; e.stT = 0.5; } }
      break;
    }
  }
}
function updateBoss(e, dt, toP) {
  e.stT -= dt; e.ang += dt;
  const rage = e.hp < e.maxHp * 0.5 ? 1.35 : 1;
  if (e.st === "move") { const a = toP + Math.sin(e.t) * 0.8; move(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, "walk"); if (e.stT <= 0) { e.st = e.patterns[e.pi++ % e.patterns.length]; e.stT = { ring: 1.2, spiral: 2.4, charge: 1.8, rain: 1.6, summon: 1, slam: 1.6, spore: 1.2, shards: 1.4, frostfield: 1.4, blink: 1.0, lavafloor: 1.6 }[e.st]; e.k = 0; e.aimA = toP; } return; }
  switch (e.st) {
    case "ring": if (e.k < 3 && e.stT < 1.2 - e.k * 0.4) { const n = Math.round(14 * rage); for (let i = 0; i < n; i++) enemyShot(e, i / n * TAU + e.k * 0.2, 170, 1, 7, e.d.color); e.k++; } break;
    case "spiral": e.k += dt; while (e.k > 0.07 / rage) { e.k -= 0.07 / rage; enemyShot(e, e.ang * 4, 190, 1, 6, e.d.color); enemyShot(e, e.ang * 4 + Math.PI, 190, 1, 6, e.d.color); } break;
    case "charge": if (e.stT > 1.1) e.aimA = toP; else if (e.stT > 0.4) { if (move(e, Math.cos(e.aimA) * 460 * rage * dt, Math.sin(e.aimA) * 460 * rage * dt, "walk")) { shake = 10; for (let i = 0; i < 10; i++) enemyShot(e, i / 10 * TAU, 150, 1, 6, e.d.color); e.stT = 0.4; } } break;
    case "rain": if (e.k < 5 && e.stT < 1.6 - e.k * 0.2) { pickups.push({ kind: "warn", x: P.x + (Math.random() - 0.5) * 120, y: P.y + (Math.random() - 0.5) * 120, r: 34, t: 0.9, lava: R.floor === 3 }); e.k++; } break;
    // 苔石巨像: ground slam = two slow, wide rings; spores = big lingering clouds
    case "slam": if (e.k < 2 && e.stT < 1.4 - e.k * 0.6) { shake = 12; const n = Math.round(22 * rage); for (let i = 0; i < n; i++) enemyShot(e, i / n * TAU + e.k * 0.15, 120, 1, 9, "#9ad48a"); burst(e.x, e.y, "#7a5a32", 30); e.k++; } break;
    case "spore": if (e.k === 0) { e.k = 1; for (let i = 0; i < 7; i++) enemyShot(e, Math.atan2(P.y - e.y, P.x - e.x) + (i - 3) * 0.32, 70 + Math.random() * 40, 1, 13, "#c87ad4", { life: 6 }); } break;
    // 冰霜女王: aimed ice fans (slow), freezes the floor around you, blinks and drops an ice ring
    case "shards": if (e.k < 3 && e.stT < 1.4 - e.k * 0.4) { const a0 = Math.atan2(P.y - e.y, P.x - e.x); for (let i = -3; i <= 3; i++) enemyShot(e, a0 + i * 0.14, 260 * rage, 1, 6, "#bfefff", { slow: 1 }); e.k++; } break;
    case "frostfield": if (e.k === 0) { e.k = 1; const tx = Math.floor(P.x / T), ty = Math.floor(P.y / T); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3) addTemp(tx + dx, ty + dy, "frost", 0.7, 5); } break;
    case "blink": if (e.k === 0) { e.k = 1; for (let k = 0; k < 30; k++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (Math.hypot(x - P.x, y - P.y) > 180 && room.grid[Math.floor(y / T)][Math.floor(x / T)] !== 1) { burst(e.x, e.y, "#bfefff", 24); e.x = x; e.y = y; burst(x, y, "#bfefff", 24); break; } } } else if (e.k === 1 && e.stT < 0.6) { e.k = 2; for (let i = 0; i < 16; i++) enemyShot(e, i / 16 * TAU, 180, 1, 7, "#bfefff", { slow: 1 }); } break;
    // 熔岩魔神: cracks the floor into lava around and ahead of you
    case "lavafloor": if (e.k === 0) { e.k = 1; const tx = Math.floor(P.x / T), ty = Math.floor(P.y / T); for (let i = 0; i < 12; i++) addTemp(tx + Math.round((Math.random() - 0.5) * 6), ty + Math.round((Math.random() - 0.5) * 4), "lava", 0.9, 3.2); } break;
    case "summon": if (e.k === 0) { e.k = 1; const pool = { 1: ["slime", "slime", "sporecap"], 2: ["icebat", "icebat", "icemage"], 3: ["firewisp", "magmaslime", "firewisp"] }[R.floor] ?? DATA.floors[R.floor].pool; for (let i = 0; i < 2 + R.floor && enemies.filter((q) => !q.dead).length < 7; i++) addEnemy(pool[i % pool.length], e.x + Math.cos(i * 2) * 70, e.y + Math.sin(i * 2) * 70, Math.random, { noElite: true }); } break;
  }
  if (e.stT <= 0) { e.st = "move"; e.stT = 1.4 / rage; }
}
function bossDown() {
  room.cleared = true; const n = Math.round((3 + R.floor * 2) * R.mult * (R.endless ? 1 + 0.25 * R.loop : 1));
  R.crystals += n; texts.push({ x: VW / 2, y: VH / 2 - 40, t: `+${n} 💎`, c: "#7ae8ff", life: 2 });
  pickups.push({ kind: "chest", x: VW / 2 + 40, y: VH / 2, r: 22 });
  pickups.push({ kind: "portal", x: VW / 2, y: VH / 2 + 110, r: 26 });
  banner(`${DATA.bosses[R.floor].name} 被擊倒了！`);
  if (R.endless) {   // permanent growth for this run, stacks without limit
    P.maxHp += 1; P.hp = Math.min(P.maxHp, P.hp + 2); P.dmgMul *= 1.12; P.rateMul *= 1.03;
    let g = "生命上限 +1、傷害 +12%、射速 +3%";
    if (R.floor === 3) { P.maxShield += 1; P.shield = P.maxShield; g += "、護盾 +1"; }
    R.growth = (R.growth ?? 0) + 1;
    setTimeout(() => banner(`∞ 成長：${g}`), 1400);
  }
  bullets = bullets.filter((b) => b.own === "p");
}

// ---------------------------------------------------------------- player actions
function roll() { if (state !== "play" || P.rollCdT > 0) return; let dx = P.mx, dy = P.my; if (!dx && !dy) { dx = Math.cos(P.aim); dy = Math.sin(P.aim); } const m = Math.hypot(dx, dy); P.rx = dx / m; P.ry = dy / m; P.rollT = 0.24; P.rollCdT = 0.9 * P.rollCd; if (P.rollBuff) P.buffT = 1.2; beep(400, 0.08, "triangle", 0.04, -200); }
function swapWeapon() { if (state !== "play" || P.weapons.length < 2) return; P.wi = (P.wi + 1) % P.weapons.length; P.fireT = 0.15; texts.push({ x: P.x, y: P.y - 24, t: weapon().name, c: weapon().color, life: 0.9 }); }
function nearItem() { let best = null, bd = 60; for (const it of pickups) { if (!["weapon", "relic", "heart", "chest", "portal"].includes(it.kind)) continue; const d = dist(P, it); if (d < bd) { bd = d; best = it; } } return best; }
function interact() {
  if (state !== "play") return; const it = nearItem(); if (!it) return;
  if (it.price && P.coins < it.price) { texts.push({ x: it.x, y: it.y - 26, t: "金幣不足", c: "#ff6a6a", life: 0.8 }); beep(120, 0.1); return; }
  if (it.price) P.coins -= it.price;
  if (it.kind === "weapon") {
    if (P.weapons.length < 2) { P.weapons.push(it.id); P.wi = P.weapons.length - 1; pickups.splice(pickups.indexOf(it), 1); }
    else { const old = P.weapons[P.wi]; P.weapons[P.wi] = it.id; if (it.price) pickups.splice(pickups.indexOf(it), 1); else { it.id = old; it.price = 0; } }
    texts.push({ x: P.x, y: P.y - 24, t: "取得 " + weapon().name, c: weapon().color, life: 1.2 }); SFX.pick();
  } else if (it.kind === "relic") { giveRelic(it.id); pickups.splice(pickups.indexOf(it), 1); }
  else if (it.kind === "heart") { P.hp = Math.min(P.maxHp, P.hp + 2); pickups.splice(pickups.indexOf(it), 1); SFX.pick(); }
  else if (it.kind === "chest") { pickups.splice(pickups.indexOf(it), 1); openChoice(); }
  else if (it.kind === "portal") { floorDone(); }
}
function giveRelic(id, silent) { if (!id) return; P.relics.push(id); DATA.relics[id].apply(P); if (!silent) { banner(`${DATA.relics[id].icon} ${DATA.relics[id].name}：${DATA.relics[id].desc}`); SFX.pick(); } }

// ---------------------------------------------------------------- panels (choice / extraction / death / lobby)
function setState(s) { state = s; if (s !== "play") { keys.clear(); mouse.down = false; } for (const id of ["lobby", "choice", "extract", "over", "pause"]) $(id).style.display = "none"; $("hud-touch").style.display = s === "play" && isTouch ? "block" : "none"; if (s !== "play") $(s).style.display = "flex"; }
function openChoice() {
  const r = R.rng, ids = []; for (let i = 0; i < 3; i++) { const k = R.relicDeck.draw(r, R.endless ? ids : [...P.relics, ...ids]); if (k) ids.push(k); }
  const sr = stageRelic(); if (sr && !hasRelic(sr) && Math.random() < 0.6) ids[0] = sr;
  const box = $("choiceCards"); box.innerHTML = "";
  for (const id of ids) { const d = DATA.relics[id], b = document.createElement("button"); b.className = "card"; b.innerHTML = `<div class="ic">${d.icon}</div><b>${d.name}</b><span>${d.desc}</span>`; b.onclick = () => { giveRelic(id); setState("play"); }; box.appendChild(b); }
  setState("choice");
}
function floorDone() {
  if (!R.endless && R.floor >= 3) { endRun(true); return; }
  const box = $("extractBody"); box.innerHTML = "";
  const bank = Math.floor(R.crystals);
  $("extractInfo").textContent = `本局結晶 ${bank}。撤離就全部帶走；繼續深入要選一個危險修飾，之後結晶倍率提高，但死亡只能留下 30%。`;
  const go = document.createElement("button"); go.className = "card safe"; go.innerHTML = `<div class="ic">⇧</div><b>撤離</b><span>帶走 ${bank} 結晶，結束這一局</span>`; go.onclick = () => endRun(false, true); box.appendChild(go);
  if (R.endless) $("extractInfo").textContent = `無盡模式：已經到第 ${R.depth} 層。撤離就帶走 ${bank} 結晶；繼續往下，敵人會更強，你也會繼續成長。`;
  if (R.endless) { const c = document.createElement("button"); c.className = "card risk"; c.innerHTML = `<div class="ic">∞</div><b>繼續往下</b><span>前往第 ${R.depth + 1} 層，不加額外修飾</span>`; c.onclick = () => { setState("play"); enterFloor(R.depth + 1); }; box.appendChild(c); }
  const opts = GEN.rng(R.seed + R.depth).shuffle([...DATA.modifiers]).slice(0, 2);
  for (const m of opts) { const b = document.createElement("button"); b.className = "card risk"; b.innerHTML = `<div class="ic">⇩</div><b>深入：${m.name}</b><span>${m.desc}</span>`; b.onclick = () => { applyMod(m); setState("play"); enterFloor(R.depth + 1); }; box.appendChild(b); }
  setState("extract");
}
function applyMod(m) { R.mods.push(m.name); R.mult *= m.crystals; if (m.hp) R.hpMul *= m.hp; if (m.count) R.countBonus += m.count; if (m.elite) R.eliteBonus += m.elite; if (m.bullet) R.bulletMul *= m.bullet; }
function die() { endRun(false, false); }
function endRun(win, extracted) {
  const got = Math.floor(R.crystals * (win || extracted ? 1 : 0.3));
  meta.crystals += got; if (R.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, R.depth); else meta.best = Math.max(meta.best, R.floor); if (win) meta.wins++; saveNow();
  $("overTitle").textContent = win ? "🏆 通關！" : extracted ? (R.endless ? `⇧ 結束無盡模式（第 ${R.depth} 層）` : "⇧ 成功撤離") : R.endless ? `☠ 無盡模式止步第 ${R.depth} 層` : "☠ 倒下了";
  $("overBody").innerHTML = `${R.endless ? "∞ 無盡模式　" : ""}到達第 ${R.depth} 層${R.endless ? `（最佳 ${meta.bestEndless ?? R.depth} 層）` : ""}　擊殺 ${R.kills}　時間 ${Math.floor(R.t / 60)}:${String(Math.floor(R.t % 60)).padStart(2, "0")}<br>帶回結晶 <b>${got}</b>${!win && !extracted ? "（死亡只留下 30%）" : ""}<br>遺物：${P.relics.map((k) => DATA.relics[k].icon + DATA.relics[k].name).join("、") || "無"}${R.mods.length ? "<br>修飾：" + R.mods.join("、") : ""}<br><small>種子 ${R.seed}</small>`;
  setState("over");
}
function togglePause() { if (state === "play") { setState("pause"); $("bEndOff").style.display = R?.endless ? "block" : "none"; } else if (state === "pause") setState("play"); }
function renderLobby() {
  $("lobbyStats").textContent = `結晶 ${meta.crystals}　最深 ${meta.best} 層　通關 ${meta.wins}／${meta.runs} 局　∞ 無盡最深 ${meta.bestEndless ?? 0} 層`;
  const box = $("metaShop"); box.innerHTML = "";
  for (const u of DATA.meta) {
    const l = lv(u.id), maxed = l >= u.max, cost = u.cost[l], b = document.createElement("button");
    b.className = "meta" + (maxed ? " maxed" : ""); b.innerHTML = `<b>${u.name}</b><span>${maxed ? "已滿" : `Lv ${l}/${u.max}　💎${cost}`}</span>`;
    b.onclick = () => { if (maxed || meta.crystals < cost) return; meta.crystals -= cost; meta.up[u.id] = l + 1; saveNow(); renderLobby(); SFX.pick(); };
    box.appendChild(b);
  }
}
$("bStart").onclick = () => { startRun(false); };
$("bEndless").onclick = () => { startRun(true); };
$("bAgain").onclick = () => { renderLobby(); setState("lobby"); };
$("bResume").onclick = () => setState("play");
$("bQuit").onclick = () => { endRun(false, false); };
$("bEndOff").onclick = () => { if (R?.endless) endRun(false, true); };   // 11-29 owner: leave endless mode any time, crystals kept
$("bMute").onclick = () => { muted = !muted; $("bMute").textContent = muted ? "🔇 音效關" : "🔊 音效開"; };
addEventListener("blur", () => { if (state === "play") togglePause(); });
function artModes() { return [...Object.keys(ART_SETS).filter((k) => ART.ok[k]), "classic"]; }
function artLabel() { const ms = artModes(), cur = ART.ok[ART.mode] ? ART_SETS[ART.mode].label : "原版"; const t = ms.length > 1 ? `🎨 畫風：${cur}（點一下切換）` : "🎨 畫風：原版"; for (const id of ["bArt", "bArt2"]) if ($(id)) $(id).textContent = t; }
function toggleArt() { const ms = artModes(); ART.mode = ms[(ms.indexOf(ART.mode) + 1) % ms.length]; try { localStorage.setItem("abyss_art", ART.mode); } catch { } artLabel(); }
for (const id of ["bArt", "bArt2"]) if ($(id)) $(id).onclick = toggleArt; artLabel();

// ---------------------------------------------------------------- update
function update(dt) {
  R.t += dt;
  if (saveT > 0) { saveT -= dt; if (saveT <= 0) saveNow(); }
  // movement
  let mx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0), my = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (stick.id !== null) { mx = stick.dx; my = stick.dy; }
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  P.mx = mx; P.my = my;
  P.inv -= dt; P.rollCdT -= dt; P.buffT -= dt;
  if (P.rollT > 0) { P.rollT -= dt; move(P, P.rx * 520 * dt, P.ry * 520 * dt, "player"); parts.push({ x: P.x, y: P.y, vx: 0, vy: 0, life: 0.2, c: "#7ad0ff", s: 5 }); }
  else {
    const fk = floorKind(P.x, P.y), slowF = (!P.frostImmune && fk === "frost" ? 0.4 : 1) * (!P.frostImmune && P.slowT > 0 ? 0.55 : 1);
    move(P, mx * P.speed * slowF * dt, my * P.speed * slowF * dt, "player");
  }
  P.slowT -= dt;
  { const fk = floorKind(P.x, P.y);
    if (fk === "frost" && !P.frostImmune && Math.random() < 0.3) parts.push({ x: P.x + (Math.random() - 0.5) * 16, y: P.y + 10, vx: 0, vy: -20, life: 0.4, c: "#cfefff", s: 3 });
    if (fk === "lava" && !P.lavaImmune && P.rollT <= 0) { if (P.inv <= 0) texts.push({ x: P.x, y: P.y - 26, t: "灼燒！", c: "#ff8a3a", life: 0.7 }); hurtPlayer(1); } }
  for (const t of temps) { if (t.warn > 0) t.warn -= dt; else t.life -= dt; }
  temps = temps.filter((t) => t.warn > 0 || t.life > 0);
  for (const l of lines) l.life -= dt; lines = lines.filter((l) => l.life > 0);
  // aim: mouse on desktop, auto-aim on touch (or keyboard-only)
  const tgt = nearestEnemy();
  if (usingMouse) P.aim = Math.atan2(mouse.y - P.y, mouse.x - P.x);
  else if (tgt) P.aim = Math.atan2(tgt.y - P.y, tgt.x - P.x);
  else if (m > 0.2) P.aim = Math.atan2(my, mx);
  P.face = Math.cos(P.aim) >= 0 ? 1 : -1;
  // shield regen
  if (P.shield < P.maxShield) { P.shieldT -= dt; if (P.shieldT <= 0) { P.shield++; P.shieldT = 1.2; } }
  shoot(dt);
  // room exit
  if (!locked()) {
    let dir = null;
    if (P.y < 4) dir = "n"; else if (P.y > VH - 4) dir = "s"; else if (P.x < 4) dir = "w"; else if (P.x > VW - 4) dir = "e";
    if (dir && room.doors[dir]) { const [dx, dy] = GEN.DIRS[dir]; const next = floorMap.get(GEN.key(room.x + dx, room.y + dy)); fade = 0.25; goRoom(next, dir); return; }
  }
  // enemies
  for (const e of enemies) if (!e.dead) {
    updateEnemy(e, dt);
    if (!e.dead && e.spawn <= 0 && e.d.touch && dist(e, P) < e.r + P.r - 2) hurtPlayer(e.d.touch);
  }
  // keep enemies from stacking
  for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++) {
    const a = enemies[i], b = enemies[j]; if (a.dead || b.dead) continue; const d = dist(a, b), mn = a.r + b.r;
    if (d > 0 && d < mn) { const push = (mn - d) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; if (!a.boss) move(a, -ux * push, -uy * push, "walk"); if (!b.boss) move(b, ux * push, uy * push, "walk"); }
  }
  enemies = enemies.filter((e) => !e.dead);
  if (!room.cleared && !enemies.length) {
    room.cleared = true; SFX.door();
    if (room.type === "normal" && Math.random() < 0.3) pickups.push({ kind: Math.random() < 0.5 ? "heartsmall" : "coin", x: VW / 2, y: VH / 2, r: 9 });
    const sr = stageRelic(); if (sr && !hasRelic(sr) && room.type === "normal" && Math.random() < 0.15) { pickups.push({ kind: "relic", id: sr, x: VW / 2, y: VH / 2 - 40, r: 16 }); banner(`${DATA.relics[sr].icon} 地上出現了「${DATA.relics[sr].name}」！`); }
  }
  // bullets
  for (const b of bullets) {
    b.life -= dt;
    if (b.homing && b.own === "p") { let t = null, bd = 260; for (const e of enemies) { const d = dist(b, e); if (d < bd && !b.hit.has(e)) { bd = d; t = e; } } if (t) { const want = Math.atan2(t.y - b.y, t.x - b.x), cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy); let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); const na = cur + clamp(d, -b.homing * dt, b.homing * dt); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    const tx = Math.floor(nx / T), ty = Math.floor(ny / T);
    if (solidAt(tx, ty, "bullet")) {
      if (room.grid[ty]?.[tx] === 2 && b.own === "p") { const k = tx + "," + ty; room.crateHp[k] = (room.crateHp[k] ?? 6) - b.dmg; if (room.crateHp[k] <= 0) breakCrate(tx, ty); }
      if (b.bounce > 0) { b.bounce--; if (solidAt(Math.floor(nx / T), Math.floor(b.y / T), "bullet")) b.vx *= -1; else b.vy *= -1; continue; }
      b.life = 0; if (b.blast) explode(b.x, b.y, b.blast, b.dmg * 0.8, false); else burst(b.x, b.y, b.color, 4); continue;
    }
    b.x = nx; b.y = ny;
    if (b.own === "p") {
      for (const e of enemies) {
        if (e.dead || e.spawn > 0 || b.hit.has(e)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
          b.hit.add(e);
          if (b.blast) { explode(b.x, b.y, b.blast, b.dmg, false); b.life = 0; break; }
          damageEnemy(e, b.dmg, b.crit, true, b); hitstop = Math.max(hitstop, 0.015);
          if (b.chain > 0) { let from = e, dmg = b.dmg * 0.7; const done = new Set([e]); for (let c = 0; c < b.chain; c++) { let nxt = null, bd = 170; for (const q of enemies) { if (q.dead || q.spawn > 0 || done.has(q)) continue; const d = dist(from, q); if (d < bd) { bd = d; nxt = q; } } if (!nxt) break; done.add(nxt); lines.push({ x0: from.x, y0: from.y, x1: nxt.x, y1: nxt.y, life: 0.18, c: b.color }); damageEnemy(nxt, dmg, false, true, b); from = nxt; dmg *= 0.8; } }
          if (b.pierce-- <= 0) { b.life = 0; break; }
        }
      }
    } else if (Math.hypot(P.x - b.x, P.y - b.y) < P.r + b.r - 3) { if (b.slow && !P.frostImmune && P.inv <= 0 && P.rollT <= 0) P.slowT = 1.6; hurtPlayer(b.dmg); b.life = 0; }
  }
  bullets = bullets.filter((b) => b.life > 0);
  // pickups
  for (const it of pickups) {
    if (it.kind === "warn") { it.t -= dt; if (it.t <= 0) { it.gone = true; if (it.lava) { const tx = Math.floor(it.x / T), ty = Math.floor(it.y / T); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) addTemp(tx + dx, ty + dy, "lava", 0, 2.5); } if (!(it.lava && P.lavaImmune)) explode(it.x, it.y, it.r, 0, true); else burst(it.x, it.y, "#ffb04a", 20); } continue; }
    const d = dist(P, it);
    if ((it.kind === "coin" || it.kind === "crystal") && (P.magnet || d < 90 || it.kind === "crystal") && !locked()) { const a = Math.atan2(P.y - it.y, P.x - it.x), s = P.magnet ? 420 : 300; it.x += Math.cos(a) * s * dt; it.y += Math.sin(a) * s * dt; }
    if (d < P.r + it.r) {
      if (it.kind === "coin") { P.coins++; it.gone = true; SFX.coin(); }
      else if (it.kind === "crystal") { R.crystals += it.n * R.mult; it.gone = true; texts.push({ x: it.x, y: it.y - 20, t: `+${Math.round(it.n * R.mult)}💎`, c: "#7ae8ff", life: 1 }); SFX.pick(); }
      else if (it.kind === "heartsmall" && P.hp < P.maxHp) { P.hp++; it.gone = true; SFX.pick(); }
    }
  }
  room.items = pickups = pickups.filter((it) => !it.gone);
  // fx
  for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
  parts = parts.filter((p) => p.life > 0); if (parts.length > 600) parts.splice(0, parts.length - 600);
  for (const t of texts) { t.life -= dt; t.y -= 30 * dt; } texts = texts.filter((t) => t.life > 0);
  shake = Math.max(0, shake - 40 * dt); bannerT -= dt; fade = Math.max(0, fade - dt);
  const hint = nearItem(); $("bUse").classList.toggle("on", !!hint);
  $("hintTxt").textContent = hint ? itemLabel(hint) + (isTouch ? "　按「互動」" : "　按 E") : "";
}
function itemLabel(it) {
  const pr = it.price ? `　💰${it.price}` : "";
  if (it.kind === "weapon") { const w = DATA.weapons[it.id], tag = w.melee ? "近戰、可斬斷子彈" : w.chain ? `連鎖 ${w.chain} 個敵人` : w.spinup ? "越射越快" : w.ignite ? "點燃敵人" : w.chill ? "命中緩速" : w.bounceW ? `反彈 ${w.bounceW} 次` : w.pierce ? `穿透 ${w.pierce}` : ""; return `${w.name}（傷害 ${w.dmg}×${w.count}、射速 ${w.rate}${tag ? "、" + tag : ""}）${pr}`; }
  if (it.kind === "relic") return `${DATA.relics[it.id].icon} ${DATA.relics[it.id].name}：${DATA.relics[it.id].desc}${pr}`;
  if (it.kind === "heart") return `回復 2 點生命${pr}`;
  if (it.kind === "chest") return "寶箱：三選一遺物";
  if (it.kind === "portal") return !R.endless && R.floor >= 3 ? "離開深淵（通關）" : "傳送門：撤離或繼續深入";
  return "";
}

// ---------------------------------------------------------------- draw
function draw() {
  const F = DATA.floors[R.floor];
  cx.save();
  if (shake > 0) cx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  // floor + tiles
  cx.fillStyle = F.floor; cx.fillRect(0, 0, VW, VH);
  const st = "tiles/s" + R.floor + "_", pixFloor = spr(st + "floor_0");
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const v = room.grid[y][x], px = x * T, py = y * T;
    if (pixFloor && drawPixTile(st, v, x, y, px, py)) continue;
    if (v === 0) { if ((x + y) % 2) { cx.fillStyle = "rgba(255,255,255,0.025)"; cx.fillRect(px, py, T, T); } if (isDoorTile(x, y)) { cx.fillStyle = locked() ? "#8a2a2a" : F.accent; cx.fillRect(px + 2, py + 2, T - 4, T - 4); } continue; }
    if (v === 1) { cx.fillStyle = F.wall; cx.fillRect(px, py, T, T); cx.fillStyle = "rgba(0,0,0,0.25)"; cx.fillRect(px, py + T - 8, T, 8); cx.fillStyle = "rgba(255,255,255,0.06)"; cx.fillRect(px, py, T, 4); }
    if (v === 2) { cx.fillStyle = "#7a5a32"; cx.fillRect(px + 5, py + 5, T - 10, T - 10); cx.strokeStyle = "#4a3418"; cx.lineWidth = 3; cx.strokeRect(px + 5, py + 5, T - 10, T - 10); cx.beginPath(); cx.moveTo(px + 5, py + 5); cx.lineTo(px + T - 5, py + T - 5); cx.stroke(); }
    if (v === 3) { cx.fillStyle = "#07070c"; cx.fillRect(px + 2, py + 2, T - 4, T - 4); }
    if (v === 4) { cx.fillStyle = "#a8dcf0"; cx.globalAlpha = 0.55; cx.fillRect(px + 1, py + 1, T - 2, T - 2); cx.globalAlpha = 1; cx.strokeStyle = "rgba(255,255,255,0.7)"; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(px + 8, py + 30); cx.lineTo(px + 20, py + 12); cx.lineTo(px + 32, py + 28); cx.moveTo(px + 14, py + 22); cx.lineTo(px + 26, py + 22); cx.stroke(); }
    if (v === 5) drawLavaTile(px, py, floorKind(px + 20, py + 20));
  }
  for (const t of temps) { const px = t.tx * T, py = t.ty * T; const tk = t.kind === "frost" ? "tiles/s2_ice" : "tiles/s3_lava"; let tf = animF(5), ts = t.warn > 0 ? null : spr(tk); if (!ts && t.warn <= 0 && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } if (ts) { cx.drawImage(ts.img, (tf % ts.frames) * ts.w, 0, ts.w, ts.h, px, py, T, T); continue; } if (t.warn > 0) { cx.strokeStyle = t.kind === "lava" ? "rgba(255,140,60,0.9)" : "rgba(180,230,255,0.9)"; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); } else if (t.kind === "frost") { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); } else drawLavaTile(px, py, "lava"); }
  // pickups
  for (const it of pickups) drawItem(it);
  // enemies
  for (const e of enemies) drawEnemy(e);
  // player
  drawPlayer();
  // bullets
  const bpP = spr("fx/bullet_player"), bpE = spr("fx/bullet_enemy"), bpF = spr("fx/bullet_frost");
  for (const b of bullets) { const bs = b.own === "e" ? (b.slow ? bpF || bpE : bpE) : bpP; if (bs) { if (b.own === "e") blit(bs, b.x, b.y, animF(10), b.r * 2.6); else { blit(bs, b.x, b.y, animF(10), b.r * 2.8, false, tinted(bs, b.color)); blit(bs, b.x, b.y, animF(10), b.r * 1.4); } continue; } cx.fillStyle = b.color; cx.shadowColor = b.color; cx.shadowBlur = 8; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
  cx.shadowBlur = 0;
  for (const l of lines) { cx.strokeStyle = l.c; cx.lineWidth = 3; cx.globalAlpha = Math.min(1, l.life * 6); cx.beginPath(); cx.moveTo(l.x0, l.y0); const mx = (l.x0 + l.x1) / 2 + (Math.random() - 0.5) * 20, my = (l.y0 + l.y1) / 2 + (Math.random() - 0.5) * 20; cx.lineTo(mx, my); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.globalAlpha = 1; }
  for (const p of parts) { cx.globalAlpha = clamp(p.life * 3, 0, 1); cx.fillStyle = p.c; cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  cx.globalAlpha = 1;
  cx.font = "bold 14px sans-serif"; cx.textAlign = "center";
  for (const t of texts) { cx.globalAlpha = clamp(t.life * 2, 0, 1); cx.fillStyle = "#000"; cx.fillText(t.t, t.x + 1, t.y + 1); cx.fillStyle = t.c; cx.fillText(t.t, t.x, t.y); }
  cx.globalAlpha = 1;
  cx.restore();
  drawHud();
  if (fade > 0) { cx.fillStyle = `rgba(0,0,0,${fade * 4})`; cx.fillRect(0, 0, VW, VH); }
}
function drawPixTile(st, v, x, y, px, py) {   // returns false -> caller uses the classic drawing for this cell
  const put = (k, f = 0) => { let s = spr(k); if (!s) { let n = 0; while (spr(k + "_" + n)) n++; if (!n) return false; s = spr(k + "_" + (f % n)); f = 0; }   /* strip "x.png" or separate "x_0.png, x_1.png..." */ cx.drawImage(s.img, (f % s.frames) * s.w, 0, s.w, s.h, px, py, T, T); return true; };
  const fl = () => put(st + "floor_" + ((x * 7 + y * 13 + (x * y) % 5) % 4)) || put(st + "floor_0");
  if (v === 1) { const below = y + 1 < RH ? room.grid[y + 1][x] : 1; return put(st + (below === 1 ? "wall_top" : "wall_front")); }
  fl();
  if (v === 0) return isDoorTile(x, y) ? put(st + (locked() ? "door_locked" : "door_open")) || false : true;
  if (v === 2) return put(st + "crate");
  if (v === 3) return put(st + "pit");
  if (v === 4) return put("tiles/s2_ice");
  if (v === 5) { const k = floorKind(px + 20, py + 20); return k === "lava" ? put("tiles/s3_lava", animF(5)) : k === "warn" ? put("tiles/s3_vent_warn", animF(8)) : put("tiles/s3_vent_idle"); }
  return false;
}
function drawLavaTile(px, py, k) {
  if (k === "lava") { const g = cx.createRadialGradient(px + 20, py + 20, 2, px + 20, py + 20, 26); g.addColorStop(0, "#ffe08a"); g.addColorStop(0.5, "#ff7a2a"); g.addColorStop(1, "#a02a10"); cx.fillStyle = g; cx.fillRect(px + 1, py + 1, T - 2, T - 2); return; }
  cx.fillStyle = "#3a1a12"; cx.fillRect(px + 2, py + 2, T - 4, T - 4);
  cx.strokeStyle = k === "warn" ? `rgba(255,${120 + Math.floor(Math.sin(performance.now() / 60) * 60)},40,0.95)` : "rgba(255,110,40,0.35)"; cx.lineWidth = k === "warn" ? 3 : 1.5;
  cx.beginPath(); cx.moveTo(px + 6, py + 14); cx.lineTo(px + 18, py + 22); cx.lineTo(px + 30, py + 10); cx.moveTo(px + 18, py + 22); cx.lineTo(px + 22, py + 34); cx.stroke();
}
function drawItem(it) {
  const bob = Math.sin(performance.now() / 300 + it.x) * 3;
  const isp = { coin: ["items/coin", 20, 0], crystal: ["items/crystal", 22, bob], heartsmall: ["items/heart_small", 22, bob], heart: ["items/heart_big", 32, bob], chest: ["items/chest_closed", 46, bob], portal: ["items/portal", it.r * 2.4, 0], weapon: ["weapons/" + it.id, 0, bob], relic: ["relics/" + it.id, 32, bob] }[it.kind];
  const is = isp && spr(isp[0]);
  if (is) {
    if (it.kind === "relic") { cx.fillStyle = "rgba(255,210,90,0.18)"; cx.beginPath(); cx.arc(it.x, it.y, 18, 0, TAU); cx.fill(); }
    if (it.kind === "weapon") { cx.shadowColor = DATA.weapons[it.id].color; cx.shadowBlur = 12; }
    blit(is, it.x, it.y + isp[2], animF(8, it.x), isp[1] || is.w * 2);
    cx.shadowBlur = 0;
    if (it.price) { cx.font = "bold 13px sans-serif"; cx.textAlign = "center"; cx.fillStyle = P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText("💰" + it.price, it.x, it.y + 34); }
    return;
  }
  if (it.kind === "coin") { cx.fillStyle = "#ffd25a"; cx.beginPath(); cx.arc(it.x, it.y, 6, 0, TAU); cx.fill(); cx.fillStyle = "#b8901a"; cx.fillRect(it.x - 1, it.y - 3, 2, 6); return; }
  if (it.kind === "crystal") { cx.fillStyle = "#7ae8ff"; cx.beginPath(); cx.moveTo(it.x, it.y - 10 + bob); cx.lineTo(it.x + 7, it.y + bob); cx.lineTo(it.x, it.y + 10 + bob); cx.lineTo(it.x - 7, it.y + bob); cx.fill(); return; }
  if (it.kind === "heartsmall" || it.kind === "heart") { cx.font = (it.kind === "heart" ? 26 : 18) + "px sans-serif"; cx.textAlign = "center"; cx.fillText("❤", it.x, it.y + 7 + bob); }
  if (it.kind === "warn") { cx.strokeStyle = `rgba(255,80,80,${1 - it.t})`; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r * (1 - it.t * 0.5), 0, TAU); cx.stroke(); cx.fillStyle = "rgba(255,60,60,0.15)"; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); return; }
  if (it.kind === "weapon") { const w = DATA.weapons[it.id]; cx.save(); cx.translate(it.x, it.y + bob); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = 12; cx.fillRect(-14, -4, 28, 8); cx.fillRect(-14, 0, 7, 10); cx.restore(); }
  if (it.kind === "relic") { const d = DATA.relics[it.id]; cx.fillStyle = "rgba(255,210,90,0.18)"; cx.beginPath(); cx.arc(it.x, it.y, 18, 0, TAU); cx.fill(); cx.font = "22px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffd25a"; cx.fillText(d.icon, it.x, it.y + 8 + bob); }
  if (it.kind === "chest") { cx.fillStyle = "#b8801a"; cx.fillRect(it.x - 20, it.y - 14 + bob, 40, 28); cx.fillStyle = "#ffd25a"; cx.fillRect(it.x - 20, it.y - 4 + bob, 40, 5); cx.fillRect(it.x - 4, it.y - 4 + bob, 8, 10); }
  if (it.kind === "portal") { const t = performance.now() / 400; for (let i = 0; i < 3; i++) { cx.strokeStyle = `hsla(${200 + i * 40},90%,65%,0.8)`; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(it.x, it.y, it.r - i * 7 + Math.sin(t + i) * 3, (it.r - i * 7) * 0.6, t * 0.3, 0, TAU); cx.stroke(); } }
  if (it.price) { cx.font = "bold 13px sans-serif"; cx.textAlign = "center"; cx.fillStyle = P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText("💰" + it.price, it.x, it.y + 34); }
}
function drawEnemy(e) {
  if (e.spawn > 0) { cx.strokeStyle = "rgba(255,90,140,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r * (1.6 - e.spawn), 0, TAU); cx.stroke(); return; }
  const blink = (e.st === "wind" || e.st === "fuse" || e.st === "aim") && Math.floor(performance.now() / 80) % 2;
  const es = e.boss ? spr(`bosses/boss${R.floor}_${e.st === "move" || e.st === "idle" ? "idle" : "attack"}`) || spr(`bosses/boss${R.floor}_idle`) : spr("enemies/" + e.type);
  if (es) {
    const dw = e.r * (e.boss ? 3.0 : 2.7) * Math.max(1, es.w / es.h);
    if (e.elite) { cx.shadowColor = "#ffd25a"; cx.shadowBlur = 16; }
    if (e.d.ghost) cx.globalAlpha = 0.85;
    blit(es, e.x, e.y, animF(e.boss ? 5 : 7, e.t * 3), dw, P.x < e.x, e.flash > 0 ? tinted(es, "#ffffff") : blink ? tinted(es, "#ff5a5a") : null, 0.58);
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  } else {
  cx.save(); cx.translate(e.x, e.y);
  if (e.elite) { cx.shadowColor = "#ffd25a"; cx.shadowBlur = 16; }
  let col = e.flash > 0 ? "#ffffff" : e.d.color;
  if (blink) col = "#ff5a5a";
  cx.fillStyle = col;
  if (e.d.ghost) cx.globalAlpha = 0.75;
  const s = e.r, t = performance.now() / 200;
  if (e.boss) { cx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + e.ang * 0.3, rr = s * (i % 2 ? 0.85 : 1.08); cx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } cx.fill(); cx.fillStyle = "#111"; cx.beginPath(); cx.arc(-10, -6, 5, 0, TAU); cx.arc(10, -6, 5, 0, TAU); cx.fill(); cx.fillStyle = "#ff3a3a"; cx.beginPath(); cx.arc(-10, -6, 2.5, 0, TAU); cx.arc(10, -6, 2.5, 0, TAU); cx.fill(); }
  else if (e.d.ai === "turret") { cx.fillRect(-s, -s, s * 2, s * 2); cx.fillStyle = "#33335a"; cx.beginPath(); cx.arc(0, 0, s * 0.5, 0, TAU); cx.fill(); }
  else if (e.d.ai === "charge") { cx.beginPath(); cx.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); cx.fill(); cx.fillStyle = "#eee"; cx.beginPath(); cx.moveTo(-s * 0.6, -s * 0.6); cx.lineTo(-s * 0.9, -s * 1.3); cx.lineTo(-s * 0.3, -s * 0.8); cx.moveTo(s * 0.6, -s * 0.6); cx.lineTo(s * 0.9, -s * 1.3); cx.lineTo(s * 0.3, -s * 0.8); cx.fill(); }
  else if (e.d.ai === "chase") { cx.beginPath(); cx.ellipse(0, 2, s, s * (0.8 + Math.sin(t * 2) * 0.08), 0, 0, TAU); cx.fill(); }
  else { cx.beginPath(); cx.arc(0, 0, s, 0, TAU); cx.fill(); }
  if (!e.boss && e.d.ai !== "turret") { cx.fillStyle = "#111"; const fx = Math.cos(Math.atan2(P.y - e.y, P.x - e.x)) * 3; cx.fillRect(-5 + fx, -4, 3, 4); cx.fillRect(3 + fx, -4, 3, 4); }
  cx.restore(); cx.shadowBlur = 0;
  }
  if (e.frozenT > 0) { cx.fillStyle = "rgba(170,230,255,0.55)"; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.fill(); cx.strokeStyle = "#e8faff"; cx.lineWidth = 2; cx.stroke(); }
  else if (e.slowT > 0) { cx.strokeStyle = "rgba(154,223,255,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.stroke(); }
  if (e.burn > 0 && Math.random() < 0.4) parts.push({ x: e.x + (Math.random() - 0.5) * e.r, y: e.y - e.r * 0.5, vx: 0, vy: -50, life: 0.3, c: "#ff8a2a", s: 3 });
  if (e.st === "wind" && !e.boss) { cx.strokeStyle = "rgba(255,80,80,0.5)"; cx.lineWidth = e.r; cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(e.x + Math.cos(e.aimA) * 200, e.y + Math.sin(e.aimA) * 200); cx.stroke(); }
  if (e.boss && e.st === "charge" && e.stT > 1.1) { cx.strokeStyle = "rgba(255,80,80,0.4)"; cx.lineWidth = e.r * 1.5; cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(e.x + Math.cos(e.aimA) * 600, e.y + Math.sin(e.aimA) * 600); cx.stroke(); }
  if (!e.boss && e.hp < e.maxHp) { cx.fillStyle = "#000"; cx.fillRect(e.x - 16, e.y - e.r - 10, 32, 4); cx.fillStyle = e.elite ? "#ffd25a" : "#ff5a5a"; cx.fillRect(e.x - 16, e.y - e.r - 10, 32 * e.hp / e.maxHp, 4); }
  if (e.elite) { cx.font = "bold 11px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffd25a"; cx.fillText(e.elite.map((k) => DATA.elites[k].name).join("·"), e.x, e.y - e.r - 14); }
}
function drawPlayer() {
  if (P.inv > 0 && Math.floor(performance.now() / 70) % 2) return;
  const w = weapon();
  const moving = P.mx || P.my, ps = spr(P.rollT > 0 ? "player/player_roll" : P.inv > 0 && spr("player/player_hurt") ? "player/player_hurt" : moving ? "player/player_walk" : "player/player_idle");
  if (ps) {
    const dw = 46, dh = dw * ps.h / ps.w;
    cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 12, 5, 0, 0, TAU); cx.fill();
    blit(ps, P.x, P.y + 12 - dh * (21 / ps.h) + dh / 2, P.rollT > 0 ? Math.floor((0.24 - P.rollT) / 0.24 * ps.frames) : animF(moving ? 10 : 3), dw, P.face < 0);
    const ws = spr("weapons/" + P.weapons[P.wi]);
    if (ws) { cx.save(); cx.translate(P.x, P.y + 2); cx.rotate(P.aim); if (Math.cos(P.aim) < 0) cx.scale(1, -1); const ww = ws.w * 2, wh = ws.h * 2; if (w.melee) { cx.shadowColor = w.color; cx.shadowBlur = 10; } cx.drawImage(ws.img, 0, 0, ws.w, ws.h, 6 - 4, -wh / 2, ww, wh); cx.restore(); cx.shadowBlur = 0; }
    if (P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y, P.r + 7, 0, TAU); cx.stroke(); }
    if (P.buffT > 0) { cx.strokeStyle = "rgba(184,168,255,0.7)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y, P.r + 10, 0, TAU); cx.stroke(); }
    return;
  }
  cx.save(); cx.translate(P.x, P.y);
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(0, 12, 12, 5, 0, 0, TAU); cx.fill();
  cx.fillStyle = P.buffT > 0 ? "#b8a8ff" : "#4a8aff"; cx.beginPath(); cx.arc(0, 0, P.r, 0, TAU); cx.fill();   // body
  cx.fillStyle = "#e8eeff"; cx.beginPath(); cx.arc(P.face * 3, -3, 7, 0, TAU); cx.fill();                    // helmet visor
  cx.fillStyle = "#1a2a4a"; cx.fillRect(P.face * 3 - 1, -6, 6 * P.face, 4);
  cx.rotate(P.aim); cx.fillStyle = w.color; if (w.melee) { cx.shadowColor = w.color; cx.shadowBlur = 10; cx.fillRect(8, -2, 34, 4); cx.shadowBlur = 0; cx.fillStyle = "#888"; cx.fillRect(4, -4, 6, 8); } else cx.fillRect(8, -3, 18, 6);   // gun / blade
  cx.restore();
  if (P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y, P.r + 5, 0, TAU); cx.stroke(); }
}
function drawHud() {
  // hearts + shield
  cx.font = "18px sans-serif"; cx.textAlign = "left";
  const hF = spr("ui/heart_full"), hE = spr("ui/heart_empty"), sF = spr("ui/shield_full"), sE = spr("ui/shield_empty");
  if (hF && hE) for (let i = 0; i < P.maxHp; i++) blit(i < P.hp ? hF : hE, 18 + i * 18, 18, 0, 16);
  else for (let i = 0; i < P.maxHp; i++) { cx.fillStyle = i < P.hp ? "#ff4a6a" : "#442530"; cx.fillText("♥", 10 + i * 18, 24); }
  if (sF && sE) for (let i = 0; i < P.maxShield; i++) blit(i < P.shield ? sF : sE, 18 + i * 18, 38, 0, 16);
  else for (let i = 0; i < P.maxShield; i++) { cx.fillStyle = i < P.shield ? "#7ad0ff" : "#223040"; cx.fillText("⬡", 10 + i * 18, 44); }
  cx.font = "bold 14px sans-serif"; cx.fillStyle = "#ffd25a"; cx.fillText(`💰 ${P.coins}`, 10, 66); cx.fillStyle = "#7ae8ff"; cx.fillText(`💎 ${Math.floor(R.crystals)}`, 80, 66);
  const w = weapon(); cx.fillStyle = w.color; cx.fillText(`🔫 ${w.name}${P.weapons.length > 1 ? `  (${P.wi + 1}/2)` : ""}`, 10, 86);
  cx.fillStyle = "#aaa"; cx.font = "12px sans-serif"; cx.fillText(P.relics.map((k) => DATA.relics[k].icon).join(" "), 10, 104);
  if (P.slowT > 0 && !P.frostImmune) { cx.fillStyle = "#9adfff"; cx.fillText("❄ 緩速中", 10, 124); }
  if (P.rollCdT > 0) { cx.fillStyle = "#7ad0ff"; cx.fillRect(10, 110, 50 * (1 - P.rollCdT / (0.9 * P.rollCd)), 3); }
  // minimap
  const S = 12, ox = VW - 9 * S - 8, oy = 8;
  cx.fillStyle = "rgba(0,0,0,0.45)"; cx.fillRect(ox - 4, oy - 4, 9 * S + 8, 9 * S + 8);
  for (const c of floorMap.values()) {
    if (!c.seen) continue;
    cx.fillStyle = c === room ? "#ffffff" : c.visited ? "#6a7a9a" : "#2e3448";
    cx.fillRect(ox + c.x * S + 1, oy + c.y * S + 1, S - 2, S - 2);
    const ic = { boss: "☠", treasure: "★", shop: "$" }[c.type];
    if (ic) { cx.font = "9px sans-serif"; cx.textAlign = "center"; cx.fillStyle = c.type === "boss" ? "#ff5a5a" : "#ffd25a"; cx.fillText(ic, ox + c.x * S + S / 2, oy + c.y * S + S - 3); }
  }
  cx.textAlign = "right"; cx.font = "12px sans-serif"; cx.fillStyle = "#ccc"; cx.fillText(`${R.endless ? "∞ " : ""}第 ${R.depth} 層 ${DATA.floors[R.floor].name}${R.endless ? ` 第${R.loop + 1}輪` : ""}${R.mult > 1 ? `  結晶×${R.mult.toFixed(2)}` : ""}`, VW - 8, 9 * S + 26);
  // boss bar
  const boss = enemies.find((e) => e.boss);
  if (boss) { cx.fillStyle = "rgba(0,0,0,0.6)"; cx.fillRect(VW / 2 - 200, VH - 26, 400, 14); cx.fillStyle = boss.d.color; cx.fillRect(VW / 2 - 198, VH - 24, 396 * clamp(boss.hp / boss.maxHp, 0, 1), 10); cx.font = "bold 12px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(boss.name, VW / 2, VH - 30); }
  if (bannerT > 0) { cx.globalAlpha = clamp(bannerT, 0, 1); cx.font = "bold 22px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText(bannerTxt, VW / 2 + 2, 150 + 2); cx.fillStyle = "#fff"; cx.fillText(bannerTxt, VW / 2, 150); cx.globalAlpha = 1; }
  if (locked() && room.type !== "boss") { cx.font = "12px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ff8a8a"; cx.fillText(`門已鎖上：剩 ${enemies.length} 個敵人`, VW / 2, VH - 8); }
}

// ---------------------------------------------------------------- loop + resize
function resize() {
  const s = Math.min(innerWidth / VW, innerHeight / VH), dpr = Math.min(2, devicePixelRatio || 1);
  cv.style.width = VW * s + "px"; cv.style.height = VH * s + "px"; cv.width = VW * dpr; cv.height = VH * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = false;
}
addEventListener("resize", resize); resize();
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state === "play") { if (hitstop > 0) { hitstop -= dt; dt *= 0.2; } update(dt); }
  if (R && room) draw(); else { cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH); }
  requestAnimationFrame(frame);
}
renderLobby(); setState("lobby"); requestAnimationFrame(frame);
window.__abyss = { goTrapRoom() { const c = [...floorMap.values()].find((q) => q.type === "normal" && q.grid.some((r) => r.includes(4) || r.includes(5))); if (c) goRoom(c, null); return !!c; }, spawn(type, x, y) { const e = addEnemy(type, x, y, Math.random, { noElite: true }); e.spawn = 0; return e; }, boss() { spawnBoss(); enemies[enemies.length - 1].spawn = 0; room.cleared = false; }, enterFloor(d) { enterFloor(d); }, giveRelic(id) { giveRelic(id, true); }, floorKind(x, y) { return floorKind(x, y); }, get temps() { return temps; }, step(dt) { if (state === "play") update(dt); if (R && room) draw(); }, hurt(e, n, src) { damageEnemy(e, n, false, !!src); }, clearRoom() { enemies.length = 0; room.cleared = true; bullets = []; }, setT(t) { R.t = t; }, setAuto() { usingMouse = false; }, get floorMap() { return floorMap; }, get pickups() { return pickups; }, get P() { return P; }, get R() { return R; }, get enemies() { return enemies; }, get room() { return room; }, startRun, setState, interact, floorDone, get state() { return state; } };   // test hook
})();
