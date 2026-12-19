import { meta, saveNow } from './01_save.js';
// ---------------------------------------------------------------- 12-13 主人：麥塊 255 級附魔（第一批），在大廳附魔台用結晶升級
// 規則（主人 12-13 定）：每級效果一樣多（線性、不遞減）；價格第 1 級 1000、逐級遞增到第 255 級 1000 萬（等比）。
// 伺服器 abyss_api.py 的 ENCH／_ench_cost 要跟這裡一致（tools/check_server_sync.js 會比對）。每日挑戰不帶附魔（跟盔甲一樣）。
function enCost(l) { const E = DATA.ench; return Math.round(E.base * Math.pow(E.top / E.base, l / (E.max - 1))); }   // l＝目前等級 → 升到 l+1 要多少
function enLv(id, src = meta.ench) { return Math.max(0, Math.min(DATA.ench.max, Math.floor(+(src?.[id] ?? 0) || 0))); }
function enClean(o) { const r = {}, src = o && typeof o === "object" ? o : {}; for (const id of Object.keys(DATA.ench.list)) { const l = enLv(id, src); if (l) r[id] = l; } return r; }   // 12-15 修：沒給（房客沒傳）＝空附魔，不能落到 enLv 的預設值（房主自己的附魔）
function enVal(id, l) { return DATA.ench.list[id].per * l; }
function enchApply(p, ench) {
  const src = ench && typeof ench === "object" ? ench : {}, L = (id) => enLv(id, src);
  for(const key of ["thunder","shotward","blastward","flameward","ocean","lure","seek","tide","fate","evade"])if(L(key))p["en_"+key]=enVal(key,L(key));
  if(L("flameward")===DATA.ench.max)p.lavaImmune=true;
  p.coinMul*=1+(p.en_ocean||0);
  p.homing+=p.en_seek||0;
  p.rollScale=(p.rollScale||1)+(p.en_tide||0);
  p.sharp = 1 + enVal("sharp", L("sharp"));          // 鋒利：只算近戰（06b slash）
  p.prot = enVal("prot", L("prot"));                 // 保護：被打中時這個機率完全擋下（06c hurtPlayer）
  p.rateMul *= 1 + enVal("quick", L("quick"));       // 快速填充
  p.speed *= 1 + enVal("light", L("light"));         // 輕盈
  p.enMend = 1 + enVal("mend", L("mend")); p.shieldDelay /= p.enMend;   // 護盾修補：開始回盾更快、每格回得更快（13_update）
  // 12-13 第二批
  p.enSmite = 1 + enVal("smite", L("smite"));        // 不死剋星：打 Boss（06c damageEnemy）
  p.enBane = 1 + enVal("bane", L("bane"));           // 節肢剋星：打一般怪（06c damageEnemy）
  p.crit = Math.min(DATA.caps.chance, p.crit + enVal("crit", L("crit")));   // 穿刺：暴擊率，跟遺物共用 50% 上限
  p.enFire = enVal("fire", L("fire"));               // 火焰附加：打中時這個機率點燃（06c）
  p.enThorns = enVal("thorns", L("thorns"));         // 尖刺：被怪打中時，對 120 像素內的敵人造成 基礎傷害×這個倍數（06c hurtPlayer）
  p.enMulti = enVal("multi", L("multi"));            // 多重射擊：每次開槍這個機率多射 1 發（06b fire）
  p.rollCd *= 1 - enVal("swift", L("swift"));        // 迅捷潛行：翻滾冷卻
  { const s = Math.floor(enVal("unbreak", L("unbreak")) + 1e-9); p.maxShield += s; p.shield += s; }   // 耐久：每 50 級 +1 格護盾
}
// 照現在的結晶，從等級 l 開始最多升 n 級：回傳 { n: 實際能升幾級, cost: 總價 }
function enPlan(id, n, have = Math.floor(meta.crystals)) {
  let l = enLv(id), k = 0, c = 0;
  while (k < n && l < DATA.ench.max) { const x = enCost(l); if (c + x > have) break; c += x; l++; k++; }
  return { n: k, cost: c };
}
// 沒帳號（離線版／itch）：直接在瀏覽器存檔扣
function enBuyLocal(id, n) {
  const P = enPlan(id, n); if (!P.n) return 0;
  meta.ench = meta.ench || {}; meta.crystals -= P.cost; meta.ench[id] = enLv(id) + P.n; saveNow(); return P.n;
}
// 12-13 主人：測試網址沒結晶可以試 → 測試網址（路徑含 rogue_ench／rogue_pfx，或本機）的附魔台多一排「測試等級」：
// 直接設定下一局的附魔等級、不花結晶；用了測試等級的局標成 sandbox（11_panels endRun：不結算、不給結晶、不碰帳號）。正式網址沒有入口。
const ENT = { on: /rogue_ench|rogue_pfx/.test(location.pathname) || location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname), lv: null };
function enRun() { return ENT.lv ? enClean(ENT.lv) : enClean(meta.ench); }
export { ENT, enBuyLocal, enClean, enCost, enLv, enPlan, enRun, enVal, enchApply };
