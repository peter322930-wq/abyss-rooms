// 12-16 難度平衡實測啟動器：開無頭 Edge 跑 tests/diff_sim.html，印出摘要。
//   node tests/diff_sim.js diff=normal runs=5 [str=0] [endless=1] [pick=cur|elite|ext] [old=1] [seed=1] [maxt=1500]
//   也可以一次跑多組：node tests/diff_sim.js --matrix normal,hard,hell runs=4
// 只能比相對難度；自動玩家不等於真人。結果存 tests/_sim_out/*.json。
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const R = path.join(__dirname, "..");
const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find((p) => fs.existsSync(p));
if (!edge) { console.log("找不到 Edge"); process.exit(1); }
const args = process.argv.slice(2), kv = {}; let matrix = null;
for (let i = 0; i < args.length; i++) { if (args[i] === "--matrix") matrix = args[++i].split(","); else { const m = /^(\w+)=(.*)$/.exec(args[i]); if (m) kv[m[1]] = m[2]; } }
const outDir = path.join(__dirname, "_sim_out"); fs.mkdirSync(outDir, { recursive: true });
function one(p) {
  const q = new URLSearchParams(p).toString();
  const url = "file:///" + path.join(R, "tests", "diff_sim.html").replace(/\\/g, "/") + "?" + q;
  const r = spawnSync(edge, ["--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--virtual-time-budget=3000000", "--dump-dom", url], { encoding: "utf8", timeout: 1800000, maxBuffer: 64 << 20 });
  const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || "");
  if (!m || m[1].trim() === "running") return { error: "沒拿到結果（逾時或瀏覽器提早結束）", params: p };
  return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
}
function summ(j) {
  if (j.error) return j.error;
  const rs = j.runs, n = rs.length, avg = (f) => (rs.reduce((s, x) => s + f(x), 0) / n);
  const hitsB = rs.reduce((s, x) => s + x.hitBullet, 0), hitsC = rs.reduce((s, x) => s + x.hitContact, 0);
  return `${j.old ? "[改版前] " : ""}${j.diff}${j.endless ? " 無盡" : ""} 強度${j.str0} pick=${j.pick}：${n} 局，平均到第 ${avg((x) => x.depth).toFixed(2)} 層（最深 ${Math.max(...rs.map((x) => x.depth))}）、存活 ${avg((x) => x.t).toFixed(0)} 秒、擊殺 ${avg((x) => x.kills).toFixed(0)}、通關 ${rs.filter((x) => x.win).length}、逾時 ${rs.filter((x) => x.why !== "死亡").length}、被彈打 ${hitsB}／碰撞 ${hitsC}、錯誤 ${j.nErrors}（${(j.ms / 1000).toFixed(0)} 秒）`;
}
const list = matrix ? matrix.map((d) => ({ ...kv, diff: d })) : [kv];
for (const p of list) { const j = one(p); const f = path.join(outDir, `${Object.entries(p).map(([k, v]) => k + v).join("_")}.json`); fs.writeFileSync(f, JSON.stringify(j)); console.log(summ(j)); }
