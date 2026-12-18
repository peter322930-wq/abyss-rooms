// 12-08 game-speed check: does game time (R.t) run faster than real time after one long frame? (headless Chrome + CDP)
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8765/index.html?lang=zh", PORT = 9338;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "abyss_spd_"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const ch = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--mute-audio", "--remote-debugging-port=" + PORT, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
  let bad = 0;
  try {
    let tabs = null; for (let i = 0; i < 40 && !tabs; i++) { await sleep(250); try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch { } }
    const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let seq = 0; const wait = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
    const cdp = (method, params = {}) => new Promise((r) => { const id = ++seq; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expr) => { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval error"); return r.result?.result?.value; };
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.enable"); await cdp("Page.navigate", { url: URL0 });
    for (let i = 0; i < 60; i++) { await sleep(250); if (await ev("!!(window.__abyss && __abyss.state)").catch(() => false)) break; }
    await sleep(1500);
    await ev(`(() => { localStorage.setItem("abyss_btntut", "1"); __abyss.startRun(); })()`); await sleep(800);
    for (let i = 0; i < 4 && (await ev("__abyss.state")) !== "play"; i++) { await cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: 640, y: 360, button: "left", clickCount: 1 }); await cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: 640, y: 360, button: "left", clickCount: 1 }); await sleep(700); }
    console.log("state:", await ev("__abyss.state"));
    // rAF rate of this browser
    const hz = await ev(`new Promise((res) => { let n = 0, t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / 2)); }; requestAnimationFrame(f); })`);
    const measure = async (secs) => { const a = await ev("[performance.now(), __abyss.R.t]"); await sleep(secs * 1000); const b = await ev("[performance.now(), __abyss.R.t, __abyss.state]"); return { speed: +((b[1] - a[1]) / ((b[0] - a[0]) / 1000)).toFixed(2), state: b[2] }; };
    const m1 = await measure(5); console.log("rAF", hz, "Hz | before any long frame: game speed x" + m1.speed, m1.state);
    await ev(`(() => { const t = performance.now(); while (performance.now() - t < 60) { } })()`); await sleep(500);
    const m2 = await measure(5); console.log("after ONE 60ms frame:      game speed x" + m2.speed, m2.state);
    const m3 = await measure(5); console.log("5 s later:                  game speed x" + m3.speed, m3.state);
    for (const m of [m1, m2, m3]) if (m.state === "play" && (m.speed > 1.1 || m.speed < 0.9)) bad++;
    ws.close();
  } catch (e) { bad++; console.log("ERROR", e.message); }
  ch.kill(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { }
  console.log(bad ? `FAILED (${bad})` : "ALL OK"); process.exit(bad ? 1 : 0);
})();
