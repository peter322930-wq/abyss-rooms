import { $, G, VH, VW, blit, clamp, cx, isTouch, spr } from './00_setup.js';
import { DF, scale, threat } from './04_run.js';
import { locked } from './05_rooms.js';
import { weapon } from './06b_weapons.js';
import { NET } from './12_net.js';
// 11-30 像素風 HUD：深色缺角底板、1 像素黑色字影（跟大廳介面同一套風格）
function pixPanel(x, y, w, h) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h)
  cx.fillStyle = "rgba(10,12,16,0.62)"; cx.fillRect(x + 2, y, w - 4, h); cx.fillRect(x, y + 2, w, h - 4)
  cx.fillStyle = "rgba(138,176,106,0.55)"; cx.fillRect(x + 2, y, w - 4, 1); cx.fillRect(x, y + 2, 1, h - 4)
  cx.fillStyle = "rgba(0,0,0,0.7)"; cx.fillRect(x + 2, y + h - 1, w - 4, 1); cx.fillRect(x + w - 1, y + 2, 1, h - 4)
}
// 11-30 左上狀態列：[顏色, 文字]
function hudStatus() {
  const P = G.P, L = [];
  if (P.frozenT > 0) L.push(["#cfefff", `🧊 冰凍中（${P.frozenT.toFixed(1)}）`]);
  if (P.burnT > 0) L.push(["#ff8a3a", "🔥 灼燒中（翻滾可以滅火）"]);
  if (P.slowT > 0 && !P.frostImmune) L.push(["#9adfff", "❄ 緩速中"]);
  if (P.curseT > 0) L.push(["#d8a8ff", `☠ 詛咒：射速 -40%（${P.curseT.toFixed(1)}）`]);
  return L;
}
function drawHud() {
  { let ry = 104, mx = 0; if (G.P.relics.length) { cx.font = "12px Cubic11, sans-serif"; const cnt = new Map(); for (const k of G.P.relics) cnt.set(k, (cnt.get(k) ?? 0) + 1); let x = 10;   // 先量遺物排幾行，底板才包得剛好
      for (const [k, n] of cnt) { const tw = cx.measureText(DATA.relics[k].icon + (n > 1 ? "×" + n : "")).width; if (x > 10 && x + tw > 310) { x = 10; ry += 15; } x += tw + 7; mx = Math.max(mx, x); } }
    const wp = weapon(); cx.font = "14px Cubic11, sans-serif"; mx = Math.max(mx, 24 + cx.measureText(`🔫 ${wp.name}${G.P.weapons.length > 1 ? "  (2/2)" : ""}`).width, 150, G.P.maxHp > 14 ? 120 : 26 + G.P.maxHp * 18, G.P.maxShield > 14 ? 120 : 26 + G.P.maxShield * 18);
    // 11-30 狀態（緩速／詛咒／冰凍／灼燒）和隊友血量都收進同一個底板裡
    cx.font = "12px Cubic11, sans-serif"; for (const [, s] of hudStatus()) mx = Math.max(mx, 18 + cx.measureText(s).width);
    const bottom = (G.P.relics.length ? ry : 86) + 16 * (hudStatus().length + Math.max(0, G.PL.length - 1));
    pixPanel(4, 6, Math.min(316, Math.ceil(mx)), bottom + 10 - 6) }
  cx.shadowColor = "#000"; cx.shadowOffsetX = 1; cx.shadowOffsetY = 1; cx.shadowBlur = 0
  // hearts + shield
  cx.font = "18px Cubic11, sans-serif"; cx.textAlign = "left";
  const hF = spr("ui/heart_full"), hE = spr("ui/heart_empty"), sF = spr("ui/shield_full"), sE = spr("ui/shield_empty");
  const compact = (n, cur, full, emp, y, ch, col) => { if (full) blit(full, 18, y, 0, 16); else { cx.fillStyle = col; cx.fillText(ch, 10, y + 6); } cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = col; cx.fillText(`${Math.max(0, Math.ceil(cur))} / ${n}`, 32, y + 5); cx.font = "18px Cubic11, sans-serif"; };   // 11-29 endless: long heart rows ran off the screen
  if (G.P.maxHp > 14) compact(G.P.maxHp, G.P.hp, hF, hE, 18, "♥", "#ff4a6a");
  else if (hF && hE) for (let i = 0; i < G.P.maxHp; i++) blit(i < G.P.hp ? hF : hE, 18 + i * 18, 18, 0, 16);
  else for (let i = 0; i < G.P.maxHp; i++) { cx.fillStyle = i < G.P.hp ? "#ff4a6a" : "#442530"; cx.fillText("♥", 10 + i * 18, 24); }
  if (G.P.maxShield > 14) compact(G.P.maxShield, G.P.shield, sF, sE, 38, "⬡", "#7ad0ff");
  else if (sF && sE) for (let i = 0; i < G.P.maxShield; i++) blit(i < G.P.shield ? sF : sE, 18 + i * 18, 38, 0, 16);
  else for (let i = 0; i < G.P.maxShield; i++) { cx.fillStyle = i < G.P.shield ? "#7ad0ff" : "#223040"; cx.fillText("⬡", 10 + i * 18, 44); }
  cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = "#ffd25a"; cx.fillText(`💰 ${G.P.coins}`, 10, 66); cx.fillStyle = "#7ae8ff"; cx.fillText(`💎 ${Math.floor(G.R.crystals)}`, 80, 66);
  const w = weapon(); cx.fillStyle = w.color; cx.fillText(`🔫 ${w.name}${G.P.weapons.length > 1 ? `  (${G.P.wi + 1}/2)` : ""}`, 10, 86);
  // 11-29 endless: relics stack (same relic many times) -> show "icon×n" and wrap inside 300 px instead of one endless line
  cx.fillStyle = "#aaa"; cx.font = "12px Cubic11, sans-serif";
  let ry = 104; { const cnt = new Map(); for (const k of G.P.relics) cnt.set(k, (cnt.get(k) ?? 0) + 1); let x = 10;
    for (const [k, n] of cnt) { const t = DATA.relics[k].icon + (n > 1 ? "×" + n : ""), tw = cx.measureText(t).width; if (x > 10 && x + tw > 310) { x = 10; ry += 15; } cx.fillText(t, x, ry); x += tw + 7; } }
  let sy = (G.P.relics.length ? ry : 86) + 16; for (const [c, s] of hudStatus()) { cx.fillStyle = c; cx.fillText(s, 10, sy); sy += 16; }   // 11-30 狀態在底板裡
  if (G.P.grabId) { const v = G.enemies.find((q) => q.id === G.P.grabId); const g = Math.min(100, Math.round(v?.grip ?? 0)), bw = 240, bx = VW / 2 - bw / 2, by = VH - 78; cx.textAlign = "center"; cx.font = "16px Cubic11, sans-serif"; cx.fillStyle = "#9aff7a"; cx.fillText("🌿 被纏住了！連按翻滾、射擊或推搖桿掙扎", VW / 2, VH - 86);
    cx.fillStyle = "#0a0c10"; cx.fillRect(bx - 2, by - 2, bw + 4, 14); cx.fillStyle = "#2a3a20"; cx.fillRect(bx, by, bw, 10); cx.fillStyle = "#9aff7a"; cx.fillRect(bx, by, bw * g / 100, 10);   /* 11-30 掙扎值條 */ cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; }
  { const cw = NET.role === "guest" ? G.R.curseWave : G.room.curse && !G.room.cleared ? G.room.wave : 0; if (cw) { cx.textAlign = "center"; cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = "#d8a8ff"; cx.fillText(`☠ 詛咒房 第 ${cw} / 3 波`, VW / 2, 40); cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; } }
  if (G.PL.length > 1) { cx.font = "12px Cubic11, sans-serif"; let yy = sy; for (const q of G.PL) { if (q === G.ME) continue; cx.fillStyle = q.col; cx.fillText(`${q.name} ${q.down ? "☠ 倒下" : "♥".repeat(Math.max(0, q.hp)) + (q.shield > 0 ? " ⬡" + q.shield : "")}`, 10, yy); yy += 16; } }
  { const c = DATA.chars[G.P.char]; if (c?.skill) { cx.font = "13px Cubic11, sans-serif"; cx.fillStyle = c.color; const st = G.P.skillT > 0 ? `生效中 ${G.P.skillT.toFixed(1)}s` : G.P.skillCd > 0 ? `冷卻 ${G.P.skillCd.toFixed(1)}s` : "就緒！"; cx.fillText(`${c.icon} ${c.skill}${isTouch ? "" : " [R]"}：${st}${G.P.pet ? `　森靈 ${Math.max(0, Math.ceil(G.P.pet.hp))}/${G.P.pet.maxHp}` : ""}`, 10, VH - 12); cx.font = "12px Cubic11, sans-serif"; }
    const sb = $("bSkill"); if (sb) { sb.style.display = c?.skill ? "flex" : "none"; sb.classList.toggle("cd", G.P.skillCd > 0 && !(G.P.skillT > 0)); sb.textContent = G.P.skillCd > 0 && !(G.P.skillT > 0) ? Math.ceil(G.P.skillCd) + "" : c?.skill ? c.skill.slice(0, 2) : ""; } }
  if (G.P.rollCdT > 0) { cx.fillStyle = "#7ad0ff"; cx.fillRect(10, (G.P.relics.length ? ry : 86) + 16 * (hudStatus().length + Math.max(0, G.PL.length - 1)) + 4, 50 * (1 - G.P.rollCdT / (0.9 * G.P.rollCd)), 3); }
  // minimap
  const S = 12, ox = VW - 9 * S - 8, oy = 8;
  cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; pixPanel(ox - 5, oy - 5, 9 * S + 10, 9 * S + 10); cx.shadowOffsetX = 1; cx.shadowOffsetY = 1;
  for (const c of G.floorMap.values()) {
    if (!c.seen) continue;
    cx.fillStyle = c === G.room ? "#ffffff" : c.visited ? "#6a7a9a" : "#2e3448";
    cx.fillRect(ox + c.x * S + 1, oy + c.y * S + 1, S - 2, S - 2);
    const ic = { boss: "☠", treasure: "★", shop: "$" }[c.type];
    if (ic) { cx.font = "10px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = c.type === "boss" ? "#ff5a5a" : "#ffd25a"; cx.fillText(ic, ox + c.x * S + S / 2, oy + c.y * S + S - 3); }
  }
  { const th = threat(), sc = scale(), hpX = sc.hp * DF().hp * th.hp, fmt = (v) => v >= 10 ? Math.round(v) : v.toFixed(1); cx.textAlign = "right"; cx.font = "12px Cubic11, sans-serif";   // 12-01 主人：要看得到越往下越強
    cx.fillStyle = "#ff9a7a"; cx.fillText(`⚔ 怪物血量 ×${fmt(hpX)}${sc.dmg ? `、傷害 +${sc.dmg}` : ""}（越往下越強${th.n > 0 ? `，你的遺物再 +${Math.round((th.hp - 1) * 100)}%` : ""}）`, VW - 8, 9 * 12 + 46); }
  cx.textAlign = "right"; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#ccc"; cx.fillText(`[${DF().name}] ${G.R.endless ? "∞ " : ""}${G.R.floor === 4 ? "隱藏關" : `第 ${G.R.depth} 層`} ${DATA.floors[G.R.floor].name}${G.R.endless ? ` 第${G.R.loop + 1}輪` : ""}${G.R.mult > 1 ? `  結晶×${G.R.mult.toFixed(2)}` : ""}`, VW - 8, 9 * S + 26);
  // 11-30 幽幽之王：血條下列出吸收的天賦、被奪的武器
  { const gk = G.enemies.find((e) => e.ghost && !e.dead); if (gk && gk.absorbed?.length) { const by = (isTouch ? 56 : 24) + 34; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#d8c8ff"; cx.fillText("吸收的天賦：" + gk.absorbed.map(([k, n]) => DATA.relics[k].icon + (n > 1 ? "×" + n : "")).join(" "), VW / 2, by); cx.textAlign = "left"; } }
  // boss bar
  const boss = G.enemies.find((e) => e.boss);
  if (boss) { const by = isTouch ? 56 : 24, f = clamp(boss.hp / boss.maxHp, 0, 1); cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; cx.fillStyle = "#0a0c10"; cx.fillRect(VW / 2 - 202, by - 2, 404, 20); cx.fillStyle = "rgba(0,0,0,0.65)"; cx.fillRect(VW / 2 - 200, by, 400, 16); cx.fillStyle = boss.d.color; cx.fillRect(VW / 2 - 198, by + 2, 396 * f, 12); cx.strokeStyle = "rgba(255,255,255,0.5)"; cx.lineWidth = 1; for (const t of [0.66, 0.33]) { cx.beginPath(); cx.moveTo(VW / 2 - 198 + 396 * t, by + 1); cx.lineTo(VW / 2 - 198 + 396 * t, by + 15); cx.stroke(); } cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText(`${boss.name}　${Math.ceil(f * 100)}%`, VW / 2 + 1, by - 4 + 1); cx.fillStyle = "#fff"; cx.fillText(`${boss.name}　${Math.ceil(f * 100)}%`, VW / 2, by - 4); }
  if (G.bannerT > 0) { cx.globalAlpha = clamp(G.bannerT, 0, 1); cx.font = "22px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText(G.bannerTxt, VW / 2 + 2, 150 + 2); cx.fillStyle = "#fff"; cx.fillText(G.bannerTxt, VW / 2, 150); cx.globalAlpha = 1; }
  cx.shadowOffsetX = 1; cx.shadowOffsetY = 1
  if (locked() && G.room.type !== "boss") { cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ff8a8a"; cx.fillText(`門已鎖上：剩 ${G.enemies.length} 個敵人`, VW / 2, VH - 8); }
  cx.shadowColor = "transparent"; cx.shadowOffsetX = 0; cx.shadowOffsetY = 0
}

export { drawHud };
