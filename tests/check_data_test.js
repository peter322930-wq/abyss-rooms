// 11-30 確認 tools/check_data.js 真的會擋下常見錯誤：每個案例複製一份 data.js、故意弄壞一處，檢查工具必須失敗
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const R = path.join(__dirname, ".."), src = fs.readFileSync(path.join(R, "data.js"), "utf8");
// 用匯出的資料改值，讓權重或技能數值微調時仍可測同一個錯誤。
const change = (code) => (t) => t + "\n" + code + ";\n";
const cases = [
  ["組合技遺物不存在", change('Object.values(DATA.synergies)[0].need = ["bogus", "crit"]'), "synergies."],
  ["料理效果拼字", change('Object.values(DATA.farm.dishes)[0].fx = {wrong:1}'), "farm.dishes."],
  ["作物產量不符", change('Object.values(DATA.farm.crops)[0].yield += 1'), "farm"],
  ["武器欄位打錯字", (t) => t.replace("dmg: 4, rate: 3.2,", "dmg: 4, rtae: 3.2,")],
  ["怪物池放了不存在的怪", (t) => t.replace('pool: ["slime", "slime",', 'pool: ["slmie", "slime",')],
  ["Boss 招式打錯", (t) => t.replace('patterns: ["slam",', 'patterns: ["slamm",')],
  ["AI 不存在", (t) => t.replace('ai: "kite", touch: 1, coins: 1, shot', 'ai: "kitee", touch: 1, coins: 1, shot')],
  ["顏色格式錯", (t) => t.replace('color: "#ffd25a", dmg: 4', 'color: "yellow", dmg: 4')],
  ["數字超出範圍", (t) => t.replace("dmg: 4, rate: 3.2,", "dmg: 4, rate: 0,")],
  ["召喚池放了不存在的怪", (t) => t.replace('summon: ["slime", "slime", "sporecap"]', 'summon: ["slime", "ghost"]')],
  ["開局武器不存在", (t) => t.replace('start: { weapon: "pistol"', 'start: { weapon: "pistl"')],
  ["aiCfg 參數名稱打錯", (t) => t.replace('ai: "charge", touch: 2, coins: 2 }', 'ai: "charge", touch: 2, coins: 2, aiCfg: { dashSped: 600 } }')],
  ["稀有遺物旗標型別錯誤", change('DATA.relics.soul.rare = "true"'), "relics.soul：rare"],
  ["牌堆權重為零", change("DATA.relics.soul.w = 0"), "relics.soul：w"],
  ["牌堆權重不是有限數", change("DATA.relics.soul.w = Infinity"), "relics.soul：w"],
  ["稀有抽取機率超出範圍", change("DATA.amp2.soul.gate = 1.1"), "amp2.soul：gate"],
  ["流浪商人販賣稀有遺物", change('DATA.relics[DATA.merchant.lists.find(l => l.kind === "r").ids[0]].rare = true'), "merchant.lists["],
  ["投影旗標型別錯誤", change("DATA.bosses[5].proj = 1"), "bosses.5：proj"],
  ["缺少投影設定", change("delete DATA.rift.proj"), "rift.proj："],
  ["投影數量不是整數", change("DATA.rift.proj.n = 2.5"), "rift.proj.n"],
  ["真身切換間隔為零", change("DATA.rift.proj.swap = 0"), "rift.proj：swap"],
  ["投影傷害倍率是負數", change("DATA.rift.proj.fake = -0.1"), "rift.proj：fake"],
  ["投影轉階段順序錯誤", change("DATA.rift.proj.phaseAt = [0.25, 0.75]"), "rift.proj.phaseAt"],
  ["投影法則名稱打錯", change('DATA.rift.proj.phaseRules[0] = ["warp"]'), "rift.proj.phaseRules[0]"],
  ["投影招式名稱打錯", change('DATA.rift.proj.patterns[0] = ["riing"]'), "rift.proj.patterns[0]"],
  ["投影招式組是空的", change("DATA.rift.proj.patterns = []"), "rift.proj.patterns"],
];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_data_")); let bad = 0;
const run = (file) => spawnSync(process.execPath, [path.join(R, "tools", "check_data.js"), file], { encoding: "utf8" });
const okFile = path.join(dir, "ok.js"); fs.writeFileSync(okFile, src);
if (run(okFile).status !== 0) { console.log("✗ 原本的 data.js 就沒通過"); bad++; }
cases.forEach(([name, f, expected], i) => {
  const t = f(src); if (t === src) { console.log(`✗ ${name}：測試字串在 data.js 找不到（data.js 改過了？更新這個測試）`); bad++; return; }
  const file = path.join(dir, `c${i}.js`); fs.writeFileSync(file, t);
  const r = run(file), msg = r.stdout.split("\n").find(l => l.startsWith("✗ " + (expected ?? "")));
  if (r.status !== 1 || !msg) { console.log(`✗ ${name}：檢查工具未回報預期錯誤\n${r.stderr || r.stdout}`); bad++; }
  else console.log(`✓ ${name}：${msg.slice(2, 90)}`);
});
fs.rmSync(dir, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
