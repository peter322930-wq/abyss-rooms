import { G, VH, VW } from './00_setup.js';
import { ACC, api, meta, saveNow } from './01_save.js';
import { banner } from './04_run.js';
import { NET } from './12_net.js';
// 12-18 主人：田園（階段 B）。打怪掉種子 → 結算帶回 → 大廳左邊的田園種下 → 真實時間長大 → 收成進倉庫；靈花放上祭壇換一個下一局開場帶的遺物。
// 有帳號（正式網站）：每一步都走伺服器（server/abyss_api.py op "farm"），種下的時間用伺服器的鐘，改本機時間沒用；種子在結算時依真的打到的層數設上限。
// 本機／離線（localhost、itch）：同一套規則在這裡算，存在瀏覽器存檔。
const FARM_RT = { ref: /** @type {any} */ (null), skew: 0 };
// 伺服器時間（秒）：meta.farm.now 是伺服器回應當下的時間，記下跟本機的差
function farmNow() {
  const f = meta.farm;
  if (ACC.on && f && f !== FARM_RT.ref && Number.isFinite(f.now)) { FARM_RT.ref = f; FARM_RT.skew = f.now - Date.now() / 1000; }
  return Date.now() / 1000 + (ACC.on ? FARM_RT.skew : 0);
}
const farmCrop = (k) => DATA.farm.crops[k];
// 跟伺服器 _farm_state 一樣的整理（舊存檔沒有 farm → 給預設值）
function farmState() {
  const F = DATA.farm, f = meta.farm && typeof meta.farm === "object" ? meta.farm : {};
  const open = Math.max(F.start, Math.min(F.max, Math.floor(+f.open || F.start)));
  const src = Array.isArray(f.plots) ? f.plots : [];
  const plots = Array.from({ length: F.max }, (_, i) => { const p = src[i]; return p && farmCrop(p.c) && i < open ? { c: p.c, t: +p.t || 0 } : null; });
  const inv = (d) => Object.fromEntries(Object.entries(d && typeof d === "object" ? d : {}).filter(([k, v]) => farmCrop(k) && +v > 0).map(([k, v]) => [k, Math.min(9999, Math.floor(+v))]));
  const D = F.dishes, dish = Object.fromEntries(Object.entries(f.dish && typeof f.dish === "object" ? f.dish : {}).filter(([k, v]) => D[k] && +v > 0).map(([k, v]) => [k, Math.min(F.dishMax, Math.floor(+v))]));
  return { open, plots, seeds: inv(f.seeds), bag: inv(f.bag), gift: f.gift ? 1 : 0, dish, eat: dish[f.eat] ? f.eat : "" };   // 12-18 階段 C：dish 料理存貨、eat 下一局要帶的
}
// 一塊田的進度：0～1，left＝還要幾秒
function farmPlotInfo(p) {
  if (!p) return null; const c = farmCrop(p.c), el = farmNow() - p.t;
  return { c, k: p.c, p: Math.max(0, Math.min(1, el / c.grow)), left: Math.max(0, Math.ceil(c.grow - el)), ready: el >= c.grow };
}
const farmTime = (s) => s >= 3600 ? (s % 3600 >= 60 ? `${Math.floor(s / 3600)} 小時 ${Math.floor(s % 3600 / 60)} 分` : `${Math.floor(s / 3600)} 小時`) : s >= 60 ? (s % 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s / 60} 分鐘`) : `${s} 秒`;
const farmAdd = (inv, k, n) => { inv[k] = Math.min(9999, (inv[k] || 0) + n); };
// 本機版的田園動作（規則跟伺服器一樣）；回傳錯誤訊息或 ""
function farmLocal(act, a) {
  const F = DATA.farm, fs = farmState(), now = Math.floor(Date.now() / 1000), c = a.c && farmCrop(a.c) ? a.c : null, i = Number.isInteger(a.plot) ? a.plot : -1; let got = 0;
  if (act === "gift") { if (fs.gift) return "新手種子已經領過了"; for (const [k, v] of Object.entries(F.gift)) farmAdd(fs.seeds, k, v); fs.gift = 1; }
  else if (act === "plant") {
    if (!(i >= 0 && i < fs.open) || !c) return "這塊田還沒開墾"; if (fs.plots[i]) return "這塊田已經種了東西"; if (!(fs.seeds[c] > 0)) return "沒有這種種子了";
    fs.seeds[c]--; if (!fs.seeds[c]) delete fs.seeds[c]; fs.plots[i] = { c, t: now };
  } else if (act === "harvest") {
    for (const j of i < 0 ? [...Array(fs.open).keys()] : [i]) { const p = fs.plots[j]; if (!p) continue; const C = farmCrop(p.c); if (now - p.t < C.grow) continue; farmAdd(fs.bag, p.c, C.yield); if (!C.spirit) farmAdd(fs.seeds, p.c, 1); fs.plots[j] = null; got++; }
    if (!got) return "還沒長好";
  } else if (act === "open") {
    if (fs.open >= F.max) return "田都開墾完了"; const cost = F.cost[fs.open - F.start]; if (meta.crystals < cost) return "結晶不足";
    meta.crystals -= cost; fs.open++;
  } else if (act === "altar") {
    if (!c || !farmCrop(c).spirit || !(fs.bag[c] > 0)) return "倉庫裡沒有這種靈花";
    if (!farmPool(c).includes(a.id)) return "這朵靈花換不到這個遺物";
    const bag = Array.isArray(meta.merch?.bag) ? meta.merch.bag : [];
    if (bag.length >= DATA.merchant.bagMax) return "包包滿了，先去冒險用掉再來";
    if (bag.filter((x) => x.a).length >= F.altarMax) return "包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來";
    fs.bag[c]--; if (!fs.bag[c]) delete fs.bag[c]; meta.merch = { ...(meta.merch || {}), bag: [...bag, { k: "r", id: a.id, a: 1 }] };
  } else if (act === "cook") {   // 12-18 階段 C 料理鍋
    const D = F.dishes[a.id]; if (!D) return "不認得的料理"; let n = Math.max(1, Math.min(10, Math.floor(+a.n || 1))); n = Math.min(n, F.dishMax - (fs.dish[a.id] || 0)); if (n < 1) return "這道料理放滿了";
    if (Object.entries(D.need).some(([k, v]) => (fs.bag[k] || 0) < v * n)) return "材料不夠";
    for (const [k, v] of Object.entries(D.need)) { fs.bag[k] -= v * n; if (!fs.bag[k]) delete fs.bag[k]; } fs.dish[a.id] = (fs.dish[a.id] || 0) + n;
  } else if (act === "eat") { const id = a.id || ""; if (id && !(fs.dish[id] > 0)) return "沒有這道料理"; fs.eat = id; }
  else return "不認得的項目";
  if (act === "cook") G.forge?.cooked(a.id);
  meta.farm = fs; saveNow(); return "";
}
// 田園動作：有帳號走伺服器，沒有就在本機算。成功回傳 { got }，失敗丟出錯誤（訊息給玩家看）
async function farmDo(act, a = {}) {
  if (ACC.on) { if (!ACC.ok) throw new Error("連不到進度伺服器，現在不能種田"); return api("farm", { act, ...a }); }
  const before = farmState(), err = farmLocal(act, a); if (err) throw new Error(err);
  return { got: act === "harvest" ? before.plots.filter((p, j) => p && !farmState().plots[j]).length : 0 };
}
// 靈花可以換的遺物（merchant.lists 第幾條，只取遺物清單）
function farmPool(c) { return (farmCrop(c)?.pool ?? []).flatMap((i) => DATA.merchant.lists[i]?.kind === "r" ? DATA.merchant.lists[i].ids : []).filter((id) => DATA.relics[id]); }
// ---- 局內掉種子：清完一般房間有機率掉這關的作物種子；打倒大關的王必掉一顆，另外有機率掉這關的靈花種子
// 每日挑戰、模組測試、創造模式、連線當房客都不掉；只有前三關（幽幽之境、失序世界沒有）。一局的上限跟伺服器一樣（每打到 1 層：作物 4、靈花 1）
function farmSeedOk() { const R = G.R; return !!R && !R.daily && !R.modRun && !R.sandbox && NET.role !== "guest" && R.floor >= 1 && R.floor <= 3; }   // 失序世界 floor＝5
function farmSeedRoll(boss) {
  if (!farmSeedOk()) return; const R = G.R, F = DATA.farm; R.seeds = R.seeds || {};
  const ofFloor = (sp) => Object.keys(F.crops).filter((k) => F.crops[k].floor === R.floor && !!F.crops[k].spirit === sp);
  const cnt = (sp) => Object.entries(R.seeds).filter(([k]) => !!farmCrop(k)?.spirit === sp).reduce((s, [, v]) => s + v, 0);
  const give = (sp) => { const L = ofFloor(sp); if (!L.length) return; if (cnt(sp) >= R.depth * (sp ? F.runCap.spirit : F.runCap.crop)) return; const k = L[Math.floor(Math.random() * L.length)]; R.seeds[k] = (R.seeds[k] || 0) + 1;
    const C = farmCrop(k); G.texts.push({ x: VW / 2, y: VH / 2 - (sp ? 96 : 70), t: `${sp ? "🌸" : "🌱"} 撿到 ${C.name}的種子`, c: sp ? "#e0a0ff" : "#8af0a0", life: 2.2 });
    if (sp) banner(`🌸 撿到 ${C.name}的種子！回大廳左邊的田園種下，長出來可以放上靈花祭壇換遺物`); };
  const mul = R.seedMul || 1;   // 12-18 豐收拼盤：機率 ×2（上限照舊）
  if (boss) { for (let i = 0; i < F.drop.boss; i++) give(false); if (Math.random() < F.drop.spirit * mul) give(true); }
  else if (Math.random() < F.drop.room * mul) give(false);
}
// 結算時這局帶回的種子（倒下也帶得回來）；本機版直接加進存檔，有帳號的跟結算一起送給伺服器
function farmRunSeeds() { const s = G.R?.seeds; return s && Object.keys(s).length ? { ...s } : null; }
function farmRunEndLocal() {
  const s = farmRunSeeds(); if (!s || ACC.on) return; const fs = farmState();
  for (const [k, v] of Object.entries(s)) if (farmCrop(k)) farmAdd(fs.seeds, k, v);
  meta.farm = fs;   // endRun 接著會 saveNow
}
// 結算畫面的一行
function farmSeedLine() { const s = farmRunSeeds(); if (!s) return ""; return `<div style="margin:6px 0 2px;color:#a8f0b8">🌱 帶回種子：${Object.entries(s).map(([k, v]) => `${farmCrop(k)?.name ?? k} ×${v}`).join("、")}（大廳左邊的田園可以種）</div>`; }
// ---- 12-18 階段 C：開局帶料理。只套在自己身上、只在這一局；每日挑戰、模組測試、連線當隊友不帶（料理留著）
const farmDish = (k) => DATA.farm.dishes[k];
function farmDishWill(daily = false, modRun = false) { if (daily || modRun || NET.role === "guest") return ""; const fs = farmState(); return fs.eat && fs.dish[fs.eat] > 0 ? fs.eat : ""; }
function farmDishApply(daily, modRun) {
  const id = farmDishWill(daily, modRun); if (!id) return false; const D = farmDish(id), p = G.ME, x = D.fx;
  if (x.hp) { p.maxHp += x.hp; p.hp += x.hp; } if (x.shield) { p.maxShield += x.shield; p.shield += x.shield; } if (x.coins) p.coins += x.coins; if (x.auto) p.autoFire = true;   /* 12-18 主人：金穗麵包＝這局自動攻擊 */
  if (x.speed) p.speed *= 1 + x.speed; if (x.dmg) p.dmgMul *= 1 + x.dmg; if (x.rate) p.rateMul *= 1 + x.rate; if (x.seed) G.R.seedMul = x.seed;
  G.R.dish = id;
  if (!ACC.on) { G.forge?.cooked(id); const fs = farmState(); fs.dish[id]--; if (!fs.dish[id]) { delete fs.dish[id]; fs.eat = ""; } meta.farm = fs; saveNow(); }   // 有帳號的：伺服器在「開局」那一步扣
  else if (meta.farm?.dish) { meta.farm.dish[id] = Math.max(0, (meta.farm.dish[id] || 1) - 1); }   // 先在畫面上扣，伺服器回來會再蓋一次
  setTimeout(() => { if (G.R && G.state === "play") banner(`🍲 吃了${D.name}：${D.desc}`); }, 3200);
  return true;
}
// 伺服器回的訊息（放在這裡讓翻譯工具收得到）
const FARM_MSG = ["新手種子已經領過了", "這塊田還沒開墾", "這塊田已經種了東西", "沒有這種種子了", "還沒長好", "田都開墾完了", "倉庫裡沒有這種靈花", "這朵靈花換不到這個遺物", "包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來", "不認得的料理", "這道料理放滿了", "材料不夠", "沒有這道料理"]; void FARM_MSG;
export { farmNow, farmCrop, farmDish, farmDishApply, farmDishWill, farmDo, farmPlotInfo, farmPool, farmRunEndLocal, farmRunSeeds, farmSeedLine, farmSeedRoll, farmState, farmTime };
