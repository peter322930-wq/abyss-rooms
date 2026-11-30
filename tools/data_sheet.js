// 11-30 平衡數值總表：node tools/data_sheet.js → DATA_SHEET.md（從 data.js 自動產生，不要手改那份檔案）
// DPS 是「單發傷害 × 每秒發數 × 一次幾發」的粗估，沒算穿透、爆炸、追蹤、燃燒、遺物；特殊武器另外註明。
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, ".."), D = require(path.join(R, "data.js"));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const L = ["# 深淵房間 平衡數值總表", "", "> 由 `node tools/data_sheet.js` 從 `data.js` 自動產生，改數值請改 data.js 再重跑。", ""];

L.push("## 武器（依粗估 DPS 排序）", "", "| 武器 | id | 傷害 | 射速/秒 | 發數 | 粗估 DPS | 射程 | 價格 | 特性 |", "|---|---|---|---|---|---|---|---|---|");
const special = (w) => [w.pierce && `穿透 ${w.pierce}`, w.blast && `爆炸 ${w.blast}`, w.melee && `近戰 ${w.melee}`, w.ignite && "點燃", w.spinup && `預熱 ${w.spinup}s`, w.chain && `連鎖 ${w.chain}`,
  w.bounceW && `反彈 ${w.bounceW}`, w.chill && "冰凍", w.homing && "追蹤", w.laser && "激光", w.shuriken && `手裡劍（每 ${w.zap}s 電 ${w.zapN} 隻，${w.dur}s）`, w.orbit && `環繞 ${w.orbs} 顆（${w.dur}s）`, w.fan && "扇形"].filter(Boolean).join("、");
const dps = (w) => w.shuriken ? w.dmg * w.zapN / w.zap : w.orbit ? w.dmg * w.orbs / w.hitCd * 0.25 : w.dmg * w.rate * w.count;   // 環繞球假設 1/4 時間打得到
for (const [id, w] of Object.entries(D.weapons).sort((a, b) => dps(b[1]) - dps(a[1])))
  L.push(`| ${w.name}${id === D.start.weapon ? "（開局）" : ""} | ${id} | ${f1(w.dmg)} | ${f1(w.rate)} | ${w.count} | **${f1(dps(w))}** | ${w.range || "—"} | ${w.price} | ${special(w)} |`);

L.push("", "## 敵人", "", "| 敵人 | id | 血量 | 速度 | AI | 碰撞傷害 | 射擊（每秒×發數） | 金幣 | 出現在 |", "|---|---|---|---|---|---|---|---|---|");
const where = (k) => [...Object.entries(D.floors).filter(([, f]) => f.pool.includes(k)).map(([n, f]) => `${n}F ${f.name}（${f.pool.filter((q) => q === k).length}/${f.pool.length}）`),
  ...Object.entries(D.bosses).filter(([, b]) => (b.summon ?? []).includes(k)).map(([n]) => `${n}F Boss 召喚`), ...Object.entries(D.enemies).filter(([, e]) => e.splitInto === k).map(([n]) => `${n} 分裂`),
  D.enemies[k].support ? "支援怪（隨機加入）" : ""].filter(Boolean).join("；") || "⚠ 不會出現";
for (const [k, e] of Object.entries(D.enemies)) {
  const s = e.shot ? `${f1(e.shot.rate)}×${e.shot.count ?? 1}${e.shot.slow ? "（緩速）" : ""}` : "—";
  L.push(`| ${e.name}${e.fireproof ? " 🔥" : ""}${e.ghost ? " 👻" : ""}${e.lob ? " 💣" : ""}${e.shot?.freeze ? " 🧊" : ""}${e.shot?.seed ? " 🌱" : ""}${e.ai === "vine" ? " 🌿" : ""} | ${k} | ${e.hp} | ${e.speed} | ${e.ai}${e.aiCfg ? "＊" : ""} | ${e.touch} | ${s} | ${e.coins} | ${where(k)} |`);
}
L.push("", "🔥＝不怕岩漿、👻＝穿牆、💣＝丟延遲炸彈（會灼燒）、🧊＝冰凍子彈、🌱＝孢子長芽、🌿＝纏住玩家、＊＝有自訂 AI 參數（aiCfg）。實際傷害還要乘樓層倍率 `enemyDmgMul` " + JSON.stringify(D.enemyDmgMul) + " 和難度倍率。");

L.push("", "## Boss", "", "| 層 | Boss | 血量 | 招式（每招秒數） | 召喚 |", "|---|---|---|---|---|");
for (const [n, b] of Object.entries(D.bosses)) L.push(`| ${n} | ${b.name} | ${b.hp} | ${b.patterns.map((p) => `${p} ${D.bossPatterns[p]}s`).join("、")} | ${(b.summon ?? []).map((k) => D.enemies[k].name).join("、")} |`);
const BR = D.bossRules;
L.push("", `階段：血量 ${BR.phaseAt.map((v) => Math.round(v * 100) + "%").join("／")} 換階段（無敵 ${BR.phaseInv}s、放 ${BR.phaseRing} 發環形彈），招式速度 ×${BR.rage.join("／×")}；第三階段加「全場轟炸」；招與招之間休息 ${BR.rest}s ÷ 速度倍數；召喚時場上最多 ${BR.summonCap} 隻。`);

L.push("", "## 敵人 AI 預設參數（敵人可以用 aiCfg 蓋掉）", "");
for (const [ai, c] of Object.entries(D.ai)) L.push(`- **${ai}**：` + Object.entries(c).map(([k, v]) => `${k} ${v}`).join("、"));
L.push("", "## 支援怪", "");
for (const [k, s] of Object.entries(D.support)) L.push(`- **${k}**：` + Object.entries(s).map(([q, v]) => `${q} ${v}`).join("、"));
L.push("", "## 難度", "", "| 難度 | 怪血 | 怪傷害 | 子彈速度 | 補血 | 菁英 + | 支援怪機率 | 結晶 |", "|---|---|---|---|---|---|---|---|");
for (const d of Object.values(D.difficulty)) L.push(`| ${d.name} | ×${d.hp} | ×${d.dmg} | ×${d.bullet} | ×${d.heal} | ${d.elite} | ${d.support} | ×${d.crystals} |`);

fs.writeFileSync(path.join(R, "DATA_SHEET.md"), L.join("\n") + "\n", "utf8");
console.log("已產生 DATA_SHEET.md（" + L.length + " 行）");
