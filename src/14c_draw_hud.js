import { $, CTRL, G, TAU, VH, VW, blit, clamp, cv, cx, fillTextIc, icDraw, icSpr, isTouch, setCx, spr, wSpr } from './00_setup.js';
import { meta } from './01_save.js';
import { releaseAll, typingTarget } from './03_input.js';
import { DF, here, scale, threat } from './04_run.js';
import { sysHudTxt } from './04s_sys.js';
import { DOOR, altarOn, locked } from './05_rooms.js';
import { weapon } from './06b_weapons.js';
import { DPS, bigNum } from './06c_damage.js';
import { roll } from './08_player.js';
import { NET, netMiss } from './12_net.js';
import { camApply } from './14a_draw_world.js';
import { glow } from './17_hub.js';
// 角釘、月牙和房間符號共用手繪像素章，只在首次使用時建立。
const moonSeals = {
  moon: ["...gggg..","..gyy....",".gyy..m..","gyy..mwm.","gyy...m..","gyyg....g",".gyygggy.","..gyyyy..","...ggg..."],
  pin: ["....g....","...gyg...","..gkmkg..",".gkmwmkg.","gkmwwwmkg",".gkmwmkg.","..gkmkg..","...gyg...","....g...."],
  here: ["....k....","...kkk...","...kmk...","..kmwmk..","..kmwmk..",".kmwwwmk.",".kmkkkmk.","kkk...kkk","........."],
  boss: ["..kkkkk..",".kwwwwwk.","kwrrrrrwk","krrrwrwrk","krkkrkkrk","krkkrkkrk",".krrkrrk.","..krkrk..","..kkkkk.."],
  treasure: ["....k....","...kyk...","...kwk...","kkkywykkk",".kyyyyyk.","..kyyyk..","..gygyg..",".kygkgyk.",".kk...kk."],
  shop: ["...kyk...","..kywykk.",".kyyggyk.",".kykkk...","..kyyyk..","...kkkyk.",".kyggyyk.",".kkygyk..","...kgk..."],
  curse: ["...kkk...","..kwwwk..","..kpppk..","..kpppk..","...kpk...","...kkk...",".........","...kwk...","...kkk..."],
  trial: ["kk.....kk","kwk...kwk",".kwk.kwk.","..kwkwk..","..kkwk...","kgkwkwkgk",".kgk.kgk.",".g.k.k.g.","g.......g"]
};
const moonInk = { k: "#09151c", w: "#fffdf1", m: "#58e3be", g: "#c48a43", y: "#ffdf89", r: "#ff6170", p: "#d489ff" };
const moonTiles = new Map();
function moonSeal(c, name, x, y, size = 9) {
  let img = moonTiles.get(name);
  if (!img) {
    img = document.createElement("canvas"); img.width = img.height = 9;
    const pen = img.getContext("2d");
    moonSeals[name].forEach((row, j) => {
      for (let i = 0; i < 9; i++) if (row[i] !== ".") {
        pen.fillStyle = moonInk[row[i]]; pen.fillRect(i, j, 1, 1);
      }
    });
    moonTiles.set(name, img);
  }
  c.drawImage(img, Math.floor(x - size / 2), Math.floor(y - size / 2), size, size);
}
// 細框內填一次，避免半透明時邊緣顏色重疊。
function pixPanel(x, y, w, h, solid = false) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  cx.fillStyle = solid ? "#08171e" : "rgba(5,15,22,.89)";
  cx.fillRect(x + 3, y, w - 6, h); cx.fillRect(x, y + 3, 3, h - 6); cx.fillRect(x + w - 3, y + 3, 3, h - 6);
  cx.fillStyle = "#467368"; cx.fillRect(x + 4, y + 1, w - 8, 1); cx.fillRect(x + 1, y + 4, 1, h - 8);
  cx.fillStyle = "#274743"; cx.fillRect(x + 4, y + h - 2, w - 8, 1); cx.fillRect(x + w - 2, y + 4, 1, h - 8);
  for (const dx of [1, -1]) for (const dy of [1, -1]) {
    const a = dx > 0 ? x : x + w, b = dy > 0 ? y : y + h;
    cx.fillStyle = "#bd904f"; cx.fillRect(a + dx * 3, b + dy, dx * 9, dy); cx.fillRect(a + dx, b + dy * 3, dx, dy * 6);
    cx.fillStyle = "#ffe5a1"; cx.fillRect(a + dx * 2, b + dy * 2, dx * 2, dy * 2);
  }
}
function moonRule(c, x, y, half, ink, icon = "moon") {
  x = Math.round(x); y = Math.round(y); half = Math.round(half);
  if (half < 11) return;
  for (const side of [-1, 1]) {
    c.fillStyle = "#081017"; c.fillRect(x + 7 * side, y - 1, (half - 7) * side, 3);
    c.fillStyle = ink; c.fillRect(x + 7 * side, y, (half - 7) * side, 1);
    c.fillRect(x + (half - 7) * side, y - 1, side * 3, 3);
  }
  moonSeal(c, icon, x, y, 9);
}
// 大小地圖同步。僅連接兩間已知且有門相通的房間，不洩露隱藏區。
function moonRooms(c, ox, oy, S) {
  const g = Math.max(1, Math.round(S * .13)), n = S - 2 * g, bevel = Math.max(1, Math.floor(n * .09));
  const bridge = Math.max(3, Math.floor(S * .21)), inset = Math.floor((S - bridge) / 2);
  c.save(); c.imageSmoothingEnabled = false;
  for (const q of G.floorMap.values()) {
    if (!q.seen) continue;
    const X = ox + q.x * S, Y = oy + q.y * S;
    for (const dir of ["e", "s"]) {
      if (!q.doors?.[dir]) continue;
      const [dx, dy] = GEN.DIRS[dir];
      if (!G.floorMap.get(GEN.key(q.x + dx, q.y + dy))?.seen) continue;
      c.fillStyle = "#3c585c";
      c.fillRect(X + (dx ? S - g : inset), Y + (dy ? S - g : inset), dx ? g * 2 : bridge, dy ? g * 2 : bridge);
      c.fillStyle = "#d1bf85";
      c.fillRect(X + (dx ? S - g : inset + 1), Y + (dy ? S - g : inset + 1), dx ? g * 2 : 1, dy ? g * 2 : 1);
      if (S >= 32) {
        c.fillRect(X + (dx ? S - g : inset + bridge - 2), Y + (dy ? S - g : inset + bridge - 2), dx ? g * 2 : 1, dy ? g * 2 : 1);
        c.fillStyle = "#233539";
        for (let step = 1 - g; step < g; step += 4) c.fillRect(X + (dx ? S + step : inset + 2), Y + (dy ? S + step : inset + 2), dx ? 1 : bridge - 4, dy ? 1 : bridge - 4);
      }
    }
    const x = X + g, y = Y + g, current = q === G.room, cursed = q.curse && !q.cleared;
    const icon = cursed ? "curse" : q.trial && (q.tw ?? 0) < 5 ? "trial" : ["boss", "shop", "treasure"].includes(q.type) ? q.type : current ? "here" : "";
    c.fillStyle = current ? "#f8c264" : cursed ? "#b78ada" : q.visited ? "#71cbb2" : "#536777";
    c.fillRect(x + bevel, y, n - 2 * bevel, n); c.fillRect(x, y + bevel, n, n - 2 * bevel);
    c.fillStyle = current ? "#fffef2" : cursed ? "#572d75" : q.visited ? "#245753" : "#1e2b38";
    c.fillRect(x + bevel, y + bevel, n - 2 * bevel, n - 2 * bevel);
    if (S >= 22) {
      c.fillStyle = current ? "#ffe9a8" : "#ffffff1f";
      c.fillRect(x + bevel * 2, y + bevel, n - bevel * 4, bevel);
      c.fillStyle = "#03132266"; c.fillRect(x + bevel, y + n - bevel, n - 2 * bevel, bevel);
    }
    if (S >= 32) {
      // 大地圖保留空間給門和隊友標記，石框用像素鉚釘區分已探索的房間。
      const d = Math.max(1, Math.floor(bevel * .75));
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const rx = sx > 0 ? x : x + n, ry = sy > 0 ? y : y + n;
        c.fillStyle = current ? "#af6f2e" : q.visited ? "#ffdc8d" : "#91adad";
        c.fillRect(rx + sx * bevel, ry + sy * bevel, d * sx, d * sy);
        c.fillStyle = current ? "#db9440" : q.visited ? "#89d8ae" : "#435865";
        c.fillRect(rx + sx * (bevel + d), ry + sy * (bevel + d), 2 * d * sx, sy);
        c.fillRect(rx + sx * (bevel + d), ry + sy * (bevel + d), sx, 2 * d * sy);
      }
      if (!icon) {
        c.fillStyle = q.visited ? "#79bda3" : "#3b5160";
        c.fillRect(Math.floor(X + S / 2 - d), Math.floor(Y + S / 2 - d), d * 2, d * 2);
      }
    }
    if(q.encounter&&!q.eventDone){c.save();c.fillStyle="#ffdb83";c.textAlign="center";c.textBaseline="middle";c.font="bold "+Math.max(10,n-2)+"px monospace";c.fillText("?",X+S/2,Y+S/2);c.restore();}
    else if (icon) moonSeal(c, icon, X + S / 2, Y + S / 2, Math.min(n, Math.max(9, Math.round(n / 14) * 9)));
  }
  for (let i = 0; i < G.PL.length; i++) {
    const peer = G.PL[i], q = peer.rm || G.floorMap.get(peer.rk);
    if (peer === G.ME || !q?.seen) continue;
    const size = Math.max(3, Math.min(11, Math.floor(S * .14)));
    const x = ox + q.x * S + g + (i % 2) * (n - size), y = oy + q.y * S + g + (i > 1 ? n - size : 0);
    c.fillStyle = "#06070e"; c.fillRect(x-1,y-1,size+2,size+2); c.fillStyle = peer.col || "#70efff"; c.fillRect(x,y,size,size);
  }
  c.restore();
}
// 12-01 藍量模式：MP 條佔一列（14 像素），下面的東西往下挪
function MPO() { return G.R?.mana ? 14 : 0; }
function manaCostTxt(w) { const C = DATA.mana.cost, c = w.laser ? C.laser : w.orbit || w.shuriken ? C.cast : !w.melee && w.rate >= DATA.mana.rapidRate ? C.rapid : C.normal; return c < 1 ? "每 3 發 1 MP" : `每發 ${c} MP`; }
// 11-30 左上狀態列：[顏色, 文字]
function hudStatus() {
  const P = G.P, L = [];
  if (P.frozenT > 0) L.push(["#cfefff", `🧊 冰凍中（${P.frozenT.toFixed(1)}）`]);
  if (P.burnT > 0) L.push(["#ff8a3a", "🔥 灼燒中（翻滾可以滅火）"]);
  if (P.confT > 0) L.push(["#d8a8ff", `👻 幽幽詛咒：方向顛倒（${Math.ceil(P.confT)} 秒）`]);   // 12-05
  if (P.slowT > 0 && !P.frostImmune) L.push(["#9adfff", "❄ 緩速中"]);
  if (P.curseT > 0) L.push(["#d8a8ff", `☠ 詛咒：射速 -40%（${P.curseT.toFixed(1)}）`]);
  return L;
}
// ---------------------------------------------------------------- 12-01 主人：數值平滑變動＋Boss 登場／換階段／倒下演出
// 只畫在畫面上、不動遊戲邏輯；用畫面上看得到的東西判斷，所以多人連線的客人那邊也一樣看得到
const SM = { R: null, coins: 0, cT: 0, pc: 0, cry: 0, kT: 0, pk: 0, mp: 0, mpT: 0, bt: 1, bk: "", last: 0 };
const CIN = { seen: new Set(), ph: new Map(), intro: null, flash: null, dies: [], boss: null };
function cinTick() {
  const now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - (SM.last || now)) / 1000)); SM.last = now;
  const P = G.P, R = G.R; if (!P || !R) return;
  const mp = Math.max(0, P.mp ?? 0);
  if (SM.R !== R) { Object.assign(SM, { R, coins: P.coins, cT: P.coins, pc: 0, cry: R.crystals, kT: R.crystals, pk: 0, mp, mpT: mp, bt: 1, bk: "" }); CIN.intro = CIN.flash = CIN.boss = null; CIN.dies = []; CIN.seen.clear(); CIN.ph.clear(); HL.hk = HL.key = ""; }
  const ease = (a, b, k) => Math.abs(b - a) < 0.5 ? b : a + (b - a) * Math.min(1, dt * k);
  if (P.coins > SM.cT) SM.pc = 0.35; SM.cT = P.coins; SM.coins = ease(SM.coins, P.coins, 9); SM.pc = Math.max(0, SM.pc - dt);
  if (R.crystals > SM.kT + 0.5) SM.pk = 0.35; SM.kT = R.crystals; SM.cry = ease(SM.cry, R.crystals, 9); SM.pk = Math.max(0, SM.pk - dt);
  SM.mp = ease(SM.mp, mp, 14); SM.mpT = mp >= SM.mpT ? mp : Math.max(mp, SM.mpT - dt * Math.max(8, (P.maxMp ?? 60) * 0.5));   // 扣掉的那段先留白色殘影再縮回去
  const b = G.state !== "over" ? G.enemies.find((e) => e.boss && !e.dead && e.hp > 0) : null;
  if (b) {
    const k = `${R.seed}|${R.depth}|${R.floor}|${R.loop ?? 0}|${b.name}`, bs = G.enemies.filter((e) => e.boss && !e.dead && !(e.projG && e !== e.projG.members[0])), f = bs.length > 1 ? clamp(bs.reduce((s, e) => s + Math.max(0, e.hp), 0) / bs.reduce((s, e) => s + e.maxHp, 0), 0, 1) : clamp(b.hp / b.maxHp, 0, 1), col = b.d?.color ?? "#ff5a5a";   /* 12-09 多隻王：白色殘影也用加總的血量 */
    if (SM.bk !== k) { SM.bk = k; SM.bt = f; }
    SM.bt = f >= SM.bt ? f : Math.max(f, SM.bt - dt * 0.3);
    if (!CIN.seen.has(k)) { CIN.seen.add(k); CIN.ph.set(k, b.phase ?? 1); CIN.intro = { name: b.name, c: col, sub: R.floor === 5 ? "失序世界・不該存在的東西" : R.floor === 4 ? "隱藏關・深淵最深處的主人" : `第 ${R.depth} 層的守門者`, t: 0 }; }
    const ph = b.phase ?? 1; if (ph > (CIN.ph.get(k) ?? 1)) { CIN.ph.set(k, ph); CIN.flash = { t: 0, c: col, txt: ph >= 3 ? "最終階段" : "第二階段" }; }
    CIN.boss = { x: b.x, y: b.y, r: b.r ?? 30, c: col };
  } else if (CIN.boss) { if (G.state === "play") CIN.dies.push({ ...CIN.boss, t: 0 }); CIN.boss = null; }
  if (CIN.intro && (CIN.intro.t += dt) > 2.4) CIN.intro = null;
  if (CIN.flash && (CIN.flash.t += dt) > 1.4) CIN.flash = null;
  for (const d of CIN.dies) d.t += dt; CIN.dies = CIN.dies.filter((d) => d.t < 2.2);
}
// 數字變多時彈一下、變亮
function popTxt(g, t, x, y, c, c2, p) {
  const s = p > 0 ? 1 + 0.3 * (p / 0.35) : 1; cx.save(); cx.translate(x, y - 5); cx.scale(s, s); cx.fillStyle = p > 0.15 ? c2 : c; const w = icDraw(g, 0, -6, 14); cx.fillText(t, w + 3, 5); cx.restore();
}
// 12-01 遺物列：像素圖示＋「×n」
function relW(k, n) { const g = DATA.relics[k].icon; return (icSpr(g) ? 14 : cx.measureText(g).width) + (n > 1 ? cx.measureText("×" + n).width + 1 : 0); }
function drawCinema() {
  if (!CIN.dies.length && !CIN.flash && !CIN.intro) return;
  cx.save(); cx.shadowColor = "transparent"; cx.textAlign = "center";
  // Boss 倒下：白光一閃＋三圈衝擊波＋旋轉光芒＋往外噴的碎片
  for (const d of CIN.dies) { const t = d.t;
    if (!CTRL.dimFlash && t < 0.25) { cx.globalAlpha = (0.25 - t) / 0.25 * 0.7; cx.fillStyle = "#fff"; cx.fillRect(0, 0, VW, VH); }
    for (let i = 0; i < 3; i++) { const tt = t - i * 0.22; if (tt <= 0 || tt > 1.2) continue; cx.globalAlpha = (1 - tt / 1.2) * 0.9; cx.strokeStyle = i === 1 ? "#fff" : d.c; cx.lineWidth = 6 - i * 1.5; cx.beginPath(); cx.arc(d.x, d.y, d.r + tt * 420, 0, TAU); cx.stroke(); }
    if (!CTRL.dimFlash && t < 1.4) { cx.globalAlpha = (1 - t / 1.4) * 0.5; cx.fillStyle = d.c; for (let i = 0; i < 12; i++) { const a = t * 0.8 + i / 12 * TAU, L = 80 + t * 600; cx.beginPath(); cx.moveTo(d.x, d.y); cx.lineTo(d.x + Math.cos(a - 0.06) * L, d.y + Math.sin(a - 0.06) * L); cx.lineTo(d.x + Math.cos(a + 0.06) * L, d.y + Math.sin(a + 0.06) * L); cx.fill(); } }
    const tc = Math.min(t, 1.6); for (let i = 0; i < 28; i++) { const a = i * 2.39996, dd = (90 + (i * 37) % 160) * tc * (1 - tc / 3.2), s = 3 + i % 4; cx.globalAlpha = Math.max(0, 1 - t / 2.2); cx.fillStyle = i % 3 ? d.c : "#fff"; cx.fillRect(Math.round(d.x + Math.cos(a) * dd - s / 2), Math.round(d.y + Math.sin(a) * dd - s / 2 + t * t * 30), s, s); }
  }
  // 換階段：畫面四邊泛 Boss 的顏色＋大字
  if (CIN.flash) { const F = CIN.flash, t = F.t, a = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 1.25);
    const g = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.7); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, F.c);
    cx.globalAlpha = a * (CTRL.dimFlash ? 0.12 : 0.5); cx.fillStyle = g; cx.fillRect(0, 0, VW, VH);
    const s = 1 + Math.max(0, 0.3 - t) * 2; cx.globalAlpha = a; cx.save(); cx.translate(VW / 2, 108); cx.scale(s, s); cx.font = "34px Cubic11, sans-serif"; cx.fillStyle = "#000"; cx.fillText(F.txt, 3, 3); cx.fillStyle = F.c; cx.fillText(F.txt, 0, 0); cx.restore(); }
  // 登場：上下黑邊＋名字從左邊滑進來
  if (CIN.intro) { const I = CIN.intro, t = I.t, inA = Math.min(1, t / 0.35), a = Math.min(inA, Math.min(1, (2.4 - t) / 0.4)), bh = Math.round(40 * a), cy = Math.round(VH * 0.3), sl = (1 - inA) * (1 - inA) * -160;
    cx.globalAlpha = 1; cx.fillStyle = "#000"; cx.fillRect(0, 0, VW, bh); cx.fillRect(0, VH - bh, VW, bh);
    cx.globalAlpha = a;
    const span = Math.round((180 + inA * 46) * 2);
    pixPanel((VW - span) / 2, cy - 50, span, 84, true);
    for (const side of [-1, 1]) {
      const x = VW / 2 + side * (span / 2 - 24);
      moonSeal(cx, "pin", x, cy - 8, 18);
      cx.fillStyle = I.c; cx.fillRect(x - 1, cy - 32, 2, 10); cx.fillRect(x - 1, cy + 6, 2, 10);
    }
    moonRule(cx, VW / 2, cy + 33, 60 + inA * 90, "#e7bc79");
    cx.font = "15px Cubic11, sans-serif"; cx.fillStyle = "#e9d8b6"; cx.fillText(I.sub, VW / 2 - sl * 0.6, cy - 24, span - 90);
    cx.font = "38px Cubic11, sans-serif"; cx.fillStyle = "#000"; cx.fillText(I.name, VW / 2 + sl + 3, cy + 20, span - 86); cx.fillStyle = I.c; cx.fillText(I.name, VW / 2 + sl, cy + 17, span - 86); }
  cx.restore();
}
// 12-02 主人的朋友（手機）：角色資訊、暫停、地圖擋畫面 →
//  直立（上方有大片空白）：角色資訊框和小地圖畫到遊戲畫面上方的 #hudTop 畫布（HL.dock，15_main.js 的 resize 決定）
//  橫向：兩塊半透明，玩家／怪物／敵彈靠近就變得更淡；小地圖縮小；樓層與怪物血量那兩行只在進新樓層時顯示 6 秒
// 12-05 電腦寬螢幕：小地圖畫到右邊黑邊的 #hudSide（HL.side，15_main.js 的 hudLayout 決定）
const HL = { mapReady: false, mapFont: false, rollStep: -1, hk: "", hkT: /** @type {number|undefined} */ (undefined), dock: false, el: null, ctx: null, a: 0.88, mapA: 0.88, boxW: 330, boxH: 140, mapX: 0, mapH: 130, key: "", keyT: 0, used: false, dirty: false,
  side: false, sEl: /** @type {any} */ (null), sCtx: /** @type {any} */ (null), sW: 0, sDirty: false, sw: false };
const sClear = () => { const c = HL.sCtx; if (!c) return; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, HL.sEl.width, HL.sEl.height); c.restore(); };
// 12-11 新手問卷「左上角資訊擋畫面，希望可以縮放」→ 操作設定「介面大小：小／中／大」，左上資訊框和小地圖一起縮放（中＝原本大小）
const hudK = () => ({ s: 0.8, m: 1, l: 1.15 })[CTRL.hud] || 1;
// 12-13 玩家意見 F107「狀態列能隱藏、縮小或調透明度」→ 操作設定「狀態列不透明度」滑桿（20%～100%）＋「狀態列：顯示／隱藏」
//  隱藏＝平常看不到，血量／護盾一有變化就亮 2.5 秒再淡掉（不然受傷完全沒提示）
function boxA() {
  const base = Math.max(0.2, Math.min(1, Number(CTRL.hudA) || 1));
  if (!CTRL.hudHide) return base;
  const k = `${G.P.hp}|${G.P.shield}|${G.P.maxHp}`, now = performance.now();
  if (k !== HL.hk) { HL.hk = k; HL.hkT = now; }
  const t = now - (HL.hkT ?? -1e9);
  return t < 2500 ? base : t < 3000 ? base * (1 - (t - 2500) / 500) : 0;
}
function hudBegin(region) {
  if (region === "map" && HL.side && HL.sCtx) { sClear(); HL.sDirty = true; HL.sw = true; setCx(HL.sCtx); return; }
  if (HL.dock && HL.ctx) { setCx(HL.ctx); if (region === "box") cx.globalAlpha = boxA(); return; }
  cx.globalAlpha = region === "map" ? HL.mapA : HL.a;
  if (region === "box") cx.globalAlpha = HL.a * boxA();
}
function hudEnd() { cx.globalAlpha = 1; if (HL.dock || HL.sw) { HL.sw = false; setCx(null); } }
function hudFrameStart() { HL.used = false; }
function hudFrameEnd() {
  if (!HL.used && HL.dirty && HL.ctx) { HL.ctx.save(); HL.ctx.setTransform(1, 0, 0, 1, 0, 0); HL.ctx.clearRect(0, 0, HL.el.width, HL.el.height); HL.ctx.restore(); HL.dirty = false; }
  if (!HL.used && HL.sDirty) { sClear(); HL.sDirty = false; }   // 回大廳／選單：側邊小地圖清掉
}
function hudNear(x0, y0, x1, y1) {
  const C = G.cam, sx = (o) => C?.on ? (o.x - C.x) * C.z : o.x, sy = (o) => C?.on ? (o.y - C.y) * C.z : o.y;   // 12-05 鏡頭跟隨：用畫面上的位置判斷
  const hit = (o, p) => !!o && sx(o) > x0 - p && sx(o) < x1 + p && sy(o) > y0 - p && sy(o) < y1 + p;
  return G.PL.some((q) => here(q) && hit(q, 26)) || G.enemies.some((e) => !e.dead && hit(e, e.r ?? 14)) || G.bullets.some((b) => b.own === "e" && hit(b, 8));
}
function drawHud() {
  cinTick();
  HL.used = true;
  cx.save(); camApply(cx); drawExitGuide(); drawCoopGuide(); cx.restore(); camArrows(); drawNpcDialog(); if (isTouch) btnFade();   // 12-05 引導箭頭是房間座標 → 跟著鏡頭
  if (G.waitTxt) { cx.save(); cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; const w = cx.measureText(G.waitTxt).width + 18; cx.globalAlpha = 0.72; cx.fillStyle = "#0b0c14"; cx.fillRect(VW / 2 - w / 2, 4, w, 20); cx.globalAlpha = 1; cx.fillStyle = "#ffd25a"; cx.fillText(G.waitTxt, VW / 2, 14); cx.restore(); }   // 12-03 連線：誰在做選擇（不擋畫面）
  if (HL.dock && HL.ctx) { HL.ctx.save(); HL.ctx.setTransform(1, 0, 0, 1, 0, 0); HL.ctx.clearRect(0, 0, HL.el.width, HL.el.height); HL.ctx.restore(); HL.dirty = true; }
  else {   // 桌面與手機共用避讓，桌面閒置時維持完整不透明度。
    HL.a += ((hudNear(0, 0, HL.boxW, HL.boxH) ? 0.22 : isTouch ? 0.78 : 1) - HL.a) * 0.2;
    HL.mapA += ((hudNear(HL.mapX, 0, VW, HL.mapH) ? 0.22 : isTouch ? 0.78 : 0.92) - HL.mapA) * 0.2;
  }
  // 狀態與遺物只整理一次。字寬量測、底板與實際繪製共用相同結果。
  const states = hudStatus(), counts = new Map();
  for (const k of G.P.relics) if (DATA.relics[k]) counts.set(k, (counts.get(k) || 0) + 1);
  hudBegin("box");
  const HK = (isTouch ? 1.3 : 1) * hudK(); cx.save(); cx.scale(HK, HK);   // 12-01 主人：手機上 HUD 字太小 → 左上那塊放大
  const w = weapon(), weaponLabel = `${G.variety?.title(G.P)||w.name}${G.P.weapons.length > 1 ? `  (${G.P.wi + 1}/2)` : ""}${G.R?.mana ? `  ${manaCostTxt(w)}` : ""}${G.P.relics.includes("piggy") ? `  💰+${Math.round(Math.min(DATA.amp.piggy.cap, Math.floor((G.P.coins || 0) / DATA.amp.piggy.per) * DATA.amp.piggy.dmg) * counts.get("piggy") * 100)}%` : ""}`;
  let panelW;
  { let ry = 104 + MPO(), mx = 0; if (G.P.relics.length) { cx.font = "12px Cubic11, sans-serif"; let x = 10;   // 先量遺物排幾行，底板才包得剛好
      for (const [k, n] of counts) { const tw = relW(k, n); if (x > 10 && x + tw > 310) { x = 10; ry += 15; } x += tw + 7; mx = Math.max(mx, x); } }
    cx.font = "14px Cubic11, sans-serif"; mx = Math.max(mx, 46 + cx.measureText(weaponLabel).width, G.R?.crystals >= 1 ? 135 + cx.measureText(`${Math.floor(G.R.crystals)}${Math.floor(G.R.crystals * 0.3)}`).width : 150, G.P.maxHp > 14 ? 120 : 26 + G.P.maxHp * 18, Math.max(G.P.maxShield, G.P.shield || 0) > 14 ? 120 : 26 + Math.max(G.P.maxShield, G.P.shield || 0) * 18, G.R?.mana ? 215 : 0);
    // 11-30 狀態（緩速／詛咒／冰凍／灼燒）和隊友血量都收進同一個底板裡
    cx.font = "12px Cubic11, sans-serif"; for (const [, s] of states) mx = Math.max(mx, 18 + cx.measureText(s).width);
    if (G.PL.length > 1) mx = Math.max(mx, 210);   // 12-05 隊友血條列固定寬度
    const bottom = (G.P.relics.length ? ry : 86 + MPO()) + 16 * (states.length + Math.max(0, G.PL.length - 1));
    panelW = Math.min(316, Math.ceil(mx));
    pixPanel(4, 6, panelW, bottom + 4);
    moonRule(cx, 4 + panelW / 2, 50 + MPO(), panelW / 2 - 7, "#496862", "pin");
    HL.boxW = (8 + panelW) * HK; HL.boxH = (bottom + 14) * HK; }
  cx.shadowColor = "#000"; cx.shadowOffsetX = 1; cx.shadowOffsetY = 1; cx.shadowBlur = 0
  // hearts + shield
  cx.font = "18px Cubic11, sans-serif"; cx.textAlign = "left";
  const hF = spr("ui/heart_full"), hE = spr("ui/heart_empty"), sF = spr("ui/shield_full"), sE = spr("ui/shield_empty");
  const compact = (n, cur, full, emp, y, ch, col) => { if (full) blit(full, 18, y, 0, 16); else { cx.fillStyle = col; cx.fillText(ch, 10, y + 6); } cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = col; cx.fillText(`${Math.max(0, Math.ceil(cur))} / ${n}`, 32, y + 5); cx.font = "18px Cubic11, sans-serif"; };   // 11-29 endless: long heart rows ran off the screen
  if (G.P.maxHp > 14) compact(G.P.maxHp, G.P.hp, hF, hE, 18, "♥", "#ff4a6a");
  else if (hF && hE) for (let i = 0; i < G.P.maxHp; i++) blit(i < G.P.hp ? hF : hE, 18 + i * 18, 18, 0, 16);
  else for (let i = 0; i < G.P.maxHp; i++) { cx.fillStyle = i < G.P.hp ? "#ff4a6a" : "#442530"; cx.fillText("♥", 10 + i * 18, 24); }
  const shN = Math.max(G.P.maxShield, G.P.shield || 0);   /* 12-07 溢血護盾：超過上限的護盾格也畫出來 */
  if (shN > 14) compact(G.P.maxShield, G.P.shield, sF, sE, 38, "⬡", "#7ad0ff");
  else if (sF && sE) for (let i = 0; i < shN; i++) blit(i < G.P.shield ? sF : sE, 18 + i * 18, 38, 0, 16);
  else for (let i = 0; i < shN; i++) { cx.fillStyle = i < G.P.shield ? "#7ad0ff" : "#223040"; cx.fillText("⬡", 10 + i * 18, 44); }
  // 12-01 藍量模式：護盾下方的藍色 MP 條（快沒了會閃、歸零變灰）；下面的列往下挪 MPO()
  if (G.R?.mana) { const mp = Math.max(0, G.P.mp ?? 0), mx = Math.max(1, G.P.maxMp ?? 1), f = Math.min(1, SM.mp / mx), low = f < 0.2 && Math.floor(performance.now() / 250) % 2, bw = 130, by = 54;
    cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; cx.fillStyle = "#0a0c10"; cx.fillRect(16, by - 1, bw + 4, 10); cx.fillStyle = "#1c2440"; cx.fillRect(18, by + 1, bw, 6); cx.fillStyle = "rgba(220,235,255,0.7)"; cx.fillRect(18, by + 1, Math.round(bw * Math.min(1, SM.mpT / mx)), 6);
    cx.fillStyle = mp < 1 ? "#4a5060" : low ? "#9ac8ff" : "#3a7aff"; cx.fillRect(18, by + 1, Math.round(bw * f), 6); cx.fillStyle = "rgba(255,255,255,0.35)"; cx.fillRect(18, by + 1, Math.round(bw * f), 1);
    cx.shadowOffsetX = 1; cx.shadowOffsetY = 1; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = mp < 1 ? "#aab" : "#9ac8ff"; cx.fillText(`MP ${Math.floor(mp)}/${mx}`, 24 + bw, by + 8); cx.font = "14px Cubic11, sans-serif"; }
  cx.font = "14px Cubic11, sans-serif"; popTxt("💰", `${Math.round(SM.coins)}`, 10, 66 + MPO(), "#ffd25a", "#fff6c0", SM.pc); popTxt("💎", `${Math.floor(SM.cry)}`, 80, 66 + MPO(), "#7ae8ff", "#e0fbff", SM.pk);
  // 12-02 貪心賭注看得見：結晶旁邊顯示「倒下只剩多少」（死亡保留 30%）
  if (G.R && G.R.crystals >= 1 && !G.R.ultraFree) { const w0 = cx.measureText(`${Math.floor(SM.cry)}`).width; cx.font = "11px Cubic11, sans-serif"; cx.fillStyle = "#c98080"; cx.fillText(`☠${G.R.sys ? 0 : Math.floor(G.R.crystals * 0.3 * (G.R.keepMul ?? 1))}`, 80 + 17 + w0 + 6, 66 + MPO()); cx.font = "14px Cubic11, sans-serif"; }
  cx.fillStyle = w.color; let gw; { const ws = wSpr(G.P.weapons[G.P.wi]); if (ws) { const sc = Math.min(24 / ws.w, 14 / ws.h), dw = ws.w * sc, dh = ws.h * sc; cx.save(); cx.imageSmoothingEnabled = false; cx.drawImage(ws.img, 0, 0, ws.w, ws.h, 10 + (24 - dw) / 2, 86 + MPO() - 12 + (14 - dh) / 2, dw, dh); cx.restore(); gw = 24; } else gw = icDraw("🔫", 10, 86 + MPO() - 11, 14); }   /* 12-03 狀態列畫目前武器自己的圖 */ cx.fillText(weaponLabel, 10 + gw + 4, 86 + MPO(), panelW - gw - 18);   /* 12-07 存錢筒：武器名字後面顯示現在加了多少 */
  // 11-29 endless: relics stack (same relic many times) -> show "icon×n" and wrap inside 300 px instead of one endless line
  cx.fillStyle = "#aaa"; cx.font = "12px Cubic11, sans-serif";
  let ry = 104 + MPO(); { let x = 10;
    for (const [k, n] of counts) { const tw = relW(k, n); if (x > 10 && x + tw > 310) { x = 10; ry += 15; } const w = icDraw(DATA.relics[k].icon, x, ry - 11, 14); if (n > 1) cx.fillText("×" + n, x + w + 1, ry); x += tw + 7; } }
  let sy = (G.P.relics.length ? ry : 86 + MPO()) + 16; for (const [c, s] of states) { cx.fillStyle = c; fillTextIc(s, 10, sy, 12); sy += 16; }   // 11-30 狀態在底板裡
  if (G.PL.length > 1) { cx.font = "12px Cubic11, sans-serif"; let yy = sy; for (const q of G.PL) { if (q === G.ME) continue;   /* 12-05 主人：一排愛心太擋畫面 → 固定寬度的短血條＋數字 */
      let nm = String(q.name ?? ""); while (nm.length > 1 && cx.measureText(nm).width > 50) nm = nm.slice(0, -1); if (nm !== String(q.name ?? "")) nm += "…"; cx.fillStyle = q.col; cx.fillText(nm, 10, yy); const bx = 10 + cx.measureText(nm).width + 6, bw = 64;
      if (q.down) { cx.fillStyle = "#c98080"; cx.fillText("☠ 倒下", bx, yy); }
      else { const mh = Math.max(1, q.maxHp || q.hp || 1), f = Math.max(0, Math.min(1, (q.hp || 0) / mh)); cx.save(); cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; cx.fillStyle = "#0a0c10"; cx.fillRect(bx - 1, yy - 9, bw + 2, 8); cx.fillStyle = "#3a1c24"; cx.fillRect(bx, yy - 8, bw, 6); cx.fillStyle = f < 0.3 ? "#ff8a4a" : "#ff4a6a"; cx.fillRect(bx, yy - 8, Math.round(bw * f), 6); cx.restore();
        cx.fillStyle = "#ffc0cc"; cx.fillText(`${Math.max(0, Math.ceil(q.hp || 0))}/${mh}${q.shield > 0 ? " ⬡" + Math.ceil(q.shield) : ""}${here(q) ? "" : "　🚪別間"}`, bx + bw + 5, yy); }   /* 12-05 分頭探索：隊友在別的房間 */
      yy += 16; } }
  if (G.P.rollCdT > 0) { cx.fillStyle = "#7ad0ff"; cx.fillRect(10, (G.P.relics.length ? ry : 86 + MPO()) + 16 * (states.length + Math.max(0, G.PL.length - 1)) + 4, 50 * (1 - G.P.rollCdT / (0.9 * G.P.rollCd)), 3); }
  cx.restore(); hudEnd();
  if (isTouch) {
    // 讓拇指附近直接看得到剩餘冷卻；只在進度跨過一格時寫入 DOM。
    const step = G.P.rollCdT > 0 ? Math.floor(clamp(1 - G.P.rollCdT / (0.9 * (G.P.rollCd || 1)), 0, 1) * 30) : 30;
    if (step !== HL.rollStep) {
      HL.rollStep = step;
      const roll = $("bRoll");
      if (roll) {
        roll.classList.toggle("recharging", step < 30);
        roll.style.setProperty("--charge", (step * 12) + "deg");
      }
    }
  }
  netStatus();
  if (G.P.grabId) { const v = G.enemies.find((q) => q.id === G.P.grabId); const g = Math.min(100, Math.round(v?.grip ?? 0)), bw = 240, bx = VW / 2 - bw / 2, by = VH - 78; cx.textAlign = "center"; cx.font = "16px Cubic11, sans-serif"; cx.fillStyle = "#9aff7a"; fillTextIc("🌿 被纏住了！連按翻滾、射擊或推搖桿掙扎", VW / 2, VH - 86, 16);
    cx.fillStyle = "#0a0c10"; cx.fillRect(bx - 2, by - 2, bw + 4, 14); cx.fillStyle = "#2a3a20"; cx.fillRect(bx, by, bw, 10); cx.fillStyle = "#9aff7a"; cx.fillRect(bx, by, bw * g / 100, 10);   /* 11-30 掙扎值條 */ cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; }
  { const cw = NET.role === "guest" ? G.R.curseWave : G.room.curse && !G.room.cleared ? G.room.wave : 0; if (cw) { cx.textAlign = "center"; cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = "#d8a8ff"; fillTextIc(`☠ 詛咒房 第 ${cw} / 3 波`, VW / 2, 40, 14); cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; } }
  { const tw = NET.role === "guest" ? G.R.trialW : G.room.trial ? G.room.tw ?? 0 : 0, TT = { 1: "⚔ 試煉之間：第一波", 2: "⚔ 拿武器結束，或站上法陣接受試煉", 3: "⚔ 試煉之間：困難波（門已鎖）", 4: "✨ 選一個祝福" }[tw]; if (TT) { cx.textAlign = "center"; cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = "#ffb07a"; fillTextIc(TT, VW / 2, 40, 14); cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; } }   // 12-05 試煉之間
  { const B = G.R.bless && DATA.trial.bless[G.R.bless.id]; if (B) { cx.textAlign = "center"; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#ffe14a"; fillTextIc(`${B.icon} ${B.name}（到第 ${G.R.bless.until} 層結束）${(G.P.gold ?? 0) > 0 ? "　🛡×" + G.P.gold : ""}${G.P.phoenix ? "　🪶" : ""}`, VW / 2, 58, 12); cx.textAlign = "left"; } }   // 12-05 試煉祝福
  { const vehicle=G.rig?.status(G.P);
    const c = DATA.chars[G.P.char]; if (vehicle) {cx.font="14px Cubic11, sans-serif";cx.fillStyle="#a6edff";cx.textAlign="left";cx.fillText(vehicle,10,VH-12);cx.font="12px Cubic11, sans-serif";}
    if (c?.skill || vehicle) { if(!vehicle){cx.font = "13px Cubic11, sans-serif"; cx.fillStyle = c.color; const st = G.P.skillT > 0 ? `生效中 ${G.P.skillT.toFixed(1)}s` : G.P.skillCd > 0 ? `冷卻 ${G.P.skillCd.toFixed(1)}s` : "就緒！"; fillTextIc(`${c.icon} ${c.skill}${isTouch ? "" : " [R]"}：${st}${G.P.pet ? `　森靈 ${Math.max(0, Math.ceil(G.P.pet.hp))}/${G.P.pet.maxHp}` : ""}`, 10, VH - 12); cx.font = "12px Cubic11, sans-serif"; }
    }
    const sb = isTouch && $("bSkill"); if (sb) { const display = c?.skill || G.P.ride || G.P.inMech ? "flex" : "none"; if (sb.style.display !== display) sb.style.display = display; sb.classList.toggle("cd", !G.P.ride && !G.P.inMech && G.P.skillCd > 0 && !(G.P.skillT > 0)); const sk = sb.querySelector(".bsk"), tx = !G.P.ride && !G.P.inMech && G.P.skillCd > 0 && !(G.P.skillT > 0) ? Math.ceil(G.P.skillCd) + "" : ""; if (sk && sk.textContent !== tx) sk.textContent = tx; } }   // 12-04 圖示＋冷卻秒數（不再寫技能名稱）
  // minimap（12-02 手機橫向縮小、半透明；直立時畫在上方空白）
  hudBegin("map");
  // 12-05 玩家：小地圖太小 → 框加大，而且照這層看得到的房間範圍自動放大、置中（以前固定 9×9 格，房間只擠在一角）
  const SD = !!(HL.side && HL.sCtx), BOX = SD ? Math.min(200, HL.sW - 20) : Math.round((isTouch && !HL.dock ? 112 : HL.dock ? 150 : 124) * hudK()),   /* 12-11 設定「介面大小」 */ mapL = SD ? VW - HL.sW + 10 : VW - BOX - 8, oy0 = 8;   /* 12-05 側邊黑邊模式：靠左、框放大 */ HL.mapX = mapL - 8;
  let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (const c of G.floorMap.values()) if (c.seen) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); }
  if (x1 < x0) { x0 = x1 = G.room.x; y0 = y1 = G.room.y; }
  const S = Math.max(9, Math.min(isTouch && !HL.dock ? 24 : 30, Math.floor((BOX - 10) / Math.max(x1 - x0 + 1, y1 - y0 + 1, 4))));
  const ox = mapL + Math.floor((BOX - (x1 - x0 + 1) * S) / 2) - x0 * S, oy = oy0 + Math.floor((BOX - (y1 - y0 + 1) * S) / 2) - y0 * S;
  cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; pixPanel(mapL - 5, oy0 - 5, BOX + 10, BOX + 10); HL.mapRect = [mapL - 5, oy0 - 5, BOX + 10, BOX + 10];
  moonRule(cx, mapL + BOX / 2, oy0 + 1, BOX / 4, "#b29154");
  moonRooms(cx, ox, oy, S);
  cx.shadowOffsetX = 1; cx.shadowOffsetY = 1;
  { const key = `${G.R.floor}|${G.R.depth}|${G.R.loop ?? 0}`, now = performance.now(); if (key !== HL.key) { HL.key = key; HL.keyT = now; }
    // 開局長橫幅可能延伸到地圖下方，文字錯開顯示，保留地圖本身。
    const sharingBanner = !HL.dock && !SD && G.bannerT > 0 && !G.ftl;
    const showInfo = !sharingBanner && (!isTouch || HL.dock || SD || (!G.ftl && now - HL.keyT < 6000 && !G.room?.camp));   // 手機橫向：進新樓層顯示 6 秒（完整資訊在暫停畫面）
    HL.mapH = oy0 + BOX + 8 + (showInfo ? 44 : 0);
    if (showInfo && SD) {   // 12-05 側邊黑邊：靠左、一行一件事，太寬就縮字
      const th = threat(), sc = scale(), hpX = sc.hp * DF().hp * th.hp * (altarOn() ? DATA.altar.hp : 1), fmt = (v) => v >= 10 ? Math.round(v) : v.toFixed(1), maxW = HL.sW - 16;
      let y = oy0 + BOX + (isTouch ? 32 : 26); cx.textAlign = "left";
      const ln = (t, col, gap = isTouch ? 23 : 17) => { let fs = isTouch ? 19 : 13;   /* 手機畫面縮得比較小 → 字放大 */ cx.font = fs + "px Cubic11, sans-serif"; while (fs > 9 && cx.measureText(t).width > maxW) { fs--; cx.font = fs + "px Cubic11, sans-serif"; } cx.fillStyle = col; fillTextIc(t, mapL - 4, y, fs); y += gap; };
      ln(`${G.R.daily ? "📅 每日挑戰 " : ""}[${DF().name}] ${G.R.endless ? "∞ " : ""}${G.R.floor >= 4 ? "隱藏關" : `第 ${G.R.depth} 層`}`, "#ccc");
      ln(`${DATA.floors[G.R.floor].name}${G.R.endless ? ` 第${G.R.loop + 1}輪` : ""}`, "#ccc");
      if (G.R.mult > 1) ln(`💎 結晶×${G.R.mult.toFixed(2)}`, "#7ae8ff");
      if ((G.R.str | 0) > 0) ln(`☠ 怪物強度 ${G.R.str}（強度倍率 ${100 + Math.round(DATA.strength.per * 100 * G.R.str)}%）`, "#ff8a8a");   // 12-16 主人：強度和強度倍率是兩個詞條
      y += 4; ln(`⚔ 怪物血量 ×${fmt(hpX)}${sc.dmg ? `、傷害 +${sc.dmg}` : ""}`, "#ff9a7a");
      ln(`（越往下越強${th.n > 0 ? `，你的遺物再 +${Math.round((th.hp - 1) * 100)}%` : ""}）`, "#c98070");
      if (altarOn()) ln("☠ 貪婪詛咒：這層 Boss 結晶 ×2", "#ff6a7a");
    } else if (showInfo) {
      { const th = threat(), sc = scale(), hpX = sc.hp * DF().hp * th.hp * (altarOn() ? DATA.altar.hp : 1), fmt = (v) => v >= 10 ? Math.round(v) : v.toFixed(1); cx.textAlign = "right"; cx.font = "12px Cubic11, sans-serif";   // 12-01 主人：要看得到越往下越強
        cx.fillStyle = "#ff9a7a"; fillTextIc(`⚔ 怪物血量 ×${fmt(hpX)}${sc.dmg ? `、傷害 +${sc.dmg}` : ""}（越往下越強${th.n > 0 ? `，你的遺物再 +${Math.round((th.hp - 1) * 100)}%` : ""}）`, VW - 8, BOX + 46); if (altarOn()) { cx.fillStyle = "#ff6a7a"; fillTextIc("☠ 貪婪詛咒：這層 Boss 結晶 ×2", VW - 8, BOX + 62); } }
      cx.textAlign = "right"; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#ccc"; cx.fillText(`${G.R.daily ? "📅 每日挑戰 " : ""}[${DF().name}] ${G.R.endless ? "∞ " : ""}${G.R.floor >= 4 ? "隱藏關" : `第 ${G.R.depth} 層`} ${DATA.floors[G.R.floor].name}${G.R.endless ? ` 第${G.R.loop + 1}輪` : ""}${G.R.mult > 1 ? `  結晶×${G.R.mult.toFixed(2)}` : ""}${(G.R.str | 0) > 0 ? `  ☠強度${G.R.str}` : ""}`, VW - 8, BOX + 26);
    } }
  cx.textAlign = "left"; hudEnd();
  dpsHud(SD);   // 12-16 每秒傷害
  const bossY = isTouch && !HL.dock ? 78 : G.waitTxt ? 48 : 26;
  // 11-30 幽幽之王：血條下列出吸收的天賦、被奪的武器
  { const gk = G.enemies.find((e) => e.ghost && !e.dead); if (gk && gk.absorbed?.length) { const by = bossY + 34; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#d8c8ff"; fillTextIc("吸收的天賦：" + gk.absorbed.map(([k, n]) => DATA.relics[k].icon + (n > 1 ? "×" + n : "")).join(" "), VW / 2, by, 12); cx.textAlign = "left"; } }
  // boss bar
  const boss = G.enemies.find((e) => e.boss && !e.dead) ?? G.enemies.find((e) => e.boss);
  const bossAll = G.enemies.filter((e) => e.boss && !e.dead && !(e.projG && e !== e.projG.members[0])), bossN = bossAll.length;   // 12-09 系統模式一間 1～3 隻王：血條畫全部加起來的，名字後面寫還剩幾隻
  if (boss) {
    const by = bossY;
    const f = bossN > 1 ? clamp(bossAll.reduce((s, e) => s + Math.max(0, e.hp), 0) / bossAll.reduce((s, e) => s + e.maxHp, 0), 0, 1) : clamp(boss.hp / boss.maxHp, 0, 1);
    const left = HL.dock ? 206 : Math.max(HL.boxW + 15, 206);
    const right = SD || HL.dock ? VW - 206 : Math.min(HL.mapX - 15, VW - 206);
    const span = Math.max(88, Math.round(right - left)), x = Math.round(left), mid = x + span / 2;
    const bnm = bossN > 1 ? `${boss.name} ×${bossN}` : boss.name;
    const label = `${bnm}　${Math.ceil(f * 100)}%`;
    cx.save(); cx.shadowOffsetX = 0; cx.shadowOffsetY = 0;
    cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center";
    const tw = Math.min(span, Math.round(cx.measureText(label).width) + 24);
    pixPanel(mid - tw / 2, by - 22, tw, 24);
    cx.fillStyle = "#fff4d6"; cx.fillText(label, mid, by - 6, tw - 12);
    pixPanel(x - 6, by - 3, span + 12, 18);
    const fill = Math.round(span * f);
    cx.fillStyle = "#421d2b"; cx.fillRect(x, by + 1, span, 10);
    cx.fillStyle = "#ffe6bc"; cx.fillRect(x, by + 1, Math.round(span * Math.max(f, SM.bt)), 10);
    cx.fillStyle = boss.d.color; cx.fillRect(x, by + 1, fill, 10);
    cx.fillStyle = "#ffffff70"; cx.fillRect(x, by + 2, fill, 2);
    cx.fillStyle = "#300c264d"; cx.fillRect(x, by + 8, fill, 3);
    for (const t of (boss.projG ? DATA.rift.proj.phaseAt : DATA.bossRules.phaseAt)) {
      const px = x + Math.round(t * span);
      cx.fillStyle = "#251823"; cx.fillRect(px - 1, by, 2, 12);
      cx.fillStyle = "#ffe0a0"; cx.fillRect(px - 2, by, 4, 2); cx.fillRect(px - 2, by + 10, 4, 2);
    }
    moonSeal(cx, "pin", x - 4, by + 6, 18); moonSeal(cx, "pin", x + span + 4, by + 6, 18);
    cx.restore();
  }
  // 12-09 系統模式：畫面下方一行（幾條命＋這關的系統任務），太寬就縮字
  { const sh = sysHudTxt(); if (sh) { let fs = 13; cx.font = fs + "px Cubic11, sans-serif"; while (fs > 9 && cx.measureText(sh.t).width > VW - 200) { fs--; cx.font = fs + "px Cubic11, sans-serif"; } cx.textAlign = "center"; cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; cx.fillStyle = "rgba(0,0,0,0.55)"; const w = cx.measureText(sh.t).width + 16; cx.fillRect(VW / 2 - w / 2, VH - 40, w, 18); cx.fillStyle = sh.c; fillTextIc(sh.t, VW / 2, VH - 27, fs); cx.textAlign = "left"; } }
  drawFloorTitle();
  if (G.bannerT > 0 && !G.ftl) {
    cx.save(); cx.globalAlpha = clamp(G.bannerT, 0, 1);
    // 優先讓出地圖與狀態欄。長文仍保留可讀字級，最後才縮到畫面內。
    const x0 = HL.dock || HL.boxH < 120 ? 8 : HL.boxW + 4;
    const x1 = HL.dock || SD ? VW - 8 : HL.mapX - 4;
    const space = Math.max(360, Math.min(x1 - x0, 2 * x1 - VW));
    let fs = 22; cx.font = "22px Cubic11, sans-serif";
    while (fs > 12 && cx.measureText(G.bannerTxt).width > (fs > 16 ? space - 40 : VW - 48)) {
      cx.font = --fs + "px Cubic11, sans-serif";
    }
    const bw = Math.min(VW - 8, cx.measureText(G.bannerTxt).width + 38);
    const mid = Math.round(bw <= x1 - x0 ? clamp(VW / 2, x0 + bw / 2, x1 - bw / 2) : VW / 2);
    cx.textAlign = "center"; cx.shadowOffsetX = 0; cx.shadowOffsetY = 0;
    if (bw > x1 - x0 && !HL.dock) cx.translate(0, clamp(Math.round(HL.boxH) - 118, 0, 36));
    pixPanel(mid - bw / 2, 122, bw, 40);
    moonRule(cx, mid, 161, Math.min(78, bw / 2 - 10), "#c49757", "pin");
    const line = Math.round(142 + fs * .35);
    cx.fillStyle = "#000"; fillTextIc(G.bannerTxt, mid + 1, line + 2, fs);
    cx.fillStyle = "#fff6df"; fillTextIc(G.bannerTxt, mid, line, fs);
    cx.restore();
  }
  cx.shadowOffsetX = 1; cx.shadowOffsetY = 1
  if (locked() && G.room.type !== "boss") { cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffacab"; cx.fillText(`門已鎖上：剩 ${G.enemies.length} 個敵人`, VW / 2, VH - 8); }
  cx.shadowColor = "transparent"; cx.shadowOffsetX = 0; cx.shadowOffsetY = 0
  drawCinema();
}

// 12-16 主人：畫面上的每秒傷害（最近 5 秒，06c dmgTick 算）；操作設定「每秒傷害（DPS）」可關。
//  電腦版右下角；手機橫向在小地圖下面；直立（資訊框移到上方）或側邊黑邊模式在畫面右上角。沒打過傷害不顯示，停手 2 秒後 1 秒淡出
const DH = { s: "", v: -1 };
function dpsHud(SD) {
  if (CTRL.dps === false || !G.ME || !(G.ME.dg > 0)) return;
  const v = DPS.val, a = v > 0 || DPS.idle < 2 ? 1 : Math.max(0, 1 - (DPS.idle - 2)); if (a <= 0) return;
  const r = Math.round(v); if (r !== DH.v) { DH.v = r; DH.s = "DPS " + bigNum(r); }   // 數字變了才重組字串
  const y = !isTouch ? VH - 10 : HL.dock || SD ? 22 : HL.mapH + 14;
  cx.save(); cx.globalAlpha = a * 0.85; cx.font = (isTouch ? 15 : 13) + "px Cubic11, sans-serif"; cx.textAlign = "right"; cx.shadowColor = "#000"; cx.shadowOffsetX = 1; cx.shadowOffsetY = 1; cx.shadowBlur = 0;
  cx.fillStyle = v > 0 ? "#ffd25a" : "#9aa0aa"; cx.fillText(DH.s, VW - 8, y); cx.restore();
}
// 12-03 主人：起始房間指路。從沒走出過起始房間的玩家（第一局），在出口前畫一個會閃的箭頭＋「往這裡出發」，走出去一次就永遠不再顯示
// 12-04 朋友回報：角色走到右下按鈕底下會被擋住 → 角色靠近哪顆按鈕，那顆就變很透明（每 0.1 秒檢查一次）
let btnFadeT = 0;
function btnFade() {
  const now = performance.now(); if (now - btnFadeT < 100) return; btnFadeT = now;
  if (!G.ME || G.state !== "play") return;
  const r = cv.getBoundingClientRect(), C = G.cam;
  const px = r.left + (C?.on ? (G.ME.x - C.x) * C.z : G.ME.x) * r.width / VW;
  const py = r.top + (C?.on ? (G.ME.y - C.y) * C.z : G.ME.y) * r.height / VH;
  for (const id of ["bFire", "bRoll", "bSwap", "bUse", "bSkill"]) { const b = document.getElementById(id); if (!b) continue; const q = b.getBoundingClientRect(); if (!q.width) continue;
    const near = px > q.left - 26 && px < q.right + 26 && py > q.top - 40 && py < q.bottom + 22; b.classList.toggle("ghost", near); }
}
// 12-13 主人選「門口有箭頭」：業配創作者說不知道怎麼去下一間房 → 前 3 局，房間清完（沒有活著的怪）時，
//   每個通往「還沒去過的房間」的門口都畫閃動箭頭；起始房間寫「往這裡出發」，其他房間寫「還沒去過」（只寫在第一個箭頭）
const GUIDE_RUNS = 3;
function drawExitGuide() {
  if (G.guideOff === undefined) { let v = false; try { v = localStorage.getItem("abyss_leftstart") === "1"; } catch { } G.guideOff = v; }
  if (G.state !== "play" || !G.R || !G.room || (G.R.t ?? 0) < 1.5) return;
  if (G.ftl) return;
  const start = G.room.type === "start" && G.R.depth === 1, newbie = !G.R.daily && (meta.runs || 0) <= GUIDE_RUNS;
  if (!(newbie || (start && !G.guideOff))) return;
  if (!G.room.cleared || G.enemies.some((e) => !e.dead)) return;
  const dirs = ["e", "n", "s", "w"].filter((d) => { if (!G.room.doors?.[d]) return false; const [dx, dy] = GEN.DIRS[d]; const o = G.floorMap?.get(GEN.key(G.room.x + dx, G.room.y + dy)); return !!o && !o.visited; });
  dirs.forEach((d, i) => guideArrow(d, i ? "" : start ? "往這裡出發" : "還沒去過"));
}
function guideArrow(dir, label) {
  const D = DOOR[dir], ux = dir === "e" ? 1 : dir === "w" ? -1 : 0, uy = dir === "s" ? 1 : dir === "n" ? -1 : 0;
  // 跟隨鏡頭時，門可能在畫面外。把箭頭固定在可見邊緣，靠近後仍指向真正的門。
  const C = G.cam, z = C?.on ? C.z : 1, left = C?.on ? C.x : 0, top = C?.on ? C.y : 0;
  const bob = CTRL.dimFlash ? 0 : Math.sin(performance.now() / 180) * 6;
  const x = clamp(D.x - ux * (78 - bob), left + 36 / z, left + (VW - 36) / z);
  const northInset = !HL.dock && (dir === "n" && (G.waitTxt || document.getElementById("toast")?.style.display === "block")) ? 90 : 40;
  const y = clamp(D.y - uy * (78 - bob), top + northInset / z, top + (VH - 40) / z);
  cx.save(); cx.globalAlpha = CTRL.dimFlash ? 1 : 0.75 + 0.25 * Math.sin(performance.now() / 260) ** 2;
  cx.translate(x, y); cx.rotate(Math.atan2(uy, ux));
  cx.fillStyle = "#0a0c10"; cx.beginPath(); cx.moveTo(26, 0); cx.lineTo(-6, -22); cx.lineTo(-6, -9); cx.lineTo(-24, -9); cx.lineTo(-24, 9); cx.lineTo(-6, 9); cx.lineTo(-6, 22); cx.closePath(); cx.fill();
  cx.fillStyle = "#ffd25a"; cx.beginPath(); cx.moveTo(20, 0); cx.lineTo(-3, -16); cx.lineTo(-3, -6); cx.lineTo(-20, -6); cx.lineTo(-20, 6); cx.lineTo(-3, 6); cx.lineTo(-3, 16); cx.closePath(); cx.fill();
  cx.restore();
  if (!label || (isTouch && G.room?.camp && G.R?.newbie)) return;
  cx.save(); cx.font = "15px Cubic11, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000"; const half = cx.measureText(label).width / 2 + 6;
  const tx = clamp(x - ux * 70, left + half, left + VW / z - half), ty = clamp(y - uy * 50 + (uy === 0 ? -34 : 0), top + 16, top + VH / z - 16);
  cx.fillText(label, tx + 2, ty + 2); cx.fillStyle = "#ffd25a"; cx.fillText(label, tx, ty); cx.restore();
}
// 12-04 主人：連線時隊友離很遠、房主突然進門 → 看不清自己在哪。① 有人在門口等集合：門口畫閃動的圈＋從自己指向門的箭頭 ② 換房後自己的角色閃一圈「你」
let coopLast = 0;
function drawCoopGuide() {
  const now = performance.now(), dt = Math.min(0.1, (now - (coopLast || now)) / 1000); coopLast = now;
  if (!G.ME || G.PL.length < 2 || G.state === "lobby") return;
  const dc = G.doorCall;
  if (dc && dc[1] !== G.ME.id && DOOR[dc[0]]) {
    const D = DOOR[dc[0]], pulse = 0.5 + 0.5 * Math.sin(now / 150);
    cx.save(); cx.strokeStyle = "#ffd25a"; cx.lineWidth = 3; cx.globalAlpha = 0.5 + 0.5 * pulse; cx.beginPath(); cx.arc(D.x, D.y, 34 + pulse * 10, 0, TAU); cx.stroke();
    const a = Math.atan2(D.y - G.ME.y, D.x - G.ME.x), x = G.ME.x + Math.cos(a) * 44, y = G.ME.y + Math.sin(a) * 44;
    cx.translate(x, y); cx.rotate(a); cx.scale(1.6, 1.6); cx.globalAlpha = 0.9; cx.fillStyle = "#0a0c10"; cx.beginPath(); cx.moveTo(16, 0); cx.lineTo(-6, -11); cx.lineTo(-6, 11); cx.closePath(); cx.fill();
    cx.fillStyle = "#ffd25a"; cx.beginPath(); cx.moveTo(12, 0); cx.lineTo(-3, -7); cx.lineTo(-3, 7); cx.closePath(); cx.fill(); cx.restore();
  }
  if (G.meMark > 0) {
    G.meMark -= dt; const k = Math.max(0, G.meMark) / 1.6, r = 22 + (1 - k) * 26;
    cx.save(); cx.globalAlpha = k; cx.strokeStyle = G.ME.col || "#fff"; cx.lineWidth = 4; cx.beginPath(); cx.arc(G.ME.x, G.ME.y, r, 0, TAU); cx.stroke();
    cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText("你在這裡", G.ME.x + 1, G.ME.y - 55); cx.fillStyle = "#fff"; cx.fillText("你在這裡", G.ME.x, G.ME.y - 56); cx.restore();
  }
}

// 12-05 連線狀態小字（左下角，聯機才有）：卡的時候截圖就看得出是網路、房主還是自己的裝置
//   房客：延遲（來回毫秒）・最近 10 秒漏掉幾份畫面・房主 FPS・本機 FPS；房主：每位房客的延遲・本機 FPS
function netStatus() {
  if (!NET.role || !G.R || ["lobby", "mp", "over"].includes(G.state)) return;
  const col = (ms) => ms <= 0 ? "#9a96b8" : ms < 90 ? "#7aff8a" : ms < 180 ? "#ffd25a" : "#ff6a6a";
  const fpsC = (f) => f >= 45 ? "#7aff8a" : f >= 30 ? "#ffd25a" : "#ff6a6a";
  const parts = [];
  if (NET.role === "guest") {
    const miss = netMiss();
    parts.push([`延遲 ${NET.rtt ? Math.round(NET.rtt) + "ms" : "…"}`, col(NET.rtt)]);
    parts.push([`漏 ${miss}`, miss <= 2 ? "#7aff8a" : miss <= 10 ? "#ffd25a" : "#ff6a6a"]);
    parts.push([`房主 ${NET.hostFps || "…"}fps`, fpsC(NET.hostFps || 60)]);
  } else for (const g of NET.guests) parts.push([`${String(g.name || "").slice(0, 6)} ${g.rtt ? Math.round(g.rtt) + "ms" : "…"}`, col(g.rtt || 0)]);
  parts.push([`本機 ${Math.round(NET.fps)}fps`, fpsC(NET.fps)]);
  cx.save(); cx.font = "10px Cubic11, sans-serif"; cx.textAlign = "left"; cx.textBaseline = "alphabetic";
  let x = 6; const y = VH - 5, tw = parts.reduce((s, [t]) => s + cx.measureText(t).width + 10, 14);
  cx.globalAlpha = 0.55; cx.fillStyle = "#0b0c14"; cx.fillRect(2, y - 11, tw, 14); cx.globalAlpha = 0.9;
  cx.fillStyle = "#9a96b8"; cx.fillText("📶", x, y); x += 14;
  for (const [t, c] of parts) { cx.fillStyle = c; cx.fillText(t, x, y); x += cx.measureText(t).width + 10; }
  cx.restore();
}
// 12-05 鏡頭跟隨時，畫面外的怪物在邊緣畫箭頭（紅＝怪、紫＝Boss），才不會被看不到的怪偷襲
function camArrows() {
  const C = G.cam; if (!C?.on || G.state !== "play") return;
  const vw = VW / C.z, vh = VH / C.z;
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0) continue;
    if (e.x > C.x - 6 && e.x < C.x + vw + 6 && e.y > C.y - 6 && e.y < C.y + vh + 6) continue;
    const sx = (e.x - C.x) * C.z, sy = (e.y - C.y) * C.z, ax = clamp(sx, 14, VW - 14), ay = clamp(sy, 14, VH - 14), a = Math.atan2(sy - VH / 2, sx - VW / 2), r = e.boss ? 13 : 9;
    cx.save(); cx.translate(ax, ay); cx.rotate(a); cx.globalAlpha = 0.85; cx.fillStyle = e.boss ? "#c86bff" : "#ff5a5a";
    cx.beginPath(); cx.moveTo(r, 0); cx.lineTo(-r * 0.7, -r * 0.75); cx.lineTo(-r * 0.7, r * 0.75); cx.closePath(); cx.fill(); cx.restore();
  }
}
// 12-05 主人：點一下小地圖放大到幾乎全螢幕，點任何地方恢復（電腦也可以按 M）。單人時打開會暫停。
let BM = null;   // 全螢幕的地圖畫布（蓋住整個手機畫面，不只遊戲那一塊）
function mapStillCurrent() {
  return HL.mapReady && BM?.style.display === "block" && HL.mapFont === (document.fonts?.status === "loaded");
}
function drawBigMap() {
  if (!G.mapBig || !G.floorMap || !G.room) { if (BM && BM.style.display !== "none") BM.style.display = "none"; return; }
  if (!BM) { BM = document.createElement("canvas"); BM.id = "bigMap"; Object.assign(BM.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", zIndex: "55", touchAction: "none" }); document.body.appendChild(BM); }
  HL.mapReady = false; BM.style.display = "block";
  const W = innerWidth, H = innerHeight, d = G.lowFx ? 1 : Math.min(2, devicePixelRatio || 1);
  if (BM.width !== Math.round(W * d) || BM.height !== Math.round(H * d)) { BM.width = Math.round(W * d); BM.height = Math.round(H * d); }
  const c = BM.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.imageSmoothingEnabled = false; c.clearRect(0, 0, W, H);
  let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (const q of G.floorMap.values()) if (q.seen) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  if (x1 < x0) return;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, S = Math.max(10, Math.min(120, Math.floor(Math.min(W * 0.9 / w, (H - 132) * 0.95 / h))));
  const ox = Math.floor((W - w * S) / 2) - x0 * S, oy = Math.floor((H - h * S) / 2) - y0 * S;
  c.fillStyle = "rgba(4,15,22,.94)"; c.fillRect(0, 0, W, H);
  c.textAlign = "center"; c.textBaseline = "alphabetic";
  const mx = Math.round(W / 2), my = Math.round(H / 2), rad = Math.min(W, H) * .38;
  c.fillStyle = "#76cca310";
  for (let i = mx % 36; i < W; i += 36) c.fillRect(i, 0, 1, H);
  for (let i = my % 36; i < H; i += 36) c.fillRect(0, i, W, 1);
  c.strokeStyle = "#70cfb329"; c.lineWidth = 1;
  for (const r of [rad, rad - 5, rad * .67]) { c.beginPath(); c.arc(mx, my, Math.max(0, r), 0, TAU); c.stroke(); }
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32;
    c.save(); c.translate(mx, my); c.rotate(a);
    c.fillStyle = i % 4 ? "#39877c55" : "#c19f5277"; c.fillRect(-1, -rad, 2, i % 4 ? 5 : 14); c.restore();
  }
  for (const x of [18, W - 18]) for (const y of [18, H - 18]) {
    c.fillStyle = "#887649"; c.fillRect(x, y, x > mx ? -36 : 36, 1); c.fillRect(x, y, 1, y > my ? -36 : 36);
    moonSeal(c, "pin", x, y, 18);
  }
  moonRule(c, mx, 57, Math.min(200, mx - 33), "#b29154");
  moonRooms(c, ox, oy, S);
  c.font = "20px Cubic11, sans-serif"; c.fillStyle = "#ffd25a"; c.fillText(`🗺 ${DATA.floors[G.R.floor].name}　第 ${G.R.depth} 層`, W / 2, 46, W - 28);
  c.font = "13px Cubic11, sans-serif"; c.fillStyle = "#cee6de"; c.fillText("白色＝你在這裡　☠ Boss　★ 寶箱　$ 商店　! 詛咒房", W / 2, H - 46, W - 56); c.fillStyle = "#87c5b0"; c.fillText("點任何地方關閉", W / 2, H - 24, W - 20);
  HL.mapFont = document.fonts?.status === "loaded"; HL.mapReady = true;
}
// 點開大地圖就解除原本的移動與連射。地圖覆蓋中，鍵盤和觸控都不應直接觸發戰鬥動作。
function openBigMap() { releaseAll(); HL.mapReady = false; G.mapBig = true; }
addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  if (G.mapBig) { G.mapBig = false; e.preventDefault(); e.stopPropagation(); return; }
  if (!G.R || !G.floorMap || G.state !== "play" || !HL.mapRect || $("btnTut")) return;
  if (e.target instanceof Element && e.target.closest(".btn,button,input,select,textarea,.panel")) return;
  if (isTouch && !HL.dock && G.room && !G.room.cleared && G.enemies.some((q) => !q.dead)) return;   // 12-11 新手問卷：打怪時一直誤點到右上角小地圖（會開大地圖＋暫停）→ 手機上地圖在遊戲畫面裡時，戰鬥中點小地圖不開、觸控照常給操作；清完房間再點就會開
  if (HL.side && isTouch) return;   // 12-05 手機橫向小地圖在左邊黑邊＝拇指移動的地方 → 不攔截觸控，免得一按就開大地圖
  const sd = HL.side && HL.sEl, el = sd ? HL.sEl : HL.dock && HL.el ? HL.el : cv, r = el.getBoundingClientRect(); if (!r.width) return;
  const k = (sd ? HL.sW : VW) / r.width, ux = (e.clientX - r.left) * k + (sd ? VW - HL.sW : 0), uy = (e.clientY - r.top) * k, [x, y, w, h] = HL.mapRect;   // 12-05 側邊小地圖也能點開
  if (ux >= x && ux <= x + w && uy >= y && uy <= y + h) { openBigMap(); e.preventDefault(); e.stopPropagation(); }
}, true);
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typingTarget(e.target) || $("btnTut")) return;
  if ((e.code === "KeyM" || e.key === "m" || e.key === "M") && G.R && (G.state === "play" || G.mapBig)) {
    if (!e.repeat) { if (G.mapBig) G.mapBig = false; else openBigMap(); }
    e.preventDefault(); e.stopPropagation();
  } else if (e.key === "Escape" && G.mapBig) {
    G.mapBig = false; e.preventDefault(); e.stopPropagation();
  }
}, true);
// 12-05 主人：NPC 對話像劇情遊戲——畫面下方一條對話框，左上角名牌，文字一個字一個字打出來，打完右下角 ▼ 閃
function drawNpcDialog() {
  const S = G.npcSay, now = performance.now(); if (!S || now > S.until) { if (S) G.npcSay = null; return; }
  const t0 = S.t0 ?? (S.until - 5500), chars = [...String(S.t)], shown = Math.min(chars.length, Math.floor((now - t0) / 32)), full = shown >= chars.length;
  const land = isTouch && innerWidth > innerHeight, x = 12, w = VW - 24 - (land ? 190 : 0);   // 手機橫拿：右下角有按鈕，對話框讓開
  const FS = { s: 13, m: 15, l: 19 }[CTRL.dlg] || 15, LH = FS + 6;   // 設定「對話文字：小／中／大」
  cx.save(); cx.font = FS + "px Cubic11, sans-serif"; cx.textAlign = "left"; cx.textBaseline = "alphabetic";
  const rows = []; let cur = ""; for (const ch of chars) { if (ch === "\n" || cx.measureText(cur + ch).width > w - 36) { rows.push(cur); cur = ch === "\n" ? "" : ch; } else cur += ch; } if (cur) rows.push(cur);
  const h = 24 + Math.min(4, rows.length) * LH + 12, y = VH - h - 44, a = Math.min(1, (now - t0) / 150, (S.until - now) / 300);
  cx.globalAlpha = Math.max(0, a);
  pixPanel(x, y, w, h);
  cx.font = "13px Cubic11, sans-serif"; const nw = cx.measureText(S.who).width + 32;
  pixPanel(x + 14, y - 13, nw, 22); moonSeal(cx, "moon", x + 24, y - 2);
  cx.fillStyle = "#ffdfa1"; cx.fillText(S.who, x + 33, y + 3);
  cx.font = FS + "px Cubic11, sans-serif"; cx.fillStyle = "#f2f2f6"; let left = shown;
  rows.slice(0, 4).forEach((r, i) => { const part = [...r].slice(0, Math.max(0, left)).join(""); left -= [...r].length; if (part) cx.fillText(part, x + 18, y + 14 + FS + i * LH); });
  if (full && Math.floor(now / 400) % 2) { cx.fillStyle = "#c8f0a0"; cx.fillText("▼", x + w - 24, y + h - 10); }
  cx.restore();
}
// 12-06 主人：每個大關一進去，畫面中間淡入大關名字（字一個一個浮上來、金線往兩邊拉開、副標題），停一下再一起往上淡出
function drawFloorTitle() {
  const F = G.ftl; if (!F) return;
  const t = (performance.now() - F.t0) / 1000, D = G.R?.newbie ? 2.3 : 3.6; if (t > D) { G.ftl = null; return; }
  const ez = (x) => { x = clamp(x, 0, 1); return 1 - (1 - x) * (1 - x) * (1 - x); };
  const out = t > D - 0.9 ? clamp((D - t) / 0.9, 0, 1) : 1, rise = (1 - out) * 14, y = Math.round(VH * 0.36) - rise;
  cx.save(); cx.textAlign = "center"; cx.textBaseline = "alphabetic";
  // 12-06 主人：拿掉暗帶，改成每個字自己描黑邊（任何地板上都看得清楚）
  // 上面的小字（第 N 層）
  cx.globalAlpha = ez((t - 0.1) / 0.4) * out; cx.font = "13px Cubic11, sans-serif"; { const ty = y - 36 + (1 - ez((t - 0.1) / 0.4)) * 6; cx.lineJoin = "round"; cx.lineWidth = 4; cx.strokeStyle = "rgba(4,4,10,0.85)"; cx.strokeText(F.top, VW / 2, ty); cx.fillStyle = "#e8e0c8"; fillTextIc(F.top, VW / 2, ty, 13); }
  // 大字：一個字一個字往上浮、淡入，最後一起發光
  const chars = [...F.name], big = chars.length > 6 ? 30 : 40; cx.font = big + "px Cubic11, sans-serif";
  const gap = chars.length > 6 ? 2 : 10, ws = chars.map((c) => cx.measureText(c).width), total = ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = VW / 2 - total / 2; const glow = 0.5 + 0.5 * Math.sin(t * 3);
  chars.forEach((c, i) => {
    const k = ez((t - 0.2 - i * (chars.length > 6 ? 0.04 : 0.13)) / 0.45), cxp = x + ws[i] / 2;
    cx.globalAlpha = k * out; const yy = y + 10 + (1 - k) * 12;
    cx.lineJoin = "round"; cx.lineWidth = 6; cx.strokeStyle = "rgba(4,4,10,0.9)"; cx.strokeText(c, cxp, yy);
    cx.shadowColor = F.col; cx.shadowBlur = (4 + 6 * glow) * k * (G.bloomK || 0); cx.fillStyle = F.col; cx.fillText(c, cxp, yy); cx.shadowBlur = 0;
    cx.globalAlpha = k * out * 0.55; cx.fillStyle = "#ffffff"; cx.fillText(c, cxp, yy - 1); cx.globalAlpha = k * out; cx.fillStyle = F.col; cx.fillText(c, cxp, yy + 1);
    x += ws[i] + gap;
  });
  {
    const L = (total / 2 + 60) * ez((t - 0.35) / 0.7);
    cx.globalAlpha = ez((t - 0.35) / 0.3) * out;
    moonRule(cx, VW / 2, y + 24, L, F.col);
  }
  // 副標題
  if (F.sub) { const k = ez((t - 0.9) / 0.5); cx.globalAlpha = k * out * 0.9; cx.font = "14px Cubic11, sans-serif"; const sy = y + 46 + (1 - k) * 4; cx.lineJoin = "round"; cx.lineWidth = 4; cx.strokeStyle = "rgba(4,4,10,0.85)"; cx.strokeText(F.sub, VW / 2, sy); cx.fillStyle = "#f0e8d0"; fillTextIc(F.sub, VW / 2, sy, 14); }
  { // 一點點跟大關有關的小粒子（苔蘚綠點、冰屑、火星、幽光）往上飄
    cx.fillStyle = F.col;
    for (let i = 0; i < 14; i++) { const s = (i * 97) % 100 / 100, px = VW / 2 + (s - 0.5) * (total + 160), life = (t * 0.5 + s) % 1, py = y + 30 - life * 70; cx.globalAlpha = Math.sin(life * Math.PI) * 0.7 * out * ez(t / 0.6); const sz = F.n === 2 ? 2 : 3; cx.fillRect(Math.round(px + Math.sin(t * 2 + i) * 6), Math.round(py), sz, sz); }
  }
  cx.restore();
}
export { HL, drawBigMap, drawHud, hudFrameEnd, hudFrameStart, mapStillCurrent };
