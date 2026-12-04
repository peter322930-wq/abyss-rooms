import { CTRL, G, RH, RW, T, TAU, VH, VW, animF, blit, clamp, cx, fillTextIc, setCx, spr, tinted } from './00_setup.js';
import { withP } from './04_run.js';
import { floorKind, locked } from './05_rooms.js';
import { isDoorTile } from './06a_collision.js';
import { drawPortals, orbPos } from './06b_weapons.js';
import { drawPet } from './08_player.js';
import { drawPart } from './10_skins.js';
import { drawEnemy, drawItem, drawPlayer, drawStoryFx } from './14b_draw_entities.js';
import { drawHud } from './14c_draw_hud.js';
import { anaErr } from './14d_analytics.js';
import { modDraw } from './16_mods.js';
// ---------------------------------------------------------------- draw
function draw() {
  const F = DATA.floors[G.R.floor];
  cx.save();
  { const sm = DATA.feel.shakeMul[CTRL.shake] ?? 1, s = G.shake * sm; if (s > 0) cx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }   /* 12-03 畫面震動設定 強／中／關 */
  // 12-02 手機順暢度：地板、牆、木箱、裝飾、四周暗角每間房只畫一次存起來（BGC），之後每格只貼一張圖；會動的岩漿格照常即時畫
  const st = "tiles/s" + G.R.floor + "_", pixFloor = spr(st + "floor_0");
  const key = roomKey(pixFloor); if (BGC.key !== key) bakeRoom(F, st, pixFloor, key);
  cx.drawImage(BGC.cv, 0, 0, VW, VH);
  for (const [x, y] of BGC.lava) { const px = x * T, py = y * T; if (pixFloor && drawPixTile(st, 5, x, y, px, py)) continue; drawLavaTile(px, py, floorKind(px + 20, py + 20)); }
  for (const t of G.temps) { const px = t.tx * T, py = t.ty * T; const tk = t.kind === "frost" ? "tiles/s2_ice" : "tiles/s3_lava"; let tf = animF(5), ts = t.warn > 0 ? null : spr(tk); if (!ts && t.warn <= 0 && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } if (ts) { cx.drawImage(ts.img, (tf % ts.frames) * ts.w, 0, ts.w, ts.h, px, py, T, T); continue; } if (t.warn > 0) { cx.strokeStyle = t.kind === "lava" ? "rgba(255,140,60,0.9)" : "rgba(180,230,255,0.9)"; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); } else if (t.kind === "frost") { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); } else drawLavaTile(px, py, "lava"); }
  drawTorches();
  if (!lowVisuals()) { drawAmbient(F); drawRoomLighting(F); }
  // pickups
  for (const it of G.pickups) drawItem(it);
  drawPortals();   /* 12-04 傳送槍 */
  drawStoryFx();
  // enemies
  for (const e of G.enemies) { cx.save(); try { drawEnemy(e); } catch (err) { anaErr("drawEnemy:" + (e.type || "?"), err); } cx.restore(); }   // 12-03 單隻怪畫壞了只跳過那隻
  // players (co-op: everyone; the local player last so it is on top)
  for (const p of G.PL) if (p !== G.ME) withP(p, drawPlayer);
  if (G.ME) withP(G.ME, drawPlayer);
  for (const p of G.PL) if (p.pet) drawPet(p.pet);
  // bullets
  const bpP = spr("fx/bullet_player"), bpE = spr("fx/bullet_enemy"), bpF = spr("fx/bullet_frost");
  for (const b of G.bullets) { const bs = b.own === "e" ? (b.slow ? bpF || bpE : bpE) : bpP; if (bs) { if (b.own === "e") blit(bs, b.x, b.y, animF(10), b.r * 2.6); else { blit(bs, b.x, b.y, animF(10), b.r * 2.8, false, tinted(bs, b.color)); blit(bs, b.x, b.y, animF(10), b.r * 1.4); } continue; } cx.fillStyle = b.color; cx.shadowColor = b.color; cx.shadowBlur = 8; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
  cx.shadowBlur = 0;
  for (const l of G.lines) if (l.w) {   // 11-29 laser beam: glow + core
    const al = Math.min(1, l.life * 7); cx.lineCap = "round"; cx.strokeStyle = l.c;
    cx.globalAlpha = al * 0.35; cx.lineWidth = l.w * 2; cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1); cx.stroke();
    cx.globalAlpha = al; cx.lineWidth = l.w; cx.stroke(); cx.strokeStyle = "#fff"; cx.lineWidth = Math.max(2, l.w * 0.35); cx.stroke();
    cx.globalAlpha = 1; cx.lineCap = "butt";
  }
  for (const d of G.drones) {   // 11-29 electro shuriken: spinning 4-point star with a zap ring
    const a = performance.now() / 90, blink = d.life < 2 && Math.floor(d.life * 8) % 2 === 0;
    cx.save(); cx.translate(d.x, d.y); cx.globalAlpha = blink ? 0.4 : 1;
    cx.strokeStyle = "rgba(90,216,255,0.35)"; cx.lineWidth = 1; cx.beginPath(); cx.arc(0, 0, 16 + Math.sin(a) * 2, 0, TAU); cx.stroke();
    const ss = spr("weapons/shuriken");   /* 12-03 改用像素手裡劍圖 */
    if (ss) { cx.rotate(a); cx.shadowColor = "#5ad8ff"; cx.shadowBlur = 8; cx.imageSmoothingEnabled = false; cx.drawImage(ss.img, 0, 0, ss.w, ss.h, -15, -15, 30, 30); cx.restore(); cx.shadowBlur = 0; continue; }
    cx.rotate(a); cx.fillStyle = "#5ad8ff"; cx.shadowColor = "#5ad8ff"; cx.shadowBlur = 10; cx.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 13, b = i * Math.PI / 4; i ? cx.lineTo(Math.cos(b) * r, Math.sin(b) * r) : cx.moveTo(r, 0); }
    cx.closePath(); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(0, 0, 3, 0, TAU); cx.fill(); cx.restore(); cx.shadowBlur = 0;
  }
  modDraw(cx);   // 12-03 積木模組的友方單位
  for (const p of G.PL) if (p.orbT > 0 && p.orbN) {   // 11-29 orbit staff orbs
    const blink = p.orbT < 2 && Math.floor(p.orbT * 8) % 2 === 0;
    const os = spr("fx/light_orb");   /* 12-03 像素光球圖，底下留一圈柔光 */
    for (let i = 0; i < p.orbN; i++) { const o = orbPos(p, i), rr = p.orbRr || 10; cx.globalAlpha = blink ? 0.45 : 1; if (os) { const g = cx.createRadialGradient(o.x, o.y, 0, o.x, o.y, rr * 1.8); g.addColorStop(0, "rgba(255,230,90,0.35)"); g.addColorStop(1, "rgba(255,230,90,0)"); cx.fillStyle = g; cx.beginPath(); cx.arc(o.x, o.y, rr * 1.8, 0, TAU); cx.fill(); blit(os, o.x, o.y, animF(6), rr * 2.6); continue; } cx.fillStyle = "#fff27a"; cx.shadowColor = "#fff27a"; cx.shadowBlur = 16; cx.beginPath(); cx.arc(o.x, o.y, p.orbRr || 10, 0, TAU); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(o.x, o.y, (p.orbRr || 10) / 2, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  }
  for (const l of G.lines) if (!l.w) { cx.strokeStyle = l.c; cx.lineWidth = 3; cx.globalAlpha = Math.min(1, l.life * 6); cx.beginPath(); cx.moveTo(l.x0, l.y0); const mx = (l.x0 + l.x1) / 2 + (Math.random() - 0.5) * 20, my = (l.y0 + l.y1) / 2 + (Math.random() - 0.5) * 20; cx.lineTo(mx, my); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.globalAlpha = 1; }
  for (const p of G.parts) { cx.globalAlpha = clamp(p.life * 3, 0, 1); cx.fillStyle = p.c; if (p.sh) drawPart(p); else cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  cx.globalAlpha = 1;
  cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center";
  for (const t of G.texts) { cx.globalAlpha = clamp(t.life * 2, 0, 1); cx.fillStyle = "#000"; fillTextIc(t.t, t.x + 1, t.y + 1, 14); cx.fillStyle = t.c; fillTextIc(t.t, t.x, t.y, 14); }
  cx.globalAlpha = 1;
  cx.restore();
  feelFx();
  drawHud();
  if (G.fade > 0) { cx.fillStyle = `rgba(0,0,0,${G.fade * 4})`; cx.fillRect(0, 0, VW, VH); }
}
// 12-02 靜態房間圖層快取：房間、門鎖狀態、木箱有沒有被打破、像素圖載好了沒、畫質、解析度，任何一個變了才重畫
const BGC = { cv: null, ctx: null, key: "", lava: [], torches: [], amb: [] };
function roomKey(pix) {
  const g = G.room.grid; let h = 0;
  for (let y = 0; y < RH; y++) { const r = g[y]; for (let x = 0; x < RW; x++) h = (Math.imul(h, 31) + r[x]) | 0; }
  return `${G.R.floor}|${G.R.depth}|${G.room.x},${G.room.y}|${locked() ? 1 : 0}|${h}|${pix ? 1 : 0}|${lowVisuals() ? 1 : 0}|${cx.canvas.width}x${cx.canvas.height}`;
}
function bakeRoom(F, st, pixFloor, key) {
  const main = cx, W = main.canvas.width, H = main.canvas.height;
  if (!BGC.cv) { BGC.cv = document.createElement("canvas"); BGC.ctx = BGC.cv.getContext("2d"); }
  if (BGC.cv.width !== W || BGC.cv.height !== H) { BGC.cv.width = W; BGC.cv.height = H; }
  const c = BGC.ctx; c.setTransform(W / VW, 0, 0, H / VH, 0, 0); c.imageSmoothingEnabled = false; c.clearRect(0, 0, VW, VH);
  setCx(c);
  try {
    cx.fillStyle = F.floor; cx.fillRect(0, 0, VW, VH);
    BGC.lava = [];
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const v = G.room.grid[y][x], px = x * T, py = y * T;
      if (v === 5) { BGC.lava.push([x, y]); continue; }   // 岩漿格會動，留給每格即時畫
      if (pixFloor && drawPixTile(st, v, x, y, px, py)) continue;
      if (v === 0) { if ((x + y) % 2) { cx.fillStyle = "rgba(255,255,255,0.025)"; cx.fillRect(px, py, T, T); } if (isDoorTile(x, y)) { cx.fillStyle = locked() ? "#8a2a2a" : F.accent; cx.fillRect(px + 2, py + 2, T - 4, T - 4); } continue; }
      if (v === 1) { cx.fillStyle = F.wall; cx.fillRect(px, py, T, T); cx.fillStyle = "rgba(0,0,0,0.25)"; cx.fillRect(px, py + T - 8, T, 8); cx.fillStyle = "rgba(255,255,255,0.06)"; cx.fillRect(px, py, T, 4); }
      if (v === 2) { cx.fillStyle = "#b07a3a"; cx.fillRect(px + 5, py + 5, T - 10, T - 10); cx.strokeStyle = "#4a3418"; cx.lineWidth = 3; cx.strokeRect(px + 5, py + 5, T - 10, T - 10); cx.beginPath(); cx.moveTo(px + 5, py + 5); cx.lineTo(px + T - 5, py + T - 5); cx.stroke(); crateMark(px, py); }
      if (v === 3) { cx.fillStyle = "#07070c"; cx.fillRect(px + 2, py + 2, T - 4, T - 4); }
      if (v === 4) { cx.fillStyle = "#a8dcf0"; cx.globalAlpha = 0.55; cx.fillRect(px + 1, py + 1, T - 2, T - 2); cx.globalAlpha = 1; cx.strokeStyle = "rgba(255,255,255,0.7)"; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(px + 8, py + 30); cx.lineTo(px + 20, py + 12); cx.lineTo(px + 32, py + 28); cx.moveTo(px + 14, py + 22); cx.lineTo(px + 26, py + 22); cx.stroke(); }
    }
    drawRoomDecor(F);
    if (!lowVisuals()) {   // 四周暗角（以前每格畫一次全畫面的漸層）
      cx.save(); cx.globalCompositeOperation = "multiply";
      const shade = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .22, VW / 2, VH / 2, Math.max(VW, VH) * .72);
      shade.addColorStop(0, "rgba(255,255,255,.96)"); shade.addColorStop(1, "rgba(28,25,42,.58)"); cx.fillStyle = shade; cx.fillRect(0, 0, VW, VH); cx.restore();
    }
  } finally { setCx(main); }
  BGC.torches = torchSpots();
  BGC.amb = []; for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const v = G.room.grid[y][x]; if (v === 5 || (v === 0 && hashRoom(x, y, 7) < 0.025)) BGC.amb.push([x, y]); }
  BGC.key = key;
}
// 12-02 火把／玩家的光：先畫好一張光暈圖，之後縮放貼上（以前每盞燈每格都新建一個漸層）
let GLOW = null;
function glowImg() {
  if (GLOW) return GLOW;
  GLOW = document.createElement("canvas"); GLOW.width = GLOW.height = 128; const g = GLOW.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 1.5, 64, 64, 64); gr.addColorStop(0, "rgba(255,205,130,1)"); gr.addColorStop(1, "rgba(255,155,70,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return GLOW;
}
// 12-01 地牢裝飾＋環境動畫＋光影（Codex 初版，Claude 補：每間房不同、火把本體、熔岩氣泡）
function hashRoom(x, y, salt = 0) { let h = (x * 374761393 + y * 668265263 + G.R.floor * 1442695041 + salt * 1274126177 + ((G.room?.x ?? 0) * 92821 + (G.room?.y ?? 0) * 68917 + (G.R.depth ?? 0) * 7919) * 2654435761) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function lowVisuals() { return G.autoLow || (typeof CTRL !== "undefined" && CTRL.quality === "low"); }
function drawRoomDecor(F) {
  const floor = G.R.floor;
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const v = G.room.grid[y][x], r = hashRoom(x, y);
    if (v === 1 && r < 0.19) { const px = x * T, py = y * T; cx.strokeStyle = floor === 2 ? "rgba(170,225,255,.28)" : floor === 4 ? "rgba(190,170,255,.28)" : "rgba(12,15,12,.48)"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(px + 9 + Math.floor(r * 20), py + 5); cx.lineTo(px + 15, py + 13); cx.lineTo(px + 12, py + 20); cx.stroke(); }
    if (v !== 0 || r > 0.12) continue;
    const px = x * T, py = y * T;
    if (floor === 1) { cx.fillStyle = "rgba(86,135,68,.25)"; cx.fillRect(px + 7, py + 8, 10, 4); cx.fillRect(px + 12, py + 5, 7, 3); }
    else if (floor === 2) { cx.fillStyle = "rgba(160,220,245,.26)"; cx.fillRect(px + 8, py + 8, 3, 2); cx.fillRect(px + 22, py + 18, 2, 2); }
    else if (floor === 3) { cx.fillStyle = "rgba(255,105,40,.18)"; cx.fillRect(px + 8, py + 10, 7, 3); }
    else { cx.fillStyle = "rgba(185,165,255,.19)"; cx.fillRect(px + 10, py + 12, 5, 3); }
    if (r < 0.035) { cx.fillStyle = floor === 2 ? "#9cc9d2" : floor === 4 ? "#b7a6c7" : "#827b67"; cx.fillRect(px + 25, py + 27, 4, 2); cx.fillRect(px + 29, py + 28, 3, 1); }
  }
}
function drawAmbient(F) {
  const sec = performance.now() / 1000, floor = G.R.floor;
  for (const [x, y] of BGC.amb) {   // 12-02 只跑會動的格子（烘焙時挑好）
    if (G.room.grid[y][x] === 5) { const r5 = hashRoom(x, y, 11), ph = (sec * 0.7 + r5 * 5) % 1, bx = x * T + 8 + Math.floor(r5 * 22), by = y * T + 10 + Math.floor((r5 * 97) % 20);   // 熔岩氣泡：慢慢鼓起、破掉冒一點火星
      if (ph < 0.8) { const s = 1 + Math.floor(ph * 5); cx.fillStyle = "rgba(255,190,80,.85)"; cx.fillRect(bx - (s >> 1), by - (s >> 1), s, s); cx.fillStyle = "rgba(255,240,170,.9)"; cx.fillRect(bx - (s >> 1), by - (s >> 1), 1, 1); }
      else { const k = (ph - 0.8) * 5; cx.fillStyle = `rgba(255,210,110,${1 - k})`; cx.fillRect(bx - 3, by - Math.round(k * 8), 1, 1); cx.fillRect(bx + 2, by - Math.round(k * 10), 1, 1); cx.fillRect(bx, by - Math.round(k * 12), 1, 1); }
      continue; }
    if (G.room.grid[y][x] !== 0) continue;
    const r = hashRoom(x, y, 7), px = x * T, py = y * T;
    if (floor === 1 && r < 0.018) { const sway = Math.sin(sec * 1.4 + r * 50) * 3; cx.fillStyle = "#4b8a45"; cx.fillRect(Math.round(px + 18 + sway), py + 2, 3, 12); cx.fillRect(Math.round(px + 21 + sway), py + 9, 4, 2); }
    if (floor === 2 && r < 0.025) { const gl = .45 + .45 * Math.sin(sec * 4 + r * 60); cx.globalAlpha = gl; cx.fillStyle = "#dcfaff"; cx.fillRect(px + 10, py + 9, 2, 2); cx.fillRect(px + 8, py + 10, 6, 1); cx.globalAlpha = 1; }
    if (floor === 3 && r < 0.016) { const pulse = Math.max(0, Math.sin(sec * 2.1 + r * 90)); cx.fillStyle = `rgba(255,${Math.floor(110 + pulse * 100)},50,${.35 + pulse * .5})`; cx.fillRect(px + 14, py + 17 - Math.floor(pulse * 3), 4, 3); }
    if (floor === 4 && r < 0.02) { const drift = Math.sin(sec * .6 + r * 60) * 5; cx.globalAlpha = .3 + .2 * Math.sin(sec + r * 40); cx.fillStyle = "#c8baff"; cx.fillRect(Math.round(px + 18 + drift), Math.round(py + 18 + Math.sin(sec + r * 20) * 4), 4, 3); cx.globalAlpha = 1; }
    if (r < .008) { const dx = (sec * 7 + r * 100) % T; cx.fillStyle = "rgba(220,220,205,.22)"; cx.fillRect(Math.floor(px + dx), Math.floor(py + (r * 73) % T), 1, 1); }
  }
}
// 牆上的火把位置（朝下那面牆、固定雜湊）；本體在 drawTorches 畫（低畫質也畫，只是火焰不閃）
function torchSpots() {   // 上方那排牆：每 5 格一支（起點每間房不同），門的旁邊不放
  const g = G.room.grid, L = [], off = Math.floor(hashRoom(0, 0, 21) * 5);
  for (let y = 0; y < Math.min(3, RH - 1); y++) for (let x = 2; x < RW - 2; x++) if (g[y][x] === 1 && g[y + 1][x] !== 1 && (x + off) % 5 === 0 && !isDoorTile(x, y) && !isDoorTile(x - 1, y) && !isDoorTile(x + 1, y)) L.push([x * T + 20, y * T + 22, hashRoom(x, y, 20) * TAU]);
  return L;
}
function drawTorches() {
  const sec = lowVisuals() ? 0 : performance.now() / 1000, flameC = G.R.floor === 2 ? ["#7ad0ff", "#e0fbff"] : G.R.floor === 4 ? ["#b48aff", "#f0e0ff"] : ["#ff8a2a", "#ffe07a"];
  for (const [x, y, ph] of BGC.torches) {
    cx.fillStyle = "#2a1c10"; cx.fillRect(x - 2, y, 4, 10); cx.fillStyle = "#5a3a1c"; cx.fillRect(x - 1, y, 2, 9); cx.fillStyle = "#3a3a44"; cx.fillRect(x - 4, y - 1, 8, 3);   // 木柄＋鐵托
    const f = Math.sin(sec * 9 + ph) > 0.2 ? 1 : 0, f2 = Math.sin(sec * 13 + ph * 2) > 0 ? 1 : 0;   // 火焰逐格跳動（像素風，不做平滑）
    cx.fillStyle = flameC[0]; cx.fillRect(x - 3, y - 6 - f, 6, 6 + f); cx.fillRect(x - 2 + f2, y - 9 - f, 3, 3);
    cx.fillStyle = flameC[1]; cx.fillRect(x - 1, y - 4 - f, 2, 3);
  }
}
function drawRoomLighting(F) {
  const sec = performance.now() / 1000, floor = G.R.floor;
  // 12-02 四周暗角改在 bakeRoom 畫一次
  const lights = [];
  if (G.ME) lights.push([G.ME.x, G.ME.y, 165, .28, .12]);
  for (const [x, y, phase] of BGC.torches) lights.push([x, y + 4, 100, .16, phase]);
  cx.save(); cx.globalCompositeOperation = "lighter";
  const gl = glowImg(); for (const [x, y, radius, alpha, phase] of lights) { const flick = .82 + .18 * Math.sin(sec * 8 + phase); cx.globalAlpha = alpha * flick; cx.drawImage(gl, x - radius, y - radius, radius * 2, radius * 2); } cx.globalAlpha = 1;
  cx.restore();
}
function drawPixTile(st, v, x, y, px, py) {   // returns false -> caller uses the classic drawing for this cell
  const put = (k, f = 0) => { let s = spr(k); if (!s) { let n = 0; while (spr(k + "_" + n)) n++; if (!n) return false; s = spr(k + "_" + (f % n)); f = 0; }   /* strip "x.png" or separate "x_0.png, x_1.png..." */ cx.drawImage(s.img, (f % s.frames) * s.w, 0, s.w, s.h, px, py, T, T); return true; };
  const fl = () => put(st + "floor_" + ((x * 7 + y * 13 + (x * y) % 5) % 4)) || put(st + "floor_0");
  if (v === 1) { const below = y + 1 < RH ? G.room.grid[y + 1][x] : 1; return put(st + (below === 1 ? "wall_top" : "wall_front")); }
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
// 12-03 打擊感（畫面層）：自己掉血＝紅邊閃＋震動＋手機震動＋短暫慢動作（用偵測掉血，所以連線的房客也有）；低血量紅邊心跳；Boss 倒下白閃。
// 省電畫質只畫四條邊框（不用漸層）。數值在 data.js DATA.feel。
const FEEL = { hp: -1, red: 0, t: performance.now() };
function feelFx() {
  const now = performance.now(), dt = Math.min(0.1, (now - FEEL.t) / 1000); FEEL.t = now;
  const P = G.ME, F = DATA.feel;
  if (P && G.state === "play") {
    if (FEEL.hp >= 0 && P.hp < FEEL.hp && !CTRL.feel) { if (CTRL.vib) try { navigator.vibrate?.(35); } catch { } }   /* 打擊感關掉＝跟以前一樣只震手機 */
    else if (FEEL.hp >= 0 && P.hp < FEEL.hp) {
      FEEL.red = F.hurt.red; G.shake = Math.max(G.shake, F.hurt.shake); G.hitstop = Math.max(G.hitstop, F.hurt.slow);
      if (CTRL.vib) try { navigator.vibrate?.(F.hurt.vib); } catch { }
    }
    FEEL.hp = P.hp;
  } else FEEL.hp = -1;
  FEEL.red = Math.max(0, FEEL.red - dt * 1.6);
  let red = FEEL.red;
  if (CTRL.feel && P && G.state === "play" && P.hp > 0 && P.hp / P.maxHp <= F.low.pct) red = Math.max(red, F.low.red * (0.5 + 0.5 * Math.sin(now / 1000 * TAU * F.low.beat)));
  if (red > 0.01) {
    if (G.lowFx) { const w = 14; cx.fillStyle = `rgba(255,30,40,${red})`; cx.fillRect(0, 0, VW, w); cx.fillRect(0, VH - w, VW, w); cx.fillRect(0, 0, w, VH); cx.fillRect(VW - w, 0, w, VH); }
    else { const g = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.62); g.addColorStop(0, "rgba(255,30,40,0)"); g.addColorStop(1, `rgba(255,30,40,${red})`); cx.fillStyle = g; cx.fillRect(0, 0, VW, VH); }
  }
  if (G.whiteFx > 0) { cx.fillStyle = `rgba(255,255,255,${G.whiteFx})`; cx.fillRect(0, 0, VW, VH); G.whiteFx = Math.max(0, G.whiteFx - dt * 1.2); }
}
export { draw, drawLoreItem, fireflies };
