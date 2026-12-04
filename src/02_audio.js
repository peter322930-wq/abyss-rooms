import { G } from './00_setup.js';
// ---------------------------------------------------------------- audio (tiny synth)
let AC = null; G.muted = false;
function beep(f, d = 0.06, type = "square", vol = 0.05, slide = 0) {
  if (G.muted) return; try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), AC.currentTime + d);
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch { }
}
const SFX = { shoot: () => beep(660, 0.04, "square", 0.025, -200), hit: () => beep(220, 0.05, "sawtooth", 0.04, -80), boom: () => beep(90, 0.25, "sawtooth", 0.08, -60),
  coin: () => beep(1200, 0.05, "triangle", 0.04, 300), hurt: () => beep(140, 0.2, "square", 0.08, -60), pick: () => beep(520, 0.15, "triangle", 0.06, 400), door: () => beep(300, 0.1, "triangle", 0.05, 100) };

// ---------------------------------------------------------------- 12-01 background music（檔案在 music/，授權見 credits.html）
// 每一幀 musicTick() 看現在該放哪首（關卡／Boss），淡出舊的、淡入新的。
// 手機瀏覽器只准在點擊當下開始播放，所以播不起來就等下一次觸控／按鍵再試。
const MUSIC = { f1: "music/f1.mp3", f2: "music/f2.mp3", f3: "music/f3.mp3", b1: "music/b1.mp3", b2: "music/b2.mp3", b3: "music/b3.mp3", b4: "music/b4.mp3" };
const MUS = { on: localStorage.getItem("abyss_music") !== "0", vol: Math.max(0, Math.min(1, +(localStorage.getItem("abyss_music_vol") ?? 45) / 100)), el: {}, cur: null, pend: false };
// 12-01 音量滑桿：音樂接到 WebAudio 的 GainNode 調大小（iPhone 不准用 audio.volume 調音量，GainNode 才有效）；建不起來就退回 audio.volume
function musicCtx() { try { AC = AC || new (window.AudioContext || /** @type {any} */ (window).webkitAudioContext)(); if (AC.state === "suspended") AC.resume().catch(() => { }); return AC; } catch { return null; } }
function setMusicVol(v) { MUS.vol = Math.max(0, Math.min(1, v)); localStorage.setItem("abyss_music_vol", String(Math.round(MUS.vol * 100))); const a = MUS.el[MUS.cur]; if (a && !a.paused) { a._v = MUS.vol; musApply(a, a._v); } }   // 12-01 拉滑桿馬上生效
// 12-01 主人回報：手機（Telegram 內建瀏覽器等）關音樂、調音量都沒反應 → 有些瀏覽器不讓音樂走 WebAudio（GainNode 沒作用），
// 所以同時設 GainNode 和 audio.volume（各給平方根，兩個都有效時相乘剛好等於目標音量），0 的時候再加 muted 保險
function musApply(a, v) { const s = Math.sqrt(Math.max(0, Math.min(1, v))); try { if (a._g) a._g.gain.value = s; } catch { } try { a.volume = s; } catch { } a.muted = v <= 0.001; }
function musicWant() {
  if (!G.R || !G.room || ["lobby", "mp", "over"].includes(G.state)) return null;
  const f = G.R.floor;
  if (f === 4) return "b4";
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
  const want = MUS.on ? musicWant() : null; MUS.cur = want;
  for (const [k, a] of Object.entries(MUS.el)) {   // 自己記音量 a._v（iPhone 的 audio.volume 改不了，不能拿它判斷淡出完了沒）
    const target = k === want ? MUS.vol : 0, cur = a._v ?? 0;
    a._v = Math.max(0, Math.min(1, cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), dt * Math.max(MUS.vol, 0.3) / 1.2)));   // 約 1.2 秒淡入淡出
    musApply(a, a._v);
    if (a._v <= 0.001 && k !== want && !a.paused) a.pause();
  }
  const a = musicEl(want), now = performance.now();
  if (a && a.paused && !MUS.pend && now - (a._try ?? 0) > 1000) { a._try = now; const p = a.play(); if (p && p.catch) p.catch(() => { MUS.pend = true; }); }
}
// 12-04 背景節能：切到別的分頁（或手機回到桌面）就停音樂、暫停音訊系統；回來時 musicTick 會自己把該放的歌接上
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { for (const a of Object.values(MUS.el)) { try { a.pause(); } catch { } } try { AC && AC.state === "running" && AC.suspend(); } catch { } }
  else { try { AC && AC.state === "suspended" && AC.resume(); } catch { } for (const a of Object.values(MUS.el)) a._try = 0; }
});
// 12-04 音效延遲：第一次點畫面／按鍵就先把音訊系統開好（不然第一聲槍響要等它啟動）
function musicKick() { if (!AC) musicCtx(); if (AC && AC.state === "suspended") AC.resume().catch(() => { }); if (!MUS.pend) return; MUS.pend = false; const a = musicEl(MUS.cur); if (a && a.paused) a.play().catch(() => { MUS.pend = true; }); }
for (const ev of ["pointerdown", "touchstart", "keydown"]) addEventListener(ev, musicKick, { passive: true });
function musicToggle() { MUS.on = !MUS.on; localStorage.setItem("abyss_music", MUS.on ? "1" : "0"); if (!MUS.on) for (const a of Object.values(MUS.el)) { a.pause(); a._v = 0; musApply(a, 0); } return MUS.on; }

export { MUS, SFX, beep, musicTick, musicToggle, setMusicVol };
