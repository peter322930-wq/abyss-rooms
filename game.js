// 深淵房間 - game engine. Original code. Credits: see CREDITS.md
(() => {
"use strict";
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
// 11-29 save check code: every save carries "_c" = hash(contents + salt). A save edited by hand (e.g. crystals typed in from the
// console) no longer matches and is reset. Only stops casual editing - anything that matters must be checked by a server later.
// Saves from before the check code are accepted once and signed; after that a missing code also counts as edited.
const SIG_KEY = "abyss_rooms_signed";
function saveHash(str) { let h1 = 0xdeadbeef ^ str.length, h2 = 0x41c6ce57 ^ str.length; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }
function signSave(obj) { const o = { ...obj }; delete o._c; const body = JSON.stringify(o); return JSON.stringify({ ...o, _c: saveHash("abyss\u2766" + body + "\u2766rooms") }); }
function readSigned(key) {   // -> { data, status: "ok" | "legacy" | "tampered" | "none" }
  let raw = null; try { raw = localStorage.getItem(key); } catch { }
  if (!raw) return { data: null, status: "none" };
  let o; try { o = JSON.parse(raw); } catch { return { data: null, status: "tampered" }; }
  if (!o || typeof o !== "object") return { data: null, status: "tampered" };
  const c = o._c; delete o._c;
  if (c === undefined) { let signed = false; try { signed = !!localStorage.getItem(SIG_KEY); } catch { } return signed ? { data: null, status: "tampered" } : { data: o, status: "legacy" }; }
  return c === saveHash("abyss\u2766" + JSON.stringify(o) + "\u2766rooms") ? { data: o, status: "ok" } : { data: null, status: "tampered" };
}
// 11-29 progress server (owner's engineer friend: "make an API so I can't edit it"): on the real website, crystals / upgrades /
// characters / records live on the server (server/abyss_api.py, /api/abyss/*); this page only shows them. Every purchase and every
// run result goes through the server, which checks prices itself and caps a run's crystals by its depth, difficulty and real time.
// Images and data tables stay in the browser - only progress matters. Local files / localhost keep the old browser save (tests).
const ACCT_KEY = "abyss_acct", CACHE_KEY = "abyss_meta_cache", MIGRATED_KEY = "abyss_migrated";
const ACC = {
  on: (() => { const q = new URLSearchParams(location.search); if (q.has("api")) return q.get("api") !== "0"; return /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); })(),
  ok: false, acct: null, err: "",
};
const metaRead = ACC.on ? { data: (() => { try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || null; } catch { return null; } })(), status: "ok" } : readSigned(SAVE_KEY);
const meta = Object.assign({ crystals: 0, up: {}, best: 0, runs: 0, wins: 0 }, metaRead.data || {});
let saveWarn = metaRead.status === "tampered" ? "⚠ 存檔被手動修改過（檢查碼不符），已重置成新存檔。" : "";
let saveT = 0; const saveSoon = () => { saveT = 0.8; };
const saveNow = () => { if (ACC.on) return; try { localStorage.setItem(SAVE_KEY, signSave(meta)); localStorage.setItem(SIG_KEY, "1"); } catch { } };
if (!ACC.on && metaRead.status !== "ok") saveNow();   // sign legacy saves / overwrite an edited one
function applyMeta(m) { if (!m || typeof m !== "object") return; Object.assign(meta, m); { let p = []; try { p = JSON.parse(localStorage.getItem("abyss_lore_pending") || "[]"); } catch { } if (Array.isArray(p) && p.length) meta.lore = [...new Set([...(meta.lore || []), ...p.filter(Number.isInteger)])].sort((a, b) => a - b); } try { localStorage.setItem(CACHE_KEY, JSON.stringify(m)); } catch { } }
async function api(op, body = {}) {
  const r = await fetch("/api/abyss/" + op, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acct: ACC.acct, ...body }) });
  const j = await r.json().catch(() => ({})); if (j.meta) applyMeta(j.meta);
  if (!r.ok) throw Object.assign(new Error(j.error || "HTTP " + r.status), { status: r.status });
  return j;
}
async function accInit() {
  if (!ACC.on) return;
  try { ACC.acct = localStorage.getItem(ACCT_KEY); } catch { }
  try {
    if (ACC.acct) { try { await api("me"); } catch (e) { if (e.status === 404) ACC.acct = null; else throw e; } }
    if (!ACC.acct) {   // first visit: create an account, bringing the old browser-only save along once (the server caps it)
      let mig = null; try { if (!localStorage.getItem(MIGRATED_KEY)) { const o = readSigned(SAVE_KEY); if (o.status === "ok" || o.status === "legacy") mig = o.data; } } catch { }
      const j = await api("new", { migrate: mig }); ACC.acct = j.acct;
      try { localStorage.setItem(ACCT_KEY, j.acct); localStorage.setItem(MIGRATED_KEY, "1"); } catch { }
    }
    ACC.ok = true; ACC.err = ""; loreFlush(); achCheck();
  } catch (e) { ACC.ok = false; ACC.err = "⚠ 連不到進度伺服器：可以玩，但結晶和購買不會存。"; }
  if (state === "lobby") renderLobby();
}
const acctFmt = (a) => a ? a.replace(/(.{4})(?=.)/g, "$1-") : "";
async function accSwitch() {
  const s = prompt("輸入其他裝置上的帳號碼（12 碼，大廳下方看得到）：", ""); if (!s) return;
  const old = ACC.acct; ACC.acct = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  try { await api("me"); localStorage.setItem(ACCT_KEY, ACC.acct); ACC.ok = true; ACC.err = ""; } catch (e) { ACC.acct = old; alert(e.status === 404 ? "找不到這個帳號碼，請確認有沒有打錯。" : "現在連不到伺服器：" + e.message); if (old) api("me").catch(() => { }); }
  renderLobby();
}
// buy / set through the server; on failure show the reason and re-render with the server's numbers
function accRunStart(endless, diff) {   // the server notes when the run began (R.sid travels with the "continue" save)
  if (!ACC.on || !ACC.ok) return; const run = R;
  api("start", { endless: !!endless, diff }).then((j) => { if (run) run.sid = j.run; }).catch(() => { });
}
function accRunEnd(res) {   // -> shows what the server actually booked under the result screen
  const el = () => $("overSrv"), run = R;
  if (!ACC.on) return;
  if (!ACC.ok || !run?.sid) { if (el()) el().textContent = "⚠ 這一局沒有連上進度伺服器，結晶沒有存到。"; return; }
  const sid = run.sid; run.sid = null;
  api("end", { run: sid, ...res }).then((j) => { achCheck(); if (el()) el().textContent = j.capped ? `⚠ 伺服器核對後只認列 ${j.got} 結晶（超過這一局可能拿到的上限）。` : `✔ 已存到伺服器（目前結晶 ${meta.crystals}）`; })
    .catch((e) => { if (el()) el().textContent = "⚠ 結算失敗：" + e.message; });
}
function accDo(op, body, okMsg) { api(op, body).then(() => { if (okMsg) SFX.pick(); }).catch((e) => { ACC.msg = "⚠ " + e.message + "　"; }).finally(() => { if (state === "lobby") renderLobby(); }); }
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
const CODE = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyE: "e", KeyJ: "j", KeyR: "r", Space: " ", Escape: "escape", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright" };
const keyName = (e) => CODE[e.code] ?? (e.key || "").toLowerCase();
addEventListener("keydown", (e) => { const k = keyName(e); if (CODE[e.code] || k === " ") e.preventDefault(); if (e.repeat) return; keys.add(k); if (state === "play") { if (k === "q") doAct("swap"); if (k === "e") doAct("use"); if (k === "r") doAct("skill"); if (k === " ") doAct("roll"); if (k === "escape") togglePause(); } else if (state === "pause" && k === "escape") togglePause(); else if ((state === "journal" || state === "ach") && k === "escape") panelBack(); else if (state === "skins" && k === "escape") { renderLobby(); setState("lobby"); } });
addEventListener("keyup", (e) => keys.delete(keyName(e)));
const releaseAll = () => { keys.clear(); mouse.down = false; };
addEventListener("blur", releaseAll); document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });
function toView(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
// 11-29 fix: after tapping a panel button (relic / extract after the boss) the browser fires a fake "mouse" event at the tap point
// once the panel closes; that switched a phone to mouse-aim and the player kept facing that spot (top-right). Mouse events within
// 1 s of a touch are ignored and any touch goes back to auto-aim. The mouse position is tracked over the whole page so it is never stale.
let lastTouch = -1e9; const fakeMouse = () => performance.now() - lastTouch < 1000;
addEventListener("touchstart", () => { lastTouch = performance.now(); usingMouse = false; mouse.down = false; }, { capture: true, passive: true });
addEventListener("touchend", () => { lastTouch = performance.now(); }, { capture: true, passive: true });
addEventListener("mousemove", (e) => { if (fakeMouse()) return; const p = toView(e); mouse.x = p.x; mouse.y = p.y; usingMouse = true; });
cv.addEventListener("mousedown", (e) => { if (fakeMouse()) return; const p = toView(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true; usingMouse = true; });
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
holdBtn("bRoll", () => doAct("roll")); holdBtn("bSwap", () => doAct("swap")); holdBtn("bUse", () => doAct("use")); holdBtn("bPause", () => togglePause()); if ($("bSkill")) holdBtn("bSkill", () => doAct("skill"));

// ---------------------------------------------------------------- run state
let state = "lobby", R = null, P = null, room = null, floorMap = null;
let drones = [], temps = [], lines = [], bullets = [], enemies = [], parts = [], texts = [], pickups = [], shake = 0, fade = 0, fadeTo = null, hitstop = 0, bannerT = 0, bannerTxt = "";

// 11-29 co-op: PL = every player in the run (host simulates all of them), ME = the one this browser controls.
// Most game code still works on the global P ("the player being processed right now"); withP() swaps it.
let PL = [], ME = null;
const PCOL = ["#4a8aff", "#5ae08a", "#ffb04a", "#ff7ad0"];
function withP(p, fn) { const old = P; P = p; try { return fn(); } finally { P = old; } }
function alivePL() { return PL.filter((p) => !p.down); }
function nearestPL(o) { let best = null, bd = 1e9; for (const p of PL) { if (p.down) continue; const d = dist(o, p); if (d < bd) { bd = d; best = p; } } return best; }
function newPlayer(up = meta.up, slot = 0, name = "", ch = "rookie", skin = "explorer") {
  const L = (id) => up?.[id] ?? 0;
  const p = { x: VW / 2, y: VH / 2, r: 12, hp: 6, maxHp: 6, shield: 2, maxShield: 2, shieldDelay: 3, shieldT: 0, inv: 0, speed: 190,
    dmgMul: 1, rateMul: 1, extraShots: 0, pierce: 0, bounce: 0, homing: 0, lifesteal: 0, crit: 0.05, burn: 0, sizeMul: 1, magnet: false, coinMul: 1,
    rollCd: 1, rollBuff: false, burnMul: 1, spin: 0, slowT: 0, frostImmune: false, lavaImmune: false, freezeHit: false, rollT: 0, rollCdT: 0, buffT: 0, rx: 0, ry: 0, aim: 0,
    weapons: ["pistol"], wi: 0, fireT: 0, relics: [], coins: 0, revive: L("revive"), face: 1,
    id: "p" + slot, slot, name: name || "P" + (slot + 1), col: PCOL[slot % 4], down: false, inp: { mx: 0, my: 0, aim: 0, hasAim: false, fire: false }, relicLv: L("relic"), char: DATA.chars[ch] ? ch : "rookie", skillT: 0, skillCd: 0, rollDmgT: 0, pet: null, skin: SKINS[skin] ? skin : "explorer" };
  p.maxHp += L("hp"); p.hp = p.maxHp; p.dmgMul *= 1 + 0.08 * L("dmg"); p.coins += 15 * L("coins");
  return p;
}
function makeDecks() {
  return { relicDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.relics).filter((k) => !DATA.relics[k].stage).map((k) => [k, 2]))),
           weaponDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.weapons).filter((k) => k !== "pistol").map((k) => [k, 2]))) };
}
// ---------------------------------------------------------------- 11-29 run save (single player): leave mid-run, continue later from the lobby.
// Saved only at safe moments (no living enemy, player standing): every few seconds, when the tab is hidden, and from the pause menu.
// Closing the page mid-fight therefore resumes from the last cleared room. Co-op runs are not saved.
const RUN_KEY = "abyss_rooms_run_v1";
let runSaveT = 3;
function runSafe() { return R && !NET.role && ME && !ME.down && room && floorMap && (state === "play" || state === "pause") && !enemies.some((e) => !e.dead); }
function saveRun() {
  if (!runSafe()) return false;
  const pl = { ...ME }; delete pl.inp; delete pl.link; if (pl.pet) pl.pet = { ...pl.pet, tgt: null };
  const r = { ...R }; delete r.rng; delete r.relicDeck; delete r.weaponDeck;
  const data = { v: 1, at: Date.now(), R: r, rd: R.relicDeck.state(), wd: R.weaponDeck.state(), P: pl, room: GEN.key(room.x, room.y), rooms: [...floorMap.values()] };
  try { localStorage.setItem(RUN_KEY, signSave(data)); return true; } catch { return false; }
}
function loadRunSave() { const r = readSigned(RUN_KEY); if (r.status === "tampered") { clearRunSave(); saveWarn = "⚠ 「繼續上一局」的存檔被手動修改過，已刪除。"; return null; } const s = r.data; return s && s.v === 1 && s.R && s.P && s.rooms ? s : null; }
function clearRunSave() { try { localStorage.removeItem(RUN_KEY); } catch { } }
function resumeRun() {
  const s = loadRunSave(); if (!s) return false;
  try {
    R = Object.assign({}, s.R, makeDecks()); R.relicDeck.load(s.rd); R.weaponDeck.load(s.wd);
    R.rng = GEN.rng(((R.seed ^ s.at) >>> 0) || 1);
    const p = Object.assign(newPlayer(meta.up, 0, ""), s.P);
    p.inp = { mx: 0, my: 0, aim: 0, hasAim: false, fire: false }; p.down = false; p.inv = 1.5; p.rollT = 0; p.fireT = 0.3;
    PL = [p]; P = ME = p;
    floorMap = new Map(s.rooms.map((c) => [GEN.key(c.x, c.y), c]));
    room = floorMap.get(s.room) ?? [...floorMap.values()].find((c) => c.type === "start");
    bullets = []; parts = []; texts = []; temps = []; lines = []; drones = []; enemies = []; pickups = room.items;
    if (!room.cleared && !["start", "shop", "treasure"].includes(room.type)) room.cleared = true;   // saves are only taken with no enemy alive
    runSaveT = 3; setState("play");
    banner(`▶ 繼續上一局：${R.endless ? "∞ " : ""}第 ${R.depth} 層　${DATA.floors[R.floor].name}`);
    return true;
  } catch (err) { console.error(err); clearRunSave(); R = null; return false; }
}
addEventListener("pagehide", () => saveRun());
document.addEventListener("visibilitychange", () => { if (document.hidden) saveRun(); });
function DF() { return DATA.difficulty[R?.diff] ?? DATA.difficulty.normal; }
function startRun(endless = false) {
  R = { diff: DATA.difficulty[meta.diff] ? meta.diff : "normal", endless, depth: 1, loop: 0, seed: Math.floor(Math.random() * 1e9), floor: 1, crystals: 0, mult: 1, mods: [], kills: 0, t: 0, eliteBonus: 0, hpMul: 1, countBonus: 0, bulletMul: 1,
    ...makeDecks() };
  R.rng = GEN.rng(R.seed); R.mult = DF().crystals;
  PL = [newPlayer(meta.up, 0, NET.role ? NET.myName : "", ownedChar(meta.char), ownedSkin(meta.skin))];
  if (NET.role === "host") for (const g of NET.guests) { const p = newPlayer(g.up, PL.length, g.name, g.ch, g.skin); p.link = g.link; g.p = p; PL.push(p); }
  P = ME = PL[0];
  if (!NET.role) clearRunSave();   // a new solo run replaces the old save
  for (const p of PL) for (let i = 0; i < (p.relicLv || 0); i++) withP(p, () => giveRelic(R.relicDeck.draw(R.rng, relicBan()), true));
  meta.runs++; saveSoon(); accRunStart(R.endless, R.diff);
  enterFloor(1);
  setState("play");
}
// 11-29 endless mode: depth counts up forever, the three themes repeat (loop = how many times round). Enemies and bosses scale with
// depth without a cap (HP grows faster than linear, +1 damage per loop); the player grows after every boss and relics can stack.
function scale() {
  if (!R.endless) return { hp: 1 + 0.35 * (R.floor - 1), dmg: 0, count: 0, elite: 0, bullet: 1, boss: 1, spd: 1, atk: 1 };
  // 11-29 owner: enemies grow forever and much faster - no caps (only the enemy count per wave stays capped for performance)
  const D = R.depth, L = R.loop, g = Math.pow(1.12, D - 1);
  return { hp: (1 + 0.5 * (D - 1)) * g, dmg: 3 * L + Math.floor((D - 1) / 2), count: Math.min(6, L), elite: 0.05 * L, bullet: 1 + 0.06 * L,
    boss: (1 + 0.8 * L) * g, spd: 1 + 0.08 * (D - 1), atk: 1 + 0.1 * (D - 1) };
}

function enterFloor(depth) {
  R.depth = depth; R.loop = Math.floor((depth - 1) / 3); const n = ((depth - 1) % 3) + 1;
  R.floor = n; floorMap = GEN.floor(R.seed, depth, DATA.floors[n].rooms);
  for (const c of floorMap.values()) { c.visited = false; c.cleared = c.type !== "normal" && c.type !== "boss"; c.items = []; c.grid = GEN.roomGrid(c.layout, c.doors, DATA.floors[n].trap, c.seed, c.type); c.crateHp = {}; }
  { const cr = GEN.rng(R.seed + depth * 131), cand = [...floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 2); cr.shuffle(cand); for (const c of cand.slice(0, DF().curse)) c.curse = true; }
  lorePlanFloor();   // 11-29 side story
  const start = [...floorMap.values()].find((c) => c.type === "start");
  goRoom(start, null);
  const tr = DATA.floors[n].trap;
  if (tr) setTimeout(() => banner(tr === "frost" ? "❄ 冰霜地板會讓你大幅減速，繞開它！（寒霜之心可以免疫）" : "♨ 發光的地板會噴出岩漿，等它退了再走！（熔心護符可以免疫）"), 2700);
  if (R.endless && depth === 10) setTimeout(() => banner("⚠ 從這層開始：每被怪物打中一次，扣 1 金幣和 1 結晶！"), 5400);
  banner(R.endless ? `∞ 第 ${depth} 層　${DATA.floors[n].name}（第 ${R.loop + 1} 輪）` : `第 ${n} 層　${DATA.floors[n].name}`);
}
function banner(t) { bannerTxt = t; bannerT = 2.6; }

// ---------------------------------------------------------------- rooms
const DOOR = { n: { x: VW / 2, y: 10 }, s: { x: VW / 2, y: VH - 10 }, w: { x: 10, y: VH / 2 }, e: { x: VW - 10, y: VH / 2 } };
function goRoom(c, fromDir) {
  room = c; bullets = []; parts = []; texts = []; temps = []; lines = []; drones = [];
  enemies = []; pickups = c.items;
  PL.forEach((q, i) => {   // co-op: everyone comes through the door together, side by side
    const off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 30;
    if (fromDir) { const d = GEN.OPP[fromDir], p = DOOR[d]; q.x = p.x + (d === "w" ? 50 : d === "e" ? -50 : 0) + (d === "n" || d === "s" ? off : 0); q.y = p.y + (d === "n" ? 50 : d === "s" ? -50 : 0) + (d === "w" || d === "e" ? off : 0); }
    else { q.x = VW / 2 + off; q.y = VH / 2 + 60; }
    q.rollT = 0;
    if (q.pet) placePet(q);
  });
  const first = !c.visited; c.visited = true;
  for (const [d, [dx, dy]] of Object.entries(GEN.DIRS)) { const o = floorMap.get(GEN.key(c.x + dx, c.y + dy)); if (o) o.seen = true; }
  c.seen = true;
  if (!c.cleared) {
    if (c.type === "boss") spawnBoss(); else if (c.curse) { c.wave = 1; spawnWave(c, 1); banner("☠ 詛咒房：撐過 3 波敵人，獎勵寶箱！"); } else spawnWave(c);
    if (enemies.length) SFX.door();
  }
  if (first && c.type === "treasure") { c.items.push({ kind: "chest", x: VW / 2, y: VH / 2 - 30, r: 22 }); if (c.lore?.where === "chest") lorePlace(c, VW / 2 + 60, VH / 2 - 22); }
  if (first && c.type === "shop") { stockShop(c); if (c.lore?.where === "shop") lorePlace(c, VW / 2 - 140, VH / 2 + 84); }
  if (first && c.type === "start" && R.depth === 1 && LORE && !c.camp && NET.role !== "guest") { c.camp = true; campSetup(c); }
  if (c.cleared) loreRoomCleared(c);
  if (first && c.type === "start" && R.depth === 1 && !c.hinted) { c.hinted = true; c.items.push({ kind: "weapon", id: R.weaponDeck.draw(R.rng), x: VW / 2 + 90, y: VH / 2 - 40, r: 16 }); }
}
function locked() { if (NET.role === "guest") return !!NET.lk; return !room.cleared && enemies.some((e) => !e.dead); }
function spawnWave(c, wave = 0) {
  const r = GEN.rng(c.seed + wave * 977), F = DATA.floors[R.floor], n = Math.min(14, 3 + R.floor + r.int(3) + R.countBonus + scale().count + wave * 2);
  for (let i = 0; i < n; i++) {
    let x, y, ok = false;
    for (let t = 0; t < 40 && !ok; t++) { x = T * (2 + r.int(RW - 4)) + T / 2; y = T * (2 + r.int(RH - 4)) + T / 2; ok = c.grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && Math.hypot(x - P.x, y - P.y) > 170; }
    if (ok) addEnemy(r.pick(F.pool), x, y, r, { eliteBonus: wave * 0.12, forceElite: wave >= 3 && i < 2 });
  }
  // 11-29: a support monster may join the wave (heal / war horn / alarm) - kill it first
  const sup = ["priest", "hornblower", "sentinel"];
  for (let k = 0; k < (wave >= 2 ? 2 : 1); k++) if (r() < DF().support) {
    for (let t = 0; t < 30; t++) { const x = T * (2 + r.int(RW - 4)) + T / 2, y = T * (2 + r.int(RH - 4)) + T / 2; if (c.grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && Math.hypot(x - P.x, y - P.y) > 220) { addEnemy(r.pick(sup), x, y, r); break; } }
  }
}
function pickElite(r) {
  const cand = Object.entries(DATA.elites).filter(([, e]) => e.minFloor <= R.floor);
  const tot = cand.reduce((s, [, e]) => s + e.weight, 0); let x = r() * tot;
  for (const [k, e] of cand) { x -= e.weight; if (x <= 0) return k; }
  return cand[0][0];
}
function addEnemy(type, x, y, r, opts = {}) {
  const d = DATA.enemies[type], hpScale = scale().hp * R.hpMul * DF().hp;
  const e = { type, d, x, y, r: d.r, hp: d.hp * hpScale, maxHp: d.hp * hpScale, speed: d.speed * (scale().spd ?? 1), spawn: opts.instant ? 0 : 0.7, t: r() * 2, flash: 0, burn: 0, burnT: 0, vx: 0, vy: 0, st: "idle", stT: 0, elite: null };
  const ec = 0.1 + 0.06 * R.floor + R.eliteBonus + scale().elite + DF().elite + (opts.eliteBonus ?? 0);
  if (!opts.noElite && (opts.forceElite || r() < ec)) {
    const a = pickElite(r), b = r() < 0.25 * R.floor ? pickElite(r) : null, list = [a];
    if (b && b !== a && !DATA.elites[a].incompatible.includes(b) && !DATA.elites[b].incompatible.includes(a)) list.push(b);
    e.elite = list;
    for (const k of list) { const m = DATA.elites[k].mods; if (m.hp) { e.hp *= m.hp; e.maxHp *= m.hp; } if (m.speed) e.speed *= m.speed; if (m.r) e.r *= m.r; if (m.regen) e.regen = m.regen; if (m.deathBurst) e.deathBurst = m.deathBurst; if (m.reflect) e.reflect = m.reflect; if (m.berserk) e.berserk = 1; if (m.shield) e.shield = e.maxShield = e.maxHp * m.shield; if (m.curse) e.curse = 1; if (m.blink) { e.blink = 1; e.blinkT = 2 + r() * 2; } }
  }
  e.id = NET.eid++; enemies.push(e); return e;
}
function spawnBoss() {
  const b = DATA.bosses[R.floor], hp = b.hp * R.hpMul * scale().boss * DF().hp;
  enemies.push({ id: NET.eid++, type: "boss", boss: true, d: { name: b.name, color: b.color, touch: 2, coins: 12 }, name: b.name, x: VW / 2, y: VH / 2 - 60, r: b.r, hp, maxHp: hp, speed: 70 * (scale().spd ?? 1),
    spawn: 1.2, t: 0, flash: 0, burn: 0, burnT: 0, patterns: b.patterns, pi: 0, st: "move", stT: 2, ang: 0, vx: 0, vy: 0 });
  banner(`⚠ ${b.name}`);
}
function stockShop(c, re) {
  const r = re ? R.rng : GEN.rng(c.seed), xs = [VW / 2 - 140, VW / 2, VW / 2 + 140];
  const sr = stageRelic(), relic = sr && !hasRelic(sr) && r() < 0.45 ? sr : R.relicDeck.draw(r, [...(R.endless ? [] : P.relics), ...relicBan()]), weapon = R.weaponDeck.draw(r, P.weapons);
  c.items.push({ kind: "relic", id: relic, x: xs[0], y: VH / 2, r: 16, price: 28 + 6 * R.depth });
  c.items.push({ kind: "heart", x: xs[1], y: VH / 2, r: 14, price: 10 });
  if (weapon) c.items.push({ kind: "weapon", id: weapon, x: xs[2], y: VH / 2, r: 16, price: DATA.weapons[weapon].price + 4 * R.depth });
  if (!re) c.items.push({ kind: "reroll", x: VW / 2, y: VH / 2 + 110, r: 18 });   // 11-29 owner: refresh the shop for 5 coins + 5 crystals
}
const REROLL = { coins: 5, crystals: 5 };
function rerollShop(it) {
  if (P.coins < REROLL.coins || R.crystals < REROLL.crystals) { texts.push({ x: it.x, y: it.y - 26, t: `需要 ${REROLL.coins} 金幣＋${REROLL.crystals} 結晶`, c: "#ff6a6a", life: 1 }); beep(120, 0.1); return; }
  P.coins -= REROLL.coins; R.crystals -= REROLL.crystals;
  room.items = pickups;
  for (let i = pickups.length - 1; i >= 0; i--) { const q = pickups[i]; if (q.price && ["relic", "heart", "weapon"].includes(q.kind)) pickups.splice(i, 1); }
  stockShop(room, true);
  burst(it.x, it.y, "#7ae8ff", 20); texts.push({ x: it.x, y: it.y - 30, t: "🔄 商店刷新！", c: "#7ae8ff", life: 1.2 }); SFX.pick();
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
function relicBan() { const melee = P.weapons.some((w) => DATA.weapons[w]?.melee); return Object.keys(DATA.relics).filter((k) => (DATA.relics[k].needW && !P.weapons.includes(DATA.relics[k].needW)) || (DATA.relics[k].needMelee && !melee)); }   // e.g. 聚能透鏡 only while holding the laser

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
  const want = !!P.inp.fire;
  const w = weapon();
  if (w.spinup) P.spin = want ? Math.min(1.5, P.spin + dt) : Math.max(0, P.spin - dt * 2);
  if (!want || P.fireT > 0 || P.rollT > 0) return;
  P.fireT = 1 / (w.rate * P.rateMul * (w.spinup ? 1 + (w.spinup - 1) * P.spin / 1.5 : 1) * (P.curseT > 0 ? 0.6 : 1));
  const fs = P.char === "firex" && P.skillT > 0;
  if (w.melee) { slash(w); if (fs) slash(w); return; }
  if (w.orbit) { if (P.orbT > 0) { P.fireT = 0.2; return; } castOrbs(w, fs); return; }
  if (w.laser) { const n = (1 + P.extraShots) * (fs ? 2 : 1); for (let i = 0; i < n; i++) fireLaser(w, P.aim + (i - (n - 1) / 2) * 0.07); shake = Math.max(shake, 3); return; }
  if (w.shuriken) { throwShuriken(w, (1 + P.extraShots) * (fs ? 2 : 1)); return; }
  const n = (w.count + P.extraShots) * (fs ? 2 : 1), baseA = P.aim;
  for (let i = 0; i < n; i++) {
    let a = baseA;
    if (w.fan) a += (i - (n - 1) / 2) * w.fan; else if (n > 1) a += (i - (n - 1) / 2) * (w.spread > 0.2 ? w.spread / n : 0.12);
    a += (Math.random() - 0.5) * w.spread;
    const crit = Math.random() < P.crit, buff = (P.buffT > 0 ? 1.5 : 1) * (P.char === "walker" && P.skillT > 0 ? 1.1 : 1);
    bullets.push({ x: P.x + Math.cos(baseA) * 18, y: P.y + Math.sin(baseA) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size * P.sizeMul, dmg: w.dmg * P.dmgMul * buff * (crit ? 2 : 1), crit,
      own: "p", life: w.range / w.speed, pierce: (w.pierce ?? 0) + P.pierce, bounce: P.bounce + (w.bounceW ?? 0), chain: w.chain ?? 0, ignite: !!w.ignite, chill: w.chill ?? 0, homing: (w.homing ?? 0) + P.homing, blast: w.blast ?? 0, color: w.color, hit: new Set(), pp: P });
  }
  for (let i = 0; i < 3; i++) parts.push({ x: P.x + Math.cos(baseA) * 20, y: P.y + Math.sin(baseA) * 20, vx: Math.cos(baseA + (Math.random() - 0.5)) * 120, vy: Math.sin(baseA + (Math.random() - 0.5)) * 120, life: 0.12, c: w.color, s: 3 });
  SFX.shoot();
}
// 11-29 光劍: arc slash in front of the player; hits every enemy in the arc once and cuts enemy bullets
function slash(w) {
  const crit = Math.random() < P.crit, buff = (P.buffT > 0 ? 1.5 : 1) * (P.char === "walker" && P.skillT > 0 ? 1.1 : 1), dmg = w.dmg * P.dmgMul * buff * (crit ? 2 : 1), R2 = w.melee * Math.sqrt(P.sizeMul) * (P.meleeMul ?? 1);
  const inArc = (x, y, r = 0) => { const d = Math.hypot(x - P.x, y - P.y); if (d > R2 + r) return false; let da = Math.atan2(y - P.y, x - P.x) - P.aim; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= w.arc / 2 + (r / Math.max(d, 1)); };
  for (const e of enemies) if (!e.dead && e.spawn <= 0 && inArc(e.x, e.y, e.r)) damageEnemy(e, dmg, crit, true, { ignite: false });
  // 11-29 owner: bullet-cut reach was too short - separate, larger reach + wider arc, counts bullet radius
  const CR = (w.cutR ?? w.melee * 1.7) * Math.sqrt(P.sizeMul) * (P.meleeMul ?? 1), CA = w.arc / 2 + (w.cutArc ?? 0.35);
  const inCut = (b) => { const d = Math.hypot(b.x - P.x, b.y - P.y), r = b.r || 6; if (d > CR + r) return false; let da = Math.atan2(b.y - P.y, b.x - P.x) - P.aim; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= CA + r / Math.max(d, 1); };
  let cut = 0; for (const b of bullets) if (b.own === "e" && b.life > 0 && inCut(b)) {
    cut++; parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.15, c: w.color, s: 4 });
    if (P.reflectCut) {   // 鏡面劍刃: the bullet flies back the way you swing, as yours
      const sp = Math.max(260, Math.hypot(b.vx, b.vy) * 1.3), a = P.aim + (Math.random() - 0.5) * 0.25;
      Object.assign(b, { own: "p", vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, dmg: Math.max(w.dmg * P.dmgMul * 0.6, (b.dmg ?? 1) * 6), crit: false, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0.8, blast: 0, color: "#bff8ff", hit: new Set(), pp: P, slow: false, curse: 0 });
    } else b.life = 0;
  }
  for (let ty = Math.floor((P.y - R2) / T); ty <= Math.floor((P.y + R2) / T); ty++) for (let tx = Math.floor((P.x - R2) / T); tx <= Math.floor((P.x + R2) / T); tx++) if (room.grid[ty]?.[tx] === 2 && inArc(tx * T + 20, ty * T + 20)) breakCrate(tx, ty);
  for (let i = 0; i <= 10; i++) { const a = P.aim - CA + CA * 2 * i / 10; parts.push({ x: P.x + Math.cos(a) * CR * 0.9, y: P.y + Math.sin(a) * CR * 0.9, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.14, c: w.color, s: 3 }); }   // outer ring = bullet-cut reach
  for (let i = 0; i <= 10; i++) { const a = P.aim - w.arc / 2 + w.arc * i / 10; parts.push({ x: P.x + Math.cos(a) * R2 * 0.85, y: P.y + Math.sin(a) * R2 * 0.85, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: 0.18, c: w.color, s: 5 }); }
  P.swingN = (P.swingN || 0) + 1; P.swingAt = performance.now();   // 11-29 swing animation (render only; guests see it via snapshot sn)
  if (cut) texts.push({ x: P.x, y: P.y - 26, t: P.reflectCut ? `反彈 ${cut} 發` : `斬斷 ${cut} 發`, c: "#7affff", life: 0.6 });
  beep(820, 0.06, "sawtooth", 0.03, -500);
}
// 11-29 裂空激光: instant beam from the muzzle to the first wall / crate, hits every enemy whose body touches the line
function pDmgBase(w) { const crit = Math.random() < P.crit, buff = (P.buffT > 0 ? 1.5 : 1) * (P.char === "walker" && P.skillT > 0 ? 1.1 : 1); return [w.dmg * P.dmgMul * buff * (crit ? 2 : 1), crit]; }
function fireLaser(w, a) {
  const c = Math.cos(a), s = Math.sin(a), x0 = P.x + c * 16, y0 = P.y + s * 16, width = w.width * (P.beamMul ?? 1) * Math.sqrt(P.sizeMul);
  let L = 0; const step = 8;
  while (L < w.range) {
    const nx = x0 + c * (L + step), ny = y0 + s * (L + step), tx = Math.floor(nx / T), ty = Math.floor(ny / T);
    if (solidAt(tx, ty, "bullet")) { if (room.grid[ty]?.[tx] === 2) { const k = tx + "," + ty; room.crateHp[k] = (room.crateHp[k] ?? 6) - w.dmg * P.dmgMul; if (room.crateHp[k] <= 0) breakCrate(tx, ty); } break; }
    L += step;
  }
  for (const e of [...enemies]) {
    if (e.dead || e.spawn > 0) continue;
    const dx = e.x - x0, dy = e.y - y0, t = dx * c + dy * s;
    if (t < -e.r || t > L + e.r) continue;
    if (Math.abs(dx * s - dy * c) < e.r + width / 2) { const [d, cr] = pDmgBase(w); damageEnemy(e, d * (P.beamDmg ?? 1), cr, true, { ignite: false }); }
  }
  const x1 = x0 + c * L, y1 = y0 + s * L;
  lines.push({ x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1), life: 0.18, c: w.color, w: Math.round(width) });
  for (let i = 0; i < 6; i++) parts.push({ x: x1, y: y1, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, life: 0.2, c: w.color, s: 3 });
  beep(1400, 0.09, "sawtooth", 0.035, -900);
}
// 11-29 電子手裡劍: no hit damage, flies through walls, hovers; every w.zap s it zaps the w.zapN nearest enemies (walls do not block)
function throwShuriken(w, n) {
  const mine = drones.filter((d) => d.pp === P && d.life > 0), cap = w.maxOut * Math.max(1, n);
  while (mine.length + n > cap) mine.shift().life = 0;
  for (let i = 0; i < n; i++) { const a = P.aim + (i - (n - 1) / 2) * 0.3; drones.push({ x: P.x + Math.cos(a) * 16, y: P.y + Math.sin(a) * 16, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: w.dur, zapT: 0.5, pp: P, c: w.color }); }
  beep(900, 0.07, "square", 0.03, 400);
}
function tickDrones(dt) {
  const w = DATA.weapons.shuriken;
  for (const d of drones) {
    d.life -= dt; if (d.life <= 0) continue;
    const k = Math.exp(-2.4 * dt); d.vx *= k; d.vy *= k; d.x = clamp(d.x + d.vx * dt, 16, VW - 16); d.y = clamp(d.y + d.vy * dt, 16, VH - 16);
    d.zapT -= dt; if (d.zapT > 0) continue; d.zapT = w.zap;
    P = d.pp ?? ME;
    const near = enemies.filter((e) => !e.dead && e.spawn <= 0 && dist(d, e) < w.zapR).sort((a, b) => dist(d, a) - dist(d, b)).slice(0, w.zapN);
    for (const e of near) { lines.push({ x0: Math.round(d.x), y0: Math.round(d.y), x1: Math.round(e.x), y1: Math.round(e.y), life: 0.25, c: "#bff4ff" }); const [dm, cr] = pDmgBase(w); damageEnemy(e, dm, cr, true, { ignite: false }); burst(e.x, e.y, "#bff4ff", 6); }
    if (near.length) beep(1800, 0.05, "square", 0.025, -1200);
  }
  P = ME; drones = drones.filter((d) => d.life > 0);
}
// 11-29 光球法杖: orbs circle the player for w.dur s (positions come from R.t so guests draw them without extra data)
function castOrbs(w, fs) {
  P.orbN = Math.min(6, w.orbs + P.extraShots + (fs ? 2 : 0)); P.orbT = w.dur; P.orbRad = Math.round(w.orbR * Math.sqrt(P.sizeMul)); P.orbHit = {};
  burst(P.x, P.y, w.color, 18); texts.push({ x: P.x, y: P.y - 28, t: `☀ 光球 ×${P.orbN}（${w.dur} 秒）`, c: w.color, life: 1 }); beep(660, 0.2, "triangle", 0.05, 500);
}
function orbPos(p, i) { const a = R.t * DATA.weapons.orbstaff.spin + i * TAU / p.orbN; return { x: p.x + Math.cos(a) * p.orbRad, y: p.y + Math.sin(a) * p.orbRad }; }
function tickOrbs(p, dt) {   // global P === p here (called from updatePlayer)
  if (!(p.orbT > 0)) return;
  p.orbT -= dt; if (p.orbT <= 0) { p.orbT = 0; p.orbHit = {}; return; }
  const w = DATA.weapons.orbstaff, rr = w.orbSize * Math.sqrt(p.sizeMul);
  for (let i = 0; i < p.orbN; i++) {
    const o = orbPos(p, i);
    for (const e of [...enemies]) { if (e.dead || e.spawn > 0 || Math.hypot(e.x - o.x, e.y - o.y) > e.r + rr) continue; if ((p.orbHit[e.id] ?? 0) > R.t) continue; p.orbHit[e.id] = R.t + w.hitCd; const [dm, cr] = pDmgBase(w); damageEnemy(e, dm, cr, true, { ignite: false }); }
    for (const b of bullets) if (b.own === "e" && b.life > 0 && Math.hypot(b.x - o.x, b.y - o.y) < rr + (b.r || 6)) { b.life = 0; parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.15, c: w.color, s: 4 }); }   // orbs also block bullets
  }
}
function autoFire() { return false; }   // touch players hold the fire button (auto-aim picks the target)
function enemyShot(e, a, speed, dmg = 1, r = 6, color = "#ff5a8a", fx = {}) { bullets.push({ slow: fx.slow ?? 0, life2: fx.life, x: e.x, y: e.y, curse: e.curse ? 1 : 0, vx: Math.cos(a) * speed * R.bulletMul * scale().bullet * DF().bullet * (e.hasteT > 0 ? 1.2 : 1), vy: Math.sin(a) * speed * R.bulletMul * scale().bullet * DF().bullet * (e.hasteT > 0 ? 1.2 : 1), r, dmg, own: "e", life: fx.life ?? 4, color: fx.slow ? "#9adfff" : color, hit: new Set(), pierce: 0, bounce: 0 }); }
function hurtPlayer(n, src = "mob") {
  if (P.inv > 0 || P.rollT > 0 || P.down || !simOn()) return;
  // 11-29 owner: endless from floor 10 on - every monster hit also costs 1 coin and 1 of this run's crystals
  if (src === "mob" && R.endless && R.depth >= 10) { const c = P.coins > 0, k = R.crystals >= 1; if (c) P.coins--; if (k) R.crystals = Math.max(0, R.crystals - 1); if (c || k) texts.push({ x: P.x, y: P.y - 40, t: `${c ? "-1💰 " : ""}${k ? "-1💎" : ""}`, c: "#ffb84a", life: 0.9 }); }
  if (n > 0) n = Math.ceil(n * (DATA.enemyDmgMul?.[R.floor - 1] ?? 1) * DF().dmg) + scale().dmg;   // 11-29 owner: harder - stage damage multiplier
  P.shieldT = P.shieldDelay;
  if (P.shield > 0) { P.shield--; } else { P.hp -= n; }
  P.inv = 1; shake = 8; SFX.hurt();
  burst(P.x, P.y, "#ff4a4a", 12);
  if (P.hp <= 0) {
    if (P.revive > 0) { P.revive = Number(P.revive) - 1; P.hp = Math.ceil(P.maxHp / 2); P.inv = 2; banner(`✚ 復活！（還剩 ${P.revive} 次）`); for (const e of enemies) if (!e.boss) e.hp -= 30; return; }
    if (PL.length > 1) {   // co-op: you go down and come back when the room is cleared; the run ends only when everyone is down
      P.hp = 0; P.down = true; P.rollT = 0; P.inp.fire = false; burst(P.x, P.y, P.col, 30);
      texts.push({ x: P.x, y: P.y - 30, t: `${P.name} 倒下了`, c: "#ff8a8a", life: 1.6 });
      if (!alivePL().length) die(); else banner(`☠ ${P.name} 倒下了！清完這間房就會復活`);
      return;
    }
    die();
  }
}
function damageEnemy(e, dmg, crit, src, b) {
  if (e.dead || e.spawn > 0) return;
  if (e.boss && e.inv > 0) return;
  if (src && b?.chill) e.slowT = b.chill;
  if (src && P.freezeHit && (e.freezeCd ?? 0) <= 0) { e.frozenT = e.boss ? 0.3 : 0.8; e.freezeCd = e.boss ? 3 : 1.6; }
  if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; if (e.shield <= 0) { burst(e.x, e.y, "#7ad0ff", 14); texts.push({ x: e.x, y: e.y - e.r - 10, t: "護盾破了！", c: "#7ad0ff", life: 0.8 }); } }
  if (src && e.reflect && (e.reflT ?? 0) <= 0 && Math.random() < e.reflect) { e.reflT = 0.35; enemyShot(e, Math.atan2(P.y - e.y, P.x - e.x), 260, 1, 6, "#ffffff"); }
  if (dmg > 0) stAdd("dmg", Math.min(dmg, Math.max(0, e.hp))); e.hp -= dmg; e.flash = 0.08;
  texts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - e.r, t: crit ? "✦" + Math.round(dmg) : String(Math.round(dmg * 10) / 10), c: crit ? "#ffd25a" : "#fff", life: 0.6 });
  if (src && (P.burn || b?.ignite)) { e.burn = 2.5; }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; R.kills++; stAdd("kills"); if (e.elite) stAdd("elites"); burst(e.x, e.y, e.d.color, e.boss ? 60 : 16); shake = Math.max(shake, e.boss ? 14 : 3); SFX.hit();
  const coins = Math.round((e.d.coins ?? 1) * P.coinMul * (e.elite ? 2 : 1));
  for (let i = 0; i < coins; i++) pickups.push({ kind: "coin", x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, r: 7 });
  if (e.elite) pickups.push({ kind: "crystal", n: 1, x: e.x, y: e.y, r: 8 });
  if (Math.random() < 0.06 * DF().heal && !e.boss) pickups.push({ kind: "heartsmall", x: e.x, y: e.y, r: 9 });
  // 11-29 owner: rare one-shot items - bomb (blows up every monster in the room, hurts you if you stay close) and magnet (pulls in all drops)
  if (!e.boss && Math.random() < 0.015) pickups.push({ kind: "bombitem", x: e.x + 8, y: e.y, r: 12 });
  if (!e.boss && Math.random() < 0.02) pickups.push({ kind: "magnetitem", x: e.x - 8, y: e.y, r: 12 });
  if (Math.random() < P.lifesteal) { P.hp = Math.min(P.maxHp, P.hp + 1); texts.push({ x: P.x, y: P.y - 20, t: "+1❤", c: "#ff7a9a", life: 0.8 }); }
  if (e.d.splitInto) for (let i = 0; i < 2; i++) { const s = addEnemy(e.d.splitInto, e.x + (i ? 10 : -10), e.y, Math.random, { instant: true, noElite: true }); s.spawn = 0; }
  if (e.deathBurst) for (let i = 0; i < e.deathBurst; i++) enemyShot(e, i / e.deathBurst * TAU, 160);
  if (e.boss) bossDown();
}
function explode(x, y, rad, dmgE, hurtsPlayer) {
  burst(x, y, "#ffb04a", 30); shake = Math.max(shake, 10); SFX.boom();
  if (dmgE > 0) for (const e of enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) < rad + e.r) damageEnemy(e, dmgE, false, true);
  if (hurtsPlayer) for (const p of alivePL()) if (!(hurtsPlayer === "lava" && p.lavaImmune) && Math.hypot(p.x - x, p.y - y) < rad + p.r) withP(p, () => hurtPlayer(2, hurtsPlayer === "lava" ? "env" : "mob"));
  // crates in the blast break
  for (let ty = Math.floor((y - rad) / T); ty <= Math.floor((y + rad) / T); ty++) for (let tx = Math.floor((x - rad) / T); tx <= Math.floor((x + rad) / T); tx++) if (room.grid[ty]?.[tx] === 2) breakCrate(tx, ty);
}
function breakCrate(tx, ty) {
  room.grid[ty][tx] = 0; burst(tx * T + 20, ty * T + 20, "#a07a4a", 10); stAdd("crates");
  { const L = room.lore; if (L && L.where === "crate" && !L.placed && (!L.tgt || (L.tgt[0] === tx && L.tgt[1] === ty))) lorePlace(room, tx * T + 20, ty * T + 20); }
  const r = Math.random();
  if (r < 0.35) pickups.push({ kind: "coin", x: tx * T + 20, y: ty * T + 20, r: 7 });
  else if (r < 0.35 + 0.07 * DF().heal) pickups.push({ kind: "heartsmall", x: tx * T + 20, y: ty * T + 20, r: 9 });
  else if (r < 0.45) pickups.push({ kind: "weapon", id: R.weaponDeck.draw(R.rng, P.weapons) ?? "smg", x: tx * T + 20, y: ty * T + 20, r: 16 });
}
function burst(x, y, c, n) { if (NET.role === "host" && NET.fx.length < 60) NET.fx.push([Math.round(x), Math.round(y), c, n]); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 40 + Math.random() * 180; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4, c, s: 2 + Math.random() * 3 }); } }

// ---------------------------------------------------------------- enemy AI
function updateEnemy(e, dt) {
  if (e.spawn > 0) { e.spawn -= dt; return; }
  e.t += dt; e.flash -= dt;
  e.freezeCd = (e.freezeCd ?? 0) - dt; e.slowT = (e.slowT ?? 0) - dt; e.hasteT = (e.hasteT ?? 0) - dt; e.reflT = (e.reflT ?? 0) - dt;
  e.bz = e.berserk && e.hp < e.maxHp * 0.4 ? 1 : 0;
  { const ak = scale().atk ?? 1; if (ak > 1) { const ex = dt * (ak - 1); e.stT -= ex; if (e.shT !== undefined) e.shT -= ex; } }   // endless: attack timers run faster
  if (!e.boss && (e.bz || e.hasteT > 0)) { const extra = dt * (e.bz ? 0.7 : 0.4); e.stT -= extra; if (e.shT !== undefined) e.shT -= extra; }
  if (e.blink && e.spawn <= 0 && !e.frozenT) { e.blinkT -= dt; if (e.blinkT <= 0.4 && !e.blinkWarn) { e.blinkWarn = 1; burst(e.x, e.y, "#d8a8ff", 6); } if (e.blinkT <= 0) { e.blinkT = 3.5 + Math.random(); e.blinkWarn = 0; const a = Math.atan2(e.y - P.y, e.x - P.x) + Math.PI, x = P.x + Math.cos(a) * 70, y = P.y + Math.sin(a) * 70; if (!hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#d8a8ff", 12); e.x = x; e.y = y; burst(x, y, "#d8a8ff", 12); } } }
  if (e.d.support && e.spawn <= 0) supportTick(e, dt);
  if (!e.boss && floorKind(e.x, e.y) === "lava" && !e.d.color.startsWith("#ff")) e.burn = Math.max(e.burn, 1);   // non-fire monsters get burnt by lava too
  if (e.burn > 0) { e.burn -= dt; e.burnT -= dt; if (e.burnT <= 0) { e.burnT = 0.5; damageEnemy(e, 1.2 * Math.max(1, P.burn) * (P.burnMul ?? 1), false, false); parts.push({ x: e.x, y: e.y - e.r, vx: 0, vy: -40, life: 0.4, c: "#ff8a2a", s: 3 }); } if (e.dead) return; }
  if (e.regen) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);
  const toP = Math.atan2(P.y - e.y, P.x - e.x), dP = dist(e, P), mode = e.d.ghost ? "ghost" : "walk";
  if (e.frozenT > 0) { e.frozenT -= dt; return; }
  const sp = e.speed * dt * (e.slowT > 0 ? 0.5 : 1) * (e.bz ? 1.6 : 1) * (e.hasteT > 0 ? 1.4 : 1);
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
// 11-29 support monsters: priest heals + shields allies, horn speeds the whole room up, sentinel calls reinforcements while it can see you
function supportTick(e, dt) {
  e.supT = (e.supT ?? 2 + Math.random() * 2) - dt; if (e.supT > 0) return;
  const kind = e.d.support, near = enemies.filter((q) => q !== e && !q.dead && q.spawn <= 0);
  if (kind === "heal") { e.supT = 4; let n = 0; for (const q of near) if (dist(q, e) < 150) { q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.25); q.shield = Math.max(q.shield ?? 0, q.maxHp * 0.15); n++; lines.push({ x0: e.x, y0: e.y, x1: q.x, y1: q.y, life: 0.3, c: "#7affa8" }); } if (n) { burst(e.x, e.y, "#7affa8", 16); texts.push({ x: e.x, y: e.y - e.r - 12, t: "✚ 治療", c: "#7affa8", life: 0.8 }); } }
  else if (kind === "horn") { e.supT = 6.5; for (const q of near) q.hasteT = 4; e.hasteT = 4; burst(e.x, e.y, "#ffb84a", 24); shake = Math.max(shake, 4); texts.push({ x: e.x, y: e.y - e.r - 12, t: "♪ 戰鼓！全體加速", c: "#ffb84a", life: 1.2 }); beep(180, 0.3, "sawtooth", 0.05, 80); }
  else if (kind === "alarm") { e.supT = 8; if (!los(e, P) || enemies.length >= 13) { e.supT = 1; return; } const pool = DATA.floors[R.floor].pool; for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, x = e.x + Math.cos(a) * 50, y = e.y + Math.sin(a) * 50; if (!hits(x, y, 14, "walk")) addEnemy(pool[Math.floor(Math.random() * pool.length)], x, y, Math.random, { noElite: true }); } texts.push({ x: e.x, y: e.y - e.r - 12, t: "◉ 發現入侵者！增援來了", c: "#d8a8ff", life: 1.2 }); }
}
// 11-29 boss phases at 66% / 33%: brief invulnerability, shockwave, elite guards, faster patterns; phase 3 adds the "nuke" ultimate
function bossPhase(e) {
  const ph = e.hp <= e.maxHp * 0.33 ? 3 : e.hp <= e.maxHp * 0.66 ? 2 : 1;
  if (ph <= (e.phase ?? 1)) return;
  e.phase = ph; e.inv = 1.2; e.st = "move"; e.stT = 1.2; shake = 16;
  for (let i = 0; i < 24; i++) enemyShot(e, i / 24 * TAU, 150, 1, 8, e.d.color);
  const pool = DATA.floors[R.floor].pool;
  for (let i = 0; i < ph; i++) { const a = i / ph * TAU, x = e.x + Math.cos(a) * 90, y = e.y + Math.sin(a) * 90; if (!hits(x, y, 16, "walk")) { const g = addEnemy(pool[(i * 3) % pool.length], x, y, Math.random, { forceElite: true }); g.spawn = 0.6; } }
  if (ph === 3 && !e.patterns.includes("nuke")) e.patterns = [...e.patterns.flatMap((p) => [p]), "nuke"];
  banner(ph === 2 ? `⚠ ${e.name} 進入第二階段！` : `⚠⚠ ${e.name} 最終階段！小心全場轟炸`);
}
function updateBoss(e, dt, toP) {
  bossPhase(e); e.inv = (e.inv ?? 0) - dt;
  e.stT -= dt; e.ang += dt;
  const rage = (e.phase ?? 1) >= 3 ? 1.5 : (e.phase ?? 1) >= 2 ? 1.25 : 1;
  if (e.st === "move") { const a = toP + Math.sin(e.t) * 0.8; move(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, "walk"); if (e.stT <= 0) { e.st = e.patterns[e.pi++ % e.patterns.length]; e.stT = { ring: 1.2, spiral: 2.4, charge: 1.8, rain: 1.6, summon: 1, slam: 1.6, spore: 1.2, shards: 1.4, frostfield: 1.4, blink: 1.0, lavafloor: 1.6, nuke: 2.6 }[e.st]; e.k = 0; e.aimA = toP; } return; }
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
    // final phase ultimate: the whole room is bombarded except a few safe circles
    case "nuke": if (e.k === 0) { e.k = 1; const zones = []; for (let t = 0; t < 40 && zones.length < 3; t++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (room.grid[Math.floor(y / T)][Math.floor(x / T)] !== 1 && zones.every((z) => Math.hypot(z.x - x, z.y - y) > 160)) zones.push({ x, y }); } for (const z of zones) pickups.push({ kind: "safe", x: z.x, y: z.y, r: 46, t: 2.2 }); pickups.push({ kind: "nuke", x: VW / 2, y: VH / 2, r: 0, t: 2.2 }); banner("☢ 全場轟炸！快躲進綠色安全圈"); } break;
    case "summon": if (e.k === 0) { e.k = 1; const pool = { 1: ["slime", "slime", "sporecap"], 2: ["icebat", "icebat", "icemage"], 3: ["firewisp", "magmaslime", "firewisp"] }[R.floor] ?? DATA.floors[R.floor].pool; for (let i = 0; i < 2 + R.floor && enemies.filter((q) => !q.dead).length < 7; i++) addEnemy(pool[i % pool.length], e.x + Math.cos(i * 2) * 70, e.y + Math.sin(i * 2) * 70, Math.random, { noElite: true }); } break;
  }
  if (e.stT <= 0) { e.st = "move"; e.stT = 1.4 / rage; }
}
function bossDown() {
  room.cleared = true; stAdd("bosses"); if (room.lore?.where === "boss") lorePlace(room, VW / 2 - 110, VH / 2 + 110);
  const n = Math.round((3 + R.floor * 2) * R.mult * (R.endless ? 1 + 0.25 * R.loop : 1));
  R.crystals += n; texts.push({ x: VW / 2, y: VH / 2 - 40, t: `+${n} 💎`, c: "#7ae8ff", life: 2 });
  pickups.push({ kind: "chest", x: VW / 2 + 40, y: VH / 2, r: 22 });
  pickups.push({ kind: "portal", x: VW / 2, y: VH / 2 + 110, r: 26 });
  banner(`${DATA.bosses[R.floor].name} 被擊倒了！`);
  if (R.endless) {   // permanent growth for this run, stacks without limit
    for (const q of PL) { q.maxHp += 1; q.hp = Math.min(q.maxHp, q.hp + 2); q.dmgMul *= 1.12; q.rateMul *= 1.03; if (R.floor === 3) { q.maxShield += 1; q.shield = q.maxShield; } }
    let g = "生命上限 +1、傷害 +12%、射速 +3%";
    if (R.floor === 3) g += "、護盾 +1";
    R.growth = (R.growth ?? 0) + 1;
    setTimeout(() => banner(`∞ 成長：${g}`), 1400);
  }
  bullets = bullets.filter((b) => b.own === "p");
}

// ---------------------------------------------------------------- player actions
function doAct(a) { if (a === "use" && ME && !ME.down && state === "play") { const it = withP(ME, nearItem); if (it?.kind === "npc") { npcTalk(it); return; } } if (NET.role === "guest") { netSend({ t: "act", a }); return; } withP(ME, { roll, swap: swapWeapon, use: interact, skill: useSkill }[a]); }
function simOn() { return state === "play" || (NET.role === "host" && ["pause", "journal", "ach"].includes(state)); }   // co-op: the host's pause menu does not stop the game
function roll() { if (!simOn() || P.down || P.rollCdT > 0) return; let dx = P.mx, dy = P.my; if (!dx && !dy) { dx = Math.cos(P.aim); dy = Math.sin(P.aim); } const m = Math.hypot(dx, dy); P.rx = dx / m; P.ry = dy / m; P.rollT = P.char === "walker" && P.skillT > 0 ? 0.48 : 0.24; if (P.char === "walker" && P.skillT > 0) P.rollDmgT = P.rollT + 2; P.rollCdT = 0.9 * P.rollCd; if (P.rollBuff) P.buffT = 1.2; playFx(P.skin, "roll", P.x, P.y); beep(400, 0.08, "triangle", 0.04, -200); }
function swapWeapon() { if (!simOn() || P.down || P.weapons.length < 2) return; P.wi = (P.wi + 1) % P.weapons.length; P.fireT = 0.15; texts.push({ x: P.x, y: P.y - 24, t: weapon().name, c: weapon().color, life: 0.9 }); }
function nearItem() { let best = null, bd = 60; for (const it of pickups) { if (!["weapon", "relic", "heart", "chest", "portal", "reroll", "npc"].includes(it.kind)) continue; const d = dist(P, it); if (d < bd) { bd = d; best = it; } } return best; }
function interact() {
  if (!simOn() || P.down) return; const it = nearItem(); if (!it) return;
  if (it.kind === "npc") { if (P === ME) npcTalk(it); return; }
  if (it.kind === "reroll") { rerollShop(it); return; }
  if (it.price && P.coins < it.price) { texts.push({ x: it.x, y: it.y - 26, t: "金幣不足", c: "#ff6a6a", life: 0.8 }); beep(120, 0.1); return; }
  if (it.price) { P.coins -= it.price; stAdd("buys"); }
  if (it.kind === "weapon") {
    if (P.weapons.length < 2) { P.weapons.push(it.id); P.wi = P.weapons.length - 1; pickups.splice(pickups.indexOf(it), 1); }
    else {   // 11-29 swap: the old weapon always stays on the floor (bought ones used to be deleted)
      const old = P.weapons[P.wi]; P.weapons[P.wi] = it.id;
      if (it.price) { pickups.splice(pickups.indexOf(it), 1); pickups.push({ kind: "weapon", id: old, x: clamp(P.x, 40, VW - 40), y: clamp(P.y + 34, 40, VH - 40), r: 16 }); }
      else { it.id = old; it.price = 0; }
    }
    texts.push({ x: P.x, y: P.y - 24, t: "取得 " + weapon().name, c: weapon().color, life: 1.2 }); SFX.pick();
  } else if (it.kind === "relic") { giveRelic(it.id); pickups.splice(pickups.indexOf(it), 1); }
  else if (it.kind === "heart") { P.hp = Math.min(P.maxHp, P.hp + 2); pickups.splice(pickups.indexOf(it), 1); SFX.pick(); }
  else if (it.kind === "chest") { pickups.splice(pickups.indexOf(it), 1); stAdd("chests"); openChoice(); }
  else if (it.kind === "portal") { floorDone(); }
}
// ---------------------------------------------------------------- 11-29 characters: skill key (R / touch) and the druid's forest spirit
function ownedChar(k) { return DATA.chars[k] && (DATA.chars[k].price === 0 || meta.chars?.[k]) ? k : "rookie"; }
function useSkill() {
  if (!simOn() || P.down) return; const c = DATA.chars[P.char]; if (!c?.skill) return;
  if (P.skillCd > 0) { texts.push({ x: P.x, y: P.y - 28, t: `${c.skill} 冷卻中 ${P.skillCd.toFixed(1)}s`, c: "#aaa", life: 0.7 }); return; }
  P.skillCd = c.cd; P.skillT = c.dur;
  if (P.char === "druid") summonPet(P);
  burst(P.x, P.y, c.color, 20); playFx(P.skin, "skill", P.x, P.y); texts.push({ x: P.x, y: P.y - 30, t: `${c.icon} ${c.skill}！`, c: c.color, life: 1.2 }); beep(520, 0.2, "triangle", 0.06, 300);
}
function placePet(p) {
  const pt = p.pet; if (!pt) return;
  for (const [ox, oy] of [[-28, 10], [28, 10], [0, 30], [0, -30], [-28, -20], [28, -20], [-45, 0], [45, 0], [0, 0]]) {
    const x = p.x + ox, y = p.y + oy;
    if (!hits(x, y, pt.r, "walk")) { pt.x = x; pt.y = y; pt.stuckT = 0; return; }
  }
  pt.x = p.x; pt.y = p.y; pt.stuckT = 0;
}
function summonPet(p) {
  const hp = 8 + 2 * R.depth;
  if (p.pet) { p.pet.hp = p.pet.maxHp = hp; return; }   // re-cast while alive = full heal
  p.pet = { x: p.x - 26, y: p.y + 10, r: 11, hp, maxHp: hp, fireT: 0.5, inv: 0, t: 0 }; placePet(p);
}
function petTick(p, dt) {
  // 11-29 owner: in a fight the spirit hunts enemies on its own (keeps ~110 px away, circles, shoots);
  // with no enemy left (or outside combat) it comes back and follows the player.
  const pt = p.pet; pt.t += dt; pt.inv -= dt; pt.fireT -= dt;
  if (hits(pt.x, pt.y, pt.r, "walk")) { placePet(p); return; }   // ended up inside a wall / crate -> back next to the owner
  const ox = pt.x, oy = pt.y; let tried = false;
  const step0 = (tx, ty, speed) => {
    const d = Math.hypot(tx - pt.x, ty - pt.y); if (d < 4) return; tried = true;
    const sp = Math.min(d, speed * dt), ux = (tx - pt.x) / d, uy = (ty - pt.y) / d;
    if (move(pt, ux * sp, uy * sp, "walk")) {   // blocked: slide sideways around the obstacle
      pt.side = pt.side || (Math.random() < 0.5 ? 1 : -1);
      if (move(pt, -uy * sp * pt.side, ux * sp * pt.side, "walk")) pt.side = -pt.side;
    }
  };
  const step = (tx, ty, speed) => {
    step0(tx, ty, speed);
    // wanted to move but barely did for 0.8 s -> stuck on geometry: hop next to the owner
    if (tried && Math.hypot(pt.x - ox, pt.y - oy) < speed * dt * 0.15) { pt.stuckT = (pt.stuckT ?? 0) + dt; if (pt.stuckT > 0.8) placePet(p); } else pt.stuckT = 0;
  };
  let tgt = null, bd = 1e9;
  for (const e of enemies) { if (e.dead || e.spawn > 0) continue; const dd = dist(pt, e) * (los(pt, e) ? 1 : 1.6); if (dd < bd) { bd = dd; tgt = e; } }
  if (tgt) {
    if (pt.tgt !== tgt) { pt.tgt = tgt; pt.orbit = Math.atan2(pt.y - tgt.y, pt.x - tgt.x); pt.dir = Math.random() < 0.5 ? 1 : -1; }
    const d = dist(pt, tgt), see = los(pt, tgt);
    if (!see || d > 170) step(tgt.x, tgt.y, 240);                                   // close in / go around walls
    else {                                                                           // circle the target at fighting range
      pt.orbit += pt.dir * dt * 1.1; const want = 110 + tgt.r;
      step(tgt.x + Math.cos(pt.orbit) * want, tgt.y + Math.sin(pt.orbit) * want, 200);
    }
    if (pt.fireT <= 0 && see && d < 400) {
      pt.fireT = 0.55; const a = Math.atan2(tgt.y - pt.y, tgt.x - pt.x), sp = 330;
      bullets.push({ x: pt.x, y: pt.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, dmg: 5 * p.dmgMul * (1 + 0.15 * (R.depth - 1)), crit: false, own: "p", life: 1.3, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: "#9aff8a", hit: new Set(), pp: p });
    }
    return;
  }
  pt.tgt = null;
  // no enemies: follow the owner, a little behind
  const tx = p.x - Math.cos(p.aim) * 34, ty = p.y - Math.sin(p.aim) * 34, d = Math.hypot(tx - pt.x, ty - pt.y);
  if (d > 420) { pt.x = p.x; pt.y = p.y; } else step(tx, ty, d > 120 ? 300 : 220);
}function petHurt(p, n) {
  const pt = p.pet; if (!pt) return; pt.hp -= n; burst(pt.x, pt.y, "#9aff8a", 6);
  if (pt.hp <= 0) { burst(pt.x, pt.y, "#9aff8a", 24); texts.push({ x: pt.x, y: pt.y - 20, t: "森靈倒下了", c: "#9aff8a", life: 1.2 }); p.pet = null; }
}
function petHit(b) { for (const q of PL) { const pt = q.pet; if (pt && Math.hypot(pt.x - b.x, pt.y - b.y) < pt.r + b.r - 2) { petHurt(q, b.dmg); b.life = 0; return true; } } return false; }
function drawPet(pt) {
  const bob = Math.sin((pt.t ?? performance.now() / 1000) * 6) * 2;
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(pt.x, pt.y + 11, 10, 4, 0, 0, TAU); cx.fill();
  cx.fillStyle = "#3a8a4a"; cx.beginPath(); cx.arc(pt.x, pt.y + bob, pt.r, 0, TAU); cx.fill();
  cx.fillStyle = "#9aff8a"; cx.beginPath(); cx.ellipse(pt.x - 5, pt.y - 9 + bob, 4, 7, -0.5, 0, TAU); cx.ellipse(pt.x + 5, pt.y - 9 + bob, 4, 7, 0.5, 0, TAU); cx.fill();
  cx.fillStyle = "#eaffea"; cx.fillRect(pt.x - 5, pt.y - 2 + bob, 3, 3); cx.fillRect(pt.x + 2, pt.y - 2 + bob, 3, 3);
  cx.fillStyle = "#222"; cx.fillRect(pt.x - 12, pt.y - 22, 24, 3); cx.fillStyle = "#9aff8a"; cx.fillRect(pt.x - 12, pt.y - 22, 24 * Math.max(0, pt.hp / pt.maxHp), 3);
}
function renderChars() {
  const box = $("charRow"); if (!box) return; box.innerHTML = ""; meta.chars = meta.chars || {};
  const cur = ownedChar(meta.char);
  for (const [k, c] of Object.entries(DATA.chars)) {
    const own = c.price === 0 || meta.chars[k], b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "120px";
    b.style.borderColor = k === cur ? c.color : "#33385a"; if (k === cur) b.style.boxShadow = `0 0 10px ${c.color}`;
    b.innerHTML = `<b style="color:${c.color}">${c.icon} ${c.name}</b><span>${k === cur ? "✔ 使用中" : own ? "點一下選擇" : `💎${c.price} 購買`}</span>`;
    b.onclick = () => {
      if (ACC.on) { if (!ACC.ok) { ACC.msg = "⚠ 連不到進度伺服器，現在不能購買或切換。　"; renderLobby(); return; } if (!own && meta.crystals < c.price) { $("charInfo").textContent = `結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${meta.crystals}）`; return; } accDo("buy", { kind: "char", id: k }, !own); return; }
      if (!own) { if (meta.crystals < c.price) { $("charInfo").textContent = `結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${meta.crystals}）`; return; } meta.crystals -= c.price; meta.chars[k] = true; SFX.pick(); }
      meta.char = k; saveNow(); renderLobby();
    };
    box.appendChild(b);
  }
  $("charInfo").textContent = `${DATA.chars[cur].icon} ${DATA.chars[cur].name}：${DATA.chars[cur].desc}`;
}
function giveRelic(id, silent) { if (!id) return; for (const q of (!silent && PL.length > 1 ? PL : [P])) { q.relics.push(id); DATA.relics[id].apply(q); } /* 11-29 co-op: relics are shared by the whole team */ if (!silent) { stAdd("relics"); banner(`${DATA.relics[id].icon} ${DATA.relics[id].name}：${DATA.relics[id].desc}`); SFX.pick(); } }

// ---------------------------------------------------------------- 11-29 side story 〈螢火與骰子〉 (lore.js)
// Fragments turn up now and then during normal runs (at most 1 per floor, 2 per run / 3 in endless, planned when a floor is made)
// in a room that suits them: a cleared room's corner (fireflies), a crate, next to a treasure chest, under the shop counter, after a
// curse room, where a boss fell. Walking over one keeps it for good in meta.lore (server-side on the website), death or not; a
// missed one can come back in a later run. 小禾, his cat and one neighbour sit at the camp (start room of depth 1).
const LORE = window.ABYSS_LORE, ACH = window.ABYSS_ACH ?? [];
const LORE_PENDING = "abyss_lore_pending";
const loreHave = () => new Set((Array.isArray(meta.lore) ? meta.lore : []).filter((i) => Number.isInteger(i) && i >= 0 && i < (LORE?.N ?? 0)));
let loreToast = null, npcSay = null; const npcLast = {};
function lorePlanFloor() {
  if (!LORE || NET.role === "guest" || !R) return;
  R.lore = R.lore || { plan: [] };
  if (R.lore.plan.length >= (R.endless ? 3 : 2) || Math.random() > (R.endless ? 0.5 : 0.6)) return;
  const have = loreHave(), planned = new Set(R.lore.plan);
  const ok = LORE.FRAGS.filter((f) => !have.has(f.id) && !planned.has(f.id) && f.gate <= have.size && f.minDepth <= R.depth);
  if (!ok.length) return;
  const f = ok[Math.floor(Math.random() * Math.random() * ok.length)];   // earlier pieces are likelier, so the story mostly comes in order
  const rooms = [...floorMap.values()], pick = (a) => (a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const normals = rooms.filter((c) => c.type === "normal" && !c.curse);
  let where = f.where, c = null;
  if (where === "chest") c = pick(rooms.filter((q) => q.type === "treasure"));
  else if (where === "shop") c = pick(rooms.filter((q) => q.type === "shop"));
  else if (where === "curse") c = pick(rooms.filter((q) => q.curse));
  else if (where === "boss") c = pick(rooms.filter((q) => q.type === "boss"));
  else if (where === "crate") c = pick(normals.filter((q) => q.grid.some((row) => row.includes(2))));
  if (!c) { where = "firefly"; c = pick(normals); }
  if (!c) return;
  c.lore = { id: f.id, where, placed: false };
  R.lore.plan.push(f.id);
}
function loreFreeSpot(c) {   // a free tile in a corner, away from doors (never in the way of a fight)
  const out = [];
  for (let ty = 1; ty < RH - 1; ty++) for (let tx = 1; tx < RW - 1; tx++) {
    if (c.grid[ty][tx] !== 0 || isDoorTile(tx, ty)) continue;
    if (Math.min(tx, RW - 1 - tx) > 3 || RH - 1 - ty > 3) continue;   // bottom corners only: the HUD and the minimap cover the top ones
    const x = tx * T + T / 2, y = ty * T + T / 2;
    if (Object.values(DOOR).some((d) => Math.hypot(d.x - x, d.y - y) < T * 4)) continue;
    out.push([x, y]);
  }
  return out.length ? out[Math.floor(Math.random() * out.length)] : [T * 2.5, T * 2.5];
}
function freeAt(c, x, y) { const v = c.grid[Math.floor(y / T)]?.[Math.floor(x / T)]; return v === 0; }
function lorePlace(c, x, y) {
  if (!c?.lore || c.lore.placed) return;
  if (x === undefined || !freeAt(c, x, y)) [x, y] = loreFreeSpot(c);
  c.lore.placed = true; c.items.push({ kind: "lore", id: c.lore.id, x, y, r: 14 });
}
function loreRoomCleared(c) {   // called when a room is cleared (and when entering an already-cleared one)
  const L = c.lore; if (!L || L.placed) return;
  if (L.where === "firefly") lorePlace(c);
  else if (L.where === "curse" && c.cleared) lorePlace(c, VW / 2 + 56, VH / 2 - 30);
  else if (L.where === "crate" && !L.tgt) {   // fireflies gather over one of the crates left; no crate left -> it lies in a corner
    const cr = []; c.grid.forEach((row, ty) => row.forEach((v, tx) => { if (v === 2) cr.push([tx, ty]); }));
    if (cr.length) L.tgt = cr[Math.floor(Math.random() * cr.length)]; else lorePlace(c);
  }
}
function loreGain(id, bc) {
  const f = LORE?.FRAGS[id]; if (!f) return;
  if (bc && NET.role === "host") netBroadcast({ t: "lore", id });
  const have = loreHave(), fresh = !have.has(id);
  if (fresh) {
    have.add(id); meta.lore = [...have].sort((a, b) => a - b);
    if (ACC.on) loreSync(id); else saveNow();
  }
  loreToast = { t: `📜 ${fresh ? "撿到" : "又看到了"}〈${f.t}〉`, sub: fresh ? `收進「冒險者手記」（${meta.lore.length} / ${LORE.N}）　大廳或暫停選單可以閱讀` : "這張已經在冒險者手記裡了", until: performance.now() + 5200 };
  SFX.pick();
  if (fresh && meta.lore.length === LORE.N) setTimeout(() => banner("🏮 冒險者手記的最後一頁，多了一張〈一張很鹹的紙〉"), 2200);
  achCheck();
}
function lorePendingGet() { try { const a = JSON.parse(localStorage.getItem(LORE_PENDING) || "[]"); return Array.isArray(a) ? a.filter((i) => Number.isInteger(i)) : []; } catch { return []; } }
function lorePendingSet(a) { try { if (a.length) localStorage.setItem(LORE_PENDING, JSON.stringify([...new Set(a)])); else localStorage.removeItem(LORE_PENDING); } catch { } }
function loreSync(id) {   // website: the server keeps it (checks the run is open); if it fails, try again next visit
  if (!ACC.ok) { lorePendingSet([...lorePendingGet(), id]); return; }
  api("lore", { id, run: R?.sid }).then(() => lorePendingSet(lorePendingGet().filter((i) => i !== id))).catch(() => lorePendingSet([...lorePendingGet(), id]));
}
function loreFlush() { for (const id of lorePendingGet()) loreSync(id); }
// camp at the abyss mouth: 小禾 with his firefly lamp and 麻糬, plus one neighbour per run
function campSetup(c) {
  const spot = (x, y) => (freeAt(c, x, y) ? [x, y] : loreFreeSpot(c));
  const [xx, xy] = spot(T * 3.5, T * 5.5), [gx, gy] = spot(VW - T * 3.5, T * 5.5);   // below the HUD and the minimap
  c.items.push({ kind: "npc", id: "xh", x: xx, y: xy, r: 16 }, { kind: "npc", id: "cat", x: xx + 46, y: xy + 22, r: 12 },
    { kind: "npc", id: "g" + (R.seed % LORE.GOSSIP.length), x: gx, y: gy, r: 16 });
}
function npcLines(id) {
  const n = loreHave().size;
  if (id === "xh") { let tier = LORE.XIAOHE[0]; for (const t of LORE.XIAOHE) if (n >= t.min) tier = t; return { who: "鎖匠學徒 小禾", lines: tier.lines }; }
  if (id === "cat") return { who: "麻糬", lines: ["麻糬瞇起眼睛，沒有理你。", "麻糬把頭轉開，看著那盞螢火蟲燈。", "麻糬打了個呵欠。", ...(n >= LORE.N ? ["麻糬讓你摸了一下。小禾看起來有點驚訝。"] : [])] };
  const g = LORE.GOSSIP[+String(id).slice(1)]; return g ? { who: g.who, lines: g.lines } : null;
}
function npcTalk(it) {
  const L = npcLines(it.id); if (!L) return;
  let i; do { i = Math.floor(Math.random() * L.lines.length); } while (L.lines.length > 1 && i === npcLast[it.id]);
  npcLast[it.id] = i; npcSay = { x: it.x, y: it.y, who: L.who, t: L.lines[i], until: performance.now() + 5500 };
  if (R) { R.st = R.st || {}; if (it.id === "xh") R.st.talkXh = (R.st.talkXh || 0) + 1; else if (it.id[0] === "g") R.st.gmask = (R.st.gmask || 0) | (1 << +it.id.slice(1)); }
  beep(520, 0.05, "triangle", 0.03); achCheck();
}
// ---------------------------------------------------------------- 11-29 achievements (achieve.js): one ruby each
const ACH_SEEN = "abyss_ach_seen";
const ST_KEYS = ["time", "kills", "elites", "bosses", "dmg", "chests", "crates", "coins", "relics", "buys", "curse", "talkXh", "winsHard", "winsHell"];
function stAdd(k, n = 1) { if (!R || NET.role === "guest" && !["talkXh", "gmask"].includes(k)) return; R.st = R.st || {}; R.st[k] = (R.st[k] || 0) + n; }
function statsNow(withRun = true) {   // kept totals (+ the run going on) and the derived numbers
  const s = { ...(meta.stats || {}) };
  if (withRun && R?.st) for (const [k, v] of Object.entries(R.st)) s[k] = k === "gmask" ? (s.gmask || 0) | v : (s[k] || 0) + v;
  if (withRun && R && !R.st?.time) s.time = (s.time || 0) + (R.t || 0);
  let gm = s.gmask || 0, g = 0; while (gm) { g += gm & 1; gm >>>= 1; }
  return { ...s, runs: meta.runs || 0, wins: meta.wins || 0, best: meta.best || 0, bestEndless: meta.bestEndless || 0, lore: loreHave().size,
    chars: Object.keys(DATA.chars).filter((k) => DATA.chars[k].price && meta.chars?.[k]).length, upTotal: Object.values(meta.up || {}).reduce((a, b) => a + (+b || 0), 0), gossip: g };
}
function achDone(s = statsNow()) { return ACH.filter((a) => (s[a.stat] || 0) >= a.n); }
let achT = 2, achQueue = [];
function achCheck() {
  const done = achDone(); let seen; try { seen = new Set(JSON.parse(localStorage.getItem(ACH_SEEN) || "[]")); } catch { seen = new Set(); }
  const fresh = done.filter((a) => !seen.has(a.id));
  if (!fresh.length) return;
  for (const a of fresh) { seen.add(a.id); achQueue.push(a); }
  try { localStorage.setItem(ACH_SEEN, JSON.stringify([...seen])); } catch { }
}
function runStats() {   // what this run adds to meta.stats (time is the run clock)
  const st = { ...(R?.st || {}) }; st.time = Math.round(R?.t || 0);
  if (R && !R.endless && R.win) { if (R.diff === "hard") st.winsHard = 1; if (R.diff === "hell") st.winsHell = 1; }
  return st;
}
function statsMerge(st) { meta.stats = meta.stats || {}; for (const [k, v] of Object.entries(st)) { if (!(+v > 0)) continue; meta.stats[k] = k === "gmask" ? (meta.stats.gmask || 0) | v : (meta.stats[k] || 0) + +v; } }

// ---------------------------------------------------------------- 11-29 outfits (skins.js): look + skill effects only, bought with crystals / rubies
const SKINS = window.ABYSS_SKINS ?? { explorer: { name: "深淵探索者", cost: 0, cur: "c", icon: "🔵", desc: "", fx: { c: ["#4a8aff", "#7ad0ff", "#e8eeff"], shape: "sq" } } };
const ownedSkin = (k) => (SKINS[k] && (SKINS[k].cost === 0 || meta.skins?.[k]) ? k : "explorer");
const rubies = () => Math.max(0, achDone().length - (meta.rubySpent || 0));
// effects: "skill" = big burst when the character skill is used, "roll" = small trail, "clear" = flourish when a room is cleared.
// The host also queues them in NET.kfx so every guest draws the same effect (co-op players see each other's outfits).
function fxPart(o) { o.l0 = o.life; if (parts.length < 700) parts.push(o); }
function playFx(skin, kind, x, y) {
  const S = SKINS[skin]; if (!S) return; const f = S.fx, C = f.c, pick = (i) => C[i % C.length], sh = f.shape === "sq" ? null : f.shape;
  if (NET.role === "host" && NET.kfx.length < 30) NET.kfx.push([skin, kind, Math.round(x), Math.round(y)]);
  if (kind === "roll") { for (let i = 0; i < (skin === "prism" ? 4 : 2); i++) fxPart({ x: x + (Math.random() - 0.5) * 10, y: y + 6 + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: skin === "ninja" ? 0.7 : 0.45, c: pick(i + (Math.random() * 9 | 0)), s: skin === "ninja" ? 9 : 4, sh: skin === "ninja" ? "smoke" : sh }); return; }
  if (kind === "clear") { for (let i = 0; i < 10; i++) fxPart({ x: x + (Math.random() - 0.5) * 26, y: y + 8, vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 60, life: 0.9, c: pick(i), s: 4, sh }); return; }
  // skill: a ring of the outfit's shapes flying out, plus an inner sparkle; a few outfits get their own extra
  const N = skin === "abyss" || skin === "prism" ? 30 : 22;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, sp = 150 + Math.random() * 60; fxPart({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.8, c: pick(i), s: 5 + Math.random() * 2, sh, rot: a }); }
  for (let i = 0; i < 10; i++) fxPart({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.6, c: pick(i + 1), s: 3, sh });
  if (skin === "lantern") for (let i = 0; i < 18; i++) fxPart({ x: x + (Math.random() - 0.5) * 50, y: y + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, life: 2.2, c: pick(i), s: 3, sh: "firefly" });
  if (skin === "prism") for (let r = 0; r < 5; r++) fxPart({ x, y, vx: 0, vy: 0, life: 0.6 + r * 0.08, c: pick(r), s: 10 + r * 8, sh: "ring", grow: 160 + r * 30 });
  if (skin === "abyss") { fxPart({ x, y, vx: 0, vy: 0, life: 0.9, c: "#9a4ae0", s: 20, sh: "ring", grow: 120 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; fxPart({ x: x + Math.cos(a) * 40, y: y + Math.sin(a) * 40, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 60, life: 1, c: "#ffd25a", s: 6, sh: "rune" }); } }
  if (skin === "frost") fxPart({ x, y, vx: 0, vy: 0, life: 0.5, c: "#bfefff", s: 12, sh: "ring", grow: 200 });
  if (skin === "ember") fxPart({ x, y, vx: 0, vy: 0, life: 0.5, c: "#ff8a3a", s: 12, sh: "ring", grow: 220 });
  if (skin === "ninja") for (let i = 0; i < 8; i++) fxPart({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 40, vy: -10, life: 1.1, c: i % 3 ? "#3a3848" : "#5a5470", s: 14 + Math.random() * 8, sh: "smoke" });
}
function drawPart(p) {   // shaped particles (alpha / colour already set)
  const x = p.x, y = p.y, s = p.s;
  switch (p.sh) {
    case "ring": { const r = s + (p.grow ?? 100) * (1 - p.life / (p.l0 || 1)); cx.strokeStyle = p.c; cx.lineWidth = 3; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.stroke(); break; }
    case "star": cx.fillRect(x - s / 2, y - 1, s, 2); cx.fillRect(x - 1, y - s / 2, 2, s); cx.fillRect(x - 1.5, y - 1.5, 3, 3); break;
    case "leaf": cx.save(); cx.translate(x, y); cx.rotate((p.rot ?? 0) + p.life * 6); cx.fillRect(-s / 2, -1.5, s, 3); cx.fillRect(-1, -s / 3, 2, s / 1.5); cx.restore(); break;
    case "shard": cx.save(); cx.translate(x, y); cx.rotate(p.rot ?? 0); cx.beginPath(); cx.moveTo(s, 0); cx.lineTo(-s / 2, -2); cx.lineTo(-s / 2, 2); cx.closePath(); cx.fill(); cx.restore(); break;
    case "flame": cx.fillRect(x - s / 2, y - s / 2, s, s); cx.fillStyle = "#fff0a0"; cx.fillRect(x - 1, y - 1, 2, 2); break;
    case "smoke": cx.globalAlpha *= 0.55; cx.beginPath(); cx.arc(x, y, s * (1.4 - p.life * 0.4), 0, TAU); cx.fill(); break;
    case "spark": cx.strokeStyle = p.c; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - (p.vx ?? 0) * 0.05, y - (p.vy ?? 0) * 0.05 + 3); cx.stroke(); break;
    case "firefly": { cx.globalAlpha *= 0.5 + 0.5 * Math.sin(performance.now() / 120 + x); const g = cx.createRadialGradient(x, y, 0, x, y, 7); g.addColorStop(0, p.c); g.addColorStop(1, "rgba(200,255,140,0)"); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 7, 0, TAU); cx.fill(); cx.fillStyle = "#ffffe8"; cx.fillRect(x - 1, y - 1, 2, 2); break; }
    case "rainbow": cx.fillRect(x - s / 2, y - s / 2, s, s); break;
    case "rune": cx.strokeStyle = p.c; cx.lineWidth = 1.5; cx.strokeRect(x - s / 2, y - s / 2, s, s); cx.beginPath(); cx.moveTo(x - s / 2, y); cx.lineTo(x + s / 2, y); cx.stroke(); break;
    default: cx.fillRect(x - s / 2, y - s / 2, s, s);
  }
}
function renderSkins() {
  const box = $("skinList"); if (!box) return; box.innerHTML = ""; meta.skins = meta.skins || {};
  const cur = ownedSkin(meta.skin);
  $("skinInfo").textContent = `💎 結晶 ${meta.crystals}　🔴 紅寶石 ${rubies()}（達成成就獲得）　造型只改外觀和技能特效，不影響數值；連線時隊友也看得到。`;
  for (const [k, S] of Object.entries(SKINS)) {
    const own = S.cost === 0 || meta.skins[k], b = document.createElement("button"); b.className = "skin" + (k === cur ? " on" : "") + (S.cur === "r" ? " rare" : "");
    const img = ART.ok.claude ? `<img src="${ART_SETS.claude.base}player/${k === "explorer" ? "player_idle" : `skin_${k}_idle`}.png" alt="" style="object-position:0 0">` : `<div class="sw" style="background:${S.fx.c[0]}"></div>`;
    const price = S.cur === "r" ? `🔴${S.cost}` : `💎${S.cost}`;
    b.innerHTML = `<div class="pv">${img}</div><b>${S.icon} ${S.name}</b><span>${k === cur ? "✔ 穿著中" : own ? "點一下換上" : `${price} 購買`}</span><small>${S.desc}</small>`;
    b.onclick = () => {
      if (own) { meta.skin = k; saveNow(); if (ACC.on && ACC.ok) api("set", { skin: k }).catch(() => { }); renderSkins(); SFX.pick(); return; }
      const have = S.cur === "r" ? rubies() : meta.crystals;
      if (have < S.cost) { $("skinInfo").textContent = `${S.cur === "r" ? "紅寶石" : "結晶"}不足：${S.name} 要 ${price}（你有 ${have}）`; return; }
      if (ACC.on) { if (!ACC.ok) { $("skinInfo").textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } api("buy", { kind: "skin", id: k }).then(() => { meta.skin = k; api("set", { skin: k }).catch(() => { }); SFX.pick(); }).catch((e) => { $("skinInfo").textContent = "⚠ " + e.message; }).finally(() => renderSkins()); return; }
      if (S.cur === "r") meta.rubySpent = (meta.rubySpent || 0) + S.cost; else meta.crystals -= S.cost;
      meta.skins[k] = true; meta.skin = k; saveNow(); SFX.pick(); renderSkins();
    };
    box.appendChild(b);
  }
}
onClick("bSkins", () => { panelFrom = "lobby"; renderSkins(); setState("skins"); }); onClick("bSkinBack", () => { renderLobby(); setState("lobby"); });

// ---------------------------------------------------------------- panels (choice / extraction / death / lobby)
function setState(s) {
  state = s;
  if (NET.role === "host") {   // what guests see while the host's game is stopped for a decision
    NET.wait = s === "choice" ? `等待 ${ME?.name ?? "P1"} 選遺物…` : s === "extract" ? "等待房主決定：撤離，還是繼續深入…" : s === "netwait" && NET.pick ? `等待 ${NET.pick.p.name} 選遺物…` : "";
    NET.waitFor = s === "netwait" && NET.pick ? NET.pick.p.id : ME?.id ?? "";
  } if (s !== "play") { keys.clear(); mouse.down = false; } for (const id of ["lobby", "choice", "extract", "over", "pause", "mp", "netwait", "journal", "ach", "skins"]) if ($(id)) $(id).style.display = "none"; $("hud-touch").style.display = s === "play" && isTouch ? "block" : "none"; $("hint").style.display = s === "play" ? "" : "none"; if (s !== "play" && $(s)) $(s).style.display = "flex"; }
function openChoice() {
  const r = R.rng, ids = []; for (let i = 0; i < 3; i++) { const k = R.relicDeck.draw(r, [...(R.endless ? ids : [...P.relics, ...ids]), ...relicBan()]); if (k) ids.push(k); }
  const sr = stageRelic(); if (sr && !hasRelic(sr) && Math.random() < 0.6) ids[0] = sr;
  if (NET.role === "host" && P !== ME && P.link) {   // a guest opened the chest: they choose, everyone waits
    NET.pick = { p: P, ids }; P.link.send({ t: "choice", ids }); $("netwaitTxt").textContent = `等待 ${P.name} 選遺物…`; setState("netwait"); return;
  }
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
function teamRelics() { return PL.length > 1 ? PL.map((p) => `${p.name}：${p.relics.map((k) => DATA.relics[k].icon + DATA.relics[k].name).join("、") || "無"}`).join("<br>") : P.relics.map((k) => DATA.relics[k].icon + DATA.relics[k].name).join("、") || "無"; }
function endRun(win, extracted) {
  if (!NET.role) clearRunSave();
  const got = Math.floor(R.crystals * (win || extracted ? 1 : 0.3));
  R.win = !!win; const st = runStats(); R.statsDone = true;   // 11-29 achievements
  if (!ACC.on) { statsMerge(st); meta.crystals += got; if (R.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, R.depth); else meta.best = Math.max(meta.best, R.floor); if (win) meta.wins++; saveNow(); }
  $("overTitle").textContent = win ? "🏆 通關！" : extracted ? (R.endless ? `⇧ 結束無盡模式（第 ${R.depth} 層）` : "⇧ 成功撤離") : R.endless ? `☠ 無盡模式止步第 ${R.depth} 層` : "☠ 倒下了";
  $("overBody").innerHTML = `${R.endless ? "∞ 無盡模式　" : ""}到達第 ${R.depth} 層${R.endless ? `（最佳 ${meta.bestEndless ?? R.depth} 層）` : ""}　擊殺 ${R.kills}　時間 ${Math.floor(R.t / 60)}:${String(Math.floor(R.t % 60)).padStart(2, "0")}<br>帶回結晶 <b>${got}</b>${!win && !extracted ? "（死亡只留下 30%）" : ""}<br>遺物：${teamRelics()}${R.mods.length ? "<br>修飾：" + R.mods.join("、") : ""}<br><small>種子 ${R.seed}</small>`;
  setState("over");
  if (NET.role === "host" && NET.guests.length) netBroadcast({ t: "over", st, got, win: !!win, endless: !!R.endless, depth: R.depth, floor: R.floor, title: $("overTitle").textContent, body: $("overBody").innerHTML.replace(/<br>遺物：[\s\S]*?(?=<br>修飾|<br><small>)/, "") });
  if (ACC.on) { $("overBody").insertAdjacentHTML("beforeend", `<br><small id="overSrv">☁ 結算中…</small>`); accRunEnd({ got, depth: R.depth, floor: R.floor, win: !!win, endless: !!R.endless, st }); }
  achCheck();
}
function togglePause() { if (state === "play") { setState("pause"); if ($("bSaveQuit")) $("bSaveQuit").style.display = NET.role ? "none" : "block"; $("bEndOff").style.display = R?.endless && NET.role !== "guest" ? "block" : "none"; $("bQuit").textContent = NET.role === "guest" ? "離開房間（這局的結晶拿不到）" : NET.role === "host" && PL.length > 1 ? "放棄這一局（全隊結束，結晶只留 30%）" : "放棄這一局（結晶只留 30%）"; } else if (state === "pause") setState("play"); }
function renderDiff() {
  const box = $("diffRow"); if (!box) return; box.innerHTML = "";
  for (const [k, v] of Object.entries(DATA.difficulty)) { const b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "110px"; const on = (meta.diff ?? "normal") === k; b.style.borderColor = on ? v.color : "#33385a"; b.style.color = on ? v.color : ""; b.innerHTML = `<b>${v.name}</b><span>結晶 ×${v.crystals}</span>`; b.onclick = () => { meta.diff = k; saveNow(); renderDiff(); if (ACC.on && ACC.ok) api("set", { diff: k }).catch(() => { }); }; box.appendChild(b); }
  const v = DATA.difficulty[meta.diff ?? "normal"]; $("diffInfo").textContent = `怪物血量 ×${v.hp}、傷害 ×${v.dmg}、子彈速度 ×${v.bullet}、補血掉落 ×${v.heal}、詛咒房每層 ${v.curse} 間`;
}
function renderLobby() {
  renderDiff(); renderChars();
  { const s = loadRunSave(), b = $("bContinue"); if (b) { b.style.display = s ? "" : "none"; if (s) b.textContent = `▶ 繼續上一局（${s.R.endless ? "∞ 無盡 " : ""}第 ${s.R.depth} 層・${DATA.difficulty[s.R.diff]?.name ?? "普通"}・遺物 ${s.P.relics?.length ?? 0} 個）`; } }
  { const a = $("acctInfo"); if (a) { a.style.display = ACC.on ? "" : "none"; a.innerHTML = ""; if (ACC.on) { a.append(ACC.ok ? `☁ 進度存在伺服器　帳號碼 ${acctFmt(ACC.acct)}（換裝置時輸入，別給別人看）　` : ACC.err || "☁ 連線到進度伺服器中…　"); const b = document.createElement("button"); b.textContent = "換裝置／輸入帳號碼"; b.style.cssText = "font-size:12px;padding:2px 8px;margin-left:4px"; b.onclick = accSwitch; a.append(b); } } }
  if ($("bJournal")) $("bJournal").textContent = `📖 冒險者手記（${loreHave().size} / ${LORE?.N ?? 12}）`;
  if ($("bAch")) $("bAch").textContent = `🏆 成就（${achDone().length} / ${ACH.length}）　🔴 紅寶石 ${achDone().length}`;
  $("lobbyStats").textContent = (ACC.msg || "") + saveWarn + `結晶 ${meta.crystals}　最深 ${meta.best} 層　通關 ${meta.wins}／${meta.runs} 局　∞ 無盡最深 ${meta.bestEndless ?? 0} 層`; ACC.msg = "";
  const box = $("metaShop"); box.innerHTML = "";
  for (const u of DATA.meta) {
    const l = lv(u.id), maxed = l >= u.max, cost = u.cost[l], b = document.createElement("button");
    b.className = "meta" + (maxed ? " maxed" : ""); b.innerHTML = `<b>${u.name}</b><span>${maxed ? "已滿" : `Lv ${l}/${u.max}　💎${cost}`}</span>`;
    b.onclick = () => { if (maxed || meta.crystals < cost) return; if (ACC.on) { if (!ACC.ok) { ACC.msg = "⚠ 連不到進度伺服器，現在不能購買。　"; renderLobby(); return; } accDo("buy", { kind: "up", id: u.id }, true); return; } meta.crystals -= cost; meta.up[u.id] = l + 1; saveNow(); renderLobby(); SFX.pick(); };
    box.appendChild(b);
  }
}
// ---------------------------------------------------------------- 11-29 冒險者手記 / 成就 panels
let panelFrom = "lobby";
function openPanel(id) { panelFrom = state === "pause" ? "pause" : "lobby"; if (id === "journal") renderJournal(); else renderAch(); setState(id); }
function panelBack() { if (panelFrom === "pause" && R) setState("pause"); else { renderLobby(); setState("lobby"); } }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function renderJournal(readId) {
  const have = loreHave(), box = $("jList"), rd = $("jRead"); if (!box || !LORE) return;
  $("jInfo").textContent = have.size ? `〈螢火與骰子〉已找到 ${have.size} / ${LORE.N}　點一張重新閱讀` : "冒險途中，偶爾會撿到一些不屬於你的紙條。撿到的會留在這裡，死掉也不會弄丟。";
  box.innerHTML = "";
  LORE.CHAPTERS.forEach((chName, ch) => {
    const list = ch < 4 ? LORE.FRAGS.filter((f) => f.ch === ch) : [LORE.ENDING];
    const h = document.createElement("div"); h.className = "jch"; h.textContent = chName; box.appendChild(h);
    for (const f of list) {
      const got = ch < 4 ? have.has(f.id) : have.size >= LORE.N, b = document.createElement("button");
      b.className = "jcard" + (got ? " got" : "") + (readId === f.id ? " on" : "");
      b.innerHTML = got ? `${ART.ok.claude ? `<img class="jic" src="${ART_SETS.claude.base}story/frag_${f.id}.png" alt="">` : ""}<b>${esc(f.t)}</b>` : `<b>？？？</b><span>${ch === 4 ? `集齊 ${LORE.N} 張後解鎖` : f.gate > have.size ? "還不是時候" : esc(LORE.HINT[f.where] ?? "")}</span>`;
      if (got) b.onclick = () => renderJournal(f.id);
      box.appendChild(b);
    }
  });
  const f = readId === LORE.ENDING.id ? LORE.ENDING : LORE.FRAGS[readId];
  if (f && (readId === LORE.ENDING.id ? have.size >= LORE.N : have.has(f.id))) {
    rd.style.display = ""; rd.innerHTML = `<b>${esc(f.t)}</b><small>${esc(LORE.CHAPTERS[f.ch])}・${esc(f.place)}</small><p>${esc(f.b)}</p>`;
    rd.scrollIntoView?.({ block: "nearest" });
  } else rd.style.display = "none";
}
function renderAch() {
  const s = statsNow(), box = $("achList"); if (!box) return;
  const done = achDone(s); $("achInfo").textContent = `已達成 ${done.length} / ${ACH.length}　🔴 紅寶石 ${done.length} 顆（每個成就 1 顆，用途之後公布）`;
  box.innerHTML = ""; let g = "";
  const fmt = (v) => (v >= 1e8 ? (v / 1e8).toFixed(1) + " 億" : v >= 1e4 ? (v / 1e4).toFixed(1) + " 萬" : v >= 1000 ? Math.floor(v).toLocaleString() : String(Math.floor(v))).replace(".0 ", " ");
  for (const a of ACH) {
    if (a.g !== g) { g = a.g; const h = document.createElement("div"); h.className = "jch"; h.textContent = g; box.appendChild(h); }
    const v = Math.min(s[a.stat] || 0, a.n), ok = v >= a.n, d = document.createElement("div");
    const val = a.stat === "time" ? `${Math.floor(v / 60)} / ${a.n / 60} 分鐘` : `${fmt(v)} / ${fmt(a.n)}`;
    d.className = "ach" + (ok ? " got" : "");
    d.innerHTML = `<div class="ic">${a.icon}</div><div><b>${esc(a.name)}${ok ? "　🔴" : ""}</b><span>${esc(a.desc)}</span><i style="--p:${Math.round(v / a.n * 100)}%"></i><small>${ok ? "已達成" : val}</small></div>`;
    box.appendChild(d);
  }
}
onClick("bJournal", () => openPanel("journal")); onClick("bJournal2", () => openPanel("journal"));
onClick("bAch", () => openPanel("ach")); onClick("bAch2", () => openPanel("ach"));
onClick("bJBack", panelBack); onClick("bAchBack", panelBack);
// toasts (story fragment / achievement): bottom of the screen, never over the boss bar or the buttons
let toastUntil = 0;
function toastTick(dt) {
  achT -= dt; if (achT <= 0) { achT = 2; if (R && state === "play") achCheck(); }
  const el = $("toast"); if (!el) return; const now = performance.now();
  if (now < toastUntil) return;
  if (loreToast && now < loreToast.until) { el.innerHTML = `<b>${esc(loreToast.t)}</b><span>${esc(loreToast.sub)}</span>`; el.style.display = "block"; toastUntil = loreToast.until; loreToast = null; return; }
  const a = achQueue.shift();
  if (a) { el.innerHTML = `<b>🏆 成就達成：${esc(a.name)}</b><span>${esc(a.desc)}　+1 🔴 紅寶石</span>`; el.style.display = "block"; toastUntil = now + 3800; SFX.pick(); return; }
  el.style.display = "none";
}const confirmNew = () => !loadRunSave() || confirm("開新的一局會蓋掉「繼續上一局」的存檔，確定嗎？");
$("bStart").onclick = () => { if (confirmNew()) startRun(false); };
if ($("bContinue")) $("bContinue").onclick = () => { if (!resumeRun()) { renderLobby(); } };
if ($("bSaveQuit")) $("bSaveQuit").onclick = () => { const ok = saveRun(); R = null; PL = []; ME = null; P = null; renderLobby(); setState("lobby"); $("lobbyStats").textContent = (ok ? "💾 已存檔，" : "💾 戰鬥中，保留上一個清完房間的存檔，") + "按「繼續上一局」就能回來。　" + $("lobbyStats").textContent; };
$("bEndless").onclick = () => { if (confirmNew()) startRun(true); };
$("bAgain").onclick = () => { renderLobby(); if (NET.role && NET.alive) { setState("mp"); mpRender(); mpMsg(NET.role === "host" ? "同一個房間，按開始再來一局（房間代碼不變）。" : "等房主開下一局…"); } else { mpReset(); setState("lobby"); } };
function onClick(id, f) { if ($(id)) $(id).onclick = f; }
onClick("bMp", () => { setState("mp"); mpRender(); mpMsg("建立房間把代碼給朋友，或輸入朋友的代碼加入。電腦和手機都可以一起玩。"); });
onClick("bMpHost", () => mpHost());
onClick("bMpJoin", () => mpJoin());
if ($("mpCode")) { $("mpCode").addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") mpJoin(); }); $("mpCode").addEventListener("input", () => { $("mpCode").value = $("mpCode").value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); }); }
onClick("bMpStart", () => mpStartRun(false));
onClick("bMpEndless", () => mpStartRun(true));
onClick("bMpLeave", () => { if (NET.role) { mpReset(); mpRender(); mpMsg("已離開房間。"); } else { renderLobby(); setState("lobby"); } });
onClick("bWaitLeave", () => { if (NET.role === "guest") { mpReset(); R = null; renderLobby(); setState("lobby"); } });
$("bResume").onclick = () => setState("play");
$("bQuit").onclick = () => { if (NET.role === "guest") { mpReset(); R = null; PL = []; ME = null; renderLobby(); setState("lobby"); return; } endRun(false, false); };
$("bEndOff").onclick = () => { if (R?.endless) endRun(false, true); };   // 11-29 owner: leave endless mode any time, crystals kept
$("bMute").onclick = () => { muted = !muted; $("bMute").textContent = muted ? "🔇 音效關" : "🔊 音效開"; };
addEventListener("blur", () => { if (state === "play") togglePause(); });
function artModes() { return [...Object.keys(ART_SETS).filter((k) => ART.ok[k]), "classic"]; }
function artLabel() { const ms = artModes(), cur = ART.ok[ART.mode] ? ART_SETS[ART.mode].label : "原版"; const t = ms.length > 1 ? `🎨 畫風：${cur}（點一下切換）` : "🎨 畫風：原版"; for (const id of ["bArt", "bArt2"]) if ($(id)) $(id).textContent = t; }
function toggleArt() { const ms = artModes(); ART.mode = ms[(ms.indexOf(ART.mode) + 1) % ms.length]; try { localStorage.setItem("abyss_art", ART.mode); } catch { } artLabel(); }
for (const id of ["bArt", "bArt2"]) if ($(id)) $(id).onclick = toggleArt; artLabel();

// ---------------------------------------------------------------- 11-29 co-op: room code + P2P (net.js / PeerJS)
// The host's browser runs the whole game; guests only send input (move / aim / fire / actions) and draw the snapshots the host
// sends 15 times a second. Up to 4 players. Everyone keeps their own permanent upgrades and gets the crystals of the run.
const NET = { kfx: [], role: null, link: null, guests: [], code: "", myName: "", myId: "", closer: null, sendT: 0, inT: 0, eid: 1, fx: [], sfx: [], wait: "", waitFor: "", pick: null, gridSig: "", snapN: 0, alive: false };
for (const k of Object.keys(SFX)) { const f = SFX[k]; SFX[k] = (...a) => { if (NET.role === "host" && NET.sfx.length < 24 && !NET.sfx.includes(k)) NET.sfx.push(k); return f(...a); }; }
function netSend(o) { NET.link?.send(o); }
function netBroadcast(o) { for (const g of NET.guests) g.link.send(o); }
function mpMsg(t) { $("mpInfo").textContent = t; }
function mpReset() { try { NET.closer?.close(); } catch { } Object.assign(NET, { role: null, link: null, guests: [], code: "", closer: null, pick: null, wait: "", waitFor: "", alive: false }); }
function mpRender() {
  const host = NET.role === "host", guest = NET.role === "guest";
  $("mpStart").style.display = host ? "flex" : "none"; $("mpJoinBox").style.display = NET.role ? "none" : "flex"; $("bMpHost").style.display = NET.role ? "none" : "block";
  $("mpCodeShow").textContent = host && NET.code ? NET.code : ""; $("mpCodeWrap").style.display = host && NET.code ? "block" : "none";
  const names = host ? ["P1（你，房主）", ...NET.guests.map((g) => g.name)] : NET.roster ?? [];
  $("mpRoster").innerHTML = names.length ? "隊伍：" + names.map((n, i) => `<b style="color:${PCOL[i % 4]}">${n}</b>`).join("　") : "";
  $("bMpLeave").textContent = NET.role ? "離開房間" : "返回大廳"; $("bWaitLeave").style.display = guest ? "block" : "none";
}
function sanitizeUp(up) { const o = {}; for (const u of DATA.meta) o[u.id] = clamp(Math.floor(+up?.[u.id] || 0), 0, u.max); return o; }
function hostRoster() { NET.guests.forEach((g, i) => { g.name = "P" + (i + 2); }); const names = ["P1（房主）", ...NET.guests.map((g) => g.name)]; NET.guests.forEach((g, i) => g.link.send({ t: "roster", names, me: i + 1 })); mpRender(); }
async function mpHost() {
  mpReset(); NET.role = "host"; NET.myName = "P1"; mpRender(); mpMsg("正在建立房間…");
  try {
    NET.closer = await AbyssNet.host({
      onOpen(code) { NET.code = code; NET.alive = true; mpMsg("把房間代碼告訴朋友，他們在「加入房間」輸入就能進來（最多 4 人）。人到齊再按開始。"); mpRender(); },
      onConn() { },
      onData: hostOnData,
      onClose(link) { hostDrop(link); },
      onError(e) { mpMsg("⚠ " + e.message); if (!NET.code) { mpReset(); mpRender(); } },
    });
  } catch (e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); }
}
function hostOnData(link, m) {
  if (!m || typeof m !== "object") return;
  let g = NET.guests.find((q) => q.link === link);
  if (m.t === "hello") {
    if (g) return;
    if (R && !["lobby", "mp", "over"].includes(state)) { link.send({ t: "deny", why: "房主正在遊戲中，請等這局結束再加入" }); return; }
    if (NET.guests.length >= 3) { link.send({ t: "deny", why: "房間已滿（最多 4 人）" }); return; }
    NET.guests.push({ link, up: sanitizeUp(m.up), ch: DATA.chars[m.ch] ? m.ch : "rookie", skin: SKINS[m.sk] ? m.sk : "explorer", name: "" }); hostRoster(); SFX.pick(); return;
  }
  const p = g?.p; if (!p || !R || !PL.includes(p)) return;
  if (m.t === "in") { const i = p.inp; i.mx = clamp(+m.mx || 0, -1, 1); i.my = clamp(+m.my || 0, -1, 1); i.aim = +m.a || 0; i.hasAim = true; i.fire = !!m.f; }
  else if (m.t === "act" && ["roll", "swap", "use", "skill"].includes(m.a)) withP(p, { roll, swap: swapWeapon, use: interact, skill: useSkill }[m.a]);
  else if (m.t === "pick" && NET.pick && NET.pick.p === p && NET.pick.ids.includes(m.id)) { NET.pick = null; withP(p, () => giveRelic(m.id)); setState("play"); }
}
function hostDrop(link) {
  const g = NET.guests.find((q) => q.link === link); if (!g) return;
  NET.guests = NET.guests.filter((q) => q !== g);
  if (g.p && R && PL.includes(g.p)) {
    PL = PL.filter((q) => q !== g.p); banner(`${g.p.name} 離開了`);
    if (NET.pick?.p === g.p) { NET.pick = null; setState("play"); }
    for (const b of bullets) if (b.pp === g.p) b.pp = ME;
  }
  if (["mp", "lobby", "over"].includes(state)) hostRoster(); else mpRender();
}
async function mpJoin() {
  const code = $("mpCode").value.trim().toUpperCase(); if (code.length < 4) { mpMsg("請輸入房主給你的房間代碼"); return; }
  mpReset(); NET.role = "guest"; mpRender(); mpMsg("連線中…（第一次可能要 5～10 秒）");
  try {
    NET.closer = await AbyssNet.join(code, {
      onConn(link) { NET.link = link; NET.alive = true; link.send({ t: "hello", up: meta.up, ch: ownedChar(meta.char), sk: ownedSkin(meta.skin), v: 1 }); mpMsg("已加入房間 " + code + "，等房主按開始…"); },
      onData(link, m) { guestOnData(m); },
      onClose() { guestLost("房主離開了，連線中斷"); },
      onError(e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); },
    });
  } catch (e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); }
}
function guestLost(why) {
  if (NET.role !== "guest") return;
  const inRun = R && !["lobby", "mp"].includes(state);
  mpReset(); R = null; PL = []; ME = null; P = null;
  if (inRun || state === "over") { $("overTitle").textContent = "連線中斷"; $("overBody").textContent = why; setState("over"); } else { renderLobby(); setState("mp"); mpRender(); mpMsg("⚠ " + why); }
}
// ---- host -> guests snapshot
const rd = (v) => Math.round(v * 10) / 10;
function makeSnap() {
  const sig = GEN.key(room.x, room.y) + ":" + room.grid.reduce((s, row) => s + row.filter((v) => v === 2).length, 0) + ":" + R.depth;
  const s = { t: "s", lk: locked() ? 1 : 0, wt: NET.wait, wf: NET.waitFor,
    R: { f: R.floor, d: R.depth, l: R.loop, e: R.endless ? 1 : 0, m: R.mult, c: R.crystals, t: rd(R.t), k: R.kills, df: R.diff, cw: room.curse ? room.wave : 0 },
    rm: GEN.key(room.x, room.y),
    P: PL.map((p) => ({ id: p.id, n: p.name, c: p.col, kn: p.skin, x: rd(p.x), y: rd(p.y), hp: p.hp, mh: p.maxHp, sh: p.shield, ms: p.maxShield, iv: rd(p.inv), rt: rd(p.rollT), mx: rd(p.mx || 0), my: rd(p.my || 0), a: rd(p.aim), w: p.weapons, wi: p.wi, co: p.coins, rl: p.relics, bt: rd(p.buffT), sl: rd(p.slowT), fi: p.frostImmune ? 1 : 0, rc: rd(p.rollCdT), rcd: p.rollCd, dn: p.down ? 1 : 0, cs: rd(p.curseT || 0), sn: p.swingN || 0, ch: p.char, sk: rd(p.skillT || 0), sc: rd(p.skillCd || 0), pt: p.pet ? [rd(p.pet.x), rd(p.pet.y), Math.ceil(p.pet.hp), p.pet.maxHp] : 0, ob: p.orbT > 0 ? [rd(p.orbT), p.orbN, p.orbRad] : 0 })),
    E: enemies.map((e) => ({ i: e.id, ty: e.type, x: rd(e.x), y: rd(e.y), r: e.r, hp: Math.ceil(e.hp), mh: Math.ceil(e.maxHp), b: e.boss ? 1 : 0, n: e.name, c: e.boss ? e.d.color : undefined, st: e.st, sT: rd(e.stT || 0), tt: rd(e.t || 0), fl: e.flash > 0 ? 1 : 0, el: e.elite, sp: rd(e.spawn || 0), fz: rd(e.frozenT || 0), sw: rd(e.slowT || 0), bu: e.burn > 0 ? 1 : 0, aa: rd(e.aimA || 0), sd: Math.ceil(e.shield || 0), msd: Math.ceil(e.maxShield || 0), bz: e.bz ? 1 : 0, hs: e.hasteT > 0 ? 1 : 0, cu: e.curse ? 1 : 0 })),
    B: bullets.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), rd(b.r), b.own === "e" ? 1 : 0, b.color, b.slow ? 1 : 0]),
    I: pickups.map((it) => ({ k: it.kind, x: Math.round(it.x), y: Math.round(it.y), r: it.r, id: it.id, pr: it.price, t: it.t, lv: it.lava, n: it.n })),
    Dr: drones.map((d) => [Math.round(d.x), Math.round(d.y), rd(d.life)]), Tm: temps, L: lines, X: texts.slice(-40).map((t) => [Math.round(t.x), Math.round(t.y), t.t, t.c, rd(t.life)]),
    fx: NET.fx, sfx: NET.sfx, kf: NET.kfx, bn: bannerT > 0 ? [bannerTxt, rd(bannerT)] : 0, sh: rd(shake), fd: rd(fade) };
  if (sig !== NET.gridSig || NET.snapN % 30 === 0) { NET.gridSig = sig; s.G = room.grid; s.M = [...floorMap.values()].map((c) => [c.x, c.y, c.type, c.seen ? 1 : 0, c.visited ? 1 : 0, c.curse ? 1 : 0]); }
  NET.snapN++;
  return s;
}
function hostNet(dt) {
  if (NET.role !== "host" || !R || !room || !NET.guests.length || ["lobby", "mp", "over"].includes(state)) return;
  NET.sendT -= dt; if (NET.sendT > 0) return; NET.sendT = 1 / 15;
  netBroadcast(makeSnap()); NET.fx = []; NET.sfx = []; NET.kfx = [];
}
// ---- guest side
function guestOnData(m) {
  if (!m || typeof m !== "object") return;
  if (m.t === "roster") { NET.roster = m.names; NET.myName = "P" + (m.me + 1); mpRender(); return; }
  if (m.t === "deny") { mpMsg("⚠ " + m.why); mpReset(); mpRender(); return; }
  if (m.t === "start") {
    meta.runs++; saveSoon(); NET.myId = m.you;
    R = { endless: !!m.endless, floor: 1, depth: 1, loop: 0, mult: 1, crystals: 0, t: 0, kills: 0, mods: [] }; accRunStart(m.endless, m.df);
    PL = []; ME = null; P = null; enemies = []; bullets = []; pickups = []; temps = []; lines = []; drones = []; texts = []; parts = []; floorMap = null; room = null; NET.gridMap = new Map();
    setState("play"); return;
  }
  if (m.t === "s") { if (R && !["lobby", "mp", "over"].includes(state)) applySnap(m); return; }
  if (m.t === "choice") {
    const box = $("choiceCards"); box.innerHTML = "";
    for (const id of m.ids) { const d = DATA.relics[id]; if (!d) continue; const b = document.createElement("button"); b.className = "card"; b.innerHTML = `<div class="ic">${d.icon}</div><b>${d.name}</b><span>${d.desc}</span>`; b.onclick = () => { netSend({ t: "pick", id }); $("netwaitTxt").textContent = "已選擇，回到戰鬥…"; setState("netwait"); }; box.appendChild(b); }
    setState("choice"); return;
  }
  if (m.t === "lore") { if (Number.isInteger(m.id)) loreGain(m.id, false); return; }
  if (m.t === "over") {
    const st = {}; for (const k of ST_KEYS) if (+m.st?.[k] > 0 && k !== "talkXh") st[k] = +m.st[k];   // the run as the host counted it + my own chats
    if (R?.st?.talkXh) st.talkXh = R.st.talkXh; if (R?.st?.gmask) st.gmask = R.st.gmask; st.time = Math.round(R?.t || 0); if (R) R.statsDone = true;
    if (!ACC.on) statsMerge(st);
    if (!ACC.on) { meta.crystals += m.got; if (m.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, m.depth); else meta.best = Math.max(meta.best, m.floor); if (m.win) meta.wins++; saveNow(); }
    $("overTitle").textContent = m.title; $("overBody").innerHTML = m.body + `<br>你的遺物：${(ME?.relics ?? []).map((k) => DATA.relics[k] ? DATA.relics[k].icon + DATA.relics[k].name : "").join("、") || "無"}`;
    setState("over");
    if (ACC.on) { $("overBody").insertAdjacentHTML("beforeend", `<br><small id="overSrv">☁ 結算中…</small>`); accRunEnd({ got: m.got, depth: m.depth, floor: m.floor, win: !!m.win, endless: !!m.endless, st }); }
    achCheck(); return;
  }
}
function applySnap(s) {
  Object.assign(R, { floor: s.R.f, depth: s.R.d, loop: s.R.l, endless: !!s.R.e, mult: s.R.m, crystals: s.R.c, t: s.R.t, kills: s.R.k, diff: s.R.df, curseWave: s.R.cw });
  if (s.M) { const old = floorMap; floorMap = new Map(); for (const [x, y, type, seen, visited, curse] of s.M) { const k = GEN.key(x, y), c = old?.get(k) && old.get(k).type === type && R.depth === NET.mapDepth ? old.get(k) : { x, y, type }; c.seen = !!seen; c.visited = !!visited; c.curse = !!curse; floorMap.set(k, c); } NET.mapDepth = R.depth; }
  if (!floorMap) return;
  room = floorMap.get(s.rm) ?? room; if (!room) return;
  if (s.G) room.grid = s.G;
  if (!room.grid) return;
  room.cleared = !s.lk; NET.lk = !!s.lk;
  // players (keep objects so the position can be smoothed)
  const oldP = new Map(PL.map((p) => [p.id, p]));
  PL = s.P.map((q) => { const p = oldP.get(q.id) ?? { id: q.id, x: q.x, y: q.y, r: 12, inp: {}, rollCd: 1 }; Object.assign(p, { skin: SKINS[q.kn] ? q.kn : "explorer", name: q.n, col: q.c, tx: q.x, ty: q.y, hp: q.hp, maxHp: q.mh, shield: q.sh, maxShield: q.ms, inv: q.iv, rollT: q.rt, mx: q.mx, my: q.my, aim: q.a, face: Math.cos(q.a) >= 0 ? 1 : -1, weapons: q.w, wi: q.wi, coins: q.co, relics: q.rl, buffT: q.bt, slowT: q.sl, frostImmune: !!q.fi, rollCdT: q.rc, rollCd: q.rcd, down: !!q.dn, curseT: q.cs, char: q.ch, skillT: q.sk, skillCd: q.sc, pet: q.pt ? { x: q.pt[0], y: q.pt[1], hp: q.pt[2], maxHp: q.pt[3], r: 11 } : null, orbT: q.ob ? q.ob[0] : 0, orbN: q.ob ? q.ob[1] : 0, orbRad: q.ob ? q.ob[2] : 0 }); if ((q.sn || 0) !== (p.swingN || 0)) { if (p.swingN !== undefined) p.swingAt = performance.now(); p.swingN = q.sn || 0; } if (!oldP.has(q.id)) { p.x = q.x; p.y = q.y; } return p; });
  ME = PL.find((p) => p.id === NET.myId) ?? PL[0]; P = ME;
  const oldE = new Map(enemies.map((e) => [e.id, e]));
  enemies = s.E.map((q) => { const e = oldE.get(q.i) ?? { id: q.i, x: q.x, y: q.y, ang: 0 }; Object.assign(e, { type: q.ty, tx: q.x, ty: q.y, r: q.r, hp: q.hp, maxHp: q.mh, boss: !!q.b, name: q.n, st: q.st, stT: q.sT, t: q.tt, flash: q.fl ? 0.05 : 0, elite: q.el, spawn: q.sp, frozenT: q.fz, slowT: q.sw, burn: q.bu, aimA: q.aa, shield: q.sd, maxShield: q.msd, bz: q.bz, hasteT: q.hs ? 1 : 0, curse: q.cu, d: q.b ? { name: q.n, color: q.c } : DATA.enemies[q.ty] }); if (Math.hypot(e.x - q.x, e.y - q.y) > 120) { e.x = q.x; e.y = q.y; } return e; });
  bullets = s.B.map(([x, y, vx, vy, r, e, color, slow]) => ({ x, y, vx, vy, r, own: e ? "e" : "p", color, slow, life: 1 }));
  pickups = s.I.map((q) => ({ kind: q.k, x: q.x, y: q.y, r: q.r, id: q.id, price: q.pr, t: q.t, lava: q.lv, n: q.n }));
  drones = (s.Dr ?? []).map(([x, y, life]) => ({ x, y, life })); temps = s.Tm; lines = s.L; texts = s.X.map(([x, y, t, c, life]) => ({ x, y, t, c, life }));
  for (const [x, y, c, n] of s.fx) burst(x, y, c, n);
  for (const k of s.sfx) SFX[k]?.();
  for (const [sk, kind, x, y] of s.kf ?? []) playFx(sk, kind, x, y);
  if (s.bn) { bannerTxt = s.bn[0]; bannerT = s.bn[1]; }
  shake = Math.max(shake, s.sh); fade = Math.max(fade, s.fd);
  // shared pause for a decision someone else is making
  if (s.wt && s.wf !== NET.myId) { $("netwaitTxt").textContent = s.wt; if (state === "play") setState("netwait"); }
  else if (!s.wt && (state === "netwait" || state === "choice")) setState("play");
}
function guestTick(dt) {
  R.t += dt;
  const k = 1 - Math.exp(-dt * 16);
  for (const p of PL) if (p.tx !== undefined) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
  for (const e of enemies) if (e.tx !== undefined) { e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; }
  for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
  parts = parts.filter((p) => p.life > 0); if (parts.length > 600) parts.splice(0, parts.length - 600);
  for (const t of texts) { t.life -= dt; t.y -= 30 * dt; } texts = texts.filter((t) => t.life > 0);
  shake = Math.max(0, shake - 40 * dt); bannerT -= dt; fade = Math.max(0, fade - dt);
  if (!ME || !room?.grid) return;
  // input -> host (aim is worked out here so mouse / auto-aim feel the same as playing alone)
  const inp = readLocalInput(ME);
  if (!inp.hasAim) { P = ME; const tgt = nearestEnemy(); inp.aim = tgt ? Math.atan2(tgt.y - ME.y, tgt.x - ME.x) : Math.hypot(inp.mx, inp.my) > 0.2 ? Math.atan2(inp.my, inp.mx) : ME.aim; }
  if (state !== "play") { inp.mx = inp.my = 0; inp.fire = false; }
  NET.inT -= dt;
  const sig = `${rd(inp.mx)},${rd(inp.my)},${inp.fire ? 1 : 0},${Math.round(inp.aim * 20)}`;
  if ((sig !== NET.inSig && NET.inT <= 0) || NET.inT <= -0.2) { netSend({ t: "in", mx: rd(inp.mx), my: rd(inp.my), a: Math.round(inp.aim * 100) / 100, f: inp.fire ? 1 : 0 }); NET.inSig = sig; NET.inT = 1 / 30; }
  const hint = state === "play" && !ME.down ? nearItem() : null; $("bUse").classList.toggle("on", !!hint);
  $("hintTxt").textContent = hint ? itemLabel(hint) + (isTouch ? "　按「互動」" : "　按 E") : "";
}
function mpStartRun(endless) {
  if (NET.role !== "host") return;
  startRun(endless);
  NET.gridSig = ""; NET.snapN = 0; NET.sendT = 0;
  for (const g of NET.guests) g.link.send({ t: "start", endless, df: R.diff, you: g.p.id });
}

// ---------------------------------------------------------------- update
function update(dt) {
  R.t += dt;
  runSaveT -= dt; if (runSaveT <= 0) { runSaveT = 4; saveRun(); }
  if (saveT > 0) { saveT -= dt; if (saveT <= 0) saveNow(); }
  readLocalInput(ME);
  for (const p of PL) { if (p.down) continue; P = p; if (updatePlayer(p, dt) === "room") { P = ME; return; } if (state !== "play" && state !== "pause") { P = ME; return; } }
  P = ME;
  for (const t of temps) { if (t.warn > 0) t.warn -= dt; else t.life -= dt; }
  temps = temps.filter((t) => t.warn > 0 || t.life > 0);
  for (const l of lines) l.life -= dt; lines = lines.filter((l) => l.life > 0);
  updateWorld(dt);
  P = ME;
}
// local keyboard / mouse / touch -> p.inp (the same shape a guest sends over the network)
function readLocalInput(p) {
  let mx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0), my = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (stick.id !== null) { mx = stick.dx; my = stick.dy; }
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  const inp = p.inp; inp.mx = mx; inp.my = my; inp.fire = mouse.down || keys.has("j") || touchBtn.fire;
  inp.hasAim = false;
  if (usingMouse) { inp.aim = Math.atan2(mouse.y - p.y, mouse.x - p.x); inp.hasAim = true; }
  return inp;
}
function updatePlayer(P, dt) {   // P shadows the global on purpose: everything below is about this one player
  const { mx, my } = P.inp, m = Math.hypot(mx, my);
  P.mx = mx; P.my = my;
  P.inv -= dt; P.rollCdT -= dt; P.buffT -= dt;
  if (P.rollT > 0) { P.rollT -= dt; move(P, P.rx * 520 * dt, P.ry * 520 * dt, "player"); parts.push({ x: P.x, y: P.y, vx: 0, vy: 0, life: 0.2, c: "#7ad0ff", s: 5 }); }
  else {
    const fk = floorKind(P.x, P.y), slowF = (!P.frostImmune && fk === "frost" ? 0.4 : 1) * (!P.frostImmune && P.slowT > 0 ? 0.55 : 1);
    move(P, mx * P.speed * slowF * dt, my * P.speed * slowF * dt, "player");
  }
  P.slowT -= dt; P.curseT = (P.curseT ?? 0) - dt; P.skillT -= dt; P.skillCd -= dt; P.rollDmgT -= dt;
  if (P.pet) petTick(P, dt);
  { const fk = floorKind(P.x, P.y);
    if (fk === "frost" && !P.frostImmune && Math.random() < 0.3) parts.push({ x: P.x + (Math.random() - 0.5) * 16, y: P.y + 10, vx: 0, vy: -20, life: 0.4, c: "#cfefff", s: 3 });
    if (fk === "lava" && !P.lavaImmune && P.rollT <= 0) { if (P.inv <= 0) texts.push({ x: P.x, y: P.y - 26, t: "灼燒！", c: "#ff8a3a", life: 0.7 }); hurtPlayer(1, "env"); } }
  if (P.down) return;
  // aim: mouse on desktop, auto-aim on touch (or keyboard-only); guests send their own aim
  const tgt = P.inp.hasAim ? null : nearestEnemy();
  if (P.inp.hasAim) P.aim = P.inp.aim;
  else if (tgt) P.aim = Math.atan2(tgt.y - P.y, tgt.x - P.x);
  else if (m > 0.2) P.aim = Math.atan2(my, mx);
  P.face = Math.cos(P.aim) >= 0 ? 1 : -1;
  // shield regen
  if (P.shield < P.maxShield) { P.shieldT -= dt; if (P.shieldT <= 0) { P.shield++; P.shieldT = 1.2; } }
  shoot(dt);
  tickOrbs(P, dt);
  // room exit
  if (!locked() && (PL.length < 2 || P === PL[0])) {   // 11-29 co-op: only the host (P1) leads through doors - no more tug of war
    let dir = null;
    if (P.y < 4) dir = "n"; else if (P.y > VH - 4) dir = "s"; else if (P.x < 4) dir = "w"; else if (P.x > VW - 4) dir = "e";
    if (dir && room.doors[dir]) { const [dx, dy] = GEN.DIRS[dir]; const next = floorMap.get(GEN.key(room.x + dx, room.y + dy)); fade = 0.25; goRoom(next, dir); return "room"; }
  }
}
function updateWorld(dt) {
  // enemies (each one chases / shoots at the nearest standing player)
  for (const e of enemies) if (!e.dead) {
    P = nearestPL(e) ?? ME;
    updateEnemy(e, dt);
    if (!e.dead && e.spawn <= 0 && e.d.touch) for (const p of PL) if (p.pet && dist(e, p.pet) < e.r + p.pet.r && (p.pet.inv ?? 0) <= 0) { petHurt(p, e.d.touch); p.pet && (p.pet.inv = 0.6); }
    if (!e.dead && e.spawn <= 0 && e.d.touch) for (const p of alivePL()) if (dist(e, p) < e.r + p.r - 2) withP(p, () => { if (e.curse && p.inv <= 0 && p.rollT <= 0) p.curseT = 3; hurtPlayer(e.d.touch); });
  }
  P = ME;
  // keep enemies from stacking
  for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++) {
    const a = enemies[i], b = enemies[j]; if (a.dead || b.dead) continue; const d = dist(a, b), mn = a.r + b.r;
    if (d > 0 && d < mn) { const push = (mn - d) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; if (!a.boss) move(a, -ux * push, -uy * push, "walk"); if (!b.boss) move(b, ux * push, uy * push, "walk"); }
  }
  enemies = enemies.filter((e) => !e.dead);
  if (!room.cleared && !enemies.length && room.curse && room.wave < 3) { room.wave++; spawnWave(room, room.wave); banner(`☠ 第 ${room.wave} / 3 波`); SFX.door(); }
  if (!room.cleared && !enemies.length) {
    room.cleared = true; SFX.door(); loreRoomCleared(room); for (const q of alivePL()) playFx(q.skin, "clear", q.x, q.y); if (room.curse) stAdd("curse");
    for (const q of PL) if (q.pet) q.pet.hp = Math.min(q.pet.maxHp, q.pet.hp + Math.ceil(q.pet.maxHp / 2));
    if (room.curse) { const n = Math.round(3 * R.mult); R.crystals += n; pickups.push({ kind: "chest", x: VW / 2, y: VH / 2 - 30, r: 22 }); texts.push({ x: VW / 2, y: VH / 2 - 70, t: `詛咒解除！+${n}💎`, c: "#d8a8ff", life: 2 }); banner("☠ 詛咒房完成！打開寶箱"); }
    if (room.type === "normal" && Math.random() < 0.3) pickups.push({ kind: Math.random() < 0.5 * DF().heal ? "heartsmall" : "coin", x: VW / 2, y: VH / 2, r: 9 });
    const sr = stageRelic(); if (sr && !hasRelic(sr) && room.type === "normal" && Math.random() < 0.15) { pickups.push({ kind: "relic", id: sr, x: VW / 2, y: VH / 2 - 40, r: 16 }); banner(`${DATA.relics[sr].icon} 地上出現了「${DATA.relics[sr].name}」！`); }
  }
  // co-op: downed players get back up 1.5 s after the room is clear
  if (room.cleared && !enemies.length) for (const p of PL) if (p.down && (p.downT = (p.downT ?? 0) + dt) > 1.5) { p.down = false; p.downT = 0; p.hp = Math.ceil(p.maxHp / 2); p.inv = 2; texts.push({ x: p.x, y: p.y - 30, t: `✚ ${p.name} 復活`, c: "#7affc8", life: 1.6 }); SFX.pick(); }
  // bullets
  for (const b of bullets) {
    b.life -= dt; P = b.pp ?? ME;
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
    } else if (!petHit(b)) for (const q of PL) { if (q.down) continue; if (Math.hypot(q.x - b.x, q.y - b.y) < q.r + b.r - 3) { P = q; if (b.slow && !P.frostImmune && P.inv <= 0 && P.rollT <= 0) P.slowT = 1.6; if (b.curse && P.inv <= 0 && P.rollT <= 0) P.curseT = 3; hurtPlayer(b.dmg); b.life = 0; break; } }
  }
  P = ME;
  bullets = bullets.filter((b) => b.life > 0);
  // pickups
  for (const it of pickups) {
  if (it.kind === "safe") { it.t -= dt; if (it.t <= -0.3) it.gone = true; continue; }
    if (it.kind === "nuke") { it.t -= dt; if (it.t <= 0) { it.gone = true; shake = 20; burst(VW / 2, VH / 2, "#ff5a3a", 60); SFX.boom(); const zones = pickups.filter((q) => q.kind === "safe"); for (const p of alivePL()) if (!zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) < z.r)) withP(p, () => { p.inv = 0; hurtPlayer(2); }); } continue; }
    if (it.kind === "fuse") {
      it.t -= dt; if (it.t > 0) continue; it.gone = true;
      shake = 22; burst(it.x, it.y, "#ffb04a", 60); SFX.boom(); fade = Math.max(fade, 0.12);
      let n = 0; for (const e of enemies) { if (e.dead || e.spawn > 0) continue; burst(e.x, e.y, "#ff8a3a", 14); damageEnemy(e, e.boss ? e.maxHp * 0.08 : (e.hp + (e.shield ?? 0)) * 3 + 999, false, true); n++; }
      for (const q of alivePL()) if (Math.hypot(q.x - it.x, q.y - it.y) < it.r + q.r) withP(q, () => hurtPlayer(2, "env"));
      texts.push({ x: it.x, y: it.y - 30, t: `💥 炸到 ${n} 隻`, c: "#ffb04a", life: 1.2 });
      continue;
    }
    if (it.kind === "warn") { it.t -= dt; if (it.t <= 0) { it.gone = true; if (it.lava) { const tx = Math.floor(it.x / T), ty = Math.floor(it.y / T); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) addTemp(tx + dx, ty + dy, "lava", 0, 2.5); } explode(it.x, it.y, it.r, 0, it.lava ? "lava" : true); } continue; }
    P = nearestPL(it) ?? ME; if (P.down) continue;
    const d = dist(P, it);
    if ((it.kind === "coin" || it.kind === "crystal" || (it.pull && it.kind === "heartsmall")) && (P.magnet || d < 90 || it.kind === "crystal" || it.pull) && (!locked() || it.pull)) { const a = Math.atan2(P.y - it.y, P.x - it.x), s = P.magnet ? 420 : 300; it.x += Math.cos(a) * s * dt; it.y += Math.sin(a) * s * dt; }
    if (d < P.r + it.r) {
      if (it.kind === "coin") { P.coins++; it.gone = true; SFX.coin(); stAdd("coins"); }
      else if (it.kind === "lore") { it.gone = true; loreGain(it.id, true); }
      else if (it.kind === "crystal") { R.crystals += it.n * R.mult; it.gone = true; texts.push({ x: it.x, y: it.y - 20, t: `+${Math.round(it.n * R.mult)}💎`, c: "#7ae8ff", life: 1 }); SFX.pick(); }
      else if (it.kind === "heartsmall" && P.hp < P.maxHp) { P.hp++; it.gone = true; SFX.pick(); }
      else if (it.kind === "bombitem") { it.gone = true; pickups.push({ kind: "fuse", x: it.x, y: it.y, r: 110, t: 1.6 }); banner("💣 炸彈點燃了！快離開紅圈！"); beep(300, 0.2, "square", 0.05, 400); }
      else if (it.kind === "magnetitem") { it.gone = true; let n = 0; for (const q of pickups) if (["coin", "crystal", "heartsmall"].includes(q.kind)) { q.pull = true; n++; } texts.push({ x: P.x, y: P.y - 30, t: `🧲 吸取 ${n} 個`, c: "#7ad0ff", life: 1 }); SFX.pick(); }
    }
  }
  P = ME;
  tickDrones(dt);
  if (room.cleared && room.lore && !room.lore.placed && !room.lore.tgt) loreRoomCleared(room);   // story note for a room cleared any way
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
  if (it.kind === "weapon") { const w = DATA.weapons[it.id], tag = w.laser ? "瞬發激光、穿透整條直線" : w.shuriken ? `穿牆、${w.dur} 秒內每 ${w.zap} 秒電擊 ${w.zapN} 個敵人` : w.orbit ? `${w.orbs} 顆光球環繞 ${w.dur} 秒、可擋子彈、換武器也持續` : w.melee ? "近戰、可斬斷子彈" : w.chain ? `連鎖 ${w.chain} 個敵人` : w.spinup ? "越射越快" : w.ignite ? "點燃敵人" : w.chill ? "命中緩速" : w.bounceW ? `反彈 ${w.bounceW} 次` : w.pierce ? `穿透 ${w.pierce}` : ""; return `${w.name}（傷害 ${w.dmg}×${w.count}、射速 ${w.rate}${tag ? "、" + tag : ""}）${pr}`; }
  if (it.kind === "relic") return `${DATA.relics[it.id].icon} ${DATA.relics[it.id].name}：${DATA.relics[it.id].desc}${pr}`;
  if (it.kind === "heart") return `回復 2 點生命${pr}`;
  if (it.kind === "chest") return "寶箱：三選一遺物";
  if (it.kind === "reroll") return `🔄 刷新商店商品：花 ${REROLL.coins} 金幣＋${REROLL.crystals} 結晶（目前 💰${P.coins}、💎${Math.floor(R.crystals)}）`;
  if (it.kind === "npc") { const L = npcLines(it.id); return it.id === "xh" ? "🔒 鎖匠學徒 小禾：說話" : it.id === "cat" ? "🐱 麻糬：摸摸看" : `${L?.who ?? "鄰居"}：聊天`; }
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
    if (v === 2) { cx.fillStyle = "#b07a3a"; cx.fillRect(px + 5, py + 5, T - 10, T - 10); cx.strokeStyle = "#4a3418"; cx.lineWidth = 3; cx.strokeRect(px + 5, py + 5, T - 10, T - 10); cx.beginPath(); cx.moveTo(px + 5, py + 5); cx.lineTo(px + T - 5, py + T - 5); cx.stroke(); crateMark(px, py); }
    if (v === 3) { cx.fillStyle = "#07070c"; cx.fillRect(px + 2, py + 2, T - 4, T - 4); }
    if (v === 4) { cx.fillStyle = "#a8dcf0"; cx.globalAlpha = 0.55; cx.fillRect(px + 1, py + 1, T - 2, T - 2); cx.globalAlpha = 1; cx.strokeStyle = "rgba(255,255,255,0.7)"; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(px + 8, py + 30); cx.lineTo(px + 20, py + 12); cx.lineTo(px + 32, py + 28); cx.moveTo(px + 14, py + 22); cx.lineTo(px + 26, py + 22); cx.stroke(); }
    if (v === 5) drawLavaTile(px, py, floorKind(px + 20, py + 20));
  }
  for (const t of temps) { const px = t.tx * T, py = t.ty * T; const tk = t.kind === "frost" ? "tiles/s2_ice" : "tiles/s3_lava"; let tf = animF(5), ts = t.warn > 0 ? null : spr(tk); if (!ts && t.warn <= 0 && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } if (ts) { cx.drawImage(ts.img, (tf % ts.frames) * ts.w, 0, ts.w, ts.h, px, py, T, T); continue; } if (t.warn > 0) { cx.strokeStyle = t.kind === "lava" ? "rgba(255,140,60,0.9)" : "rgba(180,230,255,0.9)"; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); } else if (t.kind === "frost") { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); } else drawLavaTile(px, py, "lava"); }
  // pickups
  for (const it of pickups) drawItem(it);
  drawStoryFx();
  // enemies
  for (const e of enemies) drawEnemy(e);
  // players (co-op: everyone; the local player last so it is on top)
  for (const p of PL) if (p !== ME) withP(p, drawPlayer);
  if (ME) withP(ME, drawPlayer);
  for (const p of PL) if (p.pet) drawPet(p.pet);
  // bullets
  const bpP = spr("fx/bullet_player"), bpE = spr("fx/bullet_enemy"), bpF = spr("fx/bullet_frost");
  for (const b of bullets) { const bs = b.own === "e" ? (b.slow ? bpF || bpE : bpE) : bpP; if (bs) { if (b.own === "e") blit(bs, b.x, b.y, animF(10), b.r * 2.6); else { blit(bs, b.x, b.y, animF(10), b.r * 2.8, false, tinted(bs, b.color)); blit(bs, b.x, b.y, animF(10), b.r * 1.4); } continue; } cx.fillStyle = b.color; cx.shadowColor = b.color; cx.shadowBlur = 8; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
  cx.shadowBlur = 0;
  for (const l of lines) if (l.w) {   // 11-29 laser beam: glow + core
    const al = Math.min(1, l.life * 7); cx.lineCap = "round"; cx.strokeStyle = l.c;
    cx.globalAlpha = al * 0.35; cx.lineWidth = l.w * 2; cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1); cx.stroke();
    cx.globalAlpha = al; cx.lineWidth = l.w; cx.stroke(); cx.strokeStyle = "#fff"; cx.lineWidth = Math.max(2, l.w * 0.35); cx.stroke();
    cx.globalAlpha = 1; cx.lineCap = "butt";
  }
  for (const d of drones) {   // 11-29 electro shuriken: spinning 4-point star with a zap ring
    const a = performance.now() / 90, blink = d.life < 2 && Math.floor(d.life * 8) % 2 === 0;
    cx.save(); cx.translate(d.x, d.y); cx.globalAlpha = blink ? 0.4 : 1;
    cx.strokeStyle = "rgba(90,216,255,0.35)"; cx.lineWidth = 1; cx.beginPath(); cx.arc(0, 0, 16 + Math.sin(a) * 2, 0, TAU); cx.stroke();
    cx.rotate(a); cx.fillStyle = "#5ad8ff"; cx.shadowColor = "#5ad8ff"; cx.shadowBlur = 10; cx.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 13, b = i * Math.PI / 4; i ? cx.lineTo(Math.cos(b) * r, Math.sin(b) * r) : cx.moveTo(r, 0); }
    cx.closePath(); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(0, 0, 3, 0, TAU); cx.fill(); cx.restore(); cx.shadowBlur = 0;
  }
  for (const p of PL) if (p.orbT > 0 && p.orbN) {   // 11-29 orbit staff orbs
    const blink = p.orbT < 2 && Math.floor(p.orbT * 8) % 2 === 0;
    for (let i = 0; i < p.orbN; i++) { const o = orbPos(p, i); cx.globalAlpha = blink ? 0.45 : 1; cx.fillStyle = "#fff27a"; cx.shadowColor = "#fff27a"; cx.shadowBlur = 16; cx.beginPath(); cx.arc(o.x, o.y, 10, 0, TAU); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(o.x, o.y, 5, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  }
  for (const l of lines) if (!l.w) { cx.strokeStyle = l.c; cx.lineWidth = 3; cx.globalAlpha = Math.min(1, l.life * 6); cx.beginPath(); cx.moveTo(l.x0, l.y0); const mx = (l.x0 + l.x1) / 2 + (Math.random() - 0.5) * 20, my = (l.y0 + l.y1) / 2 + (Math.random() - 0.5) * 20; cx.lineTo(mx, my); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.globalAlpha = 1; }
  for (const p of parts) { cx.globalAlpha = clamp(p.life * 3, 0, 1); cx.fillStyle = p.c; if (p.sh) drawPart(p); else cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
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
  if (v === 2) { const ok = put(st + "crate"); if (ok) crateMark(px, py); return ok; }
  if (v === 3) return put(st + "pit");
  if (v === 4) return put("tiles/s2_ice");
  if (v === 5) { const k = floorKind(px + 20, py + 20); return k === "lava" ? put("tiles/s3_lava", animF(5)) : k === "warn" ? put("tiles/s3_vent_warn", animF(8)) : put("tiles/s3_vent_idle"); }
  return false;
}
// 11-29 owner: crates looked too much like walls -> bright gold frame, metal corner studs and a light X strap on top of the art
function crateMark(px, py) {
  const a = 6, b = T - 12;
  cx.strokeStyle = "#ffc25a"; cx.lineWidth = 2; cx.strokeRect(px + a, py + a, b, b);
  cx.strokeStyle = "rgba(255,226,160,0.85)"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(px + a + 3, py + a + 3); cx.lineTo(px + a + b - 3, py + a + b - 3); cx.moveTo(px + a + b - 3, py + a + 3); cx.lineTo(px + a + 3, py + a + b - 3); cx.stroke();
  cx.fillStyle = "#fff2c8"; for (const [dx, dy] of [[0, 0], [b, 0], [0, b], [b, b]]) cx.fillRect(px + a + dx - 2, py + a + dy - 2, 4, 4);
}
function drawLavaTile(px, py, k) {
  if (k === "lava") { const g = cx.createRadialGradient(px + 20, py + 20, 2, px + 20, py + 20, 26); g.addColorStop(0, "#ffe08a"); g.addColorStop(0.5, "#ff7a2a"); g.addColorStop(1, "#a02a10"); cx.fillStyle = g; cx.fillRect(px + 1, py + 1, T - 2, T - 2); return; }
  cx.fillStyle = "#3a1a12"; cx.fillRect(px + 2, py + 2, T - 4, T - 4);
  cx.strokeStyle = k === "warn" ? `rgba(255,${120 + Math.floor(Math.sin(performance.now() / 60) * 60)},40,0.95)` : "rgba(255,110,40,0.35)"; cx.lineWidth = k === "warn" ? 3 : 1.5;
  cx.beginPath(); cx.moveTo(px + 6, py + 14); cx.lineTo(px + 18, py + 22); cx.lineTo(px + 30, py + 10); cx.moveTo(px + 18, py + 22); cx.lineTo(px + 22, py + 34); cx.stroke();
}
// 11-29 side story drawing: fireflies, the note, 小禾 / 麻糬 / the neighbour, speech bubble
function fireflies(x, y, n = 4, rad = 16) {
  const t = performance.now() / 1000;
  for (let i = 0; i < n; i++) { const a = t * (0.9 + i * 0.23) + i * 1.7, px = x + Math.cos(a) * rad * (0.7 + 0.3 * Math.sin(t * 1.3 + i)), py = y - 8 + Math.sin(a * 1.4) * rad * 0.6;
    const g = 0.5 + 0.5 * Math.sin(t * 4 + i * 2); cx.fillStyle = `rgba(200,255,120,${0.15 + 0.2 * g})`; cx.beginPath(); cx.arc(px, py, 5, 0, TAU); cx.fill(); cx.fillStyle = `rgba(235,255,170,${0.6 + 0.4 * g})`; cx.fillRect(px - 1, py - 1, 2, 2); }
}
function drawLoreItem(it) {
  const bob = Math.sin(performance.now() / 500 + it.x) * 2;
  cx.fillStyle = "rgba(220,255,150,0.13)"; cx.beginPath(); cx.arc(it.x, it.y, 20, 0, TAU); cx.fill();
  const fs = spr("story/frag_" + it.id); if (fs) { blit(fs, it.x, it.y + bob, 0, 30); fireflies(it.x, it.y, 3, 18); return; }   // 11-29 pixel art: each piece has its own object
  cx.save(); cx.translate(it.x, it.y + bob); cx.rotate(-0.18);
  cx.fillStyle = "#e9dcb8"; cx.fillRect(-8, -10, 16, 20); cx.fillStyle = "#c9b88e"; cx.fillRect(-8, 6, 16, 4);
  cx.fillStyle = "#8a7a5a"; for (let i = 0; i < 4; i++) cx.fillRect(-5, -6 + i * 4, i === 3 ? 6 : 10, 1);
  cx.restore(); fireflies(it.x, it.y, 3, 18);
}
function glowAt(x, y, r, col, a) { const g = cx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fill(); }
function drawNpc(it) {
  const x = Math.round(it.x), y = Math.round(it.y), t = performance.now() / 1000;
  { // 11-29 pixel art (story/*.png): people 24x24 drawn x2, feet at +18; the lamp and the camp fire light the cellar around them
    const gi = +String(it.id).slice(1) || 0, sp = it.id === "xh" ? spr("story/xiaohe") : it.id === "cat" ? spr("story/cat") : spr("story/villager_" + gi);
    if (sp) {
      const flick = 0.85 + 0.15 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 7.1);
      if (it.id === "xh") { const ls = spr("story/lamp"); glowAt(x - 26, y - 6, 70, "200,255,140", 0.22 * flick); if (ls) blit(ls, x - 26, y - 4, animF(4, 1), 24); }
      else if (it.id !== "cat") { const fs = spr("story/campfire"), bs = spr("story/bench"); glowAt(x - 44, y + 4, 90, "255,170,80", 0.2 * flick); if (bs) blit(bs, x - 44, y + 34, 0, 48); if (fs) blit(fs, x - 44, y + 6, animF(8, gi), 40); }
      cx.fillStyle = "rgba(0,0,0,0.32)"; cx.beginPath(); cx.ellipse(x, y + (it.id === "cat" ? 9 : 18), it.id === "cat" ? 13 : 12, 4, 0, 0, TAU); cx.fill();
      blit(sp, x, y, animF(it.id === "cat" ? 3 : 2, x * 0.01), it.id === "cat" ? 34 : 48, it.id[0] === "g");
      if (it.id === "xh") fireflies(x - 26, y - 10, 4, 24);
      if (dist(P, it) < 140) { const L = npcLines(it.id); cx.font = "bold 11px sans-serif"; cx.textAlign = "center"; cx.fillStyle = it.id === "xh" ? "#c8f0a0" : "#e8e0c8"; cx.fillText(L?.who ?? "", x, y - 30); }
      return;
    }
  }
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(x, y + 14, 13, 4, 0, 0, TAU); cx.fill();
  if (it.id === "cat") {   // 麻糬: a round fat cat, tail swinging
    const sw = Math.sin(t * 2) * 3; cx.fillStyle = "#f2ede4"; cx.fillRect(x - 9, y + 2, 18, 11); cx.fillRect(x - 7, y - 4, 12, 8);
    cx.fillRect(x - 7, y - 7, 3, 3); cx.fillRect(x + 2, y - 7, 3, 3); cx.fillStyle = "#c9b8a0"; cx.fillRect(x + 9, y + 4 + sw * 0.3, 5, 3); cx.fillRect(x + 12, y + 1 + sw * 0.5, 3, 4);
    cx.fillStyle = "#3a2f2a"; cx.fillRect(x - 4, y - 1, 2, 1); cx.fillRect(x + 1, y - 1, 2, 1); return;
  }
  const xh = it.id === "xh", gi = +String(it.id).slice(1) || 0;
  const coat = xh ? "#3a4a6a" : ["#8a5a3a", "#5a3a7a", "#a0607a", "#d0c8a0", "#7a6a5a", "#4a7a5a", "#6a6a6a", "#e0e0e8"][gi % 8];
  cx.fillStyle = coat; cx.fillRect(x - 8, y - 6, 16, 18); cx.fillStyle = "#2a2a3a"; cx.fillRect(x - 6, y + 12, 5, 3); cx.fillRect(x + 1, y + 12, 5, 3);
  if (xh) { cx.fillStyle = "#8a6a4a"; cx.fillRect(x - 6, y, 12, 10); cx.fillStyle = "#c8c8d0"; cx.fillRect(x + 3, y + 3, 2, 5); }   // leather apron + a key
  cx.fillStyle = "#f0c8a0"; cx.fillRect(x - 6, y - 18, 12, 12);
  cx.fillStyle = xh ? "#3a2a1a" : ["#e8c070", "#2a2a2a", "#c05a3a", "#f0f0f0", "#b0b0b0", "#5a3a2a", "#6a4a2a", "#3a3a4a"][gi % 8]; cx.fillRect(x - 7, y - 20, 14, 5); cx.fillRect(x - 7, y - 17, 3, 6);
  cx.fillStyle = "#2a1a1a"; cx.fillRect(x - 3, y - 13, 2, 2); cx.fillRect(x + 2, y - 13, 2, 2);
  if (xh) {   // the firefly lamp beside him, always lit
    const lx = x - 22, ly = y - 2, g = 0.75 + 0.25 * Math.sin(t * 2.3);
    const gr = cx.createRadialGradient(lx, ly, 2, lx, ly, 46); gr.addColorStop(0, `rgba(210,255,140,${0.35 * g})`); gr.addColorStop(1, "rgba(210,255,140,0)"); cx.fillStyle = gr; cx.beginPath(); cx.arc(lx, ly, 46, 0, TAU); cx.fill();
    cx.fillStyle = "#4a3a2a"; cx.fillRect(lx - 1, ly - 14, 2, 4); cx.fillRect(lx - 6, ly + 8, 12, 3); cx.fillStyle = `rgba(220,255,150,${g})`; cx.fillRect(lx - 5, ly - 10, 10, 18);
    cx.strokeStyle = "#4a3a2a"; cx.lineWidth = 1; cx.strokeRect(lx - 5.5, ly - 10.5, 11, 19); fireflies(lx, ly - 4, 3, 22);
  }
  if (dist(P, it) < 140) { const L = npcLines(it.id); cx.font = "bold 11px sans-serif"; cx.textAlign = "center"; cx.fillStyle = xh ? "#c8f0a0" : "#e8e0c8"; cx.fillText(L?.who ?? "", x, y - 26); }
}
function drawStoryFx() {
  const L = room?.lore; if (L && L.where === "crate" && L.tgt && !L.placed && room.grid[L.tgt[1]]?.[L.tgt[0]] === 2) fireflies(L.tgt[0] * T + 20, L.tgt[1] * T + 14, 4, 18);
  if (!npcSay || performance.now() > npcSay.until) { npcSay = null; return; }
  cx.font = "13px sans-serif"; const maxW = 230, words = [...npcSay.t], rows = []; let cur = "";
  for (const ch of words) { if (cx.measureText(cur + ch).width > maxW) { rows.push(cur); cur = ch; } else cur += ch; } if (cur) rows.push(cur);
  const w = Math.max(...rows.map((r) => cx.measureText(r).width), cx.measureText(npcSay.who).width) + 20, h = rows.length * 17 + 26;
  const right = npcSay.x < VW / 2, bx = clamp(right ? npcSay.x + 34 : npcSay.x - 34 - w, 6, VW - w - 6), by = clamp(npcSay.y - h / 2 - 6, 170, VH - h - 6);   // beside the speaker, below the HUD / minimap
  cx.fillStyle = "rgba(14,16,28,0.92)"; cx.strokeStyle = "#c8f0a0"; cx.lineWidth = 1.5; cx.beginPath(); cx.roundRect ? cx.roundRect(bx, by, w, h, 8) : cx.rect(bx, by, w, h); cx.fill(); cx.stroke();
  cx.textAlign = "left"; cx.font = "bold 12px sans-serif"; cx.fillStyle = "#c8f0a0"; cx.fillText(npcSay.who, bx + 10, by + 16);
  cx.font = "13px sans-serif"; cx.fillStyle = "#f0f0f4"; rows.forEach((r, i) => cx.fillText(r, bx + 10, by + 34 + i * 17));
}
function drawItem(it) {
  if (it.kind === "lore") { drawLoreItem(it); return; }
  if (it.kind === "npc") { drawNpc(it); return; }  if (it.kind === "bombitem" || it.kind === "magnetitem") { const bob = Math.sin(performance.now() / 200) * 2; cx.fillStyle = it.kind === "bombitem" ? "rgba(255,120,60,0.25)" : "rgba(120,200,255,0.25)"; cx.beginPath(); cx.arc(it.x, it.y, 15, 0, TAU); cx.fill(); cx.font = "20px sans-serif"; cx.textAlign = "center"; cx.fillText(it.kind === "bombitem" ? "💣" : "🧲", it.x, it.y + 7 + bob); return; }
  if (it.kind === "fuse") { const blink = Math.floor(it.t * 8) % 2; cx.fillStyle = `rgba(255,60,40,${0.12 + 0.12 * blink})`; cx.strokeStyle = "rgba(255,80,60,0.9)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.stroke(); cx.font = "24px sans-serif"; cx.textAlign = "center"; cx.fillText("💣", it.x, it.y + 8); cx.font = "bold 13px sans-serif"; cx.fillStyle = "#fff"; cx.fillText(Math.max(0, it.t).toFixed(1), it.x, it.y - 18); return; }
  if (it.kind === "reroll") { const ok = P.coins >= REROLL.coins && R.crystals >= REROLL.crystals, t = performance.now() / 600; cx.fillStyle = "rgba(122,232,255,0.15)"; cx.strokeStyle = ok ? "#7ae8ff" : "#888"; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r, t, t + TAU * 0.8); cx.stroke(); cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.font = "18px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText("🔄", it.x, it.y + 6); cx.font = "bold 12px sans-serif"; cx.fillStyle = ok ? "#7ae8ff" : "#ff6a6a"; cx.fillText(`💰${REROLL.coins} 💎${REROLL.crystals}`, it.x, it.y + 36); return; }
  if (it.kind === "safe") { cx.fillStyle = "rgba(90,255,140,0.22)"; cx.strokeStyle = "rgba(120,255,160,0.95)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.stroke(); cx.font = "bold 12px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#c8ffd8"; cx.fillText("安全", it.x, it.y + 4); return; }
  if (it.kind === "nuke") { cx.fillStyle = `rgba(255,40,30,${0.08 + 0.18 * (1 - Math.max(0, it.t) / 2.2) + 0.06 * Math.sin(performance.now() / 70)})`; cx.fillRect(0, 0, VW, VH); cx.font = "bold 26px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(`☢ ${Math.max(0, it.t).toFixed(1)}`, VW / 2, 60); return; }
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
  if (e.shield > 0) { cx.strokeStyle = "rgba(122,208,255,0.9)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(e.x, e.y, e.r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, e.shield / (e.maxShield || e.shield))); cx.stroke(); }
  if (e.bz) { cx.strokeStyle = `rgba(255,60,60,${0.5 + 0.4 * Math.sin(performance.now() / 90)})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 2, 0, TAU); cx.stroke(); }
  if (e.hasteT > 0) { cx.fillStyle = "#ffb84a"; cx.font = "10px sans-serif"; cx.textAlign = "center"; cx.fillText("»", e.x + e.r + 4, e.y); }
  if (e.curse) { cx.fillStyle = "rgba(160,60,200,0.5)"; cx.beginPath(); cx.arc(e.x, e.y + e.r * 0.6, e.r * 0.8, 0, TAU); cx.fill(); }
  const supIc = { heal: "✚", horn: "♪", alarm: "◉" }[DATA.enemies[e.type]?.support];
  if (supIc && !e.boss) { cx.font = "bold 16px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText(supIc, e.x + 1, e.y + 6); cx.fillStyle = DATA.enemies[e.type].color; cx.fillText(supIc, e.x, e.y + 5); }
  if (e.boss && (e.inv ?? 0) > 0) { cx.strokeStyle = "rgba(255,255,255,0.8)"; cx.lineWidth = 4; cx.beginPath(); cx.arc(e.x, e.y, e.r + 10, 0, TAU); cx.stroke(); }
}
// 11-29 光劍 swing: blade sweeps across the arc over 160 ms (alternating direction) and leaves a crescent trail
function swingPose(w) {
  if (!w.melee || !P.swingAt) return { off: 0, t: 1 };
  const t = (performance.now() - P.swingAt) / 160, dir = (P.swingN & 1) ? 1 : -1;
  if (t >= 1 || t < 0) return { off: 0, t: 1, dir };
  const e = 1 - (1 - t) * (1 - t) * (1 - t);   // ease-out
  return { off: dir * (-w.arc / 2 + w.arc * e) * 0.9, t, dir };
}
function drawSwingTrail(w, sw) {
  if (sw.t >= 1) return;
  const R2 = w.melee * Math.sqrt(P.sizeMul || 1) * (P.meleeMul ?? 1), a0 = P.aim - sw.dir * w.arc / 2 * 0.9, a1 = P.aim + sw.off;
  cx.save(); cx.globalAlpha = 0.55 * (1 - sw.t); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = 14;
  cx.beginPath(); cx.arc(P.x, P.y, R2, Math.min(a0, a1), Math.max(a0, a1)); cx.arc(P.x, P.y, R2 * 0.55, Math.max(a0, a1), Math.min(a0, a1), true); cx.closePath(); cx.fill();
  cx.globalAlpha = 0.9 * (1 - sw.t); cx.strokeStyle = "#ffffff"; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y, R2 * 0.95, Math.min(a0, a1), Math.max(a0, a1)); cx.stroke();
  cx.restore();
}
function drawPlayer() {
  if (PL.length > 1) {   // co-op marker: colored ring + name; downed players are a grey ghost
    cx.strokeStyle = P.col; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(P.x, P.y + 13, 15, 6, 0, 0, TAU); cx.stroke();
    cx.font = "bold 11px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText(P.name, P.x + 1, P.y - 29); cx.fillStyle = P.col; cx.fillText(P.name, P.x, P.y - 30);
    if (P.down) { cx.globalAlpha = 0.45; const ps = spr("player/player_hurt") || spr("player/player_idle"); if (ps) blit(ps, P.x, P.y, 0, 46, P.face < 0, tinted(ps, "#8a8a9a")); else { cx.fillStyle = "#666"; cx.beginPath(); cx.arc(P.x, P.y, P.r, 0, TAU); cx.fill(); } cx.globalAlpha = 1; cx.fillStyle = "#ff8a8a"; cx.fillText("倒下", P.x, P.y + 32); return; }
  }
  if (P.inv > 0 && Math.floor(performance.now() / 70) % 2) return;
  const w = weapon();
  const moving = P.mx || P.my, pose = P.rollT > 0 ? "roll" : P.inv > 0 && spr("player/player_hurt") ? "hurt" : moving ? "walk" : "idle";
  const ps = (P.skin && P.skin !== "explorer" && spr(`player/skin_${P.skin}_${pose}`)) || spr("player/player_" + pose);
  { const au = SKINS[P.skin]?.fx?.aura; if (au) { const t = performance.now() / 1000, g = cx.createRadialGradient(P.x, P.y, 4, P.x, P.y, 34); g.addColorStop(0, `rgba(${au},${0.18 + 0.06 * Math.sin(t * 3)})`); g.addColorStop(1, `rgba(${au},0)`); cx.fillStyle = g; cx.beginPath(); cx.arc(P.x, P.y, 34, 0, TAU); cx.fill(); if (P.skin === "lantern" && Math.random() < 0.08) parts.push({ x: P.x + (Math.random() - 0.5) * 30, y: P.y - 6, vx: (Math.random() - 0.5) * 20, vy: -15, life: 1.2, c: "#e8ff90", s: 3, sh: "firefly" }); } }
  if (ps) {
    const dw = 46, dh = dw * ps.h / ps.w;
    cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 12, 5, 0, 0, TAU); cx.fill();
    blit(ps, P.x, P.y + 12 - dh * (21 / ps.h) + dh / 2, P.rollT > 0 ? Math.max(0, Math.floor((0.24 - (P.rollT % 0.24)) / 0.24 * ps.frames)) % ps.frames : animF(moving ? 10 : 3), dw, P.face < 0);
    const ws = spr("weapons/" + P.weapons[P.wi]), sw = swingPose(w);
    drawSwingTrail(w, sw);
    if (ws) { cx.save(); cx.translate(P.x, P.y + 2); cx.rotate(P.aim + sw.off); if (Math.cos(P.aim) < 0) cx.scale(1, -1); const ww = ws.w * 2, wh = ws.h * 2; if (w.melee) { cx.shadowColor = w.color; cx.shadowBlur = 10; } cx.drawImage(ws.img, 0, 0, ws.w, ws.h, 6 - 4, -wh / 2, ww, wh); cx.restore(); cx.shadowBlur = 0; }
    else { cx.save(); cx.translate(P.x, P.y + 2); cx.rotate(P.aim); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = 8; cx.fillRect(6, -3, 20, 6); cx.restore(); cx.shadowBlur = 0; }
    if (P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y, P.r + 7, 0, TAU); cx.stroke(); }
    if (P.buffT > 0) { cx.strokeStyle = "rgba(184,168,255,0.7)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y, P.r + 10, 0, TAU); cx.stroke(); }
    return;
  }
  cx.save(); cx.translate(P.x, P.y);
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(0, 12, 12, 5, 0, 0, TAU); cx.fill();
  cx.fillStyle = P.buffT > 0 ? "#b8a8ff" : "#4a8aff"; cx.beginPath(); cx.arc(0, 0, P.r, 0, TAU); cx.fill();   // body
  cx.fillStyle = "#e8eeff"; cx.beginPath(); cx.arc(P.face * 3, -3, 7, 0, TAU); cx.fill();                    // helmet visor
  cx.fillStyle = "#1a2a4a"; cx.fillRect(P.face * 3 - 1, -6, 6 * P.face, 4);
  const sw0 = swingPose(w); if (w.melee) { cx.translate(-P.x, -P.y); drawSwingTrail(w, sw0); cx.translate(P.x, P.y); }
  cx.rotate(P.aim + sw0.off); cx.fillStyle = w.color; if (w.melee) { cx.shadowColor = w.color; cx.shadowBlur = 10; cx.fillRect(8, -2, 34, 4); cx.shadowBlur = 0; cx.fillStyle = "#888"; cx.fillRect(4, -4, 6, 8); } else cx.fillRect(8, -3, 18, 6);   // gun / blade
  cx.restore();
  if (P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(P.x, P.y, P.r + 5, 0, TAU); cx.stroke(); }
}
function drawHud() {
  // hearts + shield
  cx.font = "18px sans-serif"; cx.textAlign = "left";
  const hF = spr("ui/heart_full"), hE = spr("ui/heart_empty"), sF = spr("ui/shield_full"), sE = spr("ui/shield_empty");
  const compact = (n, cur, full, emp, y, ch, col) => { if (full) blit(full, 18, y, 0, 16); else { cx.fillStyle = col; cx.fillText(ch, 10, y + 6); } cx.font = "bold 14px sans-serif"; cx.fillStyle = col; cx.fillText(`${Math.max(0, Math.ceil(cur))} / ${n}`, 32, y + 5); cx.font = "18px sans-serif"; };   // 11-29 endless: long heart rows ran off the screen
  if (P.maxHp > 14) compact(P.maxHp, P.hp, hF, hE, 18, "♥", "#ff4a6a");
  else if (hF && hE) for (let i = 0; i < P.maxHp; i++) blit(i < P.hp ? hF : hE, 18 + i * 18, 18, 0, 16);
  else for (let i = 0; i < P.maxHp; i++) { cx.fillStyle = i < P.hp ? "#ff4a6a" : "#442530"; cx.fillText("♥", 10 + i * 18, 24); }
  if (P.maxShield > 14) compact(P.maxShield, P.shield, sF, sE, 38, "⬡", "#7ad0ff");
  else if (sF && sE) for (let i = 0; i < P.maxShield; i++) blit(i < P.shield ? sF : sE, 18 + i * 18, 38, 0, 16);
  else for (let i = 0; i < P.maxShield; i++) { cx.fillStyle = i < P.shield ? "#7ad0ff" : "#223040"; cx.fillText("⬡", 10 + i * 18, 44); }
  cx.font = "bold 14px sans-serif"; cx.fillStyle = "#ffd25a"; cx.fillText(`💰 ${P.coins}`, 10, 66); cx.fillStyle = "#7ae8ff"; cx.fillText(`💎 ${Math.floor(R.crystals)}`, 80, 66);
  const w = weapon(); cx.fillStyle = w.color; cx.fillText(`🔫 ${w.name}${P.weapons.length > 1 ? `  (${P.wi + 1}/2)` : ""}`, 10, 86);
  // 11-29 endless: relics stack (same relic many times) -> show "icon×n" and wrap inside 300 px instead of one endless line
  cx.fillStyle = "#aaa"; cx.font = "12px sans-serif";
  let ry = 104; { const cnt = new Map(); for (const k of P.relics) cnt.set(k, (cnt.get(k) ?? 0) + 1); let x = 10;
    for (const [k, n] of cnt) { const t = DATA.relics[k].icon + (n > 1 ? "×" + n : ""), tw = cx.measureText(t).width; if (x > 10 && x + tw > 310) { x = 10; ry += 15; } cx.fillText(t, x, ry); x += tw + 7; } }
  const hy = ry - 104;   // extra height used by wrapped relic rows
  if (P.slowT > 0 && !P.frostImmune) { cx.fillStyle = "#9adfff"; cx.fillText("❄ 緩速中", 10, 124 + hy); }
  if (P.curseT > 0) { cx.fillStyle = "#d8a8ff"; cx.fillText(`☠ 詛咒：射速 -40%（${P.curseT.toFixed(1)}）`, 10, 140 + hy); }
  { const cw = NET.role === "guest" ? R.curseWave : room.curse && !room.cleared ? room.wave : 0; if (cw) { cx.textAlign = "center"; cx.font = "bold 14px sans-serif"; cx.fillStyle = "#d8a8ff"; cx.fillText(`☠ 詛咒房 第 ${cw} / 3 波`, VW / 2, 40); cx.textAlign = "left"; cx.font = "12px sans-serif"; } }
  if (PL.length > 1) { cx.font = "bold 12px sans-serif"; let yy = 158 + hy; for (const q of PL) { if (q === ME) continue; cx.fillStyle = q.col; cx.fillText(`${q.name} ${q.down ? "☠ 倒下" : "♥".repeat(Math.max(0, q.hp)) + (q.shield > 0 ? " ⬡" + q.shield : "")}`, 10, yy); yy += 16; } }
  { const c = DATA.chars[P.char]; if (c?.skill) { cx.font = "bold 13px sans-serif"; cx.fillStyle = c.color; const st = P.skillT > 0 ? `生效中 ${P.skillT.toFixed(1)}s` : P.skillCd > 0 ? `冷卻 ${P.skillCd.toFixed(1)}s` : "就緒！"; cx.fillText(`${c.icon} ${c.skill}${isTouch ? "" : " [R]"}：${st}${P.pet ? `　森靈 ${Math.max(0, Math.ceil(P.pet.hp))}/${P.pet.maxHp}` : ""}`, 10, VH - 12); cx.font = "12px sans-serif"; }
    const sb = $("bSkill"); if (sb) { sb.style.display = c?.skill ? "flex" : "none"; sb.classList.toggle("cd", P.skillCd > 0 && !(P.skillT > 0)); sb.textContent = P.skillCd > 0 && !(P.skillT > 0) ? Math.ceil(P.skillCd) + "" : c?.skill ? c.skill.slice(0, 2) : ""; } }
  if (P.rollCdT > 0) { cx.fillStyle = "#7ad0ff"; cx.fillRect(10, ry + 6, 50 * (1 - P.rollCdT / (0.9 * P.rollCd)), 3); }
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
  cx.textAlign = "right"; cx.font = "12px sans-serif"; cx.fillStyle = "#ccc"; cx.fillText(`[${DF().name}] ${R.endless ? "∞ " : ""}第 ${R.depth} 層 ${DATA.floors[R.floor].name}${R.endless ? ` 第${R.loop + 1}輪` : ""}${R.mult > 1 ? `  結晶×${R.mult.toFixed(2)}` : ""}`, VW - 8, 9 * S + 26);
  // boss bar
  const boss = enemies.find((e) => e.boss);
  if (boss) { const by = isTouch ? 56 : 24, f = clamp(boss.hp / boss.maxHp, 0, 1); cx.fillStyle = "rgba(0,0,0,0.65)"; cx.fillRect(VW / 2 - 200, by, 400, 16); cx.fillStyle = boss.d.color; cx.fillRect(VW / 2 - 198, by + 2, 396 * f, 12); cx.strokeStyle = "rgba(255,255,255,0.5)"; cx.lineWidth = 1; for (const t of [0.66, 0.33]) { cx.beginPath(); cx.moveTo(VW / 2 - 198 + 396 * t, by + 1); cx.lineTo(VW / 2 - 198 + 396 * t, by + 15); cx.stroke(); } cx.font = "bold 13px sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText(`${boss.name}　${Math.ceil(f * 100)}%`, VW / 2 + 1, by - 4 + 1); cx.fillStyle = "#fff"; cx.fillText(`${boss.name}　${Math.ceil(f * 100)}%`, VW / 2, by - 4); }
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
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  tick(dt);
  requestAnimationFrame(frame);
}
function tick(dt) {
  toastTick(dt);
  if (NET.role === "guest") { if (R && !["lobby", "mp", "over"].includes(state)) guestTick(dt); }
  else if (simOn()) { if (hitstop > 0) { hitstop -= dt; dt *= 0.2; } update(dt); }
  if (NET.role === "host") hostNet(dt);
  if (R && room?.grid && floorMap && ME && !["lobby", "mp"].includes(state)) { P = ME; draw(); } else { cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH); }
}
renderLobby(); setState("lobby"); requestAnimationFrame(frame); accInit();
if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__abyss = { goCurse() { const c = [...floorMap.values()].find((q) => q.curse); if (c) goRoom(c, null); return !!c; }, addEnemy(t, x, y, o) { return addEnemy(t, x, y, Math.random, o); }, goTrapRoom() { const c = [...floorMap.values()].find((q) => q.type === "normal" && q.grid.some((r) => r.includes(4) || r.includes(5))); if (c) goRoom(c, null); return !!c; }, spawn(type, x, y) { const e = addEnemy(type, x, y, Math.random, { noElite: true }); e.spawn = 0; return e; }, boss() { spawnBoss(); enemies[enemies.length - 1].spawn = 0; room.cleared = false; }, enterFloor(d) { enterFloor(d); }, giveRelic(id) { giveRelic(id, true); }, floorKind(x, y) { return floorKind(x, y); }, get temps() { return temps; }, step(dt) { if (state === "play") update(dt); if (R && room) draw(); }, hurt(e, n, src) { damageEnemy(e, n, false, !!src); }, clearRoom() { enemies.length = 0; room.cleared = true; bullets = []; }, setT(t) { R.t = t; }, setAuto() { usingMouse = false; }, get floorMap() { return floorMap; }, get pickups() { return pickups; }, get P() { return P; }, get R() { return R; }, get enemies() { return enemies; }, get room() { return room; }, startRun, setState, interact, floorDone, get state() { return state; }, tick, endRun, doAct, mpHost, mpJoin, mpStartRun, get NET() { return NET; }, get PL() { return PL; }, get ME() { return ME; }, get bullets() { return bullets; }, playFx, renderSkins, rubies, ownedSkin, get parts() { return parts; }, lorePlanFloor, loreGain, npcTalk, goRoom, statsNow, achDone, runStats, campSetup, get meta() { return meta; }, renderJournal, renderAch, openPanel, saveRun, resumeRun, breakCrate, get drones() { return drones; }, get lines() { return lines; }, snap() { return makeSnap(); }, goShop() { const c = [...floorMap.values()].find((q) => q.type === "shop"); if (c) goRoom(c, null); return !!c; } };   // test hook
})();
