// 12-18 成就展示廳：從大廳樓梯口走下去、牆上成就牌靠近／互動、獎盃台、點擊繞路、走回大廳；截圖到 _shots/hall_*.png
// 用法：先開本機伺服器（python -I server\dev_server.py 8765），再 node tests\hall_shot.cjs [網址]
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8765/index.html?lang=zh", PORT = 9344;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_spots_"));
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
    const SP = [["farm", "f_seed", 70, 326, "種子櫃"], ["farm", "f_altar", 1236, 372, "靈花祭壇"], ["work", "w_furnace", 204, 256], ["work", "w_draft", 760, 384], ["work", "w_show", 1070, 310], ["work", "w_store", 168, 425, "倉庫"], ["work", "w_lift", 880, 430]];
    for (const [room, id, x, y, want = "準備中"] of SP) {
      await ev(`(() => { ${close}; __hub.go("${room}", ${x}, ${y}); })()`); await sleep(350);
      const n = await ev(`${H}.near ? ${H}.near.id : "none"`), px = Math.round(await ev(`${H}.x`)), py = Math.round(await ev(`${H}.y`)); await key("e"); await sleep(250);
      const t = await ev(`document.querySelector(".hubModal h3")?.textContent || "none"`);
      ok(n === id && t.includes(want), `${room}/${id}：站 (${px},${py}) 會偵測、按 E 打開（near=${n}、${t}）`);
    }
    await ev(close); await ev(`__hub.go("work", 760, 384)`); await sleep(800); await shot("spots_work.png");    ok(errs.length === 0, "頁面沒有錯誤" + (errs.length ? "：" + errs.slice(0, 3).join(" | ") : ""));
  } catch (e) { fail++; console.log("FAIL " + e.message); }
  ch.kill(); console.log(fail ? `✗ ${fail} 項失敗` : "✓ 全部通過"); process.exit(fail ? 1 : 0);
})();
