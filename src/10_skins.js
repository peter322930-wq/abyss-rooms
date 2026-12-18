import { $, ART, ART_SETS, G, TAU, cx } from './00_setup.js';
import { moonGlow } from './00a_moon.js';
import { ACC, api, meta, saveNow } from './01_save.js';
import { SFX } from './02_audio.js';
import { achDone } from './09_story.js';
import { buyOk, onClick, renderLobby, setState } from './11_panels.js';
import { NET } from './12_net.js';
// ---------------------------------------------------------------- 11-29 outfits (skins.js): look + skill effects only, bought with crystals / rubies
const SKINS = window.ABYSS_SKINS ?? { explorer: { name: "深淵探索者", cost: 0, cur: "c", icon: "🔵", desc: "", fx: { c: ["#4a8aff", "#7ad0ff", "#e8eeff"], shape: "sq" } } };
const ownedSkin = (k) => (SKINS[k] && (SKINS[k].cost === 0 || meta.skins?.[k]) ? k : "explorer");
const rubies = () => Math.max(0, achDone().length - (meta.rubySpent || 0));
// effects: "skill" = big burst when the character skill is used, "roll" = small trail, "clear" = flourish when a room is cleared.
// The host also queues them in NET.kfx so every guest draws the same effect (co-op players see each other's outfits).
function fxPart(o) { o.l0 = o.life; if (G.parts.length < (G.particleCap ?? 420)) G.parts.push(o); }
function playFx(skin, kind, x, y) {
  const S = SKINS[skin]; if (!S) return; const f = S.fx, C = f.c, pick = (i) => C[i % C.length], sh = f.shape === "sq" ? null : f.shape;
  if (NET.role === "host" && NET.kfx.length < 30) { const f = /** @type {any} */ ([skin, kind, Math.round(x), Math.round(y)]); f.rm = G.room; NET.kfx.push(f); }
  // 專屬技能由角色繪圖依施放時間播放。翻滾與清房仍走共用的粒子上限。
  if (globalThis.window?.MoonSkins?.has(skin)) {
    window.MoonSkins.fx(skin, kind, x, y, fxPart);
    return;
  }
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
    case "firefly": { cx.globalAlpha *= 0.5 + 0.5 * Math.sin(performance.now() / 120 + x); if (G.bloomK) moonGlow(x, y, 8, "200,255,140", .85); cx.fillStyle = "#ffffe8"; cx.fillRect(x - 1, y - 1, 2, 2); break; }
    case "rainbow": cx.fillRect(x - s / 2, y - s / 2, s, s); break;
    case "rune": cx.strokeStyle = p.c; cx.lineWidth = 1.5; cx.strokeRect(x - s / 2, y - s / 2, s, s); cx.beginPath(); cx.moveTo(x - s / 2, y); cx.lineTo(x + s / 2, y); cx.stroke(); break;
    default: cx.fillRect(x - s / 2, y - s / 2, s, s);
  }
}
let skinPending = false;
// 卡片與大圖從同一張原畫圖集裁切，不另載舊造型檔。
function skinPortraitCanvas(k, width, height) {
  const canvas = document.createElement("canvas"), moon = window.MoonSkins;
  canvas.width = width; canvas.height = height;
  canvas.setAttribute("aria-hidden", "true");
  const paint = () => {
    const ctx = canvas.getContext("2d");
    if (moon?.ready) moon.portrait(ctx, k, 0, 0, width, height);
    else {
      ctx.font = Math.round(width * .55) + "px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(SKINS[k].icon, width / 2, height / 2);
    }
  };
  if (moon && !moon.ready) moon.loaded.then(paint, paint);
  else paint();
  return canvas;
}
function showSkinPortrait(k) {
  if ($("skinPortrait")) return;
  const dialog = document.createElement("dialog"), bar = document.createElement("div");
  const label = document.createElement("b"), close = document.createElement("button");
  dialog.id = "skinPortrait"; dialog.setAttribute("aria-label", SKINS[k].name);
  label.textContent = SKINS[k].name;
  close.className = "meta"; close.textContent = "返回";
  bar.append(label, close);
  dialog.append(skinPortraitCanvas(k, 640, 768), bar);
  document.body.appendChild(dialog);
  close.onclick = () => dialog.close();
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
// 線上購買本身就會穿上，僅等候伺服器確認，避免連點和多送一次 set。
async function requestSkin(k, own) {
  if (skinPending) return;
  if (!ACC.ok) { $("skinInfo").textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; }
  skinPending = true;
  for (const b of document.querySelectorAll("#skinList .skin")) /** @type {HTMLButtonElement} */ (b).disabled = true;
  const acct = ACC.acct;
  let error = "";
  try {
    const j = own ? await api("set", { skin: k }) : await api("buy", { kind: "skin", id: k });
    if (j.meta?.skin !== k || ownedSkin(k) !== k) throw new Error("伺服器回應不完整");
    SFX.pick();
  } catch (e) { error = "⚠ " + e.message; }
  finally {
    skinPending = false;
    if (G.state === "skins") {
      renderSkins();
      if (error && acct === ACC.acct) $("skinInfo").textContent = error;
    }
  }
}
function renderSkins() {
  const box = $("skinList"); if (!box) return; box.innerHTML = ""; meta.skins = meta.skins || {};
  const cur = ownedSkin(meta.skin);
  $("skinInfo").textContent = `💎 結晶 ${meta.crystals}　🔴 紅寶石 ${rubies()}（達成成就獲得）　造型只改外觀和技能特效，不影響數值；連線時隊友也看得到。`;
  for (const [k, S] of Object.entries(SKINS)) {
    const own = S.cost === 0 || meta.skins[k], b = document.createElement("button"); b.className = "skin" + (k === cur ? " on" : "") + (S.cur === "r" ? " rare" : "");
    b.dataset.skin = k; b.disabled = skinPending; b.setAttribute("aria-pressed", String(k === cur));
    const img = S.theme ? "" : ART.ok.claude ? `<img src="${ART_SETS.claude.base}player/${k === "explorer" ? "player_idle" : `skin_${k}_idle`}.png?v=202612181937" alt="" style="object-position:0 0">` : `<div class="sw" style="background:${S.fx.c[0]}"></div>`;
    const price = S.cur === "r" ? `🔴${S.cost}` : `💎${S.cost}`;
    b.innerHTML = `<div class="pv">${img}</div><b>${S.icon} ${S.name}</b><span>${k === cur ? "✔ 穿著中" : own ? "點一下換上" : `${price} 購買`}</span><small>${S.desc}</small>`;
    b.onclick = () => {
      if (skinPending || !b.isConnected) return;
      if (own) {
        if (ACC.on) { void requestSkin(k, true); return; }
        meta.skin = k; saveNow(); renderSkins(); SFX.pick(); return;
      }
      const have = S.cur === "r" ? rubies() : meta.crystals;
      if (have < S.cost) { $("skinInfo").textContent = `${S.cur === "r" ? "紅寶石" : "結晶"}不足：${S.name} 要 ${price}（你有 ${have}）`; return; }
      if (!buyOk("sk:" + k, b, price, "skinInfo", `${S.icon} ${S.name}：${S.desc}`)) return;   /* 12-03 先預覽再買 */
      if (ACC.on) { void requestSkin(k, false); return; }
      if (S.cur === "r") meta.rubySpent = (meta.rubySpent || 0) + S.cost; else meta.crystals -= S.cost;
      meta.skins[k] = true; meta.skin = k; saveNow(); SFX.pick(); renderSkins();
    };
    if (S.theme) {
      const slot = document.createElement("div"), view = document.createElement("button");
      slot.className = "moonSkin " + S.theme;
      b.querySelector(".pv").appendChild(skinPortraitCanvas(k, 240, 240));
      view.className = "portraitButton"; view.textContent = "查看立繪";
      view.setAttribute("aria-label", S.name + " · " + view.textContent);
      view.onclick = () => showSkinPortrait(k);
      slot.append(b, view);
      box.insertBefore(slot, box.querySelector(":scope > .skin"));
    } else box.appendChild(b);
  }
}
onClick("bSkins", () => { G.panelFrom = "lobby"; renderSkins(); setState("skins"); }); onClick("bSkinBack", () => { renderLobby(); setState("lobby"); });

export { SKINS, drawPart, ownedSkin, playFx, renderSkins, rubies };
