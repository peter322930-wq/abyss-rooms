import { G, RH, RW, T, TAU, VH, VW, animF, blit, clamp, cx, spr, tinted } from './00_setup.js';
import { withP } from './04_run.js';
import { floorKind, locked } from './05_rooms.js';
import { isDoorTile } from './06a_collision.js';
import { orbPos } from './06b_weapons.js';
import { drawPet } from './08_player.js';
import { drawPart } from './10_skins.js';
import { drawEnemy, drawItem, drawPlayer, drawStoryFx } from './14b_draw_entities.js';
import { drawHud } from './14c_draw_hud.js';
// ---------------------------------------------------------------- draw
function draw() {
  const F = DATA.floors[G.R.floor];
  cx.save();
  if (G.shake > 0) cx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  // floor + tiles
  cx.fillStyle = F.floor; cx.fillRect(0, 0, VW, VH);
  const st = "tiles/s" + G.R.floor + "_", pixFloor = spr(st + "floor_0");
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const v = G.room.grid[y][x], px = x * T, py = y * T;
    if (pixFloor && drawPixTile(st, v, x, y, px, py)) continue;
    if (v === 0) { if ((x + y) % 2) { cx.fillStyle = "rgba(255,255,255,0.025)"; cx.fillRect(px, py, T, T); } if (isDoorTile(x, y)) { cx.fillStyle = locked() ? "#8a2a2a" : F.accent; cx.fillRect(px + 2, py + 2, T - 4, T - 4); } continue; }
    if (v === 1) { cx.fillStyle = F.wall; cx.fillRect(px, py, T, T); cx.fillStyle = "rgba(0,0,0,0.25)"; cx.fillRect(px, py + T - 8, T, 8); cx.fillStyle = "rgba(255,255,255,0.06)"; cx.fillRect(px, py, T, 4); }
    if (v === 2) { cx.fillStyle = "#b07a3a"; cx.fillRect(px + 5, py + 5, T - 10, T - 10); cx.strokeStyle = "#4a3418"; cx.lineWidth = 3; cx.strokeRect(px + 5, py + 5, T - 10, T - 10); cx.beginPath(); cx.moveTo(px + 5, py + 5); cx.lineTo(px + T - 5, py + T - 5); cx.stroke(); crateMark(px, py); }
    if (v === 3) { cx.fillStyle = "#07070c"; cx.fillRect(px + 2, py + 2, T - 4, T - 4); }
    if (v === 4) { cx.fillStyle = "#a8dcf0"; cx.globalAlpha = 0.55; cx.fillRect(px + 1, py + 1, T - 2, T - 2); cx.globalAlpha = 1; cx.strokeStyle = "rgba(255,255,255,0.7)"; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(px + 8, py + 30); cx.lineTo(px + 20, py + 12); cx.lineTo(px + 32, py + 28); cx.moveTo(px + 14, py + 22); cx.lineTo(px + 26, py + 22); cx.stroke(); }
    if (v === 5) drawLavaTile(px, py, floorKind(px + 20, py + 20));
  }
  for (const t of G.temps) { const px = t.tx * T, py = t.ty * T; const tk = t.kind === "frost" ? "tiles/s2_ice" : "tiles/s3_lava"; let tf = animF(5), ts = t.warn > 0 ? null : spr(tk); if (!ts && t.warn <= 0 && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } if (ts) { cx.drawImage(ts.img, (tf % ts.frames) * ts.w, 0, ts.w, ts.h, px, py, T, T); continue; } if (t.warn > 0) { cx.strokeStyle = t.kind === "lava" ? "rgba(255,140,60,0.9)" : "rgba(180,230,255,0.9)"; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); } else if (t.kind === "frost") { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); } else drawLavaTile(px, py, "lava"); }
  // pickups
  for (const it of G.pickups) drawItem(it);
  drawStoryFx();
  // enemies
  for (const e of G.enemies) drawEnemy(e);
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
    cx.rotate(a); cx.fillStyle = "#5ad8ff"; cx.shadowColor = "#5ad8ff"; cx.shadowBlur = 10; cx.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 13, b = i * Math.PI / 4; i ? cx.lineTo(Math.cos(b) * r, Math.sin(b) * r) : cx.moveTo(r, 0); }
    cx.closePath(); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(0, 0, 3, 0, TAU); cx.fill(); cx.restore(); cx.shadowBlur = 0;
  }
  for (const p of G.PL) if (p.orbT > 0 && p.orbN) {   // 11-29 orbit staff orbs
    const blink = p.orbT < 2 && Math.floor(p.orbT * 8) % 2 === 0;
    for (let i = 0; i < p.orbN; i++) { const o = orbPos(p, i); cx.globalAlpha = blink ? 0.45 : 1; cx.fillStyle = "#fff27a"; cx.shadowColor = "#fff27a"; cx.shadowBlur = 16; cx.beginPath(); cx.arc(o.x, o.y, p.orbRr || 10, 0, TAU); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(o.x, o.y, (p.orbRr || 10) / 2, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  }
  for (const l of G.lines) if (!l.w) { cx.strokeStyle = l.c; cx.lineWidth = 3; cx.globalAlpha = Math.min(1, l.life * 6); cx.beginPath(); cx.moveTo(l.x0, l.y0); const mx = (l.x0 + l.x1) / 2 + (Math.random() - 0.5) * 20, my = (l.y0 + l.y1) / 2 + (Math.random() - 0.5) * 20; cx.lineTo(mx, my); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.globalAlpha = 1; }
  for (const p of G.parts) { cx.globalAlpha = clamp(p.life * 3, 0, 1); cx.fillStyle = p.c; if (p.sh) drawPart(p); else cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  cx.globalAlpha = 1;
  cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center";
  for (const t of G.texts) { cx.globalAlpha = clamp(t.life * 2, 0, 1); cx.fillStyle = "#000"; cx.fillText(t.t, t.x + 1, t.y + 1); cx.fillStyle = t.c; cx.fillText(t.t, t.x, t.y); }
  cx.globalAlpha = 1;
  cx.restore();
  drawHud();
  if (G.fade > 0) { cx.fillStyle = `rgba(0,0,0,${G.fade * 4})`; cx.fillRect(0, 0, VW, VH); }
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
export { draw, drawLoreItem, fireflies };
