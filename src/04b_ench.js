import { meta, saveNow } from './01_save.js';
// ---------------------------------------------------------------- 12-13 主人：麥塊 255 級附魔（第一批），在大廳附魔台用結晶升級
// 規則（主人 12-13 定）：每級效果一樣多（線性、不遞減）；價格第 1 級 1000、逐級遞增到第 255 級 1000 萬（等比）。
// 伺服器 abyss_api.py 的 ENCH／_ench_cost 要跟這裡一致（tools/check_server_sync.js 會比對）。每日挑戰不帶附魔（跟盔甲一樣）。
function enCost(l) { const E = DATA.ench; return Math.round(E.base * Math.pow(E.top / E.base, l / (E.max - 1))); }   // l＝目前等級 → 升到 l+1 要多少
function enLv(id, src = meta.ench) { return Math.max(0, Math.min(DATA.ench.max, Math.floor(+(src?.[id] ?? 0) || 0))); }
function enClean(o) { const r = {}; for (const id of Object.keys(DATA.ench.list)) { const l = enLv(id, o); if (l) r[id] = l; } return r; }
function enVal(id, l) { return DATA.ench.list[id].per * l; }
function enchApply(p, ench) {
  const L = (id) => enLv(id, ench);
  p.sharp = 1 + enVal("sharp", L("sharp"));          // 鋒利：只算近戰（06b slash）
  p.prot = enVal("prot", L("prot"));                 // 保護：被打中時這個機率完全擋下（06c hurtPlayer）
  p.rateMul *= 1 + enVal("quick", L("quick"));       // 快速填充
  p.speed *= 1 + enVal("light", L("light"));         // 輕盈
  p.enMend = 1 + enVal("mend", L("mend")); p.shieldDelay /= p.enMend;   // 護盾修補：開始回盾更快、每格回得更快（13_update）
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
export { enBuyLocal, enClean, enCost, enLv, enPlan, enVal, enchApply };
