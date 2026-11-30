// 11-30 確認 tools/check_data.js 真的會擋下常見錯誤：每個案例複製一份 data.js、故意弄壞一處，檢查工具必須失敗
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const R = path.join(__dirname, ".."), src = fs.readFileSync(path.join(R, "data.js"), "utf8");
const cases = [
  ["武器欄位打錯字", (t) => t.replace("dmg: 4, rate: 3.2,", "dmg: 4, rtae: 3.2,")],
  ["怪物池放了不存在的怪", (t) => t.replace('pool: ["slime", "slime",', 'pool: ["slmie", "slime",')],
  ["Boss 招式打錯", (t) => t.replace('patterns: ["slam",', 'patterns: ["slamm",')],
  ["AI 不存在", (t) => t.replace('ai: "kite", touch: 1, coins: 1, shot', 'ai: "kitee", touch: 1, coins: 1, shot')],
  ["顏色格式錯", (t) => t.replace('color: "#ffd25a", dmg: 4', 'color: "yellow", dmg: 4')],
  ["數字超出範圍", (t) => t.replace("dmg: 4, rate: 3.2,", "dmg: 4, rate: 0,")],
  ["召喚池放了不存在的怪", (t) => t.replace('summon: ["slime", "slime", "sporecap"]', 'summon: ["slime", "ghost"]')],
  ["開局武器不存在", (t) => t.replace('start: { weapon: "pistol"', 'start: { weapon: "pistl"')],
  ["aiCfg 參數名稱打錯", (t) => t.replace('ai: "charge", touch: 2, coins: 2 }', 'ai: "charge", touch: 2, coins: 2, aiCfg: { dashSped: 600 } }')],
];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_data_")); let bad = 0;
const run = (file) => spawnSync(process.execPath, [path.join(R, "tools", "check_data.js"), file], { encoding: "utf8" });
const okFile = path.join(dir, "ok.js"); fs.writeFileSync(okFile, src);
if (run(okFile).status !== 0) { console.log("✗ 原本的 data.js 就沒通過"); bad++; }
cases.forEach(([name, f], i) => {
  const t = f(src); if (t === src) { console.log(`✗ ${name}：測試字串在 data.js 找不到（data.js 改過了？更新這個測試）`); bad++; return; }
  const file = path.join(dir, `c${i}.js`); fs.writeFileSync(file, t);
  const r = run(file); if (r.status === 0) { console.log(`✗ ${name}：檢查工具沒抓到`); bad++; } else console.log(`✓ ${name}：${(r.stdout.split("\n").find((l) => l.startsWith("✗")) || "").slice(2, 90)}`);
});
fs.rmSync(dir, { recursive: true, force: true });
process.exit(bad ? 1 : 0);