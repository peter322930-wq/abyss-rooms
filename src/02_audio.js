import { G, prefGet, prefSet } from './00_setup.js';
// ---------------------------------------------------------------- audio (tiny synth)
let AC = null; G.muted = prefGet("abyss_sfx") === "0";
// 密集命中同時產生的相同音效合併。保留受傷、拾取及開門的不同聲音。
const soundTimes = new Map();
function limitedSound(f, interval, d, type, vol, slide) {
  if (G.muted || document.hidden) return;
  const t = performance.now();
  if (t - (soundTimes.get(f) ?? -Infinity) < interval) return;
  soundTimes.set(f, t); beep(f, d, type, vol, slide);
}
function beep(f, d = 0.06, type = "square", vol = 0.05, slide = 0) {
  if (G.muted || document.hidden) return; try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), AC.currentTime + d);
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch { }
}
const SFX = { shoot: () => limitedSound(660, 15, 0.04, "square", 0.025, -200), hit: () => limitedSound(220, 28, 0.05, "sawtooth", 0.04, -80), boom: () => limitedSound(90, 40, 0.25, "sawtooth", 0.08, -60),
  coin: () => limitedSound(1200, 24, 0.05, "triangle", 0.04, 300), hurt: () => beep(140, 0.2, "square", 0.08, -60), pick: () => beep(520, 0.15, "triangle", 0.06, 400), door: () => beep(300, 0.1, "triangle", 0.05, 100) };

// ---------------------------------------------------------------- 12-01 background music（檔案在 music/，授權見 credits.html）
// 每一幀 musicTick() 看現在該放哪首（關卡／Boss），淡出舊的、淡入新的。
// 手機瀏覽器只准在點擊當下開始播放，所以播不起來就等下一次觸控／按鍵再試。
const MUSIC = { f1: "music/f1.mp3", f2: "music/f2.mp3", f3: "music/f3.mp3", b1: "music/b1.mp3", b2: "music/b2.mp3", b3: "music/b3.mp3", b4: "music/b4.mp3" };
const savedVolume = Number(prefGet("abyss_music_vol") ?? 45);
const MUS = { unlocked: false, on: prefGet("abyss_music") !== "0", vol: Number.isFinite(savedVolume) ? Math.max(0, Math.min(1, savedVolume / 100)) : 0.45, el: {}, cur: null, pend: false, src: ["game", "mine", "ext"].includes(prefGet("abyss_music_src")) ? prefGet("abyss_music_src") : "game" };
// 12-01 音量滑桿：音樂接到 WebAudio 的 GainNode 調大小（iPhone 不准用 audio.volume 調音量，GainNode 才有效）；建不起來就退回 audio.volume
function musicCtx() { try { AC = AC || new (window.AudioContext || /** @type {any} */ (window).webkitAudioContext)(); if (AC.state === "suspended") AC.resume().catch(() => { }); return AC; } catch { return null; } }
function setMusicVol(v) { MUS.vol = Math.max(0, Math.min(1, v)); prefSet("abyss_music_vol", String(Math.round(MUS.vol * 100))); for (const a of [MUS.el[MUS.cur], MY.a]) if (a && !a.paused) { a._v = MUS.vol; musApply(a, a._v); } }   // 12-01 拉滑桿馬上生效（12-10 自己的音樂也是）
// 12-01 主人回報：手機（Telegram 內建瀏覽器等）關音樂、調音量都沒反應 → 有些瀏覽器不讓音樂走 WebAudio（GainNode 沒作用），
// 所以同時設 GainNode 和 audio.volume（各給平方根，兩個都有效時相乘剛好等於目標音量），0 的時候再加 muted 保險
function musApply(a, v) { const s = Math.sqrt(Math.max(0, Math.min(1, v))); try { if (a._g) a._g.gain.value = s; } catch { } try { a.volume = s; } catch { } a.muted = v <= 0.001; }
function musicWant() {
  if (!G.R || !G.room || ["lobby", "mp", "over"].includes(G.state)) return null;
  const f = G.R.floor;
  if (f >= 4) return "b4";   // 12-15 失序世界（第 5 關）先用幽幽之境的配樂，04x_anomaly 會讓它變速
  if (G.room.type === "boss" && (!G.room.cleared || G.enemies.some((e) => e.boss))) return "b" + f;
  return "f" + f;
}
function musicEl(k) {
  if (!MUSIC[k]) return null;
  if (!MUS.el[k]) {
    const a = /** @type {any} */ (new Audio(MUSIC[k])); a.loop = true; a.preload = "auto"; a.volume = 0; MUS.el[k] = a;
    const ac = musicCtx(); if (ac) try { const g = ac.createGain(); g.gain.value = 0; ac.createMediaElementSource(a).connect(g).connect(ac.destination); a._g = g; } catch { a._g = null; }
  }
  return MUS.el[k];
}
function musicTick(dt) {
  // 自動開局在玩家觸碰前就會進房。先讓畫面載好，首次互動再下載配樂。
  if (!MUS.unlocked || document.hidden) return;
  const want = MUS.on && MUS.src === "game" ? musicWant() : null; MUS.cur = want;   // 12-10 音樂來源不是遊戲配樂就不播（照樣淡出）
  for (const [k, a] of Object.entries(MUS.el)) {   // 自己記音量 a._v（iPhone 的 audio.volume 改不了，不能拿它判斷淡出完了沒）
    const target = k === want ? MUS.vol : 0, cur = a._v ?? 0;
    a._v = Math.max(0, Math.min(1, cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), dt * Math.max(MUS.vol, 0.3) / 1.2)));   // 約 1.2 秒淡入淡出
    if (cur !== a._v) musApply(a, a._v);
    if (a._v <= 0.001 && k !== want && !a.paused) a.pause();
  }
  const a = musicEl(want), now = performance.now();
  if (a && a.paused && !MUS.pend && now - (a._try ?? -Infinity) > 1000) { a._try = now; const p = a.play(); if (p && p.catch) p.catch(() => { MUS.pend = true; }); }
  myTick(dt, MUS.on && MUS.src === "mine");
}
// 12-04 背景節能：切到別的分頁（或手機回到桌面）就停音樂、暫停音訊系統；回來時 musicTick 會自己把該放的歌接上
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { for (const a of [...Object.values(MUS.el), MY.a]) { try { a && a.pause(); } catch { } } try { AC && AC.state === "running" && AC.suspend().catch(() => {}); } catch { } }
  else { try { AC && AC.state === "suspended" && AC.resume().catch(() => {}); } catch { } for (const a of Object.values(MUS.el)) a._try = 0; if (MY.a) MY.a._try = 0; }
});
// 12-04 音效延遲：第一次點畫面／按鍵就先把音訊系統開好（不然第一聲槍響要等它啟動）
function musicKick() {
  if (!MUS.unlocked) {
    MUS.unlocked = true;
    if (MUS.on && MUS.src === "game") {
      const song = musicEl(musicWant());
      if (song) { song._try = performance.now(); song.play()?.catch(() => { MUS.pend = true; }); }
    }
  }
  if (!AC) musicCtx(); if (AC && AC.state === "suspended") AC.resume().catch(() => { });
  if (!MUS.pend) return;
  MUS.pend = false;
  if (!MUS.on || document.hidden) return;
  const a = MUS.src === "game" && musicEl(musicWant());
  if (a && a.paused) a.play().catch(() => { MUS.pend = true; });
  if (MUS.src === "mine" && MY.a && MY.url && MY.a.paused && !MY.dead) myPlay(MY.a);
}
for (const ev of ["pointerdown", "touchstart", "keydown"]) addEventListener(ev, musicKick, { passive: true });
function musicToggle() { MUS.on = !MUS.on; prefSet("abyss_music", MUS.on ? "1" : "0"); if (!MUS.on) for (const a of [...Object.values(MUS.el), MY.a]) if (a) { a.pause(); a._v = 0; musApply(a, 0); } return MUS.on; }

// ---------------------------------------------------------------- 12-10 音樂來源（主人：讓玩家聽自己想聽的音樂，我們這邊不碰版權）
// MUS.src：game＝遊戲配樂｜mine＝玩家自己裝置裡的音樂檔（只在這個瀏覽器裡播、存在瀏覽器的 IndexedDB，不會上傳）｜ext＝遊戲不播音樂只留音效，玩家自己開別的 App
// 連線時不同步給隊友（各聽各的）。YouTube／Spotify 沒有接進來：Spotify 條款禁止用在遊戲、YouTube 播放器不能藏起來只留聲音。
const MY = /** @type {any} */ ({ list: [], i: 0, a: null, url: "", bad: 0, dead: false, saved: true, ready: false, cb: null });
const MY_MAX = 50, MY_SAVE_MB = 300;   // 最多 50 首；總共超過 300MB 就不存進瀏覽器（這次照播，下次要重選）
function myNote() { try { MY.cb && MY.cb(); } catch { } }
function myPlay(a) { a._try = performance.now(); const p = a.play(); if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") MUS.pend = true; }); }   // 手機要等點一下才准播；檔案壞掉走 error 事件換下一首
function myEl() {
  if (!MY.a) {
    const a = /** @type {any} */ (new Audio()); a.preload = "auto"; a.volume = 0; MY.a = a;
    const ac = musicCtx(); if (ac) try { const g = ac.createGain(); g.gain.value = 0; ac.createMediaElementSource(a).connect(g).connect(ac.destination); a._g = g; } catch { a._g = null; }
    a.addEventListener("ended", () => myLoad(MY.i + 1));
    a.addEventListener("playing", () => { MY.bad = 0; });
    a.addEventListener("error", () => { if (!MY.url || !MY.list.length) return; if (++MY.bad >= MY.list.length) { MY.dead = true; myNote(); } else myLoad(MY.i + 1); });   // 全部都播不了就停，不要一直換
  }
  return MY.a;
}
function myLoad(i) {
  const n = MY.list.length, a = myEl(), old = MY.url;
  if (!n) { MY.url = ""; MY.i = 0; try { a.pause(); a.removeAttribute("src"); a.load(); } catch { } }
  else { MY.i = ((i % n) + n) % n; MY.url = URL.createObjectURL(MY.list[MY.i].blob); a.src = MY.url; a._try = 0; }
  if (old) try { URL.revokeObjectURL(old); } catch { }
  myNote();
}
function myNext(d) { if (!MY.list.length) return; MY.dead = false; MY.bad = 0; myLoad(MY.i + d); }
function myTick(dt, on) {
  const a = MY.a; on = on && MY.list.length > 0 && !MY.dead;
  if (!on) { if (a && !a.paused) { a._v = Math.max(0, (a._v ?? 0) - dt * Math.max(MUS.vol, 0.3) / 0.6); musApply(a, a._v); if (a._v <= 0.001) a.pause(); } return; }
  const el = myEl(); if (!MY.url) myLoad(MY.i);
  const cur = el._v ?? 0; el._v = Math.max(0, Math.min(1, cur + Math.sign(MUS.vol - cur) * Math.min(Math.abs(MUS.vol - cur), dt * Math.max(MUS.vol, 0.3) / 1.2))); musApply(el, el._v);
  if (el.paused && !MUS.pend && performance.now() - (el._try ?? 0) > 1000) myPlay(el);
}
function myDb() { return new Promise((res, rej) => { try { const r = indexedDB.open("abyss_mymusic", 1); r.onupgradeneeded = () => { r.result.createObjectStore("t", { autoIncrement: true }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
function myRestore() {   // 把上次選的音樂從瀏覽器裡拿回來（只做一次）
  if (MY.ready) return; MY.ready = true;
  myDb().then((/** @type {any} */ db) => { const q = db.transaction("t").objectStore("t").getAll();
    q.onsuccess = () => { if (!MY.list.length) for (const r of q.result || []) if (r && r.blob && MY.list.length < MY_MAX) MY.list.push({ name: String(r.name || "?").slice(0, 80), blob: r.blob }); db.close(); myNote(); };
    q.onerror = () => db.close(); }).catch(() => { });
}
function mySave() {
  const keep = MY.list.reduce((s, t) => s + (t.blob.size || 0), 0) / 1048576 <= MY_SAVE_MB;
  myDb().then((/** @type {any} */ db) => new Promise((res, rej) => { const tx = db.transaction("t", "readwrite"), st = tx.objectStore("t"); st.clear(); if (keep) for (const t of MY.list) st.put({ name: t.name, blob: t.blob });
    tx.oncomplete = () => { db.close(); res(0); }; tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); }; }))
    .then(() => { MY.saved = keep; myNote(); }, () => { MY.saved = false; myNote(); });
}
function myAdd(files) {   // 回傳 { add 加了幾首, skip 不是音樂或超過上限的 }
  let add = 0, skip = 0;
  for (const f of Array.from(files || [])) {
    if (!(/^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|weba)$/i.test(f.name)) || MY.list.length >= MY_MAX) { skip++; continue; }
    const name = String(f.name).replace(/\.[^.]+$/, "").slice(0, 80);
    if (MY.list.some((t) => t.name === name && t.blob.size === f.size)) continue;
    MY.list.push({ name, blob: f }); add++;
  }
  if (add) { MY.ready = true; MY.dead = false; MY.bad = 0; if (!MY.url) myLoad(MY.list.length - add); mySave(); }
  myNote(); return { add, skip };
}
function myClear() { MY.list = []; MY.dead = false; MY.bad = 0; MY.ready = true; myLoad(0); mySave(); }
// iPhone：網頁一出聲會把別的 App 的音樂停掉；「外部 App」模式改成可以混在一起播的類型（Safari 16.4 起才有，其他瀏覽器沒這個東西就略過）
function audioSessApply() { try { const as = /** @type {any} */ (navigator).audioSession; if (as) as.type = MUS.src === "ext" ? "ambient" : "auto"; } catch { } }
function setMusicSrc(s) { if (!["game", "mine", "ext"].includes(s)) s = "game"; MUS.src = s; prefSet("abyss_music_src", s); audioSessApply(); if (s === "mine") myRestore(); myNote(); return s; }
audioSessApply(); if (MUS.src === "mine") myRestore();
export { MUS, MY, SFX, beep, musicTick, musicToggle, myAdd, myClear, myNext, myRestore, setMusicSrc, setMusicVol };
