// 12-18 田園（階段 B）本機版實測：園丁送種子 → 種下 → 長大 → 收成 → 開墾 → 靈花祭壇換遺物 → 種子櫃 → 點後排的田會繞過前排走過去；截圖到 _shots/farm_*.png
// 用法：先開本機伺服器（python -I server\dev_server.py 8765），再 node tests\farm_shot.cjs [網址]
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8765/index.html?lang=zh", PORT = 9346;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_farm_"));
const OUT = path.join(__dirname, "..", "_shots");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const ch = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--mute-audio", "--remote-debugging-port=" + PORT, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
  let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? "ok   " : "FAIL ") + m); };
  try {
    let tabs = null; for (let i = 0; i < 40 && !tabs; i++) { await sleep(250); try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { } }
    const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let seq = 0; const wait = new Map(), errs = []; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails?.exception?.description || "error"); };
    const cdp = (method, params = {}) => new Promise((r) => { const id = ++seq; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expr) => { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval error"); return r.result?.result?.value; };
    await cdp("Runtime.enable"); await cdp("Page.enable");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 768, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: URL0 });
    for (let i = 0; i < 80; i++) { await sleep(250); if (await ev("!!(window.__hub && window.__abyss && __abyss.G && __abyss.G.state)").catch(() => false)) break; }
    await sleep(1500);
    await ev(`(() => { document.body.classList.remove("btntut"); for (const el of document.querySelectorAll(".tutBox,#btnTut,.modal")) el.style.display = "none"; if (__abyss.G.state !== "lobby") __abyss.setState?.("lobby"); })()`).catch(() => { });
    const shot = async (name) => { await sleep(700); const r = await cdp("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(OUT, name), Buffer.from(r.result.data, "base64")); console.log("     截圖 _shots/" + name); };
    const H = `__hub.HUB`, M = `__hub.meta`, close = `document.querySelector(".hubModal .hubHead button")?.click()`;
    const key = (k) => ev(`dispatchEvent(new KeyboardEvent("keydown", { code: "Key${k.toUpperCase()}", key: "${k}" }))`);
    const title = () => ev(`document.querySelector(".hubModal h3")?.textContent || "none"`);
    const btn = (txt) => ev(`(() => { const b = [...document.querySelectorAll(".hubModal button")].find((b) => b.textContent.includes(${JSON.stringify(txt)})); if (b) b.click(); return !!b; })()`);
    const at = async (x, y) => { await ev(`(() => { ${close}; __hub.go("farm", ${x}, ${y}); })()`); await sleep(400); };
    const click = (gx, gy) => ev(`(() => { const c = document.getElementById("game"), r = c.getBoundingClientRect(), x = r.left + (${gx} - ${H}.camX) / 800 * r.width, y = r.top + (${gy} - ${H}.camY) / 480 * r.height;
      c.dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y, bubbles: true, pointerType: "mouse" })); })()`);
    await ev(`${M}.farm = undefined; ${M}.crystals = 0; ${M}.merch = { day: "", got: [], bag: [] }`);
    // 1 園丁送種子
    await at(624, 286); await sleep(1200);
    ok(await ev(`JSON.stringify(${M}.farm?.seeds)`) === '{"bell":2,"grain":2}', "第一次進田園：自動拿到新手種子 鈴光草 ×2、金穗 ×2");
    ok(await ev(`${H}.near?.id`) === "gard", "站在園丁後面（跟後排田重疊的地方）也是偵測到園丁（near=" + await ev(`${H}.near?.id`) + "）");
    await key("e"); await sleep(250);
    ok((await title()).includes("園丁"), "園丁：按 E 打開");
    ok(!(await btn("領新手種子")), "領過就不再出現按鈕");
    await ev(`__hub.HUB.giftTry = false; ${M}.farm.gift = 0; ${M}.farm.seeds = {}`); await at(1056, 494); await key("e"); await sleep(250);
    ok(await btn("領新手種子"), "上鎖的田的視窗也有領新手種子的按鈕"); await sleep(400);
    ok(await ev(`JSON.stringify(${M}.farm.seeds)`) === '{"bell":2,"grain":2}', "從上鎖的田領到種子");
    // 2 種下
    await at(160, 494); ok(await ev(`${H}.near?.id`) === "plot0", "站在第 1 塊田前面會偵測到");
    await shot("farm_empty.png");
    await key("e"); await sleep(250); ok((await title()).includes("田地"), "空田：按 E 打開種子選單");
    ok(await btn("種下"), "點「種下」"); await sleep(300);
    ok(await ev(`${M}.farm.plots[0]?.c`) === "bell" && await ev(`${M}.farm.seeds.bell`) === 1, "第 1 塊田種了鈴光草、種子剩 1");
    await ev(close); await ev(`${M}.farm.plots[0].t -= 300`); await sleep(200); await shot("farm_growing.png");
    // 3 長好 → 收成
    await ev(`${M}.farm.plots[0].t -= 400`); await at(160, 494); await shot("farm_ready.png");
    await key("e"); await sleep(400);
    ok(await ev(`${M}.farm.bag.bell`) === 2 && await ev(`${M}.farm.seeds.bell`) === 2 && await ev(`${M}.farm.plots[0]`) === null, "收成：倉庫 鈴光草 ×2、種子還 1 顆");
    // 4 開墾
    await at(1056, 494); await key("e"); await sleep(250);
    ok(await btn("開墾第 5 塊田"), "第 5 塊（上鎖）：有開墾按鈕");
    await ev(`${M}.crystals = 600`); await sleep(100); await btn("開墾第 5 塊田"); await sleep(150); await btn("確定花"); await sleep(300);
    ok(await ev(`${M}.farm.open`) === 5 && await ev(`${M}.crystals`) === 100, "開墾成功：5 塊田、結晶 600 → 100");
    // 5 靈花祭壇
    await ev(`${M}.farm.bag.slava = 1`); await at(1236, 372); await key("e"); await sleep(250);
    ok((await title()).includes("靈花祭壇"), "靈花祭壇：按 E 打開");
    await shot("farm_altar.png");
    await btn("換這個"); await sleep(150); await btn("確定用"); await sleep(300);
    const mb = await ev(`JSON.stringify(${M}.merch.bag)`); ok(/"a":1/.test(mb) && !(await ev(`${M}.farm.bag.slava`)), "換到遺物、放進包包：" + mb);
    // 6 種子櫃・倉庫
    await at(70, 326); await key("e"); await sleep(250); ok((await title()).includes("種子櫃"), "種子櫃：按 E 打開"); await shot("farm_store.png");
    // 7 一塊田種著靈花（看發光）＋點後排的田繞路走過去
    await ev(`(() => { ${close}; const f = ${M}.farm; f.plots[2] = { c: "slava", t: Date.now() / 1000 - 4000 }; f.plots[3] = { c: "frost", t: Date.now() / 1000 - 600 }; f.plots[1] = { c: "pepper", t: Date.now() / 1000 - 2000 }; })()`);
    await at(500, 496); await shot("farm_full.png");
    await click(384, 240); await sleep(3500);
    ok((await title()).includes("田地") && await ev(`${H}.y`) < 400, "點後排第 7 塊田：繞過前排走過去並打開（停在 y=" + Math.round(await ev(`${H}.y`)) + "）");
    await ev(close);
    // 7b 階段 C 料理鍋：煮 → 帶這道 → 開局吃掉、最大生命 +2
    await ev(`(() => { ${close}; const f = ${M}.farm; f.bag = { bell: 2, grain: 1, crystal: 1 }; f.dish = {}; f.eat = ""; })()`);
    await at(1216, 498); ok(await ev(`${H}.near?.id`) === "f_pot", "站在料理鍋前面會偵測到");
    await key("e"); await sleep(250); ok((await title()).includes("料理鍋"), "料理鍋：按 E 打開");
    ok(await btn("煮 1 份"), "點「煮 1 份」（鈴光湯）"); await sleep(300);
    ok(await ev(`JSON.stringify(${M}.farm.dish)`) === '{"soup":1}' && !(await ev(`${M}.farm.bag.bell`)), "煮好鈴光湯 1 份、用掉 鈴光草 ×2＋金穗 ×1");
    ok(await btn("帶這道"), "點「帶這道」"); await sleep(300);
    ok(await ev(`${M}.farm.eat`) === "soup", "下一局要帶鈴光湯");
    await shot("farm_pot.png");
    await ev(close); await at(1216, 498); await shot("farm_pot_room.png");
    const hp0 = await ev(`(() => { __abyss.startRun(false); return __abyss.G.ME.maxHp; })()`);
    ok(await ev(`__abyss.G.R.dish`) === "soup" && !(await ev(`${M}.farm.dish.soup`)) && await ev(`${M}.farm.eat`) === "", "開局吃掉鈴光湯（存貨歸零、不再帶）");
    await ev(`__abyss.endRun(false, false)`); await sleep(300); await ev(`__abyss.setState("lobby")`);
    const hp1 = await ev(`(() => { __abyss.startRun(false); return __abyss.G.ME.maxHp; })()`);
    ok(hp0 === hp1 + 2, `吃了料理的那局最大生命多 2（${hp0} vs ${hp1}）`);
    await ev(`__abyss.endRun(false, false)`); await sleep(300); await ev(`__abyss.setState("lobby")`);
    // 12-18 金穗麵包＝這局自動攻擊：有怪時不按鍵也會開火；沒吃就不會
    const autoTry = (eat) => ev(`(() => { ${close}; const f = ${M}.farm; f.dish = ${eat ? "{ bread: 1 }" : "{}"}; f.eat = ${eat ? '"bread"' : '""'}; const A = __abyss; A.startRun(false); A.setAuto(); const P = A.G.ME; const e = A.spawn(Object.keys(DATA.enemies)[0], P.x + 120, P.y); e.hp = e.maxHp = 99999; let shots = 0; for (let i = 0; i < 90; i++) { const was = P.fireT; A.step(1 / 60); if (P.fireT > was) shots++; } return JSON.stringify({ auto: !!P.autoFire, fire: !!P.inp.fire, shots }); })()`);
    const a1 = JSON.parse(await autoTry(true)); await ev(`__abyss.endRun(false, false)`); await sleep(300); await ev(`__abyss.setState("lobby")`);
    const a0 = JSON.parse(await autoTry(false)); await ev(`__abyss.endRun(false, false)`); await sleep(300); await ev(`__abyss.setState("lobby")`);
    ok(a1.auto && a1.fire && a1.shots > 0, `吃金穗麵包：不按鍵也自動開火（${JSON.stringify(a1)}）`);
    ok(!a0.auto && !a0.fire && a0.shots === 0, `沒吃：不按鍵不會開火（${JSON.stringify(a0)}）`);
    // 8 局內掉種子 → 倒下也帶回 → 結算畫面有一行
    const s0 = await ev(`(${M}.farm.seeds.bell || 0) + (${M}.farm.seeds.grain || 0)`);
    await ev(`(() => { ${close}; __abyss.startRun(false); const A = __abyss, R = A.G.R; R.floor = 1; R.depth = 1; for (let i = 0; i < 9; i++) A.farmSeedRoll(true); return JSON.stringify(R.seeds); })()`);
    const rs = JSON.parse(await ev(`JSON.stringify(__abyss.G.R.seeds || {})`)); const crop = (rs.bell || 0) + (rs.grain || 0);
    ok(crop === 4 && !rs.slava && !rs.mush, "打倒王 9 次：作物種子封頂 4 顆（第 1 層），只有第 1 關的種類：" + JSON.stringify(rs));
    await ev(`__abyss.endRun(false, false)`); await sleep(400);
    ok(await ev(`(${M}.farm.seeds.bell || 0) + (${M}.farm.seeds.grain || 0)`) === s0 + 4, "倒下也帶回 4 顆種子（本機存檔）");
    ok(/帶回種子/.test(await ev(`document.getElementById("overBody").textContent`)), "結算畫面有「帶回種子」");
    await shot("farm_over.png");
    await ev(`(() => { const R = { daily: "2026-12-18", floor: 1, depth: 1 }; const old = __abyss.G.R; __abyss.G.R = R; __abyss.farmSeedRoll(true); const n = Object.keys(R.seeds || {}).length; __abyss.G.R = old; return n; })()`).then((n) => ok(n === 0, "每日挑戰不掉種子"));
    ok(errs.length === 0, "頁面沒有錯誤" + (errs.length ? "：" + errs.slice(0, 3).join(" | ") : ""));
  } catch (e) { fail++; console.log("FAIL " + e.message); }
  ch.kill(); console.log(fail ? `✗ ${fail} 項失敗` : "✓ 全部通過"); process.exit(fail ? 1 : 0);
})();
