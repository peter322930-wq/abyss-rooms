import { ART, G, LANG, QS, prefGet, prefSet } from './00_setup.js';
import { dmgBrief } from './06c_damage.js';
import { NET } from './12_net.js';
// ---------------------------------------------------------------- 12-01 匿名遊玩紀錄（自己的伺服器 /api/ev，不用第三方）
// 只記遊戲行為：隨機訪客碼（不是帳號、不含個人資料、不記 IP）、這次開網頁的時間、每一局的過程與結果、武器使用時間、
// 技能次數、在哪裡離開、錯誤訊息。主人看報表：tools\stats.ps1。玩家可以在 localStorage 設 abyss_noana=1 關掉。
const ANA = { on: !(QS.get("localplay") === "1" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) && prefGet("abyss_noana") !== "1" && !/rogue_hitfx|rogue_coop|rogue_gfx|rogue_pfx|rogue_boss|rogue_shop/.test(location.pathname),   /* 12-03 打擊感測試版不送遊玩紀錄 */ q: [], vid: "", sid: "", t0: Date.now(), vis: 0, play: 0, menu: 0, runs: 0,
  lastR: null, lastDepth: 0, bossDepth: 0, bossT: 0, wpn: {}, skills: 0, skillCdPrev: 0, errs: 0, sentAt: 0, ended: false, beatT: 0 };
{
  const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
  ANA.vid = prefGet("abyss_vid") || ""; const fresh = !ANA.vid;
  if (!/^[0-9a-f]{16}$/.test(ANA.vid)) { ANA.vid = rid(8); prefSet("abyss_vid", ANA.vid); }
  ANA.sid = rid(6);
  const first = prefGet("abyss_vid_first") || (prefSet("abyss_vid_first", String(Date.now())), String(Date.now()));
  // 12-03 來源標記：連結後面的 ?s=x1203a（每篇貼文一個），記下來後從網址拿掉（玩家再分享出去不會算錯）
  let src = ""; try { const u = new URL(location.href), s = (u.searchParams.get("s") || "").toLowerCase(); if (/^[a-z0-9_-]{1,24}$/.test(s)) src = s; if (u.searchParams.has("s")) { u.searchParams.delete("s"); history.replaceState(null, "", u.pathname + (u.search || "") + u.hash); } } catch { }
  // 12-10 多記版本號（index.html 裡 game.js?v= 後面那串發佈時間）：玩家說「沒看到新功能」時可以直接查他拿到哪一版
  let ver = ""; try { ver = (/[?&]v=([a-z0-9]+)/.exec(document.querySelector('script[src*="game.js"]')?.getAttribute("src") || "") || [])[1] || ""; } catch { }
  anaEv("open", { src, fresh, ver, first: +first, mob: matchMedia("(pointer: coarse)").matches ? 1 : 0, w: innerWidth, h: innerHeight, lang: navigator.language, gl: LANG, ref: document.referrer ? new URL(document.referrer).hostname : "" });
  addEventListener("error", (e) => { if (ANA.errs++ < 5) anaEv("err", { m: String(e.message || e.error || "").slice(0, 160), at: `${(e.filename || "").split("/").pop()}:${e.lineno || 0}` }); });
  addEventListener("pagehide", () => anaBye("hide"));
  document.addEventListener("visibilitychange", () => { if (document.hidden) anaBye("bg"); else ANA.ended = false; });
}
// 12-05 itch.io 版：遊戲放在 itch 的網址底下 → 紀錄直接送到我們的網域（ABYSS_API_BASE），代號 abyss_itch 分開統計。
//   跨網域用 text/plain＋no-cors 送（瀏覽器不會先問伺服器能不能送，伺服器照樣當 JSON 讀；回應不用看）
const API_BASE = /** @type {any} */ (window).ABYSS_API_BASE || "", IS_ITCH = !!(/** @type {any} */ (window).ABYSS_ITCH);
function apiPost(path, body, beacon = false) {
  const url = API_BASE + path;
  if (API_BASE) { if (beacon && navigator.sendBeacon) navigator.sendBeacon(url, new Blob([body], { type: "text/plain" })); else fetch(url, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body, keepalive: true }).catch(() => { }); return; }
  if (beacon && navigator.sendBeacon) navigator.sendBeacon(url, new Blob([body], { type: "application/json" })); else fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => { });
}
function anaEv(k, d = {}) { if (!ANA.on) return; ANA.q.push({ k, t: Math.round((Date.now() - ANA.t0) / 1000), d }); if (ANA.q.length >= 20) anaFlush(); }
function anaFlush(beacon = false) {
  if (!ANA.on || !ANA.q.length) return;
  const body = JSON.stringify({ g: IS_ITCH ? "abyss_itch" : "abyss", vid: ANA.vid, sid: ANA.sid, ev: ANA.q.splice(0, 40) }); ANA.sentAt = Date.now();
  try { apiPost("/api/ev", body, beacon); } catch { }
}
function runBrief() {
  const R = G.R, P = G.ME; if (!R || !P) return {};
  return { mode: R.endless ? "endless" : "normal", diff: R.diff, depth: R.depth, floor: R.floor, t: Math.round(R.t || 0), kills: R.kills ?? 0, ch: P.char,
    w: P.weapons, r: P.relics?.length ?? 0, mana: R.mana ? 1 : 0, mpv: R.mana ? Math.floor(P.mp ?? 0) : undefined, hp: Math.max(0, Math.round(P.hp)), mhp: P.maxHp, mp: G.PL?.length ?? 1, net: NET.role || "", ds: R.ds || "", dy: R.daily ? 1 : 0 };
}
// 每次離開／切到背景：送一次這段期間的總結（時間、武器使用秒數、技能次數、在哪裡離開）
function anaBye(why) {
  if (ANA.ended) return; ANA.ended = true;
  const inRun = G.R && !["lobby", "mp", "over"].includes(G.state);
  if (ANA.fr && !ANA.fr.sent) { ANA.fr.sent = true; anaEv("first", { ...frOut(), left: 0 }); }   // 12-03 第一局還在起始房間就離開
  anaEv("bye", { why, st: G.state, art: ART.doneAt || 0, artPct: ART.total ? Math.round(100 * (ART.done || 0) / ART.total) : 0, vis: Math.round(ANA.vis), play: Math.round(ANA.play), menu: Math.round(ANA.menu), runs: ANA.runs, skills: ANA.skills,
    wpn: Object.fromEntries(Object.entries(ANA.wpn).map(([k, v]) => [k, Math.round(v)])), run: inRun ? { ...runBrief(), room: G.room?.type ?? "" } : null, pf: pfSummary() });
  anaFlush(true);
}
// 12-03 量清楚玩家在哪裡流失：①載入多久（ready：圖片全部載完的毫秒）②第一局在起始房間有沒有移動／開槍／翻滾、待多久、有沒有走出去
function frOut() { const f = ANA.fr; return { sec: Math.round(f.sec), moved: Math.round(f.moved), shot: f.shot, roll: f.roll, mob: matchMedia("(pointer: coarse)").matches ? 1 : 0 }; }
function anaTick(dt) {
  if (!ANA.on || document.hidden) return;
  if (!ANA.readySent && ART.doneAt) { ANA.readySent = true; let dom = 0; try { dom = Math.round(/** @type {any} */ (performance.getEntriesByType("navigation")[0])?.domContentLoadedEventEnd || 0); } catch { } anaEv("ready", { art: ART.doneAt, dom, n: ART.total }); }
  { const R = G.R, P = G.ME;
    if (R && P && ANA.runs === 1 && R.depth === 1 && !(ANA.fr && ANA.fr.sent)) {
      if (!ANA.fr) ANA.fr = { sec: 0, moved: 0, shot: 0, roll: 0, sent: false, lx: P.x, ly: P.y };
      const f = ANA.fr;
      if (G.room?.type === "start") { if (G.state === "play") { f.sec += dt; f.moved += Math.hypot(P.x - f.lx, P.y - f.ly); if (P.inp?.fire) f.shot = 1; if ((P.rollT ?? 0) > 0) f.roll = 1; } f.lx = P.x; f.ly = P.y; }
      else if (G.room) { f.sent = true; anaEv("first", { ...frOut(), left: 1 }); anaFlush(); }
    } }
  ANA.vis += dt; ANA.beatT += dt;
  if (G.state === "play") ANA.play += dt; else ANA.menu += dt;
  const R = G.R;
  // 新的一局
  if (R && R !== ANA.lastR && !["lobby", "mp"].includes(G.state)) { ANA.lastR = R; ANA.lastDepth = 0; ANA.bossDepth = 0; ANA.runs++; anaEv("run", runBrief()); }
  if (R && R === ANA.lastR) {
    { const mark = R.floor >= 4 ? -R.floor : R.depth; if (mark !== ANA.lastDepth) { ANA.lastDepth = mark; anaEv("floor", { depth: R.depth, floor: R.floor }); } }   // 12-02 修：幽幽之境以前每一格畫面都送一次（-4 和 depth 一直不相等），手機網路會被塞爆
    const bossOn = G.room?.type === "boss" && G.enemies.some((e) => e.boss);
    if (bossOn && ANA.bossDepth !== (R.floor === 4 ? -4 : R.depth)) { ANA.bossDepth = R.floor === 4 ? -4 : R.depth; ANA.bossT = R.t; anaEv("boss", { depth: R.depth, floor: R.floor, hp: Math.round(G.ME?.hp ?? 0) }); }
    if (ANA.bossT >= 0 && ANA.bossDepth && G.room?.type === "boss" && G.room.cleared && !G.enemies.some((e) => e.boss)) { anaEv("bossKill", { depth: R.depth, floor: R.floor, sec: Math.round(R.t - ANA.bossT), hp: Math.round(G.ME?.hp ?? 0) }); ANA.bossT = -1; }
    if (G.state === "play" && G.ME) { const w = G.ME.weapons?.[G.ME.wi]; if (w) ANA.wpn[w] = (ANA.wpn[w] || 0) + dt; }
    const cd = G.ME?.skillCd ?? 0; if (cd > ANA.skillCdPrev + 1) ANA.skills++; ANA.skillCdPrev = cd;
    if (G.state === "over" && !R.anaDone) { R.anaDone = true; anaEv("end", { ...runBrief(), win: !!R.win, ext: !!R.extracted, room: G.room?.type ?? "", rl: G.ME?.relics ?? [], ghost: R.ghostAt ? 1 : 0, dmg: dmgBrief() ?? undefined }); anaFlush(); }   /* 12-16 傷害統計精簡版（06c dmgBrief：d 總傷害、ps 平均每秒、mx 最高一擊、mw 武器、ct 戰鬥秒數、tw 前 3 武器） */
  }
  // 每 60 秒送一次，免得關分頁時漏掉
  if (ANA.beatT > 60) { ANA.beatT = 0; anaEv("beat", { vis: Math.round(ANA.vis), play: Math.round(ANA.play), st: G.state }); anaFlush(); }
}
// 12-01 結算畫面的「提供遊戲意見」「支持遊戲開發」被點了幾次（贊助頁點擊率）
function anaClick(w) { anaEv("click", { w, st: G.state }); anaFlush(true); }
// ---------------------------------------------------------------- 12-03 玩家裝置上的效能＋錯誤定位（借 SMAPI「每個部分分開計時、分開記錯」）
// PF 由 15_main.js 的 frame()/stage() 累加：只算遊戲中（play）的畫面。離開／切背景時跟著 bye 一起送出平均值，送完歸零。
const PF = { f: 0, ms: 0, s33: 0, s50: 0, upd: 0, drw: 0, net: 0, misc: 0 };
function pfSummary() {
  if (PF.f < 60) return null;   // 少於約 1 秒的遊戲畫面不送
  const r = (v) => Math.round(v * 100) / 100, f = PF.f;
  const out = { f, fps: r(f / (PF.ms / 1000)), avg: r(PF.ms / f), s33: PF.s33, s50: PF.s50, upd: r(PF.upd / f), drw: r(PF.drw / f), net: r(PF.net / f), misc: r(PF.misc / f),
    low: G.autoLow ? 1 : 0, dpr: Math.round((devicePixelRatio || 1) * 10) / 10, cores: navigator.hardwareConcurrency || 0, mem: /** @type {any} */ (navigator).deviceMemory || 0 };
  for (const k of Object.keys(PF)) PF[k] = 0;
  return out;
}
// 遊戲自己的錯誤：記哪一段（upd／drw／net／misc）、錯誤訊息、game.js 第幾行；同一個錯誤一次開網頁只送一次，最多 8 種
const ERRSEEN = new Set();
function anaErr(sys, err) {
  const m = String(err?.message || err || "").slice(0, 160), st = String(err?.stack || "");
  const at = (st.match(/game\.js[^:\s]*:(\d+):(\d+)/) || [])[0]?.replace(/^.*game\.js[^:]*:/, "") || "";
  const key = sys + "|" + m; if (ERRSEEN.has(key) || ERRSEEN.size >= 8) return; ERRSEEN.add(key);
  console.error(`[${sys}]`, err);
  anaEv("err", { m, at: at ? "game.js:" + at : "", sys, st: G.state, fl: G.R?.floor ?? 0, dp: G.R?.depth ?? 0 }); anaFlush();
}
export { IS_ITCH, PF, anaClick, anaErr, anaEv, anaTick, apiPost };
