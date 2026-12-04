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
  let lastT = 0;   // 照順序到（WebRTC 可靠通道也是照順序）
  const later = (fn) => { if (!LAG) return fn(); const t = Math.max(performance.now() + LAG * (0.8 + Math.random() * 0.4), lastT); lastT = t; setTimeout(fn, t - performance.now()); };
  let peerjsP = null;
  function loadPeerJS() {
    if (window.Peer) return Promise.resolve();
    if (!peerjsP) peerjsP = new Promise((ok, bad) => { const s = document.createElement("script"); s.src = "vendor/peerjs.min.js"; s.onload = ok; s.onerror = () => bad(new Error(netT("載入 PeerJS 失敗"))); document.head.appendChild(s); });
    return peerjsP;
  }
  const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };

  // ---- a "link" = one connection: { id, send(obj), close() } ; events via cb.onData(link, obj), cb.onClose(link)
  function loopHost(code, cb) {
    const bc = new BroadcastChannel("abyss-net-" + code), links = new Map();
    bc.onmessage = (ev) => {
      const m = ev.data; if (m.to !== "host") return;
      if (m.kind === "hello") { const link = { id: m.from, send: (o) => bc.postMessage({ to: m.from, from: "host", kind: "data", o }), close: () => { bc.postMessage({ to: m.from, from: "host", kind: "bye" }); links.delete(m.from); } }; links.set(m.from, link); bc.postMessage({ to: m.from, from: "host", kind: "welcome" }); cb.onConn(link); }
      else if (m.kind === "data") { const l = links.get(m.from); if (l) later(() => cb.onData(l, m.o)); }
      else if (m.kind === "bye") { const l = links.get(m.from); if (l) { links.delete(m.from); cb.onClose(l); } }
    };
    setTimeout(() => cb.onOpen(code), 0);
    return { close() { for (const l of links.values()) l.close(); bc.close(); } };
  }
  function loopJoin(code, cb) {
    const bc = new BroadcastChannel("abyss-net-" + code), me = "g" + Math.random().toString(36).slice(2, 8);
    const link = { id: "host", send: (o) => bc.postMessage({ to: "host", from: me, kind: "data", o }), close: () => { bc.postMessage({ to: "host", from: me, kind: "bye" }); bc.close(); } };
    let ok = false;
    bc.onmessage = (ev) => { const m = ev.data; if (m.to !== me) return; if (m.kind === "welcome") { ok = true; cb.onConn(link); } else if (m.kind === "data") later(() => cb.onData(link, m.o)); else if (m.kind === "bye") cb.onClose(link); };
    bc.postMessage({ to: "host", from: me, kind: "hello" });
    setTimeout(() => { if (!ok) cb.onError(new Error(netT("找不到這個房間"))); }, 4000);
    return { close() { link.close(); } };
  }

  // 12-04 busy()：這條連線還有多少沒送出去（WebRTC 緩衝＋PeerJS 自己的排隊）。房主用它決定這一次要不要跳過快照，避免越積越多越卡
  function wrap(conn) { return { id: conn.peer, send: (o) => { if (conn.open) conn.send(o); }, close: () => conn.close(), busy: () => (conn.dataChannel?.bufferedAmount || 0) + (conn.bufferSize || 0) * 65536, conn }; }
  async function host(cb) {
    const code = newCode();
    if (LOOP) return loopHost(code, cb);
    await loadPeerJS();
    const peer = new window.Peer(PREFIX + code, { config: ICE, debug: 0 });
    const links = new Map();
    peer.on("open", () => cb.onOpen(code));
    peer.on("connection", (conn) => {
      conn.on("open", () => { const l = wrap(conn); links.set(conn.peer, l); cb.onConn(l); });
      conn.on("data", (o) => { const l = links.get(conn.peer); if (l) cb.onData(l, o); });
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
    const fail = (msg) => { if (done) return; done = true; cb.onError(new Error(msg)); try { peer.destroy(); } catch { } };
    peer.on("open", () => {
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: "json" });
      const l = wrap(conn);
      conn.on("open", () => { done = true; cb.onConn(l); });
      conn.on("data", (o) => cb.onData(l, o));
      conn.on("close", () => cb.onClose(l));
      setTimeout(() => { if (!done) fail(netT("連不上房間（代碼錯誤，或雙方網路不允許直連）")); }, 15000);
    });
    peer.on("error", (e) => fail(e.type === "peer-unavailable" ? netT("找不到這個房間，請確認代碼") : netT("連線失敗：") + (e.type || e.message)));
    return { close() { done = true; peer.destroy(); } };
  }
  window.AbyssNet = { host, join, loop: LOOP };
})();
