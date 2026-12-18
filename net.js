"use strict";
// 12-01 中英切換：連線錯誤訊息照玩家的語言（ABYSS_L 由 game.js 提供）
function netT(s) { return window.ABYSS_L ? window.ABYSS_L(s) : s; }
// 11-29 co-op transport. Room code = PeerJS id "abyssrooms-<CODE>" on the free PeerJS broker (only used to exchange WebRTC
// offers); game data then goes peer-to-peer over a WebRTC data channel. ?nettest=1 swaps in a BroadcastChannel loopback so two
// tabs/iframes of the same origin can be tested without the internet.
(() => {
  const PREFIX = "abyssrooms-";
  const ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
  const LOOP = new URLSearchParams(location.search).get("nettest") === "1";
  // 12-04 測試用：?nettest=1&netlag=150 讓本機回環每則訊息晚 150 毫秒（±20% 抖動）到，模擬真實網路延遲
  const LAG = LOOP ? +(new URLSearchParams(location.search).get("netlag") || 0) : 0;
  let lastT = 0;   // 照順序到；12-05 加 &netshuf=1：不保證順序（模擬現在的不照順序通道）
  const SHUF = LOOP && new URLSearchParams(location.search).get("netshuf") === "1";
  const BW = LOOP ? +(new URLSearchParams(location.search).get("netbw") || 0) * 1024 : 0;   // 12-06 位元組／秒，0＝不限
  let bwQ = 0, bwT = performance.now();
  const bwDrain = () => { const n = performance.now(); bwQ = Math.max(0, bwQ - (n - bwT) / 1000 * BW); bwT = n; };
  const later = (fn) => { if (!LAG) return fn(); let t = performance.now() + LAG * (0.8 + Math.random() * 0.4); if (!SHUF) { t = Math.max(t, lastT); lastT = t; } setTimeout(fn, t - performance.now()); };
  // 12-05 PeerJS 的 json 通道遇到 ≥16300 位元組的訊息會「直接丟掉」（只發一個沒人聽的 error）→ 彈幕多、換房帶地圖時快照整份不見，
  //   房客畫面卡住／跳。大訊息切成每段 5000 字的 {t:"pt"} 分段送，收到端拼回去（舊版客戶端不認得 pt，等於跟以前一樣被丟掉，不會壞）。
  const ENC = new TextEncoder(); let pid = 0;
  function packSend(raw, o) {
    const str = JSON.stringify(o);
    if (str.length <= 5400 || ENC.encode(str).length < 16000) { raw(o); return str.length; }
    const parts = []; let i = 0;
    while (i < str.length) { let j = Math.min(str.length, i + 5000); if (j < str.length) { const c = str.charCodeAt(j); if (c >= 0xDC00 && c <= 0xDFFF) j--; } parts.push(str.slice(i, j)); i = j; }   // 不要把 emoji 的代理對切開
    const id = ++pid; parts.forEach((d, k) => raw({ t: "pt", id, i: k, n: parts.length, d }));
    return str.length;
  }
  function mkAsm() {   // 每條連線一個：把分段拼回原訊息（分段可能不照順序到）
    const m = new Map();
    return (o, deliver) => {
      if (!o || o.t !== "pt") { deliver(o); return; }
      if (typeof o.d !== "string" || !(o.n > 0 && o.n <= 400) || !(o.i >= 0 && o.i < o.n)) return;
      let a = m.get(o.id); if (!a) { a = { n: o.n | 0, got: 0, d: [] }; m.set(o.id, a); if (m.size > 40) m.delete(m.keys().next().value); }
      if (a.d[o.i] === undefined) { a.d[o.i] = o.d; a.got++; }
      if (a.got >= a.n) { m.delete(o.id); let v; try { v = JSON.parse(a.d.join("")); } catch { return; } deliver(v); }
    };
  }
  let peerjsP = null;
  function loadPeerJS() {
    if (window.Peer) return Promise.resolve();
    if (!peerjsP) peerjsP = new Promise((ok, bad) => { const s = document.createElement("script"); s.src = "vendor/peerjs.min.js"; s.onload = ok; s.onerror = () => { peerjsP = null; s.remove(); bad(new Error(netT("載入 PeerJS 失敗"))); }; document.head.appendChild(s); });
    return peerjsP;
  }
  const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };

  // ---- a "link" = one connection: { id, send(obj), close() } ; events via cb.onData(link, obj), cb.onClose(link)
  function loopHost(code, cb) {
    const bc = new BroadcastChannel("abyss-net-" + code), links = new Map();
    bc.onmessage = (ev) => {
      const m = ev.data; if (m.to !== "host") return;
      if (m.kind === "hello") {
        // 12-06 測試用 &netbw=KB/s：模擬房主上傳很慢（手機網路）。所有房客共用同一條上傳＝一個排隊；busy() 回報還沒送出去的位元組
        const post = (x) => { if (links.get(m.from) === link) bc.postMessage({ to: m.from, from: "host", kind: "data", o: x }); };
        const bwSend = (x) => { if (!BW) return post(x); bwDrain(); bwQ += JSON.stringify(x).length; setTimeout(() => post(x), bwQ / BW * 1000); };
        const link = { id: m.from, asm: mkAsm(), send: (o) => packSend(bwSend, o), busy: () => { if (!BW) return 0; bwDrain(); return bwQ; }, close: () => { bc.postMessage({ to: m.from, from: "host", kind: "bye" }); links.delete(m.from); } }; links.set(m.from, link); bc.postMessage({ to: m.from, from: "host", kind: "welcome" }); cb.onConn(link); }
      else if (m.kind === "data") { const l = links.get(m.from); if (l) later(() => { if (links.get(m.from) === l) l.asm(m.o, (o) => cb.onData(l, o)); }); }
      else if (m.kind === "bye") { const l = links.get(m.from); if (l) { links.delete(m.from); cb.onClose(l); } }
    };
    setTimeout(() => cb.onOpen(code), 0);
    return { close() { for (const l of links.values()) l.close(); bc.close(); } };
  }
  function loopJoin(code, cb) {
    const bc = new BroadcastChannel("abyss-net-" + code), me = "g" + Math.random().toString(36).slice(2, 8);
    const asm = mkAsm(), link = { id: "host", send: (o) => packSend((x) => bc.postMessage({ to: "host", from: me, kind: "data", o: x }), o), close: () => { bc.postMessage({ to: "host", from: me, kind: "bye" }); bc.close(); } };
    let ok = false;
    bc.onmessage = (ev) => { const m = ev.data; if (m.to !== me) return; if (m.kind === "welcome") { ok = true; cb.onConn(link); } else if (m.kind === "data") later(() => asm(m.o, (o) => cb.onData(link, o))); else if (m.kind === "bye") cb.onClose(link); };
    bc.postMessage({ to: "host", from: me, kind: "hello" });
    setTimeout(() => { if (!ok) cb.onError(new Error(netT("找不到這個房間"))); }, 4000);
    return { close() { link.close(); } };
  }

  // 12-04 busy()：這條連線還有多少沒送出去（WebRTC 緩衝＋PeerJS 自己的排隊）。房主用它決定這一次要不要跳過快照，避免越積越多越卡
  function wrap(conn) { return { id: conn.peer, asm: mkAsm(), send: (o) => conn.open ? packSend((x) => conn.send(x), o) : 0, close: () => conn.close(), busy: () => (conn.dataChannel?.bufferedAmount || 0) + (conn.bufferSize || 0) * 65536, conn }; }
  async function host(cb) {
    const code = newCode();
    if (LOOP) return loopHost(code, cb);
    await loadPeerJS();
    const peer = new window.Peer(PREFIX + code, { config: ICE, debug: 0 });
    const links = new Map();
    peer.on("open", () => cb.onOpen(code));
    peer.on("connection", (conn) => {
      conn.on("open", () => { const l = wrap(conn); links.set(conn.peer, l); cb.onConn(l); });
      conn.on("data", (o) => { const l = links.get(conn.peer); if (l) l.asm(o, (m) => cb.onData(l, m)); });
      conn.on("close", () => { const l = links.get(conn.peer); if (l) { links.delete(conn.peer); cb.onClose(l); } });
      conn.on("error", () => { });
    });
    peer.on("error", (e) => { if (e.type === "unavailable-id") cb.onError(new Error(netT("房間代碼撞到了，請再按一次"))); else if (e.type !== "peer-unavailable") cb.onError(e); });
    peer.on("disconnected", () => { try { peer.reconnect(); } catch { } });   // broker drop only; live data channels keep working
    return { close() { for (const l of links.values()) l.close(); peer.destroy(); } };
  }
  async function join(code, cb) {
    code = String(code || "").trim().toUpperCase();
    if (LOOP) return loopJoin(code, cb);
    await loadPeerJS();
    const peer = new window.Peer({ config: ICE, debug: 0 });
    let done = false;
    // 連不到訊號伺服器時，Peer 的 open 事件也可能一直沒來。手動離開則取消計時。
    const fail = (msg) => { if (done) return; done = true; clearTimeout(timer); cb.onError(new Error(msg)); if (!peer.destroyed) peer.destroy(); };
    const timer = setTimeout(() => fail(netT("連不上房間（代碼錯誤，或雙方網路不允許直連）")), 15000);
    peer.on("open", () => {
      if (done) return;
      // 12-05 reliable:false＝不照順序（還是會補送遺失的封包）：掉一個封包不會讓後面所有快照一起卡住等它（以前忽快忽慢的主因之一）；
      //   遊戲端用快照編號 sn 丟掉晚到的舊快照
      const conn = peer.connect(PREFIX + code, { reliable: false, serialization: "json" });
      const l = wrap(conn);
      conn.on("open", () => { if (done) return; done = true; clearTimeout(timer); cb.onConn(l); });
      conn.on("data", (o) => l.asm(o, (m) => cb.onData(l, m)));
      conn.on("close", () => cb.onClose(l));
    });
    peer.on("error", (e) => fail(e.type === "peer-unavailable" ? netT("找不到這個房間，請確認代碼") : netT("連線失敗：") + (e.type || e.message)));
    return { close() { done = true; clearTimeout(timer); if (!peer.destroyed) peer.destroy(); } };
  }
  window.AbyssNet = { host, join, loop: LOOP };
})();
