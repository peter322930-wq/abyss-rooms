import { ART, CTRL, G, RH, RW, T, TAU, VH, VW, animF, blit, clamp, cv, cx, fillTextIc, isTouch, setCx, spr, tinted } from './00_setup.js';
import { courtLamps, courtLightPass, drawMoonPlate, moonGlow, moonPlateReady } from './00a_moon.js';
import { here, withP } from './04_run.js';
import { drawArmTrails } from './04a_armor.js';
import { anomDrawOver, anomDrawScreen, anomDrawUnder } from './04x_anomaly.js';
import { floorKind, glazeFree, locked, tombFree } from './05_rooms.js';
import { isDoorTile } from './06a_collision.js';
import { artifactFX } from './14e_artifact_fx.js';
import { orbPos } from './06b_weapons.js';
import { pfxDraw } from './06c_damage.js';
import { drawPet } from './08_player.js';
import { drawPart } from './10_skins.js';
import { drawEnemy, drawEnemyWarning, drawItem, drawPlayer, drawStoryFx } from './14b_draw_entities.js';
import { drawBigMap, drawHud } from './14c_draw_hud.js';
import { anaErr } from './14d_analytics.js';
import { modDraw } from './16_mods.js';
import { frame } from './15_main.js';
// ---------------------------------------------------------------- 12-05 鏡頭跟隨（玩家：畫面能不能跟著角色動）
// 手機直拿時房間要縮到符合手機寬度、東西很小 → 放大 1.45 倍、鏡頭跟著自己的角色，碰到房間邊緣就停。
// 設定「鏡頭」：自動（手機跟隨：直拿 1.45、橫拿 1.3；電腦整間房）／跟隨角色／整間房。畫面外的怪物在邊緣畫箭頭（14c camArrows）。
G.cam = { z: 1, x: 0, y: 0, on: false, room: null };
function camUpdate() {
  const C = G.cam, P = G.ME || G.P; if (!P || !G.room) { C.on = false; return; }
  const mode = CTRL.cam || "auto", portrait = innerHeight > innerWidth, Z = mode === "room" || (mode === "auto" && !isTouch) ? 1 : portrait ? 1.45 : 1.3;   // 12-05 朋友橫屏玩：手機橫拿也自動跟隨（畫面較寬，放大 1.3）；電腦自動＝整間房
  const snap = C.room !== G.room; C.room = G.room;
  C.z = snap ? Z : C.z + (Z - C.z) * 0.15; if (Math.abs(C.z - Z) < 0.004) C.z = Z;
  const vw = VW / C.z, vh = VH / C.z, tx = clamp(P.x - vw / 2, 0, VW - vw), ty = clamp(P.y - vh / 2, 0, VH - vh);
  if (snap) { C.x = tx; C.y = ty; } else { C.x += (tx - C.x) * 0.18; C.y += (ty - C.y) * 0.18; }
  C.x = clamp(C.x, 0, VW - vw); C.y = clamp(C.y, 0, VH - vh); C.on = C.z > 1.001;
}
function camApply(c) { const C = G.cam; if (C?.on) { c.scale(C.z, C.z); c.translate(-C.x, -C.y); } }
// ---------------------------------------------------------------- 12-14 飄字快取（學 agar.io：名字先畫進小畫布，之後每幀只貼圖）
// 傷害數字、「取得 XX」這些飄字以前每幀每個都重新排版、描黑邊、填字（打怪時同時幾十個）→ 現在同一段字＋顏色＋縮放只畫一次，
// 之後用 drawImage 貼在「螢幕像素」整數位置上（1:1 不縮放，像素字不會糊）。依畫質限制快取張數和總像素。
const TXC = new Map(), TX_BASE = 17, TX_H = 24;
let textPixels = 0;
const TX_FONT = { ok: false };   // 像 agar.io 一樣：字型還沒載好時畫的字另外標記，載好後自動換新的（不會一直用備用字型）
function txSprite(t, c, sc) {
  const key = t + "\u0001" + c + "\u0001" + sc + "\u0001" + (ART.ok[ART.mode] ? ART.done : -1) + (TX_FONT.ok ? "" : "\u0001f");
  let s = TXC.get(key); if (s) return s;
  const w = Math.ceil(cx.measureText(t).width + 26), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w * sc)); cv.height = Math.ceil(TX_H * sc);
  const c2 = cv.getContext("2d"); c2.setTransform(sc, 0, 0, sc, 0, 0); c2.imageSmoothingEnabled = false; c2.font = cx.font; c2.textAlign = "center";
  setCx(c2); try { c2.fillStyle = "#000"; fillTextIc(t, w / 2 + 1, TX_BASE + 1, 14); c2.fillStyle = c; fillTextIc(t, w / 2, TX_BASE, 14); } finally { setCx(); }
  // 除了張數也限制像素量，逐一退掉舊尺寸，避免同時重建一百張。
  const pixels=cv.width*cv.height, limit=G.lowFx?196608:786432;
  if(pixels>limit)return {cv,w};
  while(TXC.size&&(TXC.size>=(G.lowFx?120:300)||textPixels+pixels>limit)){
    const k=TXC.keys().next().value, old=TXC.get(k).cv;
    textPixels-=old.width*old.height; TXC.delete(k);
  }
  textPixels+=pixels;
  s = { cv, w }; TXC.set(key, s); return s;
}
function drawTexts() {
  if (!G.texts.length) return;
  if (!TX_FONT.ok) TX_FONT.ok = document.fonts?.check?.("14px Cubic11") ?? true;
  const m = cx.getTransform();
  if (Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 || Math.abs(m.a - m.d) > 1e-6) {   // 有旋轉／不等比縮放（不會發生，保險）：照舊直接畫
    for (const t of G.texts) { cx.globalAlpha = clamp(t.life * 2, 0, 1); cx.fillStyle = "#000"; fillTextIc(t.t, t.x + 1, t.y + 1, 14); cx.fillStyle = t.c; fillTextIc(t.t, t.x, t.y, 14); }
    return;
  }
  const sc = Math.round(m.a * 20) / 20;
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
  for (const t of G.texts) {
    const baseline=m.d*(t.y-TX_BASE)+m.f;
    if(baseline>cx.canvas.height+2||baseline+TX_H*sc < -2)continue;
    const s = txSprite(String(t.t), t.c, sc);
    const x = Math.round(m.a * (t.x - s.w / 2) + m.e), y = Math.round(m.d * (t.y - TX_BASE) + m.f);
    if (x + s.cv.width <= 0 || y + s.cv.height <= 0 || x >= cx.canvas.width || y >= cx.canvas.height) continue;
    cx.globalAlpha = clamp(t.life * 2, 0, 1); cx.drawImage(s.cv, x, y);
  }
  cx.restore();
}
// 跟隨鏡頭只送出可能落在螢幕內的繪圖指令。使用世界座標，預留震動與像素取整，
// 不改動碰撞、光源、連線資料或視野外的敵人預警。
const DRAW_VIEW = { left: 0, top: 0, right: VW, bottom: VH };
function setDrawBounds(shake) {
  const c = G.cam, x = c.on ? c.x : 0, y = c.on ? c.y : 0, z = c.on ? c.z : 1;
  const pad = 2 + (shake > 0 ? shake * 0.5 : 0);
  DRAW_VIEW.left = x - pad; DRAW_VIEW.top = y - pad;
  DRAW_VIEW.right = x + VW / z + pad; DRAW_VIEW.bottom = y + VH / z + pad;
}
function outsideView(x, y, r) {
  return x + r < DRAW_VIEW.left || y + r < DRAW_VIEW.top || x - r > DRAW_VIEW.right || y - r > DRAW_VIEW.bottom;
}
// 子彈不會翻面或旋轉，可直接指定目標矩形，省下每發 1～2 次 save/translate/restore。
function bulletSprite(s, img, x, y, frame, w) {
  const h = w * s.h / s.w;
  cx.drawImage(img, (frame % s.frames) * s.w, 0, s.w, s.h, x - w / 2, y - h / 2, w, h);
}
function drawFriendlyBullets() {
  const bullets = G.bullets;
  cx.globalAlpha = 1;
  if (!bullets.length) return;
  const player = spr("fx/bullet_player");
  const frame = animF(10), playerScale = player ? 1.4 * Math.max(1, player.h / player.w) : 1;
  // 敵彈最後畫。友方透明度仍由整間房的數量決定，不會因為移動鏡頭而閃爍。
  let mine = 0;
  for (const b of bullets) if (b.own !== "e" && ++mine > 40) break;
  if (mine) {
    const baseAlpha = mine > 40 ? 0.5 : mine > 15 ? 0.62 : 0.75;
    cx.globalAlpha=baseAlpha;
    for (const b of bullets) {
      if (b.own === "e") continue;
      // 客端快照原本只保留顏色、大小及速度。以這三件神器各自的彈體特徵辨識。
      const W = DATA.weapons;
      const art = b.portal || (b.color === W.portalgun.color && b.r === W.portalgun.size) ? 1
        : b.bhole || (b.color === W.gravcannon.color && b.r === W.gravcannon.size) ? 2
        : b.wall || (b.color === W.wallgun.color && b.r === W.wallgun.size) ? 3 : 0;
      if (outsideView(b.x, b.y, art ? 36 : b.r * playerScale)) continue;
      const who=b.pp?.id??b.ownerId;
      cx.globalAlpha=baseAlpha*(G.focusFX?.opacity(who==null||who===G.ME?.id,b.x,b.y)??1);
      if (art) { artifactFX.bolt(b, art); continue; }
      if (player) {
        bulletSprite(player, tinted(player, b.color), b.x, b.y, frame, b.r * 2.8);
        if(!G.simpleShots)bulletSprite(player, player.img, b.x, b.y, frame, b.r * 1.4);
      } else { cx.fillStyle = b.color; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
    }
  }
  cx.globalAlpha = 1;
}
// 敵彈輪廓和核心在裝飾及飄字上方，不用增生粒子或提高泛光。
function drawBullets() {
  const bullets = G.bullets;
  if (!bullets.length) return;
  const enemy = spr("fx/bullet_enemy"), frost = spr("fx/bullet_frost") || enemy;
  const frame = animF(10);
  let glowBudget = G.bloomK && !CTRL.contrast ? [24, 72, 150][Math.max(0,G.visualTier-(G.fxPressure||0))] : 0;
  if (!CTRL.contrast) { cx.strokeStyle = "rgba(10,0,6,0.85)"; cx.lineWidth = 2; }
  for (const b of bullets) {
    if (b.own !== "e") continue;
    const s = b.slow ? frost : enemy, rr = b.r * 1.3 + 2;
    if (outsideView(b.x, b.y, s ? Math.max(rr + 4, b.r * 1.3 * s.h / s.w) : rr + 4)) continue;
    // 加強辨識時以深淺雙框代替脈動光暈，保留原圖與冰屬性的顏色。
    if (CTRL.contrast) {
      cx.beginPath(); cx.arc(b.x, b.y, rr, 0, TAU);
      cx.strokeStyle = "#100c1a"; cx.lineWidth = 4; cx.stroke();
      cx.strokeStyle = b.slow || b.freeze ? "#8affff" : "#fff368"; cx.lineWidth = 1.8; cx.stroke();
    } else {
      if (glowBudget > 0) {
        --glowBudget;
        moonGlow(b.x, b.y, rr * 2.7, b.slow ? "76,200,255" : "255,44,95", .86);
      }
      cx.beginPath(); cx.arc(b.x, b.y, rr, 0, TAU); cx.stroke();
    }
    if (s) bulletSprite(s, s.img, b.x, b.y, frame, b.r * 2.6);
    else { cx.fillStyle = b.color; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
    if (CTRL.contrast) {
      const size = Math.max(2, b.r * 0.7); cx.fillStyle = "#fff"; cx.fillRect(b.x - size / 2, b.y - size / 2, size, size);
    }
  }
}
// ---------------------------------------------------------------- draw
// 在已開啟的門旁標示下一間的風險，不蓋住門中間的玩家。
function drawCurseDoor() {
  if (!G.R.curseHint || G.R.depth !== 1 || !G.room.cleared || locked()) return;
  for (const dir of Object.keys(G.room.doors)) {
    const [dx, dy] = GEN.DIRS[dir];
    const dest = G.floorMap.get(GEN.key(G.room.x + dx, G.room.y + dy));
    if (!dest?.curse || dest.cleared) continue;
    const x = dx ? (dx > 0 ? VW - 93 : 93) : VW / 2 + 112;
    const y = dy ? (dy > 0 ? VH - 28 : 30) : VH / 2 - 72;
    cx.save(); cx.translate(x, y);
    cx.fillStyle = "#100e20"; cx.fillRect(-81,-16,162,32); cx.fillRect(-84,-13,168,26);
    cx.fillStyle = "#cc8ef8"; cx.fillRect(-79,-14,158,2); cx.fillRect(-79,12,158,2);
    cx.fillStyle = "#563373"; cx.fillRect(-81,-12,162,24);
    cx.fillStyle = "#fff1ae"; cx.fillRect(-71,-8,4,10); cx.fillRect(-71,5,4,4);
    cx.textAlign = "center"; cx.textBaseline = "middle"; cx.font = "14px Cubic11, sans-serif";
    cx.fillStyle = "#fff2ff"; cx.fillText("詛咒房 · 撐過三波得寶箱", 7, 1, 136);
    cx.restore();
  }
}
function draw() {
  G.frameBudget?.begin();
  G.focusFX?.begin();
  const F = DATA.floors[G.R.floor];
  cx.save();
  camUpdate(); camApply(cx);
  { const sm = DATA.feel.shakeMul[CTRL.shake] ?? 1, s = G.shake * sm; setDrawBounds(s); if (s > 0) cx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }   /* 12-03 畫面震動設定 強／中／關 */
  // 12-02 手機順暢度：地板、牆、木箱、裝飾、四周暗角每間房只畫一次存起來（BGC），之後每格只貼一張圖；會動的岩漿格照常即時畫
  const st = "tiles/s" + G.R.floor + "_", pixFloor = spr(st + "floor_0");
  if (!roomCached(pixFloor)) bakeRoom(F, st, pixFloor);
  cx.drawImage(BGC.cv, 0, 0, VW, VH);
  for (const [x, y] of BGC.lava) { const px = x * T, py = y * T; if (outsideView(px + T / 2, py + T / 2, T / 2)) continue; if (pixFloor && drawPixTile(st, 5, x, y, px, py)) continue; drawLavaTile(px, py, floorKind(px + 20, py + 20)); }
  for (const t of G.temps) if (t.tx < 0) drawRoomIce(t);   // 12-07 二王：全場結冰／冰封（整間一筆）
  for (const t of G.temps) { if (t.tx < 0 || outsideView(t.tx * T + T / 2, t.ty * T + T / 2, T / 2 + 3)) continue; if (t.kind === "icewall") { drawIceWall(t); continue; } if (t.kind === "pwall") { artifactFX.wall(t); continue; } const px = t.tx * T, py = t.ty * T; const tk = t.kind === "frost" ? "tiles/s2_ice" : "tiles/s3_lava"; let tf = animF(5), ts = t.warn > 0 ? null : spr(tk); if (!ts && t.warn <= 0 && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } if (ts) { cx.drawImage(ts.img, (tf % ts.frames) * ts.w, 0, ts.w, ts.h, px, py, T, T); continue; } if (t.warn > 0) { cx.strokeStyle = t.kind === "lava" ? "rgba(255,140,60,0.9)" : "rgba(180,230,255,0.9)"; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); } else if (t.kind === "frost") { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); } else drawLavaTile(px, py, "lava"); }
  // 撕裂只套用在背景，避免造成敵彈、投影位置、血量和地圖的視覺誤差。
  if (G.R.floor === 5 && !CTRL.dimFlash && !G.lowFx && G.state === "play") anomDrawScreen();
  drawTorches();
  drawCurseDoor();
  anomDrawUnder();   // 12-15 失序世界：碎片、時間區、裂縫、迴廊邊界
  if (gfxOn()) gfxDark(); // 12-05 畫面升級 A：地板變暗、光源挖亮（畫在怪物和子彈底下，戰鬥時一樣看得清楚）
  if (!lowVisuals()) drawAmbient(F);
  if (G.bloomK) { drawRoomLighting(F); if (BGC.plate) courtLamps(G.R.floor); }
  if (gfxOn()) { gfxDust(); gfxShadows(); }
  // pickups
  drawArmTrails();   // 12-13 盔甲翻滾痕跡（畫在地上、物品下面）
  // 同房隊友各自施法。演出置於角色、掉落物與彈幕下方。
  if (globalThis.window?.MoonSkins) for (const p of G.PL) {
    if ((p.skillT > 0 || p.skillCd > 0) && here(p)) window.MoonSkins.spells.draw(cx, p, DATA.chars[p.char], G.bloomK, G.lowFx, G.fxDetail??G.particleTier, CTRL.dimFlash,G.focusFX?.opacity(p===G.ME,p.x,p.y)??1);
  }
  for (const it of G.pickups) drawItem(it);
  artifactFX.portals(); artifactFX.holes();
  for (const p of G.PL) if (here(p)) artifactFX.landing(p);
  drawStoryFx();
  // enemies
  for (const e of G.enemies) { cx.save(); try { drawEnemy(e); } catch (err) { anaErr("drawEnemy:" + (e.type || "?"), err); } cx.restore(); }   // 12-03 單隻怪畫壞了只跳過那隻
  // players (co-op: everyone; the local player last so it is on top)
  for (const p of G.PL) if (p !== G.ME && here(p)) withP(p, drawPlayer);
  if (G.ME) withP(G.ME, drawPlayer);
  for (const p of G.PL) if (p.pet && here(p)) drawPet(p.pet);
  if (G.bloomK) courtLightPass();
  G.forge?.draw(); G.titan?.rockets();
  drawFriendlyBullets();
  cx.shadowBlur = 0;
  anomDrawOver();   // 12-15 失序世界：迴廊影子、時間殘影
  for (const d of G.drones) {   // 11-29 electro shuriken: spinning 4-point star with a zap ring
    const a = performance.now() / 90, blink = !CTRL.dimFlash && d.life < 2 && Math.floor(d.life * 8) % 2 === 0;
    cx.save(); cx.translate(d.x, d.y); cx.globalAlpha = blink ? 0.4 : 1;
    cx.strokeStyle = "rgba(90,216,255,0.35)"; cx.lineWidth = 1; cx.beginPath(); cx.arc(0, 0, 16 + Math.sin(a) * 2, 0, TAU); cx.stroke();
    const ss = spr("weapons/shuriken");   /* 12-03 改用像素手裡劍圖 */
    if (ss) { cx.rotate(a); cx.shadowColor = "#5ad8ff"; cx.shadowBlur = G.bloomK ? G.bloomK * 8 : 0; cx.imageSmoothingEnabled = false; cx.drawImage(ss.img, 0, 0, ss.w, ss.h, -15, -15, 30, 30); cx.restore(); cx.shadowBlur = 0; continue; }
    cx.rotate(a); cx.fillStyle = "#5ad8ff"; cx.shadowColor = "#5ad8ff"; cx.shadowBlur = G.bloomK ? G.bloomK * 10 : 0; cx.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 13, b = i * Math.PI / 4; i ? cx.lineTo(Math.cos(b) * r, Math.sin(b) * r) : cx.moveTo(r, 0); }
    cx.closePath(); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(0, 0, 3, 0, TAU); cx.fill(); cx.restore(); cx.shadowBlur = 0;
  }
  modDraw(cx);   // 12-03 積木模組的友方單位
  for (const p of G.PL) if (p.orbT > 0 && p.orbN && here(p)) {   // 11-29 orbit staff orbs
    const blink = !CTRL.dimFlash && p.orbT < 2 && Math.floor(p.orbT * 8) % 2 === 0;
    const os = spr("fx/light_orb");   /* 12-03 像素光球圖，底下留一圈柔光 */
    for (let i = 0; i < p.orbN; i++) { const o = orbPos(p, i), rr = p.orbRr || 10; cx.globalAlpha = blink ? 0.45 : 1; if (os) { if (G.bloomK) moonGlow(o.x, o.y, rr * 2.1, "255,230,90", .6); blit(os, o.x, o.y, animF(6), rr * 2.6); continue; } cx.fillStyle = "#fff27a"; cx.shadowColor = "#fff27a"; cx.shadowBlur = G.bloomK ? G.bloomK * 16 : 0; cx.beginPath(); cx.arc(o.x, o.y, p.orbRr || 10, 0, TAU); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(o.x, o.y, (p.orbRr || 10) / 2, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  }
  for (const l of G.lines) if (!l.w && !l.tg) { cx.strokeStyle = l.c; cx.lineWidth = 3; cx.globalAlpha = Math.min(1, l.life * 6); cx.beginPath(); cx.moveTo(l.x0, l.y0); const mx = (l.x0 + l.x1) / 2 + (Math.random() - 0.5) * 20, my = (l.y0 + l.y1) / 2 + (Math.random() - 0.5) * 20; cx.lineTo(mx, my); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.globalAlpha = 1; }
  let left = G.drawParticleCap ?? G.particleCap ?? 420;
  for (const p of G.parts) { if (!p.sh && outsideView(p.x, p.y, p.s / 2)) continue; if (--left < 0) break; cx.globalAlpha = clamp(p.life * 3, 0, 1)*(G.focusFX?.dim(p.x,p.y)?.28:1); cx.fillStyle = p.c; if (p.sh) drawPart(p); else cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  cx.globalAlpha = CTRL.dimFlash ? 0.55 : 1; pfxDraw(); cx.globalAlpha = 1;   // 12-07 pixelfx 測試版特效（06c_damage.js）
  cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center";
  drawTexts();
  cx.globalAlpha = 1;
  cx.shadowBlur = 0;
  cx.lineCap = "butt";
  for (const l of G.lines) {   // 12-07 一王藤蔓鞭：tg＝預警（半透明綠帶＋虛線），v＝抽下去的藤蔓
    if (l.tg) { const pu = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 60); cx.lineCap = "butt"; cx.strokeStyle = `rgba(122,223,90,${0.14 + 0.12 * pu})`; cx.lineWidth = l.tg; cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.strokeStyle = `rgba(200,255,160,${0.5 + 0.4 * pu})`; cx.lineWidth = 2; cx.setLineDash([10, 6]); cx.stroke(); cx.setLineDash([]); }
    else if (l.v) { const al = Math.min(1, l.life * 6); cx.globalAlpha = al; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1); cx.strokeStyle = "#143214"; cx.lineWidth = l.w + 5; cx.stroke(); cx.strokeStyle = l.c; cx.lineWidth = l.w; cx.stroke(); cx.strokeStyle = "#9aef6a"; cx.lineWidth = Math.max(2, l.w * 0.3); cx.stroke();
      const dx = l.x1 - l.x0, dy = l.y1 - l.y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; cx.fillStyle = "#143214"; for (let d = 18, k = 0; d < L; d += 26, k++) { const s = k % 2 ? 1 : -1, bx = l.x0 + dx / L * d + nx * s * (l.w / 2 + 3), by = l.y0 + dy / L * d + ny * s * (l.w / 2 + 3); cx.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 5, 5); }   /* 刺 */
      cx.globalAlpha = 1; cx.lineCap = "butt"; }
  }
  for (const l of G.lines) if (l.w && !l.v) {   // 11-29 laser beam: glow + core
    const al = Math.min(1, l.life * 7); cx.lineCap = "round"; cx.strokeStyle = l.c;
    cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1);
    if (G.bloomK) { cx.globalAlpha = al * .35 * G.bloomK; cx.lineWidth = l.w * 2; cx.stroke(); }
    cx.globalAlpha = al; cx.lineWidth = l.w; cx.stroke(); cx.strokeStyle = "#fff"; cx.lineWidth = Math.max(2, l.w * 0.35); cx.stroke();
    cx.globalAlpha = 1; cx.lineCap = "butt";
  }
  G.focusFX?.hazards(); G.focusFX?.marker(); G.focusFX?.trails();
  for (const e of G.enemies) {drawEnemyWarning(e);G.variety?.draw(e);}
  drawBullets();
  cx.restore();
  if (gfxOn()) gfxGrade();
  feelFx();
  drawHud();
  if (G.fade > 0) { cx.fillStyle = `rgba(0,0,0,${G.fade * 4})`; cx.fillRect(0, 0, VW, VH); }
  drawBigMap();   // 12-05 點小地圖放大
}
// 12-02 靜態房間圖層快取：房間、門鎖狀態、木箱有沒有被打破、像素圖載好了沒、畫質、解析度，任何一個變了才重畫
const BGC = { cv: null, ctx: null, info: null, grid: new Uint8Array(RW * RH), lava: [], torches: [], amb: [], plate: false, glints: [] };
function courtPlateReady() {
  return G.R.floor !== 5 && typeof moonPlateReady === "function" && !!moonPlateReady(G.R.floor);
}
function roomCached(pix) {
  // 連線可能原地改格子，也可能換成內容相同的新陣列。直接比對小型快照，免產生字串與雜湊碰撞。
  const k = BGC.info, r = G.room;
  if (!k || !!k.plateReady !== courtPlateReady() || k.floor !== G.R.floor || k.depth !== G.R.depth || k.x !== r.x || k.y !== r.y ||
      k.locked !== locked() || k.pix !== pix || k.low !== lowVisuals() || k.gfx !== gfxOn() ||
      k.width !== cx.canvas.width || k.height !== cx.canvas.height || k.complete !== (ART.done === ART.total)) return false;
  for (let y = 0, i = 0; y < RH; y++) {
    const row = r.grid[y];
    for (let x = 0; x < RW; x++) if (row[x] !== BGC.grid[i++]) return false;
  }
  return true;
}
function bakeRoom(F, st, pixFloor) {
  BGC.info = null;
  const main = cx, W = main.canvas.width, H = main.canvas.height, plateReady = courtPlateReady();
  if (!BGC.cv) { BGC.cv = document.createElement("canvas"); BGC.ctx = BGC.cv.getContext("2d"); }
  if (BGC.cv.width !== W || BGC.cv.height !== H) { BGC.cv.width = W; BGC.cv.height = H; }
  const c = BGC.ctx; c.setTransform(W / VW, 0, 0, H / VH, 0, 0); c.imageSmoothingEnabled = false; c.clearRect(0, 0, VW, VH);
  setCx(c);
  try {
    cx.fillStyle = F.floor; cx.fillRect(0, 0, VW, VH);
    // 背景只進入靜態快取一次。載入前或失敗時保留四組完整地磚和牆面。
    BGC.plate = false;
    if (G.R.floor !== 5 && typeof drawMoonPlate === "function") {
      cx.save();
      try { BGC.plate = !!drawMoonPlate(cx, G.R.floor); } finally { cx.restore(); }
    }
    BGC.lava = [];
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const v = G.room.grid[y][x], px = x * T, py = y * T;
      if (v === 1 && BGC.plate && (x === 0 || y === 0 || x === RW - 1 || y === RH - 1)) {
        drawCourtEdge(x, y, px, py); continue;
      }
      if (v === 5) { BGC.lava.push([x, y]); continue; }   // 岩漿格會動，留給每格即時畫
      if (pixFloor && drawPixTile(st, v, x, y, px, py)) continue;
      if (v === 0) { if ((x + y) % 2) { cx.fillStyle = "rgba(255,255,255,0.025)"; cx.fillRect(px, py, T, T); } if (isDoorTile(x, y)) { cx.fillStyle = locked() ? "#8a2a2a" : F.accent; cx.fillRect(px + 2, py + 2, T - 4, T - 4); } continue; }
      if (v === 1) { cx.fillStyle = F.wall; cx.fillRect(px, py, T, T); cx.fillStyle = "rgba(0,0,0,0.25)"; cx.fillRect(px, py + T - 8, T, 8); cx.fillStyle = "rgba(255,255,255,0.06)"; cx.fillRect(px, py, T, 4); }
      if (v === 2) { cx.fillStyle = "#b07a3a"; cx.fillRect(px + 5, py + 5, T - 10, T - 10); cx.strokeStyle = "#4a3418"; cx.lineWidth = 3; cx.strokeRect(px + 5, py + 5, T - 10, T - 10); cx.beginPath(); cx.moveTo(px + 5, py + 5); cx.lineTo(px + T - 5, py + T - 5); cx.stroke(); crateMark(px, py); }
      if (v === 3) pitTile(px, py, x, y);
      if (v === 4) { cx.fillStyle = "#a8dcf0"; cx.globalAlpha = 0.55; cx.fillRect(px + 1, py + 1, T - 2, T - 2); cx.globalAlpha = 1; cx.strokeStyle = "rgba(255,255,255,0.7)"; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(px + 8, py + 30); cx.lineTo(px + 20, py + 12); cx.lineTo(px + 32, py + 28); cx.moveTo(px + 14, py + 22); cx.lineTo(px + 26, py + 22); cx.stroke(); }
    }
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (G.room.grid[y][x] === 6) drawCover(x, y, x * T, y * T);
    courtEtchings(G.R.floor);
    drawRoomDecor(F);
    if (gfxOn() && !BGC.plate) gfxBake();
    if (!lowVisuals() && !BGC.plate) {   // 四周暗角（以前每格畫一次全畫面的漸層）
      cx.save(); cx.globalCompositeOperation = "multiply";
      const shade = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .22, VW / 2, VH / 2, Math.max(VW, VH) * .72);
      shade.addColorStop(0, "rgba(255,255,255,.96)"); shade.addColorStop(1, "rgba(28,25,42,.58)"); cx.fillStyle = shade; cx.fillRect(0, 0, VW, VH); cx.restore();
    }
  } finally { setCx(main); }
  BGC.torches = BGC.plate ? [] : torchSpots();
  prepareCourtReflections();
  BGC.amb = []; for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const v = G.room.grid[y][x]; if (v === 5 || (v === 0 && hashRoom(x, y, 7) < 0.025)) BGC.amb.push([x, y]); }
  // 散圖回退時 floor_0 可能比牆、木箱早載入。等整批結束再重畫一次，不必每張都重畫。
  for (let y = 0; y < RH; y++) BGC.grid.set(G.room.grid[y], y * RW);
  BGC.info = { plateReady, floor: G.R.floor, depth: G.R.depth, x: G.room.x, y: G.room.y, locked: locked(), pix: pixFloor,
    low: lowVisuals(), gfx: gfxOn(), width: W, height: H, complete: ART.done === ART.total };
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
function lowVisuals() { return !!G.lowFx; }   // 和 resize 一致，手動切回高畫質時不受先前自動降畫質影響
// 庭院的輪廓以實際碰撞格為準。上方月門不疊牆，其他三邊只沿落腳處留一條石檻。
const COURT_COLORS = {
  1: ["#0b2624", "#2b592f", "#629121", "#b4d440", "#fff0bd", "#ffe38d"],
  2: ["#0c2039", "#335882", "#6aa8d8", "#c8f3ff", "#f1fffe", "#94e8ff"],
  3: ["#2a1021", "#782033", "#ad3523", "#ed682e", "#ffbf73", "#ff9846"],
  4: ["#170f2a", "#4c3069", "#9258a4", "#eba0ec", "#fff0fd", "#ddaeff"],
  5: ["#120d29", "#40326b", "#7161a8", "#a9a3ee", "#e8efff", "#cfd8ff"]
};
function drawCourtEdge(x, y, px, py) {
  if (!y || (y === RH - 1 && (x === 0 || x === RW - 1))) return;
  const s = COVER_PAL[G.R.floor] || COVER_PAL[1], horizontal = y === RH - 1;
  const sx = x ? px : px + T - 4, sy = py;
  cx.globalAlpha = 0.58;
  cx.fillStyle = s.out; cx.fillRect(sx, sy, horizontal ? T : 4, horizontal ? 4 : T);
  cx.fillStyle = s.top;
  if (horizontal) cx.fillRect(sx + 1, sy + 1, T - 3, 1);
  else cx.fillRect(sx + (x ? 1 : 2), sy + 1, 1, T - 3);
  cx.globalAlpha = 1;
}
// 稀疏成叢的葉片只長在足下或院牆邊，四季用不同配色。
function courtSprig(x, y, turn, color, flower) {
  const box = (dx, dy, w, h, k) => {
    cx.fillStyle = color[k]; cx.fillRect(x + (turn ? -dx - w : dx), y + dy, w, h);
  };
  box(-7, -1, 15, 3, 0); box(-3, 1, 5, 2, 0);
  box(-3, -2, 7, 3, 1); box(-9, -4, 6, 2, 1); box(-7, -2, 4, 1, 2);
  box(-10, -5, 4, 1, 3); box(-5, -4, 3, 1, 2); box(-2, -6, 2, 5, 1);
  box(-3, -8, 2, 5, 2); box(-4, -9, 2, 3, 3); box(1, -4, 3, 3, 1);
  box(3, -5, 4, 3, 2); box(5, -6, 4, 1, 3); box(5, -2, 3, 1, 2);
  box(0, -2, 4, 1, 3); box(-4, 0, 3, 1, 2); box(-2, 0, 2, 1, 3);
  if (flower) {
    box(2, -9, 1, 7, 2); box(0, -10, 2, 2, 4); box(3, -10, 2, 2, 4);
    box(2, -12, 1, 2, 4); box(2, -8, 1, 2, 4); box(2, -10, 1, 2, 5);
  }
}
// 只把靜態細節畫進房間底圖，不在碰撞區、水坑和出入口加裝飾。
function courtEtchings(n) {
  const onFloor = (x,y) => x>=43 && x<757 && y>=43 && y<437 && G.room.grid[Math.floor(y/T)]?.[Math.floor(x/T)] === 0;
  const dab = (x,y,w,h,color) => { cx.fillStyle=color;cx.fillRect(Math.round(x),Math.round(y),w,h); };
  cx.save();
  if (n === 5) {
    // 斷裂的星盤與八方刻度，投影穿越時仍能看清真身。
    for (const r of [89,94,174,184,189]) {
      const count = r*3;
      for(let i=0;i<count;i++){
        const a=i/count*TAU, xx=400+Math.cos(a)*r, yy=240+Math.sin(a)*r*.7;
        if(!onFloor(xx,yy) || (i%57>46 && r!==189))continue;
        dab(xx,yy,2,2,r===184?"#bfa0ff82":"#8c7eb25e");
      }
    }
    for(let i=0;i<48;i++){
      const a=i*TAU/48, k=i%6?4:10;
      for(let j=0;j<k;j++){
        const x=400+(175-j)*Math.cos(a), y=240+(175-j)*Math.sin(a)*.7;
        if(onFloor(x,y)) dab(x,y,2,2,i%6?"#d9c58c70":"#eccb919c");
      }
      if(i%6===0)for(let j=-6;j<=6;j++){
        const x=400+185*Math.cos(a), y=240+129.5*Math.sin(a)+j;
        if(!onFloor(x,y))continue;
        const d=4-Math.round(Math.abs(j)*.64);
        dab(x-d,y,2*d+1,1,"#443460");
        dab(x-d,y,1,1,"#f6cf87");dab(x+d,y,1,1,"#a999ea");
        if(Math.abs(j)<3)dab(x,y,1,1,"#d0e5ff");
      }
    }
    for(let i=0;i<156;i++){
      const x=45+Math.floor(710*hashRoom(i,11,7)),y=50+Math.floor(376*hashRoom(i,15,33));
      if(!onFloor(x,y))continue;
      dab(x,y,1,1,"#b5c9ff97");
      if(i%11===0){dab(x-2,y,5,1,"#cda0f985");dab(x,y-3,1,7,"#cda0f985");}
    }
    // 上下迴廊開放時不畫實牆。
    for(const s of [0,1])for(let x=0;x<800;x+=8){
      if(G.room.grid[s?11:0][Math.floor(x/T)]!==1)continue;
      const y=s?449:31;
      dab(x,y,8,2,"#7d6386");dab(x+1,y,4,1,"#d9a869");
      dab(x+2,y+(s?4:-5),3,3,"#8f74ba");
      dab(x+3,y+(s?4:-5),1,1,"#fae5b1");
    }
  } else if(BGC.plate) {
    // 淺水、冰面、熔岩邊與暮光的短反射，避開可互動物。
    const ponds = n===1?[[145,269],[721,376],[400,92],[107,238],[594,378]]:
      n===2?[[110,277],[313,136],[485,110],[716,379]]:n===3?[[78,252],[663,380],[396,95]]:[[135,241],[617,387],[404,97]];
    const hot=n===3, tint=n===1?"#ffd470":n===2?"#9feeff":hot?"#ff853d":"#ddaeff";
    for(const [x,y] of ponds){
      for(let i=0;i<48;i++){
        const xx=x+Math.floor(hashRoom(x,i,31)*54)-27, yy=y+Math.floor(hashRoom(y,i,48)*61)-16;
        if(!onFloor(xx-1,yy)||!onFloor(xx+11,yy))continue;
        dab(xx,yy,3+(i*11%9),1+i%2,(hot?"#eb6427":n===4?"#cca0f7":"#64e5ea")+"25");
        if(Math.abs(xx-x)<9)dab(xx-2,yy,3+(i*7%9),1,tint+(i%3?"77":"bf"));
      }
    }
    // 苔石上的小楓葉、冰晶、炭火與幽境花瓣。
    for(let i=0;i<23;i++){
      const x=50+Math.floor(694*hashRoom(i,8,89)),y=76+Math.floor(354*hashRoom(i,33,29));
      if(!onFloor(x,y) || (x>155 && x<645 && y>118 && y<355))continue;
      const colors=[[],["#6f311d","#c35826","#eb9a3e"],["#2e5d85","#6ebbd2","#ddf7ff"],["#843120","#df723b","#ffbc54"],["#61447c","#bf76b3","#ffe1ee"]][n];
      dab(x-3,y+1,8,2,"#030e1c68"); dab(x-2,y,5,2,colors[0]);dab(x-1,y-1,4,2,colors[1]);dab(x+2,y-2,2,2,colors[1]);dab(x,y-1,2,1,colors[2]);
      if(n===1){dab(x-2,y-2,2,2,colors[1]);dab(x-4,y+2,3,1,colors[0]);}
    }
  }
  cx.restore();
}
function courtyardAir(n,t) {
  if (CTRL.dimFlash || (G.fxDetail??G.particleTier)===0 || n>4 || !BGC.plate) return;
  const speed=n===1?155:n===2?19:n===3?-29:11, count=(G.fxDetail??G.particleTier)===2?24:11;
  const color=n===1?"#b8f0ea":n===2?"#d6f7ff":n===3?"#ffc874":"#ffc4df";
  cx.fillStyle=color;
  for(let i=0;i<count;i++) {
    const y=40+(((i*113+t*speed)%396)+396)%396, x=28+((i*179+(n===1?-y*.16:Math.sin(i+t*.86)*14)+766)%744);
    if(outsideView(x,y,10))continue;
    cx.globalAlpha=(n===1?.17:.50)*Math.min(1,(y-40)/36,(436-y)/36);
    const ix=Math.floor(x),iy=Math.floor(y);
    if(n===1){cx.fillRect(ix,iy,1,4);cx.fillRect(ix-1,iy+4,1,4);}
    else {cx.fillRect(ix,iy,n===4?3:2,2);if(i%3===0)cx.fillRect(ix+1,iy-1,1,4);}
  }
  cx.globalAlpha=1;
}


function drawRoomDecor(F) {
  const g = G.room.grid, colors = COURT_COLORS[G.R.floor] || COURT_COLORS[1];
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const px = x * T, py = y * T, v = g[y][x], r = hashRoom(x, y, 8);
    const edge = !x || !y || x === RW - 1 || y === RH - 1;
    if (v === 1 && edge && !BGC.plate) {
      if (r < 0.58) courtSprig(px + 13 + (r * 23 | 0), py + 28, r < 0.3, colors, r < 0.16);
      if (!y && r < 0.45) {
        for (let i = 0; i < 3; i++) {
          const len = Math.floor(hashRoom(x, i, 52) * 9) + 3, dx = px + 4 + i * 4;
          cx.fillStyle = colors[1]; cx.fillRect(dx, 0, 1, 2 * len);
          for (let k = 0; k < len; k++) {
            cx.fillStyle = colors[1 + k % 3]; cx.fillRect(dx - (k % 2 ? 3 : 0), 2 * k, 4, 2);
          }
        }
      }
      continue;
    }
    if (v !== 0 || edge) continue;
    const up = g[y - 1][x], above = y > 1 && (up === 1 || up === 2 || up === 6);
    if (above && (BGC.plate || !gfxOn())) {
      cx.fillStyle = "rgba(1,8,17,.42)"; cx.fillRect(px + 2, py, T - 4, 4);
      cx.fillStyle = "rgba(1,8,17,.24)"; cx.fillRect(px + 4, py + 4, T - 6, 3);
    }
    if (above && r < 0.53 && up !== 2) {
      courtSprig(px + (r < .24 ? 10 : 30), py + 5, r < .24, colors, r < .12);
    } else if (!BGC.plate && (x === 1 || x === RW - 2 || y === 1 || y === RH - 2) && r < .34) {
      courtSprig(px + (x === 1 ? 10 : 28), py + 24, x === 1, colors, r < .13);
    } else if (r < .085) {
      cx.globalAlpha = .42;
      for (let j = 0; j < 9; j++) {
        const k = hashRoom(x, y, 90 + j);
        cx.fillStyle = colors[k < .6 ? 1 : 2]; cx.fillRect(px + 6 + 2 * j, py + 19 - Math.floor(k * 4), 2, 1 + (j % 2));
      }
      cx.globalAlpha = 1;
    }
  }
}
// 月光在石面積水上形成短短的橫向倒影。位置只在換房或破箱時重新計算。
function prepareCourtReflections() {
  BGC.glints = [];
  const floor = G.R.floor, colors = COURT_COLORS[floor] || COURT_COLORS[1];
  const add = (x, y, n, c) => {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (G.room.grid[ty]?.[tx] !== 0 || isDoorTile(tx, ty)) return;
    BGC.glints.push({ x, y, n, c, phase: hashRoom(x, y, 62) * TAU });
  };
  if (BGC.plate) {
    add(VW / 2, 76, 10, colors[5]);
    if (floor === 1) { add(145, 269, 10, "#ffcf67"); add(721, 376, 9, "#ffcb65"); add(111, 243, 8, "#7ed4d1"); add(591, 380, 7, "#8ee6e5"); }
    if (floor === 2) { add(247, 365, 7, colors[5]); add(588, 381, 7, colors[5]); }
    if (floor === 3) { add(113, 372, 5, colors[5]); add(695, 374, 5, colors[5]); }
    if (floor === 4) { add(124, 245, 6, "#8cbcff"); add(591, 386, 7, "#8cbcff"); }
  } else {
    for (const [x, y] of BGC.torches) add(x, y + 30, 8, colors[5]);
  }
}
function drawCourtReflections(sec) {
  const q = CTRL.dimFlash ? 0 : sec;
  for (const a of BGC.glints) {
    if (outsideView(a.x, a.y, 35)) continue;
    cx.fillStyle = a.c;
    for (let i = 0; i < a.n; i++) {
      const wave = Math.sin(q * 1.9 + i * 2.3 + a.phase), y = a.y + i * 3;
      const x = a.x + Math.round(5 * wave) - 5 + (i % 3);
      if (G.room.grid[Math.floor(y / T)]?.[Math.floor(x / T)] !== 0) continue;
      cx.globalAlpha = (0.55 + 0.19 * wave) * (1 - i / a.n);
      cx.fillRect(x, y, 4 + (i * 7 % 10), 1 + (i % 3 === 0 ? 1 : 0));
      if (!(i % 2)) cx.fillRect(x + 12, y + 1, 3, 1);
    }
  }
  cx.globalAlpha = 1;
}
function drawAmbient(F) {
  const sec = performance.now() / 1000, floor = G.R.floor;
  drawCourtReflections(sec);
  courtyardAir(floor,sec);
  for (const [x, y] of BGC.amb) {   // 12-02 只跑會動的格子（烘焙時挑好）
    if (outsideView(x * T + T / 2, y * T + T / 2, T / 2 + 4)) continue;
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
  const sec = lowVisuals() || CTRL.dimFlash ? 0 : performance.now() / 1000;
  const lamp = G.R.floor === 2 ? "#9aeeff" : G.R.floor === 4 ? "#efb4ff" : G.R.floor === 5 ? "#cfd8ff" : "#ffce44";
  for (const [x, y, ph] of BGC.torches) {
    const swing = Math.round(Math.sin(sec * 1.7 + ph)), light = Math.sin(sec * 3 + ph) > 0;
    cx.fillStyle = "#080e18"; cx.fillRect(x - 1, y - 22, 3, 12); cx.fillRect(x - 7, y - 9, 15, 19);
    cx.fillRect(x - 10, y - 9, 21, 4); cx.fillRect(x - 5, y - 13, 11, 4);
    cx.fillStyle = "#d7902a"; cx.fillRect(x, y - 22, 1, 10); cx.fillRect(x - 7, y - 10, 15, 1);
    cx.fillRect(x - 8, y + 8, 17, 2); cx.fillRect(x - 5, y + 11, 11, 1);
    cx.fillStyle = lamp; cx.fillRect(x - 5, y - 5, 11, 12);
    cx.fillStyle = G.R.floor === 5 ? "#ffffff" : light ? "#fffbcc" : "#fff1a0"; cx.fillRect(x - 2, y - 4, 5, 10);
    cx.fillStyle = "#773c16"; cx.fillRect(x - 4, y - 5, 1, 12); cx.fillRect(x + 4, y - 5, 1, 12);
    for (let i = -2; i <= 2; i++) {
      const d = 2 - Math.abs(i); cx.fillRect(x + d, y + i, 1, 1); cx.fillRect(x - d, y + i, 1, 1);
    }
    cx.fillStyle = "#d24324"; cx.fillRect(x - 1, y + 12, 3, 4); cx.fillRect(x - 2 + swing, y + 16, 5, 5);
    cx.fillStyle = "#ffc544"; cx.fillRect(x - 1, y + 15, 3, 1);
  }
}
function drawRoomLighting(F) {
  const sec = CTRL.dimFlash ? 0 : performance.now() / 1000;
  // 12-02 四周暗角改在 bakeRoom 畫一次
  cx.save(); cx.globalCompositeOperation = "lighter";
  const gl = glowImg();
  if (G.ME) { cx.globalAlpha = G.bloomK * .22 * (.82 + .18 * Math.sin(sec * 8 + .12)); cx.drawImage(gl, G.ME.x - 165, G.ME.y - 165, 330, 330); }
  for (const [x, y, phase] of BGC.torches) {
    if (outsideView(x, y + 4, 100)) continue;
    cx.globalAlpha = G.bloomK * .36 * (.82 + .18 * Math.sin(sec * 8 + phase)); cx.drawImage(gl, x - 100, y - 96, 200, 200);
  }
  cx.restore();
}
// ---------------------------------------------------------------- 12-05 畫面升級 A（主人：先搞 A 看看）
// 不換圖，只加：①地板明暗起伏＋牆腳陰影＋牆邊碎石（烘進房間快取）②動態光影：地板壓暗、玩家／火把／岩漿／子彈把附近照亮
// ③怪物和玩家腳下影子 ④光裡飄的灰塵 ⑤每關淡淡的色調。設定「光影效果 開／關」，低畫質自動關。
// 暗層畫在怪物和子彈「底下」：只有地板變暗，戰鬥要看的東西亮度不變。
function gfxOn() { return CTRL.gfx !== false && !G.gfxOff && !lowVisuals(); }   // G.gfxOff：測試截圖用
const GFX_DARK = { 1: "10,16,12", 2: "6,12,26", 3: "22,7,5", 4: "13,7,24", 5: "12,10,34" }, GFX_A = { 1: 0.5, 2: 0.46, 3: 0.42, 4: 0.52, 5: 0.30 };
const GFX_TINT = { 1: "70,140,90", 2: "80,150,255", 3: "255,110,50", 4: "170,110,255", 5: "120,90,200" };
function gfxBake() {
  const g = G.room.grid, at = (x, y) => (y < 0 || y >= RH || x < 0 || x >= RW) ? 1 : g[y][x];
  const solid = v => v === 1 || v === 6;
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const v = g[y][x]; if (v !== 0 && v !== 4) continue;
    const px = x * T, py = y * T;
    // 大片明暗起伏（兩格一塊的雜湊，再跟隔壁混一點）＝地板不再是同一個顏色
    const n = hashRoom(x >> 1, y >> 1, 31) * 0.6 + hashRoom(x, y, 32) * 0.4;
    cx.fillStyle = n < 0.5 ? `rgba(0,0,0,${(0.5 - n) * 0.22})` : `rgba(255,240,210,${(n - 0.5) * 0.06})`; cx.fillRect(px, py, T, T);
    // 牆腳陰影：上面是牆＝往下一大片影子；左右是牆＝細一點
    if (solid(at(x, y - 1))) { const gr = cx.createLinearGradient(0, py, 0, py + 22); gr.addColorStop(0, "rgba(0,0,0,0.5)"); gr.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = gr; cx.fillRect(px, py, T, 22); }
    if (solid(at(x - 1, y))) { const gr = cx.createLinearGradient(px, 0, px + 10, 0); gr.addColorStop(0, "rgba(0,0,0,0.35)"); gr.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = gr; cx.fillRect(px, py, 10, T); }
    if (solid(at(x + 1, y))) { const gr = cx.createLinearGradient(px + T, 0, px + T - 10, 0); gr.addColorStop(0, "rgba(0,0,0,0.35)"); gr.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = gr; cx.fillRect(px + T - 10, py, 10, T); }
    if (at(x, y - 1) === 2) { cx.fillStyle = "rgba(0,0,0,0.28)"; cx.fillRect(px + 5, py, T - 10, 7); }
    // 牆邊碎石／苔（只在貼牆的格子）
    const nearWall = solid(at(x, y - 1)) || solid(at(x - 1, y)) || solid(at(x + 1, y)) || solid(at(x, y + 1));
    const r = hashRoom(x, y, 33);
    if (nearWall && r < 0.45 && !isDoorTile(x, y)) {
      const fl = G.R.floor, rock = fl === 2 ? ["#7fa9bd", "#c8e6f2"] : fl === 3 ? ["#3a2420", "#6a3a2a"] : fl === 4 ? ["#4a3f66", "#8a7ab0"] : fl === 5 ? ["#1c1230", "#b8c4f0"] : ["#4a4a3c", "#77735e"];
      for (let i = 0; i < 3; i++) { const k = hashRoom(x, y, 40 + i); if (k > 0.75) continue; const sx = px + 4 + Math.floor(k * 30), sy = py + 4 + Math.floor(hashRoom(x, y, 50 + i) * 30), s = 2 + Math.floor(k * 4) % 3;
        cx.fillStyle = "rgba(0,0,0,0.35)"; cx.fillRect(sx, sy + 1, s + 1, s); cx.fillStyle = rock[0]; cx.fillRect(sx, sy, s, s); cx.fillStyle = rock[1]; cx.fillRect(sx, sy, Math.max(1, s - 1), 1); }
      if (fl === 1 && r < 0.18) { cx.fillStyle = "rgba(70,120,55,0.55)"; cx.fillRect(px + 2, py + (solid(at(x, y - 1)) ? 0 : 30), 14, 4); cx.fillRect(px + 6, py + (solid(at(x, y - 1)) ? 3 : 27), 8, 3); }
    }
    // 少數地板的污漬／裂縫
    if (r > 0.94) { cx.fillStyle = "rgba(0,0,0,0.18)"; cx.beginPath(); cx.ellipse(px + 20, py + 20, 10 + (r * 100) % 6, 6, r * 6, 0, TAU); cx.fill(); }
    else if (r > 0.9) { cx.strokeStyle = "rgba(0,0,0,0.35)"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(px + 6, py + 14 + (r * 300) % 12); cx.lineTo(px + 17, py + 20); cx.lineTo(px + 24, py + 17); cx.lineTo(px + 34, py + 26); cx.stroke(); }
  }
  // 掩體與木箱下方的影子
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const v = g[y][x]; if ((v === 2 || v === 6) && at(x, y + 1) === 0) { cx.fillStyle = "rgba(0,0,0,0.3)"; cx.fillRect(x * T + 3, (y + 1) * T, T - 6, 6); } }
}
let LC = null, LMASK = null;
function lightMask() {
  if (LMASK) return LMASK;
  LMASK = document.createElement("canvas"); LMASK.width = LMASK.height = 128; const g = LMASK.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.45, "rgba(0,0,0,0.75)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return LMASK;
}
function gfxDark() {
  const S = 0.5, W = Math.ceil(VW * S), H = Math.ceil(VH * S), fl = G.R.floor;   // 半解析度就夠（光是柔的），手機省效能
  if (!LC) { LC = document.createElement("canvas"); }
  if (LC.width !== W || LC.height !== H) { LC.width = W; LC.height = H; }
  const c = LC.getContext("2d"), sec = performance.now() / 1000, m = lightMask();
  c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, W, H);
  c.fillStyle = `rgba(${GFX_DARK[fl] || GFX_DARK[1]},${(GFX_A[fl] ?? 0.5) * (BGC.plate ? .52 : 1)})`; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = "destination-out";
  const hole = (x, y, r, a = 1) => { c.globalAlpha = a; c.drawImage(m, (x - r) * S, (y - r) * S, r * 2 * S, r * 2 * S); };
  for (const p of G.PL) if (p.hp > 0 && here(p)) hole(p.x, p.y, 250, 1);
  for (const [x, y, ph] of BGC.torches) hole(x, y + 6, CTRL.dimFlash ? 150 : 150 + 8 * Math.sin(sec * 8 + ph), 0.9);
  for (const [x, y] of BGC.lava) hole(x * T + 20, y * T + 20, 70, 0.55);
  let n = 0; if (G.bloomK && !CTRL.contrast) for (const b of G.bullets) { if (n++ > 60) break; hole(b.x, b.y, b.own === "e" ? 45 : 60, 0.5 * G.bloomK); }
  for (const it of G.pickups) if (it.kind === "weapon" || it.kind === "crystal" || it.kind === "relic") hole(it.x, it.y, 55, 0.45);
  for (const e of G.enemies) if (e.boss) hole(e.x, e.y, 140, 0.6);
  c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  cx.save(); cx.imageSmoothingEnabled = true; cx.drawImage(LC, 0, 0, VW, VH); cx.restore();
}
// 光裡的灰塵：每間房 36 顆，慢慢飄；靠近光（玩家、火把）才看得到
const DUST = { room: null, list: [], lights: [] };
function gfxDust() {
  if (DUST.room !== G.room) { DUST.room = G.room; DUST.list = []; for (let i = 0; i < 36; i++) DUST.list.push({ x: Math.random() * VW, y: Math.random() * VH, vx: (Math.random() - 0.5) * 6, vy: -2 - Math.random() * 5, ph: Math.random() * TAU, s: Math.random() < 0.3 ? 2 : 1 }); }
  const sec = performance.now() / 1000, dt = 1 / 60, fl = G.R.floor, col = fl === 3 ? "255,170,90" : fl === 2 ? "200,235,255" : fl === 4 ? "215,195,255" : fl === 5 ? "225,232,255" : "235,230,200";
  const lights = DUST.lights; lights.length = 0;
  for (const p of G.PL) if (p.hp > 0 && here(p)) lights.push(p.x, p.y, 1 / (250 * 250));
  for (const [x, y] of BGC.torches) lights.push(x, y, 1 / (150 * 150));
  for (const d of DUST.list) {
    d.x += (d.vx + Math.sin(sec * 0.7 + d.ph) * 4) * dt; d.y += d.vy * dt;
    if (d.y < -4) { d.y = VH + 4; d.x = Math.random() * VW; } if (d.x < -4) d.x = VW + 4; if (d.x > VW + 4) d.x = -4;
    if (outsideView(d.x, d.y, d.s)) continue;
    let nearest = 1;
    for (let i = 0; i < lights.length; i += 3) {
      const dx = d.x - lights[i], dy = d.y - lights[i + 1];
      nearest = Math.min(nearest, (dx * dx + dy * dy) * lights[i + 2]);
    }
    if (nearest >= 1) continue;
    const b = 1 - Math.sqrt(nearest);
    cx.fillStyle = `rgba(${col},${(0.25 + 0.35 * Math.sin(sec * 1.3 + d.ph) ** 2) * b})`; cx.fillRect(Math.round(d.x), Math.round(d.y), d.s, d.s);
  }
}
// 腳下影子（怪物、玩家）：讓角色「站在地上」
function gfxShadows() {
  cx.fillStyle = "rgba(0,0,0,0.32)";
  for (const e of G.enemies) { if (e.spawn > 0 || e.d?.ghost) continue; const r = e.r * (e.boss ? 1.1 : 0.95); cx.beginPath(); cx.ellipse(e.x, e.y + e.r * 0.85, r, r * 0.34, 0, 0, TAU); cx.fill(); }
  for (const p of G.PL) { if (p.hp <= 0 || !here(p)) continue; const r = p.r || 12; cx.beginPath(); cx.ellipse(p.x, p.y + r * 0.95, r * 0.95, r * 0.34, 0, 0, TAU); cx.fill(); }
}
// 每關淡淡的色調（疊在整個畫面，HUD 不受影響）
function gfxGrade() {
  const fl = G.R.floor; cx.save(); cx.globalCompositeOperation = "soft-light"; cx.fillStyle = `rgba(${GFX_TINT[fl] || GFX_TINT[1]},0.22)`; cx.fillRect(0, 0, VW, VH); cx.restore();
}
// 12-04 主人：Boss 房掩體（格子 6）的美術要配合每一關。苔石地窖＝長苔的石塊、冰晶礦坑＝冰晶塊、熔岩神殿＝黑曜石＋熔岩裂紋、
// 幽幽之境＝刻符文的幽冥石碑。相連的掩體格會接成一整塊（相鄰那邊不畫邊框）。
const COVER_PAL = {
  1: { out: "#07171b", top: "#839671", body: "#445e4b", dark: "#253d37", acc: "#709022", acc2: "#c8d44d" },
  2: { out: "#07172e", top: "#bfecff", body: "#569cc6", dark: "#325a81", acc: "#ffffff", acc2: "#c9f2ff" },
  3: { out: "#120807", top: "#4d3632", body: "#2e1f1c", dark: "#1c1210", acc: "#ff6418", acc2: "#ffd25a" },
  5: { out: "#0a0712", top: "#898ac0", body: "#473f72", dark: "#201935", acc: "#cfd8ff", acc2: "#ffffff" },
  4: { out: "#140e22", top: "#73639e", body: "#4a3d70", dark: "#30274c", acc: "#b8a8ff", acc2: "#f2eaff" },
};
function drawCover(x, y, px, py) {
  const g = G.room.grid, f = COVER_PAL[G.R.floor] ? G.R.floor : 1, P = COVER_PAL[f], r = hashRoom(x, y, 33);
  const nb = (dx, dy) => g[y + dy]?.[x + dx] === 6;
  const eL = !nb(-1, 0), eR = !nb(1, 0), eU = !nb(0, -1), eD = !nb(0, 1);
  const x0 = px + (eL ? 3 : 0), x1 = px + T - (eR ? 3 : 0), y0 = py + (eU ? 2 : 0), y1 = py + T - (eD ? 4 : 0), w = x1 - x0, h = y1 - y0;
  const R = (c, ax, ay, aw, ah) => { cx.fillStyle = c; cx.fillRect(Math.round(ax), Math.round(ay), Math.round(aw), Math.round(ah)); };
  if (eD) R("rgba(0,0,0,.38)", x0 + 3, y1, w - 1, 5);   // 落在地上的影子
  R(P.out, x0, y0, w, h);
  const ix = x0 + (eL ? 2 : 0), iy = y0 + (eU ? 2 : 0), iw = w - (eL ? 2 : 0) - (eR ? 2 : 0), ih = h - (eU ? 2 : 0) - (eD ? 2 : 0);
  R(P.body, ix, iy, iw, ih);
  if (eU) R(P.top, ix, iy, iw, 9);                       // 上面（受光）
  if (eD) R(P.dark, ix, iy + ih - 8, iw, 8);             // 正面下緣（背光）
  // 切成細小的石面鑿痕，連接處不重複描邊。
  if (eU) R(P.dark, ix, iy + 9, iw, 1);
  if (eD) R(P.out, ix, iy + ih - 3, iw, 1);
  for (let k = 0; k < 28; ++k) {
    const bx = ix + Math.floor(hashRoom(x, y, 144 + k) * (iw - 5));
    const by = iy + 1 + Math.floor(hashRoom(x, y, 182 + k) * (ih - 4));
    R(k % 3 ? "rgba(3,8,24,.15)" : "rgba(243,231,188,.18)", bx, by, 1 + k % 5, 1 + (k % 4 === 0 ? 1 : 0));
  }
  if (f === 1) {   // 苔石：石磚縫＋上面長苔、往下垂
    R(P.dark, ix, iy + 19, iw, 2); R(P.dark, ix + (r < 0.5 ? 12 : 22), iy + (eU ? 9 : 0), 2, 10); R(P.dark, ix + (r < 0.5 ? 26 : 8), iy + 21, 2, Math.max(0, ih - 29));
    if (eU) for (let k = 0; k < 5; k++) { const mx = ix + 2 + Math.floor(hashRoom(x, y, 40 + k) * (iw - 6)), len = 3 + Math.floor(hashRoom(x, y, 50 + k) * 9); R(P.acc, mx, iy, 4, 4 + len); R(P.acc2, mx, iy, 4, 2); }
  } else if (f === 2) {   // 冰晶：斜向反光＋頂上冒出冰刺
    cx.globalAlpha = 0.75; for (let k = 0; k < 10; k++) R(P.acc, ix + 6 + k * 2, iy + 26 - k * 2, 3, 2); cx.globalAlpha = 0.45; R(P.acc2, ix + 4, iy + 12, 2, Math.max(0, ih - 22)); cx.globalAlpha = 1;
    if (eU) { const sx = ix + 6 + Math.floor(r * (iw - 18)); R(P.out, sx - 1, y0 - 7, 8, 8); R(P.acc2, sx, y0 - 6, 6, 7); R(P.acc, sx + 1, y0 - 6, 2, 5); R(P.acc2, sx + 2, y0 - 10, 2, 4); if (r > 0.4) { const sx2 = sx + (sx > ix + iw / 2 ? -14 : 14); R(P.out, sx2 - 1, y0 - 4, 6, 5); R(P.acc2, sx2, y0 - 3, 4, 4); } }
  } else if (f === 3) {   // 黑曜石：之字形熔岩裂紋（橘＋黃芯）＋頂上餘燼
    let cx0 = ix + 8 + Math.floor(r * (iw - 20)), cy0 = iy + (eU ? 10 : 2);
    while (cy0 < iy + ih - 6) { const nx = clamp(cx0 + (hashRoom(x, cy0, 61) < 0.5 ? -5 : 5), ix + 3, ix + iw - 6); R(P.acc, Math.min(cx0, nx), cy0, Math.abs(nx - cx0) + 3, 3); R(P.acc, nx, cy0, 3, 6); R(P.acc2, nx + 1, cy0 + 1, 1, 4); cx0 = nx; cy0 += 6; }
    if (eU) { R(P.acc, ix + 5 + Math.floor(r * 20), iy + 3, 2, 2); R(P.acc2, ix + 14 + Math.floor(r * 14), iy + 5, 1, 1); }
  } else {   // 幽冥石碑：發光符文＋上緣的幽光
    const gx = ix + Math.floor(iw / 2) - 6, gy = iy + (eU ? 13 : 7);
    for (let dy = -9; dy <= 9; ++dy) {
      const w = 9 - Math.abs(dy);
      R(P.top, gx + 5 - w, gy + 5 + dy, 2 * w + 1, 1);
      if (w > 0) R(P.dark, gx + 6 - w, gy + 5 + dy, 2 * w - 1, 1);
    }
    R(P.acc2, gx + 5, gy, 2, 12); R(P.acc2, gx, gy + 4, 12, 2); if (r < 0.5) { R(P.acc, gx, gy, 2, 4); R(P.acc, gx + 10, gy + 8, 2, 4); } else { R(P.acc, gx + 10, gy, 2, 4); R(P.acc, gx, gy + 8, 2, 4); }
    if (eU) { cx.globalAlpha = 0.5; R(P.acc, ix, iy, iw, 2); cx.globalAlpha = 1; }
  }
  if (eU) {
    R("rgba(255,255,255,.35)", ix, iy, iw, 1);
    R("rgba(255,255,255,.30)", ix + 2, iy + 7, iw - 4, 1);
    if (f === 1 && r < .75) courtSprig(ix + 9 + Math.floor(r * 15), iy + 6, r < .28, COURT_COLORS[1], r < .30);
  }
  // 鎏金銅箍壓在連續牆面的兩端。
  for (const side of [-1, 1]) {
    if (!(side < 0 ? eL : eR)) continue;
    const bx = side < 0 ? ix + 1 : ix + iw - 5;
    R(P.out, bx - 1, iy, 6, ih); R(P.dark, bx, iy, 4, ih);
    R(P.body, bx + 1, iy, 1, ih - 1);
    for (const by of [iy + 1, iy + ih - 7]) {
      R(P.out, bx - 2, by - 1, 8, 7); R("#85532b", bx - 1, by, 6, 5);
      R("#d69951", bx - 1, by, 6, 2); R("#ffeab2", bx, by, 3, 1);
      R(P.out, bx + 1, by + 2, 2, 2); R("#ffcd68", bx + 1, by + 2, 1, 1);
    }
  }
}
function drawPixTile(st, v, x, y, px, py) {   // returns false -> caller uses the classic drawing for this cell
  const put = (k, f = 0) => { let s = spr(k); if (!s) { let n = 0; while (spr(k + "_" + n)) n++; if (!n) return false; s = spr(k + "_" + (f % n)); f = 0; }   /* strip "x.png" or separate "x_0.png, x_1.png..." */ cx.drawImage(s.img, (f % s.frames) * s.w, 0, s.w, s.h, px, py, T, T); return true; };

  // 失序世界沿用機關箱記號。門與其他四層共享旋轉與配對規則。
  if (G.R.floor === 5 && v === 2) { const ok = put(st + "crate"); if (ok) crateMark(px, py); return ok; }
  if (v === 1) {
    const border = !x || !y || x === RW - 1 || y === RH - 1;
    const below = y + 1 < RH ? G.room.grid[y + 1][x] : 1;
    return put(st + (!border && below !== 1 ? "wall_front" : "wall_top"));
  }
  if (v === 0 && isDoorTile(x, y)) {
    const s = spr(st + (locked() ? "door_locked" : "door_open")); if (!s) return false;
    // 兩格拼成一個門，四方的開門箭頭一律指向外側。北邊讓出月亮的位置。
    const side = !x || x === RW - 1, a = (side ? y < RH / 2 : x < RW / 2) ? 1 : -1;
    const b = (side ? x : y) === 0 ? 1 : -1;
    cx.save(); cx.translate(px + T / 2, py + T / 2);
    if (side) cx.transform(0, a, b, 0, 0, 0); else cx.scale(a, b);
    const h = BGC.plate && !y ? 18 : T;
    cx.drawImage(s.img, 0, 0, s.w, s.h, -T / 2, h === T ? -T / 2 : 28, T, h);
    cx.restore(); return true;
  }
  if (v === 0 || v === 6) {
    if (BGC.plate && (y <= 2 || y === RH - 2 || x <= 1 || x === RW - 2)) return true;
    if (BGC.plate) cx.globalAlpha = 0.105;
    const ok = put(st + "floor_" + (Math.floor(hashRoom(x, y, 101) * 4) % 4)) || put(st + "floor_0");
    if (BGC.plate) cx.globalAlpha = 1;
    return ok;
  }
  if (v === 2) return put(st + "crate");   // 木箱板條已含金色 X 和包角
  if (v === 3) { pitTile(px, py, x, y, put(st + "pit")); return true; }
  if (v === 4) return put("tiles/s2_ice");
  if (v === 5) { const k = floorKind(px + 20, py + 20); return k === "lava" ? put("tiles/s3_lava", animF(5)) : k === "warn" ? put("tiles/s3_vent_warn", CTRL.dimFlash ? 1 : animF(8)) : put("tiles/s3_vent_idle"); }
  return false;
}
// 11-29 owner: crates looked too much like walls -> bright gold frame, metal corner studs and a light X strap on top of the art
// 12-05 坑洞：洞裡全黑；只在「旁邊不是坑洞」的那幾邊畫一圈各關顏色的螢光，相鄰的坑洞連成一個大洞、中間不會有線
const PIT_GLOW = { 1: "125,255,170", 2: "122,232,255", 3: "255,138,58", 4: "200,138,255", 5: "207,216,255" };
function pitTile(px, py, x, y, textured = false) {
  const g = G.room.grid, isPit = (xx, yy) => yy >= 0 && yy < g.length && xx >= 0 && xx < g[0].length && g[yy][xx] === 3, c = PIT_GLOW[G.R?.floor] || PIT_GLOW[1];
  if (!textured) { cx.fillStyle = "#010103"; cx.fillRect(px, py, T, T); }
  const sides = [[!isPit(x, y - 1), px, py, T, 1], [!isPit(x, y + 1), px, py + T - 2, T, 1], [!isPit(x - 1, y), px, py, 1, T], [!isPit(x + 1, y), px + T - 2, py, 1, T]];
  for (const [on, sx, sy, w, h] of sides) {
    if (!on) continue;
    const ix = w === 1 ? (sx === px ? 1 : -1) : 0, iy = h === 1 ? (sy === py ? 1 : -1) : 0;
    for (let k = 0; k < 4; k++) { cx.fillStyle = `rgba(${c},${[0.85, 0.37, 0.14, 0.05][k]})`; cx.fillRect(sx + ix * k * 2, sy + iy * k * 2, w === 1 ? 2 : w, h === 1 ? 2 : h); }
  }
}
function crateMark(px, py) {
  const a = 6, b = T - 12;
  cx.strokeStyle = "#ffc25a"; cx.lineWidth = 2; cx.strokeRect(px + a, py + a, b, b);
  cx.strokeStyle = "rgba(255,226,160,0.85)"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(px + a + 3, py + a + 3); cx.lineTo(px + a + b - 3, py + a + b - 3); cx.moveTo(px + a + b - 3, py + a + 3); cx.lineTo(px + a + 3, py + a + b - 3); cx.stroke();
  cx.fillStyle = "#fff2c8"; for (const [dx, dy] of [[0, 0], [b, 0], [0, b], [b, b]]) cx.fillRect(px + a + dx - 2, py + a + dy - 2, 4, 4);
}
// 12-07 二王的冰：整間結冰（glaze 留幾塊沒結冰的島、tomb 只留房間中央）和可以打碎的冰牆
function iceTileSpr() { const tk = "tiles/s2_ice"; let ts = spr(tk), tf = animF(5); if (!ts && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } return ts ? [ts, tf % ts.frames] : null; }
function drawRoomIce(t) {
  const tomb = t.kind === "tomb", warn = t.warn > 0, pu = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 70), is = warn ? null : iceTileSpr(), g = G.room.grid;
  cx.globalAlpha = warn ? 1 : Math.min(1, t.life * 2.5);
  for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) { const v = g[y][x]; if (v === 1 || v === 2 || v === 3 || v === 6 || outsideView(x * T + T / 2, y * T + T / 2, T / 2) || (tomb ? tombFree(t, x, y) : glazeFree(t, x, y))) continue; const px = x * T, py = y * T;
    if (warn) { cx.fillStyle = tomb ? `rgba(120,170,255,${0.10 + 0.14 * pu})` : `rgba(180,230,255,${0.08 + 0.12 * pu})`; cx.fillRect(px + 2, py + 2, T - 4, T - 4); cx.strokeStyle = `rgba(200,240,255,${0.35 + 0.4 * pu})`; cx.lineWidth = 1; cx.strokeRect(px + 4.5, py + 4.5, T - 9, T - 9); continue; }
    if (is) cx.drawImage(is[0].img, is[1] * is[0].w, 0, is[0].w, is[0].h, px, py, T, T); else { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); }
    if (tomb) { cx.fillStyle = "rgba(30,70,190,0.34)"; cx.fillRect(px, py, T, T); } }
  cx.globalAlpha = 1;
  if (tomb) { cx.strokeStyle = warn ? `rgba(140,255,160,${0.5 + 0.5 * pu})` : "rgba(140,255,160,0.55)"; cx.lineWidth = 2; cx.setLineDash([8, 6]); cx.beginPath(); cx.ellipse(VW / 2, VH / 2, t.kx * T, t.ky * T, 0, 0, TAU); cx.stroke(); cx.setLineDash([]); }
  else if (warn) { cx.strokeStyle = `rgba(140,255,160,${0.5 + 0.5 * pu})`; cx.lineWidth = 2; cx.setLineDash([8, 6]); for (const q of t.isl) { cx.beginPath(); cx.arc(q[0] * T + 20, q[1] * T + 20, t.ir * T - 4, 0, TAU); cx.stroke(); } cx.setLineDash([]); }
}
function drawIceWall(t) {
  const px = t.tx * T, py = t.ty * T;
  if (t.warn > 0) { const pu = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 55); cx.fillStyle = `rgba(190,240,255,${0.12 + 0.2 * pu})`; cx.fillRect(px + 3, py + 3, T - 6, T - 6); cx.strokeStyle = `rgba(220,250,255,${0.5 + 0.5 * pu})`; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); return; }
  if (t.life < 1.2 && (CTRL.dimFlash || Math.floor(t.life * 8) % 2 === 0)) cx.globalAlpha = CTRL.dimFlash ? 0.74 : 0.55;   // 快融化了：閃
  cx.fillStyle = "rgba(0,0,0,0.28)"; cx.fillRect(px + 3, py + T - 4, T - 6, 6);
  cx.fillStyle = "#16324e"; cx.fillRect(px + 1, py + 1, T - 2, T - 2);
  cx.fillStyle = "#7cc4e8"; cx.fillRect(px + 3, py + 3, T - 6, T - 6);
  cx.fillStyle = "#dff6ff"; cx.fillRect(px + 3, py + 3, T - 6, 8); cx.fillRect(px + 3, py + 3, 4, T - 14);
  cx.fillStyle = "#a8e0f8"; cx.fillRect(px + 9, py + 13, T - 16, 6);
  cx.fillStyle = "#3f86b8"; cx.fillRect(px + 3, py + T - 11, T - 6, 8); cx.fillRect(px + T - 8, py + 11, 5, T - 22);
  cx.fillStyle = "#ffffff"; cx.fillRect(px + 7, py + 6, 6, 2); cx.fillRect(px + 7, py + 8, 2, 4); cx.fillRect(px + 22, py + 16, 4, 2);
  if (t.hp0 && t.hp < t.hp0 * 0.6) { cx.fillStyle = "#16324e"; cx.fillRect(px + 12, py + 6, 2, 8); cx.fillRect(px + 14, py + 14, 2, 6); cx.fillRect(px + 16, py + 20, 6, 2); cx.fillRect(px + 22, py + 22, 2, 8); if (t.hp < t.hp0 * 0.3) { cx.fillRect(px + 24, py + 6, 2, 10); cx.fillRect(px + 8, py + 24, 8, 2); cx.fillRect(px + 26, py + 16, 6, 2); } }
  cx.globalAlpha = 1;
}
function drawLavaTile(px, py, k) {
  if (k === "lava") { const g = cx.createRadialGradient(px + 20, py + 20, 2, px + 20, py + 20, 26); g.addColorStop(0, "#ffe08a"); g.addColorStop(0.5, "#ff7a2a"); g.addColorStop(1, "#a02a10"); cx.fillStyle = g; cx.fillRect(px + 1, py + 1, T - 2, T - 2); return; }
  cx.fillStyle = "#3a1a12"; cx.fillRect(px + 2, py + 2, T - 4, T - 4);
  cx.strokeStyle = k === "warn" ? `rgba(255,${CTRL.dimFlash ? 165 : 120 + Math.floor(Math.sin(performance.now() / 60) * 60)},40,0.95)` : "rgba(255,110,40,0.35)"; cx.lineWidth = k === "warn" ? 3 : 1.5;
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
    if (FEEL.hp >= 0 && P.hp < FEEL.hp && !CTRL.feel) { if (CTRL.vib && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(35); } catch { } }   /* 打擊感關掉＝跟以前一樣只震手機 */
    else if (FEEL.hp >= 0 && P.hp < FEEL.hp) {
      FEEL.red = F.hurt.red; G.shake = Math.max(G.shake, F.hurt.shake); G.hitstop = Math.max(G.hitstop, F.hurt.slow);
      if (CTRL.vib && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(F.hurt.vib); } catch { }
    }
    FEEL.hp = P.hp;
  } else FEEL.hp = -1;
  FEEL.red = Math.max(0, FEEL.red - dt * 1.6);
  let red = FEEL.red;
  if (CTRL.feel && P && G.state === "play" && P.hp > 0 && P.hp / P.maxHp <= F.low.pct) red = Math.max(red, F.low.red * (CTRL.dimFlash ? 0.75 : 0.5 + 0.5 * Math.sin(now / 1000 * TAU * F.low.beat)));
  if (CTRL.dimFlash) red *= 0.4;
  if (red > 0.01) {
    if (G.lowFx) { const w = 14; cx.fillStyle = `rgba(255,30,40,${red})`; cx.fillRect(0, 0, VW, w); cx.fillRect(0, VH - w, VW, w); cx.fillRect(0, 0, w, VH); cx.fillRect(VW - w, 0, w, VH); }
    else { const g = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.62); g.addColorStop(0, "rgba(255,30,40,0)"); g.addColorStop(1, `rgba(255,30,40,${red})`); cx.fillStyle = g; cx.fillRect(0, 0, VW, VH); }
  }
  if (G.whiteFx > 0) {
    if (!CTRL.dimFlash) { cx.fillStyle = `rgba(255,255,255,${G.focusFX?.risk?Math.min(.12,G.whiteFx):G.whiteFx})`; cx.fillRect(0, 0, VW, VH); }
    G.whiteFx = Math.max(0, G.whiteFx - dt * 1.2);
  }
}
export { camApply, draw, drawLoreItem, fireflies, outsideView };
