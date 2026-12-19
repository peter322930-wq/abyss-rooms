import { $, G, i18nAny, storageWarning } from './00_setup.js';
import { SFX } from './02_audio.js';
import { RUN_KEY } from './04_run.js';
import { armFlush, armSend } from './04a_armor.js';
import { achCheck, loreFlush } from './09_story.js';
import { renderLobby } from './11_panels.js';
// ---------------------------------------------------------------- save (meta progression, localStorage, debounced like abyssal-walker's autosave)
const SAVE_KEY = "abyss_rooms_v1";
// 11-29 save check code: every save carries "_c" = hash(contents + salt). A save edited by hand (e.g. crystals typed in from the
// console) no longer matches and is reset. Only stops casual editing - anything that matters must be checked by a server later.
// Saves from before the check code are accepted once and signed; after that a missing code also counts as edited.
const SIG_KEY = "abyss_rooms_signed";
function saveHash(str) { let h1 = 0xdeadbeef ^ str.length, h2 = 0x41c6ce57 ^ str.length; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }
function signSave(obj) {
  // 既有格式是 JSON 物件最後加上 _c。整層地圖只序列化一次，避免每次自動存檔做兩遍。
  const o = { ...obj }; delete o._c; const body = JSON.stringify(o);
  const code = saveHash("abyss\u2766" + body + "\u2766rooms");
  return body.slice(0, -1) + (body.length > 2 ? "," : "") + '"_c":"' + code + '"}';
}
function readSigned(key) {   // -> { data, status: "ok" | "legacy" | "tampered" | "none" }
  let raw = null; try { raw = localStorage.getItem(key); } catch { }
  if (!raw) return { data: null, status: "none" };
  let o; try { o = JSON.parse(raw); } catch { return { data: null, status: "tampered" }; }
  if (!o || typeof o !== "object") return { data: null, status: "tampered" };
  const c = o._c; delete o._c;
  if (c === undefined) { let signed = false; try { signed = !!localStorage.getItem(SIG_KEY); } catch { } return signed ? { data: null, status: "tampered" } : { data: o, status: "legacy" }; }
  return c === saveHash("abyss\u2766" + JSON.stringify(o) + "\u2766rooms") ? { data: o, status: "ok" } : { data: null, status: "tampered" };
}
// 11-29 progress server (owner's engineer friend: "make an API so I can't edit it"): on the real website, crystals / upgrades /
// characters / records live on the server (server/abyss_api.py, /api/abyss/*); this page only shows them. Every purchase and every
// run result goes through the server, which checks prices itself and caps a run's crystals by its depth, difficulty and real time.
// Images and data tables stay in the browser - only progress matters. Local files / localhost keep the old browser save (tests).
const ACCT_KEY = "abyss_acct", CACHE_KEY = "abyss_meta_cache", MIGRATED_KEY = "abyss_migrated";
const ACC = {
  on: (() => { const q = new URLSearchParams(location.search); if (q.has("api")) return q.get("api") !== "0"; return /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); })(),
  ok: false, acct: null, boot: null, err: "", name: "",   // 12-05 name：玩家自己取的名字（沒取是空的），聯機時顯示用
};
const metaRead = ACC.on ? { data: (() => { try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || null; } catch { return null; } })(), status: "ok" } : readSigned(SAVE_KEY);
const meta = Object.assign({ crystals: 0, up: {}, best: 0, runs: 0, wins: 0 }, metaRead.data || {});
G.saveWarn = metaRead.status === "tampered" ? "⚠ 存檔被手動修改過（檢查碼不符），已重置成新存檔。" : "";
G.saveT = 0; const saveSoon = () => { G.saveT = 0.8; };
const saveNow = () => { if (ACC.on) return; try { localStorage.setItem(SAVE_KEY, signSave(meta)); localStorage.setItem(SIG_KEY, "1"); G.saveT = 0; } catch { storageWarning(); } };
if (!ACC.on && metaRead.status !== "ok") saveNow();   // sign legacy saves / overwrite an edited one
// 11-30: upgrade max lowered (revive 20 -> 1): drop extra levels and give their crystals back
if (!ACC.on) { let back = 0; for (const u of DATA.meta) { const l = Math.floor(+meta.up?.[u.id] || 0); if (l > u.max) { if (u.id === "revive") for (let i = u.max; i < Math.min(l, 20); i++) back += Math.round(80 * Math.pow(1.25, i)); meta.up[u.id] = u.max; } } if (back) { meta.crystals += back; saveNow(); } }
function applyMeta(m) { if (!m || typeof m !== "object") return; Object.assign(meta, m); { let p = []; try { p = JSON.parse(localStorage.getItem("abyss_lore_pending") || "[]"); } catch { } if (Array.isArray(p) && p.length) meta.lore = [...new Set([...(meta.lore || []), ...p.filter(Number.isInteger)])].sort((a, b) => a - b); } try { localStorage.setItem(CACHE_KEY, JSON.stringify(m)); } catch { } }
async function api(op, body = {}, keepRunId = false) {
  const acct = ACC.acct;
  const r = await fetch("/api/abyss/" + op, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acct: ACC.acct, ...body }) });
  const j = await r.json().catch(() => null);
  // 代理伺服器可能回傳 HTML 錯誤頁。沒有可識別的 API 回應時，不要當成永久拒收、刪掉補存。
  if (!j || typeof j !== "object" || Array.isArray(j) || (r.ok && j.ok === false)) throw new Error("HTTP " + r.status);
  if (r.status === 404 && (op === "end" || op === "armor")) throw new Error("HTTP 404");
  if (acct !== ACC.acct) {
    // 開局回覆只能交還原局號，不能把舊帳號的進度套在新帳號上。
    if (keepRunId && op === "start" && r.ok && typeof j.run === "string") return { run: j.run };
    throw new Error("Account changed");
  }
  // 輸入另一組帳號碼時先驗證，等玩家仍在大廳且是最後一次請求才套用。
  const candidate = op === "me" && Object.hasOwn(body, "acct");
  if (r.ok && (op === "me" || op === "new")) {
    const expected = candidate ? body.acct : acct;
    if (typeof j.acct !== "string" || !/^[A-Z0-9]{12}$/.test(j.acct) || (op === "me" && j.acct !== expected) ||
        !Number.isFinite(j.meta?.crystals) || !j.meta.up || typeof j.meta.up !== "object" || Array.isArray(j.meta.up)) {
      throw new Error("Invalid profile response");
    }
  }
  if (candidate) {
    if (!r.ok) throw Object.assign(new Error(i18nAny(j.error) || "HTTP " + r.status), { status: r.status });
    return j;
  }
  if (j.meta) applyMeta(j.meta);
  if ((op === "me" || op === "name") && r.ok && typeof j.name === "string") ACC.name = j.name;
  if (!r.ok) throw Object.assign(new Error(i18nAny(j.error) || "HTTP " + r.status), { status: r.status, ref: j.ref });
  return j;
}
// 12-03 網路安全：在 IP 網址或 http:// 玩，帳號碼是明碼傳送（公共 Wi-Fi 可能被偷看）→ 自動搬到 https 網域。
// 瀏覽器的存檔是「每個網址分開」的，所以帳號碼放在網址的 # 後面帶過去（# 後面的東西不會送到任何伺服器），到了新網址再收下。
const SAFE_HOST = "abyss.wujiegames.com";
function needSecureMove() {
  if (!ACC.on || new URLSearchParams(location.search).has("api")) return false;   // ?api=… 是本機／測試用
  if (location.protocol === "https:" && location.hostname === SAFE_HOST) return false;
  return /^(179\.43\.174\.190|abyss\.wujiegames\.com)$/.test(location.hostname);   // 只管自己的兩個網址（itch 等其他地方不動）
}
function secureMove() {
  let a = ""; try { a = localStorage.getItem(ACCT_KEY) || ""; } catch { }
  const q = new URLSearchParams(location.search); q.delete("api"); const qs = q.toString();
  location.replace(`https://${SAFE_HOST}/${qs ? "?" + qs : ""}${/^[A-Z0-9]{12}$/.test(a) ? "#acct=" + a : ""}`);
}
// 收下從舊網址帶過來的帳號碼（只在 https 網域）；收完把 # 清掉，不留在網址列
function takeMovedAcct() {
  if (location.protocol !== "https:" || location.hostname !== SAFE_HOST) return;
  const m = /(?:^#|&)acct=([A-Z0-9]{12})(?:&|$)/.exec(location.hash); if (!m) return;
  try { history.replaceState(null, "", location.pathname + location.search); } catch { }
  let cur = null; try { cur = localStorage.getItem(ACCT_KEY); } catch { }
  if (cur === m[1]) return;
  if (cur && !confirm(`偵測到你在舊網址用的帳號碼 ${acctFmt(m[1])}。\n要換成它嗎？（這台裝置目前的帳號碼是 ${acctFmt(cur)}，換掉前可以先記下來）`)) return;
  return m[1];
}
function adoptProfile(j) {
  ACC.acct = j.acct; ACC.name = typeof j.name === "string" ? j.name : "";
  try { localStorage.setItem(ACCT_KEY, j.acct); localStorage.setItem(MIGRATED_KEY, "1"); } catch { storageWarning(); }
  applyMeta(j.meta);
}
function accInit() {
  if (!ACC.on) return;
  // 新裝置自動進場最多等 4 秒。若帳號還在建立，讓開局登記接在同一次登入之後。
  if (!ACC.boot) ACC.boot = initProfile().finally(() => { ACC.boot = null; });
  return ACC.boot;
}
async function initProfile() {
  if (needSecureMove()) {   // 先把舊網址沒存到的結晶補存完，再搬家（最多等 6 秒）
    try { ACC.acct = localStorage.getItem(ACCT_KEY); } catch { }
    if (ACC.acct) await Promise.race([endPendingFlush(), new Promise((r) => setTimeout(r, 6000))]);
    secureMove(); return;
  }
  const moved = takeMovedAcct(); refTake();
  try { ACC.acct = localStorage.getItem(ACCT_KEY); } catch { }
  try {
    // 有帳號碼時，即使伺服器暫時找不到它也不要建立新帳號覆蓋。
    if (moved) {
      // 舊網址帶來的帳號也要等伺服器驗證過，才可取代原本的帳號。
      const j = await api("me", { acct: moved });
      adoptProfile(j);
      ACC.msg = "🔒 已搬到加密連線的新網址，帳號和結晶都在　";
    } else if (ACC.acct) await api("me");
    if (!ACC.acct) {   // first visit: create an account, bringing the old browser-only save along once (the server caps it)
      let mig = null; try { if (!localStorage.getItem(MIGRATED_KEY)) { const o = readSigned(SAVE_KEY); if (o.status === "ok" || o.status === "legacy") mig = o.data; } } catch { }
      const j = await api("new", { migrate: mig }); ACC.acct = j.acct;
      try { localStorage.setItem(ACCT_KEY, j.acct); localStorage.setItem(MIGRATED_KEY, "1"); } catch { storageWarning(); }
    }
    ACC.ok = true; ACC.err = ""; loreFlush(); achCheck(); endPendingFlush(); refClaim(); armFlush();   /* 12-13 上次沒送到的盔甲掉落 */
  } catch (e) {
    ACC.ok = false;
    ACC.err = (e.status === 404 ? "找不到這個帳號碼，請確認有沒有打錯。" : "") + "⚠ 連不到進度伺服器：可以玩，但結晶和購買不會存。";
  }
  if (G.state === "lobby") renderLobby();
}
// 12-05 主人：問卷填完可以分享連結（?ref=代碼），朋友用連結第一次玩 → 伺服器送他 💎50（每個帳號一次、只限新玩家、不能用自己的）
const REF_IN = "abyss_ref_in";
function refTake() { try { const u = new URL(location.href), r = (u.searchParams.get("ref") || "").toUpperCase(); if (u.searchParams.has("ref")) { u.searchParams.delete("ref"); history.replaceState(null, "", u.pathname + (u.search || "") + u.hash); } if (/^[A-Z0-9]{6,12}$/.test(r)) localStorage.setItem(REF_IN, r); } catch { } }
function refClaim() {
  let r = null; try { r = localStorage.getItem(REF_IN); } catch { } if (!r) return;
  // 12-15 修：只有成功或被明確拒收才清掉代碼；斷線／逾時／限流留著下次打開再試；清之前確認還是同一個代碼（舊請求不刪新代碼）
  const drop = () => { try { if (localStorage.getItem(REF_IN) === r) localStorage.removeItem(REF_IN); } catch { } };
  api("refgift", { ref: r }).then((j) => { drop(); ACC.msg = `🎁 朋友送你 💎${j.gift}！可以去買永久升級　`; SFX.pick(); }).catch((e) => { if (apiPermFail(e)) drop(); })
    .finally(() => { if (G.state === "lobby") renderLobby(); });
}
const acctFmt = (a) => a ? a.replace(/(.{4})(?=.)/g, "$1-") : "";
let profileRequest = 0;
async function accSwitch() {
  const s = prompt("輸入其他裝置上的帳號碼（12 碼，大廳下方看得到）：", ""); if (!s) return;
  const ticket = ++profileRequest, candidate = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (candidate.length !== 12) { alert("找不到這個帳號碼，請確認有沒有打錯。"); return; }
  const stillHere = () => ticket === profileRequest && G.state === "lobby";
  // 登入或選擇帳號期間，購買、結算和新局仍沿用目前已驗證的帳號。
  if (ACC.boot) await ACC.boot;
  if (!stillHere()) return;
  try {
    const j = await api("me", { acct: candidate });
    if (!stillHere()) return;
    adoptProfile(j); ACC.ok = true; ACC.err = "";
    endPendingFlush(); armFlush();
  } catch (e) {
    if (!stillHere()) return;
    alert(e.status === 404 ? "找不到這個帳號碼，請確認有沒有打錯。" : "現在連不到伺服器：" + e.message);
  }
  renderLobby();
}
// buy / set through the server; on failure show the reason and re-render with the server's numbers
function accRunStart(endless, diff, mana = false, daily = false, merch = false, dish = false) {   // the server notes when the run began (R.sid travels with the "continue" save)
  if (!ACC.on || (!ACC.ok && !ACC.boot) || !G.R || G.R.sandbox || G.R.sid || startingRuns.has(G.R.startKey)) return;
  const run = G.R, key = run.startKey = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  const pending = { acct: ACC.acct, armor: new Set(), end: null };
  startingRuns.set(key, pending);
  // 同一局只送一次 start。商人貨物等開局副作用不可因網路慢而重複執行。
  const register = () => {
    if (!ACC.ok || (pending.acct && pending.acct !== ACC.acct)) return null;
    pending.acct = ACC.acct;
    return api("start", { endless: !!endless, diff, mana: !!mana, daily: !!daily, merch: !!merch, dish: !!dish, mod: !!run.modRun }, true);
  };
  const request = ACC.ok ? register() : ACC.boot.then(register);
  request.then(j => typeof j?.run === "string" ? j.run : "", () => "")
    .then(sid => {
      startingRuns.delete(key);
      const current = G.R?.startKey === key ? G.R : run;
      for (const r of [run, current]) { delete r.startKey; if (sid) r.sid = sid; }
      if (sid && !pending.end && run.seed != null) {
        // 可能已經存檔回大廳。僅補上同一份已簽名存檔的局號，不覆寫新局。
        try {
          const saved = readSigned(RUN_KEY);
          if (saved.status === "ok" && saved.data?.R?.startKey === key && !saved.data.R.sid) {
            saved.data.R.sid = sid; delete saved.data.R.startKey;
            localStorage.setItem(RUN_KEY, signSave(saved.data));
          }
        } catch { storageWarning(); }
      }
      if (sid) for (const id of pending.armor) armSend({ id, run: sid, acct: pending.acct });
      if (pending.end) accRunEnd(pending.end, current, pending.acct);
    });
}
// 只有識別碼會寫入存檔。等待中的請求與帳號留在本頁記憶體。
const startingRuns = new Map();
// 12-04 玩家社區：正式開放（要有伺服器帳號才能發，本機離線模式也顯示入口）
const COMM_ON = true;
// 伺服器明確拒收（不會再成功）＝4xx，但 408 逾時、429 限流是暫時的；沒有狀態碼（斷線）也是暫時的
const apiPermFail = (e) => !!(e && e.status && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429);
// 同一局只允許一個進行中的結算，含等待網路重試的時間。
const settlingRuns = new Set();
function accRunEnd(res, run = G.R, acct = ACC.acct) {   // -> shows what the server actually booked under the result screen
  const el = () => G.R === run && acct === ACC.acct ? $("overSrv") : null; if (G.R === run && $("bToComm")) $("bToComm").style.display = "none";
  if (!ACC.on) return;
  if (!run?.sid && run?.startKey) {
    const pending = startingRuns.get(run.startKey);
    if (pending) { pending.end ??= { ...res }; return; }
  }
  if (!run?.sid) { if (el()) el().textContent = "⚠ 這一局沒有連上進度伺服器，結晶沒有存到。"; return; }
  const sid = run.sid; run.sid = null;
  const body = { run: sid, ...res }; const saved = endPendingAdd(body, acct);   // 12-02 先存在這台裝置：網路卡住或馬上關網頁，下次打開會自動補送
  const send = (n) => {
    if (acct !== ACC.acct) { settlingRuns.delete(sid); return; }
    settlingRuns.add(sid);
    api("end", { ...body, acct }).then((j) => { settlingRuns.delete(sid); endPendingDel(sid); achCheck(); if (G.R === run && COMM_ON && $("bToComm")) { const b = $("bToComm"); b.style.display = ""; b.onclick = () => { location.href = "community/?share=" + encodeURIComponent(sid); }; }   /* 12-04 結算後可以把這局發到玩家社區 */ if (el()) el().textContent = j.capped ? `⚠ 伺服器核對後只認列 ${j.got} 結晶（超過這一局可能拿到的上限）。` : `✔ 已存到伺服器（目前結晶 ${meta.crystals}）` + (j.hold ? `　🔓 扣押的 ${j.hold} 結晶已歸還` : "") + (j.rank ? `　🥇 本週${j.endless ? "無盡" : "一般"}排行第 ${j.rank} 名` : "") + (j.recG ? "　📣 刷新本週幽幽之王紀錄！" : "") + (j.recR ? "　📣 刷新本週不存在之物紀錄！" : "") + (j.riftRank ? `　🌀 失序世界榜第 ${j.riftRank} 名` : "") + (j.sysRank ? `　◆ 系統結晶榜第 ${j.sysRank} 名` : "") + (j.syslRank ? `　◆ 系統輪數榜第 ${j.syslRank} 名` : "") + (j.daily && j.dailyRank ? `　📅 今日挑戰第 ${j.dailyRank} 名` : ""); })
    .catch((e) => {
      if (apiPermFail(e)) { settlingRuns.delete(sid); endPendingDel(sid); if (el()) el().textContent = "⚠ 結算失敗：" + e.message; return; }   // 伺服器明確拒收（例如已經結算過）就不再重送
      if (n < 3) { if (el()) el().textContent = "☁ 網路不穩，重新結算中…"; setTimeout(() => send(n + 1), 4000 * (n + 1)); }
      else {
        settlingRuns.delete(sid);
        if (el()) el().textContent = saved ? "⚠ 現在連不到伺服器，結晶先存在這台裝置，下次打開遊戲會自動補存。" : "⚠ 這一局沒有連上進度伺服器，結晶沒有存到。";
      }
    });
  };
  send(0);
}
// 12-02 結算補送：朋友回報死在幽幽之王結晶沒存到（那局的結算沒送到伺服器）。送出前先記在 localStorage，成功或被明確拒收才刪
const END_PENDING = "abyss_end_pending";
function endPendingGet() { try { const a = JSON.parse(localStorage.getItem(END_PENDING) || "[]"); return Array.isArray(a) ? a.filter((b) => b && typeof b.run === "string" && b.run) : []; } catch { return []; } }
function endPendingAdd(b, acct = ACC.acct) { try { const a = endPendingGet().filter((x) => x.run !== b.run); a.push({ ...b, acct, at: Date.now() }); localStorage.setItem(END_PENDING, JSON.stringify(a.slice(-8))); return true; } catch { storageWarning(); return false; } }
function endPendingDel(sid) { try { const a = endPendingGet().filter((x) => x.run !== sid); if (a.length) localStorage.setItem(END_PENDING, JSON.stringify(a)); else localStorage.removeItem(END_PENDING); } catch { } }
function endPendingFlush() {
  const all = [];
  for (const b of endPendingGet()) {
    if (Date.now() - (b.at || 0) > (b.sys ? 29 : 2.5) * 86400000) { endPendingDel(b.run); continue; }
    if (b.acct !== ACC.acct || settlingRuns.has(b.run)) continue;   // 保留到原帳號登入再補送
    const { at, ...body } = b; settlingRuns.add(b.run);
    all.push(api("end", body).then((j) => { endPendingDel(b.run); if (body.acct !== ACC.acct) return; ACC.msg = `☁ 補存了上次沒存到的結晶 ${j.got} 顆　`; if (G.state === "lobby") renderLobby(); })
      .catch((e) => { if (apiPermFail(e)) endPendingDel(b.run); })
      .finally(() => settlingRuns.delete(b.run)));
  }
  return Promise.allSettled(all);
}
function accDo(op, body, okMsg) { api(op, body).then(() => { if (okMsg) SFX.pick(); }).catch((e) => { ACC.msg = "⚠ " + e.message + "　"; }).finally(() => { if (G.state === "lobby") renderLobby(); }); }
// 不必等下次開遊戲，網路恢復後即可重送已暫存的結算。
addEventListener("online", () => {
  if (!ACC.on || ACC.boot) return;
  if (ACC.ok) endPendingFlush();
  else if (ACC.acct && G.state === "lobby") accInit();
});
const lv = (id) => meta.up[id] ?? 0;

// 12-15 主人：全服廣播——有人刷新本週「打倒最深的幽幽之王／不存在之物」紀錄時，正在玩的人畫面上方淡入一行字，幾秒後淡出。
// 每 15 秒問伺服器一次 news（分頁在背景、沒連上伺服器就不問）；第一次只拿伺服器時間，不補之前的
const NEWS = { since: 0, busy: false, q: [], on: false };
function newsTick() {
  if (NEWS.busy || !ACC.on || !ACC.ok || document.hidden) return;
  NEWS.busy = true;
  api("news", { since: NEWS.since }).then((j) => { NEWS.since = j.now || NEWS.since; for (const e of j.ev || []) newsShow(e); }).catch(() => { }).finally(() => { NEWS.busy = false; });
}
function newsShow(e) {
  const boss = e.kind === "rift" ? "不存在之物" : "幽幽之王", icon = e.kind === "rift" ? "⟁" : "👑";
  NEWS.q.push(i18nAny(`📣 全服廣播：${icon} ${e.name} 打倒了第 ${e.depth} 層的${boss}，刷新本週紀錄！`));
  if (!NEWS.on) newsNext();
}
function newsNext() {
  const txt = NEWS.q.shift(); if (!txt) { NEWS.on = false; return; }
  NEWS.on = true;
  const el = document.createElement("div"); el.className = "newsCast"; el.textContent = txt;
  el.style.cssText = "position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:60;pointer-events:none;max-width:86vw;padding:10px 18px;border-radius:10px;background:rgba(12,8,24,.82);border:1px solid #dfe6ff;color:#f4f6ff;font:15px Cubic11,sans-serif;text-align:center;box-shadow:0 0 18px rgba(180,138,255,.45);opacity:0;transition:opacity .6s";
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = "1"; });
  setTimeout(() => { el.style.opacity = "0"; }, 5600);
  setTimeout(() => { el.remove(); newsNext(); }, 6300);
}
if (ACC.on && typeof window !== "undefined") { setInterval(newsTick, 15000); setTimeout(newsTick, 3000); }
export { ACC, COMM_ON, accDo, accInit, accRunEnd, accRunStart, accSwitch, acctFmt, api, apiPermFail, lv, meta, newsShow, readSigned, saveNow, saveSoon, signSave, startingRuns };
