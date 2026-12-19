import { CTRL, G, T, TAU, VH, VW, animF, blit, cx, dist, icDraw, icSpr, spr, tinted, wSpr } from './00_setup.js';
import { moonGlow } from './00a_moon.js';
import { scale } from './04_run.js';
import { drawArmItem, drawArmOn } from './04a_armor.js';
import { anomDrawProj } from './04x_anomaly.js';
import { rerollCost } from './05_rooms.js';
import { artifactFX } from './14e_artifact_fx.js';
import { jumpH, meleeArc, meleeR, weapon } from './06b_weapons.js';
import { lowHpP } from './06c_damage.js';
import { beamLength } from './07_enemies.js';
import { simOn, validPickup } from './08_player.js';
import { npcLines } from './09_story.js';
import { SKINS } from './10_skins.js';
import { NET } from './12_net.js';
import { drawLoreItem, fireflies } from './14a_draw_world.js';
function glowAt(x, y, r, col, a) { if (G.bloomK) moonGlow(x, y, r, col, a * 1.8); }
function drawNpc(it) {
  const x = Math.round(it.x), y = Math.round(it.y), t = performance.now() / 1000;
  { // 11-29 pixel art (story/*.png): people 24x24 drawn x2, feet at +18; the lamp and the camp fire light the cellar around them
    const gi = +String(it.id).slice(1) || 0, sp = it.id === "xh" ? spr("story/xiaohe") : it.id === "cat" ? spr("story/cat") : it.id === "rw" ? spr("story/rowen") : it.id === "ke" ? spr("story/ke") : spr("story/villager_" + gi);
    if (sp) {
      const flick = 0.85 + 0.15 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 7.1);
      if (it.id === "xh") { const ls = spr("story/lamp"); glowAt(x - 26, y - 6, 70, "200,255,140", 0.22 * flick); if (ls) blit(ls, x - 26, y - 4, animF(4, 1), 24); }
      else if (it.id === "rw") {   // 12-06 羅雯：攤在桌上的巨大設計圖（藍底白線），桌邊一盞小燈
        glowAt(x - 50, y + 2, 80, "180,220,255", 0.16 * flick); cx.fillStyle = "#3a2618"; cx.fillRect(x - 86, y + 4, 60, 22); cx.fillStyle = "#24160e"; cx.fillRect(x - 82, y + 26, 6, 10); cx.fillRect(x - 36, y + 26, 6, 10);
        cx.fillStyle = "#2a5aa0"; cx.fillRect(x - 84, y - 8, 56, 16); cx.fillStyle = "#cfe4ff"; for (let i = 0; i < 6; i++) cx.fillRect(x - 80 + i * 9, y - 5 + (i % 2) * 4, 6, 1); cx.fillRect(x - 70, y - 6, 1, 12); cx.fillRect(x - 46, y - 6, 1, 12);
        cx.beginPath(); cx.strokeStyle = "#cfe4ff"; cx.lineWidth = 1; cx.arc(x - 56, y, 4, 0, TAU); cx.stroke();
      }
      else if (it.id === "ke") { const fs = spr("story/campfire"); glowAt(x - 44, y + 4, 100, "255,150,60", 0.24 * flick); cx.fillStyle = "#3a2a20"; cx.fillRect(x - 64, y - 12, 40, 38); cx.fillStyle = "#5a4030"; cx.fillRect(x - 66, y - 16, 44, 6); if (fs) blit(fs, x - 44, y + 8, animF(8, 3), 36); }   // 12-06 小克：坐在熔爐邊
      else if (it.id !== "cat") { const fs = spr("story/campfire"), bs = spr("story/bench"); glowAt(x - 44, y + 4, 90, "255,170,80", 0.2 * flick); if (bs) blit(bs, x - 44, y + 34, 0, 48); if (fs) blit(fs, x - 44, y + 6, animF(8, gi), 40); }
      cx.fillStyle = "rgba(0,0,0,0.32)"; cx.beginPath(); cx.ellipse(x, y + (it.id === "cat" ? 9 : 18), it.id === "cat" ? 13 : 12, 4, 0, 0, TAU); cx.fill();
      blit(sp, x, y, animF(it.id === "cat" ? 3 : 2, x * 0.01), it.id === "cat" ? 34 : 48, it.id[0] === "g");
      if (it.id === "xh") fireflies(x - 26, y - 10, 4, 24);
      if (dist(G.P, it) < 140) { const L = npcLines(it.id); cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = it.id === "xh" ? "#c8f0a0" : "#e8e0c8"; cx.fillText(L?.who ?? "", x, y - 30); }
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
    if (G.bloomK) moonGlow(lx, ly, 46, "210,255,140", .5 * g);
    cx.fillStyle = "#4a3a2a"; cx.fillRect(lx - 1, ly - 14, 2, 4); cx.fillRect(lx - 6, ly + 8, 12, 3); cx.fillStyle = `rgba(220,255,150,${g})`; cx.fillRect(lx - 5, ly - 10, 10, 18);
    cx.strokeStyle = "#4a3a2a"; cx.lineWidth = 1; cx.strokeRect(lx - 5.5, ly - 10.5, 11, 19); fireflies(lx, ly - 4, 3, 22);
  }
  if (dist(G.P, it) < 140) { const L = npcLines(it.id); cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = xh ? "#c8f0a0" : "#e8e0c8"; cx.fillText(L?.who ?? "", x, y - 26); }
}
function drawStoryFx() {
  const L = G.room?.lore; if (L && L.where === "crate" && L.tgt && !L.placed && G.room.grid[L.tgt[1]]?.[L.tgt[0]] === 2) fireflies(L.tgt[0] * T + 20, L.tgt[1] * T + 14, 4, 18);
  // 12-05 主人：NPC 對話改成劇情遊戲那種畫面下方的對話框（14c drawNpcDialog），這裡只剩螢火蟲
}
// 12-06 稀有度只是顯示用（照原本的價格分級，不改任何數值）：普通 灰白、稀有 藍、史詩 紫、傳說（神器）紅金；遺物金色，只能拿一次的稀有遺物藍色
const RARE_RELICS = ["siphon", "thrift"];
function itemRarity(it) {
  if (it.kind === "weapon") { const w = DATA.weapons[it.id]; if (!w) return null; if (w.artifact) return { tag: "神器・傳說", col: "#ff5a4a" }; const p = w.price ?? 0; return p >= 28 ? { tag: "武器・史詩", col: "#c48aff" } : p >= 22 ? { tag: "武器・稀有", col: "#5ab0ff" } : { tag: "武器・普通", col: "#d8dce8" }; }
  if (it.kind === "relic") return RARE_RELICS.includes(it.id) ? { tag: "遺物・稀有", col: "#5ab0ff" } : { tag: "遺物", col: "#ffd25a" };
  return null;
}
// 金幣散落時逐格共用圖示規格，避免每件物品都重建八個陣列。
const ITEM_SPRITES = {
  coin: { key: "items/coin", width: 20 }, crystal: { key: "items/crystal", width: 22 },
  heartsmall: { key: "items/heart_small", width: 22 }, heart: { key: "items/heart_big", width: 32 },
  chest: { key: "items/chest_closed", width: 46 }, portal: { key: "items/portal", width: 0 },
  weapon: { key: "weapons/", width: 0 }, relic: { key: "relics/", width: 32 },
};
function drawItem(it) {
  if (!validPickup(it)) { if (it) it.gone = true; return; }   // 11-30 資料壞掉的東西直接移除，不讓畫面出錯
  if (it.kind === "lore") { drawLoreItem(it); return; }
  if (it.kind === "armor") { drawArmItem(it); return; }   // 12-13 盔甲
  if (it.kind === "npc") { drawNpc(it); return; }  if (it.kind === "bombitem" || it.kind === "magnetitem") { const bob = Math.sin(performance.now() / 200) * 2; cx.fillStyle = it.kind === "bombitem" ? "rgba(255,120,60,0.25)" : "rgba(120,200,255,0.25)"; cx.beginPath(); cx.arc(it.x, it.y, 15, 0, TAU); cx.fill(); cx.font = "20px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(it.kind === "bombitem" ? "💣" : "🧲", it.x, it.y + 7 + bob); return; }
  if (it.kind === "fuse") { const blink = CTRL.dimFlash ? 1 : Math.floor(it.t * 8) % 2; cx.fillStyle = `rgba(255,60,40,${0.12 + 0.12 * blink})`; cx.strokeStyle = "rgba(255,80,60,0.9)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.stroke(); cx.font = "24px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText("💣", it.x, it.y + 8); cx.font = "13px Cubic11, sans-serif"; cx.fillStyle = "#fff"; cx.fillText(Math.max(0, it.t).toFixed(1), it.x, it.y - 18); return; }
  if (it.kind === "reroll") { const RC = rerollCost(), ok = G.P.coins >= RC.coins && G.R.crystals >= RC.crystals, t = performance.now() / 600; cx.fillStyle = "rgba(122,232,255,0.15)"; cx.strokeStyle = ok ? "#7ae8ff" : "#888"; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r, t, t + TAU * 0.8); cx.stroke(); cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.font = "18px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText("🔄", it.x, it.y + 6); cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = ok ? "#7ae8ff" : "#ff6a6a"; cx.fillText(`💰${RC.coins} 💎${RC.crystals}`, it.x, it.y + 36); return; }
  if (it.kind === "safe") { cx.fillStyle = "rgba(90,255,140,0.22)"; cx.strokeStyle = "rgba(120,255,160,0.95)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.stroke(); cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#c8ffd8"; cx.fillText("安全", it.x, it.y + 4); return; }
  if (it.kind === "nuke") { cx.fillStyle = `rgba(255,40,30,${CTRL.dimFlash ? 0.12 : 0.08 + 0.18 * (1 - Math.max(0, it.t) / 2.2) + 0.06 * Math.sin(performance.now() / 70)})`; cx.fillRect(0, 0, VW, VH); cx.font = "26px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(`☢ ${Math.max(0, it.t).toFixed(1)}`, VW / 2, 60); return; }
  const bob = Math.sin(performance.now() / 300 + it.x) * 3;
  if (it.kind === "mp" || it.kind === "mppot") {   // 12-01 藍量模式：藍色 MP 球／藥水瓶
    const s = it.kind === "mppot" ? 1.3 : it.r / 9, y = it.y + bob; cx.fillStyle = "rgba(90,150,255,0.25)"; cx.beginPath(); cx.arc(it.x, y, 12 * s, 0, TAU); cx.fill();
    if (it.kind === "mppot") { cx.fillStyle = "#d8e4ff"; cx.fillRect(it.x - 3, y - 14, 6, 5); cx.fillStyle = "#3a6ad8"; cx.beginPath(); cx.arc(it.x, y, 9, 0, TAU); cx.fill(); cx.fillStyle = "#9ac8ff"; cx.fillRect(it.x - 4, y - 4, 3, 3); }
    else if (it.crystal) { const h = 16 + Math.sin(performance.now() / 200) * 1.5; cx.fillStyle = "#3a7aff"; cx.beginPath(); cx.moveTo(it.x, y - h); cx.lineTo(it.x + 9, y); cx.lineTo(it.x, y + h * 0.6); cx.lineTo(it.x - 9, y); cx.closePath(); cx.fill(); cx.fillStyle = "#bfe0ff"; cx.beginPath(); cx.moveTo(it.x, y - h); cx.lineTo(it.x + 4, y - 2); cx.lineTo(it.x, y + 2); cx.closePath(); cx.fill(); }   // 12-03 房間藍晶
    else { cx.fillStyle = "#4a8aff"; cx.beginPath(); cx.arc(it.x, y, 6 * s, 0, TAU); cx.fill(); cx.fillStyle = "#cfe4ff"; cx.fillRect(it.x - 2 * s, y - 3 * s, 2 * s, 2 * s); }
    if (it.price) { cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = G.P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText(`💰${it.price}  +${DATA.mana.potion.amount}MP`, it.x, it.y + 32); }
    return; }
  if (it.kind === "spring") { const t = performance.now() / 500; cx.fillStyle = it.used ? "rgba(80,90,110,0.5)" : "rgba(70,130,255,0.35)"; cx.beginPath(); cx.ellipse(it.x, it.y, it.r + 6, (it.r + 6) * 0.6, 0, 0, TAU); cx.fill();
    if (!it.used) { for (let i = 0; i < 3; i++) { cx.strokeStyle = `rgba(150,200,255,${0.6 - i * 0.18})`; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(it.x, it.y, (it.r - 4) * ((t + i / 3) % 1), (it.r - 4) * 0.6 * ((t + i / 3) % 1), 0, 0, TAU); cx.stroke(); } }
    cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = it.used ? "#889" : "#9ac8ff"; cx.fillText(it.used ? "乾掉的魔力泉" : "💧 魔力泉（走進去補滿 MP）", it.x, it.y - it.r - 6); return; }
  if (it.kind === "altar") {   // 12-02 貪婪祭壇：暗紅石台＋骷髏，站上去會跑一圈進度
    const t = performance.now() / 400, R = it.r; cx.fillStyle = it.used ? "rgba(70,40,50,0.55)" : `rgba(150,20,40,${0.3 + 0.08 * Math.sin(t)})`; cx.beginPath(); cx.ellipse(it.x, it.y, R + 10, (R + 10) * 0.6, 0, 0, TAU); cx.fill();
    cx.fillStyle = it.used ? "#3a2a30" : "#5a1a24"; cx.fillRect(it.x - 16, it.y - 14, 32, 22); cx.fillStyle = it.used ? "#4a3a40" : "#8a2a36"; cx.fillRect(it.x - 20, it.y - 18, 40, 6);
    cx.font = "18px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(it.used ? "💀" : "☠", it.x, it.y + 2);
    if (!it.used && it.hold > 0) { cx.strokeStyle = "#ff4a5a"; cx.lineWidth = 4; cx.beginPath(); cx.arc(it.x, it.y - 4, R + 4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, it.hold / DATA.altar.hold)); cx.stroke(); }
    cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = it.used ? "#a88" : "#ff8a9a"; cx.fillText(it.used ? "祭壇已接受詛咒" : "☠ 貪婪祭壇", it.x, it.y - R - 14);
    if (!it.used) { cx.fillStyle = "#ffd0d6"; cx.fillText("站上去 1.5 秒：這層怪物更強、Boss 結晶 ×2", it.x, it.y + R + 22); }
    return; }
  if (it.kind === "trialgo") {   // 12-05 試煉法陣：紅色旋轉法陣，站上去跑一圈進度
    const t = performance.now() / 700, R = it.r; cx.fillStyle = `rgba(220,40,30,${0.22 + 0.08 * Math.sin(t * 3)})`; cx.beginPath(); cx.ellipse(it.x, it.y, R + 8, (R + 8) * 0.6, 0, 0, TAU); cx.fill();
    cx.strokeStyle = "rgba(255,110,70,0.9)"; cx.lineWidth = 2; for (let i = 0; i < 2; i++) { cx.beginPath(); cx.ellipse(it.x, it.y, R - i * 9, (R - i * 9) * 0.6, 0, t * (i ? -1 : 1), t * (i ? -1 : 1) + TAU * 0.75); cx.stroke(); }
    cx.font = "20px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText("⚔", it.x, it.y + 7);
    if (it.hold > 0) { cx.strokeStyle = "#ffd25a"; cx.lineWidth = 4; cx.beginPath(); cx.arc(it.x, it.y, R + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, it.hold / DATA.trial.hold)); cx.stroke(); }
    cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#ff9a7a"; cx.fillText("⚔ 接受試煉", it.x, it.y - R - 12);
    cx.fillStyle = "#ffd8cc"; cx.fillText("站上去：更難的一波（必出菁英）→ 選祝福", it.x, it.y + R + 22);
    return; }
  if (it.kind === "bless") {   // 12-05 試煉祝福：金色光柱＋圖示＋名字
    const B = DATA.trial.bless[it.id]; if (!B) { it.gone = true; return; } const t = performance.now() / 300, y = it.y + Math.sin(t + it.x) * 3;
    if (G.bloomK) moonGlow(it.x, y, 30, "255,210,98", .7);
    cx.font = "24px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(B.icon, it.x, y + 8);
    cx.font = "13px Cubic11, sans-serif"; cx.fillStyle = "#ffe14a"; cx.fillText(B.name, it.x, it.y + 40);
    cx.font = "11px Cubic11, sans-serif"; cx.fillStyle = "#fff4cc"; cx.fillText(B.desc.length > 14 ? B.desc.slice(0, 14) + "…" : B.desc, it.x, it.y + 55);
    return; }
  const isp = ITEM_SPRITES[it.kind];
  const is = isp && spr(it.kind === "weapon" || it.kind === "relic" ? isp.key + it.id : isp.key);
  if (is) {
    const dy = it.kind === "coin" || it.kind === "portal" ? 0 : bob;
    const RA = itemRarity(it);   // 12-06 日本創作者回饋：物品種類和稀有度一眼看不出 → 地上加稀有度顏色光圈＋上方小標籤
    if (RA) { const t = performance.now() / 500; cx.fillStyle = RA.col + "2e"; cx.beginPath(); cx.ellipse(it.x, it.y + 14, 22, 9, 0, 0, TAU); cx.fill(); cx.strokeStyle = RA.col; cx.lineWidth = 2; cx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3); cx.beginPath(); cx.ellipse(it.x, it.y + 14, 22, 9, 0, t, t + TAU * 0.8); cx.stroke(); cx.globalAlpha = 1;
      cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; const w = cx.measureText(RA.tag).width + 8, ty = it.y - 30 + dy; cx.fillStyle = "rgba(8,8,16,0.78)"; cx.fillRect(Math.round(it.x - w / 2), ty - 10, Math.round(w), 14); cx.fillStyle = RA.col; cx.fillRect(Math.round(it.x - w / 2), ty + 3, Math.round(w), 1); cx.fillText(RA.tag, it.x, ty + 1); }
    if (it.kind === "relic") { cx.fillStyle = "rgba(255,210,90,0.18)"; cx.beginPath(); cx.arc(it.x, it.y, 18, 0, TAU); cx.fill(); }
    if (it.kind === "weapon") { cx.shadowColor = DATA.weapons[it.id].color; cx.shadowBlur = G.bloomK ? G.bloomK * 12 : 0; }
    blit(is, it.x, it.y + dy, animF(8, it.x), it.kind === "portal" ? it.r * 2.4 : isp.width || is.w * 2);
    cx.shadowBlur = 0;
    if (it.price) { cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = G.P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText("💰" + it.price, it.x, it.y + 34); }
    return;
  }
  if (it.kind === "coin") { cx.fillStyle = "#ffd25a"; cx.beginPath(); cx.arc(it.x, it.y, 6, 0, TAU); cx.fill(); cx.fillStyle = "#b8901a"; cx.fillRect(it.x - 1, it.y - 3, 2, 6); return; }
  if (it.kind === "crystal") { cx.fillStyle = "#7ae8ff"; cx.beginPath(); cx.moveTo(it.x, it.y - 10 + bob); cx.lineTo(it.x + 7, it.y + bob); cx.lineTo(it.x, it.y + 10 + bob); cx.lineTo(it.x - 7, it.y + bob); cx.fill(); return; }
  if (it.kind === "heartsmall" || it.kind === "heart") { cx.font = (it.kind === "heart" ? 26 : 18) + "px sans-serif"; cx.textAlign = "center"; cx.fillText("❤", it.x, it.y + 7 + bob); }
  if (it.kind === "ebomb") {   // 11-30 怪物的延遲炸彈：地上紅圈慢慢填滿＋炸彈從怪物身上拋過來
    const t0 = it.t0 || 1.2, f = Math.max(0, Math.min(1, 1 - it.t / t0)), fl = CTRL.dimFlash || Math.floor(performance.now() / (it.t < 0.4 ? 50 : 110)) % 2;
    cx.fillStyle = `rgba(255,${fl ? 70 : 110},40,${0.1 + 0.18 * f})`; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill();
    cx.fillStyle = `rgba(255,90,40,${0.22 + 0.2 * f})`; cx.beginPath(); cx.arc(it.x, it.y, it.r * f, 0, TAU); cx.fill();
    cx.strokeStyle = "rgba(255,120,60,0.95)"; cx.lineWidth = 2; cx.setLineDash([6, 4]); cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.stroke(); cx.setLineDash([]);
    const fly = Math.min(1, (t0 - it.t) / 0.45);
    if (it.sx !== undefined) { const bx = it.sx + (it.x - it.sx) * fly, by = it.sy + (it.y - it.sy) * fly - Math.sin(Math.PI * fly) * 70; cx.fillStyle = "#1a1a1a"; cx.beginPath(); cx.arc(bx, by, 7, 0, TAU); cx.fill(); cx.fillStyle = fl ? "#ffd25a" : "#ff5a2a"; cx.fillRect(bx + 3, by - 9, 3, 3); }
    return; }
  if (it.kind === "warn") { cx.strokeStyle = `rgba(255,80,80,${1 - it.t})`; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r * (1 - it.t * 0.5), 0, TAU); cx.stroke(); cx.fillStyle = "rgba(255,60,60,0.15)"; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); return; }
  if (it.kind === "weapon") { const w = DATA.weapons[it.id]; cx.save(); cx.translate(it.x, it.y + bob); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 12 : 0; cx.fillRect(-14, -4, 28, 8); cx.fillRect(-14, 0, 7, 10); cx.restore(); }
  if (it.kind === "relic") { const d = DATA.relics[it.id]; cx.fillStyle = "rgba(255,210,90,0.18)"; cx.beginPath(); cx.arc(it.x, it.y, 18, 0, TAU); cx.fill(); if (icSpr(d.icon)) icDraw(d.icon, it.x - 12, it.y - 12 + bob, 24); else { cx.font = "22px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffd25a"; cx.fillText(d.icon, it.x, it.y + 8 + bob); } }   // 12-01 像素圖示
  if (it.kind === "chest") { cx.fillStyle = "#b8801a"; cx.fillRect(it.x - 20, it.y - 14 + bob, 40, 28); cx.fillStyle = "#ffd25a"; cx.fillRect(it.x - 20, it.y - 4 + bob, 40, 5); cx.fillRect(it.x - 4, it.y - 4 + bob, 8, 10); }
  if (it.kind === "portal") { const t = performance.now() / 400; for (let i = 0; i < 3; i++) { cx.strokeStyle = `hsla(${200 + i * 40},90%,65%,0.8)`; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(it.x, it.y, it.r - i * 7 + Math.sin(t + i) * 3, (it.r - i * 7) * 0.6, t * 0.3, 0, TAU); cx.stroke(); } }
  if (it.price) { cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = G.P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText("💰" + it.price, it.x, it.y + 34); }
}
// 暫停、單人地圖與結算仍會重繪，這些畫面不一定更新粒子的壽命。
function canEmitAmbient() {
  if (G.parts.length >= (G.particleCap ?? 420)) return false;
  if (NET.role === "guest") return G.state !== "over";
  return simOn() && (!G.mapBig || !!NET.role);
}
function drawEnemy(e) {
  if (e.projG && !(e.spawn > 0)) { anomDrawProj(e); return; }   // 12-15 失序世界的王「不存在之物」：程式畫的四維立方體投影
  if (e.spawn > 0) { cx.strokeStyle = "rgba(255,90,140,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r * Math.max(.15,1.6 - e.spawn), 0, TAU); cx.stroke(); return; }
  const blink = (e.st === "wind" || e.st === "fuse" || e.st === "aim") && (CTRL.dimFlash || Math.floor(performance.now() / 80) % 2);
  const es = e.boss ? spr(`bosses/boss${G.R.floor}_${e.st === "move" || e.st === "idle" ? "idle" : "attack"}`) || spr(`bosses/boss${G.R.floor}_idle`) : spr("enemies/" + e.type);
  if (es) {
    const pop = e.pop > 0 ? 1 + e.pop : 1; if (e.pop > 0) e.pop = Math.max(0, e.pop - 0.05);   /* 12-03 被打到縮放彈跳 */
    const dw = e.r * (e.boss ? 3.12 : 2.7) * Math.max(1, es.w / es.h) * pop;
    if (e.elite) { cx.shadowColor = "#ffd25a"; cx.shadowBlur = G.bloomK ? G.bloomK * 16 : 0; }
    if (e.d.ghost) cx.globalAlpha = 0.85;
    if (e.st === "grab") cx.globalAlpha = 0.55;   // 11-30 纏住玩家時半透明，看得到底下的玩家
    blit(es, e.x, e.y, animF(e.boss ? 5 : 7, e.t * 3), dw, G.P.x < e.x, e.flash > 0 && !CTRL.dimFlash ? tinted(es, "#ffffff") : blink ? tinted(es, "#ff5a5a") : null, 0.58);
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  } else {
  cx.save(); cx.translate(e.x, e.y);
  if (e.elite) { cx.shadowColor = "#ffd25a"; cx.shadowBlur = G.bloomK ? G.bloomK * 16 : 0; }
  let col = e.flash > 0 && !CTRL.dimFlash ? "#ffffff" : e.d.color;
  if (blink) col = "#ff5a5a";
  cx.fillStyle = col;
  if (e.d.ghost) cx.globalAlpha = 0.75;
  const s = e.r, t = performance.now() / 200;
  if (e.boss) { cx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + e.ang * 0.3, rr = s * (i % 2 ? 0.85 : 1.08); cx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } cx.fill(); cx.fillStyle = "#111"; cx.beginPath(); cx.arc(-10, -6, 5, 0, TAU); cx.arc(10, -6, 5, 0, TAU); cx.fill(); cx.fillStyle = "#ff3a3a"; cx.beginPath(); cx.arc(-10, -6, 2.5, 0, TAU); cx.arc(10, -6, 2.5, 0, TAU); cx.fill(); }
  else if (e.d.ai === "turret") { cx.fillRect(-s, -s, s * 2, s * 2); cx.fillStyle = "#33335a"; cx.beginPath(); cx.arc(0, 0, s * 0.5, 0, TAU); cx.fill(); }
  else if (e.d.ai === "charge") { cx.beginPath(); cx.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); cx.fill(); cx.fillStyle = "#eee"; cx.beginPath(); cx.moveTo(-s * 0.6, -s * 0.6); cx.lineTo(-s * 0.9, -s * 1.3); cx.lineTo(-s * 0.3, -s * 0.8); cx.moveTo(s * 0.6, -s * 0.6); cx.lineTo(s * 0.9, -s * 1.3); cx.lineTo(s * 0.3, -s * 0.8); cx.fill(); }
  else if (e.d.ai === "vine") {   // 11-30 纏藤怪：一團綠色藤蔓，觸手擺動；掉在地上時壓扁
    const flat = e.st === "fallen" ? 0.6 : 1; cx.strokeStyle = col; cx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.sin(t + i) * 0.3; cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(Math.cos(a + 0.5) * s, Math.sin(a + 0.5) * s * flat, Math.cos(a) * s * 1.6, Math.sin(a) * s * 1.6 * flat); cx.stroke(); }
    cx.beginPath(); cx.ellipse(0, 0, s * 0.8, s * 0.8 * flat, 0, 0, TAU); cx.fill(); cx.fillStyle = "#a8e87a"; cx.fillRect(-s * 0.4, -s * 0.5 * flat, 3, 3); cx.fillRect(s * 0.2, -s * 0.3 * flat, 3, 3); }
  else if (e.d.ai === "chase") { cx.beginPath(); cx.ellipse(0, 2, s, s * (0.8 + Math.sin(t * 2) * 0.08), 0, 0, TAU); cx.fill(); }
  else { cx.beginPath(); cx.arc(0, 0, s, 0, TAU); cx.fill(); }
  if (!e.boss && e.d.ai !== "turret") { cx.fillStyle = "#111"; const fx = Math.cos(Math.atan2(G.P.y - e.y, G.P.x - e.x)) * 3; cx.fillRect(-5 + fx, -4, 3, 4); cx.fillRect(3 + fx, -4, 3, 4); }
  cx.restore(); cx.shadowBlur = 0;
  }
  if (e.frozenT > 0) { cx.fillStyle = "rgba(170,230,255,0.55)"; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.fill(); cx.strokeStyle = "#e8faff"; cx.lineWidth = 2; cx.stroke(); }
  else if (e.slowT > 0) { cx.strokeStyle = "rgba(154,223,255,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.stroke(); }
  if (e.burn > 0 && canEmitAmbient() && Math.random() < 0.4) G.parts.push({ x: e.x + (Math.random() - 0.5) * e.r, y: e.y - e.r * 0.5, vx: 0, vy: -50, life: 0.3, c: "#ff8a2a", s: 3 });
  if (!e.boss && e.hp < e.maxHp) { cx.fillStyle = "#000"; cx.fillRect(e.x - 16, e.y - e.r - 10, 32, 4); cx.fillStyle = e.elite ? "#ffd25a" : "#ff5a5a"; cx.fillRect(e.x - 16, e.y - e.r - 10, 32 * e.hp / e.maxHp, 4); }
  if (e.elite) { cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffd25a"; cx.fillText(e.elite.map((k) => DATA.elites[k].name).join("·"), e.x, e.y - e.r - 14); }
  if (e.shield > 0) { cx.strokeStyle = "rgba(122,208,255,0.9)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(e.x, e.y, e.r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, e.shield / (e.maxShield || e.shield))); cx.stroke(); }
  if (e.bz) { cx.strokeStyle = `rgba(255,60,60,${0.5 + 0.4 * Math.sin(performance.now() / 90)})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 2, 0, TAU); cx.stroke(); }
  if (e.hasteT > 0) { cx.fillStyle = "#ffb84a"; cx.font = "10px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText("»", e.x + e.r + 4, e.y); }
  if (e.curse) { cx.fillStyle = "rgba(160,60,200,0.5)"; cx.beginPath(); cx.arc(e.x, e.y + e.r * 0.6, e.r * 0.8, 0, TAU); cx.fill(); }
  // 12-17 新精英詞綴的提示（用 e.elite 判斷，連線的房客也畫得出來）：守護＝範圍圈、磁暴＝會呼吸的藍圈、分身出來的＝半透明紫邊
  if (e.elite?.includes("guard")) { cx.strokeStyle = "rgba(255,226,120,0.35)"; cx.lineWidth = 2; cx.setLineDash([6, 6]); cx.beginPath(); cx.arc(e.x, e.y, DATA.amp2.elite.guard.r, 0, TAU); cx.stroke(); cx.setLineDash([]); }
  if (e.elite?.includes("storm")) { const k = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 160); cx.strokeStyle = `rgba(122,184,255,${0.25 + 0.35 * k})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 8 + 6 * k, 0, TAU); cx.stroke(); }
  if (e.twinOf) { cx.strokeStyle = "rgba(216,168,255,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.stroke(); }
  const supIc = { heal: "✚", horn: "♪", alarm: "◉" }[DATA.enemies[e.type]?.support];
  if (supIc && !e.boss) {
    const sx = Math.round(e.x + e.r + 3), sy = Math.round(e.y - e.r + 3);
    cx.fillStyle = "#091525"; cx.fillRect(sx-6,sy-5,12,10); cx.fillRect(sx-5,sy-6,10,12);
    cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center";
    cx.fillStyle = DATA.enemies[e.type].color; cx.fillText(supIc, sx, sy+4, 11);
  }
  if (e.boss && G.R.floor === 4 && G.R.stolen) { const ws = spr("weapons/" + G.R.stolen.id), y = e.y - e.r - 34 + Math.sin(performance.now() / 300) * 3; cx.save(); cx.shadowColor = "#d8c8ff"; cx.shadowBlur = G.bloomK ? G.bloomK * 12 : 0; if (ws) cx.drawImage(ws.img, 0, 0, ws.w, ws.h, e.x - ws.w, y - ws.h, ws.w * 2, ws.h * 2); else { cx.fillStyle = DATA.weapons[G.R.stolen.id]?.color ?? "#fff"; cx.fillRect(e.x - 12, y - 4, 24, 8); } cx.restore(); }   // 11-30 被奪走的武器飄在王頭上
  if (e.boss && (e.inv ?? 0) > 0) { cx.strokeStyle = "rgba(255,255,255,0.8)"; cx.lineWidth = 4; cx.beginPath(); cx.arc(e.x, e.y, e.r + 10, 0, TAU); cx.stroke(); }
}
// 這些預警在友方特效、粒子和傷害數字上方繪製，避免被高亮爆發蓋掉。
function drawEnemyWarning(e) {
  if (e.dead || e.spawn > 0 || e.projG) return;
  if (e.st === "wind" && !e.boss) { cx.strokeStyle = "rgba(255,80,80,0.5)"; cx.lineWidth = e.r; cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(e.x + Math.cos(e.aimA) * 200, e.y + Math.sin(e.aimA) * 200); cx.stroke(); }
  if (e.boss && e.st === "charge" && e.stT > 1.1) { cx.strokeStyle = "rgba(255,80,80,0.4)"; cx.lineWidth = e.r * 1.5; cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(e.x + Math.cos(e.aimA) * 600, e.y + Math.sin(e.aimA) * 600); cx.stroke(); }
  if((!e.boss&&e.st==="wind")||(e.boss&&e.st==="charge"&&e.stT>1.1))G.focusFX?.charge(e);
  if (e.boss && e.st === "beam" && e.k === 1) {
    const len = e.beamLen ?? beamLength(e);
    const alpha = CTRL.dimFlash || CTRL.contrast ? 1 : 0.78 + 0.18 * Math.sin(performance.now() / 95);
    cx.strokeStyle = CTRL.contrast ? "#fff368" : `rgba(255,122,215,${alpha})`;
    cx.lineWidth = CTRL.contrast ? 4 : 3;
    cx.lineCap = "butt"; cx.beginPath(); cx.moveTo(e.x, e.y);
    cx.lineTo(e.x + Math.cos(e.aimA) * len, e.y + Math.sin(e.aimA) * len);
    const color = cx.strokeStyle, width = cx.lineWidth;
    cx.strokeStyle = "rgba(25,7,26,0.74)"; cx.lineWidth = width + 2; cx.stroke();
    cx.strokeStyle = color; cx.lineWidth = width; cx.setLineDash([10, 6]); cx.stroke(); cx.setLineDash([]);
  }
}
// 11-29 光劍 swing: blade sweeps across the arc over 160 ms (alternating direction) and leaves a crescent trail
function swingPose(w) {
  if (!w.melee || !G.P.swingAt) return { off: 0, t: 1 };
  if (G.P.relics?.includes("orbit")) {   /* 12-07 環星儀：刀繞著身體轉一整圈（跟 tickSpins 同一個時間長度） */
    const ts = (performance.now() - G.P.swingAt) / (DATA.orbit.spin * 1000), ds = (G.P.swingN & 1) ? 1 : -1;
    return ts >= 1 || ts < 0 ? { off: 0, t: 1, dir: ds } : { off: ds * TAU * ts, t: ts, dir: ds, spin: true };
  }
  const t = (performance.now() - G.P.swingAt) / 160, dir = (G.P.swingN & 1) ? 1 : -1;
  if (t >= 1 || t < 0) return { off: 0, t: 1, dir };
  const e = 1 - (1 - t) * (1 - t) * (1 - t);   // ease-out
  return { off: dir * (-w.arc / 2 + w.arc * e) * 0.9, t, dir };
}
function drawSwingTrail(w, sw) {
  if (w === DATA.weapons.broom) { artifactFX.broom(G.P, sw, meleeR(w), meleeArc(w)); return; }
  if (sw.t >= 1) return;
  const R2 = meleeR(w), A = meleeArc(w), a1 = G.P.aim + sw.off, a0 = sw.spin ? a1 - sw.dir * Math.min(2.2, TAU * sw.t) : G.P.aim - sw.dir * A / 2 * 0.9;   /* 環星儀：拖在刀後面的一段弧 */
  cx.save(); cx.globalAlpha = sw.spin ? 0.5 * (1 - sw.t * sw.t) : 0.55 * (1 - sw.t); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 14 : 0;
  cx.beginPath(); cx.arc(G.P.x, G.P.y, R2, Math.min(a0, a1), Math.max(a0, a1)); cx.arc(G.P.x, G.P.y, R2 * 0.55, Math.max(a0, a1), Math.min(a0, a1), true); cx.closePath(); cx.fill();
  cx.globalAlpha = 0.9 * (1 - sw.t); cx.strokeStyle = "#ffffff"; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y, R2 * 0.95, Math.min(a0, a1), Math.max(a0, a1)); cx.stroke();
  cx.restore();
}
function drawPlayer() {   /* 12-04 反重力推進器：跳起來時身體往上、地上留影子 */
  const jh = jumpH(G.P); if (jh > 0) { cx.fillStyle = "rgba(0,0,0,0.35)"; cx.beginPath(); cx.ellipse(G.P.x, G.P.y + 12, 13 * (1 - jh / 260), 5 * (1 - jh / 260), 0, 0, TAU); cx.fill(); cx.save(); cx.translate(0, -jh); artifactFX.wings(G.P); }
  cx.save();if(!G.rig?.draw(G.P))drawPlayerBody();cx.restore();drawPlayerStatus(); if (jh > 0) cx.restore();
}
// 11-30 玩家身上的狀態：冰凍＝冰塊、灼燒＝火焰、被纏住＝藤蔓纏繞
function drawPlayerStatus() {
  const P = G.P; if (P.down) return; const t = performance.now() / 1000;
  if (P.medOn) {   // 12-05 藍量模式冥想：腳下藍色光圈慢慢呼吸＋頭上「冥想」
    const k = 0.5 + 0.5 * Math.sin(t * 4); cx.save(); cx.globalAlpha = 0.5 + k * 0.4; cx.strokeStyle = "#7ab8ff"; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 18 + k * 4, 7 + k * 2, 0, 0, TAU); cx.stroke();
    cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#bfe2ff"; cx.fillText("冥想 +MP", P.x, P.y - 46); cx.restore();
  }
  if (P.healUntil > t * 1000) {   // 12-04 牧師治癒之光：金色光環從腳下往外擴、身上一道光柱、上升的小十字
    const k = 1 - (P.healUntil - t * 1000) / 1100;   // 0 → 1
    cx.save(); cx.globalAlpha = Math.max(0, 1 - k) * 0.9;
    cx.strokeStyle = "#ffe9a0"; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 14 + k * 22, 6 + k * 9, 0, 0, TAU); cx.stroke();
    cx.strokeStyle = "#fff7d0"; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 8 + k * 12, 3 + k * 5, 0, 0, TAU); cx.stroke();
    cx.fillStyle = "rgba(255,240,180,0.35)"; cx.fillRect(Math.round(P.x - 10), Math.round(P.y - 40), 20, 52);
    cx.fillStyle = "#fff7d0"; for (let i = 0; i < 3; i++) { const yy = P.y - 10 - ((k * 40 + i * 14) % 40), xx = P.x - 12 + i * 12; cx.fillRect(Math.round(xx - 1), Math.round(yy - 3), 2, 6); cx.fillRect(Math.round(xx - 3), Math.round(yy - 1), 6, 2); }
    cx.restore();
  }
  { const w6 = DATA.weapons[P.weapons?.[P.wi]]?.six;   // 12-07 六響左輪：頭上一排小點＝這一輪打了幾發；只剩最後一發（大子彈）時整排閃橘色
    if (w6) { const n = w6.n, k = P.sixN || 0, last = k === n - 1, bl = last && Math.floor(t * 8) % 2 === 0, x0 = Math.round(P.x - (n * 5 - 1) / 2), y0 = Math.round(P.y - 34);
      for (let i = 0; i < n; i++) { cx.fillStyle = "#14101c"; cx.fillRect(x0 + i * 5 - 1, y0 - 1, 5, 5); cx.fillStyle = i === n - 1 ? (last ? (bl ? "#fff27a" : "#ff7a3a") : "#7a3a24") : i < k ? "#3a3448" : (last ? "#3a3448" : "#ffcf6a"); cx.fillRect(x0 + i * 5, y0, 3, 3); } } }
  if (P.relics?.includes("laststand") && lowHpP(P)) {   // 12-07 背水一戰：殘血時腳下一圈紅光、身邊往上飄的紅色火星
    const k = 0.5 + 0.5 * Math.sin(t * 9); cx.save(); cx.globalAlpha = 0.45 + 0.4 * k; cx.strokeStyle = "#ff4a4a"; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 17 + k * 3, 7 + k * 1.5, 0, 0, TAU); cx.stroke();
    cx.fillStyle = "#ff7a5a"; for (let i = 0; i < 4; i++) { const ph = (t * 1.6 + i * 0.25) % 1; cx.globalAlpha = 1 - ph; cx.fillRect(Math.round(P.x - 13 + i * 9), Math.round(P.y + 8 - ph * 30), 2, 3); } cx.restore(); }
  if (P.frozenT > 0) { cx.fillStyle = "rgba(190,240,255,0.5)"; cx.fillRect(Math.round(P.x - 16), Math.round(P.y - 22), 32, 38); cx.strokeStyle = "#eafcff"; cx.lineWidth = 2; cx.strokeRect(Math.round(P.x - 16), Math.round(P.y - 22), 32, 38); cx.fillStyle = "#ffffff"; cx.fillRect(Math.round(P.x - 12), Math.round(P.y - 18), 6, 2); cx.fillRect(Math.round(P.x - 12), Math.round(P.y - 18), 2, 8); }
  if (P.burnT > 0) for (let i = 0; i < 3; i++) { const fx = P.x - 8 + i * 8, h = 8 + 4 * Math.sin(t * 12 + i * 2); cx.fillStyle = "rgba(255,120,40,0.85)"; cx.fillRect(Math.round(fx - 2), Math.round(P.y - 18 - h), 4, Math.round(h)); cx.fillStyle = "#ffd25a"; cx.fillRect(Math.round(fx - 1), Math.round(P.y - 18 - h * 0.5), 2, Math.round(h * 0.5)); }
  if (P.grabId) { cx.strokeStyle = "#3f9a3a"; cx.lineWidth = 3; for (let i = 0; i < 3; i++) { const y0 = P.y - 12 + i * 10, ph = t * 3 + i; cx.beginPath(); cx.ellipse(P.x, y0, 15, 5, Math.sin(ph) * 0.2, 0, TAU); cx.stroke(); } cx.fillStyle = "#7ad45a"; for (let i = 0; i < 4; i++) cx.fillRect(Math.round(P.x - 14 + i * 9), Math.round(P.y - 14 + (i % 2) * 14), 3, 3); }
}
function drawHeldWeapon(w, ws, sw, moon = false) {
    if (G.forge?.held(w,sw.off)) return;
    drawSwingTrail(w, sw);
    if (ws) { cx.save(); cx.translate(G.P.x, G.P.y + (moon ? -2 : 2)); cx.rotate(G.P.aim + sw.off); if (Math.cos(G.P.aim) < 0) cx.scale(1, -1); const small = G.P.weapons[G.P.wi] === "pistol", scale = small ? 1.5 : 2, ww = ws.w * scale, wh = ws.h * scale; if (w.melee) { cx.shadowColor = w === DATA.weapons.broom ? "#ffce68" : w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 10 : 0; } cx.drawImage(ws.img, 0, 0, ws.w, ws.h, (w.melee ? 2 : small ? 10 : 6) - (G.P.recoil ?? 0), -wh / 2, ww, wh); if (G.P.recoil > 0) G.P.recoil = Math.max(0, G.P.recoil * 0.75 - 0.2); cx.restore(); cx.shadowBlur = 0; }
    else { cx.save(); cx.translate(G.P.x, G.P.y + (moon ? -2 : 2)); cx.rotate(G.P.aim); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 8 : 0; cx.fillRect(6, -3, 20, 6); cx.restore(); cx.shadowBlur = 0; }
}
function drawPlayerBody() {
  const moon = globalThis.window?.MoonSkins?.ready && window.MoonSkins.has(G.P.skin), tall = moon && !(G.P.rollT > 0);
  if (G.PL.length > 1) {   // co-op marker: colored ring + name; downed players are a grey ghost
    cx.strokeStyle = G.P.col; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(G.P.x, G.P.y + 13, 15, 6, 0, 0, TAU); cx.stroke();
    { /* 12-04 主人：頭頂標籤放大成 P1～P4 色塊（大家才分得清誰是誰），自己那個多一個小箭頭 */
      const tag = (String(G.P.name).match(/P\d/) ?? [G.P.name])[0], ty = G.P.y - (tall ? 54 : 37);
      cx.font = "bold 12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; const w = cx.measureText(tag).width + 8; cx.globalAlpha = 0.85;   /* 不擋畫面：小色塊、半透明 */
      cx.fillStyle = G.P.col; cx.fillRect(G.P.x - w / 2, ty - 7, w, 14);
      cx.fillStyle = "#0b0c14"; cx.fillText(tag, G.P.x, ty + 1);
      if (G.P === G.ME) { cx.fillStyle = G.P.col; cx.beginPath(); cx.moveTo(G.P.x - 4, ty + 7); cx.lineTo(G.P.x + 4, ty + 7); cx.lineTo(G.P.x, ty + 11); cx.closePath(); cx.fill(); }
      cx.globalAlpha = 1; cx.textBaseline = "alphabetic"; cx.font = "11px Cubic11, sans-serif"; }
    if (G.P.down) { cx.globalAlpha = 0.45;
      if (moon) window.MoonSkins.portrait(cx, G.P.skin, G.P.x - 24, G.P.y - 40, 48, 54);
      else { const ps = (G.P.skin && spr(`player/skin_${G.P.skin}_hurt`)) || spr("player/player_hurt") || spr("player/player_idle"); if (ps) blit(ps, G.P.x, G.P.y, 0, 46, G.P.face < 0, tinted(ps, "#8a8a9a")); else { cx.fillStyle = "#666"; cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r, 0, TAU); cx.fill(); } }
      cx.globalAlpha = 1; cx.fillStyle = "#ff8a8a"; cx.fillText("倒下", G.P.x, G.P.y + 32); return; }
  }
  if (G.P.inv > 0) {
    // 以腳下的固定亮圈表示無敵，減閃模式下不反覆隱藏玩家。
    if (CTRL.dimFlash || moon) {
      cx.strokeStyle = "#a5efff"; cx.lineWidth = 2; cx.beginPath();
      cx.ellipse(G.P.x, G.P.y + 12, moon ? 21 : 18, 7, 0, 0, TAU); cx.stroke();
    } else if (Math.floor(performance.now() / 70) % 2) return;
  }
  const w = weapon();
  const moving = G.P.mx || G.P.my, pose = G.P.rollT > 0 ? "roll" : G.P.inv > 0 && spr("player/player_hurt") ? "hurt" : moving ? "walk" : "idle";
  const ps = (G.P.skin && G.P.skin !== "explorer" && spr(`player/skin_${G.P.skin}_${pose}`)) || spr("player/player_" + pose);
  { const au = SKINS[G.P.skin]?.fx?.aura; if (au) { if (G.bloomK) moonGlow(G.P.x, G.P.y, 40, au, .32 + .06 * Math.sin(performance.now() * .003)); if (G.P.skin === "lantern" && canEmitAmbient() && Math.random() < 0.08) G.parts.push({ x: G.P.x + (Math.random() - 0.5) * 30, y: G.P.y - 6, vx: (Math.random() - 0.5) * 20, vy: -15, life: 1.2, c: "#e8ff90", s: 3, sh: "firefly" }); } }
  if (ps) {
    const dw = ps.w >= 48 ? 48 : 46, dh = dw * ps.h / ps.w;   // 11-30: 48x48 detailed skins are drawn 1:1
    cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(G.P.x, G.P.y + 12, tall ? 16 : 12, 5, 0, 0, TAU); cx.fill();
    const ws = wSpr(G.P.weapons[G.P.wi]), sw = swingPose(w);
    // 朝上舉槍時人物在槍身前，讓兜帽與雙眼不會整個被槍托蓋住。
    const behind = moon ? Math.sin(G.P.aim) < -.47 : !w.melee && Math.sin(G.P.aim) < -.73;
    if (behind) drawHeldWeapon(w,ws,sw,moon);
    if (moon) window.MoonSkins.draw(cx, G.P, G.R, G.bloomK, G.lowFx);
    else blit(ps, G.P.x, G.P.y + 12 - dh * ((ps.h >= 48 ? 42 : 21) / ps.h) + dh / 2, G.P.rollT > 0 ? Math.max(0, Math.floor((0.24 - (G.P.rollT % 0.24)) / 0.24 * ps.frames)) % ps.frames : animF(moving ? 10 : 3), dw, G.P.face < 0);
    if (!(G.P.rollT > 0)) drawArmOn(G.P, G.P.x, G.P.y);   // 12-13 身上穿的盔甲
    if (G.P.mossSh > 0) { cx.strokeStyle = "rgba(138,208,122,0.85)"; cx.lineWidth = 2; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r + 11, 0, TAU); cx.stroke(); cx.setLineDash([]); }   // 苔甲
    if (!behind) drawHeldWeapon(w,ws,sw,moon);
    if (G.P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * G.P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y - (tall ? 12 : 0), tall ? 30 : G.P.r + 7, 0, TAU); cx.stroke(); }
    if (G.P.buffT > 0) { cx.strokeStyle = "rgba(184,168,255,0.7)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r + 10, 0, TAU); cx.stroke(); }
    return;
  }
  cx.save(); cx.translate(G.P.x, G.P.y);
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(0, 12, 12, 5, 0, 0, TAU); cx.fill();
  cx.fillStyle = G.P.buffT > 0 ? "#b8a8ff" : "#4a8aff"; cx.beginPath(); cx.arc(0, 0, G.P.r, 0, TAU); cx.fill();   // body
  cx.fillStyle = "#e8eeff"; cx.beginPath(); cx.arc(G.P.face * 3, -3, 7, 0, TAU); cx.fill();                    // helmet visor
  cx.fillStyle = "#1a2a4a"; cx.fillRect(G.P.face * 3 - 1, -6, 6 * G.P.face, 4);
  const sw0 = swingPose(w); if (w.melee) { cx.translate(-G.P.x, -G.P.y); drawSwingTrail(w, sw0); cx.translate(G.P.x, G.P.y); }
  cx.rotate(G.P.aim + sw0.off); cx.fillStyle = w.color; if (w.melee) { cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 10 : 0; cx.fillRect(8, -2, 34, 4); cx.shadowBlur = 0; cx.fillStyle = "#888"; cx.fillRect(4, -4, 6, 8); } else cx.fillRect(8, -3, 18, 6);   // gun / blade
  cx.restore();
  if (G.P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * G.P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r + 5, 0, TAU); cx.stroke(); }
}
export { drawEnemy, drawEnemyWarning, drawItem, drawPlayer, drawStoryFx, itemRarity };
