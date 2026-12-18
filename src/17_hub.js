import { $, G, T, TAU, VH, VW, animF, blit, cv, cx, fillTextIc, icDraw, isTouch, setCx, spr, updateUiText } from './00_setup.js';
import { courtLamps, drawMoonPlate, moonGlow, moonPlateReady } from './00a_moon.js';
import { ACC, accDo, api, meta, saveNow } from './01_save.js';
import { SFX } from './02_audio.js';
import { keys, stick } from './03_input.js';
import { merchBag, merchDay, merchGot, merchStock } from './04_run.js';
import { AR_SLOTS, armCounts, armOwned, armWear, drawArmIcon, drawArmOn } from './04a_armor.js';
import { ENT, enBuyLocal, enCost, enLv, enPlan, enVal } from './04b_ench.js';
import { ownedChar } from './08_player.js';
import { LORE2, lore2Have } from './09_story.js';
import { ownedSkin, rubies } from './10_skins.js';
import { buyOk, cxDesc, cxIcon, cxName, renderDiff, renderLobby, setState } from './11_panels.js';
import { anaEv } from './14d_analytics.js';
// 12-06 主人：大廳改成可以走動的「大廳廣場」——找 NPC 選難度、職業（左右滑動）、神器商店、永久升級，走進傳送門出發。
// 先只在測試網址開（/intro/rogue_hub/ 或網址加 ?hub=1），正式版照舊是按鈕大廳。所有買賣都走原本的程式（帳號伺服器照樣檢查）。
const HUB = { court: false, on: false, menu: false, x: VW / 2, y: 410, face: 1, moving: false, modal: /** @type {any} */ (null), near: /** @type {any} */ (null), tgt: /** @type {any} */ (null), inPortal: false, bg: /** @type {any} */ (null), parts: /** @type {any[]} */ ([]), ci: 0, buyArm: "", ui: /** @type {any} */ (null), back: /** @type {any[]} */ ([]) };
HUB.on = true; try { if (new URLSearchParams(location.search).has("nohub")) HUB.on = false; } catch { }   // 12-06 主人：大廳廣場上正式版（網址加 ?nohub 可以看舊的按鈕大廳）
const PORTAL = { x: VW / 2, y: 118 };
const NPCS = [
  { id: "diff", x: 160, y: 182, spr: 1, name: "守門人 歐恩", role: "⚔ 難度", col: "#ff9a6a", r: 18 },
  { id: "char", x: 170, y: 352, spr: 5, name: "教官 薇拉", role: "🎭 職業", col: "#7ad0ff", r: 18 },
  { id: "art", x: 640, y: 176, spr: 2, name: "古董商 莫格", role: "✦ 神器", col: "#ff6a6a", r: 18 },
  { id: "up", x: 632, y: 356, spr: 4, name: "鍛造師 巴頓", role: "💎 永久升級", col: "#ffd25a", r: 18 },
  { id: "more", x: 290, y: 104, name: "布告欄", role: "📜 更多", col: "#e8dcb0", r: 20, board: true },
  { id: "ench", x: 272, y: 250, name: "附魔台", role: "✨ 附魔", col: "#c89aff", r: 18, ench: true },   // 12-13 主人：先放一座附魔台看看（附魔功能還沒做）
  { id: "armor", x: 530, y: 122, name: "衣櫃", role: "🛡 盔甲", col: "#9ae4ff", r: 22, stand: true },   // 12-13 主人：三套大關盔甲（04a_armor）；主人改成衣櫃
];
// 12-07 主人：流浪商人（不做每日簽到，改成每天換貨；資料在 data.js merchant）。先只在測試網址 /intro/rogue_shop/ 和本機出現，主人說上線再把 MERCH_ON 改成 true
const MERCH_ON = true;   /* 12-07 主人試過測試網址後說可以 → 正式開放（之前只在 rogue_shop 測試網址和本機開） */
const SHOP_NPC = { id: "shop", x: 524, y: 386, spr: 6, name: "流浪商人 鈴", role: "🧳 今日的貨", col: "#8affc8", r: 18 };
if (MERCH_ON) NPCS.push(SHOP_NPC);
const merchSeen = () => { try { return localStorage.getItem("abyss_merch_seen") === merchDay(); } catch { return true; } };
const SOLID = [{ x: 400, y: 318, r: 30 }, { x: 108, y: 176, r: 16 }, { x: 95, y: 352, r: 14 }, { x: 245, y: 352, r: 14 }, { x: 698, y: 372, r: 18 }, { x: 452, y: 330, r: 12 }, { x: 272, y: 252, r: 16 }];
const hubActive = () => HUB.on && !HUB.menu && G.state === "lobby";

// ---------------------------------------------------------------- 背景（地板、牆、地毯）烘一次
function hubBake() {
  const f0 = spr("tiles/s1_floor_0"); if (!f0) return null;
  const c = document.createElement("canvas"); c.width = VW * 2; c.height = VH * 2; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.scale(2, 2); g.imageSmoothingEnabled = false;
  setCx(g);
  try {
    const court = drawMoonPlate(g, 1, true);
    if (!court) {
    for (let ty = 0; ty < 12; ty++) for (let tx = 0; tx < 20; tx++) {
      const wall = ty === 0 || ty === 11 || tx === 0 || tx === 19, h = (tx * 7 + ty * 13) % 11;
      const s = wall ? spr(ty === 0 || ty === 11 || tx === 0 || tx === 19 ? (ty === 1 ? "tiles/s1_wall_front" : "tiles/s1_wall_top") : "") : ty === 1 ? spr("tiles/s1_wall_front") : spr("tiles/s1_floor_" + (h < 7 ? 0 : h < 9 ? 1 : h < 10 ? 2 : 3));
      if (s) blit(s, tx * 40 + 20, ty * 40 + 20, 0, 40);
    }
    for (let tx = 1; tx < 19; tx++) { const s = spr("tiles/s1_wall_front"); if (s) blit(s, tx * 40 + 20, 60, 0, 40); }
    }
    // 紅地毯：從傳送門一路鋪到入口
    g.fillStyle = "#4a1820"; g.fillRect(366, 150, 68, 290); g.fillStyle = "#7a2430"; g.fillRect(372, 150, 56, 290);
    g.fillStyle = "#c9a45a"; for (let y = 156; y < 440; y += 14) { g.fillRect(376, y, 4, 4); g.fillRect(420, y, 4, 4); }
    // 嵌銅的窄邊和菱花，隔開通道和互動物。
    for (const x of [368, 429]) {
      g.fillStyle = "#d6ac58"; g.fillRect(x, 151, 2, 288);
      g.fillStyle = "#41211c"; g.fillRect(x + 2, 151, 1, 288);
    }
    for (let y = 180; y < 430; y += 48) {
      g.fillStyle = "#9f4637";
      for (let i = -7; i <= 7; i++) {
        const dx = 16 - Math.abs(i) * 2;
        g.fillRect(399 - dx, y + i * 2, 3, 2); g.fillRect(399 + dx, y + i * 2, 3, 2);
      }
      g.fillStyle = "#b66b48"; g.fillRect(397, y - 1, 6, 3); g.fillRect(399, y - 4, 2, 9);
    }
    // 營火石圈
    g.fillStyle = "#3a3440"; g.beginPath(); g.ellipse(400, 322, 40, 20, 0, 0, TAU); g.fill(); g.fillStyle = "#24202c"; g.beginPath(); g.ellipse(400, 322, 30, 14, 0, 0, TAU); g.fill();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.fillStyle = i % 2 ? "#6a6070" : "#5a5262"; g.fillRect(400 + Math.cos(a) * 36 - 5, 322 + Math.sin(a) * 17 - 3, 10, 7); }
    // 傳送門底座
    g.fillStyle = "#2a2238"; g.fillRect(PORTAL.x - 54, PORTAL.y + 34, 108, 14); g.fillStyle = "#3a3050"; g.fillRect(PORTAL.x - 48, PORTAL.y + 30, 96, 8);
    for (const sx of [-60, 52]) { g.fillStyle = "#3a3248"; g.fillRect(PORTAL.x + sx, PORTAL.y - 52, 8, 92); g.fillStyle = "#56486a"; g.fillRect(PORTAL.x + sx, PORTAL.y - 52, 8, 4); }
    // 神器櫃台
    g.fillStyle = "#3a2618"; g.fillRect(586, 196, 112, 26); g.fillStyle = "#6a4428"; g.fillRect(586, 192, 112, 8); g.fillStyle = "#8a5a34"; g.fillRect(586, 192, 112, 2);
    // 難度石碑
    g.fillStyle = "#4a4658"; g.fillRect(92, 148, 32, 40); g.fillStyle = "#5e5a70"; g.fillRect(92, 148, 32, 4); g.fillStyle = "#2e2c3a"; g.fillRect(96, 156, 24, 28);
    // 職業台座
    for (const px of [95, 245]) { g.fillStyle = "#3e3a4c"; g.fillRect(px - 14, 352, 28, 14); g.fillStyle = "#58526a"; g.fillRect(px - 16, 348, 32, 6); }
    // 鐵砧
    g.fillStyle = "#2a2a32"; g.fillRect(684, 366, 28, 8); g.fillRect(690, 374, 16, 12); g.fillStyle = "#4a4a58"; g.fillRect(680, 360, 36, 8);
    // 布告欄
    g.fillStyle = "#5a3a20"; g.fillRect(266, 84, 48, 34); g.fillStyle = "#c8b080"; g.fillRect(270, 88, 40, 26); g.fillStyle = "#8a6a40"; g.fillRect(274, 92, 14, 9); g.fillRect(292, 96, 14, 12); g.fillRect(276, 104, 12, 6);
    g.fillStyle = "#3a2410"; g.fillRect(272, 118, 4, 10); g.fillRect(304, 118, 4, 10);
    // Brass bindings, inset feet and chipped stone plinths.
    for (const [x,y,w,h] of [[586,192,112,30],[92,148,32,40],[266,84,48,34],[346,152,108,14],[680,360,36,8],[79,348,32,16],[229,348,32,16]]) {
      for (const n of [0,1]) {
        const u = n ? x+w-5 : x+1;
        g.fillStyle = "#3c271d"; g.fillRect(u,y,4,h);
        g.fillStyle = "#bf8f48"; g.fillRect(u+1,y+1,2,h-2);
        g.fillStyle = "#ffe9a5"; g.fillRect(u,y+1,4,2); g.fillRect(u+1,y+h-4,2,1);
      }
      g.fillStyle = "#0d1920"; g.fillRect(x+4,y+h-1,w-8,2);
    }
  } finally { setCx(null); }
  return c;
}

// ---------------------------------------------------------------- 更新
function hubTick(dt) {
  if (!hubActive()) return;
  dt = Math.min(dt, 0.05);
  let mx = 0, my = 0;
  if (!HUB.modal) {
    if (keys.has("a") || keys.has("arrowleft")) mx -= 1; if (keys.has("d") || keys.has("arrowright")) mx += 1;
    if (keys.has("w") || keys.has("arrowup")) my -= 1; if (keys.has("s") || keys.has("arrowdown")) my += 1;
    if (stick.dx || stick.dy) { mx = stick.dx; my = stick.dy; }
    if (mx || my) HUB.tgt = null;
    else if (HUB.tgt) { const dx = HUB.tgt.x - HUB.x, dy = HUB.tgt.y - HUB.y, d = Math.hypot(dx, dy); if (d < 6 || (HUB.tgt.npc && d < 50)) { const n = HUB.tgt.npc; HUB.tgt = null; if (n) hubOpen(n.id); } else { mx = dx / d; my = dy / d; } }
  }
  const m = Math.hypot(mx, my); HUB.moving = m > 0.05;
  if (HUB.moving) { const k = Math.min(1, m) / m, sp = 175; HUB.x += mx * k * sp * dt; HUB.y += my * k * sp * dt; if (Math.abs(mx) > 0.1) HUB.face = mx < 0 ? -1 : 1; }
  HUB.x = Math.max(56, Math.min(VW - 56, HUB.x)); HUB.y = Math.max(150, Math.min(VH - 56, HUB.y));
  for (const o of [...SOLID, ...NPCS]) { const dx = HUB.x - o.x, dy = HUB.y - o.y, d = Math.hypot(dx, dy), rr = (o.r ?? 16) + 12; if (d < rr && d > 0.01) { HUB.x = o.x + dx / d * rr; HUB.y = o.y + dy / d * rr; } }
  if (HUB.x > 580 && HUB.x < 704 && HUB.y < 236) HUB.y = 236;   // 櫃台後面不能進
  // 最近的 NPC
  let best = null, bd = 62; for (const n of NPCS) { const d = Math.hypot(n.x - HUB.x, n.y - HUB.y); if (d < bd) { bd = d; best = n; } } HUB.near = best;
  const inP = Math.hypot(PORTAL.x - HUB.x, PORTAL.y + 40 - HUB.y) < 40; if (inP && !HUB.inPortal && !HUB.modal) hubOpen("start"); HUB.inPortal = inP;
  if (HUB.ui) { const b = HUB.ui.querySelector("#hubUse"); if (b) b.style.display = isTouch && (HUB.near || HUB.inPortal) && !HUB.modal ? "" : "none"; const c = HUB.ui.querySelector("#hubCry"); if (c) { let r = 0; try { r = rubies(); } catch { } const t = `💎 ${Math.floor(meta.crystals)}` + (r ? `　🔴 ${r}` : ""); updateUiText(c, t); } }
  // 粒子：營火火星、螢火蟲、傳送門光點
  if (Math.random() < dt * 14) HUB.parts.push({ x: 400 + (Math.random() - 0.5) * 18, y: 312, vx: (Math.random() - 0.5) * 16, vy: -40 - Math.random() * 40, life: 1 + Math.random(), c: Math.random() < 0.5 ? "#ffb04a" : "#ffe08a", s: 2 });
  if (Math.random() < dt * 10) { const a = Math.random() * TAU; HUB.parts.push({ x: PORTAL.x + Math.cos(a) * 60, y: PORTAL.y + Math.sin(a) * 70, vx: -Math.cos(a) * 40, vy: -Math.sin(a) * 46, life: 1.3, c: Math.random() < 0.5 ? "#c08aff" : "#7ae8ff", s: 2 }); }
  if (Math.random() < dt * 2.2) HUB.parts.push({ x: 60 + Math.random() * 680, y: 170 + Math.random() * 260, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 10, life: 3, c: "#d8ff8a", s: 2, ff: 1 });
  for (const p of HUB.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  HUB.parts = HUB.parts.filter((p) => p.life > 0).slice(-220);
}

// ---------------------------------------------------------------- 畫
function glow(x, y, r, rgb, a) { if (G.bloomK) moonGlow(x, y, r, rgb, a * 1.85); }
// 12-10 主人：大廳含文字的框框改成像素風的橫橢圓牌子。一格 2px、硬邊不抗鋸齒；銅框＋深色底全部統一，
// NPC 的代表色只留在第一行字和兩端的小寶石上。OV_N 是橢圓的「方」度（2＝正橢圓，越大越接近圓角方塊；2.4 放字比較不浪費寬度）
const OV_U = 2, OV_N = 2.4, SIGN_H = 48;
const ovF = (r) => r >= 1 ? 0 : Math.pow(1 - Math.pow(r, OV_N), 1 / OV_N);
// 文字半寬 hw、離中心最遠 e（px），牌子半高 B 格 → 需要的半寬（格）
const ovNeed = (hw, e, B) => Math.max(Math.ceil(B * 1.7), Math.ceil((hw + 3) / Math.max(0.3, ovF(e / ((B - 1) * OV_U))) / OV_U) + 1);
const PLATE_DARK = { out: "#120b0c", hi: "#f0cf7a", rim: "#c2923f", lo: "#7c4f26", fill: "#2a1c1e", sh: "#180f12" };
const PLATE_LIGHT = { out: "#2a1808", hi: "#fff6d0", rim: "#f2c75c", lo: "#b07a26", fill: "#ffe08a", sh: "#ffe9a6" };
function ovalPlate(x, y, A, B, p, tail, gem) {
  const U = OV_U, xc = Math.round(x / U) * U, yc = Math.round(y / U) * U, R = [];
  for (let j = -B; j < B; j++) R.push(Math.max(1, Math.round(A * ovF(Math.abs(j + 0.5) / B))));
  const r = (j) => j < -B || j >= B ? 0 : R[j + B], row = (j, hw) => { if (hw > 0) cx.fillRect(xc - hw * U, yc + j * U, hw * 2 * U, U); };
  cx.fillStyle = p.out; for (let j = -B - 1; j <= B; j++) row(j, Math.max(r(j) + (r(j) ? 1 : 0), r(j - 1), r(j + 1)));
  if (tail) { cx.fillRect(xc - 3 * U, yc + B * U, 6 * U, U); cx.fillRect(xc - 2 * U, yc + (B + 1) * U, 4 * U, U); cx.fillRect(xc - U, yc + (B + 2) * U, 2 * U, U); }
  for (let j = -B; j < B; j++) { cx.fillStyle = j < -B * 0.4 ? p.hi : j < B * 0.35 ? p.rim : p.lo; row(j, r(j)); }
  if (tail) { cx.fillStyle = p.lo; cx.fillRect(xc - 2 * U, yc + B * U, 4 * U, U); cx.fillRect(xc - U, yc + (B + 1) * U, 2 * U, U); }
  let top = true; for (let j = -B; j < B; j++) { const hw = Math.min(r(j) - 1, r(j - 1), r(j + 1)); if (hw <= 0) continue; cx.fillStyle = top ? p.sh : p.fill; top = false; row(j, hw); }
  if (gem) for (const s of [-1, 1]) { const gx = xc + s * (r(0) - 3) * U - U; cx.fillStyle = p.out; cx.fillRect(gx - U, yc - 2 * U, 4 * U, 4 * U); cx.fillStyle = gem; cx.fillRect(gx, yc - U, 2 * U, 2 * U); cx.fillStyle = "#ffffff"; cx.fillRect(gx, yc - U, U, U); }
  return { xc, yc };
}
function sign(x, y, t1, t2, col) {
  const B = 10; cx.font = "12px Cubic11, sans-serif"; const w1 = cx.measureText(t1).width; cx.font = "10px Cubic11, sans-serif"; const w2 = cx.measureText(t2).width;
  const A = Math.max(ovNeed(w1 / 2, 12, B), ovNeed(w2 / 2, 13, B)) + 3;   // +3 格留給兩端的寶石
  const { xc, yc } = ovalPlate(x, y - SIGN_H + (B + 1) * OV_U, A, B, PLATE_DARK, true, col);
  cx.textAlign = "center"; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = col; fillTextIc(t1, xc, yc - 1, 12); cx.fillStyle = "#e6dcc4"; cx.font = "10px Cubic11, sans-serif"; cx.fillText(t2, xc, yc + 11);
}
function hubDraw() {
  const t = performance.now() / 1000;
  cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH);
  const hasPlate = moonPlateReady(1);
  if (!HUB.bg || HUB.court !== hasPlate) { HUB.bg = hubBake(); HUB.court = hasPlate; }
  if (HUB.bg) cx.drawImage(HUB.bg, 0, 0, VW, VH); else { cx.fillStyle = "#1c1a24"; cx.fillRect(40, 80, VW - 80, VH - 120); }
  // 牆上火把
  if (HUB.court) courtLamps(1, true);
  else for (const tx of [120, 220, 580, 680]) { const fl = 0.8 + 0.2 * Math.sin(t * 9 + tx); cx.fillStyle = "#3a2a1a"; cx.fillRect(tx - 2, 58, 4, 14); cx.fillStyle = "#ff8a2a"; cx.fillRect(tx - 4, 48 - fl * 4, 8, 10 + fl * 4); cx.fillStyle = "#ffe08a"; cx.fillRect(tx - 2, 52 - fl * 2, 4, 6); }
  // 傳送門
  { const p = PORTAL; cx.save(); cx.translate(p.x, p.y);
    for (let i = 5; i >= 0; i--) { const k = i / 5, a = t * (1.4 - k * 0.6) + i; cx.strokeStyle = i % 2 ? `rgba(122,232,255,${0.35 + 0.4 * (1 - k)})` : `rgba(192,138,255,${0.4 + 0.4 * (1 - k)})`; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(0, 0, 14 + k * 34, 20 + k * 40, 0, a, a + TAU * 0.75); cx.stroke(); }
    cx.fillStyle = "rgba(20,8,40,0.85)"; cx.beginPath(); cx.ellipse(0, 0, 12, 18, 0, 0, TAU); cx.fill(); cx.restore();
    cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#e8d8ff"; fillTextIc("🌀 深淵入口", p.x, p.y - 64, 13); }
  // 難度石碑上的字
  { const d = DATA.difficulty[meta.diff ?? "normal"] ?? DATA.difficulty.normal; cx.font = "10px Cubic11, sans-serif"; cx.textAlign = "center"; { const B = 5, o = ovalPlate(108, 202, ovNeed(cx.measureText(d.name).width / 2, 6, B), B, PLATE_DARK, false, ""); cx.fillStyle = d.color; cx.fillText(d.name, o.xc, o.yc + 4); } cx.fillStyle = d.color; cx.fillRect(100, 162, 16, 3); cx.fillRect(104, 170, 8, 3); glow(108, 168, 26, "255,160,100", 0.12 + 0.05 * Math.sin(t * 2)); }
  // 職業台座：輪流顯示職業圖示
  { const ks = Object.keys(DATA.chars); [95, 245].forEach((px, i) => { const c = DATA.chars[ks[(Math.floor(t / 2) + i * 2) % ks.length]]; glow(px, 334, 24, "120,200,255", 0.16); icDraw(c.icon, px - 12, 322 + Math.sin(t * 2 + i) * 3, 24); }); }
  // 神器櫃台上的展示品
  { const ids = Object.keys(DATA.artifacts).slice(0, 3); ids.forEach((id, i) => { const s = spr("weapons/" + id), x = 606 + i * 36, y = 190 + Math.sin(t * 2 + i) * 2; glow(x, y, 22, "255,80,80", 0.18); if (s) { const sc = Math.min(28 / s.w, 18 / s.h); cx.drawImage(s.img, 0, 0, s.w, s.h, x - s.w * sc / 2, y - s.h * sc / 2, s.w * sc, s.h * sc); } }); }
  // 鍛造爐光
  glow(698, 372, 46, "255,140,60", 0.16 + 0.06 * Math.sin(t * 5));
  // 營火
  { const fs = spr("story/campfire"); glow(400, 312, 120, "255,160,70", 0.16 + 0.04 * Math.sin(t * 3)); if (fs) blit(fs, 400, 306, animF(8), 48); else { cx.fillStyle = "#ff8a2a"; cx.fillRect(392, 298, 16, 16); } }
  { const cs = spr("story/cat"); if (cs) blit(cs, 452, 326, animF(3), 34); }
  if (MERCH_ON) drawStall(t);
  // 依 y 排序畫 NPC 和玩家
  const ents = [...NPCS.filter((n) => !n.board).map((n) => ({ y: n.y, f: () => drawNpcHub(n, t) })), { y: HUB.y, f: drawHubPlayer }];
  ents.sort((a, b) => a.y - b.y); for (const e of ents) e.f();
  for (const n of NPCS) sign(n.x, n.board ? n.y - 22 : n.stand ? n.y - 56 : n.ench ? n.y - 40 : n.y - 34, n.role, n.name, n.col);
  for (const p of HUB.parts) { cx.globalAlpha = Math.min(1, p.life) * (p.ff ? 0.5 + 0.5 * Math.sin(t * 6 + p.x) : 1); cx.fillStyle = p.c; cx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); } cx.globalAlpha = 1;
  // 暗角＋光
  { const g = cx.createRadialGradient(VW / 2, VH / 2 + 30, 160, VW / 2, VH / 2, 520); g.addColorStop(0, "rgba(5,4,12,0)"); g.addColorStop(1, "rgba(5,4,12,0.42)"); cx.fillStyle = g; cx.fillRect(0, 0, VW, VH);
    cx.globalCompositeOperation = "lighter"; glow(PORTAL.x, PORTAL.y, 110, "140,90,255", 0.18 + 0.05 * Math.sin(t * 2)); glow(400, 312, 90, "255,140,60", 0.12); cx.globalCompositeOperation = "source-over"; }
  // 互動提示
  if (!HUB.modal) {
    if (MERCH_ON && HUB.near !== SHOP_NPC && !merchSeen()) bubble(SHOP_NPC.x, SHOP_NPC.y - 34 - SIGN_H - 20, "今天有新貨");
    const n = HUB.near; if (n) bubble(n.x, (n.board ? n.y - 22 : n.stand ? n.y - 56 : n.ench ? n.y - 40 : n.y - 34) - SIGN_H - 20, isTouch ? "按右下角按鈕" : "E 互動");
    else if (HUB.inPortal) bubble(PORTAL.x, PORTAL.y - 84, isTouch ? "按右下角按鈕出發" : "E 出發");
    cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "rgba(220,220,235,0.7)"; cx.fillText(isTouch ? "左半邊拖曳移動・點 NPC 直接走過去" : "WASD 移動・E 互動・也可以直接點 NPC", VW / 2, VH - 10);
  }
}
// 流浪商人腳邊的地毯：擺著今天的三樣貨（買走的那格空著）
function drawStall(t) {
  const st = merchStock(), got = merchGot(), x0 = SHOP_NPC.x, y0 = SHOP_NPC.y + 38;
  cx.fillStyle = "#3a1c28"; cx.fillRect(x0 - 47, y0 - 11, 94, 24); cx.fillStyle = "#7a3a4e"; cx.fillRect(x0 - 44, y0 - 9, 88, 20); cx.fillStyle = "#e8c070"; for (let i = 0; i < 5; i++) { cx.fillRect(x0 - 41 + i * 20, y0 - 9, 3, 2); cx.fillRect(x0 - 41 + i * 20, y0 + 9, 3, 2); }
  st.forEach((it, i) => {
    if (got.includes(i)) return; const x = x0 - 28 + i * 28, y = y0 + 1 + Math.sin(t * 2 + i) * 1.5, s = spr((it.kind === "w" ? "weapons/" : "relics/") + it.id);
    glow(x, y, 15, "140,255,200", 0.2 + 0.06 * Math.sin(t * 3 + i));
    if (s) { const sc = Math.min(22 / s.w, 16 / s.h); cx.drawImage(s.img, 0, 0, s.w, s.h, Math.round(x - s.w * sc / 2), Math.round(y - s.h * sc / 2), s.w * sc, s.h * sc); }
    else { cx.fillStyle = "#ffe08a"; cx.font = "13px sans-serif"; cx.textAlign = "center"; cx.fillText(it.kind === "r" ? DATA.relics[it.id].icon : "⚔", x, y + 4); }
  });
}
function bubble(x, y, s) { cx.font = "12px Cubic11, sans-serif"; const B = 6, b = Math.round(Math.sin(performance.now() / 200)) * OV_U, { xc, yc } = ovalPlate(x, y + b, ovNeed(cx.measureText(s).width / 2, 7, B), B, PLATE_LIGHT, true, ""); cx.fillStyle = "#1a1408"; cx.textAlign = "center"; cx.fillText(s, xc, yc + 4); }
function drawNpcHub(n, t) {
  if (n.stand) { drawStand(n, t); return; }   // 12-13 衣櫃
  if (n.ench) { drawEnchTable(n, t); return; }   // 12-13 附魔台
  const sp = spr("story/villager_" + n.spr); cx.fillStyle = "rgba(0,0,0,0.35)"; cx.beginPath(); cx.ellipse(n.x, n.y + 18, 12, 4, 0, 0, TAU); cx.fill();
  if (HUB.near === n) glow(n.x, n.y + 6, 40, "255,230,140", 0.18 + 0.06 * Math.sin(t * 5));
  if (sp) blit(sp, n.x, n.y, animF(2, n.x * 0.01), 48, n.x > VW / 2); else { cx.fillStyle = n.col; cx.fillRect(n.x - 8, n.y - 14, 16, 30); }
}
function drawHubPlayer() {
  const sk = ownedSkin(meta.skin), pose = HUB.moving ? "walk" : "idle", ps = (sk && sk !== "explorer" && spr(`player/skin_${sk}_${pose}`)) || spr("player/player_" + pose);
  const c = DATA.chars[ownedChar(meta.char)]; cx.strokeStyle = c?.color ?? "#4a8aff"; cx.lineWidth = 2; cx.globalAlpha = 0.6; cx.beginPath(); cx.ellipse(HUB.x, HUB.y + 13, 15, 6, 0, 0, TAU); cx.stroke(); cx.globalAlpha = 1;
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(HUB.x, HUB.y + 12, 12, 5, 0, 0, TAU); cx.fill();
  if (ps) { const dw = ps.w >= 48 ? 48 : 46, dh = dw * ps.h / ps.w; blit(ps, HUB.x, HUB.y + 12 - dh * ((ps.h >= 48 ? 42 : 21) / ps.h) + dh / 2, animF(HUB.moving ? 10 : 3), dw, HUB.face < 0); drawArmOn({ arm: armWear(), armHide: !!meta.armHide }, HUB.x, HUB.y); }   /* 12-13 穿著的盔甲 */
  else { cx.fillStyle = "#4a8aff"; cx.beginPath(); cx.arc(HUB.x, HUB.y, 12, 0, TAU); cx.fill(); }
}

// ---------------------------------------------------------------- 介面（DOM）：右上選單、結晶、手機互動鍵、各 NPC 的視窗
function hubCss() {
  if ($("hubCss")) return; const s = document.createElement("style"); s.id = "hubCss";
  s.textContent = `#hubUI{position:fixed;inset:0;pointer-events:none;z-index:5;font-family:Cubic11,sans-serif}
#hubUI .hb{pointer-events:auto;position:absolute;background:rgba(20,16,30,.88);color:#f0e6c8;border:2px solid #c9a45a;padding:6px 12px;font:14px Cubic11,sans-serif;cursor:pointer;box-shadow:0 2px 0 #000}
#hubCry{position:absolute;left:10px;top:10px;background:rgba(10,10,20,.75);color:#7ae8ff;padding:5px 10px;border:1px solid #33385a;font-size:15px}
#hubMenu{right:10px;top:10px}#hubUse{right:max(24px,env(safe-area-inset-right));bottom:24px;width:84px;height:84px;padding:0!important;border:0!important;display:flex;align-items:center;justify-content:center;clip-path:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%);background-image:linear-gradient(rgba(60,44,10,.35),rgba(30,20,6,.6)),url("art/claude/tiles/s1_wall_top.png?v=moon4")!important;background-size:auto,36px 36px;background-color:rgba(255,210,90,.3)!important;image-rendering:pixelated;box-shadow:inset 0 3px 0 rgba(255,255,255,.22),inset 0 -4px 0 rgba(0,0,0,.35)!important}#hubUse img{width:58%;image-rendering:pixelated;pointer-events:none}#hubUse:active{transform:scale(.94)}
.hubModal{position:fixed;inset:0;background:rgba(4,3,10,.62);display:flex;align-items:center;justify-content:center;z-index:30;animation:hubIn .16s ease-out}
@keyframes hubIn{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}
.hubCard{width:min(680px,94vw);max-height:88vh;overflow:auto;background:linear-gradient(#221a30,#151220);border:3px solid #c9a45a;box-shadow:0 0 0 3px #000,0 10px 40px rgba(0,0,0,.6);color:#e8e0d0;padding:14px 16px;font-family:Cubic11,sans-serif}
.hubHead{display:flex;align-items:center;gap:10px;margin-bottom:8px}.hubHead h3{margin:0;flex:1;font-size:20px;letter-spacing:1px}.hubHead .hc{color:#7ae8ff}.hubHead button{background:none;border:1px solid #6a5a80;color:#ddd;font-size:18px;cursor:pointer;padding:2px 10px}
.hubSay{white-space:pre-line;background:rgba(0,0,0,.3);border-left:3px solid #c9a45a;padding:6px 10px;margin:0 0 10px;color:#d8ccb0;font-size:14px}
.hubGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.artC{background:#1c1626;border:2px solid #4a3a5a;padding:8px;text-align:center;cursor:pointer;position:relative}.artC canvas{image-rendering:pixelated;display:block;margin:0 auto 4px;filter:drop-shadow(0 0 6px rgba(255,80,80,.5))}
.artC.own{border-color:#7affc8}.artC.carry{box-shadow:0 0 12px #ff5a5a;border-color:#ff5a5a}.artC.sel{outline:2px solid #ffe08a}.artC b{color:#ff8a8a;display:block;font-size:14px}.artC small{color:#9aa0bc}
.artD{display:flex;gap:12px;align-items:flex-start;background:rgba(0,0,0,.28);padding:10px;margin-bottom:10px;border:1px solid #4a3a5a}.artD canvas{image-rendering:pixelated;flex:none;position:static!important}.artD p{margin:4px 0;font-size:13px;line-height:1.5}
.hubBtn{background:#3a2a50;color:#fff;border:2px solid #c9a45a;padding:8px 14px;font:15px Cubic11,sans-serif;cursor:pointer;margin:4px 4px 0 0}.hubBtn.big{font-size:18px;padding:12px 18px;width:100%;margin:6px 0 0}.hubBtn.go{background:linear-gradient(#b07a24,#7a4a10)!important;border-color:#ffe08a!important;font-size:20px!important}.hubBtn:disabled{opacity:.5;cursor:default}.hubBtn.warn{background:#6a2a2a}
.chWrap{display:flex;align-items:center;gap:8px}.chArrow{background:#2a2240;border:2px solid #6a5a80;color:#fff;font-size:26px;width:48px;height:120px;cursor:pointer}
.chCard{flex:1;display:grid;grid-template-columns:150px 1fr;gap:4px 14px;align-items:center;text-align:left;padding:10px;background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.08),transparent 60%);border:2px solid #4a3a5a;touch-action:pan-y;user-select:none}
.chCard canvas{image-rendering:pixelated;display:block;width:140px!important;height:140px!important;position:static!important;grid-row:1/7;grid-column:1!important;margin:0 auto}.chCard>*{grid-column:2}.chCard .hubBtn{width:auto}.chCard h4{margin:4px 0;font-size:22px}.chCard p{font-size:13px;line-height:1.6;margin:2px 0;color:#d8d0c0}
.chDots{text-align:center;margin-top:6px}.chDots i{display:inline-block;width:8px;height:8px;margin:0 3px;background:#4a4460}.chDots i.on{background:#ffe08a}
.hubMove{border:1px dashed #4a3a5a;padding:8px;margin-top:4px}
.shopG{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.shopC{cursor:default;display:flex;flex-direction:column;gap:4px}.shopC canvas{filter:drop-shadow(0 0 6px rgba(140,255,200,.5))}.shopC b{color:#8affc8}.shopC p{font-size:12px;line-height:1.5;margin:0;color:#d8d0c0;flex:1;text-align:left}.shopC .hubBtn{margin:4px 0 0;width:100%}.shopC.own{opacity:.75}
.shopF{font-size:12px;color:#9aa0bc;margin-top:8px;line-height:1.6}`;
  document.head.appendChild(s);
}
function hubUiInit() {
  if (HUB.ui || !HUB.on) return; hubCss();
  const u = document.createElement("div"); u.id = "hubUI"; u.style.display = "none";
  u.innerHTML = `<div id="hubCry"></div><button class="hb" id="hubMenu"></button><button class="hb" id="hubUse"><img src="art/claude/ui/btn_swap.png?v=moon4" alt=""></button>`; /** @type {any} */ (u.querySelector("#hubMenu")).textContent = "☰ 更多"; /** @type {any} */ (u.querySelector("#hubUse")).setAttribute("aria-label", "互動");
  document.body.appendChild(u); HUB.ui = u;
  /** @type {any} */ (u.querySelector("#hubMenu")).onclick = () => hubOpen("more");
  /** @type {any} */ (u.querySelector("#hubUse")).onclick = () => hubUse();
  const lb = $("lobby"); if (lb) { const b = document.createElement("button"); b.className = "meta"; b.textContent = "🏰 回到大廳廣場"; b.style.cssText = "position:sticky;top:0;z-index:3;width:100%;margin-bottom:8px;border-color:#c9a45a;color:#ffe08a"; b.onclick = () => { HUB.menu = false; setState("lobby"); }; lb.insertBefore(b, lb.firstChild); }
  cv.addEventListener("pointerdown", (e) => { if (!hubActive() || HUB.modal) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH;
    const n = NPCS.find((q) => Math.hypot(q.x - x, q.y - y) < 34); if (n) { HUB.tgt = { x: n.x, y: n.y + 30, npc: n }; return; }
    if (Math.hypot(PORTAL.x - x, PORTAL.y - y) < 60) { HUB.tgt = { x: PORTAL.x, y: PORTAL.y + 40 }; return; }
    if (!isTouch) HUB.tgt = { x, y }; });
  addEventListener("keydown", (e) => { if (!hubActive()) return; if (HUB.modal) { if (e.key === "Escape") hubClose(); return; } if (e.code === "KeyE" || e.key === "Enter") hubUse(); if (e.key === "Escape") hubOpen("more"); });
}
function hubUse() { if (HUB.modal) return; if (HUB.near) hubOpen(HUB.near.id); else if (HUB.inPortal) hubOpen("start"); }
function hubOnState(s) {   // 11_panels setState 會叫：大廳廣場開著就把舊的按鈕大廳藏起來
  if (!HUB.on) return; hubUiInit();
  const act = s === "lobby" && !HUB.menu; if (HUB.ui) HUB.ui.style.display = act ? "" : "none";
  if (act && $("lobby")) /** @type {any} */ ($("lobby")).style.display = "none";
  if (!act) hubClose();
  if (act) { HUB.x = VW / 2; HUB.y = 410; HUB.tgt = null; HUB.inPortal = false; }
}
// 把原本大廳裡的區塊（難度列、升級列）暫時搬進視窗，關掉再搬回去（購買／切換的程式完全沿用）
function borrow(id, into) { const el = $(id); if (!el || !el.parentNode) return; HUB.back.push([el, el.parentNode, el.nextSibling]); into.appendChild(el); }
function hubClose() { if (!HUB.modal) return; for (const [el, p, nx] of HUB.back.reverse()) p.insertBefore(el, nx); HUB.back = []; HUB.modal.remove(); HUB.modal = null; HUB.buyArm = ""; }
// 12-06 〈下一份宣告〉彩蛋：撿到那本手記的紙條後，四個 NPC 的招呼下面多一句（越多張說越多）
function hubEgg(id) {
  const L = LORE2?.HUB?.[id]; if (!L) return ""; const n = lore2Have().size; let pool = null;
  for (const [min, lines] of L) if (n >= min) pool = lines;
  return pool ? "\n「" + pool[Math.floor(Math.random() * pool.length)] + "」" : "";
}
function modal(title, say) {
  hubClose(); const m = document.createElement("div"); m.className = "hubModal";
  m.innerHTML = `<div class="hubCard"><div class="hubHead"><h3></h3><span class="hc"></span><button>✕</button></div>${say ? `<div class="hubSay"></div>` : ""}<div class="hubBody"></div></div>`;
  /** @type {any} */ (m.querySelector("h3")).textContent = title; if (say) /** @type {any} */ (m.querySelector(".hubSay")).textContent = say;
  /** @type {any} */ (m.querySelector(".hc")).textContent = `💎 ${Math.floor(meta.crystals)}`;
  /** @type {any} */ (m.querySelector(".hubHead button")).onclick = hubClose; m.addEventListener("pointerdown", (e) => { if (e.target === m) hubClose(); });
  document.body.appendChild(m); HUB.modal = m; return /** @type {HTMLElement} */ (m.querySelector(".hubBody"));
}
function hubRefresh() { if (!HUB.modal) return; const h = HUB.modal.querySelector(".hc"); if (h) h.textContent = `💎 ${Math.floor(meta.crystals)}`; const k = HUB.modal.dataset.k; if (k === "art") artBody(); else if (k === "char") charBody(); else if (k === "shop") shopBody(); else if (k === "armor") armBody(); else if (k === "ench") enchBody(); }
// 12-06 主人：第一局自動用究極簡單；第二局開始前讓玩家自己選一次難度（只問一次；自己點過難度的人不問）
function diffAsk() { let picked = false, asked = false; try { picked = localStorage.getItem("abyss_diff_picked") === "1"; asked = localStorage.getItem("abyss_diff_asked") === "1"; } catch { } return !picked && !asked && (meta.runs ?? 0) >= 1 && !G.R?.modRun; }
function hubOpen(id) {
  SFX.pick?.();
  if (id === "start" && diffAsk()) id = "diff2";
  if (id === "diff2") { try { localStorage.setItem("abyss_diff_asked", "1"); } catch { } const b = modal("⚔ 這局要玩什麼難度？", "歐恩：「第一局是究極簡單，帶你熟悉一下。從這局開始你自己選——普通以上結晶可以全部帶回來。選好就往傳送門走吧。」"); renderDiff(); borrow("diffRow", b); borrow("diffInfo", b); borrow("todayState", b); }
  else if (id === "diff") { const b = modal("⚔ 選擇難度", "歐恩：「越深的黑暗，越亮的結晶。選好就往傳送門走吧。」" + hubEgg("diff")); renderDiff(); borrow("diffRow", b); borrow("diffInfo", b); borrow("todayState", b); }
  else if (id === "up") { const b = modal("💎 永久升級", "巴頓：「結晶拿來，我幫你把骨頭打硬一點。每一級都永久有效。」" + hubEgg("up")); renderLobby(); borrow("metaShop", b); }
  else if (id === "art") { modal("✦ 神器商店", "莫格：「這些都是從深淵底下撈上來的……買下來，每局開場都能帶一把。」" + hubEgg("art")); HUB.modal.dataset.k = "art"; artBody(); }
  else if (id === "char") { modal("🎭 選擇職業", "薇拉：「左右滑看看，每個職業都有自己的絕活。」" + hubEgg("char")); HUB.modal.dataset.k = "char"; HUB.ci = Math.max(0, Object.keys(DATA.chars).indexOf(ownedChar(meta.char))); charBody(); }
  else if (id === "shop") { try { localStorage.setItem("abyss_merch_seen", merchDay()); } catch { } modal("🧳 流浪商人", "鈴：「路過這裡，今天帶了三樣。買了我就幫你塞進包包，下一局開場直接帶著走。明天我就換別的貨了。」"); HUB.modal.dataset.k = "shop"; anaEv("shop", { a: "open" }); shopBody(); }
  else if (id === "armor") { modal("🚪 衣櫃", "從前三大關的守護者身上掉下來的盔甲都收在這裡。每個部位挑一件穿，可以混搭；同一套穿 2 件、3 件有套裝效果。任何難度都能穿（每日挑戰除外）。"); HUB.modal.dataset.k = "armor"; armBody(); }   // 12-13
  else if (id === "ench") { modal("✨ 附魔台", "書頁上的字在發光。用結晶把附魔一級一級往上升，最高 255 級，每升一級效果都加一樣多；越後面越貴（第 1 級 1000、第 255 級 1000 萬）。附魔永久有效、任何難度都有（每日挑戰除外）。"); HUB.modal.dataset.k = "ench"; enchBody(); }   // 12-13 附魔第一批
  else if (id === "start") startBody();
  else if (id === "more") { hubClose(); HUB.menu = true; renderLobby(); setState("lobby"); }
}
function startBody() {
  const b = modal("🌀 深淵入口", ""), d = DATA.difficulty[meta.diff ?? "normal"] ?? DATA.difficulty.normal, c = DATA.chars[ownedChar(meta.char)];
  const info = document.createElement("div"); info.className = "hubSay"; info.innerHTML = `難度 <b style="color:${d.color}">${d.name}</b>　職業 <b style="color:${c.color}">${c.icon} ${c.name}</b>` + (meta.carry && meta.arts?.[meta.carry] ? `　✦ 帶著 <b style="color:#ff8a8a">${DATA.weapons[meta.carry].name}</b>` : "") + (() => { const w = armWear(), n = AR_SLOTS.filter((s) => w[s]).length; return n ? `　🛡 穿著盔甲 ${n} 件` : ""; })(); b.appendChild(info);
  const add = (txt, id, cls = "") => { const src = $(id); if (!src || src.style.display === "none") return; const x = document.createElement("button"); x.className = "hubBtn big " + cls; x.textContent = txt; x.onclick = () => { hubClose(); src.click(); }; b.appendChild(x); };
  { const cont = $("bContinue"); if (cont && cont.style.display !== "none") add(cont.textContent || "▶ 繼續上一局", "bContinue"); }
  add("▶ 開始冒險", "bStart", "go"); add("∞ 無盡模式", "bEndless"); add("📅 今日挑戰（大家同一張地圖）", "bDaily"); add("👥 連線（最多 4 人）", "bMp");
}
// 12-07 流浪商人的視窗：今天的三樣貨＋包包。伺服器會再檢查一次（價格、今天買過沒、包包滿了沒），這裡只是先擋明顯不行的
function shopBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const st = merchStock(), got = merchGot(), bag = merchBag(), M = DATA.merchant;
  const grid = document.createElement("div"); grid.className = "hubGrid shopG";
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:18px;margin:6px 0 2px"; msg.textContent = note;
  for (const it of st) {
    const k = it.kind, bought = got.includes(it.slot), arm = HUB.buyArm === "shop:" + it.slot, c = document.createElement("div"); c.className = "artC shopC" + (bought ? " own" : "");
    c.appendChild(cxIcon(k, it.id, 56));
    const nm = document.createElement("b"); nm.textContent = cxName(k, it.id);
    const tag = document.createElement("small"); tag.textContent = k === "w" ? "開局武器（換掉起始的手槍）" : "開局遺物";
    const ds = document.createElement("p"); ds.textContent = cxDesc(k, it.id)[0];
    const btn = document.createElement("button"); btn.className = "hubBtn";
    if (bought) { btn.textContent = "✔ 今天買過了"; btn.disabled = true; }
    else {
      btn.textContent = arm ? `確定花 💎${it.price} 買下？` : `💎 ${it.price} 買下`; if (arm) btn.classList.add("warn");
      btn.onclick = () => {
        const why = bag.length >= M.bagMax ? "包包滿了，先去冒險用掉再來。" : k === "w" && bag.some((x) => x.k === "w") ? "包包裡已經有一把武器了，先去冒險用掉再來。" : meta.crystals < it.price ? `結晶不足：還差 ${it.price - Math.floor(meta.crystals)} 顆` : "";
        if (why) { msg.textContent = why; return; }
        if (!arm) { HUB.buyArm = "shop:" + it.slot; shopBody(); return; } HUB.buyArm = "";
        if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } btn.disabled = true;
          api("merch", { slot: it.slot, day: merchDay() }).then(() => { SFX.pick(); anaEv("shop", { a: "buy", s: it.slot, id: it.id }); hubRefresh(); }).catch((e) => { if (HUB.modal?.dataset.k === "shop") shopBody("⚠ " + e.message); }); return; }
        meta.crystals -= it.price; meta.merch = { day: merchDay(), got: [...got, it.slot], bag: [...bag, { k, id: it.id }] }; saveNow(); SFX.pick(); hubRefresh();
      };
    }
    c.append(nm, tag, ds, btn); grid.appendChild(c);
  }
  const pack = document.createElement("div"); pack.className = "hubSay"; pack.style.margin = "4px 0 0";
  pack.textContent = bag.length ? `🎒 包包（下一局開場帶上）：${bag.map((x) => cxName(x.k, x.id)).join("、")}` : "🎒 包包是空的。買下的貨會在下一局開場帶上，只用一次。";
  const left = 86400000 - (Date.now() + 8 * 3600000) % 86400000, foot = document.createElement("div"); foot.className = "shopF";
  foot.textContent = `每樣每天只能買一次。今日挑戰和連線當隊友時不會用掉，會留在包包。${Math.floor(left / 3600000)} 小時 ${Math.floor(left % 3600000 / 60000)} 分後換貨。`;
  b.append(grid, msg, pack, foot);
}
// 伺服器回的訊息（放在這裡是為了讓翻譯工具收得到這幾句）
const MERCH_MSG = ["流浪商人還沒開張", "商人已經換貨了，請重新打開看看", "這樣今天已經買過了", "包包滿了，先去冒險用掉再來", "包包裡已經有一把武器了，先去冒險用掉再來"]; void MERCH_MSG;
function artBody() {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const ids = Object.keys(DATA.artifacts); if (!HUB.modal.dataset.sel) HUB.modal.dataset.sel = ids[0];
  const sel = HUB.modal.dataset.sel, own = (id) => !!meta.arts?.[id], price = DATA.artifacts[sel].price;
  const det = document.createElement("div"); det.className = "artD"; det.appendChild(cxIcon("a", sel, 96)); const tx = document.createElement("div"); const ds = cxDesc("a", sel);
  tx.innerHTML = `<b style="color:#ff6a6a;font-size:18px">${cxName("a", sel)}</b><p></p><p style="color:#c9b880;font-size:12px"></p>`; /** @type {any} */ (tx.querySelectorAll("p")[0]).textContent = ds[0]; /** @type {any} */ (tx.querySelectorAll("p")[1]).textContent = ds[1] || "";
  const btn = document.createElement("button"); btn.className = "hubBtn"; const msg = document.createElement("div"); msg.style.cssText = "font-size:12px;color:#ffb0b0;margin-top:4px";
  if (!own(sel)) {
    btn.textContent = HUB.buyArm === "art:" + sel ? `確定花 💎${price} 買下？` : `💎 ${price} 買下`; if (HUB.buyArm === "art:" + sel) btn.classList.add("warn");
    btn.onclick = () => { if (meta.crystals < price) { msg.textContent = `結晶不足：還差 ${price - Math.floor(meta.crystals)} 顆`; return; } if (HUB.buyArm !== "art:" + sel) { HUB.buyArm = "art:" + sel; artBody(); return; } HUB.buyArm = "";
      if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } api("buy", { kind: "art", id: sel }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => { msg.textContent = "⚠ " + e.message; }); return; }
      meta.crystals -= price; meta.arts = { ...(meta.arts || {}), [sel]: true }; meta.carry = sel; saveNow(); SFX.pick(); hubRefresh(); };
  } else {
    const on = meta.carry === sel; btn.textContent = on ? "✔ 開場會帶著它（點一下改成不帶）" : "帶著它開場";
    btn.onclick = () => { const v = on ? "" : sel; if (ACC.on) { api("set", { carry: v }).then(hubRefresh).catch((e) => { msg.textContent = "⚠ " + e.message; }); return; } meta.carry = v; saveNow(); hubRefresh(); };
  }
  tx.append(btn, msg); det.appendChild(tx); b.appendChild(det);
  const grid = document.createElement("div"); grid.className = "hubGrid";
  for (const id of ids) { const c = document.createElement("div"); c.className = "artC" + (own(id) ? " own" : "") + (meta.carry === id && own(id) ? " carry" : "") + (id === sel ? " sel" : ""); c.appendChild(cxIcon("a", id, 56)); const nm = document.createElement("b"); nm.textContent = cxName("a", id); const pr = document.createElement("small"); pr.textContent = own(id) ? (meta.carry === id ? "✦ 開場帶著" : "✔ 已擁有") : `💎 ${DATA.artifacts[id].price}`; c.append(nm, pr); c.onclick = () => { HUB.modal.dataset.sel = id; HUB.buyArm = ""; artBody(); }; grid.appendChild(c); }
  b.appendChild(grid);
}
// 12-13 附魔台視窗：每種附魔一列，顯示等級、現在的效果、下一級價格，按鈕 +1／+10／升到買不起
const ENB = { busy: false };
function enFmt(id, l) {
  const f = DATA.ench.list[id].fmt, v = enVal(id, l);
  if (f === "int") return l === 1 ? "每 50 級 +1 格" : `+${Math.floor(v + 1e-9)} 格`;   // 12-13 耐久：護盾是整數格
  if (f === "x") return `×${Math.round(v * 100) / 100}`;   // 12-13 尖刺：基礎傷害的幾倍
  return (f === "neg" ? "-" : "+") + (Math.round(v * 1000) / 10) + "%";
}
function enchBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = "";
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:16px;margin:0 0 6px"; msg.textContent = note; b.append(msg);
  const buy = (id, n) => {
    if (ENB.busy) return; const P = enPlan(id, n); if (!P.n) { enchBody("💎 結晶不夠"); return; }
    if (!ACC.on) { enBuyLocal(id, n); SFX.pick(); hubRefresh(); return; }
    if (!ACC.ok) { enchBody("⚠ 連不到進度伺服器，現在不能附魔。"); return; }
    ENB.busy = true; api("buy", { kind: "ench", id, n: P.n }).then(() => { SFX.pick(); ENB.busy = false; hubRefresh(); }).catch((e) => { ENB.busy = false; enchBody("⚠ " + e.message); });
  };
  if (ENT.on) {   // 12-13 測試網址：直接設定下一局的附魔等級（不花結晶；用了的局不結算）
    const t = document.createElement("div"); t.style.cssText = "border:2px dashed #9aff7a;border-radius:8px;padding:8px 10px;margin:0 0 10px;font-size:13px;color:#c8f0b0";
    t.textContent = ENT.lv ? "🛠 測試等級開著：下一局用下面每一排右邊的「測試」等級，不結算、不帶回結晶。" : "🛠 測試網址專用：每一排可以直接設定測試等級（不花結晶）；用了測試等級的局不結算、不帶回結晶。";
    const row = document.createElement("div"); row.style.cssText = "display:flex;gap:6px;margin-top:6px;flex-wrap:wrap";
    const mk = (txt, fn) => { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = "flex:1;min-width:90px;font-size:13px;padding:5px 6px"; x.textContent = txt; x.onclick = () => { fn(); enchBody(); }; return x; };
    row.append(mk("全部 255 級", () => { ENT.lv = Object.fromEntries(Object.keys(DATA.ench.list).map((k) => [k, DATA.ench.max])); }), mk("全部 50 級", () => { ENT.lv = Object.fromEntries(Object.keys(DATA.ench.list).map((k) => [k, 50])); }), mk("關掉測試等級", () => { ENT.lv = null; }));
    t.append(row); b.append(t);
  }
  for (const [id, E] of Object.entries(DATA.ench.list)) {
    const l = ENT.lv ? enLv(id, ENT.lv) : enLv(id), max = DATA.ench.max, full = l >= max, row = document.createElement("div");
    row.style.cssText = "border:1px solid #4a3a6a;border-radius:8px;padding:8px 10px;margin:0 0 8px;background:rgba(60,40,90,0.25)";
    const top = document.createElement("div"); top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:baseline";
    const nm = document.createElement("b"); nm.style.color = "#e0c8ff"; nm.textContent = `${E.icon} ${E.name}`;
    const lvS = document.createElement("span"); lvS.style.cssText = "color:#c8b8e8;font-size:13px"; lvS.textContent = `Lv ${l} / ${max}`;
    top.append(nm, lvS);
    const ef = document.createElement("div"); ef.style.cssText = "font-size:13px;color:#b8b0d0;margin:3px 0 6px";
    ef.textContent = `${E.desc}：現在 ${enFmt(id, l)}` + (full ? "（已滿級）" : `　→ 下一級 ${enFmt(id, l + 1)}（每級 ${enFmt(id, 1)}）`);
    row.append(top, ef);
    if (ENT.lv) {   // 12-13 測試等級：每一排直接選 0／50／100／255
      const btns = document.createElement("div"); btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      for (const v of [0, 50, 100, 255]) { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = `flex:1;min-width:60px;font-size:13px;padding:5px 6px;${l === v ? "border-color:#9aff7a;color:#9aff7a" : ""}`; x.textContent = `測試 ${v}`; x.onclick = () => { ENT.lv[id] = v; enchBody(); }; btns.append(x); }
      row.append(btns); b.append(row); continue;
    }
    if (!full) {
      const btns = document.createElement("div"); btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      const P1 = enPlan(id, 1), P10 = enPlan(id, 10), PA = enPlan(id, max);
      const mk = (txt, P, n) => { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = "flex:1;min-width:90px;font-size:13px;padding:5px 6px"; x.textContent = txt; x.disabled = !P.n || ENB.busy; x.onclick = () => { if (!buyOk("ench:" + id + ":" + n, x, `💎${P.cost.toLocaleString()}`)) return; buy(id, n); }; return x; };   /* 跟永久升級一樣按兩次才買 */
      btns.append(mk(`+1　💎${enCost(l).toLocaleString()}`, P1, 1));
      if (P10.n > 1) btns.append(mk(`+${P10.n}　💎${P10.cost.toLocaleString()}`, P10, P10.n));
      if (PA.n > P10.n) btns.append(mk(`升到買不起 +${PA.n}　💎${PA.cost.toLocaleString()}`, PA, PA.n));
      row.append(btns);
    }
    b.append(row);
  }
  const ft = document.createElement("small"); ft.style.cssText = "display:block;color:#9aa0bc"; ft.textContent = `💎 現在有 ${Math.floor(meta.crystals).toLocaleString()} 結晶。鋒利只對近戰武器有效；保護是被打中時有機率整下擋掉。`; b.append(ft);
}// 12-13 主人：大廳附魔台（先放外觀）。黑曜石底座、紅布桌面、上面一本會飄的書，旁邊飄紫色符文
function drawEnchTable(n, t) {
  const x = Math.round(n.x), y = Math.round(n.y), near = HUB.near === n;
  glow(x, y - 14, near ? 46 : 34, "190,130,255", (near ? 0.22 : 0.12) + 0.05 * Math.sin(t * 3));
  cx.fillStyle = "rgba(0,0,0,0.35)"; cx.beginPath(); cx.ellipse(x, y + 16, 22, 5, 0, 0, TAU); cx.fill();
  cx.fillStyle = "#14101e"; cx.fillRect(x - 20, y - 4, 40, 20);                     // 黑曜石底座
  cx.fillStyle = "#2a2040"; cx.fillRect(x - 18, y - 2, 36, 16);
  cx.fillStyle = "#3e3060"; cx.fillRect(x - 14, y + 2, 4, 3); cx.fillRect(x + 6, y + 7, 5, 3); cx.fillRect(x - 4, y + 10, 3, 2);
  cx.fillStyle = "#7a1e2a"; cx.fillRect(x - 22, y - 10, 44, 8);                     // 紅布桌面
  cx.fillStyle = "#a83040"; cx.fillRect(x - 22, y - 10, 44, 2);
  cx.fillStyle = "#3ad0c0"; for (const dx of [-22, 18]) cx.fillRect(x + dx, y - 10, 4, 4);   // 四角的鑽石
  const by = y - 26 + Math.round(Math.sin(t * 2) * 2), open = 0.6 + 0.4 * Math.sin(t * 1.3);  // 飄浮的書
  const pw = Math.round(9 * open) + 3;
  cx.fillStyle = "#5a2a14"; cx.fillRect(x - pw - 1, by - 1, pw * 2 + 2, 10);
  cx.fillStyle = "#efe2c0"; cx.fillRect(x - pw, by, pw, 8); cx.fillStyle = "#e0d0a8"; cx.fillRect(x, by, pw, 8);
  cx.fillStyle = "#8a7a60"; for (let i = 0; i < 3; i++) { cx.fillRect(x - pw + 2, by + 2 + i * 2, pw - 4, 1); cx.fillRect(x + 2, by + 2 + i * 2, pw - 4, 1); }
  cx.fillStyle = "#4a1a0a"; cx.fillRect(x - 1, by - 1, 2, 10);
  for (let i = 0; i < 4; i++) {                                                         // 往書飄的符文
    const k = (t * 0.5 + i / 4) % 1, a = i * 1.7 + 0.6;
    const gx = x + Math.cos(a) * 30 * (1 - k), gy = by + 4 + Math.sin(a) * 18 * (1 - k) - 6 * k;
    cx.globalAlpha = Math.sin(k * Math.PI) * 0.9; cx.fillStyle = "#d8b0ff";
    cx.fillRect(Math.round(gx), Math.round(gy), 2, 2); cx.fillRect(Math.round(gx) + (i % 2 ? 2 : -2), Math.round(gy) + 2, 2, 1);
  }
  cx.globalAlpha = 1;
}// 12-13 主人：衣櫃。普通的木頭衣櫃、兩扇木門，靠上面的牆擺著（走近時只發一點光，不開門）
function drawStand(n, t) {
  const x = Math.round(n.x), y = Math.round(n.y), near = HUB.near === n;
  const L = x - 24, T = y - 54, W = 48, H = 74;
  if (near) glow(x, y - 16, 50, "255,230,160", 0.16 + 0.05 * Math.sin(t * 5));
  cx.fillStyle = "rgba(0,0,0,0.35)"; cx.fillRect(L - 2, y + 18, W + 4, 5);                                      // 地上的影子
  cx.fillStyle = "#2a1a10"; cx.fillRect(L - 3, T - 3, W + 6, H + 3);                                          // 外框
  cx.fillStyle = "#6a4428"; cx.fillRect(L - 5, T - 7, W + 10, 6); cx.fillStyle = "#8a5a34"; cx.fillRect(L - 5, T - 7, W + 10, 2);   // 頂板
  for (const s of [0, 1]) {                                                                                     // 兩扇門
    const dx = L + s * (W / 2);
    cx.fillStyle = "#7a4e2c"; cx.fillRect(dx, T, W / 2 - 1, H - 8);
    cx.fillStyle = "#664026"; cx.fillRect(dx + 4, T + 5, W / 2 - 9, 24); cx.fillRect(dx + 4, T + 34, W / 2 - 9, 28);   // 門板凹槽
    cx.fillStyle = "#8e5e36"; cx.fillRect(dx + 4, T + 5, W / 2 - 9, 2); cx.fillRect(dx + 4, T + 34, W / 2 - 9, 2);
    cx.fillStyle = "#e0b060"; cx.fillRect(s ? dx + 3 : dx + W / 2 - 6, T + 30, 2, 4);                         // 把手
  }
  cx.fillStyle = "#2a1a10"; cx.fillRect(x - 1, T, 2, H - 8);                                                    // 門縫
  cx.fillStyle = "#5a3820"; cx.fillRect(L - 3, T + H - 8, W + 6, 6);                                           // 底座
  cx.fillStyle = "#3a2414"; cx.fillRect(L - 1, T + H - 2, 5, 4); cx.fillRect(L + W - 4, T + H - 2, 5, 4);      // 腳
}function armCanvas(set, slot, own, px = 4) { const c = document.createElement("canvas"); c.width = 12 * px + 2 * px; c.height = 10 * px + 2 * px; c.style.cssText = "image-rendering:pixelated;display:block;margin:2px auto 10px;filter:none;background:none;position:static"; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; drawArmIcon(g, set, slot, c.width / 2, c.height / 2 + px, px, !own); return c; }
function armBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const A = DATA.gear, w = armWear(), cnt = armCounts(w);
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:16px;margin:0 0 6px"; msg.textContent = note;
  { const hid = !!meta.armHide, hb = document.createElement("button"); hb.className = "hubBtn"; hb.style.margin = "0 0 8px"; hb.textContent = hid ? "👁 盔甲外觀：隱藏中（點一下顯示）" : "👁 盔甲外觀：顯示中（點一下隱藏）";   /* 12-13 主人：可以隱藏盔甲樣式，效果照樣有 */
    const tip = document.createElement("small"); tip.style.cssText = "display:block;color:#9aa0bc;margin:-4px 0 8px"; tip.textContent = "隱藏只是看不到，穿在身上的效果照樣有。";
    hb.onclick = () => { if (ACC.on) { if (!ACC.ok) { armBody("⚠ 連不到進度伺服器，現在不能換。"); return; } api("set", { armHide: !hid }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => armBody("⚠ " + e.message)); return; } meta.armHide = !hid; saveNow(); SFX.pick(); hubRefresh(); };
    b.append(hb, tip); }
  const save = (nw) => { if (ACC.on) { if (!ACC.ok) { armBody("⚠ 連不到進度伺服器，現在不能換。"); return; } api("set", { wear: nw }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => armBody("⚠ " + e.message)); return; } meta.wear = nw; saveNow(); SFX.pick(); hubRefresh(); };
  for (const [sid, S] of Object.entries(A.sets)) {
    const box = document.createElement("div"); box.style.cssText = `border:2px solid ${S.dark};background:rgba(0,0,0,.25);padding:8px;margin-bottom:8px`;
    const h = document.createElement("div"); h.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;gap:8px;flex-wrap:wrap";
    const own = AR_SLOTS.filter((k) => armOwned(sid, k)).length;
    h.innerHTML = `<b style="color:${S.col};font-size:17px"></b><small style="color:#9aa0bc"></small>`; /** @type {any} */ (h.querySelector("b")).textContent = `${S.name}（${S.theme}）`; /** @type {any} */ (h.querySelector("small")).textContent = `第 ${S.floor} 大關的守護者掉落・已收集 ${own}/3`;
    const grid = document.createElement("div"); grid.className = "hubGrid"; grid.style.gridTemplateColumns = "repeat(3,1fr)";
    for (const k of AR_SLOTS) {
      const has = armOwned(sid, k), on = w[k] === sid, c = document.createElement("div"); c.className = "artC" + (has ? " own" : "") + (on ? " carry" : ""); if (on) c.style.cssText = `border-color:${S.col};box-shadow:0 0 12px ${S.col}`;
      c.appendChild(armCanvas(sid, k, has)); const nm = document.createElement("b"); nm.style.color = has ? S.col : "#777"; nm.textContent = has ? S[k].name : `？？？（${A.slots[k]}）`;
      const ds = document.createElement("small"); ds.style.display = "block"; ds.textContent = has ? S[k].desc : `在第 ${S.floor} 大關打倒守護者有機會掉落`;
      const st = document.createElement("small"); st.style.cssText = "display:block;margin-top:4px;color:" + (on ? "#7affc8" : "#c9b880"); st.textContent = !has ? "" : on ? `✔ 穿著（點一下脫下）` : `點一下穿上（${A.slots[k]}）`;
      c.append(nm, ds, st); if (has) c.onclick = () => { const nw = { ...(meta.wear || {}) }; for (const s of AR_SLOTS) if (!w[s]) delete nw[s]; if (on) delete nw[k]; else nw[k] = sid; save(nw); };
      else c.style.cursor = "default";
      grid.appendChild(c);
    }
    const bon = document.createElement("div"); bon.style.cssText = "font-size:12px;line-height:1.6;margin-top:6px";
    for (const [need, txt] of [[2, S.two], [3, S.three]]) { const d = document.createElement("div"); const ok = (cnt[sid] ?? 0) >= need; d.style.color = ok ? S.col : "#7a7890"; d.textContent = `${ok ? "✔" : "・"} 穿 ${need} 件：${txt}`; bon.appendChild(d); }
    box.append(h, grid, bon); b.appendChild(box);
  }
  const foot = document.createElement("div"); foot.className = "shopF"; foot.textContent = "每個部位只能穿一件，可以不同套混搭。第一次打倒該大關的守護者一定掉一件，之後每次有機會再掉（究極簡單機率很低）。每日挑戰不會穿盔甲；連線時每個人穿自己的。";
  b.prepend(msg); b.appendChild(foot);
}
function charBody() {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const ks = Object.keys(DATA.chars), n = ks.length; HUB.ci = (HUB.ci + n) % n;
  const k = ks[HUB.ci], c = DATA.chars[k], own = c.price === 0 || !!meta.chars?.[k], cur = ownedChar(meta.char) === k;
  const wrap = document.createElement("div"); wrap.className = "chWrap"; const L = document.createElement("button"), R = document.createElement("button"); L.className = R.className = "chArrow"; L.textContent = "◀"; R.textContent = "▶";
  L.onclick = () => { HUB.ci--; HUB.buyArm = ""; charBody(); }; R.onclick = () => { HUB.ci++; HUB.buyArm = ""; charBody(); };
  const card = document.createElement("div"); card.className = "chCard"; card.style.borderColor = c.color;
  const cv2 = document.createElement("canvas"); cv2.width = cv2.height = 140; { const g = /** @type {CanvasRenderingContext2D} */ (cv2.getContext("2d")); g.imageSmoothingEnabled = false; const gr = g.createRadialGradient(70, 80, 6, 70, 80, 70); gr.addColorStop(0, c.color + "66"); gr.addColorStop(1, c.color + "00"); g.fillStyle = gr; g.fillRect(0, 0, 140, 140);
    const ps = spr("player/player_idle"); if (ps) { const fw = ps.w, fh = ps.h, sc = 100 / Math.max(fw, fh); g.drawImage(ps.img, 0, 0, fw, fh, 70 - fw * sc / 2, 128 - fh * sc, fw * sc, fh * sc); } setCx(g); try { icDraw(c.icon, 94, 8, 38); } finally { setCx(null); } }
  const h = document.createElement("h4"); h.style.color = c.color; h.textContent = `${c.icon} ${c.name}`; const p = document.createElement("p"); p.textContent = c.desc;
  const st = document.createElement("div"); st.style.cssText = "font-size:15px;margin:4px 0"; st.textContent = cur ? "✔ 使用中" : own ? "已擁有" : `💎 ${c.price}`; st.style.color = cur ? "#7affc8" : own ? "#c8c8d8" : "#7ae8ff";
  const btn = document.createElement("button"); btn.className = "hubBtn big"; const msg = document.createElement("div"); msg.style.cssText = "font-size:12px;color:#ffb0b0;margin-top:4px";
  if (cur) { btn.textContent = "✔ 目前使用這個職業"; btn.disabled = true; }
  else if (own) { btn.textContent = "選擇這個職業"; btn.onclick = () => { if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能切換。"; return; } accDo("buy", { kind: "char", id: k }, false); return; } meta.char = k; saveNow(); SFX.pick(); hubRefresh(); }; }
  else { const arm = HUB.buyArm === "ch:" + k; btn.textContent = arm ? `確定花 💎${c.price} 購買？` : `💎 ${c.price} 購買並使用`; if (arm) btn.classList.add("warn");
    btn.onclick = () => { if (meta.crystals < c.price) { msg.textContent = `結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${Math.floor(meta.crystals)}）`; return; } if (!arm) { HUB.buyArm = "ch:" + k; charBody(); return; } HUB.buyArm = "";
      if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } accDo("buy", { kind: "char", id: k }, true); return; }
      meta.crystals -= c.price; meta.chars = { ...(meta.chars || {}), [k]: true }; meta.char = k; saveNow(); SFX.pick(); hubRefresh(); }; }
  card.append(cv2, h, st, p, btn, msg);
  let sx = null; card.addEventListener("pointerdown", (e) => { sx = e.clientX; }); card.addEventListener("pointerup", (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 40) { HUB.ci += e.clientX < sx ? 1 : -1; HUB.buyArm = ""; charBody(); } sx = null; });
  wrap.append(L, card, R); b.appendChild(wrap);
  const dots = document.createElement("div"); dots.className = "chDots"; dots.innerHTML = ks.map((_, i) => `<i class="${i === HUB.ci ? "on" : ""}"></i>`).join(""); b.appendChild(dots);
}
addEventListener("keydown", (e) => { if (!HUB.modal || HUB.modal.dataset.k !== "char") return; if (e.key === "ArrowLeft") { HUB.ci--; HUB.buyArm = ""; charBody(); } if (e.key === "ArrowRight") { HUB.ci++; HUB.buyArm = ""; charBody(); } });

export { diffAsk, glow, hubActive, hubDraw, hubOnState, hubOpen, hubRefresh, hubTick };
