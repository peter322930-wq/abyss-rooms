// 手機觸控測試：暫停介面點遺物 → 說明窗要跳出來並留著（12-07 主人回報手機點了不會跳）。
// 用無頭 Chrome＋CDP 送「真正的觸控」（Input.dispatchTouchEvent），瀏覽器會自己補發 click，跟手機一樣。
// 用法：先開本機開發伺服器（python -I server\dev_server.py 8765），再 node tests\tap_relic_test.cjs [網址]
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8765/index.html?lang=zh", PORT = 9337;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_tap_"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const ch = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--mute-audio", "--remote-debugging-port=" + PORT, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
  let fail = 0;
  try {
    let tabs = null; for (let i = 0; i < 40 && !tabs; i++) { await sleep(250); try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { } }
    const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let seq = 0; const wait = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((r) => { const id = ++seq; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expr) => { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval error"); return r.result?.result?.value; };
    const tap = async (x, y) => { await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] }); await sleep(60); await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
    await cdp("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: "landscapePrimary", angle: 90 } });
    await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await cdp("Page.enable"); await cdp("Page.navigate", { url: URL0 });
    for (let i = 0; i < 60; i++) { await sleep(250); if (await ev("!!(window.__abyss && __abyss.state)").catch(() => false)) break; }
    await sleep(1500);
    // 開一局、給幾個遺物（含重複的），再打開暫停介面
    const ids = await ev(`(() => { const A = __abyss; A.startRun(); const ks = Object.keys(DATA.relics).filter((k) => !DATA.relics[k].noGift).slice(0, 9); for (const k of ks) A.giveRelic(k); A.giveRelic(ks[0]); return ks.length; })()`);
    await sleep(600);
    for (let i = 0; i < 3 && (await ev(`document.body.classList.contains("btntut")`)); i++) { await tap(422, 195); await sleep(700); }   // 第一次玩會先跳按鍵說明，點一下關掉
    for (let i = 0; i < 3 && (await ev("__abyss.state")) !== "pause"; i++) { const r = await ev(`(() => { const el = document.getElementById("bPause"), b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, getComputedStyle(el).display]; })()`); if (i) console.log("bPause at", r.join(",")); await tap(r[0], r[1]); await sleep(600); }
    const st = await ev("__abyss.state"); console.log("state:", st, "relics given:", ids);
    const rects = await ev(`[...document.querySelectorAll("#pauseRelics .relicBtn")].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2), b.title]; })`);
    console.log("relic buttons:", rects.length);
    if (st !== "pause" || !rects.length) { console.log("FAIL: 進不了暫停介面或沒有遺物按鈕"); fail++; }
    // 每個遺物都點一次：說明窗要打開、0.9 秒後還開著、名字要對；再點 ✕ 關掉
    for (const [x, y, title] of rects) {
      await tap(x, y); await sleep(120); const open1 = await ev(`!document.getElementById("relicInfo").hidden`);
      await sleep(800); const open2 = await ev(`!document.getElementById("relicInfo").hidden`), name = await ev(`document.getElementById("riName").textContent`);
      const ok = open1 && open2 && name === title; if (!ok) fail++;
      console.log((ok ? "ok  " : "FAIL") + ` tap (${x},${y}) ${title}: 剛點完=${open1} 0.9秒後=${open2} 顯示=${name}`);
      const xr = await ev(`(() => { const b = document.getElementById("riX").getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
      await tap(xr[0], xr[1]); await sleep(900);
      if (await ev(`!document.getElementById("relicInfo").hidden`)) { fail++; console.log("FAIL: 點 ✕ 關不掉 " + title); await ev(`document.getElementById("relicInfo").hidden = true`); }
    }
    // 點說明窗外面的暗色背景也要能關（開著超過一下子之後）
    if (rects.length) { const [x, y, title] = rects[0]; await tap(x, y); await sleep(1000); await tap(20, 380); await sleep(500); const still = await ev(`!document.getElementById("relicInfo").hidden`); if (still) fail++; console.log((still ? "FAIL" : "ok  ") + " 點背景關閉 " + title); }
    ws.close();
  } catch (e) { fail++; console.log("ERROR", e.message); }
  ch.kill(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { }
  console.log(fail ? `FAILED (${fail})` : "ALL OK"); process.exit(fail ? 1 : 0);
})();
