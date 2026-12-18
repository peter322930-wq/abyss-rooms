// 12-18 R2 大廳／田園／工坊：開無頭瀏覽器走一圈、截圖到 _shots/r2_*.png，順便檢查頁面有沒有錯誤
// 用法：先開本機伺服器（python -I server\dev_server.py 8765），再 node tests\hub_r2_shot.cjs [網址]
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8765/index.html?lang=zh", PORT = 9339;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_r2_"));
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
    const st = await ev(`__abyss.G.state`); ok(st === "lobby", "在大廳（state=" + st + "）");
    const H = `__hub.HUB`;
    await ev(`(() => { ${H}.room = "main"; ${H}.x = 480; ${H}.y = 470; ${H}.fade = 0; })()`); await shot("r2_hub_a.png");
    await ev(`(() => { ${H}.x = 760; ${H}.y = 330; })()`); await shot("r2_hub_b.png");
    // 走到左門 → 田園
    await ev(`(() => { ${H}.x = 60; ${H}.y = 284; ${H}.tgt = { x: 0, y: 284 }; })()`); await sleep(1200);
    ok(await ev(`${H}.room`) === "farm", "從大廳左門走進田園（room=" + await ev(`${H}.room`) + "）");
    await ev(`(() => { ${H}.fade = 0; ${H}.x = 1100; ${H}.y = 330; })()`); await shot("r2_farm_a.png");
    await ev(`(() => { ${H}.x = 300; ${H}.y = 330; })()`); await shot("r2_farm_b.png");
    await ev(`(() => { ${H}.x = 1300; ${H}.y = 332; ${H}.tgt = { x: 1360, y: 332 }; })()`); await sleep(1200);
    ok(await ev(`${H}.room`) === "main", "從田園右門回大廳");
    await ev(`(() => { ${H}.x = 900; ${H}.y = 284; ${H}.tgt = { x: 960, y: 284 }; })()`); await sleep(1200);
    ok(await ev(`${H}.room`) === "work", "從大廳右門走進工坊");
    await ev(`(() => { ${H}.fade = 0; ${H}.x = 200; ${H}.y = 340; })()`); await shot("r2_work_a.png");
    await ev(`(() => { ${H}.x = 1100; ${H}.y = 330; })()`); await shot("r2_work_b.png");
    // 碰撞：往熔爐走會被擋住
    await ev(`(() => { ${H}.x = 200; ${H}.y = 300; ${H}.tgt = { x: 200, y: 150 }; })()`); await sleep(1500);
    ok(await ev(`${H}.y`) > 220, "走不進熔爐（y=" + Math.round(await ev(`${H}.y`)) + "）");
    // NPC：大廳每個 NPC 走得到、靠近會被偵測
    await ev(`__hub.go("main", 480, 470)`); await sleep(300);
    const npcs = await ev(`(() => { const out = []; for (const id of ["diff","char","art","up","more","ench","armor","shop"]) { out.push(id); } return out; })()`);
    const SPOT = { diff: [196, 262], char: [220, 500], art: [748, 300], up: [872, 494], more: [322, 186], ench: [300, 336], armor: [630, 196], shop: [620, 470] };
    for (const id of npcs) {
      const r = await ev(`new Promise((res) => { const H = __hub.HUB; document.querySelector(".hubModal .hubHead button")?.click(); H.fade = 0; H.tgt = null; H.x = ${SPOT[id][0]}; H.y = ${SPOT[id][1]}; setTimeout(() => res(H.near ? H.near.id : "none"), 400); })`);
      ok(r === id, `站在 ${id} 前面會被偵測（near=${r}）`);
    }
    // 點擊走過去（沒有尋路，從營火下面走得到的幾個）
    for (const id of ["char", "shop", "up", "diff"]) {
      const r = await ev(`new Promise((res) => { const H = __hub.HUB; document.querySelector(".hubModal .hubHead button")?.click(); H.x = 480; H.y = 470; const n = { diff:[196,212], char:[220,452], up:[872,444], shop:[664,468] }["${id}"]; H.tgt = { x: n[0], y: n[1] + 30, npc: { id: "${id}" } }; setTimeout(() => res(document.querySelector(".hubModal h3")?.textContent || "none"), 4000); })`);
      ok(r !== "none", `點 ${id} 會走過去打開視窗（${r}）`);
    }    await ev(`(() => { document.querySelector(".hubModal .hubHead button")?.click(); __hub.HUB.x = 480; __hub.HUB.y = 300; __hub.HUB.tgt = { x: 480, y: 190 }; })()`); await sleep(2500);
    ok(await ev(`!!document.querySelector(".hubModal")`), "走到魔法陣會跳出出發視窗");
    ok(errs.length === 0, "頁面沒有錯誤" + (errs.length ? "：" + errs.slice(0, 3).join(" | ") : ""));
  } catch (e) { fail++; console.log("FAIL " + e.message); }
  ch.kill(); console.log(fail ? `✗ ${fail} 項失敗` : "✓ 全部通過"); process.exit(fail ? 1 : 0);
})();
