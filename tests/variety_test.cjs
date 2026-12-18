// 12-17 玩法多樣性第一批的自動測試：6 個新遺物、8 組遺物組合技、4 種新精英詞綴（plans/variety_plan_20261217.md）
// 用法：先開本機伺服器（python -I server\dev_server.py 8765），再 node tests\variety_test.cjs [網址]
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8765/index.html?lang=zh", PORT = 9338;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_var_"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const ch = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--mute-audio", "--remote-debugging-port=" + PORT, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
  let fail = 0;
  const ok = (cond, msg) => { if (!cond) fail++; console.log((cond ? "ok   " : "FAIL ") + msg); };
  try {
    let tabs = null; for (let i = 0; i < 40 && !tabs; i++) { await sleep(250); try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { } }
    const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let seq = 0; const wait = new Map(), errs = []; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails?.exception?.description || "error"); };
    const cdp = (method, params = {}) => new Promise((r) => { const id = ++seq; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expr) => { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval error"); return r.result?.result?.value; };
    await cdp("Runtime.enable"); await cdp("Page.enable"); await cdp("Page.navigate", { url: URL0 });
    for (let i = 0; i < 60; i++) { await sleep(250); if (await ev("!!(window.__abyss && __abyss.state)").catch(() => false)) break; }
    await sleep(1200);
    await ev(`(() => { const A = __abyss; A.startRun(); A.setState("play"); A.clearRoom(); })()`); await sleep(400);
    // 共用：清空玩家遺物狀態、在玩家右邊放一隻很硬的怪、量一下打 10 點實際扣多少
    const setup = `const A = __abyss, P = A.P; document.body.classList.remove("btntut"); if (A.state !== "play") A.setState("play"); const reset = () => { P.relics = []; P.syn = []; for (const k of ["metro","metroN","opener","steady","steadyT","blank","chainX","soul","soulK","scope","knuckle","piggy","laststand","fork","overheal"]) P[k] = 0; P.dmgMul = 1; P.burn = 0; P.freezeHit = 0; P.inv = 0; A.clearRoom(); };
      const mk = (t = "charger", dx = 120, dy = 0, hp = 1e6) => { const e = A.spawn(t, P.x + dx, P.y + dy); e.hp = e.maxHp = hp; e.speed = 0; return e; };
      const hit = (e, n = 10) => { const h = e.hp; A.hurt(e, n, true); return Math.round((h - e.hp) * 100) / 100; };`;
    const r1 = await ev(`(() => { ${setup} reset(); const out = {};
      let e = mk(); out.base = hit(e); reset(); P.opener = 1; e = mk(); out.opener = hit(e); e.hp = e.maxHp * 0.5; out.openerLow = hit(e);
      reset(); P.steady = 1; P.steadyT = 1; e = mk(); out.steady = hit(e);
      reset(); P.soul = 1; P.soulK = 500; e = mk(); out.soul = hit(e);
      reset(); P.metro = 1; e = mk(); for (let i = 0; i < 30; i++) hit(e, 1); out.metro = hit(e); out.metroN = P.metroN; P.inv = 0; P.rollT = 0; A.hurtMe(1); out.metroAfter = P.metroN;
      return out; })()`);
    console.log("傷害量測：", JSON.stringify(r1));
    const B = r1.base;
    ok(Math.abs(r1.opener / B - 1.6) < 0.02, `開場重擊：滿血怪傷害 ×1.6（${r1.opener}/${B}）`);
    ok(Math.abs(r1.openerLow / B - 1) < 0.02, `開場重擊：半血怪沒加成（${r1.openerLow}）`);
    ok(Math.abs(r1.steady / B - 1.3) < 0.02, `站樁準星：站著 ×1.3（${r1.steady}）`);
    ok(Math.abs(r1.soul / B - 1.5) < 0.02, `獵魂瓶：上限 ×1.5（${r1.soul}）`);
    ok(Math.abs(r1.metro / B - 1.4) < 0.02 && r1.metroAfter === 0, `節拍器：連打到上限 ×1.4（${r1.metro}），被打到歸零（${r1.metroAfter}）`);
    // 空包彈：第一次被打清彈，同一間房第二次不觸發
    const r2 = await ev(`(() => { ${setup} reset(); P.blank = 1; A.room.blankN = {}; const eb = () => { for (let i = 0; i < 5; i++) A.bullets.push({ x: P.x + 200, y: P.y + i * 10, vx: 0, vy: 0, r: 6, dmg: 1, own: "e", life: 4, hit: new Set(), pierce: 0, bounce: 0 }); };
      eb(); P.inv = 0; P.rollT = 0; A.hurtMe(1); const a = A.bullets.filter((b) => b.own === "e").length; eb(); P.inv = 0; A.hurtMe(1); const b = A.bullets.filter((b) => b.own === "e").length; return [a, b]; })()`);
    ok(r2[0] === 0 && r2[1] >= 5, `空包彈：第一次清掉敵彈（剩 ${r2[0]}），第二次不觸發（剩 ${r2[1]}）`);
    // 殉爆火藥：打倒一隻，旁邊那隻受傷
    const r3 = await ev(`(() => { ${setup} reset(); P.chainX = 1; const a = mk("charger", 120, 0, 5), b = mk("charger", 150, 0, 1e6); const h = b.hp; A.hurt(a, 50, true); return [a.dead, h - b.hp]; })()`);
    ok(r3[0] && r3[1] > 0, `殉爆火藥：旁邊的怪受到 ${Math.round(r3[1] * 10) / 10} 傷害`);
    // 獵魂瓶計數
    const r3b = await ev(`(() => { ${setup} reset(); P.soul = 1; for (let i = 0; i < 3; i++) { const e = mk("charger", 100 + i * 5, 0, 1); A.hurt(e, 50, true); } return P.soulK; })()`);
    ok(r3b === 3, `獵魂瓶：打倒 3 隻記 ${r3b}`);
    // 組合技：撿齊就啟動（冰火反應用熔心護符也算）
    const r4 = await ev(`(() => { ${setup} const out = {}; const S = DATA.synergies;
      for (const id in S) { reset(); for (const n of S[id].need) A.giveRelic(Array.isArray(n) ? n[n.length - 1] : n); out[id] = P.syn.includes(id); }
      reset(); A.giveRelic("lavaheart"); A.giveRelic("frostheart"); out.icefireLava = P.syn.includes("icefire");
      reset(); A.giveRelic("burn"); out.single = P.syn.length === 0; return out; })()`);
    for (const [k, v] of Object.entries(r4)) ok(v, `組合技 ${k}`);
    // 冰火反應：燃燒中的怪被冰凍 → 炸到旁邊（而且不會無限遞迴）
    const r5 = await ev(`(() => { ${setup} reset(); A.giveRelic("burn"); A.giveRelic("frostheart"); const a = mk("charger", 120, 0), b = mk("charger", 160, 0); a.burn = 2; b.burn = 2; const h = b.hp; A.hurt(a, 1, true); return [h - b.hp, a.frozenT > 0]; })()`);
    ok(r5[0] > 0 && r5[1], `冰火反應：旁邊的怪受到 ${Math.round(r5[0] * 10) / 10}、本體被冰凍`);
    // 全距離：中距離至少 +20%
    const r6 = await ev(`(() => { ${setup} reset(); A.giveRelic("scope"); A.giveRelic("knuckle"); const e = mk("charger", 260, 0); e.hp = e.maxHp; P.opener = 0; return hit(e); })()`);
    ok(r6 / B >= 1.19, `全距離：傷害 ≥ ×1.2（${r6}）`);
    // 疾影：翻滾後無敵時間變長
    const r7 = await ev(`(() => { ${setup} reset(); A.giveRelic("roll"); A.giveRelic("boots"); P.rollCdT = 0; P.inv = 0; A.roll(); return [P.inv, P.rollT]; })()`);
    ok(r7[0] >= r7[1] + 0.29, `疾影：翻滾無敵 ${r7[0]} ≥ 翻滾 ${r7[1]}＋0.3`);
    // 精英詞綴
    const r8 = await ev(`(() => { ${setup} reset(); const n0 = A.enemies.length; const e = mk("charger", 140, 0, 100); e.elite = ["twin"]; e.twin = 1; A.hurt(e, 55, false); A.hurt(e, 0.01, true); const tw = A.enemies.filter((q) => q.twinOf === e.id);
      reset(); const g = mk("charger", 140, 0, 1e6); g.elite = ["guard"]; g.guard = 1; const o = mk("charger", 200, 0); o.hp = o.maxHp = 1e6; P.opener = 0; const h = o.hp; A.hurt(o, 10, true); const gd = h - o.hp;
      return { twins: tw.length, twinHp: tw[0] ? Math.round(tw[0].maxHp) : 0, guard: gd }; })()`);
    ok(r8.twins === 1 && r8.twinHp === 40, `分身：半血分出 1 隻 40% 血的複製體（${r8.twins} 隻、血 ${r8.twinHp}）`);
    ok(Math.abs(r8.guard / B - 0.7) < 0.03 || Math.abs(r8.guard / (B * 1.6) - 0.7) < 0.03, `守護：旁邊的怪受到的傷害 ×0.7（${r8.guard}）`);
    const r9 = await ev(`(() => { ${setup} reset(); A.temps.length = 0; const e = mk("charger", 160, 0); e.elite = ["ember"]; e.ember = 1; e.burnImm = true; for (let i = 0; i < 6; i++) { e.x += 40; A.step(0.2); } const lava = A.temps.filter((t) => t.kind === "lava").length;
      reset(); A.temps.length = 0; const s = mk("charger", 250, 0); s.elite = ["storm"]; s.storm = 1; s.stormT = 0.01; const x0 = P.x, y0 = P.y, d0 = Math.hypot(s.x - P.x, s.y - P.y); for (let i = 0; i < 6; i++) A.step(0.05); const d1 = Math.hypot(s.x - P.x, s.y - P.y); return { lava, d0: Math.round(d0), d1: Math.round(d1) }; })()`);
    ok(r9.lava >= 2, `火痕：走過留下 ${r9.lava} 格岩漿`);
    ok(r9.d1 < r9.d0 - 20, `磁暴：玩家被拉近（${r9.d0} → ${r9.d1}）`);
    // 獵魂瓶的稀有度：抽 4000 次遺物（用一樣的排除規則），看出現幾次
    const r10 = await ev(`(() => { ${setup} reset(); let soul = 0, n = 0; const ids = Object.keys(DATA.relics).filter((k) => !DATA.relics[k].stage); for (let i = 0; i < 4000; i++) { const ex = A.relicExclude(); const pool = ids.filter((k) => !ex.includes(k)); const w = pool.map((k) => DATA.relics[k].w ?? 2), tot = w.reduce((a, b) => a + b, 0); let x = Math.random() * tot; for (let j = 0; j < pool.length; j++) { x -= w[j]; if (x <= 0) { if (pool[j] === "soul") soul++; break; } } n++; } return [soul, n, ids.length]; })()`);
    const each = 1 / (r10[2] - 8);
    console.log(`獵魂瓶出現率：${r10[0]}/${r10[1]}（${(r10[0] / r10[1] * 100).toFixed(2)}%；一般遺物大約各 ${(each * 100).toFixed(1)}%）`);
    ok(r10[0] / r10[1] < each / 8, `獵魂瓶比一般遺物難拿 8 倍以上`);
    ok(!errs.length, `頁面沒有錯誤${errs.length ? "：" + errs.slice(0, 3).join(" | ") : ""}`);
    ws.close();
  } catch (e) { console.log("FAIL 例外：", e.message); fail++; }
  finally { try { ch.kill(); } catch { } }
  console.log(fail ? `✗ ${fail} 項失敗` : "✓ 全部通過"); process.exit(fail ? 1 : 0);
})();
