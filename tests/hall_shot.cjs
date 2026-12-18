// 12-18 成就展示廳：從大廳樓梯口走下去、牆上成就牌靠近／互動、獎盃台、點擊繞路、走回大廳；截圖到 _shots/hall_*.png
// 用法：先開本機伺服器（python -I server\dev_server.py 8765），再 node tests\hall_shot.cjs [網址]
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8765/index.html?lang=zh", PORT = 9341;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_hall_"));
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
    const H = `__hub.HUB`, close = `document.querySelector(".hubModal .hubHead button")?.click()`;
    const click = async (gx, gy) => {   // 點遊戲座標（換算成畫面座標再用滑鼠點）
      return ev(`(() => { const c = document.getElementById("game"), r = c.getBoundingClientRect(), x = r.left + (${gx} - ${H}.camX) / 800 * r.width, y = r.top + (${gy} - ${H}.camY) / 480 * r.height;
        c.dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y, bubbles: true, pointerType: "mouse" })); return [Math.round(x), Math.round(y), r.width, r.height]; })()`);
    };
    const key = (k) => ev(`dispatchEvent(new KeyboardEvent("keydown", { code: "Key${k.toUpperCase()}", key: "${k}" }))`);
    ok(await ev(`__abyss.G.state`) === "lobby", "在大廳");
    // 假資料：一些成就拿到了（拿到但還沒來看的會顯示「新」）
    await ev(`(() => { const m = __hub.meta; m.runs = 12; m.wins = 3; m.best = 9; m.stats = Object.assign(m.stats || {}, { kills: 4200, elites: 60, bosses: 14, dmg: 900000, chests: 120, coins: 30000, time: 3 * 3600 + 600 }); localStorage.setItem("abyss_hall_seen", "[]"); })()`);
    const I0 = await ev(`(() => { const I = __hub.hall(); return { total: I.total, nw: I.nw, gs: I.gs.length }; })()`);
    ok(I0.gs === 10 && I0.total > 0 && I0.nw === I0.total, `10 類成就牌、假資料拿到 ${I0.total} 個、全部標成新的（nw=${I0.nw}）`);
    await ev(`(() => { ${H}.room = "main"; ${H}.x = 480; ${H}.y = 470; ${H}.fade = 0; ${H}.tgt = null; })()`); await shot("hall_main_door.png");
    // 從大廳樓梯口走下去
    await ev(`(() => { ${H}.x = 470; ${H}.y = 490; ${H}.tgt = { x: 480, y: 560 }; })()`); await sleep(1200);
    ok(await ev(`${H}.room`) === "hall", "從大廳下面的樓梯口走進成就展示廳（room=" + await ev(`${H}.room`) + "）");
    await ev(`(() => { ${H}.fade = 0; ${H}.x = 640; ${H}.y = 200; })()`); await shot("hall_a.png");
    await ev(`(() => { ${H}.x = 300; ${H}.y = 230; })()`); await shot("hall_b.png");
    await ev(`(() => { ${H}.x = 1000; ${H}.y = 330; })()`); await shot("hall_c.png");
    // 牆上每塊牌子站在前面都會被偵測
    let allNear = true; for (let i = 0; i < 10; i++) {
      const r = await ev(`new Promise((res) => { const H = __hub.HUB; H.tgt = null; H.x = [42, 96, 150, 204, 258, 382, 436, 490, 544, 598][${i}] * 2; H.y = 150; setTimeout(() => res(H.near ? H.near.id : "none"), 250); })`);
      if (r !== "pl" + i) { allNear = false; console.log("     牌子 " + i + " near=" + r); }
    }
    ok(allNear, "10 塊成就牌站在前面都會被偵測");
    await ev(`(() => { ${H}.x = 192; ${H}.y = 150; })()`); await sleep(300); await key("e"); await sleep(300);
    const t1 = await ev(`document.querySelector(".hubModal h3")?.textContent || "none"`);
    ok(t1.includes("戰鬥"), "按 E 打開「戰鬥」成就牌（" + t1 + "）");
    ok(await ev(`document.querySelectorAll(".hubModal .hallA").length`) === 10, "戰鬥牌列出 10 個成就");
    await shot("hall_plaque_modal.png");
    await ev(close); await sleep(200);
    ok(await ev(`__hub.hall().gs[1].nw`) === 0, "看過的成就牌不再顯示「新」");
    // 獎盃台、紀錄石碑、館長
    for (const [id, x, y, word] of [["trophy", 640, 352, "榮譽獎盃"], ["rec", 252, 326, "紀錄石碑"], ["cur", 1040, 300, "伊索"]]) {
      await ev(`(() => { ${close}; ${H}.tgt = null; ${H}.x = ${x}; ${H}.y = ${y}; })()`); await sleep(300);
      const n = await ev(`${H}.near ? ${H}.near.id : "none"`); await key("e"); await sleep(300);
      const t = await ev(`document.querySelector(".hubModal h3")?.textContent || "none"`);
      ok(n === id && t.includes(word), `${id}：靠近會被偵測、按 E 打開（near=${n}、${t}）`);
      if (id === "trophy") { ok(await ev(`document.querySelectorAll(".hubModal .hallG button").length`) === 10, "獎盃視窗有 10 類"); await shot("hall_trophy_modal.png"); }
      if (id === "rec") await shot("hall_rec_modal.png");
    }
    await ev(close); await sleep(200);
    // 走不進獎盃台
    await ev(`(() => { ${H}.x = 640; ${H}.y = 420; ${H}.tgt = { x: 640, y: 250 }; })()`); await sleep(1500);
    ok(await ev(`${H}.y`) > 320, "走不進獎盃台（y=" + Math.round(await ev(`${H}.y`)) + "）");
    // 從獎盃台下面點牆上的牌子：會繞過獎盃台走過去打開
    await ev(`(() => { ${H}.x = 640; ${H}.y = 420; ${H}.tgt = null; })()`); await sleep(400);
    await click(516, 60); await sleep(300); console.log("     點了之後 tgt=" + JSON.stringify(await ev(`${H}.tgt`)) + " 位置=" + Math.round(await ev(`${H}.x`)) + "," + Math.round(await ev(`${H}.y`))); await sleep(5700);
    console.log("     6 秒後位置=" + Math.round(await ev(`${H}.x`)) + "," + Math.round(await ev(`${H}.y`)) + " tgt=" + JSON.stringify(await ev(`${H}.tgt`)));
    const t2 = await ev(`document.querySelector(".hubModal h3")?.textContent || "none"`);
    ok(t2 !== "none", "從獎盃台下面點牆上的牌子會繞路走過去打開（" + t2 + "）");
    await ev(close); await sleep(200);
    // 點上面的拱門走回大廳
    await ev(`(() => { ${H}.x = 640; ${H}.y = 420; ${H}.tgt = null; })()`); await sleep(400);
    await click(640, 60); await sleep(6000);
    ok(await ev(`${H}.room`) === "main", "點拱門會繞過獎盃台走回大廳（room=" + await ev(`${H}.room`) + "）");
    ok(errs.length === 0, "頁面沒有錯誤" + (errs.length ? "：" + errs.slice(0, 3).join(" | ") : ""));
  } catch (e) { fail++; console.log("FAIL " + e.message); }
  ch.kill(); console.log(fail ? `✗ ${fail} 項失敗` : "✓ 全部通過"); process.exit(fail ? 1 : 0);
})();
