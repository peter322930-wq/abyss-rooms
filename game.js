// 深淵房間 - game engine. Original code. Credits: see CREDITS.md
(() => {
"use strict";
// 11-30 共用遊戲狀態：各模組之間會互相改的狀態都放在這裡（玩家 P、這一局 R、目前房間 room、子彈／敵人清單…）
const G = {};
// 12-01 中英切換：build.js 會把程式裡每個中文字串自動包成 _L("…")／_L`…`。中文模式原樣回傳；英文模式查 lang/en.js（找不到就顯示中文並記進 I18N_MISS）。
// 語言在 i18n.js 決定（網址 ?lang= ＞ 玩家選過的 ＞ 瀏覽器語言），切換語言會重新整理頁面。
// 12-05 加日文：LANG＝"ja" 時 I18N_EN 指向 lang/ja.js（名字沿用 I18N_EN，意思是「自己語言的對照表」）
const LANG = window.ABYSS_LANG === "en" ? "en" : window.ABYSS_LANG === "ja" ? "ja" : window.ABYSS_LANG === "ko" ? "ko" : window.ABYSS_LANG === "zhs" ? "zhs" : "zh", I18N_EN = LANG === "en" ? (window.ABYSS_EN || {}) : LANG === "ja" ? (window.ABYSS_JA || {}) : LANG === "ko" ? (/** @type {any} */ (window).ABYSS_KO || {}) : LANG === "zhs" ? (/** @type {any} */ (window).ABYSS_ZHS || {}) : null, I18N_MISS = new Set();   // 12-05 zhs＝簡體中文（lang/zhs.js，OpenCC 從繁中自動轉）
const I18N_VAL = LANG === "ja" || LANG === "ko" || LANG === "zhs" ? new Set(Object.values(I18N_EN)) : null;   // 已經翻成日文的字（日文裡也有漢字，trNode 不要再查一次）
const I18N_KANA = /[぀-ヿ]/, I18N_HANGUL = /[가-힣]/;   // 12-06 加韓文
function _L(s, ...v) {
  if (Array.isArray(s) && /** @type {any} */ (s).raw) {
    const join = () => s.reduce((a, p, i) => a + p + (i < v.length ? v[i] : ""), "");
    if (!I18N_EN) return join();
    const key = s.reduce((a, p, i) => a + p + (i < v.length ? "{" + i + "}" : ""), ""), t = i18nGet(key);
    if (t == null) { I18N_MISS.add(key); return join(); }
    return t.replace(/\{(\d+)\}/g, (m, k) => (+k < v.length ? String(v[+k]) : m));
  }
  if (!I18N_EN || typeof s !== "string") return s;
  const t = i18nGet(s); if (t == null) { I18N_MISS.add(s); return s; } return t;
}
// 12-01 多人連線：房主傳來的文字（橫幅、飄字、等待訊息、結算）是房主的語言 → 客人這邊自動認出來、換成自己的語言。
// 不管房主是中文還是英文都可以（英文→中文用反查表）；有數字的句子用範本比對（{0}{1} 的值也會再翻一次，例如 Boss 名字）。
const I18N_ANY = new Map(); let I18N_PAT = null;
// 12-05 加日文：房主可能是中文／英文／日文，先認出來源語言（有假名＝日文、有漢字＝中文、其他＝英文），變回中文原文再換成自己的語言。
//   不是日文玩家的人第一次碰到日文才載 lang/ja.js（ABYSS_LOADJA，在 index.html）；純漢字的日文會被當中文，查不到就原樣顯示。
function i18nAny(s) {
  if (typeof s !== "string" || !s) return s;
  const W = /** @type {any} */ (window), kana = I18N_KANA.test(s), hg = !kana && I18N_HANGUL.test(s), src = kana ? "ja" : hg ? "ko" : I18N_CJK.test(s) ? "zh" : "en";
  if (src === LANG) return s;   // 已經是自己的語言
  if (kana && !W.ABYSS_JA) { W.ABYSS_LOADJA?.(); return s; } if (hg && !W.ABYSS_KO) { W.ABYSS_LOADKO?.(); return s; }
  // 傷害數字沒有翻譯，連線彈幕中不要為每一個新數字掃描數千個詞條。
  if (!I18N_CJK.test(s) && !kana && !hg && !/[a-z]/i.test(s)) return s;
  if (src === "en" && !W.ABYSS_EN) { W.ABYSS_LOADEN?.(); return s; }
  if (I18N_PAT && (I18N_PAT.en !== W.ABYSS_EN || I18N_PAT.ja !== W.ABYSS_JA || I18N_PAT.ko !== W.ABYSS_KO || I18N_PAT.zhs !== W.ABYSS_ZHS)) {
    I18N_PAT = null; I18N_ANY.clear();
  }
  if (I18N_ANY.has(s)) return I18N_ANY.get(s);
  const D = { en: W.ABYSS_EN || {}, ja: W.ABYSS_JA || {}, ko: W.ABYSS_KO || {}, zhs: W.ABYSS_ZHS || {} };
  if (!I18N_PAT) {
    I18N_PAT = { en: W.ABYSS_EN, ja: W.ABYSS_JA, ko: W.ABYSS_KO, zhs: W.ABYSS_ZHS,
      rev: { en: new Map(), ja: new Map(), ko: new Map(), zhs: new Map() }, pat: { zh: [], en: [], ja: [], ko: [] } };
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), zhSeen = new Set();
    const mk = (from, k) => { const order = []; const re = new RegExp("^" + esc(from).replace(/\\\{(\d+)\\\}/g, (m, i) => { order.push(+i); return "([\\s\\S]*?)"; }) + "$"); return [re, order, k]; };
    for (const L of ["en", "ja", "ko"]) for (const [k, v] of Object.entries(D[L])) {
      I18N_PAT.rev[L].set(v, k);
      if (/\{\d+\}/.test(k)) { I18N_PAT.pat[L].push(mk(v, k)); if (!zhSeen.has(k)) { zhSeen.add(k); I18N_PAT.pat.zh.push(mk(k, k)); } }
    }
    for (const [k, v] of Object.entries(D.zhs)) { I18N_PAT.rev.zhs.set(v, k); if (/\{\d+\}/.test(k)) I18N_PAT.pat.zh.push(mk(v, k)); }   // 12-05 簡體房主的字 → 繁中原文
  }
  const dst = (k) => LANG === "zh" ? k : (LANG === "en" ? D.en : LANG === "ja" ? D.ja : LANG === "ko" ? D.ko : D.zhs)[k];
  const zh = src === "zh" ? (I18N_PAT.rev.zhs.get(s) ?? s) : I18N_PAT.rev[src].get(s) ?? I18N_PAT.rev[src].get(s.trim());
  let out = zh == null ? null : LANG === "zh" ? zh : i18nGet(zh);
  if (out == null) for (const [re, order, k] of I18N_PAT.pat[src]) { const t = dst(k); if (t == null) continue; const m = re.exec(s); if (!m) continue; const vals = []; order.forEach((x, i) => { vals[x] = i18nAny(m[i + 1]); }); out = t.replace(/\{(\d+)\}/g, (x, i) => vals[+i] ?? x); break; }
  if (out == null) out = s;
  if (I18N_ANY.size > 800) I18N_ANY.clear(); I18N_ANY.set(s, out); return out;
}
// 查表：先查原文，查不到就去掉前後空白再查（保留原本的空白）
function i18nGet(k) { let t = I18N_EN[k]; if (t != null) return t; const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(k); t = I18N_EN[m[2]]; return t == null ? null : m[1] + t + m[3]; }
window.ABYSS_L = _L;   // net.js 等沒有被 build 包到的檔案用
// 11-29 anti-tamper (owner's engineer friend changed DATA.weapons from the browser console): the game tables are frozen, so
// console edits such as DATA.weapons.pistol.dmg = 999 do nothing. Everything else (player, run, saves) already lives inside this
// closure; the test hook below is only exposed when the page is opened from disk (file://), never on the website.
// NOTE: this stops casual console cheats only - a determined player can still edit the code; real rewards need a server check.
(function deepFreeze(o) { if (!o || typeof o !== "object" || Object.isFrozen(o)) return; Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); })(DATA);
const T = 40, RW = GEN.RW, RH = GEN.RH, VW = RW * T, VH = RH * T;
const cv = /** @type {HTMLCanvasElement} */ (document.getElementById("game")); let cx = cv.getContext("2d");
// 12-02 手機直立：HUD 畫到遊戲畫面上方的另一張畫布（#hudTop），畫完再切回來（14c_draw_hud.js 的 hudDock）
const cxMain = cx; function setCx(c) { cx = c || cxMain; }
const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
// 設定可以暫存在這個分頁。帳號、結算和中途存檔仍須真正寫入才算成功。
const tempPrefs = new Map();
function storageWarning() {
  if (G.storageWarning) return;
  G.storageWarning = true;
  const note = document.createElement("button"); note.id = "storageWarning"; note.type = "button";
  note.textContent = _L("⚠ 瀏覽器無法儲存資料，關閉分頁後可能遺失進度。點此關閉");
  note.onclick = () => note.remove();
  document.body.appendChild(note);
}
function prefGet(key) {
  if (tempPrefs.has(key)) return tempPrefs.get(key);
  try { return localStorage.getItem(key); } catch { storageWarning(); return null; }
}
function prefSet(key, value) {
  try { localStorage.setItem(key, value); tempPrefs.delete(key); }
  catch { tempPrefs.set(key, value); storageWarning(); }
}
// 文字中的表情會被 icNode 換成圖片，比對 textContent 會誤認為每一幀都改過。
const uiText = new WeakMap();
function updateUiText(el, text) {
  if (uiText.get(el) === text) return false;
  uiText.set(el, text); el.textContent = text;
  return true;
}
// 11-30 操作設定（存在這台裝置）：按鈕大小、左手模式、受傷震動、畫質（auto 會在卡頓時自動降級）
const CTRL = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem("abyss_ctrl") || "{}") || {}; } catch { } return Object.assign({ size: 1, left: false, vib: true, quality: "auto", bloom: /** @type {any} */ ("auto"), bloomPower: 65, particles: "auto", contrast: false, alerts:true, selfFX:100, teamFX:65, dimFlash: matchMedia("(prefers-reduced-motion: reduce)").matches, shake: "mid", feel: true, gfx: true, cam: "auto", dlg: "m", hud: "m", hudA: 1, hudHide: false, dps: true, btnA: 1, lay: /** @type {any} */ (null) }, o); })();   // 12-06 btnA：手機按鈕不透明度（玩家建議半透明）   // 12-03 shake：畫面震動 強／中／關
// 12-06 主人：自訂按鍵位置。CTRL.lay = { l: 橫拿, p: 直拿 }，每顆按鈕存「中心點佔螢幕的比例」[x, y]，換手機／解析度不會跑掉
// 舊版設定或遭截斷的本機偏好不應讓畫質、控制面板與實際繪圖狀態不一致。
if (!["auto", false, true].includes(CTRL.bloom)) CTRL.bloom = "auto";
CTRL.bloomPower = Number.isFinite(CTRL.bloomPower) ? Math.round(Math.max(0, Math.min(100, CTRL.bloomPower))) : 65;
if (!["auto", "low", "balanced", "high"].includes(CTRL.quality)) CTRL.quality = "auto";
if (!["auto", "low", "mid", "high"].includes(CTRL.particles)) CTRL.particles = "auto";
const LAY_IDS = ["bFire", "bRoll", "bSwap", "bUse", "bSkill", "bPause"];
function layKey() { return innerWidth >= innerHeight ? "l" : "p"; }
function layNow() { const L = CTRL.lay && CTRL.lay[layKey()];
  if (!L || typeof L !== "object") return null;
  for (const id of LAY_IDS) {
    const p = L[id];
    if (p && (!Array.isArray(p) || p.length !== 2 || !p.every((v) => Number.isFinite(v) && v >= 0 && v <= 1))) return null;
  }
  return LAY_IDS.some(id => L[id]) ? L : null; }
function applyLayout() {
  const L = layNow();
  for (const id of LAY_IDS) {
    const b = $(id); if (!b) continue; const p = L && L[id], s = b.style;
    if (!p) { s.left = s.top = s.right = s.bottom = s.translate = ""; if (id === "bPause") s.transform = ""; continue; }
    // 同一份配置換到較窄的螢幕，仍要能按到整顆按鈕；不改動存下來的比例。
    const half = id === "bPause" ? 21 : Math.ceil(({ bFire: 46, bRoll: 31, bSwap: 27, bUse: 31, bSkill: 29 }[id] || 31) * ctlScale());
    const safe = (v, a, z) => "clamp(max(" + half + "px, " + half + "px + env(safe-area-inset-" + a + ")), " + (v * 100).toFixed(2) + "%, calc(100% - " + half + "px - env(safe-area-inset-" + z + ")))";
    s.left = safe(p[0], "left", "right"); s.top = safe(p[1], "top", "bottom"); s.right = s.bottom = "auto"; s.translate = "-50% -50%"; if (id === "bPause") s.transform = "none";
  }
}
/** 搖桿在哪一邊：有自訂配置就看射擊鈕在哪邊（射擊在左＝搖桿在右），沒有就看左手模式 */
function stickOnRight() { const p = layNow()?.bFire; return p ? p[0] < 0.5 : !!CTRL.left; }
function applyCtrl() { syncVisualSettings(); applyLayout(); document.body.classList.toggle("ctl-left", !!CTRL.left); document.documentElement.style.setProperty("--bs", String(ctlScale())); document.documentElement.style.setProperty("--ba", String(Math.max(0.3, Math.min(1, Number(CTRL.btnA) || 1)))); }
// 12-03 主人：按鈕大小 100%～200% 自由拉；直式手機太窄時自動縮到放得下（不會跑出螢幕外）
function ctlScale() {
  const requested = clamp(Number(CTRL.size) || 1, 1, 2), wide = innerWidth > innerHeight;
  // 橫向最上面的換槍鍵佔 159 + 54 px。保留上下邊距，不改玩家儲存的偏好。
  const fit = Math.min((innerWidth - 12) / (wide ? 301 : 262), (innerHeight - 12) / (wide ? 213 : 186));
  return Math.min(requested, Math.max(1, Math.floor(fit * 100) / 100));
}
addEventListener("resize", () => applyCtrl());
function saveCtrl() { prefSet("abyss_ctrl", JSON.stringify(CTRL)); applyCtrl(); }
G.autoLow = !!((navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (/** @type {any} */ (navigator).deviceMemory || 8) <= 2);
applyCtrl(); try { document.fonts?.load?.("16px Cubic11"); } catch { }   // 先載入像素字型，畫布第一幀就用得到

// ---------------------------------------------------------------- 11-29 pixel art v2 (Grok sprites in art/v2/, manifest.json).
// Any sprite that is missing falls back to the original canvas drawing, so the old look is always one toggle away (?art=classic).
// 11-29: only Claude's pixel set is kept (owner's choice). Missing sprites still fall back to the old canvas drawing.
const QS = new URLSearchParams(location.search);
const ART_SETS = { claude: { label: _L("月影苔庭"), base: QS.get("artbase2") || "art/claude/" } };   // artbase2= only for tests
const ART = { mode: "claude", S: {}, ok: {}, total: 0, done: 0, doneAt: 0 };
for (const [set, def] of Object.entries(ART_SETS)) {
  ART.S[set] = {};
  if (location.protocol === "file:") break;   // file:// cannot fetch (and stalls headless virtual time) -> classic look
  // 12-04 載入加速：200 多張小圖改成先載 atlas（tools/build_atlas.py 拼的幾張大圖），在瀏覽器切回一張一張；atlas 沒有的圖照舊單張載
  const getJ = (f) => fetch(def.base + f, { cache: "no-cache" }).then((r) => r.ok ? r.json() : null).catch(() => null);
  // 12-05 index.html 開頭的小腳本已經先開始抓 manifest／atlas 和大圖（window.__ART0／__ART0S），這裡直接接手，不用等遊戲程式下載完才開始
  const W0 = /** @type {any} */ (window), early = !QS.get("artbase2") && W0.__ART0;
  (early ? early.then((/** @type {any[]} */ a) => a && a[0] ? a : Promise.all([getJ("manifest.json"), getJ("atlas.json")])) : Promise.all([getJ("manifest.json"), getJ("atlas.json")])).then(([m, at]) => {
    if (!m || typeof m !== "object") return;
    ART.ok[set] = true; artLabel?.(); ART.total = Object.keys(m).length; ART.done = 0;   // 登記後即可使用，切圖延至首次繪製。
    const fin = () => { if (++ART.done >= ART.total && !ART.doneAt) ART.doneAt = Math.round(performance.now()); };
    const put = (p, info, img) => { const fr = info.frames || Math.max(1, Math.round(img.width / (info.w || img.height))); const key = p.replace(/\.png$/i, ""); ART.S[set][key] = { img, frames: fr, w: info.w || img.width / fr, h: info.h || img.height, key }; };
    const single = (p, info) => { const img = new Image(); img.onerror = fin; img.onload = () => { put(p, info, img); fin(); }; img.src = def.base + p + "?v=202612181937"; };
    // 一張表只註冊位置。第一次取 img 才切出小圖，之後直接讀快取；
    // 保留現有 blit、著色、圖鑑及自訂武器都依賴的獨立圖片座標。
    const files = Array.isArray(at?.sheets) ? at.sheets : [];
    const groups = files.map(() => []);
    for (const [p, info] of Object.entries(m)) {
      const rect = at?.map?.[p];
      if (Array.isArray(rect) && Number.isInteger(rect[0]) && groups[rect[0]]) groups[rect[0]].push(p);
      else single(p, info);
    }
    const pre = early && Array.isArray(W0.__ART0S) && W0.__ART0S.length === files.length ? W0.__ART0S : null;
    files.forEach((name, i) => {
      const paths = groups[i]; if (!paths.length) return;
      const sh = pre ? pre[i] : new Image();
      const settle = () => {
        sh.onload = sh.onerror = null;
        for (const p of paths) {
          const [, x, y, w, h] = at.map[p], info = m[p];
          if (![x, y, w, h].every(Number.isInteger) || x < 0 || y < 0 || w <= 0 || h <= 0 ||
              x + w > sh.naturalWidth || y + h > sh.naturalHeight) { single(p, info); continue; }
          const key = p.replace(/\.png$/i, ""), frames = info.frames || Math.max(1, Math.round(w / (info.w || h)));
          const sprite = { key, frames, w: info.w || w / frames, h: info.h || h,
            get img() {
              const c = document.createElement("canvas"); c.width = w; c.height = h;
              c.getContext("2d").drawImage(sh, x, y, w, h, 0, 0, w, h);
              Object.defineProperty(sprite, "img", { value: c, enumerable: true });
              return c;
            }
          };
          ART.S[set][key] = sprite; fin();
        }
      };
      if (!pre) sh.src = def.base + name + "?v=" + at.v;
      if (sh.complete) settle(); else sh.onload = sh.onerror = settle;
    });
  });
}
const spr = (k) => ART.S[ART.mode]?.[k] ?? null;
const wSpr = (id) => spr("weapons/" + (id === "modgun" ? ABYSS_MODW.look || "pistol" : id));   /* 12-04 自訂武器用玩家選的外觀 */
// 12-01 主人：Emoji 換成自製像素圖示（art/claude_src/icons_1201.py 畫的）；沒載入（原版畫風／file://）就照舊顯示字元。新增遺物圖示兩邊都要加
const ICON = { "✦": "power", "⚙": "haste", "◈": "split", "➹": "pierce", "↯": "bounce", "◉": "seek", "♥": "vamp", "❤": "heart", "⬡": "shield", "»": "boots", "⚅": "crit", "♨": "burn", "●": "big", "⊕": "magnet", "❄": "frost", "▮": "beam", "◠": "reach", "⟲": "mirror", "💧": "manamag", "🌀": "siphon", "🔋": "thrift", "☾": "roll", "🪐": "orbit", "🔀": "fork", "🔭": "scope", "🥊": "knuckle", "💟": "overheal", "🐷": "piggy", "💢": "laststand", "💰": "coin", "💎": "gem", "🔫": "gun",
  // 12-01 第二批：大廳／選單／成就／外觀／提示文字
  "⚠": "warn", "👑": "crown", "☠": "skull", "🏆": "trophy", "⚔": "swords", "🔥": "burn", "💥": "blast", "🔴": "ruby", "📖": "book", "🚪": "door", "✚": "heal", "☁": "cloud", "📱": "phone", "🎵": "note", "♪": "note", "💾": "save", "⏱": "timer", "📜": "scroll", "🏮": "lantern", "✔": "check", "🔄": "refresh", "💣": "bomb", "🧙": "wizard", "🎭": "masks", "👥": "party", "🔊": "sound", "🔇": "mute", "🌿": "vine", "🔒": "lock", "🔵": "blue_orb", "▶": "play", "☢": "hazard", "🎨": "palette", "🧊": "ice_cube", "🧲": "magnet", "⏳": "hourglass", "🎚": "slider", "🙂": "smile", "🫗": "potion", "🧪": "potion", "💬": "speech", "⛲": "fountain", "🛡": "shield", "🪞": "mirror", "🎁": "gift", "📦": "crate", "🔮": "orb", "🛒": "cart", "🍃": "leaf", "🥷": "ninja", "✨": "sparkles", "🌈": "rainbow", "☀": "sun", "🐱": "cat" };
const ICON_RE = new RegExp("(" + Object.keys(ICON).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")️?", "gu");
// 12-01 網頁上（大廳、選單、成就、外觀…）的文字：出現上面的字元就自動換成像素圖（之後新加的選單文字也會自動換）
function icNode(root) {
  if (!ART.ok[ART.mode] || !root) return;
  const base = ART_SETS[ART.mode].base, list = [];
  if (root.nodeType === 3) list.push(root);
  else { const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (tw.nextNode()) list.push(tw.currentNode); }
  for (const n of list) {
    const p = n.parentElement, s = n.nodeValue; if (!p || !s || p.closest("script,style,textarea,input,option,title,#hud-touch")) continue;
    ICON_RE.lastIndex = 0; if (!ICON_RE.test(s)) continue;
    const frag = document.createDocumentFragment(); let last = 0, m; ICON_RE.lastIndex = 0;
    while ((m = ICON_RE.exec(s))) { if (m.index > last) frag.append(s.slice(last, m.index)); const img = document.createElement("img"); img.className = "ic1"; img.src = base + "icons/" + ICON[m[1]] + ".png?v=202612181937"; img.alt = m[1]; frag.append(img); last = m.index + m[0].length; }
    if (last < s.length) frag.append(s.slice(last)); n.replaceWith(frag);
  }
}
// 12-01 英文模式：網頁上（index.html 寫死的、innerHTML 塞進來的）還是中文的文字節點和 title／placeholder，整段查 lang/en.js 換掉
const I18N_CJK = /[㐀-鿿豈-﫿]/;   // 只看漢字（全形空白、標點不算，英文句子裡也會有）
function trNode(root) {
  if (!I18N_EN || !root) return;
  const one = (n) => { const s = n.nodeValue, k = s.trim(); if (!k || !I18N_CJK.test(k) || I18N_VAL && (I18N_VAL.has(k) || I18N_KANA.test(k))) return; const p = n.parentElement; if (!p || p.closest("script,style,textarea,[translate=no]")) return; const t = I18N_EN[k]; if (t == null) { I18N_MISS.add(k); return; } n.nodeValue = s.replace(k, t); };
  if (root.nodeType === 3) one(root);
  else if (root.nodeType === 1) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; while (tw.nextNode()) list.push(tw.currentNode); list.forEach(one);
    for (const el of [root, ...root.querySelectorAll("[title],[placeholder],[aria-label]")]) for (const a of ["title", "placeholder", "aria-label"]) { const v = el.getAttribute?.(a); if (v && I18N_CJK.test(v) && I18N_EN[v.trim()] != null) el.setAttribute(a, I18N_EN[v.trim()]); }
  }
}
trNode(document.body); if (I18N_EN) document.title = I18N_EN[document.title] ?? document.title;
new MutationObserver((ms) => { for (const m of ms) { if (m.type === "characterData") { trNode(m.target); icNode(m.target); } else for (const n of m.addedNodes) { trNode(n); icNode(n); } } }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
// 12-01 畫布上的文字（橫幅、飄字、狀態）：字元換成像素圖示，照目前 textAlign 對齊；黑色字影那一次只留位置不畫圖
function fillTextIc(t, x, y, size = parseInt(cx.font) || 14) {
  ICON_RE.lastIndex = 0; if (!ART.ok[ART.mode] || !ICON_RE.test(String(t))) { cx.fillText(t, x, y); return; }
  const parts = String(t).split(ICON_RE), sz = Math.round(size * 1.1), shadow = cx.fillStyle === "#000000";
  const seg = parts.map((p, i) => i % 2 ? { ic: p, w: icSpr(p) ? sz + 1 : cx.measureText(p).width } : { t: p, w: cx.measureText(p).width });
  const w = seg.reduce((a, s) => a + s.w, 0), al = cx.textAlign; let x0 = al === "center" ? x - w / 2 : al === "right" || al === "end" ? x - w : x; cx.textAlign = "left";
  for (const s of seg) { if (s.ic !== undefined) { const sp = icSpr(s.ic); if (sp) { if (!shadow) cx.drawImage(sp.img, 0, 0, sp.w, sp.h, Math.round(x0), Math.round(y - sz * 0.85), sz, sz); } else cx.fillText(s.ic, x0, y); } else if (s.t) cx.fillText(s.t, x0, y); x0 += s.w; }
  cx.textAlign = al;
}
const icSpr = (g) => ICON[g] ? spr("icons/" + ICON[g]) : null;
function icDraw(g, x, y, size) { const s = icSpr(g); if (s) { cx.drawImage(s.img, 0, 0, s.w, s.h, Math.round(x), Math.round(y), size, size); return size; } cx.fillText(g, x, y + size * 0.8); return cx.measureText(g).width; }   // 畫在 (x, y) 左上角；回傳佔的寬度
function icHtml(g, cls = "pic") { return ICON[g] && ART.ok[ART.mode] ? `<img class="${cls}" src="${ART_SETS[ART.mode].base}icons/${ICON[g]}.png?v=202612181937" alt="${g}">` : g; }
const tintCache = new Map();
function tinted(s, color) {   // solid-color silhouette (hit flash / wind-up blink / player bullet colors), cached per sprite+color
  const key = (s.key || s.img.src) + color;   /* 12-04 atlas 切出來的圖是 canvas，沒有 src */ let c = tintCache.get(key); if (c) return c;
  c = document.createElement("canvas"); c.width = s.img.width; c.height = s.img.height; const g = c.getContext("2d");
  g.drawImage(s.img, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  if (tintCache.size >= 192) tintCache.delete(tintCache.keys().next().value);
  tintCache.set(key, c); return c;
}
// draw frame `f` of sprite s centred on (x,y) at width `dw` (keeps aspect); flip = mirror horizontally
function blit(s, x, y, f, dw, flip = false, src = null, ay = 0.5) {
  const dh = dw * s.h / s.w; f = ((f % s.frames) + s.frames) % s.frames;
  cx.save(); cx.translate(x, y); if (flip) cx.scale(-1, 1);
  cx.drawImage(src || s.img, f * s.w, 0, s.w, s.h, -dw / 2, -dh * ay, dw, dh); cx.restore();
}
const animF = (fps, off = 0) => Math.floor(performance.now() / 1000 * fps + off);

// Load only the current biome. Retain two decoded plates for low-memory devices.
// The scene is decoration: no baked enemies, doors, barriers, hazards or projectiles.
const MOON_SCENES = ["", "garden", "frost", "forge", "dusk"];
const MOON_BG = new Map();
function moonPlateReady(stage) {
  if (!MOON_SCENES[stage]) return false;
  let im = MOON_BG.get(stage);
  if (!im) {
    im = new Image(); im.decoding = "async";
    im.src = "art/moon/" + MOON_SCENES[stage] + ".webp?v=202612181937";
    if (MOON_BG.size >= 2) MOON_BG.delete(MOON_BG.keys().next().value);
    MOON_BG.set(stage, im);
  }
  return im.complete && im.naturalWidth > 0;
}
function drawMoonPlate(ctx, stage, hub = false) {
  if (!moonPlateReady(stage)) return false;
  const im = MOON_BG.get(stage), w = im.naturalWidth, h = im.naturalHeight;
  // Fit the lintel above the first walkable row and keep the lower shoreline behind the threshold.
  const wall = Math.round(h * .23), edge = Math.round(h * .898), top = hub ? 92 : 74;
  ctx.save(); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(im, 0, 0, w, wall, 0, 0, VW, top);
  ctx.drawImage(im, 0, wall, w, edge - wall, 0, top, VW, 440 - top);
  ctx.drawImage(im, 0, edge, w, h - edge, 0, 440, VW, 40);
  if (!hub) {
    // Lightly veil decorative trim that overlaps the playable floor.
    ctx.fillStyle = "rgba(6,15,24,.25)";
    ctx.fillRect(40, 40, VW - 80, top - 40);
    ctx.fillStyle = "rgba(6,15,24,.13)";
    ctx.fillRect(40, top, 38, 440 - top); ctx.fillRect(VW - 78, top, 38, 440 - top);
  }
  ctx.restore(); return true;
}
const LAMP_POINTS = [
  [], [[145,46],[750,332]], [[111,50],[759,368],[314,28],[484,28]], [[70,48],[48,391],[754,391],[145,65],[656,65]], [[125,60],[764,359]]
];
function courtLamps(floor, hub = false) {
  if (!G.bloomK || !LAMP_POINTS[floor]) return;
  const phase = CTRL.dimFlash ? 0 : performance.now() / 660;
  const moon = ["", "255,208,93", "134,203,255", "255,113,24", "189,135,255"][floor];
  const lamp = floor === 4 ? "198,154,255" : floor === 3 ? "255,91,34" : "255,167,50";
  cx.save(); cx.globalCompositeOperation = "lighter";
  moonGlow(400, hub ? 42 : 35, 63, moon, .83);
  moonGlow(400, hub ? 45 : 36, 32, moon, .48);
  for (const [x,y] of LAMP_POINTS[floor]) {
    const py = hub && y < 80 ? y * 1.24 : y;
    moonGlow(x, py, 74, lamp, .56 + .06 * Math.sin(phase + x));
    moonGlow(x, py, 28, lamp, .79);
  }
  cx.restore();
}

// Moon Court. Device-only preferences never change collision, bullet count or timing.
function syncVisualSettings() {
  const tier = CTRL.quality === "low" || (CTRL.quality === "auto" && G.autoLow) ? 0 :
    CTRL.quality === "balanced" || (CTRL.quality === "auto" && isTouch) ? 1 : 2;
  G.lowFx = tier === 0;
  G.visualTier = tier;
  const amount = Number.isFinite(CTRL.bloomPower) ? clamp(CTRL.bloomPower, 0, 100) : 65;
  const bloom = CTRL.bloom === "auto" ? tier > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches : CTRL.bloom === true;
  G.bloomK = bloom ? amount * 0.01 * (CTRL.dimFlash ? 0.6 : 1) : 0;
  G.particleTier = CTRL.particles === "low" ? 0 : CTRL.particles === "mid" ? 1 : CTRL.particles === "high" ? 2 : tier;
  G.particleCap = [120, 260, 450][G.particleTier];
  G.particleRate = [0.35, 0.68, 1][G.particleTier];
  G.maxPfx = [5, 14, 28][G.particleTier];
  const html = document.documentElement, mode = G.bloomK ? "on" : "off";
  if (html.dataset.bloom !== mode) html.dataset.bloom = mode;
  if (html.style.getPropertyValue("--bloom-power") !== String(G.bloomK)) html.style.setProperty("--bloom-power", String(G.bloomK));
}
// Selected emissive sources only. No full-frame readback, CPU blur or framebuffer copies.
// The cached two-scale kernels retain a sharp core. Disabled and 0% never request one.
const MOON_LIGHTS = new Map();
function moonKernel(rgb) {
  let c = MOON_LIGHTS.get(rgb);
  if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = 96;
  const g = c.getContext("2d"), k = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, a] of [[0, 1], [0.12, .89], [.25, .58], [.46, .26], [.68, .095], [1, 0]]) k.addColorStop(at, "rgba(" + rgb + "," + a + ")");
  g.fillStyle = k; g.fillRect(0, 0, 96, 96);
  if (MOON_LIGHTS.size >= 24) MOON_LIGHTS.clear();
  MOON_LIGHTS.set(rgb, c); return c;
}
function moonGlow(x, y, radius, rgb, alpha) {
  if (!G.bloomK || !(radius > 0) || !(alpha > 0)) return;
  const a = cx.globalAlpha;
  cx.globalAlpha = Math.min(1, a * G.bloomK * alpha);
  cx.drawImage(moonKernel(rgb), x - radius, y - radius, radius * 2, radius * 2);
  cx.globalAlpha = a;
}
function courtLightPass() {
  if (!G.bloomK) return;
  const floor = G.R.floor;
  const lamp = ["", "255,176,57", "112,218,255", "255,94,36", "169,131,255", "151,142,235"][floor] || "255,188,95";
  cx.save(); cx.globalCompositeOperation = "lighter";
  for (const e of G.enemies) {
    if (e.dead || e.projG || e.spawn > 0 || !e.boss || outsideView(e.x, e.y, e.r * 2)) continue;
    moonGlow(e.x, e.y - e.r * .93, e.r * .72, lamp, .72);
    moonGlow(e.x, e.y - e.r * .15, e.r * 1.2, lamp, .28);
  }
  for (const p of G.PL) if (p.hp > 0 && here(p) && p.recoil > 0 && !CTRL.dimFlash) {
    moonGlow(p.x + 29 * Math.cos(p.aim), p.y + 29 * Math.sin(p.aim), 26, "255,181,52", Math.min(.9, p.recoil * .22));
  }
  cx.restore();
}

// 只管畫面。保留彈體、判定、遊戲時間、網路快照與玩家指定的泛光強度。
G.frameBudget = (() => {
  const lowDevice = !!G.autoLow;
  const samples = new Float32Array(360);
  let crowd=0, count=0, cursor=0, avg=16.67, slow=0, calm=0, hot=0, level=0;
  function reset(){
    count=cursor=slow=calm=hot=0; avg=16.67;
  }
  function sample(ms){
    const auto=CTRL.quality==="auto";
    if(!auto){level=slow=calm=hot=0;}
    if(G.state!=="play"||G.mapBig||document.hidden||ms<=0||ms>=250){
      slow=calm=hot=0;return false;
    }
    samples[cursor]=ms;cursor=(cursor+1)%samples.length; count=Math.min(count+1,samples.length);
    avg+=(Math.min(80,ms)-avg)*Math.min(.25,ms/240);
    if(!auto)return false;
    const load=G.bullets.length+G.parts.length*.45+G.texts.length*2;
    const strained=avg>23||(avg>19&&load>240);
    slow=strained?slow+ms:Math.max(0,slow-ms);
    calm=avg<19&&load<210?calm+ms:0;
    hot=avg>25?hot+ms:0;
    // 快降慢升，兩段效果之後才降低自動解析度。低記憶體裝置維持原解析度上限。
    if(slow>=450&&level<2){level++;slow=calm=0;}
    if(hot>=2000&&!G.autoLow){G.autoLow=true;hot=calm=0;return true;}
    if(calm>=3500&&level>0){level--;slow=calm=0;}
    if(calm>=10000&&!level&&G.autoLow&&!lowDevice){G.autoLow=false;reset();return true;}
    return false;
  }
  function begin(){
    const auto=CTRL.quality==="auto", n=G.bullets.length;
    crowd=n>=420||(crowd===2&&n>335)?2:n>=225||(crowd>0&&n>170)?1:0;
    const pressure=auto?Math.max(level,crowd):0;
    const particles=CTRL.particles==="auto"?pressure:0;
    G.fxPressure=pressure;
    G.fxDetail=Math.max(0,G.particleTier-particles);
    G.drawParticleCap=Math.min(G.particleCap,particles===2?60:particles===1?155:Infinity);
    G.simpleShots=pressure===2||(G.lowFx&&n>=90);
  }
  // 只在試玩儀表或測試讀取時才分配統計陣列。
  function stats(){
    const values=Array.from(samples.subarray(0,count)).sort((x,y)=>x-y);
    const quantile=k=>Math.round(10*(values[Math.ceil(values.length*k)-1]||0))/10;
    return {count,p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),
      long:values.filter(x=>x>50).length,pressure:G.fxPressure||0,limit:G.drawParticleCap,low:G.lowFx};
  }
  return {begin,sample,stats,reset};
})();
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
G.saveWarn = metaRead.status === "tampered" ? _L("⚠ 存檔被手動修改過（檢查碼不符），已重置成新存檔。") : "";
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
  if (cur && !confirm(_L`偵測到你在舊網址用的帳號碼 ${acctFmt(m[1])}。\n要換成它嗎？（這台裝置目前的帳號碼是 ${acctFmt(cur)}，換掉前可以先記下來）`)) return;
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
      ACC.msg = _L("🔒 已搬到加密連線的新網址，帳號和結晶都在　");
    } else if (ACC.acct) await api("me");
    if (!ACC.acct) {   // first visit: create an account, bringing the old browser-only save along once (the server caps it)
      let mig = null; try { if (!localStorage.getItem(MIGRATED_KEY)) { const o = readSigned(SAVE_KEY); if (o.status === "ok" || o.status === "legacy") mig = o.data; } } catch { }
      const j = await api("new", { migrate: mig }); ACC.acct = j.acct;
      try { localStorage.setItem(ACCT_KEY, j.acct); localStorage.setItem(MIGRATED_KEY, "1"); } catch { storageWarning(); }
    }
    ACC.ok = true; ACC.err = ""; loreFlush(); achCheck(); endPendingFlush(); refClaim(); armFlush();   /* 12-13 上次沒送到的盔甲掉落 */
  } catch (e) {
    ACC.ok = false;
    ACC.err = (e.status === 404 ? _L("找不到這個帳號碼，請確認有沒有打錯。") : "") + _L("⚠ 連不到進度伺服器：可以玩，但結晶和購買不會存。");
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
  api("refgift", { ref: r }).then((j) => { drop(); ACC.msg = _L`🎁 朋友送你 💎${j.gift}！可以去買永久升級　`; SFX.pick(); }).catch((e) => { if (apiPermFail(e)) drop(); })
    .finally(() => { if (G.state === "lobby") renderLobby(); });
}
const acctFmt = (a) => a ? a.replace(/(.{4})(?=.)/g, "$1-") : "";
let profileRequest = 0;
async function accSwitch() {
  const s = prompt(_L("輸入其他裝置上的帳號碼（12 碼，大廳下方看得到）："), ""); if (!s) return;
  const ticket = ++profileRequest, candidate = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (candidate.length !== 12) { alert(_L("找不到這個帳號碼，請確認有沒有打錯。")); return; }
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
    alert(e.status === 404 ? _L("找不到這個帳號碼，請確認有沒有打錯。") : _L("現在連不到伺服器：") + e.message);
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
  if (!run?.sid) { if (el()) el().textContent = _L("⚠ 這一局沒有連上進度伺服器，結晶沒有存到。"); return; }
  const sid = run.sid; run.sid = null;
  const body = { run: sid, ...res }; const saved = endPendingAdd(body, acct);   // 12-02 先存在這台裝置：網路卡住或馬上關網頁，下次打開會自動補送
  const send = (n) => {
    if (acct !== ACC.acct) { settlingRuns.delete(sid); return; }
    settlingRuns.add(sid);
    api("end", { ...body, acct }).then((j) => { settlingRuns.delete(sid); endPendingDel(sid); achCheck(); if (G.R === run && COMM_ON && $("bToComm")) { const b = $("bToComm"); b.style.display = ""; b.onclick = () => { location.href = "community/?share=" + encodeURIComponent(sid); }; }   /* 12-04 結算後可以把這局發到玩家社區 */ if (el()) el().textContent = j.capped ? _L`⚠ 伺服器核對後只認列 ${j.got} 結晶（超過這一局可能拿到的上限）。` : _L`✔ 已存到伺服器（目前結晶 ${meta.crystals}）` + (j.hold ? _L`　🔓 扣押的 ${j.hold} 結晶已歸還` : "") + (j.rank ? _L`　🥇 本週${j.endless ? _L("無盡") : _L("一般")}排行第 ${j.rank} 名` : "") + (j.recG ? _L("　📣 刷新本週幽幽之王紀錄！") : "") + (j.recR ? _L("　📣 刷新本週不存在之物紀錄！") : "") + (j.riftRank ? _L`　🌀 失序世界榜第 ${j.riftRank} 名` : "") + (j.sysRank ? _L`　◆ 系統結晶榜第 ${j.sysRank} 名` : "") + (j.syslRank ? _L`　◆ 系統輪數榜第 ${j.syslRank} 名` : "") + (j.daily && j.dailyRank ? _L`　📅 今日挑戰第 ${j.dailyRank} 名` : ""); })
    .catch((e) => {
      if (apiPermFail(e)) { settlingRuns.delete(sid); endPendingDel(sid); if (el()) el().textContent = _L("⚠ 結算失敗：") + e.message; return; }   // 伺服器明確拒收（例如已經結算過）就不再重送
      if (n < 3) { if (el()) el().textContent = _L("☁ 網路不穩，重新結算中…"); setTimeout(() => send(n + 1), 4000 * (n + 1)); }
      else {
        settlingRuns.delete(sid);
        if (el()) el().textContent = saved ? _L("⚠ 現在連不到伺服器，結晶先存在這台裝置，下次打開遊戲會自動補存。") : _L("⚠ 這一局沒有連上進度伺服器，結晶沒有存到。");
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
    all.push(api("end", body).then((j) => { endPendingDel(b.run); if (body.acct !== ACC.acct) return; ACC.msg = _L`☁ 補存了上次沒存到的結晶 ${j.got} 顆　`; if (G.state === "lobby") renderLobby(); })
      .catch((e) => { if (apiPermFail(e)) endPendingDel(b.run); })
      .finally(() => settlingRuns.delete(b.run)));
  }
  return Promise.allSettled(all);
}
function accDo(op, body, okMsg) { api(op, body).then(() => { if (okMsg) SFX.pick(); }).catch((e) => { ACC.msg = "⚠ " + e.message + _L("　"); }).finally(() => { if (G.state === "lobby") renderLobby(); }); }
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
  const boss = e.kind === "rift" ? _L("不存在之物") : _L("幽幽之王"), icon = e.kind === "rift" ? "⟁" : "👑";
  NEWS.q.push(i18nAny(_L`📣 全服廣播：${icon} ${e.name} 打倒了第 ${e.depth} 層的${boss}，刷新本週紀錄！`));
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
// ---------------------------------------------------------------- input
const keys = new Set();
// 記住游標在畫面上的位置，取樣時才換成房間座標。鏡頭平移或縮放時，不用晃動滑鼠也能瞄準游標下方。
const mouse = {
  vx: VW / 2, vy: VH / 2, down: false,
  get x() { const c = G.cam; return c?.on ? c.x + this.vx / c.z : this.vx; },
  get y() { const c = G.cam; return c?.on ? c.y + this.vy / c.z : this.vy; }
};
G.usingMouse = !isTouch;
// 11-29 fix: read the PHYSICAL key (e.code). With the Bopomofo IME on, e.key is "ㄋ"/"Process" instead of "s", so a key could go
// down as one name and up as another and stay "held" forever (S seemed to move up / sideways). Also drop every held key on blur.
const CODE = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyE: "e", KeyJ: "j", KeyR: "r", Space: " ", Escape: "escape", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright" };
const keyName = (e) => CODE[e.code] ?? (e.key || "").toLowerCase();
const typingTarget = (el) => el instanceof Element && !!el.closest("input,textarea,select,[contenteditable]:not([contenteditable=false])");
// 僅取消自己的輸入。序號讓房主也能略過比取消事件更晚到達的舊按鍵。
function cancelLocalRoll() {
  G.rollIntents?.delete(G.ME);
  if (NET.role === "guest" && NET.rollSent) {
    NET.rollSent = false;
    netSend({ t: "rollCancel", rs: ++NET.rollSeq });
  }
}
// 方向鍵／搖桿剛轉向就翻滾時，上一幀的移動方向可能還沒更新。沿用每幀輸入的死區、詛咒反向和滑鼠瞄準。
function pressRoll() {
  if (!G.ME?.inp || G.state !== "play") return;
  const input = readLocalInput(G.ME), len = Math.hypot(input.mx, input.my);
  const aim = input.hasAim ? input.aim : G.ME.aim;
  const dir = len ? { mx: input.mx / len, my: input.my / len } : { mx: Math.cos(aim), my: Math.sin(aim) };
  doAct("roll", dir);
}
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typingTarget(e.target) || G.mapBig) return;
  const k = keyName(e);
  if (G.state === "play" || hubActive()) {
    if (CODE[e.code] || k === " ") e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
  } else if (e.repeat) return;
  if (G.state === "play") {
    if (k === "q") doAct("swap");
    if (k === "e") doAct("use");
    if (k === "r") doAct("skill");
    if (k === " ") pressRoll();
    if (k === "escape") togglePause();
  } else if (G.state === "pause" && k === "escape") togglePause();
  else if ((G.state === "journal" || G.state === "ach") && k === "escape") panelBack();
  else if (G.state === "skins" && k === "escape") { renderLobby(); setState("lobby"); }
});
addEventListener("keyup", (e) => keys.delete(keyName(e)), true);
const releaseAll = () => { cancelLocalRoll(); keys.clear(); mouse.down = false; resetTouch(); };
for (const name of ["blur", "orientationchange", "pagehide"]) addEventListener(name, releaseAll);
document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });
// 同一版面重用矩形，避免高回報率滑鼠每次移動都要求瀏覽器重排。
let mouseRect = null, mouseClientX = null, mouseClientY = null;
addEventListener("resize", () => {
  mouseRect = null;
  if (G.usingMouse && mouseClientX !== null) requestAnimationFrame(() => {
    if (!mouseRect && G.usingMouse) pointMouse({ clientX: mouseClientX, clientY: mouseClientY });
  });
});
function pointMouse(e) {
  const r = mouseRect || cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  mouseRect = r; mouseClientX = e.clientX; mouseClientY = e.clientY;
  mouse.vx = (e.clientX - r.left) / r.width * VW;
  mouse.vy = (e.clientY - r.top) / r.height * VH;
  G.usingMouse = true;
}
// 擋下手機點選面板產生的模擬滑鼠事件。無法識別來源的瀏覽器才用 1 秒冷卻，避免觸控筆電切回實體滑鼠時失靈。
let lastTouch = -1e9;
const fakeMouse = (e) => e.sourceCapabilities?.firesTouchEvents ?? performance.now() - lastTouch < 1000;
addEventListener("touchstart", () => { lastTouch = performance.now(); G.usingMouse = false; mouse.down = false; }, { capture: true, passive: true });
for (const name of ["touchend", "touchcancel"]) addEventListener(name, () => { lastTouch = performance.now(); }, { capture: true, passive: true });
addEventListener("mousemove", (e) => {
  if (fakeMouse(e)) return;
  // 滑鼠在視窗外放開，回到頁面時補上可能漏掉的 mouseup。
  if (e.isTrusted && !(e.buttons & 1)) mouse.down = false;
  pointMouse(e);
});
cv.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || fakeMouse(e) || G.state !== "play" || G.mapBig) return;
  pointMouse(e); mouse.down = true;
});
addEventListener("mouseup", (e) => { if (e.button === 0 && !fakeMouse(e)) mouse.down = false; }, true);
// touch: left half = floating joystick, buttons on the right
const stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 }; const touchBtn = { fire: false };
const stickEl = $("stick"), knobEl = $("knob"), fireFingers = new Set();
// 12-03 主人：有些手機會「斷觸控」→ ①切出去／系統手勢取消觸控時全部放開 ②搖桿記著已經不存在的手指就重置 ③射擊鍵用「還有沒有手指在上面」判斷（兩指按、滑出通知都不會卡住或斷火）
function resetStick() { stick.id = null; stick.dx = stick.dy = 0; if (stickEl) stickEl.style.display = "none"; }
function resetTouch() { resetStick(); fireFingers.clear(); touchBtn.fire = false; }
const onBtn = (t, sel) => !!t.target?.closest?.(sel);
// 不假設每次都能收到 touchend，下一個事件以目前仍按住的手指校正。不能讓舊手指在暫停恢復後重新開火。
function reconcileTouches(e) {
  if (stick.id === null && !touchBtn.fire) return;
  const active = id => {
    for (const t of e.touches) if (t.identifier === id) return true;
    return false;
  };
  if (stick.id !== null && !active(stick.id)) resetStick();
  for (const id of fireFingers) if (!active(id)) fireFingers.delete(id);
  touchBtn.fire = fireFingers.size > 0;
}
document.addEventListener("touchstart", (e) => {
  reconcileTouches(e);
  if (G.mapBig || (G.state !== "play" && !hubActive())) return;
  for (const t of e.changedTouches) {
    if (onBtn(t, ".btn,.panel,.hubModal,.hb,#btnTut,#bigMap,input,textarea,select,button")) continue;   // 12-06 大廳廣場的視窗／按鈕不起搖桿
    if ((stickOnRight() ? t.clientX >= innerWidth * 0.5 : t.clientX < innerWidth * 0.5) && stick.id === null) { stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; stick.dx = stick.dy = 0; stickEl.style.display = "block"; stickEl.style.left = t.clientX - 60 + "px"; stickEl.style.top = t.clientY - 60 + "px"; knobEl.style.transform = "translate(0px,0px)"; }
  }
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  reconcileTouches(e);
  for (const t of e.changedTouches) if (t.identifier === stick.id) {
    const dx = t.clientX - stick.ox, dy = t.clientY - stick.oy, m = Math.hypot(dx, dy), R = 55 * ctlScale();
    // 方向用原始向量，只有搖桿圓點要限制在圈內。超過半徑後仍然全速。
    const visual = R / Math.max(R, m);
    // 11-30 死區 15%（手指輕微抖動不會亂走）＋輕微曲線（小幅推＝慢慢走，推到底＝全速）
    const n = Math.min(1, m / R), DZ = 0.15, o = n <= DZ ? 0 : Math.pow((n - DZ) / (1 - DZ), 1.25);
    stick.dx = m ? dx / m * o : 0; stick.dy = m ? dy / m * o : 0;
    knobEl.style.transform = `translate(${dx * visual}px,${dy * visual}px)`;
  }
}, { passive: true });
for (const name of ["touchend", "touchcancel"]) document.addEventListener(name, reconcileTouches, { capture: true, passive: true });
document.addEventListener("touchcancel", (e) => {
  for (const t of e.changedTouches) if (onBtn(t, "#bRoll")) cancelLocalRoll();
}, { capture: true, passive: true });
function holdBtn(id, on) {
  const b = $(id);
  b.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (G.state === "play" && !G.mapBig) on(e);
  }, { passive: false });
  b.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || fakeMouse(e) || G.state !== "play" || G.mapBig) return;
    e.preventDefault();
    if (id === "bFire") mouse.down = true;
    else on();
  });
}
holdBtn("bFire", (e) => {
  for (const t of e.changedTouches) if (onBtn(t, "#bFire")) fireFingers.add(t.identifier);
  touchBtn.fire = fireFingers.size > 0;
});
holdBtn("bRoll", pressRoll); holdBtn("bSwap", () => doAct("swap")); holdBtn("bUse", () => doAct("use")); holdBtn("bPause", () => togglePause()); if ($("bSkill")) holdBtn("bSkill", () => doAct("skill"));

// ---------------------------------------------------------------- run state
G.state = "lobby"; G.R = null; G.P = null; G.room = null; G.floorMap = null;
G.drones = []; G.temps = []; G.lines = []; G.bullets = []; G.enemies = []; G.parts = []; G.texts = []; G.pickups = []; G.shake = 0; G.fade = 0; G.hitstop = 0; G.bannerT = 0; G.bannerTxt = "";

// 11-29 co-op: PL = every player in the run (host simulates all of them), ME = the one this browser controls.
// Most game code still works on the global P ("the player being processed right now"); withP() swaps it.
G.PL = []; G.ME = null;
const PCOL = ["#4a8aff", "#5ae08a", "#ffb04a", "#ff7ad0"];
function withP(p, fn) { const old = G.P; G.P = p; try { return fn(); } finally { G.P = old; } }
// 12-05 主人：連線分頭探索——沒在打仗時大家可以各自去不同的非戰鬥房。房主：p.rm＝那個人所在的房間（G.room＝目前正在算的那間）；
//   房客：p.away＝那個隊友不在我這間（快照帶的）。here(p)＝這個玩家在「目前這間」，怪物、子彈、撿東西、畫圖都只看同一間的人
function here(p) { return p.rm ? p.rm === G.room : !p.away; }
function alivePL() { return G.PL.filter((p) => !p.down && here(p)); }
function nearestPL(o) { let best = null, bd = 1e9; for (const p of G.PL) { if (p.down || !here(p)) continue; const d = dist(o, p); if (d < bd) { bd = d; best = p; } } return best; }
function newPlayer(up = meta.up, slot = 0, name = "", ch = "rookie", skin = "explorer", wear = {}, ench = {}) {   // 12-13 wear＝穿的盔甲（04a_armor）；ench＝附魔等級（04b_ench）
  const L = (id) => Math.min(up?.[id] ?? 0, DATA.meta.find((u) => u.id === id)?.max ?? Infinity);
  const p = { x: VW / 2, y: VH / 2, r: 12, hp: 6, maxHp: 6, shield: 2, maxShield: 2, shieldDelay: 3, shieldT: 0, inv: 0, speed: 190,
    dmgMul: 1, rateMul: 1, extraShots: 0, pierce: 0, bounce: 0, homing: 0, lifesteal: 0, crit: 0.05, burn: 0, sizeMul: 1, magnet: false, coinMul: 1,
    rollCd: 1, rollBuff: false, burnMul: 1, spin: 0, slowT: 0, frostImmune: false, lavaImmune: false, freezeHit: false, rollT: 0, rollCdT: 0, buffT: 0, rx: 0, ry: 0, aim: 0,
    weapons: [DATA.start.weapon], wi: 0, fireT: 0, relics: [], coins: 0, revive: L("revive"), face: 1,
    id: "p" + slot, slot, name: name || "P" + (slot + 1), col: PCOL[slot % 4], down: false, inp: { mx: 0, my: 0, aim: 0, hasAim: false, fire: false }, relicLv: L("relic"), char: DATA.chars[ch] ? ch : "rookie", skillT: 0, skillCd: 0, rollDmgT: 0, pet: null, skin: SKINS[skin] ? skin : "explorer" };
  p.maxHp += L("hp"); p.hp = p.maxHp; p.baseMaxHp = p.maxHp;   // 12-04 依血量加傷用這個（不含天賦、打王成長）
  p.dmgMul *= 1 + 0.08 * L("dmg"); p.coins += 15 * L("coins");   // 12-12 修：12-04 加上面那行註解時把這兩個永久升級一起註解掉了（基礎傷害、開局金幣從那時起所有難度都沒生效）
  p.maxMp = DATA.mana.start + DATA.mana.perUp * L("mana"); p.mp = p.maxMp; p.mpDrop = 0; p.siphon = 0; p.thrift = 0;   // 12-01 藍量模式（沒開也有欄位，不會用到）
  armApply(p, wear);   // 12-13 三套大關盔甲
  enchApply(p, ench);   // 12-13 附魔台
  return p;
}
function makeDecks() {
  return { relicDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.relics).filter((k) => !DATA.relics[k].stage).map((k) => [k, DATA.relics[k].w ?? 2]))),
           weaponDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.weapons).filter((k) => k !== DATA.start.weapon && !DATA.forge?.[k] && !DATA.weapons[k].artifact && !DATA.weapons[k].mod).map((k) => [k, 2]))) };   // 12-02 神器不進商店／寶箱
}
// ---------------------------------------------------------------- 11-29 run save (single player): leave mid-run, continue later from the lobby.
// Saved only at safe moments (no living enemy, player standing): every few seconds, when the tab is hidden, and from the pause menu.
// Closing the page mid-fight therefore resumes from the last cleared room. Co-op runs are not saved.
const RUN_KEY = "abyss_rooms_run_v1";
G.runSaveT = 3;
function runSafe() { return G.R && !G.R.modRun && G.R.floor < 4 && !NET.role && G.ME && !G.ME.down && G.room && G.floorMap && (G.state === "play" || G.state === "pause") && !G.enemies.some((e) => !e.dead); }
function saveRun() {
  if (!runSafe()) return false;
  const pl = { ...G.ME }; delete pl.inp; delete pl.link; delete pl.rm; delete pl.spins; if (pl.pet) pl.pet = { ...pl.pet, tgt: null };
  const r = { ...G.R }; delete r.rng; delete r.relicDeck; delete r.weaponDeck;
  const data = { v: 1, at: Date.now(), R: r, rd: G.R.relicDeck.state(), wd: G.R.weaponDeck.state(), P: pl, room: GEN.key(G.room.x, G.room.y), rooms: [...G.floorMap.values()].map((c) => c.W ? { ...c, W: undefined } : c) };
  try { localStorage.setItem(RUN_KEY, signSave(data)); return true; } catch { storageWarning(); return false; }
}
function loadRunSave() { const r = readSigned(RUN_KEY); if (r.status === "tampered") { clearRunSave(); G.saveWarn = _L("⚠ 「繼續上一局」的存檔被手動修改過，已刪除。"); return null; } const s = r.data; return s && s.v === 1 && s.R && s.P && s.rooms ? s : null; }
function clearRunSave() { try { localStorage.removeItem(RUN_KEY); } catch { } }
function resumeRun() {
  const s = loadRunSave(); if (!s) return false;
  try {
    G.R = Object.assign({}, s.R, makeDecks()); G.R.relicDeck.load(s.rd); G.R.weaponDeck.load(s.wd);
    G.R.rng = GEN.rng(((G.R.seed ^ s.at) >>> 0) || 1); DATA.setMode(G.R.diff);
    if (DF().ultra && !G.R.endless && G.R.ultraFree && G.R.mult > 0) { delete G.R.ultraFree; G.R.keepMul = DF().keep ?? 0.5; }   // 12-06 改版前存的究極簡單局：也改成帶回 5 成（模組局 mult＝0 不動）
    const p = Object.assign(newPlayer(G.R.daily ? {} : meta.up, 0, ""), s.P); if (s.P.sharp == null && !G.R.daily) enchApply(p, enClean(meta.ench));   /* 12-13 附魔上線前存的局：補上附魔 */
    { const C = DATA.caps; p.crit = Math.min(C.chance, p.crit ?? 0); p.lifesteal = Math.min(C.chance + (hasSyn(p, "lifeline") ? 0.1 : 0), p.lifesteal ?? 0); p.sizeMul = Math.min(C.range, p.sizeMul ?? 1); if (p.meleeMul) p.meleeMul = Math.min(C.range, p.meleeMul); if (p.beamMul) p.beamMul = Math.min(C.range, p.beamMul); }   // 12-01 舊存檔也套上限
    p.inp = { mx: 0, my: 0, aim: 0, hasAim: false, fire: false }; p.down = false; p.inv = 1.5; p.rollT = 0; p.armRolled = 0; p.armTrT = 0; p.armStill = 0; p.fireT = 0.3;
    // 已下架的造型只在本局改用預設外觀，保留帳號內的購買紀錄。
    if (!SKINS[p.skin]) p.skin = "explorer";
    G.PL = [p]; G.P = G.ME = p; if (G.R.sys) sysResume(p);   // 12-09 系統模式：上次在戰鬥中離開 → 扣 1 條命
    G.floorMap = new Map(s.rooms.map((c) => [GEN.key(c.x, c.y), c]));
    G.room = G.floorMap.get(s.room) ?? [...G.floorMap.values()].find((c) => c.type === "start");
    G.bullets = []; G.parts = []; G.texts = []; G.temps = []; G.lines = []; G.drones = []; G.atr = []; G.bholes = []; G.portals = []; G.enemies = []; G.pickups = G.room.items;   /* 12-15 修：上一局殘留的盔甲軌跡 */
    if (!G.room.cleared && !["start", "shop", "treasure"].includes(G.room.type)) G.room.cleared = true;   // saves are only taken with no enemy alive
    G.restoreChests?.();
    G.runSaveT = 3; setState("play");
    banner(_L`▶ 繼續上一局：${G.R.endless ? "∞ " : ""}第 ${G.R.depth} 層　${DATA.floors[G.R.floor].name}`);
    sysResumeAfter();
    return true;
  } catch (err) { console.error(err); clearRunSave(); G.R = null; return false; }
}
// 手機剛開局就切分頁時，延遲寫入的永久進度還沒等到下一幀。即使在戰鬥中也要先寫入它。
function saveBeforeHide() {
  if (G.saveT > 0) saveNow();
  saveRun();
}
addEventListener("pagehide", saveBeforeHide);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveBeforeHide(); });
// 12-16 主人：難度倍率 × 怪物強度倍率。普通、強度 0 ＝ 100%（血量 0.85、彈速 0.9 是普通原本實際跑的數值，保留）。
//   總倍率 m ＝ 難度 mul × (1 + 0.1 × 強度 S)；血量、傷害完全照 m（不設上限）；彈速、移速、攻速只吃 m 的一部分（soft）並有硬上限，不然疊高了玩不了。
//   數量（精英、支援怪、補血）和結晶不吃。其他欄位（name、ultra、sys、elite…）照 DATA.difficulty 原樣傳出去。
function diffMulOf(k, S) { const b = DATA.difficulty[k] ?? DATA.difficulty.normal; return (b.mul ?? 1) * (1 + DATA.strength.per * Math.max(0, S | 0)); }
let DF_C = null;   // 快取（難度、強度沒變就不重算；每顆子彈都會呼叫 DF()）
function DF() {
  const k = DATA.difficulty[G.R?.diff] ? G.R.diff : "normal", S = Math.max(0, (G.R?.str ?? 0) | 0), c = DF_C;
  if (c && c.k === k && c.S === S && c.d === DATA.difficulty[k]) return c.v;
  const v = difficultyAt(k, S);
  DF_C = { k, S, d: DATA.difficulty[k], v }; return v;
}
// 同一套公式供大廳的初始難度說明與遊戲內的快取使用。
function difficultyAt(k, S) {
  const ST = DATA.strength, b = DATA.difficulty[k], m = diffMulOf(k, S), soft = 1 + (m - 1) * ST.soft;
  return { ...b, hp: ST.base.hp * m, dmg: m, bullet: Math.min(ST.cap.bullet, ST.base.bullet * soft), spd: Math.min(ST.cap.spd, soft), rate: Math.min(ST.cap.rate, soft), mulTot: m, str: S };
}
// 選「繼續往下」時加怪物強度（一般模式與無盡共用）；只在這裡改 G.R.str
function addStrength(n) { G.R.str = Math.max(0, (G.R.str | 0) + n); if (n > 0) G.R.mult *= DATA.strength.crystal ** n; }   // 12-17 主人：怪物強度每 +1，結晶倍率 ×1.3（+2 ＝ ×1.69）
// 12-03 主人：第一局的小提示（不能擋畫面）：只在前 3 局、每則一輩子只出現一次，畫面邊緣小字、點不到，5～7 秒自己消失
let COACH_T = 0;
function coach(id, txt, sec = 6) {
  if (NET.role === "guest" && id !== "ctl") return;
  if (!(meta.runs <= 3)) return;
  let seen = {}; try { seen = JSON.parse(localStorage.getItem("abyss_coach") || "{}"); } catch { }
  if (seen[id]) return; seen[id] = 1; try { localStorage.setItem("abyss_coach", JSON.stringify(seen)); } catch { }
  const el = document.getElementById("coach"); if (!el) return;
  el.textContent = txt; el.style.opacity = "1"; clearTimeout(COACH_T); COACH_T = setTimeout(() => { el.style.opacity = "0"; }, sec * 1000);
}
// 12-03 每日挑戰：台灣時間的日期 → 固定種子（全服同一張地圖）
function dailyDay() { return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); }
function dailySeed(day) { let h = 2166136261; for (const ch of "abyss-daily-" + day) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 1e9; }
// 12-03 每日深淵狀態：依台灣日期固定抽一個（全服一樣）
function todayState() { const L = DATA.dailyStates; return L[dailySeed("state-" + dailyDay()) % L.length]; }
// 12-07 主人：流浪商人。今天的三樣貨（全服一樣）、包包裡還沒用的貨、開局時把包包裡的貨帶上
function merchN(t = Date.now()) { return Math.floor((t + 8 * 3600000) / 86400000); }   // 台灣日期的天數
function merchDay(t = Date.now()) { return new Date(t + 8 * 3600000).toISOString().slice(0, 10); }
function merchStock(n = merchN()) { const Ls = DATA.merchant.lists, c = Math.floor(n / Ls[0].ids.length); return Ls.map((L, i) => ({ slot: i, kind: L.kind, id: L.ids[(n + c * i) % L.ids.length], price: L.price })); }
function merchOk(it) { return !!it && (it.k === "w" ? !!DATA.weapons[it.id] && !DATA.weapons[it.id].artifact && !DATA.weapons[it.id].mod : it.k === "r" && !!DATA.relics[it.id]); }
function merchBag() { const b = meta.merch?.bag; return Array.isArray(b) ? b.filter(merchOk).slice(0, DATA.merchant.bagMax) : []; }
function merchGot() { const m = meta.merch; return m && m.day === merchDay() && Array.isArray(m.got) ? m.got : []; }
function merchApply() {
  const bag = merchBag(); if (!bag.length) return false; const names = [];
  for (const it of bag) {
    if (it.k === "w") { if (G.ME.weapons[0] === DATA.start.weapon) G.ME.weapons[0] = it.id; else if (G.ME.weapons.length < 2 && !G.ME.weapons.includes(it.id)) G.ME.weapons.push(it.id); else continue; names.push(DATA.weapons[it.id].name); }
    else { withP(G.ME, () => giveRelic(it.id, true)); names.push((it.a ? "🌸" : "") + DATA.relics[it.id].name); }   // 12-18 🌸＝靈花祭壇換的
  }
  meta.merch = { ...(meta.merch || {}), bag: [] }; if (!ACC.on) saveNow();   // 有帳號的：伺服器在「開局」那一步清掉包包
  G.R.merch = names.length;
  if (names.length) setTimeout(() => { if (G.R && G.state === "play") banner(_L`🧳 流浪商人的貨：這局開局帶著 ${names.join(_L("、"))}`); }, 900);
  return true;
}
function startRun(endless = false, daily = false, modRun = false) {   // 12-03 modRun：積木模組測試房間（16_mods modStart 接手後面的流程）
  if (daily || modRun) endless = false; if (modRun) daily = false;
  let diff0 = daily ? "normal" : DATA.difficulty[meta.diff] && diffUnlocked(meta.diff) ? meta.diff : "normal";
  if (DATA.difficulty[diff0].sys) { if (sysCanStart(daily, modRun)) endless = true; else diff0 = ["doom", "hell", "hard"].find((k) => diffUnlocked(k)) ?? "normal"; }   // 12-09 系統模式：只能單人、一定是無盡；連線／模組測試／沒過開局關卡就退回「已解鎖的最高難度」（終焉→地獄→困難→普通）
  G.R = { diff: diff0, endless, depth: 1, loop: 0, seed: Math.floor(Math.random() * 1e9), floor: 1, crystals: 0, mult: 1, mods: [], kills: 0, t: 0, eliteBonus: 0, hpMul: 1, countBonus: 0, bulletMul: 1, str: 0,   // 12-16 str＝怪物強度（整局累積）
    ...makeDecks() };
  // 12-03 主人改：究極簡單也可以開無盡，但不給結晶（複利疊加＋無盡深度會讓結晶爆掉）
  DATA.setMode(G.R.diff);
  if (DF().ultra) { if (G.R.endless) G.R.ultraFree = true; else G.R.keepMul = DF().keep ?? 0.5; }   // 12-06 主人：究極簡單一般模式結算帶回 5 成（死掉照樣再 ×30%）；無盡還是不帶回（複利疊加＋無盡深度會讓結晶爆掉）
  if (!daily && !(meta.runs > 0)) G.R.newbie = 1;   // 12-06 主人：第一次玩的那局，起始房間必定放光劍，新手比較好打
  if (daily) { G.R.daily = dailyDay(); G.R.seed = dailySeed(G.R.daily); }   // 12-03 每日挑戰（普通難度、不套永久升級和神器，比的是技術）
  // 新局由房主選址。舊存檔、每日種子與模組自訂生成沿用原規則。
  if (!daily && !modRun && !ENT.lv) G.R.waveSafety = 1;
  // 一般單人新局預設啟用；只有本機演練場能覆寫。舊局沿用原有存檔。
  if (!daily && !modRun && !endless && !NET.role) {
    const options=G.roomLab && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? G.roomLab : null;
    if(options?.rhythm!==false)G.R.rhythm=1;
    if(options?.hint!==false)G.R.curseHint=1;
  }
  G.R.rng = GEN.rng(G.R.seed); G.R.mult = DF().crystals;
  G.R.mana = daily || modRun || DF().sys ? false : !NET.role || NET.role === "host" ? manaOn() : false; if (G.R.mana) { G.R.mult *= DATA.mana.crystals; G.R.npcMp = {}; }   // 12-01 藍量模式：結晶 ×1.5
  G.PL = [newPlayer(daily ? {} : meta.up, 0, NET.role ? NET.myName : "", ownedChar(meta.char), ownedSkin(meta.skin), daily ? {} : armWear(), daily ? {} : enRun())];   /* 12-13 主人：盔甲任何難度都能穿，每日挑戰不能 */
  if (ENT.lv && !daily) { G.R.sandbox = 1; setTimeout(() => banner(_L("🛠 測試附魔等級：這一局不結算、不帶回結晶")), 1200); }   // 12-13 測試網址的附魔測試等級（04b_ench）
  if (NET.role === "host") for (const g of NET.guests) { const p = newPlayer(g.up, G.PL.length, g.name, g.ch, g.skin, daily ? {} : g.ar, daily ? {} : g.en); p.armHide = !!g.ah; p.link = g.link; g.p = p; G.PL.push(p); }
  G.P = G.ME = G.PL[0]; G.ME.armHide = !!meta.armHide;   // 12-13 隱藏盔甲外觀（只影響畫面）
  if (DF().sys) sysSetup();   // 12-09 系統模式：3 條命、帳號結晶扣押、這一局的伺服器編號
  if (!modRun) { const S = todayState(); G.R.ds = S.id; G.R.mult *= S.crystals ?? 1; G.R.eliteBonus += S.elite ?? 0; G.R.hpMul *= S.hp ?? 1; G.R.healMul = S.heal ?? 1;   // 12-03 每日深淵狀態
    for (const p of G.PL) { p.dmgMul *= S.dmg ?? 1; p.speed *= S.speed ?? 1; p.coinMul *= S.coin ?? 1; }
    setTimeout(() => { if (G.R && G.state === "play") banner(_L`🌑 今日深淵：${S.name}（${S.desc}）`); }, 5200); }
  if (G.R.ultraFree && !modRun) setTimeout(() => { if (G.R && G.state === "play") banner(_L("⭐ 究極簡單無盡：結晶只能在這局裡用（刷新商店等），結算不會帶回")); }, 2600);
  else if (G.R.keepMul && !modRun) setTimeout(() => { if (G.R && G.state === "play") banner(_L("⭐ 究極簡單：結算時結晶帶回一半（換普通難度可以全部帶回）")); }, 2600);
  { const c = meta.carry; if (!daily && c && DATA.weapons[c]?.artifact && meta.arts?.[c] && !G.ME.weapons.includes(c)) G.ME.weapons.push(c); }   // 12-02 開場帶自己買下的神器
  const merchUsed = !daily && !modRun && NET.role !== "guest" ? merchApply() : false;
  const dishUsed = farmDishApply(daily, modRun);   // 12-18 階段 C：帶的料理   // 12-07 流浪商人的貨（每日挑戰比技術、模組測試都不帶；沒用掉的留在包包）
  if (!NET.role && !modRun) clearRunSave();   // a new solo run replaces the old save（模組測試不動玩家的存檔）
  for (const p of G.PL) for (let i = 0; i < (p.relicLv || 0) + (DF().relics ?? 0); i++) withP(p, () => giveRelic(G.R.relicDeck.draw(G.R.rng, [...relicBan(), ...Object.keys(DATA.relics).filter((k) => DATA.relics[k].noGift)]), true));   /* 12-07 noGift（環星儀）不會被開局隨機送到 */   // 12-03 究極簡單開局多送遺物
  if (!modRun && !daily) G.forge?.equip();
  if (modRun) return;   // 12-03 模組測試：不記局數、不通知伺服器開局（伺服器那邊就不會有這局可以結算＝不給結晶）
  meta.runs++; saveSoon(); if (!G.R.sid) accRunStart(G.R.endless, G.R.diff, G.R.mana, !!G.R.daily, merchUsed, dishUsed);   /* 12-09 系統模式開局前就跟伺服器登記好了（sysGate） */ if (G.R.mana) stAdd("manaRuns"); if (G.R.diff === "doom") stAdd("doomRuns");
  enterFloor(1);
  if (riftGoTest()) { G.R.sandbox = 1; enterRift(); setTimeout(() => banner(_L("🛠 失序世界測試捷徑：這一局不結算、不帶回結晶")), 4200); }   // 12-15 測試網址 ?riftgo：開局直接進失序世界
  setState("play");
  const startedRun = G.R;
  setTimeout(() => { if (G.R === startedRun && G.state === "play" && !G.mapBig && !$("btnTut")) coach("ctl", isTouch ? _L("💡 按鈕忘了是什麼？暫停 ❚❚ 裡可以再看") : _L("💡 按鍵忘了？按 Esc 暫停，裡面可以再看一次按鍵說明"), 5); }, 1200);
}
// 11-29 endless mode: depth counts up forever, the three themes repeat (loop = how many times round). Enemies and bosses scale with
// depth without a cap (HP grows faster than linear, +1 damage per loop); the player grows after every boss and relics can stack.
function scale() {
  if (!G.R.endless) return { hp: 1 + 0.35 * (G.R.floor - 1), dmg: 0, count: 0, elite: 0, bullet: 1, boss: 1, spd: 1, atk: 1 };
  // 11-29 owner: enemies grow forever and much faster - no caps (only the enemy count per wave stays capped for performance)
  const D = G.R.depth, L = G.R.loop, g = Math.pow(1.12, D - 1);
  return { hp: (1 + 0.5 * (D - 1)) * g, dmg: 3 * L + Math.floor((D - 1) / 2), count: Math.min(6, L), elite: 0.05 * L, bullet: 1 + 0.06 * L,
    boss: (1 + 0.8 * L) * g, spd: 1 + 0.08 * (D - 1), atk: 1 + 0.1 * (D - 1) };
}

// 房間拓撲和原始抽樣已定案。只改重複的普通房，優先讓相鄰房換一種走位方式。
// 直線火力、掩體、繞行。詛咒與試煉保留原版型，避免改動後續波次。
const layoutTempo = ["line", "cover", "detour", "cover", "detour", "line", "cover"];
function varyLayouts(cells, trap) {
  const normal = [...cells.values()].filter(c => c.type === "normal");
  const fixed = new Set(normal.filter(c => c.curse || c.trial));
  for (const c of normal.sort((a, b) => a.dist - b.dist)) {
    if (fixed.has(c)) continue;
    const near = Object.values(GEN.DIRS).map(([x, y]) => cells.get(GEN.key(c.x + x, c.y + y))).filter(o => o && o.type === "normal");
    fixed.add(c);
    // 多波戰鬥前後優先安排掩體。連著兩間同路線時讓第三間換個打法。
    const pressure = o => o.curse || o.trial;
    const rest = G.R.waveSafety && near.some(pressure);
    const repeat = G.R.waveSafety && near.some(o => o.dist < c.dist && layoutTempo[o.layout] === layoutTempo[c.layout] &&
      Object.values(GEN.DIRS).some(([dx, dy]) => {
        const prev = cells.get(GEN.key(o.x + dx, o.y + dy));
        return prev?.type === "normal" && prev.dist < o.dist && layoutTempo[prev.layout] === layoutTempo[o.layout];
      }));
    if (!near.some(o => fixed.has(o) && o.layout === c.layout) && !repeat && !(rest && layoutTempo[c.layout] !== "cover")) continue;
    const candidates = layoutTempo.map((_, i) => (c.seed + i) % layoutTempo.length).filter(i => near.every(o => o.layout !== i));
    const pick = (rest && !(repeat && layoutTempo[c.layout] === "cover") ? candidates.find(i => layoutTempo[i] === "cover") : undefined) ??
      candidates.find(i => near.every(o => layoutTempo[o.layout] !== layoutTempo[i])) ??
      candidates.find(i => layoutTempo[i] !== layoutTempo[c.layout]) ?? candidates[0];
    c.sampleLayout = c.layout;
    c.layout = pick;
    c.grid = GEN.roomGrid(pick, c.doors, trap, c.seed, c.type);
  }
}
function enterFloor(depth) {
  G.R.depth = depth; G.R.loop = Math.floor((depth - 1) / 3); const n = ((depth - 1) % 3) + 1;
  G.R.floor = n; G.floorMap = GEN.floor(G.R.seed, depth, DATA.floors[n].rooms);
  for (const c of G.floorMap.values()) { c.visited = false; c.cleared = c.type !== "normal" && c.type !== "boss"; c.items = []; c.grid = GEN.roomGrid(c.layout, c.doors, DATA.floors[n].trap, c.seed, c.type); c.crateHp = {}; }
  { const cr = GEN.rng(G.R.seed + depth * 131), cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 2); cr.shuffle(cand); for (const c of cand.slice(0, Math.min(1, DF().curse))) c.curse = true; }   // 12-04 主人：每層最多 1 間詛咒房（地獄、終焉原本 2 間，會連續碰到）
  lorePlanFloor();   // 11-29 side story
  if (G.R.mana && G.R.rng() < DATA.mana.spring) { const cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 1); if (cand.length) { const c = cand[Math.floor(G.R.rng() * cand.length)]; c.items.push({ kind: "spring", x: VW / 2, y: VH / 2 + 50, r: 22 }); c.spring = true; } }   // 12-01 魔力泉
  if (!G.R.endless && depth === 1) { const ar = GEN.rng(G.R.seed + 777), cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 1 && !c.curse && !c.spring); if (cand.length) { const c = cand[Math.floor(ar() * cand.length)]; c.items.push({ kind: "altar", x: VW / 2, y: VH / 2 + 50, r: 24 }); c.altar = true; } }   // 12-02 貪婪祭壇（用自己的亂數，不影響這局其他隨機）
  trialPlan(depth); blessExpire(); sysMissionNew();   /* 12-09 系統模式：這關的系統任務 */   // 12-05 試煉之間（每層最多 1 間）；上一層拿的祝福到期就拿掉
  if (G.R.rhythm && !G.R.daily && !G.R.endless && !G.R.modRun && !NET.role) varyLayouts(G.floorMap, DATA.floors[n].trap);
  G.variety?.plan();
  const start = [...G.floorMap.values()].find((c) => c.type === "start");
  goRoom(start, null);
  const tr = DATA.floors[n].trap;
  if (tr) setTimeout(() => banner(tr === "frost" ? _L("❄ 冰霜地板會讓你大幅減速，繞開它！（寒霜之心可以免疫）") : _L("♨ 發光的地板會噴出岩漿，等它退了再走！（熔心護符可以免疫）")), 3900);
  if (!G.R.endless && depth === 1) setTimeout(() => banner(_L("💎 打倒這層的守護者後：帶著結晶撤離，還是賭一把繼續深入？")), 3900);   // 12-02 主打「貪心賭注」：第一局就讓玩家知道有這個抉擇
  if (G.R.endless && depth === 10) setTimeout(() => banner(_L("⚠ 從這層開始：每被怪物打中一次，扣 1 金幣和 1 結晶！")), 5400);
  // 12-04 玩家反應「打到 Boss 下一關怎麼重新開始了」：無盡模式打完第三關會回到苔石地窖開始新的一輪，看起來像重來 → 講清楚
  if (G.R.endless && G.R.loop > 0 && n === 1) { const lp = G.R.loop, RR = G.R; setTimeout(() => { if (G.R === RR) banner(_L`∞ 第 ${lp + 1} 輪開始！地圖回到第一關，但這不是重來：天賦、武器、結晶都還在，怪物更強`); }, 3900); }   /* 12-13 修：3.9 秒內存檔離開 → G.R 已清空（正式站錯誤回報 G.R.loop） */
  floorTitle(n, G.R.endless ? _L`∞ 第 ${depth} 層・第 ${G.R.loop + 1} 輪` : _L`第 ${n} 層`, DATA.floors[n].name);   // 12-06 主人：大關名字改成置中的淡入淡出標題
}
// 11-30 幽幽之境：只有一間王房，進去就開打
function enterGhost() {
  G.R.floor = 4; G.R.ghostAt = G.R.depth; G.R.stolen = null; G.R.ghostSteals = 0; if (G.R.sys) G.R.sysM = null;
  const c = { x: 4, y: 4, type: "boss", dist: 0, doors: {}, seed: 4444 + G.R.depth, layout: 0, visited: false, cleared: false, items: [], crateHp: {} };
  c.grid = GEN.roomGrid(0, {}, null, c.seed, "boss");
  G.floorMap = new Map([[GEN.key(c.x, c.y), c]]);
  goRoom(c, null); for (const p of G.PL) p.y = VH - 80;
  floorTitle(4, _L("👑 幽幽之王現身了"), _L("幽幽之境"));
}
// 12-01 依玩家強度成長：回傳 { n＝算進去的遺物數, hp, dmg 倍率 }
function threat() { if (DF().ultra) return { n: 0, hp: 1, dmg: 1 };   /* 12-03 究極簡單不跟著變強 */ const A = DATA.adaptive, top = Math.max(0, ...(G.PL ?? []).map((p) => p.relics?.length ?? 0)), n = Math.max(0, top - A.free); return { n, hp: 1 + A.hp * n, dmg: 1 + A.dmg * n }; }
function banner(t) { G.bannerTxt = t; G.bannerT = 2.6; }
// 12-06 大關標題：畫面中間淡入（字一個一個浮上來、兩側金線拉開、副標題），停一下再淡出；畫在 14c drawFloorTitle。連線的房客照舊收到一行橫幅
const FLOOR_SUB = { 1: _L("苔蘚底下，有東西在動"), 2: _L("冷得連說話都會結霜"), 3: _L("熔岩的聲音，像在呼吸"), 4: _L("你手上的東西，在這裡不一定是你的"), 5: _L("被囚禁的不是怪物，是法則本身") };
const FLOOR_COL = { 1: "#a8e07a", 2: "#8ad8ff", 3: "#ff9a4a", 4: "#c8a0ff", 5: "#dfe6ff" };
function floorTitle(n, top, name) {
  G.ftl = { n, top, name: String(name), sub: i18nAny(FLOOR_SUB[n] ?? ""), col: FLOOR_COL[n] ?? "#ffd25a", t0: performance.now() };
  if (NET.role === "host") { G.ftlBn = top + _L("　") + name; banner(G.ftlBn); }
}
// 12-01 藍量模式開關（大廳，記在這台瀏覽器）
function manaOn() { try { return localStorage.getItem("abyss_mana") === "1"; } catch { return false; } }
function setManaOn(v) { try { localStorage.setItem("abyss_mana", v ? "1" : "0"); } catch { } }

// 12-17 主人：遺物組合技（DATA.synergies）。撿到遺物後檢查，湊齊就記在 p.syn（跟著存檔），只改數值的在 apply，其他效果在各處用 hasSyn 判斷
function hasSyn(p, id) { return !!p?.syn?.includes(id); }
function synCheck(q) {
  const S = DATA.synergies, got = []; if (!S || !q) return got;
  for (const id in S) {
    if (hasSyn(q, id)) continue; const s = S[id];
    if (!s.need.every((n) => Array.isArray(n) ? n.some((k) => q.relics.includes(k)) : q.relics.includes(n))) continue;
    (q.syn = q.syn || []).push(id); s.apply?.(q); got.push(id);
  }
  return got;
}
// 12-13 主人：三套大關盔甲（資料、數值在 data.js armor；規劃 plans/armor_sets_plan_20261213.md）
// 擁有：meta.armor = { "moss.head": 1, ... }（帳號模式存在伺服器 abyss_api.py，op "armor" 登記掉落、op "set" 存穿著）
// 穿著：meta.wear = { head: "moss", chest: "frost", legs: "" }（每個部位選一套，可以混搭；只算擁有的）
// 一局開始時 newPlayer → armApply 把效果加到玩家身上；每日挑戰不穿（startRun 傳空的）
const AR_SLOTS = ["head", "chest", "legs"];
function armOwned(set, slot, m = meta) { return !!m.armor?.[set + "." + slot]; }
// 目前要穿的（只留擁有的、資料裡有的）
function armWear(m = meta) { const w = {}, src = m.wear || {}; for (const s of AR_SLOTS) { const k = src[s]; if (k && DATA.gear.sets[k] && armOwned(k, s, m)) w[s] = k; } return w; }
// 連線房客送來的穿著：只檢查名字合法（擁有與否由房客自己的帳號管）
function armClean(w) { const o = {}; if (w && typeof w === "object") for (const s of AR_SLOTS) { const k = w[s]; if (typeof k === "string" && DATA.gear.sets[k]) o[s] = k; } return o; }
function armCounts(w) { const c = {}; for (const s of AR_SLOTS) if (w?.[s]) c[w[s]] = (c[w[s]] ?? 0) + 1; return c; }
function armApply(p, wear) {
  const N = DATA.gear.n, w = armClean(wear), c = armCounts(w); p.arm = w;
  if(w.head==="circuit")p.homing+=2;
  const shield=Number(w.chest==="circuit")+(c.circuit>=3?2:0);
  if(shield){p.maxShield+=shield;p.shield=p.maxShield;}
  if(w.legs==="circuit")p.rollScale=1.1;
  if(c.circuit>=2)p.rateMul*=1.1;
  if(w.head==="night")p.crit=Math.min(DATA.caps.chance,p.crit+.05);
  if(w.chest==="night"){p.hp=++p.maxHp;p.baseMaxHp++;}
  if(w.legs==="night")p.speed*=1.08;
  if(c.night>=2)p.dmgMul*=1.1;
  if(c.night>=3)p.nightLife=true;
  if (w.head === "moss") { p.maxHp += N.moss.hp; p.hp = p.maxHp; p.baseMaxHp = (p.baseMaxHp ?? p.maxHp) + N.moss.hp; }
  if (w.chest === "moss") p.thorns = N.moss.thorns;
  if (w.legs === "moss") p.armSpore = 1;
  if (c.moss >= 2) p.armHeal = N.moss.heal;
  if (c.moss >= 3) p.armMoss = 1;
  if (w.head === "frost") p.frostImmune = true;
  if (w.chest === "frost") { p.maxShield += N.frost.shield; p.shield = p.maxShield; }
  if (w.legs === "frost") p.armTrail = "f";
  if (c.frost >= 2) { p.shieldDelay *= 1 - N.frost.regen; p.armRegen = 1 - N.frost.regen; }
  if (c.frost >= 3) p.armBurst = 1;
  if (w.head === "lava") p.crit = Math.min(DATA.caps.chance, p.crit + N.lava.crit);
  if (w.chest === "lava") p.lavaImmune = true;
  if (w.legs === "lava") p.armTrail = "l";
  if (c.lava >= 2) p.burn += 1;
  if (c.lava >= 3) p.armMagma = 1;
}
function armName(id) { const [s, k] = String(id).split("."), S = DATA.gear.sets[s]; return S && S[k] ? `${S.name}・${S[k].name}` : id; }
// ---------------------------------------------------------------- 掉落（07_enemies bossDown：這間的王全倒時叫一次；只有房主／單人在算）
// 房主只同步各大關已通關次數，房客依自己的收藏判定。快照重送或跳號都不重抽。
G.receiveArmor=(counts)=>{
  const r=G.R;
  if(NET.role!=="guest"||!r||r.statsDone||!Array.isArray(counts))return;
  const seen=r.armorSeen??=[0,0,0];
  for(let i=0;i<3;i++){
    const total=counts[i];
    if(!Number.isSafeInteger(total)||total<0||total>Math.max(1,Math.ceil(r.depth/3)))continue;
    while(seen[i]<total){seen[i]++;armDrop(i+1);}
  }
};
function armDrop(grant=0) {
  const R=G.R,guest=NET.role==="guest",floor=guest?grant:R?.floor;
  if(!R||R.modRun||R.sandbox||!(floor>=1&&floor<=3))return;
  if(NET.role==="host"){
    const marks=R.armorClears??=[0,0,0];
    marks[floor-1]++;
  }
  const A = DATA.gear, keys=Object.keys(A.sets).filter(k=>A.sets[k].floor===floor);
  const set=keys.find(k=>A.sets[k].mode===R.diff&&AR_SLOTS.some(s=>!armOwned(k,s)))||keys.find(k=>!A.sets[k].mode); if (!set) return;
  const miss = AR_SLOTS.filter((s) => !armOwned(set, s)); if (!miss.length) return;
  const ch = DF().ultra ? A.drop.ultra : miss.length === 3 ? A.drop.first : A.drop.chance;
  if (Math.random() >= ch) return;
  const slot = miss[Math.floor(Math.random() * miss.length)], id = set + "." + slot, S = A.sets[set];
  armGrant(id);
  const x = VW / 2 - 70, y = VH / 2 + 10;
  if(!guest)G.pickups.push({ kind: "armor", id, x, y, r: 20 });
  burst(x, y, S.col, 40); burst(x, y, "#ffffff", 16); G.shake = Math.max(G.shake, 6); SFX.pick?.();
  banner(_L`🛡 掉落盔甲：${armName(id)}！永久擁有，回大廳打開「衣櫃」穿上`);
  anaEv("armor", { a: "drop", id, d: R.diff });
}
const ARM_PEND = "abyss_armor_pending";
function armPend() { try { const a = JSON.parse(localStorage.getItem(ARM_PEND) || "[]"); return Array.isArray(a) ? a.filter((b) => b?.id && b.run) : []; } catch { return []; } }
function armPendSet(a) { try { if (a.length) localStorage.setItem(ARM_PEND, JSON.stringify(a.slice(-12))); else localStorage.removeItem(ARM_PEND); } catch { } }
function armGrant(id) {
  meta.armor = { ...(meta.armor || {}), [id]: 1 };
  if (!ACC.on) { saveNow(); return; }
  const run = G.R, body = { id, run: run?.sid || "", acct: ACC.acct };
  if (!body.run) {
    startingRuns.get(run?.startKey)?.armor.add(id);
    return;
  }
  armSend(body);
}
// 送到伺服器：先記在這台裝置，成功或被明確拒收才刪（網路斷掉下次打開大廳再補送）
// 12-15 修：同一筆＝同帳號＋同局＋同部位；逾時（408）照樣保留重試；換帳號時別的帳號的待送不刪（切回來再送）
const armSame = (x, b) => x && x.id === b.id && x.run === b.run && x.acct === b.acct;
const armValid = (b) => b && typeof b.id === "string" && typeof b.run === "string" && b.run && typeof b.acct === "string" && b.acct;
function armSend(b) {
  if (!armValid(b)) return;
  armPendSet([...armPend().filter((x) => !armSame(x, b)), b]);
  if (!ACC.ok || b.acct !== ACC.acct) return;
  api("armor", { id: b.id, run: b.run, acct: b.acct }).then(() => armPendSet(armPend().filter((x) => !armSame(x, b))))
    .catch((e) => { if (apiPermFail(e)) armPendSet(armPend().filter((x) => !armSame(x, b))); });
}
function armFlush() { if (!ACC.on || !ACC.ok) return; const all = armPend(), ok = all.filter(armValid); if (ok.length !== all.length) armPendSet(ok); for (const b of ok) if (b.acct === ACC.acct) armSend(b); }
// ---------------------------------------------------------------- 戰鬥中的效果（13_update／06c_damage 叫）
// 地上的痕跡 G.atr：{ x, y, k: "f" 冰霜／"l" 火焰／"s" 孢子, life, r }（房主算效果、快照同步給房客畫）
G.atr = [];
function atrAdd(x, y, k) { const T0 = DATA.gear.n.trail, sp = DATA.gear.n.moss.spore; G.atr.push({ x, y, k, life: k === "s" ? sp[1] + 0.6 : T0.life, r: k === "s" ? sp[0] : T0.r }); if (G.atr.length > T0.max) G.atr.shift(); }
function armPlayerTick(P, dt) {
  if (!P.arm || P.down) return; const N = DATA.gear.n;
  if (P.rollT > 0) { P.armRolled = 1; if (P.armTrail) { P.armTrT = (P.armTrT ?? 0) - dt; if (P.armTrT <= 0) { P.armTrT = N.trail.every; atrAdd(P.x, P.y + 6, P.armTrail); } } }
  else if (P.armRolled) { P.armRolled = 0; if (P.armSpore) { atrAdd(P.x, P.y, "s"); burst(P.x, P.y, "#9adf7a", 14); } }
  if (P.armMoss && G.room) {   // 苔石三件：站著不動 still 秒長出一層苔甲（每間房一次，最多 1 層）
    const still = Math.hypot(P.inp?.mx || 0, P.inp?.my || 0) < 0.15 && !(P.rollT > 0);
    P.armStill = still ? (P.armStill ?? 0) + dt : 0;
    const got = G.room.mossGot || (G.room.mossGot = []);
    if (P.armStill >= N.moss.still && !(P.mossSh > 0) && !got.includes(P.id)) { got.push(P.id); P.mossSh = 1; burst(P.x, P.y, "#8ad07a", 18); G.texts.push({ x: P.x, y: P.y - 34, t: _L("🌿 長出苔甲"), c: "#a8e07a", life: 1 }); }
  }
}
function armTrailTick(dt) {
  if (!G.atr.length) return; const N = DATA.gear.n;
  for (const a of G.atr) {
    a.life -= dt; if (a.life <= 0 || NET.role === "guest") continue;
    a.cd = (a.cd ?? 0) - dt; if (a.cd > 0) continue; a.cd = 0.2;
    for (const e of G.enemies) if (!e.dead && !(e.spawn > 0) && Math.hypot(e.x - a.x, e.y - a.y) < a.r + (e.r ?? 12)) {
      if (a.k === "l") { if (!e.burnImm) e.burn = Math.max(e.burn ?? 0, 2.5); }
      else if (!e.frostImm) e.slowT = Math.max(e.slowT ?? 0, a.k === "s" ? N.moss.spore[1] : N.frost.trail);
    }
  }
  G.atr = G.atr.filter((a) => a.life > 0);
}
// 受傷後（hurtPlayer 叫，G.P＝被打的人）：荊棘胸甲反傷、霜晶三件護盾破了冰爆。sh0＝這一下之前的護盾
function armHurt(sh0, src) {
  const P = G.P, N = DATA.gear.n; if (!P?.arm) return;
  if (P.thorns && src === "mob") for (const e of G.enemies) if (!e.dead && !(e.spawn > 0) && Math.hypot(e.x - P.x, e.y - P.y) < N.moss.thornR + (e.r ?? 12)) {
    G.lines.push({ x0: P.x, y0: P.y, x1: e.x, y1: e.y, life: 0.15, c: "#9adf7a" }); damageEnemy(e, P.thorns * (P.dmgMul || 1), false, false); }
  if (P.armBurst && sh0 > 0 && P.shield <= 0 && (P.armBurstT ?? -1) <= G.R.t) {
    P.armBurstT = G.R.t + N.frost.burstCd;
    for (const e of G.enemies) if (!e.dead && !(e.spawn > 0) && !e.frostImm && Math.hypot(e.x - P.x, e.y - P.y) < N.frost.burstR + (e.r ?? 12)) e.frozenT = Math.max(e.frozenT ?? 0, e.boss ? 0.5 : N.frost.burstT);
    burst(P.x, P.y, "#cfefff", 36); burst(P.x, P.y, "#7ad0ff", 20); G.shake = Math.max(G.shake, 6); G.texts.push({ x: P.x, y: P.y - 40, t: _L("❄ 冰爆！"), c: "#cfefff", life: 1 });
  }
}
// 熔岩三件：血量一半以下傷害加成（damageEnemy 叫，回傳倍率）
function armDmgK(P) { const L = DATA.gear.n.lava; return P?.armMagma && !P.down && P.hp <= P.maxHp * L.low ? 1 + L.lowDmg : 1; }
// 熔岩三件：擊殺小爆炸（killEnemy 叫；爆炸再炸死的不會連鎖）
let MAGMA = false;
function armKill(e) {
  const P = G.P, B = DATA.gear.n.lava.boom; if (!P?.armMagma || MAGMA || Math.random() >= B[0]) return;
  MAGMA = true; try { explode(e.x, e.y, B[1], B[2] * (DATA.weapons[P.weapons?.[P.wi]]?.dmg ?? 2) * (P.dmgMul || 1), false); } finally { MAGMA = false; }
}
// 清完一間戰鬥房（13_update 叫）：苔石兩件回血
function armRoomClear() { if (G.room?.type === "start") return; for (const q of alivePL()) if (q.armHeal > 0 && q.hp < q.maxHp) { healP(q, q.armHeal); G.texts.push({ x: q.x, y: q.y - 40, t: `🌿 +${q.armHeal}❤`, c: "#a8e07a", life: 1 }); } }
// ---------------------------------------------------------------- 畫
// 14 × 12 像素。冠飾留兩行，頭盔中間開口讓造型的眼睛透出來。
// 下方三個部位共用色階，玉扣和飾金另上色。掉落物、大廳、裝備欄都取同一份快取。
const ARM_PLATE = {
  head: ["....ghhg....", "..ghaaaamg..", ".ghmawwamdg.", ".gaagmmggmd.", ".agd....dda.", ".gm......dg.", ".ad......da.", "..g......g.."],
  chest: [".hg......hg.", "hamg....gamd", "gmmagwwgmmmg", ".dgmaggaagd.", ".ammgwagamd.", ".damaggamdd.", ".ggmaaaamgg.", "..dmggggmd.."],
  legs: [".hgggwwgggg.", ".mmaggggamm.", ".gaaaddaaag.", ".amd....dma.", ".gma....amg.", ".aam....maa.", ".gmd....dmg.", "gaad....daag"],
};
const ARM_CREST = {
  circuit:[".w...aa...w.",".aa.hwwh.aa."],
  night:["g..h....h..g","ma..haah..am"],
  moss: ["..a......h..", ".amh....amg."],
  frost: [".a...ww...a.", ".mh.haah.hm."],
  lava: ["h..........h", "ga........ag"],
};
const armorArt = new Map();
function drawArmIcon(g, set, slot, x, y, px, ghost = false) {
  const S = DATA.gear.sets[set], base = ARM_PLATE[slot]; if (!S || !base) return;
  const key = set + "/" + slot + (ghost ? "/locked" : "");
  let c = armorArt.get(key);
  if (!c) {
    c = document.createElement("canvas"); c.width = 14; c.height = 12;
    const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
    const rows = [...(slot === "head" ? ARM_CREST[set] : ["",""]), ...base];
    const colors = ghost ? { h:"#696179",g:"#5a5068",a:"#4d425c",m:"#3f394e",d:"#261f36",w:"#766981" }
      : { h:"#fff4cd", g:"#dda765", a:S.col, m:S.dark, d:"#25303e", w:({moss:"#ceff99",frost:"#e5ffff",lava:"#ffdd52",circuit:"#deffff",night:"#ffaeca"})[set] };
    ctx.fillStyle = "#0b101e";
    for (let j=0;j<rows.length;j++) for (let i=0;i<rows[j].length;i++) if(rows[j][i] !== ".") {
      ctx.fillRect(i, j+1, 3, 1); ctx.fillRect(i+1, j, 1, 3);
    }
    for (let j=0;j<rows.length;j++) for (let i=0;i<rows[j].length;i++) if(rows[j][i] !== ".") {
      ctx.fillStyle = colors[rows[j][i]]; ctx.fillRect(i+1,j+1,1,1);
    }
    armorArt.set(key, c);
  }
  g.drawImage(c, Math.round(x - px * 7), Math.round(y - px * 7), px * 14, px * 12);
}
// 地上掉的盔甲（14b drawItem 叫）：光柱＋圖示＋名字
function drawArmItem(it) {
  const [set, slot] = String(it.id).split("."), S = DATA.gear.sets[set]; if (!S) { it.gone = true; return; }
  const t = performance.now() / 1000, y = it.y + Math.sin(t * 3 + it.x) * 3;
  if (G.bloomK) moonGlow(it.x, y, 40, set === "moss" ? "120,225,130" : set === "lava" ? "255,110,50" : "126,207,255", .7);
  cx.fillStyle = S.col + "33"; cx.fillRect(Math.round(it.x - 10), Math.round(y - 70), 20, 70);
  drawArmIcon(cx, set, slot, it.x, y, 3);
  cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; const tag = _L("盔甲・永久"), w = cx.measureText(tag).width + 8; cx.fillStyle = "rgba(8,8,16,0.78)"; cx.fillRect(Math.round(it.x - w / 2), Math.round(y - 44), Math.round(w), 14); cx.fillStyle = S.col; cx.fillText(tag, it.x, y - 33);
  cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#fff"; cx.fillText(armName(it.id), it.x, it.y + 38);
}
// 玩家身上穿的（14b 畫完角色之後疊上去；hub＝大廳廣場的小人）
function drawArmOn(p, x, y) {
  const w = p?.arm; if (!w || p.armHide || !(w.head || w.chest || w.legs)) return;   // 12-13 主人：可以隱藏盔甲外觀（效果照樣有）
  cx.save(); cx.globalAlpha *= 0.95;
  if (w.legs) drawArmIcon(cx, w.legs, "legs", x, y + 8, 1);
  if (w.chest) drawArmIcon(cx, w.chest, "chest", x, y - 2, 1);
  if (w.head) drawArmIcon(cx, w.head, "head", x, y - 15, 1);
  cx.restore();
}
function drawArmTrails() {
  if (!G.atr?.length) return; const t = performance.now() / 1000; cx.save();
  for (const a of G.atr) {
    const k = Math.min(1, a.life / 0.6);
    if (a.k === "s") { cx.globalAlpha = 0.28 * k; cx.fillStyle = "#7ad45a"; cx.beginPath(); cx.arc(a.x, a.y, a.r * (1.05 - 0.1 * k), 0, TAU); cx.fill(); cx.globalAlpha = 0.6 * k; cx.fillStyle = "#c8f0a0"; for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + t; cx.fillRect(Math.round(a.x + Math.cos(an) * a.r * 0.6), Math.round(a.y + Math.sin(an) * a.r * 0.4), 3, 3); } continue; }
    cx.globalAlpha = (a.k === "l" ? 0.45 + 0.15 * Math.sin(t * 14 + a.x) : 0.4) * k; cx.fillStyle = a.k === "l" ? "#ff6a2a" : "#bfefff"; cx.beginPath(); cx.ellipse(a.x, a.y, a.r, a.r * 0.55, 0, 0, TAU); cx.fill();
    cx.globalAlpha = 0.7 * k; cx.fillStyle = a.k === "l" ? "#ffd25a" : "#ffffff"; cx.fillRect(Math.round(a.x - 2), Math.round(a.y - 1), 4, 2);
  }
  cx.restore();
}
// ---------------------------------------------------------------- 12-13 主人：麥塊 255 級附魔（第一批），在大廳附魔台用結晶升級
// 規則（主人 12-13 定）：每級效果一樣多（線性、不遞減）；價格第 1 級 1000、逐級遞增到第 255 級 1000 萬（等比）。
// 伺服器 abyss_api.py 的 ENCH／_ench_cost 要跟這裡一致（tools/check_server_sync.js 會比對）。每日挑戰不帶附魔（跟盔甲一樣）。
function enCost(l) { const E = DATA.ench; return Math.round(E.base * Math.pow(E.top / E.base, l / (E.max - 1))); }   // l＝目前等級 → 升到 l+1 要多少
function enLv(id, src = meta.ench) { return Math.max(0, Math.min(DATA.ench.max, Math.floor(+(src?.[id] ?? 0) || 0))); }
function enClean(o) { const r = {}, src = o && typeof o === "object" ? o : {}; for (const id of Object.keys(DATA.ench.list)) { const l = enLv(id, src); if (l) r[id] = l; } return r; }   // 12-15 修：沒給（房客沒傳）＝空附魔，不能落到 enLv 的預設值（房主自己的附魔）
function enVal(id, l) { return DATA.ench.list[id].per * l; }
function enchApply(p, ench) {
  const src = ench && typeof ench === "object" ? ench : {}, L = (id) => enLv(id, src);
  for(const key of ["thunder","shotward","blastward","flameward","ocean","lure","seek","tide","fate","evade"])if(L(key))p["en_"+key]=enVal(key,L(key));
  if(L("flameward")===DATA.ench.max)p.lavaImmune=true;
  p.coinMul*=1+(p.en_ocean||0);
  p.homing+=p.en_seek||0;
  p.rollScale=(p.rollScale||1)+(p.en_tide||0);
  p.sharp = 1 + enVal("sharp", L("sharp"));          // 鋒利：只算近戰（06b slash）
  p.prot = enVal("prot", L("prot"));                 // 保護：被打中時這個機率完全擋下（06c hurtPlayer）
  p.rateMul *= 1 + enVal("quick", L("quick"));       // 快速填充
  p.speed *= 1 + enVal("light", L("light"));         // 輕盈
  p.enMend = 1 + enVal("mend", L("mend")); p.shieldDelay /= p.enMend;   // 護盾修補：開始回盾更快、每格回得更快（13_update）
  // 12-13 第二批
  p.enSmite = 1 + enVal("smite", L("smite"));        // 不死剋星：打 Boss（06c damageEnemy）
  p.enBane = 1 + enVal("bane", L("bane"));           // 節肢剋星：打一般怪（06c damageEnemy）
  p.crit = Math.min(DATA.caps.chance, p.crit + enVal("crit", L("crit")));   // 穿刺：暴擊率，跟遺物共用 50% 上限
  p.enFire = enVal("fire", L("fire"));               // 火焰附加：打中時這個機率點燃（06c）
  p.enThorns = enVal("thorns", L("thorns"));         // 尖刺：被怪打中時，對 120 像素內的敵人造成 基礎傷害×這個倍數（06c hurtPlayer）
  p.enMulti = enVal("multi", L("multi"));            // 多重射擊：每次開槍這個機率多射 1 發（06b fire）
  p.rollCd *= 1 - enVal("swift", L("swift"));        // 迅捷潛行：翻滾冷卻
  { const s = Math.floor(enVal("unbreak", L("unbreak")) + 1e-9); p.maxShield += s; p.shield += s; }   // 耐久：每 50 級 +1 格護盾
}
// 照現在的結晶，從等級 l 開始最多升 n 級：回傳 { n: 實際能升幾級, cost: 總價 }
function enPlan(id, n, have = Math.floor(meta.crystals)) {
  let l = enLv(id), k = 0, c = 0;
  while (k < n && l < DATA.ench.max) { const x = enCost(l); if (c + x > have) break; c += x; l++; k++; }
  return { n: k, cost: c };
}
// 沒帳號（離線版／itch）：直接在瀏覽器存檔扣
function enBuyLocal(id, n) {
  const P = enPlan(id, n); if (!P.n) return 0;
  meta.ench = meta.ench || {}; meta.crystals -= P.cost; meta.ench[id] = enLv(id) + P.n; saveNow(); return P.n;
}
// 12-13 主人：測試網址沒結晶可以試 → 測試網址（路徑含 rogue_ench／rogue_pfx，或本機）的附魔台多一排「測試等級」：
// 直接設定下一局的附魔等級、不花結晶；用了測試等級的局標成 sandbox（11_panels endRun：不結算、不給結晶、不碰帳號）。正式網址沒有入口。
const ENT = { on: /rogue_ench|rogue_pfx/.test(location.pathname) || location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname), lv: null };
function enRun() { return ENT.lv ? enClean(ENT.lv) : enClean(meta.ench); }
// 12-18 主人：田園（階段 B）。打怪掉種子 → 結算帶回 → 大廳左邊的田園種下 → 真實時間長大 → 收成進倉庫；靈花放上祭壇換一個下一局開場帶的遺物。
// 有帳號（正式網站）：每一步都走伺服器（server/abyss_api.py op "farm"），種下的時間用伺服器的鐘，改本機時間沒用；種子在結算時依真的打到的層數設上限。
// 本機／離線（localhost、itch）：同一套規則在這裡算，存在瀏覽器存檔。
const FARM_RT = { ref: /** @type {any} */ (null), skew: 0 };
// 伺服器時間（秒）：meta.farm.now 是伺服器回應當下的時間，記下跟本機的差
function farmNow() {
  const f = meta.farm;
  if (ACC.on && f && f !== FARM_RT.ref && Number.isFinite(f.now)) { FARM_RT.ref = f; FARM_RT.skew = f.now - Date.now() / 1000; }
  return Date.now() / 1000 + (ACC.on ? FARM_RT.skew : 0);
}
const farmCrop = (k) => DATA.farm.crops[k];
// 跟伺服器 _farm_state 一樣的整理（舊存檔沒有 farm → 給預設值）
function farmState() {
  const F = DATA.farm, f = meta.farm && typeof meta.farm === "object" ? meta.farm : {};
  const open = Math.max(F.start, Math.min(F.max, Math.floor(+f.open || F.start)));
  const src = Array.isArray(f.plots) ? f.plots : [];
  const plots = Array.from({ length: F.max }, (_, i) => { const p = src[i]; return p && farmCrop(p.c) && i < open ? { c: p.c, t: +p.t || 0 } : null; });
  const inv = (d) => Object.fromEntries(Object.entries(d && typeof d === "object" ? d : {}).filter(([k, v]) => farmCrop(k) && +v > 0).map(([k, v]) => [k, Math.min(9999, Math.floor(+v))]));
  const D = F.dishes, dish = Object.fromEntries(Object.entries(f.dish && typeof f.dish === "object" ? f.dish : {}).filter(([k, v]) => D[k] && +v > 0).map(([k, v]) => [k, Math.min(F.dishMax, Math.floor(+v))]));
  return { open, plots, seeds: inv(f.seeds), bag: inv(f.bag), gift: f.gift ? 1 : 0, dish, eat: dish[f.eat] ? f.eat : "" };   // 12-18 階段 C：dish 料理存貨、eat 下一局要帶的
}
// 一塊田的進度：0～1，left＝還要幾秒
function farmPlotInfo(p) {
  if (!p) return null; const c = farmCrop(p.c), el = farmNow() - p.t;
  return { c, k: p.c, p: Math.max(0, Math.min(1, el / c.grow)), left: Math.max(0, Math.ceil(c.grow - el)), ready: el >= c.grow };
}
const farmTime = (s) => s >= 3600 ? (s % 3600 >= 60 ? _L`${Math.floor(s / 3600)} 小時 ${Math.floor(s % 3600 / 60)} 分` : _L`${Math.floor(s / 3600)} 小時`) : s >= 60 ? (s % 60 ? _L`${Math.floor(s / 60)} 分 ${s % 60} 秒` : _L`${s / 60} 分鐘`) : _L`${s} 秒`;
const farmAdd = (inv, k, n) => { inv[k] = Math.min(9999, (inv[k] || 0) + n); };
// 本機版的田園動作（規則跟伺服器一樣）；回傳錯誤訊息或 ""
function farmLocal(act, a) {
  const F = DATA.farm, fs = farmState(), now = Math.floor(Date.now() / 1000), c = a.c && farmCrop(a.c) ? a.c : null, i = Number.isInteger(a.plot) ? a.plot : -1; let got = 0;
  if (act === "gift") { if (fs.gift) return _L("新手種子已經領過了"); for (const [k, v] of Object.entries(F.gift)) farmAdd(fs.seeds, k, v); fs.gift = 1; }
  else if (act === "plant") {
    if (!(i >= 0 && i < fs.open) || !c) return _L("這塊田還沒開墾"); if (fs.plots[i]) return _L("這塊田已經種了東西"); if (!(fs.seeds[c] > 0)) return _L("沒有這種種子了");
    fs.seeds[c]--; if (!fs.seeds[c]) delete fs.seeds[c]; fs.plots[i] = { c, t: now };
  } else if (act === "harvest") {
    for (const j of i < 0 ? [...Array(fs.open).keys()] : [i]) { const p = fs.plots[j]; if (!p) continue; const C = farmCrop(p.c); if (now - p.t < C.grow) continue; farmAdd(fs.bag, p.c, C.yield); if (!C.spirit) farmAdd(fs.seeds, p.c, 1); fs.plots[j] = null; got++; }
    if (!got) return _L("還沒長好");
  } else if (act === "open") {
    if (fs.open >= F.max) return _L("田都開墾完了"); const cost = F.cost[fs.open - F.start]; if (meta.crystals < cost) return _L("結晶不足");
    meta.crystals -= cost; fs.open++;
  } else if (act === "altar") {
    if (!c || !farmCrop(c).spirit || !(fs.bag[c] > 0)) return _L("倉庫裡沒有這種靈花");
    if (!farmPool(c).includes(a.id)) return _L("這朵靈花換不到這個遺物");
    const bag = Array.isArray(meta.merch?.bag) ? meta.merch.bag : [];
    if (bag.length >= DATA.merchant.bagMax) return _L("包包滿了，先去冒險用掉再來");
    if (bag.filter((x) => x.a).length >= F.altarMax) return _L("包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來");
    fs.bag[c]--; if (!fs.bag[c]) delete fs.bag[c]; meta.merch = { ...(meta.merch || {}), bag: [...bag, { k: "r", id: a.id, a: 1 }] };
  } else if (act === "cook") {   // 12-18 階段 C 料理鍋
    const D = F.dishes[a.id]; if (!D) return _L("不認得的料理"); let n = Math.max(1, Math.min(10, Math.floor(+a.n || 1))); n = Math.min(n, F.dishMax - (fs.dish[a.id] || 0)); if (n < 1) return _L("這道料理放滿了");
    if (Object.entries(D.need).some(([k, v]) => (fs.bag[k] || 0) < v * n)) return _L("材料不夠");
    for (const [k, v] of Object.entries(D.need)) { fs.bag[k] -= v * n; if (!fs.bag[k]) delete fs.bag[k]; } fs.dish[a.id] = (fs.dish[a.id] || 0) + n;
  } else if (act === "eat") { const id = a.id || ""; if (id && !(fs.dish[id] > 0)) return _L("沒有這道料理"); fs.eat = id; }
  else return _L("不認得的項目");
  if (act === "cook") G.forge?.cooked(a.id);
  meta.farm = fs; saveNow(); return "";
}
// 田園動作：有帳號走伺服器，沒有就在本機算。成功回傳 { got }，失敗丟出錯誤（訊息給玩家看）
async function farmDo(act, a = {}) {
  if (ACC.on) { if (!ACC.ok) throw new Error(_L("連不到進度伺服器，現在不能種田")); return api("farm", { act, ...a }); }
  const before = farmState(), err = farmLocal(act, a); if (err) throw new Error(err);
  return { got: act === "harvest" ? before.plots.filter((p, j) => p && !farmState().plots[j]).length : 0 };
}
// 靈花可以換的遺物（merchant.lists 第幾條，只取遺物清單）
function farmPool(c) { return (farmCrop(c)?.pool ?? []).flatMap((i) => DATA.merchant.lists[i]?.kind === "r" ? DATA.merchant.lists[i].ids : []).filter((id) => DATA.relics[id]); }
// ---- 局內掉種子：清完一般房間有機率掉這關的作物種子；打倒大關的王必掉一顆，另外有機率掉這關的靈花種子
// 每日挑戰、模組測試、創造模式、連線當房客都不掉；只有前三關（幽幽之境、失序世界沒有）。一局的上限跟伺服器一樣（每打到 1 層：作物 4、靈花 1）
function farmSeedOk() { const R = G.R; return !!R && !R.daily && !R.modRun && !R.sandbox && NET.role !== "guest" && R.floor >= 1 && R.floor <= 3; }   // 失序世界 floor＝5
function farmSeedRoll(boss) {
  if (!farmSeedOk()) return; const R = G.R, F = DATA.farm; R.seeds = R.seeds || {};
  const ofFloor = (sp) => Object.keys(F.crops).filter((k) => F.crops[k].floor === R.floor && !!F.crops[k].spirit === sp);
  const cnt = (sp) => Object.entries(R.seeds).filter(([k]) => !!farmCrop(k)?.spirit === sp).reduce((s, [, v]) => s + v, 0);
  const give = (sp) => { const L = ofFloor(sp); if (!L.length) return; if (cnt(sp) >= R.depth * (sp ? F.runCap.spirit : F.runCap.crop)) return; const k = L[Math.floor(Math.random() * L.length)]; R.seeds[k] = (R.seeds[k] || 0) + 1;
    const C = farmCrop(k); G.texts.push({ x: VW / 2, y: VH / 2 - (sp ? 96 : 70), t: _L`${sp ? "🌸" : "🌱"} 撿到 ${C.name}的種子`, c: sp ? "#e0a0ff" : "#8af0a0", life: 2.2 });
    if (sp) banner(_L`🌸 撿到 ${C.name}的種子！回大廳左邊的田園種下，長出來可以放上靈花祭壇換遺物`); };
  const mul = R.seedMul || 1;   // 12-18 豐收拼盤：機率 ×2（上限照舊）
  if (boss) { for (let i = 0; i < F.drop.boss; i++) give(false); if (Math.random() < F.drop.spirit * mul) give(true); }
  else if (Math.random() < F.drop.room * mul) give(false);
}
// 結算時這局帶回的種子（倒下也帶得回來）；本機版直接加進存檔，有帳號的跟結算一起送給伺服器
function farmRunSeeds() { const s = G.R?.seeds; return s && Object.keys(s).length ? { ...s } : null; }
function farmRunEndLocal() {
  const s = farmRunSeeds(); if (!s || ACC.on) return; const fs = farmState();
  for (const [k, v] of Object.entries(s)) if (farmCrop(k)) farmAdd(fs.seeds, k, v);
  meta.farm = fs;   // endRun 接著會 saveNow
}
// 結算畫面的一行
function farmSeedLine() { const s = farmRunSeeds(); if (!s) return ""; return _L`<div style="margin:6px 0 2px;color:#a8f0b8">🌱 帶回種子：${Object.entries(s).map(([k, v]) => `${farmCrop(k)?.name ?? k} ×${v}`).join(_L("、"))}（大廳左邊的田園可以種）</div>`; }
// ---- 12-18 階段 C：開局帶料理。只套在自己身上、只在這一局；每日挑戰、模組測試、連線當隊友不帶（料理留著）
const farmDish = (k) => DATA.farm.dishes[k];
function farmDishWill(daily = false, modRun = false) { if (daily || modRun || NET.role === "guest") return ""; const fs = farmState(); return fs.eat && fs.dish[fs.eat] > 0 ? fs.eat : ""; }
function farmDishApply(daily, modRun) {
  const id = farmDishWill(daily, modRun); if (!id) return false; const D = farmDish(id), p = G.ME, x = D.fx;
  if (x.hp) { p.maxHp += x.hp; p.hp += x.hp; } if (x.shield) { p.maxShield += x.shield; p.shield += x.shield; } if (x.coins) p.coins += x.coins; if (x.auto) p.autoFire = true;   /* 12-18 主人：金穗麵包＝這局自動攻擊 */
  if (x.speed) p.speed *= 1 + x.speed; if (x.dmg) p.dmgMul *= 1 + x.dmg; if (x.rate) p.rateMul *= 1 + x.rate; if (x.seed) G.R.seedMul = x.seed;
  G.R.dish = id;
  if (!ACC.on) { G.forge?.cooked(id); const fs = farmState(); fs.dish[id]--; if (!fs.dish[id]) { delete fs.dish[id]; fs.eat = ""; } meta.farm = fs; saveNow(); }   // 有帳號的：伺服器在「開局」那一步扣
  else if (meta.farm?.dish) { meta.farm.dish[id] = Math.max(0, (meta.farm.dish[id] || 1) - 1); }   // 先在畫面上扣，伺服器回來會再蓋一次
  setTimeout(() => { if (G.R && G.state === "play") banner(_L`🍲 吃了${D.name}：${D.desc}`); }, 3200);
  return true;
}
// 伺服器回的訊息（放在這裡讓翻譯工具收得到）
const FARM_MSG = [_L("新手種子已經領過了"), _L("這塊田還沒開墾"), _L("這塊田已經種了東西"), _L("沒有這種種子了"), _L("還沒長好"), _L("田都開墾完了"), _L("倉庫裡沒有這種靈花"), _L("這朵靈花換不到這個遺物"), _L("包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來"), _L("不認得的料理"), _L("這道料理放滿了"), _L("材料不夠"), _L("沒有這道料理")]; void FARM_MSG;
// 製作台使用獨立欄位，時間以秒計。角色局內物件不保存敵人或房間參照。
G.forge = (() => {
  const recipes = DATA.forge, ids = Object.keys(recipes);
  const names = {wolf:_L("霜狼"),titan:_L("熔心機甲"),gear:_L("齒輪"),core:_L("核心"),sand:_L("時之砂")};
  const name = k => names[k] || DATA.weapons[k]?.name || farmCrop(k)?.name || k;
  const desc = k => k === "wolf" ? _L("互動騎乘，可開槍衝撞，技能鍵下馬") : k === "titan" ? _L("每層一次，裝甲維持 25 秒，技能齊射導彈") : DATA.weapons[k].desc;
  const clean = (x, cap=9999) => Math.min(cap,Math.max(0,Math.floor(Number(x)||0)));
  function stock() {
    const v=meta.forge || {};
    const flags=(o,keys)=>Object.fromEntries(keys.filter(k=>!!o?.[k]).map(k=>[k,1]));
    const made=flags(v.made,ids);
    const select=kind=>made[v[kind]] && recipes[v[kind]]?.kind===kind ? v[kind] : "";
    const f=farmState(), dishes=Object.keys(DATA.farm.dishes);
    return {gear:clean(v.gear),core:clean(v.core),sand:clean(v.sand),made,
      plans:{...flags(v.plans,ids),...made},first:flags(v.first,[1,2,3,4]),
      cooked:{...flags(v.cooked,dishes),...flags(f.dish,dishes)},
      weapon:select("weapon"),mount:select("mount"),mech:select("mech"),
      job:ids.includes(v.job?.id)&&Number.isFinite(v.job.end)?{id:v.job.id,end:v.job.end}:null};
  }
  function cooked(k){if(DATA.farm.dishes[k]){const s=stock();s.cooked[k]=1;meta.forge=s;}}
  const costs=k=>Object.entries(recipes[k]).filter(([id])=>id!=="kind"&&id!=="sec");
  const bin=(s,f,k)=>k==="gear"||k==="core"?s:f.bag;
  const enough=(s,f,k)=>costs(k).every(([id,n])=>(bin(s,f,id)[id]||0)>=n);
  function local(act,id,plot){
    if(ACC.on)return false;
    const s=stock(),f=farmState(),now=Math.floor(farmNow()),r=ids.includes(id)?recipes[id]:null;
    if(act==="craft"){
      if(!r||s.job||s.made[id]||!s.plans[id]||!enough(s,f,id))return false;
      for(const [k,n] of costs(id))bin(s,f,k)[k]-=Number(n);
      s.job={id,end:now+r.sec};
    }else if(act==="collect"){
      if(!s.job||s.job.id!==id||now<s.job.end)return false;
      s.made[id]=1;s.job=null;
    }else if(act==="equip"){
      if(!r||!s.made[id])return false;
      s[r.kind]=s[r.kind]===id?"":id;
    }else if(act==="rush"){
      if(!s.sand||!s.job||s.job.id!==id||s.job.end<=now)return false;
      s.sand--;s.job.end=Math.max(now,s.job.end-300);
    }else if(act==="grow"){
      const p=f.plots[plot];if(!Number.isInteger(plot)||!p||!s.sand||farmPlotInfo(p).ready)return false;
      s.sand--;p.t-=300;
    }else return false;
    meta.forge=s;meta.farm=f;saveNow();return true;
  }
  let busy=false;
  async function act(op,id,plot=-1){
    if(busy)return;busy=true;
    try{
      if(ACC.on){if(!ACC.ok)throw Error("offline");await api("forge",{act:op,id,plot});}
      else if(!local(op,id,plot))throw Error("invalid");
    }catch{hubToast(_L("操作未完成，請確認材料與進度"));}
    finally{busy=false;}
  }
  function equip(){
    if(NET.role||G.R.daily||G.R.modRun)return;
    const s=stock(),p=G.ME;
    if(s.weapon&&!p.weapons.includes(s.weapon)){
      if(p.weapons[0]===DATA.start.weapon)p.weapons[0]=s.weapon;
      else if(p.weapons.length<2)p.weapons.unshift(s.weapon);
    }
    if(s.mount)p.mountKey=s.mount;
    if(s.mech)p.mechKey=s.mech;
  }
  // 每位玩家只在結算收一次。房客使用房主送來的同一份戰利品，不在本地重抽。
  const allowed=()=>G.R&&!G.R.daily&&!G.R.modRun&&!G.R.sandbox&&!DF().ultra;
  const empty=()=>({gear:0,core:0,sand:0,plans:{},first:{}});
  function loot(e,boss=false){
    if(!allowed()||NET.role==="guest"||G.R.floor>4)return;
    const r=G.R, n=r.floor, w=r.work??=empty(), elite=!!e?.elite;
    r.workRoll??=(r.seed||7)%2147483646+1;
    const rand=()=>((r.workRoll=r.workRoll*16807%2147483647)/2147483647);
    const gear=boss?5:elite?3:rand()<.42?1:0,core=boss?1:elite&&rand()<.25?1:0;
    w.gear=Math.min(64*r.depth,w.gear+gear);w.core=Math.min(6*r.depth,w.core+core);
    if(boss){
      const key=r.depth+"-"+n;
      if(!r.sandRooms)r.sandRooms={};
      if(!r.sandRooms[key]){w.sand+=[0,1,2,3,5][n];r.sandRooms[key]=1;}
    }
    if(!boss&&gear)G.texts.push({x:e.x,y:e.y-22,t:"⚙ +"+gear,c:"#fbd57e",life:.65});
    if(!ACC.on){
      const s=boss?stock():null;
      const first=boss&&!s.first[n]&&!w.first[n];
      if(boss&&meta.runs>3)w.first[n]=1;
      if(meta.runs>3&&(first||rand()<(boss?.38:elite?.045:.003))){
        const have=s||stock(), pool=ids.filter(k=>!have.plans[k]&&!w.plans[k]);
        if(pool.length&&Object.keys(w.plans).length<2*r.depth){
          const k=pool[Math.floor(rand()*pool.length)];w.plans[k]=1;
          G.texts.push({x:VW/2,y:VH/2-112,t:"✧ "+name(k)+" · "+label.plan,c:"#82edff",life:3});
        }
      }
    }
  }
  function settle(w=G.R?.work){
    if(!allowed()||ACC.on||!w||G.R.workPaid)return;
    const s=stock(),d=clean(G.R.depth,999)||1;
    for(const [k,max] of [["gear",64],["core",6],["sand",8]])s[k]=clean(s[k]+clean(w[k],d*Number(max)));
    if(meta.runs>3){
      const pool=ids.filter(k=>w.plans?.[k]).slice(0,d*2);
      for(const k of pool)s.plans[k]=1;
      for(let i=1;i<=4;i++)if(w.first?.[i])s.first[i]=1;
    }
    G.R.workPaid=1;meta.forge=s;saveNow();
  }
  function summary(w){
    if(!w||ACC.on||!allowed())return "";
    const plans=ids.filter(k=>w.plans?.[k]&&meta.runs>3).map(name);
    return "<br>"+[...["gear","core","sand"].filter(k=>clean(w[k])).map(k=>name(k)+" +"+clean(w[k])),...plans].join(_L("　"));
  }
  const label={plan:_L("藍圖"),gear:_L("齒輪"),core:_L("核心"),sand:_L("時之砂"),make:_L("開始製作"),take:_L("領取成品"),on:_L("已裝備"),off:_L("帶出門"),locked:_L("未取得藍圖"),rush:_L("時之砂 −1 · 加速 5 分鐘"),show:_L("展示台"),book:_L("收藏手冊"),box:_L("倉庫"),title:_L("藍圖工坊")};
  const el=(tag,text="",style="")=>{const x=document.createElement(tag);x.textContent=text;x.style.cssText=style;return x;};
  function btn(parent,text,fn,disabled=false){
    const b=el("button",text,"min-height:36px;margin:3px 4px 3px 0;padding:6px 10px;font-size:15px;white-space:normal;line-height:1.35;flex:none");
    b.className="hubBtn";b.disabled=disabled;b.onclick=fn;parent.appendChild(b);return b;
  }
  function materials(b,s){
    const row=el("div","","display:flex;gap:8px;flex-wrap:wrap;margin:8px 0");
    for(const k of ["gear","core","sand"]){
      const item=el("span","","display:flex;align-items:center;gap:5px;background:#0e252b;border:1px solid #43605f;padding:4px 10px;color:#ffdda0");
      item.append(icon(k),el("span",name(k)+" ×"+s[k]));row.append(item);
    }
    b.append(row);
  }
  function crop(b,i){
    const s=stock();
    btn(b,label.rush,async()=>{await act("grow","",i);if(b.isConnected)farmOpen("plot",i);},!s.sand);
  }
  function store(b){materials(b,stock());btn(b,label.title,()=>open());btn(b,label.book,()=>open("book"));}
  function open(tab="craft"){
    const s=stock(),f=farmState();
    const b=modal(label.title,_L("擊敗守護者收集時之砂。第 4 局起，首次擊敗各區守護者必得藍圖。"));
    b.parentElement.style.width="min(820px,94vw)";
    const nav=el("div","","display:flex;gap:4px;flex-wrap:wrap");
    btn(nav,label.plan,()=>open());btn(nav,label.show,()=>open("w_show"));btn(nav,label.book,()=>open("book"));btn(nav,label.box,()=>farmOpen("store"));
    b.append(nav);materials(b,s);
    if(tab==="book"&&G.folio){G.folio.book(b,s);return;}
    const handle=(op,k)=>async()=>{const y=b.scrollTop;await act(op,k);if(!b.isConnected)return;open(tab);const body=document.querySelector(".hubModal .hubBody");if(body)body.scrollTop=y;};
    if(s.job){
      const job=el("div","","background:#33243a;border:2px solid #bb8669;padding:8px;margin:7px 0;color:#ffe0ae;display:flex;align-items:center;gap:8px;flex-wrap:wrap");
      const k=s.job.id,t=el("strong",name(k),"flex:auto"),bar=el("progress","","width:100%;height:9px;accent-color:#efba70");
      const left=()=>Math.max(0,Math.ceil(s.job.end-farmNow()));
      job.append(t);
      if(left())btn(job,label.rush,handle("rush",k),!s.sand);
      else btn(job,label.take,handle("collect",k));
      job.append(bar);b.append(job);
      const initial=left();
      const tick=()=>{if(!b.isConnected)return;const n=left();if(initial&&!n){open(tab);return;}
        t.textContent=name(k)+_L("　")+(n?farmTime(n):label.take);bar.value=1-n/recipes[k].sec;
        if(n)setTimeout(tick,600);};tick();
    }
    const cards=el("div","","display:grid;gap:9px;grid-template-columns:repeat(auto-fit,minmax(min(100%,214px),1fr))");b.append(cards);
    for(const k of ids){
      const r=recipes[k],owned=s.made[k],known=s.plans[k],worn=s[r.kind]===k;
      if(tab==="w_show"&&!owned)continue;
      const tile=el("section","","padding:10px;background:linear-gradient(135deg,#19363b,#101b27);border:2px solid "+(worn?"#efbf6c":known?"#588c87":"#344452")+";display:flex;flex-direction:column;gap:5px;justify-content:space-between");
      tile.dataset.plan=k;
      const header=el("div","","display:flex;align-items:center;gap:10px;color:#ffe6ab;font-size:18px");
      header.append(icon(k,48),el("strong",name(k)));tile.append(header,el("span",desc(k),"font-size:14px;line-height:1.45;color:#c0dfd9"));
      if(owned){btn(tile,worn?"✓ "+label.on:label.off,handle("equip",k));}
      else{
        const list=el("div","","font-size:14px;line-height:1.6");
        for(const [c,n] of costs(k)){
          const v=bin(s,f,c)[c]||0;list.append(el("span",name(c)+" "+v+"/"+n+_L("　"),"display:inline-block;color:"+(v>=n?"#99efbe":"#ffaf98")));
        }
        tile.append(list,el("small","◷ "+farmTime(r.sec),"color:#adcad4"));
        btn(tile,known?label.make:label.locked,handle("craft",k),!known||!!s.job||!enough(s,f,k));
      }
      cards.append(tile);
    }
    if(!cards.childElementCount)b.append(el("p",_L("製成後可在這裡選擇出戰裝備。")));
  }
  // 繪製帶深色輪廓的低解析度圖示，UI 與戰場共用。
  const sprites={
    gear:["....ggg....",".gg.gyg.gg.",".gyyyyyyyg.","..ygddgyy..","gygd...dgyg","gygd...dgyg","gygd...dgyg","..yygdgyy..",".gyyyyyyyg.",".gg.gyg.gg.","....ggg...."],
    sand:[".yyyyyyy.",".g.....g.",".gwwwwwg.","..gyyyg..","...gyg...","....y....","...gyg...","..g.y.g..",".g.yyy.g.",".gyyyyyg.",".yyyyyyy."],
    core:["....cc....","...cwwc...","..cwwttc..",".cwwttbbc.","cwwttbbppc","ctttbbpppc",".ctbbpppc.","..cbpppc..","...cppc...","....cc...."],
    halo:["....ccwwwc....","..ccwwttttcc..",".cwttb....btc.",".wtb...g...tc.","cwt...gyg...tc","ct...gg.gg..tc","ct..gy...yg.tc","ct...gg.gg..tc",".tb...gyg..bc.",".ctb...g..btc.","..cttbbbbtc...","....ccctcc...."],
    mortar:["..................","...........kkkkkk.","........kkkhshhhk.","...kkkkkhsssbhhsk.","..kggggghshhbhssk.","..kysyggssssbhhsk.","..kgddggdbbbbbbkk.","...kkhhhhkkkkkk...","....kbbhk..kk.....","...khbbk..........","...kkkk..........."],
    quake:["..............gggg..",".............gyhhyg.",".............gsccsg.",".............gsbbsg.",".............gyhhyg.","..gggggggggggyccccyg",".yhhshhshhshhyytttyg","..gggggggggggyccccyg",".............gyhhyg.",".............gsbbsg.","............gyyyyyyg","............hssssssh"]
  };
  const colors={g:"#ae5c31",y:"#ffce63",d:"#452635",w:"#fffbe5",c:"#91fffb",t:"#35c8d2",b:"#22628a",p:"#6348a5",k:"#100f22",h:"#e2d3b5",s:"#67718c"};
  const cache={};
  function sprite(k){
    if(cache[k])return cache[k];
    const rows=sprites[k]||sprites.core,cv=document.createElement("canvas");cv.width=Math.max(...rows.map(l=>l.length))+2;cv.height=rows.length+2;
    const c=cv.getContext("2d");
    for(const outline of [true,false])rows.forEach((row,y)=>[...row].forEach((v,x)=>{
      if(colors[v]){c.fillStyle=outline?"#0a0d19":colors[v];if(outline)c.fillRect(x,y,3,3);else c.fillRect(x+1,y+1,1,1);}
    }));
    cache[k]=cv;return cv;
  }
  function icon(k,size=24){
    const cv=el("canvas","","width:"+size+"px;height:"+size+"px;image-rendering:pixelated");
    cv.width=cv.height=size;
    const c=cv.getContext("2d"),img=sprite(k),m=Math.min(size/img.width,size/img.height);
    c.imageSmoothingEnabled=false;c.drawImage(img,(size-img.width*m)/2,(size-img.height*m)/2,img.width*m,img.height*m);return cv;
  }
  const shots=new WeakMap();
  function active(){return shots.get(G.room)||[];}
  function attack(p,w,scale){
    const k=p.weapons[p.wi];if(!recipes[k])return false;
    const list=active(),a=p.aim,x=p.x,y=p.y;
    let range=w.range;
    if(k==="mortar"){
      const target=G.enemies.filter(e=>!e.dead&&e.spawn<=0).sort((l,r)=>Math.hypot(l.x-x,l.y-y)-Math.hypot(r.x-x,r.y-y))[0];
      if(G.usingMouse)range=Math.hypot(mouse.x-x,mouse.y-y);
      else if(target)range=Math.hypot(target.x-x,target.y-y);
      range=clamp(range,36,w.range);
    }
    const dmg=w.dmg*p.dmgMul*scale*(w.melee?(p.sharp??1):1);
    const obj={x,y,ox:x,oy:y,tx:clamp(x+Math.cos(a)*range,20,VW-20),ty:clamp(y+Math.sin(a)*range,20,VH-20),k,t:0,p,dmg,hit:new Set(),back:false};
    list.push(obj);shots.set(G.room,list);
    if(k==="quake"){pulse(obj,125,true);G.shake=Math.max(G.shake,5);}
    if(k==="halo")p.fireT=1.8;
    return true;
  }
  function pulse(q,rad,stun){
    for(const e of G.enemies)if(!e.dead&&e.spawn<=0&&Math.hypot(e.x-q.x,e.y-q.y)<e.r+rad){
      damageEnemy(e,q.dmg,false,true,{wid:q.k});if(stun&&!e.boss)e.quakeT=.55;
    }
    if(stun)G.bullets=G.bullets.filter(b=>b.own==="p"||Math.hypot(b.x-q.x,b.y-q.y)>rad+b.r);
    burst(q.x,q.y,DATA.weapons[q.k].color,16);
  }
  function tick(p,dt){
    if(!shots.has(G.room))return;
    const all=active();
    for(let i=all.length-1;i>=0;i--){
      const q=all[i];if(q.p!==p)continue;
      const prev=q.t;q.t+=dt;
      if(q.k==="halo"){
        const d=Math.hypot(q.x-(q.back?p.x:q.tx),q.y-(q.back?p.y:q.ty)),a=Math.atan2((q.back?p.y:q.ty)-q.y,(q.back?p.x:q.tx)-q.x);
        const step=Math.min(d,(q.back?645:510)*dt);q.x+=Math.cos(a)*step;q.y+=Math.sin(a)*step;
        for(const e of G.enemies)if(!e.dead&&e.spawn<=0&&!q.hit.has(e)&&Math.hypot(e.x-q.x,e.y-q.y)<e.r+14){
          q.hit.add(e);damageEnemy(e,q.dmg,false,true,{wid:q.k});
        }
        if(!q.back&&step>=d){q.back=true;q.hit.clear();}
        else if(q.back&&(d-step<12||q.t>1.8)){if(p.weapons[p.wi]===q.k)p.fireT=0;all.splice(i,1);}
      }else{
        if(q.k==="mortar"&&q.t>=.62&&prev<.62){q.x=q.tx;q.y=q.ty;pulse(q,85,false);}
        if(q.t>(q.k==="mortar"?.91:.35))all.splice(i,1);
      }
    }
    if(!all.length)shots.delete(G.room);
  }
  function draw(){
    if(!shots.has(G.room))return;
    for(const q of active()){
      cx.save();cx.imageSmoothingEnabled=false;
      if(q.k==="halo"){
        cx.translate(q.x,q.y);cx.rotate(q.t*13);cx.drawImage(sprite("halo"),-15,-15,30,30);
      }else{
        const m=q.k==="mortar",t=m?q.t-.62:q.t;
        const x=m?q.tx:q.x,y=m?q.ty:q.y;
        const rad=(m?85:125)*(t<0?.55:Math.min(1,.12+t*4));
        cx.strokeStyle=t<0?"#ffe997":"#ffbb77";cx.lineWidth=2;cx.globalAlpha=t<0?.85:Math.max(0,1-t*3);
        if(t<0)cx.setLineDash([5,5]);cx.beginPath();cx.arc(x,y,rad,0,TAU);cx.stroke();
        if(t<0){const u=q.t/.62;cx.drawImage(sprite("core"),q.ox+(x-q.ox)*u-8,q.oy+(y-q.oy)*u-90*4*u*(1-u)-8,16,16);}
      }
      cx.restore();
    }
  }
  function held(w,off){
    const p=G.P,k=p.weapons[p.wi];if(!recipes[k])return false;
    if(k==="halo"&&active().some(q=>q.p===p&&q.k===k))return true;
    const img=sprite(k);cx.save();cx.imageSmoothingEnabled=false;cx.translate(p.x,p.y);cx.rotate(p.aim+off);
    if(Math.cos(p.aim)<0)cx.scale(1,-1);cx.drawImage(img,6,-img.height,img.width*2,img.height*2);cx.restore();return true;
  }
  return {open,store,crop,stock,act,cooked,equip,loot,settle,summary,attack,draw,tick,held,sprite,sprites,icon,name};
})();

// 館藏統計是已取得的種類，不是目前背包的份數。
G.folio=(()=>{
  function counts(){
    const s=G.forge.stock();
    return {cookBook:Object.keys(s.cooked).length,planBook:Object.keys(s.plans).length};
  }
  function book(b,s){
    for(const cooking of [false,true]){
      const items=cooking?DATA.farm.dishes:DATA.forge,found=cooking?s.cooked:s.plans;
      const keys=Object.keys(items);
      const title=document.createElement("h4");
      title.textContent=(cooking?_L("料理圖鑑"):_L("藍圖圖鑑"))+_L("　")+Object.keys(found).length+" / "+keys.length+(keys.every(k=>found[k])?_L("　★"):"");
      b.append(title);
      for(const k of keys){
        const item=items[k],row=document.createElement("div");
        row.style.cssText="display:flex;align-items:center;gap:10px;padding:7px 5px;border-top:1px solid #345155;font-size:15px;line-height:1.5;color:"+(found[k]?"#ffe6ae":"#a4b9c9");
        if(!cooking)row.append(G.forge.icon(k,38));
        const detail=document.createElement("span");
        detail.textContent=(found[k]?"✓ ":"◇ ")+(cooking?item.name:G.forge.name(k));
        if(cooking){
          const line=document.createElement("div");
          line.textContent=Object.entries(item.need).map(([id,n])=>farmCrop(id).name+" ×"+n).join(" · ")+_L("　")+item.desc;
          line.style.cssText="font-size:13px;color:#bed3d0";detail.append(line);
        }
        row.append(detail);b.append(row);
      }
    }
  }
  function exhibit(ctx,k,x,y,scale){
    if(!meta.forge?.made?.[k])return;
    const im=G.forge.sprite(k);
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#05152696";ctx.fillRect(x-12*scale,y-2*scale,24*scale,4*scale);
    ctx.drawImage(im,x-im.width*scale/2,y-im.height*scale,im.width*scale,im.height*scale);ctx.restore();
  }
  function card(ctx){exhibit(ctx,"wolf",155,206,5);exhibit(ctx,"titan",915,206,5);}
  return {counts,book,exhibit,card};
})();
// 只保存耐久、座標、房間鍵和冷卻。敵人的碰撞紀錄只活到離開房間。
G.rig = (() => {
  G.forge.sprites.wolf=[
   "..........................b....b....",
   ".........................bcb..bcb...",
   ".......c.................bcwbbcwb...",
   "....c.ct...........c....bcttctwwb...",
   "..ct.cwt...........tc..bttccwwcwtb..",
   ".cttwwt..........ctcccccbccwwkcywb..",
   ".ctwwtb...bbbbbbbcttcbbtbwwwkkgywwbb",
   "..ctwctbbbtcccttbbbbbbgybtccwwwwwkkb",
   "...cttwttcwwctdgggggggydttwwcccwwwb.",
   "....bttccwwwtdyyyyyyydgdbttccwwbbb..",
   ".....bbbcccttdgdppppdgdbttbttwwwcb..",
   ".......btwwctbdggyyggdbttctbttwcb...",
   "......btcwcttbbddggddbbtcwwtbbcb....",
   "......btcctbbbttbggbttttcctbb.b.....",
   "......btctbd..bbbbbbbbbbtttbb.......",
   ".....bctbbbd..........btctbpb.......",
   ".....btb..bb..........bttb.pb.......",
   "....bctb..bpb........bcttb.bpb......",
   "....bwwwb.bbbb.......bwwwb.bbbb.....",
   "....bbbbb............bbbbb.........."];
  const enabled=p=>p&&p===G.ME&&!NET.role&&G.R&&!G.R.daily&&!G.R.modRun;
  const roomKey=()=>[G.R.depth,G.R.floor,G.room.x,G.room.y].join("/");
  function park(p){
    const w=p.wolf;
    w.room=roomKey();
    for(const [dx,dy] of [[52,0],[-52,0],[0,48],[0,-48],[0,0]]){
      const x=p.x+dx,y=p.y+dy;
      if(x>30&&x<VW-30&&y>32&&y<VH-30&&!hits(x,y,12,"walk")){w.x=x;w.y=y;return;}
    }
    w.x=p.x;w.y=p.y;
  }
  function near(p){
    const w=p?.wolf;
    return enabled(p)&&w&&!p.ride&&!p.inMech&&!w.cd&&w.room===roomKey()&&Math.hypot(w.x-p.x,w.y-p.y)<66;
  }
  function ride(p){
    if(!near(p)||p.down||p.frozenT>0||p.grabId||p.jumpT>0||p.rollT>0)return false;
    p.ride=true;banner(_L("霜狼 · 移動衝撞，按技能下馬"));return true;
  }
  function skill(p){
    if(!enabled(p))return false;
    if(p.inMech)return G.titan.skill(p);
    if(!p.ride)return false;
    p.ride=false;park(p);return true;
  }
  function tick(p,dt){
    if(!enabled(p))return;
    if(p.mechKey)G.titan?.tick(p,dt);
    if(p.mountKey!=="wolf")return;
    const w=p.wolf??={hp:12,cd:0};
    if(w.cd>0){
      w.cd=Math.max(0,w.cd-dt);if(w.cd)return;
      w.hp=12;park(p);banner(_L("霜狼已恢復"));
    }
    if(!p.ride){if(w.room!==roomKey())park(p);return;}
    if(Math.hypot(p.inp.mx,p.inp.my)<.2&&!(p.rollT>0))return;
    for(const e of G.enemies){
      if(e.dead||e.spawn>0||e.ramAt>G.R.t||Math.hypot(e.x-p.x,e.y-p.y)>e.r+22)continue;
      e.ramAt=G.R.t+.72;damageEnemy(e,7*p.dmgMul,false,true);burst(e.x,e.y,"#9ae8ff",5);
    }
  }
  function hurt(p,n){
    if(!enabled(p)||n<=0)return false;
    if(p.inMech)return G.titan.hurt(p,n);
    if(!p.ride)return false;
    const w=p.wolf;w.hp=Math.max(0,w.hp-n);p.inv=.65;
    burst(p.x,p.y,"#8fe3ed",6);
    if(!w.hp){p.ride=false;w.cd=24;banner(_L("霜狼負傷 · 24 秒後恢復"));}
    return true;
  }
  function draw(p){
    if(!enabled(p))return false;
    if(p.inMech){G.titan.draw(p);return true;}
    const w=p.wolf;if(!w||w.cd||(!p.ride&&w.room!==roomKey()))return false;
    const x=p.ride?p.x:w.x,y=p.ride?p.y:w.y;
    const running=p.ride&&Math.hypot(p.inp.mx,p.inp.my)>.1;
    const phase=Math.sin(G.R.t*(running?18:3)),step=running?Math.round(phase*3):0;
    const img=G.forge.sprite("wolf");
    cx.save();cx.translate(Math.round(x),Math.round(y));cx.scale((p.ride?p.face:p.x<x?-1:1)||1,1);cx.imageSmoothingEnabled=false;
    cx.fillStyle="#06101988";cx.fillRect(-25,12,53,6);
    const dy=(running?-Math.abs(step):Math.round(phase))-23;
    cx.drawImage(img,0,0,38,16,-41,dy,76,32);
    cx.drawImage(img,0,16,19,6,-41+step,dy+32,38,12);cx.drawImage(img,19,16,19,6,-3-step,dy+32,38,12);
    cx.restore();if(p.ride)cx.translate(0,-17);
    return false;
  }
  function status(p){
    if(!enabled(p))return "";
    if(p.inMech)return G.titan.status(p);
    if(p.wolf?.cd>0)return _L("霜狼")+" "+Math.ceil(p.wolf.cd)+"s";
    if(p.ride)return _L("霜狼")+" "+p.wolf.hp+"/12  ·  "+(isTouch?"":"R ")+ _L("下馬");
    return "";
  }
  return {tick,near,ride,skill,hurt,draw,status};
})();
// 搭載機甲後才建立獨立的觸控按鈕。導彈保存在當前房間，不寫進續局資料。
G.titan=(()=>{
  G.forge.sprites.titan=[
   "...........y....y...........",
   ".....gg...gyg..gyg...gg.....",
   "....gysg..ghhhhhhg..gsyg....",
   "...ggbhsgghsssssshggshbgg...",
   "..gyyghsbgppppppppgbshgyyg..",
   ".gyhhhgsbbkccwwcckbbsghhhyg.",
   ".ghyyhgssbbttttttbbssghyyhg.",
   "ghgssgyghggbbssbbgghgygssghg",
   "gygddgygysyggggggysygygddgyg",
   "gysbbssggyyhhhhyyggssbbsyg",
   ".gbbbbgghsggyyyggshggbbbbg..",
   ".gsyysgghsgywwwygshggsyysg..",
   ".gyhhygbhsgywwwygshbgyhhyg..",
   "ghsssshgbbggyyyggbbghssssshg",
   "gshyyhsg.bttggggttb.gshyyhsg",
   "gsyggysg.bbhhhhbb..gsyggysg",
   "gbbssbbg.gysggsgyg.gbbssbbg.",
   ".ggbbgg.ghssbbsshg..ggbbgg..",
   "..bbbb..gsyyg.gyysg..bbbb...",
   ".......ghyyyg.gyyyhg........",
   ".......gbbbbg.gbbbbg........",
   "......gshhhhg.ghhhhsg.......",
   ".....gyyysssg.gsssyyyg......",
   ".....bbbbbbbb.bbbbbbbb......"];
  let button;
  const volleys=new WeakMap();
  const floor=()=>G.R.depth+"/"+G.R.floor;
  const legal=p=>p?.mechKey==="titan"&&p===G.ME&&!NET.role&&G.R&&!G.R.daily&&!G.R.modRun&&G.state==="play"&&!G.mapBig&&!p.down;
  function ui(){
    const p=G.ME;
    if(!legal(p)||p.inMech||p.mechFloor===floor()){if(button)button.hidden=true;return;}
    if(!button){
      button=document.createElement("button");button.id="callTitan";
      button.style.cssText="position:fixed;z-index:8;left:50%;top:max(env(safe-area-inset-top),5px);transform:translateX(-50%);font:14px Cubic11,sans-serif;background:#351e1c;color:#ffdc97;border:2px solid #da9451;padding:8px;touch-action:manipulation";
      button.textContent=(isTouch?"":"F · ")+_L("召喚機甲");
      button.onclick=call;document.body.append(button);
    }
    button.hidden=false;
  }
  function call(){
    const p=G.ME;if(!legal(p)||p.inMech||p.mechFloor===floor()||p.frozenT>0||p.grabId||p.jumpT>0||p.rollT>0)return;
    if(p.ride)G.rig.skill(p);
    p.mechFloor=floor();p.inMech={ttl:25,hp:34,cd:0};ui();burst(p.x,p.y,"#ffae55",16);
    banner(_L("熔心機甲 · 按技能齊射導彈"));
  }
  function exit(p){
    p.inMech=null;p.inv=Math.max(p.inv,.6);burst(p.x,p.y,"#ffb55e",10);ui();
  }
  function hurt(p,n){
    p.inMech.hp-=n;p.inv=.5;burst(p.x,p.y,"#ffb56e",5);
    if(p.inMech.hp<=0)exit(p);return true;
  }
  function skill(p){
    const s=p.inMech;if(s.cd>0||p.frozenT>0||p.grabId)return true;
    const targets=G.enemies.filter(e=>!e.dead&&e.spawn<=0).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
    if(!targets.length){banner(_L("等待目標進入射程"));return true;}
    s.cd=5;
    const list=[];
    for(let i=0;i<6;i++){
      const e=targets[i%targets.length];
      list.push({x:p.x+(i%2?20:-20),y:p.y-10,vx:(i%2?1:-1)*180,vy:-260,t:-i*.075,e});
    }
    volleys.set(G.room,list);return true;
  }
  function tick(p,dt){
    if(p.inMech){
      const s=p.inMech;s.ttl-=dt;s.cd=Math.max(0,s.cd-dt);
      if(s.ttl<=0||p.mechFloor!==floor())exit(p);
    }
    ui();
    const list=volleys.get(G.room);if(!list)return;
    for(let i=list.length-1;i>=0;i--){
      const m=list[i];m.t+=dt;if(m.t<0)continue;
      if(m.e.dead)m.e=G.enemies.find(e=>!e.dead&&e.spawn<=0)??m.e;
      const x=m.e.x-m.x,y=m.e.y-m.y,d=Math.max(1,Math.hypot(x,y));
      if(m.t>.12){m.vx=x/d*525;m.vy=y/d*525;}
      if((m.t>.12&&d<m.e.r+10+dt*525)||m.t>2){
        list.splice(i,1);burst(m.x,m.y,"#ffc174",10);
        for(const e of G.enemies)if(!e.dead&&Math.hypot(e.x-m.x,e.y-m.y)<e.r+46)damageEnemy(e,7*p.dmgMul,false,true);
      }else{m.x+=dt*m.vx;m.y+=dt*m.vy;}
    }
    if(!list.length)volleys.delete(G.room);
  }
  function rockets(){
    const list=volleys.get(G.room);if(!list)return;
    for(const m of list)if(m.t>=0){
      cx.save();cx.translate(m.x,m.y);cx.rotate(Math.atan2(m.vy,m.vx));
      cx.fillStyle="#ff713e";cx.fillRect(-17,-2,16,4);cx.fillStyle="#fffac9";cx.fillRect(-11,-1,9,2);
      cx.fillStyle="#271b24";cx.fillRect(-5,-5,14,10);cx.fillStyle="#ffe3a3";cx.fillRect(-3,-3,10,6);cx.fillStyle="#ee6036";cx.fillRect(5,-2,4,4);cx.restore();
    }
  }
  function draw(p){
    const img=G.forge.sprite("titan"),phase=Math.sin(G.R.t*15);
    const walk=Math.hypot(p.mx,p.my)>.1?Math.round(phase*3):0;
    cx.save();cx.translate(Math.round(p.x),Math.round(p.y));cx.scale(p.face||1,1);
    cx.imageSmoothingEnabled=false;cx.fillStyle="#07112088";cx.fillRect(-27,12,54,6);
    cx.drawImage(img,0,0,30,18,-30,-36-Math.abs(walk),60,36);
    for(let i=0;i<2;i++)cx.drawImage(img,15*i,18,15,8,-30+30*i,Math.min(0,walk*(i?1:-1))-2,30,16);
    cx.fillStyle="#271b24";cx.fillRect(-21,-46,42,6);cx.fillStyle="#ffb854";cx.fillRect(-20,-45,Math.ceil(p.inMech.hp*40/34),4);
    cx.restore();
  }
  const status=p=>_L("熔心機甲")+" "+Math.ceil(p.inMech.ttl)+"s · "+(isTouch?"":"R ")+_L("導彈齊射")+" "+(p.inMech.cd>0?Math.ceil(p.inMech.cd)+"s":"✓");
  addEventListener("keydown",e=>{if(e.code==="KeyF"&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)call();});
  return {ui,call,skill,tick,draw,status,rockets,hurt};
})();
G.variety=(()=>{
  const stories=[
    _L("月井浮起一枚生鏽的銀幣。"),
    _L("苔庭的守夜人伸出空碗。"),
    _L("霜鏡裡的你，傷口已經癒合。"),
    _L("熔爐還留著最後一點餘火。"),
    _L("石門後，有人用指節敲了三下。"),
    _L("迷路的霜狼叼來一袋錢。"),
    _L("無名墓碑前，鈴蘭開了。"),
    _L("星圖少了一顆指路的星。"),
    _L("渡船人只載有影子的人。"),
    _L("黑市商人攤開一張舊契約。"),
    _L("裂開的護符裡傳出心跳聲。"),
    _L("老凱的背包裡藏著一封家書。")
  ];
  function plan(){
    const r=G.R;
    if(NET.role||r.modRun||r.endless||r.daily||r.sandbox)return;
    const rooms=[...G.floorMap.values()].filter(c=>c.type==="normal"&&!c.curse&&!c.trial&&!c.altar&&!c.spring&&!c.lore&&!c.waves);
    const seed=(r.seed+Math.imul(r.depth,2654435761))>>>0;
    if(rooms.length)rooms[(seed>>>8)%rooms.length].encounter=1+seed%stories.length;
  }
  function offer(){
    const c=G.room,p=G.ME,i=c.encounter-1;
    if(!stories[i]||c.eventDone||NET.role||!c.cleared||!p||p.down)return;
    const box=document.getElementById("choiceCards"),h=document.querySelector("#choice h2");
    box.replaceChildren();
    const old=h?.textContent;
    if(h)h.textContent="✧ "+stories[i];
    /** @type {[string,string,()=>boolean,()=>void][]} */
    const actions=[
      [_L("獻血換金"), "♥ −1   🪙 +18",()=>p.hp>1,()=>{p.hp--;p.coins+=18;}],
      [_L("祈願"), "🪙 −8   ♥ +2",()=>p.coins>=8&&p.hp<p.maxHp,()=>{p.coins-=8;p.hp=Math.min(p.maxHp,p.hp+2);}],
      [_L("重鑄"), "🪙 −15   🛡 MAX +1",()=>p.coins>=15,()=>{p.coins-=15;p.maxShield++;p.shield++;}],
      [_L("締約"), "♥ −1   ⚔ +5%",()=>p.hp>1,()=>{p.hp--;p.dmgMul*=1.05;}],
      [_L("休息"), "♥ +1",()=>p.hp<p.maxHp,()=>{p.hp++;}],
      [_L("離開"), "→",()=>true,()=>{}]
    ];
    for(const k of [...[[0,2],[1,3],[4,2],[2,3],[0,4],[4,1],[3,4],[0,1],[1,2],[0,3],[2,4],[4,0]][i],5]){
      const [name,detail,ok,apply]=actions[k],btn=document.createElement("button");
      btn.className="card";btn.style.cssText="min-height:84px;padding:14px;white-space:pre-line;line-height:1.6;color:#ffe6a4;background:#142838;border:2px solid #bf9762";
      btn.textContent=name+"\n"+detail;btn.disabled=!ok();if(btn.disabled)btn.style.opacity=".48";
      btn.onclick=()=>{
        if(c!==G.room||c.eventDone||!ok())return;
        c.eventDone=true;apply();if(h)h.textContent=old;
        box.replaceChildren();setState("play");
      };
      box.append(btn);
    }
    setState("choice");
  }
  const forms={frost:["frostheart",_L("永凍法杖"),"#84ffff"],pistol:["burn",_L("燼星手槍"),"#ff9251"],shotgun:["bounce",_L("流星霰彈"),"#cc98ff"]};
  function form(p){
    const f=forms[p.weapons[p.wi]];
    return f&&p.relics.includes(f[0])?f:null;
  }
  function evolve(p,b){
    const f=form(p);if(!f)return;
    b.color=f[2];b.dmg*=1.25;
    if(b.wid==="frost"){b.chill=2;b.pierce++;}
    if(b.wid==="pistol")b.blast+=36;
    if(b.wid==="shotgun")b.homing+=3;
    burst(b.x,b.y,f[2],2);
  }
  function marked(e,dmg,src){
    if(src&&G.P?.hunter&&!G.enemies.some(q=>q.hunt&&!q.dead))e.hunt=true;
    return e.hunt?dmg*1.25:dmg;
  }
  function transfer(e){
    if(!e.hunt)return;
    let near=null,best=Infinity;
    for(const q of G.enemies)if(!q.dead&&q!==e){
      const d=(q.x-e.x)**2+(q.y-e.y)**2;if(d<best){best=d;near=q;}
    }
    if(near)near.hunt=true;
  }
  const grazed=new WeakMap();
  function pass(b,p){
    if(!(p.grazer||p.recycle)||p.down||b.life<=0||b.own!=="e")return;
    const gap=Math.hypot(p.x-b.x,p.y-b.y)-p.r-b.r+3;
    if(p.recycle&&p.rollT>0&&gap<=2){
      const a=Math.atan2(-b.vy,-b.vx);
      Object.assign(b,{own:"p",pp:p,vx:420*Math.cos(a),vy:420*Math.sin(a),hit:new Set(),homing:9,
        life:1.6,dmg:Math.max(4,b.dmg*3)*p.dmgMul,pierce:0,bounce:0,blast:0,seed:null,orb:null,phase:false,color:"#75ffcf"});
      G.P=p;burst(b.x,b.y,b.color,5);return;
    }
    if(!p.grazer||p.rollT>0||gap<=0||gap>11||(b.x-p.x)*b.vx+(b.y-p.y)*b.vy<0)return;
    if(!grazed.has(b))grazed.set(b,new Set());
    if(grazed.get(b).has(p))return;
    grazed.get(b).add(p);p.charge=Math.min(3,(p.charge||0)+1);
    G.texts.push({x:p.x,y:p.y-28,t:"✦ ×"+p.charge,c:"#72ffeb",life:.55});
  }
  function draw(e){
    if(!e.hunt||e.dead)return;
    cx.save();cx.translate(Math.round(e.x),Math.round(e.y-e.r-18));
    for(let n=0;n<3;n++){cx.fillStyle=["#360e29","#ff5676","#ffe585"][n];for(let i=0;i<4-n;i++)cx.fillRect(-8+i*2+n*2,i*2+n,16-4*i-4*n,2);}
    cx.restore();
  }
  return {plan,offer,evolve,title:p=>form(p)?.[1],marked,transfer,pass,draw};
})();
// ---------------------------------------------------------------- 12-09 系統模式（主人定的規則）
// 一開始就解鎖、只能單人、一定是無盡。小怪＝終焉；每關的王 1～3 隻、血量 ×3（幽幽之王固定 1 隻）；結晶＝終焉的 4 倍。
// 每一輪打完第三關直接進幽幽之境，只有打倒幽幽之王之後的傳送門才能撤離。3 條命（復活升級再往上加）。
// 倒下或放棄＝這局結晶歸零＋帳號裡的結晶也歸零：進場時伺服器先把帳號結晶扣押（server/abyss_api.py 的 hold），撤離才還。
// 戰鬥中關掉網頁再回來＝扣 1 條命（不然存檔只在沒有怪的時候存，重開就能躲掉死亡）。
// 系統任務：每關一個（第四關沒有），完成當場發獎。數值在 data.js 的 difficulty.sys 和 sysMode。
const SYS = { busy: false, pre: null, fight: null, /** @type {HTMLElement | null} */ ask: null };
const SYS_FIGHT = "abyss_sys_fight";
// 還沒正式上線：只有測試網址 /rogue_sys/ 和本機看得到這個模式。主人說「上線」時把這裡改成 return true
function sysOn() { return true; }   // 12-09 主人說「直接上正式服」→ 全面開放（之前只認路徑含 rogue_sys 或本機）
function sysPicked() { return sysOn() && !NET.role && !!DATA.difficulty[meta.diff]?.sys; }
function sysLives(p) { return (Number(p?.revive) || 0) + 1; }
function sysBossN() { const R = G.R; return R?.sys && R.floor < 4 ? 1 + GEN.rng(R.seed + R.depth * 7919 + 31).int(DF().bossMax ?? 3) : 1; }
function sysGem() { return Math.round(DATA.sysMode.gem * G.R.mult * (1 + 0.25 * (G.R.loop ?? 0))); }
// 開局關卡：選了系統模式 → 先講清楚代價；有伺服器的版本要等伺服器把帳號結晶扣押好（回傳這一局的編號）才真的開始
function sysGate(go) {
  if (!sysPicked()) { go(); return; }
  if (SYS.busy || SYS.ask?.isConnected) return;
  const V = DATA.difficulty.sys, have = Math.floor(meta.crystals || 0);
  sysAsk(_L`【系統模式】\n・每關的守護者 1～${V.bossMax} 隻，血量是終焉的 ${V.bossHp} 倍；結晶是終焉的 4 倍\n・你有 ${V.lives} 條命，只有打倒幽幽之王之後才能撤離\n・倒下或放棄：這一局的結晶歸零，帳號裡現在的 ${have} 顆結晶也全部歸零\n・進場時帳號的結晶會先被扣押，成功撤離才還給你\n・戰鬥中關掉遊戲再回來會扣 1 條命\n\n確定要進去嗎？`, () => sysGate2(go));
}
// 12-12 主人：進場說明要滑到最下面「確定」才能按。以前用瀏覽器內建的 confirm，手機上只露出前幾行、不用看完就能按確定，
// 而且內建視窗沒辦法管捲動 → 改成遊戲自己的視窗（樣式寫在這裡，測試頁不用另外帶 CSS）。
// 說明框的高度故意比內容矮（最多內容的 62%、畫面高的 42%），所以不管螢幕多大都一定要往下捲；捲到底之後就算再捲回去也維持可以按。
// 視窗開著的時候鍵盤不會傳到大廳（不然可以在後面走去換難度）；Esc＝取消，方向鍵／空白鍵／PageDown 可以捲。
function sysAsk(txt, yes) {
  const mk = (tag, css, t) => { const e = document.createElement(tag); e.style.cssText = css; if (t != null) e.textContent = t; return e; };
  const BTN = "flex:1;padding:10px 8px;font:16px Cubic11,sans-serif;border:2px solid #5af0ff;cursor:pointer;touch-action:manipulation;";
  const ov = mk("div", "position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(4,3,10,.74);touch-action:none"); ov.id = "sysAsk";
  const card = mk("div", "box-sizing:border-box;width:min(440px,92vw);max-height:96vh;display:flex;flex-direction:column;gap:8px;padding:12px;background:#0d1418;border:3px solid #5af0ff;box-shadow:0 0 0 3px #000,4px 6px 0 rgba(0,0,0,.6);color:#e8f4f4;font:15px Cubic11,sans-serif");
  const box = mk("div", "overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;white-space:pre-wrap;text-align:left;line-height:1.7;padding:8px 10px;background:#070b0e;border:2px solid #2c5a62", txt); box.className = "saTxt";
  const hint = mk("div", "text-align:center;font-size:13px;color:#ffd25a", _L("↓ 往下滑到最下面，才能按確定")); hint.className = "saHint";
  const row = mk("div", "display:flex;gap:10px");
  const no = /** @type {HTMLButtonElement} */ (mk("button", BTN + "background:#1a2328;color:#cfe;border-color:#4a6a70", _L("取消"))); no.className = "saNo";
  const ok = /** @type {HTMLButtonElement} */ (mk("button", BTN + "background:#1a2328;color:#fff;opacity:.4;cursor:default", _L("確定進入"))); ok.className = "saYes"; ok.disabled = true;
  row.append(no, ok); card.append(box, hint, row); ov.append(card); document.body.append(ov); SYS.ask = ov;
  box.style.maxHeight = Math.max(72, Math.min(Math.round(box.scrollHeight * 0.62), Math.round(innerHeight * 0.42))) + "px";
  box.scrollTop = 0;
  const unlock = () => { if (!ok.disabled) return; ok.disabled = false; ok.style.opacity = "1"; ok.style.cursor = "pointer"; ok.style.background = "#0f6a78"; hint.style.visibility = "hidden"; };
  const check = () => { if (box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 6) unlock(); };
  const key = (e) => {
    e.stopImmediatePropagation();
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    const d = e.key === "ArrowDown" || e.key === "s" ? 48 : e.key === "ArrowUp" || e.key === "w" ? -48 : e.key === "PageDown" || e.key === " " ? box.clientHeight * 0.8 : e.key === "PageUp" ? -box.clientHeight * 0.8 : 0;
    if (d) { e.preventDefault(); box.scrollTop += d; check(); }
  };
  const close = () => { removeEventListener("keydown", key, true); ov.remove(); if (SYS.ask === ov) SYS.ask = null; };
  box.addEventListener("scroll", check, { passive: true });
  addEventListener("keydown", key, true);
  for (const ev of ["touchstart", "touchmove", "touchend", "mousedown", "pointerdown"]) ov.addEventListener(ev, (e) => e.stopPropagation());   // 手指按在視窗上不會叫出大廳的搖桿
  no.onclick = close;
  ok.onclick = () => { if (ok.disabled) return; close(); yes(); };
}
async function sysGate2(go) {
  if (!sysPicked()) { go(); return; }   // 視窗開著的這段時間難度被換掉了（照理說換不了，保險）
  if (SYS.busy) return;
  if (ACC.on) {
    if (!ACC.ok) { alert(_L("系統模式要連上進度伺服器才能玩，現在連不到，等一下再試。")); return; }
    SYS.busy = true;
    try {
      const j = await api("start", { endless: true, diff: "sys", mana: false, daily: false, merch: merchBag().length > 0, dish: !!farmDishWill() });
      if (!j.sys) { alert(_L("伺服器現在還不能開系統模式，等一下再試。")); return; }
      SYS.pre = { sid: j.run, hold: j.hold || 0 };
    } catch (e) { alert(_L("現在不能開始系統模式：") + e.message); return; } finally { SYS.busy = false; }
  }
  go();
}
// startRun 裡：這一局可不可以真的用系統模式（有伺服器的版本一定要先過 sysGate 拿到編號）
function sysCanStart(daily, modRun) { return sysPicked() && !daily && !modRun && (!ACC.on || !!SYS.pre); }
function sysSetup() {
  const R = G.R, p = G.ME; R.sys = 1; R.sysLoops = 0; R.sysM = null; R.hold = 0;
  p.revive = (Number(p.revive) || 0) + (DF().lives ?? 3) - 1;
  if (SYS.pre) { R.sid = SYS.pre.sid; R.hold = SYS.pre.hold; SYS.pre = null; }
  else if (!ACC.on) { R.hold = Math.floor(meta.crystals || 0); meta.sysHold = R.hold; meta.crystals = 0; saveNow(); }   // 本機版：自己記扣押了多少
  SYS.fight = null; try { localStorage.removeItem(SYS_FIGHT); } catch { }
  setTimeout(() => { if (G.R === R && G.state === "play") banner(_L`【系統】已啟動：你有 ${sysLives(p)} 條命，打倒幽幽之王才能撤離${R.hold ? _L`（扣押 ${R.hold} 結晶）` : ""}`); }, 2600);
}
// ---- 系統任務
function sysMissionNew() {
  const R = G.R; if (!R?.sys) return; if (R.floor === 4) { R.sysM = null; return; }
  const r = GEN.rng(R.seed + R.depth * 5231 + 17), f = R.floor, S = DATA.sysMode;
  const id = r.pick(["kills", "elites", "rooms", "bossFast", "bossHits"]), rw = r.pick(["life", "chest", "gem", "heal"]);
  const n = id === "kills" ? S.kills[f - 1] : id === "elites" ? S.elites[f - 1] : id === "bossFast" ? S.bossFast * sysBossN() : id === "bossHits" ? S.bossHits : 0;
  const m = { id, rw, n, k0: R.kills, e0: R.st?.elites || 0, hits: 0, t0: -1, st: 0, seen: 0 };   // st：0 進行中、1 完成、2 失敗
  R.sysM = m;
  setTimeout(() => { if (G.R === R && R.sysM === m && G.state === "play") banner(_L`【系統】任務：${sysMissionTxt(m)}　獎勵：${sysRewardTxt(m)}`); }, 5600);
}
function sysMissionTxt(m) {
  return m.id === "kills" ? _L`這層打倒 ${m.n} 隻怪` : m.id === "elites" ? _L`這層打倒 ${m.n} 隻菁英怪` : m.id === "rooms" ? _L("清空這層所有戰鬥房")
    : m.id === "bossFast" ? _L`${m.n} 秒內打倒這層的守護者` : _L`打守護者時被打中不超過 ${m.n} 次`;
}
function sysRewardTxt(m) { return m.rw === "life" ? _L("＋1 條命") : m.rw === "chest" ? _L("一個寶箱") : m.rw === "gem" ? `💎 ${sysGem()}` : _L("生命和護盾補滿"); }
function sysRooms() { const L = [...(G.floorMap?.values() ?? [])].filter((c) => c.type === "normal"); return [L.filter((c) => c.cleared).length, L.length]; }
function sysProgTxt(m) {
  const R = G.R;
  if (m.id === "kills") return `${Math.min(m.n, R.kills - m.k0)}/${m.n}`;
  if (m.id === "elites") return `${Math.min(m.n, (R.st?.elites || 0) - m.e0)}/${m.n}`;
  if (m.id === "rooms") { const [a, b] = sysRooms(); return `${a}/${b}`; }
  if (m.id === "bossFast") return m.t0 < 0 ? "" : _L`剩 ${Math.max(0, Math.ceil(m.n - (R.t - m.t0)))} 秒`;
  return `${m.hits}/${m.n}`;
}
function sysMissionDone(m) {
  const R = G.R, p = G.ME; m.st = 1;
  if (m.rw === "life" && sysLives(p) >= (DF().lifeCap ?? 5)) m.rw = "gem";   // 命已經滿了就改給結晶
  const txt = sysRewardTxt(m);
  if (m.rw === "life") p.revive = (Number(p.revive) || 0) + 1;
  else if (m.rw === "chest") G.pickups.push({ kind: "chest", x: p.x, y: p.y, r: 22 });
  else if (m.rw === "gem") R.crystals += sysGem();
  else { p.hp = p.maxHp; p.shield = p.maxShield; }
  banner(_L`【系統】任務完成！獎勵：${txt}`); SFX.pick(); burst(p.x, p.y, "#5af0ff", 30);
  G.texts.push({ x: p.x, y: p.y - 44, t: _L("任務完成"), c: "#5af0ff", life: 1.6 });
}
function sysMissionFail(m) { m.st = 2; G.texts.push({ x: G.ME.x, y: G.ME.y - 44, t: _L("【系統】任務失敗"), c: "#ff9a9a", life: 1.6 }); }
// 被怪打中（06c hurtPlayer 呼叫）：打守護者時的受擊次數
function sysHit(src) { const m = G.R?.sysM; if (!m || m.st || src !== "mob" || G.room?.type !== "boss" || !G.enemies.some((e) => e.boss && !e.dead)) return; m.hits++; }
// 每一格（13_update 開頭呼叫）：回傳 true＝這一格換了樓層，後面不用算了
function sysTick() {
  const R = G.R; if (!R?.sys) return false;
  if (R.sysNext) { const k = R.sysNext; R.sysNext = null; if (k === "ghost") { enterGhost(); banner(_L("【系統】打倒幽幽之王才能撤離")); } else enterFloor(R.depth + 1); return true; }
  const fight = !G.room.cleared && G.enemies.some((e) => !e.dead);
  if (fight !== SYS.fight) { SYS.fight = fight; try { if (fight) localStorage.setItem(SYS_FIGHT, String(R.seed)); else localStorage.removeItem(SYS_FIGHT); } catch { } }
  const m = R.sysM; if (!m || m.st) return false;
  const bossRoom = G.room.type === "boss", bossAlive = bossRoom && G.enemies.some((e) => e.boss && !e.dead);
  if (m.id === "kills") { if (R.kills - m.k0 >= m.n) sysMissionDone(m); }
  else if (m.id === "elites") { if ((R.st?.elites || 0) - m.e0 >= m.n) sysMissionDone(m); }
  else if (m.id === "rooms") { const [a, b] = sysRooms(); if (b > 0 && a >= b) sysMissionDone(m); }
  else if (m.id === "bossFast") { if (bossAlive && m.t0 < 0) m.t0 = R.t; if (m.t0 >= 0) { if (bossRoom && G.room.cleared) sysMissionDone(m); else if (R.t - m.t0 > m.n) sysMissionFail(m); } }
  else { if (bossAlive) m.seen = 1; if (m.hits > m.n) sysMissionFail(m); else if (m.seen && bossRoom && G.room.cleared) sysMissionDone(m); }
  return false;
}
// 幽幽之王倒下（07_enemies bossDown 呼叫）：這一輪完成，補 1 條命（不超過上限）
function sysGhostDown() {
  const R = G.R, p = G.ME; R.sysLoops = (R.sysLoops || 0) + 1;
  const add = sysLives(p) < (DF().lifeCap ?? 5) ? DATA.sysMode.ghostLife : 0; if (add) p.revive = (Number(p.revive) || 0) + add;
  setTimeout(() => { if (G.R === R && G.state === "play") banner(_L`【系統】第 ${R.sysLoops} 輪完成${add ? _L`，補 ${add} 條命` : ""}：走進傳送門可以撤離，或繼續下一輪`); }, 2800);
}
// 傳送門（11_panels floorDone 呼叫）：前三關直接往下，第三關後強制進幽幽之境，只有幽幽之境可以撤離
function sysFloorDone() {
  const R = G.R;
  if (R.floor < 4) { R.sysNext = R.floor === 3 ? "ghost" : "floor"; return; }   // 4＝幽幽之境、5＝失序世界：都可以撤離
  const box = $("extractBody"); box.innerHTML = ""; const bank = Math.floor(R.crystals), hold = Math.floor(R.hold || 0);
  $("extractInfo").textContent = _L`【系統】第 ${R.sysLoops} 輪完成。撤離：帶走這一局的 ${bank} 結晶${hold ? _L`，扣押的 ${hold} 結晶也還給你` : ""}。繼續：回到第一關開始下一輪，怪物更強；倒下就全部歸零。`;
  const go = document.createElement("button"); go.className = "card safe"; go.innerHTML = _L`<div class="ic">⇧</div><b>撤離</b><span>帶走 ${bank} 結晶${hold ? _L`，拿回扣押的 ${hold} 結晶` : ""}，結束這一局</span>`; go.onclick = () => endRun(false, true); box.appendChild(go);
  const c = document.createElement("button"); c.className = "card risk"; c.innerHTML = _L`<div class="ic">∞</div><b>繼續下一輪</b><span>前往第 ${R.depth + 1} 層（第 ${R.loop + 2} 輪）：天賦和結晶都保留，怪物更強</span><span style="color:#ff9a9a">倒下：${bank + hold} 結晶全部歸零</span>`; c.onclick = () => { setState("play"); enterFloor(R.depth + 1); }; box.appendChild(c);
  if (riftAvail()) { const g = document.createElement("button"); g.className = "card risk"; g.style.borderColor = "#dfe6ff"; g.innerHTML = _L`<div class="ic">⟁</div><b>進入失序世界</b><span>幽幽之王倒下的地方裂開了一道縫：空間、時間、法則都不正常，最深處是「不存在之物」。打完一樣可以撤離或繼續下一輪</span><span style="color:#ff9a9a">倒下：${bank + hold} 結晶全部歸零</span>`; g.onclick = () => { setState("play"); enterRift(); }; box.appendChild(g); }   // 12-15 主人：系統模式也能進失序世界
  setState("extract");
}
function sysPortalTxt() { const f = G.R.floor; return f >= 4 ? _L("傳送門：撤離，或繼續下一輪") : f === 3 ? _L("傳送門：前往幽幽之境（打倒幽幽之王才能撤離）") : _L("傳送門：前往下一層（系統模式不能在這裡撤離）"); }
// 繼續上一局（04_run resumeRun 呼叫）：上次是在戰鬥中離開的 → 扣 1 條命；沒有命了＝倒下
function sysResume(p) {
  let f = null; try { f = localStorage.getItem(SYS_FIGHT); localStorage.removeItem(SYS_FIGHT); } catch { }
  SYS.fight = false; G.R.sysNext = null;
  if (f !== String(G.R.seed)) return;
  if ((Number(p.revive) || 0) > 0) { p.revive = Number(p.revive) - 1; G.R.sysWarn = 1; } else G.R.sysDead = 1;
}
function sysResumeAfter() {
  const R = G.R; if (!R?.sys) return;
  if (R.sysDead) { endRun(false, false); return; }
  if (R.sysWarn) { delete R.sysWarn; saveRun(); setTimeout(() => { if (G.R === R && G.state === "play") banner(_L`【系統】上次在戰鬥中離開：扣 1 條命（還剩 ${sysLives(G.ME)} 條）`); }, 2800); }
}
// 結算（11_panels endRun 呼叫）：本機版自己處理扣押的結晶；有伺服器的版本由伺服器算
function sysEnd(extracted) {
  try { localStorage.removeItem(SYS_FIGHT); } catch { } SYS.fight = null;
  if (ACC.on) return;
  if (extracted) { meta.crystals = Math.min(DATA.crystalCap.hold, (meta.crystals || 0) + (meta.sysHold || 0)); meta.bestSys = Math.max(meta.bestSys ?? 0, G.R.sysLoops || 0); }
  meta.sysHold = 0;
}
// 開新的一局會蓋掉存檔：上一局如果是系統模式＝放棄（扣押的結晶拿不回來），告訴伺服器那一局結束了
function sysAbandon(s) {
  if (!s?.R?.sys) return;
  try { localStorage.removeItem(SYS_FIGHT); } catch { }
  if (!ACC.on) { meta.sysHold = 0; saveNow(); return; }
  if (ACC.ok && s.R.sid) api("end", { run: s.R.sid, got: 0, depth: s.R.depth || 1, floor: Math.min(4, s.R.floor || 1), win: false, endless: true, sys: 1 }).catch(() => { });
}
// HUD 下方一行：幾條命＋這關的系統任務
function sysHudTxt() {
  const R = G.R; if (!R?.sys || !G.ME) return null;
  const m = R.sysM, lives = _L`命 ×${sysLives(G.ME)}`;
  if (!m) return { t: lives, c: "#5af0ff" };
  if (m.st === 1) return { t: _L`${lives}　【系統任務】完成`, c: "#8affc8" };
  if (m.st === 2) return { t: _L`${lives}　【系統任務】失敗`, c: "#ff9a9a" };
  const pg = sysProgTxt(m);
  return { t: _L`${lives}　【系統任務】${sysMissionTxt(m)}${pg ? _L`（${pg}）` : ""}　獎勵：${sysRewardTxt(m)}`, c: "#5af0ff" };
}
// ---------------------------------------------------------------- 12-15 失序世界（異常時空系列原型，主人企劃）
// 幽幽之王打完後的隱藏關（G.R.floor === 5）。每間房 room.anom 是一組「法則」：
//   wrap＝上下邊界相連（06a solidAt／pushInside／move 會看 room.wrapY）、fold＝成對的空間裂縫、time＝局部時間流速、echo＝玩家時間殘影。
// 沒有 anom 的房間完全不經過這裡（原本三大關＋幽幽之境不受影響）。目前只開單人。12-15 主人說上線 → riftOn() 全面開放（要緊急關掉：改回 return false 再發佈）。
// 數值在 DATA.rift。房主／單機才跑模擬（連線還沒開放，見 riftAvail）。
function riftOn() { return true; }
function riftTestSite() { try { return /\/rogue_rift\//.test(location.pathname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === "file:"; } catch { return false; } }
// 測試網址加 ?riftgo：每一局開局直接進失序世界（標成 sandbox，不結算、不給結晶）
function riftGoTest() { try { return riftTestSite() && new URLSearchParams(location.search).has("riftgo") && !G.R?.daily && !G.R?.modRun && !NET.role; } catch { return false; } }
function riftAvail() { const R = G.R; return !!R && riftOn() && R.floor === 4 && !R.modRun && NET.role !== "guest" && R.riftAt !== R.depth; }   // 12-15 主人：所有模式都要能到（系統、每日也開；系統模式的選單在 04s sysFloorDone）
const AN = { frags: null, tear: 0, glitchT: 6, glitch: 0, mus: 1, warp: 0 };
function anomOn(k) { return !!G.room?.anom?.includes(k); }
// ---- 進入失序世界：12-15 主人「要像其他大關一樣隨機生成，不要一直線」→ 用 GEN.floor 長出分岔的地圖（起點、寶箱、商店、王房都在死路）
// 王房唯一的鄰房＝「法則崩潰」（一定要經過）；其他戰鬥房依離起點遠近，近的先發單一法則（6 種洗牌），多出來的遠房間發兩種法則的組合
function enterRift() {
  const R = G.R, D = DATA.rift; R.floor = 5; R.riftAt = R.depth;
  const map = GEN.floor(R.seed + 5555, R.depth, DATA.floors[5].rooms), rr = GEN.rng(R.seed * 7 + R.depth * 131 + 5);
  const byId = Object.fromEntries(D.rooms.map((d) => [d.id, d])), all = [...map.values()], boss = all.find((c) => c.type === "boss");
  const core = all.find((c) => c.type === "normal" && Math.abs(c.x - boss.x) + Math.abs(c.y - boss.y) === 1);
  const fights = all.filter((c) => c.type === "normal" && c !== core).sort((a, b) => a.dist - b.dist);
  const themes = rr.shuffle(["wrap", "fold", "time", "echo", "stasis", "grav"]);
  fights.forEach((c, i) => {
    if (i < themes.length) c.rift = byId[themes[i]];
    else { const combo = D.cycle[rr.int(D.cycle.length)]; c.rift = { id: "mix", rules: [...combo], title: combo.map(ruleName).join(_L("＋")), tip: _L("兩種法則同時壞掉了") }; }
  });
  for (const c of all) {
    if (c.type === "start") c.rift = byId.gate; else if (c === boss) c.rift = byId.boss; else if (c === core) c.rift = byId.core;
    if (c.rift && (c.rift.rules.includes("wrap") || c === core || c === boss)) c.layout = 0;   // 迴廊、崩潰、王房用空曠的房型
    Object.assign(c, { visited: false, cleared: c.type !== "normal" && c.type !== "boss", items: [], crateHp: {}, waves: c.rift?.waves || 0 });
    c.grid = GEN.roomGrid(c.layout, c.doors, null, c.seed, c.type);
  }
  G.floorMap = map; stAdd("riftEnters");
  AN.frags = null;
  goRoom(all.find((c) => c.type === "start"), null);
  floorTitle(5, _L("⟁ 現實在這裡裂開了"), DATA.floors[5].name);
}
// roomArrive 一開始呼叫：套上這間的法則
function anomArrive(c) {
  if (!c.rift) return;
  if (!c.anom) c.anom = [...c.rift.rules];
  anomApply(c);
  AN.tear = 0.55; G.riftEcho = new Map();
  if (!c.riftTold) { c.riftTold = true; setTimeout(() => { if (G.room === c) banner(_L`⟁ ${c.rift.title}：${c.rift.tip}`); }, 650); }
}
// 依 room.anom 建好／拆掉各法則需要的東西
function anomApply(c) {
  const on = (k) => c.anom.includes(k);
  setWrap(c, on("wrap"));
  if (on("fold") && !c.folds) c.folds = makeFolds(); else if (!on("fold")) c.folds = null;
  if (on("time") && !c.zones) c.zones = makeZones(); else if (!on("time")) c.zones = null;
  if (on("stasis") && !c.stasis) c.stasis = makeStasis(); else if (!on("stasis")) { c.stasis = null; for (const b of G.bullets) b.stz = null; }
  if (on("grav") && !c.wells) c.wells = makeWells(); else if (!on("grav")) c.wells = null;
  if (!on("echo")) G.riftEcho = new Map();
}
function setWrap(c, on) {
  if (!!c.wrapY === on) return;
  c.wrapY = on;
  if (on) c.wrapSave = [[...c.grid[0]], [...c.grid[RH - 1]]];   // 記住原本上下牆（有南北門的房間，關掉時門要留著）
  for (const [k, y] of [[0, 0], [1, RH - 1]]) for (let x = 1; x < RW - 1; x++) c.grid[y][x] = on ? 0 : (c.wrapSave?.[k]?.[x] ?? 1);
  if (!on && c === G.room) {   // 關掉迴廊：卡在上下外圈的東西推回房間裡
    for (const p of G.PL) unstick(p, "player");
    for (const e of G.enemies) { if (e.y < T + e.r) e.y = T + e.r + 1; else if (e.y > VH - T - e.r) e.y = VH - T - e.r - 1; }
    for (const b of G.bullets) if (b.y < T || b.y > VH - T) b.life = 0;
  }
}
function freeSpot(r, minDoor = 90) {
  for (let k = 0; k < 60; k++) {
    const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4));
    if (hits(x, y, r, "walk")) continue;
    if (Math.hypot(x - 0, y - VH / 2) < minDoor || Math.hypot(x - VW, y - VH / 2) < minDoor || Math.hypot(x - VW / 2, y) < minDoor || Math.hypot(x - VW / 2, y - VH) < minDoor) continue;
    return { x, y };
  }
  return { x: VW / 2, y: VH / 2 };
}
function makeFolds() {
  const F = DATA.rift.fold, out = [];
  for (let i = 0; i < F.pairs; i++) out.push({ a: freeSpot(24), b: freeSpot(24), rot: [1, 2, 3][i % 3], hue: i, t: 0 });
  return out;
}
function makeZones() {
  const Z = DATA.rift.time, out = [];
  for (let i = 0; i < Z.n; i++) {   // 平均分在房間左中右，上下錯開，不要疊在一起
    const a = Math.random() * Math.PI * 2, x = VW * (i + 1) / (Z.n + 1) + (Math.random() - 0.5) * 60, y = VH * (i % 2 ? 0.66 : 0.36) + (Math.random() - 0.5) * 50;
    out.push({ x, y, r: Z.r[0] + Math.random() * (Z.r[1] - Z.r[0]), fast: i % 2 === 1, vx: Math.cos(a) * Z.drift, vy: Math.sin(a) * Z.drift });
  }
  return out;
}
// ---- 給 13_update 用：這個東西現在的時間倍率（玩家吃比較溫和的）
// 12-15 第二批 凝滯場：圈子凝住的時候，裡面的怪物停住、子彈被「抓住」停在半空（每圈最多 cap 發，b.stz＝被哪個圈抓住），玩家只是變慢
function makeStasis() {
  const S = DATA.rift.stasis, out = [];
  for (let i = 0; i < S.n; i++) {
    const r = S.r[0] + Math.random() * (S.r[1] - S.r[0]), x = VW * (i + 1) / (S.n + 1) + (Math.random() - 0.5) * 80, y = VH / 2 + (i % 2 ? 60 : -60) + (Math.random() - 0.5) * 30;
    out.push({ x, y, r, hold: true, t: S.hold * (0.45 + 0.55 * i), n: 0 });   // 兩個圈錯開放開的時間
  }
  return out;
}
// 重力奇點：s＝1 吸、-1 推；每 moveEvery 秒全部反轉
function makeWells() {
  const W = DATA.rift.grav, out = [];
  for (let i = 0; i < W.wells; i++) { let p = { x: VW * (i + 1) / (W.wells + 1), y: VH / 2 + (i % 2 ? 50 : -50) }; if (hits(p.x, p.y, 14, "walk")) p = freeSpot(14, 120); out.push({ x: p.x, y: p.y, s: i % 2 ? -1 : 1, t: 0 }); }
  return out;
}
// 無限迴廊裡的距離：上下隔著邊界也算近
function wdist(a, b) { const dx = a.x - b.x; let dy = Math.abs(a.y - b.y); if (G.room?.wrapY && dy > VH / 2) dy = VH - dy; return Math.hypot(dx, dy); }
function anomK(o, isPlayer = false) {
  const c = G.room; if (!c) return 1;
  if (c.stasis) {
    if (o.stz) return o.stz.hold ? 0 : 1;
    if (o.own === undefined) for (const f of c.stasis) if (f.hold && Math.hypot(o.x - f.x, o.y - f.y) < f.r) return isPlayer ? DATA.rift.stasis.pK : 0;
  }
  const zs = c.zones; if (!zs) return 1;
  const Z = DATA.rift.time;
  for (const z of zs) if (Math.hypot(o.x - z.x, o.y - z.y) < z.r) return z.fast ? (isPlayer ? Z.pFast : Z.fast) : (isPlayer ? Z.pSlow : Z.slow);
  return 1;
}
// ---- 給 06a move 用：移動完之後的座標換算（迴廊、裂縫）
function anomPost(o) {
  const c = G.room; if (!c) return;
  if (c.wrapY) { if (o.y < 0) o.y += VH; else if (o.y >= VH) o.y -= VH; }
  if (c.folds) foldCheck(o, false);
}
// 子彈：迴廊＋裂縫（裂縫會轉彎）
function anomBullet(b) {
  const c = G.room;
  if (c.wrapY) { if (b.y < 0) b.y += VH; else if (b.y >= VH) b.y -= VH; }
  if (c.folds) foldCheck(b, true);
}
function foldCheck(o, isBullet) {
  const F = DATA.rift.fold, now = G.R.t;
  if ((o.foldT ?? -1) > now) return;
  if (isBullet && (o.foldN ?? 0) >= F.maxPass) return;
  for (const f of G.room.folds) for (const [from, to, sgn] of [[f.a, f.b, 1], [f.b, f.a, -1]]) {
    if (Math.hypot(o.x - from.x, o.y - from.y) > F.r) continue;
    let ox = o.x - from.x, oy = o.y - from.y;
    if (isBullet) {   // 子彈：轉 rot×90 度飛出去
      const k = (f.rot * sgn + 4) % 4; for (let i = 0; i < k; i++) { [o.vx, o.vy] = [-o.vy, o.vx]; [ox, oy] = [-oy, ox]; }
      const sp = Math.hypot(o.vx, o.vy) || 1; o.x = to.x + o.vx / sp * (F.r + 4); o.y = to.y + o.vy / sp * (F.r + 4);
      o.foldN = (o.foldN ?? 0) + 1;
    } else {
      const mx = o.mx ?? 0, my = o.my ?? 0, m = Math.hypot(mx, my);
      const ux = m > 0.1 ? mx / m : (Math.hypot(ox, oy) > 0.1 ? ox / Math.hypot(ox, oy) : 1), uy = m > 0.1 ? my / m : (Math.hypot(ox, oy) > 0.1 ? oy / Math.hypot(ox, oy) : 0);
      o.x = to.x + ux * (F.r + (o.r ?? 12) + 2); o.y = to.y + uy * (F.r + (o.r ?? 12) + 2);
      if (hits(o.x, o.y, o.r ?? 12, "walk")) { o.x = to.x; o.y = to.y; }
      burst(from.x, from.y, "#dfe6ff", 6); burst(o.x, o.y, "#b48aff", 8);
      if (o === G.ME) { SFX.pick?.(); AN.warp = 0.35; }
    }
    o.foldT = now + F.cd; f.t = 0.4;
    return;
  }
}
// ---- 給 13_update 的 updateWorld：敵人追人時，迴廊裡要走「繞邊界比較近」的那一邊 → 先把敵人搬到玩家附近的那個鏡像位置，算完再換回來
function anomShift(e, p) {
  if (!G.room?.wrapY || !p) return false;
  const dy = p.y - e.y;
  if (dy > VH / 2) { e.y += VH; return true; }
  if (dy < -VH / 2) { e.y -= VH; return true; }
  return false;
}
function anomUnshift(e) { if (e.y < 0) e.y += VH; else if (e.y >= VH) e.y -= VH; }
// ---- 每格更新（13_update update() 裡、updateWorld 之前呼叫）
function anomTick(dt) {
  const R = G.R;
  // 音樂：失序世界裡配樂偶爾變慢、失真；離開就恢復
  { const a = MUS.el?.b4; if (a) { const want = R?.floor === 5 ? (AN.warp > 0 ? 0.72 : 0.93 + 0.04 * Math.sin((R.t || 0) * 0.7)) : 1; if (Math.abs((a.playbackRate || 1) - want) > 0.01) { try { a.preservesPitch = false; a.playbackRate = want; } catch { } } } }
  AN.warp = Math.max(0, AN.warp - dt); AN.tear = Math.max(0, AN.tear - dt);
  const c = G.room; if (!R || R.floor !== 5 || !c?.rift) return;
  AN.glitchT -= dt; if (AN.glitchT <= 0) { AN.glitchT = 7 + Math.random() * 7; AN.glitch = 0.14; } AN.glitch = Math.max(0, AN.glitch - dt);
  // 時間區慢慢飄
  if (c.zones) for (const z of c.zones) { z.x += z.vx * dt; z.y += z.vy * dt; if (z.x < T * 2 || z.x > VW - T * 2) z.vx *= -1; if (z.y < T * 2 || z.y > VH - T * 2) z.vy *= -1; }
  // 裂縫：每隔一段時間換位置
  if (c.folds) { for (const f of c.folds) f.t = Math.max(0, f.t - dt); c.foldMv = (c.foldMv ?? 0) + dt; if (c.foldMv >= DATA.rift.fold.moveEvery && !c.cleared) { c.foldMv = 0; const f = c.folds[Math.floor(Math.random() * c.folds.length)]; burst(f.a.x, f.a.y, "#dfe6ff", 10); f.a = freeSpot(24); burst(f.a.x, f.a.y, "#b48aff", 12); G.texts.push({ x: f.a.x, y: f.a.y - 30, t: _L("裂縫移動了"), c: "#dfe6ff", life: 1 }); } }
  // 殘影：記錄每個玩家的動作，delay 秒後重演
  if (anomOn("echo")) echoTick(dt);
  // 凝滯場：凝住 hold 秒 → 放開 free 秒，輪流；凝住時把圈裡的子彈抓住（每圈最多 cap 發）
  if (c.stasis) { const S = DATA.rift.stasis;
    for (const f of c.stasis) {
      f.t -= dt;
      if (f.t <= 0) { f.hold = !f.hold; f.t = f.hold ? S.hold : S.free; if (!f.hold) { burst(f.x, f.y, "#ffffff", 16); for (const b of G.bullets) if (b.stz === f) b.stz = null; if (f.n > 4) { G.texts.push({ x: f.x, y: f.y - f.r - 8, t: _L`⏸→▶ ${f.n} 發子彈一起放出去`, c: "#ffffff", life: 1 }); } } }
      if (f.hold) { let n = 0; for (const b of G.bullets) if (b.stz === f) n++; for (const b of G.bullets) if (!b.stz && n < S.cap && Math.hypot(b.x - f.x, b.y - f.y) < f.r) { b.stz = f; n++; } f.n = n; }
    } }
  // 重力奇點：吸／推子彈（只轉彎、速度不變）、怪物和玩家（玩家很輕、翻滾中不受影響）
  if (c.wells) { const W = DATA.rift.grav;
    c.wellMv = (c.wellMv ?? 0) + dt;
    if (c.wellMv >= W.moveEvery && !c.cleared) { c.wellMv = 0; for (const w of c.wells) { w.s *= -1; w.t = 0.5; burst(w.x, w.y, w.s > 0 ? "#b48aff" : "#ffffff", 14); } G.texts.push({ x: VW / 2, y: 70, t: _L("⟲ 奇點反轉了"), c: "#dfe6ff", life: 1.2 }); }
    for (const w of c.wells) {
      w.t = Math.max(0, w.t - dt);
      for (const b of G.bullets) { if (b.stz) continue; const dx = w.x - b.x, dy = w.y - b.y, d = Math.hypot(dx, dy); if (d > W.range || d < 6) continue;
        const sp = Math.hypot(b.vx, b.vy) || 1, k = (1 - d / W.range) * W.bullet * w.s * dt / d; b.vx += dx * k; b.vy += dy * k; const ns = Math.hypot(b.vx, b.vy) || 1; b.vx *= sp / ns; b.vy *= sp / ns; }
      const pull = (o, pow, mode) => { const dx = w.x - o.x, dy = w.y - o.y, d = Math.hypot(dx, dy); if (d > W.range || d < 10) return; const k = (1 - d / W.range) * pow * w.s * dt / d; move(o, dx * k, dy * k, mode); };
      for (const e of G.enemies) if (!e.dead && !e.boss && !(e.spawn > 0)) pull(e, W.mob, "walk");
      for (const p of G.PL) if (!p.down && !(p.rollT > 0)) pull(p, W.player, "player");
    } }
  // 王房：每 swap 秒換一個投影當真身
  if (c.rift.id === "boss" && !c.cleared) { const g = G.enemies.find((q) => q.projG && !q.dead && !(q.spawn > 0))?.projG;
    if (g && g.hp > 0) { const P = DATA.rift.proj; g.swapT -= dt; if (g.swapT <= 0) { g.swapT = P.swap; let n = g.real; for (let k = 0; k < 8 && n === g.real; k++) n = Math.floor(Math.random() * g.members.length); g.real = n; const m = g.members[n]; burst(m.x, m.y, "#ffffff", 22); G.texts.push({ x: m.x, y: m.y - m.r - 22, t: _L("✦ 真身移到這裡了"), c: "#ffffff", life: 1.2 }); beep(1320, 0.08, "triangle", 0.03, -400); } } }
  // 最後一間：法則輪流崩潰（打完就停）
  const rt = c.rift.rotate;
  if (rt && !c.cleared) {
    c.rotT = (c.rotT ?? 0) + dt; c.rotI = c.rotI ?? -1;
    const next = DATA.rift.cycle[(c.rotI + 1) % DATA.rift.cycle.length];
    if (c.rotT >= rt - c.rift.warn && !c.rotWarned) { c.rotWarned = true; banner(_L`⚠ 法則即將崩潰 → ${next.map(ruleName).join(_L("＋"))}`); AN.glitch = 0.3; }
    if (c.rotT >= rt) { c.rotT = 0; c.rotWarned = false; c.rotI++; c.anom = [...next]; anomApply(c); AN.tear = 0.4; AN.warp = 0.6; G.shake = Math.max(G.shake, 5); SFX.door?.(); }
  }
  // 法則崩潰那間清完：寶箱，往右是王房
  if (c.rift.id === "core" && c.cleared && !c.riftDone) {
    c.riftDone = true; c.anom = []; anomApply(c); stAdd("riftCores");
    G.pickups.push({ kind: "chest", x: VW / 2 + 40, y: VH / 2, r: 22 });
    banner(_L("⟁ 法則暫時拼回來了。往右——有個不該存在的東西在等你")); AN.tear = 0.6;
  }
  // 王房清完（bossDown 已經放了寶箱和出口）：失序世界通關獎勵
  if (c.rift.id === "boss" && c.cleared && !c.riftDone) {
    c.riftDone = true; c.anom = []; anomApply(c); stAdd("riftClears"); R.riftD = Math.max(R.riftD ?? 0, R.depth);   /* 12-15 結算頁、全服紀錄用 */
    const k = Math.round(DATA.rift.reward * R.mult); R.crystals += k; R.riftClear = (R.riftClear ?? 0) + 1;
    G.texts.push({ x: VW / 2, y: VH / 2 - 70, t: _L`⟁ 失序世界通關 +${k} 💎`, c: "#dfe6ff", life: 2.4 });
    AN.tear = 0.7;
  }
  // 戰鬥房清完：法則平靜下來（回頭經過不用再忍受；有南北門的迴廊也才能正常出門）
  if (c.cleared && !c.riftCalm) { c.riftCalm = true; if (c.anom?.length) { c.anom = []; anomApply(c); AN.tear = 0.3; } }
}
function ruleName(k) { return { wrap: _L("無限迴廊"), fold: _L("空間摺痕"), time: _L("時間流速"), echo: _L("時間殘影"), stasis: _L("時間凝滯"), grav: _L("重力異常") }[k] ?? k; }
// ---------------------------------------------------------------- 12-15 第二批：王「不存在之物」
// 高維生命的三個投影，共用一條命（g.hp）。只有 g.real 那個是真身：打投影只吃 DATA.rift.proj.fake 倍傷害。每 swap 秒換真身。
// 05_rooms spawnBoss 放完王呼叫 projSetup；06c damageEnemy 用 projDmg／projSync；07 bossPhase 交給 projPhase（換階段＝換房間法則）。
function projSetup() {
  const P = DATA.rift.proj, src = G.enemies.filter((q) => q.boss && !q.dead && !q.projG); if (!src.length) return;
  const lead = src[0]; for (const q of src.slice(1)) q.dead = true;
  const g = { hp: lead.hp, maxHp: lead.maxHp, members: [], real: 0, swapT: P.swap, phase: 1 };
  for (let i = 0; i < P.n; i++) {
    const m = i === 0 ? lead : { ...lead, id: NET.eid++, d: { ...lead.d } };
    let x = VW * (i + 1) / (P.n + 1), y = VH / 2 - 60 + (i % 2) * 70; if (hits(x, y, m.r, "walk")) { const s = freeSpot(m.r, 120); x = s.x; y = s.y; }
    Object.assign(m, { x, y, patterns: [...P.patterns[i % P.patterns.length]], pi: 0, stT: 2 + i * 1.1, t: i * 1.7, projG: g, projI: i, hp: g.hp, maxHp: g.maxHp });
    if (i) G.enemies.push(m); g.members.push(m);
  }
}
function projDmg(e, dmg) { const g = e.projG; return e.projI === g.real ? dmg : dmg * DATA.rift.proj.fake; }
function projSync(e) {
  const g = e.projG; g.hp = e.hp;
  for (const m of g.members) if (m !== e) m.hp = g.hp;
  if (g.hp <= 0) { if (e.projI === g.real) stAdd("riftReal"); for (const m of g.members) if (m !== e && !m.dead) { m.dead = true; burst(m.x, m.y, "#dfe6ff", 30); } }
}
function projPhase(e) {
  const g = e.projG, P = DATA.rift.proj, ph = g.hp <= g.maxHp * P.phaseAt[1] ? 3 : g.hp <= g.maxHp * P.phaseAt[0] ? 2 : 1;
  if (ph <= g.phase) return; g.phase = ph;
  for (const m of g.members) { m.phase = ph; m.inv = 1.2; m.st = "move"; m.stT = 1.2 + m.projI * 0.6; }
  const c = G.room; c.anom = [...P.phaseRules[ph - 2]]; anomApply(c);
  AN.tear = 0.5; AN.warp = 0.6; G.shake = Math.max(G.shake, 12); SFX.door?.();
  banner(ph === 2 ? _L("⟁ 不存在之物扭曲了空間：上下邊界接起來了") : _L("⟁⟁ 最終階段：時間也開始崩潰"));
}
function echoTick(dt) {
  const E = DATA.rift.echo, now = G.R.t, M = G.riftEcho || (G.riftEcho = new Map());
  for (const p of G.PL) {
    if (p.down) continue;
    let h = M.get(p.id); if (!h) { h = { buf: [], fireT: 0, x: p.x, y: p.y, aim: 0, on: false }; M.set(p.id, h); }
    h.buf.push({ t: now, x: p.x, y: p.y, aim: p.aim ?? 0, fire: !!p.inp?.fire && !(p.rollT > 0) });
    while (h.buf.length > 2 && h.buf[1].t <= now - E.delay) h.buf.shift();
    const f = h.buf[0]; h.on = f.t <= now - E.delay + 0.05;
    if (!h.on) continue;
    h.x = f.x; h.y = f.y; h.aim = f.aim; h.fireT -= dt;
    if (f.fire && h.fireT <= 0 && !G.room.cleared) {
      const w = DATA.weapons[p.weapons[p.wi]] ?? {}, rate = Math.max(1, Math.min(8, (w.rate || 3) * (p.rateMul || 1)));
      h.fireT = 1 / rate;
      const dmg = Math.max(1, (w.dmg || 3) * (p.dmgMul || 1) * E.dmg);
      G.bullets.push({ x: h.x + Math.cos(h.aim) * 16, y: h.y + Math.sin(h.aim) * 16, vx: Math.cos(h.aim) * E.speed, vy: Math.sin(h.aim) * E.speed, r: E.size, dmg, crit: false, own: "p", life: E.range / E.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: "#cfe0ff", hit: new Set(), pp: p, echo: true });
    }
  }
}
// ---- 打倒幽幽之王後的選單（11_panels floorDone 開頭呼叫；回傳 true＝已經處理）
function riftMenu() {
  if (!riftAvail() || G.R.sys) return false;
  const R = G.R, box = $("extractBody"); box.innerHTML = "";
  const bank = Math.floor(R.crystals * (R.keepMul ?? 1));
  $("extractInfo").textContent = _L`幽幽之王倒下的地方，空間裂開了一道縫。可以帶著 ${bank} 結晶離開，或走進隱藏的「失序世界」——那裡的空間、時間、法則都不正常。倒下一樣只留 30%。`;
  const w = document.createElement("button"); w.className = "card safe";
  w.innerHTML = R.endless ? _L`<div class="ic">⇧</div><b>撤離</b><span>帶走 ${bank} 結晶</span>` : _L`<div class="ic">🏆</div><b>通關</b><span>帶走 ${bank} 結晶</span>`;
  w.onclick = () => R.endless ? endRun(false, true) : endRun(true); box.appendChild(w);
  const g = document.createElement("button"); g.className = "card risk"; g.style.borderColor = "#dfe6ff";
  g.innerHTML = _L`<div class="ic">⟁</div><b>進入失序世界</b><span>隨機生成的裂隙地圖：無限迴廊、空間摺痕、時間流速、時間殘影、時間凝滯、重力異常，王房前是法則崩潰，最後是「不存在之物」。通關多拿結晶</span>`;
  g.onclick = () => { setState("play"); enterRift(); }; box.appendChild(g);
  if (R.endless) { const c = document.createElement("button"); c.className = "card risk"; c.innerHTML = _L`<div class="ic">∞</div><b>繼續往下</b><span>前往第 ${R.depth + 1} 層</span>`; c.onclick = () => { setState("play"); enterFloor(R.depth + 1); }; box.appendChild(c); }
  setState("extract");
  return true;
}
// ---------------------------------------------------------------- 畫面
function fragsInit() {
  AN.frags = []; for (let i = 0; i < 16; i++) AN.frags.push({ x: Math.random() * VW, y: Math.random() * VH, s: 6 + Math.random() * 18, a: Math.random() * 6.28, w: (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 8, k: i % 3, al: 0.08 + Math.random() * 0.14 });
}
// 地板上、怪物底下：漂浮碎片、時間區、裂縫、迴廊邊界
function anomDrawUnder() {
  if (G.R?.floor !== 5) return;
  const c = G.room, sec = performance.now() / 1000;
  if (!AN.frags) fragsInit();
  cx.save(); cx.lineWidth = 1;
  for (const f of AN.frags) {
    f.x = (f.x + f.vx / 60 + VW) % VW; f.y = (f.y + f.vy / 60 + VH) % VH; f.a += f.w / 60;
    cx.globalAlpha = f.al; cx.strokeStyle = f.k === 0 ? "#dfe6ff" : "#8a6ad0";
    cx.beginPath(); const n = f.k === 0 ? 3 : 4;
    for (let i = 0; i <= n; i++) { const a = f.a + i * Math.PI * 2 / n; const px = f.x + Math.cos(a) * f.s, py = f.y + Math.sin(a) * f.s * (f.k === 2 ? 0.55 : 1); if (i) cx.lineTo(px, py); else cx.moveTo(px, py); }
    cx.stroke();
  }
  cx.globalAlpha = 1;
  // 牆面偶爾錯位：隨機一段牆畫出錯開的亮線
  if (!CTRL.dimFlash && Math.random() < 0.08) { const y = T * (Math.random() < 0.5 ? 0 : RH - 1) + Math.random() * T, x = Math.random() * VW; cx.fillStyle = "rgba(223,230,255,.35)"; cx.fillRect(x, y, 30 + Math.random() * 80, 2); cx.fillStyle = "rgba(10,6,20,.8)"; cx.fillRect(x + 4, y + 2, 30 + Math.random() * 60, 2); }
  if (c?.zones) for (const z of c.zones) {
    const col = z.fast ? "255,90,110" : "90,150,255";
    cx.fillStyle = `rgba(${col},0.13)`; cx.beginPath(); cx.arc(z.x, z.y, z.r, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = `rgba(${col},0.55)`; cx.setLineDash([6, 6]); cx.lineDashOffset = (z.fast ? -1 : 1) * sec * (z.fast ? 40 : 10); cx.beginPath(); cx.arc(z.x, z.y, z.r, 0, Math.PI * 2); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = `rgba(${col},0.8)`; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(z.fast ? _L("▶▶ 快") : _L("◀ 慢"), z.x, z.y - z.r + 14);
  }
  if (c?.folds) for (const f of c.folds) {
    cx.strokeStyle = "rgba(223,230,255,0.10)"; cx.setLineDash([3, 9]); cx.beginPath(); cx.moveTo(f.a.x, f.a.y); cx.lineTo(f.b.x, f.b.y); cx.stroke(); cx.setLineDash([]);
    for (const p of [f.a, f.b]) {
      const r = DATA.rift.fold.r * (1 + 0.08 * Math.sin(sec * 4 + f.hue)) * (1 + f.t);
      cx.save(); cx.translate(p.x, p.y); cx.rotate(sec * (f.hue ? -0.8 : 0.8));
      cx.fillStyle = "#05030a"; cx.beginPath(); cx.ellipse(0, 0, r * 0.45, r, 0, 0, Math.PI * 2); cx.fill();
      cx.strokeStyle = f.hue ? "#b48aff" : "#dfe6ff"; cx.lineWidth = 2; cx.stroke();
      cx.restore();
    }
  }
  if (c?.stasis) for (const f of c.stasis) {   // 凝滯場：凝住＝實線白圈＋時鐘刻度；放開＝閃爍虛線
    const S = DATA.rift.stasis, k = f.hold ? f.t / S.hold : 0;
    cx.fillStyle = f.hold ? "rgba(235,240,255,0.10)" : `rgba(235,240,255,${0.05 + 0.05 * Math.sin(sec * 20)})`; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = f.hold ? "rgba(240,244,255,0.75)" : "rgba(240,244,255,0.3)"; cx.lineWidth = 2; if (!f.hold) cx.setLineDash([4, 8]);
    cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, Math.PI * 2); cx.stroke(); cx.setLineDash([]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; cx.beginPath(); cx.moveTo(f.x + Math.cos(a) * (f.r - 8), f.y + Math.sin(a) * (f.r - 8)); cx.lineTo(f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r); cx.stroke(); }
    if (f.hold) { cx.strokeStyle = "rgba(255,255,255,0.9)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(f.x, f.y, f.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); cx.stroke(); }
    cx.fillStyle = "rgba(240,244,255,0.85)"; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(f.hold ? _L`⏸ 凝滯 ${f.t.toFixed(1)}` : _L("▶ 流動"), f.x, f.y - f.r + 16);
  }
  if (c?.wells) for (const w of c.wells) {   // 重力奇點：吸＝紫色往內轉的螺旋；推＝白色往外擴的環
    const R = DATA.rift.grav.range, att = w.s > 0, col = att ? "180,138,255" : "235,240,255";
    cx.strokeStyle = `rgba(${col},0.10)`; cx.lineWidth = 1; cx.beginPath(); cx.arc(w.x, w.y, R, 0, Math.PI * 2); cx.stroke();
    for (let i = 0; i < 3; i++) { const ph = ((sec * 0.6 + i / 3) % 1), rr = att ? R * 0.5 * (1 - ph) : R * 0.5 * ph; cx.strokeStyle = `rgba(${col},${0.45 * (att ? ph : 1 - ph)})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(w.x, w.y, Math.max(2, rr), 0, Math.PI * 2); cx.stroke(); }
    cx.save(); cx.translate(w.x, w.y); cx.rotate(sec * (att ? 2 : -2)); cx.strokeStyle = `rgba(${col},0.7)`; cx.lineWidth = 2;
    for (let j = 0; j < 3; j++) { cx.beginPath(); for (let s = 0; s <= 20; s++) { const a = j * 2.094 + s * 0.22, r = 4 + s * 1.6; if (s) cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else cx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } cx.stroke(); }
    cx.fillStyle = att ? "#05030a" : "#ffffff"; cx.beginPath(); cx.arc(0, 0, 7 * (1 + w.t), 0, Math.PI * 2); cx.fill(); cx.restore();
    cx.fillStyle = `rgba(${col},0.85)`; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(att ? _L("◎ 吸") : _L("◉ 推"), w.x, w.y - 40);
  }
  if (c?.wrapY) {
    for (const y of [1, VH - 1]) { cx.strokeStyle = `rgba(223,230,255,${0.35 + 0.25 * Math.sin(sec * 3)})`; cx.lineWidth = 2; cx.setLineDash([10, 8]); cx.lineDashOffset = sec * 30; cx.beginPath(); cx.moveTo(T, y); cx.lineTo(VW - T, y); cx.stroke(); cx.setLineDash([]); }
  }
  cx.restore();
}
// 怪物、子彈之上：迴廊邊界的「另一邊」影子、時間殘影
function anomDrawOver() {
  if (G.R?.floor !== 5) return;
  const c = G.room;
  cx.save();
  if (c?.wrapY) {   // 靠近上下邊界的東西，在另一邊畫半透明影子
    cx.globalAlpha = 0.35;
    const ghost = (o, col, r) => { const near = o.y < 60 ? VH : o.y > VH - 60 ? -VH : 0; if (!near) return; cx.fillStyle = col; cx.beginPath(); cx.arc(o.x, o.y + near, r, 0, Math.PI * 2); cx.fill(); };
    for (const e of G.enemies) if (!e.dead) ghost(e, "#b48aff", e.r);
    for (const p of G.PL) if (!p.down) ghost(p, "#dfe6ff", p.r ?? 12);
    for (const b of G.bullets) ghost(b, b.own === "e" ? "#ff8aa0" : "#cfe0ff", b.r);
  }
  if (anomOn("echo") && G.riftEcho) for (const [, h] of G.riftEcho) if (h.on) {
    cx.globalAlpha = 0.28 + 0.1 * Math.sin(performance.now() / 120); cx.fillStyle = "#9ab8ff";
    cx.beginPath(); cx.arc(h.x, h.y, 13, 0, Math.PI * 2); cx.fill();
    cx.globalAlpha = 0.6; cx.strokeStyle = "#dfe6ff"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(h.x, h.y); cx.lineTo(h.x + Math.cos(h.aim) * 20, h.y + Math.sin(h.aim) * 20); cx.stroke();
  }
  cx.restore();
}
// ---------------------------------------------------------------- 12-15 主人：所有模式都要能進（連線也是）
// 房主每份快照帶 s.A（這間的法則狀態，12_net makeSnap），房客套上去只拿來畫圖＋算自己角色和子彈（不跑 anomTick 的模擬）
function anomPack(c) {
  const r = (v) => Math.round(v), A = { a: c.anom ?? [], w: c.wrapY ? 1 : 0 };
  if (c.folds) A.f = c.folds.map((f) => [r(f.a.x), r(f.a.y), r(f.b.x), r(f.b.y), f.hue, f.rot]);
  if (c.zones) A.z = c.zones.map((z) => [r(z.x), r(z.y), r(z.r), z.fast ? 1 : 0]);
  if (c.stasis) A.s = c.stasis.map((f) => [r(f.x), r(f.y), r(f.r), f.hold ? 1 : 0, Math.round(f.t * 10) / 10]);
  if (c.wells) A.g = c.wells.map((w) => [r(w.x), r(w.y), w.s]);
  if (anomOn("echo") && G.riftEcho) A.e = [...G.riftEcho.values()].filter((h) => h.on).map((h) => [r(h.x), r(h.y), Math.round(h.aim * 100) / 100]);
  const ps = G.enemies.filter((e) => e.projG && !e.dead); if (ps.length) { A.p = ps.map((e) => [e.id, e.projI]); A.r = ps[0].projG.real; }
  return A;
}
function anomUnpack(c, A) {
  if (!c) return;
  if (!A) { if (c.anom) { c.anom = null; c.wrapY = false; c.folds = c.zones = c.stasis = c.wells = null; } return; }
  if (!c.anom && G.R?.floor === 5) AN.tear = 0.55;   // 房客剛進這間：撕裂效果
  c.anom = A.a; c.wrapY = !!A.w;
  c.folds = A.f ? A.f.map(([ax, ay, bx, by, hue, rot]) => ({ a: { x: ax, y: ay }, b: { x: bx, y: by }, hue, rot, t: 0 })) : null;
  c.zones = A.z ? A.z.map(([x, y, r, fast]) => ({ x, y, r, fast: !!fast })) : null;
  c.stasis = A.s ? A.s.map(([x, y, r, hold, t]) => ({ x, y, r, hold: !!hold, t })) : null;
  c.wells = A.g ? A.g.map(([x, y, s]) => ({ x, y, s, t: 0 })) : null;
  G.riftEcho = new Map((A.e ?? []).map(([x, y, aim], i) => [i, { x, y, aim, on: true }]));
  if (A.p) { const g = { real: A.r ?? 0, members: [] }; for (const [id, pi] of A.p) { const e = G.enemies.find((q) => q.id === id); if (e) { e.projG = g; e.projI = pi; g.members.push(e); } } }
}
// 房客：自己的角色（時間區／凝滯變慢、奇點拉扯）和畫面上的子彈（時間區、凝滯、迴廊換邊）；畫面效果的計時
function anomGuestTick(dt, me) {
  const c = G.room; AN.tear = Math.max(0, AN.tear - dt); AN.warp = Math.max(0, AN.warp - dt);
  if (G.R?.floor === 5) { AN.glitchT -= dt; if (AN.glitchT <= 0) { AN.glitchT = 7 + Math.random() * 7; AN.glitch = 0.14; } AN.glitch = Math.max(0, AN.glitch - dt); }
  if (!c?.anom) return;
  for (const b of G.bullets) {
    let k = anomK(b); if (c.stasis) for (const f of c.stasis) if (f.hold && Math.hypot(b.x - f.x, b.y - f.y) < f.r) k = 0;
    if (k !== 1) { b.x -= b.vx * dt * (1 - k); b.y -= b.vy * dt * (1 - k); }   // 12_net 已經照原速推過一次：扣回去
    if (c.wrapY) { if (b.y < 0) b.y += VH; else if (b.y >= VH) b.y -= VH; }
  }
  if (me && c.wells && !me.down && !(me.rollT > 0)) { const W = DATA.rift.grav; for (const w of c.wells) { const dx = w.x - me.x, dy = w.y - me.y, d = Math.hypot(dx, dy); if (d > W.range || d < 10) continue; const k = (1 - d / W.range) * W.player * w.s * dt / d; move(me, dx * k, dy * k, "player"); } }
}
// 王「不存在之物」：四維立方體（兩層立方體的投影，緩慢在第四維旋轉）。真身＝亮白實線＋光暈，投影＝半透明、偶爾閃斷
function anomDrawProj(e) {
  const g = e.projG, real = e.projI === g.real, sec = performance.now() / 1000 + e.projI * 2.1, s = e.r * 0.95;
  const a4 = sec * 0.7, aY = sec * 0.5, aX = 0.5 + Math.sin(sec * 0.3) * 0.3, pts = [];
  for (let i = 0; i < 16; i++) {
    let x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, w = i & 8 ? 1 : -1;
    [x, w] = [x * Math.cos(a4) - w * Math.sin(a4), x * Math.sin(a4) + w * Math.cos(a4)];
    [x, z] = [x * Math.cos(aY) - z * Math.sin(aY), x * Math.sin(aY) + z * Math.cos(aY)];
    [y, z] = [y * Math.cos(aX) - z * Math.sin(aX), y * Math.sin(aX) + z * Math.cos(aX)];
    const k = 1.6 / (2.6 - w); pts.push([x * k * s * 0.8, y * k * s * 0.8]);
  }
  cx.save(); cx.translate(e.x, e.y);
  // 投影持續可見，藉由晶核、眼睛和輪廓區分真身。
  const flash = !CTRL.dimFlash && e.flash > 0, inv = (e.inv ?? 0) > 0;
  cx.globalAlpha = real ? 1 : 0.42; cx.strokeStyle = flash ? "#ffffff" : real ? "#f4f6ff" : "#9a7ae0"; cx.lineWidth = real ? 2.2 : 1.5;
  if (real && G.bloomK && !G.lowFx) { cx.shadowColor = "#a18aff"; cx.shadowBlur = 12 * G.bloomK; }
  if (inv) cx.setLineDash([3, 4]);
  cx.beginPath();
  for (let i = 0; i < 16; i++) for (const b of [1, 2, 4, 8]) { const j = i ^ b; if (j > i) { cx.moveTo(pts[i][0], pts[i][1]); cx.lineTo(pts[j][0], pts[j][1]); } }
  cx.stroke(); cx.setLineDash([]); cx.shadowBlur = 0;
  cx.fillStyle = real ? "rgba(255,255,255,0.9)" : "rgba(180,138,255,0.6)"; for (const p of pts) { cx.beginPath(); cx.arc(p[0], p[1], real ? 2.2 : 1.6, 0, Math.PI * 2); cx.fill(); }
  // 菱形晶核包住月瞳，內層高光與反射皆落在整數像素。
  cx.globalAlpha = real ? 1 : .82;
  const gem = (x,y,w,h,c) => { cx.fillStyle=c; cx.fillRect(x,y,w,h); };
  for(let y=-9;y<=9;y++){
    const d = 2 * Math.floor(7 * (1 - Math.abs(y) / 10));
    gem(-d-3,y*2,2*d+6,2,"#0c0b24");
    gem(-d-1,y*2,2*d+2,2,real ? (y<0?"#ffe3a0":"#b67946") : "#7d72be");
    if(d>1) {
      gem(-d+1,y*2,d-1,2,y<0?"#8965da":"#4e448a");
      gem(0,y*2,d-1,2,y<0?"#544590":"#2c2a62");
    }
  }
  if(real){
    gem(-11,-2,22,6,"#19142a");gem(-8,-4,16,10,"#1c1431");
    gem(-9,0,18,2,"#ffe88e");gem(-6,-2,12,6,"#ffca50");
    gem(-2,-3,4,8,"#352034");gem(-4,-2,3,2,"#ffffe8");
    gem(-1,-12,2,5,"#fff7cf");gem(-3,-10,6,1,"#fff7cf");
  } else {gem(-7,0,14,2,"#c7b7ff");gem(-3,2,6,2,"#9e7ede");}
  cx.globalAlpha = 1; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = real ? "#ffffff" : "rgba(180,150,240,0.8)";
  cx.fillText(real ? _L("✦ 真身") : _L("投影"), 0, -e.r - 10);
  cx.restore();
}
// 背景專用的短暫錯位，必須在實體、危險提示和 HUD 之前繪製。
function anomDrawScreen() {
  if (G.R?.floor !== 5 || !cv) return;
  const W = cv.width, H = cv.height;
  if (AN.tear > 0 || AN.glitch > 0) {
    const k = AN.tear > 0 ? AN.tear / 0.55 : 0.35, n = AN.tear > 0 ? 9 : 3;
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(AN.tear > 0 ? Math.random() * H : H * 0.2 + Math.random() * H * 0.75), h = Math.floor(4 + Math.random() * (AN.tear > 0 ? 40 : 10)), off = Math.round((Math.random() - 0.5) * (AN.tear > 0 ? 60 : 8) * k);
      try { cx.drawImage(cv, 0, y, W, h, off, y, W, h); } catch { }
      if (AN.tear > 0) { cx.fillStyle = Math.random() < 0.5 ? "rgba(223,230,255,.25)" : "rgba(120,80,220,.25)"; cx.fillRect(0, y, W, 1); }
    }
    if (AN.tear > 0) { cx.globalAlpha = 0.25 * k; cx.fillStyle = "#05030a"; cx.fillRect(0, 0, W, H); }
    cx.restore();
  }
}
// ---------------------------------------------------------------- rooms
const DOOR = { n: { x: VW / 2, y: 10 }, s: { x: VW / 2, y: VH - 10 }, w: { x: 10, y: VH / 2 }, e: { x: VW - 10, y: VH / 2 } };
function goRoom(c, fromDir) {
  G.room = c; G.portals = []; G.bholes = []; G.bullets = []; G.parts = [];   /* 12-04 換房間傳送門消失 */ G.texts = []; G.temps = []; G.lines = []; G.drones = []; G.atr = [];
  G.enemies = []; G.pickups = c.items; if (G.PL.length > 1) G.meMark = 1.6;   /* 12-04 連線換房：自己的角色閃一圈 */
  if (G.floorMap) for (const o of G.floorMap.values()) o.W = null;   // 12-05 分頭探索：全隊到齊 → 別間的暫存畫面不要了
  G.PL.forEach((q, i) => {   // co-op: everyone comes through the door together, side by side
    placeAtDoor(q, fromDir, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 30);
    q.rm = c;
  });
  roomArrive(c);
}
// 12-05 站到門口（從 fromDir 那個門出去 → 出現在新房間對面的門口）；off＝並排的位移
function placeAtDoor(q, fromDir, off = 0) {
  q.armRolled = 0; q.armStill = 0; q.armTrT = 0;   // 12-15 修：換房不帶走翻滾中的盔甲效果、站立計時
  if (fromDir) { const d = GEN.OPP[fromDir], p = DOOR[d]; q.x = p.x + (d === "w" ? 50 : d === "e" ? -50 : 0) + (d === "n" || d === "s" ? off : 0); q.y = p.y + (d === "n" ? 50 : d === "s" ? -50 : 0) + (d === "w" || d === "e" ? off : 0); }
  else { q.x = VW / 2 + off; q.y = VH / 2 + 60; }
  q.rollT = 0;
  if (blessOn("gold") && NET.role !== "guest") q.gold = DATA.trial.gold;   // 12-05 金身：每間房補滿
  if (q.pet) placePet(q);
}
// ---------------------------------------------------------------- 12-05 主人：連線分頭探索
// 戰鬥房（還沒清完）有人走進去 → 全隊一起被拉進去（goRoom）；沒在打仗時，走進非戰鬥房（商店、寶箱房、清完的房間）各走各的，
// 每個人的畫面跟著自己。房主的瀏覽器一次算好幾間：G.room＝房主自己那間，別間的子彈／特效先收在 room.W，輪到算那間時換進來。
const W_KEYS = ["bullets", "enemies", "portals", "bholes", "temps", "lines", "drones", "parts", "texts", "atr"];   // 12-15 atr：盔甲軌跡每間房各自保存
function rmOf(p) { return p.rm || G.room; }
function wStash() { const c = G.room; c.items = G.pickups; const W = {}; for (const k of W_KEYS) W[k] = G[k] || []; c.W = W; }
function wLoad(c) { G.room = c; G.pickups = c.items || (c.items = []); const W = c.W || {}; for (const k of W_KEYS) G[k] = W[k] || []; c.W = null; }
function inRoom(c, fn) {   // 暫時把「目前這間」換成 c 來跑 fn（G.sub＝正在算別間）
  if (!c || c === G.room) return fn();
  const main = G.room, sub = G.sub; wStash(); wLoad(c); G.sub = c;
  try { return fn(); } finally { G.sub = sub; wStash(); wLoad(main); }
}
function roomsSplit() { return G.PL.length > 1 && G.PL.some((p) => rmOf(p) !== G.room); }
// 一個人自己走進非戰鬥房
function soloMove(p, next, dir) {
  const from = rmOf(p);
  placeAtDoor(p, dir); p.rm = next; p.ptLock = false;
  if (p === G.ME && from === G.room && !G.sub) { wStash(); wLoad(next); G.fade = 0.25; G.meMark = 1.6; }   // 房主自己換房：畫面跟著走
  if (!G.PL.some((q) => rmOf(q) === from)) from.W = null;   // 那間沒人了：暫存的子彈特效丟掉
  inRoom(next, () => roomArrive(next));
}
// 有人在別間開打（例如接了試煉）→ 其他人全部拉過去
function gatherTo(c) {
  if (c !== G.room) { wStash(); wLoad(c); G.fade = 0.25; }
  let i = 0; for (const q of G.PL) if (q.rm !== c) { placeAtDoor(q, null, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 30); i++; q.rm = c; }
  for (const o of G.floorMap.values()) if (o !== c) o.W = null;
  G.meMark = 1.6; banner(_L("⚔ 隊友開打了！全隊集合"));
}
function roomArrive(c) {
  const first = !c.visited; c.visited = true;
  if (c.rift) anomArrive(c);   // 12-15 失序世界：套上這間的法則
  for (const [dx, dy] of Object.values(GEN.DIRS)) { const o = G.floorMap.get(GEN.key(c.x + dx, c.y + dy)); if (o) o.seen = true; }
  c.seen = true;
  if (!c.cleared) {
    if (c.type === "boss") spawnBoss(); else if (c.curse) { c.wave = 1; spawnWave(c, 1); banner(_L("☠ 詛咒房：撐過 3 波敵人，獎勵寶箱！")); } else if (c.waves) { c.wave = 1; spawnWave(c, 1); }   /* 12-15 失序世界最後一間：好幾波 */ else if (c.trial && !c.tw) { c.tw = 1; spawnWave(c); banner(_L("⚔ 試煉之間：先打倒這一波敵人")); } else spawnWave(c);
    if (first && c.type === "normal" && G.R.floor < 4 && !c.rift && !c.waves && !G.R.endless && !G.R.modRun && !G.R.sys && !G.R.daily) {
      if (!placeWaveEnemies(c)) {
        if (c.sampleLayout != null) {
          c.layout = c.sampleLayout; delete c.sampleLayout;
          c.grid = GEN.roomGrid(c.layout, c.doors, DATA.floors[G.R.floor].trap, c.seed, c.type);
          if (!placeWaveEnemies(c)) c.spawnFallback = true;
        } else c.spawnFallback = true;
      }
    }
    if (first && c.type === "normal" && G.R.waveSafety) G.waveGuard?.arrange(c);
    if (G.enemies.length) SFX.door();
  }
  if (first && c.type === "treasure") { c.items.push({ kind: "chest", x: VW / 2, y: VH / 2 - 30, r: 22 }); if (c.lore?.where === "chest") lorePlace(c, VW / 2 + 60, VH / 2 - 22); }
  if (first && c.type === "shop") { stockShop(c); if (c.lore?.where === "shop") lorePlace(c, VW / 2 - 140, VH / 2 + 84); }
  if (first && c.type === "start" && G.R.depth === 1 && LORE && !c.camp && NET.role !== "guest") { c.camp = true; campSetup(c); }
  if (first && c.type === "start" && (G.R.floor === 2 || G.R.floor === 3) && !c.camp2 && NET.role !== "guest") { c.camp2 = true; camp2Setup(c); }   // 12-06 〈下一份宣告〉羅雯／小克
  if (c.cleared) loreRoomCleared(c);
  if (first && c.type === "start" && G.R.depth === 1 && !c.hinted) { c.hinted = true; const got = []; for (let i = 0; i < Math.max(1, G.PL.length); i++) { const id = i === 0 && G.R.newbie && DATA.weapons.sword ? "sword" : G.R.weaponDeck.draw(G.R.rng, got) ?? G.R.weaponDeck.draw(G.R.rng);   /* 12-06 第一次玩：必定光劍 */ got.push(id); c.items.push({ kind: "weapon", id, x: VW / 2 + 90 - i * 60, y: VH / 2 - 40, r: 16 }); } }   /* 12-04 主人：連線時幾個人就放幾把（不重複） */
}
function locked() { if (NET.role === "guest") return !!NET.lk; return !G.room.cleared && G.enemies.some((e) => !e.dead); }
function spawnWave(c, wave = 0) {
  const firstNew = G.enemies.length;
  const r = GEN.rng(c.seed + wave * 977), F = DATA.floors[G.R.floor], n = Math.min(14, 3 + G.R.floor + r.int(3) + G.R.countBonus + scale().count + wave * 2);
  // 用原版地形重現亂數消耗，再由 placeWaveEnemies 校正出生點。
  const grid = c.sampleLayout == null || wave ? c.grid : GEN.roomGrid(c.sampleLayout, c.doors, F.trap, c.seed, c.type);
  for (let i = 0; i < n; i++) {
    let x, y, ok = false;
    for (let t = 0; t < 40 && !ok; t++) { x = T * (2 + r.int(RW - 4)) + T / 2; y = T * (2 + r.int(RH - 4)) + T / 2; ok = grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && Math.hypot(x - G.P.x, y - G.P.y) > 170; }
    if (ok) addEnemy(r.pick(F.pool), x, y, r, { eliteBonus: wave * 0.12, forceElite: wave >= 3 && i < 2 });
  }
  // 11-29: a support monster may join the wave (heal / war horn / alarm) - kill it first
  const sup = Object.keys(DATA.enemies).filter((k) => DATA.enemies[k].support);   // 11-30 敵人表有 support 欄位的就是支援怪
  for (let k = 0; k < (wave >= 2 ? 2 : 1); k++) if (r() < DF().support) {
    for (let t = 0; t < 30; t++) { const x = T * (2 + r.int(RW - 4)) + T / 2, y = T * (2 + r.int(RH - 4)) + T / 2; if (grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && Math.hypot(x - G.P.x, y - G.P.y) > 220) { addEnemy(r.pick(sup), x, y, r); break; } }
  }
  if (wave >= 2 && G.R.waveSafety) G.waveGuard?.arrange(c, firstNew);
}
// 只調整進房首波。保留原抽樣的順序、數量和菁英，並先替每格第一隻合規的怪保留位置。
function placeWaveEnemies(c) {
  const players = G.PL.filter((p) => rmOf(p) === c);
  const occupied = new Set(), pending = [];
  const safe = (e, x, y) => {
    const radius = e.d.support ? 220 : 170;
    for (const p of players) if ((p.x - x) ** 2 + (p.y - y) ** 2 <= radius * radius) return false;
    return true;
  };
  for (const e of G.enemies) {
    const tx = Math.floor(e.x / T), ty = Math.floor(e.y / T), cell = ty * RW + tx;
    if (occupied.has(cell) || !safe(e, e.x, e.y) || !waveCellFits(c.grid, tx, ty, e)) pending.push(e);
    else occupied.add(cell);
  }
  // 先安排距離門檻較大的支援怪。同距離固定由上到下、由左到右，不消耗任何亂數。
  pending.sort((a, b) => Number(!!b.d.support) - Number(!!a.d.support));
  const moves = [];
  for (const e of pending) {
    let best = -1, distance = Infinity;
    for (let ty = 2; ty < RH - 2; ty++) for (let tx = 2; tx < RW - 2; tx++) {
      const cell = ty * RW + tx;
      if (occupied.has(cell)) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = (x - e.x) ** 2 + (y - e.y) ** 2;
      if (d >= distance || !safe(e, x, y) || !waveCellFits(c.grid, tx, ty, e)) continue;
      best = cell; distance = d;
    }
    if (best < 0) return false;   // 狹小地圖無可用格，整波保留原座標，避免少刷或只搬一部分。
    occupied.add(best);
    moves.push({ e, x: (best % RW + 0.5) * T, y: (Math.floor(best / RW) + 0.5) * T });
  }
  for (const { e, x, y } of moves) { e.x = x; e.y = y; }
  return true;
}
// 首波只在內圈空地格心生成，此時沒有臨時牆。依 hits() 的嚴格相交規則，
// 巨型菁英（半徑最大 30）到相鄰直格的距離是 T/2，斜格是 T/√2。
function waveCellFits(grid, tx, ty, e) {
  if (grid[ty][tx] !== 0) return false;
  if (e.r <= T / 2) return true;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (dx && dy && e.r ** 2 <= T * T / 2) continue;
    const v = grid[ty + dy][tx + dx];
    if (v === 1 || v === 6 || (!e.d.ghost && (v === 2 || v === 3))) return false;
  }
  return true;
}
function pickElite(r) {
  const cand = Object.entries(DATA.elites).filter(([, e]) => e.minFloor <= G.R.floor);
  const tot = cand.reduce((s, [, e]) => s + e.weight, 0); let x = r() * tot;
  for (const [k, e] of cand) { x -= e.weight; if (x <= 0) return k; }
  return cand[0][0];
}
function addEnemy(type, x, y, r, opts = {}) {
  const d = DATA.enemies[type], hpScale = scale().hp * G.R.hpMul * DF().hp * threat().hp * (altarOn() ? DATA.altar.hp : 1);   // 12-01 依玩家強度
  const e = { type, d, x, y, r: d.r, hp: d.hp * hpScale, maxHp: d.hp * hpScale, speed: d.speed * (scale().spd ?? 1) * (DF().spd ?? 1), spawn: opts.instant ? 0 : 0.7, t: r() * 2, flash: 0, burn: 0, burnT: 0, vx: 0, vy: 0, st: "idle", stT: 0, elite: null };
  const ec = 0.1 + 0.06 * G.R.floor + G.R.eliteBonus + scale().elite + DF().elite + (opts.eliteBonus ?? 0);
  if (!opts.noElite && (opts.forceElite || r() < ec)) {
    const a = pickElite(r), b = r() < 0.25 * G.R.floor ? pickElite(r) : null, list = [a];
    if (b && b !== a && !DATA.elites[a].incompatible.includes(b) && !DATA.elites[b].incompatible.includes(a)) list.push(b);
    e.elite = list;
    for (const k of list) { const m = DATA.elites[k].mods; if (m.hp) { e.hp *= m.hp; e.maxHp *= m.hp; } if (m.speed) e.speed *= m.speed; if (m.r) e.r *= m.r; if (m.regen) e.regen = m.regen; if (m.deathBurst) e.deathBurst = m.deathBurst; if (m.reflect) e.reflect = m.reflect; if (m.berserk) e.berserk = 1; if (m.shield) e.shield = e.maxShield = e.maxHp * m.shield; if (m.curse) e.curse = 1; if (m.blink) { e.blink = 1; e.blinkT = 2 + r() * 2; } if (m.twin) e.twin = 1; if (m.ember) { e.ember = 1; e.burnImm = true; } if (m.storm) { e.storm = 1; e.stormT = 2 + r() * 2; } if (m.guard) e.guard = 1; }   /* 12-17 新詞綴：分身／火痕（自己不怕火）／磁暴／守護 */
  }
  if (DF().tp && !opts.noTp && r() < DF().tp) { e.doomTp = 1; e.doomTpT = DF().tpEvery[0] + r() * (DF().tpEvery[1] - DF().tpEvery[0]); }   // 12-01 終焉：有些怪會不定時瞬移
  e.id = NET.eid++; G.enemies.push(e); return e;
}
function spawnBoss() {
  const b = DATA.bosses[G.R.floor]; let hp = b.hp * G.R.hpMul * scale().boss * DF().hp * threat().hp * (altarOn() ? DATA.altar.hp : 1);
  // 11-30 幽幽之王吸收全隊天賦（玩家當下有幾層它就吸幾層，連線時每種取隊上最多的那個人；巨彈模組不吸）
  const ab = {}; if (b.rotate) { for (const p of G.PL) { const m = {}; for (const k of p.relics) m[k] = (m[k] ?? 0) + 1; for (const k in m) if (k !== "big" && DATA.relics[k]) ab[k] = Math.max(ab[k] ?? 0, m[k]); } hp *= 1 + 0.2 * (ab.heart ?? 0); }
  // 12-09 系統模式：每關的王 1～3 隻（幽幽之王固定 1 隻），血量再 ×bossHp；多隻時左右排開、出招時間錯開
  const bn = sysBossN(); if(G.R.sys)G.room.bossCount=bn; if (G.R.sys) hp *= DF().bossHp ?? 1;
  for (let i = 0; i < bn; i++) {
    G.enemies.push({ id: NET.eid++, type: "boss", boss: true, d: { name: b.name, color: b.color, touch: 2, coins: 12, freeze: b.freeze ?? 0 }, name: b.name, x: VW / 2 + (i - (bn - 1) / 2) * 150, y: VH / 2 - 60, r: b.r, hp, maxHp: hp, speed: 70 * (scale().spd ?? 1),
      spawn: 1.2, t: i * 1.7, flash: 0, burn: 0, burnT: 0, patterns: b.patterns, pi: i, st: "move", stT: 2 + i * 0.8, ang: 0, vx: 0, vy: 0 });
    if (b.rotate) ghostSetup(G.enemies[G.enemies.length - 1], ab);
  }
  if (b.proj) projSetup();   // 12-15 失序世界的王：拆成三個投影
  banner(bn > 1 ? `⚠ ${b.name} ×${bn}` : `⚠ ${b.name}`);
}
// 11-30 天賦 → 幽幽之王的對應強化（說明文字也從這裡來）
const GHOST_FX = {
  power: [_L("子彈傷害 +25%"), (e, n) => { e.dmgMul = 1 + 0.25 * n; }],   // 12-01 跟玩家一樣改成加法
  haste: [_L("出招速度 +20%"), (e, n) => { e.rateMul = 1 + 0.2 * n; }],
  split: [_L("每發子彈多 1 發"), (e, n) => { e.extraShots = n; }],
  pierce: [_L("子彈穿牆"), (e) => { e.phaseShots = true; }],
  bounce: [_L("子彈碰牆反彈"), (e, n) => { e.bounceN = 2 * n; }],
  seek: [_L("子彈追蹤你"), (e, n) => { e.homingE = 0.9 * n; }],
  vamp: [_L("打中你會回血"), (e, n) => { e.vamp = 0.02 * n; }],
  heart: [_L("血量 +20%"), () => { }],
  shield: [_L("會長護盾"), (e, n) => { e.maxShield = e.maxHp * Math.min(0.25, 0.1 * n); e.shield = e.maxShield; }],   /* 12-04 朋友回報機槍打它傷害都是 0：護盾疊太多層＋每 8 秒補滿 → 上限 25%，被打就重新計時 */
  boots: [_L("移動速度 +15%"), (e, n) => { e.speed *= 1 + 0.15 * n; }],
  crit: [_L("15% 子彈雙倍傷害"), (e, n) => { e.critE = 0.15 * n; }],
  burn: [_L("子彈會灼燒你"), (e, n) => { e.burnE = Math.max(e.burnE ?? 0, 2 + n); }],
  magnet: [_L("把你吸過去"), (e, n) => { e.magnet = 40 * n; }],
  frostheart: [_L("免疫冰凍和緩速"), (e) => { e.frostImm = true; }],
  lavaheart: [_L("免疫灼燒、灼燒加倍"), (e) => { e.burnImm = true; e.burnE = (e.burnE || 2) * 2; }],
  beam: [_L("學會激光掃射"), (e) => { e.beam = true; }],
  reach: [_L("碰撞範圍變大"), (e, n) => { e.reach = 24 * n; }],
  mirror: [_L("反彈你的子彈"), (e, n) => { e.reflect = Math.min(0.9, 0.15 * n); }],
  roll: [_L("被打會閃現躲開"), (e, n) => { e.dodge = 0.1 * n; }],
  // 12-09 主人：這四個遺物幽幽之王也吃得到（玩家有才吸；跟玩家一樣多個是相加）。傷害加成在 06c ghostAmp、子彈繞行在 enemyShot／orbStep、殘血出招變快在 07 Boss 出招速度
  orbit: [_L("子彈繞著它轉圈"), (e, n) => { e.orbitE = n; }],
  scope: [_L("你離它越遠越痛"), (e, n) => { e.scopeE = n; }],
  knuckle: [_L("你離它越近越痛"), (e, n) => { e.knuckleE = n; }],
  laststand: [_L("殘血時更兇"), (e, n) => { e.lastE = n; }],
};
function ghostSetup(e, ab) {
  Object.assign(e, { ghost: true, theme: 1, ti: 0, absorbed: Object.entries(ab) });
  e.d.color = DATA.bosses[1].color; e.d.freeze = DATA.bosses[2].freeze ?? 0.9;
  for (const [k, n] of e.absorbed) GHOST_FX[k]?.[1](e, n);
  const names = e.absorbed.filter(([k]) => GHOST_FX[k]).map(([k, n]) => `${DATA.relics[k].icon}${GHOST_FX[k][0]}${n > 1 ? "×" + n : ""}`);
  if (names.length) setTimeout(() => banner(_L`👑 幽幽之王吸收了你的天賦：${names.slice(0, 4).join(_L("、"))}${names.length > 4 ? _L` 等 ${names.length} 種` : ""}`), 2800);
}
function stockShop(c, re) {
  const r = re ? G.R.rng : GEN.rng(c.seed), xs = [VW / 2 - 140, VW / 2, VW / 2 + 140];
  const sr = stageRelic(), relic = sr && (G.R.endless || !hasRelic(sr)) && r() < 0.45 ? sr : G.R.relicDeck.draw(r, relicExclude()), weapon = G.R.weaponDeck.draw(r, G.P.weapons);
  // 11-30 fix: 遺物牌堆排除掉玩家已有的之後可能抽不到（回傳 null）。以前照樣上架「空的遺物」，畫面一畫就出錯、整個卡住、東西全不見。
  // 沒遺物可賣就改擺另一把武器；連武器都沒有就空著這格。
  if (relic && DATA.relics[relic]) c.items.push({ kind: "relic", id: relic, x: xs[0], y: VH / 2, r: 16, price: 28 + 6 * G.R.depth });
  else { const w2 = G.R.weaponDeck.draw(r, [...G.P.weapons, weapon].filter(Boolean)); if (w2) c.items.push({ kind: "weapon", id: w2, x: xs[0], y: VH / 2, r: 16, price: DATA.weapons[w2].price + 4 * G.R.depth }); }
  c.items.push({ kind: "heart", x: xs[1], y: VH / 2, r: 14, price: 10 });
  if (weapon) c.items.push({ kind: "weapon", id: weapon, x: xs[2], y: VH / 2, r: 16, price: DATA.weapons[weapon].price + 4 * G.R.depth });
  // 12-01 藍量模式：MP 藥水（有機率上架；越後面越貴、無盡每輪更貴；同一家最多買 potion.max 瓶）
  if (G.R.mana && (c.potBought ?? 0) < DATA.mana.potion.max && r() < DATA.mana.potion.chance) { const PO = DATA.mana.potion; c.items.push({ kind: "mppot", x: VW / 2, y: VH / 2 - 105, r: 14, price: Math.round(PO.base * Math.pow(PO.perFloor, (G.R.endless ? G.R.depth : G.R.floor) - 1) * (G.R.endless ? Math.pow(PO.perLoop, G.R.loop) : 1)) }); }
  if (!re) c.items.push({ kind: "reroll", x: VW / 2, y: VH / 2 + 110, r: 18 });   // 11-29 owner: refresh the shop for 5 coins + 5 crystals
}
// 12-01 主人：同一家商店每刷新一次，下次費用翻倍（5→10→20…）
function rerollCost(room = G.room) { const R2 = DATA.reroll, m = Math.pow(R2.growth, room?.rerollN ?? 0); return { coins: Math.round(R2.coins * m), crystals: Math.round(R2.crystals * m) }; }
function rerollShop(it) {
  const RC = rerollCost();
  if (G.P.coins < RC.coins || G.R.crystals < RC.crystals) { G.texts.push({ x: it.x, y: it.y - 26, t: _L`需要 ${RC.coins} 金幣＋${RC.crystals} 結晶`, c: "#ff6a6a", life: 1 }); beep(120, 0.1); return; }
  G.P.coins -= RC.coins; G.R.crystals -= RC.crystals; G.room.rerollN = (G.room.rerollN ?? 0) + 1;
  G.room.items = G.pickups;
  for (let i = G.pickups.length - 1; i >= 0; i--) { const q = G.pickups[i]; if (q.price && ["relic", "heart", "weapon", "mppot"].includes(q.kind)) G.pickups.splice(i, 1); }
  stockShop(G.room, true);
  burst(it.x, it.y, "#7ae8ff", 20); G.texts.push({ x: it.x, y: it.y - 30, t: _L("🔄 商店刷新！"), c: "#7ae8ff", life: 1.2 }); SFX.pick();
}

// ---------------------------------------------------------------- 11-29 stage traps
// frost (4): slows the player to 40%. lava vent (5): every 5 s it warns (0.5 s) then is lava for 1.2 s; two staggered groups.
// temps: boss-made temporary frost / lava patches {tx, ty, kind, warn, life}
function ventPhase(tx, ty) { return (G.R.t + ((tx + ty) % 2) * 2.5) % 5; }
function floorKind(x, y) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T), v = G.room.grid[ty]?.[tx];
  for (const t of G.temps) if (t.tx === tx && t.ty === ty) { if (t.warn > 0) return "warn"; return t.kind; }
  // 12-07 二王的整場效果（一筆資料代表整個房間，連線才不用每格都傳）：glaze＝全場結冰（isl 是沒結冰的幾塊）、tomb＝冰封（只剩房間中央的橢圓，外面是會凍傷的 rime）
  for (const t of G.temps) if (t.tx < 0 && v !== 1 && v !== 2 && v !== 3 && v !== 6) {
    if (t.kind === "glaze" && !glazeFree(t, tx, ty)) return t.warn > 0 ? "warn" : "frost";
    if (t.kind === "tomb" && !tombFree(t, tx, ty)) return t.warn > 0 ? "warn" : "rime";
  }
  if (v === 4) return "frost";
  if (v === 5) { const ph = ventPhase(tx, ty); return ph >= 3.8 ? "lava" : ph >= 3.3 ? "warn" : "vent"; }
  return "";
}
function glazeFree(t, tx, ty) { for (const q of t.isl) if (Math.hypot(q[0] - tx, q[1] - ty) <= t.ir) return true; return false; }
function tombFree(t, tx, ty) { const dx = (tx + 0.5 - RW / 2) / t.kx, dy = (ty + 0.5 - RH / 2) / t.ky; return dx * dx + dy * dy <= 1; }
function addTemp(tx, ty, kind, warn, life) { if (tx < 1 || ty < 1 || tx > RW - 2 || ty > RH - 2) return; const v = G.room.grid[ty][tx]; if (v === 1 || v === 2 || v === 3 || v === 6) return; if (G.temps.some((t) => t.tx === tx && t.ty === ty)) return; G.temps.push({ tx, ty, kind, warn, life }); }
function stageRelic() { return Object.keys(DATA.relics).find((k) => DATA.relics[k].stage === G.R.floor) ?? null; }
function hasRelic(id) { return G.P.relics.includes(id); }
// 11-30 主人：一般模式優先給沒拿過的遺物；一般遺物全部拿過一輪之後，就開放重複（效果可以一直往上疊）。extra＝這次已經抽出來、不要再重複的
function relicExclude(extra = []) {
  const ban = relicBan(); if (G.R.endless) { const C = DATA.caps, P = G.P; if (P.crit >= C.chance && !DATA.ultra) ban.push("crit"); if (P.lifesteal >= C.chance) ban.push("vamp"); if ((P.meleeMul ?? 1) >= C.range) ban.push("reach"); if (P.extraShots >= C.split && !DATA.ultra) ban.push("split"); if ((P.fork || 0) >= C.chance) ban.push("fork"); return [...extra, ...ban]; }
  // 12-01：已經到上限、拿了也沒效果的不給（巨彈封頂後還有 +10% 傷害，照給）
  const C = DATA.caps, P = G.P; if (P.crit >= C.chance && !DATA.ultra) ban.push("crit"); if (P.lifesteal >= C.chance) ban.push("vamp"); if ((P.meleeMul ?? 1) >= C.range) ban.push("reach"); if (P.extraShots >= C.split && !DATA.ultra) ban.push("split"); if ((P.fork || 0) >= C.chance) ban.push("fork");
  const fresh = Object.keys(DATA.relics).filter((k) => !DATA.relics[k].stage && !DATA.relics[k].unique && !DATA.relics[k].rare && !ban.includes(k) && !G.P.relics.includes(k) && !extra.includes(k));   // 12-01 只能拿一次的稀有天賦不算在「一輪」裡
  return fresh.length ? [...G.P.relics, ...extra, ...ban] : [...extra, ...ban];
}
function relicBan() { const melee = G.P.weapons.some((w) => DATA.weapons[w]?.melee);
  // 12-01 藍量模式：mana 遺物只在藍量模式出現；unique（魔力虹吸、節能核心）只能拿一次，而且每次抽只有 rareRelic 的機率會放進來
  return Object.keys(DATA.relics).filter((k) => { const d = DATA.relics[k]; return (d.needW && !G.P.weapons.includes(d.needW)) || (d.needMelee && !melee) || (d.mana && !G.R?.mana) || (d.unique && (G.P.relics.includes(k) || Math.random() >= DATA.mana.rareRelic)) || (d.rare && (G.P.relics.includes(k) || Math.random() >= DATA.amp2.soul.gate)); });   /* 12-17 稀有遺物（獵魂瓶）：只能拿一次＋每次抽還要過 gate 機率 */ }   // e.g. 聚能透鏡 only while holding the laser

// 12-02 貪婪祭壇：這一層（第一層）接受了詛咒
function altarOn() { return !!G.R && G.R.altar === G.R.depth && G.R.floor < 4; }
// 12-05 試煉之間（朋友點子）：c.tw＝1 第一波、2 選擇（拿武器走人／站法陣）、3 困難波、4 選祝福、5 結束
// 祝福全隊共享，到「下一層」結束（G.R.bless = { id, until }）；同時只有一個，新的取代舊的
function trialPlan(depth) {
  if (!G.R || G.R.floor >= 4) return; const r = GEN.rng(G.R.seed + depth * 313 + 7);
  if (r() >= DATA.trial.chance) return;
  const cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 1 && !c.curse && !c.spring && !c.altar);
  if (cand.length) cand[Math.floor(r() * cand.length)].trial = true;
}
function blessOn(id) { return G.R?.bless?.id === id; }
function blessApply(p, id, s) {   // s＝1 套用、-1 拿掉（數值類用乘除／加減，拿掉剛好還原）
  if (id === "rage") p.dmgMul *= s > 0 ? 2 : 0.5;
  else if (id === "storm") p.extraShots += 3 * s;
  else if (id === "crit") p.crit += 0.4 * s;
  else if (id === "thunder") p.rollCd *= s > 0 ? 0.3 : 1 / 0.3;
  else if (id === "gold") p.gold = s > 0 ? DATA.trial.gold : 0;
  else if (id === "phoenix") p.phoenix = s > 0 ? 1 : 0;
}
function blessSet(id) {
  const old = G.R.bless; if (old) for (const p of G.PL) blessApply(p, old.id, -1);
  G.R.bless = id ? { id, until: G.R.depth + 1 } : null;
  if (id) for (const p of G.PL) blessApply(p, id, 1);
}
function blessExpire() {
  if (!G.R?.bless || G.R.depth <= G.R.bless.until) return;
  const B = DATA.trial.bless[G.R.bless.id]; blessSet(null);
  if (B) setTimeout(() => { if (G.R && G.state === "play") banner(_L`${B.icon} 祝福「${B.name}」的效果結束了`); }, 6000);
}
function trialWeapon() {
  const own = G.PL.flatMap((p) => p.weapons), got = [];
  for (let i = 0; i < 3; i++) { const w = G.R.weaponDeck.draw(G.R.rng, [...own, ...got]); if (w && DATA.weapons[w]) got.push(w); }
  got.sort((a, b) => (DATA.weapons[b].price ?? 0) - (DATA.weapons[a].price ?? 0));   // 抽 3 把挑最貴（最強）的
  return got[0] ?? DATA.start.fallbackDrop;
}
function trialCleared(c) {   // 13_update 清房時呼叫
  if (!c.trial) return;
  if (c.tw === 1) {
    c.tw = 2;
    c.items.push({ kind: "weapon", id: trialWeapon(), x: VW / 2 - 100, y: VH / 2 + 20, r: 16, trialQuit: true });
    c.items.push({ kind: "trialgo", x: VW / 2 + 100, y: VH / 2 + 20, r: 26 });
    banner(_L("⚔ 拿走武器＝結束試煉；站上紅色法陣＝接受更難的試煉，打贏選一個祝福"));
  } else if (c.tw === 3) {
    c.tw = 4; const ids = Object.keys(DATA.trial.bless), r = G.R.rng, pick = [];
    while (pick.length < 3 && pick.length < ids.length) { const k = ids[Math.floor(r() * ids.length)]; if (!pick.includes(k)) pick.push(k); }
    pick.forEach((id, i) => { c.items.push({ kind: "bless", id, x: VW / 2 + (i - 1) * 150, y: VH / 2, r: 20 }); burst(VW / 2 + (i - 1) * 150, VH / 2, "#ffd25a", 16); });
    banner(_L("✨ 試煉完成！選一個祝福（全隊共享，效果到下一層結束）"));
  }
}
function trialAccept(it) {   // 站滿法陣：開始困難波
  const c = G.room; it.gone = true; for (const q of G.pickups) if (q.trialQuit) q.gone = true;
  c.tw = 3; c.cleared = false; spawnWave(c, DATA.trial.hardWave);
  burst(it.x, it.y, "#ff5a3a", 40); G.shake = Math.max(G.shake, 8); SFX.door(); banner(_L("⚔ 試煉開始！門已鎖上，打倒所有菁英"));
}

// 抽樣完成後才分配位置。只修改這一波的座標，失敗時不留下半套移動。
G.waveGuard = (() => {
  let last = null;
  function arrange(c, start = 0) {
    const team = G.PL.filter(p => !p.down && rmOf(p) === c);
    const fresh = G.enemies.slice(start);
    if (!team.length || !fresh.length || c.type !== "normal" || !G.R.waveSafety || G.R.daily || G.R.modRun) return;
    const hazards = (G.pickups || []).filter(i => !i.gone && ["warn","fuse","ebomb"].includes(i.kind));
    const temps = (G.temps || []).filter(t => !t.gone && t.life > 0);
    const walls = new Set(temps.filter(t => t.kind === "icewall" || t.kind === "pwall").map(t => t.ty * RW + t.tx));
    const dist2 = (p,x,y) => {
      const dy = Math.abs(p.y-y);
      return (p.x-x)**2 + (c.wrapY ? Math.min(dy,VH-dy) : dy)**2;
    };
    // 從玩家腳下找連通區。上下相連的房間也從另一側量距。
    const seen = new Uint8Array(RW * RH), queue = [], spots = [];
    function visit(x,y) {
      if (c.wrapY) y = (y+RH)%RH;
      if (x<1 || x>=RW-1 || (!c.wrapY && (y<1 || y>=RH-1))) return;
      const i=y*RW+x, v=c.grid[y][x];
      if (seen[i] || walls.has(i) || v===1 || v===2 || v===3 || v===6) return;
      seen[i]=1; queue.push(i);
    }
    for (const p of team) visit(Math.max(1,Math.min(RW-2,Math.floor(p.x/T))),Math.max(0,Math.min(RH-1,Math.floor(p.y/T))));
    for (let n=0;n<queue.length;n++) {
      const tx=queue[n]%RW,ty=Math.floor(queue[n]/RW);
      visit(tx-1,ty);visit(tx+1,ty);visit(tx,ty-1);visit(tx,ty+1);
    }
    const doors=c.doors||{};
    for (let ty=2;ty<RH-2;ty++) for (let tx=2;tx<RW-2;tx++) {
      if (!seen[ty*RW+tx] || c.grid[ty][tx]!==0) continue;
      if (Math.abs(tx+.5-RW/2)<1 && ((doors.n && ty<4)||(doors.s && ty>=RH-4))) continue;
      if (Math.abs(ty+.5-RH/2)<1 && ((doors.w && tx<4)||(doors.e && tx>=RW-4))) continue;
      const x=(tx+.5)*T,y=(ty+.5)*T;
      const gap=Math.min(...team.map(p=>dist2(p,x,y)));
      spots.push({tx,ty,x,y,gap});
    }
    const free = (s,e) => waveCellFits(c.grid,s.tx,s.ty,e) &&
      !temps.some(t => (Math.max(0,Math.abs(s.tx-t.tx)-.5)**2+Math.max(0,Math.abs(s.ty-t.ty)-.5)**2)*T*T < e.r**2) &&
      !hazards.some(t => dist2(t,s.x,s.y)<((t.r||0)+e.r)**2);
    // 大型菁英與支援怪較難擺，優先選擇。四人分散時才逐級縮短距離。
    const order = fresh.slice().sort((a,b)=> Number(!!b.d.support)-Number(!!a.d.support) || b.r-a.r);
    for (const [radius,support] of [[170,220],[150,185],[125,150],[100,120]]) {
      const used=G.enemies.slice(0,start).filter(e=>!e.dead), moves=[];
      for (const e of order) {
        let best=null, cost=Infinity;
        for (const s of spots) {
          if (s.gap <= (e.d.support?support:radius)**2) continue;
          const d=dist2(e,s.x,s.y);
          if (d>=cost || !free(s,e) || used.some(p=>dist2(p,s.x,s.y)<(p.r+e.r)**2 || (p.x===s.x&&p.y===s.y))) continue;
          best=s; cost=d;
          if (!cost) break;
        }
        if (!best) break;
        used.push({x:best.x,y:best.y,r:e.r});moves.push({e,s:best});
      }
      if (moves.length!==order.length) continue;
      let shifted=0, min=Infinity;
      for (const {e,s} of moves) {
        if (e.x!==s.x || e.y!==s.y) shifted++;
        e.x=s.x;e.y=s.y;min=Math.min(min,s.gap);
      }
      last={radius,support,shifted,min:Math.floor(Math.sqrt(min)),count:fresh.length};
      return true;
    }
    last={failed:true,count:fresh.length};
    return false;
  }
  return {arrange,stats:()=>last};
})();
// ---------------------------------------------------------------- collision
function tileAt(x, y) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= RW || ty >= RH) return 1; return G.room.grid[ty][tx]; }
function isDoorTile(tx, ty) { return (ty === 0 || ty === RH - 1) && (tx === 9 || tx === 10) || (tx === 0 || tx === RW - 1) && (ty === 5 || ty === 6); }
// 12-07 二王的冰牆：放在 G.temps 裡（kind "icewall"，預警結束才變實心），連線會跟著暫時地板一起同步給房客
function iceAt(tx, ty) { const ts = G.temps; if (!ts) return null; for (let i = 0; i < ts.length; i++) { const t = ts[i]; if (t.tx === tx && t.ty === ty && (t.kind === "icewall" || t.kind === "pwall") && t.warn <= 0 && t.life > 0 && !t.gone) return t; } return null; }
function solidAt(tx, ty, mode) {
  if (G.room?.wrapY) ty = ((ty % RH) + RH) % RH;   // 12-15 失序世界・無限迴廊：上下邊界相連
  if (tx < 0 || ty < 0 || tx >= RW || ty >= RH) return mode !== "player";   // the player may step into the doorway edge
  const v = G.room.grid[ty][tx];
  if (G.temps && G.temps.length && iceAt(tx, ty)) return true;
  if (v === 0 && isDoorTile(tx, ty) && !(G.room.wrapY && (ty === 0 || ty === RH - 1)) && (mode !== "player" || locked())) return true;
  if (v === 6) return true;   // 12-04 Boss 房掩體：誰都過不去
  if (mode === "ghost") return v === 1;
  if (mode === "bullet") return v === 1 || v === 2;
  return v === 1 || v === 2 || v === 3;
}
function hits(x, y, r, mode) {
  for (let ty = Math.floor((y - r) / T); ty <= Math.floor((y + r) / T); ty++) for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) {
    if (!solidAt(tx, ty, mode)) continue;
    const nx = clamp(x, tx * T, tx * T + T), ny = clamp(y, ty * T, ty * T + T);
    if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
  }
  return false;
}
// 12-03 修 GitHub issue #1（角色在牆角卡住、往某些方向走不動）：角色已經有一點陷進牆裡時（被擊退、翻滾、門在身上關起來），
// 以前任何還會碰到牆的移動都被擋，連往外走都不行。現在玩家移動前先「推回最近的空地」，之後照原本的規則走。
function unstick(o, mode) {
  for (let it = 0; it < 4; it++) {
    let moved = false;
    for (let ty = Math.floor((o.y - o.r) / T); ty <= Math.floor((o.y + o.r) / T); ty++) for (let tx = Math.floor((o.x - o.r) / T); tx <= Math.floor((o.x + o.r) / T); tx++) {
      if (!solidAt(tx, ty, mode)) continue;
      const nx = clamp(o.x, tx * T, tx * T + T), ny = clamp(o.y, ty * T, ty * T + T), d2 = (o.x - nx) ** 2 + (o.y - ny) ** 2;
      if (d2 >= o.r * o.r) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (o.r - d) / d + 0.01; o.x += (o.x - nx) * k; o.y += (o.y - ny) * k; }
      else {   // 圓心在格子裡：從最近的那一邊推出去
        const l = o.x - tx * T, rr = tx * T + T - o.x, u = o.y - ty * T, b = ty * T + T - o.y, m = Math.min(l, rr, u, b);
        if (m === l) o.x = tx * T - o.r - 0.01; else if (m === rr) o.x = tx * T + T + o.r + 0.01; else if (m === u) o.y = ty * T - o.r - 0.01; else o.y = ty * T + T + o.r + 0.01;
      }
      moved = true;
    }
    if (!moved) return;
  }
}
// 12-04 主人：玩家有時卡在房間最上面（尤其左邊）只能左右走。原因：站在門口時門剛好鎖上（房間有怪），角色卡在門框格子裡，
// 或被 unstick 往外推到房間外面（y<0），之後上下都會撞到門框。修法：角色在外框那一圈（門口沒開的地方）就直接推回房間裡面。
function pushInside(o) {
  const r = o.r ?? 12, open = (tx, ty) => !solidAt(tx, ty, "player");
  if (G.room?.wrapY) { /* 12-15 無限迴廊：上下不推回 */ } else if (o.y < T && !(open(9, 0) && o.x > 9 * T && o.x < 11 * T)) o.y = T + r + 0.5;
  else if (o.y > (RH - 1) * T && !(open(9, RH - 1) && o.x > 9 * T && o.x < 11 * T)) o.y = (RH - 1) * T - r - 0.5;
  if (o.x < T && !(open(0, 5) && o.y > 5 * T && o.y < 7 * T)) o.x = T + r + 0.5;
  else if (o.x > (RW - 1) * T && !(open(RW - 1, 5) && o.y > 5 * T && o.y < 7 * T)) o.x = (RW - 1) * T - r - 0.5;
}
function move(o, dx, dy, mode) {
  if (mode === "player") pushInside(o);
  if (mode === "player" && hits(o.x, o.y, o.r, mode)) unstick(o, mode);
  let hitW = false;
  if (!hits(o.x + dx, o.y, o.r, mode)) o.x += dx; else hitW = true;
  if (!hits(o.x, o.y + dy, o.r, mode)) o.y += dy; else hitW = true;
  if (G.room?.anom) anomPost(o);   // 12-15 失序世界：迴廊換邊、裂縫傳送
  return hitW;
}
// 彈幕密集時先排除落在碰撞圓外接方形之外的物件。邊界照原本的 Math.hypot 和嚴格小於判定。
function hitCircle(a, b, radius) {
  const dx = a.x - b.x;
  if (Math.abs(dx) >= radius) return false;
  const dy = a.y - b.y;
  return Math.abs(dy) < radius && Math.hypot(dx, dy) < radius;
}
function distSq(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy;
}
function los(a, b) { const n = Math.ceil(dist(a, b) / 16); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; const v = tileAt(x, y); if (v === 1 || v === 2 || v === 6) return false; } return true; }

// ---------------------------------------------------------------- combat
function weapon() { return DATA.weapons[G.P.weapons[G.P.wi]]; }
// 12-16 傷害統計：武器物件 → 武器 id（子彈／斬擊／雷射帶 wid，06c damageEnemy 依它分武器記傷害）
let WKEY = null;
function wkey(w) { if (!WKEY) { WKEY = new Map(); for (const k in DATA.weapons) WKEY.set(DATA.weapons[k], k); } return WKEY.get(w) || "_etc"; }
// 11-30 黏性瞄準：上一個目標還活著、看得到、距離沒超過最近敵人的 1.35 倍，就繼續打它（不會在兩隻怪之間一直換）
const aimLock = new WeakMap();
function nearestEnemy() {
  let best = null, nearest = null, visibleDist = 1e9, nearDist = 1e9;
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0) continue;
    const d = dist(G.P, e);
    if (d < nearDist) { nearDist = d; nearest = e; }
    if (d < visibleDist && los(G.P, e)) { visibleDist = d; best = e; }
  }
  if (!best) return nearest;
  const k = aimLock.get(G.P);
  if (k && k !== best && !k.dead && !(k.spawn > 0) && G.enemies.includes(k) && dist(G.P, k) < visibleDist * 1.35 && los(G.P, k)) best = k;
  aimLock.set(G.P, best);
  return best;
}
function shoot(dt) {
  G.P.fireT -= dt;
  const want = !!G.P.inp.fire;
  const w = weapon();
  if (w.spinup) G.P.spin = want ? Math.min(1.5, G.P.spin + dt) : Math.max(0, G.P.spin - dt * 2);
  if (!want || G.P.fireT > 0 || G.P.rollT > 0) return;
  G.P.fireT = 1 / (w.rate * G.P.rateMul * (w.spinup ? 1 + (w.spinup - 1) * G.P.spin / 1.5 : 1) * (G.P.curseT > 0 ? 0.6 : 1) * lastK(G.P));   /* 12-07 背水一戰：殘血射速加成 */
  if (G.R?.mana && !manaPay(w)) { echoBolt(); return; }   // 12-01 藍量模式：每次攻擊扣 MP；12-05 不夠就自動改射免費的殘響彈
  G.P.grazeMul=1+.5*(G.P.charge||0);G.P.charge=0;
  const fs = G.P.char === "firex" && G.P.skillT > 0;
  // 11-30 被藤蔓纏住時：藤蔓就貼在身上，子彈從身前射出會打不到 → 改成每一發直接打在藤蔓上（任何武器都算掙扎）
  if (G.P.grabId) { const v = G.enemies.find((q) => q.id === G.P.grabId && !q.dead); if (v) { damageEnemy(v, (w.dmg || 4) * G.P.dmgMul * (fs ? 2 : 1), false, true, { wid: wkey(w) }); burst(v.x, v.y, w.color, 5); return; } }
  if (G.forge?.attack(G.P,w,pBuff()*(fs?2:1))) return;
  if (w.jump) { startJump(G.P, w); return; }   /* 12-04 神器•反重力推進器 */
  if (w.portal) { firePortal(w); return; }   /* 12-04 神器•傳送槍 */
  if (w.bh) { fireBhole(w); return; }   /* 12-05 神器•引力干涉炮 */
  if (w.wall) { fireWall(w); return; }   /* 12-07 神器•違建槍 */
  if (w.melee) { slashAll(w); if (fs) slashAll(w); return; }
  if (w.orbit) { if (G.P.orbT > 0) { G.P.fireT = 0.2; return; } castOrbs(w, fs); return; }
  if (w.laser && G.P.orbit) { spinStart("beam", w, G.P.aim, (1 + G.P.extraShots) * (fs ? 2 : 1), 1); G.shake = Math.max(G.shake, 3); beep(1400, 0.09, "sawtooth", 0.035, -900); return; }   /* 12-07 環星儀：激光繞身掃一圈 */
  if (w.laser) { const n = (1 + G.P.extraShots) * (fs ? 2 : 1); for (let i = 0; i < n; i++) fireLaser(w, G.P.aim + (i - (n - 1) / 2) * 0.07); G.shake = Math.max(G.shake, 3); return; }
  if (w.shuriken) { throwShuriken(w, (1 + G.P.extraShots) * (fs ? 2 : 1)); return; }
  const n = (w.count + G.P.extraShots + ((G.P.enMulti ?? 0) > 0 && Math.random() < G.P.enMulti ? 1 : 0)) * (fs ? 2 : 1), baseA = G.P.aim;   // 12-13 附魔「多重射擊」：機率多 1 發
  let six = null; if (w.six) { G.P.sixN = ((G.P.sixN || 0) + 1) % w.six.n; if (G.P.sixN === 0) six = w.six; }   /* 12-07 六響左輪：每 n 發的最後一發是爆炸大子彈 */
  for (let i = 0; i < n; i++) {
    let a = baseA;
    if (w.fan) a += (i - (n - 1) / 2) * w.fan; else if (n > 1) a += (i - (n - 1) / 2) * (w.spread > 0.2 ? w.spread / n : 0.12);
    a += (Math.random() - 0.5) * w.spread;
    const crit = (!!G.R?.allCrit || Math.random() < G.P.crit), buff = pBuff();
    const nb = { x: G.P.x + Math.cos(baseA) * 18, y: G.P.y + Math.sin(baseA) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size * G.P.sizeMul * (six ? six.size : 1), dmg: w.dmg * G.P.dmgMul * buff * (crit ? (G.P.critMul ?? 2) : 1) * (six ? six.dmg : 1), crit,
      own: "p", life: w.range / w.speed, pierce: (w.pierce ?? 0) + G.P.pierce, bounce: G.P.bounce + (w.bounceW ?? 0), chain: w.chain ?? 0, ignite: !!w.ignite, chill: w.chill ?? 0, homing: (w.homing ?? 0) + G.P.homing, blast: ((w.blast ?? 0) + (six ? six.blast : 0)) * areaK(), color: six ? "#ff7a3a" : w.color, hit: new Set(), pp: G.P, wid: wkey(w) };
    G.variety?.evolve(G.P,nb);
    if (G.P.orbit) orbify(nb, w, i, n);   /* 12-07 環星儀 */
    G.bullets.push(nb);
  }
  for (let i = 0; i < 3; i++) G.parts.push({ x: G.P.x + Math.cos(baseA) * 20, y: G.P.y + Math.sin(baseA) * 20, vx: Math.cos(baseA + (Math.random() - 0.5)) * 120, vy: Math.sin(baseA + (Math.random() - 0.5)) * 120, life: 0.12, c: w.color, s: 3 });
  if (six) { G.texts.push({ x: G.P.x, y: G.P.y - 34, t: _L("第六發！"), c: "#ff9a5a", life: 0.5 }); beep(180, 0.12, "square", 0.05, -90); G.shake = Math.max(G.shake, 4); }
  if (G.R.modRun && G.P === G.ME) modFire("fire", { who: "player" });   /* 12-04 積木模組「每開 N 槍」 */
  SFX.shoot(); if (CTRL.feel) G.P.recoil = DATA.feel.shoot.recoil; if (CTRL.feel && G.P === G.ME) G.shake = Math.max(G.shake, DATA.feel.shoot.shake);   /* 12-03 打擊感：開槍後座力 */
}
// 12-07 遺物「環星儀」（主人設計）：射出的子彈不往前飛，改成繞著玩家轉圈。b.orb＝{ a 目前角度, r 目前半徑, R 目標半徑, w 轉速（弧度／秒）, lap 這一圈轉了多少 }
// 一次射好幾發（霰彈、三向、分光稜鏡）就平均排成一圈；撞牆照樣消失（有回彈彈簧就反過來轉）；有穿透的每轉滿一圈可以再打同一隻；
// 尋蹤之眼＝半徑會自動貼向附近的敵人。神器（傳送槍、黑洞、推進器）不受影響。數值在 DATA.orbit。
function orbify(b, w, i = 0, n = 1) {
  const O = DATA.orbit, P = G.P, a = P.aim + (n > 1 ? i * TAU / n : 0);
  const R = clamp((w.range || 700) * O.rK, O.rMin, O.rMax) * (1 + (Math.random() - 0.5) * Math.min(0.5, w.spread || 0) * 0.8);
  b.x = P.x + Math.cos(a) * 18; b.y = P.y + Math.sin(a) * 18;
  b.orb = { a, r: 18, R, w: clamp((w.speed || 400) / R, O.wMin, O.wMax), lap: 0 };
  b.life *= O.life + O.lifePer * P.orbit;
  return b;
}
function orbStep(b, dt) {
  if (b.orb.eid != null) { ghostOrbStep(b, dt); return; }   // 12-09 幽幽之王的環星儀子彈：繞著它轉
  const o = b.orb, p = b.pp ?? G.ME, d = Math.max(dt, 1e-3);
  o.a += o.w * dt; o.lap += Math.abs(o.w) * dt; if (o.lap >= TAU) { o.lap -= TAU; b.hit.clear(); }
  let R = o.R, v = 400;
  if (b.homing) { let best = null, bd = 1e9; for (const e of G.enemies) { if (e.dead || e.spawn > 0 || b.hit.has(e)) continue; const de = dist(p, e); if (de > o.R * 2.2 + e.r) continue; const q = Math.abs(de - o.r); if (q < bd) { bd = q; best = de; } } if (best !== null) { R = clamp(best, 30, o.R * 2.2); v = 60 + 50 * b.homing; } }
  o.r += clamp(R - o.r, -v * dt, v * dt);
  b.vx = (p.x + Math.cos(o.a) * o.r - b.x) / d; b.vy = (p.y + Math.sin(o.a) * o.r - b.y) / d;
}
// 12-09 幽幽之王吸收了環星儀：它的子彈繞著它轉（它走到哪跟到哪）；它不在了就照原本的方向直直飛出去。吸了尋蹤之眼＝半徑會貼向最近的玩家
function ghostOrbStep(b, dt) {
  const o = b.orb, c = G.enemies.find((q) => q.id === o.eid && !q.dead), d = Math.max(dt, 1e-3);
  if (!c) { const a = o.a + Math.sign(o.w || 1) * Math.PI / 2; b.vx = Math.cos(a) * o.v; b.vy = Math.sin(a) * o.v; b.orb = null; return; }
  o.a += o.w * dt;
  let R = o.R, v = o.v;
  if (b.homing) { let best = null; for (const q of G.PL) { if (q.down || !here(q)) continue; const dq = dist(c, q); if (best === null || dq < best) best = dq; } if (best !== null) { R = clamp(best, 30, o.R * 2.2); v = 60 + 50 * b.homing; } }
  o.r += clamp(R - o.r, -v * dt, v * dt);
  b.vx = (c.x + Math.cos(o.a) * o.r - b.x) / d; b.vy = (c.y + Math.sin(o.a) * o.r - b.y) / d;
}
// 12-07 環星儀＋近戰／激光：攻擊不是只打前面，而是繞著玩家轉一整圈（DATA.orbit.spin 秒）。
// 近戰每一小段都用 slash() 掃過去（所以照樣斬子彈、反彈子彈、打箱子）；每把刀自己記打過誰，同一刀轉一圈每隻怪只中一次。
function spinStart(kind, w, aim, n, mul) {
  const P = G.P, L = P.spins || (P.spins = []);
  L.push({ kind, wid: P.weapons[P.wi], a0: aim, t: 0, dir: kind === "melee" ? ((P.swingN & 1) ? 1 : -1) : 1, n, mul, hits: Array.from({ length: n }, () => new Set()), cut: 0 });
  if (L.length > 6) L.shift();
}
function tickSpins(p, dt) {   // global P === p here (called from updatePlayer)
  const L = p.spins; if (!L?.length) return; const dur = DATA.orbit.spin;
  for (const s of L) {
    const w = DATA.weapons[s.wid], t0 = s.t; s.t = Math.min(dur, s.t + dt);
    if (!w) { s.t = dur; continue; }
    const da = TAU * (s.t - t0) / dur, steps = Math.max(1, Math.ceil(da / 0.5));
    for (let k = 1; k <= steps; k++) {
      const a = s.a0 + s.dir * TAU * (t0 + (s.t - t0) * k / steps) / dur;
      for (let i = 0; i < s.n; i++) { if (s.kind === "melee") s.cut += slash(w, a + i * TAU / s.n, s.hits[i], s.mul, 0.9); else beamSweep(w, a + i * TAU / s.n, da / steps, s.hits[i], k === steps); }
    }
    if (s.t >= dur && s.cut) G.texts.push({ x: p.x, y: p.y - 26, t: p.reflectCut || p.bounce > 0 ? _L`反彈 ${s.cut} 發` : _L`斬斷 ${s.cut} 發`, c: "#7affff", life: 0.6 });
  }
  p.spins = L.filter((s) => s.t < dur);
}
// 激光繞身掃：這一小段掃過的扇形（角度 a 往回 da）裡的敵人各中一次；牆會擋（有貫穿之針就不擋，Boss 房掩體照擋）
function beamPathOpen(p, e, d) {
  for (let step = 8; step < d; step += 8) {
    const tx = Math.floor((p.x + (e.x - p.x) * step / d) / T);
    const ty = Math.floor((p.y + (e.y - p.y) * step / d) / T);
    if (p.pierce > 0 ? G.room.grid[ty]?.[tx] === 6 : solidAt(tx, ty, "bullet")) return false;
  }
  return true;
}
function beamSweep(w, a, da, hit, draw) {
  const P = G.P, len = DATA.orbit.beamLen * areaK(), width = w.width * (P.beamMul ?? 1) * (P.sizeMul || 1), c = Math.cos(a), s = Math.sin(a);
  for (const e of [...G.enemies]) {
    if (e.dead || e.spawn > 0 || hit.has(e)) continue; const d = dist(P, e); if (d > len + e.r) continue;
    let q = Math.atan2(e.y - P.y, e.x - P.x) - (a - da / 2); q = Math.atan2(Math.sin(q), Math.cos(q));
    if (Math.abs(q) > da / 2 + (e.r + width / 2) / Math.max(d, 1)) continue;
    // 穿透仍受王房掩體阻擋。掃到的目標和畫出的光束共用相同的擋牆條件。
    if (!beamPathOpen(P, e, d)) continue;
    hit.add(e); const pd = pDmgBase(w); damageEnemy(e, +pd[0] * (P.beamDmg ?? 1), !!pd[1], true, { ignite: false, wid: wkey(w) });
  }
  if (!draw) return;
  let L = 0; while (L < len) {
    const tx = Math.floor((P.x + c * (L + 8)) / T), ty = Math.floor((P.y + s * (L + 8)) / T);
    if (solidAt(tx, ty, "bullet") && !(P.pierce > 0 && G.room.grid[ty]?.[tx] !== 6)) { if (G.room.grid[ty]?.[tx] === 2) { const k = tx + "," + ty; G.room.crateHp[k] = (G.room.crateHp[k] ?? 6) - w.dmg * P.dmgMul; if (G.room.crateHp[k] <= 0) breakCrate(tx, ty); } break; }
    L += 8;
  }
  G.lines.push({ x0: Math.round(P.x + c * 14), y0: Math.round(P.y + s * 14), x1: Math.round(P.x + c * Math.max(14, L)), y1: Math.round(P.y + s * Math.max(14, L)), life: 0.14, c: w.color, w: Math.round(width) });
}
// 12-04 神器•傳送槍：一次只射一發（不吃分裂、穿透、反彈），子彈停下來的地方開傳送門（最多兩個，舊的消失）；怪物走進一個門就被送到另一個（每隻 1.2 秒冷卻、不受傷；Boss 不會被送）
function firePortal(w) {
  const a = G.P.aim; G.bullets.push({ x: G.P.x + Math.cos(a) * 18, y: G.P.y + Math.sin(a) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size, dmg: 0, crit: false, own: "p", life: w.range / w.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: w.color, hit: new Set(), pp: G.P, portal: true });
  SFX.shoot();
}
function makePortal(x, y, pp) {
  const L = G.portals || (G.portals = []);
  x = clamp(x, T + 16, VW - T - 16); y = clamp(y, T + 16, VH - T - 16);
  L.push({ x, y, t: 0, pp }); if (L.length > 2) L.shift();
  burst(x, y, L.length === 2 ? "#ffa040" : "#7a9aff", 18);
}
function portalTick(dt) {
  const L = G.portals; if (!L?.length) return; for (const p of L) p.t += dt; if (L.length < 2) return;
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0 || e.boss) continue; e.ptCd = (e.ptCd ?? 0) - dt; if (e.ptCd > 0) continue;
    for (let i = 0; i < 2; i++) { const a = L[i], b = L[1 - i]; if (Math.hypot(e.x - a.x, e.y - a.y) < 18 + (e.r ?? 12) * 0.6) { e.x = b.x; e.y = b.y; e.ptCd = 1.2; artHit(e, a.pp ?? b.pp); burst(a.x, a.y, "#7a9aff", 10); burst(b.x, b.y, "#ffa040", 10); G.texts.push({ x: b.x, y: b.y - (e.r ?? 12) - 12, t: _L("送啦"), c: "#d8c8ff", life: 0.9 }); break; } }
  }
  // 12-05 主人：玩家和隊友也能走傳送門。傳過去之後要先走出那個門的範圍才能再傳（不然站著會來回彈）；在空中（推進器）不傳
  for (const p of G.PL) {
    if (p.down || p.jumpT > 0 || !here(p)) continue; const R = 18 + (p.r ?? 12) * 0.6;
    const inIdx = L.findIndex((q) => Math.hypot(p.x - q.x, p.y - q.y) < R);
    if (inIdx < 0) { p.ptLock = false; continue; }
    if (p.ptLock) continue;
    const a = L[inIdx], b = L[1 - inIdx], pr = p.r ?? 12; let to = [b.x, b.y];
    if (hits(b.x, b.y, pr, "player")) { to = null; for (let s = 6; s <= 40 && !to; s += 6) for (let k = 0; k < 8; k++) { const x = b.x + Math.cos(k * Math.PI / 4) * s, y = b.y + Math.sin(k * Math.PI / 4) * s; if (!hits(x, y, pr, "player")) { to = [x, y]; break; } } }   // 門開在牆邊：找旁邊的空地，不會卡進牆
    if (!to) continue;
    p.x = to[0]; p.y = to[1]; p.ptLock = true;
    burst(a.x, a.y, "#7a9aff", 12); burst(b.x, b.y, "#ffa040", 12); beep(880, 0.08, "sine", 0.05, 1400);
    G.texts.push({ x: b.x, y: b.y - (p.r ?? 12) - 14, t: _L("咻～"), c: "#d8c8ff", life: 0.8 });
  }
}
// 12-05 神器•引力干涉炮（主人設計）：黑洞彈打到敵人或牆（或飛到盡頭）就開一個黑洞，場上最多一個（開新的舊的會散掉）。
// 黑洞把附近的怪物和怪物子彈吸進去：子彈吸到中心就消失，怪物被吸住後在裡面轉圈（不能動、不能攻擊、沒有接觸傷害），
// 黑洞頭上紅色小字「轉轉回收中！」。不造成傷害、Boss 不受影響；黑洞消失時把怪物放出來。
function fireBhole(w) {
  const a = G.P.aim; G.bullets.push({ x: G.P.x + Math.cos(a) * 18, y: G.P.y + Math.sin(a) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size, dmg: 0, crit: false, own: "p", life: w.range / w.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: w.color, hit: new Set(), pp: G.P, bhole: true });
  SFX.shoot(); beep(140, 0.18, "sawtooth", 0.04, -60);
}
// 12-07 神器•違建槍（主人選的）：子彈停下來的那一格蓋一面臨時的牆（放在 G.temps，kind "pwall"，連線跟著暫時地板同步）。
// 牆擋怪物、擋敵人子彈、也擋自己的子彈；敵人子彈每打一下扣 1 hp，hp 歸零或時間到就塌。場上最多 wall.max 面（再蓋就拆最舊的）；
// 打在自己蓋的牆上＝補強（時間和耐久回滿）。不造成傷害；蓋在怪物身上時把怪推到旁邊（13_update.js 預警結束那一刻）。
function fireWall(w) {
  const a = G.P.aim; G.bullets.push({ x: G.P.x + Math.cos(a) * 18, y: G.P.y + Math.sin(a) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size, dmg: 0, crit: false, own: "p", life: w.range / w.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: w.color, hit: new Set(), pp: G.P, wall: true });
  SFX.shoot(); beep(240, 0.08, "square", 0.04, -60);
}
function wallFall(t, why) { t.life = 0; t.warn = 0; t.gone = true; const x = t.tx * T + 20, y = t.ty * T + 20; burst(x, y, "#e88464", 12); burst(x, y, "#c8c0b0", 6); if (why) G.texts.push({ x, y: y - 26, t: why, c: "#ffcf6a", life: 0.8 }); }
function makeWall(x, y) {
  const W = DATA.weapons.wallgun.wall, tx = Math.floor(x / T), ty = Math.floor(y / T), gx = tx * T + 20, gy = ty * T + 20;
  const old = G.temps.find((t) => t.kind === "pwall" && t.tx === tx && t.ty === ty && !t.gone && t.life > 0);
  if (old) { old.life = W.life; old.hp = old.hp0; burst(gx, gy, "#ffcf6a", 6); G.texts.push({ x: gx, y: gy - 26, t: _L("補強"), c: "#ffcf6a", life: 0.6 }); beep(200, 0.06, "square", 0.03, 40); return; }   /* 打在自己蓋的牆上＝補強回全新（12-07 實測：原本是拆掉，按住連射會蓋了又拆一直閃） */
  const v = G.room.grid[ty]?.[tx];
  if (tx < 1 || ty < 1 || tx > RW - 2 || ty > RH - 2 || v === undefined || v === 1 || v === 2 || v === 3 || v === 6 || G.temps.some((t) => t.kind === "icewall" && t.tx === tx && t.ty === ty && t.life > 0)) { G.texts.push({ x: gx, y: gy - 20, t: _L("這裡不能蓋"), c: "#aaa", life: 0.7 }); return; }
  const mine = G.temps.filter((t) => t.kind === "pwall" && !t.gone); while (mine.length >= W.max) wallFall(mine.shift(), "");
  G.temps = G.temps.filter((t) => !(t.tx === tx && t.ty === ty)); G.temps.push({ tx, ty, kind: "pwall", warn: W.warn, life: W.life, hp: W.hp, hp0: W.hp });
  burst(gx, gy, "#e88464", 14); G.texts.push({ x: gx, y: gy - 26, t: DATA.weapons.wallgun.note, c: "#ff5a4a", life: 1.1 }); beep(120, 0.12, "square", 0.05, -30);
}
function bhRelease(h) { for (const e of G.enemies) if (e.bh === h) { e.bh = null; e.kbT = 0; burst(e.x, e.y, "#b070ff", 6); } }
function makeBhole(x, y, pp) {
  const B = DATA.weapons.gravcannon.bh; x = clamp(x, T + 16, VW - T - 16); y = clamp(y, T + 16, VH - T - 16);
  const L = G.bholes || (G.bholes = []); while (L.length) bhRelease(L.shift());
  L.push({ x, y, t: 0, life: B.life, txtT: 0, pp }); burst(x, y, "#7a3aff", 22); G.shake = Math.max(G.shake, 4); beep(90, 0.35, "sine", 0.06, -40);
}
function bholeTick(dt) {
  const L = G.bholes; if (!L?.length) return; const B = DATA.weapons.gravcannon.bh;
  for (let i = L.length - 1; i >= 0; i--) {
    const h = L[i]; h.t += dt; h.life -= dt;
    if (h.life <= 0) { bhRelease(h); burst(h.x, h.y, "#c8a0ff", 26); L.splice(i, 1); continue; }
    let held = 0;
    for (const e of G.enemies) {
      if (e.dead || e.spawn > 0 || e.boss) continue;
      if (e.bh === h) {   // 在黑洞裡轉圈：半徑慢慢縮到 B.orbit，轉速越轉越快
        held++; e.bhA = (e.bhA ?? 0) + dt * (4 + Math.min(4, h.t)); e.bhR = Math.max(B.orbit, (e.bhR ?? B.orbit) - 60 * dt);
        e.x = h.x + Math.cos(e.bhA) * e.bhR; e.y = h.y + Math.sin(e.bhA) * e.bhR * 0.75; continue;
      }
      if (e.bh) continue;
      const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy);
      if (d < B.catch + (e.r ?? 12) * 0.5) { e.bh = h; e.bhA = Math.atan2(-dy, -dx); e.bhR = d; e.kbT = 0; artHit(e, h.pp); burst(e.x, e.y, "#b070ff", 8); continue; }
      if (d < B.pull) { const k = (1 - d / B.pull) * 0.7 + 0.3, s = B.force * k * dt / (d || 1); move(e, dx * s, dy * s, e.d.ghost ? "ghost" : "walk"); }
    }
    for (const b of G.bullets) {   // 怪物的子彈：往黑洞彎過去，到中心就被吞掉
      if (b.own !== "e" || b.life <= 0) continue; const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy);
      if (d < B.eat) { b.life = 0; if (Math.random() < 0.4) G.parts.push({ x: h.x, y: h.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.25, c: "#d8b8ff", s: 2 }); continue; }
      // 12-06 主人：吸子彈範圍大三倍（bulletR）、吸力更強：直接把子彈的方向往黑洞轉（越近轉越快），不會繞圈逃掉
      if (d < B.bulletR) { const k = 0.35 + 0.65 * (1 - d / B.bulletR), va = Math.atan2(b.vy, b.vx), ta = Math.atan2(dy, dx), sp = Math.hypot(b.vx, b.vy) || 1; let da = ta - va; da = Math.atan2(Math.sin(da), Math.cos(da)); const turn = Math.sign(da) * Math.min(Math.abs(da), B.bulletTurn * k * dt), na = va + turn; b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; b.life = Math.max(b.life, d / sp + 0.2); }
    }
    if (Math.random() < 0.5) { const a = Math.random() * TAU, r = B.pull * (0.6 + Math.random() * 0.4); G.parts.push({ x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.6, vy: -Math.sin(a) * r * 1.6, life: 0.55, c: Math.random() < 0.5 ? "#9a6aff" : "#3a1a6a", s: 2 }); }
    h.txtT -= dt; if (held && h.txtT <= 0) { h.txtT = 0.9; G.texts.push({ x: h.x, y: h.y - 40, t: _L("轉轉回收中！"), c: "#ff4a4a", life: 0.85 }); }
  }
}
// 12-04 神器•反重力推進器：往移動方向（沒在移動就往瞄準方向）跳 210 像素，找得到空地才落；0.55 秒在空中、不會被打、穿過牆和怪
function startJump(P, w) {
  const m = Math.hypot(P.inp.mx || 0, P.inp.my || 0), a = m > 0.2 ? Math.atan2(P.inp.my, P.inp.mx) : P.aim, r = P.r ?? 12;
  let to = null;
  for (let s = w.jump; s >= 0; s -= 10) { const x = clamp(P.x + Math.cos(a) * s, T + r + 2, VW - T - r - 2), y = clamp(P.y + Math.sin(a) * s, T + r + 2, VH - T - r - 2); if (!hits(x, y, r, "player")) { to = [x, y]; break; } }
  if (!to) to = [P.x, P.y];
  const jd = w.jumpDur ?? 0.55;   /* 12-07 主人：跳得不夠高也不夠遠 → 距離 210→400、高度 60→120、滯空 0.55→0.7 秒（數值在 data.js jetpack） */
  Object.assign(P, { jumpT: jd, jumpDur: jd, jx0: P.x, jy0: P.y, jx1: to[0], jy1: to[1] });
  burst(P.x, P.y + 10, "#5ad8ff", 14); SFX.shoot();
}
function jumpTick(P, dt) {
  P.jumpT -= dt; const k = 1 - Math.max(0, P.jumpT) / (P.jumpDur || 0.55);
  P.x = P.jx0 + (P.jx1 - P.jx0) * k; P.y = P.jy0 + (P.jy1 - P.jy0) * k;
  if (Math.random() < 0.7) G.parts.push({ x: P.x + (Math.random() - 0.5) * 8, y: P.y + 8, vx: 0, vy: 50, life: 0.3, c: Math.random() < 0.5 ? "#5ad8ff" : "#ffd25a", s: 3 });
  if (P.jumpT <= 0) { P.jumpT = 0; P.x = P.jx1; P.y = P.jy1; burst(P.x, P.y + 10, "#9adfff", 18); G.shake = Math.max(G.shake, 6); for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - P.x, e.y - P.y) < (DATA.weapons.jetpack.landR ?? 64) + (e.r ?? 12)) artHit(e, P); G.texts.push({ x: P.x, y: P.y - 34, t: _L("牛頓起床"), c: "#9adfff", life: 1.2 }); }
}
function jumpH(P) { return P?.jumpT > 0 ? Math.sin(Math.PI * (1 - P.jumpT / (P.jumpDur || 0.55))) * (DATA.weapons.jetpack.jumpH ?? 60) : 0; }
// 11-29 光劍: arc slash in front of the player; hits every enemy in the arc once and cuts enemy bullets
// 11-30 owner: every relic works on every weapon and keeps stacking (endless). Shared helpers:
// 12-01 藍量模式：這次攻擊要幾點 MP（連射武器每 3 發扣 1、激光 2、光球／手裡劍 3）；節能核心 15% 不扣
function manaCost(w) { const C = DATA.mana.cost; return w.laser ? C.laser : w.orbit || w.shuriken ? C.cast : !w.melee && w.rate >= DATA.mana.rapidRate ? C.rapid : C.normal; }
function manaPay(w) {
  const c = manaCost(w);
  if ((G.P.mp ?? 0) + 1e-9 < c) return false;   // 12-05 主人：沒 MP 不再用血透支（新手最容易被搞死），改射殘響彈（echoBolt）＋站著冥想回藍
  if (false) {   // 舊的血透支（保留程式碼，不再使用）
    const B = DATA.mana.blood;
    if (G.P.hp > B.minHp) {
      G.P.bloodMp = (G.P.bloodMp ?? 0) + c;
      if (G.P.bloodMp + 1e-9 >= B.mpPerHp) { G.P.bloodMp -= B.mpPerHp; G.P.hp = Math.max(B.minHp, G.P.hp - 1); G.texts.push({ x: G.P.x, y: G.P.y - 34, t: _L("🩸 透支 -1❤"), c: "#ff6a8a", life: 0.9 }); burst(G.P.x, G.P.y, "#c02040", 8); beep(110, 0.05, "sawtooth", 0.03); }
      if (!G.P.noMpT || performance.now() - G.P.noMpT > 2500) { G.P.noMpT = performance.now(); G.texts.push({ x: G.P.x, y: G.P.y - 50, t: _L`🩸 沒 MP，正在用血透支（每 ${B.mpPerHp} MP 扣 1 血）`, c: "#ff9ab0", life: 1.3 }); }
      return true;
    }
    G.P.fireT = 0.3; if (!G.P.noMpT || performance.now() - G.P.noMpT > 1200) { G.P.noMpT = performance.now(); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L("💧 沒 MP、血也不夠透支！用身體撞怪（撞中回 MP）"), c: "#7ab8ff", life: 1.1 }); beep(140, 0.06, "square", 0.03); } return false; }
  if (!(G.P.thrift > 0 && Math.random() < G.P.thrift)) G.P.mp = Math.max(0, G.P.mp - c);
  return true;
}
// 12-05 藍量模式：沒 MP 時的免費殘響彈（傷害約手槍的 45%、射速慢），保證任何時候都打得出去
function echoBolt() {
  const E = DATA.mana.echo, a = G.P.aim;
  G.P.fireT = Math.max(G.P.fireT, 1 / E.rate);
  const eb = { x: G.P.x + Math.cos(a) * 16, y: G.P.y + Math.sin(a) * 16, vx: Math.cos(a) * E.speed, vy: Math.sin(a) * E.speed, r: 5, dmg: E.dmg * G.P.dmgMul, crit: false, own: "p", life: E.range / E.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0.5, blast: 0, color: "#7ab8ff", hit: new Set(), pp: G.P };
  if (G.P.orbit) orbify(eb, { range: E.range, speed: E.speed, spread: 0 });   /* 12-07 環星儀：殘響彈也繞著轉 */
  G.bullets.push(eb);
  if (!G.P.noMpT || performance.now() - G.P.noMpT > 3000) { G.P.noMpT = performance.now(); G.texts.push({ x: G.P.x, y: G.P.y - 34, t: _L("💧 沒 MP：改射殘響彈　站著不動可以冥想回藍"), c: "#7ab8ff", life: 1.4 }); }
}
// 12-07 遺物「背水一戰」：lastK＝殘血時的射速倍率（殘血的判定在 06c_damage.js lowHpP）
function lastK(p) { return p.laststand > 0 && lowHpP(p) ? 1 + DATA.amp.laststand.rate * p.laststand : 1; }
function pBuff() { return (G.P.grazeMul??1)*(G.P.buffT > 0 ? 1 + 0.5 * Math.max(1, +G.P.rollBuff || 0) : 1) * (G.P.char === "walker" && G.P.skillT > 0 ? 1.1 : 1); }
function areaK() { return 1 + 0.5 * ((G.P.sizeMul || 1) - 1); }   // gentler growth for explosions / zap reach / orbit ring (巨彈模組 adds 0.5 to sizeMul each)
function meleeR(w, p = G.P) { return w.melee * (p.sizeMul || 1) * (p.meleeMul ?? 1); }
function meleeArc(w, p = G.P) { return Math.min(TAU, w.arc * (1 + 0.15 * ((p.sizeMul || 1) - 1))); }
// turn angle a toward the nearest live enemy within reach if it is inside maxTurn radians (尋蹤之眼 for laser / melee)
function seekAim(a, reach, maxTurn) {
  let best = null, bd = 1e9;
  for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; const d = dist(G.P, e); if (d > reach + e.r) continue; let da = Math.atan2(e.y - G.P.y, e.x - G.P.x) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) <= maxTurn && d < bd) { bd = d; best = da; } }
  return best === null ? a : a + best;
}
// 光劍: 分光稜鏡 adds more blades spread round the player (front, back, ...); once the circle is full the rest becomes damage
function slashAll(w) {
  const A = meleeArc(w), fit = Math.max(1, Math.floor(TAU / A + 1e-6)), want = 1 + G.P.extraShots, n = Math.min(want, fit);
  const mul = (1 + 0.2 * (want - n)) * (1 + 0.15 * G.P.pierce), hit = new Set();
  let aim = G.P.aim; if (G.P.homing > 0) aim = seekAim(aim, meleeR(w) * 1.4, Math.min(Math.PI, 0.35 * G.P.homing));
  if (w === DATA.weapons.broom) broomCast.set(G.P, [aim, meleeR(w), A, n]);
  if (G.P.orbit) { G.P.swingN = (G.P.swingN || 0) + 1; G.P.swingAt = performance.now(); spinStart("melee", w, aim, n, mul); beep(820, 0.09, "sawtooth", 0.03, -300); return; }   /* 12-07 環星儀：迴旋斬（實際的斬擊在 tickSpins 一小段一小段掃） */
  let cut = 0; for (let i = 0; i < n; i++) cut += slash(w, aim + i * TAU / n, hit, mul);
  G.P.swingN = (G.P.swingN || 0) + 1; G.P.swingAt = performance.now();   // 11-29 swing animation (render only; guests see it via snapshot sn)
  const refl = G.P.reflectCut || G.P.bounce > 0;
  if (cut) G.texts.push({ x: G.P.x, y: G.P.y - 26, t: refl ? _L`反彈 ${cut} 發` : _L`斬斷 ${cut} 發`, c: "#7affff", life: 0.6 });
  beep(820, 0.06, "sawtooth", 0.03, -500);
}
function slash(w, aim, hit, mul, spinArc = 0) {   /* spinArc＞0＝環星儀的迴旋斬：這一小段只掃這麼寬，粒子也少放 */
  const crit = (!!G.R?.allCrit || Math.random() < G.P.crit), dmg = w.dmg * G.P.dmgMul * (G.P.sharp ?? 1) * pBuff() * mul * (crit ? (G.P.critMul ?? 2) : 1), R2 = meleeR(w), A = spinArc ? Math.min(meleeArc(w), spinArc) : meleeArc(w), pStep = spinArc ? 5 : 1;
  const inArc = (x, y, r = 0) => { const d = Math.hypot(x - G.P.x, y - G.P.y); if (d > R2 + r) return false; let da = Math.atan2(y - G.P.y, x - G.P.x) - aim; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= A / 2 + (r / Math.max(d, 1)); };
  for (const e of G.enemies) if (!e.dead && e.spawn <= 0 && !hit.has(e) && inArc(e.x, e.y, e.r)) { hit.add(e); if (w.kb) { knockEnemy(e, w.kb); artHit(e, G.P); } else damageEnemy(e, dmg, crit, true, { ignite: false, wid: wkey(w) }); }
  // 11-29 owner: bullet-cut reach was too short - separate, larger reach + wider arc, counts bullet radius
  const CR = (w.cutR ?? w.melee * 1.7) * (G.P.sizeMul || 1) * (G.P.meleeMul ?? 1), CA = Math.min(Math.PI, A / 2 + (w.cutArc ?? 0.35));
  const inCut = (b) => { const d = Math.hypot(b.x - G.P.x, b.y - G.P.y), r = b.r || 6; if (d > CR + r) return false; let da = Math.atan2(b.y - G.P.y, b.x - G.P.x) - aim; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= CA + r / Math.max(d, 1); };
  // 鏡面劍刃 or 回彈彈簧: cut bullets fly back the way you swing, as yours (each extra copy of either makes them hit harder)
  const refl = (+G.P.reflectCut || 0) + Math.floor(G.P.bounce / 2);
  let cut = 0; for (const b of G.bullets) if (b.own === "e" && b.life > 0 && inCut(b)) {
    cut++; G.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.15, c: w.color, s: 4 });
    if (refl > 0) {
      const sp = Math.max(260, Math.hypot(b.vx, b.vy) * 1.3), a = aim + (Math.random() - 0.5) * 0.25;
      Object.assign(b, { own: "p", orb: null, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, dmg: Math.max(w.dmg * G.P.dmgMul * 0.6, (b.dmg ?? 1) * 6) * (1 + 0.5 * (refl - 1)), crit: false, pierce: G.P.pierce, bounce: G.P.bounce, chain: 0, ignite: false, chill: 0, homing: 0.8 + G.P.homing, blast: 0, color: "#bff8ff", hit: new Set(), pp: G.P, slow: false, curse: 0, wid: wkey(w) });
    } else b.life = 0;
  }
  for (let ty = Math.floor((G.P.y - R2) / T); ty <= Math.floor((G.P.y + R2) / T); ty++) for (let tx = Math.floor((G.P.x - R2) / T); tx <= Math.floor((G.P.x + R2) / T); tx++) if (G.room.grid[ty]?.[tx] === 2 && inArc(tx * T + 20, ty * T + 20)) breakCrate(tx, ty);
  for (let i = 0; i <= 10; i += pStep) { const a = aim - CA + CA * 2 * i / 10; G.parts.push({ x: G.P.x + Math.cos(a) * CR * 0.9, y: G.P.y + Math.sin(a) * CR * 0.9, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.14, c: w === DATA.weapons.broom ? "#ffcf74" : w.color, s: 3 }); }   // outer ring = bullet-cut reach
  for (let i = 0; i <= 10; i += pStep) { const a = aim - A / 2 + A * i / 10; G.parts.push({ x: G.P.x + Math.cos(a) * R2 * 0.85, y: G.P.y + Math.sin(a) * R2 * 0.85, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: 0.18, c: w === DATA.weapons.broom ? "#81f9c6" : w.color, s: 5 }); }
  return cut;
}
// 12-02 神器•掃帚：把敵人往遠離玩家的方向擊飛（不扣血）；Boss 只推一點點；正在纏住玩家的藤蔓不會被掃走
function knockEnemy(e, power) {
  e.flash = 0.1; if (e.st === "grab") return;
  const a = Math.atan2(e.y - G.P.y, e.x - G.P.x), k = e.boss ? 0.15 : 1;
  e.kvx = Math.cos(a) * power * k; e.kvy = Math.sin(a) * power * k; e.kbT = 0.55; e.kbHit = 0;
  burst(e.x, e.y, "#ffcf74", 10); stAdd("sweeps");
  if (!e.boss) G.texts.push({ x: e.x, y: e.y - e.r - 12, t: _L("肘飛！"), c: "#ff6a5a", life: 0.7 });
  G.shake = Math.max(G.shake, 3);
}
// 11-29 裂空激光: instant beam from the muzzle to the first wall / crate, hits every enemy whose body touches the line
/** @returns {[number, boolean]} */
function pDmgBase(w) { const crit = !!G.R?.allCrit || Math.random() < G.P.crit;   /* 12-07 創造模式：每一發都暴擊（測暴擊特效用） */ return [w.dmg * G.P.dmgMul * pBuff() * (crit ? (G.P.critMul ?? 2) : 1), crit]; }
// 11-30: 回彈彈簧 = the beam reflects off walls (P.bounce times), 貫穿之針 = it goes through inner walls (P.pierce walls),
// 尋蹤之眼 = it bends toward a nearby enemy, 巨彈模組 = wider. Every enemy is hit at most once per beam.
function fireLaser(w, a) {
  if (G.P.homing > 0) a = seekAim(a, w.range, Math.min(0.6, 0.12 * G.P.homing));
  let c = Math.cos(a), s = Math.sin(a), x0 = G.P.x + c * 16, y0 = G.P.y + s * 16;
  const width = w.width * (G.P.beamMul ?? 1) * (G.P.sizeMul || 1), step = 8, hit = new Set(), H = G.room.grid.length, Wd = G.room.grid[0]?.length ?? 0;
  let bounces = G.P.bounce, walls = G.P.pierce, x1 = x0, y1 = y0;
  for (let seg = 0; seg <= G.P.bounce + G.P.pierce && seg < 40; seg++) {
    let L = 0, stop = "range", inWall = false;
    while (L < w.range) {
      const nx = x0 + c * (L + step), ny = y0 + s * (L + step), tx = Math.floor(nx / T), ty = Math.floor(ny / T);
      if (nx < 0 || ny < 0 || nx > VW || ny > VH) { stop = "edge"; break; }
      if (solidAt(tx, ty, "bullet")) {
        if (!inWall && G.room.grid[ty]?.[tx] === 2) { const k = tx + "," + ty; G.room.crateHp[k] = (G.room.crateHp[k] ?? 6) - w.dmg * G.P.dmgMul; if (G.room.crateHp[k] <= 0) breakCrate(tx, ty); }
        if (!inWall) { const iw = iceAt(tx, ty); if (iw && iw.kind === "icewall") { iw.hp -= w.dmg * G.P.dmgMul; if (iw.hp <= 0) { iw.life = 0; burst(tx * T + 20, ty * T + 20, "#bfefff", 12); } } }   // 12-07 雷射也打得碎二王的冰牆
        const inner = tx > 0 && ty > 0 && tx < Wd - 1 && ty < H - 1 && G.room.grid[ty]?.[tx] !== 6;   // 12-04 貫穿之針穿不過 Boss 房掩體
        if (inner && (inWall || walls > 0)) { if (!inWall) { walls--; inWall = true; } L += step; continue; }
        stop = "wall"; break;
      }
      inWall = false; L += step;
    }
    for (const e of [...G.enemies]) {
      if (e.dead || e.spawn > 0 || hit.has(e)) continue;
      const dx = e.x - x0, dy = e.y - y0, t = dx * c + dy * s;
      if (t < -e.r || t > L + e.r) continue;
      if (Math.abs(dx * s - dy * c) < e.r + width / 2) { hit.add(e); const [d, cr] = pDmgBase(w); damageEnemy(e, d * (G.P.beamDmg ?? 1), cr, true, { ignite: false, wid: wkey(w) }); }
    }
    x1 = x0 + c * L; y1 = y0 + s * L;
    G.lines.push({ x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1), life: 0.18, c: w.color, w: Math.round(width) });
    if (stop !== "wall" || bounces <= 0) break;
    // reflect: flip the axis whose neighbouring tile is the wall we ran into
    bounces--;
    const hx = Math.floor((x1 + c * step) / T), hy = Math.floor((y1 + s * step) / T);
    const wallX = solidAt(hx, Math.floor(y1 / T), "bullet"), wallY = solidAt(Math.floor(x1 / T), hy, "bullet");
    if (wallX || !wallY) c = -c; if (wallY || !wallX) s = -s;
    x0 = x1; y0 = y1;
  }
  for (let i = 0; i < 6; i++) G.parts.push({ x: x1, y: y1, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, life: 0.2, c: w.color, s: 3 });
  beep(1400, 0.09, "sawtooth", 0.035, -900);
}
// 11-29 電子手裡劍: no hit damage, flies through walls, hovers; every w.zap s it zaps the w.zapN nearest enemies (walls do not block)
function throwShuriken(w, n) {
  const mine = G.drones.filter((d) => d.pp === G.P && d.life > 0), cap = w.maxOut * Math.max(1, n);
  while (mine.length + n > cap) mine.shift().life = 0;
  for (let i = 0; i < n; i++) { const a = G.P.aim + (i - (n - 1) / 2) * 0.3; G.drones.push({ x: G.P.x + Math.cos(a) * 16, y: G.P.y + Math.sin(a) * 16, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: w.dur, zapT: 0.5, pp: G.P, c: w.color, oa: G.P.aim + (mine.length + i) * 2.1 }); }   /* oa＝環星儀繞身時的起始角度（每把錯開） */
  beep(900, 0.07, "square", 0.03, 400);
}
function tickDrones(dt) {
  const w = DATA.weapons.shuriken;
  for (const d of G.drones) {
    d.life -= dt; if (d.life <= 0) continue;
    G.P = d.pp ?? G.ME;
    const zapR = w.zapR * areaK();
    // 尋蹤之眼: the shuriken drifts toward the nearest enemy instead of just stopping
    if (G.P.orbit) {   /* 12-07 環星儀：手裡劍不飛出去，跟著玩家繞圈（照樣穿牆、照樣放電） */
      d.oa = (d.oa ?? 0) + 2.4 * dt; const R = DATA.orbit.shurR * areaK(), k2 = Math.min(1, 7 * dt);
      d.x = clamp(d.x + (G.P.x + Math.cos(d.oa) * R - d.x) * k2, 16, VW - 16); d.y = clamp(d.y + (G.P.y + Math.sin(d.oa) * R - d.y) * k2, 16, VH - 16); d.vx = 0; d.vy = 0;
    } else {
    if (G.P.homing > 0) { let t = null, bd = zapR * 2; for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; const q = dist(d, e); if (q < bd) { bd = q; t = e; } } if (t && bd > 60) { const a = Math.atan2(t.y - d.y, t.x - d.x), acc = 90 * G.P.homing * dt; d.vx += Math.cos(a) * acc; d.vy += Math.sin(a) * acc; } }
    const k = Math.exp(-2.4 * dt); d.vx *= k; d.vy *= k; d.x = clamp(d.x + d.vx * dt, 16, VW - 16); d.y = clamp(d.y + d.vy * dt, 16, VH - 16);
    }
    d.zapT -= dt; if (d.zapT > 0) continue; d.zapT = w.zap;
    // 貫穿之針 = +1 target each; 回彈彈簧 = every zap jumps on to 1 more enemy each (70%, then 80% per jump)
    const near = G.enemies.filter((e) => !e.dead && e.spawn <= 0 && hitCircle(d, e, zapR)).sort((a, b) => distSq(d, a) - distSq(d, b)).slice(0, w.zapN + G.P.pierce), jumps = Math.floor(G.P.bounce / 2), done = new Set(near);
    for (const e of near) {
      G.lines.push({ x0: Math.round(d.x), y0: Math.round(d.y), x1: Math.round(e.x), y1: Math.round(e.y), life: 0.25, c: "#bff4ff" }); const [dm, cr] = pDmgBase(w); damageEnemy(e, dm, cr, true, { ignite: false, wid: "shuriken" }); burst(e.x, e.y, "#bff4ff", 6);
      let from = e, jd = dm * 0.7;
      for (let j = 0; j < jumps; j++) { let nxt = null, bd = 170; for (const q of G.enemies) { if (q.dead || q.spawn > 0 || done.has(q)) continue; const dd = dist(from, q); if (dd < bd) { bd = dd; nxt = q; } } if (!nxt) break; done.add(nxt); G.lines.push({ x0: Math.round(from.x), y0: Math.round(from.y), x1: Math.round(nxt.x), y1: Math.round(nxt.y), life: 0.25, c: "#bff4ff" }); damageEnemy(nxt, jd, false, true, { ignite: false, wid: "shuriken" }); from = nxt; jd *= 0.8; }
    }
    if (near.length) beep(1800, 0.05, "square", 0.025, -1200);
  }
  G.P = G.ME; compactLive(G.drones);
}
// 11-29 光球法杖: orbs circle the player for w.dur s (positions come from R.t so guests draw them without extra data)
function castOrbs(w, fs) {
  // 11-30: up to 10 orbs; every 分光稜鏡 past that makes them hit 15% harder instead
  const want = w.orbs + G.P.extraShots + (fs ? 2 : 0) + (G.P.orbit || 0);   /* 12-07 環星儀：光球本來就在轉，每個多 1 顆 */
  G.P.orbN = Math.min(10, want); G.P.orbDmg = 1 + 0.15 * (want - G.P.orbN); G.P.orbT = w.dur; G.P.orbRad = Math.round(w.orbR * areaK()); G.P.orbRr = Math.round(w.orbSize * (G.P.sizeMul || 1)); G.P.orbHit = {};
  burst(G.P.x, G.P.y, w.color, 18); G.texts.push({ x: G.P.x, y: G.P.y - 28, t: _L`☀ 光球 ×${G.P.orbN}（${w.dur} 秒）`, c: w.color, life: 1 }); beep(660, 0.2, "triangle", 0.05, 500);
}
function orbPos(p, i) { const a = G.R.t * DATA.weapons.orbstaff.spin + i * TAU / p.orbN; return { x: p.x + Math.cos(a) * p.orbRad, y: p.y + Math.sin(a) * p.orbRad }; }
function tickOrbs(p, dt) {   // global P === p here (called from updatePlayer)
  if (!(p.orbT > 0)) return;
  p.orbT -= dt; if (p.orbT <= 0) { p.orbT = 0; p.orbHit = {}; return; }
  const w = DATA.weapons.orbstaff, rr = p.orbRr ?? w.orbSize, hitCd = w.hitCd / (1 + 0.3 * p.pierce), refl = Math.floor(p.bounce / 2);
  // 尋蹤之眼: non-boss enemies near the ring get pulled toward it
  if (p.homing > 0) for (const e of G.enemies) { if (e.dead || e.spawn > 0 || e.boss) continue; const d = dist(p, e); if (d > p.orbRad + 40 && d < p.orbRad + 70 * p.homing) { const a = Math.atan2(p.y - e.y, p.x - e.x), v = 22 * p.homing * dt, nx = e.x + Math.cos(a) * v, ny = e.y + Math.sin(a) * v; if (!solidAt(Math.floor(nx / T), Math.floor(ny / T))) { e.x = nx; e.y = ny; } } }
  for (let i = 0; i < p.orbN; i++) {
    const o = orbPos(p, i);
    // 同一顆光球只掃開始時的怪，擊殺後分裂出來的留到下一顆，省去每顆複製整份陣列。
    for (let j = 0, n = G.enemies.length; j < n; j++) {
      const e = G.enemies[j];
      if (e.dead || e.spawn > 0 || (p.orbHit[e.id] ?? 0) > G.R.t) continue;
      const reach = e.r + rr;
      if (Math.abs(e.x - o.x) > reach || Math.abs(e.y - o.y) > reach || dist(e, o) > reach) continue;
      p.orbHit[e.id] = G.R.t + hitCd;
      const [dm, cr] = pDmgBase(w); damageEnemy(e, dm * (p.orbDmg ?? 1), cr, true, { ignite: false, wid: "orbstaff" });
    }
    for (const b of G.bullets) if (b.own === "e" && b.life > 0 && hitCircle(b, o, rr + (b.r || 6))) {   // orbs also block bullets
      G.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.15, c: w.color, s: 4 });
      if (refl > 0) { const a = Math.atan2(b.y - p.y, b.x - p.x), sp = Math.max(260, Math.hypot(b.vx, b.vy) * 1.3); Object.assign(b, { own: "p", orb: null, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, dmg: Math.max(w.dmg * p.dmgMul * 0.4, (b.dmg ?? 1) * 4) * (1 + 0.5 * (refl - 1)), crit: false, pierce: p.pierce, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0.8 + p.homing, blast: 0, color: "#fff7b0", hit: new Set(), pp: p, slow: false, curse: 0, wid: "orbstaff" }); }   // 回彈彈簧: bounce it back out
      else b.life = 0;
    }
  }
}
function enemyShot(e, a, speed, dmg = 1, r = 6, color = "#ff5a8a", fx = {}) {
  const diff = DF();
  if (diff.bulletCap && G.bullets.length > diff.bulletCap) return;   // 12-09 系統模式：三隻王一起出招，畫面上的子彈太多就先不放（防手機卡）
  if (e.ghost) {   // 11-30 幽幽之王：吸收的天賦套在每一發子彈上；子彈太多就不放（防卡）
    if (G.bullets.length > DATA.ghost.bulletCap) return;
    if (e.extraShots && !fx.extra) for (let k = 1; k <= e.extraShots; k++) enemyShot(e, a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.14, speed, dmg, r, color, { ...fx, extra: true });
    dmg *= (e.dmgMul ?? 1) * (Math.random() < (e.critE ?? 0) ? 2 : 1);
    fx = { ...fx, phase: e.phaseShots, bounce: e.bounceN, homing: e.homingE, vamp: e.vamp, burnE: e.burnE, src: e.id, orbE: e.orbitE };
  }
  if (e.modPow) dmg = Math.max(1, Math.round(dmg * e.modPow));   // 12-03 積木模組「攻擊力 ×」
  // 兩軸共用這次射擊的倍率，保持乘法順序。敵彈不記穿透命中名單，反彈成玩家子彈時才會建立。
  const scaleK = scale().bullet, haste = e.hasteT > 0 ? 1.2 : 1;
  G.bullets.push({ phase: !!fx.phase, homing: fx.homing || 0, vamp: fx.vamp || 0, burnE: fx.burnE || 0, src: fx.src, slow: fx.slow ?? 0, freeze: fx.freeze || 0, seed: fx.seed, seedP: fx.seedP ?? 0, life2: fx.life, x: e.x, y: e.y, curse: e.curse ? 1 : 0, vx: Math.cos(a) * speed * G.R.bulletMul * scaleK * diff.bullet * haste, vy: Math.sin(a) * speed * G.R.bulletMul * scaleK * diff.bullet * haste, r, dmg, own: "e", life: fx.life ?? 4, color: fx.freeze ? "#eafcff" : fx.slow ? "#9adfff" : color, hit: null, pierce: 0, bounce: fx.bounce || 0 });
  if (fx.orbE) {   // 12-09 幽幽之王吸收了環星儀：子彈不往前飛，改成繞著它轉（跟著它移動；撞牆照樣消失，吸了回彈就反過來轉，吸了尋蹤半徑會貼向玩家）
    const b = G.bullets[G.bullets.length - 1], O = DATA.ghost.orbit, v = Math.hypot(b.vx, b.vy) || speed, R = clamp(v * O.rK, O.rMin, O.rMax);
    b.orb = { a, r: e.r ?? 18, R, w: clamp(v / R, O.wMin, O.wMax), lap: 0, eid: e.id, v };
    b.life *= O.life + O.lifePer * fx.orbE;
  }
}
function hurtPlayer(n, src = "mob", ward = "") {
  if (G.R?.god) return;   // 12-07 創造模式（只在特效測試網址有入口，15_main.js）：無敵
  if (src === "mob") coach("roll", isTouch ? _L("💡 被打到了？按翻滾鍵（藍色雙箭頭），翻滾的時候不會受傷") : _L("💡 被打到了？按空白鍵翻滾，翻滾的時候不會受傷"));   // 12-03 第一局小提示
  if (G.P.inv > 0 || G.P.rollT > 0 || G.P.jumpT > 0 || G.P.down || !simOn()) return;   /* 12-04 反重力推進器在空中不會被打 */
  const guard=G.P["en_"+(src==="dot"?"flameward":ward)]||0;
  if(n>0&&((guard&&Math.random()<guard)||(src==="mob"&&G.P.en_evade&&Math.random()<G.P.en_evade))){
    G.P.inv=.35;burst(G.P.x,G.P.y,"#8edcff",12);return;
  }
  globalThis.window?.MoonSkins?.hit(G.P, G.R);
  G.P.medT = 0;   // 12-05 被打中斷冥想
  if ((G.P.mossSh ?? 0) > 0 && src !== "dot" && n > 0) { G.P.mossSh = 0; G.P.inv = 0.6; burst(G.P.x, G.P.y, "#8ad07a", 16); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L("🌿 苔甲擋下"), c: "#a8e07a", life: 0.8 }); SFX.hit(); return; }   // 12-13 苔石守衛三件
  if ((G.P.gold ?? 0) > 0 && src !== "dot" && n > 0) { G.P.gold--; G.P.inv = 0.6; burst(G.P.x, G.P.y, "#ffd25a", 14); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L`🛡 金身擋下（剩 ${G.P.gold}）`, c: "#ffd25a", life: 0.8 }); SFX.hit(); return; }   // 12-05 試煉祝福「金身」
  if ((G.P.prot ?? 0) > 0 && src !== "dot" && n > 0 && Math.random() < G.P.prot) { G.P.inv = 0.5; burst(G.P.x, G.P.y, "#c89aff", 10); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L("✨ 保護擋下"), c: "#d8b0ff", life: 0.7 }); return; }   // 12-13 附魔「保護」
  if (G.P.metro) G.P.metroN = 0;   // 12-17 節拍器：被打到歸零
  if (G.P.blank > 0 && n > 0 && src !== "dot") blankPulse(G.P);   // 12-17 空包彈（不擋這一下，只清彈＋震開）
  /* 11-30 受傷手機震動：12-03 改成在 14c feelTick 偵測自己掉血時震（房客也會震） */
  // 11-29 owner: endless from floor 10 on - every monster hit also costs 1 coin and 1 of this run's crystals
  if (src === "mob" && G.R.endless && G.R.depth >= 10) { const c = G.P.coins > 0, k = G.R.crystals >= 1; if (c) G.P.coins--; if (k) G.R.crystals = Math.max(0, G.R.crystals - 1); if (c || k) G.texts.push({ x: G.P.x, y: G.P.y - 40, t: `${c ? "-1💰 " : ""}${k ? "-1💎" : ""}`, c: "#ffb84a", life: 0.9 }); }
  if (n > 0 && src !== "dot") n = Math.ceil(n * (DATA.enemyDmgMul?.[G.R.floor - 1] ?? 1) * DF().dmg * threat().dmg * (src === "mob" && G.R.floor === 4 ? ghostAmp(G.P) : 1)) + scale().dmg;   /* 12-09 幽幽之王吸收的遠視鏡／貼臉拳套／背水一戰 */   // 12-01 ×依玩家強度
  { const PH = DATA.pctHit; if (n > 0 && src === "mob" && G.R.endless && G.R.depth >= PH.fromDepth) n += Math.ceil((G.P.baseMaxHp ?? 6) * (PH.base + PH.perLoop * (G.R.loop ?? 0)));   /* 12-04 用基礎血量算，堆血不吃虧 */ }   // 12-01 血越厚被打越痛   // 11-30 dot＝持續傷害（灼燒、藤蔓）每跳固定，不吃樓層／難度倍率   // 11-29 owner: harder - stage damage multiplier
  G.P.shieldT = G.P.shieldDelay; if (n > 0) sysHit(src);   // 12-09 系統任務：打守護者時被打中幾次
  if(G.rig?.hurt(G.P,n))return;
  const SB = DATA.armor.shieldBlock + (G.R.endless ? (DATA.armor.blockPerLoop ?? 0) * (G.R.loop ?? 0) : 0);   // 12-04 無盡模式每一輪護盾多擋 5
  // 12-01 每格護盾最多擋 SB 點；12-05 主人：護盾溢流——沒擋完的傷害接著用下一格，護盾全用完才扣血（至少用掉 1 格，跟以前一樣）
  const modHp0 = G.P.hp, sh0 = G.P.shield;   /* 12-05 積木模組「這一下的傷害」＝實際扣掉的血 */
  if (G.P.shield > 0) { let left = n, used = 0; do { G.P.shield--; used++; left = Math.max(0, left - SB); } while (left > 0 && G.P.shield > 0); G.P.hp -= left; if (used > 1 || left > 0) G.texts.push({ x: G.P.x, y: G.P.y - 30, t: left > 0 ? _L`護盾 ×${used} 擋 ${n - left}，穿透 ${left}` : _L`護盾 ×${used} 擋下 ${n}`, c: "#7ad0ff", life: 0.7 }); } else { G.P.hp -= n; }
  if (src === "mob" && G.R.floor === 4 && !G.R.stolen && Math.random() < DATA.ghost.steal && G.enemies.some((q) => q.ghost && !q.dead)) stealWeapon(G.P);   // 11-30
  { const MD = DATA.mana.drain; if (src === "mob" && G.R.mana && MD.floors.includes(G.R.floor) && (G.P.mp ?? 0) > 0 && Math.random() < MD.chance) { const d = Math.min(G.P.mp, MD.amount); G.P.mp -= d; G.texts.push({ x: G.P.x, y: G.P.y - 46, t: `💧 MP -${d}`, c: "#7ab8ff", life: 1 }); burst(G.P.x, G.P.y, "#3a7aff", 8); } }   // 12-01 主人：藍量模式第二、三大關被怪打中 15% 扣 MP
  // 12-01 終焉難度：被怪打中會被傳送到房間裡的隨機位置（離怪物遠一點，不會卡牆）
  if (src === "mob" && DF().hitTp && G.P.hp > 0 && Math.random() < DF().hitTp) { for (let k = 0; k < 40; k++) { const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4)); if (!hits(x, y, G.P.r ?? 12, "player") && G.enemies.every((q) => q.dead || Math.hypot(q.x - x, q.y - y) > 110) && G.bullets.every((b) => b.own === "p" || Math.hypot(b.x - x, b.y - y) > 90)) {   /* 12-04 也避開敵人子彈，不會被傳進彈幕連吃兩下 */ burst(G.P.x, G.P.y, "#c050ff", 14); G.P.x = x; G.P.y = y; burst(x, y, "#c050ff", 14); G.texts.push({ x, y: y - 36, t: _L("⟲ 被傳送了！"), c: "#d8a8ff", life: 1 }); stAdd("doomTps"); break; } } }
  armHurt(sh0, src);   // 12-13 盔甲：荊棘反傷、霜晶冰爆
  if (src === "mob" && (G.P.enThorns ?? 0) > 0) {   // 12-13 附魔「尖刺」：對身邊 120 像素內的敵人造成 基礎傷害×倍數（基礎＝起始武器傷害×傷害倍率）
    const d = (DATA.weapons[DATA.start.weapon]?.dmg ?? 1) * G.P.dmgMul * G.P.enThorns; let k = 0;
    for (const e of G.enemies) if (!e.dead && e.spawn <= 0 && Math.hypot(e.x - G.P.x, e.y - G.P.y) < 120 + (e.r ?? 0)) { damageEnemy(e, d, false, "thorns"); k++; }
    if (k) burst(G.P.x, G.P.y, "#9adf5a", 10);
  }
  G.P.inv = 1; G.shake = 8; SFX.hurt();
  if (G.R.modRun && n > 0) { const d = Math.max(0, modHp0 - G.P.hp); modFire("hurt", { who: "player", dmg: d }); if (src === "mob") modFire("hitP", { who: "boss", dmg: d }); }   /* 12-03 積木模組；12-05 加「Boss 打中玩家時」 */
  burst(G.P.x, G.P.y, "#ff4a4a", 12);
  if (G.P.hp <= 0) {
    if(G.P.nightLife||(!G.P.fateUsed&&G.P.en_fate&&Math.random()<G.P.en_fate)){
      if(G.P.nightLife)G.P.nightLife=false;else G.P.fateUsed=true;
      G.P.hp=1;G.P.inv=2;burst(G.P.x,G.P.y,"#eebaff",35);return true;
    }
    if (G.P.phoenix) { G.P.phoenix = 0; G.P.hp = Math.ceil(G.P.maxHp / 2); G.P.inv = 2; burst(G.P.x, G.P.y, "#ff8a3a", 40); burst(G.P.x, G.P.y, "#ffd25a", 24); G.shake = Math.max(G.shake, 10); banner(_L`🪶 ${G.PL.length > 1 ? G.P.name + _L(" 的") : ""}不死鳥之羽：浴火重生！`); return true; }   // 12-05 試煉祝福（只生效一次）
    if (G.P.revive > 0) { G.P.revive = Number(G.P.revive) - 1; G.P.hp = Math.ceil(G.P.maxHp / 2); G.P.inv = 2; banner(_L`✚ 復活！（還剩 ${G.P.revive} 次）`); for (const e of G.enemies.slice()) if (!e.boss && !e.dead) {
        e.hp -= 30; if (e.hp <= 0) killEnemy(e);
      }
      return true; }
    if (G.PL.length > 1) {   // co-op: you go down and come back when the room is cleared; the run ends only when everyone is down
      G.P.hp = 0; G.P.down = true; G.P.rollT = 0; G.P.inp.fire = false; burst(G.P.x, G.P.y, G.P.col, 30);
      G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L`${G.P.name} 倒下了`, c: "#ff8a8a", life: 1.6 });
      if (!G.PL.some((q) => !q.down)) die(); else   /* 12-13 修：分頭探索時 alivePL() 只看同一間，一人倒下會整隊結束 */ banner(_L`☠ ${G.P.name} 倒下了！清完這間房就會復活`);
      return;
    }
    die();
  }
  return true;   // 傷害判定通過，才套用這次攻擊的附加效果
}
function damageEnemy(e, dmg, crit, src, b) {
  if (e.dead || e.spawn > 0) return;
  if (e.boss && e.inv > 0) return;
  if(dmg>0)dmg=G.variety?.marked(e,dmg,src)??dmg;
  if (src === true && dmg > 0 && G.P.metro) G.P.metroN = Math.min(Math.ceil(DATA.amp2.metro.cap / DATA.amp2.metro.per), (G.P.metroN || 0) + 1);   // 12-17 節拍器：連續命中
  if (b?.bounced && dmg > 0 && hasSyn(G.P, "ricochet")) dmg *= DATA.amp2.syn.ricochet;   // 12-17 組合技「彈跳穿刺」
  if (src && dmg > 0 && !e.guard && !e.boss && guardNear(e)) dmg *= DATA.amp2.elite.guard.k;   // 12-17 精英「守護」：旁邊的怪比較耐打
  if (src === true && dmg > 0 && G.P.fork > 0 && !b?.fork && Math.random() < G.P.fork) forkShot(e, dmg, b);   /* 12-07 遺物「裂變晶核」 */
  let ampC = null; if (src === true && dmg > 0 && !b?.item) { const m = hitAmp(e); if (m.k !== 1) { dmg *= m.k; ampC = m.c; } }   /* 12-07 遺物：遠視鏡／貼臉拳套／存錢筒／背水一戰（炸彈道具不吃） */
  if (src === true && dmg > 0) dmg *= armDmgK(G.P);   // 12-13 熔岩魔裔三件：半血以下加傷
  if (src && dmg > 0) dmg *= e.boss ? (G.P.enSmite ?? 1) : (G.P.enBane ?? 1);   // 12-13 附魔：不死剋星／節肢剋星
  if (src && (G.P.enFire ?? 0) > 0 && !e.burnImm && Math.random() < G.P.enFire) e.burn = Math.max(e.burn ?? 0, 2.5);   // 12-13 附魔：火焰附加
  if (src && b?.chill && !e.frostImm) e.slowT = Math.max(e.slowT ?? 0, b.chill);   // 12-15 修：短緩速不蓋掉較長的
  if (src) freezeOn(e, G.P);   // 11-30: each extra 寒霜之心 freezes 30% longer
  let shAbs = 0; if (e.maxShield > 0) e.shRegen = 8;   /* 12-04 護盾：被打中就重新計時（以前不管有沒有被打，每 8 秒直接補滿） */
  if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; shAbs = a; if (e.shield <= 0) { burst(e.x, e.y, "#7ad0ff", 14); G.texts.push({ x: e.x, y: e.y - e.r - 10, t: _L("護盾破了！"), c: "#7ad0ff", life: 0.8 }); } }
  if (src && e.reflect && (e.reflT ?? 0) <= 0 && Math.random() < e.reflect) { e.reflT = 0.35; enemyShot(e, Math.atan2(G.P.y - e.y, G.P.x - e.x), 260, 1, 6, "#ffffff"); }
  if (src && e.st === "grab") { e.hitsN = (e.hitsN ?? 0) + 1; e.grip = (e.grip ?? 0) + DATA.ai.vine.hitPow; }   // 11-30 掙扎值   // 11-30 纏藤怪：纏住玩家時被打中的次數（掙脫條件之一）
  if (e.projG && dmg > 0) dmg = projDmg(e, dmg);   // 12-15 失序世界的王：打投影只有一部分效果
  if (dmg > 0 || shAbs > 0) dmgRec(Math.min(Math.max(0, dmg), Math.max(0, e.hp)) + shAbs, Math.max(0, dmg) + shAbs, b);   // 12-16 傷害統計（不算溢出、算打掉的護盾）
  if (dmg > 0) stAdd("dmg", Math.min(dmg, Math.max(0, e.hp))); e.hp -= dmg; e.flash = 0.08;
  if (e.projG) projSync(e);   // 三個投影共用一條命
  if (e.twin && !e.twinDone && e.hp > 0 && e.hp <= e.maxHp * DATA.amp2.elite.twin.at) twinSplit(e);   // 12-17 精英「分身」
  if (G.R.modRun && e.boss && dmg > 0) modFire("hurt", { who: "boss", dmg });   /* 12-03 積木模組 */
  if (e.ghost && src) {   // 11-30 幽幽之王：玩家打中它有機會奪回武器；吸收了幻影披風會閃開
    if (G.R.stolen && Math.random() < DATA.ghost.retake) { returnWeapon(_L("⚔ 奪回了")); stAdd("ghostRetakes"); }
    if (e.dodge && (e.dodgeCd ?? 0) <= 0 && Math.random() < e.dodge && e.hp > 0) { e.dodgeCd = 3; const a = Math.random() * TAU, x = e.x + Math.cos(a) * 110, y = e.y + Math.sin(a) * 110; if (x > 80 && y > 80 && x < G.room.grid[0].length * T - 80 && y < G.room.grid.length * T - 80) { burst(e.x, e.y, "#b8a8ff", 14); e.x = x; e.y = y; burst(x, y, "#b8a8ff", 14); } }
  }
  if (dmg <= 0 && shAbs > 0) G.texts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - e.r, t: "🛡" + (Math.round(shAbs * 10) / 10), c: "#7ad0ff", life: 0.6 });   /* 12-04 打在護盾上：顯示藍色盾牌數字，不再顯示 0 */
  else G.texts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - e.r, t: crit ? "✦" + bigNum(dmg) : dmg >= 1e4 ? bigNum(dmg) : String(Math.round(dmg * 10) / 10), c: crit ? "#ffd25a" : ampC ?? "#fff", life: 0.6 });
  if (src && (G.P.burn || b?.ignite) && !e.burnImm) { e.burn = 2.5; }
  if (e.hp <= 0) killEnemy(e);
  if(src===true&&dmg>0&&G.P.en_thunder&&Math.random()<G.P.en_thunder){
    let from=e;
    const seen=new Set([e]);
    for(let j=0;j<2;j++){
      let to=null,best=190;
      for(const q of G.enemies)if(!seen.has(q)&&!q.dead&&q.spawn<=0){
        const d=Math.hypot(q.x-from.x,q.y-from.y);if(d<best){to=q;best=d;}
      }
      if(!to)break;
      seen.add(to);G.lines.push({x0:from.x,y0:from.y,x1:to.x,y1:to.y,c:"#94efff",life:.22});
      damageEnemy(to,dmg*.5,false,false);from=to;
    }
  }
}
function freezeOn(e, p) { if (p?.freezeHit && !e.frostImm && (e.freezeCd ?? 0) <= 0) { if (e.burn > 0 && !ICEF && hasSyn(p, "icefire")) iceFire(e, p); const fk = 1 + 0.3 * (Math.max(1, +p.freezeHit) - 1); e.frozenT = Math.max(e.frozenT ?? 0, (e.boss ? 0.3 : 0.8) * fk);   /* 12-15 修：短冰凍不蓋掉較長的 */ e.freezeCd = e.boss ? 3 : 1.6; } }
// 12-11 主人：不會造成傷害的神器（掃帚、傳送槍、違建槍、引力干涉炮、反重力推進器落地）碰到敵人時，也吃寒霜之心的冰凍和餘燼核心的燃燒
// （不扣血、不觸發其他命中效果；冰凍冷卻跟一般命中共用）。p＝用神器的那個玩家
function artHit(e, p) {
  if (!e || e.dead || e.spawn > 0 || !p) return;
  freezeOn(e, p);
  if (p.burn && !e.burnImm) e.burn = Math.max(e.burn ?? 0, 2.5);
}
// 12-07 遺物「裂變晶核」（主人設計）：玩家的攻擊打中敵人時有機率分裂成 DATA.fork.n 發，各自飛向附近別的敵人；
// 附近沒有別的敵人就往外飛一小段再繞回來打同一隻（打王也有用）。分裂出來的（b.fork）不會再分裂，炸彈道具也不會觸發。
// 12-07 主人選的遺物：打中敵人那一刻的傷害倍率（所有武器共用）。回傳 [倍率, 傷害數字的顏色]。
// 遠視鏡／貼臉拳套看「敵人離玩家多遠」（扣掉敵人半徑）；存錢筒看身上金幣；背水一戰看是不是殘血。數值在 DATA.amp。
function hitAmp(e) {
  const P = G.P, A = DATA.amp, A2 = DATA.amp2; if (!P || !(P.scope || P.knuckle || P.piggy || P.laststand || P.metro || P.opener || P.steady || P.soul)) return { k: 1, c: null };
  let m = 1, c = null; const c01 = (v) => Math.max(0, Math.min(1, v));
  if (P.scope || P.knuckle) { const d = Math.max(0, Math.hypot(e.x - P.x, e.y - P.y) - (e.r ?? 12));
    if (P.scope) { const k = c01((d - A.scope.from) / (A.scope.full - A.scope.from)); m += A.scope.max * P.scope * k; if (k > 0.5) c = "#9ad8ff"; }
    if (P.knuckle) { const k = c01((A.knuckle.far - d) / (A.knuckle.far - A.knuckle.near)); m += A.knuckle.max * P.knuckle * k; if (k > 0.5) c = "#ffb07a"; }
    if (hasSyn(P, "allrange")) m = Math.max(m, 1 + A2.syn.allrange); }   // 12-17 組合技「全距離」
  // 12-17 玩法多樣性第一批：節拍器（連續命中）、開場重擊（幾乎滿血的怪）、站樁準星（站著不動）、獵魂瓶（這局擊殺數）
  if (P.metro && P.metroN > 0) { const v = Math.min(A2.metro.cap * P.metro, A2.metro.per * P.metro * P.metroN); m += v; if (v >= A2.metro.cap * P.metro) c = c ?? "#ffe07a"; }
  if (P.opener && e.hp >= e.maxHp * A2.opener.hp) { m += A2.opener.dmg * P.opener; c = c ?? "#ffcf8a"; }
  if (P.steady && (P.steadyT ?? 0) >= A2.steady.t) { m += A2.steady.dmg * P.steady; c = c ?? "#b8ffb0"; }
  if (P.soul) m *= 1 + Math.min(A2.soul.cap, A2.soul.per * (P.soulK || 0));
  if (P.piggy) m *= 1 + piggyK(P);
  if (P.laststand && lowHpP(P)) { m *= 1 + A.laststand.dmg * P.laststand; c = "#ff7a7a"; }
  return { k: m, c };
}
// 12-09 主人：幽幽之王也吃得到遠視鏡／貼臉拳套／背水一戰（玩家有才吸）。距離＝被打的玩家離它多遠（扣掉它的半徑），殘血＝它的血量 ≤ 上限×pct；數值跟玩家共用 DATA.amp
function ghostLow(e) { return e.lastE > 0 && !e.dead && e.hp > 0 && e.hp <= e.maxHp * DATA.amp.laststand.pct; }
function ghostAmp(P) {
  const e = G.enemies.find((q) => q.ghost && !q.dead && (q.scopeE || q.knuckleE || q.lastE)); if (!e || !P) return 1;
  const A = DATA.amp, c01 = (v) => Math.max(0, Math.min(1, v)), d = Math.max(0, Math.hypot(e.x - P.x, e.y - P.y) - (e.r ?? 12)); let m = 1;
  if (e.scopeE) m += A.scope.max * e.scopeE * c01((d - A.scope.from) / (A.scope.full - A.scope.from));
  if (e.knuckleE) m += A.knuckle.max * e.knuckleE * c01((A.knuckle.far - d) / (A.knuckle.far - A.knuckle.near));
  if (ghostLow(e)) m *= 1 + A.laststand.dmg * e.lastE;
  return m;
}
function piggyK(P) { const A = DATA.amp.piggy; return P.piggy > 0 ? Math.min(A.cap + (hasSyn(P, "fortune") ? DATA.amp2.syn.fortune : 0), Math.floor((P.coins || 0) / A.per) * A.dmg) * P.piggy : 0; }
function lowHpP(p) { const L = DATA.amp.laststand; return !p.down && p.hp > 0 && p.hp <= Math.max(L.hp, Math.floor(p.maxHp * L.pct)); }
// 12-07 遺物「溢血護盾」：補血都走這裡。補到滿之後多出來的，有溢血護盾就變成額外的護盾（可以超過護盾上限 cap×個數 格；用掉不會自己補回來）。回傳實際補了幾點血。
function healP(p, n) {
  const got = Math.min(n, Math.max(0, p.maxHp - p.hp)); p.hp += got; const over = n - got;
  if (over > 0 && p.overheal > 0) { const cap = (p.maxShield || 0) + DATA.amp.overheal.cap * p.overheal, add = Math.min(Math.ceil(over), Math.max(0, cap - (p.shield || 0)));
    if (add > 0) { p.shield = (p.shield || 0) + add; G.texts.push({ x: p.x, y: p.y - 36, t: _L`💟 +${add} 護盾`, c: "#7ad0ff", life: 0.9 }); burst(p.x, p.y, "#7ad0ff", 8); } }
  return got;
}
function forkShot(e, dmg, b) {
  const F = DATA.fork, P = G.P, sz = 5 * Math.min(1.6, P.sizeMul || 1);
  const near = G.enemies.filter((q) => q !== e && !q.dead && !(q.spawn > 0) && hitCircle(q, e, F.reach)).sort((a, c) => distSq(a, e) - distSq(c, e));
  const base = b && (b.vx || b.vy) ? Math.atan2(b.vy, b.vx) : Math.atan2(e.y - P.y, e.x - P.x);
  for (let i = 0; i < F.n; i++) {
    const t = near[i], a = t ? Math.atan2(t.y - e.y, t.x - e.x) : base + (i % 2 ? -1 : 1) * (0.9 + 0.5 * Math.floor(i / 2)), off = (e.r ?? 12) + sz + 3;
    G.bullets.push({ x: e.x + Math.cos(a) * off, y: e.y + Math.sin(a) * off, vx: Math.cos(a) * F.speed, vy: Math.sin(a) * F.speed, r: sz, dmg: dmg * F.dmg, crit: false, own: "p", life: F.life, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: t ? F.homing : F.backHoming, blast: 0, color: F.color, hit: new Set(near.length ? [e] : []), pp: P, fork: true, wid: b?.wid });
  }
  burst(e.x, e.y, F.color, 8);
  { const now = performance.now(); if (now - (G.forkSndT ?? 0) > 90) { G.forkSndT = now; beep(1100, 0.05, "triangle", 0.03, 500); } }
}
// 11-30 幽幽之王奪武器：拿 2 把就奪走其中一把；只拿 1 把（不是開局手槍）就換成開局手槍；只剩開局手槍就不奪
function stealWeapon(p) {
  const S = DATA.start.weapon; let id, ph = false;
  if (p.weapons.length >= 2) { const i = Math.floor(Math.random() * p.weapons.length); id = p.weapons[i]; p.weapons.splice(i, 1); }
  else if (p.weapons[0] !== S) { id = p.weapons[0]; p.weapons = [S]; ph = true; }
  else return;
  p.wi = 0; p.fireT = 0.3; G.R.stolen = { pid: p.id, id, ph }; G.R.ghostSteals = (G.R.ghostSteals ?? 0) + 1;
  burst(p.x, p.y, "#b8a8ff", 20); G.texts.push({ x: p.x, y: p.y - 40, t: _L`👑 ${DATA.weapons[id].name} 被奪走了！打它有機會搶回來`, c: "#d8c8ff", life: 2 });
}
function returnWeapon(why) {
  const s = G.R.stolen; if (!s) return; G.R.stolen = null;
  const p = G.PL.find((q) => q.id === s.pid) ?? G.ME;
  if (s.ph && p.weapons.length === 1 && p.weapons[0] === DATA.start.weapon) p.weapons = [s.id];
  else if (p.weapons.length < 2 && !p.weapons.includes(s.id)) p.weapons.push(s.id);
  else G.pickups.push({ kind: "weapon", id: s.id, x: p.x + 30, y: p.y, r: 16 });
  p.wi = Math.min(p.wi, p.weapons.length - 1); burst(p.x, p.y, "#ffd25a", 18);
  G.texts.push({ x: p.x, y: p.y - 40, t: _L`${why} ${DATA.weapons[s.id].name}！`, c: "#ffd25a", life: 1.6 });
}
// ---------------------------------------------------------------- 12-17 玩法多樣性第一批（plans/variety_plan_20261217.md；數值在 DATA.amp2）
function baseDmgOf(p) { return (DATA.weapons[p?.weapons?.[p.wi]]?.dmg ?? 2) * (p?.dmgMul || 1); }
// 精英「守護」：範圍內有活著的守護精英，這隻怪受到的傷害變少（守護者自己不算）
function guardNear(e) { const R = DATA.amp2.elite.guard.r; for (const q of G.enemies) if (q.guard && q !== e && !q.dead && q.spawn <= 0 && Math.hypot(q.x - e.x, q.y - e.y) < R) return true; return false; }
// 精英「分身」：血量掉到一半時分出一隻複製體（不帶精英詞綴、不會再分）
function twinSplit(e) {
  e.twinDone = 1; const T2 = DATA.amp2.elite.twin, a = Math.random() * TAU;
  const s = addEnemy(e.type, e.x + Math.cos(a) * (e.r + 14), e.y + Math.sin(a) * (e.r + 14), Math.random, { instant: true, noElite: true, noTp: true });
  s.spawn = 0; s.hp = s.maxHp = e.maxHp * T2.hp; s.twinOf = e.id; s.r = e.r * 0.85;
  burst(e.x, e.y, "#d8a8ff", 16); G.texts.push({ x: e.x, y: e.y - e.r - 20, t: _L("分身！"), c: "#d8a8ff", life: 0.9 });
}
// 空包彈：每間房前 n 次被打到時，清掉敵彈（Boss 的也清）、把身邊的怪推開
function blankPulse(P) {
  const room = G.room; if (!room) return; room.blankN = room.blankN || {}; const used = room.blankN[P.id] ?? 0; if (used >= P.blank) return; room.blankN[P.id] = used + 1;
  const B = DATA.amp2.blank; let k = 0;
  for (let i = G.bullets.length - 1; i >= 0; i--) if (G.bullets[i].own === "e") { if (k++ < 40) burst(G.bullets[i].x, G.bullets[i].y, "#eaf6ff", 1); G.bullets.splice(i, 1); }
  for (const e of G.enemies) if (!e.dead && !e.boss && e.spawn <= 0) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < B.r + e.r) { const a = Math.atan2(e.y - P.y, e.x - P.x); move(e, Math.cos(a) * B.push, Math.sin(a) * B.push, e.d.ghost ? "ghost" : "walk"); } }
  burst(P.x, P.y, "#eaf6ff", 26); G.shake = Math.max(G.shake, 6); G.texts.push({ x: P.x, y: P.y - 46, t: _L("💨 空包彈！"), c: "#eaf6ff", life: 1 }); beep(180, 0.12, "sine", 0.05, 600);
}
// 殉爆火藥：打倒的敵人小爆炸（不傷玩家、不會被別的殉爆再觸發同一隻）
let CHAIN = 0;
function chainBoom(e, P) {
  if (CHAIN > 6) return; const C = DATA.amp2.chain, d = C.k * baseDmgOf(P) * P.chainX; e.chainBoom = 1; CHAIN++;
  try { burst(e.x, e.y, "#ffb04a", 12); for (const q of G.enemies) if (q !== e && !q.dead && q.spawn <= 0 && Math.hypot(q.x - e.x, q.y - e.y) < C.r + q.r) damageEnemy(q, d, false, "chain", { wid: "_etc" }); } finally { CHAIN--; }
  { const now = performance.now(); if (now - (G.chainSndT ?? 0) > 80) { G.chainSndT = now; beep(140, 0.08, "square", 0.04, -60); } }
}
// 組合技「冰火反應」：燃燒中的敵人被冰凍時炸開（ICEF 防止炸到的怪又觸發、無限連鎖）
let ICEF = false;
function iceFire(e, p) {
  const S = DATA.amp2.syn.icefire, d = S.k * baseDmgOf(p); burst(e.x, e.y, "#ff9a5a", 10); burst(e.x, e.y, "#bfefff", 10); ICEF = true; try {
  for (const q of G.enemies) if (q !== e && !q.dead && q.spawn <= 0 && Math.hypot(q.x - e.x, q.y - e.y) < S.r + q.r) damageEnemy(q, d, false, "icefire", { wid: "_etc" });
  if (!e.dead) damageEnemy(e, d, false, "icefire", { wid: "_etc" }); } finally { ICEF = false; }
}function killEnemy(e) {
  e.dead = true; G.variety?.transfer(e); if (G.R.modRun && !e.boss) modFire("kill", { who: "player" });   /* 12-03 積木模組 */ if (e.grabPid) { const p = G.PL.find((q) => q.id === e.grabPid); if (p && p.grabId === e.id) p.grabId = 0; e.grabPid = 0; } G.R.kills++; stAdd("kills"); if (G.R.diff === "doom") stAdd("doomKills"); if (e.elite) stAdd("elites"); burst(e.x, e.y, e.d.color, e.boss ? 60 : 16);   /* 12-07 主人：擊殺的煙雲（pixelfx poof）沒必要 → 拿掉，只留原本的方塊粒子 */ if (CTRL.feel) { G.shake = Math.max(G.shake, e.boss ? 14 : e.elite ? DATA.feel.kill.eliteShake : DATA.feel.kill.shake); G.hitstop = Math.max(G.hitstop, DATA.feel.kill.stop); burst(e.x, e.y, "#ffffff", DATA.feel.kill.spark); } else G.shake = Math.max(G.shake, e.boss ? 14 : 3); SFX.hit();
  if(!e.boss)G.forge?.loot(e);
  const coins = Math.round((e.d.coins ?? 1) * G.P.coinMul * (e.elite ? 2 : 1));
  for (let i = 0; i < coins; i++) G.pickups.push({ kind: "coin", x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, r: 7 });
  if (e.elite) G.pickups.push({ kind: "crystal", n: 1, x: e.x, y: e.y, r: 8 });
  if (Math.random() < 0.06 * DF().heal * (G.R.healMul ?? 1) && !e.boss) G.pickups.push({ kind: "heartsmall", x: e.x, y: e.y, r: 9 });
  // 11-29 owner: rare one-shot items - bomb (blows up every monster in the room, hurts you if you stay close) and magnet (pulls in all drops)
  if (!e.boss && Math.random() < 0.015) G.pickups.push({ kind: "bombitem", x: e.x + 8, y: e.y, r: 12 });
  if (!e.boss && Math.random() < 0.02) G.pickups.push({ kind: "magnetitem", x: e.x - 8, y: e.y, r: 12 });
  if (G.R?.mana) {   // 12-01 藍量模式：MP 球（一般 8%＋魔力磁石、菁英 30%、Boss 必掉大瓶）；魔力虹吸擊殺回 1
    const M = DATA.mana, ch = e.boss ? 1 : (e.elite ? M.dropElite : M.drop) + (G.P.mpDrop || 0);
    const pity = !e.boss && (G.R.mpDry = (G.R.mpDry ?? 0) + 1) >= M.pity;   // 12-03 保底：連續 M.pity 隻沒掉，這隻必掉
    if (pity || Math.random() < ch) (G.R.mpDry = 0, G.pickups.push({ kind: "mp", n: e.boss ? M.bossOrb : M.orb, x: e.x + (Math.random() - 0.5) * 20, y: e.y + (Math.random() - 0.5) * 20, r: e.boss ? 13 : 9 }));
    if (G.P.siphon > 0 && Math.random() < G.P.siphon && G.P.mp < G.P.maxMp) { G.P.mp = Math.min(G.P.maxMp, G.P.mp + 1); G.texts.push({ x: G.P.x, y: G.P.y - 22, t: "+1 MP", c: "#7ab8ff", life: 0.7 }); }
    if (e.boss && (G.P.mp ?? 0) < 1) stAdd("manaBoss0");
    if (e.ramKill) stAdd("ramKills");
    if (e.boss && e.ghost) stAdd("manaGhost");
  }
  if (G.R.bless?.id === "vamp" && !e.boss && !G.P.down && (G.P.hp < G.P.maxHp || G.P.overheal > 0) && (G.room.vampN ?? 0) < DATA.trial.vampMax) { G.room.vampN = (G.room.vampN ?? 0) + 1; healP(G.P, 1); G.texts.push({ x: G.P.x, y: G.P.y - 24, t: _L`🦇 +1❤（${G.room.vampN}/${DATA.trial.vampMax}）`, c: "#ff7a9a", life: 0.9 }); }   // 12-05 試煉祝福「吸血契約」
  if (Math.random() < G.P.lifesteal) { healP(G.P, 1); G.texts.push({ x: G.P.x, y: G.P.y - 20, t: "+1❤", c: "#ff7a9a", life: 0.8 }); }
  if (G.P.soul && !G.P.down) { G.P.soulK = (G.P.soulK || 0) + 1; if (G.P.soulK === Math.round(DATA.amp2.soul.cap / DATA.amp2.soul.per)) G.texts.push({ x: G.P.x, y: G.P.y - 40, t: _L("🏺 獵魂瓶裝滿了！"), c: "#d8b0ff", life: 1.4 }); }   // 12-17 獵魂瓶
  if (G.P.chainX > 0 && !e.chainBoom) chainBoom(e, G.P);   // 12-17 殉爆火藥
  if (e.d.splitInto) for (let i = 0; i < 2; i++) { const s = addEnemy(e.d.splitInto, e.x + (i ? 10 : -10), e.y, Math.random, { instant: true, noElite: true }); s.spawn = 0; }
  if (e.deathBurst) for (let i = 0; i < e.deathBurst; i++) enemyShot(e, i / e.deathBurst * TAU, 160);
  armKill(e);   // 12-13 熔岩魔裔三件：擊殺小爆炸
  if (e.boss) { if (e.ghost) { G.R.ghostD = Math.max(G.R.ghostD ?? 0, G.R.depth); stAdd("ghostKills"); if (G.R.diff === "doom") stAdd("doomGhost"); if (!G.R.ghostSteals) stAdd("ghostNoSteal"); if ((e.absorbed ?? []).reduce((s, [, n]) => s + n, 0) >= 10) stAdd("ghostBig"); returnWeapon(_L("👑 幽幽之王倒下，拿回了")); } bossDown(e); }
}
function explode(x, y, rad, dmgE, hurtsPlayer, wid) {   // wid＝12-16 傷害統計：哪把武器的爆炸（怪物自爆＝不算玩家的）
  const wb = wid ? { wid } : hurtsPlayer ? { wid: "_no" } : undefined;
  burst(x, y, "#ffb04a", 30); burst(x, y, "@boom", rad > 110 ? 2 : 1); G.shake = Math.max(G.shake, 10); SFX.boom();
  for (const t of G.temps) if (t.kind === "icewall" && t.warn <= 0 && t.life > 0 && Math.hypot(t.tx * T + 20 - x, t.ty * T + 20 - y) < rad + 20) { t.life = 0; burst(t.tx * T + 20, t.ty * T + 20, "#bfefff", 10); }   // 12-07 爆炸直接炸碎二王的冰牆
  if (dmgE > 0) for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) < rad + e.r) damageEnemy(e, dmgE, false, true, wb);
  if (hurtsPlayer) for (const p of alivePL()) if (!(hurtsPlayer === "lava" && p.lavaImmune) && Math.hypot(p.x - x, p.y - y) < rad + p.r) withP(p, () => hurtPlayer(2, hurtsPlayer === "lava" ? "env" : "mob",hurtsPlayer==="lava"?"flameward":"blastward"));
  // crates in the blast break
  for (let ty = Math.floor((y - rad) / T); ty <= Math.floor((y + rad) / T); ty++) for (let tx = Math.floor((x - rad) / T); tx <= Math.floor((x + rad) / T); tx++) if (G.room.grid[ty]?.[tx] === 2) breakCrate(tx, ty);
}
function breakCrate(tx, ty) {
  G.room.grid[ty][tx] = 0; burst(tx * T + 20, ty * T + 20, "#a07a4a", 10); stAdd("crates");
  { const L = G.room.lore; if (L && L.where === "crate" && !L.placed && (!L.tgt || (L.tgt[0] === tx && L.tgt[1] === ty))) lorePlace(G.room, tx * T + 20, ty * T + 20); }
  const r = Math.random();
  if (G.R?.mana && Math.random() < DATA.mana.crate) G.pickups.push({ kind: "mp", n: DATA.mana.orb, x: tx * T + 20, y: ty * T + 20, r: 9 });   // 12-01 木箱 1% 掉 MP
  if (r < 0.35) G.pickups.push({ kind: "coin", x: tx * T + 20, y: ty * T + 20, r: 7 });
  else if (r < 0.35 + 0.07 * DF().heal * (G.R.healMul ?? 1)) G.pickups.push({ kind: "heartsmall", x: tx * T + 20, y: ty * T + 20, r: 9 });
  else if (r < 0.45) G.pickups.push({ kind: "weapon", id: G.R.weaponDeck.draw(G.R.rng, G.P.weapons) ?? DATA.start.fallbackDrop, x: tx * T + 20, y: ty * T + 20, r: 16 });
}
// 月影苔庭的暴擊、爆炸、拾取動畫。沿用 burst 事件與連線同步，可用 ?pfx=0 關閉。
const PFX = { on: (() => { try { const q = new URLSearchParams(location.search).get("pfx"); return q !== "0"; } catch (e) { return true; } })(),   /* 12-07 主人看過編號影片：四個都留、上正式版 → 預設開（?pfx=0 關） */
  list: /** @type {any[]} */ ([]), room: /** @type {any} */ (null), critT: 0, img: /** @type {any} */ ({}),
  def: /** @type {any} */ ({ crit: { w: 216, h: 136, n: 11, cols: 4, ax: 84, ay: 80, fps: 15 }, boom: { w: 224, h: 200, n: 13, cols: 5, ax: 112, ay: 100, fps: 15 }, pick: { w: 112, h: 108, n: 16, cols: 4, ax: 56, ay: 54, fps: 15 } }) };
if (PFX.on && typeof Image !== "undefined") for (const k in PFX.def) { const im = new Image(); im.src = `art/claude/pfx/${k}.png?v=202612181937`; PFX.img[k] = im; }
// 這個特效現在要不要放：沒開、沒這種、省電畫質不放暴擊、暴擊每 0.12 秒最多一個（連射暴擊不要蓋滿畫面）
function pfxOk(kind) { if (!PFX.on || !PFX.def[kind]) return false; if (kind === "crit") { const now = performance.now(); if (G.particleTier === 0 || now - PFX.critT < 120) return false; PFX.critT = now; } return true; }
function pfxSpawn(kind, x, y, s) { if (!PFX.on || !PFX.def[kind]) return; if (G.room !== PFX.room) { PFX.list.length = 0; PFX.room = G.room; } if (PFX.list.length >= (G.maxPfx ?? 28)) PFX.list.shift(); PFX.list.push({ k: kind, x, y, t0: performance.now(), s: s > 1 ? 2 : 1 }); }
// 畫在粒子同一層（14a_draw_world）；用實際時間播，房客不跑 update 也會動
function pfxDraw() { if (!PFX.list.length) return; if (G.room !== PFX.room) { PFX.list.length = 0; return; } const now = performance.now(); let dead = false;
  for (const f of PFX.list) { const d = PFX.def[f.k], i = Math.floor((now - f.t0) / 1000 * d.fps); if (i >= d.n) { f.dead = dead = true; continue; } const im = PFX.img[f.k]; if (!im || !im.complete || !im.naturalWidth) continue;
    cx.drawImage(im, (i % d.cols) * d.w, Math.floor(i / d.cols) * d.h, d.w, d.h, Math.round(f.x - d.ax * f.s), Math.round(f.y - d.ay * f.s), d.w * f.s, d.h * f.s); }
  if (dead) PFX.list = PFX.list.filter((f) => !f.dead); }
function burst(x, y, c, n) { const pk = c[0] === "@" ? c.slice(1) : ""; if (pk && !pfxOk(pk)) return; if (NET.role === "host" && NET.fx.length < 60) { const f = /** @type {any} */ ([Math.round(x), Math.round(y), c, n]); f.rm = G.room; NET.fx.push(f); }   /* 12-05 分頭探索：記下是哪一間的特效 */
  if (pk) { pfxSpawn(pk, x, y, n); return; }
  n = Math.min(Math.ceil(n * (G.particleRate ?? 1)), (G.particleCap ?? 420) - G.parts.length);
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 40 + Math.random() * 180; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4, c, s: 2 + Math.random() * 3 }); } }

// 12-03 究極簡單：傷害數字很大時縮寫（中文 1.2萬／3.4億／5.6兆，英文 1.2K／3.4M／5.6B）
function bigNum(v) { v = Math.round(v); if (!isFinite(v)) return "∞"; const en = LANG === "en", N = en ? [1e12, 1e9, 1e6, 1e3] : [1e12, 1e8, 1e4], S = en ? ["T", "B", "M", "K"] : LANG === "ko" ? ["조", "억", "만"] : [_L("兆"), _L("億"), _L("萬")];   /* 12-06 韓文單位 */ for (let i = 0; i < N.length; i++) { const n = N[i]; if (v >= (en ? n * 10 : n)) return (v / n).toFixed(v >= n * 100 ? 0 : 1).replace(".0", "") + S[i]; } return String(v); }
// ---------------------------------------------------------------- 12-16 主人：傷害統計（後期平衡前先看得到傷害）
// 每個玩家 p.dg＝這局總傷害（房主／單人算，快照送給房客）；G.R.dmg＝只記「自己」的細項：t 總傷害、w 各武器、max 最高一擊（含溢出、炸彈道具不算）、mw 那一擊的武器、ct 戰鬥時間
// 算法：打到血的部分不算溢出（跟成就統計 dmg 一樣夾在剩餘血量），打掉的護盾也算；武器 id 由子彈／斬擊帶的 b.wid 決定，沒有的歸「其他」，燃燒另算
function dmgRec(n, hit, b) {
  const P = G.P, wid = b?.wid || "_etc"; if (!P || !(n > 0) || wid === "_no") return;
  P.dg = (P.dg || 0) + n;
  if (P !== G.ME || !G.R) return;
  const D = G.R.dmg || (G.R.dmg = { t: 0, w: {}, max: 0, mw: "", ct: 0 });
  D.t += n; D.w[wid] = (D.w[wid] || 0) + n;
  if (!b?.item && hit > D.max) { D.max = hit; D.mw = wid; }
}
// 每秒傷害：每 0.25 秒記一次 G.ME.dg，取 5 秒前那筆相減 ÷ 5（房客也一樣，用快照的 dg）；戰鬥時間＝房間裡還有活著的怪（出生動畫結束）的秒數
const DPS = { R: /** @type {any} */ (null), ring: new Float64Array(20), i: 0, acc: 0, val: 0, idle: 99 };
function dmgTick(dt) {
  const R = G.R, me = G.ME; if (!R || !me || G.state !== "play") return;
  const now = me.dg || 0;
  if (DPS.R !== R) { DPS.R = R; DPS.ring.fill(now); DPS.i = 0; DPS.acc = 0; DPS.val = 0; DPS.idle = 99; }
  for (const e of G.enemies) if (!e.dead && !(e.spawn > 0)) { const D = R.dmg || (R.dmg = { t: 0, w: {}, max: 0, mw: "", ct: 0 }); D.ct += dt; break; }
  DPS.acc += dt; if (DPS.acc < 0.25) return; DPS.acc = Math.min(0.25, DPS.acc - 0.25);
  const old = DPS.ring[DPS.i]; DPS.ring[DPS.i] = now; DPS.i = (DPS.i + 1) % DPS.ring.length;
  DPS.val = Math.max(0, (now - old) / (DPS.ring.length * 0.25)); DPS.idle = DPS.val > 0 ? 0 : DPS.idle + 0.25;
}
function dmgName(id) { return id === "_burn" ? _L("燃燒") : id === "_etc" ? _L("其他（道具、尖刺、衝撞、召喚物…）") : DATA.weapons[id]?.name ?? id; }
function dmgSummary() {
  const R = G.R, me = G.ME; if (!R || !me) return null; const D = R.dmg || { t: 0, w: {}, max: 0, mw: "", ct: 0 }, guest = NET.role === "guest";
  const tot = guest ? me.dg || 0 : D.t || 0, ct = D.ct || 0;
  return { tot, ct, dps: ct >= 1 ? tot / ct : 0, max: D.max || 0, mw: D.mw || "", guest, ws: guest ? [] : Object.entries(D.w || {}).sort((a, c) => c[1] - a[1]) };
}
// 結算畫面那一塊（包在註解記號裡：房主廣播結算畫面給房客時會拿掉，房客自己算自己的）
function dmgHtml() {
  const S = dmgSummary(); if (!S || !(S.tot > 0)) return "";
  const mm = Math.floor(S.ct / 60), ss = String(Math.floor(S.ct % 60)).padStart(2, "0"), esc = (t) => String(t).replace(/[<>&]/g, "");
  const head = S.guest ? _L`⚔ 總傷害 ${bigNum(S.tot)}　平均每秒 ${bigNum(S.dps)}` : _L`⚔ 總傷害 ${bigNum(S.tot)}　平均每秒 ${bigNum(S.dps)}　最高一擊 ${bigNum(S.max)}`;
  let h = `<!--dmgS--><div class="dmgStats" style="margin:8px auto 2px;max-width:440px;text-align:left;font-size:13px;line-height:1.55"><div style="color:#ffd25a">${head}</div>`;
  const top = S.ws.slice(0, 6), rest = S.ws.slice(6).reduce((s, w) => s + w[1], 0);
  if (rest > 0) top.push(["_more", rest]);
  for (const [id, v] of top) {
    const pct = Math.round(v / S.tot * 1000) / 10, col = DATA.weapons[id]?.color ?? "#9aa", nm = id === "_more" ? _L("其他武器") : dmgName(id);
    h += `<div style="display:flex;gap:6px;align-items:center"><span style="flex:0 0 38%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:${col}">${esc(nm)}</span><span style="flex:1 1 auto;height:6px;background:#1c2028"><i style="display:block;height:6px;width:${Math.min(100, pct)}%;background:${col}"></i></span><span style="flex:0 0 auto;min-width:92px;text-align:right">${bigNum(v)} (${pct}%)</span></div>`;
  }
  const note = S.guest ? _L`連線房客只統計總傷害。平均每秒＝總傷害 ÷ 戰鬥時間 ${mm}:${ss}` : _L`平均每秒＝總傷害 ÷ 戰鬥時間 ${mm}:${ss}（房間裡有怪的時間）`;
  return h + `<small style="color:#8a8f99">${note}</small></div><!--/dmgS-->`;
}
// 遊玩紀錄用的精簡版：d 總傷害、ps 平均每秒、mx 最高一擊、mw 那一擊的武器、ct 戰鬥秒數、tw 前 3 名武器 [id, 傷害]
function dmgBrief() {
  const S = dmgSummary(); if (!S || !(S.tot > 0)) return null; const r = (v) => Math.round(v);
  return { d: r(S.tot), ps: r(S.dps), mx: r(S.max), mw: S.mw || undefined, ct: r(S.ct), tw: S.ws.slice(0, 3).map(([id, v]) => [id, r(v)]) };
}
// 12-05 主人：藍量模式限定「幽幽詛咒」——被幽幽之王（子彈或本體）打到，接下來 4 秒上下左右顛倒；再被打到重新計時
function ghostCurse(p, e) {
  if (!G.R?.mana || !e?.ghost || !e.boss || !p || p.down) return;
  const fresh = !(p.confT > 0); p.confT = DATA.mana.ghostCurse.dur;
  if (fresh) { burst(p.x, p.y, "#b070ff", 16); G.texts.push({ x: p.x, y: p.y - 46, t: _L("👻 幽幽詛咒！方向顛倒"), c: "#d8a8ff", life: 1.4 }); }
}
// ---------------------------------------------------------------- enemy AI
// 11-30 資料驅動：AI 參數＝DATA.ai[ai] 預設值，再用敵人自己的 aiCfg 蓋掉（依敵人種類快取，不放在敵人物件上，所以不影響連線同步／存檔）
const aiCache = new WeakMap();
function aiCfg(d) { let c = aiCache.get(d); if (!c) { c = Object.assign({}, DATA.ai[d.ai], d.aiCfg); aiCache.set(d, c); } return c; }
function updateEnemy(e, dt) {
  if (e.spawn > 0) { e.spawn -= dt; return; }
  if(e.quakeT>0){e.quakeT-=dt;return;}
  e.t += dt; e.flash -= dt;
  e.freezeCd = (e.freezeCd ?? 0) - dt; e.slowT = (e.slowT ?? 0) - dt; e.hasteT = (e.hasteT ?? 0) - dt; e.reflT = (e.reflT ?? 0) - dt;
  e.bz = e.berserk && e.hp < e.maxHp * 0.4 ? 1 : 0;
  { const ak = scale().atk ?? 1; if (ak > 1) { const ex = dt * (ak - 1); e.stT -= ex; if (e.shT !== undefined) e.shT -= ex; } }   // endless: attack timers run faster
  if (!e.boss && (e.bz || e.hasteT > 0)) { const extra = dt * (e.bz ? 0.7 : 0.4); e.stT -= extra; if (e.shT !== undefined) e.shT -= extra; }
  // 12-01 終焉難度：不定時瞬移到你附近（前 0.4 秒先冒紫光提示）
  if (e.doomTp && e.spawn <= 0 && !(e.frozenT > 0)) { e.doomTpT -= dt; if (e.doomTpT <= 0.4 && !e.doomTpWarn) { e.doomTpWarn = 1; burst(e.x, e.y, "#c050ff", 8); } if (e.doomTpT <= 0) { const D = DF(); e.doomTpT = D.tpEvery[0] + Math.random() * (D.tpEvery[1] - D.tpEvery[0]); e.doomTpWarn = 0; for (let k = 0; k < 12; k++) { const a = Math.random() * TAU, rr = 90 + Math.random() * 90, x = G.P.x + Math.cos(a) * rr, y = G.P.y + Math.sin(a) * rr; if (x > T && x < VW - T && y > T && y < VH - T && !hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#c050ff", 12); e.x = x; e.y = y; burst(x, y, "#c050ff", 12); break; } } } }
  if (e.blink && e.spawn <= 0 && !(e.frozenT > 0)) {   /* 12-15 修：解凍後 frozenT 是負數，以前會永遠不瞬移 */ e.blinkT -= dt; if (e.blinkT <= 0.4 && !e.blinkWarn) { e.blinkWarn = 1; burst(e.x, e.y, "#d8a8ff", 6); } if (e.blinkT <= 0) { e.blinkT = 3.5 + Math.random(); e.blinkWarn = 0; const a = Math.atan2(e.y - G.P.y, e.x - G.P.x) + Math.PI, x = G.P.x + Math.cos(a) * 70, y = G.P.y + Math.sin(a) * 70; if (!hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#d8a8ff", 12); e.x = x; e.y = y; burst(x, y, "#d8a8ff", 12); } } }
  if (e.d.support && e.spawn <= 0 && !(e.frozenT > 0) && !e.bh && !(e.kbT > 0)) supportTick(e, dt);   // 12-15 修：冰凍／黑洞／擊飛中不能施法
  if (!e.boss && floorKind(e.x, e.y) === "lava" && !e.d.fireproof && !e.burnImm) e.burn = Math.max(e.burn, 1);   // non-fire monsters get burnt by lava too
  if (e.burn > 0) { e.burn -= dt; e.burnT -= dt; if (e.burnT <= 0) { e.burnT = 0.5; damageEnemy(e, 1.2 * Math.max(1, G.P.burn) * (G.P.burnMul ?? 1), false, false, { wid: "_burn" }); G.parts.push({ x: e.x, y: e.y - e.r, vx: 0, vy: -40, life: 0.4, c: "#ff8a2a", s: 3 }); } if (e.dead) return; }
  if (e.regen) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);
  // 12-17 新精英詞綴：火痕（走過的格子留下短暫的岩漿，自己不怕火）、磁暴（每幾秒把附近的玩家往牠拉，前 warn 秒冒藍光預警；翻滾、跳起來不會被拉）
  if (e.ember) { const EM = DATA.amp2.elite.ember; e.emberT = (e.emberT ?? EM.every) - dt; if (e.emberT <= 0) { e.emberT = EM.every; if (G.temps.length < EM.max) addTemp(Math.floor(e.x / T), Math.floor(e.y / T), "lava", EM.warn, EM.life); } }
  if (e.storm && !(e.frozenT > 0) && !e.bh) { const S = DATA.amp2.elite.storm; e.stormT -= dt;
    if (e.stormT <= S.warn && !e.stormWarn) { e.stormWarn = 1; burst(e.x, e.y, "#7ab8ff", 10); beep(260, 0.1, "sawtooth", 0.02, 300); }
    if (e.stormT <= 0) { e.stormT = S.every; e.stormWarn = 0; e.stormOn = S.pull; }
    if (e.stormOn > 0) { e.stormOn -= dt; for (const p of alivePL()) if (!(p.rollT > 0) && !(p.jumpT > 0)) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < S.r && d > e.r + (p.r ?? 12) + 8) { const a = Math.atan2(e.y - p.y, e.x - p.x); move(p, Math.cos(a) * S.v * dt, Math.sin(a) * S.v * dt, "player"); if (Math.random() < 0.4) G.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.3, c: "#7ab8ff", s: 3 }); } } } }
  const toP = Math.atan2(G.P.y - e.y, G.P.x - e.x), dP = dist(e, G.P), mode = e.d.ghost ? "ghost" : "walk";
  if (e.bh) return;   // 12-05 被引力干涉炮的黑洞吸住：位置由 bholeTick 控制，不能動、不能攻擊
  if (e.kbT > 0) {   // 12-02 被神器•掃帚擊飛中：越飛越慢，撞牆就停（撞牆冒白煙），飛行中不能行動
    const f = e.kbT / 0.55; e.kbT -= dt;
    if (move(e, e.kvx * dt * f * 1.6, e.kvy * dt * f * 1.6, mode)) { if (!e.kbHit) { e.kbHit = 1; burst(e.x, e.y, "#ffffff", 8); } e.kbT = Math.min(e.kbT, 0.05); }
    return;
  }
  if (e.frozenT > 0) { e.frozenT -= dt; return; }
  const sp = e.speed * dt * (e.slowT > 0 ? 0.5 : 1) * (e.bz ? 1.6 : 1) * (e.hasteT > 0 ? 1.4 : 1);
  if (e.boss) return updateBoss(e, dt, toP);
  const A = aiCfg(e.d), SH = e.d.shot, fire = (a) => { const n = SH.count ?? 1; for (let i = 0; i < n; i++) enemyShot(e, a + (n > 1 ? (i - (n - 1) / 2) * (SH.spread ?? 0.3) / Math.max(1, n - 1) : 0), SH.speed, SH.dmg ?? 1, SH.size ?? 6, e.d.color, { slow: SH.slow, freeze: SH.freeze, seed: SH.seed, seedP: SH.seedP }); };
  // 11-30 延遲圓形炸彈（任何 AI 都可以有 lob）：朝玩家腳下（稍微預判移動）丟一顆，地上出現紅圈，delay 秒後爆炸＋灼燒
  const LB = e.d.lob; if (LB) { e.lobT = (e.lobT ?? LB.every * (0.4 + Math.random() * 0.6)) - dt; if (e.lobT <= 0) { e.lobT = LB.every + Math.random(); if (dP < LB.range && los(e, G.P) && G.pickups.filter((q) => q.kind === "ebomb").length < 6) {
    const x = Math.max(T * 1.5, Math.min(VW - T * 1.5, G.P.x + (G.P.mx || 0) * 60)), y = Math.max(T * 1.5, Math.min(VH - T * 1.5, G.P.y + (G.P.my || 0) * 60));
    G.pickups.push({ kind: "ebomb", x, y, r: LB.r, t: LB.delay, t0: LB.delay, sx: Math.round(e.x), sy: Math.round(e.y), dmg: LB.dmg, burn: LB.burn }); beep(520, 0.06, "triangle", 0.03, -260); } } }
  if (SH && (e.d.ai === "chase" || e.d.ai === "swoop")) { e.shT = (e.shT ?? 1 + Math.random()) - dt; if (e.shT <= 0 && los(e, G.P)) { e.shT = 1 / (SH.rate * (DF().rate ?? 1)); fire(toP); } }
  switch (e.d.ai) {
    case "chase": move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode); break;
    case "wisp": { const a = toP + Math.sin(e.t * A.wobbleHz) * A.wobble; move(e, Math.cos(a) * sp, Math.sin(a) * sp, mode); break; }
    case "kite": {
      const want = dP < A.near ? -1 : dP > A.far ? 1 : 0, side = Math.sin(e.t * 0.9) > 0 ? 1 : -1;
      move(e, (Math.cos(toP) * want + Math.cos(toP + Math.PI / 2) * side * A.strafe) * sp, (Math.sin(toP) * want + Math.sin(toP + Math.PI / 2) * side * A.strafe) * sp, mode);
      e.stT -= dt;
      if (e.stT <= 0 && los(e, G.P)) { e.st = "aim"; e.stT = A.aim; e.aimA = toP; }
      if (e.st === "aim" && e.stT <= 0.05) { e.st = "idle"; fire(e.aimA); e.stT = 1 / e.d.shot.rate + Math.random() * A.jitter; }
      break;
    }
    case "turret": {
      e.stT -= dt;
      if (e.stT <= 0) { e.ang = (e.ang ?? 0) + 0.2; if (SH.ring !== false && !SH.spread) for (let i = 0; i < SH.count; i++) enemyShot(e, e.ang + i / SH.count * TAU, SH.speed); else if (los(e, G.P)) fire(toP); e.stT = 1 / (SH.rate * (DF().rate ?? 1)); }
      break;
    }
    case "charge": {
      e.stT -= dt;
      if (e.st === "idle") { move(e, Math.cos(toP) * sp * A.approach, Math.sin(toP) * sp * A.approach, mode); if (e.stT <= 0 && dP < A.range && los(e, G.P)) { e.st = "wind"; e.stT = A.wind; e.aimA = toP; } }
      else if (e.st === "wind") { if (e.stT <= 0) { e.st = "dash"; e.stT = A.dash; } }
      else if (e.st === "dash") { if (move(e, Math.cos(e.aimA) * A.dashSpeed * dt, Math.sin(e.aimA) * A.dashSpeed * dt, mode)) { e.st = "stun"; e.stT = A.stun; G.shake = Math.max(G.shake, 4); } else if (e.stT <= 0) { e.st = "idle"; e.stT = A.rest; } }
      else if (e.st === "stun" && e.stT <= 0) { e.st = "idle"; e.stT = A.recover; }
      break;
    }
    case "swoop": {   // 冰晶蝙蝠: circles the player, then dives straight through
      e.stT -= dt;
      if (e.st === "dive") { move(e, Math.cos(e.aimA) * e.speed * A.diveMul * dt, Math.sin(e.aimA) * e.speed * A.diveMul * dt, mode); if (e.stT <= 0) { e.st = "idle"; e.stT = A.rest + Math.random(); } }
      else { const a = toP + Math.PI / 2 * (e.t % 4 < 2 ? 1 : -1), want = dP > A.orbit ? 1 : -0.4; move(e, (Math.cos(a) * 0.8 + Math.cos(toP) * want) * sp, (Math.sin(a) * 0.8 + Math.sin(toP) * want) * sp, mode); if (e.stT <= 0) { e.st = "dive"; e.stT = A.dive; e.aimA = toP; } }
      break;
    }
    case "blink": {   // 霜術士: keeps away, blinks to a new spot, then fires a slowing orb
      e.stT -= dt;
      const want = dP < A.near ? -1 : dP > A.far ? 1 : 0; move(e, Math.cos(toP) * want * sp, Math.sin(toP) * want * sp, mode);
      if (e.stT <= 0) {
        for (let k = 0; k < 20; k++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20, d = Math.hypot(x - G.P.x, y - G.P.y); if (d > A.minD && d < A.maxD && G.room.grid[Math.floor(y / T)][Math.floor(x / T)] === 0) { burst(e.x, e.y, "#cfe8ff", 10); e.x = x; e.y = y; burst(x, y, "#cfe8ff", 10); break; } }
        if (los(e, G.P)) fire(Math.atan2(G.P.y - e.y, G.P.x - e.x));
        e.stT = 1 / (SH.rate * (DF().rate ?? 1)) + A.extra;
      }
      break;
    }
    case "vine": {   // 11-30 纏藤怪：追上就纏住玩家（玩家不能移動、持續扣血）；翻滾 rolls 次＋被打中 hits 次才掙脫，掉在地上一下又繼續追
      if (e.st === "grab") {
        const p = G.PL.find((q) => q.id === e.grabPid);
        const free = (why) => { if (p && p.grabId === e.id) p.grabId = 0; e.grabPid = 0; e.st = "fallen"; e.stT = A.fall; e.cdT = A.cd; const a = Math.random() * TAU; for (let k = 0; k < 6; k++) { const x = (p ?? e).x + Math.cos(a + k) * 36, y = (p ?? e).y + Math.sin(a + k) * 36; if (!hits(x, y, e.r, "walk")) { e.x = x; e.y = y; break; } } burst(e.x, e.y, "#6ad45a", 14); if (why) G.texts.push({ x: e.x, y: e.y - 24, t: why, c: "#9aff7a", life: 1 }); };
        if (!p || p.down || p.grabId !== e.id) { free(""); break; }
        e.x = p.x; e.y = p.y - 2; e.grabT += dt; e.tickT -= dt;
        if (Math.hypot(p.inp?.mx || 0, p.inp?.my || 0) > 0.3) e.grip = (e.grip ?? 0) + A.wigglePow * dt;   // 11-30 推搖桿／方向鍵也在掙扎
        if (e.tickT <= 0) { e.tickT = A.tick; withP(p, () => hurtPlayer(A.dmg, "dot")); }
        if ((e.grip ?? 0) >= 100) free(_L("掙脫了！")); else if (e.grabT >= A.maxT) free(_L("藤蔓鬆開了"));
        break;
      }
      if (e.st === "fallen") { e.stT -= dt; if (e.stT <= 0) e.st = "idle"; break; }
      e.cdT = (e.cdT ?? 0) - dt; move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode);
      if (e.cdT <= 0 && dP < e.r + G.P.r + A.reach && !G.P.grabId && !G.P.down && G.P.rollT <= 0 && G.PL.includes(G.P)) {
        e.st = "grab"; e.grabPid = G.P.id; G.P.grabId = e.id; e.grabT = 0; e.tickT = 0.5; e.hitsN = 0; e.rollsN = 0; e.grip = 0;
        G.texts.push({ x: G.P.x, y: G.P.y - 34, t: _L("被藤蔓纏住了！翻滾、射擊或推搖桿掙脫"), c: "#9aff7a", life: 1.6 }); burst(G.P.x, G.P.y, "#3f9a3a", 16);
      }
      break;
    }
    case "core": {   // 12-07 一王的苔核：不會動、不會打人，活著就每半秒幫王回一點血（綠線連到王）；時間到或王不在就枯掉
      const C = DATA.boss1.cores, b = G.enemies.find((q) => q.boss && !q.dead); e.coreT = (e.coreT ?? C.life) - dt;
      if (!b || e.coreT <= 0) { e.dead = true; burst(e.x, e.y, "#9adf5a", 12); break; }
      e.tickT = (e.tickT ?? 0.5) - dt; if (e.tickT <= 0) { e.tickT = 0.5; if (b.hp < b.maxHp) { b.hp = Math.min(b.maxHp, b.hp + b.maxHp * C.heal * 0.5); G.texts.push({ x: b.x + (Math.random() - 0.5) * 30, y: b.y - b.r - 8, t: "+", c: "#9adf5a", life: 0.5 }); } G.lines.push({ x0: Math.round(e.x), y0: Math.round(e.y), x1: Math.round(b.x), y1: Math.round(b.y), life: 0.3, c: "#9adf5a" }); }
      break;
    }
    case "bomber": {
      if (e.st === "fuse") { e.stT -= dt; if (e.stT <= 0) { e.dead = true; explode(e.x, e.y, e.d.blast, A.dmg, true); } }
      else { move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode); if (dP < A.trigger) { e.st = "fuse"; e.stT = A.fuse; } }
      break;
    }
  }
}
// 11-29 support monsters: priest heals + shields allies, horn speeds the whole room up, sentinel calls reinforcements while it can see you
function supportTick(e, dt) {
  e.supT = (e.supT ?? 2 + Math.random() * 2) - dt; if (e.supT > 0) return;
  const kind = e.d.support, S = DATA.support[kind], near = G.enemies.filter((q) => q !== e && !q.dead && q.spawn <= 0);
  if (kind === "heal") { e.supT = S.every; let n = 0; for (const q of near) if (dist(q, e) < S.radius) { q.hp = Math.min(q.maxHp, q.hp + q.maxHp * S.heal); q.shield = Math.max(q.shield ?? 0, q.maxHp * S.shield); n++; G.lines.push({ x0: e.x, y0: e.y, x1: q.x, y1: q.y, life: 0.3, c: "#7affa8" }); } if (n) { burst(e.x, e.y, "#7affa8", 16); G.texts.push({ x: e.x, y: e.y - e.r - 12, t: _L("✚ 治療"), c: "#7affa8", life: 0.8 }); } }
  else if (kind === "horn") { e.supT = S.every; for (const q of near) q.hasteT = S.dur; e.hasteT = S.dur; burst(e.x, e.y, "#ffb84a", 24); G.shake = Math.max(G.shake, 4); G.texts.push({ x: e.x, y: e.y - e.r - 12, t: _L("♪ 戰鼓！全體加速"), c: "#ffb84a", life: 1.2 }); beep(180, 0.3, "sawtooth", 0.05, 80); }
  else if (kind === "alarm") { e.supT = S.every; if (!los(e, G.P) || G.enemies.length >= S.cap) { e.supT = 1; return; } const pool = DATA.floors[G.R.floor].pool; for (let i = 0; i < S.count; i++) { const a = Math.random() * TAU, x = e.x + Math.cos(a) * 50, y = e.y + Math.sin(a) * 50; if (!hits(x, y, 14, "walk")) addEnemy(pool[Math.floor(Math.random() * pool.length)], x, y, Math.random, { noElite: true }); } G.texts.push({ x: e.x, y: e.y - e.r - 12, t: _L("◉ 發現入侵者！增援來了"), c: "#d8a8ff", life: 1.2 }); }
}
// 11-29 boss phases at 66% / 33%: brief invulnerability, shockwave, elite guards, faster patterns; phase 3 adds the "nuke" ultimate
function bossPhase(e) {
  if (e.projG) return projPhase(e);   // 12-15 失序世界的王：三個投影共用階段，換階段時改房間法則
  const BR = DATA.bossRules, ph = e.hp <= e.maxHp * BR.phaseAt[1] ? 3 : e.hp <= e.maxHp * BR.phaseAt[0] ? 2 : 1;
  if (ph <= (e.phase ?? 1)) return;
  e.phase = ph; e.inv = BR.phaseInv; e.st = "move"; e.stT = BR.phaseInv; G.shake = 16;
  for (let i = 0; i < BR.phaseRing; i++) enemyShot(e, i / BR.phaseRing * TAU, 150, 1, 8, e.d.color);
  const pool = DATA.floors[G.R.floor].pool;
  for (let i = 0; i < ph; i++) { const a = i / ph * TAU, x = e.x + Math.cos(a) * 90, y = e.y + Math.sin(a) * 90; if (!hits(x, y, 16, "walk")) { const g = addEnemy(pool[(i * 3) % pool.length], x, y, Math.random, { forceElite: true }); g.spawn = 0.6; } }
  { const ult = e.ghost ? "nuke" : DATA.bosses[G.R.floor]?.ult ?? "nuke"; if (ph === 3 && !e.patterns.includes(ult)) e.patterns = [...e.patterns, ult]; }   // 12-07 每隻王自己的大招（一王拉扯、二王冰封、三王和幽幽之王才是全場轟炸）
  const ult3 = e.patterns.includes("pull") ? _L`⚠⚠ ${e.name} 最終階段！小心藤蔓拉扯` : e.patterns.includes("icetomb") ? _L`⚠⚠ ${e.name} 最終階段！小心整個房間結冰` : _L`⚠⚠ ${e.name} 最終階段！小心全場轟炸`;
  banner(ph === 2 ? _L`⚠ ${e.name} 進入第二階段！` : ult3);
}
// 預警、實際光束和傷害沿用同一個取樣間距，只有頭目房掩體會攔截。
function beamLength(e) {
  const dx = Math.cos(e.aimA), dy = Math.sin(e.aimA);
  let len = 0;
  while (len < 1100) {
    const gx = Math.floor((e.x + dx * len) / T), gy = Math.floor((e.y + dy * len) / T);
    if (G.room.grid?.[gy]?.[gx] === 6) break;
    len += 8;
  }
  return len;
}
function updateBoss(e, dt, toP) {
  bossPhase(e); e.inv = (e.inv ?? 0) - dt;
  e.stT -= dt; e.ang += dt;
  const BR = DATA.bossRules, rage = BR.rage[Math.min(BR.rage.length, e.phase ?? 1) - 1] * (e.rateMul ?? 1) * (DF().rate ?? 1) * (e.ghost && ghostLow(e) ? 1 + DATA.amp.laststand.rate * e.lastE : 1);   // 12-01 終焉：Boss 出招也快 2 倍；12-09 幽幽之王吸收背水一戰：殘血出招更快
  if (e.ghost) ghostTick(e, dt);
  if (e.st === "move") { const a = toP + Math.sin(e.t) * 0.8, bs = e.speed * (DF().spd ?? 1); move(e, Math.cos(a) * bs * dt, Math.sin(a) * bs * dt, "walk"); if (e.stT <= 0) { e.st = nextPattern(e); e.stT = DATA.bossPatterns[e.st]; e.k = 0; e.vt = 0; e.aimA = toP; } return; }
  switch (e.st) {
    case "ring": if (e.k < 3 && e.stT < 1.2 - e.k * 0.4) { const n = Math.round(14 * rage); for (let i = 0; i < n; i++) enemyShot(e, i / n * TAU + e.k * 0.2, 170, 1, 7, e.d.color); e.k++; } break;
    case "spiral": e.k += dt; while (e.k > 0.07 / rage) { e.k -= 0.07 / rage; enemyShot(e, e.ang * 4, 190, 1, 6, e.d.color); enemyShot(e, e.ang * 4 + Math.PI, 190, 1, 6, e.d.color); } break;
    case "charge": if (e.stT > 1.1) e.aimA = toP; else if (e.stT > 0.4) { if (move(e, Math.cos(e.aimA) * 460 * rage * dt, Math.sin(e.aimA) * 460 * rage * dt, "walk")) { G.shake = 10; for (let i = 0; i < 10; i++) enemyShot(e, i / 10 * TAU, 150, 1, 6, e.d.color); e.stT = 0.4; } } break;
    case "rain": if (e.k < 5 && e.stT < 1.6 - e.k * 0.2) { G.pickups.push({ kind: "warn", x: G.P.x + (Math.random() - 0.5) * 120, y: G.P.y + (Math.random() - 0.5) * 120, r: 34, t: 0.9, lava: (e.theme ?? G.R.floor) === 3 }); e.k++; } break;
    // 苔石巨像: ground slam = two slow, wide rings; spores = big lingering clouds
    case "slam": if (e.k < 2 && e.stT < 1.4 - e.k * 0.6) { G.shake = 12; const n = Math.round(22 * rage); for (let i = 0; i < n; i++) enemyShot(e, i / n * TAU + e.k * 0.15, 120, 1, 9, "#9ad48a"); burst(e.x, e.y, "#7a5a32", 30); e.k++; } break;
    case "spore": if (e.k === 0) { e.k = 1; for (let i = 0; i < 7; i++) enemyShot(e, Math.atan2(G.P.y - e.y, G.P.x - e.x) + (i - 3) * 0.32, 70 + Math.random() * 40, 1, 13, "#c87ad4", { life: 6, seed: "sprout", seedP: 0.3 }); } break;
    // 12-07 一王新招（主人選「藤蔓與孢子」）：藤蔓鞭＝先跟著瞄、鎖定後地上出綠色預警線、warn 秒後整條抽下去，抽中會被往王身上拖；每階段多抽一下（k 的最低位＝已鎖定）
    case "vine": { const V = DATA.boss1.vine, n = Math.min(3, e.phase ?? 1), per = (DATA.bossPatterns.vine - 0.15) / n, i = e.k >> 1; e.vt += dt;
      if (i < n) { if (!(e.k & 1)) { e.aimA = toP; if (e.vt >= per - V.warn) { e.k |= 1; vineWarn(e, V); } } else if (e.vt >= per) { e.vt = 0; e.k = (i + 1) * 2; vineStrike(e, V); } } break; }
    // 種苔核：場上長出幾顆苔核（不會攻擊），活著就一直幫王回血，逼玩家選打王還是先清核；已經有的就補到滿
    case "cores": if (e.k === 0) { e.k = 1; const C = DATA.boss1.cores, isCore = (q) => !q.dead && q.type === "mosscore"; let alive = G.enemies.filter(isCore).length, made = 0;
      for (let t = 0; t < 60 && alive < C.n; t++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20;
        if (Math.hypot(x - e.x, y - e.y) < 120 || hits(x, y, 14, "walk") || G.enemies.some((q) => isCore(q) && Math.hypot(q.x - x, q.y - y) < 150) || alivePL().some((p) => Math.hypot(p.x - x, p.y - y) < 80)) continue;
        const c = addEnemy("mosscore", x, y, Math.random, { noElite: true }); c.spawn = 0.5; c.coreT = C.life; alive++; made++; }
      if (made) G.texts.push({ x: e.x, y: e.y - e.r - 24, t: _L("🌱 苔核在幫它回血，先打掉！"), c: "#9adf5a", life: 1.8 }); } break;
    // 大招「拉扯」（取代全場轟炸）：王站定把所有人往身上拖（翻滾中不會被拖），同時一圈一圈放慢孢子
    case "pull": { const U = DATA.boss1.pull; if (e.k === 0) { e.k = 1; e.pt = 0; banner(_L("🌿 藤蔓拉扯！往外跑，別被拖過去")); G.shake = Math.max(G.shake, 8); }
      for (const p of alivePL()) if (p.rollT <= 0) { const a = Math.atan2(e.y - p.y, e.x - p.x); move(p, Math.cos(a) * U.pow * dt, Math.sin(a) * U.pow * dt, "player"); }
      e.pt -= dt; if (e.pt <= 0) { e.pt = 0.12; for (const p of alivePL()) G.lines.push({ x0: e.x, y0: e.y, x1: p.x, y1: p.y, life: 0.14, c: "#4fae3a" }); }
      e.vt += dt; if (e.vt >= U.ring / rage) { e.vt = 0; const off = Math.random() * TAU; for (let i = 0; i < U.ringN; i++) enemyShot(e, off + i / U.ringN * TAU, U.ringSpeed, 1, 9, "#c87ad4", { life: 5 }); }
      break; }
    // 12-07 二王新招（主人選「冰牆切場地」）：全場結冰＝warn 秒後整個地板結冰（走路變慢），只留幾塊沒結冰的地方
    case "glaze": if (e.k === 0) { e.k = 1; const Z = DATA.boss2.glaze, isl = []; for (let t = 0; t < 60 && isl.length < Z.islands; t++) { const x = 2 + Math.floor(Math.random() * (RW - 4)), y = 2 + Math.floor(Math.random() * (RH - 4)); if (G.room.grid[y][x] === 0 && isl.every((q) => Math.hypot(q[0] - x, q[1] - y) > 4.5)) isl.push([x, y]); }
      G.temps = G.temps.filter((t) => t.kind !== "glaze"); G.temps.push({ tx: -1, ty: -1, kind: "glaze", warn: Z.warn, life: Z.life, isl, ir: Z.islandR }); banner(_L("❄ 地板要結冰了！站到沒結冰的地方")); } break;
    // 冰牆：在玩家和王之間升起一排可以打碎的冰牆（第二階段起再加一排垂直的，把人夾在角落）
    case "icewall": if (e.k === 0) { e.k = 1; const ps = alivePL(), n = (e.phase ?? 1) >= 2 ? 2 : 1; for (let j = 0; j < n && ps.length; j++) iceWallLine(e, ps[Math.floor(Math.random() * ps.length)], j); } break;
    // 反彈冰球：大顆、慢、會在牆和冰牆之間反彈好幾次
    case "bounce": { const B = DATA.boss2.bounce, n = B.n[Math.min(B.n.length, e.phase ?? 1) - 1]; if (e.k < n && e.stT < 1.3 - e.k * (1.1 / n)) { enemyShot(e, toP + (e.k % 2 ? 1 : -1) * (0.18 + 0.14 * Math.floor(e.k / 2)), B.speed, 1, B.r, "#bfefff", { slow: 1, bounce: B.bounces, life: B.life }); e.k++; } break; }
    // 大招「冰封」（取代全場轟炸）：冰從四邊凍進來，只剩房間中央一塊；外面站著會凍傷。期間女王瞬移到外圈朝人射冰錐
    case "icetomb": { const U = DATA.boss2.tomb; if (e.k === 0) { e.k = 1; G.temps = G.temps.filter((t) => t.kind !== "tomb" && t.kind !== "glaze"); G.temps.push({ tx: -1, ty: -1, kind: "tomb", warn: U.warn, life: U.life, kx: U.kx, ky: U.ky }); banner(_L("🧊 冰封！快回到房間中央")); G.shake = Math.max(G.shake, 8); }
      else if (e.k <= 3 && e.stT < DATA.bossPatterns.icetomb - U.warn - 0.5 - (e.k - 1) * 1.5) { e.k++;
        for (let t = 0; t < 40; t++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (!tombFree(U, Math.floor(x / T), Math.floor(y / T)) && !hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#bfefff", 20); e.x = x; e.y = y; burst(x, y, "#bfefff", 20); break; } }
        const p = alivePL().sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]; if (p) { const a0 = Math.atan2(p.y - e.y, p.x - e.x); for (let i = -2; i <= 2; i++) enemyShot(e, a0 + i * 0.16, 230 * rage, 1, 6, "#bfefff", { slow: 1 }); } }
      break; }
    // 冰霜女王: aimed ice fans (slow), freezes the floor around you, blinks and drops an ice ring
    case "shards": if (e.k < 3 && e.stT < 1.4 - e.k * 0.4) { const a0 = Math.atan2(G.P.y - e.y, G.P.x - e.x); for (let i = -3; i <= 3; i++) enemyShot(e, a0 + i * 0.14, 260 * rage, 1, 6, "#bfefff", { slow: 1, freeze: i === 0 ? e.d.freeze : 0 }); e.k++; } break;
    case "frostfield": if (e.k === 0) { e.k = 1; const tx = Math.floor(G.P.x / T), ty = Math.floor(G.P.y / T); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3) addTemp(tx + dx, ty + dy, "frost", 0.7, 5); } break;
    case "blink": if (e.k === 0) { e.k = 1; for (let k = 0; k < 30; k++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (Math.hypot(x - G.P.x, y - G.P.y) > 180 && !hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#bfefff", 24); e.x = x; e.y = y; burst(x, y, "#bfefff", 24); break; } } } else if (e.k === 1 && e.stT < 0.6) { e.k = 2; for (let i = 0; i < 16; i++) enemyShot(e, i / 16 * TAU, 180, 1, 7, "#bfefff", { slow: 1, freeze: i % 4 === 0 ? e.d.freeze : 0 }); } break;
    // 熔岩魔神: cracks the floor into lava around and ahead of you
    case "lavafloor": if (e.k === 0) { e.k = 1; const tx = Math.floor(G.P.x / T), ty = Math.floor(G.P.y / T); for (let i = 0; i < 12; i++) addTemp(tx + Math.round((Math.random() - 0.5) * 6), ty + Math.round((Math.random() - 0.5) * 4), "lava", 0.9, 3.2); } break;
    // final phase ultimate: the whole room is bombarded except a few safe circles
    case "nuke": if (e.k === 0) { e.k = 1; const zones = []; for (let t = 0; t < 40 && zones.length < 3; t++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (G.room.grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && zones.every((z) => Math.hypot(z.x - x, z.y - y) > 160)) zones.push({ x, y }); } for (const z of zones) G.pickups.push({ kind: "safe", x: z.x, y: z.y, r: 46, t: 2.2 }); G.pickups.push({ kind: "nuke", x: VW / 2, y: VH / 2, r: 0, t: 2.2 }); banner(_L("☢ 全場轟炸！快躲進綠色安全圈")); } break;
    // 11-30 幽幽之王吸收聚能透鏡後學會：先瞄準（地上一條細線），0.8 秒後整條線打一次
    case "beam": if (e.k === 0) { e.k = 1; e.aimA = toP; } else if (e.k === 1 && e.stT < 0.8) { e.k = 2; const cA = Math.cos(e.aimA), sA = Math.sin(e.aimA); const L = beamLength(e); G.lines.push({ x0: e.x, y0: e.y, x1: e.x + cA * L, y1: e.y + sA * L, life: 0.3, c: "#ff4ad8", w: 10 }); G.shake = Math.max(G.shake, 8);
      for (const p of alivePL()) { const px = p.x - e.x, py = p.y - e.y, t = px * cA + py * sA, d = Math.abs(px * sA - py * cA); if (t > 0 && t < L + p.r && d < 16 + p.r) withP(p, () => hurtPlayer(1)); } } break;
    case "summon": if (e.k === 0) { e.k = 1; const th = e.theme ?? G.R.floor, pool = DATA.bosses[th]?.summon ?? DATA.floors[G.R.floor].pool; for (let i = 0; i < 2 + th && G.enemies.filter((q) => !q.dead).length < BR.summonCap; i++) addEnemy(pool[i % pool.length], e.x + Math.cos(i * 2) * 70, e.y + Math.sin(i * 2) * 70, Math.random, { noElite: true }); } break;
  }
  if (e.stT <= 0) { e.st = "move"; e.stT = BR.rest / rage; }
}
// 12-07 一王藤蔓鞭：從王身上往瞄準方向抽一條，碰到牆／木箱／掩體就停（可以躲在掩體後面）。預警線放在 G.lines（tg＝寬度），連線房客也看得到
function vineReach(e, V) { const cA = Math.cos(e.aimA), sA = Math.sin(e.aimA); let L = e.r; while (L < V.len && !solidAt(Math.floor((e.x + cA * (L + 8)) / T), Math.floor((e.y + sA * (L + 8)) / T), "bullet")) L += 8; return L; }
function vineWarn(e, V) { const L = vineReach(e, V); G.lines.push({ x0: Math.round(e.x), y0: Math.round(e.y), x1: Math.round(e.x + Math.cos(e.aimA) * L), y1: Math.round(e.y + Math.sin(e.aimA) * L), life: V.warn, c: "#7adf5a", tg: V.w * 2 }); beep(240, 0.08, "triangle", 0.03, 120); }
function vineStrike(e, V) {
  const cA = Math.cos(e.aimA), sA = Math.sin(e.aimA), L = vineReach(e, V);
  G.lines.push({ x0: Math.round(e.x), y0: Math.round(e.y), x1: Math.round(e.x + cA * L), y1: Math.round(e.y + sA * L), life: 0.35, c: "#3f9a3a", w: V.w, v: 1 }); G.shake = Math.max(G.shake, 7); beep(150, 0.12, "sawtooth", 0.05, -70);
  for (let d = e.r; d < L; d += 36) burst(e.x + cA * d, e.y + sA * d, "#6ad45a", 3);
  for (const p of alivePL()) { const px = p.x - e.x, py = p.y - e.y, t = px * cA + py * sA; if (t < 0 || t > L + p.r || Math.abs(px * sA - py * cA) > V.w + p.r) continue;
    const landed = withP(p, () => hurtPlayer(1));
    if (landed && !p.down) { const dd = Math.hypot(px, py) || 1; let d = Math.min(V.yank, Math.max(0, dd - e.r - p.r - 8)); while (d > 0) { const s = Math.min(10, d); if (move(p, -px / dd * s, -py / dd * s, "player")) break; d -= s; } burst(p.x, p.y, "#3f9a3a", 10); } }   // 抽中會被往王身上拖一段（分小步走，不會穿牆）
}
// 12-07 二王冰牆：第 0 排擋在玩家和王中間（跟王→玩家的方向垂直），第 1 排放在玩家側邊；不蓋在人和怪身上，總數有上限
function iceWallLine(e, p, j) {
  const W = DATA.boss2.wall, dx = e.x - p.x, dy = e.y - p.y, ptx = Math.floor(p.x / T), pty = Math.floor(p.y / T), horizGap = Math.abs(dx) > Math.abs(dy), side = Math.random() < 0.5 ? 1 : -1;
  let cxT = ptx, cyT = pty, vert;
  if (j === 0) { vert = horizGap; if (horizGap) cxT += Math.sign(dx || 1) * 2; else cyT += Math.sign(dy || 1) * 2; }
  else { vert = !horizGap; if (horizGap) cyT += (pty + side * 2 < 1 || pty + side * 2 > RH - 2 ? -side : side) * 2; else cxT += (ptx + side * 2 < 1 || ptx + side * 2 > RW - 2 ? -side : side) * 2; }
  let cnt = G.temps.filter((t) => t.kind === "icewall").length; const half = Math.floor(W.len / 2);
  for (let i = -half; i < W.len - half && cnt < W.max; i++) { const tx = vert ? cxT : cxT + i, ty = vert ? cyT + i : cyT; if (tx < 1 || ty < 1 || tx > RW - 2 || ty > RH - 2) continue;
    const v = G.room.grid[ty][tx], x = tx * T + 20, y = ty * T + 20; if (v !== 0 && v !== 4) continue;
    if (alivePL().some((q) => Math.abs(q.x - x) < 24 + q.r && Math.abs(q.y - y) < 24 + q.r) || G.enemies.some((q) => !q.dead && Math.abs(q.x - x) < 20 + q.r && Math.abs(q.y - y) < 20 + q.r)) continue;
    G.temps = G.temps.filter((t) => !(t.tx === tx && t.ty === ty)); G.temps.push({ tx, ty, kind: "icewall", warn: W.warn, life: W.life, hp: W.hp, hp0: W.hp }); cnt++; }
  beep(900, 0.1, "triangle", 0.03, 400);
}
// 11-30 幽幽之王：每 rotateEvery 招換模仿下一個王（換顏色、喊一聲）；第三階段每 6 招插一次全場轟炸
function nextPattern(e) {
  if (!e.ghost) return e.patterns[e.pi++ % e.patterns.length];
  e.pi++;
  if ((e.phase ?? 1) >= 3 && e.pi % 6 === 0) return "nuke";
  if (e.ti >= DATA.ghost.rotateEvery) { e.ti = 0; e.theme = e.theme % 3 + 1; const b = DATA.bosses[e.theme]; e.d.color = b.color; burst(e.x, e.y, b.color, 30); G.texts.push({ x: e.x, y: e.y - e.r - 24, t: _L`👑 模仿「${b.name}」！`, c: b.color, life: 1.6 }); }
  const list = DATA.bosses[e.theme].patterns.concat(e.beam ? ["beam"] : []);
  return list[(e.ti++ + e.pi) % list.length];
}
function ghostTick(e, dt) {
  e.dodgeCd = (e.dodgeCd ?? 0) - dt;
  if (e.lastE && !e.lastOn && ghostLow(e)) { e.lastOn = 1; burst(e.x, e.y, "#ff7a7a", 26); G.texts.push({ x: e.x, y: e.y - e.r - 24, t: _L("💢 幽幽之王背水一戰！"), c: "#ff7a7a", life: 1.6 }); }   // 12-09 吸收了背水一戰：血量掉到四分之一以下提示一次
  if (e.maxShield > 0 && e.shield < e.maxShield) { e.shRegen = (e.shRegen ?? 8) - dt; if (e.shRegen <= 0) { e.shRegen = 8; e.shield = e.maxShield; burst(e.x, e.y, "#7ad0ff", 16); } }
  if (e.magnet && e.spawn <= 0) for (const p of alivePL()) if (p.rollT <= 0) { const a = Math.atan2(e.y - p.y, e.x - p.x); move(p, Math.cos(a) * e.magnet * dt, Math.sin(a) * e.magnet * dt, "player"); }
}
// 只記錄系統模式的守護者寶箱。任務、詛咒與寶物房獎勵各自獨立。
G.restoreChests=()=>{
  const c=G.room;
  if(!G.R?.sys||!c?.bossCount||!c.bossLoot)return;
  for(const drop of c.bossLoot){
    if(drop.opened||G.pickups.some(it=>it.bossBox===drop.id&&!it.gone))continue;
    let best=Infinity,x=VW/2,y=VH/2;
    for(let j=1;j<c.grid.length-1;j++)for(let i=1;i<c.grid[j].length-1;i++){
      if(c.grid[j][i]!==0)continue;
      const px=(i+.5)*T,py=(j+.5)*T;
      const blocked=G.pickups.some(it=>["chest","portal","relic","weapon"].includes(it.kind)&&Math.hypot(it.x-px,it.y-py)<60);
      const score=Math.hypot(px-drop.x,py-drop.y)+(blocked?1e4:0)+(Math.hypot(px-VW/2,py-VH/2-110)<85?1e4:0);
      if(score<best){x=px;y=py;best=score;}
    }
    G.pickups.push({kind:"chest",x,y,r:22,bossBox:drop.id});
  }
  c.items=G.pickups;
};
function bossDown(e) {
  // 12-09 系統模式一間有 1～3 隻王：每隻倒下都給結晶，全部倒下才算清房（開門、傳送門、成長）
  // 12-13 主人：有幾隻王就要有幾個寶箱 → 前面倒下的王也在倒下的位置掉一個寶箱（以前只有最後一隻掉）
  const bossLeft = G.enemies.filter((q) => q.boss && !q.dead).length;
  const tracked=G.R.sys&&G.room.bossCount;
  if(tracked){
    const loot=G.room.bossLoot??=[];
    const count=Math.min(3,G.room.bossCount-bossLeft);
    while(loot.length<count)loot.push({id:loot.length+1,x:e.x,y:e.y});
    G.restoreChests();
  }
  if (bossLeft > 0) {
    stAdd("bosses");
    if(!tracked){ let x = clamp(e?.x ?? VW / 2, 2 * T, VW - 2 * T), y = clamp(e?.y ?? VH / 2, 2 * T, VH - 2 * T); if (Math.hypot(x - VW / 2, y - (VH / 2 + 110)) < 70) y -= 80;   /* 別壓在之後的傳送門上 */
      const tx = Math.floor(x / T), ty = Math.floor(y / T); if (G.room.grid?.[ty]?.[tx] !== 0) { x = VW / 2 - 40 * bossLeft - 40; y = VH / 2; }   /* 倒在障礙物上就改放中間 */
      G.pickups.push({ kind: "chest", x, y, r: 22 }); }
    const n = Math.round((3 + G.R.floor * 2) * G.R.mult * (G.R.endless ? 1 + 0.25 * G.R.loop : 1));
    G.R.crystals += n; G.texts.push({ x: VW / 2, y: VH / 2 - 40, t: `+${n} 💎`, c: "#7ae8ff", life: 2 });
    banner(_L`${DATA.bosses[G.R.floor].name} 倒下一隻！還剩 ${bossLeft} 隻`);
    return;
  }
  G.room.cleared = true; stAdd("bosses"); if (G.R.diff === "doom") stAdd("doomBosses");   // 12-01 終焉成就
  if(G.R.floor<=3)stAdd("guardRooms");
  G.forge?.loot(e,true);
  farmSeedRoll(true);   // 12-18 田園：打倒大關的王必掉作物種子，有機率掉靈花種子
  if (G.room.lore?.where === "boss") lorePlace(G.room, VW / 2 - 110, VH / 2 + 110);   // 12-13 修：這行以前被上面的註解吃掉，Boss 房的傳說碎片（9、10 號）拿不到
  const n = Math.round((3 + G.R.floor * 2 + (G.R.floor === 4 ? DATA.ghost.reward : 0)) * G.R.mult * (G.R.endless ? 1 + 0.25 * G.R.loop : 1) * (altarOn() ? DATA.altar.bossCry : 1));   // 12-02 貪婪祭壇 Boss 結晶 ×2
  G.R.crystals += n; G.texts.push({ x: VW / 2, y: VH / 2 - 40, t: `+${n} 💎`, c: "#7ae8ff", life: 2 });
  if (CTRL.feel) { const F = DATA.feel.boss; G.shake = Math.max(G.shake, F.shake); G.hitstop = Math.max(G.hitstop, F.stop); G.whiteFx = F.white; }   /* 12-03 打擊感：Boss 倒下大震＋慢動作＋白閃 */
  if(!tracked)G.pickups.push({ kind: "chest", x: VW / 2 + 40, y: VH / 2, r: 22 });
  G.pickups.push({ kind: "portal", x: VW / 2, y: VH / 2 + 110, r: 26 });
  banner(_L`${DATA.bosses[G.R.floor].name} 被擊倒了！`);
  armDrop();   // 12-13 三套大關盔甲：一二三關的王倒下時判定掉落（掉了的話橫幅會蓋掉上面那行）
  if (G.R.endless) {   // permanent growth for this run, stacks without limit
    const g = (G.R.growth ?? 0) + 1, EG = DATA.endlessGrowth;   // 12-01 打王成長改加法：第 g 個王後總加成＝1＋0.08g（傷害）、1＋0.03g（射速）
    const hpUp = 1 + Math.floor((G.R.loop ?? 0) / 2), shUp = 1;   // 12-04 主人：後期血量要有用 → 打王生命上限 +1＋輪數的一半（第三關王護盾照舊 +1）
    for (const q of G.PL) { q.maxHp += hpUp; q.hp = Math.min(q.maxHp, q.hp + 2 + hpUp); q.dmgMul *= (1 + EG.dmg * g) / (1 + EG.dmg * (g - 1)); q.rateMul *= (1 + EG.rate * g) / (1 + EG.rate * (g - 1)); if (G.R.floor === 3) { q.maxShield += shUp; q.shield = q.maxShield; } }
    let gtxt = _L`生命上限 +${hpUp}、傷害 +${Math.round(DATA.endlessGrowth.dmg * 100)}%、射速 +${Math.round(DATA.endlessGrowth.rate * 100)}%`;
    if (G.R.floor === 3) gtxt += _L`、護盾 +${shUp}`;
    G.R.growth = (G.R.growth ?? 0) + 1;
    setTimeout(() => banner(_L`∞ 成長：${gtxt}`), 1400);
  }
  if (G.R.sys && G.R.floor === 4) sysGhostDown();   // 12-09 系統模式：這一輪完成
  G.bullets = G.bullets.filter((b) => b.own === "p");
  // 12-04 主人：王倒下時，房間裡剩下的小怪（王叫出來的）一起消失。不掉金幣結晶、不算擊殺，不然可以拖著王刷小怪
  if (!G.enemies.some((q) => q.boss && !q.dead)) {
    let n = 0;
    for (const e of G.enemies) if (!e.dead && !e.boss) {
      e.dead = true; n++; burst(e.x, e.y, DATA.enemies[e.type]?.color || "#ccc", 10);
      if (e.grabPid) { const p = G.PL.find((q) => q.id === e.grabPid); if (p && p.grabId === e.id) p.grabId = 0; }   // 被藤蔓纏住的玩家放開
    }
    if (n) G.texts.push({ x: VW / 2, y: VH / 2 + 10, t: _L`剩下的 ${n} 隻小怪跟著消失了`, c: "#c8f0a0", life: 1.6 });
  }
}

// ---------------------------------------------------------------- player actions
function doAct(a, dir = null) {
  if (a === "use" && G.ME && !G.ME.down && G.state === "play") {
    const it = withP(G.ME, nearItem);
    if (it?.kind === "npc") { npcTalk(it); return; }
  }
  if (NET.role === "guest") {
    // 翻滾與方向一起送，避免房主先收到翻滾、稍後才收到轉向。舊房主會略過新增欄位。
    if (a === "roll" && dir) {
      NET.rollSeq = (NET.rollSeq ?? 0) + 1; NET.rollSent = true;
      netSend({ t: "act", a, dx: dir.mx, dy: dir.my, rs: NET.rollSeq, rd: G.R.depth, rm: NET.curRm });
    } else netSend({ t: "act", a });
    return;
  }
  withP(G.ME, { roll: () => roll(dir), swap: swapWeapon, use: interact, skill: useSkill }[a]);
}
function simOn() { return G.state === "play" || (NET.role === "host" && (["pause", "journal", "ach"].includes(G.state) || (NET.guests.length > 0 && ["choice", "extract", "netwait"].includes(G.state)))); }   // 12-03 主人：連線時房主選遺物／選撤離，遊戲照跑，房客可以自由移動   // co-op: the host's pause menu does not stop the game
// 翻滾冷卻用遊戲秒數，房主以每位玩家各自的計時器判定。暫存不進玩家存檔。
function consumeRoll(p) {
  const pending = G.rollIntents?.get(p);
  if (!pending) return;
  if (pending.run !== G.R || pending.room !== G.room || pending.role !== NET.role ||
      p.down || p.frozenT > 0 || p.jumpT > 0 || p.grabId || p.rollCdT > pending.remaining ||
      (p === G.ME ? G.mapBig || G.state !== "play" : NET.pick?.p === p)) {
    G.rollIntents.delete(p);
    return;
  }
  if (p.rollCdT <= 0) roll(pending.dir);
}
function roll(dir = null) {
  const p = G.P;
  G.rollIntents?.delete(p);
  if (!simOn() || p.down || (p !== G.ME && NET.pick?.p === p)) return;
  if (G.P.grabId) { const v = G.enemies.find((q) => q.id === G.P.grabId && q.st === "grab"); if (v) { v.rollsN = (v.rollsN ?? 0) + 1; v.grip = (v.grip ?? 0) + DATA.ai.vine.rollPow; G.shake = Math.max(G.shake, 4); burst(G.P.x, G.P.y, "#9aff7a", 8); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L("掙扎！"), c: "#9aff7a", life: 0.6 }); beep(300, 0.06, "square", 0.03, 120); return; } G.P.grabId = 0; }   // 11-30
  if (p.frozenT > 0) return;
  if (p.rollCdT > 0) {
    if (p.rollCdT <= 0.060 && !(p.jumpT > 0) && !(p === G.ME && (G.mapBig || G.state !== "play"))) {
      const facing = dir ?? (p.mx || p.my ? { mx: p.mx, my: p.my } : { mx: Math.cos(p.aim), my: Math.sin(p.aim) });
      G.rollIntents ??= new WeakMap();
      G.rollIntents.set(p, { dir: facing, room: G.room, run: G.R, remaining: p.rollCdT, role: NET.role });
    }
    return;
  }
  let dx = dir?.mx ?? G.P.mx, dy = dir?.my ?? G.P.my; if (!dx && !dy) { dx = Math.cos(G.P.aim); dy = Math.sin(G.P.aim); } const m = Math.hypot(dx, dy); G.P.rx = dx / m; G.P.ry = dy / m; G.P.rollT = G.P.char === "walker" && G.P.skillT > 0 ? 0.48 : 0.24; if (G.P.char === "walker" && G.P.skillT > 0) G.P.rollDmgT = G.P.rollT + 2; G.P.rollCdT = 0.9 * G.P.rollCd; G.P.rollHit = []; if (hasSyn(G.P, "phantom")) G.P.inv = Math.max(G.P.inv || 0, G.P.rollT + DATA.amp2.syn.phantom);   /* 12-17 組合技「疾影」 */ if (G.P.rollBuff) G.P.buffT = 1.2; playFx(G.P.skin, "roll", G.P.x, G.P.y); beep(400, 0.08, "triangle", 0.04, -200); }
function swapWeapon() { if (!simOn() || G.P.down || G.P.weapons.length < 2) return; G.P.wi = (G.P.wi + 1) % G.P.weapons.length; G.P.fireT = 0.15; G.texts.push({ x: G.P.x, y: G.P.y - 24, t: weapon().name, c: weapon().color, life: 0.9 }); }
// 舊存檔可能有已下架的物品，顯示提示和扣錢之前先排除。
function validPickup(it) {
  if (!it || it.gone) return false;
  if (it.kind === "relic") return Object.hasOwn(DATA.relics, it.id) && !!DATA.relics[it.id];
  if (it.kind === "weapon") return Object.hasOwn(DATA.weapons, it.id) && !!DATA.weapons[it.id];
  if (it.kind === "bless") return !!DATA.trial?.bless && Object.hasOwn(DATA.trial.bless, it.id) && !!DATA.trial.bless[it.id];
  return true;
}
function itemOk(it) { return validPickup(it); }
function nearItem() { let best = null, bd = 60; for (const it of G.pickups) { if (!validPickup(it) || !["weapon", "relic", "heart", "chest", "portal", "reroll", "npc", "mppot", "bless"].includes(it.kind)) continue; const d = dist(G.P, it); if (d < bd) { bd = d; best = it; } } return best; }
function interact() {
  if (!simOn() || G.P.down) return; const it = nearItem(); if(!it&&G.rig?.ride(G.P))return; if (!it || !itemOk(it)) return;
  if (it.kind === "npc") { if (G.P === G.ME) npcTalk(it); return; }
  if (it.kind === "reroll") { rerollShop(it); return; }
  if (it.price && G.P.coins < it.price) { G.texts.push({ x: it.x, y: it.y - 26, t: _L("金幣不足"), c: "#ff6a6a", life: 0.8 }); beep(120, 0.1); return; }
  if (it.price) { G.P.coins -= it.price; stAdd("buys"); }
  if (it.kind === "bless") {   // 12-05 試煉之間：選一個祝福，全隊共享
    const B = DATA.trial.bless[it.id]; if (!B) return;
    blessSet(it.id); for (const q of G.pickups) if (q.kind === "bless") q.gone = true; G.room.tw = 5;
    for (const q of G.PL) if (!q.down) burst(q.x, q.y, "#ffd25a", 20);
    SFX.pick(); banner(_L`${B.icon} 全隊獲得祝福「${B.name}」：${B.desc}（到第 ${G.R.bless.until} 層結束）`); return;
  }
  if (it.kind === "weapon") {
    if (it.trialQuit) { it.trialQuit = false; G.room.tw = 5; for (const q of G.pickups) if (q.kind === "trialgo") q.gone = true; }   // 12-05 拿武器＝結束試煉
    if (G.P.weapons.length < 2) { G.P.weapons.push(it.id); G.P.wi = G.P.weapons.length - 1; G.pickups.splice(G.pickups.indexOf(it), 1); }
    else {   // 11-29 swap: the old weapon always stays on the floor (bought ones used to be deleted)
      const old = G.P.weapons[G.P.wi]; G.P.weapons[G.P.wi] = it.id;
      if (it.price) { G.pickups.splice(G.pickups.indexOf(it), 1); G.pickups.push({ kind: "weapon", id: old, x: clamp(G.P.x, 40, VW - 40), y: clamp(G.P.y + 34, 40, VH - 40), r: 16 }); }
      else { it.id = old; it.price = 0; }
    }
    G.texts.push({ x: G.P.x, y: G.P.y - 24, t: _L("取得 ") + weapon().name, c: weapon().color, life: 1.2 }); burst(G.P.x, G.P.y, "@pick", 1); SFX.pick();
  } else if (it.kind === "relic") { giveRelic(it.id); G.pickups.splice(G.pickups.indexOf(it), 1); }
  else if (it.kind === "heart") { healP(G.P, 2); G.pickups.splice(G.pickups.indexOf(it), 1); burst(G.P.x, G.P.y, "@pick", 1); SFX.pick(); }
  else if (it.kind === "mppot") { G.P.mp = Math.min(G.P.maxMp, (G.P.mp ?? 0) + DATA.mana.potion.amount); G.pickups.splice(G.pickups.indexOf(it), 1); G.room.potBought = (G.room.potBought ?? 0) + 1; stAdd("manaPotions"); G.texts.push({ x: G.P.x, y: G.P.y - 26, t: `+${DATA.mana.potion.amount} MP`, c: "#7ab8ff", life: 1 }); SFX.pick(); }   // 12-01
  else if (it.kind === "chest") { if(it.bossBox){const d=G.room.bossLoot?.find(q=>q.id===it.bossBox);if(!d||d.opened)return;d.opened=true;} G.pickups.splice(G.pickups.indexOf(it), 1); stAdd("chests"); openChoice(); }
  else if (it.kind === "portal") { floorDone(); }
}
// ---------------------------------------------------------------- 11-29 characters: skill key (R / touch) and the druid's forest spirit
function ownedChar(k) { return DATA.chars[k] && (DATA.chars[k].price === 0 || meta.chars?.[k]) ? k : "rookie"; }
function useSkill() {
  if (!simOn() || G.P.down || G.rig?.skill(G.P)) return; const c = DATA.chars[G.P.char]; if (!c?.skill) return;
  if (G.P.skillCd > 0) { G.texts.push({ x: G.P.x, y: G.P.y - 28, t: _L`${c.skill} 冷卻中 ${G.P.skillCd.toFixed(1)}s`, c: "#aaa", life: 0.7 }); return; }
  G.P.skillCd = c.cd; G.P.skillT = c.dur;
  if (G.P.char === "druid") summonPet(G.P);
  if (G.P.char === "priest") {   // 12-04 牧師：自己和所有還站著的隊友各回 1 顆心，身上出現光環（healUntil 給畫面用，連線會同步）
    // 12-05 主人：固定 1 顆心到後期沒用 → 改成各回最大血量 20%、護盾 20%（無條件進位，至少 1），藍量模式再回 20% 藍
    const pct = c.healPct ?? 0.2, until = performance.now() + 1100;
    for (const q of G.PL) { if (q.down) continue;
      const hb = q.hp, sb = q.shield ?? 0;
      healP(q, Math.max(1, Math.ceil(q.maxHp * pct)));
      if (q.maxShield > 0 && (q.shield ?? 0) < q.maxShield) q.shield = Math.min(q.maxShield, (q.shield ?? 0) + Math.max(1, Math.ceil(q.maxShield * pct)));
      let mpGain = 0; if (G.R?.mana && q.maxMp > 0) { const mb = q.mp ?? 0; q.mp = Math.min(q.maxMp, mb + q.maxMp * pct); mpGain = Math.round(q.mp - mb); }
      q.healUntil = until; burst(q.x, q.y, "#ffe9a0", 16);
      const parts = []; if (q.hp > hb) parts.push(`+${q.hp - hb} ❤`); if ((q.shield ?? 0) > sb) parts.push(`+${q.shield - sb} 🛡`); if (mpGain > 0) parts.push(`+${mpGain} MP`);
      G.texts.push({ x: q.x, y: q.y - 42, t: parts.length ? parts.join(" ") : _L("已滿"), c: "#ffb0c0", life: 1.2 }); }
  }
  playFx(G.P.skin, "skill", G.P.x, G.P.y);
  if (!globalThis.window?.MoonSkins?.has(G.P.skin)) {
    burst(G.P.x, G.P.y, c.color, 20); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L`${c.icon} ${c.skill}！`, c: c.color, life: 1.2 });
  }
  beep(520, 0.2, "triangle", 0.06, 300);
}
function placePet(p) {
  const pt = p.pet; if (!pt) return;
  for (const [ox, oy] of [[-28, 10], [28, 10], [0, 30], [0, -30], [-28, -20], [28, -20], [-45, 0], [45, 0], [0, 0]]) {
    const x = p.x + ox, y = p.y + oy;
    if (!hits(x, y, pt.r, "walk")) { pt.x = x; pt.y = y; pt.stuckT = 0; return; }
  }
  pt.x = p.x; pt.y = p.y; pt.stuckT = 0;
}
function summonPet(p) {
  const hp = 8 + 2 * G.R.depth;
  if (p.pet) { p.pet.hp = p.pet.maxHp = hp; return; }   // re-cast while alive = full heal
  p.pet = { x: p.x - 26, y: p.y + 10, r: 11, hp, maxHp: hp, fireT: 0.5, inv: 0, t: 0 }; placePet(p);
}
function petTick(p, dt) {
  // 11-29 owner: in a fight the spirit hunts enemies on its own (keeps ~110 px away, circles, shoots);
  // with no enemy left (or outside combat) it comes back and follows the player.
  const pt = p.pet; pt.t += dt; pt.inv -= dt; pt.fireT -= dt;
  if (hits(pt.x, pt.y, pt.r, "walk")) { placePet(p); return; }   // ended up inside a wall / crate -> back next to the owner
  const ox = pt.x, oy = pt.y; let tried = false;
  const step0 = (tx, ty, speed) => {
    const d = Math.hypot(tx - pt.x, ty - pt.y); if (d < 4) return; tried = true;
    const sp = Math.min(d, speed * dt), ux = (tx - pt.x) / d, uy = (ty - pt.y) / d;
    if (move(pt, ux * sp, uy * sp, "walk")) {   // blocked: slide sideways around the obstacle
      pt.side = pt.side || (Math.random() < 0.5 ? 1 : -1);
      if (move(pt, -uy * sp * pt.side, ux * sp * pt.side, "walk")) pt.side = -pt.side;
    }
  };
  const step = (tx, ty, speed) => {
    step0(tx, ty, speed);
    // wanted to move but barely did for 0.8 s -> stuck on geometry: hop next to the owner
    if (tried && Math.hypot(pt.x - ox, pt.y - oy) < speed * dt * 0.15) { pt.stuckT = (pt.stuckT ?? 0) + dt; if (pt.stuckT > 0.8) placePet(p); } else pt.stuckT = 0;
  };
  let tgt = null, bd = 1e9;
  for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; const dd = dist(pt, e) * (los(pt, e) ? 1 : 1.6); if (dd < bd) { bd = dd; tgt = e; } }
  if (tgt) {
    if (pt.tgt !== tgt) { pt.tgt = tgt; pt.orbit = Math.atan2(pt.y - tgt.y, pt.x - tgt.x); pt.dir = Math.random() < 0.5 ? 1 : -1; }
    const d = dist(pt, tgt), see = los(pt, tgt);
    if (!see || d > 170) step(tgt.x, tgt.y, 240);                                   // close in / go around walls
    else {                                                                           // circle the target at fighting range
      pt.orbit += pt.dir * dt * 1.1; const want = 110 + tgt.r;
      step(tgt.x + Math.cos(pt.orbit) * want, tgt.y + Math.sin(pt.orbit) * want, 200);
    }
    if (pt.fireT <= 0 && see && d < 400) {
      pt.fireT = 0.55; const a = Math.atan2(tgt.y - pt.y, tgt.x - pt.x), sp = 330;
      G.bullets.push({ x: pt.x, y: pt.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, dmg: 5 * p.dmgMul * (1 + 0.15 * (G.R.depth - 1)), crit: false, own: "p", life: 1.3, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: "#9aff8a", hit: new Set(), pp: p });
    }
    return;
  }
  pt.tgt = null;
  // no enemies: follow the owner, a little behind
  const tx = p.x - Math.cos(p.aim) * 34, ty = p.y - Math.sin(p.aim) * 34, d = Math.hypot(tx - pt.x, ty - pt.y);
  if (d > 420) { pt.x = p.x; pt.y = p.y; } else step(tx, ty, d > 120 ? 300 : 220);
}function petHurt(p, n) {
  const pt = p.pet; if (!pt) return; pt.hp -= n; burst(pt.x, pt.y, "#9aff8a", 6);
  if (pt.hp <= 0) { burst(pt.x, pt.y, "#9aff8a", 24); G.texts.push({ x: pt.x, y: pt.y - 20, t: _L("森靈倒下了"), c: "#9aff8a", life: 1.2 }); p.pet = null; }
}
function petHit(b) { for (const q of G.PL) { const pt = q.pet; if (pt && here(q) && Math.hypot(pt.x - b.x, pt.y - b.y) < pt.r + b.r - 2) { petHurt(q, b.dmg); b.life = 0; return true; } } return false; }
// 森靈以兩種葉姿和眨眼交替，移動與受傷判定仍由 petTick 管理。
const spiritFrames = [];
function spiritSprite(frame) {
  if (spiritFrames[frame]) return spiritFrames[frame];
  const leaf = frame === 1 ? [".ll.......l..",".lhl....lhhl.","..laml.laml..","...ldl.ldl..."] :
    ["..l......ll..","..lhl...lhl..","..laml.laml..","...ldl.ldl..."];
  const mask = [...leaf, "....llgll....", "...lahhhal...", "..lhaaaaaml..", ".lagdddddgal.",
    ".lamdwdwdmal.", "lhaldddddlaml", ".lmlmawamldl.", "..ldmagamdl..", "...ldmalml...", "....ll.ll...."];
  const c = document.createElement("canvas"); c.width = 13; c.height = 14;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
  const colors = { l:"#081b28", h:"#e9ffa6", a:"#9ed854", m:"#369e64", d:"#184054", g:"#ffbd5b", w:"#f6ffcd" };
  mask.forEach((row, j) => { for (let i=0;i<row.length;i++) {
    const v = row[i]; if (v === ".") continue;
    g.fillStyle = frame === 2 && j === 8 && v === "w" ? colors.m : colors[v]; g.fillRect(i,j,1,1);
  } });
  spiritFrames[frame] = c; return c;
}
function drawPet(pt) {
  const t = pt.t ?? performance.now() / 1000, bob = Math.sin(t * 6) * 2;
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(pt.x, pt.y + 11, 10, 4, 0, 0, TAU); cx.fill();
  cx.drawImage(spiritSprite(t % 3 > 2.84 ? 2 : bob > 0 ? 1 : 0), Math.round(pt.x)-13, Math.round(pt.y+bob)-17, 26, 28);
  cx.fillStyle = "#091522"; cx.fillRect(pt.x - 13, pt.y - 24, 26, 5); cx.fillStyle = "#9aff8a"; cx.fillRect(pt.x - 12, pt.y - 23, 24 * Math.max(0, pt.hp / pt.maxHp), 3);
}
function renderChars() {
  const box = $("charRow"); if (!box) return; box.innerHTML = ""; meta.chars = meta.chars || {};
  const cur = ownedChar(meta.char);
  for (const [k, c] of Object.entries(DATA.chars)) {
    const own = c.price === 0 || meta.chars[k], b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "120px";
    b.style.borderColor = k === cur ? c.color : "#33385a"; if (k === cur) b.style.boxShadow = `0 0 10px ${c.color}`;
    b.innerHTML = `<b style="color:${c.color}">${c.icon} ${c.name}</b><span>${k === cur ? _L("✔ 使用中") : own ? _L("點一下選擇") : _L`💎${c.price} 購買`}</span>`;
    b.onclick = () => {
      if (!own && !buyOk("ch:" + k, b, `💎${c.price}`, "charInfo", _L`${c.icon} ${c.name}：${c.desc}${meta.crystals < c.price ? _L`（結晶不足：你有 ${meta.crystals}）` : ""}`)) return;   /* 12-03 沒買過的角色：第一下先預覽 */
      if (ACC.on) { if (!ACC.ok) { ACC.msg = _L("⚠ 連不到進度伺服器，現在不能購買或切換。　"); renderLobby(); return; } if (!own && meta.crystals < c.price) { $("charInfo").textContent = _L`結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${meta.crystals}）`; return; } accDo("buy", { kind: "char", id: k }, !own); return; }
      if (!own) { if (meta.crystals < c.price) { $("charInfo").textContent = _L`結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${meta.crystals}）`; return; } meta.crystals -= c.price; meta.chars[k] = true; SFX.pick(); }
      meta.char = k; saveNow(); renderLobby();
    };
    box.appendChild(b);
  }
  $("charInfo").textContent = _L`${DATA.chars[cur].icon} ${DATA.chars[cur].name}：${DATA.chars[cur].desc}`;
}
function giveRelic(id, silent) { if (!id) return; for (const q of (!silent && G.PL.length > 1 ? G.PL : [G.P])) { q.relics.push(id); DATA.relics[id].apply(q); const sy = synCheck(q); if (q === (G.ME ?? G.P)) for (const s of sy) setTimeout(() => { const d = DATA.synergies[s]; banner(_L`✨ 組合技「${d.icon}${d.name}」：${d.desc}`); stAdd("synergy"); }, silent ? 1500 : 2200); } /* 11-29 co-op: relics are shared by the whole team */ /* 12-17 遺物組合技 */ if (!silent) { stAdd("relics"); banner(_L`${DATA.relics[id].icon} ${DATA.relics[id].name}：${DATA.relics[id].desc}`); if (G.P) burst(G.P.x, G.P.y, "@pick", 1); SFX.pick(); } }

// ---------------------------------------------------------------- 11-29 side story 〈螢火與骰子〉 (lore.js)
// Fragments turn up now and then during normal runs (at most 1 per floor, 2 per run / 3 in endless, planned when a floor is made)
// in a room that suits them: a cleared room's corner (fireflies), a crate, next to a treasure chest, under the shop counter, after a
// curse room, where a boss fell. Walking over one keeps it for good in meta.lore (server-side on the website), death or not; a
// missed one can come back in a later run. 小禾, his cat and one neighbour sit at the camp (start room of depth 1).
const LORE = window.ABYSS_LORE, LORE2 = window.ABYSS_LORE2, ACH = window.ABYSS_ACH ?? [];
const LORE_PENDING = "abyss_lore_pending";
const loreHave = () => new Set((Array.isArray(meta.lore) ? meta.lore : []).filter((i) => Number.isInteger(i) && i >= 0 && i < (LORE?.N ?? 0)));
// 12-06 second story 〈下一份宣告〉: ids 100..110 in the same meta.lore list (the ending 111 is never stored, it unlocks at 11)
const lore2Have = () => new Set((Array.isArray(meta.lore) ? meta.lore : []).filter((i) => Number.isInteger(i) && LORE2 && i >= 100 && i < 100 + LORE2.N));
const loreFrag = (id) => (id >= 100 ? LORE2?.FRAGS.find((f) => f.id === id) : LORE?.FRAGS[id]);
function lore2Pick(have, planned) { const fl = G.R?.floor; return (LORE2?.FRAGS ?? []).filter((f) => f.area === fl && !have.has(f.id) && !planned.has(f.id) && f.gate <= have.size); }
G.loreToast = null; G.npcSay = null; const npcLast = {};
function lorePlanFloor() {
  if (!LORE || NET.role === "guest" || !G.R) return;
  G.R.lore = G.R.lore || { plan: [] };
  const planned = new Set(G.R.lore.plan), p2 = G.R.lore.plan.filter((i) => i >= 100).length;
  let ok = [];
  { const have2 = lore2Have(), ok2 = p2 < (G.R.endless ? 3 : 2) ? lore2Pick(have2, planned) : []; if (ok2.length && Math.random() < 0.7) ok = ok2; }   // 12-06 floors 2-3: 〈下一份宣告〉 first
  if (!ok.length) {
    if (G.R.lore.plan.length - p2 >= (G.R.endless ? 3 : 2) || Math.random() > (G.R.endless ? 0.5 : 0.6)) return;
    const have = loreHave(); ok = LORE.FRAGS.filter((f) => !have.has(f.id) && !planned.has(f.id) && f.gate <= have.size && f.minDepth <= G.R.depth);
  }
  if (!ok.length) return;
  const f = ok[Math.floor(Math.random() * Math.random() * ok.length)];   // earlier pieces are likelier, so the story mostly comes in order
  const rooms = [...G.floorMap.values()], pick = (a) => (a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const normals = rooms.filter((c) => c.type === "normal" && !c.curse);
  let where = f.where, c = null;
  if (where === "chest") c = pick(rooms.filter((q) => q.type === "treasure"));
  else if (where === "shop") c = pick(rooms.filter((q) => q.type === "shop"));
  else if (where === "curse") c = pick(rooms.filter((q) => q.curse));
  else if (where === "boss") c = pick(rooms.filter((q) => q.type === "boss"));
  else if (where === "crate") c = pick(normals.filter((q) => q.grid.some((row) => row.includes(2))));
  if (!c) { where = "firefly"; c = pick(normals); }
  if (!c) return;
  c.lore = { id: f.id, where, placed: false };
  G.R.lore.plan.push(f.id);
}
function loreFreeSpot(c) {   // a free tile in a corner, away from doors (never in the way of a fight)
  const out = [];
  for (let ty = 1; ty < RH - 1; ty++) for (let tx = 1; tx < RW - 1; tx++) {
    if (c.grid[ty][tx] !== 0 || isDoorTile(tx, ty)) continue;
    if (Math.min(tx, RW - 1 - tx) > 3 || RH - 1 - ty > 3) continue;   // bottom corners only: the HUD and the minimap cover the top ones
    const x = tx * T + T / 2, y = ty * T + T / 2;
    if (Object.values(DOOR).some((d) => Math.hypot(d.x - x, d.y - y) < T * 4)) continue;
    out.push([x, y]);
  }
  return out.length ? out[Math.floor(Math.random() * out.length)] : [T * 2.5, T * 2.5];
}
function freeAt(c, x, y) { const v = c.grid[Math.floor(y / T)]?.[Math.floor(x / T)]; return v === 0; }
function lorePlace(c, x, y) {
  if (!c?.lore || c.lore.placed) return;
  if (x === undefined || !freeAt(c, x, y)) [x, y] = loreFreeSpot(c);
  c.lore.placed = true; c.items.push({ kind: "lore", id: c.lore.id, x, y, r: 14 });
}
function loreRoomCleared(c) {   // called when a room is cleared (and when entering an already-cleared one)
  const L = c.lore; if (!L || L.placed) return;
  if (L.where === "firefly") lorePlace(c);
  else if (L.where === "curse" && c.cleared) lorePlace(c, VW / 2 + 56, VH / 2 - 30);
  else if (L.where === "crate" && !L.tgt) {   // fireflies gather over one of the crates left; no crate left -> it lies in a corner
    const cr = []; c.grid.forEach((row, ty) => row.forEach((v, tx) => { if (v === 2) cr.push([tx, ty]); }));
    if (cr.length) L.tgt = cr[Math.floor(Math.random() * cr.length)]; else lorePlace(c);
  }
}
function loreGain(id, bc) {
  const f = loreFrag(id); if (!f) return;
  if (bc && NET.role === "host") netBroadcast({ t: "lore", id });
  const two = id >= 100, B = two ? LORE2 : LORE, haveB = two ? lore2Have() : loreHave(), fresh = !haveB.has(id);
  if (fresh) {
    haveB.add(id); meta.lore = [...new Set([...(Array.isArray(meta.lore) ? meta.lore : []), id])].sort((a, b) => a - b);
    if (ACC.on) loreSync(id); else saveNow();
  }
  G.loreToast = { t: _L`📜 ${fresh ? _L("撿到") : _L("又看到了")}〈${f.t}〉`, sub: fresh ? _L`收進「冒險者手記」〈${two ? LORE2.title : _L("螢火與骰子")}〉（${haveB.size} / ${B.N}）　大廳或暫停選單可以閱讀` : _L("這張已經在冒險者手記裡了"), until: performance.now() + 5200 };
  SFX.pick();
  if (fresh && haveB.size === B.N) setTimeout(() => banner(two ? _L("🏮 冒險者手記〈下一份宣告〉的最後一頁，多了一張〈小克的回信〉") : _L("🏮 冒險者手記的最後一頁，多了一張〈一張很鹹的紙〉")), 2200);
  achCheck();
}
function lorePendingGet() { try { const a = JSON.parse(localStorage.getItem(LORE_PENDING) || "[]"); return Array.isArray(a) ? a.filter((i) => Number.isInteger(i)) : []; } catch { return []; } }
function lorePendingSet(a) { try { if (a.length) localStorage.setItem(LORE_PENDING, JSON.stringify([...new Set(a)])); else localStorage.removeItem(LORE_PENDING); } catch { } }
function loreSync(id) {   // website: the server keeps it (checks the run is open); if it fails, try again next visit
  if (!ACC.ok) { lorePendingSet([...lorePendingGet(), id]); return; }
  api("lore", { id, run: G.R?.sid }).then(() => lorePendingSet(lorePendingGet().filter((i) => i !== id))).catch(() => lorePendingSet([...lorePendingGet(), id]));
}
function loreFlush() { for (const id of lorePendingGet()) loreSync(id); }
// camp at the abyss mouth: 小禾 with his firefly lamp and 麻糬, plus one neighbour per run
function campSetup(c) {
  const spot = (x, y) => (freeAt(c, x, y) ? [x, y] : loreFreeSpot(c));
  const [xx, xy] = spot(T * 3.5, T * 5.5), [gx, gy] = spot(VW - T * 3.5, T * 5.5);   // below the HUD and the minimap
  c.items.push({ kind: "npc", id: "xh", x: xx, y: xy, r: 16 }, { kind: "npc", id: "cat", x: xx + 46, y: xy + 22, r: 12 },
    { kind: "npc", id: "g" + (G.R.seed % LORE.GOSSIP.length), x: gx, y: gy, r: 16 });
}
// 12-06 〈下一份宣告〉: 羅雯 (floor 2) / 小克 (floor 3) in the start room of every depth there; the first talk each run drops a fragment
function camp2Setup(c) {
  const id = G.R.floor === 2 ? "rw" : G.R.floor === 3 ? "ke" : ""; if (!id || !LORE2) return;
  const [x, y] = freeAt(c, T * 4.5, T * 5.5) ? [T * 4.5, T * 5.5] : loreFreeSpot(c);
  c.items.push({ kind: "npc", id, x, y, r: 16 });
}
function npc2Gift(it) {   // host / solo only; at most once per run per NPC; the server still caps fragments per run
  if (!LORE2 || NET.role === "guest" || !G.R || !G.room) return;
  G.R.lore = G.R.lore || { plan: [] }; G.R.lore.gift = G.R.lore.gift || {};
  if (G.R.lore.gift[it.id]) return;
  const have = lore2Have(), planned = new Set(G.R.lore.plan), on = new Set(G.room.items.filter((q) => q.kind === "lore").map((q) => q.id));
  const ok = (LORE2.FRAGS).filter((f) => !have.has(f.id) && !planned.has(f.id) && !on.has(f.id) && f.gate <= have.size && f.area === G.R.floor);
  if (!ok.length) return;
  G.R.lore.gift[it.id] = 1;
  const f = ok[0]; G.R.lore.plan.push(f.id);
  setTimeout(() => { if (G.room && G.R) G.room.items.push({ kind: "lore", id: f.id, x: it.x + 40, y: it.y + 26, r: 14 }); }, 1600);
}
// 12-01 主人：NPC 會看你的職業、這一局的狀況、成就和進度說話（加進原本的台詞池，隨機抽到）
function npcCtx(full) {
  const P = G.ME ?? G.P, R = G.R, out = []; if (!P || !R) return out;
  const ch = { rookie: _L("見習生啊……第一次下來的人，眼睛都跟你一樣亮。"), walker: _L("遊行者？你走路沒聲音，難怪我剛才沒發現你。"), firex: _L("火力克斯，你身上的火藥味從走廊另一頭就聞到了。"), druid: _L("德魯伊……地底下也長得出你那些小東西嗎？"), priest: _L("慕斯？這裡很久沒有人帶光下來了。") }[P.char];
  if (ch) out.push(ch);
  if (P.hp <= 2) out.push(_L("你在流血。先喘口氣吧，這裡暫時安全。"));
  if (!full) return out;
  const s = statsNow(false);
  if ((P.relics?.length ?? 0) >= 8) out.push(_L`你身上帶著 ${P.relics.length} 件遺物，走路不會叮噹響嗎？`);
  if (R.mana) out.push((P.mp ?? 0) < 10 ? _L("你的魔力快見底了。泉水在哪，我也只知道個大概。") : _L("藍光在你手上流動……省著點用，越深越難補。"));
  if (R.endless && R.loop > 0) out.push(_L`又繞回來了？這是你第 ${R.loop + 1} 次走過這裡。`);
  const fl = { 1: _L("苔蘚底下有東西在動，小心腳邊。"), 2: _L("這裡冷得連說話都會結霜。再往下，就換成燙了。"), 3: _L("熔岩的聲音像在呼吸。最下面那位，一直醒著。") }[R.floor]; if (fl) out.push(fl);
  if ((meta.wins || 0) === 0 && (meta.runs || 0) >= 5) out.push(_L("你下來好幾次了吧？每次倒下，地窖都記得你。"));
  if ((meta.wins || 0) >= 3) out.push(_L("聽說有人好幾次帶著結晶活著出去。是你吧。"));
  if ((s.bosses || 0) >= 10) out.push(_L("守門者們開始傳你的名字了。不是好話，但聽得出敬意。"));
  if ((s.ghostKills || 0) > 0) out.push(_L("……你見過幽幽之王，而且回來了。"));
  return out;
}
function npcLines(id) {
  if ((id === "rw" || id === "ke") && LORE2) { const n2 = lore2Have().size, tiers = id === "rw" ? LORE2.ROWEN : LORE2.KE; let tier = tiers[0]; for (const t of tiers) if (n2 >= t.min) tier = t; return { who: id === "rw" ? _L("鐘錶匠 羅雯") : _L("黃銅智械 小克"), lines: [...tier.lines, ...npcCtx(false)] }; }
  const n = loreHave().size;
  if (id === "xh") { let tier = LORE.XIAOHE[0]; for (const t of LORE.XIAOHE) if (n >= t.min) tier = t; return { who: _L("鎖匠學徒 小禾"), lines: [...tier.lines, ...npcCtx(false)] }; }   // 小禾的主線台詞照舊，只多職業／受傷兩句
  if (id === "cat") return { who: _L("麻糬"), lines: [_L("麻糬瞇起眼睛，沒有理你。"), _L("麻糬把頭轉開，看著那盞螢火蟲燈。"), _L("麻糬打了個呵欠。"), ...(n >= LORE.N ? [_L("麻糬讓你摸了一下。小禾看起來有點驚訝。")] : [])] };
  const g = LORE.GOSSIP[+String(id).slice(1)]; return g ? { who: g.who, lines: [...g.lines, ...npcCtx(true)] } : null;
}
function npcTalk(it) {
  const L = npcLines(it.id); if (!L) return;
  let i; do { i = Math.floor(Math.random() * L.lines.length); } while (L.lines.length > 1 && i === npcLast[it.id]);
  npcLast[it.id] = i; G.npcSay = { x: it.x, y: it.y, who: L.who, t: L.lines[i], t0: performance.now(), until: performance.now() + Math.max(4500, [...String(L.lines[i])].length * 90 + 2500) };   // 12-05 對話框逐字打出，字多就停久一點
  if (G.R) { G.R.st = G.R.st || {}; if (it.id === "xh") G.R.st.talkXh = (G.R.st.talkXh || 0) + 1; else if (it.id[0] === "g") G.R.st.gmask = (G.R.st.gmask || 0) | (1 << +it.id.slice(1)); }
  // 12-01 藍量模式：每層每位 NPC 第一次對話，MP 上限 +10 並補 10
  if (G.R?.mana && G.P && NET.role !== "guest") { const Q = G.P, k = it.id + ":" + G.R.depth + ":" + Q.id; G.R.npcMp = G.R.npcMp || {}; if (!G.R.npcMp[k]) { G.R.npcMp[k] = 1; Q.maxMp += DATA.mana.npc; Q.mp = Math.min(Q.maxMp, (Q.mp ?? 0) + DATA.mana.npc); if (Q === G.ME) { G.R.npcTalks = (G.R.npcTalks ?? 0) + 1; if (G.R.npcTalks === 3) stAdd("manaNpc3"); } G.texts.push({ x: Q.x, y: Q.y - 40, t: _L`💧 MP 上限 +${DATA.mana.npc}`, c: "#7ab8ff", life: 1.6 }); } }   // 12-05 修：連線時房客找 NPC 聊天，加的是房客自己（以前加到房主身上）；每個人各算一次
  if (it.id === "rw" || it.id === "ke") npc2Gift(it);
  beep(520, 0.05, "triangle", 0.03); achCheck();
}
// ---------------------------------------------------------------- 11-29 achievements (achieve.js): one ruby each
const ACH_SEEN = "abyss_ach_seen";
const ST_KEYS = ["time", "kills", "elites", "bosses", "guardRooms", "dmg", "chests", "crates", "coins", "relics", "buys", "curse", "talkXh", "winsHard", "winsHell", "manaRuns", "ramKills", "manaBoss0", "manaWins", "manaDeep10", "manaHell", "springs", "manaGhost", "doomRuns", "doomBosses", "doomTps", "doomKills", "doomExtract", "doomWins", "doomMana", "doomDeep10", "doomGhost", "sweeps"];   // 12-01 藍量模式：客人也拿得到房主那局的成就統計
function stAdd(k, n = 1) { if (!G.R || NET.role === "guest" && !["talkXh", "gmask"].includes(k)) return; /* 12-03 究極簡單不累積成就統計 */ if (DATA.difficulty[G.R.diff]?.ultra) return; G.R.st = G.R.st || {}; G.R.st[k] = (G.R.st[k] || 0) + n; }
function statsNow(withRun = true) {   // kept totals (+ the run going on) and the derived numbers
  const s = { ...(meta.stats || {}) };
  if (withRun && G.R?.st) for (const [k, v] of Object.entries(G.R.st)) s[k] = k === "gmask" ? (s.gmask || 0) | v : (s[k] || 0) + v;
  if (withRun && G.R && !G.R.st?.time) s.time = (s.time || 0) + (G.R.t || 0);
  let gm = s.gmask || 0, g = 0; while (gm) { g += gm & 1; gm >>>= 1; }
  return { ...s, runs: meta.runs || 0, wins: meta.wins || 0, best: meta.best || 0, bestEndless: meta.bestEndless || 0, lore: loreHave().size, lore2: lore2Have().size,
    chars: Object.keys(DATA.chars).filter((k) => DATA.chars[k].price && meta.chars?.[k]).length, upTotal: Object.values(meta.up || {}).reduce((a, b) => a + (+b || 0), 0), gossip: g, ...G.folio?.counts(), ...codexCounts() };
}
function achDone(s = statsNow()) { return ACH.filter((a) => (s[a.stat] || 0) >= a.n); }
G.achT = 2; let achQueue = [];
function achCheck() {
  const done = achDone(); let seen; try { seen = new Set(JSON.parse(localStorage.getItem(ACH_SEEN) || "[]")); } catch { seen = new Set(); }
  const fresh = done.filter((a) => !seen.has(a.id));
  if (!fresh.length) return;
  for (const a of fresh) { seen.add(a.id); achQueue.push(a); }
  try { localStorage.setItem(ACH_SEEN, JSON.stringify([...seen])); } catch { }
}
function runStats() {   // what this run adds to meta.stats (time is the run clock)
  const st = { ...(G.R?.st || {}) }; st.time = Math.round(G.R?.t || 0);
  if (G.R && !G.R.endless && G.R.win) { if (G.R.diff === "hard") st.winsHard = 1; if (G.R.diff === "hell") st.winsHell = 1; }
  if (G.R?.diff === "doom") { if (!G.R.endless && G.R.win) { st.doomWins = 1; if (G.R.mana) st.doomMana = 1; } if (G.R.endless && G.R.depth >= 10) st.doomDeep10 = 1; if (G.R.extracted) st.doomExtract = 1; }   // 12-01 終焉成就
  if (G.R?.mana) { if (!G.R.endless && G.R.win) { st.manaWins = 1; if (G.R.diff === "hell") st.manaHell = 1; } if (G.R.endless && G.R.depth >= 10) st.manaDeep10 = 1; }   // 12-01 藍量模式成就
  return st;
}
function statsMerge(st) { meta.stats = meta.stats || {}; for (const [k, v] of Object.entries(st)) { if (!(+v > 0)) continue; meta.stats[k] = k === "gmask" ? (meta.stats.gmask || 0) | v : (meta.stats[k] || 0) + +v; } }

// 12-02 收藏圖鑑：w 武器、a 神器、r 遺物、e 怪物、b 首領（DATA.bosses 的層號）。這局新看到的先放 G.R.cx，結算時併進 meta.codex（網站版由伺服器存）
const CODEX_KINDS = ["w", "a", "r", "e", "b"];
function codexHave(k) { return new Set([...(meta.codex?.[k] || []), ...(G.R?.cx?.[k] || [])]); }
function codexCounts() { const c = {}; for (const k of CODEX_KINDS) c["codex" + k.toUpperCase()] = codexHave(k).size; return c; }
function codexName(k, id) { return k === "w" || k === "a" ? DATA.weapons[id]?.name : k === "r" ? DATA.relics[id]?.name : k === "e" ? DATA.enemies[id]?.name : DATA.bosses[id]?.name; }
G.codexT = 1;
function codexTick(dt) {
  if (!G.R || !G.ME || !["play", "pause"].includes(G.state)) return;
  G.codexT -= dt; if (G.codexT > 0) return; G.codexT = 1;
  const cx = G.R.cx || (G.R.cx = { w: [], a: [], r: [], e: [], b: [] });
  const add = (k, id) => {
    if (id == null || !codexName(k, id)) return; id = String(id);
    if (cx[k].includes(id) || meta.codex?.[k]?.includes(id)) return;
    cx[k].push(id);
    // 只在本人畫面排隊顯示，不佔用角色頭頂或連線共用的戰鬥飄字。
    if (G.codexNotice?.owner !== cx) G.codexNotice = { owner: cx, names: [] };
    G.codexNotice.names.push(codexName(k, id));
  };
  for (const w of G.ME.weapons || []) if (!DATA.weapons[w]?.mod) add(DATA.weapons[w]?.artifact ? "a" : "w", w);
  for (const r of G.ME.relics || []) add("r", r);
  for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; if (e.boss) add("b", G.R.floor); else add("e", e.type); }
}
function codexMerge() {   // 結算：這局的新收藏併進永久紀錄（離線版直接存；網站版之後會被伺服器回傳的覆蓋，伺服器也會併）
  if (!G.R?.cx) return; meta.codex = meta.codex || {};
  for (const k of CODEX_KINDS) meta.codex[k] = [...new Set([...(meta.codex[k] || []), ...(G.R.cx[k] || [])])];
}
// ---------------------------------------------------------------- 11-29 outfits (skins.js): look + skill effects only, bought with crystals / rubies
const SKINS = window.ABYSS_SKINS ?? { explorer: { name: _L("深淵探索者"), cost: 0, cur: "c", icon: "🔵", desc: "", fx: { c: ["#4a8aff", "#7ad0ff", "#e8eeff"], shape: "sq" } } };
const ownedSkin = (k) => (SKINS[k] && (SKINS[k].cost === 0 || meta.skins?.[k]) ? k : "explorer");
const rubies = () => Math.max(0, achDone().length - (meta.rubySpent || 0));
// effects: "skill" = big burst when the character skill is used, "roll" = small trail, "clear" = flourish when a room is cleared.
// The host also queues them in NET.kfx so every guest draws the same effect (co-op players see each other's outfits).
function fxPart(o) { o.l0 = o.life; if (G.parts.length < (G.particleCap ?? 420)) G.parts.push(o); }
function playFx(skin, kind, x, y) {
  const S = SKINS[skin]; if (!S) return; const f = S.fx, C = f.c, pick = (i) => C[i % C.length], sh = f.shape === "sq" ? null : f.shape;
  if (NET.role === "host" && NET.kfx.length < 30) { const f = /** @type {any} */ ([skin, kind, Math.round(x), Math.round(y)]); f.rm = G.room; NET.kfx.push(f); }
  // 專屬技能由角色繪圖依施放時間播放。翻滾與清房仍走共用的粒子上限。
  if (globalThis.window?.MoonSkins?.has(skin)) {
    window.MoonSkins.fx(skin, kind, x, y, fxPart);
    return;
  }
  if (kind === "roll") { for (let i = 0; i < (skin === "prism" ? 4 : 2); i++) fxPart({ x: x + (Math.random() - 0.5) * 10, y: y + 6 + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: skin === "ninja" ? 0.7 : 0.45, c: pick(i + (Math.random() * 9 | 0)), s: skin === "ninja" ? 9 : 4, sh: skin === "ninja" ? "smoke" : sh }); return; }
  if (kind === "clear") { for (let i = 0; i < 10; i++) fxPart({ x: x + (Math.random() - 0.5) * 26, y: y + 8, vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 60, life: 0.9, c: pick(i), s: 4, sh }); return; }
  // skill: a ring of the outfit's shapes flying out, plus an inner sparkle; a few outfits get their own extra
  const N = skin === "abyss" || skin === "prism" ? 30 : 22;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, sp = 150 + Math.random() * 60; fxPart({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.8, c: pick(i), s: 5 + Math.random() * 2, sh, rot: a }); }
  for (let i = 0; i < 10; i++) fxPart({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.6, c: pick(i + 1), s: 3, sh });
  if (skin === "lantern") for (let i = 0; i < 18; i++) fxPart({ x: x + (Math.random() - 0.5) * 50, y: y + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, life: 2.2, c: pick(i), s: 3, sh: "firefly" });
  if (skin === "prism") for (let r = 0; r < 5; r++) fxPart({ x, y, vx: 0, vy: 0, life: 0.6 + r * 0.08, c: pick(r), s: 10 + r * 8, sh: "ring", grow: 160 + r * 30 });
  if (skin === "abyss") { fxPart({ x, y, vx: 0, vy: 0, life: 0.9, c: "#9a4ae0", s: 20, sh: "ring", grow: 120 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; fxPart({ x: x + Math.cos(a) * 40, y: y + Math.sin(a) * 40, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 60, life: 1, c: "#ffd25a", s: 6, sh: "rune" }); } }
  if (skin === "frost") fxPart({ x, y, vx: 0, vy: 0, life: 0.5, c: "#bfefff", s: 12, sh: "ring", grow: 200 });
  if (skin === "ember") fxPart({ x, y, vx: 0, vy: 0, life: 0.5, c: "#ff8a3a", s: 12, sh: "ring", grow: 220 });
  if (skin === "ninja") for (let i = 0; i < 8; i++) fxPart({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 40, vy: -10, life: 1.1, c: i % 3 ? "#3a3848" : "#5a5470", s: 14 + Math.random() * 8, sh: "smoke" });
}
function drawPart(p) {   // shaped particles (alpha / colour already set)
  const x = p.x, y = p.y, s = p.s;
  switch (p.sh) {
    case "ring": { const r = s + (p.grow ?? 100) * (1 - p.life / (p.l0 || 1)); cx.strokeStyle = p.c; cx.lineWidth = 3; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.stroke(); break; }
    case "star": cx.fillRect(x - s / 2, y - 1, s, 2); cx.fillRect(x - 1, y - s / 2, 2, s); cx.fillRect(x - 1.5, y - 1.5, 3, 3); break;
    case "leaf": cx.save(); cx.translate(x, y); cx.rotate((p.rot ?? 0) + p.life * 6); cx.fillRect(-s / 2, -1.5, s, 3); cx.fillRect(-1, -s / 3, 2, s / 1.5); cx.restore(); break;
    case "shard": cx.save(); cx.translate(x, y); cx.rotate(p.rot ?? 0); cx.beginPath(); cx.moveTo(s, 0); cx.lineTo(-s / 2, -2); cx.lineTo(-s / 2, 2); cx.closePath(); cx.fill(); cx.restore(); break;
    case "flame": cx.fillRect(x - s / 2, y - s / 2, s, s); cx.fillStyle = "#fff0a0"; cx.fillRect(x - 1, y - 1, 2, 2); break;
    case "smoke": cx.globalAlpha *= 0.55; cx.beginPath(); cx.arc(x, y, s * (1.4 - p.life * 0.4), 0, TAU); cx.fill(); break;
    case "spark": cx.strokeStyle = p.c; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - (p.vx ?? 0) * 0.05, y - (p.vy ?? 0) * 0.05 + 3); cx.stroke(); break;
    case "firefly": { cx.globalAlpha *= 0.5 + 0.5 * Math.sin(performance.now() / 120 + x); if (G.bloomK) moonGlow(x, y, 8, "200,255,140", .85); cx.fillStyle = "#ffffe8"; cx.fillRect(x - 1, y - 1, 2, 2); break; }
    case "rainbow": cx.fillRect(x - s / 2, y - s / 2, s, s); break;
    case "rune": cx.strokeStyle = p.c; cx.lineWidth = 1.5; cx.strokeRect(x - s / 2, y - s / 2, s, s); cx.beginPath(); cx.moveTo(x - s / 2, y); cx.lineTo(x + s / 2, y); cx.stroke(); break;
    default: cx.fillRect(x - s / 2, y - s / 2, s, s);
  }
}
let skinPending = false;
// 卡片與大圖從同一張原畫圖集裁切，不另載舊造型檔。
function skinPortraitCanvas(k, width, height) {
  const canvas = document.createElement("canvas"), moon = window.MoonSkins;
  canvas.width = width; canvas.height = height;
  canvas.setAttribute("aria-hidden", "true");
  const paint = () => {
    const ctx = canvas.getContext("2d");
    if (moon?.ready) moon.portrait(ctx, k, 0, 0, width, height);
    else {
      ctx.font = Math.round(width * .55) + "px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(SKINS[k].icon, width / 2, height / 2);
    }
  };
  if (moon && !moon.ready) moon.loaded.then(paint, paint);
  else paint();
  return canvas;
}
function showSkinPortrait(k) {
  if ($("skinPortrait")) return;
  const dialog = document.createElement("dialog"), bar = document.createElement("div");
  const label = document.createElement("b"), close = document.createElement("button");
  dialog.id = "skinPortrait"; dialog.setAttribute("aria-label", SKINS[k].name);
  label.textContent = SKINS[k].name;
  close.className = "meta"; close.textContent = _L("返回");
  bar.append(label, close);
  dialog.append(skinPortraitCanvas(k, 640, 768), bar);
  document.body.appendChild(dialog);
  close.onclick = () => dialog.close();
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
// 線上購買本身就會穿上，僅等候伺服器確認，避免連點和多送一次 set。
async function requestSkin(k, own) {
  if (skinPending) return;
  if (!ACC.ok) { $("skinInfo").textContent = _L("⚠ 連不到進度伺服器，現在不能購買。"); return; }
  skinPending = true;
  for (const b of document.querySelectorAll("#skinList .skin")) /** @type {HTMLButtonElement} */ (b).disabled = true;
  const acct = ACC.acct;
  let error = "";
  try {
    const j = own ? await api("set", { skin: k }) : await api("buy", { kind: "skin", id: k });
    if (j.meta?.skin !== k || ownedSkin(k) !== k) throw new Error(_L("伺服器回應不完整"));
    SFX.pick();
  } catch (e) { error = "⚠ " + e.message; }
  finally {
    skinPending = false;
    if (G.state === "skins") {
      renderSkins();
      if (error && acct === ACC.acct) $("skinInfo").textContent = error;
    }
  }
}
function renderSkins() {
  const box = $("skinList"); if (!box) return; box.innerHTML = ""; meta.skins = meta.skins || {};
  const cur = ownedSkin(meta.skin);
  $("skinInfo").textContent = _L`💎 結晶 ${meta.crystals}　🔴 紅寶石 ${rubies()}（達成成就獲得）　造型只改外觀和技能特效，不影響數值；連線時隊友也看得到。`;
  for (const [k, S] of Object.entries(SKINS)) {
    const own = S.cost === 0 || meta.skins[k], b = document.createElement("button"); b.className = "skin" + (k === cur ? " on" : "") + (S.cur === "r" ? " rare" : "");
    b.dataset.skin = k; b.disabled = skinPending; b.setAttribute("aria-pressed", String(k === cur));
    const img = S.theme ? "" : ART.ok.claude ? `<img src="${ART_SETS.claude.base}player/${k === "explorer" ? "player_idle" : `skin_${k}_idle`}.png?v=202612181937" alt="" style="object-position:0 0">` : `<div class="sw" style="background:${S.fx.c[0]}"></div>`;
    const price = S.cur === "r" ? `🔴${S.cost}` : `💎${S.cost}`;
    b.innerHTML = `<div class="pv">${img}</div><b>${S.icon} ${S.name}</b><span>${k === cur ? _L("✔ 穿著中") : own ? _L("點一下換上") : _L`${price} 購買`}</span><small>${S.desc}</small>`;
    b.onclick = () => {
      if (skinPending || !b.isConnected) return;
      if (own) {
        if (ACC.on) { void requestSkin(k, true); return; }
        meta.skin = k; saveNow(); renderSkins(); SFX.pick(); return;
      }
      const have = S.cur === "r" ? rubies() : meta.crystals;
      if (have < S.cost) { $("skinInfo").textContent = _L`${S.cur === "r" ? _L("紅寶石") : _L("結晶")}不足：${S.name} 要 ${price}（你有 ${have}）`; return; }
      if (!buyOk("sk:" + k, b, price, "skinInfo", _L`${S.icon} ${S.name}：${S.desc}`)) return;   /* 12-03 先預覽再買 */
      if (ACC.on) { void requestSkin(k, false); return; }
      if (S.cur === "r") meta.rubySpent = (meta.rubySpent || 0) + S.cost; else meta.crystals -= S.cost;
      meta.skins[k] = true; meta.skin = k; saveNow(); SFX.pick(); renderSkins();
    };
    if (S.theme) {
      const slot = document.createElement("div"), view = document.createElement("button");
      slot.className = "moonSkin " + S.theme;
      b.querySelector(".pv").appendChild(skinPortraitCanvas(k, 240, 240));
      view.className = "portraitButton"; view.textContent = _L("查看立繪");
      view.setAttribute("aria-label", S.name + " · " + view.textContent);
      view.onclick = () => showSkinPortrait(k);
      slot.append(b, view);
      box.insertBefore(slot, box.querySelector(":scope > .skin"));
    } else box.appendChild(b);
  }
}
onClick("bSkins", () => { G.panelFrom = "lobby"; renderSkins(); setState("skins"); }); onClick("bSkinBack", () => { renderLobby(); setState("lobby"); });

// ---------------------------------------------------------------- panels (choice / extraction / death / lobby)
function setState(s) {
  G.state = s; G.titan?.ui();
  if (G.mapBig) { G.mapBig = false; const bm = document.getElementById("bigMap"); if (bm) bm.style.display = "none"; }   // 12-05 換畫面就關掉大地圖
  { const bt = document.getElementById("boot"); if (bt) { bt.classList.add("out"); setTimeout(() => bt.remove(), 260); } }   // 12-05 開場載入畫面：第一次切畫面就淡出
  if (NET.role === "host") {   // what guests see while the host's game is stopped for a decision
    NET.wait = s === "choice" ? _L`等待 ${G.ME?.name ?? "P1"} 選遺物…` : s === "extract" ? extractWaitTxt() : s === "netwait" && NET.pick ? _L`等待 ${NET.pick.p.name} 選遺物…` : "";
    NET.waitFor = s === "netwait" && NET.pick ? NET.pick.p.id : G.ME?.id ?? "";
  } if (s !== "play") releaseAll(); for (const id of ["lobby", "choice", "extract", "over", "pause", "mp", "netwait", "journal", "ach", "skins", "board", "codex", "friends"]) if ($(id)) $(id).style.display = "none"; $("hud-touch").style.display = s === "play" && isTouch ? "block" : "none"; $("hint").style.display = s === "play" ? "" : "none"; if (s !== "play" && $(s)) $(s).style.display = "flex"; if (s !== "play") clearTut?.(); if (s === "play") btnTutMaybe(); if (s === "lobby" || s === "over") setTimeout(invShow, 400); hubOnState(s); }
// 12-04 主人：觸控按鈕改成像素圖示（沒有字）→ 第一次進遊戲說明一次每顆按鈕是幹嘛的；暫停畫面「再看一次按鍵說明」可以重看。
// 單人時說明期間遊戲暫停（G.state="btntut"，按鈕照樣看得到）；連線時不暫停（不能讓房主的遊戲停住），開局房間本來就沒有怪。
const BTN_TUT = [["bFire", "fire", _L("射擊"), _L("按住連射，自動瞄準最近的敵人")], ["bRoll", "roll", _L("翻滾"), _L("往前衝一段，翻滾中不會受傷")], ["bSwap", "swap", _L("換槍"), _L("切換身上的武器")],
  ["bUse", "use", _L("互動"), _L("撿東西、開寶箱、買東西（能用時會發亮）")], ["bSkill", "skill", _L("技能"), _L("角色專屬技能，數字是冷卻秒數")]];
function btnTutMaybe() { const K = isTouch ? "abyss_btntut" : "abyss_keytut"; const seen = !!prefGet(K), run = G.R; if (!seen) setTimeout(() => { if (G.state === "play" && G.R === run && !prefGet(K)) showBtnTut(); }, 500); }   // 12-15 修：顯示前再核對還是同一局、還沒看過（上一局延遲的教學不打斷新一局）
// 12-11 玩家回報：電腦版第一次進來不知道按鍵在哪（以前只有畫面邊緣一行小字 7 秒）→ 電腦版也跳一整頁按鍵說明（鍵帽樣式），
// 單人時遊戲暫停；按任何鍵或點一下就關；暫停選單「再看一次按鍵說明」可以重看。
/** @type {[string[], string, string][]} */
const KEY_TUT = [[["W", "A", "S", "D"], _L("移動"), _L("方向鍵也可以")], [[_L("滑鼠")], _L("瞄準"), _L("子彈往游標的方向飛")], [[_L("左鍵")], _L("射擊"), _L("按住連射（也可以按住 J）")], [[_L("空白鍵")], _L("翻滾"), _L("往前衝一段，翻滾中不會受傷")],
  [["Q"], _L("換武器"), _L("切換身上的兩把武器")], [["E"], _L("互動"), _L("撿東西、開寶箱、買東西、走傳送門")], [["R"], _L("角色技能"), _L("有技能的角色才有")], [["M"], _L("大地圖"), _L("看整層樓的房間")], [["Esc"], _L("暫停"), _L("暫停畫面可以再看這一頁")]];
// 初次說明只指向眼前任務。從暫停選單重看時不重複起始房間的目標。
function tutGoal(ov) {
  const title = ov.querySelector("h3");
  title.id = "tutTitle";
  if (G.room?.type !== "start" || G.R?.depth !== 1 || G.R.daily || meta.runs > 3) return;
  const row = document.createElement("div"); row.className = "tutGoal";
  const arrow = document.createElement("i"); arrow.setAttribute("aria-hidden", "true");
  row.append(arrow, _L("跟著金色箭頭走出房間")); title.after(row);
}
let clearTut = null;
function tutEvents(ov, freeze, keyboard) {
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-labelledby", "tutTitle");
  const start = performance.now();
  const close = (e) => {
    if (e?.repeat || performance.now() - start < 150) return;
    e?.preventDefault(); e?.stopImmediatePropagation();
    remove();
    if (freeze && G.state === "btntut") G.state = "play";
  };
  const remove = () => {
    removeEventListener("keydown", close, true);
    clearTut = null;
    releaseAll(); ov.remove(); $("btnTutN")?.remove();
    document.body.classList.remove("btntut");
  };
  clearTut = remove;
  // 小螢幕可以滑動長文；拖曳時瀏覽器會送出 pointercancel，不視為點擊。
  let anchor = null;
  ov.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary && e.isTrusted) return;
    if (keyboard && e.pointerType !== "touch") { close(e); return; }
    anchor = [e.pointerId, e.clientX, e.clientY];
  });
  ov.addEventListener("pointercancel", () => { anchor = null; });
  ov.addEventListener("pointerup", (e) => {
    if (anchor && e.pointerId === anchor[0] && Math.hypot(e.clientX - anchor[1], e.clientY - anchor[2]) < 12) close(e);
    anchor = null;
  });
  addEventListener("keydown", close, true);
}
function showKeyTut() {
  if ($("btnTut") || G.state !== "play") return; prefSet("abyss_keytut", "1");
  const freeze = !NET.role && G.state === "play"; if (freeze) G.state = "btntut";
  keys.clear(); mouse.down = false;
  const ov = document.createElement("div"); ov.id = "btnTut"; ov.className = "keyTut";
  const rows = KEY_TUT.map(([ks, name, desc]) => `<div class="btRow"><span class="kcaps">${ks.map((k) => `<kbd>${esc(k)}</kbd>`).join("")}</span><span><b>${esc(name)}</b>${esc(desc)}</span></div>`).join("");
  ov.innerHTML = _L`<div class="btBox"><h3>⌨ 電腦版按鍵</h3>${rows}<div class="btGo">按任何鍵或點一下開始</div></div>`;
  tutGoal(ov); tutEvents(ov, freeze, true);
  document.body.append(ov);
}
function showBtnTut() {
  if (!isTouch) { showKeyTut(); return; }
  releaseAll();
  if ($("btnTut") || G.state !== "play") return; prefSet("abyss_btntut", "1");
  const freeze = !NET.role && G.state === "play"; if (freeze) G.state = "btntut";
  const ov = document.createElement("div"); ov.id = "btnTut";
  tutEvents(ov, freeze, false);
  document.body.append(ov); document.body.classList.add("btntut");
  layoutBtnTut();
}
function layoutBtnTut() {
  const ov = $("btnTut");
  if (!ov || !isTouch || ov.classList.contains("keyTut")) return;
  $("btnTutN")?.remove();
  let rows = "", rings = "", n = 0, roomForText = innerWidth * 0.55;
  const right = stickOnRight();
  for (const [id, ic, name, desc] of BTN_TUT) {
    const b = $(id); if (!b || getComputedStyle(b).display === "none") continue; n++;
    const q = b.getBoundingClientRect();
    const free = right ? innerWidth - q.right : q.left;
    if (free > innerWidth * 0.32) roomForText = Math.min(roomForText, free - 34);
    rings += `<div class="ring" style="left:${q.left - 4}px;top:${q.top - 4}px;width:${q.width + 2}px;height:${q.height + 2}px"></div><span class="ringN" style="left:${q.left}px;top:${q.top}px">${n}</span>`;
    rows += `<div class="btRow"><span class="btNum">${n}</span><img src="art/claude/ui/btn_${ic}.png?v=202612181937" alt=""><span><b>${name}</b>${desc}</span></div>`;
  }
  ov.innerHTML = _L`${rings}<div class="btBox"><h3>按鍵說明</h3><div class="btRow"><span class="btNum">←</span><span>左半邊畫面：手指按住拖曳＝移動</span></div>${rows}<div class="btGo">點任何地方開始</div></div>`;
  tutGoal(ov);
  ov.style.setProperty("--tut-space", Math.max(190, Math.floor(roomForText)) + "px");
  ov.classList.toggle("stick-right", right);
  if (right) {
    const row = ov.querySelector(".btRow");
    row.firstElementChild.textContent = "→";
    row.lastElementChild.textContent = _L("右半邊畫面：手指按住拖曳＝移動");
  }
  const nums = document.createElement("div"); nums.id = "btnTutN";
  for (const number of ov.querySelectorAll(".ringN")) nums.appendChild(number);
  document.body.append(nums);
}
function openChoice() {
  const r = G.R.rng, ids = []; for (let i = 0; i < 3; i++) { const k = G.R.relicDeck.draw(r, relicExclude(ids)); if (k) ids.push(k); }
  const sr = stageRelic(); if (sr && !hasRelic(sr) && Math.random() < 0.6) ids[0] = sr;
  // 11-30 防呆：萬一一張天賦都抽不到，改給金幣＋結晶，不開空的選擇畫面（沒按鈕可按會整個卡住）
  if (!ids.length) { const c = 20 + 5 * G.R.depth, k = Math.round(3 * G.R.mult); for (const q of G.PL) q.coins += c; G.R.crystals += k; G.texts.push({ x: G.P.x, y: G.P.y - 36, t: _L`寶箱裡沒有新天賦，改拿 +${c}💰 +${k}💎`, c: "#ffd25a", life: 1.8 }); SFX.pick(); return; }
  if (NET.role === "host" && G.P !== G.ME && G.P.link) {   // a guest opened the chest: they choose, everyone waits
    NET.pick = { p: G.P, ids }; G.P.link.send({ t: "choice", ids, sn: NET.snapN, rn: NET.round }); return;   // 12-03 其他人不用停下來等（上方小字提示）
  }
  const box = $("choiceCards"); box.innerHTML = "";
  for (const id of ids) { const b = document.createElement("button"); choiceCard(b, id, G.ME ?? G.P); b.onclick = () => { giveRelic(id); setState("play"); };   /* 12-17 會湊齊組合技就標出來 */ box.appendChild(b); }
  setState("choice");
}
// 預覽與結算共用同一套取整順序。got 為本局結算，credit 才是帳號可增加的數量。
function runPayout(run, win, extracted, balance, cost = 0) {
  const amount = Math.max(0, run.crystals - cost);
  const raw = run.ultraFree || run.sandbox ? 0 : run.sys ? (extracted ? Math.floor(amount) : 0) :
    Math.floor(amount * (win || extracted ? 1 : 0.3) * (run.keepMul ?? 1));
  const got = Math.min(raw, run.sys ? DATA.crystalCap.hold : DATA.crystalCap.run);
  return { raw, got, credit: Math.min(got, Math.max(0, DATA.crystalCap.hold - (balance ?? 0))) };
}
function payoutLine(run, balance, finish = false) {
  const cash = runPayout(run, finish, !finish, balance);
  const loss = runPayout(run, false, false, balance);
  const rule = run.sandbox ? _L("練習不結算") : run.ultraFree ? _L("此模式不帶回結晶") : run.keepMul ? _L("帶回比例 50%") : "";
  const cap = cash.credit < cash.got ? _L("已計入帳號上限") : cash.raw > cash.got ? _L("已計入單局上限") : "";
  const result = finish ? _L`現在通關 +${cash.credit}` : _L`現在撤離 +${cash.credit}`;
  return [_L`本局 💎${Math.floor(run.crystals)}`, result, _L`若現在倒下 +${loss.credit}`, rule, cap].filter(Boolean).join(_L("　·　"));
}
function showPayout(finish, detail) {
  const info = $("extractInfo"), line = document.createElement("strong");
  info.textContent = "";
  line.style.cssText = "display:block;color:#91f6d4;line-height:1.55;margin-bottom:5px";
  line.textContent = payoutLine(G.R, meta.crystals, finish);
  info.append(line, document.createTextNode(detail));
}
function floorDone() {
  if (riftMenu()) return;   // 12-15 打倒幽幽之王後：通關或進入失序世界（測試網址）
  if (G.R.sys) { sysFloorDone(); return; }   // 12-09 系統模式：前三關直接往下、第三關後強制幽幽之境、只有幽幽之境能撤離
  const ghostOk = G.R.floor === 3 && G.R.ghostAt !== G.R.depth;   // 11-30 每次打完第三關可以挑戰一次幽幽之王
  if (!G.R.endless && G.R.floor >= 3 && !ghostOk) { endRun(true); return; }
  const ghostBtn = () => { const c = DATA.ghost.cost, have = Math.floor(G.R.crystals), b = document.createElement("button"); b.className = "card risk"; b.style.borderColor = "#b8a8ff";
    b.innerHTML = _L`<div class="ic">👑</div><b>挑戰幽幽之王（💎${c}）</b><span>${have >= c ? _L("會輪流使出三個王的招式、吸收你的天賦、奪走你的武器。打倒它多拿結晶") : _L`<b style="color:#ff8a8a">本局結晶不夠：要 💎${c}，你有 ${have}（還差 ${c - have}）</b>`}</span>`;
    if (have >= c) {
      const risk = document.createElement("span"); risk.style.color = "#f2b8ce";
      risk.textContent = _L`付費後若倒下 +${runPayout(G.R, false, false, meta.crystals, c).credit} 結晶`;
      b.appendChild(risk);
    }
    if (have < c) b.disabled = true; else b.onclick = () => { G.R.crystals -= c; stAdd("ghostTries"); setState("play"); enterGhost(); };
    return b; };
  if (!G.R.endless && ghostOk) {
    const box = $("extractBody"); box.innerHTML = ""; const bank = runPayout(G.R, false, true, meta.crystals).credit;
    showPayout(true, _L`三層已通關。挑戰幽幽之王需花 ${DATA.ghost.cost} 結晶。`);
    const w = document.createElement("button"); w.className = "card safe"; w.innerHTML = _L`<div class="ic">🏆</div><b>通關</b><span>帶走 ${bank} 結晶</span>`; w.onclick = () => endRun(true); box.appendChild(w);
    box.appendChild(ghostBtn()); setState("extract"); return;
  }
  const box = $("extractBody"); box.innerHTML = "";
  const bank = runPayout(G.R, false, true, meta.crystals).credit;
  const S0 = G.R.str | 0, strTxt = (S) => _L`怪物強度 ${S}（強度倍率 ${100 + Math.round(DATA.strength.per * 100 * S)}%，含難度共 ${Math.round(diffMulOf(G.R.diff, S) * 100)}%）`;   // 12-16 主人：強度＝點數、強度倍率＝換算後的百分比，兩個詞條分開
  showPayout(false, (G.R.endless ? _L`無盡模式 · 第 ${G.R.depth} 層　` : "") + strTxt(S0));
  const go = document.createElement("button"); go.className = "card safe"; go.innerHTML = _L`<div class="ic">⇧</div><b>結算並返回大廳</b><span>穩穩帶走 ${bank} 結晶，結束這一局</span>`; go.onclick = () => endRun(false, true); box.appendChild(go);
  // 12-16 主人：進下一層的三個選項（1 結算＝上面那顆；2 目前狀態＋強度 1；3 精英狀態＋強度 2）。一般模式與無盡共用
  const nextCard = (n, ic, name, extra) => { const c = document.createElement("button"); c.className = "card risk"; c.innerHTML = _L`<div class="ic">${ic}</div><b>${name}</b><span>怪物強度 +${n}：${S0} → ${S0 + n}（強度倍率 ${100 + Math.round(DATA.strength.per * 100 * (S0 + n))}%，含難度共 ${Math.round(diffMulOf(G.R.diff, S0 + n) * 100)}%）${extra}</span><span>結晶倍率 ×${(DATA.strength.crystal ** n).toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}</span><span style="color:#ff9a9a">倒下只剩 ${runPayout(G.R, false, false, meta.crystals).credit} 結晶</span>`; c.onclick = () => { addStrength(n); setState("play"); enterFloor(G.R.depth + 1); }; box.appendChild(c); };
  nextCard(1, G.R.endless ? "∞" : "⇩", _L("以目前狀態進入下一層"), G.R.endless && G.R.floor >= 3 ? _L`。前往第 ${G.R.depth + 1} 層：回到苔石地窖開始第 ${G.R.loop + 2} 輪（地圖重來、怪物更強，天賦和結晶都保留）` : G.R.endless ? _L`。前往第 ${G.R.depth + 1} 層` : "");   /* 12-04 換輪要先講，不然玩家以為重新開始 */
  nextCard(2, "☠", _L("以精英狀態進入下一層"), "");
  if (G.R.endless && ghostOk) $("extractBody").appendChild(ghostBtn());
  setState("extract");
}
// 12-06 主人：傳送門的選擇畫面可以先關掉（電腦按 X 或點按鈕、手機點按鈕），去別的房間逛完再走回傳送門按互動重新選。
//   選項是用種子固定的，關掉再開還是同樣兩個深入修飾，不能靠開關刷選項
function closeExtract() {
  if (G.state !== "extract") return;
  setState("play");
  if (G.P) G.texts.push({ x: G.P.x, y: G.P.y - 40, t: isTouch ? _L("想好了再走回傳送門，按「互動」") : _L("想好了再走回傳送門，按 E"), c: "#b8a8ff", life: 2.5 });
}
onClick("extractX", closeExtract); if ($("extractX") && isTouch) $("extractX").textContent = _L("✕ 先不要，去別的房間逛逛");
addEventListener("keydown", (e) => { if (G.state === "extract" && (e.code === "KeyX" || e.key === "x" || e.key === "X")) { e.preventDefault(); closeExtract(); } });
function applyMod(m) { G.R.mods.push(m.name); G.R.mult *= m.crystals; if (m.hp) G.R.hpMul *= m.hp; if (m.count) G.R.countBonus += m.count; if (m.elite) G.R.eliteBonus += m.elite; if (m.bullet) G.R.bulletMul *= m.bullet; }
function die() { endRun(false, false); }
// 12-03 主人：死亡畫面變成「下一局的理由」（結晶怎麼算、離下一個目標還差多少、圖鑑進度、第 1 層死的話預告撤離抉擇）
function nextReasons(got, win, extracted) {
  const L = [], R = G.R, bank = Math.floor(R?.crystals ?? 0), have = Math.floor(meta.crystals ?? 0) + (ACC.on ? got : 0);   // 伺服器版：結算回來前先加上這局的
  if (R?.ultraFree) L.push(_L("⭐ 究極簡單無盡的結晶只在局內用，換普通以上難度才帶得回來"));
  else if (R?.keepMul && (win || extracted)) L.push(_L`⭐ 究極簡單：本局 ${Math.floor(R.crystals)} 顆 × 50% = 帶回 ${got} 顆（換普通難度可以全部帶回）`);
  else if (R?.keepMul && bank > 0) L.push(_L`💎 本局 ${bank} 顆 × 50%（究極簡單）× 30%（倒下）= 帶回 ${got} 顆（撤離或通關可以帶回一半）`);
  else if (R?.sys) { if (!extracted) L.push(_L("⇧ 系統模式要打倒幽幽之王、走進傳送門撤離，結晶才帶得走")); }
  else if (!win && !extracted && bank > 0) L.push(_L`💎 本局 ${bank} 顆 × 30% = 帶回 ${got} 顆（撤離或通關可以全部帶走）`);
  if (!win && !extracted && R && !R.endless && R.depth <= 1) L.push(_L("⇧ 打倒這層的守護者後，可以選「帶著結晶撤離」或「賭一把繼續深入」"));
  const art = Object.entries(DATA.artifacts).find(([id]) => !meta.arts?.[id]);
  if (art) { const [id, A] = art; L.push(have >= A.price ? _L`✦ 結晶夠買${DATA.weapons[id].name}了（${A.price}），去大廳收藏圖鑑看看` : _L`✦ 離${DATA.weapons[id].name}（${A.price}）還差 ${A.price - have} 顆`); }
  { let best = null; for (const u of DATA.meta) { const lv = Math.floor(+meta.up?.[u.id] || 0); if (lv >= u.max) continue; const c = u.cost[lv]; if (!best || c < best.c) best = { n: u.name, c }; }
    if (best) L.push(have >= best.c ? _L`⬆ 現在就買得起升級「${best.n}」（${best.c}）<br><button class="upgGo" onclick="ABYSS_GOUPG()">💎 去買永久升級，下一局更強</button>` : _L`⬆ 下一個升級「${best.n}」還差 ${best.c - have} 顆`); }   // 12-05 主人：很多新手不知道有永久升級 → 買得起就給一顆會發光的按鈕，直接帶去升級
  { let n = 0, all = 0; for (const [k] of CX_TABS) { const ids = cxIds(k), h = codexHave(k); all += ids.length; n += ids.filter((id) => h.has(id) || (k === "a" && meta.arts?.[id])).length; } L.push(_L`📚 收藏圖鑑 ${n} / ${all}`); }
  return L.length ? `<div class="nextWhy">${L.map((s) => `<div>${s}</div>`).join("")}</div>` : "";
}
// 12-05 結算畫面「去買永久升級」：回大廳並打開永久升級區
/** @type {any} */ (window).ABYSS_GOUPG = () => { $("bAgain").click(); setTimeout(() => $("bUpg")?.click(), 150); };
function teamRelics() { return G.PL.length > 1 ? G.PL.map((p) => _L`${p.name}：${p.relics.map((k) => DATA.relics[k].icon + DATA.relics[k].name).join(_L("、")) || _L("無")}`).join("<br>") : G.P.relics.map((k) => DATA.relics[k].icon + DATA.relics[k].name).join(_L("、")) || _L("無"); }
// 11-30 給伺服器存的這一局摘要（種子碼查詢用）：種子、難度、模式、每個玩家的角色／武器／遺物、深入修飾
function runInfo() { return { seed: G.R.seed ?? 0, diff: G.R.diff, loop: G.R.loop ?? 0, kills: G.R.kills ?? 0, t: Math.round(G.R.t || 0), mods: G.R.mods ?? [], mana: !!G.R.mana, extracted: !!G.R.extracted, players: G.PL.map((p) => ({ n: p.name, ch: p.char, w: p.weapons, r: p.relics })) }; }
// 12-15 主人：結算頁寫出這局打倒第幾層的幽幽之王／不存在之物（無盡模式打倒好幾次就寫最深的那次）
function bossLine() { const R = G.R; if (!R || !(R.ghostD || R.riftD)) return ""; return `<div class="bossLine" style="margin:8px 0 2px;color:#e8dcff">${R.ghostD ? _L`👑 打倒第 ${R.ghostD} 層的幽幽之王` : ""}${R.ghostD && R.riftD ? _L("　") : ""}${R.riftD ? _L`⟁ 打倒第 ${R.riftD} 層的不存在之物` : ""}</div>`; }
function endRun(win, extracted) {
  if (G.R?.modRun) return modEnd(!!win);   // 12-03 積木模組測試：自己的結算（不碰帳號、不給結晶、不算成就）
  if (G.R?.sandbox) { if (!NET.role) clearRunSave(); G.R.got = 0; $("overTitle").textContent = _L("🛠 創造模式結束"); $("overBody").innerHTML = _L("用過創造模式的局不結算：不帶回結晶，也不算成就和紀錄。") + bossLine() + dmgHtml(); setState("over"); return; }   // 12-07 創造模式（15_main.js，只在特效測試網址有入口）：不碰帳號、不給結晶
  if (G.R) G.R.extracted = !!extracted;
  if (!NET.role) clearRunSave();
  const sys = !!G.R.sys; if (sys) sysEnd(!!extracted);   // 12-09 系統模式：撤離才帶得走，倒下全部歸零（扣押的帳號結晶也是）
  const {raw, got} = runPayout(G.R, win, extracted, meta.crystals); G.R.got = got;
  G.R.win = !!win; const st = runStats(); G.R.statsDone = true;   // 11-29 achievements
  codexMerge();   // 12-02 收藏圖鑑
  if (!ACC.on) { farmRunEndLocal(); G.forge?.settle(); statsMerge(st); meta.crystals = Math.min(DATA.crystalCap.hold, meta.crystals + got); if (DF().ultra) { /* 12-03 究極簡單不更新最佳紀錄 */ } else if (G.R.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, G.R.depth); else meta.best = Math.max(meta.best, G.R.floor); if (win) meta.wins++; saveNow(); }
  $("overTitle").textContent = sys ? (extracted ? _L`⇧ 系統模式：撤離成功（完成 ${G.R.sysLoops || 0} 輪）` : _L`☠ 系統模式：倒在第 ${G.R.depth} 層，結晶全部歸零`) : win ? _L("🏆 通關！") : extracted ? (G.R.endless ? _L`⇧ 結束無盡模式（第 ${G.R.depth} 層）` : _L("⇧ 成功撤離")) : G.R.endless ? _L`☠ 無盡模式止步第 ${G.R.depth} 層` : _L("☠ 倒下了");
  if (G.R.mana) $("overTitle").textContent += _L("（💧 藍量模式）");
  if (G.R.daily) $("overTitle").textContent += _L("（📅 每日挑戰）");   // 12-01 主人：結算要看得出是藍量模式打的
  $("overBody").innerHTML = _L`<b>[${DF().name}]${G.R.mana ? _L`　💧 藍量模式（結晶 ×${DATA.mana.crystals}）` : ""}</b><br>${G.R.endless ? _L("∞ 無盡模式　") : ""}到達第 ${G.R.depth} 層${G.R.endless ? _L`（最佳 ${meta.bestEndless ?? G.R.depth} 層）` : ""}　擊殺 ${G.R.kills}　時間 ${Math.floor(G.R.t / 60)}:${String(Math.floor(G.R.t % 60)).padStart(2, "0")}<br>帶回結晶 <b>${got}</b>${raw > got && !sys ? _L`（這局拿到 ${raw}，每局最多帶回 10 億）` : ""}${G.R.ultraFree ? _L("（究極簡單不帶回結晶）") : sys ? (extracted ? (G.R.hold ? _L`（扣押的 ${Math.floor(G.R.hold)} 結晶也還給你了）` : "") : _L`（系統模式倒下：這局 ${Math.floor(G.R.crystals)} 顆${G.R.hold ? _L`和扣押的 ${Math.floor(G.R.hold)} 顆` : ""}全部歸零）`) : !win && !extracted ? _L("（死亡只留下 30%）") : ""}<br>遺物：${teamRelics()}${G.R.mods.length ? _L("<br>修飾：") + G.R.mods.join(_L("、")) : ""}<br><small>種子 ${G.R.seed}</small>`;
  if (G.R.ghostD || G.R.riftD) $("overBody").insertAdjacentHTML("beforeend", bossLine());   // 12-15 打倒第幾層的幽幽之王／不存在之物
  $("overBody").insertAdjacentHTML("beforeend", farmSeedLine());   // 12-18 田園：這局帶回的種子
  $("overBody").insertAdjacentHTML("beforeend", dmgHtml());   // 12-16 傷害統計（總傷害、各武器、最高一擊、平均每秒）
  $("overBody").insertAdjacentHTML("beforeend", nextReasons(got, win, extracted));   // 12-03 死亡／結算畫面給「下一局的理由」
  setState("over");
  if (NET.role === "host" && NET.guests.length) netBroadcast({ t: "over", ac:G.R.armorClears, work:G.R.work, st, got, win: !!win, endless: !!G.R.endless, depth: G.R.depth, floor: G.R.floor, title: $("overTitle").textContent, seed: G.R.seed, info: runInfo(), body: $("overBody").innerHTML.replace(/<br>(遺物：|Relics: )[\s\S]*?(?=<br>(修飾|Modifiers)|<br><small>)/, "").replace(/<!--dmgS-->[\s\S]*?<!--\/dmgS-->/, "") });   /* 12-16 傷害統計是房主自己的，不送給房客 */
  if (G.forge) $("overBody").insertAdjacentHTML("beforeend",G.forge.summary(G.R.work));
  if (ACC.on) { $("overBody").insertAdjacentHTML("beforeend", _L`<br><small id="overSrv">☁ 結算中…</small>`); accRunEnd({ got, depth: G.R.depth, floor: G.R.floor, win: !!win, endless: !!G.R.endless, st, ghostD: G.R.ghostD || 0, riftD: G.R.riftD || 0, info: runInfo(), codex: G.R.cx, seeds: farmRunSeeds() || undefined, ...(sys ? { sys: 1, loops: G.R.sysLoops || 0 } : {}) }); }
  achCheck();
  surveyOffer(win, extracted);
}
// ---------------------------------------------------------------- 12-05 主人：新手問卷
// 只給新手：前幾局（伺服器記的局數 ≤ SV_RUNS）結算時，結算畫面多一顆按鈕「花 30 秒幫遊戲變得更好玩，送 💎100」；
// 點了才開問卷（不擋畫面），按「不用了」或填完就不再出現，忽略的話最多出現 SV_SHOW 次。結晶不管填什麼都給（至少答一題），
// 伺服器版由伺服器發（每個帳號一次），本機版記在這台裝置。答案存在伺服器 abyss_survey.jsonl，每天的報表和意見資料庫會收。
const SV_KEY = "abyss_survey", SV_RUNS = 3, SV_SHOW = 3, SV_GIFT = 100, SV_REF = 50;
const SV_Q1 = [["fun", _L("😄 好玩")], ["ok", _L("🙂 還可以")], ["meh", _L("😐 普通")], ["bored", _L("🙁 無聊")]];
const SV_Q2 = [["feel", _L("操作手感")], ["lost", _L("不知道要做什麼")], ["hard", _L("太難")], ["easy", _L("太簡單")], ["touch", _L("手機操作不好用")], ["art", _L("畫面")], ["audio", _L("音樂音效")], ["variety", _L("武器遺物變化太少")], ["slow", _L("節奏太慢")], ["lag", _L("會卡頓")]];
const SV_Q3 = [["yes", _L("會")], ["maybe", _L("可能")], ["no", _L("不會")]];
function svState() { try { const o = JSON.parse(localStorage.getItem(SV_KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; } }
function svSave(o) { try { localStorage.setItem(SV_KEY, JSON.stringify(o)); } catch { } }
function surveyOffer(win, extracted) {
  const s = svState(); if (s.done || s.no || (s.n ?? 0) >= SV_SHOW || meta.survey || (meta.runs ?? 0) > SV_RUNS || G.R?.modRun) return;
  s.n = (s.n ?? 0) + 1; svSave(s);
  const ctx = G.R ? { depth: G.R.depth, floor: G.R.floor, diff: G.R.diff, endless: !!G.R.endless, mana: !!G.R.mana, win: !!win, ex: !!extracted, ch: (G.ME ?? G.P)?.char ?? "", t: Math.round(G.R.t || 0), net: NET.role || "" } : {};
  const box = document.createElement("div"); box.id = "svOffer"; box.className = "svOffer";
  const go = document.createElement("button"); go.className = "upgGo"; go.textContent = _L`📝 花 30 秒幫遊戲變得更好玩，送 💎${SV_GIFT}`; go.onclick = () => surveyOpen(ctx);
  const no = document.createElement("button"); no.className = "svNo"; no.textContent = _L("不用了"); no.onclick = () => { const t = svState(); t.no = 1; svSave(t); box.remove(); };
  box.append(go, no); $("overBody").appendChild(box);
}
function surveyOpen(ctx) {
  if ($("svWrap")) return;
  const pick = { q1: "", q2: [], q3: "" };
  const wrap = document.createElement("div"); wrap.id = "svWrap"; wrap.className = "svWrap";
  const card = document.createElement("div"); card.className = "svCard"; wrap.appendChild(card);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const x = el("button", "svX", "✕"); x.onclick = () => wrap.remove(); card.appendChild(x);
  card.appendChild(el("h3", "", _L("📝 幫深淵房間變得更好玩")));
  card.appendChild(el("p", "svSub", _L`點選就好，30 秒填完，送你 💎${SV_GIFT}`));
  const group = (title, opts, multi, key) => {
    card.appendChild(el("div", "svQ", title)); const row = el("div", "svRow");
    for (const [id, lab] of opts) { const b = el("button", "svOpt", lab); b.onclick = () => {
      if (multi) { const i = pick[key].indexOf(id); if (i >= 0) pick[key].splice(i, 1); else if (pick[key].length < 3) pick[key].push(id); }
      else pick[key] = pick[key] === id ? "" : id;
      for (const c of row.children) { const cid = /** @type {any} */ (c).dataset.id; c.classList.toggle("on", multi ? pick[key].includes(cid) : pick[key] === cid); } };
      b.dataset.id = id; row.appendChild(b); }
    card.appendChild(row);
  };
  group(_L("1. 這局玩起來感覺怎樣？"), SV_Q1, false, "q1");
  group(_L("2. 哪裡最想改進？（可以複選，最多 3 個）"), SV_Q2, true, "q2");
  group(_L("3. 會想再玩一局嗎？"), SV_Q3, false, "q3");
  card.appendChild(el("div", "svQ", _L("4. 還有什麼想說的？（選填）")));
  const ta = /** @type {HTMLTextAreaElement} */ (el("textarea", "svText")); ta.maxLength = 200; ta.rows = 3; ta.placeholder = _L("哪裡不好玩、想要什麼、遇到什麼問題都可以（200 字內）"); card.appendChild(ta);
  const msg = el("div", "svMsg"); const send = el("button", "svSend", _L`送出，領 💎${SV_GIFT}`);
  send.onclick = async () => {
    const text = ta.value.trim().slice(0, 200);
    if (!pick.q1 && !pick.q2.length && !pick.q3 && !text) { msg.textContent = _L("至少回答一題喔"); return; }
    send.disabled = true; msg.textContent = _L("送出中…");
    const body = { q1: pick.q1, q2: pick.q2, q3: pick.q3, text, ctx: { ...ctx, lang: LANG } };
    const finish = (txt, ref) => { const t = svState(); t.done = 1; svSave(t); $("svOffer")?.remove(); card.replaceChildren(el("h3", "", _L("🙏 謝謝你！")), el("p", "svSub", txt));
      if (ref) {   // 12-05 主人：填完可以分享連結，朋友用連結第一次玩送他 💎50
        card.appendChild(el("p", "svSub", _L`邀朋友來玩：朋友用你的連結第一次玩，開局就送他 💎${SV_REF}`));
        const url = location.origin + location.pathname + "?s=svref&ref=" + encodeURIComponent(ref), sm = el("div", "svMsg");
        const sh = el("button", "svSend svShare", _L("🔗 分享給朋友"));
        sh.onclick = async () => { const text = _L`來玩深淵房間！用我的連結第一次玩，開局送你 💎${SV_REF}`;
          try { if (navigator.share) { await navigator.share({ title: _L("深淵房間"), text, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
          try { await navigator.clipboard.writeText(text + " " + url); sm.textContent = _L("✔ 已複製連結，貼給朋友就好"); } catch { prompt(_L("複製這個連結給朋友："), url); } };
        card.append(sh, sm);
      }
      const ok = el("button", "svSend svOk", _L("好")); ok.onclick = () => wrap.remove(); card.appendChild(ok); };
    if (!ACC.on) {   // 本機版：結晶記在這台裝置
      meta.crystals = Math.min(DATA.crystalCap.hold, (meta.crystals ?? 0) + SV_GIFT); meta.survey = 1; saveNow();
      let vid = ""; try { vid = localStorage.getItem("abyss_vid") || ""; } catch { }
      try { apiPost("/api/abyss/survey_anon", JSON.stringify({ ...body, vid, src: IS_ITCH ? "itch" : "local" })); } catch { }   // 12-05 itch 版／離線版：答案照樣送回我們的伺服器（結晶記在這台裝置）
      finish(_L`已經送你 💎${SV_GIFT}，你的意見我會一條一條看`); return;
    }
    try { const j = await api("survey", body); finish(_L`已經送你 💎${SV_GIFT}（目前結晶 ${meta.crystals}），你的意見我會一條一條看`, j.ref); }
    catch (e) { if (e.status === 409) { finish(_L("這個帳號之前已經填過了，謝謝你再幫忙一次（結晶只送一次）"), e.ref); return; } send.disabled = false; msg.textContent = _L("⚠ 送出失敗，等一下再按一次"); }
  };
  card.append(msg, send);
  document.body.appendChild(wrap);
}
if (!document.getElementById("svCss")) { const st = document.createElement("style"); st.id = "svCss"; st.textContent = `
.svOffer{margin-top:10px;display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}
.svNo{background:none;border:0;color:#9a96b8;text-decoration:underline;cursor:pointer;font:inherit;font-size:13px}
.svWrap{position:fixed;inset:0;background:rgba(5,4,12,.78);z-index:60;display:flex;align-items:center;justify-content:center;padding:10px}
.svCard{position:relative;background:#1a1828;border:2px solid #4a4470;max-width:520px;width:100%;max-height:92vh;overflow:auto;padding:16px 16px 14px;color:#e8e4ff;font-family:Cubic11,sans-serif;box-shadow:0 6px 0 #0a0814}
.svCard h3{margin:0 0 4px;font-size:18px;color:#ffd25a}.svSub{margin:0 0 10px;color:#b8b4d8;font-size:13px}
.svQ{margin:10px 0 6px;font-size:14px}.svRow{display:flex;flex-wrap:wrap;gap:6px}
.svOpt{background:#2a2640;border:2px solid #4a4470;color:#e8e4ff;padding:6px 10px;font:inherit;font-size:13px;cursor:pointer}
.svOpt.on{background:#4a3a8a;border-color:#ffd25a;color:#fff}
.svText{width:100%;box-sizing:border-box;background:#0f0e18;color:#e8e4ff;border:2px solid #4a4470;padding:6px;font:inherit;font-size:13px;resize:vertical}
.svMsg{min-height:18px;margin:8px 0 4px;color:#ff9a8a;font-size:13px}
.svSend{background:#3a7a4a;border:2px solid #7affa8;color:#fff;padding:8px 18px;font:inherit;font-size:15px;cursor:pointer;display:block;margin:0 auto}
.svSend:disabled{opacity:.5}.svShare{background:#3a4a8a;border-color:#9ab8ff;margin-bottom:4px}.svOk{margin-top:8px}.svX{position:absolute;top:6px;right:8px;background:none;border:0;color:#9a96b8;font-size:18px;cursor:pointer}`; document.head.appendChild(st); }
// 12-01 主人：暫停時列出持有的天賦，點了跳說明視窗（右上角 ✕ 關閉）
function renderPauseRelics() {
  { const P = G.ME ?? G.P, c = P && DATA.chars[P.char], el = $("pauseSkill"); if (el) el.textContent = c ? _L`${c.icon} ${c.name}：${c.desc}${c.skill ? (isTouch ? _L("（按「技能」按鈕施放）") : _L("（按 R 鍵施放）")) : ""}` : ""; }   // 12-01 主人：暫停畫面顯示目前角色的技能
  const box = $("pauseRelics"); if (!box) return; box.innerHTML = ""; const P = G.ME ?? G.P; if (!P) return;
  const cnt = new Map(); for (const k of P.relics || []) if (DATA.relics[k]) cnt.set(k, (cnt.get(k) ?? 0) + 1);
  const t = document.createElement("div"); t.className = "rbTitle"; t.textContent = cnt.size ? _L`持有的天賦（${P.relics.length} 個）：點一下看效果` : _L("還沒有天賦（開寶箱、逛商店可以拿到）"); box.appendChild(t);
  for (const [k, n] of cnt) { const d = DATA.relics[k], b = document.createElement("button"); b.className = "relicBtn"; b.innerHTML = `${icHtml(d.icon)}${n > 1 ? `<small>×${n}</small>` : ""}`; b.title = d.name; b.onclick = () => showRelicInfo(k, n); box.appendChild(b); }
}
// 12-17 遺物組合技：這個遺物參與哪些組合技（給說明面板、圖鑑、選遺物卡片用）。have＝玩家身上的遺物（null＝不看有沒有）
function synOf(k) { return Object.entries(DATA.synergies || {}).filter(([, s]) => s.need.some((n) => Array.isArray(n) ? n.includes(k) : n === k)); }
function synText(k, P) {
  return synOf(k).map(([id, s]) => { const other = s.need.filter((n) => !(Array.isArray(n) ? n.includes(k) : n === k)).map((n) => (Array.isArray(n) ? n : [n]).map((q) => DATA.relics[q].name).join(_L("或")));
    return _L`✨ 組合技 ${s.icon}${s.name}（＋${other.join(_L("＋")) || "—"}）：${s.desc}${P && hasSyn(P, id) ? _L("（已啟動）") : ""}`; });
}
function comboPreview(id, spec, player, item) {
  const remaining = relics => spec.need.map(n => Array.isArray(n) ? n : [n]).filter(group => !group.some(k => relics.includes(k)));
  const bag = player?.relics ?? [];
  const active = hasSyn(player, id) || remaining(bag).length === 0;
  const missing = remaining([...bag, item]).map(group => group.map(k => DATA.relics[k].name).join(_L("或")));
  return { active, missing, ready: !active && !missing.length };
}
function choiceCard(b, id, player) {
  const d = DATA.relics[id];
  b.className = "card";
  b.innerHTML = `<div class="ic">${icHtml(d.icon)}</div><b>${d.name}</b><span>${d.desc}</span>`;
  for (const [key, spec] of synOf(id)) {
    const {active, missing, ready} = comboPreview(key, spec, player, id);
    const hint = document.createElement("span");
    hint.style.cssText = "border-top:1px solid #536865;padding-top:6px;line-height:1.45;color:" + (ready ? "#ffdf89" : active ? "#8be7bc" : "#abd9eb");
    const status = active ? _L("已啟動") : ready ? _L("選取即啟動") : _L`還缺 ${missing.join(_L("＋"))}`;
    hint.style.whiteSpace = "pre-line"; hint.textContent = `${spec.icon} ${spec.name}\n${status}`;
    b.appendChild(hint);
    if (ready) { b.style.borderColor = "#edbf62"; const detail = document.createElement("span"); detail.textContent = spec.desc; b.appendChild(detail); }
  }
}
function showRelicInfo(k, n) { const d = DATA.relics[k]; $("riIcon").innerHTML = icHtml(d.icon); $("riName").textContent = d.name; $("riDesc").textContent = d.desc; $("riCount").innerHTML = [n > 1 ? _L`你有 ${n} 個（效果會疊加）` : "", ...synText(k, G.ME ?? G.P)].filter(Boolean).join("<br>"); $("relicInfo").hidden = false; }
function hideRelicInfo() { if ($("relicInfo")) $("relicInfo").hidden = true; }
if ($("riX")) { $("riX").onclick = hideRelicInfo; $("relicInfo").onclick = (e) => { if (e.target === $("relicInfo")) hideRelicInfo(); }; }
function togglePause() { $("saveQuitError")?.remove(); hideRelicInfo(); if (G.state === "play") { renderPauseRelics(); setState("pause"); if ($("bSaveQuit")) $("bSaveQuit").style.display = NET.role ? "none" : "block"; $("bEndOff").style.display = G.R?.endless && !G.R?.sys && NET.role !== "guest" ? "block" : "none"; $("bQuit").textContent = G.R?.sys ? _L("放棄這一局（系統模式：結晶全部歸零，扣押的也拿不回來）") : NET.role === "guest" ? _L("離開房間（這局的結晶拿不到）") : NET.role === "host" && G.PL.length > 1 ? _L("放棄這一局（全隊結束，結晶只留 30%）") : _L("放棄這一局（結晶只留 30%）"); } else if (G.state === "pause") setState("play"); }
// 12-01 終焉難度要花紅寶石解鎖（DATA.difficulty.xxx.lock）；伺服器模式由伺服器扣紅寶石，離線模式記在 meta.diffs
function diffUnlocked(k) { const v = DATA.difficulty[k]; return !v?.lock || !!meta.diffs?.[k]; }
// 12-03 主人：手機一摸就直接買、電腦買角色前不能先看 → 所有花結晶／紅寶石的購買：第一下＝預覽＋按鈕變「再按一次購買」，4 秒內再按一次才買（手機電腦都一樣）
const BUY = { key: "", t: 0 };
function buyOk(key, el, what, infoId, info) {
  const now = Date.now();
  if (BUY.key === key && now - BUY.t < 4000) { BUY.key = ""; return true; }
  BUY.key = key; BUY.t = now;
  if (infoId && info && $(infoId)) $(infoId).textContent = _L`👀 ${info}　→ 再按一次「${what}」就購買`;
  if (el) {
    const tgt = el.querySelector("span") ?? el, old = tgt.innerHTML; tgt.textContent = _L`✓ 再按一次購買（${what}）`; el.classList.add("armed");
    setTimeout(() => { if (BUY.key === key) BUY.key = ""; if (el.isConnected && el.classList.contains("armed")) { tgt.innerHTML = old; el.classList.remove("armed"); } }, 4000);
  }
  return false;
}
function unlockDiff(k, el) {
  const v = DATA.difficulty[k], done = () => { meta.diff = k; saveNow(); renderDiff(); SFX.pick(); };
  if (rubies() >= v.lock && !buyOk("diff:" + k, el, `🔴${v.lock}`, "diffInfo", _L`${v.name}：${v.desc ?? ""}`)) return;
  if (ACC.on) { if (!ACC.ok) { $("diffInfo").textContent = _L("⚠ 連不到進度伺服器，現在不能購買。"); return; } api("buy", { kind: "diff", id: k }).then(() => { api("set", { diff: k }).catch(() => { }); done(); }).catch((e) => { $("diffInfo").textContent = "⚠ " + e.message; }); return; }
  if (rubies() < v.lock) { $("diffInfo").textContent = _L`紅寶石不足：解鎖「${v.name}」要 ${v.lock} 顆（你有 ${rubies()}）。達成成就就能拿到紅寶石。`; return; }
  meta.rubySpent = (meta.rubySpent || 0) + v.lock; meta.diffs = { ...(meta.diffs || {}), [k]: true }; done();
}
function renderDiff() {
  const box = $("diffRow"); if (!box) return; box.innerHTML = "";
  // 12-03 主人：第一次玩的人自動選究極簡單（自己點過難度就不再動）
  { let picked = false; try { picked = localStorage.getItem("abyss_diff_picked") === "1"; } catch { } if (!picked && !(meta.runs > 0) && meta.diff !== "ultra") { meta.diff = "ultra"; if (ACC.on && ACC.ok) api("set", { diff: "ultra" }).catch(() => { }); } }
  if (DATA.difficulty[meta.diff]?.sys && !sysOn()) meta.diff = "normal";   // 12-09 系統模式還沒正式上線的版本：選不到
  for (const [k, v] of Object.entries(DATA.difficulty)) { if (v.sys && !sysOn()) continue; const b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "110px"; const on = (meta.diff ?? "normal") === k; b.style.borderColor = on ? v.color : "#33385a"; b.style.color = on ? v.color : ""; const lk = !diffUnlocked(k); b.innerHTML = lk ? _L`<b>🔒 ${v.name}</b><span>🔴 ${v.lock} 解鎖</span>` : _L`<b>${v.sys ? "◆ " : ""}${v.name}</b><span>結晶 ×${v.crystals}</span>`; if (lk) b.style.opacity = "0.8";
    b.onclick = () => { if (lk) { unlockDiff(k, b); return; } meta.diff = k; try { localStorage.setItem("abyss_diff_picked", "1"); } catch { } saveNow(); renderDiff(); if (ACC.on && ACC.ok) api("set", { diff: k }).catch(() => { }); }; box.appendChild(b); }
  { const on = manaOn(), b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "110px"; b.style.borderColor = on ? "#4a8aff" : "#33385a"; b.style.color = on ? "#9ac8ff" : "";   // 12-01 藍量模式開關
    b.innerHTML = _L`<b>💧 藍量模式：${on ? _L("開") : _L("關")}</b><span>結晶 ×${DATA.mana.crystals}</span>`; b.onclick = () => { setManaOn(!manaOn()); renderDiff(); }; box.appendChild(b); }
  { const S = todayState(), el = $("todayState"); if (el) el.textContent = _L`🌑 今日深淵：${S.name}（${S.desc}）・每天台灣時間 00:00 換`; }   // 12-03
  const v = difficultyAt(DATA.difficulty[meta.diff] ? meta.diff : "normal", 0);
  const showMul = n => Math.round(n * 100000) / 100000;
  $("diffInfo").textContent = (v.sys ? _L`◆ 系統模式（只能單人、一定是無盡）：每關的守護者 1～${v.bossMax} 隻、血量 ×${v.bossHp}，小怪跟終焉一樣；${v.lives} 條命；每一輪都要打幽幽之王，打倒它才能撤離；每關有一個系統任務，完成當場發獎。⚠ 倒下或放棄：這局的結晶和帳號裡的結晶全部歸零（進場先扣押，撤離才還）；戰鬥中關掉遊戲再回來扣 1 條命。藍量模式在這裡不算｜` : "") + (v.ultra ? _L`⭐ 第一次玩推薦！遺物效果會「複利疊加」、上限放寬，越疊越爆；局內結晶 ×${v.crystals}，結算帶回一半（無盡模式不帶回）、不上排行榜、不算成就｜` : "") + _L`怪物血量 ×${showMul(v.hp)}、傷害 ×${showMul(v.dmg)}、子彈速度 ×${showMul(v.bullet)}、補血掉落 ×${v.heal}、詛咒房每層 ${v.curse} 間` + (v.tp ? _L`｜☠ 怪物移動速度 ×${showMul(v.spd)}、攻擊速度 ×${showMul(v.rate)}，部分怪物會瞬移，被怪打中會被隨機傳送` : "") + (manaOn() ? _L`｜💧 藍量模式：每次攻擊扣 MP（開局 ${DATA.mana.start}），沒 MP 會用血透支（每 ${DATA.mana.blood.mpPerHp} MP 扣 1 血），血只剩 1 就用身體撞怪（撞中回 MP、翻滾撞 ×2）；連續 ${DATA.mana.pity} 隻沒掉藍必掉，打太久房裡會長出藍晶，第二、三大關被怪打中有 ${Math.round(DATA.mana.drain.chance * 100)}% 機率扣 ${DATA.mana.drain.amount} MP，結晶 ×${DATA.mana.crystals}` : "");
}
const UPG = { busy: false };
function upgPlan() {   // 照現在的結晶，從最便宜的升級一級一級往上買，算出要買哪些
  const L = {}, ids = []; let c = Math.floor(meta.crystals);
  for (let n = 0; n < 200; n++) {
    let best = null; for (const u of DATA.meta) { const l = L[u.id] ?? lv(u.id); if (l >= u.max || (u.id === "mana" && !manaOn())) continue;   /* 藍量模式沒開就不升藍量專用的 */ const cost = u.cost[l]; if (cost <= c && (!best || cost < best.cost)) best = { u, cost, l }; }
    if (!best) break; c -= best.cost; L[best.u.id] = best.l + 1; ids.push(best.u.id);
  }
  return { ids, spent: Math.floor(meta.crystals) - c };
}
async function upgAll(P) {
  const cnt = {}; for (const id of P.ids) cnt[id] = (cnt[id] || 0) + 1;
  const sum = Object.entries(cnt).map(([id, n]) => _L`${DATA.meta.find((u) => u.id === id)?.name ?? id}（升 ${n} 級）`).join(_L("、"));
  if (!ACC.on) {
    for (const id of P.ids) { const u = DATA.meta.find((q) => q.id === id), l = lv(id); if (!u || l >= u.max || meta.crystals < u.cost[l]) break; meta.crystals -= u.cost[l]; meta.up[id] = l + 1; }
    saveNow(); ACC.msg = _L`⚡ 一鍵升級：${sum}　`; renderLobby(); SFX.pick(); return;
  }
  if (!ACC.ok) { ACC.msg = _L("⚠ 連不到進度伺服器，現在不能購買。　"); renderLobby(); return; }
  UPG.busy = true; renderLobby(); let done = 0;
  try { for (const id of P.ids) { await api("buy", { kind: "up", id }); done++; } ACC.msg = _L`⚡ 一鍵升級：${sum}　`; }
  catch (e) { ACC.msg = _L`⚠ 升到第 ${done} 級時停了：${/** @type {any} */ (e).message}　`; }
  UPG.busy = false; if (G.state === "lobby") renderLobby(); else hubRefresh(); SFX.pick();
}
// 12-12 帳號碼預設遮住（實況主開直播會外洩，實況主回報），玩家按「顯示」才看得到，15 秒後自動再遮住
let acctShow = false, acctHideT = 0, acctPaint = () => { };
/** @param {HTMLElement} a */
function acctLine(a) {
  const code = acctFmt(ACC.acct), s = document.createElement("span"), eye = document.createElement("button");
  eye.style.cssText = "font-size:12px;padding:2px 8px;margin-right:4px";
  const paint = () => { s.textContent = _L`☁ 進度存在伺服器　帳號碼 ${acctShow ? code : code.replace(/[A-Za-z0-9]/g, "•")}（換裝置時輸入，別給別人看）　`; eye.textContent = acctShow ? _L("🙈 遮住") : _L("👁 顯示"); };
  acctPaint = paint;   // 大廳重畫後，15 秒到時遮住的是現在畫面上那一行
  eye.onclick = () => { acctShow = !acctShow; clearTimeout(acctHideT); if (acctShow) acctHideT = setTimeout(() => { acctShow = false; acctPaint(); }, 15000); paint(); };
  paint(); a.append(s, eye);
}
function renderLobby() {
  renderDiff(); renderChars();
  { const s = loadRunSave(), b = $("bContinue"); if (b) { b.style.display = s ? "" : "none"; if (s) b.textContent = _L`▶ 繼續上一局（${s.R.endless ? _L("∞ 無盡 ") : ""}第 ${s.R.depth} 層・${DATA.difficulty[s.R.diff]?.name ?? _L("普通")}・遺物 ${s.P.relics?.length ?? 0} 個）`; } }
  { const a = $("acctInfo"); if (a) { a.style.display = ACC.on ? "" : "none"; a.innerHTML = ""; if (ACC.on) { if (ACC.ok) acctLine(a); else a.append(ACC.err || _L("☁ 連線到進度伺服器中…　")); const b = document.createElement("button"); b.textContent = _L("換裝置／輸入帳號碼"); b.style.cssText = "font-size:12px;padding:2px 8px;margin-left:4px"; b.onclick = accSwitch; a.append(b); } } }
  if ($("bJournal")) $("bJournal").textContent = _L`📖 冒險者手記（${loreHave().size + lore2Have().size} / ${(LORE?.N ?? 12) + (LORE2?.N ?? 0)}）`;
  if ($("bCodex")) { let n = 0, all = 0; for (const [k] of CX_TABS) { const ids = cxIds(k), h = codexHave(k); all += ids.length; n += ids.filter((id) => h.has(id) || (k === "a" && meta.arts?.[id])).length; } $("bCodex").textContent = _L`📚 收藏圖鑑（${n} / ${all}）` + (meta.carry && meta.arts?.[meta.carry] ? _L`　✦ 帶著${DATA.weapons[meta.carry].name}` : ""); }   // 12-02
  if ($("bBoard")) $("bBoard").style.display = ACC.on ? "" : "none";   // 12-02 排行榜要伺服器
  if ($("bAch")) $("bAch").textContent = _L`🏆 成就（${achDone().length} / ${ACH.length}）　🔴 紅寶石 ${achDone().length}`;
  { const cb = $("crysBadge"); if (cb) { $("cbCry").textContent = `💎 ${Math.floor(meta.crystals)}`; let r = 0; try { r = rubies(); } catch { } $("cbRuby").textContent = r ? `🔴 ${r}` : ""; } }   // 12-04 大廳左上角結晶數
  $("lobbyStats").textContent = (ACC.msg || "") + G.saveWarn + _L`結晶 ${meta.crystals}　最深 ${meta.best} 層　通關 ${meta.wins}／${meta.runs} 局　∞ 無盡最深 ${meta.bestEndless ?? 0} 層` + (meta.bestSys ? _L`　◆ 系統最多 ${meta.bestSys} 輪` : "") + (meta.sysHold > 0 ? _L`　🔒 系統模式扣押中 ${Math.floor(meta.sysHold)} 結晶（那一局撤離才還）` : ""); ACC.msg = "";
  const box = $("metaShop"); box.innerHTML = "";
  { // 12-06 主人：一鍵升級（結晶夠的話一次升到買不起為止，每次挑最便宜的那一級，平均升）
    const P = upgPlan(); if (P.ids.length >= 2 && !UPG.busy) {
      const b = document.createElement("button"); b.className = "meta allUp"; b.style.cssText = "flex-basis:100%;border-color:#ffd25a";
      b.innerHTML = _L`<b>⚡ 一鍵升級</b><span>一次升 ${P.ids.length} 級（💎${P.spent}，每次挑最便宜的）</span>`;
      b.onclick = () => { const Q = upgPlan(); if (Q.ids.length < 1) return; if (!buyOk("upall", b, `💎${Q.spent}`)) return; upgAll(Q); };
      box.appendChild(b);
    } else if (UPG.busy) { const s = document.createElement("div"); s.className = "hint"; s.style.flexBasis = "100%"; s.textContent = _L("⚡ 升級中…"); box.appendChild(s); }
  }
  for (const u of DATA.meta) {
    const l = lv(u.id), maxed = l >= u.max, cost = u.cost[l], b = document.createElement("button");
    b.className = "meta" + (maxed ? " maxed" : ""); b.innerHTML = `<b>${u.name}</b><span>${maxed ? _L("已滿") : _L`Lv ${l}/${u.max}　💎${cost}`}</span>`;
    b.onclick = () => { if (maxed || meta.crystals < cost) return; if (!buyOk("up:" + u.id, b, `💎${cost}`)) return; if (ACC.on) { if (!ACC.ok) { ACC.msg = _L("⚠ 連不到進度伺服器，現在不能購買。　"); renderLobby(); return; } accDo("buy", { kind: "up", id: u.id }, true); return; } meta.crystals -= cost; meta.up[u.id] = l + 1; saveNow(); renderLobby(); SFX.pick(); };
    box.appendChild(b);
  }
  { // 12-05 主人：新手不知道有永久升級 → 有買得起的升級時，永久升級區和跳轉鈕會發光，標題加「有升級買得起！」
    const can = DATA.meta.some((u) => { const l = lv(u.id); return l < u.max && meta.crystals >= u.cost[l]; }), sb = $("shopBox"), sum = sb?.querySelector("summary");
    sb?.classList.toggle("canBuy", can); $("bUpg")?.classList.toggle("canBuy", can); if (sum) { let tag = sum.querySelector(".canTag"); if (can && !tag) { tag = document.createElement("span"); tag.className = "canTag"; tag.textContent = _L("　有升級買得起！"); sum.appendChild(tag); } else if (!can && tag) tag.remove(); } }
  hubRefresh();   // 12-06 大廳廣場的視窗跟著更新
}
// ---------------------------------------------------------------- 11-29 冒險者手記 / 成就 panels
G.panelFrom = "lobby";
function openPanel(id) { G.panelFrom = G.state === "pause" ? "pause" : "lobby"; if (id === "journal") renderJournal(); else if (id === "board") { BOARD.data = null; renderBoard(); } else if (id === "codex") { CX.sel = null; renderCodex(); } else renderAch(); setState(id); }
function panelBack() { if (G.panelFrom === "pause" && G.R) setState("pause"); else { renderLobby(); setState("lobby"); } }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let jBook = 0;   // 12-06 手記分兩本：0〈螢火與骰子〉、1〈下一份宣告〉
function renderJournal(readId) {
  if (readId !== undefined && readId >= 100) jBook = 1; else if (readId !== undefined) jBook = 0;
  const two = jBook === 1 && !!LORE2, B = two ? LORE2 : LORE, have = two ? lore2Have() : loreHave(), box = $("jList"), rd = $("jRead"); if (!box || !B) return;
  const last = B.CHAPTERS.length - 1, title = two ? LORE2.title : _L("螢火與骰子");
  $("jInfo").textContent = have.size ? _L`〈${title}〉已找到 ${have.size} / ${B.N}　點一張重新閱讀` : two ? _L("這本手記的紙條只會出現在冰晶礦坑和熔岩神殿。那兩關的入口房間，也許有人知道些什麼。") : _L("冒險途中，偶爾會撿到一些不屬於你的紙條。撿到的會留在這裡，死掉也不會弄丟。");
  box.innerHTML = "";
  if (LORE2) {
    const tabs = document.createElement("div"); tabs.className = "jtabs"; tabs.style.cssText = "display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap";
    [[_L("螢火與骰子"), 0, loreHave().size, LORE.N], [LORE2.title, 1, lore2Have().size, LORE2.N]].forEach(([nm, k, n, N]) => {
      const b = document.createElement("button"); b.textContent = _L`〈${nm}〉 ${n} / ${N}`; b.style.cssText = "font:13px Cubic11,sans-serif;padding:4px 12px;background:#161a20;cursor:pointer;border:2px solid " + (k === jBook ? "#ffd25a;color:#ffd25a" : "#4a5060;color:#c8c0a8");
      b.onclick = () => { jBook = k; renderJournal(); }; tabs.appendChild(b);
    });
    box.appendChild(tabs);
  }
  B.CHAPTERS.forEach((chName, ch) => {
    const list = ch < last ? B.FRAGS.filter((f) => f.ch === ch) : [B.ENDING];
    const h = document.createElement("div"); h.className = "jch"; h.textContent = chName; box.appendChild(h);
    for (const f of list) {
      const got = ch < last ? have.has(f.id) : have.size >= B.N, b = document.createElement("button");
      b.className = "jcard" + (got ? " got" : "") + (readId === f.id ? " on" : "");
      b.innerHTML = got ? `${ART.ok.claude ? `<img class="jic" src="${ART_SETS.claude.base}story/frag_${f.id}.png?v=202612181937" alt="">` : ""}<b></b>` : _L`<b>？？？</b><span></span>`;
      if (got) /** @type {any} */ (b.querySelector("b")).textContent = f.t;
      else /** @type {any} */ (b.querySelector("span")).textContent = ch === last ? _L`集齊 ${B.N} 張後解鎖` : f.gate > have.size ? _L("還不是時候") : (B.HINT[f.where] ?? "");
      if (got) b.onclick = () => renderJournal(f.id);
      box.appendChild(b);
    }
  });
  const f = readId === B.ENDING.id ? B.ENDING : B.FRAGS.find((q) => q.id === readId);
  if (f && (readId === B.ENDING.id ? have.size >= B.N : have.has(f.id))) {
    rd.style.display = ""; rd.innerHTML = `<b>${esc(f.t)}</b><small>${esc(B.CHAPTERS[f.ch])}・${esc(f.place)}</small><p>${esc(f.b)}</p>`;
    rd.scrollIntoView?.({ block: "nearest" });
  } else rd.style.display = "none";
}function renderAch() {
  const s = statsNow(), box = $("achList"); if (!box) return;
  const done = achDone(s); $("achInfo").textContent = _L`已達成 ${done.length} / ${ACH.length}　🔴 紅寶石 ${done.length} 顆（每個成就 1 顆，用途之後公布）`;
  box.innerHTML = ""; let g = "";
  const fmt = (v) => LANG === "en" ? (v >= 1e9 ? (v / 1e9).toFixed(1) + "B" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e4 ? (v / 1e3).toFixed(1) + "K" : Math.floor(v).toLocaleString("en")).replace(".0", "") : (v >= 1e8 ?(v / 1e8).toFixed(1) + (LANG === "ko" ? "억" : _L(" 億")) : v >= 1e4 ? (v / 1e4).toFixed(1) + (LANG === "ko" ? "만" : _L(" 萬")) : v >= 1000 ? Math.floor(v).toLocaleString() : String(Math.floor(v))).replace(".0 ", " ");
  for (const a of ACH) {
    if (a.g !== g) { g = a.g; const h = document.createElement("div"); h.className = "jch"; h.textContent = g; box.appendChild(h); }
    const v = Math.min(s[a.stat] || 0, a.n), ok = v >= a.n, d = document.createElement("div");
    const val = a.stat === "time" ? _L`${Math.floor(v / 60)} / ${a.n / 60} 分鐘` : `${fmt(v)} / ${fmt(a.n)}`;
    d.className = "ach" + (ok ? " got" : "");
    d.innerHTML = `<div class="ic">${a.icon}</div><div><b>${esc(a.name)}${ok ? _L("　🔴") : ""}</b><span>${esc(a.desc)}</span><i style="--p:${Math.round(v / a.n * 100)}%"></i><small>${ok ? _L("已達成") : val}</small></div>`;
    box.appendChild(d);
  }
}
onClick("bJournal", () => openPanel("journal")); onClick("bJournal2", () => openPanel("journal"));
onClick("bAch", () => openPanel("ach")); onClick("bAch2", () => openPanel("ach"));
onClick("bJBack", panelBack); onClick("bAchBack", panelBack);
// 12-02 本週排行榜：單局帶回最多結晶（伺服器核對後的數字，一般／無盡分開，每週一 00:00 台灣時間重置）；沒有伺服器的版本（itch.io）不顯示
const BOARD = { kind: "normal", data: null };
async function renderBoard() {
  const box = $("boardList"); if (!box) return;
  $("bBoardN").classList.toggle("on", BOARD.kind === "normal"); $("bBoardE").classList.toggle("on", BOARD.kind === "endless"); $("bBoardD")?.classList.toggle("on", BOARD.kind === "daily"); $("bBoardR")?.classList.toggle("on", BOARD.kind === "rift"); for (const [id, k] of [["bBoardS", "sys"], ["bBoardL", "sysl"]]) { const b = $(id); if (b) { b.style.display = sysOn() ? "" : "none"; b.classList.toggle("on", BOARD.kind === k); } }   // 12-09 系統模式兩個榜
  if (!BOARD.data) { box.textContent = _L("讀取中…"); try { BOARD.data = await api("board"); } catch { box.textContent = _L("排行榜讀取失敗，等一下再試"); return; } }
  const d = BOARD.data, rows = d[BOARD.kind] || [], my = d[BOARD.kind + "Rank"];
  if (BOARD.kind === "daily") {   // 12-03 每日挑戰：最快通關（伺服器量的時間）；沒通關的照層數排在後面
    $("boardInfo").textContent = _L`今天 ${d.day}（台灣時間）全服同一張地圖，普通難度、不套永久升級，比誰最快通關；${d.dailyN ?? 0} 人挑戰過　` + (my ? _L`你目前第 ${my} 名` : _L("你今天還沒挑戰"));
    box.innerHTML = ""; if (!rows.length) box.textContent = _L("今天還沒有人挑戰：大廳按「📅 每日挑戰」搶第一！");
    const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    rows.forEach((r, i) => { const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : ""); el.innerHTML = `<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${r.win ? _L("🏆 通關") : _L`到第 ${r.depth} 層`}</small><i>${mmss(r.took)}</i>`; el.querySelector("span").textContent = String(r.name); box.appendChild(el); });
    return;
  }
  if (BOARD.kind === "rift") {   // 12-16 失序世界榜：打倒「不存在之物」時的層數（同層比難度、再比這局花的時間）
    $("boardInfo").textContent = _L`🌀 失序世界榜：打倒「不存在之物」時在第幾層；同層比難度，再比整局花的時間。本週從 ${d.week} 開始，每週一 00:00（台灣時間）重置　` + (my ? _L`你目前第 ${my} 名` : _L("你這週還沒上榜"));
    box.innerHTML = ""; if (!rows.length) box.textContent = _L("這週還沒有人上榜：打倒幽幽之王後進入失序世界，擊敗「不存在之物」就能上榜！");
    const hms = (s) => s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    rows.forEach((r, i) => { const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : ""); el.innerHTML = _L`<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${esc(DATA.difficulty[r.diff]?.name ?? "")}　${hms(r.took | 0)}</small><i>第 ${r.depth} 層</i>`; el.querySelector("span").textContent = String(r.name); box.appendChild(el); });
    const inpR = /** @type {HTMLInputElement} */ ($("boardName")); if (inpR && d.myName !== undefined && document.activeElement !== inpR) inpR.value = d.myName;
    return;
  }
  $("boardInfo").textContent = (BOARD.kind === "sysl" ? _L("◆ 系統模式輪數榜：成功撤離時打倒過幾次幽幽之王　") : BOARD.kind === "sys" ? _L("◆ 系統模式結晶榜：成功撤離帶回的結晶　") : "") + _L`本週從 ${d.week} 開始，每週一 00:00（台灣時間）重置　${BOARD.kind === "sys" || BOARD.kind === "sysl" ? _L("系統模式沒有每局結晶上限") : BOARD.kind === "endless" && sysOn() ? _L("每局最多算 10 億結晶（系統模式不限）") : _L("每局最多算 10 億結晶")}　` + (my ? _L`你目前第 ${my} 名` : _L("你這週還沒上榜"));
  box.innerHTML = "";
  if (!rows.length) box.textContent = BOARD.kind === "sys" || BOARD.kind === "sysl" ? _L("這週還沒有人上榜：在系統模式打倒幽幽之王後撤離就能上榜！") : _L("這週還沒有人上榜：帶著結晶活著撤離就能上榜！");
  if (BOARD.kind === "sys" || BOARD.kind === "sysl") {
    rows.forEach((r, i) => { const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : ""); el.innerHTML = `<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${BOARD.kind === "sysl" ? `${r.got} 💎` : _L`${r.loops} 輪`}</small><i>${BOARD.kind === "sysl" ? _L`${r.loops} 輪` : `${r.got} 💎`}</i>`; el.querySelector("span").textContent = String(r.name); box.appendChild(el); });
    const inp0 = /** @type {HTMLInputElement} */ ($("boardName")); if (inp0 && d.myName !== undefined && document.activeElement !== inp0) inp0.value = d.myName;
    return;
  }
  rows.forEach((r, i) => {
    const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : "");
    el.innerHTML = _L`<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${esc(DATA.difficulty[r.diff]?.name ?? "")}　${BOARD.kind === "endless" ? _L`第 ${r.depth} 層` : _L`${Math.min(3, r.depth)} 層`}</small><i>${r.got} 💎</i>`;
    el.querySelector("span").textContent = String(r.name).replace(/^無名冒險者#/, _L("無名冒險者#"));   // 暱稱是玩家打的，一律當純文字
    box.appendChild(el);
  });
  const inp = /** @type {HTMLInputElement} */ ($("boardName")); if (inp && d.myName !== undefined && document.activeElement !== inp) inp.value = d.myName;
}
// 12-02 收藏圖鑑（展示櫃）：拿過的武器／神器／遺物、遇過的怪物和首領，有圖、名字和說明；神器可以在這裡用結晶買下、選擇開場要不要帶
const CX = { tab: "a", sel: null, shop: false };   // 12-04 主人：shop＝從大廳「✦ 神器商店」進來（只顯示神器、卡片上標價錢）
const CX_TABS = [["a", _L("神器")], ["w", _L("武器")], ["r", _L("遺物")], ["e", _L("怪物")], ["b", _L("首領")]];
function cxIds(k) { return k === "a" ? Object.keys(DATA.artifacts) : k === "w" ? Object.keys(DATA.weapons).filter((id) => !DATA.weapons[id].artifact && !DATA.weapons[id].mod) : k === "r" ? Object.keys(DATA.relics) : k === "e" ? Object.keys(DATA.enemies) : Object.keys(DATA.bosses); }
function cxSprite(k, id) { return k === "w" || k === "a" ? spr("weapons/" + id) : k === "r" ? spr("relics/" + id) : k === "e" ? spr("enemies/" + id) : spr(`bosses/boss${id}_idle`); }
function cxIcon(k, id, size) {   // 第一格畫成固定大小的小圖；沒有圖就用圖示字元
  const s = cxSprite(k, id), c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  if (s) { const sc = Math.min(size / s.w, size / s.h); g.drawImage(s.img, 0, 0, s.w, s.h, (size - s.w * sc) / 2, (size - s.h * sc) / 2, s.w * sc, s.h * sc); return c; }
  const d = k === "w" || k === "a" ? DATA.weapons[id] : k === "r" ? DATA.relics[id] : k === "e" ? DATA.enemies[id] : DATA.bosses[id];
  g.font = `${Math.round(size * 0.6)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  if (k === "r") { g.fillStyle = "#ffe08a"; g.fillText(d.icon, size / 2, size / 2); }
  else { g.fillStyle = d.color || "#aaa"; g.beginPath(); g.arc(size / 2, size / 2, size * 0.32, 0, Math.PI * 2); g.fill(); }
  return c;
}
function cxDesc(k, id) {
  if (k === "a") { const w = DATA.weapons[id]; return [w.desc, w.note]; }
  if (k === "w") { const w = DATA.weapons[id], tag = w.laser ? _L("瞬發激光，穿透整條直線") : w.shuriken ? _L("穿牆飛行，持續電擊附近的敵人") : w.orbit ? _L("光球環繞身邊，可以擋子彈") : w.melee ? _L("近戰揮砍，可以斬斷子彈") : w.chain ? _L`電流連鎖 ${w.chain} 個敵人` : w.spinup ? _L("越射越快") : w.ignite ? _L("點燃敵人") : w.chill ? _L("命中讓敵人變慢") : w.bounceW ? _L`子彈反彈 ${w.bounceW} 次` : w.pierce ? _L`子彈穿透 ${w.pierce} 個敵人` : w.blast ? _L("命中會爆炸") : w.six ? _L("每第 6 發是爆炸的大子彈") : "";
    return [_L`傷害 ${w.dmg}${w.count > 1 ? `×${w.count}` : ""}・射速 ${w.rate}` + (tag ? "・" + tag : "")]; }
  if (k === "r") return [DATA.relics[id].desc, ...synText(id, null)];   // 12-17 加上組合技
  if (k === "e") { const d = DATA.enemies[id], t = [d.splitInto ? _L("死掉會分裂") : "", d.support ? _L("會支援身邊的怪物，先打它") : "", d.ghost ? _L("可以穿牆") : "", d.fireproof ? _L("不怕岩漿") : ""].filter(Boolean).join("・");
    return [_L`血量 ${d.hp}・移動速度 ${d.speed}` + (t ? "・" + t : "")]; }
  const b = DATA.bosses[id]; return [id === "4" ? _L("藏在幽幽之境的王，會偷走你的武器") : _L`第 ${id} 層的守護者`, _L`血量 ${b.hp}`];
}
function cxName(k, id) { return k === "w" || k === "a" ? DATA.weapons[id].name : k === "r" ? DATA.relics[id].name : k === "e" ? DATA.enemies[id].name : DATA.bosses[id].name; }
function cxOwnedArt(id) { return !!meta.arts?.[id]; }
function renderCodex() {
  const tabs = $("cxTabs"), box = $("cxList"), rd = $("cxRead"); if (!box) return;
  let total = 0, got = 0; tabs.innerHTML = ""; if (CX.shop) CX.tab = "a"; tabs.style.display = CX.shop ? "none" : "";
  { const h = $("codex")?.querySelector("h2"); if (h) h.textContent = CX.shop ? _L("✦ 神器商店") : _L("📚 收藏圖鑑"); }
  for (const [k, label] of CX_TABS) {
    const ids = cxIds(k), have = codexHave(k), n = ids.filter((id) => have.has(id) || (k === "a" && cxOwnedArt(id))).length; total += ids.length; got += n;
    const b = document.createElement("button"); b.className = "meta btab" + (CX.tab === k ? " on" : ""); b.textContent = `${label} ${n}/${ids.length}`;
    b.onclick = () => { CX.tab = k; CX.sel = null; renderCodex(); }; tabs.appendChild(b);
  }
  $("cxInfo").textContent = CX.shop ? _L`💎 你的結晶：${meta.crystals}　買下的神器之後每局開場都可以選一把帶著` : _L`已收藏 ${got} / ${total}　拿過的武器、遺物和遇過的怪物都會留在這裡`;
  const k = CX.tab, have = codexHave(k); box.innerHTML = "";
  for (const id of cxIds(k)) {
    const ok = have.has(id) || (k === "a" && cxOwnedArt(id)), show = ok || k === "a", c = document.createElement("button");
    c.className = "cxcard" + (ok || CX.shop ? "" : " no") + (k === "a" ? " art" : "") + (CX.sel === id ? " on" : "");
    c.appendChild(cxIcon(k, id, 40)); const nm = document.createElement("b"); nm.textContent = show ? cxName(k, id) : _L("？？？"); c.appendChild(nm);
    if (CX.shop) { const pr = document.createElement("small"); pr.className = "cxprice"; pr.textContent = cxOwnedArt(id) ? (meta.carry === id ? _L("✦ 開場帶著") : _L("✔ 已擁有")) : "💎 " + DATA.artifacts[id].price; c.appendChild(pr); }
    if (show) c.onclick = () => { CX.sel = CX.sel === id ? null : id; renderCodex(); };
    box.appendChild(c);
  }
  if (!CX.sel) { rd.style.display = "none"; return; }
  const id = CX.sel, desc = cxDesc(k, id); rd.style.display = ""; rd.innerHTML = "";
  rd.appendChild(cxIcon(k, id, 72));
  const txt = document.createElement("div"); txt.style.flex = "1";
  txt.innerHTML = `<b style="color:${k === "a" ? "#ff5a5a" : "#f0ead0"}">${esc(cxName(k, id))}</b><p>${esc(desc[0])}</p>` + (k === "a" ? `<span class="cxnote">${esc(desc[1])}</span>` : desc[1] ? `<p>${esc(desc[1])}</p>` : "");
  if (k === "a") {
    const row = document.createElement("div"), price = DATA.artifacts[id].price; row.className = "row";
    const btn = document.createElement("button"); btn.className = "meta";
    if (!cxOwnedArt(id)) {
      btn.textContent = _L`💎 ${price} 買下（之後每局開場都能帶）`;
      btn.onclick = () => { if (meta.crystals < price) { $("cxInfo").textContent = _L`結晶不足：還差 ${price - meta.crystals} 顆`; return; } if (!buyOk("art:" + id, btn, `💎${price}`)) return;
        if (ACC.on) { if (!ACC.ok) { $("cxInfo").textContent = _L("⚠ 連不到進度伺服器，現在不能購買。"); return; } api("buy", { kind: "art", id }).then(() => { SFX.pick(); renderCodex(); }).catch((e) => { $("cxInfo").textContent = "⚠ " + e.message; }); return; }
        meta.crystals -= price; meta.arts = { ...(meta.arts || {}), [id]: true }; meta.carry = id; saveNow(); SFX.pick(); renderCodex(); };
    } else {
      const on = meta.carry === id; btn.textContent = on ? _L("✔ 開場會帶著它（點一下改成不帶）") : _L("開場不帶（點一下改成帶著它）");
      btn.onclick = () => { const v = on ? "" : id; if (ACC.on) { api("set", { carry: v }).then(renderCodex).catch((e) => { $("cxInfo").textContent = "⚠ " + e.message; }); return; } meta.carry = v; saveNow(); renderCodex(); };
    }
    row.appendChild(btn); txt.appendChild(row);
    if (!cxOwnedArt(id)) { const s = document.createElement("small"); s.textContent = _L("也可能在冒險途中清完房間時極低機率撿到（只能用在那一局）。"); s.style.color = "#9aa0bc"; txt.appendChild(s); }
  }
  rd.appendChild(txt);
}
onClick("bCodex", () => { CX.shop = false; openPanel("codex"); });
// 離線啟動器未包含社區頁。關閉 API 時也不排程下載動態。
if ($("bComm") && COMM_ON && new URLSearchParams(location.search).get("localplay") !== "1") { $("bComm").style.display = "";
  // 12-04 大廳社區動態：本週最多讚那一篇的小圖＋讚數（抓一次就好，失敗就不顯示）
  const commLater = (/** @type {() => void} */ f) => { if (document.readyState === "complete") setTimeout(f, 4000); else addEventListener("load", () => setTimeout(f, 4000), { once: true }); };   // 12-05 等遊戲都載完再抓（貼文圖不要跟開場搶網路）
  if (ACC.on) commLater(() => { fetch("/api/abyss/comm/feed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sort: "top", limit: 1 }) }).then((r) => r.json()).then((j) => {
    const p = j && j.posts && j.posts[0]; if (!p || !p.likes) return; const im = /** @type {HTMLImageElement} */ ($("commTop")); im.src = p.img; im.hidden = false; $("commTopTxt").textContent = "♥" + p.likes; }).catch(() => { }); }); }
onClick("bComm", () => { location.href = "community/"; }); onClick("bArtShop", () => { CX.shop = true; CX.tab = "a"; openPanel("codex"); });   // 12-04 神器商店
onClick("bCxBack", panelBack);
// 12-04 主人：永久升級在大廳最下面太不明顯 → 上面的按鈕列加「💎 永久升級」，按了捲到升級區、打開、閃三下
onClick("bUpg", () => { const sb = /** @type {HTMLDetailsElement} */ ($("shopBox")); if (!sb) return; sb.open = true; sb.scrollIntoView({ behavior: "smooth", block: "start" }); sb.classList.remove("flash"); void sb.offsetWidth; sb.classList.add("flash"); });   // 12-04 修：這行之前被誤併進上一行的註解，收藏圖鑑／神器商店按「返回」沒反應
onClick("bBoard", () => openPanel("board")); onClick("bBoardBack", panelBack);
onClick("bBoardN", () => { BOARD.kind = "normal"; renderBoard(); }); onClick("bBoardE", () => { BOARD.kind = "endless"; renderBoard(); }); onClick("bBoardD", () => { BOARD.kind = "daily"; renderBoard(); }); onClick("bBoardS", () => { BOARD.kind = "sys"; renderBoard(); }); onClick("bBoardL", () => { BOARD.kind = "sysl"; renderBoard(); }); onClick("bBoardR", () => { BOARD.kind = "rift"; renderBoard(); });
onClick("bBoardName", async () => {
  const inp = /** @type {HTMLInputElement} */ ($("boardName")), msg = $("boardMsg"); if (!inp) return;
  try { const j = await api("name", { name: inp.value.trim() }); msg.textContent = j.name ? _L`✔ 名稱改成「${j.name}」` : _L("✔ 已改回匿名"); BOARD.data = null; renderBoard(); }
  catch (e) { msg.textContent = "⚠ " + e.message; }
});
// toasts (story fragment / achievement): bottom of the screen, never over the boss bar or the buttons
let toastUntil = 0;
function toastTick(dt) {
  G.achT -= dt; if (G.achT <= 0) { G.achT = 2; if (G.R && G.state === "play") achCheck(); }
  const el = $("toast"); if (!el) return; const now = performance.now();
  // 換局、存檔返回或結算後，清除上一局尚未播完的圖鑑提示。
  const active = G.R && (G.state === "play" || G.state === "pause");
  if (G.codexNotice && (!active || G.codexNotice.owner !== G.R.cx)) {
    G.codexNotice = null;
    if (el.hasAttribute("data-codex")) toastUntil = 0;
  }
  if (now < toastUntil) return;
  if (el.hasAttribute("data-codex")) el.removeAttribute("data-codex");
  // 教學中先保留成就，關閉後再出現。
  if ($("btnTut") || G.mapBig) { el.style.display = "none"; return; }
  if (G.loreToast && now < G.loreToast.until) { el.classList.remove("mini"); el.innerHTML = `<b>${esc(G.loreToast.t)}</b><span>${esc(G.loreToast.sub)}</span>`; el.style.display = "block"; toastUntil = G.loreToast.until; G.loreToast = null; return; }
  const a = achQueue.shift();
  // 12-04 朋友回報：成就提示佔畫面太久、看不到怪 → 打怪中：小一號、半透明、2 秒；一次解好幾個就合成一則（大廳裡照舊）
  if (a) { const fight = G.state === "play", more = fight ? achQueue.splice(0).length : 0; el.classList.toggle("mini", fight);
    el.innerHTML = fight ? _L`<b>🏆 ${esc(a.name)}${more ? _L`　＋${more} 個成就` : ""}　+${1 + more} 🔴</b>` : _L`<b>🏆 成就達成：${esc(a.name)}</b><span>${esc(a.desc)}　+1 🔴 紅寶石</span>`;
    el.style.display = "block"; toastUntil = now + (fight ? 2000 : 3800); SFX.pick(); return; }
  // 先讓出劇情、成就與教學的空間。保留每個新名稱，一次至多兩個。
  if (G.state === "play" && G.codexNotice?.names.length) {
    const names = G.codexNotice.names.splice(0, 2).join(" · ");
    const label = document.createElement("b");
    label.textContent = _L`📚 圖鑑新增：${names}`;
    el.replaceChildren(label); el.dataset.codex = "1"; el.classList.add("mini");
    el.style.display = "block"; toastUntil = now + 2100; return;
  }
  el.style.display = "none";
}// 12-09 系統模式：存檔那一局如果是系統模式，蓋掉＝放棄（扣押的結晶拿不回來），要講清楚
const confirmNew = () => { const s = loadRunSave(); if (!s) return true; if (!confirm(s.R.sys ? _L`「繼續上一局」是系統模式的局。開新的一局＝放棄它：那一局的結晶${s.R.hold ? _L`和扣押的 ${Math.floor(s.R.hold)} 結晶` : ""}全部歸零，確定嗎？` : _L("開新的一局會蓋掉「繼續上一局」的存檔，確定嗎？"))) return false; sysAbandon(s); return true; };
$("bStart").onclick = () => { if (confirmNew()) sysGate(() => startRun(false)); };
// 12-05 主人：第一次來的玩家跳過大廳。數據：載完的人有 28% 在大廳待十幾秒就走了（按鈕太多、不知道按哪個）。
//   全新裝置（沒有帳號、沒玩過、沒有接續的局、不是邀請連結）→ 只顯示一顆大大的「開始冒險」，點了直接開第一局；
//   旁邊小字「先看主選單」可以回大廳。第一局打完回到大廳就跟平常一樣。只出現一次。
const AUTO_START = true;
function quickStartMaybe() {
  const qs = new URLSearchParams(location.search), local = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (local && qs.get("quick") !== "1" && qs.get("localplay") !== "1") return;   // 本機測試頁不擋
  let fresh = false; try { fresh = !prefGet("abyss_acct") && !prefGet("abyss_quick") && !(meta.runs > 0) && !loadRunSave(); } catch { }
  if (qs.get("quick") === "1") fresh = true;
  if (!fresh || qs.has("join") || qs.has("nettest") || /rogue_mod/.test(location.pathname) || G.state !== "lobby") return;
  // 12-13 主人選「載完直接進房」：載完沒開局的人還是掉 31 個百分點，業配影片裡創作者也卡在開場 → 全新裝置不再顯示「開始冒險」那一頁，載完直接開第一局
  //   （下面舊的那一頁程式留著，AUTO_START 改 false 就回到舊做法）
  if (AUTO_START) {
    prefSet("abyss_quick", "1");
    anaClick("quick_auto");
    (async () => {
      if (ACC.on && !ACC.ok && !ACC.err) for (let i = 0; i < 40 && !ACC.ok && !ACC.err; i++) await new Promise((r) => setTimeout(r, 100));   // 等帳號建好（不然第一局的結晶存不進伺服器），最多 4 秒
      if (G.state !== "lobby") return;
      startRun(false);
      if (isTouch && innerHeight > innerWidth) setTimeout(() => { if (G.state === "play") banner(_L("📱 把手機橫過來玩，畫面會大很多")); }, 1500);
    })();
    return;
  }
  const ov = document.createElement("div"); ov.id = "quickStart";
  ov.innerHTML = _L`<b>深淵房間</b><small>清房間、撿遺物、打王，然後決定：帶著結晶撤離，還是賭一把往下？</small><button id="qsGo">▶ 開始冒險</button>${isTouch && innerHeight > innerWidth ? _L`<em>📱 把手機橫過來玩，畫面會大很多</em>` : ""}<a id="qsLobby" href="#">先看主選單</a>`;
  document.body.appendChild(ov);
  const done = (/** @type {string} */ w) => { prefSet("abyss_quick", "1"); ov.classList.add("out"); setTimeout(() => ov.remove(), 260); anaClick(w); };
  $("qsLobby").onclick = (e) => { e.preventDefault(); done("quick_lobby"); };
  $("qsGo").onclick = async () => {
    const b = /** @type {HTMLButtonElement} */ ($("qsGo")); if (b.disabled) return; b.disabled = true;
    if (ACC.on && !ACC.ok && !ACC.err) { b.textContent = _L("準備中…"); for (let i = 0; i < 40 && !ACC.ok && !ACC.err; i++) await new Promise((r) => setTimeout(r, 100)); }   // 等帳號建好（不然第一局的結晶存不進伺服器），最多 4 秒
    done("quick_start"); if (G.state === "lobby") startRun(false);
  };
}
if ($("bDaily")) $("bDaily").onclick = () => { if (NET.role) { $("diffInfo").textContent = _L("⚠ 每日挑戰只能一個人玩（離開連線房間再按）。"); return; } if (confirmNew()) startRun(false, true); };   // 12-03 每日挑戰
if ($("bContinue")) $("bContinue").onclick = () => { if (!resumeRun()) { renderLobby(); } };
if ($("bSaveQuit")) $("bSaveQuit").onclick = () => { const sysWas = !!G.R?.sys, ok = saveRun();
  // 有安全存檔點時，寫入失敗就留在暫停畫面。戰鬥中只有同一局的舊存檔可退回。
  if (!ok) {
    const previous = loadRunSave();
    if (runSafe() || !previous || previous.R.seed !== G.R?.seed || previous.R.sid !== G.R?.sid) {
      let note = $("saveQuitError");
      if (!note) { note = document.createElement("small"); note.id = "saveQuitError"; note.setAttribute("role", "alert"); $("bSaveQuit").after(note); }
      note.textContent = runSafe() ? _L("存檔失敗，這一局仍在。請允許瀏覽器儲存資料或騰出空間再試。") : _L("目前沒有可恢復的存檔。請先清完房間再存檔。");
      note.scrollIntoView({ block: "nearest" });
      return;
    }
  }
  G.R = null; G.PL = []; G.ME = null; G.P = null; renderLobby(); setState("lobby"); $("lobbyStats").textContent = (ok ? _L("💾 已存檔，") : sysWas ? _L("💾 戰鬥中離開：系統模式回來會扣 1 條命，") : _L("💾 戰鬥中，保留上一個清完房間的存檔，")) + _L("按「繼續上一局」就能回來。　") + $("lobbyStats").textContent; };
$("bEndless").onclick = () => { if (confirmNew()) sysGate(() => startRun(true)); };
// 12-01 主人：結算畫面「再來一局」＝同一個模式（一般／無盡）直接再開；多人連線時跟「返回主選單」一樣回到房間
// 12-02 貪心賭注：結算後一鍵產生戰績卡（手機用系統分享，電腦直接下載）
function shareCard() {
  // 12-03 主人：改直式 1080×1350（手機 Threads／IG 版面不會被裁），一鍵：手機叫出系統分享（可存相簿），電腦直接下載
  const R = G.R; if (!R) return;
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#12161f"); g.addColorStop(1, "#1d2a22"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "#2a3a2e"; x.fillRect(0, 0, W, 14); x.fillRect(0, H - 14, W, 14); x.fillRect(0, 0, 14, H); x.fillRect(W - 14, 0, 14, H);
  x.textAlign = "center"; x.fillStyle = "#f0ead0"; x.font = "72px Cubic11, sans-serif"; x.fillText(_L("深淵房間"), W / 2, 150);
  x.fillStyle = "#9aa6b8"; x.font = "36px Cubic11, sans-serif"; x.fillText("Abyss Rooms", W / 2, 205);
  G.folio?.card(x);
  const ok = R.win || R.extracted;
  x.fillStyle = ok ? "#ffd25a" : "#ff8a8a"; x.font = "64px Cubic11, sans-serif"; x.fillText(R.win ? _L("🏆 通關！") : R.extracted ? _L("⇧ 撤離成功") : _L("☠ 倒下了"), W / 2, 360);
  x.fillStyle = "#7ae8ff"; x.font = "120px Cubic11, sans-serif"; x.fillText(`💎 ${R.got ?? 0}`, W / 2, 520);
  x.fillStyle = "#cfe3b0"; x.font = "34px Cubic11, sans-serif"; x.fillText(ok ? _L("帶回的結晶") : R.sys ? _L("系統模式倒下：全部歸零") : _L("帶回的結晶（倒下只留 30%）"), W / 2, 575);
  x.fillStyle = "#e8eaf4"; x.font = "40px Cubic11, sans-serif";
  x.fillText(`${DF().name}${R.endless ? _L("・無盡模式") : ""}${R.mana ? _L("・藍量模式") : ""}`, W / 2, 680);
  x.fillText(_L`到達第 ${R.depth ?? 1} 層　擊殺 ${R.kills ?? 0}　時間 ${Math.floor((R.t || 0) / 60)}:${String(Math.floor((R.t || 0) % 60)).padStart(2, "0")}`, W / 2, 740);
  { const cnt = new Map(); for (const k of (G.ME ?? G.P)?.relics ?? []) if (DATA.relics[k]) cnt.set(k, (cnt.get(k) ?? 0) + 1);
    const names = [...cnt].slice(0, 8).map(([k, n]) => DATA.relics[k].name + (n > 1 ? "×" + n : ""));
    if (names.length) { x.fillStyle = "#b8c0d8"; x.font = "30px Cubic11, sans-serif"; x.fillText(_L("遺物"), W / 2, 830); for (let i = 0; i < names.length; i += 3) x.fillText(names.slice(i, i + 3).join(_L("　")), W / 2, 880 + (i / 3) * 46); } }
  x.fillStyle = "#e8eaf4"; x.font = "46px Cubic11, sans-serif"; x.fillText(_L("打完 Boss，帶走還是賭下去？"), W / 2, 1110);
  x.fillStyle = "#9aa6b8"; x.font = "30px Cubic11, sans-serif"; x.fillText(_L("手機打開網頁就能玩・最多 4 人連線"), W / 2, 1170);
  x.fillStyle = "#7ae8ff"; x.font = "44px Cubic11, sans-serif"; x.fillText("abyss.wujiegames.com", W / 2, 1255);  c.toBlob(async (blob) => {
    if (!blob) return; const file = new File([blob], "abyss-rooms.png", { type: "image/png" });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: _L("深淵房間 Abyss Rooms：https://abyss.wujiegames.com") }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "abyss-rooms.png"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }, "image/png");
}
if ($("bShare")) $("bShare").onclick = () => { shareCard(); };
if ($("bRetry")) $("bRetry").onclick = () => { const endless = !!G.R?.endless; if (NET.role && NET.alive) { $("bAgain").click(); return; } if (diffAsk()) { renderLobby(); mpReset(); setState("lobby"); setTimeout(() => hubOpen("diff2"), 250); return; }   /* 12-06 第二局先讓玩家自己選難度 */ renderLobby(); mpReset(); sysGate(() => startRun(endless)); };
for (const [id, w] of [["oFb", "feedback"], ["oSup", "support"]]) $(id)?.addEventListener("click", () => anaClick(w));
$("bAgain").onclick = () => { renderLobby(); if (NET.role && NET.alive) { setState("mp"); mpRender(); mpMsg(NET.role === "host" ? _L("同一個房間，按開始再來一局（房間代碼不變）。") : _L("等房主開下一局…")); } else { mpReset(); setState("lobby"); } };
function onClick(id, f) { if ($(id)) $(id).onclick = f; }
onClick("bMpInvite", () => { shareInvite(); });   // 12-04 邀請連結
onClick("bMp", () => { setState("mp"); mpRender(); mpMsg(_L("建立房間把代碼給朋友，或輸入朋友的代碼加入。電腦和手機都可以一起玩。")); });
onClick("bMpHost", () => mpHost());
onClick("bMpJoin", () => mpJoin());
if ($("mpCode")) { $("mpCode").addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") mpJoin(); }); $("mpCode").addEventListener("input", () => { const input = /** @type {HTMLInputElement} */ ($("mpCode")); input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); }); }
onClick("bMpStart", () => mpStartRun(false));
onClick("bMpEndless", () => mpStartRun(true));
onClick("bMpLeave", () => { if (NET.role) { mpReset(); mpRender(); mpMsg(_L("已離開房間。")); } else { renderLobby(); setState("lobby"); } });
onClick("bWaitLeave", () => { if (NET.role === "guest") { mpReset(); G.R = null; renderLobby(); setState("lobby"); } });
$("bResume").onclick = () => setState("play");
if ($("bBtnTut")) $("bBtnTut").onclick = () => { setState("play"); setTimeout(showBtnTut, 60); };
if ($("bKeyTut")) $("bKeyTut").onclick = () => { setState("play"); setTimeout(showKeyTut, 60); };   // 12-11 電腦版   // 12-04 暫停畫面：再看一次按鍵說明
$("bQuit").onclick = () => { { const q = $("bQuit"); if (NET.role !== "guest" && !(q.dataset.arm && Date.now() - +q.dataset.arm < 4000)) { const old = q.innerHTML; if (!q.dataset.old) q.dataset.old = old; q.dataset.arm = String(Date.now()); q.textContent = _L("⚠ 再按一次才會放棄（結晶只留 30%）"); q.classList.add("armed"); setTimeout(() => { if (q.classList.contains("armed")) { q.innerHTML = q.dataset.old; q.classList.remove("armed"); q.dataset.arm = ""; } }, 4000); return; } if (q.classList.contains("armed")) { q.innerHTML = q.dataset.old; q.dataset.arm = ""; q.classList.remove("armed"); } }   /* 12-13 修：以前一按就丟 70% 結晶，比照購買按兩下才生效 */ if (NET.role === "guest") { mpReset(); G.R = null; G.PL = []; G.ME = null; renderLobby(); setState("lobby"); return; } endRun(false, false); };
$("bEndOff").onclick = () => { if (G.R?.endless && !G.R.sys) endRun(false, true); };   // 11-29 owner: leave endless mode any time, crystals kept
// 11-30 操作設定：點一下就換下一個選項，存在這台裝置
const CTL_OPTS = [

  { lab: _L("左手模式"), key: "left", opts: [[false, _L("關")], [true, _L("開")]] },
  { lab: _L("受傷震動"), key: "vib", opts: [[true, _L("開")], [false, _L("關")]] },
    { lab: _L("打擊感"), key: "feel", opts: [[true, _L("開")], [false, _L("關")]] },   /* 12-03 主人：要能整個關掉（關＝回到原本的手感）*/
    { lab: _L("泛光"), key: "bloom", opts: [["auto", _L("自動")], [false, _L("關")], [true, _L("開")]] },
  { lab: _L("粒子特效"), key: "particles", opts: [["auto", _L("自動")], ["low", _L("低")], ["mid", _L("中")], ["high", _L("高")]] },
  { lab: _L("動態光影"), key: "gfx", opts: [[true, _L("開")], [false, _L("關")]] },   /* 12-05 畫面升級 A：動態光影、影子、灰塵 */
    { lab: _L("畫面震動"), key: "shake", opts: [["mid", _L("中")], ["strong", _L("強")], ["off", _L("關")]] },
  { lab: _L("危險提示加強"), key: "alerts", opts: [[true,_L("開")],[false,_L("關")]] },
  { lab: _L("自身特效亮度"), key: "selfFX", opts: [[100,"100%"],[65,"65%"],[40,"40%"]] },
  { lab: _L("隊友特效亮度"), key: "teamFX", opts: [[100,"100%"],[65,"65%"],[40,"40%"]] },
  { lab: _L("高對比敵彈"), key: "contrast", opts: [[false, _L("關")], [true, _L("開")]] },
  { lab: _L("減少閃光"), key: "dimFlash", opts: [[false, _L("關")], [true, _L("開")]] },
  { lab: _L("畫質"), key: "quality", opts: [["auto", _L("自動")], ["low", _L("效能")], ["balanced", _L("均衡")], ["high", _L("極致")]] },
  { lab: _L("介面大小"), key: "hud", opts: [["m", _L("中")], ["s", _L("小")], ["l", _L("大")]] },   /* 12-11 新手問卷：左上角資訊和小地圖擋畫面，希望能縮放 */
  { lab: _L("狀態列"), key: "hudHide", opts: [[false, _L("顯示")], [true, _L("隱藏（受傷時短暫出現）")]] },   /* 12-13 玩家意見 F107 */
  { lab: _L("每秒傷害（DPS）"), key: "dps", opts: [[true, _L("顯示")], [false, _L("隱藏")]] },   /* 12-16 主人：畫面角落顯示最近 5 秒的每秒傷害 */
  { lab: _L("對話文字"), key: "dlg", opts: [["m", _L("中")], ["l", _L("大")], ["s", _L("小")]] },   /* 12-05 主人：NPC 對話框字的大小 */
  { lab: _L("鏡頭"), key: "cam", opts: [["auto", _L("自動")], ["follow", _L("跟隨角色")], ["room", _L("整間房")]] },   /* 12-05 自動＝手機跟隨、電腦整間房 */
];
/** 12-03／12-06 按鈕大小＋按鈕不透明度兩條滑桿（操作設定和自訂按鍵畫面共用） */
function ctlSliders(row) {
  { const w = document.createElement("label"); w.className = "ctlSize ctlBsz"; const s = document.createElement("input"); s.type = "range"; s.min = "100"; s.max = "200"; s.step = "5"; s.value = String(Math.round(Math.max(1, Math.min(2, Number(CTRL.size) || 1)) * 100)); const t = document.createElement("span");   /* 12-03 主人：按鈕大小 100%～200% 滑桿（暫停和主頁都能調） */
    const show = () => { t.textContent = _L`按鈕大小：${s.value}%`; s.style.setProperty("--p", ((+s.value - 100)) + "%"); }; s.oninput = () => { CTRL.size = +s.value / 100; saveCtrl(); show(); if (!$("layEdit")) dispatchEvent(new Event("resize")); for (const o of document.querySelectorAll(".ctlBsz input")) if (o !== s) /** @type {HTMLInputElement} */ (o).value = s.value; }; show(); w.appendChild(t); w.appendChild(s); row.appendChild(w); }
  if (isTouch) { const w = document.createElement("label"); w.className = "ctlSize ctlAlpha"; const s = document.createElement("input"); s.type = "range"; s.min = "30"; s.max = "100"; s.step = "5"; s.value = String(Math.round(Math.max(0.3, Math.min(1, Number(CTRL.btnA) || 1)) * 100)); const t = document.createElement("span");   /* 12-06 玩家建議：手機按鈕半透明（按下去時會變清楚） */
    const show = () => { t.textContent = _L`按鈕不透明度：${s.value}%（越低越透明）`; s.style.setProperty("--p", Math.round((+s.value - 30) / 70 * 100) + "%"); }; s.oninput = () => { CTRL.btnA = +s.value / 100; saveCtrl(); show(); for (const o of document.querySelectorAll(".ctlAlpha input")) if (o !== s) /** @type {HTMLInputElement} */ (o).value = s.value; }; show(); w.appendChild(t); w.appendChild(s); row.appendChild(w); }
  { const w = document.createElement("label"); w.className = "ctlSize ctlHudA"; const s = document.createElement("input"); s.type = "range"; s.min = "20"; s.max = "100"; s.step = "5"; s.value = String(Math.round(Math.max(0.2, Math.min(1, Number(CTRL.hudA) || 1)) * 100)); const t = document.createElement("span");   /* 12-13 玩家意見 F107：左上狀態列透明度 */
    const show = () => { t.textContent = _L`狀態列不透明度：${s.value}%（越低越透明）`; s.style.setProperty("--p", Math.round((+s.value - 20) / 80 * 100) + "%"); }; s.oninput = () => { CTRL.hudA = +s.value / 100; saveCtrl(); show(); for (const o of document.querySelectorAll(".ctlHudA input")) if (o !== s) /** @type {HTMLInputElement} */ (o).value = s.value; }; show(); w.appendChild(t); w.appendChild(s); row.appendChild(w); }
}
function renderCtl() {
  for (const row of document.querySelectorAll(".ctlRow")) {
    row.textContent = "";
    const wrap = document.createElement("label"), slider = document.createElement("input"), label = document.createElement("span");
    wrap.className = "ctlSize moonBloom"; slider.type = "range"; slider.min = "0"; slider.max = "100"; slider.step = "1";
    slider.value = String(CTRL.bloomPower); slider.dataset.control = "bloomPower";
    const refresh = () => {
      label.textContent = _L`泛光強度：${slider.value}%`;
      slider.style.setProperty("--p", slider.value + "%");
    };
    slider.oninput = () => {
      CTRL.bloomPower = Number(slider.value); saveCtrl(); refresh();
      for (const other of document.querySelectorAll(".moonBloom input")) {
        if (other === slider) continue;
        /** @type {HTMLInputElement} */ (other).value = slider.value;
        /** @type {HTMLElement} */ (other).style.setProperty("--p", slider.value + "%");
        other.previousElementSibling.textContent = label.textContent;
      }
    };
    refresh(); wrap.append(label, slider); row.appendChild(wrap);
    ctlSliders(row);
    for (const { lab, key, opts } of /** @type {{lab: string, key: string, opts: any[][]}[]} */ (CTL_OPTS)) {
      const i = Math.max(0, opts.findIndex((o) => o[0] === CTRL[key])), b = document.createElement("button");
      b.className = "meta"; b.dataset.control = key; b.textContent = _L`${lab}：${opts[i][1]}`;
      if (key === "bloom") b.dataset.mode = String(CTRL.bloom);
      b.onclick = () => { CTRL[key] = opts[(i + 1) % opts.length][0]; if (key === "left") delete CTRL.lay; saveCtrl(); if (key === "vib" && CTRL.vib) try { navigator.vibrate?.(35); } catch { } if (key === "quality" || key === "left" || key === "hud") dispatchEvent(new Event("resize")); renderCtl(); };
      row.appendChild(b);
    }
    if (isTouch) { const b = document.createElement("button"); b.className = "meta"; b.textContent = _L("🎮 自訂按鍵位置"); b.onclick = () => openLayEdit(); row.appendChild(b); }   /* 12-06 主人：拖曳調整按鍵位置 */
  }
}
// 12-06 主人：手機玩家自由調整按鍵位置（拖曳）＋大小＋透明度。橫拿、直拿各存一套（CTRL.lay.l／.p），按鈕中心點存螢幕比例
function openLayEdit() {
  if ($("layEdit") || !isTouch) return;
  const hud = $("hud-touch"), prevDisp = hud.style.display, k = layKey();
  const ov = document.createElement("div"); ov.id = "layEdit";
  ov.innerHTML = _L`<div class="leBox"><b>🎮 自訂按鍵</b><span class="leTip">用手指把按鈕拖到順手的位置。橫拿、直拿各存一套；搖桿會在射擊鈕的另一邊。</span><div class="leRow"></div><div class="leBtns"><button class="meta" data-a="reset">恢復預設</button><button class="meta" data-a="left">左手預設</button><button class="meta" data-a="done">完成</button></div></div>`;
  document.body.appendChild(ov); document.body.classList.add("layedit"); hud.style.display = "block"; applyLayout();
  ctlSliders(/** @type {HTMLElement} */ (ov.querySelector(".leRow")));
  const btns = () => LAY_IDS.map((id) => $(id)).filter((b) => b && b.offsetWidth);
  const snap = () => { const o = {}; for (const b of btns()) { const r = b.getBoundingClientRect(); o[b.id] = [(r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight]; } return o; };
  /** 只擋事件往下傳（按鈕原本的射擊／翻滾、搖桿都不會觸發）；滑桿和面板照常能按 */
  const block = (e) => { if (!/** @type {any} */ (e.target).closest?.(".leBox")) e.stopPropagation(); };
  for (const ev of ["touchstart", "touchend", "mousedown", "mouseup"]) addEventListener(ev, block, true);
  let drag = null;
  const place = (b, cx, cy) => {
    const w = b.offsetWidth / 2 + 4, h = b.offsetHeight / 2 + 4;
    cx = Math.max(w, Math.min(innerWidth - w, cx)); cy = Math.max(h, Math.min(innerHeight - h, cy));
    CTRL.lay = CTRL.lay || {}; const L = CTRL.lay[k] = CTRL.lay[k] || snap(); L[b.id] = [cx / innerWidth, cy / innerHeight]; applyLayout();
  };
  const down = (e) => {
    const b = /** @type {any} */ (e.target).closest?.("#hud-touch .btn"); if (!b || drag) return;
    e.preventDefault(); e.stopPropagation(); if (!layNowK()) { CTRL.lay = CTRL.lay || {}; CTRL.lay[k] = snap(); applyLayout(); }
    const r = b.getBoundingClientRect(); drag = { b, pid: e.pointerId, ox: e.clientX - (r.left + r.width / 2), oy: e.clientY - (r.top + r.height / 2) };
    b.classList.add("leDrag"); try { b.setPointerCapture(e.pointerId); } catch { }
  };
  const move = (e) => { if (!drag || e.pointerId !== drag.pid) return; e.preventDefault(); place(drag.b, e.clientX - drag.ox, e.clientY - drag.oy); };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.pid) return; const b = drag.b; b.classList.remove("leDrag"); drag = null;
    // 放開時跟別顆疊在一起＝往外推開（最多推 12 次）
    for (let n = 0; n < 12; n++) {
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let hit = false;
      for (const o of btns()) { if (o === b) continue; const q = o.getBoundingClientRect(), ox = q.left + q.width / 2, oy = q.top + q.height / 2, need = (r.width + q.width) / 2 * 0.92, d = Math.hypot(x - ox, y - oy);
        if (d < need) { const a = d > 1 ? Math.atan2(y - oy, x - ox) : Math.random() * Math.PI * 2; place(b, ox + Math.cos(a) * (need + 2), oy + Math.sin(a) * (need + 2)); hit = true; break; } }
      if (!hit) break;
    }
    saveCtrl();
  };
  const layNowK = () => CTRL.lay && CTRL.lay[k] && Object.keys(CTRL.lay[k]).length;
  hud.addEventListener("pointerdown", down, true); addEventListener("pointermove", move, { passive: false }); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  const close = () => {
    hud.removeEventListener("pointerdown", down, true); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
    for (const ev of ["touchstart", "touchend", "mousedown", "mouseup"]) removeEventListener(ev, block, true);
    removeEventListener("resize", checkDirection);
    ov.remove(); document.body.classList.remove("layedit"); hud.style.display = prevDisp;
    saveCtrl(); renderCtl(); dispatchEvent(new Event("resize"));
  };
  const checkDirection = () => {
    if (k === layKey()) return;
    drag?.b.classList.remove("leDrag"); drag = null; close();
  };
  addEventListener("resize", checkDirection);
  ov.querySelector(".leBtns").addEventListener("click", (e) => {
    const a = /** @type {any} */ (e.target).closest?.("button")?.dataset.a; if (!a) return;
    if (a === "done") return close();
    if (CTRL.lay) delete CTRL.lay[k]; CTRL.left = a === "left"; saveCtrl();
  });
}
renderCtl();
// 12-10 聲音設定（音效開關、音樂開關、音量、音樂來源＝遊戲配樂／我的音樂／外部 App）。播放在 02_audio.js，這裡只畫介面。
// 主人 12-10：要在大廳的「操作設定」裡就能改，不用進關卡 → 介面用程式產生，放進每個 .musBox（暫停選單一份、大廳操作設定一份），改一邊另一邊跟著變
const MUS_UI = [];
function musDrawAll() { for (const f of MUS_UI) try { f(); } catch { } }
function musUI(host) {
  const mk = (tag, cls, txt, par) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; (par || host).appendChild(e); return e; };
  host.textContent = "";
  const bSfx = mk("button", "meta"), bMus = mk("button", "meta");
  const vBox = mk("label", "meta musVolBox"); mk("span", "", _L("🎚 音樂音量"), vBox);
  const s = /** @type {HTMLInputElement} */ (mk("input", "musVol", null, vBox)); s.type = "range"; s.min = "0"; s.max = "100"; s.step = "5"; const tx = mk("span", "musVolTxt", "", vBox);
  // 12-10 晚（朋友說找不到自訂音樂；主人「照你說的改」）：「選音樂檔」拿到外面、不管音樂來源是什麼都看得到；選好檔自動切到「我的音樂」（音樂關著就順便打開）
  const bSrc = mk("button", "meta bMusSrc"), pick = mk("label", "meta musPick", _L("選音樂檔")), fi = /** @type {HTMLInputElement} */ (mk("input", "musFile", null, pick)); fi.type = "file"; fi.multiple = true; fi.accept = "audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac";
  const box = mk("div", "musMine"), now = mk("small", "musNow", "", box), row = mk("div", "row", null, box);
  const bNext = mk("button", "meta", _L("下一首"), row), bClear = mk("button", "meta", _L("清空"), row), tip = mk("small", "musTip");
  let warn = false;   // 選到的都不是音樂檔：就算來源不是「我的音樂」也把那一行提示亮出來
  const NAMES = { game: _L("遊戲配樂"), mine: _L("我的音樂"), ext: _L("外部 App") }, ORDER = ["game", "mine", "ext"];
  const draw = () => {
    bSfx.textContent = G.muted ? _L("🔇 音效關") : _L("🔊 音效開"); bMus.textContent = MUS.on ? _L("🎵 音樂開") : _L("🎵 音樂關");
    const v = String(Math.round(MUS.vol * 100)); if (s.value !== v) s.value = v; tx.textContent = v + "%"; s.style.setProperty("--p", v + "%");
    bSrc.textContent = _L("🎵 音樂來源：") + NAMES[MUS.src];
    box.hidden = MUS.src !== "mine" && !warn; row.hidden = MUS.src !== "mine"; tip.hidden = MUS.src === "game";
    tip.textContent = MUS.src === "ext" ? _L("遊戲不播配樂、只留音效。請自己開音樂 App 或另一個分頁播放。") : MUS.src === "mine" ? _L("音樂只在你這台裝置播放，不會上傳。直播或錄影時請自己留意音樂版權。") : "";
    const n = MY.list.length, t = MY.list[MY.i];
    now.textContent = warn ? _L("選到的不是音樂檔") : !n ? _L("還沒選音樂檔（mp3、m4a、ogg、wav…可以一次選很多首）") : MY.dead ? _L("這些檔案這個瀏覽器播不了，換成 mp3 試試") : _L`${MY.i + 1}/${n}　${t ? t.name : ""}` + (MY.saved ? "" : _L("（檔案太大沒辦法記住，下次要重選）"));
  };
  MUS_UI.push(draw);
  bSfx.onclick = () => { G.muted = !G.muted; prefSet("abyss_sfx", G.muted ? "0" : "1"); musDrawAll(); };
  bMus.onclick = () => { musicToggle(); musDrawAll(); };
  s.oninput = () => { setMusicVol(+s.value / 100); musDrawAll(); };
  bSrc.onclick = () => { warn = false; setMusicSrc(ORDER[(ORDER.indexOf(MUS.src) + 1) % ORDER.length]); anaClick("mus_" + MUS.src); musDrawAll(); };
  pick.addEventListener("click", () => myRestore());   // 檔案視窗跳出來之前先把上次存的音樂拿回來，新選的才會接在後面、不會把舊的蓋掉
  fi.onchange = () => {
    const r = myAdd(fi.files); fi.value = ""; warn = !r.add && r.skip > 0;
    if (!warn && MY.list.length) { if (MUS.src !== "mine") setMusicSrc("mine"); if (!MUS.on) musicToggle(); }
    anaClick("mus_pick"); musDrawAll();
    if (warn) setTimeout(() => { warn = false; musDrawAll(); }, 5000);   // 提示亮 5 秒就收起來
  };
  bNext.onclick = () => myNext(1); bClear.onclick = () => myClear();
}
for (const h of document.querySelectorAll(".musBox")) musUI(/** @type {HTMLElement} */ (h));
MY.cb = musDrawAll; musDrawAll();
addEventListener("blur", () => { if (G.state === "play") togglePause(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && !NET.role && G.state === "play") togglePause(); });
// 12-01 手機點卡片修正（朋友回報：選遺物「點得下去但選不了」；遊玩紀錄也有 3 位玩家卡在第一個寶箱的選遺物畫面後離開）
// 原因：選擇畫面在手機上可以捲動，手指按下去稍微一動，瀏覽器就當成捲動、取消這次點擊。
// 做法：卡片自己判斷「按下又放開、移動不到 24 像素」就算選了（卡片上 touch-action:none，不會被當捲動）；
// 之後瀏覽器補發的真正 click 在 0.7 秒內直接擋掉，避免同一張卡選兩次。
{
  // 12-08 修（主人回報：手機在暫停介面點遺物，說明不會跳出來）：上面那個「擋掉補發的 click」只認同一顆按鈕，
  // 但按鈕一點、畫面就變了（說明窗蓋上來／關掉），瀏覽器補發的 click 會落在「現在那個位置的東西」上：
  // 點遺物 → 說明窗打開 → 補發的 click 打在說明窗的暗色背景 → 當成「點外面關閉」馬上關掉；點 ✕ 關掉後則會打到底下的遺物又開起來。
  // 做法：記住剛剛手指點的位置，0.7 秒內同一個位置補發的那一次 click 不管落在誰身上都擋掉（只擋一次）。
  let down = null, ghost = null;
  document.addEventListener("pointerdown", (e) => { const c = /** @type {any} */ (e.target).closest?.(".panel .card, .relicBtn, .riX"); down = c && !c.disabled ? { c, x: e.clientX, y: e.clientY, id: e.pointerId } : null; }, true);
  document.addEventListener("pointerup", (e) => {
    const d = down; down = null; if (!d || e.pointerId !== d.id || e.pointerType === "mouse") return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24 || !d.c.isConnected || d.c.disabled) return;
    d.c.dataset.tapAt = String(performance.now()); ghost = { t: performance.now(), x: e.clientX, y: e.clientY }; d.c.click();
  }, true);
  document.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    if (ghost) { const g = ghost; ghost = null; if (performance.now() - g.t < 700 && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 30) { e.stopPropagation(); e.preventDefault(); return; } }
    const c = /** @type {any} */ (e.target).closest?.(".panel .card, .relicBtn, .riX"); if (!c) return;
    if (performance.now() - Number(c.dataset.tapAt || -1e9) < 700) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}
function artModes() { return [...Object.keys(ART_SETS).filter((k) => ART.ok[k]), "classic"]; }
function artLabel() { const ms = artModes(), cur = ART.ok[ART.mode] ? ART_SETS[ART.mode].label : _L("原版"); const t = ms.length > 1 ? _L`🎨 畫風：${cur}（點一下切換）` : _L("🎨 畫風：原版"); for (const id of ["bArt", "bArt2"]) if ($(id)) $(id).textContent = t; }
function toggleArt() { const ms = artModes(); ART.mode = ms[(ms.indexOf(ART.mode) + 1) % ms.length]; try { localStorage.setItem("abyss_art", ART.mode); } catch { } artLabel(); }
for (const id of ["bArt", "bArt2"]) if ($(id)) $(id).onclick = toggleArt; artLabel();

// ---------------------------------------------------------------- 12-04 好友：加好友、在線狀態、邀請一起玩（找人走伺服器，進房後照舊 P2P）
const FR = { data: null, pend: [], timer: 0 };
function frOn() { return ACC.on && ACC.ok; }
function frMsg(t) { if ($("frMsg")) $("frMsg").textContent = t; }
function frState() { return G.state === "mp" ? "mp" : G.R && !["lobby", "over", "mp", "friends", "board", "codex", "journal", "ach", "skins"].includes(G.state) ? "play" : "lobby"; }
function frRow(name, sub, btns, st) {
  const r = document.createElement("div"); r.className = "frRow";
  const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = name; r.append(nm);
  if (sub) { const s = document.createElement("span"); s.className = "st"; s.textContent = sub; s.style.color = st === "off" ? "#7a8070" : st === "play" ? "#ffb84a" : "#7affc8"; r.append(s); }
  for (const [txt, fn] of btns) { const b = document.createElement("button"); b.className = "meta"; b.textContent = txt; b.onclick = fn; r.append(b); }
  return r;
}
async function frLoad() {
  if (!frOn()) { $("frInfo").textContent = _L("要連上進度伺服器才能用好友（重新整理試試）。"); return; }
  try {
    const j = await api("comm/friends"); FR.data = j;
    $("frInfo").textContent = j.me ? _L`你的玩家名稱：${j.me}（朋友用這個名字加你）` : _L("還沒取玩家名稱：先到「🥇 本週排行」或玩家社區取一個名字，才能加好友");
    const R = $("frReqs"), L = $("frList"), B = $("frBlocked"); R.innerHTML = L.innerHTML = B.innerHTML = "";
    if (j.reqs.length) { const h = document.createElement("div"); h.className = "frHead"; h.textContent = _L`📨 好友邀請（${j.reqs.length}）`; R.append(h);
      for (const n of j.reqs) R.append(frRow(n, "", [[_L("同意"), () => frDo("comm/faccept", n)], [_L("拒絕"), () => frDo("comm/fdel", n)], [_L("封鎖"), () => { if (confirm(_L`封鎖「${n}」？對方就不能再加你或邀請你。`)) frDo("comm/fblock", n); }]])); }
    const h2 = document.createElement("div"); h2.className = "frHead"; h2.textContent = _L`好友（${j.friends.length}）`; L.append(h2);
    if (!j.friends.length) { const e = document.createElement("small"); e.textContent = _L("還沒有好友：在上面輸入朋友的玩家名稱，按「＋ 加好友」。"); L.append(e); }
    const ST = { mp: _L("🟢 在連線房間"), lobby: _L("🟢 在線上"), play: _L("🟠 遊戲中"), off: _L("⚫ 離線") };
    for (const f of j.friends) L.append(frRow(f.name, ST[f.st] || ST.off, [[_L("邀請"), () => frInvite(f.name)], [_L("刪除"), () => { if (confirm(_L`刪除好友「${f.name}」？`)) frDo("comm/fdel", f.name); }]], f.st));
    if (j.sent.length) { const s = document.createElement("small"); s.style.color = "#8a9078"; s.textContent = _L("等對方同意：") + j.sent.join(_L("、")); L.append(s); }
    if (j.blocked.length) { const h3 = document.createElement("div"); h3.className = "frHead"; h3.textContent = _L("已封鎖"); B.append(h3); for (const n of j.blocked) B.append(frRow(n, "", [[_L("解除"), () => frDo("comm/fblock", n, { off: true })]])); }
  } catch (e) { $("frInfo").textContent = "⚠ " + e.message; }
}
async function frDo(op, name, extra) { try { const j = await api(op, { name, ...(extra || {}) }); frMsg(j.friend ? _L`✔ 你和「${name}」成為好友了` : j.sent ? _L`✔ 已送出好友邀請給「${name}」，等對方同意` : _L("✔ 好了")); frLoad(); } catch (e) { frMsg("⚠ " + e.message); } }
async function frInvite(name) {
  // 還沒開房就先開房，拿到房間代碼再送邀請；邀請後停在連線畫面等朋友進來
  if (NET.role === "guest") { frMsg(_L("你現在是房客，要邀請朋友請先離開房間、自己開房")); return; }
  if (NET.role !== "host" || !NET.code) { frMsg(_L("正在幫你開房間…")); await mpHost(); for (let i = 0; i < 40 && !NET.code; i++) await new Promise((r) => setTimeout(r, 250)); }
  if (!NET.code) { frMsg(_L("⚠ 開房間失敗，請再試一次")); return; }
  try { const j = await api("comm/finvite", { name, code: NET.code }); setState("mp"); mpRender(); mpMsg(j.online ? _L`已邀請「${name}」，等他進來（房間代碼 ${NET.code}）` : _L`「${name}」現在沒開遊戲，他 5 分鐘內打開就會看到邀請；也可以按「🔗 傳邀請連結給朋友」`); }
  catch (e) { frMsg("⚠ " + e.message); }
}
function invShow() {
  const pop = $("invPop"); if (!pop || !FR.pend.length || frState() === "play" || NET.role) return;
  const x = FR.pend.shift(); $("invTxt").textContent = _L`🤝 ${x.name} 邀請你一起玩`; pop.hidden = false;
  $("bInvJoin").onclick = () => { pop.hidden = true; FR.pend = []; joinCode(x.code, _L`加入 ${x.name} 的房間…`); };
  $("bInvNo").onclick = () => { pop.hidden = true; setTimeout(invShow, 300); };
}
async function frPing() {
  if (!frOn() || document.hidden) return;
  try {
    const j = await api("comm/fping", { st: frState(), code: NET.role === "host" ? NET.code : "" });
    for (const x of j.invites || []) if (x.name && x.code) FR.pend.push(x);
    if ($("frBadge")) $("frBadge").textContent = j.reqs ? ` ${j.reqs}` : "";
    invShow();
  } catch { }
}
onClick("bFriends", () => { setState("friends"); frMsg(""); frLoad(); });
onClick("bFrBack", () => { renderLobby(); setState("lobby"); });
onClick("bFrAdd", () => { const n = /** @type {HTMLInputElement} */ ($("frName")).value.trim(); if (!n) { frMsg(_L("請輸入朋友的玩家名稱")); return; } frDo("comm/fadd", n); });
setTimeout(() => { frPing(); FR.timer = setInterval(frPing, 30000); }, 4000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) frPing(); });
// ---------------------------------------------------------------- 11-29 co-op: room code + P2P (net.js / PeerJS)
// The host's browser runs the whole game; guests only send input (move / aim / fire / actions) and draw the snapshots the host
// sends 15 times a second. Up to 4 players. Everyone keeps their own permanent upgrades and gets the crystals of the run.
const NET = { kfx: [], role: null, link: null, guests: [], code: "", myName: "", myId: "", closer: null, sendT: 0, inT: 0, eid: 1, fx: [], sfx: [], wait: "", waitFor: "", pick: null, gridSig: "", snapN: 0, alive: false,
  txN: 0, clk: 0, hclk: 0, off: undefined, ex: 0, exd: 0, curHt: undefined, viewHt: undefined, delay: 0.1, eKnown: new Map(), hist: [], qSend: new Map(), inQ: 0,
  iv: 0, ivDown: 0, lastSn: 0, choiceSn: 0, curRm: "", round: 0, earlySnap: null, mapSn: 0,
  fps: 60, rtt: 0, hostFps: 0, pgT: 0, rcv: /** @type {number[][]} */ ([]) };   // 12-05 連線狀態小字（延遲、漏掉的快照、房主／本機 FPS）
// 最近 10 秒漏掉幾份快照（晚到的不算漏）：期待收到的編號範圍 − 實際收到的份數
function netMiss() { const r = NET.rcv; if (r.length < 2) return 0; let lo = Infinity, hi = 0; const got = new Set(); for (const [, sn] of r) { lo = Math.min(lo, sn); hi = Math.max(hi, sn); got.add(sn); } return Math.max(0, hi - lo + 1 - got.size); }   // 12-05 快照頻率、通道不照順序用的快照編號   // 12-04 卡頓優化用（見下面 guestTick）
for (const k of Object.keys(SFX)) { const f = SFX[k]; SFX[k] = (...a) => { if (NET.role === "host" && NET.sfx.length < 24 && !NET.sfx.includes(k)) NET.sfx.push(k); return f(...a); }; }
function netSend(o) { if (NET.round && o.t !== "po" && o.t !== "pg") o.rn = NET.round; NET.link?.send(o); }
function netBroadcast(o) { if (NET.round) o.rn = NET.round; for (const g of NET.guests) g.link.send(o); }
function mpMsg(t) { $("mpInfo").textContent = t; }
// 先撤銷舊連線的回呼再 close。即使 PeerJS 仍在載入，或 close 同步觸發 onClose，也不會清掉下一間房。
let mpGeneration = 0;
function mpReset() {
  const closer = NET.closer;
  mpGeneration++;
  Object.assign(NET, { role: null, link: null, guests: [], code: "", closer: null, pick: null, wait: "", waitFor: "", alive: false,
    roster: [], myId: "", myName: "", round: 0, earlySnap: null, rtt: 0, pgT: 0, fx: [], sfx: [], kfx: [] });
  try { closer?.close(); } catch { }
}
async function mpConnect(open, callbacks) {
  /** @type {any} */ (window).ABYSS_LOADEN?.();
  const generation = mpGeneration, guarded = {};
  for (const [event, callback] of Object.entries(callbacks)) {
    guarded[event] = (...args) => { if (generation === mpGeneration) callback(...args); };
  }
  try {
    const closer = await open(guarded);
    if (generation === mpGeneration) NET.closer = closer;
    else closer.close();
  } catch (e) {
    if (generation === mpGeneration) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); }
  }
}
function mpRender() {
  const host = NET.role === "host", guest = NET.role === "guest";
  $("mpStart").style.display = host ? "flex" : "none"; $("mpJoinBox").style.display = NET.role ? "none" : "flex"; $("bMpHost").style.display = NET.role ? "none" : "block";
  $("mpCodeShow").textContent = host && NET.code ? NET.code : ""; $("mpCodeWrap").style.display = host && NET.code ? "block" : "none";
  const names = host ? [_L`${NET.myName}（你，房主）`, ...NET.guests.map((g) => g.name)] : NET.roster ?? [];
  $("mpRoster").innerHTML = names.length ? _L("隊伍：") + names.map((n, i) => `<b style="color:${PCOL[i % 4]}">${n}</b>`).join(_L("　")) : "";
  $("bMpLeave").textContent = NET.role ? _L("離開房間") : _L("返回大廳"); $("bWaitLeave").style.display = guest ? "block" : "none";
}
function sanitizeUp(up) { const o = {}; for (const u of DATA.meta) o[u.id] = clamp(Math.floor(+up?.[u.id] || 0), 0, u.max); return o; }
// 12-05 主人：聯機時有取名字就顯示名字，沒取名才用 P1～P4（名字是房客自己送來的 → 房主這邊先清掉怪字元、限 12 字、撞名加編號）
function cleanName(s) { return String(s ?? "").replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, "").trim().slice(0, 12); }
function hostRoster() {
  NET.myName = cleanName(ACC.name) || "P1";
  const used = new Set([NET.myName]);
  NET.guests.forEach((g, i) => { let n = g.nm || "P" + (i + 2); if (used.has(n)) n = (n + "·" + (i + 2)).slice(0, 14); used.add(n); g.name = n; });
  const pn = [NET.myName, ...NET.guests.map((g) => g.name)], names = [_L`${NET.myName}（房主）`, ...pn.slice(1)];
  NET.guests.forEach((g, i) => g.link.send({ t: "roster", names, pn, me: i + 1 })); mpRender();
}
async function mpHost() {
  mpReset(); NET.role = "host"; NET.myName = cleanName(ACC.name) || "P1"; mpRender(); mpMsg(_L("正在建立房間…"));
  return mpConnect(cb => AbyssNet.host(cb), {
    onOpen(code) { NET.code = code; NET.alive = true; mpMsg(_L("把房間代碼告訴朋友，他們在「加入房間」輸入就能進來（最多 4 人）。人到齊再按開始。")); mpRender(); },
    onConn() { },
    onData: hostOnData,
    onClose(link) { hostDrop(link); },
    onError(e) { mpMsg("⚠ " + e.message); if (!NET.code) { mpReset(); mpRender(); } },
  });
}
function hostOnData(link, m) {
  if (!m || typeof m !== "object") return;
  let g = NET.guests.find((q) => q.link === link);
  if (m.t === "pg") { link.send({ t: "po", c: m.c }); return; }   // 12-05 連線狀態：量來回延遲
  if (m.t === "po") { if (g && typeof m.c === "number") { const r = performance.now() - m.c; if (r >= 0 && r < 10000) g.rtt = g.rtt ? g.rtt * 0.6 + r * 0.4 : r; } return; }
  if (m.t === "hello") {
    if (g) return;
    if (G.R && !["lobby", "mp", "over"].includes(G.state)) { link.send({ t: "deny", why: _L("房主正在遊戲中，請等這局結束再加入") }); return; }
    if (NET.guests.length >= 3) { link.send({ t: "deny", why: _L("房間已滿（最多 4 人）") }); return; }
    NET.guests.push({ link, nm: cleanName(m.nm), up: sanitizeUp(m.up), ch: DATA.chars[m.ch] ? m.ch : "rookie", skin: SKINS[m.sk] ? m.sk : "explorer", ar: armClean(m.ar), ah: !!m.ah, en: enClean(m.en ?? {}), name: "", eSent: new Set(), txN: 0, pend: { fx: [], sfx: [], kf: [] }, needG: true, z: !!m.z && ZOK, bd: !!m.bd, bClr: true }); hostRoster(); SFX.pick(); return;
  }
  if (m.rn && m.rn !== NET.round) return;
  const p = g?.p; if (!p || !G.R || !G.PL.includes(p)) return;
  // 無序通道上只接受最新的翻滾或取消事件。未帶序號的舊版仍可加入。
  if (m.t === "rollCancel" || (m.t === "act" && m.a === "roll" && m.rs != null)) {
    if (!Number.isSafeInteger(m.rs) || m.rs <= (g.rollSeq ?? 0)) return;
    g.rollSeq = m.rs;
    G.rollIntents?.delete(p);
    if (m.t === "rollCancel") return;
    const room = rmOf(p);
    if (m.rd !== G.R.depth || !room || m.rm !== GEN.key(room.x, room.y)) return;
  }
  if (m.t === "in") {
    if (m.q && m.q <= (p.inQ || 0)) return;  // 晚到的舊輸入不要蓋掉新的
    g.lastInput = performance.now();
    const i = p.inp;
    i.mx = clamp(+m.mx || 0, -1, 1); i.my = clamp(+m.my || 0, -1, 1);
    i.aim = Number.isFinite(m.a) ? m.a : 0; i.hasAim = true; i.fire = !!m.f;
    if (m.q > (p.inQ || 0)) { p.inQ = m.q | 0; p.inQt = G.R.t; }
  }
  else if (m.t === "hit") hostGuestHit(p, m);   // 12-04 房客自己判定中彈
  else if (m.t === "act" && ["roll", "swap", "use", "skill"].includes(m.a)) {
    // 翻滾和方向鍵可能同幀送出，無序通道下動作自帶方向，舊客戶端仍沿用上一筆輸入。
    const directed = m.a === "roll" && Number.isFinite(m.dx) && Number.isFinite(m.dy) && Math.abs(Math.hypot(m.dx, m.dy) - 1) <= 0.0001;
    const act = directed ? () => roll({ mx: m.dx, my: m.dy }) : { roll, swap: swapWeapon, use: interact, skill: useSkill }[m.a];
    inRoom(rmOf(p), () => withP(p, act));
  }
  else if (m.t === "pick" && NET.pick && NET.pick.p === p && NET.pick.ids.includes(m.id)) { NET.pick = null; G.waitTxt = ""; withP(p, () => giveRelic(m.id)); if (G.state === "netwait") setState("play"); }
}
function hostDrop(link) {
  const g = NET.guests.find((q) => q.link === link); if (!g) return;
  NET.guests = NET.guests.filter((q) => q !== g);
  if (g.p && G.R && G.PL.includes(g.p)) {
    G.PL = G.PL.filter((q) => q !== g.p); banner(_L`${g.p.name} 離開了`);
    if (NET.pick?.p === g.p) { NET.pick = null; G.waitTxt = ""; if (G.state === "netwait") setState("play"); }
    for (const b of G.bullets) if (b.pp === g.p) b.pp = G.ME;
    if (G.PL.length && !G.PL.some((q) => !q.down) && ["play", "netwait"].includes(G.state)) { die(); return; }   /* 12-13 修：房主倒下時唯一活著的房客斷線 → 卡死 */
  }
  if (["mp", "lobby", "over"].includes(G.state)) hostRoster(); else mpRender();
}
// 12-04 邀請連結：房主按「傳邀請連結」→ 網址帶 ?join=代碼；朋友點開就自動進房（不用手打代碼）
function inviteUrl(code) { return location.origin + location.pathname + "?join=" + encodeURIComponent(code); }
async function shareInvite() {
  if (!NET.code) return; const url = inviteUrl(NET.code), msg = $("mpInvMsg");
  try { if (navigator.share) { await navigator.share({ title: _L("深淵房間"), text: _L`來跟我一起打深淵房間！點連結直接進我的房間（代碼 ${NET.code}）`, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); if (msg) msg.textContent = _L("✔ 已複製邀請連結，貼給朋友就好"); } catch { prompt(_L("複製這個邀請連結給朋友："), url); }
}
function joinFromUrl() {
  let code = ""; try { code = (new URLSearchParams(location.search).get("join") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); } catch { }
  if (code.length < 4) return;
  try { const u = new URL(location.href); u.searchParams.delete("join"); history.replaceState(null, "", u.toString()); } catch { }
  joinCode(code, _L`朋友邀請你加入房間 ${code}`);
}
function joinCode(code, why) {   // 邀請連結／好友邀請共用：打開連線畫面、填好代碼、直接加入
  if (NET.role) mpReset(); setState("mp"); mpRender(); /** @type {HTMLInputElement} */ ($("mpCode")).value = code; if (why) mpMsg(why); mpJoin();
}
async function mpJoin() {
  const code = /** @type {HTMLInputElement} */ ($("mpCode")).value.trim().toUpperCase(); if (code.length < 4) { mpMsg(_L("請輸入房主給你的房間代碼")); return; }
  mpReset(); NET.role = "guest"; mpRender(); mpMsg(_L("連線中…（第一次可能要 5～10 秒）"));
  return mpConnect(cb => AbyssNet.join(code, cb), {
    onConn(link) { NET.link = link; NET.alive = true; link.send({ t: "hello", up: meta.up, ch: ownedChar(meta.char), sk: ownedSkin(meta.skin), ar: armWear(), ah: meta.armHide ? 1 : 0, en: enClean(meta.ench), v: 1, nm: ACC.name || "", z: ZOK ? 1 : 0, bd: 1 }); mpMsg(_L("已加入房間 ") + code + _L("，等房主按開始…")); },
    onData(link, m) { guestOnData(m); },
    onClose() { guestLost(_L("房主離開了，連線中斷")); },
    onError(e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); },
  });
}
function guestLost(why) {
  if (NET.role !== "guest") return;
  const inRun = G.R && !["lobby", "mp"].includes(G.state);
  mpReset(); G.R = null; G.PL = []; G.ME = null; G.P = null;
  if (inRun || G.state === "over") { $("overTitle").textContent = _L("連線中斷"); $("overBody").textContent = why; setState("over"); } else { renderLobby(); setState("mp"); mpRender(); mpMsg("⚠ " + why); }
}
// ---- host -> guests snapshot
const rd = (v) => Math.round(v * 10) / 10;
// 12-04 主人：房客看不到幽幽之王選項 → 等待文字照實列出房主現在能選的（通關／撤離／繼續往下／挑戰幽幽之王）
function extractWaitTxt() {
  const R = G.R; if (!R) return "";
  const g = R.floor === 3 && R.ghostAt !== R.depth;
  if (riftAvail()) return R.sys ? _L("等待房主決定：撤離、繼續下一輪，還是進入失序世界…") : R.endless ? _L("等待房主決定：撤離、繼續往下，還是進入失序世界…") : _L("等待房主決定：通關，還是進入失序世界…");   // 12-15
  if (g) { const c = DATA.ghost.cost, have = Math.floor(R.crystals); return R.endless ? _L`等待房主決定：撤離、繼續往下，還是挑戰幽幽之王（要 💎${c}，本局有 ${have}）…` : _L`等待房主決定：通關，還是挑戰幽幽之王（要 💎${c}，本局有 ${have}）…`; }
  return _L("等待房主決定：撤離，還是繼續深入…");
}
function makeSnap(sub = false, noB = false) {   // 12-06 noB＝不打包子彈（房客都看得懂 Bd 時，子彈改成每位房客各自送「新的／變向的」）   // 12-05 sub＝做「別間」的快照（給在別的房間的房客；房主那間才算編號、等待字）
  const split = roomsSplit();
  let crates = 0;
  for (const row of G.room.grid) for (const tile of row) if (tile === 2) crates++;
  // 換房時 g.room 另外重設差量表。箱子或迴廊開關改變時只更新格子與地圖。
  NET.lastSig = G.R.depth + ":" + G.R.floor + ":" + crates + (G.room.wrapY ? "w" : "");
  // 12-03 誰在做選擇（房客畫面上方小字提示，不再蓋住畫面）
  const [wt, wf] = NET.pick ? [_L`等待 ${NET.pick.p.name} 選遺物…`, NET.pick.p.id] : G.state === "choice" ? [_L`等待 ${G.ME?.name ?? "P1"} 選遺物…`, G.ME?.id ?? ""] : G.state === "extract" ? [extractWaitTxt(), G.ME?.id ?? ""] : ["", ""];
  if (NET.pick && !sub) G.waitTxt = wt;
  let wt2 = wt, wf2 = wf; if (!wt && G.doorW) { wt2 = _L`${G.doorW.p.name} 要去下一間，靠過去集合… ${Math.ceil(G.doorW.t)}`; wf2 = G.doorW.p.id; }   /* 12-04 出門集合 */
  const s = { t: "s", lk: locked() ? 1 : 0, wt: wt2, wf: wf2, xp: G.state === "extract" && !NET.pick && !G.R.sys && !riftAvail() ? (G.R.floor === 3 && !G.R.endless ? 2 : 1) : undefined, dw: G.doorCall || 0,
    R: { ac:G.R.armorClears, f: G.R.floor, d: G.R.depth, l: G.R.loop, e: G.R.endless ? 1 : 0, m: G.R.mult, c: G.R.crystals, t: rd(G.R.t), k: G.R.kills, df: G.R.diff, cw: G.room.curse ? G.room.wave : 0, so: G.R.stolen?.id ?? 0, mn: G.R.mana ? 1 : 0, bl: G.R.bless?.id ?? 0, bu: G.R.bless?.until ?? 0, tw: G.room.trial ? G.room.tw ?? 0 : 0, sg: G.R.str | 0 },
    rm: GEN.key(G.room.x, G.room.y), rr: G.room.rerollN || undefined, rn: NET.round || undefined,
    P: G.PL.map((p) => ({ id: p.id, n: p.name, c: p.col, kn: p.skin, x: rd(p.x), y: rd(p.y), hp: p.hp, mh: p.maxHp, sh: p.shield, ms: p.maxShield, iv: rd(p.inv), rt: rd(p.rollT), jt: p.jumpT > 0 ? rd(p.jumpT) : 0, hl: p.healUntil > performance.now() ? Math.round(p.healUntil - performance.now()) : 0, gd: p.gold || undefined, md: p.medOn ? 1 : 0, jd: p.jumpDur || 0,
      // 僅施放時補足畫面需要的座標。較早版本的房客仍可使用原欄位。
      jf: p.jumpT > 0 ? [rd(p.jx0), rd(p.jy0), rd(p.jx1), rd(p.jy1)] : undefined,
      bf: p.weapons?.[p.wi] === "broom" && p.swingAt && performance.now() - p.swingAt < 1000 ? broomCast.get(p) : undefined,
      mx: rd(p.mx || 0), my: rd(p.my || 0), a: rd(p.aim), w: p.weapons, wi: p.wi, co: p.coins, rl: p.relics, bt: rd(p.buffT), sl: rd(p.slowT), fr: rd(p.frozenT || 0), bn: rd(p.burnT || 0), gb: p.grabId || 0, fi: p.frostImmune ? 1 : 0, rc: rd(p.rollCdT), rcd: p.rollCd, dn: p.down ? 1 : 0, mp: rd(p.mp ?? 0), mmp: p.maxMp ?? 0, cs: rd(p.curseT || 0), cf: rd(p.confT || 0), rk: split ? GEN.key(rmOf(p).x, rmOf(p).y) : undefined, sn: p.swingN || 0, sx: p.sixN || 0, ch: p.char, sk: rd(p.skillT || 0), sc: rd(p.skillCd || 0), pt: p.pet ? [rd(p.pet.x), rd(p.pet.y), Math.ceil(p.pet.hp), p.pet.maxHp] : 0, ob: p.orbT > 0 ? [rd(p.orbT), p.orbN, p.orbRad, p.orbRr || 10] : 0, sp: rd(p.speed || 0), ar: p.arm && !p.armHide && (p.arm.head || p.arm.chest || p.arm.legs) ? [p.arm.head || "", p.arm.chest || "", p.arm.legs || ""] : 0, ms2: p.mossSh > 0 ? 1 : 0, dg: p.dg > 0 ? Math.round(p.dg) : undefined, q: p.inQ || 0, qa: p.inQ ? Math.round((G.R.t - (p.inQt ?? G.R.t)) * 1000) : 0 })),
    E: G.enemies.map((e) => packE(e)),
    I: G.pickups.map((it) => ({ k: it.kind, x: Math.round(it.x), y: Math.round(it.y), r: it.r, id: it.id, pr: it.price, t: it.t, lv: it.lava, n: it.n, t0: it.t0, sx: it.sx, sy: it.sy, u: it.used ? 1 : undefined, h: it.hold ? Math.round(it.hold * 10) / 10 : undefined })),
    Dr: G.drones.map((d) => [Math.round(d.x), Math.round(d.y), rd(d.life)]), Tm: G.temps, L: G.lines, At: (G.atr || []).map((a) => [Math.round(a.x), Math.round(a.y), a.k, rd(a.life), a.r]),
    bn: G.bannerT > 0 ? [G.bannerTxt, rd(G.bannerT)] : 0, sh: rd(G.shake), fd: rd(G.fade), wx: rd(G.whiteFx ?? 0), Pt: (G.portals || []).map((q) => [Math.round(q.x), Math.round(q.y), rd(q.t)]), Bh: (G.bholes || []).map((q) => [Math.round(q.x), Math.round(q.y), rd(q.t), rd(q.life)]) };   /* 12-05 黑洞同步給房客 */   /* 12-04 傳送門同步給房客 */
  if (G.room.rift) s.A = anomPack(G.room);   // 12-15 失序世界：這間的法則狀態
  if (!noB) Object.assign(s, packB());
  for (const t of G.texts) if (!t._sn) t._sn = ++NET.txN;
  if (!sub) NET.snapN++;
  return s;
}
// 12-04 卡頓優化：資料瘦身
// 怪物：0／空的欄位不送；種類、名字、顏色、菁英這些不會變的，只在這位房客第一次看到這隻怪時送（ES），每 3 秒全部補送一次

function packE(e) {
  const o = { i: e.id, x: rd(e.x), y: rd(e.y), r: e.r, hp: Math.ceil(e.hp), mh: Math.ceil(e.maxHp), st: e.st, gh: e.hitsN || 0, gr: e.rollsN || 0, gp: Math.round(e.grip || 0), sT: rd(e.stT || 0), tt: rd(e.t || 0), fl: e.flash > 0 ? 1 : 0, sp: rd(e.spawn || 0), fz: rd(e.frozenT || 0), sw: rd(e.slowT || 0), bu: e.burn > 0 ? 1 : 0, aa: rd(e.aimA || 0), sd: Math.ceil(e.shield || 0), msd: Math.ceil(e.maxShield || 0), bz: e.bz ? 1 : 0, hs: e.hasteT > 0 ? 1 : 0, cu: e.curse ? 1 : 0 };
  for (const k in o) if (k !== "i" && k !== "x" && k !== "y" && !o[k]) delete o[k];
  // 招式欄位只在鎖定期間附加。傳送房主端截線長度，避免浮點取整使掩體邊緣失準。
  if (e.boss && e.st === "beam") {
    o.bk = e.k ?? 0;
    o.aa = Math.round((e.aimA || 0) * 10000) / 10000;
    if (e.k === 1) o.bl = beamLength(e);
  }
  if(e.hunt)o.hunt=1;
  if (e.bh) o.bh = 1;
  return o;
}
const eStatic = (e) => e.boss
  ? [e.type, 1, e.name, e.d.color, e.elite ?? 0, e.d.touch ?? 0, e.reach ?? 0]
  : [e.type, 0, e.name, 0, e.elite ?? 0];
// 子彈：顏色改成編號（每份快照附一張色表），敵人子彈全送（要閃），自己人的子彈最多送 160 顆（只是畫面，平均抽樣）
const B_MINE_CAP = 160, B_ENEMY_CAP = 400;
function packB() {
  const pal = [], pi = new Map(), out = [];
  const col = (c) => { let i = pi.get(c); if (i === undefined) { i = pal.length; pal.push(c); pi.set(c, i); } return i; };
  const add = (b, own) => { const a = [Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), rd(b.r), own, col(b.color), b.slow ? 1 : 0];
    if (own) a.push(b.dmg === 1 ? 0 : b.dmg, rd(b.freeze || 0), rd(b.burnE || 0), b.curse ? 1 : 0, b.src || 0);   /* 12-04 敵人子彈多帶傷害和效果，房客自己判定中彈用 */
    // 友彈不傳送傷害，使用尾端選填欄傳送玩家代號。舊封包沒有代號時維持原亮度。
    if(!own&&b.pp?.id)a.push(b.pp.id);
    while (a.length > 7 && !a[a.length - 1]) a.pop(); out.push(a); };
  let en = 0, mine = 0; for (const b of G.bullets) if (b.own === "e") en++; else mine++;
  const step = mine > B_MINE_CAP ? mine / B_MINE_CAP : 1; let acc = 0, ei = 0;
  for (const b of G.bullets) {
    if (b.own === "e") { if (ei++ < B_ENEMY_CAP) add(b, 1); }
    else { acc += 1; if (acc >= step) { acc -= step; add(b, 0); } }
  }
  return { B: out, BC: pal };
}
// 12-06 主人（手機當房主還是卡）：子彈改「事件同步」——子彈是直線飛的，房客知道起點和速度就能自己算。
//   每位房客記一張「已經告訴他的子彈」表（g.bK：子彈物件 → [編號, vx, vy, r, 送出時間]），每份快照只送：
//   n＝新出現的、速度或大小變了的（反彈、追蹤、被黑洞吸）、超過 2.5 秒沒更新的（保險重對一次）；x＝消失的編號；c＝換房間全部清掉。
//   跳過的快照不會呼叫這裡，所以下一份送出去的自然包含這段時間的所有變化（通道會補送，不會掉）。
NET.bid = 0;
function bulletEnc(b) {
  const own = b.own === "e" ? 1 : 0, a = [b.nid, Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), rd(b.r), own, b.color, b.slow ? 1 : 0];
  if (own) a.push(b.dmg === 1 ? 0 : b.dmg, rd(b.freeze || 0), rd(b.burnE || 0), b.curse ? 1 : 0, b.src || 0);
  if(!own&&b.pp?.id)a.push(b.pp.id);
  while (a.length > 9 && !a[a.length - 1]) a.pop(); return a;
}
function bulletDelta(g, bullets) {
  const clr = !!g.bClr || !g.bK; if (clr) g.bK = new Map(); g.bClr = false;
  const K = g.bK, now = NET.hclk, n = [], x = [], cur = new Set();
  let mine = 0; for (const b of bullets) if (b.own !== "e") mine++;
  const step = Math.max(1, Math.ceil(mine / B_MINE_CAP)); let ei = 0;
  for (const b of bullets) {
    if (b.own === "e" && ei++ >= B_ENEMY_CAP) continue;
    if (!b.nid) b.nid = ++NET.bid;
    if (b.own !== "e" && b.nid % step) continue;   // 自己人的子彈太多：只送一部分（只是畫面）
    cur.add(b); const k = K.get(b), r = rd(b.r);
    if (!k || Math.abs(k[1] - b.vx) + Math.abs(k[2] - b.vy) > 2 || k[3] !== r || k[5]!==b.own || k[6]!==b.pp?.id || now - k[4] > 2.5) { n.push(bulletEnc(b)); K.set(b, [b.nid, b.vx, b.vy, r, now,b.own,b.pp?.id]); }
  }
  for (const [b, k] of K) if (!cur.has(b)) { x.push(k[0]); K.delete(b); }
  /** @type {any} */ const o = {}; if (n.length) o.n = n; if (x.length) o.x = x; if (clr) o.c = 1; return o;
}
// 房客端：照快照編號判斷新舊（通道不照順序）。tomb＝已經消失的編號（晚到的舊資料不能把它變回來）
function applyBd(s) {
  const sn = s.sn || 0, D = s.Bd || {}, M = NET.bMap || (NET.bMap = new Map()), T = NET.bTomb || (NET.bTomb = new Map()), now = performance.now();
  if (D.c && sn > (NET.bClrSn || 0)) { NET.bClrSn = sn; for (const [id, r] of M) if (r.sn < sn) M.delete(id); }
  if (sn >= (NET.bClrSn || 0)) {
    for (const id of D.x || []) { const r = M.get(id); if (!r || r.sn <= sn) M.delete(id); if (!(T.get(id) >= sn)) T.set(id, sn); }
    for (const a of D.n || []) {
      const [id, x, y, vx, vy, r, e, col, slow, dm, fz, bn, cu, src] = a; const tb = T.get(id); if (tb !== undefined && tb >= sn) continue;
      const old = M.get(id); if (old && old.sn > sn) continue;
      const b = old?.b ?? {}; Object.assign(b, { x, y, vx, vy, r, own: e ? "e" : "p", color: col, slow, life: 1, ownerId: !e&&typeof dm==="string"?dm:undefined, dmg: e&&dm || 1, freeze: fz || 0, burnE: bn || 0, curse: cu || 0, src: src || 0 });
      M.set(id, { b, sn, at: now });
    }
  }
  for (const [id, r] of M) if (now - r.at > 6000) M.delete(id);   // 保險：6 秒沒消息的子彈拿掉（正常 2.5 秒內一定會重對）
  if (T.size > 4000) { let k = T.size - 3000; for (const id of T.keys()) { if (k-- <= 0) break; T.delete(id); } }
  G.bullets = Array.from(M.values(), r => r.b);
}
const SNAP_IV = 1 / 20;   // 每秒 20 份快照（以前 15）
// 12-06 主人：手機當房主上傳太慢 → 快照壓縮後再送（瀏覽器內建 deflate，快照是重複很多的 JSON，通常剩 1/4～1/6）。
//   房客 hello 帶 z:1 表示看得懂壓縮的 {t:"z", d:base64}；舊版房客不帶就照舊送原文。壓縮是非同步的，同一位房客最多同時壓 2 份，多的跳過
const ZOK = typeof CompressionStream === "function" && typeof DecompressionStream === "function" && !/[?&]netz=0/.test(location.search);   // ?netz=0＝關掉（除錯用）
function b64(u8) { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, /** @type {any} */ (u8.subarray(i, i + 0x8000))); return btoa(s); }
async function zip(str) { return new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); }
async function unzip(d) { const bin = atob(d), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text(); }
function sendSnap(g, s) {   // 回傳「大約送了多少字」（壓縮的用上次的壓縮比估）
  if (!g.z) return +g.link.send(s) || 0;
  const str = JSON.stringify(s); if (str.length < 1500) return +g.link.send(s) || 0;
  g.zBusy = (g.zBusy || 0) + 1;
  const current = () => (s.rn || 0) === NET.round && NET.guests.includes(g);
  zip(str).then((u) => { if (!current()) return; const d = b64(u); g.zr = d.length / str.length; g.link.send({ t: "z", d }); }).catch(() => { if (!current()) return; g.z = false; try { g.link.send(s); } catch { } }).finally(() => { g.zBusy--; });
  return Math.round(str.length * (g.zr || 0.3));
}
const NET_BUSY = 48 * 1024;   // 這位房客的連線還有超過 48KB 沒送出去 → 這次先跳過，不要越積越多（越積越卡的主因）
function hostNet(dt, away = false) {
  NET.hclk += dt;
  if (NET.role !== "host" || !G.R || !G.room || !NET.guests.length || ["lobby", "mp", "over"].includes(G.state)) return;
  NET.pgT = (NET.pgT ?? 0) - dt; if (NET.pgT <= 0) { NET.pgT = 2; const c = performance.now(); for (const g of NET.guests) g.link.send({ t: "pg", c }); }   // 12-05 每 2 秒量一次延遲
  NET.sendT -= dt; if (!away && NET.sendT > 0) return; NET.sendT = away ? 0 : NET.iv || SNAP_IV; let maxLen = 0;
  const now = performance.now();
  const allBd = NET.guests.every((g) => g.bd), base = makeSnap(false, allBd), baseSig = NET.lastSig, full = NET.snapN % 60 === 1, main = G.room;
  const subSnap = new Map();   // 12-05 分頭探索：在別間的房客收那間的快照（同一間只做一次）
  const fx = NET.fx, sfx = NET.sfx, kf = NET.kfx; NET.fx = []; NET.sfx = []; NET.kfx = [];
  for (const g of NET.guests) {
    const gc = g.p && G.PL.includes(g.p) ? rmOf(g.p) : main, isSub = gc !== main;
    if (isSub && !subSnap.has(gc)) subSnap.set(gc, inRoom(gc, () => [makeSnap(true, allBd), NET.lastSig, G.texts, G.bullets]));
    const [gs, gsig, gtexts, gbul] = isSub ? subSnap.get(gc) : [base, baseSig, G.texts, G.bullets];
    // 打破箱子只更新地圖，不重傳整間的敵人種類和彈幕。實際換房才重設差量表。
    if (g.room !== gc) { g.room = gc; g.needG = true; g.eSent.clear(); g.bClr = true; g.pend = { fx: [], sfx: [], kf: [] }; }
    if (gsig !== g.gridSig) { g.gridSig = gsig; g.needG = true; }
    // 房客斷網或被手機凍結時，不要無限重放最後一次方向或開火。
    if (g.p && g.lastInput != null && now - g.lastInput > 1200) {
      g.p.inp.mx = g.p.inp.my = 0; g.p.inp.fire = false; g.lastInput = null;
    }
    const pd = g.pend; pd.fx.push(...fx.filter((f) => (f.rm ?? main) === gc).map((f) => f.slice())); pd.sfx.push(...sfx.filter((k) => !pd.sfx.includes(k))); pd.kf.push(...kf.filter((f) => (f.rm ?? main) === gc).map((f) => f.slice()));
    if (pd.fx.length > 60) pd.fx.splice(0, pd.fx.length - 60); if (pd.sfx.length > 24) pd.sfx.splice(0, pd.sfx.length - 24); if (pd.kf.length > 30) pd.kf.splice(0, pd.kf.length - 30);
    // 12-06 主人回報（房主用手機網路、兩個房客都延遲 800ms+）：門檻原本固定 48KB，上傳慢時要排將近 1 秒才會跳過 →
    //   改成「上一份還有 3 成以上沒送出去就跳過」（門檻＝上一份大小 ×0.3，2KB～48KB），排隊最多約 1.3 份；本機模擬上傳 80KB/s：畫面落後 911→約 380ms（test_mpbw.html），房客看到的畫面不會越來越舊
    if (!away && ((g.link.busy?.() || 0) > clamp((g.lastLen || 0) * 0.3, 2048, NET_BUSY) || (g.z && (g.zBusy || 0) >= 2))) {   /* 12-06 壓縮還沒做完的也算塞住：要在組這份快照「之前」跳過，不然只送一次的怪物種類／地圖會被丟掉 */ g.skipN = (g.skipN || 0) + 1; maxLen = Math.max(maxLen, 30000); continue; }   // 塞住了 → 也一起降頻
    if (full) g.eSent.clear();
    /** @type {any} */ const s = { ...gs, aw: away ? 1 : 0, fx: pd.fx, sfx: pd.sfx, kf: pd.kf, sn: NET.snapN, ht: Math.round(NET.hclk * 1000), iv: Math.round((NET.iv || SNAP_IV) * 1000), hf: Math.round(NET.fps || 0) };
    if (g.bd) { s.Bd = bulletDelta(g, gbul); delete s.B; delete s.BC; }   // 12-06 子彈只送新的／變向的＋消失的編號
    const ES = {}; let es = 0; if (!isSub) for (const e of G.enemies) if (!g.eSent.has(e.id) || (e.boss && e.st === "beam" && e.k === 1)) { ES[e.id] = eStatic(e); g.eSent.add(e.id); es++; }
    if (es) s.ES = ES;
    const X = []; for (const t of gtexts) if (t._sn > g.txN) X.push([Math.round(t.x), Math.round(t.y), t.t, t.c, rd(t.life)]);
    g.txN = NET.txN; if (X.length) s.X = X.slice(-40);
    if (g.needG || NET.snapN % 90 === 0) { g.needG = false; s.G = gc.grid; s.M = [...G.floorMap.values()].map((c) => [c.x, c.y, c.type, c.seen ? 1 : 0, c.visited ? 1 : 0, c.curse ? 1 : 0, c.trial && (c.tw ?? 0) < 5 ? 1 : 0]); }
    g.lastLen = away ? +g.link.send(s) || 0 : sendSnap(g, s); maxLen = Math.max(maxLen, g.lastLen); g.pend = { fx: [], sfx: [], kf: [] };
  }
  if (away) return;
  // 12-05 快照很大（彈幕多）時降低頻率：每秒 20 → 15 → 10 份，房主上傳量不會爆（4 人時房主要送 3 份）；房客的補畫面會跟著調延後量
  const want = maxLen > 24000 ? 1 / 10 : maxLen > 13000 ? 1 / 15 : SNAP_IV;
  NET.iv = want > (NET.iv || SNAP_IV) ? want : (NET.ivDown = (NET.ivDown || 0) + 1) >= 20 ? (NET.ivDown = 0, want) : (NET.iv || SNAP_IV);   // 變慢立刻、變快要連續 20 次都小才回去（不要來回跳）
  if (want >= (NET.iv || SNAP_IV)) NET.ivDown = 0;
}
// 背景通知也按每位房客所在房間組包，保留各自的子彈差量表。頁面即將凍結，不等非同步壓縮。
document.addEventListener("visibilitychange", () => {
  if (!document.hidden || !G.R) return;
  try {
    if (NET.role === "host") hostNet(0, true);
    else if (NET.role === "guest") {
      netSend({ t: "in", q: ++NET.inQ, mx: 0, my: 0, a: G.ME?.aim || 0, f: 0 });
      NET.inT = 0; NET.inSig = "";
    }
  } catch { }
});
// ---- guest side
// 結算只接受本機會用的換行、粗體及小字。房主升級提示屬於房主的進度，房客另算自己的。
function guestSummary(body) {
  const summary = String(body ?? "").split('<div class="nextWhy">', 1)[0];
  return String(i18nAny(summary)).replace(/<(?!(?:br|\/?b|\/?small)>)/g, "&lt;");
}
function guestOnData(m) {
  if (!m || typeof m !== "object") return;
  if (m.t === "z") {
    const generation = mpGeneration;
    if (typeof m.d === "string" && m.d.length < 4e6) unzip(m.d).then((t) => {
      if (generation !== mpGeneration) return;
      const s = JSON.parse(t);
      if (s?.t === "s") guestOnData(s);
    }).catch(() => {});
    return;
  }
  // 同一房間再開一局時快照編號會歸零。新房主帶局號，舊版沒帶的訊息保留原有處理。
  if (m.rn && m.t !== "start" && m.rn !== NET.round) {
    if (m.t === "s" && m.rn > NET.round && m.M && m.G && (!NET.earlySnap || m.rn > NET.earlySnap.rn)) NET.earlySnap = m;
    return;
  }
  if (m.t === "roster") {
    if (!Array.isArray(m.names) || !Number.isInteger(m.me) || m.me < 1 || m.me > 3) return;
    NET.roster = m.names.slice(0, 4).map(n => String(n).replace(/[<>&]/g, "").slice(0, 48));
    NET.myName = (Array.isArray(m.pn) && cleanName(m.pn[m.me])) || "P" + (m.me + 1); mpRender(); return;
  }
  if (m.t === "pg") { netSend({ t: "po", c: m.c }); return; }   // 12-05 連線狀態
  if (m.t === "po") { if (typeof m.c === "number") { const r = performance.now() - m.c; if (r >= 0 && r < 10000) NET.rtt = NET.rtt ? NET.rtt * 0.6 + r * 0.4 : r; } return; }
  if (m.t === "deny") { mpMsg("⚠ " + m.why); mpReset(); mpRender(); return; }
  if (m.t === "start") {
    if (m.rn && m.rn <= NET.round) return;
    NET.round = m.rn || 0;
    const early = NET.earlySnap;
    NET.earlySnap = null; NET.mapSn = 0; NET.hostAway = false; NET.wasStale = false; NET.inT = 0; NET.inSig = ""; NET.hitCd = 0;
    meta.runs++; saveSoon(); NET.myId = m.you;
    G.R = { endless: !!m.endless, floor: 1, depth: 1, loop: 0, mult: 1, crystals: 0, t: 0, kills: 0, mods: [], mana: !!m.mn, diff: m.df }; DATA.setMode(m.df); if (DATA.difficulty[m.df]?.ultra) { if (m.endless) G.R.ultraFree = true; else G.R.keepMul = DATA.difficulty[m.df].keep ?? 0.5; }   /* 12-06 房客的究極簡單也帶回 5 成 */ accRunStart(m.endless, m.df, !!m.mn);
    G.PL = []; G.ME = null; G.P = null; G.enemies = []; G.bullets = []; G.pickups = []; G.temps = []; G.lines = []; G.drones = []; G.texts = []; G.parts = []; G.floorMap = null; G.room = null; NET.gridMap = new Map();
    cbClear(); CB.lag = 1; NET.hist = []; NET.qSend = new Map(); NET.eKnown = new Map(); NET.lastRm = undefined; NET.lastSn = 0; NET.choiceSn = 0; NET.rcv = []; NET.hostFps = 0; NET.off = undefined; NET.ex = 0; NET.exd = 0; NET.curHt = undefined; NET.bMap = new Map(); NET.bTomb = new Map(); NET.bClrSn = 0;
    setState("play"); if (early && early.rn === NET.round) applySnap(early); return;
  }
  if (m.t === "s") { if (G.R && !["lobby", "mp", "over"].includes(G.state)) applySnap(m); return; }
  if (m.t === "choice") {
    if (!G.R || G.R.statsDone || !Array.isArray(m.ids)) return;
    NET.choiceSn = m.sn | 0;   // 12-05 比這張更早送出的快照不能把選單關掉（通道不照順序）
    const box = $("choiceCards"); box.innerHTML = "";
    for (const id of m.ids) { const d = DATA.relics[id]; if (!d) continue; const b = document.createElement("button"); choiceCard(b, id, G.ME ?? G.P); b.onclick = () => { netSend({ t: "pick", id }); setState("play"); }; box.appendChild(b); }
    setState("choice"); return;
  }
  if (m.t === "lore") { if (Number.isInteger(m.id)) loreGain(m.id, false); return; }
  if (m.t === "over") {
    if (!G.R || G.R.statsDone) return;
    if(m.rn===NET.round){G.R.depth=m.depth||G.R.depth;G.receiveArmor?.(m.ac);}
    const st = {}; for (const k of ST_KEYS) if (+m.st?.[k] > 0 && k !== "talkXh") st[k] = +m.st[k];   // the run as the host counted it + my own chats
    if (G.R?.st?.talkXh) st.talkXh = G.R.st.talkXh; if (G.R?.st?.gmask) st.gmask = G.R.st.gmask; st.time = Math.round(G.R?.t || 0); if (G.R) G.R.statsDone = true;
    codexMerge();   // 12-02 客人自己的收藏圖鑑
    if (!ACC.on) {G.forge?.settle(m.work); statsMerge(st);}
    if (!ACC.on) { meta.crystals = Math.min(DATA.crystalCap.hold, meta.crystals + Math.min(m.got, DATA.crystalCap.run)); if (m.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, m.depth); else meta.best = Math.max(meta.best, m.floor); if (m.win) meta.wins++; saveNow(); }
    $("overTitle").textContent = i18nAny(m.title); $("overBody").innerHTML = guestSummary(m.body) + _L`<br>你的遺物：${(G.ME?.relics ?? []).map((k) => DATA.relics[k] ? DATA.relics[k].icon + DATA.relics[k].name : "").join(_L("、")) || _L("無")}`;
    $("overBody").insertAdjacentHTML("beforeend", dmgHtml());   // 12-16 房客自己的總傷害（房主算好放在快照 dg）
    $("overBody").insertAdjacentHTML("beforeend", nextReasons(m.got, m.win, !!m.info?.extracted));   // 12-03 客人也看得到下一局的理由
    if (G.forge) $("overBody").insertAdjacentHTML("beforeend",G.forge.summary(m.work));
    setState("over");
    if (ACC.on) { $("overBody").insertAdjacentHTML("beforeend", _L`<br><small id="overSrv">☁ 結算中…</small>`); accRunEnd({ got: m.got, depth: m.depth, floor: m.floor, win: !!m.win, endless: !!m.endless, st, info: m.info, codex: G.R?.cx }); }
    achCheck(); surveyOffer(!!m.win, !!m.info?.extracted); return;   // 12-05 新手問卷（房客也有）
  }
}
function applyMap(s) {
  // 同一深度可從幽幽之境進入失序世界，不沿用舊地圖的格子和房間狀態。
  const old = G.floorMap, floorKey = G.R.depth * 10 + G.R.floor;
  G.floorMap = new Map();
  for (const [x, y, type, seen, visited, curse, trial] of s.M) {
    const k = GEN.key(x, y), prev = old?.get(k);
    const c = prev && prev.type === type && floorKey === NET.mapDepth ? prev : { x, y, type };
    c.seen = !!seen; c.visited = !!visited; c.curse = !!curse; c.trial = !!trial; c.tw = trial ? 0 : 5;
    G.floorMap.set(k, c);
  }
  // 房客用與 gen.js 相同的相鄰規則還原通道，避免地圖斷路，快照不需增加欄位。
  const dirs = Object.entries(GEN.DIRS);
  for (const c of G.floorMap.values()) {
    c.doors = {};
    for (const [d, [dx, dy]] of dirs) if (G.floorMap.has(GEN.key(c.x + dx, c.y + dy))) c.doors[d] = true;
  }
  NET.mapDepth = floorKey; NET.mapSn = s.sn || 0;
}
function setEStatic(e, st) {
  // 舊房主只送五個欄位。普通頭目的接觸值與 spawnBoss 相同，缺延伸量視為零。
  const [ty, b, n, c, el, touch = 2, reach = 0] = st;
  Object.assign(e, { type: ty, boss: !!b, name: i18nAny(n), elite: el || undefined, reach,
    d: b ? { name: i18nAny(n), color: c, touch } : DATA.enemies[ty] });
}
function snapEvents(s) {   // 一次性的東西（飄字、特效、音效）：快照晚到也照樣播
  for (const [x, y, t, c, life] of s.X ?? []) G.texts.push({ x, y, t: i18nAny(t), c, life });   // 12-01 房主的語言 → 自己的語言；12-04 只送新的字，飄字自己算
  if (G.texts.length > 80) G.texts.splice(0, G.texts.length - 80);
  for (const [x, y, c, n] of s.fx ?? []) burst(x, y, c, n);
  for (const k of s.sfx ?? []) SFX[k]?.();
  for (const [sk, kind, x, y] of s.kf ?? []) playFx(sk, kind, x, y);
}
// 12-05 通道改成不照順序：比已經套用的還舊的快照，畫面狀態不用（會倒退），只收它帶的一次性資料：
//   怪物種類（ES）、飄字特效音效、這一層的地圖（M）和這間房的格子（G）——這些只在某一份快照裡送一次，不收會卡住
function staleSnap(s) {
  if (s.ES) for (const id in s.ES) { const k = Number.isNaN(+id) ? id : +id; if (!NET.eKnown.has(k)) { const e = { id: k, x: 0, y: 0, ang: 0 }; setEStatic(e, s.ES[id]); NET.eKnown.set(k, e); } }
  if (s.R.d !== G.R.depth || s.R.f !== G.R.floor) return;
  const floorKey = s.R.d * 10 + s.R.f;
  if (s.M && (!G.floorMap || NET.mapDepth !== floorKey || s.sn > NET.mapSn)) applyMap(s);
  if (s.rm !== NET.curRm) return;
  if (s.G && G.floorMap && NET.mapDepth === floorKey) {
    const r = G.floorMap.get(s.rm);
    if (r && (!r.grid || s.sn > (r.gridSn || 0))) { r.grid = s.G; r.gridSn = s.sn; G.room = r; }
  }
  if (s.Bd) applyBd(s);
  snapEvents(s);
}
function applySnap(s) {
  if (s.sn) { const now = performance.now(); NET.rcv.push([now, s.sn]); while (NET.rcv.length && NET.rcv[0][0] < now - 10000) NET.rcv.shift(); }   // 12-05 連線狀態：最近 10 秒收到哪幾份
  if (s.hf) NET.hostFps = s.hf;
  if (s.sn && s.sn <= (NET.lastSn || 0)) { staleSnap(s); return; }
  if (s.sn) NET.lastSn = s.sn;
  Object.assign(G.R, { floor: s.R.f, depth: s.R.d, loop: s.R.l, endless: !!s.R.e, mult: s.R.m, crystals: s.R.c, t: s.R.t, kills: s.R.k, diff: s.R.df, curseWave: s.R.cw, stolen: s.R.so ? { id: s.R.so } : null, mana: !!s.R.mn, bless: s.R.bl ? { id: s.R.bl, until: s.R.bu } : null, trialW: s.R.tw ?? 0, str: s.R.sg | 0 });
  if(s.rn===NET.round)G.receiveArmor?.(s.R.ac);
  NET.curRm = s.rm;
  if (s.M) applyMap(s);
  if (!G.floorMap || NET.mapDepth !== s.R.d * 10 + s.R.f) { staleSnap(s); return; }
  const room = G.floorMap.get(s.rm);
  if (!room || (!s.G && !room.grid)) { staleSnap(s); return; }
  const rk = s.rm + ":" + NET.mapDepth, newRoom = NET.lastRm !== rk; NET.lastRm = rk;
  if (newRoom) { NET.viewHt = undefined; G.meMark = 1.6; G.parts = []; G.texts = []; }
  G.room = room;
  if (s.G) { room.grid = s.G; room.gridSn = s.sn; }
  room.rerollN = s.rr || 0;
  room.cleared = !s.lk; NET.lk = !!s.lk;
  // players (keep objects so the position can be smoothed)
  // 12-04 補畫面的時間軸用「房主送出時的時間」（s.ht），不是到達時間 → 網路忽快忽慢不會讓動作一頓一頓。
  //   off＝自己時鐘減房主時鐘的最小值（＝最快那次的網路延遲），ex／exd＝比最快多慢了多少、忽快忽慢多少 → 畫面延後量 delay
  const ht = (s.ht ?? 0) / 1000, d = NET.clk - ht;
  if (NET.off === undefined || d < NET.off) NET.off = d; else NET.off += (d - NET.off) * 0.002;
  const extra = d - NET.off; NET.ex += (extra - NET.ex) * 0.1; NET.exd += (Math.abs(extra - NET.ex) - NET.exd) * 0.1;
  const iv = s.iv > 0 ? s.iv / 1000 : SNAP_IV; NET.delay = clamp(iv + NET.ex + 2 * NET.exd + 0.01, iv, 0.3);   /* 12-05 房主快照頻率會依大小調整（s.iv 毫秒） */ NET.curHt = ht;
  const oldP = new Map(G.PL.map((p) => [p.id, p]));
  G.PL = s.P.map((q) => { const p = oldP.get(q.id) ?? { id: q.id, x: q.x, y: q.y, r: 12, inp: {}, rollCd: 1 }; Object.assign(p, { skin: SKINS[q.kn] ? q.kn : "explorer", name: q.n, col: q.c, tx: q.x, ty: q.y, hp: q.hp, maxHp: q.mh, shield: q.sh, maxShield: q.ms, inv: q.iv, rollT: q.rt, jumpT: q.jt || 0, healUntil: q.hl ? performance.now() + q.hl : (p.healUntil || 0), gold: q.gd ?? 0, medOn: !!q.md, jumpDur: q.jd || 0.55, mx: q.mx, my: q.my, aim: q.a, face: Math.cos(q.a) >= 0 ? 1 : -1, weapons: q.w, wi: q.wi, coins: q.co, relics: q.rl, buffT: q.bt, slowT: q.sl, frozenT: q.fr || 0, burnT: q.bn || 0, grabId: q.gb || 0, frostImmune: !!q.fi, rollCdT: q.rc, rollCd: q.rcd, down: !!q.dn, mp: q.mp ?? 0, maxMp: q.mmp ?? 0, curseT: q.cs, confT: q.cf || 0, away: !!q.rk && q.rk !== s.rm, rk: q.rk, char: q.ch, skillT: q.sk, skillCd: q.sc, pet: q.pt ? { x: q.pt[0], y: q.pt[1], hp: q.pt[2], maxHp: q.pt[3], r: 11 } : null, orbT: q.ob ? q.ob[0] : 0, orbN: q.ob ? q.ob[1] : 0, orbRad: q.ob ? q.ob[2] : 0, orbRr: q.ob ? q.ob[3] || 10 : 10, sixN: q.sx || 0, arm: q.ar ? { head: q.ar[0], chest: q.ar[1], legs: q.ar[2] } : null, mossSh: q.ms2 || 0, dg: q.dg || 0 }); if ((q.sn || 0) !== (p.swingN || 0)) { if (p.swingN !== undefined || (q.bf && oldP.has(q.id))) p.swingAt = performance.now(); p.swingN = q.sn || 0; }
    if (Array.isArray(q.jf) && q.jf.length === 4 && q.jf.every(Number.isFinite)) [p.jx0, p.jy0, p.jx1, p.jy1] = q.jf;
    if (Array.isArray(q.bf) && q.bf.length === 4 && q.bf.every(Number.isFinite) && (q.bf[3] === 1 || q.bf[3] === 2)) broomCast.set(p, q.bf);
    p.speed = q.sp || p.speed || 0;
    if (q.id === NET.myId) meFromSnap(p, q, !oldP.has(q.id) || newRoom);
    else { if (!oldP.has(q.id) || newRoom) { p.x = q.x; p.y = q.y; p.sm = null; } pushSample(p, q.x, q.y); }
    return p; });
  G.ME = G.PL.find((p) => p.id === NET.myId) ?? G.PL[0]; G.P = G.ME;
  const oldE = new Map(G.enemies.map((e) => [e.id, e]));
  const ES = s.ES ?? {};
  G.enemies = s.E.map((q) => { const e = oldE.get(q.i) ?? NET.eKnown.get(q.i) ?? { id: q.i, x: q.x, y: q.y, ang: 0 }; const st = ES[q.i];
    if (st) { setEStatic(e, st); NET.eKnown.set(q.i, e); }
    Object.assign(e, { tx: q.x, ty: q.y, r: q.r ?? 0, hp: q.hp ?? 0, maxHp: q.mh ?? 0, st: q.st, hitsN: q.gh ?? 0, rollsN: q.gr ?? 0, grip: q.gp ?? 0, stT: q.sT ?? 0, t: q.tt ?? 0, flash: q.fl ? 0.05 : 0, spawn: q.sp ?? 0, frozenT: q.fz ?? 0, slowT: q.sw ?? 0, burn: q.bu ?? 0, aimA: q.aa ?? 0, shield: q.sd ?? 0, maxShield: q.msd ?? 0, bz: q.bz ?? 0, hasteT: q.hs ? 1 : 0, curse: q.cu ?? 0 });
    // 混版時用舊的剩餘時間保守提示。新資料明確區分未鎖定、瞄準與已開火。
    e.k = q.st === "beam" ? (q.bk ?? (q.sT >= 0.8 ? 1 : 2)) : 0;
    e.beamLen = e.k === 1 ? q.bl : undefined;
    e.hunt=!!q.hunt;
    e.bh = !!q.bh;
    if (e.k === 1 || newRoom || !e.sm || Math.hypot(e.x - q.x, e.y - q.y) > 120) { e.x = q.x; e.y = q.y; e.sm = null; } pushSample(e, q.x, q.y); return e; }).filter((e) => e.d);   // 還沒收到種類的怪（極少數：快照被跳過）先不畫
  if (newRoom || NET.eKnown.size > 400) { const live = new Set(s.E.map((q) => q.i)); for (const k of NET.eKnown.keys()) if (!live.has(k)) NET.eKnown.delete(k); }
  const BC = s.BC ?? [];
  if (s.Bd) applyBd(s); else if (s.B) { NET.bMap = new Map(); G.bullets = s.B.map(([x, y, vx, vy, r, e, ci, slow, dm, fz, bn, cu, src]) => ({ x, y, vx, vy, r, own: e ? "e" : "p", color: BC[ci] ?? ci, slow, life: 1, ownerId: !e&&typeof dm==="string"?dm:undefined, dmg: e&&dm || 1, freeze: fz || 0, burnE: bn || 0, curse: cu || 0, src: src || 0 })); }
  if (s.A || G.room.anom) anomUnpack(G.room, s.A);   // 12-15 失序世界
  NET.lastSnap = performance.now(); NET.hostAway = !!s.aw;
  G.pickups = s.I.map((q) => ({ kind: q.k, x: q.x, y: q.y, r: q.r, id: q.id, price: q.pr, t: q.t, lava: q.lv, n: q.n, t0: q.t0, sx: q.sx, sy: q.sy, used: !!q.u, hold: q.h }));
  G.drones = (s.Dr ?? []).map(([x, y, life]) => ({ x, y, life })); G.portals = (s.Pt ?? []).map(([x, y, t]) => ({ x, y, t })); G.bholes = (s.Bh ?? []).map(([x, y, t, life]) => ({ x, y, t, life })); G.temps = s.Tm; G.lines = s.L; G.atr = (s.At ?? []).map(([x, y, k, life, r]) => ({ x, y, k, life, r }));
  snapEvents(s);
  if (s.bn) { G.bannerTxt = i18nAny(s.bn[0]); G.bannerT = s.bn[1]; }
  G.shake = Math.max(G.shake, s.sh); G.fade = Math.max(G.fade, s.fd); G.whiteFx = Math.max(G.whiteFx ?? 0, s.wx ?? 0);   /* 12-03 Boss 倒下白閃也同步給房客 */
  // shared pause for a decision someone else is making
  G.doorCall = s.dw || 0;
  G.waitTxt = s.xp && s.wf !== NET.myId ? payoutLine(G.R, meta.crystals, s.xp === 2) : s.wt && s.wf !== NET.myId ? i18nAny(s.wt) : s.dw && s.dw[1] === NET.myId ? i18nAny(_L`等隊友靠過來… ${Math.ceil(s.dw[2])}`) : "";   // 12-03 別人在選：只顯示上方小字，照常移動
  if (G.state === "netwait" || (!s.wt && G.state === "choice" && !(s.sn <= (NET.choiceSn || 0)))) setState("play");
}
// ---- 12-04 卡頓優化（房客端）
// 1) 補畫面：別的玩家和怪物不再「追」最新位置，而是記下最近幾份快照，畫「稍早一點」的時間點、在兩份快照之間內插 → 動作連續不抖。
//    延後多少看快照實際到達的間隔（網路越不穩延越多，0.06～0.25 秒）。
function pushSample(o, x, y) { if (!o.sm) o.sm = []; o.sm.push([NET.curHt ?? NET.clk, x, y]); if (o.sm.length > 10) o.sm.shift(); }
// 最高延遲 300 ms，在 20 Hz 要留至少 7 份樣本。調整延遲或基準時鐘時，平滑追上新時間，避免倒退、跳格。
function guestViewTime(dt) {
  const target = NET.clk - (NET.off ?? 0) - NET.delay;
  if (NET.viewHt == null || Math.abs(target - NET.viewHt) > 0.5) NET.viewHt = target;
  else NET.viewHt += clamp(target - NET.viewHt, dt * 0.85, dt * 1.15);
  return NET.viewHt;
}
// 無限迴廊上下相接。479 → 1 的位移是兩格像素，不能沿直線穿過房間中心。
function netDY(d) {
  return G.room?.wrapY && Math.abs(d) > VH / 2 ? d - Math.sign(d) * VH : d;
}
function netY(y) {
  return G.room?.wrapY && (y < 0 || y >= VH) ? (y % VH + VH) % VH : y;
}
function sampleAt(o, t) {
  const s = o.sm; if (!s?.length) return null;
  if (t <= s[0][0]) return [s[0][1], s[0][2]];
  for (let i = s.length - 1; i > 0; i--) { const a = s[i - 1], b = s[i]; if (t >= a[0] && t <= b[0]) { const k = (t - a[0]) / ((b[0] - a[0]) || 1); return [a[1] + (b[1] - a[1]) * k, netY(a[2] + netDY(b[2] - a[2]) * k)]; } }
  const b = s[s.length - 1], a = s[s.length - 2]; if (!a) return [b[1], b[2]];
  const ex = Math.min(t - b[0], 0.1), d = Math.max(b[0] - a[0], 1 / 60);   // 快照晚到：照最後的速度最多往前推 0.1 秒
  return [b[1] + (b[1] - a[1]) / d * ex, netY(b[2] + netDY(b[2] - a[2]) / d * ex)];
}
// 2) 本機預測：自己的角色按下就動（不用等房主回傳）。每份快照帶「房主處理到我第幾個輸入、處理了多久」，
//    拿來對照自己當時算的位置；有落差就在 0.1～0.2 秒內慢慢修正，差太多（被擊退、卡牆）直接跳過去。
function predictable(p) { return G.state === "play" && !p.down && !(p.frozenT > 0) && !p.grabId && !(p.rollT > 0) && !(p.jumpT > 0) && p.speed > 0; }
function histAt(t) {
  const h = NET.hist; if (!h.length || t < h[0][0]) return null;
  for (let i = h.length - 1; i >= 0; i--) if (h[i][0] <= t) { const a = h[i], b = h[i + 1]; if (!b) return [a[1], a[2]]; const k = (t - a[0]) / ((b[0] - a[0]) || 1); return [a[1] + (b[1] - a[1]) * k, netY(a[2] + netDY(b[2] - a[2]) * k)]; }
  return null;
}
// 12-14 修正緩衝（學 slither.io）：位置有落差時「邏輯位置」立刻改對（碰撞、中彈都用正確的），
//   畫面上的角色不跳：把落差反向存進一個環形緩衝，接下來約 0.2 秒按餘弦曲線慢慢吃掉。多次修正直接疊加。
//   以前是小落差慢慢拉、超過 90 直接瞬移（被擊退時角色會一閃）；現在 400 以內都滑過去。
const CB_STEP = 0.008, CB_N = 25, CB_W = new Float32Array(CB_N);
for (let i = 0; i < CB_N; i++) CB_W[i] = 0.5 * (1 - Math.cos(Math.PI * (CB_N - 1 - i) / (CB_N - 1)));
const CB = { x: new Float32Array(CB_N), y: new Float32Array(CB_N), pos: 0, acc: 0, ox: 0, oy: 0, lag: 1 };
function cbClear() { CB.x.fill(0); CB.y.fill(0); CB.pos = 0; CB.acc = 0; CB.ox = CB.oy = 0; }
function cbAdd(dx, dy) {   // 邏輯位置剛剛跳了 (dx, dy)：畫面先抵銷，之後慢慢放掉
  CB.ox -= dx; CB.oy -= dy;
  for (let j = 0, k = CB.pos; j < CB_N; j++, k = (k + 1) % CB_N) { CB.x[k] -= dx * CB_W[j]; CB.y[k] -= dy * CB_W[j]; }
}
function cbTick(dt) {   // 固定 8ms 一步，跟幀率無關
  CB.acc += dt; let n = 0;
  while (CB.acc >= CB_STEP && n++ < CB_N) { CB.acc -= CB_STEP; CB.ox = CB.x[CB.pos]; CB.oy = CB.y[CB.pos]; CB.x[CB.pos] = 0; CB.y[CB.pos] = 0; CB.pos = (CB.pos + 1) % CB_N; }
  if (n >= CB_N) CB.acc = 0;
}
function meOffset() { return NET.role === "guest" ? CB : null; }   // 畫圖時加在自己角色上的偏移（15_main）
function meFromSnap(p, q, reset) {
  if (reset || !predictable(p) || !NET.predOn) { p.x = reset ? q.x : p.x; p.y = reset ? q.y : p.y; p.cx = p.cy = 0; NET.hist = []; NET.follow = !reset; if (reset) cbClear(); return; }
  const sent = NET.qSend.get(q.q); if (sent === undefined) return;
  const h = histAt(sent + (q.qa || 0) / 1000); if (!h) return;
  const ex = q.x - h[0], ey = netDY(q.y - h[1]), d = Math.hypot(ex, ey);
  if (d <= 1.5) return;
  p.x += ex; p.y = netY(p.y + ey); for (const s of NET.hist) { s[1] += ex; s[2] = netY(s[2] + ey); }
  if (d > 400) cbClear(); else cbAdd(ex, ey);   // 太遠（傳送）就直接過去
}
function guestMove(me, inp, dt) {
  NET.predOn = predictable(me);
  if (!NET.predOn) {   // 翻滾、倒地、冰凍、被纏住：跟著房主的位置走
    const k = 1 - Math.exp(-dt * 18); me.x += (me.tx - me.x) * k; me.y = netY(me.y + netDY(me.ty - me.y) * k); NET.hist = []; me.cx = me.cy = 0; return;
  }
  const fk = floorKind(me.x, me.y), slowF = (!me.frostImmune && (fk === "frost" || fk === "rime") ? 0.4 : 1) * (!me.frostImmune && me.slowT > 0 ? 0.55 : 1);
  const sp = me.speed * slowF * CB.lag * (G.room?.anom ? anomK(me, true) : 1);   // 12-15 失序世界：時間區、凝滯   // 12-14 快照斷斷續續時自己也慢下來（CB.lag），不要一路猜到很遠再被拉回來
  move(me, inp.pmx * sp * dt, inp.pmy * sp * dt, "player");
  me.x = clamp(me.x, -2, VW + 2); me.y = clamp(me.y, -2, VH + 2);
  NET.hist.push([NET.clk, me.x, me.y]); while (NET.hist.length && NET.hist[0][0] < NET.clk - 2) NET.hist.shift();
}
// 12-04 房客自己判定中彈（看到閃過就是閃過）：自己的角色碰到敵人子彈／敵人身體 → 告訴房主扣血；送出後 0.4 秒內不重複送（房主那邊也有無敵時間）
function guestHits(dt) {
  NET.hitCd = (NET.hitCd ?? 0) - dt; const me = G.ME;
  if (NET.hitCd > 0 || G.state !== "play" || me.down || me.inv > 0 || me.rollT > 0 || me.jumpT > 0) return;
  for (const b of G.bullets) if (b.own === "e" && b.life > 0 && (G.room?.wrapY ? wdist(me, b) : Math.hypot(me.x - b.x, me.y - b.y)) < me.r + b.r - 3) {
    netSend({ t: "hit", k: "b", d: b.dmg ?? 1, x: Math.round(b.x), y: Math.round(b.y), sl: b.slow ? 1 : 0, fz: b.freeze || 0, bn: b.burnE || 0, cu: b.curse ? 1 : 0, s: b.src || 0 });
    b.life = 0; b.x = -9999; NET.hitCd = 0.4; return;
  }
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0 || !e.d?.touch || e.bh) continue;
    const d = G.room?.wrapY ? wdist(me, e) : dist(me, e);
    if (d < (e.r || 12) + me.r - 2 + (e.reach ?? 0)) {
      netSend({ t: "hit", k: "t", e: e.id }); NET.hitCd = 0.4; return;
    }
  }
}
// 房主收到房客的中彈：子彈→找房主這邊離那個位置最近的敵人子彈（拿它的效果，並讓它消失），找不到就用房客送來的數值；身體→那隻怪要還在、而且離得不會太遠
function hostGuestHit(p, m) {
  if (p.down || !G.room || !here(p) || (p.hitAt ?? -9) > G.R.t - 0.25) return; p.hitAt = G.R.t;
  if (m.k === "b") {
    let hb = null, bd = 90; for (const b of G.bullets) if (b.own === "e" && b.life > 0) { const d = Math.hypot(b.x - (+m.x || 0), b.y - (+m.y || 0)); if (d < bd) { bd = d; hb = b; } }
    const b = hb ?? { dmg: clamp(+m.d || 1, 1, 30), slow: m.sl ? 1 : 0, freeze: clamp(+m.fz || 0, 0, 3), burnE: clamp(+m.bn || 0, 0, 10), curse: !!m.cu, src: m.s | 0, life: 1 };
    bulletHitPlayer(p, b);
  } else if (m.k === "t") {
    const e = G.enemies.find((q) => q.id === m.e && !q.dead && q.spawn <= 0 && q.d?.touch && !q.bh);
    if (!e || (G.room.wrapY ? wdist(e, p) : dist(e, p)) > e.r + p.r + (e.reach ?? 0) + 140) return;
    if (G.R.mana && (p.ramUntil ?? 0) > G.R.t) return;
    withP(p, () => { if (hurtPlayer(e.d.touch) && !p.down) { if (e.curse) p.curseT = 3; ghostCurse(p, e); } });
  }
}
function guestTick(dt) {
  G.R.t += dt; NET.clk += dt;
  NET.pgT -= dt; if (NET.pgT <= 0) { NET.pgT = 2; netSend({ t: "pg", c: performance.now() }); }   // 12-05 每 2 秒量一次延遲
  const rt = guestViewTime(dt);
  for (const p of G.PL) if (p !== G.ME) { const v = sampleAt(p, rt); if (v) { p.x = v[0]; p.y = v[1]; } }
  for (const e of G.enemies) { const v = sampleAt(e, rt); if (v) { e.x = v[0]; e.y = v[1]; } }
  for (const b of G.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  anomGuestTick(dt, G.ME);   // 12-15 失序世界：子彈的時間區／凝滯／迴廊、自己被奇點拉
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
  G.parts = G.parts.filter((p) => p.life > 0); if (G.parts.length > 600) G.parts.splice(0, G.parts.length - 600);
  for (const t of G.texts) { t.life -= dt; t.y -= 30 * dt; } G.texts = G.texts.filter((t) => t.life > 0);
  G.shake = Math.max(0, G.shake - 40 * dt); G.bannerT -= dt; G.fade = Math.max(0, G.fade - dt);
  if (!G.ME || !G.room?.grid) return;
  // input -> host (aim is worked out here so mouse / auto-aim feel the same as playing alone)
  const inp = readLocalInput(G.ME);
  if (!inp.hasAim) { G.P = G.ME; const tgt = nearestEnemy(); inp.aim = tgt ? Math.atan2(tgt.y - G.ME.y, tgt.x - G.ME.x) : Math.hypot(inp.mx, inp.my) > 0.2 ? Math.atan2(inp.my, inp.mx) : G.ME.aim; }
  const stale = performance.now() - (NET.lastSnap ?? performance.now()) > 1200;
  if (G.state !== "play" || stale || document.hidden) { inp.mx = inp.my = 0; inp.fire = false; }
  NET.inT -= dt;
  // 12-04 本機預測用「送出去的那個值」（四捨五入到 0.1），房主和自己算的才會一樣；輸入固定每 0.05 秒送一次（有變化最快 1/30 秒），每次編號
  inp.pmx = rd(inp.mx); inp.pmy = rd(inp.my);
  const sig = `${inp.pmx},${inp.pmy},${inp.fire ? 1 : 0},${Math.round(inp.aim * 20)}`;
  if ((sig !== NET.inSig && NET.inT <= 0) || NET.inT <= -1 / 60) {
    NET.inQ++; netSend({ t: "in", q: NET.inQ, mx: inp.pmx, my: inp.pmy, a: Math.round(inp.aim * 100) / 100, f: inp.fire ? 1 : 0 }); NET.inSig = sig; NET.inT = 1 / 30;
    NET.qSend.set(NET.inQ, NET.clk); if (NET.qSend.size > 120) NET.qSend.delete(NET.inQ - 120);
  }
  if (stale) { G.waitTxt = NET.hostAway ? _L("房主切到背景了，遊戲暫停中…") : _L("等待房主的畫面中…（房主可能切到背景，或網路不穩）"); }
  else if (NET.wasStale) G.waitTxt = "";
  NET.wasStale = stale;
  // 12-14 學 slither.io 的 lag_mult：一陣子沒收到快照 → 自己的移動每 8ms 乘 0.85 慢下來（最低 0.2）；恢復後每 8ms 加 0.05 回到正常
  { const since = (performance.now() - (NET.lastSnap ?? performance.now())) / 1000, steps = dt / CB_STEP;
    CB.lag = since > Math.max(0.35, 2 * NET.delay + 0.1) ? Math.max(0.2, CB.lag * Math.pow(0.85, steps)) : Math.min(1, CB.lag + 0.05 * steps); }
  cbTick(dt);
  guestMove(G.ME, inp, dt);
  if (!stale) guestHits(dt);
  updateHint(G.state === "play" && !G.ME.down ? nearItem() : null);
}
function mpStartRun(endless) {
  if (NET.role !== "host") return;
  startRun(endless);
  NET.pick = null; G.waitTxt = ""; NET.round++; NET.gridSig = ""; NET.snapN = 0; NET.sendT = 0; NET.iv = SNAP_IV; NET.ivDown = 0;
  for (const g of NET.guests) { g.eSent = new Set(); g.lastInput = null; g.room = null; g.needG = true; g.bK = null; g.bClr = true; g.txN = NET.txN; g.pend = { fx: [], sfx: [], kf: [] }; }
  for (const g of NET.guests) g.link.send({ t: "start", rn: NET.round, endless: G.R.endless, df: G.R.diff, mn: G.R.mana ? 1 : 0, you: g.p.id });
}

// 12-04 連線：房客的「有沒有被敵人子彈／身體打到」改由房客自己的手機判定（看到閃過就算閃過，不會被空氣彈打中），房主這邊跳過；
// 房客判定中彈 → 傳 hit 給房主（12_net hostOnData）→ 房主用 bulletHitPlayer／接觸傷害照常扣血。陷阱、爆炸、雷射、熔岩還是房主判定。
function remoteHit(q) { return NET.role === "host" && !!q.link && q !== G.ME; }
function bulletHitPlayer(q, b) {
  b.life = 0;
  if (!withP(q, () => hurtPlayer(b.dmg,"mob","shotward")) || q.down || q.hp <= 0) return;
  if (b.slow && !q.frostImmune) q.slowT = Math.max(q.slowT ?? 0, 1.6);
  if (b.freeze && !q.frostImmune && (q.freezeImmT ?? 0) <= 0) {
    q.frozenT = b.freeze; q.freezeImmT = b.freeze + DATA.status.freezeImmune;
    G.texts.push({ x: q.x, y: q.y - 30, t: _L("🧊 冰凍！"), c: "#cfefff", life: 0.9 });
  }
  if (b.curse) q.curseT = 3;
  const source = b.src && G.enemies.find(e => e.id === b.src);
  if (b.src) ghostCurse(q, source);
  if (b.vamp && source && !source.dead) source.hp = Math.min(source.maxHp, source.hp + source.maxHp * b.vamp);
  if (b.burnE && !q.lavaImmune) {
    if (!(q.burnT > 0)) q.burnTick = 1.1;
    q.burnT = Math.max(q.burnT ?? 0, b.burnE);
  }
}
// ---------------------------------------------------------------- update
function update(dt) {
  G.R.t += dt;
  if (G.R.sys && sysTick()) return;   // 12-09 系統模式：換層、戰鬥中旗標、系統任務
  G.runSaveT -= dt; if (G.runSaveT <= 0) { G.runSaveT = 4; saveRun(); }
  if (G.saveT > 0) { G.saveT -= dt; if (G.saveT <= 0) saveNow(); }
  if (G.rollIntents) for (const p of G.PL) if (p.down || NET.pick?.p === p) G.rollIntents.delete(p);
  readLocalInput(G.ME);
  // 12-03 連線：房主在選單裡（選遺物／撤離）時世界照跑 → 房主原地不動、暫時無敵；正在選遺物的房客也無敵
  if (G.state !== "play") { const i = G.ME.inp; i.mx = 0; i.my = 0; i.fire = false; G.ME.inv = Math.max(G.ME.inv || 0, 0.3); }
  if (NET.pick?.p) NET.pick.p.inv = Math.max(NET.pick.p.inv || 0, 0.3);
  // 12-05 主人：連線時改回「戰鬥房一個人進去全隊被拉進去」；沒在打仗時各自探索非戰鬥房（房主這邊一間一間算）
  const subs = G.PL.length > 1 ? new Map() : null; if (subs) for (const p of G.PL) { const c = rmOf(p); if (c !== G.room) { if (!subs.has(c)) subs.set(c, []); subs.get(c).push(p); } }
  for (const p of G.PL) { if (p.down || !here(p)) continue; G.P = p; if (updatePlayer(p, dt / (G.slowK || 1) * (G.room.anom ? anomK(p, true) : 1)) === "room") { G.P = G.ME; return; } if (!simOn()) { G.P = G.ME; return; } }
  G.P = G.ME;
  G.doorCall = 0;
  roomFx(dt);
  anomTick(dt);   // 12-15 失序世界
  updateWorld(dt);
  G.P = G.ME;
  if (!G.R || !G.ME || !subs) return;
  for (const [c, ps] of subs) { if (c === G.room) continue;
    const gather = inRoom(c, () => {
      for (const p of ps) { if (p.down || p.rm !== c) continue; G.P = p; if (updatePlayer(p, dt) === "room") break; }
      G.P = G.ME; if (G.pullTo) return false;
      roomFx(dt); updateWorld(dt); G.P = G.ME;
      return G.enemies.some((e) => !e.dead);   // 這間開打了（例如接了試煉）
    });
    if (G.pullTo) { const [n, d] = G.pullTo; G.pullTo = null; G.fade = 0.25; goRoom(n, d); return; }
    if (gather) { gatherTo(c); return; }
  }
  if (roomsSplit() && G.enemies.some((e) => !e.dead)) gatherTo(G.room);   // 房主這間開打了，別間的人拉回來
}
function roomFx(dt) {
  for (const t of G.temps) { if (t.warn > 0) { t.warn -= dt; if (t.warn <= 0 && (t.kind === "icewall" || t.kind === "pwall")) { burst(t.tx * T + 20, t.ty * T + 20, t.kind === "pwall" ? "#e88464" : "#eafcff", 5); for (const e of G.enemies) if (!e.dead && hits(e.x, e.y, e.r, e.d.ghost ? "ghost" : "walk")) unstick(e, e.d.ghost ? "ghost" : "walk"); } }   /* 12-07 冰牆升起來的那一刻，站在上面的怪推到旁邊，不會卡在冰裡 */ else t.life -= dt; }
  for (const t of G.temps) if (t.kind === "pwall" && !t.gone && t.warn <= 0 && t.life <= 0) { burst(t.tx * T + 20, t.ty * T + 20, "#e88464", 10); G.texts.push({ x: t.tx * T + 20, y: t.ty * T - 6, t: _L("拆除"), c: "#ffcf6a", life: 0.7 }); }   /* 12-07 違建槍的牆時間到 */
  G.temps = G.temps.filter((t) => !t.gone && (t.warn > 0 || t.life > 0));
  for (const l of G.lines) l.life -= dt; G.lines = G.lines.filter((l) => l.life > 0);
  armTrailTick(dt);   // 12-13 盔甲翻滾留下的冰霜／火焰／孢子
}
// local keyboard / mouse / touch -> p.inp (the same shape a guest sends over the network)
function readLocalInput(p) {
  let mx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0), my = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (stick.id !== null) { mx = stick.dx; my = stick.dy; }
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  if (p.confT > 0) { mx = -mx; my = -my; }   // 12-05 藍量模式幽幽之王「幽幽詛咒」：上下左右顛倒（只在讀本機輸入時反轉一次，房客送出去的已經是反過的）
  const inp = p.inp; inp.mx = mx; inp.my = my; inp.fire = mouse.down || keys.has("j") || touchBtn.fire;
  inp.hasAim = false;
  if (G.usingMouse) { inp.aim = Math.atan2(mouse.y - p.y, mouse.x - p.x); inp.hasAim = true; }
  if (p.autoFire && !inp.fire && G.enemies.some((e) => !e.dead && !(e.spawn > 0))) { inp.fire = true; inp.hasAim = false; }   // 12-18 主人：料理「金穗麵包」這局自動攻擊（沒按攻擊鍵時自己瞄最近的怪；按住就照滑鼠瞄）
  return inp;
}
function updatePlayer(P, dt) {   // P shadows the global on purpose: everything below is about this one player
  const { mx, my } = P.inp, m = Math.hypot(mx, my);
  P.mx = mx; P.my = my;
  P.inv -= dt; P.rollCdT -= dt; P.buffT -= dt;
  if (G.rollIntents) consumeRoll(P);
  if (G.R?.mana) {   // 12-05 主人：藍量模式冥想——不移動、不攻擊、不翻滾 1 秒後快速回藍；被打就中斷（hurtPlayer 歸零）
    const M = DATA.mana.meditate, still = m < 0.15 && !P.inp.fire && !(P.rollT > 0) && !(P.jumpT > 0);
  if (P.steady) { const was = P.steadyT ?? 0; P.steadyT = m < 0.15 && !(P.rollT > 0) && !(P.jumpT > 0) ? was + dt : 0; if (was < DATA.amp2.steady.t && P.steadyT >= DATA.amp2.steady.t) burst(P.x, P.y + 10, "#b8ffb0", 8); }   // 12-17 站樁準星（可以邊站邊打）
    P.medT = still ? (P.medT ?? 0) + dt : 0; P.medOn = P.medT >= M.delay && (P.mp ?? 0) < (P.maxMp ?? 0);
    if (P.medOn) { P.mp = Math.min(P.maxMp, P.mp + M.rate * dt); if (Math.random() < 0.3) G.parts.push({ x: P.x + (Math.random() - 0.5) * 26, y: P.y + 10, vx: 0, vy: -55, life: 0.6, c: Math.random() < 0.5 ? "#7ab8ff" : "#bfe2ff", s: 3 }); }
  }
  // 11-30 冰凍（不能移動、不能翻滾）、纏藤（不能移動）、灼燒（每秒扣血，翻滾滅火）
  P.frozenT = (P.frozenT ?? 0) - dt; P.freezeImmT = (P.freezeImmT ?? 0) - dt;
  if (P.grabId && !G.enemies.some((q) => q.id === P.grabId && !q.dead && q.st === "grab")) P.grabId = 0;
  if (P.burnT > 0) { P.burnT -= dt; P.burnTick = (P.burnTick ?? 0.5) - dt; if (Math.random() < 0.5) G.parts.push({ x: P.x + (Math.random() - 0.5) * 14, y: P.y - 4, vx: 0, vy: -60, life: 0.35, c: Math.random() < 0.5 ? "#ff8a2a" : "#ffd25a", s: 3 });
    if (P.rollT > 0 || P.lavaImmune) { P.burnT = 0; G.texts.push({ x: P.x, y: P.y - 26, t: _L("滅火！"), c: "#7ad0ff", life: 0.7 }); } else if (P.burnTick <= 0) { P.burnTick = DATA.status.burnTick; hurtPlayer(1, "dot"); } }
  const stuck = P.frozenT > 0 || !!P.grabId;
  if (P.jumpT > 0) { jumpTick(P, dt); return; }   /* 12-04 反重力推進器：在空中不能移動、射擊，也不會被打 */
  if (P.rollT > 0) { P.rollT -= dt; move(P, P.rx * 520 * dt * (P.rollScale||1), P.ry * 520 * dt * (P.rollScale||1), "player"); G.parts.push({ x: P.x, y: P.y, vx: 0, vy: 0, life: 0.2, c: blessOn("thunder") ? "#ffe14a" : "#7ad0ff", s: 5 });
    if (blessOn("thunder") && NET.role !== "guest") {   // 12-05 雷霆步伐：翻滾撞到的敵人吃傷害（每次翻滾每隻只撞一次）
      P.rollHit = P.rollHit ?? []; const wd = DATA.weapons[P.weapons[P.wi]]?.dmg ?? 2;
      for (const e of G.enemies) if (!e.dead && e.spawn <= 0 && !P.rollHit.includes(e.id) && dist(e, P) < e.r + P.r + 8) { P.rollHit.push(e.id); G.lines.push({ x0: P.x, y0: P.y, x1: e.x, y1: e.y, life: 0.15, c: "#ffe14a" }); withP(P, () => damageEnemy(e, DATA.trial.rollDmg * wd * P.dmgMul, false, true)); }
    } }
  else {
    P.rollHit = null;
    const fk = floorKind(P.x, P.y), slowF = (!P.frostImmune && (fk === "frost" || fk === "rime") ? 0.4 : 1) * (!P.frostImmune && P.slowT > 0 ? 0.55 : 1);
    const speed=P.speed*slowF*(P.ride?1.38:1);
    if (!stuck) move(P, mx * speed * dt, my * speed * dt, "player");
  }
  P.slowT -= dt; P.curseT = (P.curseT ?? 0) - dt; P.confT = (P.confT ?? 0) - dt; P.skillT -= dt; P.skillCd -= dt; P.rollDmgT -= dt;
  if (P.pet) petTick(P, dt);
  armPlayerTick(P, dt);   // 12-13 盔甲：翻滾痕跡、苔甲
  { const fk = floorKind(P.x, P.y);
    if (fk === "rime" && !P.frostImmune && P.rollT <= 0) { if (P.inv <= 0) G.texts.push({ x: P.x, y: P.y - 26, t: _L("凍傷！"), c: "#9adfff", life: 0.7 }); hurtPlayer(1, "env"); }   // 12-07 二王大招冰封：站在結冰的外圈會一直受傷
    if ((fk === "frost" || fk === "rime") && !P.frostImmune && Math.random() < 0.3) G.parts.push({ x: P.x + (Math.random() - 0.5) * 16, y: P.y + 10, vx: 0, vy: -20, life: 0.4, c: "#cfefff", s: 3 });
    if (fk === "lava" && !P.lavaImmune && P.rollT <= 0) { if (P.inv <= 0) G.texts.push({ x: P.x, y: P.y - 26, t: _L("灼燒！"), c: "#ff8a3a", life: 0.7 }); hurtPlayer(1, "env","flameward"); } }
  if (P.down) return;
  // aim: mouse on desktop, auto-aim on touch (or keyboard-only); guests send their own aim
  const tgt = P.inp.hasAim ? null : nearestEnemy();
  if (P.inp.hasAim) P.aim = P.inp.aim;
  else if (tgt) P.aim = Math.atan2(tgt.y - P.y, tgt.x - P.x);
  else if (m > 0.2) P.aim = Math.atan2(my, mx);
  P.face = Math.cos(P.aim) >= 0 ? 1 : -1;
  // shield regen
  if (P.shield < P.maxShield) { P.shieldT -= dt * (hasSyn(P, "nofall") && lowHpP(P) ? 2 : 1);   /* 12-17 組合技「破釜沉舟」 */ if (P.shieldT <= 0) { P.shield++; P.shieldT = 1.2 * (P.armRegen ?? 1) / (P.enMend ?? 1); } }   /* 12-13 附魔「護盾修補」 */   /* 12-13 霜晶兩件：回復快 30% */
  G.rig?.tick(P,dt);
  G.forge?.tick(P,dt);
  shoot(dt); P.grazeMul=1;
  tickOrbs(P, dt);
  tickSpins(P, dt);   /* 12-07 環星儀：近戰迴旋斬／激光繞身掃 */
  // room exit
  if (!locked() && (G.PL.length < 2 || !P.down)) {   // 12-04 主人：連線時誰都可以帶隊出門（以前只有房主）
    let dir = null;
    if (P.y < 4) dir = "n"; else if (P.y > VH - 4) dir = "s"; else if (P.x < 4) dir = "w"; else if (P.x > VW - 4) dir = "e";
    // 12-05 主人：大家比較喜歡「一個人進戰鬥房全隊被拉進去」→ 拿掉 12-04 的門口等集合；非戰鬥房（已清完／商店／寶箱）各走各的
    if (dir && G.room.doors[dir]) { if (G.room.type === "start" && !G.guideOff && P === G.ME) { G.guideOff = true; try { localStorage.setItem("abyss_leftstart", "1"); } catch { } }   // 12-03 走出起始房間一次後就不再顯示指路箭頭
      const [dx, dy] = GEN.DIRS[dir]; const next = G.floorMap.get(GEN.key(G.room.x + dx, G.room.y + dy));
      if (G.PL.length > 1 && next.cleared) { soloMove(P, next, dir); return "moved"; }
      if (G.sub) { G.pullTo = [next, dir]; return "room"; }   // 在算別間時不能直接換，回到房主那間再拉全隊
      G.fade = 0.25; goRoom(next, dir); return "room"; }
  }
}
// 依原順序移除過期項目。命中時可能新增裂變彈／觸發模組，等整輪結束才整理。
function compactLive(list) {
  let write = 0;
  for (let read = 0; read < list.length; read++) {
    const obj = list[read];
    if (!(obj.life > 0)) continue;
    if (write !== read) list[write] = obj;
    write++;
  }
  if (write !== list.length) list.length = write;
}
function updateWorld(dt) {
  // enemies (each one chases / shoots at the nearest standing player)
  for (const e of G.enemies) if (!e.dead) try {   // 12-03 單隻怪出錯：記錄錯誤；一般怪連錯 3 次就移除（不給獎勵），Boss 只跳過這一格
    G.P = nearestPL(e) ?? G.ME;
    const wsh = G.room.wrapY && anomShift(e, G.P);   // 12-15 無限迴廊：往繞邊界比較近的那邊追
    updateEnemy(e, (blessOn("sands") ? dt * DATA.trial.sands : dt) * (G.room.anom ? anomK(e) : 1));
    if (wsh) anomUnshift(e);   // 12-05 時之沙：敵人整體變慢
    if (!e.dead && e.spawn <= 0 && e.d.touch) for (const p of G.PL) if (p.pet && here(p) && dist(e, p.pet) < e.r + p.pet.r && (p.pet.inv ?? 0) <= 0) { petHurt(p, e.d.touch); p.pet && (p.pet.inv = 0.6); }
    // 12-01 藍量模式：沒 MP 的玩家碰到怪＝衝撞；翻滾中撞 ×2
    // 12-03 主人：衝撞改良——先算衝撞再算接觸傷害；撞中後 ram.inv 秒不吃接觸傷害、把怪撞飛（Boss 不飛）、回 ram.mp 點 MP
    if (G.R.mana && !e.dead && e.spawn <= 0) for (const p of alivePL()) if ((p.mp ?? 0) < 1 + DATA.mana.ram.mp && dist(e, p) < e.r + p.r + 2) {
      e.ramT = e.ramT || {}; if ((e.ramT[p.id] ?? 0) > G.R.t) continue; const RM = DATA.mana.ram; e.ramT[p.id] = G.R.t + RM.cd;
      const dmg = (RM.base + RM.perDepth * (G.R.depth - 1)) * (p.dmgMul || 1) * (p.rollT > 0 ? RM.rollMul : 1);
      p.ramUntil = G.R.t + RM.inv;
      withP(p, () => { e.ramKill = true; damageEnemy(e, dmg, p.rollT > 0, true); if (!e.dead) e.ramKill = false; G.texts.push({ x: e.x, y: e.y - e.r - 8, t: p.rollT > 0 ? _L("💥 翻滾衝撞！") : _L("衝撞"), c: "#9ad8ff", life: 0.5 }); });
      if (!e.dead && !e.boss) { const d = dist(e, p) || 1; move(e, (e.x - p.x) / d * RM.push, (e.y - p.y) / d * RM.push, "walk"); }
      p.mp = Math.min(p.maxMp, (p.mp ?? 0) + RM.mp);
    }
    if (!e.dead && e.spawn <= 0 && e.d.touch && !e.bh) for (const p of alivePL()) if (!remoteHit(p) && (G.room.wrapY ? wdist(e, p) : dist(e, p)) < e.r + p.r - 2 + (e.reach ?? 0) && !(G.R.mana && (p.ramUntil ?? 0) > G.R.t)) withP(p, () => { if (hurtPlayer(e.d.touch) && !p.down) { if (e.curse) p.curseT = 3; ghostCurse(p, e); } });   // 12-03 衝撞後短暫不吃接觸傷害
  } catch (err) { anaErr("enemy:" + (e.type || "?"), err); e.errN = (e.errN || 0) + 1; if (!e.boss && e.errN >= 3) e.dead = true; }
  G.P = G.ME;
  // 12-03 主人：藍量模式房間藍晶——戰鬥房打超過 crystal.every 秒，有人 MP 偏低就在房裡長出一顆藍晶（每房最多 max 顆）
  if (G.R.mana && !G.room.cleared && G.enemies.some((q) => !q.dead)) {
    const C = DATA.mana.crystal; G.room.mpT = (G.room.mpT ?? 0) + dt;
    if (G.room.mpT >= C.every && (G.room.mpN ?? 0) < C.max && alivePL().some((p) => (p.mp ?? 0) < C.need)) {
      G.room.mpT = 0;
      for (let k = 0; k < 40; k++) { const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4)); if (hits(x, y, 14, "player") || G.enemies.some((q) => !q.dead && Math.hypot(q.x - x, q.y - y) < 80)) continue;
        G.room.mpN = (G.room.mpN ?? 0) + 1; G.pickups.push({ kind: "mp", crystal: true, n: C.n, x, y, r: 13 }); burst(x, y, "#4a8aff", 16); G.texts.push({ x, y: y - 30, t: _L("🔷 地上長出了藍晶！"), c: "#9ac8ff", life: 1.6 }); break; }
    }
  }
  // keep enemies from stacking
  for (let i = 0; i < G.enemies.length; i++) for (let j = i + 1; j < G.enemies.length; j++) {
    const a = G.enemies[i], b = G.enemies[j]; if (a.dead || b.dead) continue;
    const mn = a.r + b.r;
    if (Math.abs(a.x - b.x) >= mn || Math.abs(a.y - b.y) >= mn) continue;
    const d = dist(a, b);
    if (d > 0 && d < mn) { const push = (mn - d) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; if (!a.boss) move(a, -ux * push, -uy * push, "walk"); if (!b.boss) move(b, ux * push, uy * push, "walk"); }
  }
  G.enemies = G.enemies.filter((e) => !e.dead);
  if (!G.room.cleared && !G.enemies.length && (G.room.curse || G.room.waves) && G.room.wave < (G.room.waves || 3)) { G.room.wave++; spawnWave(G.room, G.room.wave); banner(_L`${G.room.waves ? "⟁" : "☠"} 第 ${G.room.wave} / ${G.room.waves || 3} 波`); SFX.door(); }   /* 12-15 失序世界最後一間也是好幾波 */
  if (!G.room.cleared && !G.enemies.length) {
    G.room.cleared = true; SFX.door(); loreRoomCleared(G.room); if (G.room.type === "normal") coach("door", _L("💡 門開了：走到門口去下一間，右上角小地圖看得到還沒去過的房間")); for (const q of alivePL()) playFx(q.skin, "clear", q.x, q.y); if (G.room.curse) stAdd("curse");
    for (const q of G.PL) if (q.pet) q.pet.hp = Math.min(q.pet.maxHp, q.pet.hp + Math.ceil(q.pet.maxHp / 2));
    if (G.R.mana && G.room.type !== "start") for (const q of alivePL()) { q.mp = Math.min(q.maxMp, (q.mp ?? 0) + DATA.mana.room); G.texts.push({ x: q.x, y: q.y - 34, t: _L`+${DATA.mana.room} MP（清房）`, c: "#7ab8ff", life: 1 }); }   // 12-01
    trialCleared(G.room);   // 12-05 試煉之間
    G.variety?.offer();
    armRoomClear();   // 12-13 苔石守衛兩件：清房回血
    if (G.room.type === "normal") farmSeedRoll(false);   // 12-18 田園：清房有機率掉種子
    if (G.room.curse) { const n = Math.round(3 * G.R.mult); G.R.crystals += n; G.pickups.push({ kind: "chest", x: VW / 2, y: VH / 2 - 30, r: 22 }); G.texts.push({ x: VW / 2, y: VH / 2 - 70, t: _L`詛咒解除！+${n}💎`, c: "#d8a8ff", life: 2 }); banner(_L("☠ 詛咒房完成！打開寶箱")); }
    if (G.room.type === "normal" && Math.random() < 0.3) G.pickups.push({ kind: Math.random() < 0.5 * DF().heal * (G.R.healMul ?? 1) ? "heartsmall" : "coin", x: VW / 2, y: VH / 2, r: 9 });
    const sr = stageRelic(); if (sr && (G.R.endless || !hasRelic(sr)) && G.room.type === "normal" && Math.random() < 0.15) { G.pickups.push({ kind: "relic", id: sr, x: VW / 2, y: VH / 2 - 40, r: 16 }); banner(_L`${DATA.relics[sr].icon} 地上出現了「${DATA.relics[sr].name}」！`); }
    if (DF().roomRelic && G.room.type === "normal" && Math.random() < DF().roomRelic) { const rid = G.R.relicDeck.draw(G.R.rng, relicExclude()); if (rid && DATA.relics[rid]) { G.pickups.push({ kind: "relic", id: rid, x: VW / 2 - 40, y: VH / 2 + 30, r: 16 }); burst(VW / 2 - 40, VH / 2 + 30, "#ffe14a", 18); } }   // 12-03 究極簡單：清房掉遺物
    for (const [aid, A] of Object.entries(DATA.artifacts)) if (G.room.type === "normal" && !G.PL.some((q) => q.weapons.includes(aid)) && !G.pickups.some((q) => q.id === aid) && Math.random() < A.drop) { G.pickups.push({ kind: "weapon", id: aid, x: VW / 2 + 40, y: VH / 2 - 40, r: 16 }); burst(VW / 2 + 40, VH / 2 - 40, "#ff3a3a", 40); G.shake = Math.max(G.shake, 6); banner(_L`✦ 傳說中的神器出現了：${DATA.weapons[aid].name}！`); break; }   // 12-02 神器：清房時極低機率出現
  }
  // co-op: downed players get back up 1.5 s after the room is clear
  if (G.room.cleared && !G.enemies.length) for (const p of G.PL) if (p.down && here(p) && (p.downT = (p.downT ?? 0) + dt) > 1.5) { p.down = false; p.downT = 0; p.hp = Math.ceil(p.maxHp / 2); p.inv = 2; G.texts.push({ x: p.x, y: p.y - 30, t: _L`✚ ${p.name} 復活`, c: "#7affc8", life: 1.6 }); SFX.pick(); }
  // bullets
  const sprout = (b) => { if (!b.seed || G.room.cleared || Math.random() >= b.seedP) return; const sc = G.enemies.filter((q) => !q.dead && q.type === b.seed).length; if (sc >= DATA.status.sproutCap || G.enemies.length >= 14 || hits(b.x, b.y, 9, "walk")) return; const s = addEnemy(b.seed, b.x, b.y, Math.random, { noElite: true }); s.spawn = 0.5; burst(b.x, b.y, "#7ad45a", 8); };   // 11-30
  const shots = G.bullets;
  for (const b of shots) {
    // bossDown 在迴圈中清空敵彈時，舊迭代器仍指向原陣列。已清掉的子彈不能再命中或發芽。
    if (b.own === "e" && shots !== G.bullets) continue;
    const bdt = (b.own === "e" && blessOn("sands") ? dt * DATA.trial.sands : dt) * (G.room.anom ? anomK(b) : 1);   // 12-15 失序世界：時間區   // 12-05 時之沙：敵人子彈變慢（射程不變）
    b.life -= bdt; G.P = b.pp ?? G.ME; if (b.life <= 0 && b.own === "e") { sprout(b); continue; }
    if (b.portal && b.life <= 0) { makePortal(b.x, b.y, b.pp); continue; }   /* 12-04 傳送槍：飛到盡頭開門 */
    if (b.bhole && b.life <= 0) { makeBhole(b.x, b.y, b.pp); continue; }   /* 12-05 引力干涉炮：飛到盡頭開黑洞 */
    if (b.wall && b.life <= 0) { makeWall(b.x, b.y); continue; }   /* 12-07 違建槍：飛到盡頭蓋牆 */
    if (b.orb) orbStep(b, bdt);   /* 12-07 遺物「環星儀」：繞著玩家轉（下面照常算撞牆、打怪）；12-09 幽幽之王吸收後它的子彈也會繞著它轉 */
    if (b.homing && b.own === "p" && !b.orb) {
      let t = null, bestSq = 260 * 260;
      for (const e of G.enemies) {
        if (e.dead || e.spawn > 0) continue;
        const d2 = distSq(b, e);
        if (d2 < bestSq && !b.hit.has(e)) { bestSq = d2; t = e; }
      }
      if (t) { const want = Math.atan2(t.y - b.y, t.x - b.x), cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy); let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); const na = cur + clamp(d, -b.homing * dt, b.homing * dt); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }
    const nx = b.x + b.vx * bdt, ny = b.y + b.vy * bdt;
    const tx = Math.floor(nx / T), ty = Math.floor(ny / T);
    if (b.homing && b.own === "e" && !b.orb) { let t = null, bd = 900; for (const q of G.PL) { if (q.down || !here(q)) continue; const d = dist(b, q); if (d < bd) { bd = d; t = q; } } if (t) { const want = Math.atan2(t.y - b.y, t.x - b.x), cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy); let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); const na = cur + clamp(d, -b.homing * dt, b.homing * dt); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }   // 11-30 幽幽之王的追蹤彈
    if (b.wall && solidAt(tx, ty, "bullet")) { b.life = 0; const own = iceAt(tx, ty); if (own?.kind === "pwall") makeWall(nx, ny); else makeWall(b.x, b.y); continue; }   /* 12-07 違建槍：打到牆就蓋在牆前面那一格；打到自己蓋的牆＝補強 */
    if (b.bhole && solidAt(tx, ty, "bullet")) { b.life = 0; makeBhole(b.x, b.y, b.pp); continue; }   /* 12-05 引力干涉炮：打到牆開黑洞 */
    if (b.portal && solidAt(tx, ty, "bullet")) { b.life = 0; makePortal(b.x, b.y, b.pp); continue; }   /* 12-04 傳送槍：打到牆／掩體開門（用撞牆前的位置） */
    if ((!(b.phase && b.own === "e") || G.room.grid[ty]?.[tx] === 6) && solidAt(tx, ty, "bullet")) {   /* 12-04 穿牆彈也會被 Boss 房掩體擋下 */
      if (G.room.grid[ty]?.[tx] === 2 && b.own === "p") { const k = tx + "," + ty; G.room.crateHp[k] = (G.room.crateHp[k] ?? 6) - b.dmg; if (G.room.crateHp[k] <= 0) breakCrate(tx, ty); }
      if (b.own === "e") { const pw = iceAt(tx, ty); if (pw?.kind === "pwall") { pw.hp -= 1; burst(nx, ny, "#e88464", 3); if (pw.hp <= 0) { pw.life = 0; pw.gone = true; burst(tx * T + 20, ty * T + 20, "#e88464", 14); G.texts.push({ x: tx * T + 20, y: ty * T - 6, t: _L("被打垮了"), c: "#ffcf6a", life: 0.8 }); } } }   /* 12-07 違建槍的牆：敵人子彈每打一下扣 1 */
      if (b.own === "p") { const iw = iceAt(tx, ty); if (iw && iw.kind === "icewall") { iw.hp -= b.dmg; if (iw.hp <= 0) { iw.life = 0; burst(tx * T + 20, ty * T + 20, "#bfefff", 12); } } }   // 12-07 玩家子彈打得碎二王的冰牆
      if (b.orb && b.bounce > 0) { b.bounce--; b.orb.w *= -1; continue; }   /* 12-07 環繞的子彈＋回彈彈簧：撞牆就反過來轉 */
      if (b.bounce > 0) { b.bounce--; if (b.own === "p") b.bounced = 1; if (solidAt(Math.floor(nx / T), Math.floor(b.y / T), "bullet")) b.vx *= -1; else b.vy *= -1; continue; }
      b.life = 0; if (b.own === "e") sprout(b); if (b.blast) explode(b.x, b.y, b.blast, b.dmg * 0.8, false, b.wid); else burst(b.x, b.y, b.color, 4); continue;
    }
    b.x = nx; b.y = ny;
    if(b.own==="e")for(const p of G.PL)if(here(p))G.variety?.pass(b,p);
    if (G.room.anom) anomBullet(b);   // 12-15 失序世界：迴廊換邊、裂縫轉彎
    if (b.own === "p") {
      for (const e of G.enemies) {
        if (e.dead || e.spawn > 0) continue;
        if ((G.room.wrapY ? wdist(e, b) < e.r + b.r : hitCircle(e, b, e.r + b.r)) && !b.hit.has(e)) {   /* 12-15 無限迴廊：隔著上下邊界也打得到 */
          b.hit.add(e);
          if (b.bhole) { b.life = 0; artHit(e, G.P); makeBhole(b.x, b.y, b.pp); break; }   /* 12-05 引力干涉炮：打到敵人開黑洞，不受傷 */
          if (b.wall) { b.life = 0; artHit(e, G.P); makeWall(b.x, b.y); break; }   /* 12-07 違建槍：打到敵人就蓋在牠那一格（牆好了會把牠推開），不受傷 */
          if (b.portal) { b.life = 0; artHit(e, G.P); makePortal(b.x, b.y, b.pp); break; }   /* 12-04 傳送槍：打到敵人開門，不受傷 */
          if (b.blast) { explode(b.x, b.y, b.blast, b.dmg, false, b.wid); b.life = 0; break; }
          damageEnemy(e, b.dmg, b.crit, true, b);
          if (G.R.modRun && !b.modB && (b.pp ?? G.ME) === G.ME) modFire("bhit", { who: "player", e, dmg: b.dmg });   /* 12-04 積木模組「我的子彈打中敵人時」（模組自己射的子彈不算，避免連鎖） */
          const hsOk = performance.now() - (G.hsLast || 0) > 150; if (hsOk) G.hsLast = performance.now();   /* 12-05 F050 大陸玩家：移速忽快忽慢＝連射時每一發命中都進慢動作，整個遊戲（含玩家）一直被拖慢 → 玩家不吃停頓（15_main slowK），停頓最多每 0.15 秒一次 */ if (!CTRL.feel) { if (hsOk) G.hitstop = Math.max(G.hitstop, 0.015); } else { const F = DATA.feel.hit; if (hsOk || b.crit) G.hitstop = Math.max(G.hitstop, b.crit ? F.critStop : F.stop); G.shake = Math.max(G.shake, F.shake * (b.crit ? 2 : 1)); burst(b.x, b.y, b.crit ? "#ffd25a" : "#fffbe0", b.crit ? F.spark * 2 : F.spark); if (b.crit) burst(b.x, b.y, "@crit", 1); e.pop = F.pop;
            { const now = performance.now(); if (now - (G.hitSndT ?? 0) > 45) { G.hitSndT = now; beep(b.crit ? 900 : 520, 0.035, "square", 0.03, -300); } }   /* 12-03 打擊感：爆擊多停一下＋小擊退（每隻怪 0.15 秒最多推一次，免得連射把怪推到動不了） */
            if (!e.dead && (e.knT ?? 0) <= G.R.t) { e.knT = G.R.t + 0.15; const sp = Math.hypot(b.vx, b.vy) || 1, k = e.boss ? F.bossKnock : e.elite ? F.eliteKnock : F.knock; if (k > 0) move(e, b.vx / sp * k, b.vy / sp * k, e.d?.ghost ? "ghost" : "walk"); } }
          if (b.chain > 0) { let from = e, dmg = b.dmg * 0.7; const done = new Set([e]); for (let c = 0; c < b.chain; c++) { let nxt = null, bd = 170; for (const q of G.enemies) { if (q.dead || q.spawn > 0 || done.has(q)) continue; const d = dist(from, q); if (d < bd) { bd = d; nxt = q; } } if (!nxt) break; done.add(nxt); G.lines.push({ x0: from.x, y0: from.y, x1: nxt.x, y1: nxt.y, life: 0.18, c: b.color }); damageEnemy(nxt, dmg, false, true, b); from = nxt; dmg *= 0.8; } }
          if (b.pierce-- <= 0) { b.life = 0; break; }
        }
      }
    } else if (!petHit(b)) for (const q of G.PL) { if (q.down || remoteHit(q) || !here(q)) continue; if (G.room.wrapY ? wdist(q, b) < q.r + b.r - 3 : hitCircle(q, b, q.r + b.r - 3)) { bulletHitPlayer(q, b); break; } }
  }
  G.P = G.ME;
  compactLive(G.bullets);
  if (G.bullets.length > 600) { let over = G.bullets.length - 600; G.bullets = G.bullets.filter((b) => !(over > 0 && b.own === "p" && over-- > 0)); }   // 12-03 防手機卡：玩家子彈太多時刪最舊的
  // pickups
  for (const it of G.pickups) {
    if (!validPickup(it)) { if (it) it.gone = true; continue; }   // 舊存檔中失效的武器／遺物／祝福
    if (it.kind === "safe") { it.t -= dt; if (it.t <= -0.3) it.gone = true; continue; }
    if (it.kind === "nuke") { it.t -= dt; if (it.t <= 0) { it.gone = true; G.shake = 20; burst(VW / 2, VH / 2, "#ff5a3a", 60); SFX.boom(); const zones = G.pickups.filter((q) => q.kind === "safe"); for (const p of alivePL()) if (!zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) < z.r)) withP(p, () => { p.inv = 0; hurtPlayer(2); }); } continue; }
    if (it.kind === "fuse") {
      it.t -= dt; if (it.t > 0) continue; it.gone = true;
      G.shake = 22; burst(it.x, it.y, "#ffb04a", 60); SFX.boom(); G.fade = Math.max(G.fade, 0.12);
      let n = 0; for (const e of G.enemies) { if (e.dead || e.spawn > 0 || Math.hypot(e.x - it.x, e.y - it.y) > it.r + e.r) continue; burst(e.x, e.y, "#ff8a3a", 14); damageEnemy(e, e.boss ? e.maxHp * DATA.items.bomb.bossPct : (e.hp + (e.shield ?? 0)) * 3 + 999, false, true, { fork: true, item: true }); n++; }   // 11-30 只炸紅圈內
      for (const q of alivePL()) if (Math.hypot(q.x - it.x, q.y - it.y) < it.r + q.r) withP(q, () => hurtPlayer(2, "env"));
      G.texts.push({ x: it.x, y: it.y - 30, t: _L`💥 炸到 ${n} 隻`, c: "#ffb04a", life: 1.2 });
      continue;
    }
    if (it.kind === "ebomb") { it.t -= dt; if (it.t <= 0) { it.gone = true; G.shake = Math.max(G.shake, 7); burst(it.x, it.y, "#ff8a3a", 26); burst(it.x, it.y, "#ffd25a", 10); SFX.boom();
      for (const p of alivePL()) if (Math.hypot(p.x - it.x, p.y - it.y) < it.r + p.r) withP(p, () => { if (hurtPlayer(it.dmg) && !p.down && it.burn && !p.lavaImmune) { if (!(p.burnT > 0)) p.burnTick = 1.1; p.burnT = Math.max(p.burnT ?? 0, it.burn); G.texts.push({ x: p.x, y: p.y - 34, t: _L("🔥 灼燒！翻滾可以滅火"), c: "#ff8a3a", life: 1.2 }); } });
      for (let ty = Math.floor((it.y - it.r) / T); ty <= Math.floor((it.y + it.r) / T); ty++) for (let tx = Math.floor((it.x - it.r) / T); tx <= Math.floor((it.x + it.r) / T); tx++) if (G.room.grid[ty]?.[tx] === 2) breakCrate(tx, ty); } continue; }   // 11-30 怪物的延遲炸彈
    if (it.kind === "warn") { it.t -= dt; if (it.t <= 0) { it.gone = true; if (it.lava) for (const p of alivePL()) if (!p.lavaImmune && p.rollT <= 0 && Math.hypot(p.x - it.x, p.y - it.y) < it.r + p.r) p.burnT = Math.max(p.burnT ?? 0, 2.5); if (it.lava) { const tx = Math.floor(it.x / T), ty = Math.floor(it.y / T); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) addTemp(tx + dx, ty + dy, "lava", 0, 2.5); } explode(it.x, it.y, it.r, 0, it.lava ? "lava" : true); } continue; }
    G.P = nearestPL(it) ?? G.ME; if (G.P.down) continue;
    const d = dist(G.P, it);
    // 12-06 主人（日本實況主建議）：清完房間金幣一律自動吸過來；金幣磁鐵改成戰鬥中也會吸
    if ((it.kind === "coin" || it.kind === "crystal" || it.kind === "mp" || (it.pull && it.kind === "heartsmall")) && (G.P.magnet || d < 90 || it.kind === "crystal" || it.kind === "coin" || it.pull) && (!locked() || it.pull || ((G.P.magnet || (G.P.en_lure && d<90*(1+G.P.en_lure))) && it.kind === "coin"))) { const a = Math.atan2(G.P.y - it.y, G.P.x - it.x), s = G.P.magnet ? 420 : 300; it.x += Math.cos(a) * s * dt; it.y += Math.sin(a) * s * dt; }
    if (it.kind === "altar" && !it.used && d >= G.P.r + it.r) it.hold = 0;   // 12-02 離開祭壇就重來
    if (it.kind === "trialgo" && !it.gone) { if (d < G.P.r + it.r) { it.hold = (it.hold ?? 0) + dt; if (it.hold >= DATA.trial.hold) trialAccept(it); } else it.hold = Math.max(0, (it.hold ?? 0) - dt * 2); continue; }   // 12-05 試煉法陣
    if (d < G.P.r + it.r) {
      if (it.kind === "coin") { for (const q of G.PL) q.coins++; it.gone = true; SFX.coin(); stAdd("coins"); }   // 12-06 主人：聯機不搶金幣——誰撿到，全隊每人各 +1（各自的錢包，跟單人一樣多）
      else if (it.kind === "lore") { it.gone = true; loreGain(it.id, true); }
      else if (it.kind === "armor") { it.gone = true; G.texts.push({ x: it.x, y: it.y - 30, t: "🛡 " + armName(it.id), c: DATA.gear.sets[String(it.id).split(".")[0]]?.col ?? "#fff", life: 1.4 }); SFX.pick(); }   // 12-13 掉落時已經存進帳號，這裡只是撿起來的動畫
      else if (it.kind === "crystal") { G.R.crystals += it.n * G.R.mult; it.gone = true; G.texts.push({ x: it.x, y: it.y - 20, t: `+${Math.round(it.n * G.R.mult)}💎`, c: "#7ae8ff", life: 1 }); SFX.pick(); }
      else if (it.kind === "heartsmall" && (G.P.hp < G.P.maxHp || (G.P.overheal > 0 && (G.P.shield || 0) < (G.P.maxShield || 0) + DATA.amp.overheal.cap * G.P.overheal))) { healP(G.P, 1); it.gone = true; SFX.pick(); }   /* 12-07 溢血護盾：滿血也撿得起來，變成護盾 */
      else if (it.kind === "mp" && (G.P.mp ?? 0) < G.P.maxMp) { const got = Math.min(it.n, G.P.maxMp - G.P.mp); G.P.mp += got; it.gone = true; G.texts.push({ x: it.x, y: it.y - 20, t: `+${Math.round(got)} MP`, c: "#7ab8ff", life: 0.9 }); SFX.pick(); }   // 12-01
      else if (it.kind === "spring" && !it.used) { it.used = true; for (const q of G.PL) if (!q.down) q.mp = q.maxMp; stAdd("springs"); burst(it.x, it.y, "#7ab8ff", 30); banner(_L("💧 喝了魔力泉，MP 全滿！")); SFX.pick(); }   // 12-01
      else if (it.kind === "altar" && !it.used) { it.hold = (it.hold ?? 0) + dt; if (it.hold >= DATA.altar.hold) { it.used = true; it.hold = 0; G.R.altar = G.R.depth; burst(it.x, it.y, "#ff3a4a", 40); burst(it.x, it.y, "#ffd25a", 16); G.shake = Math.max(G.shake, 8); G.fade = Math.max(G.fade, 0.1); SFX.boom(); banner(_L("☠ 你接受了貪婪的詛咒：這層怪物更強，Boss 結晶 ×2！")); } }   // 12-02 貪婪祭壇（只有房主在算，客人看快照）
      else if (it.kind === "bombitem") { it.gone = true; G.pickups.push({ kind: "fuse", x: it.x, y: it.y, r: DATA.items.bomb.r, t: DATA.items.bomb.fuse }); banner(_L("💣 炸彈點燃了！紅圈內的怪會被炸，你快離開紅圈！")); beep(300, 0.2, "square", 0.05, 400); }
      else if (it.kind === "magnetitem") { it.gone = true; let n = 0; for (const q of G.pickups) if (["coin", "crystal", "heartsmall", "mp"].includes(q.kind)) { q.pull = true; n++; } G.texts.push({ x: G.P.x, y: G.P.y - 30, t: _L`🧲 吸取 ${n} 個`, c: "#7ad0ff", life: 1 }); SFX.pick(); }
    }
  }
  G.P = G.ME;
  tickDrones(dt);
  portalTick(dt);   /* 12-04 傳送槍 */
  bholeTick(dt);   /* 12-05 引力干涉炮 */
  if (!G.sub) modTick(dt);   // 12-03 積木模組
  if (!G.R || !G.ME) return;   /* 12-04 測試發現：模組局打完 modEnd 會把 G.R／G.ME 清掉，這一格後面的程式不能再跑（以前會噴 TypeError） */
  if (G.room.cleared && G.room.lore && !G.room.lore.placed && !G.room.lore.tgt) loreRoomCleared(G.room);   // story note for a room cleared any way
  G.room.items = G.pickups = G.pickups.filter(validPickup);
  if(G.R.sys&&G.room.bossLoot)G.restoreChests?.();
  // fx
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
  compactLive(G.parts); if (G.parts.length > 600) G.parts.splice(0, G.parts.length - 600);
  for (const t of G.texts) { t.life -= dt; t.y -= 30 * dt; } compactLive(G.texts);
  if (G.sub) return;   // 12-05 在算別間：畫面抖動、提示字只跟房主自己那間
  G.shake = Math.max(0, G.shake - 40 * dt); if (!G.ftl || G.bannerTxt === G.ftlBn) G.bannerT -= dt; /* 12-06 大關標題播放時，其他橫幅先等它播完 */ G.fade = Math.max(0, G.fade - dt);
  updateHint(nearItem());
}
let hintColor = "";
function updateHint(hint) {
  if(!hint&&G.rig?.near(G.ME)){ $("bUse").classList.add("on"); updateUiText($("hintTxt"),isTouch?_L("互動騎乘霜狼"):_L("E · 騎乘霜狼"));return;}
  $("bUse").classList.toggle("on", !!hint);
  const rarity = hint && itemRarity(hint), el = $("hintTxt"), color = rarity ? rarity.col : "";
  updateUiText(el, hint ? (rarity ? _L`【${rarity.tag}】` : "") + itemLabel(hint) + (isTouch ? _L("　按「互動」") : _L("　按 E")) : "");
  if (color !== hintColor) { el.style.borderColor = color; hintColor = color; }
}
function itemLabel(it) {
  const pr = it.price ? _L`　💰${it.price}` : "";
  if (it.kind === "weapon" && DATA.weapons[it.id]?.artifact) { const w = DATA.weapons[it.id]; return _L`✦ ${w.name}：${w.desc}（${w.note}）${pr}`; }   // 12-02 神器
  if (it.kind === "weapon") { const w = DATA.weapons[it.id], tag = w.laser ? _L("瞬發激光、穿透整條直線") : w.shuriken ? _L`穿牆、${w.dur} 秒內每 ${w.zap} 秒電擊 ${w.zapN} 個敵人` : w.orbit ? _L`${w.orbs} 顆光球環繞 ${w.dur} 秒、可擋子彈、換武器也持續` : w.melee ? _L("近戰、可斬斷子彈") : w.chain ? _L`連鎖 ${w.chain} 個敵人` : w.spinup ? _L("越射越快") : w.ignite ? _L("點燃敵人") : w.chill ? _L("命中緩速") : w.bounceW ? _L`反彈 ${w.bounceW} 次` : w.pierce ? _L`穿透 ${w.pierce}` : ""; return _L`${it.trialQuit ? _L("⚔ 拿走＝結束試煉：") : ""}${w.name}（傷害 ${w.dmg}×${w.count}、射速 ${w.rate}${tag ? _L("、") + tag : ""}）${pr}`; }
  if (it.kind === "relic") return _L`${DATA.relics[it.id].icon} ${DATA.relics[it.id].name}：${DATA.relics[it.id].desc}${pr}`;
  if (it.kind === "heart") return _L`回復 2 點生命${pr}`;
  if (it.kind === "chest") return _L("寶箱：三選一遺物");
  if (it.kind === "bless") { const B = DATA.trial.bless[it.id]; return B ? _L`${B.icon} ${B.name}：${B.desc}（全隊，到下一層結束）` : ""; }   // 12-05 試煉之間
  if (it.kind === "reroll") {
    const now = rerollCost(), next = rerollCost({rerollN: (G.room.rerollN ?? 0) + 1});
    const coins = G.P.coins - now.coins, crystals = Math.floor(G.R.crystals - now.crystals);
    const balance = coins < 0 || crystals < 0 ? _L`還缺 💰${Math.max(0, -coins)} 💎${Math.max(0, -crystals)}` : _L`剩餘 💰${coins} 💎${crystals}`;
    return _L`刷新 💰${now.coins} 💎${now.crystals}　${balance}　下次 💰${next.coins} 💎${next.crystals}`;
  }
  if (it.kind === "npc") { const L = npcLines(it.id); return it.id === "xh" ? _L("🔒 鎖匠學徒 小禾：說話") : it.id === "cat" ? _L("🐱 麻糬：摸摸看") : _L`${L?.who ?? _L("鄰居")}：聊天`; }
  if (it.kind === "portal" && G.R.sys) return sysPortalTxt();   // 12-09
  if (it.kind === "portal") return riftAvail() && !G.R.sys ? (G.R.endless ? _L("傳送門：撤離、繼續深入或進入失序世界") : _L("傳送門：通關或進入失序世界")) : G.R.floor === 3 && G.R.ghostAt !== G.R.depth ? (G.R.endless ? _L("傳送門：撤離、繼續深入或挑戰幽幽之王") : _L("傳送門：通關或挑戰幽幽之王")) : !G.R.endless && G.R.floor >= 3 ? _L("離開深淵（通關）") : _L("傳送門：撤離或繼續深入");
  return "";
}


// 月影苔庭．神器。固定像素圖只依有限的相位製作，不依賴遊戲亂數，也不佔用命中粒子。
const artifactFX = (() => {
  const { cos, sin, PI, floor, round, abs, max, min, sqrt } = Math;
  const dim = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const quiet = () => !!(CTRL.dimFlash || dim?.matches);
  const sparse = () => G.lowFx || (G.fxDetail??G.particleTier) === 0 || quiet();
  const count = (n) => sparse() ? Math.ceil(n / 3) : G.particleTier === 1 ? Math.ceil(n * .67) : n;
  const clock = () => G.R?.t || 0;
  const unit = x => min(1, max(0, x));
  const ease = x => 1 - (1 - unit(x)) ** 3;
  const phase = (t, n) => floor(max(0,t) * (quiet() ? 4 : G.lowFx ? 8 : 16)) % n;
  const ink = "#170f28", brass = "#a76435", gold = "#ffca66", sun = "#fff4bb", ice = "#defffc";
  const violet = [ink,"#27134e","#4c2384","#8245d4","#bb84ff","#fac9ff","#fff4ea"];
  const sky = [ink,"#0e2553","#22459b","#3577db","#40cff4","#9affff",ice];
  const fire = [ink,"#491735","#a8353d","#eb6332","#ffa336","#ffdd71",sun];
  const mint = [ink,"#0b3237","#107060","#1eb694","#69f3c3","#befec5",sun];
  const frames = new Map();
  function tile(key, width, height, paint) {
    let sheet = frames.get(key);
    if (!sheet) {
      sheet = document.createElement("canvas"); sheet.width = width; sheet.height = height;
      const c = sheet.getContext("2d");
      c.translate(width / 2, height / 2); c.imageSmoothingEnabled = false;
      paint(c); frames.set(key, sheet);
    }
    return sheet;
  }
  function stamp(c, sheet, x, y) {
    c.drawImage(sheet, round(x) - sheet.width / 2, round(y) - sheet.height / 2);
  }
  function dot(c, x, y, color, w = 1, h = w) {
    c.fillStyle = color; c.fillRect(round(x), round(y), w, h);
  }
  function oval(c, x, y, rx, ry, color) {
    c.fillStyle = color;
    for (let row = -ry; row <= ry; row++) {
      const dx = round(rx * sqrt(1 - row * row / ((ry + .25) ** 2)));
      c.fillRect(round(x) - dx, round(y) + row, 2 * dx + 1, 1);
    }
  }
  function line(c, x, y, u, v, color, width = 1) {
    const steps = max(1, Math.ceil(max(abs(x-u), abs(y-v)))), bias = floor(width/2);
    c.fillStyle = color;
    for (let i = 0; i <= steps; i++) c.fillRect(round(x+(u-x)*i/steps)-bias, round(y+(v-y)*i/steps)-bias, width, width);
  }
  function star(c, x, y, r, color) {
    const n = max(1, round(r));
    dot(c,x-n,y,color,2*n+1,1); dot(c,x,y-n,color,1,2*n+1);
    if (n > 2) dot(c,x-1,y-1,color,3);
    dot(c,x,y,"#fffdec");
  }
  function jewel(c, x, y, r, p) {
    for (let j = -r; j <= r; j++) {
      const w = floor((r-abs(j))*.78);
      dot(c,x-w,y+j,ink,2*w+1,1);
      if (w) dot(c,x-w+1,y+j,j <= 0 ? gold : brass,2*w-1,1);
      if (w > 1) dot(c,x-w+2,y+j,j < 0 ? p[5] : p[3],2*w-3,1);
    }
    dot(c,x,y-1,p[6],1,2);
  }
  function light(x, y, r, color, a) {
    if (G.bloomK && !G.lowFx && !CTRL.contrast) moonGlow(x,y,r,color,quiet() ? a*.5 : a);
  }
  // 門框的金屬嵌條、彩色玻璃與中央日月符號共用一組像素格。
  function gateFace(c, mode, f) {
    const p = [violet,sky,fire][mode], a = TAU*f/16*(mode === 2 ? -1 : 1);
    oval(c,0,0,20,27,ink); oval(c,0,0,19,26,p[2]);
    oval(c,0,0,18,25,p[4]); oval(c,0,0,17,24,p[6]);
    oval(c,0,0,16,23,p[3]); oval(c,0,0,15,22,p[1]);
    oval(c,0,0,12,19,"#0b0a22");
    for (let i = 0; i < 4; i++) {
      const th = i*PI/2+a;
      for (let j = 0; j < 17; j++) {
        const t = th + j*.075, r = 1-j*.021;
        dot(c,cos(t)*14*r,sin(t)*21*r,p[j<4?4:j<9?3:2],j<4?2:1);
      }
      const b = i*PI/2+a+PI/4;
      star(c,18*cos(b),25*sin(b),2,p[6]);
    }
    for (const d of [-1,1]) {
      for (let j = -1; j <= 1; j+=2) {
        line(c,d*23,j*5,d*16,j*20,ink,4);
        line(c,d*23,j*5,d*16,j*20,brass,2);
        line(c,d*22,j*5,d*15,j*20,gold);
        dot(c,d*15-1,j*20-1,sun,2);
      }
      jewel(c,21*d,0,6,p);
      for (let k = 0; k < 3; k++) {
        const x = 9-k*3, y = 24+k*2;
        dot(c,x-1,d*y,brass,3,2); dot(c,-x-1,d*y,brass,3,2);
        dot(c,x-1,d*y,gold,3,1); dot(c,-x-1,d*y,gold,3,1);
      }
      jewel(c,0,d*28,6,p);
    }
    if (!mode) {
      jewel(c,0,0,8,p);
      dot(c,0,-15,p[5],1,6); dot(c,0,10,p[5],1,6);
    } else if (mode === 1) {
      oval(c,0,0,7,8,p[3]); oval(c,-1,-1,6,7,p[5]);
      oval(c,2,-3,6,7,"#0b0a22"); star(c,4,1,3,sun);
      dot(c,-6,-1,ice,1,4);
    } else {
      for (let j = 0; j < 8; j++) {
        const b = j*PI/4;
        line(c,cos(b)*6,sin(b)*6,cos(b)*(j%2?8:10),sin(b)*(j%2?8:10),gold);
      }
      oval(c,0,0,5,5,p[3]); oval(c,0,0,4,4,gold); oval(c,0,0,2,2,sun);
    }
  }
  function portals() {
    const L = G.portals;
    if (!L?.length) return;
    for (let i = 0; i < L.length; i++) {
      const q=L[i], mode=L.length === 1 ? 0 : i+1, f=phase(q.t,16);
      const p=[violet,sky,fire][mode], g=.22+.78*ease(q.t/.34);
      cx.save(); cx.translate(round(q.x),round(q.y)); cx.imageSmoothingEnabled=false;
      light(0,1,52*g,["134,86,249","42,183,255","255,132,41"][mode],.8);
      oval(cx,0,24,20,4,"#08081880");
      if (!quiet() && q.t < .44) {
        const k = q.t/.44;
        cx.globalAlpha=.68*(1-k); cx.strokeStyle=p[4]; cx.lineWidth=2;
        cx.beginPath(); cx.ellipse(0,0,19+24*k,23+22*k,0,0,TAU); cx.stroke(); cx.globalAlpha=1;
      }
      cx.scale(g,g);
      stamp(cx,tile("gate"+mode+"."+f,64,72,c=>gateFace(c,mode,f)),0,0);
      if(mode && !sparse()) {
        for (const sign of [-1,1]) {
          const t=TAU*f/16*sign;
          for(let j=0;j<8;j++){
            const u=t-j*.047;
            cx.globalAlpha=1-j/8;
            dot(cx,sign*26*cos(u),32*sin(u),j? p[4]:sun,2);
          }
        }
      }
      for (let j=0; j<count(12); j++) {
        const t=(q.t*(quiet() ? .18:.52)+j*.618)%1;
        const x=(j%2?1:-1)*(23+sin(t*PI+j)*6), y=28-62*t;
        cx.globalAlpha=sin(t*PI);
        if(j%4===0) star(cx,x,y,2,p[5]); else dot(cx,x,y,p[4+j%3],j%2+1);
      }
      cx.restore();
    }
  }

  // 引力井。先畫遠側星帶，月蝕遮住後半環，近側金白的亮邊越過黑色中心。
  function eclipse(c, f) {
    const k=f*TAU/24;
    function disk(front) {
      for (let band = 0; band < 6; band++) {
        const r=[61,55,52,48,42,34][band];
        for (let j=0; j<=144; j++) {
          const t=(front?0:PI)+PI*j/144, s=sin(t), x=cos(t)*r;
          const y=s*r*.245-x*.275+(front?-4:0);
          const beat=sin(5*t-k*2+band*.37);
          const col=[violet[2],violet[3],"#e97fea","#ffd688",violet[4],violet[2]][band];
          dot(c,x,y,beat>.72 && band>0 && band<5 ? (band===3?sun:violet[5]) : col,2,band===0?1:3);
        }
      }
    }
    disk(false);
    oval(c,0,0,26,26,violet[2]); oval(c,0,0,24,24,violet[3]);
    oval(c,0,0,23,23,"#fc95e3"); oval(c,0,0,22,22,"#fff4c9");
    oval(c,0,0,21,21,"#8a449e"); oval(c,0,0,20,20,"#080514");
    oval(c,-2,1,17,17,"#03020d");
    for(let j=0;j<5;j++){
      for(let m=0;m<26;m++){
        const t=k+j*TAU/5-m*.033, r=22+m*.31;
        dot(c,cos(t)*r,sin(t)*r,m<6?sun:m<15?"#e386ff":violet[3],m<8?2:1);
      }
    }
    disk(true);
    for (let j=0;j<7;j++){
      const t=TAU*j/7+k, x=cos(t)*51,y=sin(t)*13-x*.275;
      if(sin(t)>0||abs(x)>23)star(c,x,y-3,j%2?2:3,j%2?sun:"#ffd8fb");
    }
  }
  function holes() {
    const B=DATA.weapons.gravcannon.bh;
    for (const h of G.bholes || []) {
      const fade=unit(h.life/.5), size=(.12+.88*ease(h.t/.33))*(.4+.6*fade);
      const t=quiet()?h.t*.32:h.t, f=phase(h.t,24);
      cx.save();cx.translate(round(h.x),round(h.y));cx.imageSmoothingEnabled=false;
      light(0,0,108*size,"128,54,249",.76*fade);
      // 外圈為子彈轉向範圍。內圈刻線才是普通敵人開始受引力的位置。
      cx.globalAlpha=.23*fade;cx.strokeStyle="#b593ff";cx.lineWidth=2;cx.setLineDash([6,9]);cx.lineDashOffset=-t*28;
      cx.beginPath();cx.arc(0,0,B.bulletR,0,TAU);cx.stroke();cx.setLineDash([]);
      for(let j=0;j<24;j++) {
        const a=j*TAU/24, r=B.pull;
        cx.globalAlpha=(j%3 ? .23 : .46)*fade;
        line(cx,cos(a)*r,sin(a)*r,cos(a)*(r-5),sin(a)*(r-5),violet[5]);
      }
      if (!sparse()) {
        // 短促的螺旋光帶由外向內收束，保留大部分地板亮度。
        for (let arm=0;arm<3;arm++) {
          let x0=0,y0=0;
          for(let i=0;i<=30;i++) {
            const u=i/30, a=t*1.7+arm*TAU/3+u*2.6, radius=116-88*u;
            const x=cos(a)*radius,y=sin(a)*radius*.7-x*.22;
            cx.globalAlpha=fade*(.08+.62*u)*(.6+.38*cos(u*9-t*6));
            if(i) line(cx,x0,y0,x,y,arm===1?"#fabbfa":"#be9aff",i<24?1:2);
            x0=x;y0=y;
          }
        }
      }
      const n=count(39);
      for(let j=0;j<n;j++) {
        const l=(j*.618+t*(.57+j%4*.08))%1, r=25+(B.pull-25)*(1-l)**1.6;
        const a=j%3*TAU/3+3.8*l+t*1.4+j*.062;
        cx.globalAlpha=.8*sin(PI*l)*fade;
        const x=cos(a)*r,y=sin(a)*r;
        if(j%6===0)star(cx,x,y,2,"#ffc5f9");
        else {
          line(cx,x,y,cos(a-.045)*(r+4),sin(a-.045)*(r+4),j%2?violet[3]:violet[4]);
          dot(cx,x,y,j%3?violet[5]:gold,2);
        }
      }
      cx.globalAlpha=fade;cx.scale(size,size);
      stamp(cx,tile("well"+f,132,84,c=>eclipse(c,f)),0,0);
      cx.restore();
    }
  }

  // 違建槍。施工前只顯示投影，實牆的暗邊永遠貼著原本的碰撞格。

  function masonry(c) {
    // 女牆頂部留出齒口。錯縫砌磚，正面嵌一塊鉚釘加固的盾牌。
    dot(c,-20,-14,ink,40,34);
    dot(c,-19,-13,"#462033",38,31);
    for(let row=0;row<4;row++) {
      const y=-11+row*7;
      for(let col=-1;col<4;col++) {
        const x=-18+col*12+(row%2)*6, left=max(-18,x), right=min(18,x+11), w=right-left;
        if(w<2)continue;
        const k=(row+col+2)%3;
        dot(c,left,y,["#b74c36","#ce5b3b","#a63e38"][k],w,6);
        dot(c,left,y,"#ffaf64",w-1,1);
        dot(c,left,y+1,"#e77a4c",1,3);
        dot(c,left+1,y+5,"#762b37",w-1,1);
        dot(c,left+1+k,y+2,"#ff9760",1);
      }
    }
    for(const x of [-19,-5,9]) {
      dot(c,x-1,-20,ink,12,8);
      dot(c,x,-19,"#8a3839",10,6);
      dot(c,x,-19,gold,10,2);
      dot(c,x+1,-17,"#e87635",8,2);
      dot(c,x+1,-19,sun,3,1);
    }
    for(const d of [-1,1]) {
      const x=d<0?-19:12;
      dot(c,x,12,ink,7,7);dot(c,x+1,13,brass,5,5);
      dot(c,x+1,13,gold,5,1);dot(c,x+2,14,sun,2);
    }
    for(let row=0;row<14;row++) {
      const w=row<7?7:13-row;
      dot(c,-w-1,row-5,ink,2*w+3,1);
      dot(c,-w,row-5,row<8?gold:brass,2*w+1,1);
      if(w>1 && row>1)dot(c,1-w,row-5,"#602539",2*w-1,1);
    }
    dot(c,-4,-2,fire[4],9,2);dot(c,-1,0,sun,3,5);
    dot(c,-4,-3,sun,2,2);dot(c,3,-3,sun,2,2);
  }
  function wall(t) {
    const w=DATA.weapons.wallgun.wall;
    const hp=t.hp/(t.hp0||w.hp), near=t.life<1.2, warn=t.warn>0;
    cx.save();cx.translate((t.tx+.5)*T,(t.ty+.5)*T);cx.imageSmoothingEnabled=false;
    if(warn) {
      const k=unit(1-t.warn/w.warn), scan=round(18-36*k);
      dot(cx,-19,-19,"#ec852641",38);
      for(const d of [-1,1])for(const e of [-1,1]){
        line(cx,19*d,19*e,11*d,19*e,sun,2);
        line(cx,19*d,19*e,19*d,11*e,gold,2);
      }
      for(let r=0;r<4*k;r++)dot(cx,-15,15-9*r,"#ffc987a6",31,1);
      dot(cx,-18,scan,sun,37,2);
      for(let i=0;i<3;i++)dot(cx,-6+i*5,4-i*4,gold,4,4);
      light(0,scan,21,"255,157,47",.52);
    } else {
      const age=w.life-t.life, seal=1-unit(age/.44);
      oval(cx,0,18,21,5,"#0d081785");
      if(near)cx.globalAlpha=quiet() ? .81:.82+.15*cos(t.life*PI*4);
      stamp(cx,tile("brick",44,44,masonry),0,0);
      if (hp<.8) {
        const cracks=[[-12,-11,-8,-5,-11,-2,-6,3],[12,13,7,9,11,3,8,-1],[6,-13,8,-10,4,-5,6,-2]];
        for(let k=0;k<(hp<.3?3:hp<.55?2:1);k++){
          const path=cracks[k];
          for(let j=0;j<6;j+=2)line(cx,path[j],path[j+1],path[j+2],path[j+3],ink,2);
        }
      }
      if (near || seal>0) {
        const a=near?unit(1-t.life/1.2):seal;
        light(0,0,39,"255,120,32",a*.6);
        if(!near)for (const d of [-1,1]) {
          const x=d*23;
          cx.globalAlpha=seal;
          dot(cx,x,-15,gold,1,32);star(cx,x,round(16-seal*32),3,sun);
          line(cx,d*14,20,x,20,gold);line(cx,d*14,-21,x,-21,gold);
        }
        if(!quiet()){
          for(let j=0;j<count(14);j++){
            const k=(j*.618+(near?1.2-t.life:age)*1.8)%1;
            const x=(j%2?-1:1)*(18+sin(PI*k)*9), y=18-(31+j%5*6)*k;
            cx.globalAlpha=sin(k*PI)*a;
            dot(cx,x,y,j%3?gold:sun,2,3);
          }
        }
        cx.globalAlpha=1;
        if(near) {
          dot(cx,-14,-20,fire[2],28,2);
          dot(cx,-14,-20,gold,round(28*unit(t.life/1.2)),2);
        } else {
          const scan=round(-18+seal*36);
          cx.globalAlpha=seal;dot(cx,-15,scan,sun,31,2);star(cx,0,0,5*seal,sun);
        }
      }
    }
    cx.restore();
  }

  // 三種彈頭的亮部止於本體，彈尾沿速度反向延伸，繪製時沿用友方彈幕透明度。
  function bolt(b, kind) {
    const p=kind===1?violet:fire, t=clock(), a=Math.atan2(b.vy,b.vx);
    const alpha=cx.globalAlpha, n=sparse()?8:19;
    cx.save();cx.translate(round(b.x),round(b.y));cx.imageSmoothingEnabled=false;
    light(0,0,25,kind===1?"166,105,255":kind===2?"155,84,255":"255,138,41",.86);
    cx.rotate(a);
    for(let j=n;j>0;j--){
      const l=1-j/(n+1),x=-j*2-4;
      cx.globalAlpha=alpha*sqrt(l);
      if(kind===1) {
        const y=sin(j*.48+t*17)*5;
        dot(cx,x,y,sky[4],3,2);dot(cx,x,-y,gold,3,2);
      }else if(kind===2){
        dot(cx,x,cos(j*.28+t*13)*4,violet[4],4,2);
        dot(cx,x,-sin(j*.31+t*10)*4,"#fa97ec",3,2);
      }else{
        dot(cx,x,-2,p[j%3+2],3,4);dot(cx,x,0,gold,3,1);
        if(j%3===0)dot(cx,x,(j%2?1:-1)*(j*.37+2),gold,3,2);
      }
    }
    cx.globalAlpha=alpha;
    if(kind===1) {
      jewel(cx,0,0,10,p);star(cx,0,0,3,p[6]);
      for(const d of [-1,1])line(cx,-12,7*d,-5,3*d,d<0?sky[5]:gold,2);
    } else if(kind===2) {
      oval(cx,0,0,8,8,ink);oval(cx,0,0,7,7,violet[4]);oval(cx,0,0,5,5,"#100823");
      line(cx,-12,4,11,-4,"#df89ff",3);line(cx,-11,3,10,-4,sun);star(cx,6,-3,2,ice);
    } else {
      dot(cx,-7,-7,ink,14);dot(cx,-6,-6,fire[2],12);dot(cx,-6,-6,gold,12,2);
      dot(cx,-6,-4,fire[3],2,10);dot(cx,4,-4,gold,2,10);
      line(cx,-3,-1,0,-3,sun,2);line(cx,0,-3,3,-1,sun,2);dot(cx,-1,0,gold,3,4);star(cx,5,-5,2,sun);
    }
    cx.restore();
  }

  // 推進器使用真實的起點及落點。地面羅盤與空中翅膀分開畫，人物只位移一次。
  function plume(c, f) {
    const a=TAU*f/12;
    for(const d of [-1,1]) {
      // 各羽片有深藍背緣、青色亮面及一道白色羽軸。
      for(let i=4;i>=0;i--){
        const x0=10+i*1.6, x1=64-i*6;
        const y0=-14+4.2*i, y1=-49+i*13+sin(a+i*.3)*(5-i*.7);
        for(let j=0;j<=x1-x0;j++){
          const u=j/(x1-x0), x=(x0+j)*d;
          const y=y0+(y1-y0)*u+sin(PI*u)*9;
          const w=round((3+sin(PI*u)*6)*(1-u)**.55);
          dot(c,x,y-w-1,sky[1],1,2*w+4);
          dot(c,x,y-w,sky[3],1,2*w+1);
          dot(c,x,y-w,sky[4],1,w+1);
          dot(c,x,y-w,sky[5],1,max(1,round(w*.55)));
          dot(c,x,y-w,ice,1,1);
          if (w>3 && u>.32)dot(c,x,y+2,sky[5]);
        }
      }
      line(c,d*12,-6,d*23,-17,brass,4);line(c,d*12,-8,d*22,-18,gold,2);
      line(c,d*22,-18,d*41,-25,gold,2);line(c,d*22,-19,d*41,-26,sun);
      jewel(c,d*23,-15,7,sky);
      star(c,d*48,-26+sin(a)*5,3,ice);
    }
  }
  function wings(p) {
    if(!(p.jumpT>0))return;
    const t=(p.jumpDur||.7)-p.jumpT, spread=.36+.64*ease(min(t,p.jumpT)/.22);
    const f=phase(t,12);
    cx.save();cx.translate(round(p.x),round(p.y));cx.imageSmoothingEnabled=false;
    light(0,5,57,"42,186,255",.84);
    cx.scale(spread,spread);
    stamp(cx,tile("wing"+f,136,116,c=>plume(c,f)),0,0);
    for(const d of [-1,1]) {
      const x=11*d, length=36+round(5*sin(f*PI/3+d));
      for(let y=0;y<length;y+=2) {
        const k=1-y/length, w=round(6*k);
        const u=x+d*(y*.18+sin(y*.3+f)*1.4);
        dot(cx,u-w,5+y,sky[3],w*2+2,2);
        dot(cx,u-w/2,5+y,sky[5],w+1,2);
        if (y<11)dot(cx,u-1,5+y,sun,3,2);
      }
      if(!sparse())for(let j=0;j<6;j++) {
        const k=(t*3+j*.74)%1;
        dot(cx,x+d*(6+k*(j%4+3)),26+k*25,j%2?sky[5]:gold,2,3);
      }
    }
    cx.restore();
  }
  const flights = new WeakMap();
  function landing(p) {
    const now=clock(), active=p.jumpT>0;
    let last=flights.get(p);
    if(active) {
      if(!Number.isFinite(p.jx1)||!Number.isFinite(p.jy1))return;
      if(!last||last.room!==G.room||last.x!==p.jx1||last.y!==p.jy1){
        last={room:G.room,x:p.jx1,y:p.jy1,end:0};flights.set(p,last);
      }
      last.end=now+p.jumpT;
    }
    if(!last)return;
    const age=now-last.end;
    if(p.down || last.room!==G.room || (!active && (age>.34||age<-.12))) {flights.delete(p);return;}
    const k=active?unit(1-p.jumpT/(p.jumpDur||.7)):1;
    const expand=active?0:ease(max(0,age)/.36);
    const r=active ? 17+12*(1-k) : 17+((DATA.weapons.jetpack.landR??64)-17)*expand;
    cx.save();cx.translate(round(last.x),round(last.y)+10);
    cx.globalAlpha=active ? .82 : unit(1-age/.34);
    light(0,0,r+17,"51,189,255",.7);
    for(let i=0;i<4;i++){
      const a=i*PI/2, s=a+(quiet()?0:k*1.6);
      cx.beginPath();cx.ellipse(0,0,r,r*.62,0,s+.13,s+1.28);
      cx.strokeStyle=sky[4];cx.lineWidth=2;cx.stroke();
      jewel(cx,cos(a)*r,sin(a)*r*.62,4,sky);
    }
    if(active) {
      dot(cx,-5,0,ice,11,1);dot(cx,0,-3,ice,1,7);
      if(!sparse() && Number.isFinite(p.jx0) && Number.isFinite(p.jy0)){
        const dx=p.jx0-last.x,dy=p.jy0-last.y;
        for(let j=1;j<=10;j++){
          const v=1-k+j*.014;
          if(v<1)dot(cx,dx*v,dy*v-sin(v*PI)*DATA.weapons.jetpack.jumpH,sky[j%2?4:5],2);
        }
      }
    }else if(!sparse())for(let j=0;j<12;j++){
      const a=j*TAU/12, d=expand*(26+j%3*12);
      star(cx,cos(a)*d,sin(a)*d*.58-17*sin(expand*PI),j%2?1:2,j%3?sky[5]:gold);
    }
    cx.restore();
  }

  // 掃帚。命中範圍與割彈範圍分開描邊，環星儀只在轉過的地方留下弧光。
  function leaf(x,y,d,i) {
    const p=i%2?mint:fire;
    for(let k=-3;k<=3;k++){
      const z=round(k*d*.63), h=round(2.2-abs(k)*.65);
      dot(cx,x+k,y+z-h,p[2],1,2*h+1);
      dot(cx,x+k,y+z-h,p[4],1,h+1);
      dot(cx,x+k,y+z,p[5]);
    }
  }
  function broom(p, sw, baseR, baseA) {
    if (!p.swingAt) return;
    const data=broomCast.get(p);
    const [aim,r,arc,n]=data || [p.aim,baseR,baseA,1];
    const age=(performance.now()-p.swingAt)/1000;
    const spin=!!p.orbit || p.relics?.includes("orbit");
    const duration=spin?DATA.orbit.spin:.16;
    if(age<0||age>=duration+.15)return;
    const d=sw.dir || ((p.swingN&1)?1:-1), t=unit(age/duration);
    const fade=unit((duration+.15-age)/.19);
    const angle=spin?min(2.3,t*TAU):arc*ease(t);
    const tip=aim+d*(spin?t*TAU:angle-arc/2);
    const steps=sparse()?22:44;
    cx.save();cx.translate(round(p.x),round(p.y));
    for(let side=0;side<n;side++) {
      const a=tip+side*TAU/n;
      function ribbon(scale,thickness,lag,tint,opacity) {
        // 內外緣向尾端收尖。中心留空，不蓋住臉和手持武器。
        cx.globalAlpha=opacity*fade;cx.fillStyle=tint;cx.beginPath();
        for(let j=0;j<=steps*2;j++){
          const v=j/steps, u=v<=1?v:2-v;
          const b=a-d*(u*angle+lag), width=sin(u*PI)**.7;
          const radius=r*(scale-u*.105-(v>1?width*thickness:0));
          cx.lineTo(round(cos(b)*radius),round(sin(b)*radius));
        }
        cx.closePath();cx.fill();
      }
      ribbon(1,.39,0,mint[2],.48);
      ribbon(.96,.21,0,mint[3],.68);
      ribbon(1,.095,0,mint[4],.94);
      ribbon(.997,.033,0,ice,1);
      ribbon(.824,.036,.09,gold,.94);
      if(!sparse())ribbon(.71,.023,.16,mint[5],.82);
      const jmax=count(18);
      for(let j=0;j<jmax;j++){
        const u=(j+.5)/jmax,b=a-d*angle*u;
        const radius=r*((j%3===0?1.06+.1*sin(j):.66+.38*((j*.618)%1))+.11*(1-fade));
        const x=cos(b)*radius,y=sin(b)*radius;
        cx.globalAlpha=fade*(1-u*.5);
        if(j%3===0)leaf(x,y,j%2?d:-d,floor(j/3));
        else star(cx,x,y,j%2?1:2,j%2?mint[4]:gold);
      }
      cx.globalAlpha=fade;
      light(cos(a-angle*d*.4)*r*.9,sin(a-angle*d*.4)*r*.9,51,"80,247,163",.64);
      if(!sparse())star(cx,cos(a)*r,sin(a)*r,4,sun);
    }
    cx.restore();
  }
  return { portals, holes, wall, bolt, wings, landing, broom };
})();
// 僅記住顯示所需的出手方向、半徑、角度與揮擊數，不寫入角色存檔。
const broomCast = new WeakMap();

// 畫面提示只依當下可見的資訊繪製。不預測命中、不改碰撞半徑或封包的傷害欄位。
G.focusFX=(()=>{
  const stride=Math.ceil(VW/24)+2,field=new Uint8Array(stride*(Math.ceil(VH/24)+2));
  let on=false,risk=false,nearby=false;
  const index=(x,y)=>(Math.floor(y/24)+1)*stride+Math.floor(x/24)+1;
  const alpha=(n)=>n===40?.4:n===65?.65:1;
  function begin(){
    field.fill(0);risk=nearby=false;
    const p=G.ME;
    on=!!p&&!p.down&&CTRL.alerts!==false;
    if(!on)return;
    for(const q of G.PL)if(q!==p&&!q.down&&(!q.rm||q.rm===G.room)&&(q.x-p.x)**2+(q.y-p.y)**2<65**2)nearby=true;
    for(const b of G.bullets){
      if(b.own!=="e"||b.x<0||b.x>=VW||b.y<0||b.y>=VH)continue;
      const d=(b.x-p.x)**2+(b.y-p.y)**2;
      if(d>175**2)continue;
      if(d<94**2)risk=true;
      const i=index(b.x,b.y);
      for(let j=i-stride;j<=i+stride;j+=stride){field[j-1]=field[j]=field[j+1]=1;}
    }
    for(const it of G.pickups)if((it.kind==="ebomb"||it.kind==="warn"||it.kind==="fuse")&&
      (it.x-p.x)**2+(it.y-p.y)**2<(it.r+p.r+30)**2)risk=true;
  }
  function dim(x,y){return on&&field[index(x,y)]===1;}
  function opacity(mine,x,y){
    return alpha(mine?CTRL.selfFX:CTRL.teamFX)*(dim(x,y)?.39:1);
  }
  const ink="#160e24";
  function outline(color,w){
    cx.strokeStyle=ink;cx.lineWidth=w+2;cx.stroke();
    cx.strokeStyle=color;cx.lineWidth=w;cx.stroke();
  }
  // 只給逼近的高速彈加尾跡，方向與目前速度一致。冰彈的四角在靜止時也能辨認。
  function trails(){
    if(!on)return;
    const p=G.ME;
    cx.save();cx.lineCap="butt";cx.beginPath();
    let fast=false;
    for(const b of G.bullets){
      if(b.own!=="e")continue;
      const dx=p.x-b.x,dy=p.y-b.y,v=b.vx*b.vx+b.vy*b.vy;
      if(!(v>210*210)||dx*dx+dy*dy>190**2||dx*b.vx+dy*b.vy<=0)continue;
      const s=Math.sqrt(v),start=(b.r*1.3+1)/s,end=start+Math.min(17,s*.036)/s;
      cx.moveTo(b.x-b.vx*start,b.y-b.vy*start);cx.lineTo(b.x-b.vx*end,b.y-b.vy*end);fast=true;
    }
    if(fast)outline(CTRL.contrast?"#fff368":"#ffaf74",1.6);
    cx.beginPath();let frost=false;
    for(const b of G.bullets)if(b.own==="e"&&(b.slow||b.freeze)){
      const x=b.x,y=b.y,r=b.r*1.3+5;
      if((p.x-x)**2+(p.y-y)**2>220**2)continue;
      cx.moveTo(x-r,y);cx.lineTo(x+r,y);cx.moveTo(x,y-r);cx.lineTo(x,y+r);frost=true;
    }
    if(frost)outline("#9ffaff",2);
    cx.restore();
  }
  function hazards(){
    if(!on)return;
    cx.save();cx.lineCap="butt";
    for(const it of G.pickups){
      const safe=it.kind==="safe";
      if(it.gone||(!safe&&it.kind!=="ebomb"&&it.kind!=="warn"&&it.kind!=="fuse"))continue;
      const {x,y,r}=it;
      const fill=safe?1:Math.min(1,Math.max(0,1-it.t/(it.t0||.9)));
      cx.beginPath();cx.arc(x,y,r,0,TAU);
      outline(safe?"#55ffcf":CTRL.contrast?"#fff368":"#ff6454",1.5);
      if(!safe){
        cx.beginPath();cx.arc(x,y,Math.max(1,r-4),-TAU/4,TAU*(fill-.25));
        outline("#ffe39c",2);
      }
      cx.beginPath();
      for(const d of [-1,1]){
        cx.moveTo(x+d*(r-6),y);cx.lineTo(x+d*(r+4),y);
        cx.moveTo(x,y+d*(r-6));cx.lineTo(x,y+d*(r+4));
      }
      outline(safe?"#dffff0":"#fff2cd",2);
    }
    for(const t of G.temps)if(t.kind==="lava"&&t.warn>0&&t.tx>=0){
      const x=t.tx*T+T/2,y=t.ty*T+T/2;
      cx.beginPath();cx.moveTo(x-6,y-6);cx.lineTo(x+6,y+6);cx.moveTo(x+6,y-6);cx.lineTo(x-6,y+6);
      outline("#ffca75",2);
    }
    cx.restore();
  }
  function charge(e){
    if(!on||!Number.isFinite(e.aimA))return;
    cx.save();cx.translate(e.x,e.y);cx.rotate(e.aimA);
    cx.beginPath();
    for(let i=0;i<3;i++){
      const x=e.r+14+i*19;
      cx.moveTo(x-6,-6);cx.lineTo(x,0);cx.lineTo(x-6,6);
    }
    outline(CTRL.contrast?"#fff368":"#ffbc84",2.4);cx.restore();
  }
  function marker(){
    if(!on||!nearby&&!risk)return;
    const p=G.ME,r=p.inMech?32:24;
    cx.save();cx.translate(Math.round(p.x),Math.round(p.y));
    cx.beginPath();
    for(const x of [-1,1])for(const y of [-1,1]){
      cx.moveTo(x*(r-6),y*r);cx.lineTo(x*r,y*r);cx.lineTo(x*r,y*(r-6));
    }
    outline("#92ffdc",2);
    if(nearby){
      cx.beginPath();cx.moveTo(-5,-r-6);cx.lineTo(0,-r-1);cx.lineTo(5,-r-6);
      outline("#ffeda2",3);
    }
    cx.restore();
  }
  return {begin,dim,opacity,hazards,charge,trails,marker,get risk(){return risk;}};
})();
// ---------------------------------------------------------------- 12-05 鏡頭跟隨（玩家：畫面能不能跟著角色動）
// 手機直拿時房間要縮到符合手機寬度、東西很小 → 放大 1.45 倍、鏡頭跟著自己的角色，碰到房間邊緣就停。
// 設定「鏡頭」：自動（手機跟隨：直拿 1.45、橫拿 1.3；電腦整間房）／跟隨角色／整間房。畫面外的怪物在邊緣畫箭頭（14c camArrows）。
G.cam = { z: 1, x: 0, y: 0, on: false, room: null };
function camUpdate() {
  const C = G.cam, P = G.ME || G.P; if (!P || !G.room) { C.on = false; return; }
  const mode = CTRL.cam || "auto", portrait = innerHeight > innerWidth, Z = mode === "room" || (mode === "auto" && !isTouch) ? 1 : portrait ? 1.45 : 1.3;   // 12-05 朋友橫屏玩：手機橫拿也自動跟隨（畫面較寬，放大 1.3）；電腦自動＝整間房
  const snap = C.room !== G.room; C.room = G.room;
  C.z = snap ? Z : C.z + (Z - C.z) * 0.15; if (Math.abs(C.z - Z) < 0.004) C.z = Z;
  const vw = VW / C.z, vh = VH / C.z, tx = clamp(P.x - vw / 2, 0, VW - vw), ty = clamp(P.y - vh / 2, 0, VH - vh);
  if (snap) { C.x = tx; C.y = ty; } else { C.x += (tx - C.x) * 0.18; C.y += (ty - C.y) * 0.18; }
  C.x = clamp(C.x, 0, VW - vw); C.y = clamp(C.y, 0, VH - vh); C.on = C.z > 1.001;
}
function camApply(c) { const C = G.cam; if (C?.on) { c.scale(C.z, C.z); c.translate(-C.x, -C.y); } }
// ---------------------------------------------------------------- 12-14 飄字快取（學 agar.io：名字先畫進小畫布，之後每幀只貼圖）
// 傷害數字、「取得 XX」這些飄字以前每幀每個都重新排版、描黑邊、填字（打怪時同時幾十個）→ 現在同一段字＋顏色＋縮放只畫一次，
// 之後用 drawImage 貼在「螢幕像素」整數位置上（1:1 不縮放，像素字不會糊）。依畫質限制快取張數和總像素。
const TXC = new Map(), TX_BASE = 17, TX_H = 24;
let textPixels = 0;
const TX_FONT = { ok: false };   // 像 agar.io 一樣：字型還沒載好時畫的字另外標記，載好後自動換新的（不會一直用備用字型）
function txSprite(t, c, sc) {
  const key = t + "\u0001" + c + "\u0001" + sc + "\u0001" + (ART.ok[ART.mode] ? ART.done : -1) + (TX_FONT.ok ? "" : "\u0001f");
  let s = TXC.get(key); if (s) return s;
  const w = Math.ceil(cx.measureText(t).width + 26), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w * sc)); cv.height = Math.ceil(TX_H * sc);
  const c2 = cv.getContext("2d"); c2.setTransform(sc, 0, 0, sc, 0, 0); c2.imageSmoothingEnabled = false; c2.font = cx.font; c2.textAlign = "center";
  setCx(c2); try { c2.fillStyle = "#000"; fillTextIc(t, w / 2 + 1, TX_BASE + 1, 14); c2.fillStyle = c; fillTextIc(t, w / 2, TX_BASE, 14); } finally { setCx(); }
  // 除了張數也限制像素量，逐一退掉舊尺寸，避免同時重建一百張。
  const pixels=cv.width*cv.height, limit=G.lowFx?196608:786432;
  if(pixels>limit)return {cv,w};
  while(TXC.size&&(TXC.size>=(G.lowFx?120:300)||textPixels+pixels>limit)){
    const k=TXC.keys().next().value, old=TXC.get(k).cv;
    textPixels-=old.width*old.height; TXC.delete(k);
  }
  textPixels+=pixels;
  s = { cv, w }; TXC.set(key, s); return s;
}
function drawTexts() {
  if (!G.texts.length) return;
  if (!TX_FONT.ok) TX_FONT.ok = document.fonts?.check?.("14px Cubic11") ?? true;
  const m = cx.getTransform();
  if (Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 || Math.abs(m.a - m.d) > 1e-6) {   // 有旋轉／不等比縮放（不會發生，保險）：照舊直接畫
    for (const t of G.texts) { cx.globalAlpha = clamp(t.life * 2, 0, 1); cx.fillStyle = "#000"; fillTextIc(t.t, t.x + 1, t.y + 1, 14); cx.fillStyle = t.c; fillTextIc(t.t, t.x, t.y, 14); }
    return;
  }
  const sc = Math.round(m.a * 20) / 20;
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
  for (const t of G.texts) {
    const baseline=m.d*(t.y-TX_BASE)+m.f;
    if(baseline>cx.canvas.height+2||baseline+TX_H*sc < -2)continue;
    const s = txSprite(String(t.t), t.c, sc);
    const x = Math.round(m.a * (t.x - s.w / 2) + m.e), y = Math.round(m.d * (t.y - TX_BASE) + m.f);
    if (x + s.cv.width <= 0 || y + s.cv.height <= 0 || x >= cx.canvas.width || y >= cx.canvas.height) continue;
    cx.globalAlpha = clamp(t.life * 2, 0, 1); cx.drawImage(s.cv, x, y);
  }
  cx.restore();
}
// 跟隨鏡頭只送出可能落在螢幕內的繪圖指令。使用世界座標，預留震動與像素取整，
// 不改動碰撞、光源、連線資料或視野外的敵人預警。
const DRAW_VIEW = { left: 0, top: 0, right: VW, bottom: VH };
function setDrawBounds(shake) {
  const c = G.cam, x = c.on ? c.x : 0, y = c.on ? c.y : 0, z = c.on ? c.z : 1;
  const pad = 2 + (shake > 0 ? shake * 0.5 : 0);
  DRAW_VIEW.left = x - pad; DRAW_VIEW.top = y - pad;
  DRAW_VIEW.right = x + VW / z + pad; DRAW_VIEW.bottom = y + VH / z + pad;
}
function outsideView(x, y, r) {
  return x + r < DRAW_VIEW.left || y + r < DRAW_VIEW.top || x - r > DRAW_VIEW.right || y - r > DRAW_VIEW.bottom;
}
// 子彈不會翻面或旋轉，可直接指定目標矩形，省下每發 1～2 次 save/translate/restore。
function bulletSprite(s, img, x, y, frame, w) {
  const h = w * s.h / s.w;
  cx.drawImage(img, (frame % s.frames) * s.w, 0, s.w, s.h, x - w / 2, y - h / 2, w, h);
}
function drawFriendlyBullets() {
  const bullets = G.bullets;
  cx.globalAlpha = 1;
  if (!bullets.length) return;
  const player = spr("fx/bullet_player");
  const frame = animF(10), playerScale = player ? 1.4 * Math.max(1, player.h / player.w) : 1;
  // 敵彈最後畫。友方透明度仍由整間房的數量決定，不會因為移動鏡頭而閃爍。
  let mine = 0;
  for (const b of bullets) if (b.own !== "e" && ++mine > 40) break;
  if (mine) {
    const baseAlpha = mine > 40 ? 0.5 : mine > 15 ? 0.62 : 0.75;
    cx.globalAlpha=baseAlpha;
    for (const b of bullets) {
      if (b.own === "e") continue;
      // 客端快照原本只保留顏色、大小及速度。以這三件神器各自的彈體特徵辨識。
      const W = DATA.weapons;
      const art = b.portal || (b.color === W.portalgun.color && b.r === W.portalgun.size) ? 1
        : b.bhole || (b.color === W.gravcannon.color && b.r === W.gravcannon.size) ? 2
        : b.wall || (b.color === W.wallgun.color && b.r === W.wallgun.size) ? 3 : 0;
      if (outsideView(b.x, b.y, art ? 36 : b.r * playerScale)) continue;
      const who=b.pp?.id??b.ownerId;
      cx.globalAlpha=baseAlpha*(G.focusFX?.opacity(who==null||who===G.ME?.id,b.x,b.y)??1);
      if (art) { artifactFX.bolt(b, art); continue; }
      if (player) {
        bulletSprite(player, tinted(player, b.color), b.x, b.y, frame, b.r * 2.8);
        if(!G.simpleShots)bulletSprite(player, player.img, b.x, b.y, frame, b.r * 1.4);
      } else { cx.fillStyle = b.color; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
    }
  }
  cx.globalAlpha = 1;
}
// 敵彈輪廓和核心在裝飾及飄字上方，不用增生粒子或提高泛光。
function drawBullets() {
  const bullets = G.bullets;
  if (!bullets.length) return;
  const enemy = spr("fx/bullet_enemy"), frost = spr("fx/bullet_frost") || enemy;
  const frame = animF(10);
  let glowBudget = G.bloomK && !CTRL.contrast ? [24, 72, 150][Math.max(0,G.visualTier-(G.fxPressure||0))] : 0;
  if (!CTRL.contrast) { cx.strokeStyle = "rgba(10,0,6,0.85)"; cx.lineWidth = 2; }
  for (const b of bullets) {
    if (b.own !== "e") continue;
    const s = b.slow ? frost : enemy, rr = b.r * 1.3 + 2;
    if (outsideView(b.x, b.y, s ? Math.max(rr + 4, b.r * 1.3 * s.h / s.w) : rr + 4)) continue;
    // 加強辨識時以深淺雙框代替脈動光暈，保留原圖與冰屬性的顏色。
    if (CTRL.contrast) {
      cx.beginPath(); cx.arc(b.x, b.y, rr, 0, TAU);
      cx.strokeStyle = "#100c1a"; cx.lineWidth = 4; cx.stroke();
      cx.strokeStyle = b.slow || b.freeze ? "#8affff" : "#fff368"; cx.lineWidth = 1.8; cx.stroke();
    } else {
      if (glowBudget > 0) {
        --glowBudget;
        moonGlow(b.x, b.y, rr * 2.7, b.slow ? "76,200,255" : "255,44,95", .86);
      }
      cx.beginPath(); cx.arc(b.x, b.y, rr, 0, TAU); cx.stroke();
    }
    if (s) bulletSprite(s, s.img, b.x, b.y, frame, b.r * 2.6);
    else { cx.fillStyle = b.color; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
    if (CTRL.contrast) {
      const size = Math.max(2, b.r * 0.7); cx.fillStyle = "#fff"; cx.fillRect(b.x - size / 2, b.y - size / 2, size, size);
    }
  }
}
// ---------------------------------------------------------------- draw
// 在已開啟的門旁標示下一間的風險，不蓋住門中間的玩家。
function drawCurseDoor() {
  if (!G.R.curseHint || G.R.depth !== 1 || !G.room.cleared || locked()) return;
  for (const dir of Object.keys(G.room.doors)) {
    const [dx, dy] = GEN.DIRS[dir];
    const dest = G.floorMap.get(GEN.key(G.room.x + dx, G.room.y + dy));
    if (!dest?.curse || dest.cleared) continue;
    const x = dx ? (dx > 0 ? VW - 93 : 93) : VW / 2 + 112;
    const y = dy ? (dy > 0 ? VH - 28 : 30) : VH / 2 - 72;
    cx.save(); cx.translate(x, y);
    cx.fillStyle = "#100e20"; cx.fillRect(-81,-16,162,32); cx.fillRect(-84,-13,168,26);
    cx.fillStyle = "#cc8ef8"; cx.fillRect(-79,-14,158,2); cx.fillRect(-79,12,158,2);
    cx.fillStyle = "#563373"; cx.fillRect(-81,-12,162,24);
    cx.fillStyle = "#fff1ae"; cx.fillRect(-71,-8,4,10); cx.fillRect(-71,5,4,4);
    cx.textAlign = "center"; cx.textBaseline = "middle"; cx.font = "14px Cubic11, sans-serif";
    cx.fillStyle = "#fff2ff"; cx.fillText(_L("詛咒房 · 撐過三波得寶箱"), 7, 1, 136);
    cx.restore();
  }
}
function draw() {
  G.frameBudget?.begin();
  G.focusFX?.begin();
  const F = DATA.floors[G.R.floor];
  cx.save();
  camUpdate(); camApply(cx);
  { const sm = DATA.feel.shakeMul[CTRL.shake] ?? 1, s = G.shake * sm; setDrawBounds(s); if (s > 0) cx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }   /* 12-03 畫面震動設定 強／中／關 */
  // 12-02 手機順暢度：地板、牆、木箱、裝飾、四周暗角每間房只畫一次存起來（BGC），之後每格只貼一張圖；會動的岩漿格照常即時畫
  const st = "tiles/s" + G.R.floor + "_", pixFloor = spr(st + "floor_0");
  if (!roomCached(pixFloor)) bakeRoom(F, st, pixFloor);
  cx.drawImage(BGC.cv, 0, 0, VW, VH);
  for (const [x, y] of BGC.lava) { const px = x * T, py = y * T; if (outsideView(px + T / 2, py + T / 2, T / 2)) continue; if (pixFloor && drawPixTile(st, 5, x, y, px, py)) continue; drawLavaTile(px, py, floorKind(px + 20, py + 20)); }
  for (const t of G.temps) if (t.tx < 0) drawRoomIce(t);   // 12-07 二王：全場結冰／冰封（整間一筆）
  for (const t of G.temps) { if (t.tx < 0 || outsideView(t.tx * T + T / 2, t.ty * T + T / 2, T / 2 + 3)) continue; if (t.kind === "icewall") { drawIceWall(t); continue; } if (t.kind === "pwall") { artifactFX.wall(t); continue; } const px = t.tx * T, py = t.ty * T; const tk = t.kind === "frost" ? "tiles/s2_ice" : "tiles/s3_lava"; let tf = animF(5), ts = t.warn > 0 ? null : spr(tk); if (!ts && t.warn <= 0 && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } if (ts) { cx.drawImage(ts.img, (tf % ts.frames) * ts.w, 0, ts.w, ts.h, px, py, T, T); continue; } if (t.warn > 0) { cx.strokeStyle = t.kind === "lava" ? "rgba(255,140,60,0.9)" : "rgba(180,230,255,0.9)"; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); } else if (t.kind === "frost") { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); } else drawLavaTile(px, py, "lava"); }
  // 撕裂只套用在背景，避免造成敵彈、投影位置、血量和地圖的視覺誤差。
  if (G.R.floor === 5 && !CTRL.dimFlash && !G.lowFx && G.state === "play") anomDrawScreen();
  drawTorches();
  drawCurseDoor();
  anomDrawUnder();   // 12-15 失序世界：碎片、時間區、裂縫、迴廊邊界
  if (gfxOn()) gfxDark(); // 12-05 畫面升級 A：地板變暗、光源挖亮（畫在怪物和子彈底下，戰鬥時一樣看得清楚）
  if (!lowVisuals()) drawAmbient(F);
  if (G.bloomK) { drawRoomLighting(F); if (BGC.plate) courtLamps(G.R.floor); }
  if (gfxOn()) { gfxDust(); gfxShadows(); }
  // pickups
  drawArmTrails();   // 12-13 盔甲翻滾痕跡（畫在地上、物品下面）
  // 同房隊友各自施法。演出置於角色、掉落物與彈幕下方。
  if (globalThis.window?.MoonSkins) for (const p of G.PL) {
    if ((p.skillT > 0 || p.skillCd > 0) && here(p)) window.MoonSkins.spells.draw(cx, p, DATA.chars[p.char], G.bloomK, G.lowFx, G.fxDetail??G.particleTier, CTRL.dimFlash,G.focusFX?.opacity(p===G.ME,p.x,p.y)??1);
  }
  for (const it of G.pickups) drawItem(it);
  artifactFX.portals(); artifactFX.holes();
  for (const p of G.PL) if (here(p)) artifactFX.landing(p);
  drawStoryFx();
  // enemies
  for (const e of G.enemies) { cx.save(); try { drawEnemy(e); } catch (err) { anaErr("drawEnemy:" + (e.type || "?"), err); } cx.restore(); }   // 12-03 單隻怪畫壞了只跳過那隻
  // players (co-op: everyone; the local player last so it is on top)
  for (const p of G.PL) if (p !== G.ME && here(p)) withP(p, drawPlayer);
  if (G.ME) withP(G.ME, drawPlayer);
  for (const p of G.PL) if (p.pet && here(p)) drawPet(p.pet);
  if (G.bloomK) courtLightPass();
  G.forge?.draw(); G.titan?.rockets();
  drawFriendlyBullets();
  cx.shadowBlur = 0;
  anomDrawOver();   // 12-15 失序世界：迴廊影子、時間殘影
  for (const d of G.drones) {   // 11-29 electro shuriken: spinning 4-point star with a zap ring
    const a = performance.now() / 90, blink = !CTRL.dimFlash && d.life < 2 && Math.floor(d.life * 8) % 2 === 0;
    cx.save(); cx.translate(d.x, d.y); cx.globalAlpha = blink ? 0.4 : 1;
    cx.strokeStyle = "rgba(90,216,255,0.35)"; cx.lineWidth = 1; cx.beginPath(); cx.arc(0, 0, 16 + Math.sin(a) * 2, 0, TAU); cx.stroke();
    const ss = spr("weapons/shuriken");   /* 12-03 改用像素手裡劍圖 */
    if (ss) { cx.rotate(a); cx.shadowColor = "#5ad8ff"; cx.shadowBlur = G.bloomK ? G.bloomK * 8 : 0; cx.imageSmoothingEnabled = false; cx.drawImage(ss.img, 0, 0, ss.w, ss.h, -15, -15, 30, 30); cx.restore(); cx.shadowBlur = 0; continue; }
    cx.rotate(a); cx.fillStyle = "#5ad8ff"; cx.shadowColor = "#5ad8ff"; cx.shadowBlur = G.bloomK ? G.bloomK * 10 : 0; cx.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 13, b = i * Math.PI / 4; i ? cx.lineTo(Math.cos(b) * r, Math.sin(b) * r) : cx.moveTo(r, 0); }
    cx.closePath(); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(0, 0, 3, 0, TAU); cx.fill(); cx.restore(); cx.shadowBlur = 0;
  }
  modDraw(cx);   // 12-03 積木模組的友方單位
  for (const p of G.PL) if (p.orbT > 0 && p.orbN && here(p)) {   // 11-29 orbit staff orbs
    const blink = !CTRL.dimFlash && p.orbT < 2 && Math.floor(p.orbT * 8) % 2 === 0;
    const os = spr("fx/light_orb");   /* 12-03 像素光球圖，底下留一圈柔光 */
    for (let i = 0; i < p.orbN; i++) { const o = orbPos(p, i), rr = p.orbRr || 10; cx.globalAlpha = blink ? 0.45 : 1; if (os) { if (G.bloomK) moonGlow(o.x, o.y, rr * 2.1, "255,230,90", .6); blit(os, o.x, o.y, animF(6), rr * 2.6); continue; } cx.fillStyle = "#fff27a"; cx.shadowColor = "#fff27a"; cx.shadowBlur = G.bloomK ? G.bloomK * 16 : 0; cx.beginPath(); cx.arc(o.x, o.y, p.orbRr || 10, 0, TAU); cx.fill(); cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(o.x, o.y, (p.orbRr || 10) / 2, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  }
  for (const l of G.lines) if (!l.w && !l.tg) { cx.strokeStyle = l.c; cx.lineWidth = 3; cx.globalAlpha = Math.min(1, l.life * 6); cx.beginPath(); cx.moveTo(l.x0, l.y0); const mx = (l.x0 + l.x1) / 2 + (Math.random() - 0.5) * 20, my = (l.y0 + l.y1) / 2 + (Math.random() - 0.5) * 20; cx.lineTo(mx, my); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.globalAlpha = 1; }
  let left = G.drawParticleCap ?? G.particleCap ?? 420;
  for (const p of G.parts) { if (!p.sh && outsideView(p.x, p.y, p.s / 2)) continue; if (--left < 0) break; cx.globalAlpha = clamp(p.life * 3, 0, 1)*(G.focusFX?.dim(p.x,p.y)?.28:1); cx.fillStyle = p.c; if (p.sh) drawPart(p); else cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  cx.globalAlpha = CTRL.dimFlash ? 0.55 : 1; pfxDraw(); cx.globalAlpha = 1;   // 12-07 pixelfx 測試版特效（06c_damage.js）
  cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center";
  drawTexts();
  cx.globalAlpha = 1;
  cx.shadowBlur = 0;
  cx.lineCap = "butt";
  for (const l of G.lines) {   // 12-07 一王藤蔓鞭：tg＝預警（半透明綠帶＋虛線），v＝抽下去的藤蔓
    if (l.tg) { const pu = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 60); cx.lineCap = "butt"; cx.strokeStyle = `rgba(122,223,90,${0.14 + 0.12 * pu})`; cx.lineWidth = l.tg; cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1); cx.stroke(); cx.strokeStyle = `rgba(200,255,160,${0.5 + 0.4 * pu})`; cx.lineWidth = 2; cx.setLineDash([10, 6]); cx.stroke(); cx.setLineDash([]); }
    else if (l.v) { const al = Math.min(1, l.life * 6); cx.globalAlpha = al; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1); cx.strokeStyle = "#143214"; cx.lineWidth = l.w + 5; cx.stroke(); cx.strokeStyle = l.c; cx.lineWidth = l.w; cx.stroke(); cx.strokeStyle = "#9aef6a"; cx.lineWidth = Math.max(2, l.w * 0.3); cx.stroke();
      const dx = l.x1 - l.x0, dy = l.y1 - l.y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; cx.fillStyle = "#143214"; for (let d = 18, k = 0; d < L; d += 26, k++) { const s = k % 2 ? 1 : -1, bx = l.x0 + dx / L * d + nx * s * (l.w / 2 + 3), by = l.y0 + dy / L * d + ny * s * (l.w / 2 + 3); cx.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 5, 5); }   /* 刺 */
      cx.globalAlpha = 1; cx.lineCap = "butt"; }
  }
  for (const l of G.lines) if (l.w && !l.v) {   // 11-29 laser beam: glow + core
    const al = Math.min(1, l.life * 7); cx.lineCap = "round"; cx.strokeStyle = l.c;
    cx.beginPath(); cx.moveTo(l.x0, l.y0); cx.lineTo(l.x1, l.y1);
    if (G.bloomK) { cx.globalAlpha = al * .35 * G.bloomK; cx.lineWidth = l.w * 2; cx.stroke(); }
    cx.globalAlpha = al; cx.lineWidth = l.w; cx.stroke(); cx.strokeStyle = "#fff"; cx.lineWidth = Math.max(2, l.w * 0.35); cx.stroke();
    cx.globalAlpha = 1; cx.lineCap = "butt";
  }
  G.focusFX?.hazards(); G.focusFX?.marker(); G.focusFX?.trails();
  for (const e of G.enemies) {drawEnemyWarning(e);G.variety?.draw(e);}
  drawBullets();
  cx.restore();
  if (gfxOn()) gfxGrade();
  feelFx();
  drawHud();
  if (G.fade > 0) { cx.fillStyle = `rgba(0,0,0,${G.fade * 4})`; cx.fillRect(0, 0, VW, VH); }
  drawBigMap();   // 12-05 點小地圖放大
}
// 12-02 靜態房間圖層快取：房間、門鎖狀態、木箱有沒有被打破、像素圖載好了沒、畫質、解析度，任何一個變了才重畫
const BGC = { cv: null, ctx: null, info: null, grid: new Uint8Array(RW * RH), lava: [], torches: [], amb: [], plate: false, glints: [] };
function courtPlateReady() {
  return G.R.floor !== 5 && typeof moonPlateReady === "function" && !!moonPlateReady(G.R.floor);
}
function roomCached(pix) {
  // 連線可能原地改格子，也可能換成內容相同的新陣列。直接比對小型快照，免產生字串與雜湊碰撞。
  const k = BGC.info, r = G.room;
  if (!k || !!k.plateReady !== courtPlateReady() || k.floor !== G.R.floor || k.depth !== G.R.depth || k.x !== r.x || k.y !== r.y ||
      k.locked !== locked() || k.pix !== pix || k.low !== lowVisuals() || k.gfx !== gfxOn() ||
      k.width !== cx.canvas.width || k.height !== cx.canvas.height || k.complete !== (ART.done === ART.total)) return false;
  for (let y = 0, i = 0; y < RH; y++) {
    const row = r.grid[y];
    for (let x = 0; x < RW; x++) if (row[x] !== BGC.grid[i++]) return false;
  }
  return true;
}
function bakeRoom(F, st, pixFloor) {
  BGC.info = null;
  const main = cx, W = main.canvas.width, H = main.canvas.height, plateReady = courtPlateReady();
  if (!BGC.cv) { BGC.cv = document.createElement("canvas"); BGC.ctx = BGC.cv.getContext("2d"); }
  if (BGC.cv.width !== W || BGC.cv.height !== H) { BGC.cv.width = W; BGC.cv.height = H; }
  const c = BGC.ctx; c.setTransform(W / VW, 0, 0, H / VH, 0, 0); c.imageSmoothingEnabled = false; c.clearRect(0, 0, VW, VH);
  setCx(c);
  try {
    cx.fillStyle = F.floor; cx.fillRect(0, 0, VW, VH);
    // 背景只進入靜態快取一次。載入前或失敗時保留四組完整地磚和牆面。
    BGC.plate = false;
    if (G.R.floor !== 5 && typeof drawMoonPlate === "function") {
      cx.save();
      try { BGC.plate = !!drawMoonPlate(cx, G.R.floor); } finally { cx.restore(); }
    }
    BGC.lava = [];
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const v = G.room.grid[y][x], px = x * T, py = y * T;
      if (v === 1 && BGC.plate && (x === 0 || y === 0 || x === RW - 1 || y === RH - 1)) {
        drawCourtEdge(x, y, px, py); continue;
      }
      if (v === 5) { BGC.lava.push([x, y]); continue; }   // 岩漿格會動，留給每格即時畫
      if (pixFloor && drawPixTile(st, v, x, y, px, py)) continue;
      if (v === 0) { if ((x + y) % 2) { cx.fillStyle = "rgba(255,255,255,0.025)"; cx.fillRect(px, py, T, T); } if (isDoorTile(x, y)) { cx.fillStyle = locked() ? "#8a2a2a" : F.accent; cx.fillRect(px + 2, py + 2, T - 4, T - 4); } continue; }
      if (v === 1) { cx.fillStyle = F.wall; cx.fillRect(px, py, T, T); cx.fillStyle = "rgba(0,0,0,0.25)"; cx.fillRect(px, py + T - 8, T, 8); cx.fillStyle = "rgba(255,255,255,0.06)"; cx.fillRect(px, py, T, 4); }
      if (v === 2) { cx.fillStyle = "#b07a3a"; cx.fillRect(px + 5, py + 5, T - 10, T - 10); cx.strokeStyle = "#4a3418"; cx.lineWidth = 3; cx.strokeRect(px + 5, py + 5, T - 10, T - 10); cx.beginPath(); cx.moveTo(px + 5, py + 5); cx.lineTo(px + T - 5, py + T - 5); cx.stroke(); crateMark(px, py); }
      if (v === 3) pitTile(px, py, x, y);
      if (v === 4) { cx.fillStyle = "#a8dcf0"; cx.globalAlpha = 0.55; cx.fillRect(px + 1, py + 1, T - 2, T - 2); cx.globalAlpha = 1; cx.strokeStyle = "rgba(255,255,255,0.7)"; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(px + 8, py + 30); cx.lineTo(px + 20, py + 12); cx.lineTo(px + 32, py + 28); cx.moveTo(px + 14, py + 22); cx.lineTo(px + 26, py + 22); cx.stroke(); }
    }
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (G.room.grid[y][x] === 6) drawCover(x, y, x * T, y * T);
    courtEtchings(G.R.floor);
    drawRoomDecor(F);
    if (gfxOn() && !BGC.plate) gfxBake();
    if (!lowVisuals() && !BGC.plate) {   // 四周暗角（以前每格畫一次全畫面的漸層）
      cx.save(); cx.globalCompositeOperation = "multiply";
      const shade = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .22, VW / 2, VH / 2, Math.max(VW, VH) * .72);
      shade.addColorStop(0, "rgba(255,255,255,.96)"); shade.addColorStop(1, "rgba(28,25,42,.58)"); cx.fillStyle = shade; cx.fillRect(0, 0, VW, VH); cx.restore();
    }
  } finally { setCx(main); }
  BGC.torches = BGC.plate ? [] : torchSpots();
  prepareCourtReflections();
  BGC.amb = []; for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const v = G.room.grid[y][x]; if (v === 5 || (v === 0 && hashRoom(x, y, 7) < 0.025)) BGC.amb.push([x, y]); }
  // 散圖回退時 floor_0 可能比牆、木箱早載入。等整批結束再重畫一次，不必每張都重畫。
  for (let y = 0; y < RH; y++) BGC.grid.set(G.room.grid[y], y * RW);
  BGC.info = { plateReady, floor: G.R.floor, depth: G.R.depth, x: G.room.x, y: G.room.y, locked: locked(), pix: pixFloor,
    low: lowVisuals(), gfx: gfxOn(), width: W, height: H, complete: ART.done === ART.total };
}
// 12-02 火把／玩家的光：先畫好一張光暈圖，之後縮放貼上（以前每盞燈每格都新建一個漸層）
let GLOW = null;
function glowImg() {
  if (GLOW) return GLOW;
  GLOW = document.createElement("canvas"); GLOW.width = GLOW.height = 128; const g = GLOW.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 1.5, 64, 64, 64); gr.addColorStop(0, "rgba(255,205,130,1)"); gr.addColorStop(1, "rgba(255,155,70,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return GLOW;
}
// 12-01 地牢裝飾＋環境動畫＋光影（Codex 初版，Claude 補：每間房不同、火把本體、熔岩氣泡）
function hashRoom(x, y, salt = 0) { let h = (x * 374761393 + y * 668265263 + G.R.floor * 1442695041 + salt * 1274126177 + ((G.room?.x ?? 0) * 92821 + (G.room?.y ?? 0) * 68917 + (G.R.depth ?? 0) * 7919) * 2654435761) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function lowVisuals() { return !!G.lowFx; }   // 和 resize 一致，手動切回高畫質時不受先前自動降畫質影響
// 庭院的輪廓以實際碰撞格為準。上方月門不疊牆，其他三邊只沿落腳處留一條石檻。
const COURT_COLORS = {
  1: ["#0b2624", "#2b592f", "#629121", "#b4d440", "#fff0bd", "#ffe38d"],
  2: ["#0c2039", "#335882", "#6aa8d8", "#c8f3ff", "#f1fffe", "#94e8ff"],
  3: ["#2a1021", "#782033", "#ad3523", "#ed682e", "#ffbf73", "#ff9846"],
  4: ["#170f2a", "#4c3069", "#9258a4", "#eba0ec", "#fff0fd", "#ddaeff"],
  5: ["#120d29", "#40326b", "#7161a8", "#a9a3ee", "#e8efff", "#cfd8ff"]
};
function drawCourtEdge(x, y, px, py) {
  if (!y || (y === RH - 1 && (x === 0 || x === RW - 1))) return;
  const s = COVER_PAL[G.R.floor] || COVER_PAL[1], horizontal = y === RH - 1;
  const sx = x ? px : px + T - 4, sy = py;
  cx.globalAlpha = 0.58;
  cx.fillStyle = s.out; cx.fillRect(sx, sy, horizontal ? T : 4, horizontal ? 4 : T);
  cx.fillStyle = s.top;
  if (horizontal) cx.fillRect(sx + 1, sy + 1, T - 3, 1);
  else cx.fillRect(sx + (x ? 1 : 2), sy + 1, 1, T - 3);
  cx.globalAlpha = 1;
}
// 稀疏成叢的葉片只長在足下或院牆邊，四季用不同配色。
function courtSprig(x, y, turn, color, flower) {
  const box = (dx, dy, w, h, k) => {
    cx.fillStyle = color[k]; cx.fillRect(x + (turn ? -dx - w : dx), y + dy, w, h);
  };
  box(-7, -1, 15, 3, 0); box(-3, 1, 5, 2, 0);
  box(-3, -2, 7, 3, 1); box(-9, -4, 6, 2, 1); box(-7, -2, 4, 1, 2);
  box(-10, -5, 4, 1, 3); box(-5, -4, 3, 1, 2); box(-2, -6, 2, 5, 1);
  box(-3, -8, 2, 5, 2); box(-4, -9, 2, 3, 3); box(1, -4, 3, 3, 1);
  box(3, -5, 4, 3, 2); box(5, -6, 4, 1, 3); box(5, -2, 3, 1, 2);
  box(0, -2, 4, 1, 3); box(-4, 0, 3, 1, 2); box(-2, 0, 2, 1, 3);
  if (flower) {
    box(2, -9, 1, 7, 2); box(0, -10, 2, 2, 4); box(3, -10, 2, 2, 4);
    box(2, -12, 1, 2, 4); box(2, -8, 1, 2, 4); box(2, -10, 1, 2, 5);
  }
}
// 只把靜態細節畫進房間底圖，不在碰撞區、水坑和出入口加裝飾。
function courtEtchings(n) {
  const onFloor = (x,y) => x>=43 && x<757 && y>=43 && y<437 && G.room.grid[Math.floor(y/T)]?.[Math.floor(x/T)] === 0;
  const dab = (x,y,w,h,color) => { cx.fillStyle=color;cx.fillRect(Math.round(x),Math.round(y),w,h); };
  cx.save();
  if (n === 5) {
    // 斷裂的星盤與八方刻度，投影穿越時仍能看清真身。
    for (const r of [89,94,174,184,189]) {
      const count = r*3;
      for(let i=0;i<count;i++){
        const a=i/count*TAU, xx=400+Math.cos(a)*r, yy=240+Math.sin(a)*r*.7;
        if(!onFloor(xx,yy) || (i%57>46 && r!==189))continue;
        dab(xx,yy,2,2,r===184?"#bfa0ff82":"#8c7eb25e");
      }
    }
    for(let i=0;i<48;i++){
      const a=i*TAU/48, k=i%6?4:10;
      for(let j=0;j<k;j++){
        const x=400+(175-j)*Math.cos(a), y=240+(175-j)*Math.sin(a)*.7;
        if(onFloor(x,y)) dab(x,y,2,2,i%6?"#d9c58c70":"#eccb919c");
      }
      if(i%6===0)for(let j=-6;j<=6;j++){
        const x=400+185*Math.cos(a), y=240+129.5*Math.sin(a)+j;
        if(!onFloor(x,y))continue;
        const d=4-Math.round(Math.abs(j)*.64);
        dab(x-d,y,2*d+1,1,"#443460");
        dab(x-d,y,1,1,"#f6cf87");dab(x+d,y,1,1,"#a999ea");
        if(Math.abs(j)<3)dab(x,y,1,1,"#d0e5ff");
      }
    }
    for(let i=0;i<156;i++){
      const x=45+Math.floor(710*hashRoom(i,11,7)),y=50+Math.floor(376*hashRoom(i,15,33));
      if(!onFloor(x,y))continue;
      dab(x,y,1,1,"#b5c9ff97");
      if(i%11===0){dab(x-2,y,5,1,"#cda0f985");dab(x,y-3,1,7,"#cda0f985");}
    }
    // 上下迴廊開放時不畫實牆。
    for(const s of [0,1])for(let x=0;x<800;x+=8){
      if(G.room.grid[s?11:0][Math.floor(x/T)]!==1)continue;
      const y=s?449:31;
      dab(x,y,8,2,"#7d6386");dab(x+1,y,4,1,"#d9a869");
      dab(x+2,y+(s?4:-5),3,3,"#8f74ba");
      dab(x+3,y+(s?4:-5),1,1,"#fae5b1");
    }
  } else if(BGC.plate) {
    // 淺水、冰面、熔岩邊與暮光的短反射，避開可互動物。
    const ponds = n===1?[[145,269],[721,376],[400,92],[107,238],[594,378]]:
      n===2?[[110,277],[313,136],[485,110],[716,379]]:n===3?[[78,252],[663,380],[396,95]]:[[135,241],[617,387],[404,97]];
    const hot=n===3, tint=n===1?"#ffd470":n===2?"#9feeff":hot?"#ff853d":"#ddaeff";
    for(const [x,y] of ponds){
      for(let i=0;i<48;i++){
        const xx=x+Math.floor(hashRoom(x,i,31)*54)-27, yy=y+Math.floor(hashRoom(y,i,48)*61)-16;
        if(!onFloor(xx-1,yy)||!onFloor(xx+11,yy))continue;
        dab(xx,yy,3+(i*11%9),1+i%2,(hot?"#eb6427":n===4?"#cca0f7":"#64e5ea")+"25");
        if(Math.abs(xx-x)<9)dab(xx-2,yy,3+(i*7%9),1,tint+(i%3?"77":"bf"));
      }
    }
    // 苔石上的小楓葉、冰晶、炭火與幽境花瓣。
    for(let i=0;i<23;i++){
      const x=50+Math.floor(694*hashRoom(i,8,89)),y=76+Math.floor(354*hashRoom(i,33,29));
      if(!onFloor(x,y) || (x>155 && x<645 && y>118 && y<355))continue;
      const colors=[[],["#6f311d","#c35826","#eb9a3e"],["#2e5d85","#6ebbd2","#ddf7ff"],["#843120","#df723b","#ffbc54"],["#61447c","#bf76b3","#ffe1ee"]][n];
      dab(x-3,y+1,8,2,"#030e1c68"); dab(x-2,y,5,2,colors[0]);dab(x-1,y-1,4,2,colors[1]);dab(x+2,y-2,2,2,colors[1]);dab(x,y-1,2,1,colors[2]);
      if(n===1){dab(x-2,y-2,2,2,colors[1]);dab(x-4,y+2,3,1,colors[0]);}
    }
  }
  cx.restore();
}
function courtyardAir(n,t) {
  if (CTRL.dimFlash || (G.fxDetail??G.particleTier)===0 || n>4 || !BGC.plate) return;
  const speed=n===1?155:n===2?19:n===3?-29:11, count=(G.fxDetail??G.particleTier)===2?24:11;
  const color=n===1?"#b8f0ea":n===2?"#d6f7ff":n===3?"#ffc874":"#ffc4df";
  cx.fillStyle=color;
  for(let i=0;i<count;i++) {
    const y=40+(((i*113+t*speed)%396)+396)%396, x=28+((i*179+(n===1?-y*.16:Math.sin(i+t*.86)*14)+766)%744);
    if(outsideView(x,y,10))continue;
    cx.globalAlpha=(n===1?.17:.50)*Math.min(1,(y-40)/36,(436-y)/36);
    const ix=Math.floor(x),iy=Math.floor(y);
    if(n===1){cx.fillRect(ix,iy,1,4);cx.fillRect(ix-1,iy+4,1,4);}
    else {cx.fillRect(ix,iy,n===4?3:2,2);if(i%3===0)cx.fillRect(ix+1,iy-1,1,4);}
  }
  cx.globalAlpha=1;
}


function drawRoomDecor(F) {
  const g = G.room.grid, colors = COURT_COLORS[G.R.floor] || COURT_COLORS[1];
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const px = x * T, py = y * T, v = g[y][x], r = hashRoom(x, y, 8);
    const edge = !x || !y || x === RW - 1 || y === RH - 1;
    if (v === 1 && edge && !BGC.plate) {
      if (r < 0.58) courtSprig(px + 13 + (r * 23 | 0), py + 28, r < 0.3, colors, r < 0.16);
      if (!y && r < 0.45) {
        for (let i = 0; i < 3; i++) {
          const len = Math.floor(hashRoom(x, i, 52) * 9) + 3, dx = px + 4 + i * 4;
          cx.fillStyle = colors[1]; cx.fillRect(dx, 0, 1, 2 * len);
          for (let k = 0; k < len; k++) {
            cx.fillStyle = colors[1 + k % 3]; cx.fillRect(dx - (k % 2 ? 3 : 0), 2 * k, 4, 2);
          }
        }
      }
      continue;
    }
    if (v !== 0 || edge) continue;
    const up = g[y - 1][x], above = y > 1 && (up === 1 || up === 2 || up === 6);
    if (above && (BGC.plate || !gfxOn())) {
      cx.fillStyle = "rgba(1,8,17,.42)"; cx.fillRect(px + 2, py, T - 4, 4);
      cx.fillStyle = "rgba(1,8,17,.24)"; cx.fillRect(px + 4, py + 4, T - 6, 3);
    }
    if (above && r < 0.53 && up !== 2) {
      courtSprig(px + (r < .24 ? 10 : 30), py + 5, r < .24, colors, r < .12);
    } else if (!BGC.plate && (x === 1 || x === RW - 2 || y === 1 || y === RH - 2) && r < .34) {
      courtSprig(px + (x === 1 ? 10 : 28), py + 24, x === 1, colors, r < .13);
    } else if (r < .085) {
      cx.globalAlpha = .42;
      for (let j = 0; j < 9; j++) {
        const k = hashRoom(x, y, 90 + j);
        cx.fillStyle = colors[k < .6 ? 1 : 2]; cx.fillRect(px + 6 + 2 * j, py + 19 - Math.floor(k * 4), 2, 1 + (j % 2));
      }
      cx.globalAlpha = 1;
    }
  }
}
// 月光在石面積水上形成短短的橫向倒影。位置只在換房或破箱時重新計算。
function prepareCourtReflections() {
  BGC.glints = [];
  const floor = G.R.floor, colors = COURT_COLORS[floor] || COURT_COLORS[1];
  const add = (x, y, n, c) => {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (G.room.grid[ty]?.[tx] !== 0 || isDoorTile(tx, ty)) return;
    BGC.glints.push({ x, y, n, c, phase: hashRoom(x, y, 62) * TAU });
  };
  if (BGC.plate) {
    add(VW / 2, 76, 10, colors[5]);
    if (floor === 1) { add(145, 269, 10, "#ffcf67"); add(721, 376, 9, "#ffcb65"); add(111, 243, 8, "#7ed4d1"); add(591, 380, 7, "#8ee6e5"); }
    if (floor === 2) { add(247, 365, 7, colors[5]); add(588, 381, 7, colors[5]); }
    if (floor === 3) { add(113, 372, 5, colors[5]); add(695, 374, 5, colors[5]); }
    if (floor === 4) { add(124, 245, 6, "#8cbcff"); add(591, 386, 7, "#8cbcff"); }
  } else {
    for (const [x, y] of BGC.torches) add(x, y + 30, 8, colors[5]);
  }
}
function drawCourtReflections(sec) {
  const q = CTRL.dimFlash ? 0 : sec;
  for (const a of BGC.glints) {
    if (outsideView(a.x, a.y, 35)) continue;
    cx.fillStyle = a.c;
    for (let i = 0; i < a.n; i++) {
      const wave = Math.sin(q * 1.9 + i * 2.3 + a.phase), y = a.y + i * 3;
      const x = a.x + Math.round(5 * wave) - 5 + (i % 3);
      if (G.room.grid[Math.floor(y / T)]?.[Math.floor(x / T)] !== 0) continue;
      cx.globalAlpha = (0.55 + 0.19 * wave) * (1 - i / a.n);
      cx.fillRect(x, y, 4 + (i * 7 % 10), 1 + (i % 3 === 0 ? 1 : 0));
      if (!(i % 2)) cx.fillRect(x + 12, y + 1, 3, 1);
    }
  }
  cx.globalAlpha = 1;
}
function drawAmbient(F) {
  const sec = performance.now() / 1000, floor = G.R.floor;
  drawCourtReflections(sec);
  courtyardAir(floor,sec);
  for (const [x, y] of BGC.amb) {   // 12-02 只跑會動的格子（烘焙時挑好）
    if (outsideView(x * T + T / 2, y * T + T / 2, T / 2 + 4)) continue;
    if (G.room.grid[y][x] === 5) { const r5 = hashRoom(x, y, 11), ph = (sec * 0.7 + r5 * 5) % 1, bx = x * T + 8 + Math.floor(r5 * 22), by = y * T + 10 + Math.floor((r5 * 97) % 20);   // 熔岩氣泡：慢慢鼓起、破掉冒一點火星
      if (ph < 0.8) { const s = 1 + Math.floor(ph * 5); cx.fillStyle = "rgba(255,190,80,.85)"; cx.fillRect(bx - (s >> 1), by - (s >> 1), s, s); cx.fillStyle = "rgba(255,240,170,.9)"; cx.fillRect(bx - (s >> 1), by - (s >> 1), 1, 1); }
      else { const k = (ph - 0.8) * 5; cx.fillStyle = `rgba(255,210,110,${1 - k})`; cx.fillRect(bx - 3, by - Math.round(k * 8), 1, 1); cx.fillRect(bx + 2, by - Math.round(k * 10), 1, 1); cx.fillRect(bx, by - Math.round(k * 12), 1, 1); }
      continue; }
    if (G.room.grid[y][x] !== 0) continue;
    const r = hashRoom(x, y, 7), px = x * T, py = y * T;
    if (floor === 1 && r < 0.018) { const sway = Math.sin(sec * 1.4 + r * 50) * 3; cx.fillStyle = "#4b8a45"; cx.fillRect(Math.round(px + 18 + sway), py + 2, 3, 12); cx.fillRect(Math.round(px + 21 + sway), py + 9, 4, 2); }
    if (floor === 2 && r < 0.025) { const gl = .45 + .45 * Math.sin(sec * 4 + r * 60); cx.globalAlpha = gl; cx.fillStyle = "#dcfaff"; cx.fillRect(px + 10, py + 9, 2, 2); cx.fillRect(px + 8, py + 10, 6, 1); cx.globalAlpha = 1; }
    if (floor === 3 && r < 0.016) { const pulse = Math.max(0, Math.sin(sec * 2.1 + r * 90)); cx.fillStyle = `rgba(255,${Math.floor(110 + pulse * 100)},50,${.35 + pulse * .5})`; cx.fillRect(px + 14, py + 17 - Math.floor(pulse * 3), 4, 3); }
    if (floor === 4 && r < 0.02) { const drift = Math.sin(sec * .6 + r * 60) * 5; cx.globalAlpha = .3 + .2 * Math.sin(sec + r * 40); cx.fillStyle = "#c8baff"; cx.fillRect(Math.round(px + 18 + drift), Math.round(py + 18 + Math.sin(sec + r * 20) * 4), 4, 3); cx.globalAlpha = 1; }
    if (r < .008) { const dx = (sec * 7 + r * 100) % T; cx.fillStyle = "rgba(220,220,205,.22)"; cx.fillRect(Math.floor(px + dx), Math.floor(py + (r * 73) % T), 1, 1); }
  }
}
// 牆上的火把位置（朝下那面牆、固定雜湊）；本體在 drawTorches 畫（低畫質也畫，只是火焰不閃）
function torchSpots() {   // 上方那排牆：每 5 格一支（起點每間房不同），門的旁邊不放
  const g = G.room.grid, L = [], off = Math.floor(hashRoom(0, 0, 21) * 5);
  for (let y = 0; y < Math.min(3, RH - 1); y++) for (let x = 2; x < RW - 2; x++) if (g[y][x] === 1 && g[y + 1][x] !== 1 && (x + off) % 5 === 0 && !isDoorTile(x, y) && !isDoorTile(x - 1, y) && !isDoorTile(x + 1, y)) L.push([x * T + 20, y * T + 22, hashRoom(x, y, 20) * TAU]);
  return L;
}
function drawTorches() {
  const sec = lowVisuals() || CTRL.dimFlash ? 0 : performance.now() / 1000;
  const lamp = G.R.floor === 2 ? "#9aeeff" : G.R.floor === 4 ? "#efb4ff" : G.R.floor === 5 ? "#cfd8ff" : "#ffce44";
  for (const [x, y, ph] of BGC.torches) {
    const swing = Math.round(Math.sin(sec * 1.7 + ph)), light = Math.sin(sec * 3 + ph) > 0;
    cx.fillStyle = "#080e18"; cx.fillRect(x - 1, y - 22, 3, 12); cx.fillRect(x - 7, y - 9, 15, 19);
    cx.fillRect(x - 10, y - 9, 21, 4); cx.fillRect(x - 5, y - 13, 11, 4);
    cx.fillStyle = "#d7902a"; cx.fillRect(x, y - 22, 1, 10); cx.fillRect(x - 7, y - 10, 15, 1);
    cx.fillRect(x - 8, y + 8, 17, 2); cx.fillRect(x - 5, y + 11, 11, 1);
    cx.fillStyle = lamp; cx.fillRect(x - 5, y - 5, 11, 12);
    cx.fillStyle = G.R.floor === 5 ? "#ffffff" : light ? "#fffbcc" : "#fff1a0"; cx.fillRect(x - 2, y - 4, 5, 10);
    cx.fillStyle = "#773c16"; cx.fillRect(x - 4, y - 5, 1, 12); cx.fillRect(x + 4, y - 5, 1, 12);
    for (let i = -2; i <= 2; i++) {
      const d = 2 - Math.abs(i); cx.fillRect(x + d, y + i, 1, 1); cx.fillRect(x - d, y + i, 1, 1);
    }
    cx.fillStyle = "#d24324"; cx.fillRect(x - 1, y + 12, 3, 4); cx.fillRect(x - 2 + swing, y + 16, 5, 5);
    cx.fillStyle = "#ffc544"; cx.fillRect(x - 1, y + 15, 3, 1);
  }
}
function drawRoomLighting(F) {
  const sec = CTRL.dimFlash ? 0 : performance.now() / 1000;
  // 12-02 四周暗角改在 bakeRoom 畫一次
  cx.save(); cx.globalCompositeOperation = "lighter";
  const gl = glowImg();
  if (G.ME) { cx.globalAlpha = G.bloomK * .22 * (.82 + .18 * Math.sin(sec * 8 + .12)); cx.drawImage(gl, G.ME.x - 165, G.ME.y - 165, 330, 330); }
  for (const [x, y, phase] of BGC.torches) {
    if (outsideView(x, y + 4, 100)) continue;
    cx.globalAlpha = G.bloomK * .36 * (.82 + .18 * Math.sin(sec * 8 + phase)); cx.drawImage(gl, x - 100, y - 96, 200, 200);
  }
  cx.restore();
}
// ---------------------------------------------------------------- 12-05 畫面升級 A（主人：先搞 A 看看）
// 不換圖，只加：①地板明暗起伏＋牆腳陰影＋牆邊碎石（烘進房間快取）②動態光影：地板壓暗、玩家／火把／岩漿／子彈把附近照亮
// ③怪物和玩家腳下影子 ④光裡飄的灰塵 ⑤每關淡淡的色調。設定「光影效果 開／關」，低畫質自動關。
// 暗層畫在怪物和子彈「底下」：只有地板變暗，戰鬥要看的東西亮度不變。
function gfxOn() { return CTRL.gfx !== false && !G.gfxOff && !lowVisuals(); }   // G.gfxOff：測試截圖用
const GFX_DARK = { 1: "10,16,12", 2: "6,12,26", 3: "22,7,5", 4: "13,7,24", 5: "12,10,34" }, GFX_A = { 1: 0.5, 2: 0.46, 3: 0.42, 4: 0.52, 5: 0.30 };
const GFX_TINT = { 1: "70,140,90", 2: "80,150,255", 3: "255,110,50", 4: "170,110,255", 5: "120,90,200" };
function gfxBake() {
  const g = G.room.grid, at = (x, y) => (y < 0 || y >= RH || x < 0 || x >= RW) ? 1 : g[y][x];
  const solid = v => v === 1 || v === 6;
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const v = g[y][x]; if (v !== 0 && v !== 4) continue;
    const px = x * T, py = y * T;
    // 大片明暗起伏（兩格一塊的雜湊，再跟隔壁混一點）＝地板不再是同一個顏色
    const n = hashRoom(x >> 1, y >> 1, 31) * 0.6 + hashRoom(x, y, 32) * 0.4;
    cx.fillStyle = n < 0.5 ? `rgba(0,0,0,${(0.5 - n) * 0.22})` : `rgba(255,240,210,${(n - 0.5) * 0.06})`; cx.fillRect(px, py, T, T);
    // 牆腳陰影：上面是牆＝往下一大片影子；左右是牆＝細一點
    if (solid(at(x, y - 1))) { const gr = cx.createLinearGradient(0, py, 0, py + 22); gr.addColorStop(0, "rgba(0,0,0,0.5)"); gr.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = gr; cx.fillRect(px, py, T, 22); }
    if (solid(at(x - 1, y))) { const gr = cx.createLinearGradient(px, 0, px + 10, 0); gr.addColorStop(0, "rgba(0,0,0,0.35)"); gr.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = gr; cx.fillRect(px, py, 10, T); }
    if (solid(at(x + 1, y))) { const gr = cx.createLinearGradient(px + T, 0, px + T - 10, 0); gr.addColorStop(0, "rgba(0,0,0,0.35)"); gr.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = gr; cx.fillRect(px + T - 10, py, 10, T); }
    if (at(x, y - 1) === 2) { cx.fillStyle = "rgba(0,0,0,0.28)"; cx.fillRect(px + 5, py, T - 10, 7); }
    // 牆邊碎石／苔（只在貼牆的格子）
    const nearWall = solid(at(x, y - 1)) || solid(at(x - 1, y)) || solid(at(x + 1, y)) || solid(at(x, y + 1));
    const r = hashRoom(x, y, 33);
    if (nearWall && r < 0.45 && !isDoorTile(x, y)) {
      const fl = G.R.floor, rock = fl === 2 ? ["#7fa9bd", "#c8e6f2"] : fl === 3 ? ["#3a2420", "#6a3a2a"] : fl === 4 ? ["#4a3f66", "#8a7ab0"] : fl === 5 ? ["#1c1230", "#b8c4f0"] : ["#4a4a3c", "#77735e"];
      for (let i = 0; i < 3; i++) { const k = hashRoom(x, y, 40 + i); if (k > 0.75) continue; const sx = px + 4 + Math.floor(k * 30), sy = py + 4 + Math.floor(hashRoom(x, y, 50 + i) * 30), s = 2 + Math.floor(k * 4) % 3;
        cx.fillStyle = "rgba(0,0,0,0.35)"; cx.fillRect(sx, sy + 1, s + 1, s); cx.fillStyle = rock[0]; cx.fillRect(sx, sy, s, s); cx.fillStyle = rock[1]; cx.fillRect(sx, sy, Math.max(1, s - 1), 1); }
      if (fl === 1 && r < 0.18) { cx.fillStyle = "rgba(70,120,55,0.55)"; cx.fillRect(px + 2, py + (solid(at(x, y - 1)) ? 0 : 30), 14, 4); cx.fillRect(px + 6, py + (solid(at(x, y - 1)) ? 3 : 27), 8, 3); }
    }
    // 少數地板的污漬／裂縫
    if (r > 0.94) { cx.fillStyle = "rgba(0,0,0,0.18)"; cx.beginPath(); cx.ellipse(px + 20, py + 20, 10 + (r * 100) % 6, 6, r * 6, 0, TAU); cx.fill(); }
    else if (r > 0.9) { cx.strokeStyle = "rgba(0,0,0,0.35)"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(px + 6, py + 14 + (r * 300) % 12); cx.lineTo(px + 17, py + 20); cx.lineTo(px + 24, py + 17); cx.lineTo(px + 34, py + 26); cx.stroke(); }
  }
  // 掩體與木箱下方的影子
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const v = g[y][x]; if ((v === 2 || v === 6) && at(x, y + 1) === 0) { cx.fillStyle = "rgba(0,0,0,0.3)"; cx.fillRect(x * T + 3, (y + 1) * T, T - 6, 6); } }
}
let LC = null, LMASK = null;
function lightMask() {
  if (LMASK) return LMASK;
  LMASK = document.createElement("canvas"); LMASK.width = LMASK.height = 128; const g = LMASK.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.45, "rgba(0,0,0,0.75)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return LMASK;
}
function gfxDark() {
  const S = 0.5, W = Math.ceil(VW * S), H = Math.ceil(VH * S), fl = G.R.floor;   // 半解析度就夠（光是柔的），手機省效能
  if (!LC) { LC = document.createElement("canvas"); }
  if (LC.width !== W || LC.height !== H) { LC.width = W; LC.height = H; }
  const c = LC.getContext("2d"), sec = performance.now() / 1000, m = lightMask();
  c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, W, H);
  c.fillStyle = `rgba(${GFX_DARK[fl] || GFX_DARK[1]},${(GFX_A[fl] ?? 0.5) * (BGC.plate ? .52 : 1)})`; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = "destination-out";
  const hole = (x, y, r, a = 1) => { c.globalAlpha = a; c.drawImage(m, (x - r) * S, (y - r) * S, r * 2 * S, r * 2 * S); };
  for (const p of G.PL) if (p.hp > 0 && here(p)) hole(p.x, p.y, 250, 1);
  for (const [x, y, ph] of BGC.torches) hole(x, y + 6, CTRL.dimFlash ? 150 : 150 + 8 * Math.sin(sec * 8 + ph), 0.9);
  for (const [x, y] of BGC.lava) hole(x * T + 20, y * T + 20, 70, 0.55);
  let n = 0; if (G.bloomK && !CTRL.contrast) for (const b of G.bullets) { if (n++ > 60) break; hole(b.x, b.y, b.own === "e" ? 45 : 60, 0.5 * G.bloomK); }
  for (const it of G.pickups) if (it.kind === "weapon" || it.kind === "crystal" || it.kind === "relic") hole(it.x, it.y, 55, 0.45);
  for (const e of G.enemies) if (e.boss) hole(e.x, e.y, 140, 0.6);
  c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  cx.save(); cx.imageSmoothingEnabled = true; cx.drawImage(LC, 0, 0, VW, VH); cx.restore();
}
// 光裡的灰塵：每間房 36 顆，慢慢飄；靠近光（玩家、火把）才看得到
const DUST = { room: null, list: [], lights: [] };
function gfxDust() {
  if (DUST.room !== G.room) { DUST.room = G.room; DUST.list = []; for (let i = 0; i < 36; i++) DUST.list.push({ x: Math.random() * VW, y: Math.random() * VH, vx: (Math.random() - 0.5) * 6, vy: -2 - Math.random() * 5, ph: Math.random() * TAU, s: Math.random() < 0.3 ? 2 : 1 }); }
  const sec = performance.now() / 1000, dt = 1 / 60, fl = G.R.floor, col = fl === 3 ? "255,170,90" : fl === 2 ? "200,235,255" : fl === 4 ? "215,195,255" : fl === 5 ? "225,232,255" : "235,230,200";
  const lights = DUST.lights; lights.length = 0;
  for (const p of G.PL) if (p.hp > 0 && here(p)) lights.push(p.x, p.y, 1 / (250 * 250));
  for (const [x, y] of BGC.torches) lights.push(x, y, 1 / (150 * 150));
  for (const d of DUST.list) {
    d.x += (d.vx + Math.sin(sec * 0.7 + d.ph) * 4) * dt; d.y += d.vy * dt;
    if (d.y < -4) { d.y = VH + 4; d.x = Math.random() * VW; } if (d.x < -4) d.x = VW + 4; if (d.x > VW + 4) d.x = -4;
    if (outsideView(d.x, d.y, d.s)) continue;
    let nearest = 1;
    for (let i = 0; i < lights.length; i += 3) {
      const dx = d.x - lights[i], dy = d.y - lights[i + 1];
      nearest = Math.min(nearest, (dx * dx + dy * dy) * lights[i + 2]);
    }
    if (nearest >= 1) continue;
    const b = 1 - Math.sqrt(nearest);
    cx.fillStyle = `rgba(${col},${(0.25 + 0.35 * Math.sin(sec * 1.3 + d.ph) ** 2) * b})`; cx.fillRect(Math.round(d.x), Math.round(d.y), d.s, d.s);
  }
}
// 腳下影子（怪物、玩家）：讓角色「站在地上」
function gfxShadows() {
  cx.fillStyle = "rgba(0,0,0,0.32)";
  for (const e of G.enemies) { if (e.spawn > 0 || e.d?.ghost) continue; const r = e.r * (e.boss ? 1.1 : 0.95); cx.beginPath(); cx.ellipse(e.x, e.y + e.r * 0.85, r, r * 0.34, 0, 0, TAU); cx.fill(); }
  for (const p of G.PL) { if (p.hp <= 0 || !here(p)) continue; const r = p.r || 12; cx.beginPath(); cx.ellipse(p.x, p.y + r * 0.95, r * 0.95, r * 0.34, 0, 0, TAU); cx.fill(); }
}
// 每關淡淡的色調（疊在整個畫面，HUD 不受影響）
function gfxGrade() {
  const fl = G.R.floor; cx.save(); cx.globalCompositeOperation = "soft-light"; cx.fillStyle = `rgba(${GFX_TINT[fl] || GFX_TINT[1]},0.22)`; cx.fillRect(0, 0, VW, VH); cx.restore();
}
// 12-04 主人：Boss 房掩體（格子 6）的美術要配合每一關。苔石地窖＝長苔的石塊、冰晶礦坑＝冰晶塊、熔岩神殿＝黑曜石＋熔岩裂紋、
// 幽幽之境＝刻符文的幽冥石碑。相連的掩體格會接成一整塊（相鄰那邊不畫邊框）。
const COVER_PAL = {
  1: { out: "#07171b", top: "#839671", body: "#445e4b", dark: "#253d37", acc: "#709022", acc2: "#c8d44d" },
  2: { out: "#07172e", top: "#bfecff", body: "#569cc6", dark: "#325a81", acc: "#ffffff", acc2: "#c9f2ff" },
  3: { out: "#120807", top: "#4d3632", body: "#2e1f1c", dark: "#1c1210", acc: "#ff6418", acc2: "#ffd25a" },
  5: { out: "#0a0712", top: "#898ac0", body: "#473f72", dark: "#201935", acc: "#cfd8ff", acc2: "#ffffff" },
  4: { out: "#140e22", top: "#73639e", body: "#4a3d70", dark: "#30274c", acc: "#b8a8ff", acc2: "#f2eaff" },
};
function drawCover(x, y, px, py) {
  const g = G.room.grid, f = COVER_PAL[G.R.floor] ? G.R.floor : 1, P = COVER_PAL[f], r = hashRoom(x, y, 33);
  const nb = (dx, dy) => g[y + dy]?.[x + dx] === 6;
  const eL = !nb(-1, 0), eR = !nb(1, 0), eU = !nb(0, -1), eD = !nb(0, 1);
  const x0 = px + (eL ? 3 : 0), x1 = px + T - (eR ? 3 : 0), y0 = py + (eU ? 2 : 0), y1 = py + T - (eD ? 4 : 0), w = x1 - x0, h = y1 - y0;
  const R = (c, ax, ay, aw, ah) => { cx.fillStyle = c; cx.fillRect(Math.round(ax), Math.round(ay), Math.round(aw), Math.round(ah)); };
  if (eD) R("rgba(0,0,0,.38)", x0 + 3, y1, w - 1, 5);   // 落在地上的影子
  R(P.out, x0, y0, w, h);
  const ix = x0 + (eL ? 2 : 0), iy = y0 + (eU ? 2 : 0), iw = w - (eL ? 2 : 0) - (eR ? 2 : 0), ih = h - (eU ? 2 : 0) - (eD ? 2 : 0);
  R(P.body, ix, iy, iw, ih);
  if (eU) R(P.top, ix, iy, iw, 9);                       // 上面（受光）
  if (eD) R(P.dark, ix, iy + ih - 8, iw, 8);             // 正面下緣（背光）
  // 切成細小的石面鑿痕，連接處不重複描邊。
  if (eU) R(P.dark, ix, iy + 9, iw, 1);
  if (eD) R(P.out, ix, iy + ih - 3, iw, 1);
  for (let k = 0; k < 28; ++k) {
    const bx = ix + Math.floor(hashRoom(x, y, 144 + k) * (iw - 5));
    const by = iy + 1 + Math.floor(hashRoom(x, y, 182 + k) * (ih - 4));
    R(k % 3 ? "rgba(3,8,24,.15)" : "rgba(243,231,188,.18)", bx, by, 1 + k % 5, 1 + (k % 4 === 0 ? 1 : 0));
  }
  if (f === 1) {   // 苔石：石磚縫＋上面長苔、往下垂
    R(P.dark, ix, iy + 19, iw, 2); R(P.dark, ix + (r < 0.5 ? 12 : 22), iy + (eU ? 9 : 0), 2, 10); R(P.dark, ix + (r < 0.5 ? 26 : 8), iy + 21, 2, Math.max(0, ih - 29));
    if (eU) for (let k = 0; k < 5; k++) { const mx = ix + 2 + Math.floor(hashRoom(x, y, 40 + k) * (iw - 6)), len = 3 + Math.floor(hashRoom(x, y, 50 + k) * 9); R(P.acc, mx, iy, 4, 4 + len); R(P.acc2, mx, iy, 4, 2); }
  } else if (f === 2) {   // 冰晶：斜向反光＋頂上冒出冰刺
    cx.globalAlpha = 0.75; for (let k = 0; k < 10; k++) R(P.acc, ix + 6 + k * 2, iy + 26 - k * 2, 3, 2); cx.globalAlpha = 0.45; R(P.acc2, ix + 4, iy + 12, 2, Math.max(0, ih - 22)); cx.globalAlpha = 1;
    if (eU) { const sx = ix + 6 + Math.floor(r * (iw - 18)); R(P.out, sx - 1, y0 - 7, 8, 8); R(P.acc2, sx, y0 - 6, 6, 7); R(P.acc, sx + 1, y0 - 6, 2, 5); R(P.acc2, sx + 2, y0 - 10, 2, 4); if (r > 0.4) { const sx2 = sx + (sx > ix + iw / 2 ? -14 : 14); R(P.out, sx2 - 1, y0 - 4, 6, 5); R(P.acc2, sx2, y0 - 3, 4, 4); } }
  } else if (f === 3) {   // 黑曜石：之字形熔岩裂紋（橘＋黃芯）＋頂上餘燼
    let cx0 = ix + 8 + Math.floor(r * (iw - 20)), cy0 = iy + (eU ? 10 : 2);
    while (cy0 < iy + ih - 6) { const nx = clamp(cx0 + (hashRoom(x, cy0, 61) < 0.5 ? -5 : 5), ix + 3, ix + iw - 6); R(P.acc, Math.min(cx0, nx), cy0, Math.abs(nx - cx0) + 3, 3); R(P.acc, nx, cy0, 3, 6); R(P.acc2, nx + 1, cy0 + 1, 1, 4); cx0 = nx; cy0 += 6; }
    if (eU) { R(P.acc, ix + 5 + Math.floor(r * 20), iy + 3, 2, 2); R(P.acc2, ix + 14 + Math.floor(r * 14), iy + 5, 1, 1); }
  } else {   // 幽冥石碑：發光符文＋上緣的幽光
    const gx = ix + Math.floor(iw / 2) - 6, gy = iy + (eU ? 13 : 7);
    for (let dy = -9; dy <= 9; ++dy) {
      const w = 9 - Math.abs(dy);
      R(P.top, gx + 5 - w, gy + 5 + dy, 2 * w + 1, 1);
      if (w > 0) R(P.dark, gx + 6 - w, gy + 5 + dy, 2 * w - 1, 1);
    }
    R(P.acc2, gx + 5, gy, 2, 12); R(P.acc2, gx, gy + 4, 12, 2); if (r < 0.5) { R(P.acc, gx, gy, 2, 4); R(P.acc, gx + 10, gy + 8, 2, 4); } else { R(P.acc, gx + 10, gy, 2, 4); R(P.acc, gx, gy + 8, 2, 4); }
    if (eU) { cx.globalAlpha = 0.5; R(P.acc, ix, iy, iw, 2); cx.globalAlpha = 1; }
  }
  if (eU) {
    R("rgba(255,255,255,.35)", ix, iy, iw, 1);
    R("rgba(255,255,255,.30)", ix + 2, iy + 7, iw - 4, 1);
    if (f === 1 && r < .75) courtSprig(ix + 9 + Math.floor(r * 15), iy + 6, r < .28, COURT_COLORS[1], r < .30);
  }
  // 鎏金銅箍壓在連續牆面的兩端。
  for (const side of [-1, 1]) {
    if (!(side < 0 ? eL : eR)) continue;
    const bx = side < 0 ? ix + 1 : ix + iw - 5;
    R(P.out, bx - 1, iy, 6, ih); R(P.dark, bx, iy, 4, ih);
    R(P.body, bx + 1, iy, 1, ih - 1);
    for (const by of [iy + 1, iy + ih - 7]) {
      R(P.out, bx - 2, by - 1, 8, 7); R("#85532b", bx - 1, by, 6, 5);
      R("#d69951", bx - 1, by, 6, 2); R("#ffeab2", bx, by, 3, 1);
      R(P.out, bx + 1, by + 2, 2, 2); R("#ffcd68", bx + 1, by + 2, 1, 1);
    }
  }
}
function drawPixTile(st, v, x, y, px, py) {   // returns false -> caller uses the classic drawing for this cell
  const put = (k, f = 0) => { let s = spr(k); if (!s) { let n = 0; while (spr(k + "_" + n)) n++; if (!n) return false; s = spr(k + "_" + (f % n)); f = 0; }   /* strip "x.png" or separate "x_0.png, x_1.png..." */ cx.drawImage(s.img, (f % s.frames) * s.w, 0, s.w, s.h, px, py, T, T); return true; };

  // 失序世界沿用機關箱記號。門與其他四層共享旋轉與配對規則。
  if (G.R.floor === 5 && v === 2) { const ok = put(st + "crate"); if (ok) crateMark(px, py); return ok; }
  if (v === 1) {
    const border = !x || !y || x === RW - 1 || y === RH - 1;
    const below = y + 1 < RH ? G.room.grid[y + 1][x] : 1;
    return put(st + (!border && below !== 1 ? "wall_front" : "wall_top"));
  }
  if (v === 0 && isDoorTile(x, y)) {
    const s = spr(st + (locked() ? "door_locked" : "door_open")); if (!s) return false;
    // 兩格拼成一個門，四方的開門箭頭一律指向外側。北邊讓出月亮的位置。
    const side = !x || x === RW - 1, a = (side ? y < RH / 2 : x < RW / 2) ? 1 : -1;
    const b = (side ? x : y) === 0 ? 1 : -1;
    cx.save(); cx.translate(px + T / 2, py + T / 2);
    if (side) cx.transform(0, a, b, 0, 0, 0); else cx.scale(a, b);
    const h = BGC.plate && !y ? 18 : T;
    cx.drawImage(s.img, 0, 0, s.w, s.h, -T / 2, h === T ? -T / 2 : 28, T, h);
    cx.restore(); return true;
  }
  if (v === 0 || v === 6) {
    if (BGC.plate && (y <= 2 || y === RH - 2 || x <= 1 || x === RW - 2)) return true;
    if (BGC.plate) cx.globalAlpha = 0.105;
    const ok = put(st + "floor_" + (Math.floor(hashRoom(x, y, 101) * 4) % 4)) || put(st + "floor_0");
    if (BGC.plate) cx.globalAlpha = 1;
    return ok;
  }
  if (v === 2) return put(st + "crate");   // 木箱板條已含金色 X 和包角
  if (v === 3) { pitTile(px, py, x, y, put(st + "pit")); return true; }
  if (v === 4) return put("tiles/s2_ice");
  if (v === 5) { const k = floorKind(px + 20, py + 20); return k === "lava" ? put("tiles/s3_lava", animF(5)) : k === "warn" ? put("tiles/s3_vent_warn", CTRL.dimFlash ? 1 : animF(8)) : put("tiles/s3_vent_idle"); }
  return false;
}
// 11-29 owner: crates looked too much like walls -> bright gold frame, metal corner studs and a light X strap on top of the art
// 12-05 坑洞：洞裡全黑；只在「旁邊不是坑洞」的那幾邊畫一圈各關顏色的螢光，相鄰的坑洞連成一個大洞、中間不會有線
const PIT_GLOW = { 1: "125,255,170", 2: "122,232,255", 3: "255,138,58", 4: "200,138,255", 5: "207,216,255" };
function pitTile(px, py, x, y, textured = false) {
  const g = G.room.grid, isPit = (xx, yy) => yy >= 0 && yy < g.length && xx >= 0 && xx < g[0].length && g[yy][xx] === 3, c = PIT_GLOW[G.R?.floor] || PIT_GLOW[1];
  if (!textured) { cx.fillStyle = "#010103"; cx.fillRect(px, py, T, T); }
  const sides = [[!isPit(x, y - 1), px, py, T, 1], [!isPit(x, y + 1), px, py + T - 2, T, 1], [!isPit(x - 1, y), px, py, 1, T], [!isPit(x + 1, y), px + T - 2, py, 1, T]];
  for (const [on, sx, sy, w, h] of sides) {
    if (!on) continue;
    const ix = w === 1 ? (sx === px ? 1 : -1) : 0, iy = h === 1 ? (sy === py ? 1 : -1) : 0;
    for (let k = 0; k < 4; k++) { cx.fillStyle = `rgba(${c},${[0.85, 0.37, 0.14, 0.05][k]})`; cx.fillRect(sx + ix * k * 2, sy + iy * k * 2, w === 1 ? 2 : w, h === 1 ? 2 : h); }
  }
}
function crateMark(px, py) {
  const a = 6, b = T - 12;
  cx.strokeStyle = "#ffc25a"; cx.lineWidth = 2; cx.strokeRect(px + a, py + a, b, b);
  cx.strokeStyle = "rgba(255,226,160,0.85)"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(px + a + 3, py + a + 3); cx.lineTo(px + a + b - 3, py + a + b - 3); cx.moveTo(px + a + b - 3, py + a + 3); cx.lineTo(px + a + 3, py + a + b - 3); cx.stroke();
  cx.fillStyle = "#fff2c8"; for (const [dx, dy] of [[0, 0], [b, 0], [0, b], [b, b]]) cx.fillRect(px + a + dx - 2, py + a + dy - 2, 4, 4);
}
// 12-07 二王的冰：整間結冰（glaze 留幾塊沒結冰的島、tomb 只留房間中央）和可以打碎的冰牆
function iceTileSpr() { const tk = "tiles/s2_ice"; let ts = spr(tk), tf = animF(5); if (!ts && spr(tk + "_0")) { let n = 0; while (spr(tk + "_" + n)) n++; ts = spr(tk + "_" + (tf % n)); tf = 0; } return ts ? [ts, tf % ts.frames] : null; }
function drawRoomIce(t) {
  const tomb = t.kind === "tomb", warn = t.warn > 0, pu = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 70), is = warn ? null : iceTileSpr(), g = G.room.grid;
  cx.globalAlpha = warn ? 1 : Math.min(1, t.life * 2.5);
  for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) { const v = g[y][x]; if (v === 1 || v === 2 || v === 3 || v === 6 || outsideView(x * T + T / 2, y * T + T / 2, T / 2) || (tomb ? tombFree(t, x, y) : glazeFree(t, x, y))) continue; const px = x * T, py = y * T;
    if (warn) { cx.fillStyle = tomb ? `rgba(120,170,255,${0.10 + 0.14 * pu})` : `rgba(180,230,255,${0.08 + 0.12 * pu})`; cx.fillRect(px + 2, py + 2, T - 4, T - 4); cx.strokeStyle = `rgba(200,240,255,${0.35 + 0.4 * pu})`; cx.lineWidth = 1; cx.strokeRect(px + 4.5, py + 4.5, T - 9, T - 9); continue; }
    if (is) cx.drawImage(is[0].img, is[1] * is[0].w, 0, is[0].w, is[0].h, px, py, T, T); else { cx.fillStyle = "rgba(168,220,240,0.6)"; cx.fillRect(px + 1, py + 1, T - 2, T - 2); }
    if (tomb) { cx.fillStyle = "rgba(30,70,190,0.34)"; cx.fillRect(px, py, T, T); } }
  cx.globalAlpha = 1;
  if (tomb) { cx.strokeStyle = warn ? `rgba(140,255,160,${0.5 + 0.5 * pu})` : "rgba(140,255,160,0.55)"; cx.lineWidth = 2; cx.setLineDash([8, 6]); cx.beginPath(); cx.ellipse(VW / 2, VH / 2, t.kx * T, t.ky * T, 0, 0, TAU); cx.stroke(); cx.setLineDash([]); }
  else if (warn) { cx.strokeStyle = `rgba(140,255,160,${0.5 + 0.5 * pu})`; cx.lineWidth = 2; cx.setLineDash([8, 6]); for (const q of t.isl) { cx.beginPath(); cx.arc(q[0] * T + 20, q[1] * T + 20, t.ir * T - 4, 0, TAU); cx.stroke(); } cx.setLineDash([]); }
}
function drawIceWall(t) {
  const px = t.tx * T, py = t.ty * T;
  if (t.warn > 0) { const pu = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 55); cx.fillStyle = `rgba(190,240,255,${0.12 + 0.2 * pu})`; cx.fillRect(px + 3, py + 3, T - 6, T - 6); cx.strokeStyle = `rgba(220,250,255,${0.5 + 0.5 * pu})`; cx.lineWidth = 2; cx.strokeRect(px + 4, py + 4, T - 8, T - 8); return; }
  if (t.life < 1.2 && (CTRL.dimFlash || Math.floor(t.life * 8) % 2 === 0)) cx.globalAlpha = CTRL.dimFlash ? 0.74 : 0.55;   // 快融化了：閃
  cx.fillStyle = "rgba(0,0,0,0.28)"; cx.fillRect(px + 3, py + T - 4, T - 6, 6);
  cx.fillStyle = "#16324e"; cx.fillRect(px + 1, py + 1, T - 2, T - 2);
  cx.fillStyle = "#7cc4e8"; cx.fillRect(px + 3, py + 3, T - 6, T - 6);
  cx.fillStyle = "#dff6ff"; cx.fillRect(px + 3, py + 3, T - 6, 8); cx.fillRect(px + 3, py + 3, 4, T - 14);
  cx.fillStyle = "#a8e0f8"; cx.fillRect(px + 9, py + 13, T - 16, 6);
  cx.fillStyle = "#3f86b8"; cx.fillRect(px + 3, py + T - 11, T - 6, 8); cx.fillRect(px + T - 8, py + 11, 5, T - 22);
  cx.fillStyle = "#ffffff"; cx.fillRect(px + 7, py + 6, 6, 2); cx.fillRect(px + 7, py + 8, 2, 4); cx.fillRect(px + 22, py + 16, 4, 2);
  if (t.hp0 && t.hp < t.hp0 * 0.6) { cx.fillStyle = "#16324e"; cx.fillRect(px + 12, py + 6, 2, 8); cx.fillRect(px + 14, py + 14, 2, 6); cx.fillRect(px + 16, py + 20, 6, 2); cx.fillRect(px + 22, py + 22, 2, 8); if (t.hp < t.hp0 * 0.3) { cx.fillRect(px + 24, py + 6, 2, 10); cx.fillRect(px + 8, py + 24, 8, 2); cx.fillRect(px + 26, py + 16, 6, 2); } }
  cx.globalAlpha = 1;
}
function drawLavaTile(px, py, k) {
  if (k === "lava") { const g = cx.createRadialGradient(px + 20, py + 20, 2, px + 20, py + 20, 26); g.addColorStop(0, "#ffe08a"); g.addColorStop(0.5, "#ff7a2a"); g.addColorStop(1, "#a02a10"); cx.fillStyle = g; cx.fillRect(px + 1, py + 1, T - 2, T - 2); return; }
  cx.fillStyle = "#3a1a12"; cx.fillRect(px + 2, py + 2, T - 4, T - 4);
  cx.strokeStyle = k === "warn" ? `rgba(255,${CTRL.dimFlash ? 165 : 120 + Math.floor(Math.sin(performance.now() / 60) * 60)},40,0.95)` : "rgba(255,110,40,0.35)"; cx.lineWidth = k === "warn" ? 3 : 1.5;
  cx.beginPath(); cx.moveTo(px + 6, py + 14); cx.lineTo(px + 18, py + 22); cx.lineTo(px + 30, py + 10); cx.moveTo(px + 18, py + 22); cx.lineTo(px + 22, py + 34); cx.stroke();
}
// 11-29 side story drawing: fireflies, the note, 小禾 / 麻糬 / the neighbour, speech bubble
function fireflies(x, y, n = 4, rad = 16) {
  const t = performance.now() / 1000;
  for (let i = 0; i < n; i++) { const a = t * (0.9 + i * 0.23) + i * 1.7, px = x + Math.cos(a) * rad * (0.7 + 0.3 * Math.sin(t * 1.3 + i)), py = y - 8 + Math.sin(a * 1.4) * rad * 0.6;
    const g = 0.5 + 0.5 * Math.sin(t * 4 + i * 2); cx.fillStyle = `rgba(200,255,120,${0.15 + 0.2 * g})`; cx.beginPath(); cx.arc(px, py, 5, 0, TAU); cx.fill(); cx.fillStyle = `rgba(235,255,170,${0.6 + 0.4 * g})`; cx.fillRect(px - 1, py - 1, 2, 2); }
}
function drawLoreItem(it) {
  const bob = Math.sin(performance.now() / 500 + it.x) * 2;
  cx.fillStyle = "rgba(220,255,150,0.13)"; cx.beginPath(); cx.arc(it.x, it.y, 20, 0, TAU); cx.fill();
  const fs = spr("story/frag_" + it.id); if (fs) { blit(fs, it.x, it.y + bob, 0, 30); fireflies(it.x, it.y, 3, 18); return; }   // 11-29 pixel art: each piece has its own object
  cx.save(); cx.translate(it.x, it.y + bob); cx.rotate(-0.18);
  cx.fillStyle = "#e9dcb8"; cx.fillRect(-8, -10, 16, 20); cx.fillStyle = "#c9b88e"; cx.fillRect(-8, 6, 16, 4);
  cx.fillStyle = "#8a7a5a"; for (let i = 0; i < 4; i++) cx.fillRect(-5, -6 + i * 4, i === 3 ? 6 : 10, 1);
  cx.restore(); fireflies(it.x, it.y, 3, 18);
}
// 12-03 打擊感（畫面層）：自己掉血＝紅邊閃＋震動＋手機震動＋短暫慢動作（用偵測掉血，所以連線的房客也有）；低血量紅邊心跳；Boss 倒下白閃。
// 省電畫質只畫四條邊框（不用漸層）。數值在 data.js DATA.feel。
const FEEL = { hp: -1, red: 0, t: performance.now() };
function feelFx() {
  const now = performance.now(), dt = Math.min(0.1, (now - FEEL.t) / 1000); FEEL.t = now;
  const P = G.ME, F = DATA.feel;
  if (P && G.state === "play") {
    if (FEEL.hp >= 0 && P.hp < FEEL.hp && !CTRL.feel) { if (CTRL.vib && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(35); } catch { } }   /* 打擊感關掉＝跟以前一樣只震手機 */
    else if (FEEL.hp >= 0 && P.hp < FEEL.hp) {
      FEEL.red = F.hurt.red; G.shake = Math.max(G.shake, F.hurt.shake); G.hitstop = Math.max(G.hitstop, F.hurt.slow);
      if (CTRL.vib && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(F.hurt.vib); } catch { }
    }
    FEEL.hp = P.hp;
  } else FEEL.hp = -1;
  FEEL.red = Math.max(0, FEEL.red - dt * 1.6);
  let red = FEEL.red;
  if (CTRL.feel && P && G.state === "play" && P.hp > 0 && P.hp / P.maxHp <= F.low.pct) red = Math.max(red, F.low.red * (CTRL.dimFlash ? 0.75 : 0.5 + 0.5 * Math.sin(now / 1000 * TAU * F.low.beat)));
  if (CTRL.dimFlash) red *= 0.4;
  if (red > 0.01) {
    if (G.lowFx) { const w = 14; cx.fillStyle = `rgba(255,30,40,${red})`; cx.fillRect(0, 0, VW, w); cx.fillRect(0, VH - w, VW, w); cx.fillRect(0, 0, w, VH); cx.fillRect(VW - w, 0, w, VH); }
    else { const g = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.62); g.addColorStop(0, "rgba(255,30,40,0)"); g.addColorStop(1, `rgba(255,30,40,${red})`); cx.fillStyle = g; cx.fillRect(0, 0, VW, VH); }
  }
  if (G.whiteFx > 0) {
    if (!CTRL.dimFlash) { cx.fillStyle = `rgba(255,255,255,${G.focusFX?.risk?Math.min(.12,G.whiteFx):G.whiteFx})`; cx.fillRect(0, 0, VW, VH); }
    G.whiteFx = Math.max(0, G.whiteFx - dt * 1.2);
  }
}
function glowAt(x, y, r, col, a) { if (G.bloomK) moonGlow(x, y, r, col, a * 1.8); }
function drawNpc(it) {
  const x = Math.round(it.x), y = Math.round(it.y), t = performance.now() / 1000;
  { // 11-29 pixel art (story/*.png): people 24x24 drawn x2, feet at +18; the lamp and the camp fire light the cellar around them
    const gi = +String(it.id).slice(1) || 0, sp = it.id === "xh" ? spr("story/xiaohe") : it.id === "cat" ? spr("story/cat") : it.id === "rw" ? spr("story/rowen") : it.id === "ke" ? spr("story/ke") : spr("story/villager_" + gi);
    if (sp) {
      const flick = 0.85 + 0.15 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 7.1);
      if (it.id === "xh") { const ls = spr("story/lamp"); glowAt(x - 26, y - 6, 70, "200,255,140", 0.22 * flick); if (ls) blit(ls, x - 26, y - 4, animF(4, 1), 24); }
      else if (it.id === "rw") {   // 12-06 羅雯：攤在桌上的巨大設計圖（藍底白線），桌邊一盞小燈
        glowAt(x - 50, y + 2, 80, "180,220,255", 0.16 * flick); cx.fillStyle = "#3a2618"; cx.fillRect(x - 86, y + 4, 60, 22); cx.fillStyle = "#24160e"; cx.fillRect(x - 82, y + 26, 6, 10); cx.fillRect(x - 36, y + 26, 6, 10);
        cx.fillStyle = "#2a5aa0"; cx.fillRect(x - 84, y - 8, 56, 16); cx.fillStyle = "#cfe4ff"; for (let i = 0; i < 6; i++) cx.fillRect(x - 80 + i * 9, y - 5 + (i % 2) * 4, 6, 1); cx.fillRect(x - 70, y - 6, 1, 12); cx.fillRect(x - 46, y - 6, 1, 12);
        cx.beginPath(); cx.strokeStyle = "#cfe4ff"; cx.lineWidth = 1; cx.arc(x - 56, y, 4, 0, TAU); cx.stroke();
      }
      else if (it.id === "ke") { const fs = spr("story/campfire"); glowAt(x - 44, y + 4, 100, "255,150,60", 0.24 * flick); cx.fillStyle = "#3a2a20"; cx.fillRect(x - 64, y - 12, 40, 38); cx.fillStyle = "#5a4030"; cx.fillRect(x - 66, y - 16, 44, 6); if (fs) blit(fs, x - 44, y + 8, animF(8, 3), 36); }   // 12-06 小克：坐在熔爐邊
      else if (it.id !== "cat") { const fs = spr("story/campfire"), bs = spr("story/bench"); glowAt(x - 44, y + 4, 90, "255,170,80", 0.2 * flick); if (bs) blit(bs, x - 44, y + 34, 0, 48); if (fs) blit(fs, x - 44, y + 6, animF(8, gi), 40); }
      cx.fillStyle = "rgba(0,0,0,0.32)"; cx.beginPath(); cx.ellipse(x, y + (it.id === "cat" ? 9 : 18), it.id === "cat" ? 13 : 12, 4, 0, 0, TAU); cx.fill();
      blit(sp, x, y, animF(it.id === "cat" ? 3 : 2, x * 0.01), it.id === "cat" ? 34 : 48, it.id[0] === "g");
      if (it.id === "xh") fireflies(x - 26, y - 10, 4, 24);
      if (dist(G.P, it) < 140) { const L = npcLines(it.id); cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = it.id === "xh" ? "#c8f0a0" : "#e8e0c8"; cx.fillText(L?.who ?? "", x, y - 30); }
      return;
    }
  }
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(x, y + 14, 13, 4, 0, 0, TAU); cx.fill();
  if (it.id === "cat") {   // 麻糬: a round fat cat, tail swinging
    const sw = Math.sin(t * 2) * 3; cx.fillStyle = "#f2ede4"; cx.fillRect(x - 9, y + 2, 18, 11); cx.fillRect(x - 7, y - 4, 12, 8);
    cx.fillRect(x - 7, y - 7, 3, 3); cx.fillRect(x + 2, y - 7, 3, 3); cx.fillStyle = "#c9b8a0"; cx.fillRect(x + 9, y + 4 + sw * 0.3, 5, 3); cx.fillRect(x + 12, y + 1 + sw * 0.5, 3, 4);
    cx.fillStyle = "#3a2f2a"; cx.fillRect(x - 4, y - 1, 2, 1); cx.fillRect(x + 1, y - 1, 2, 1); return;
  }
  const xh = it.id === "xh", gi = +String(it.id).slice(1) || 0;
  const coat = xh ? "#3a4a6a" : ["#8a5a3a", "#5a3a7a", "#a0607a", "#d0c8a0", "#7a6a5a", "#4a7a5a", "#6a6a6a", "#e0e0e8"][gi % 8];
  cx.fillStyle = coat; cx.fillRect(x - 8, y - 6, 16, 18); cx.fillStyle = "#2a2a3a"; cx.fillRect(x - 6, y + 12, 5, 3); cx.fillRect(x + 1, y + 12, 5, 3);
  if (xh) { cx.fillStyle = "#8a6a4a"; cx.fillRect(x - 6, y, 12, 10); cx.fillStyle = "#c8c8d0"; cx.fillRect(x + 3, y + 3, 2, 5); }   // leather apron + a key
  cx.fillStyle = "#f0c8a0"; cx.fillRect(x - 6, y - 18, 12, 12);
  cx.fillStyle = xh ? "#3a2a1a" : ["#e8c070", "#2a2a2a", "#c05a3a", "#f0f0f0", "#b0b0b0", "#5a3a2a", "#6a4a2a", "#3a3a4a"][gi % 8]; cx.fillRect(x - 7, y - 20, 14, 5); cx.fillRect(x - 7, y - 17, 3, 6);
  cx.fillStyle = "#2a1a1a"; cx.fillRect(x - 3, y - 13, 2, 2); cx.fillRect(x + 2, y - 13, 2, 2);
  if (xh) {   // the firefly lamp beside him, always lit
    const lx = x - 22, ly = y - 2, g = 0.75 + 0.25 * Math.sin(t * 2.3);
    if (G.bloomK) moonGlow(lx, ly, 46, "210,255,140", .5 * g);
    cx.fillStyle = "#4a3a2a"; cx.fillRect(lx - 1, ly - 14, 2, 4); cx.fillRect(lx - 6, ly + 8, 12, 3); cx.fillStyle = `rgba(220,255,150,${g})`; cx.fillRect(lx - 5, ly - 10, 10, 18);
    cx.strokeStyle = "#4a3a2a"; cx.lineWidth = 1; cx.strokeRect(lx - 5.5, ly - 10.5, 11, 19); fireflies(lx, ly - 4, 3, 22);
  }
  if (dist(G.P, it) < 140) { const L = npcLines(it.id); cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = xh ? "#c8f0a0" : "#e8e0c8"; cx.fillText(L?.who ?? "", x, y - 26); }
}
function drawStoryFx() {
  const L = G.room?.lore; if (L && L.where === "crate" && L.tgt && !L.placed && G.room.grid[L.tgt[1]]?.[L.tgt[0]] === 2) fireflies(L.tgt[0] * T + 20, L.tgt[1] * T + 14, 4, 18);
  // 12-05 主人：NPC 對話改成劇情遊戲那種畫面下方的對話框（14c drawNpcDialog），這裡只剩螢火蟲
}
// 12-06 稀有度只是顯示用（照原本的價格分級，不改任何數值）：普通 灰白、稀有 藍、史詩 紫、傳說（神器）紅金；遺物金色，只能拿一次的稀有遺物藍色
const RARE_RELICS = ["siphon", "thrift"];
function itemRarity(it) {
  if (it.kind === "weapon") { const w = DATA.weapons[it.id]; if (!w) return null; if (w.artifact) return { tag: _L("神器・傳說"), col: "#ff5a4a" }; const p = w.price ?? 0; return p >= 28 ? { tag: _L("武器・史詩"), col: "#c48aff" } : p >= 22 ? { tag: _L("武器・稀有"), col: "#5ab0ff" } : { tag: _L("武器・普通"), col: "#d8dce8" }; }
  if (it.kind === "relic") return RARE_RELICS.includes(it.id) ? { tag: _L("遺物・稀有"), col: "#5ab0ff" } : { tag: _L("遺物"), col: "#ffd25a" };
  return null;
}
// 金幣散落時逐格共用圖示規格，避免每件物品都重建八個陣列。
const ITEM_SPRITES = {
  coin: { key: "items/coin", width: 20 }, crystal: { key: "items/crystal", width: 22 },
  heartsmall: { key: "items/heart_small", width: 22 }, heart: { key: "items/heart_big", width: 32 },
  chest: { key: "items/chest_closed", width: 46 }, portal: { key: "items/portal", width: 0 },
  weapon: { key: "weapons/", width: 0 }, relic: { key: "relics/", width: 32 },
};
function drawItem(it) {
  if (!validPickup(it)) { if (it) it.gone = true; return; }   // 11-30 資料壞掉的東西直接移除，不讓畫面出錯
  if (it.kind === "lore") { drawLoreItem(it); return; }
  if (it.kind === "armor") { drawArmItem(it); return; }   // 12-13 盔甲
  if (it.kind === "npc") { drawNpc(it); return; }  if (it.kind === "bombitem" || it.kind === "magnetitem") { const bob = Math.sin(performance.now() / 200) * 2; cx.fillStyle = it.kind === "bombitem" ? "rgba(255,120,60,0.25)" : "rgba(120,200,255,0.25)"; cx.beginPath(); cx.arc(it.x, it.y, 15, 0, TAU); cx.fill(); cx.font = "20px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(it.kind === "bombitem" ? "💣" : "🧲", it.x, it.y + 7 + bob); return; }
  if (it.kind === "fuse") { const blink = CTRL.dimFlash ? 1 : Math.floor(it.t * 8) % 2; cx.fillStyle = `rgba(255,60,40,${0.12 + 0.12 * blink})`; cx.strokeStyle = "rgba(255,80,60,0.9)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.stroke(); cx.font = "24px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText("💣", it.x, it.y + 8); cx.font = "13px Cubic11, sans-serif"; cx.fillStyle = "#fff"; cx.fillText(Math.max(0, it.t).toFixed(1), it.x, it.y - 18); return; }
  if (it.kind === "reroll") { const RC = rerollCost(), ok = G.P.coins >= RC.coins && G.R.crystals >= RC.crystals, t = performance.now() / 600; cx.fillStyle = "rgba(122,232,255,0.15)"; cx.strokeStyle = ok ? "#7ae8ff" : "#888"; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r, t, t + TAU * 0.8); cx.stroke(); cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.font = "18px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText("🔄", it.x, it.y + 6); cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = ok ? "#7ae8ff" : "#ff6a6a"; cx.fillText(`💰${RC.coins} 💎${RC.crystals}`, it.x, it.y + 36); return; }
  if (it.kind === "safe") { cx.fillStyle = "rgba(90,255,140,0.22)"; cx.strokeStyle = "rgba(120,255,160,0.95)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); cx.stroke(); cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#c8ffd8"; cx.fillText(_L("安全"), it.x, it.y + 4); return; }
  if (it.kind === "nuke") { cx.fillStyle = `rgba(255,40,30,${CTRL.dimFlash ? 0.12 : 0.08 + 0.18 * (1 - Math.max(0, it.t) / 2.2) + 0.06 * Math.sin(performance.now() / 70)})`; cx.fillRect(0, 0, VW, VH); cx.font = "26px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(`☢ ${Math.max(0, it.t).toFixed(1)}`, VW / 2, 60); return; }
  const bob = Math.sin(performance.now() / 300 + it.x) * 3;
  if (it.kind === "mp" || it.kind === "mppot") {   // 12-01 藍量模式：藍色 MP 球／藥水瓶
    const s = it.kind === "mppot" ? 1.3 : it.r / 9, y = it.y + bob; cx.fillStyle = "rgba(90,150,255,0.25)"; cx.beginPath(); cx.arc(it.x, y, 12 * s, 0, TAU); cx.fill();
    if (it.kind === "mppot") { cx.fillStyle = "#d8e4ff"; cx.fillRect(it.x - 3, y - 14, 6, 5); cx.fillStyle = "#3a6ad8"; cx.beginPath(); cx.arc(it.x, y, 9, 0, TAU); cx.fill(); cx.fillStyle = "#9ac8ff"; cx.fillRect(it.x - 4, y - 4, 3, 3); }
    else if (it.crystal) { const h = 16 + Math.sin(performance.now() / 200) * 1.5; cx.fillStyle = "#3a7aff"; cx.beginPath(); cx.moveTo(it.x, y - h); cx.lineTo(it.x + 9, y); cx.lineTo(it.x, y + h * 0.6); cx.lineTo(it.x - 9, y); cx.closePath(); cx.fill(); cx.fillStyle = "#bfe0ff"; cx.beginPath(); cx.moveTo(it.x, y - h); cx.lineTo(it.x + 4, y - 2); cx.lineTo(it.x, y + 2); cx.closePath(); cx.fill(); }   // 12-03 房間藍晶
    else { cx.fillStyle = "#4a8aff"; cx.beginPath(); cx.arc(it.x, y, 6 * s, 0, TAU); cx.fill(); cx.fillStyle = "#cfe4ff"; cx.fillRect(it.x - 2 * s, y - 3 * s, 2 * s, 2 * s); }
    if (it.price) { cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = G.P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText(`💰${it.price}  +${DATA.mana.potion.amount}MP`, it.x, it.y + 32); }
    return; }
  if (it.kind === "spring") { const t = performance.now() / 500; cx.fillStyle = it.used ? "rgba(80,90,110,0.5)" : "rgba(70,130,255,0.35)"; cx.beginPath(); cx.ellipse(it.x, it.y, it.r + 6, (it.r + 6) * 0.6, 0, 0, TAU); cx.fill();
    if (!it.used) { for (let i = 0; i < 3; i++) { cx.strokeStyle = `rgba(150,200,255,${0.6 - i * 0.18})`; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(it.x, it.y, (it.r - 4) * ((t + i / 3) % 1), (it.r - 4) * 0.6 * ((t + i / 3) % 1), 0, 0, TAU); cx.stroke(); } }
    cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = it.used ? "#889" : "#9ac8ff"; cx.fillText(it.used ? _L("乾掉的魔力泉") : _L("💧 魔力泉（走進去補滿 MP）"), it.x, it.y - it.r - 6); return; }
  if (it.kind === "altar") {   // 12-02 貪婪祭壇：暗紅石台＋骷髏，站上去會跑一圈進度
    const t = performance.now() / 400, R = it.r; cx.fillStyle = it.used ? "rgba(70,40,50,0.55)" : `rgba(150,20,40,${0.3 + 0.08 * Math.sin(t)})`; cx.beginPath(); cx.ellipse(it.x, it.y, R + 10, (R + 10) * 0.6, 0, 0, TAU); cx.fill();
    cx.fillStyle = it.used ? "#3a2a30" : "#5a1a24"; cx.fillRect(it.x - 16, it.y - 14, 32, 22); cx.fillStyle = it.used ? "#4a3a40" : "#8a2a36"; cx.fillRect(it.x - 20, it.y - 18, 40, 6);
    cx.font = "18px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(it.used ? "💀" : "☠", it.x, it.y + 2);
    if (!it.used && it.hold > 0) { cx.strokeStyle = "#ff4a5a"; cx.lineWidth = 4; cx.beginPath(); cx.arc(it.x, it.y - 4, R + 4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, it.hold / DATA.altar.hold)); cx.stroke(); }
    cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = it.used ? "#a88" : "#ff8a9a"; cx.fillText(it.used ? _L("祭壇已接受詛咒") : _L("☠ 貪婪祭壇"), it.x, it.y - R - 14);
    if (!it.used) { cx.fillStyle = "#ffd0d6"; cx.fillText(_L("站上去 1.5 秒：這層怪物更強、Boss 結晶 ×2"), it.x, it.y + R + 22); }
    return; }
  if (it.kind === "trialgo") {   // 12-05 試煉法陣：紅色旋轉法陣，站上去跑一圈進度
    const t = performance.now() / 700, R = it.r; cx.fillStyle = `rgba(220,40,30,${0.22 + 0.08 * Math.sin(t * 3)})`; cx.beginPath(); cx.ellipse(it.x, it.y, R + 8, (R + 8) * 0.6, 0, 0, TAU); cx.fill();
    cx.strokeStyle = "rgba(255,110,70,0.9)"; cx.lineWidth = 2; for (let i = 0; i < 2; i++) { cx.beginPath(); cx.ellipse(it.x, it.y, R - i * 9, (R - i * 9) * 0.6, 0, t * (i ? -1 : 1), t * (i ? -1 : 1) + TAU * 0.75); cx.stroke(); }
    cx.font = "20px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText("⚔", it.x, it.y + 7);
    if (it.hold > 0) { cx.strokeStyle = "#ffd25a"; cx.lineWidth = 4; cx.beginPath(); cx.arc(it.x, it.y, R + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, it.hold / DATA.trial.hold)); cx.stroke(); }
    cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#ff9a7a"; cx.fillText(_L("⚔ 接受試煉"), it.x, it.y - R - 12);
    cx.fillStyle = "#ffd8cc"; cx.fillText(_L("站上去：更難的一波（必出菁英）→ 選祝福"), it.x, it.y + R + 22);
    return; }
  if (it.kind === "bless") {   // 12-05 試煉祝福：金色光柱＋圖示＋名字
    const B = DATA.trial.bless[it.id]; if (!B) { it.gone = true; return; } const t = performance.now() / 300, y = it.y + Math.sin(t + it.x) * 3;
    if (G.bloomK) moonGlow(it.x, y, 30, "255,210,98", .7);
    cx.font = "24px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.fillText(B.icon, it.x, y + 8);
    cx.font = "13px Cubic11, sans-serif"; cx.fillStyle = "#ffe14a"; cx.fillText(B.name, it.x, it.y + 40);
    cx.font = "11px Cubic11, sans-serif"; cx.fillStyle = "#fff4cc"; cx.fillText(B.desc.length > 14 ? B.desc.slice(0, 14) + "…" : B.desc, it.x, it.y + 55);
    return; }
  const isp = ITEM_SPRITES[it.kind];
  const is = isp && spr(it.kind === "weapon" || it.kind === "relic" ? isp.key + it.id : isp.key);
  if (is) {
    const dy = it.kind === "coin" || it.kind === "portal" ? 0 : bob;
    const RA = itemRarity(it);   // 12-06 日本創作者回饋：物品種類和稀有度一眼看不出 → 地上加稀有度顏色光圈＋上方小標籤
    if (RA) { const t = performance.now() / 500; cx.fillStyle = RA.col + "2e"; cx.beginPath(); cx.ellipse(it.x, it.y + 14, 22, 9, 0, 0, TAU); cx.fill(); cx.strokeStyle = RA.col; cx.lineWidth = 2; cx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3); cx.beginPath(); cx.ellipse(it.x, it.y + 14, 22, 9, 0, t, t + TAU * 0.8); cx.stroke(); cx.globalAlpha = 1;
      cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; const w = cx.measureText(RA.tag).width + 8, ty = it.y - 30 + dy; cx.fillStyle = "rgba(8,8,16,0.78)"; cx.fillRect(Math.round(it.x - w / 2), ty - 10, Math.round(w), 14); cx.fillStyle = RA.col; cx.fillRect(Math.round(it.x - w / 2), ty + 3, Math.round(w), 1); cx.fillText(RA.tag, it.x, ty + 1); }
    if (it.kind === "relic") { cx.fillStyle = "rgba(255,210,90,0.18)"; cx.beginPath(); cx.arc(it.x, it.y, 18, 0, TAU); cx.fill(); }
    if (it.kind === "weapon") { cx.shadowColor = DATA.weapons[it.id].color; cx.shadowBlur = G.bloomK ? G.bloomK * 12 : 0; }
    blit(is, it.x, it.y + dy, animF(8, it.x), it.kind === "portal" ? it.r * 2.4 : isp.width || is.w * 2);
    cx.shadowBlur = 0;
    if (it.price) { cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = G.P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText("💰" + it.price, it.x, it.y + 34); }
    return;
  }
  if (it.kind === "coin") { cx.fillStyle = "#ffd25a"; cx.beginPath(); cx.arc(it.x, it.y, 6, 0, TAU); cx.fill(); cx.fillStyle = "#b8901a"; cx.fillRect(it.x - 1, it.y - 3, 2, 6); return; }
  if (it.kind === "crystal") { cx.fillStyle = "#7ae8ff"; cx.beginPath(); cx.moveTo(it.x, it.y - 10 + bob); cx.lineTo(it.x + 7, it.y + bob); cx.lineTo(it.x, it.y + 10 + bob); cx.lineTo(it.x - 7, it.y + bob); cx.fill(); return; }
  if (it.kind === "heartsmall" || it.kind === "heart") { cx.font = (it.kind === "heart" ? 26 : 18) + "px sans-serif"; cx.textAlign = "center"; cx.fillText("❤", it.x, it.y + 7 + bob); }
  if (it.kind === "ebomb") {   // 11-30 怪物的延遲炸彈：地上紅圈慢慢填滿＋炸彈從怪物身上拋過來
    const t0 = it.t0 || 1.2, f = Math.max(0, Math.min(1, 1 - it.t / t0)), fl = CTRL.dimFlash || Math.floor(performance.now() / (it.t < 0.4 ? 50 : 110)) % 2;
    cx.fillStyle = `rgba(255,${fl ? 70 : 110},40,${0.1 + 0.18 * f})`; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill();
    cx.fillStyle = `rgba(255,90,40,${0.22 + 0.2 * f})`; cx.beginPath(); cx.arc(it.x, it.y, it.r * f, 0, TAU); cx.fill();
    cx.strokeStyle = "rgba(255,120,60,0.95)"; cx.lineWidth = 2; cx.setLineDash([6, 4]); cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.stroke(); cx.setLineDash([]);
    const fly = Math.min(1, (t0 - it.t) / 0.45);
    if (it.sx !== undefined) { const bx = it.sx + (it.x - it.sx) * fly, by = it.sy + (it.y - it.sy) * fly - Math.sin(Math.PI * fly) * 70; cx.fillStyle = "#1a1a1a"; cx.beginPath(); cx.arc(bx, by, 7, 0, TAU); cx.fill(); cx.fillStyle = fl ? "#ffd25a" : "#ff5a2a"; cx.fillRect(bx + 3, by - 9, 3, 3); }
    return; }
  if (it.kind === "warn") { cx.strokeStyle = `rgba(255,80,80,${1 - it.t})`; cx.lineWidth = 3; cx.beginPath(); cx.arc(it.x, it.y, it.r * (1 - it.t * 0.5), 0, TAU); cx.stroke(); cx.fillStyle = "rgba(255,60,60,0.15)"; cx.beginPath(); cx.arc(it.x, it.y, it.r, 0, TAU); cx.fill(); return; }
  if (it.kind === "weapon") { const w = DATA.weapons[it.id]; cx.save(); cx.translate(it.x, it.y + bob); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 12 : 0; cx.fillRect(-14, -4, 28, 8); cx.fillRect(-14, 0, 7, 10); cx.restore(); }
  if (it.kind === "relic") { const d = DATA.relics[it.id]; cx.fillStyle = "rgba(255,210,90,0.18)"; cx.beginPath(); cx.arc(it.x, it.y, 18, 0, TAU); cx.fill(); if (icSpr(d.icon)) icDraw(d.icon, it.x - 12, it.y - 12 + bob, 24); else { cx.font = "22px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffd25a"; cx.fillText(d.icon, it.x, it.y + 8 + bob); } }   // 12-01 像素圖示
  if (it.kind === "chest") { cx.fillStyle = "#b8801a"; cx.fillRect(it.x - 20, it.y - 14 + bob, 40, 28); cx.fillStyle = "#ffd25a"; cx.fillRect(it.x - 20, it.y - 4 + bob, 40, 5); cx.fillRect(it.x - 4, it.y - 4 + bob, 8, 10); }
  if (it.kind === "portal") { const t = performance.now() / 400; for (let i = 0; i < 3; i++) { cx.strokeStyle = `hsla(${200 + i * 40},90%,65%,0.8)`; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(it.x, it.y, it.r - i * 7 + Math.sin(t + i) * 3, (it.r - i * 7) * 0.6, t * 0.3, 0, TAU); cx.stroke(); } }
  if (it.price) { cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = G.P.coins >= it.price ? "#ffd25a" : "#ff6a6a"; cx.fillText("💰" + it.price, it.x, it.y + 34); }
}
// 暫停、單人地圖與結算仍會重繪，這些畫面不一定更新粒子的壽命。
function canEmitAmbient() {
  if (G.parts.length >= (G.particleCap ?? 420)) return false;
  if (NET.role === "guest") return G.state !== "over";
  return simOn() && (!G.mapBig || !!NET.role);
}
function drawEnemy(e) {
  if (e.projG && !(e.spawn > 0)) { anomDrawProj(e); return; }   // 12-15 失序世界的王「不存在之物」：程式畫的四維立方體投影
  if (e.spawn > 0) { cx.strokeStyle = "rgba(255,90,140,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r * Math.max(.15,1.6 - e.spawn), 0, TAU); cx.stroke(); return; }
  const blink = (e.st === "wind" || e.st === "fuse" || e.st === "aim") && (CTRL.dimFlash || Math.floor(performance.now() / 80) % 2);
  const es = e.boss ? spr(`bosses/boss${G.R.floor}_${e.st === "move" || e.st === "idle" ? "idle" : "attack"}`) || spr(`bosses/boss${G.R.floor}_idle`) : spr("enemies/" + e.type);
  if (es) {
    const pop = e.pop > 0 ? 1 + e.pop : 1; if (e.pop > 0) e.pop = Math.max(0, e.pop - 0.05);   /* 12-03 被打到縮放彈跳 */
    const dw = e.r * (e.boss ? 3.12 : 2.7) * Math.max(1, es.w / es.h) * pop;
    if (e.elite) { cx.shadowColor = "#ffd25a"; cx.shadowBlur = G.bloomK ? G.bloomK * 16 : 0; }
    if (e.d.ghost) cx.globalAlpha = 0.85;
    if (e.st === "grab") cx.globalAlpha = 0.55;   // 11-30 纏住玩家時半透明，看得到底下的玩家
    blit(es, e.x, e.y, animF(e.boss ? 5 : 7, e.t * 3), dw, G.P.x < e.x, e.flash > 0 && !CTRL.dimFlash ? tinted(es, "#ffffff") : blink ? tinted(es, "#ff5a5a") : null, 0.58);
    cx.globalAlpha = 1; cx.shadowBlur = 0;
  } else {
  cx.save(); cx.translate(e.x, e.y);
  if (e.elite) { cx.shadowColor = "#ffd25a"; cx.shadowBlur = G.bloomK ? G.bloomK * 16 : 0; }
  let col = e.flash > 0 && !CTRL.dimFlash ? "#ffffff" : e.d.color;
  if (blink) col = "#ff5a5a";
  cx.fillStyle = col;
  if (e.d.ghost) cx.globalAlpha = 0.75;
  const s = e.r, t = performance.now() / 200;
  if (e.boss) { cx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + e.ang * 0.3, rr = s * (i % 2 ? 0.85 : 1.08); cx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } cx.fill(); cx.fillStyle = "#111"; cx.beginPath(); cx.arc(-10, -6, 5, 0, TAU); cx.arc(10, -6, 5, 0, TAU); cx.fill(); cx.fillStyle = "#ff3a3a"; cx.beginPath(); cx.arc(-10, -6, 2.5, 0, TAU); cx.arc(10, -6, 2.5, 0, TAU); cx.fill(); }
  else if (e.d.ai === "turret") { cx.fillRect(-s, -s, s * 2, s * 2); cx.fillStyle = "#33335a"; cx.beginPath(); cx.arc(0, 0, s * 0.5, 0, TAU); cx.fill(); }
  else if (e.d.ai === "charge") { cx.beginPath(); cx.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); cx.fill(); cx.fillStyle = "#eee"; cx.beginPath(); cx.moveTo(-s * 0.6, -s * 0.6); cx.lineTo(-s * 0.9, -s * 1.3); cx.lineTo(-s * 0.3, -s * 0.8); cx.moveTo(s * 0.6, -s * 0.6); cx.lineTo(s * 0.9, -s * 1.3); cx.lineTo(s * 0.3, -s * 0.8); cx.fill(); }
  else if (e.d.ai === "vine") {   // 11-30 纏藤怪：一團綠色藤蔓，觸手擺動；掉在地上時壓扁
    const flat = e.st === "fallen" ? 0.6 : 1; cx.strokeStyle = col; cx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.sin(t + i) * 0.3; cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(Math.cos(a + 0.5) * s, Math.sin(a + 0.5) * s * flat, Math.cos(a) * s * 1.6, Math.sin(a) * s * 1.6 * flat); cx.stroke(); }
    cx.beginPath(); cx.ellipse(0, 0, s * 0.8, s * 0.8 * flat, 0, 0, TAU); cx.fill(); cx.fillStyle = "#a8e87a"; cx.fillRect(-s * 0.4, -s * 0.5 * flat, 3, 3); cx.fillRect(s * 0.2, -s * 0.3 * flat, 3, 3); }
  else if (e.d.ai === "chase") { cx.beginPath(); cx.ellipse(0, 2, s, s * (0.8 + Math.sin(t * 2) * 0.08), 0, 0, TAU); cx.fill(); }
  else { cx.beginPath(); cx.arc(0, 0, s, 0, TAU); cx.fill(); }
  if (!e.boss && e.d.ai !== "turret") { cx.fillStyle = "#111"; const fx = Math.cos(Math.atan2(G.P.y - e.y, G.P.x - e.x)) * 3; cx.fillRect(-5 + fx, -4, 3, 4); cx.fillRect(3 + fx, -4, 3, 4); }
  cx.restore(); cx.shadowBlur = 0;
  }
  if (e.frozenT > 0) { cx.fillStyle = "rgba(170,230,255,0.55)"; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.fill(); cx.strokeStyle = "#e8faff"; cx.lineWidth = 2; cx.stroke(); }
  else if (e.slowT > 0) { cx.strokeStyle = "rgba(154,223,255,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.stroke(); }
  if (e.burn > 0 && canEmitAmbient() && Math.random() < 0.4) G.parts.push({ x: e.x + (Math.random() - 0.5) * e.r, y: e.y - e.r * 0.5, vx: 0, vy: -50, life: 0.3, c: "#ff8a2a", s: 3 });
  if (!e.boss && e.hp < e.maxHp) { cx.fillStyle = "#000"; cx.fillRect(e.x - 16, e.y - e.r - 10, 32, 4); cx.fillStyle = e.elite ? "#ffd25a" : "#ff5a5a"; cx.fillRect(e.x - 16, e.y - e.r - 10, 32 * e.hp / e.maxHp, 4); }
  if (e.elite) { cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffd25a"; cx.fillText(e.elite.map((k) => DATA.elites[k].name).join("·"), e.x, e.y - e.r - 14); }
  if (e.shield > 0) { cx.strokeStyle = "rgba(122,208,255,0.9)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(e.x, e.y, e.r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, e.shield / (e.maxShield || e.shield))); cx.stroke(); }
  if (e.bz) { cx.strokeStyle = `rgba(255,60,60,${0.5 + 0.4 * Math.sin(performance.now() / 90)})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 2, 0, TAU); cx.stroke(); }
  if (e.hasteT > 0) { cx.fillStyle = "#ffb84a"; cx.font = "10px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText("»", e.x + e.r + 4, e.y); }
  if (e.curse) { cx.fillStyle = "rgba(160,60,200,0.5)"; cx.beginPath(); cx.arc(e.x, e.y + e.r * 0.6, e.r * 0.8, 0, TAU); cx.fill(); }
  // 12-17 新精英詞綴的提示（用 e.elite 判斷，連線的房客也畫得出來）：守護＝範圍圈、磁暴＝會呼吸的藍圈、分身出來的＝半透明紫邊
  if (e.elite?.includes("guard")) { cx.strokeStyle = "rgba(255,226,120,0.35)"; cx.lineWidth = 2; cx.setLineDash([6, 6]); cx.beginPath(); cx.arc(e.x, e.y, DATA.amp2.elite.guard.r, 0, TAU); cx.stroke(); cx.setLineDash([]); }
  if (e.elite?.includes("storm")) { const k = CTRL.dimFlash ? 0.8 : 0.5 + 0.5 * Math.sin(performance.now() / 160); cx.strokeStyle = `rgba(122,184,255,${0.25 + 0.35 * k})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 8 + 6 * k, 0, TAU); cx.stroke(); }
  if (e.twinOf) { cx.strokeStyle = "rgba(216,168,255,0.8)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, e.r + 3, 0, TAU); cx.stroke(); }
  const supIc = { heal: "✚", horn: "♪", alarm: "◉" }[DATA.enemies[e.type]?.support];
  if (supIc && !e.boss) {
    const sx = Math.round(e.x + e.r + 3), sy = Math.round(e.y - e.r + 3);
    cx.fillStyle = "#091525"; cx.fillRect(sx-6,sy-5,12,10); cx.fillRect(sx-5,sy-6,10,12);
    cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center";
    cx.fillStyle = DATA.enemies[e.type].color; cx.fillText(supIc, sx, sy+4, 11);
  }
  if (e.boss && G.R.floor === 4 && G.R.stolen) { const ws = spr("weapons/" + G.R.stolen.id), y = e.y - e.r - 34 + Math.sin(performance.now() / 300) * 3; cx.save(); cx.shadowColor = "#d8c8ff"; cx.shadowBlur = G.bloomK ? G.bloomK * 12 : 0; if (ws) cx.drawImage(ws.img, 0, 0, ws.w, ws.h, e.x - ws.w, y - ws.h, ws.w * 2, ws.h * 2); else { cx.fillStyle = DATA.weapons[G.R.stolen.id]?.color ?? "#fff"; cx.fillRect(e.x - 12, y - 4, 24, 8); } cx.restore(); }   // 11-30 被奪走的武器飄在王頭上
  if (e.boss && (e.inv ?? 0) > 0) { cx.strokeStyle = "rgba(255,255,255,0.8)"; cx.lineWidth = 4; cx.beginPath(); cx.arc(e.x, e.y, e.r + 10, 0, TAU); cx.stroke(); }
}
// 這些預警在友方特效、粒子和傷害數字上方繪製，避免被高亮爆發蓋掉。
function drawEnemyWarning(e) {
  if (e.dead || e.spawn > 0 || e.projG) return;
  if (e.st === "wind" && !e.boss) { cx.strokeStyle = "rgba(255,80,80,0.5)"; cx.lineWidth = e.r; cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(e.x + Math.cos(e.aimA) * 200, e.y + Math.sin(e.aimA) * 200); cx.stroke(); }
  if (e.boss && e.st === "charge" && e.stT > 1.1) { cx.strokeStyle = "rgba(255,80,80,0.4)"; cx.lineWidth = e.r * 1.5; cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(e.x + Math.cos(e.aimA) * 600, e.y + Math.sin(e.aimA) * 600); cx.stroke(); }
  if((!e.boss&&e.st==="wind")||(e.boss&&e.st==="charge"&&e.stT>1.1))G.focusFX?.charge(e);
  if (e.boss && e.st === "beam" && e.k === 1) {
    const len = e.beamLen ?? beamLength(e);
    const alpha = CTRL.dimFlash || CTRL.contrast ? 1 : 0.78 + 0.18 * Math.sin(performance.now() / 95);
    cx.strokeStyle = CTRL.contrast ? "#fff368" : `rgba(255,122,215,${alpha})`;
    cx.lineWidth = CTRL.contrast ? 4 : 3;
    cx.lineCap = "butt"; cx.beginPath(); cx.moveTo(e.x, e.y);
    cx.lineTo(e.x + Math.cos(e.aimA) * len, e.y + Math.sin(e.aimA) * len);
    const color = cx.strokeStyle, width = cx.lineWidth;
    cx.strokeStyle = "rgba(25,7,26,0.74)"; cx.lineWidth = width + 2; cx.stroke();
    cx.strokeStyle = color; cx.lineWidth = width; cx.setLineDash([10, 6]); cx.stroke(); cx.setLineDash([]);
  }
}
// 11-29 光劍 swing: blade sweeps across the arc over 160 ms (alternating direction) and leaves a crescent trail
function swingPose(w) {
  if (!w.melee || !G.P.swingAt) return { off: 0, t: 1 };
  if (G.P.relics?.includes("orbit")) {   /* 12-07 環星儀：刀繞著身體轉一整圈（跟 tickSpins 同一個時間長度） */
    const ts = (performance.now() - G.P.swingAt) / (DATA.orbit.spin * 1000), ds = (G.P.swingN & 1) ? 1 : -1;
    return ts >= 1 || ts < 0 ? { off: 0, t: 1, dir: ds } : { off: ds * TAU * ts, t: ts, dir: ds, spin: true };
  }
  const t = (performance.now() - G.P.swingAt) / 160, dir = (G.P.swingN & 1) ? 1 : -1;
  if (t >= 1 || t < 0) return { off: 0, t: 1, dir };
  const e = 1 - (1 - t) * (1 - t) * (1 - t);   // ease-out
  return { off: dir * (-w.arc / 2 + w.arc * e) * 0.9, t, dir };
}
function drawSwingTrail(w, sw) {
  if (w === DATA.weapons.broom) { artifactFX.broom(G.P, sw, meleeR(w), meleeArc(w)); return; }
  if (sw.t >= 1) return;
  const R2 = meleeR(w), A = meleeArc(w), a1 = G.P.aim + sw.off, a0 = sw.spin ? a1 - sw.dir * Math.min(2.2, TAU * sw.t) : G.P.aim - sw.dir * A / 2 * 0.9;   /* 環星儀：拖在刀後面的一段弧 */
  cx.save(); cx.globalAlpha = sw.spin ? 0.5 * (1 - sw.t * sw.t) : 0.55 * (1 - sw.t); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 14 : 0;
  cx.beginPath(); cx.arc(G.P.x, G.P.y, R2, Math.min(a0, a1), Math.max(a0, a1)); cx.arc(G.P.x, G.P.y, R2 * 0.55, Math.max(a0, a1), Math.min(a0, a1), true); cx.closePath(); cx.fill();
  cx.globalAlpha = 0.9 * (1 - sw.t); cx.strokeStyle = "#ffffff"; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y, R2 * 0.95, Math.min(a0, a1), Math.max(a0, a1)); cx.stroke();
  cx.restore();
}
function drawPlayer() {   /* 12-04 反重力推進器：跳起來時身體往上、地上留影子 */
  const jh = jumpH(G.P); if (jh > 0) { cx.fillStyle = "rgba(0,0,0,0.35)"; cx.beginPath(); cx.ellipse(G.P.x, G.P.y + 12, 13 * (1 - jh / 260), 5 * (1 - jh / 260), 0, 0, TAU); cx.fill(); cx.save(); cx.translate(0, -jh); artifactFX.wings(G.P); }
  cx.save();if(!G.rig?.draw(G.P))drawPlayerBody();cx.restore();drawPlayerStatus(); if (jh > 0) cx.restore();
}
// 11-30 玩家身上的狀態：冰凍＝冰塊、灼燒＝火焰、被纏住＝藤蔓纏繞
function drawPlayerStatus() {
  const P = G.P; if (P.down) return; const t = performance.now() / 1000;
  if (P.medOn) {   // 12-05 藍量模式冥想：腳下藍色光圈慢慢呼吸＋頭上「冥想」
    const k = 0.5 + 0.5 * Math.sin(t * 4); cx.save(); cx.globalAlpha = 0.5 + k * 0.4; cx.strokeStyle = "#7ab8ff"; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 18 + k * 4, 7 + k * 2, 0, 0, TAU); cx.stroke();
    cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#bfe2ff"; cx.fillText(_L("冥想 +MP"), P.x, P.y - 46); cx.restore();
  }
  if (P.healUntil > t * 1000) {   // 12-04 牧師治癒之光：金色光環從腳下往外擴、身上一道光柱、上升的小十字
    const k = 1 - (P.healUntil - t * 1000) / 1100;   // 0 → 1
    cx.save(); cx.globalAlpha = Math.max(0, 1 - k) * 0.9;
    cx.strokeStyle = "#ffe9a0"; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 14 + k * 22, 6 + k * 9, 0, 0, TAU); cx.stroke();
    cx.strokeStyle = "#fff7d0"; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 8 + k * 12, 3 + k * 5, 0, 0, TAU); cx.stroke();
    cx.fillStyle = "rgba(255,240,180,0.35)"; cx.fillRect(Math.round(P.x - 10), Math.round(P.y - 40), 20, 52);
    cx.fillStyle = "#fff7d0"; for (let i = 0; i < 3; i++) { const yy = P.y - 10 - ((k * 40 + i * 14) % 40), xx = P.x - 12 + i * 12; cx.fillRect(Math.round(xx - 1), Math.round(yy - 3), 2, 6); cx.fillRect(Math.round(xx - 3), Math.round(yy - 1), 6, 2); }
    cx.restore();
  }
  { const w6 = DATA.weapons[P.weapons?.[P.wi]]?.six;   // 12-07 六響左輪：頭上一排小點＝這一輪打了幾發；只剩最後一發（大子彈）時整排閃橘色
    if (w6) { const n = w6.n, k = P.sixN || 0, last = k === n - 1, bl = last && Math.floor(t * 8) % 2 === 0, x0 = Math.round(P.x - (n * 5 - 1) / 2), y0 = Math.round(P.y - 34);
      for (let i = 0; i < n; i++) { cx.fillStyle = "#14101c"; cx.fillRect(x0 + i * 5 - 1, y0 - 1, 5, 5); cx.fillStyle = i === n - 1 ? (last ? (bl ? "#fff27a" : "#ff7a3a") : "#7a3a24") : i < k ? "#3a3448" : (last ? "#3a3448" : "#ffcf6a"); cx.fillRect(x0 + i * 5, y0, 3, 3); } } }
  if (P.relics?.includes("laststand") && lowHpP(P)) {   // 12-07 背水一戰：殘血時腳下一圈紅光、身邊往上飄的紅色火星
    const k = 0.5 + 0.5 * Math.sin(t * 9); cx.save(); cx.globalAlpha = 0.45 + 0.4 * k; cx.strokeStyle = "#ff4a4a"; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(P.x, P.y + 12, 17 + k * 3, 7 + k * 1.5, 0, 0, TAU); cx.stroke();
    cx.fillStyle = "#ff7a5a"; for (let i = 0; i < 4; i++) { const ph = (t * 1.6 + i * 0.25) % 1; cx.globalAlpha = 1 - ph; cx.fillRect(Math.round(P.x - 13 + i * 9), Math.round(P.y + 8 - ph * 30), 2, 3); } cx.restore(); }
  if (P.frozenT > 0) { cx.fillStyle = "rgba(190,240,255,0.5)"; cx.fillRect(Math.round(P.x - 16), Math.round(P.y - 22), 32, 38); cx.strokeStyle = "#eafcff"; cx.lineWidth = 2; cx.strokeRect(Math.round(P.x - 16), Math.round(P.y - 22), 32, 38); cx.fillStyle = "#ffffff"; cx.fillRect(Math.round(P.x - 12), Math.round(P.y - 18), 6, 2); cx.fillRect(Math.round(P.x - 12), Math.round(P.y - 18), 2, 8); }
  if (P.burnT > 0) for (let i = 0; i < 3; i++) { const fx = P.x - 8 + i * 8, h = 8 + 4 * Math.sin(t * 12 + i * 2); cx.fillStyle = "rgba(255,120,40,0.85)"; cx.fillRect(Math.round(fx - 2), Math.round(P.y - 18 - h), 4, Math.round(h)); cx.fillStyle = "#ffd25a"; cx.fillRect(Math.round(fx - 1), Math.round(P.y - 18 - h * 0.5), 2, Math.round(h * 0.5)); }
  if (P.grabId) { cx.strokeStyle = "#3f9a3a"; cx.lineWidth = 3; for (let i = 0; i < 3; i++) { const y0 = P.y - 12 + i * 10, ph = t * 3 + i; cx.beginPath(); cx.ellipse(P.x, y0, 15, 5, Math.sin(ph) * 0.2, 0, TAU); cx.stroke(); } cx.fillStyle = "#7ad45a"; for (let i = 0; i < 4; i++) cx.fillRect(Math.round(P.x - 14 + i * 9), Math.round(P.y - 14 + (i % 2) * 14), 3, 3); }
}
function drawHeldWeapon(w, ws, sw, moon = false) {
    if (G.forge?.held(w,sw.off)) return;
    drawSwingTrail(w, sw);
    if (ws) { cx.save(); cx.translate(G.P.x, G.P.y + (moon ? -2 : 2)); cx.rotate(G.P.aim + sw.off); if (Math.cos(G.P.aim) < 0) cx.scale(1, -1); const small = G.P.weapons[G.P.wi] === "pistol", scale = small ? 1.5 : 2, ww = ws.w * scale, wh = ws.h * scale; if (w.melee) { cx.shadowColor = w === DATA.weapons.broom ? "#ffce68" : w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 10 : 0; } cx.drawImage(ws.img, 0, 0, ws.w, ws.h, (w.melee ? 2 : small ? 10 : 6) - (G.P.recoil ?? 0), -wh / 2, ww, wh); if (G.P.recoil > 0) G.P.recoil = Math.max(0, G.P.recoil * 0.75 - 0.2); cx.restore(); cx.shadowBlur = 0; }
    else { cx.save(); cx.translate(G.P.x, G.P.y + (moon ? -2 : 2)); cx.rotate(G.P.aim); cx.fillStyle = w.color; cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 8 : 0; cx.fillRect(6, -3, 20, 6); cx.restore(); cx.shadowBlur = 0; }
}
function drawPlayerBody() {
  const moon = globalThis.window?.MoonSkins?.ready && window.MoonSkins.has(G.P.skin), tall = moon && !(G.P.rollT > 0);
  if (G.PL.length > 1) {   // co-op marker: colored ring + name; downed players are a grey ghost
    cx.strokeStyle = G.P.col; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(G.P.x, G.P.y + 13, 15, 6, 0, 0, TAU); cx.stroke();
    { /* 12-04 主人：頭頂標籤放大成 P1～P4 色塊（大家才分得清誰是誰），自己那個多一個小箭頭 */
      const tag = (String(G.P.name).match(/P\d/) ?? [G.P.name])[0], ty = G.P.y - (tall ? 54 : 37);
      cx.font = "bold 12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; const w = cx.measureText(tag).width + 8; cx.globalAlpha = 0.85;   /* 不擋畫面：小色塊、半透明 */
      cx.fillStyle = G.P.col; cx.fillRect(G.P.x - w / 2, ty - 7, w, 14);
      cx.fillStyle = "#0b0c14"; cx.fillText(tag, G.P.x, ty + 1);
      if (G.P === G.ME) { cx.fillStyle = G.P.col; cx.beginPath(); cx.moveTo(G.P.x - 4, ty + 7); cx.lineTo(G.P.x + 4, ty + 7); cx.lineTo(G.P.x, ty + 11); cx.closePath(); cx.fill(); }
      cx.globalAlpha = 1; cx.textBaseline = "alphabetic"; cx.font = "11px Cubic11, sans-serif"; }
    if (G.P.down) { cx.globalAlpha = 0.45;
      if (moon) window.MoonSkins.portrait(cx, G.P.skin, G.P.x - 24, G.P.y - 40, 48, 54);
      else { const ps = (G.P.skin && spr(`player/skin_${G.P.skin}_hurt`)) || spr("player/player_hurt") || spr("player/player_idle"); if (ps) blit(ps, G.P.x, G.P.y, 0, 46, G.P.face < 0, tinted(ps, "#8a8a9a")); else { cx.fillStyle = "#666"; cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r, 0, TAU); cx.fill(); } }
      cx.globalAlpha = 1; cx.fillStyle = "#ff8a8a"; cx.fillText(_L("倒下"), G.P.x, G.P.y + 32); return; }
  }
  if (G.P.inv > 0) {
    // 以腳下的固定亮圈表示無敵，減閃模式下不反覆隱藏玩家。
    if (CTRL.dimFlash || moon) {
      cx.strokeStyle = "#a5efff"; cx.lineWidth = 2; cx.beginPath();
      cx.ellipse(G.P.x, G.P.y + 12, moon ? 21 : 18, 7, 0, 0, TAU); cx.stroke();
    } else if (Math.floor(performance.now() / 70) % 2) return;
  }
  const w = weapon();
  const moving = G.P.mx || G.P.my, pose = G.P.rollT > 0 ? "roll" : G.P.inv > 0 && spr("player/player_hurt") ? "hurt" : moving ? "walk" : "idle";
  const ps = (G.P.skin && G.P.skin !== "explorer" && spr(`player/skin_${G.P.skin}_${pose}`)) || spr("player/player_" + pose);
  { const au = SKINS[G.P.skin]?.fx?.aura; if (au) { if (G.bloomK) moonGlow(G.P.x, G.P.y, 40, au, .32 + .06 * Math.sin(performance.now() * .003)); if (G.P.skin === "lantern" && canEmitAmbient() && Math.random() < 0.08) G.parts.push({ x: G.P.x + (Math.random() - 0.5) * 30, y: G.P.y - 6, vx: (Math.random() - 0.5) * 20, vy: -15, life: 1.2, c: "#e8ff90", s: 3, sh: "firefly" }); } }
  if (ps) {
    const dw = ps.w >= 48 ? 48 : 46, dh = dw * ps.h / ps.w;   // 11-30: 48x48 detailed skins are drawn 1:1
    cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(G.P.x, G.P.y + 12, tall ? 16 : 12, 5, 0, 0, TAU); cx.fill();
    const ws = wSpr(G.P.weapons[G.P.wi]), sw = swingPose(w);
    // 朝上舉槍時人物在槍身前，讓兜帽與雙眼不會整個被槍托蓋住。
    const behind = moon ? Math.sin(G.P.aim) < -.47 : !w.melee && Math.sin(G.P.aim) < -.73;
    if (behind) drawHeldWeapon(w,ws,sw,moon);
    if (moon) window.MoonSkins.draw(cx, G.P, G.R, G.bloomK, G.lowFx);
    else blit(ps, G.P.x, G.P.y + 12 - dh * ((ps.h >= 48 ? 42 : 21) / ps.h) + dh / 2, G.P.rollT > 0 ? Math.max(0, Math.floor((0.24 - (G.P.rollT % 0.24)) / 0.24 * ps.frames)) % ps.frames : animF(moving ? 10 : 3), dw, G.P.face < 0);
    if (!(G.P.rollT > 0)) drawArmOn(G.P, G.P.x, G.P.y);   // 12-13 身上穿的盔甲
    if (G.P.mossSh > 0) { cx.strokeStyle = "rgba(138,208,122,0.85)"; cx.lineWidth = 2; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r + 11, 0, TAU); cx.stroke(); cx.setLineDash([]); }   // 苔甲
    if (!behind) drawHeldWeapon(w,ws,sw,moon);
    if (G.P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * G.P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y - (tall ? 12 : 0), tall ? 30 : G.P.r + 7, 0, TAU); cx.stroke(); }
    if (G.P.buffT > 0) { cx.strokeStyle = "rgba(184,168,255,0.7)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r + 10, 0, TAU); cx.stroke(); }
    return;
  }
  cx.save(); cx.translate(G.P.x, G.P.y);
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(0, 12, 12, 5, 0, 0, TAU); cx.fill();
  cx.fillStyle = G.P.buffT > 0 ? "#b8a8ff" : "#4a8aff"; cx.beginPath(); cx.arc(0, 0, G.P.r, 0, TAU); cx.fill();   // body
  cx.fillStyle = "#e8eeff"; cx.beginPath(); cx.arc(G.P.face * 3, -3, 7, 0, TAU); cx.fill();                    // helmet visor
  cx.fillStyle = "#1a2a4a"; cx.fillRect(G.P.face * 3 - 1, -6, 6 * G.P.face, 4);
  const sw0 = swingPose(w); if (w.melee) { cx.translate(-G.P.x, -G.P.y); drawSwingTrail(w, sw0); cx.translate(G.P.x, G.P.y); }
  cx.rotate(G.P.aim + sw0.off); cx.fillStyle = w.color; if (w.melee) { cx.shadowColor = w.color; cx.shadowBlur = G.bloomK ? G.bloomK * 10 : 0; cx.fillRect(8, -2, 34, 4); cx.shadowBlur = 0; cx.fillStyle = "#888"; cx.fillRect(4, -4, 6, 8); } else cx.fillRect(8, -3, 18, 6);   // gun / blade
  cx.restore();
  if (G.P.shield > 0) { cx.strokeStyle = `rgba(122,208,255,${0.25 + 0.1 * G.P.shield})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(G.P.x, G.P.y, G.P.r + 5, 0, TAU); cx.stroke(); }
}
// 角釘、月牙和房間符號共用手繪像素章，只在首次使用時建立。
const moonSeals = {
  moon: ["...gggg..","..gyy....",".gyy..m..","gyy..mwm.","gyy...m..","gyyg....g",".gyygggy.","..gyyyy..","...ggg..."],
  pin: ["....g....","...gyg...","..gkmkg..",".gkmwmkg.","gkmwwwmkg",".gkmwmkg.","..gkmkg..","...gyg...","....g...."],
  here: ["....k....","...kkk...","...kmk...","..kmwmk..","..kmwmk..",".kmwwwmk.",".kmkkkmk.","kkk...kkk","........."],
  boss: ["..kkkkk..",".kwwwwwk.","kwrrrrrwk","krrrwrwrk","krkkrkkrk","krkkrkkrk",".krrkrrk.","..krkrk..","..kkkkk.."],
  treasure: ["....k....","...kyk...","...kwk...","kkkywykkk",".kyyyyyk.","..kyyyk..","..gygyg..",".kygkgyk.",".kk...kk."],
  shop: ["...kyk...","..kywykk.",".kyyggyk.",".kykkk...","..kyyyk..","...kkkyk.",".kyggyyk.",".kkygyk..","...kgk..."],
  curse: ["...kkk...","..kwwwk..","..kpppk..","..kpppk..","...kpk...","...kkk...",".........","...kwk...","...kkk..."],
  trial: ["kk.....kk","kwk...kwk",".kwk.kwk.","..kwkwk..","..kkwk...","kgkwkwkgk",".kgk.kgk.",".g.k.k.g.","g.......g"]
};
const moonInk = { k: "#09151c", w: "#fffdf1", m: "#58e3be", g: "#c48a43", y: "#ffdf89", r: "#ff6170", p: "#d489ff" };
const moonTiles = new Map();
function moonSeal(c, name, x, y, size = 9) {
  let img = moonTiles.get(name);
  if (!img) {
    img = document.createElement("canvas"); img.width = img.height = 9;
    const pen = img.getContext("2d");
    moonSeals[name].forEach((row, j) => {
      for (let i = 0; i < 9; i++) if (row[i] !== ".") {
        pen.fillStyle = moonInk[row[i]]; pen.fillRect(i, j, 1, 1);
      }
    });
    moonTiles.set(name, img);
  }
  c.drawImage(img, Math.floor(x - size / 2), Math.floor(y - size / 2), size, size);
}
// 細框內填一次，避免半透明時邊緣顏色重疊。
function pixPanel(x, y, w, h, solid = false) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  cx.fillStyle = solid ? "#08171e" : "rgba(5,15,22,.89)";
  cx.fillRect(x + 3, y, w - 6, h); cx.fillRect(x, y + 3, 3, h - 6); cx.fillRect(x + w - 3, y + 3, 3, h - 6);
  cx.fillStyle = "#467368"; cx.fillRect(x + 4, y + 1, w - 8, 1); cx.fillRect(x + 1, y + 4, 1, h - 8);
  cx.fillStyle = "#274743"; cx.fillRect(x + 4, y + h - 2, w - 8, 1); cx.fillRect(x + w - 2, y + 4, 1, h - 8);
  for (const dx of [1, -1]) for (const dy of [1, -1]) {
    const a = dx > 0 ? x : x + w, b = dy > 0 ? y : y + h;
    cx.fillStyle = "#bd904f"; cx.fillRect(a + dx * 3, b + dy, dx * 9, dy); cx.fillRect(a + dx, b + dy * 3, dx, dy * 6);
    cx.fillStyle = "#ffe5a1"; cx.fillRect(a + dx * 2, b + dy * 2, dx * 2, dy * 2);
  }
}
function moonRule(c, x, y, half, ink, icon = "moon") {
  x = Math.round(x); y = Math.round(y); half = Math.round(half);
  if (half < 11) return;
  for (const side of [-1, 1]) {
    c.fillStyle = "#081017"; c.fillRect(x + 7 * side, y - 1, (half - 7) * side, 3);
    c.fillStyle = ink; c.fillRect(x + 7 * side, y, (half - 7) * side, 1);
    c.fillRect(x + (half - 7) * side, y - 1, side * 3, 3);
  }
  moonSeal(c, icon, x, y, 9);
}
// 大小地圖同步。僅連接兩間已知且有門相通的房間，不洩露隱藏區。
function moonRooms(c, ox, oy, S) {
  const g = Math.max(1, Math.round(S * .13)), n = S - 2 * g, bevel = Math.max(1, Math.floor(n * .09));
  const bridge = Math.max(3, Math.floor(S * .21)), inset = Math.floor((S - bridge) / 2);
  c.save(); c.imageSmoothingEnabled = false;
  for (const q of G.floorMap.values()) {
    if (!q.seen) continue;
    const X = ox + q.x * S, Y = oy + q.y * S;
    for (const dir of ["e", "s"]) {
      if (!q.doors?.[dir]) continue;
      const [dx, dy] = GEN.DIRS[dir];
      if (!G.floorMap.get(GEN.key(q.x + dx, q.y + dy))?.seen) continue;
      c.fillStyle = "#3c585c";
      c.fillRect(X + (dx ? S - g : inset), Y + (dy ? S - g : inset), dx ? g * 2 : bridge, dy ? g * 2 : bridge);
      c.fillStyle = "#d1bf85";
      c.fillRect(X + (dx ? S - g : inset + 1), Y + (dy ? S - g : inset + 1), dx ? g * 2 : 1, dy ? g * 2 : 1);
      if (S >= 32) {
        c.fillRect(X + (dx ? S - g : inset + bridge - 2), Y + (dy ? S - g : inset + bridge - 2), dx ? g * 2 : 1, dy ? g * 2 : 1);
        c.fillStyle = "#233539";
        for (let step = 1 - g; step < g; step += 4) c.fillRect(X + (dx ? S + step : inset + 2), Y + (dy ? S + step : inset + 2), dx ? 1 : bridge - 4, dy ? 1 : bridge - 4);
      }
    }
    const x = X + g, y = Y + g, current = q === G.room, cursed = q.curse && !q.cleared;
    const icon = cursed ? "curse" : q.trial && (q.tw ?? 0) < 5 ? "trial" : ["boss", "shop", "treasure"].includes(q.type) ? q.type : current ? "here" : "";
    c.fillStyle = current ? "#f8c264" : cursed ? "#b78ada" : q.visited ? "#71cbb2" : "#536777";
    c.fillRect(x + bevel, y, n - 2 * bevel, n); c.fillRect(x, y + bevel, n, n - 2 * bevel);
    c.fillStyle = current ? "#fffef2" : cursed ? "#572d75" : q.visited ? "#245753" : "#1e2b38";
    c.fillRect(x + bevel, y + bevel, n - 2 * bevel, n - 2 * bevel);
    if (S >= 22) {
      c.fillStyle = current ? "#ffe9a8" : "#ffffff1f";
      c.fillRect(x + bevel * 2, y + bevel, n - bevel * 4, bevel);
      c.fillStyle = "#03132266"; c.fillRect(x + bevel, y + n - bevel, n - 2 * bevel, bevel);
    }
    if (S >= 32) {
      // 大地圖保留空間給門和隊友標記，石框用像素鉚釘區分已探索的房間。
      const d = Math.max(1, Math.floor(bevel * .75));
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const rx = sx > 0 ? x : x + n, ry = sy > 0 ? y : y + n;
        c.fillStyle = current ? "#af6f2e" : q.visited ? "#ffdc8d" : "#91adad";
        c.fillRect(rx + sx * bevel, ry + sy * bevel, d * sx, d * sy);
        c.fillStyle = current ? "#db9440" : q.visited ? "#89d8ae" : "#435865";
        c.fillRect(rx + sx * (bevel + d), ry + sy * (bevel + d), 2 * d * sx, sy);
        c.fillRect(rx + sx * (bevel + d), ry + sy * (bevel + d), sx, 2 * d * sy);
      }
      if (!icon) {
        c.fillStyle = q.visited ? "#79bda3" : "#3b5160";
        c.fillRect(Math.floor(X + S / 2 - d), Math.floor(Y + S / 2 - d), d * 2, d * 2);
      }
    }
    if(q.encounter&&!q.eventDone){c.save();c.fillStyle="#ffdb83";c.textAlign="center";c.textBaseline="middle";c.font="bold "+Math.max(10,n-2)+"px monospace";c.fillText("?",X+S/2,Y+S/2);c.restore();}
    else if (icon) moonSeal(c, icon, X + S / 2, Y + S / 2, Math.min(n, Math.max(9, Math.round(n / 14) * 9)));
  }
  for (let i = 0; i < G.PL.length; i++) {
    const peer = G.PL[i], q = peer.rm || G.floorMap.get(peer.rk);
    if (peer === G.ME || !q?.seen) continue;
    const size = Math.max(3, Math.min(11, Math.floor(S * .14)));
    const x = ox + q.x * S + g + (i % 2) * (n - size), y = oy + q.y * S + g + (i > 1 ? n - size : 0);
    c.fillStyle = "#06070e"; c.fillRect(x-1,y-1,size+2,size+2); c.fillStyle = peer.col || "#70efff"; c.fillRect(x,y,size,size);
  }
  c.restore();
}
// 12-01 藍量模式：MP 條佔一列（14 像素），下面的東西往下挪
function MPO() { return G.R?.mana ? 14 : 0; }
function manaCostTxt(w) { const C = DATA.mana.cost, c = w.laser ? C.laser : w.orbit || w.shuriken ? C.cast : !w.melee && w.rate >= DATA.mana.rapidRate ? C.rapid : C.normal; return c < 1 ? _L("每 3 發 1 MP") : _L`每發 ${c} MP`; }
// 11-30 左上狀態列：[顏色, 文字]
function hudStatus() {
  const P = G.P, L = [];
  if (P.frozenT > 0) L.push(["#cfefff", _L`🧊 冰凍中（${P.frozenT.toFixed(1)}）`]);
  if (P.burnT > 0) L.push(["#ff8a3a", _L("🔥 灼燒中（翻滾可以滅火）")]);
  if (P.confT > 0) L.push(["#d8a8ff", _L`👻 幽幽詛咒：方向顛倒（${Math.ceil(P.confT)} 秒）`]);   // 12-05
  if (P.slowT > 0 && !P.frostImmune) L.push(["#9adfff", _L("❄ 緩速中")]);
  if (P.curseT > 0) L.push(["#d8a8ff", _L`☠ 詛咒：射速 -40%（${P.curseT.toFixed(1)}）`]);
  return L;
}
// ---------------------------------------------------------------- 12-01 主人：數值平滑變動＋Boss 登場／換階段／倒下演出
// 只畫在畫面上、不動遊戲邏輯；用畫面上看得到的東西判斷，所以多人連線的客人那邊也一樣看得到
const SM = { R: null, coins: 0, cT: 0, pc: 0, cry: 0, kT: 0, pk: 0, mp: 0, mpT: 0, bt: 1, bk: "", last: 0 };
const CIN = { seen: new Set(), ph: new Map(), intro: null, flash: null, dies: [], boss: null };
function cinTick() {
  const now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - (SM.last || now)) / 1000)); SM.last = now;
  const P = G.P, R = G.R; if (!P || !R) return;
  const mp = Math.max(0, P.mp ?? 0);
  if (SM.R !== R) { Object.assign(SM, { R, coins: P.coins, cT: P.coins, pc: 0, cry: R.crystals, kT: R.crystals, pk: 0, mp, mpT: mp, bt: 1, bk: "" }); CIN.intro = CIN.flash = CIN.boss = null; CIN.dies = []; CIN.seen.clear(); CIN.ph.clear(); HL.hk = HL.key = ""; }
  const ease = (a, b, k) => Math.abs(b - a) < 0.5 ? b : a + (b - a) * Math.min(1, dt * k);
  if (P.coins > SM.cT) SM.pc = 0.35; SM.cT = P.coins; SM.coins = ease(SM.coins, P.coins, 9); SM.pc = Math.max(0, SM.pc - dt);
  if (R.crystals > SM.kT + 0.5) SM.pk = 0.35; SM.kT = R.crystals; SM.cry = ease(SM.cry, R.crystals, 9); SM.pk = Math.max(0, SM.pk - dt);
  SM.mp = ease(SM.mp, mp, 14); SM.mpT = mp >= SM.mpT ? mp : Math.max(mp, SM.mpT - dt * Math.max(8, (P.maxMp ?? 60) * 0.5));   // 扣掉的那段先留白色殘影再縮回去
  const b = G.state !== "over" ? G.enemies.find((e) => e.boss && !e.dead && e.hp > 0) : null;
  if (b) {
    const k = `${R.seed}|${R.depth}|${R.floor}|${R.loop ?? 0}|${b.name}`, bs = G.enemies.filter((e) => e.boss && !e.dead && !(e.projG && e !== e.projG.members[0])), f = bs.length > 1 ? clamp(bs.reduce((s, e) => s + Math.max(0, e.hp), 0) / bs.reduce((s, e) => s + e.maxHp, 0), 0, 1) : clamp(b.hp / b.maxHp, 0, 1), col = b.d?.color ?? "#ff5a5a";   /* 12-09 多隻王：白色殘影也用加總的血量 */
    if (SM.bk !== k) { SM.bk = k; SM.bt = f; }
    SM.bt = f >= SM.bt ? f : Math.max(f, SM.bt - dt * 0.3);
    if (!CIN.seen.has(k)) { CIN.seen.add(k); CIN.ph.set(k, b.phase ?? 1); CIN.intro = { name: b.name, c: col, sub: R.floor === 5 ? _L("失序世界・不該存在的東西") : R.floor === 4 ? _L("隱藏關・深淵最深處的主人") : _L`第 ${R.depth} 層的守門者`, t: 0 }; }
    const ph = b.phase ?? 1; if (ph > (CIN.ph.get(k) ?? 1)) { CIN.ph.set(k, ph); CIN.flash = { t: 0, c: col, txt: ph >= 3 ? _L("最終階段") : _L("第二階段") }; }
    CIN.boss = { x: b.x, y: b.y, r: b.r ?? 30, c: col };
  } else if (CIN.boss) { if (G.state === "play") CIN.dies.push({ ...CIN.boss, t: 0 }); CIN.boss = null; }
  if (CIN.intro && (CIN.intro.t += dt) > 2.4) CIN.intro = null;
  if (CIN.flash && (CIN.flash.t += dt) > 1.4) CIN.flash = null;
  for (const d of CIN.dies) d.t += dt; CIN.dies = CIN.dies.filter((d) => d.t < 2.2);
}
// 數字變多時彈一下、變亮
function popTxt(g, t, x, y, c, c2, p) {
  const s = p > 0 ? 1 + 0.3 * (p / 0.35) : 1; cx.save(); cx.translate(x, y - 5); cx.scale(s, s); cx.fillStyle = p > 0.15 ? c2 : c; const w = icDraw(g, 0, -6, 14); cx.fillText(t, w + 3, 5); cx.restore();
}
// 12-01 遺物列：像素圖示＋「×n」
function relW(k, n) { const g = DATA.relics[k].icon; return (icSpr(g) ? 14 : cx.measureText(g).width) + (n > 1 ? cx.measureText("×" + n).width + 1 : 0); }
function drawCinema() {
  if (!CIN.dies.length && !CIN.flash && !CIN.intro) return;
  cx.save(); cx.shadowColor = "transparent"; cx.textAlign = "center";
  // Boss 倒下：白光一閃＋三圈衝擊波＋旋轉光芒＋往外噴的碎片
  for (const d of CIN.dies) { const t = d.t;
    if (!CTRL.dimFlash && t < 0.25) { cx.globalAlpha = (0.25 - t) / 0.25 * 0.7; cx.fillStyle = "#fff"; cx.fillRect(0, 0, VW, VH); }
    for (let i = 0; i < 3; i++) { const tt = t - i * 0.22; if (tt <= 0 || tt > 1.2) continue; cx.globalAlpha = (1 - tt / 1.2) * 0.9; cx.strokeStyle = i === 1 ? "#fff" : d.c; cx.lineWidth = 6 - i * 1.5; cx.beginPath(); cx.arc(d.x, d.y, d.r + tt * 420, 0, TAU); cx.stroke(); }
    if (!CTRL.dimFlash && t < 1.4) { cx.globalAlpha = (1 - t / 1.4) * 0.5; cx.fillStyle = d.c; for (let i = 0; i < 12; i++) { const a = t * 0.8 + i / 12 * TAU, L = 80 + t * 600; cx.beginPath(); cx.moveTo(d.x, d.y); cx.lineTo(d.x + Math.cos(a - 0.06) * L, d.y + Math.sin(a - 0.06) * L); cx.lineTo(d.x + Math.cos(a + 0.06) * L, d.y + Math.sin(a + 0.06) * L); cx.fill(); } }
    const tc = Math.min(t, 1.6); for (let i = 0; i < 28; i++) { const a = i * 2.39996, dd = (90 + (i * 37) % 160) * tc * (1 - tc / 3.2), s = 3 + i % 4; cx.globalAlpha = Math.max(0, 1 - t / 2.2); cx.fillStyle = i % 3 ? d.c : "#fff"; cx.fillRect(Math.round(d.x + Math.cos(a) * dd - s / 2), Math.round(d.y + Math.sin(a) * dd - s / 2 + t * t * 30), s, s); }
  }
  // 換階段：畫面四邊泛 Boss 的顏色＋大字
  if (CIN.flash) { const F = CIN.flash, t = F.t, a = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 1.25);
    const g = cx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.7); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, F.c);
    cx.globalAlpha = a * (CTRL.dimFlash ? 0.12 : 0.5); cx.fillStyle = g; cx.fillRect(0, 0, VW, VH);
    const s = 1 + Math.max(0, 0.3 - t) * 2; cx.globalAlpha = a; cx.save(); cx.translate(VW / 2, 108); cx.scale(s, s); cx.font = "34px Cubic11, sans-serif"; cx.fillStyle = "#000"; cx.fillText(F.txt, 3, 3); cx.fillStyle = F.c; cx.fillText(F.txt, 0, 0); cx.restore(); }
  // 登場：上下黑邊＋名字從左邊滑進來
  if (CIN.intro) { const I = CIN.intro, t = I.t, inA = Math.min(1, t / 0.35), a = Math.min(inA, Math.min(1, (2.4 - t) / 0.4)), bh = Math.round(40 * a), cy = Math.round(VH * 0.3), sl = (1 - inA) * (1 - inA) * -160;
    cx.globalAlpha = 1; cx.fillStyle = "#000"; cx.fillRect(0, 0, VW, bh); cx.fillRect(0, VH - bh, VW, bh);
    cx.globalAlpha = a;
    const span = Math.round((180 + inA * 46) * 2);
    pixPanel((VW - span) / 2, cy - 50, span, 84, true);
    for (const side of [-1, 1]) {
      const x = VW / 2 + side * (span / 2 - 24);
      moonSeal(cx, "pin", x, cy - 8, 18);
      cx.fillStyle = I.c; cx.fillRect(x - 1, cy - 32, 2, 10); cx.fillRect(x - 1, cy + 6, 2, 10);
    }
    moonRule(cx, VW / 2, cy + 33, 60 + inA * 90, "#e7bc79");
    cx.font = "15px Cubic11, sans-serif"; cx.fillStyle = "#e9d8b6"; cx.fillText(I.sub, VW / 2 - sl * 0.6, cy - 24, span - 90);
    cx.font = "38px Cubic11, sans-serif"; cx.fillStyle = "#000"; cx.fillText(I.name, VW / 2 + sl + 3, cy + 20, span - 86); cx.fillStyle = I.c; cx.fillText(I.name, VW / 2 + sl, cy + 17, span - 86); }
  cx.restore();
}
// 12-02 主人的朋友（手機）：角色資訊、暫停、地圖擋畫面 →
//  直立（上方有大片空白）：角色資訊框和小地圖畫到遊戲畫面上方的 #hudTop 畫布（HL.dock，15_main.js 的 resize 決定）
//  橫向：兩塊半透明，玩家／怪物／敵彈靠近就變得更淡；小地圖縮小；樓層與怪物血量那兩行只在進新樓層時顯示 6 秒
// 12-05 電腦寬螢幕：小地圖畫到右邊黑邊的 #hudSide（HL.side，15_main.js 的 hudLayout 決定）
const HL = { mapReady: false, mapFont: false, rollStep: -1, hk: "", hkT: /** @type {number|undefined} */ (undefined), dock: false, el: null, ctx: null, a: 0.88, mapA: 0.88, boxW: 330, boxH: 140, mapX: 0, mapH: 130, key: "", keyT: 0, used: false, dirty: false,
  side: false, sEl: /** @type {any} */ (null), sCtx: /** @type {any} */ (null), sW: 0, sDirty: false, sw: false };
const sClear = () => { const c = HL.sCtx; if (!c) return; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, HL.sEl.width, HL.sEl.height); c.restore(); };
// 12-11 新手問卷「左上角資訊擋畫面，希望可以縮放」→ 操作設定「介面大小：小／中／大」，左上資訊框和小地圖一起縮放（中＝原本大小）
const hudK = () => ({ s: 0.8, m: 1, l: 1.15 })[CTRL.hud] || 1;
// 12-13 玩家意見 F107「狀態列能隱藏、縮小或調透明度」→ 操作設定「狀態列不透明度」滑桿（20%～100%）＋「狀態列：顯示／隱藏」
//  隱藏＝平常看不到，血量／護盾一有變化就亮 2.5 秒再淡掉（不然受傷完全沒提示）
function boxA() {
  const base = Math.max(0.2, Math.min(1, Number(CTRL.hudA) || 1));
  if (!CTRL.hudHide) return base;
  const k = `${G.P.hp}|${G.P.shield}|${G.P.maxHp}`, now = performance.now();
  if (k !== HL.hk) { HL.hk = k; HL.hkT = now; }
  const t = now - (HL.hkT ?? -1e9);
  return t < 2500 ? base : t < 3000 ? base * (1 - (t - 2500) / 500) : 0;
}
function hudBegin(region) {
  if (region === "map" && HL.side && HL.sCtx) { sClear(); HL.sDirty = true; HL.sw = true; setCx(HL.sCtx); return; }
  if (HL.dock && HL.ctx) { setCx(HL.ctx); if (region === "box") cx.globalAlpha = boxA(); return; }
  cx.globalAlpha = region === "map" ? HL.mapA : HL.a;
  if (region === "box") cx.globalAlpha = HL.a * boxA();
}
function hudEnd() { cx.globalAlpha = 1; if (HL.dock || HL.sw) { HL.sw = false; setCx(null); } }
function hudFrameStart() { HL.used = false; }
function hudFrameEnd() {
  if (!HL.used && HL.dirty && HL.ctx) { HL.ctx.save(); HL.ctx.setTransform(1, 0, 0, 1, 0, 0); HL.ctx.clearRect(0, 0, HL.el.width, HL.el.height); HL.ctx.restore(); HL.dirty = false; }
  if (!HL.used && HL.sDirty) { sClear(); HL.sDirty = false; }   // 回大廳／選單：側邊小地圖清掉
}
function hudNear(x0, y0, x1, y1) {
  const C = G.cam, sx = (o) => C?.on ? (o.x - C.x) * C.z : o.x, sy = (o) => C?.on ? (o.y - C.y) * C.z : o.y;   // 12-05 鏡頭跟隨：用畫面上的位置判斷
  const hit = (o, p) => !!o && sx(o) > x0 - p && sx(o) < x1 + p && sy(o) > y0 - p && sy(o) < y1 + p;
  return G.PL.some((q) => here(q) && hit(q, 26)) || G.enemies.some((e) => !e.dead && hit(e, e.r ?? 14)) || G.bullets.some((b) => b.own === "e" && hit(b, 8));
}
function drawHud() {
  cinTick();
  HL.used = true;
  cx.save(); camApply(cx); drawExitGuide(); drawCoopGuide(); cx.restore(); camArrows(); drawNpcDialog(); if (isTouch) btnFade();   // 12-05 引導箭頭是房間座標 → 跟著鏡頭
  if (G.waitTxt) { cx.save(); cx.font = "13px Cubic11, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; const w = cx.measureText(G.waitTxt).width + 18; cx.globalAlpha = 0.72; cx.fillStyle = "#0b0c14"; cx.fillRect(VW / 2 - w / 2, 4, w, 20); cx.globalAlpha = 1; cx.fillStyle = "#ffd25a"; cx.fillText(G.waitTxt, VW / 2, 14); cx.restore(); }   // 12-03 連線：誰在做選擇（不擋畫面）
  if (HL.dock && HL.ctx) { HL.ctx.save(); HL.ctx.setTransform(1, 0, 0, 1, 0, 0); HL.ctx.clearRect(0, 0, HL.el.width, HL.el.height); HL.ctx.restore(); HL.dirty = true; }
  else {   // 桌面與手機共用避讓，桌面閒置時維持完整不透明度。
    HL.a += ((hudNear(0, 0, HL.boxW, HL.boxH) ? 0.22 : isTouch ? 0.78 : 1) - HL.a) * 0.2;
    HL.mapA += ((hudNear(HL.mapX, 0, VW, HL.mapH) ? 0.22 : isTouch ? 0.78 : 0.92) - HL.mapA) * 0.2;
  }
  // 狀態與遺物只整理一次。字寬量測、底板與實際繪製共用相同結果。
  const states = hudStatus(), counts = new Map();
  for (const k of G.P.relics) if (DATA.relics[k]) counts.set(k, (counts.get(k) || 0) + 1);
  hudBegin("box");
  const HK = (isTouch ? 1.3 : 1) * hudK(); cx.save(); cx.scale(HK, HK);   // 12-01 主人：手機上 HUD 字太小 → 左上那塊放大
  const w = weapon(), weaponLabel = `${G.variety?.title(G.P)||w.name}${G.P.weapons.length > 1 ? `  (${G.P.wi + 1}/2)` : ""}${G.R?.mana ? `  ${manaCostTxt(w)}` : ""}${G.P.relics.includes("piggy") ? `  💰+${Math.round(Math.min(DATA.amp.piggy.cap, Math.floor((G.P.coins || 0) / DATA.amp.piggy.per) * DATA.amp.piggy.dmg) * counts.get("piggy") * 100)}%` : ""}`;
  let panelW;
  { let ry = 104 + MPO(), mx = 0; if (G.P.relics.length) { cx.font = "12px Cubic11, sans-serif"; let x = 10;   // 先量遺物排幾行，底板才包得剛好
      for (const [k, n] of counts) { const tw = relW(k, n); if (x > 10 && x + tw > 310) { x = 10; ry += 15; } x += tw + 7; mx = Math.max(mx, x); } }
    cx.font = "14px Cubic11, sans-serif"; mx = Math.max(mx, 46 + cx.measureText(weaponLabel).width, G.R?.crystals >= 1 ? 135 + cx.measureText(`${Math.floor(G.R.crystals)}${Math.floor(G.R.crystals * 0.3)}`).width : 150, G.P.maxHp > 14 ? 120 : 26 + G.P.maxHp * 18, Math.max(G.P.maxShield, G.P.shield || 0) > 14 ? 120 : 26 + Math.max(G.P.maxShield, G.P.shield || 0) * 18, G.R?.mana ? 215 : 0);
    // 11-30 狀態（緩速／詛咒／冰凍／灼燒）和隊友血量都收進同一個底板裡
    cx.font = "12px Cubic11, sans-serif"; for (const [, s] of states) mx = Math.max(mx, 18 + cx.measureText(s).width);
    if (G.PL.length > 1) mx = Math.max(mx, 210);   // 12-05 隊友血條列固定寬度
    const bottom = (G.P.relics.length ? ry : 86 + MPO()) + 16 * (states.length + Math.max(0, G.PL.length - 1));
    panelW = Math.min(316, Math.ceil(mx));
    pixPanel(4, 6, panelW, bottom + 4);
    moonRule(cx, 4 + panelW / 2, 50 + MPO(), panelW / 2 - 7, "#496862", "pin");
    HL.boxW = (8 + panelW) * HK; HL.boxH = (bottom + 14) * HK; }
  cx.shadowColor = "#000"; cx.shadowOffsetX = 1; cx.shadowOffsetY = 1; cx.shadowBlur = 0
  // hearts + shield
  cx.font = "18px Cubic11, sans-serif"; cx.textAlign = "left";
  const hF = spr("ui/heart_full"), hE = spr("ui/heart_empty"), sF = spr("ui/shield_full"), sE = spr("ui/shield_empty");
  const compact = (n, cur, full, emp, y, ch, col) => { if (full) blit(full, 18, y, 0, 16); else { cx.fillStyle = col; cx.fillText(ch, 10, y + 6); } cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = col; cx.fillText(`${Math.max(0, Math.ceil(cur))} / ${n}`, 32, y + 5); cx.font = "18px Cubic11, sans-serif"; };   // 11-29 endless: long heart rows ran off the screen
  if (G.P.maxHp > 14) compact(G.P.maxHp, G.P.hp, hF, hE, 18, "♥", "#ff4a6a");
  else if (hF && hE) for (let i = 0; i < G.P.maxHp; i++) blit(i < G.P.hp ? hF : hE, 18 + i * 18, 18, 0, 16);
  else for (let i = 0; i < G.P.maxHp; i++) { cx.fillStyle = i < G.P.hp ? "#ff4a6a" : "#442530"; cx.fillText("♥", 10 + i * 18, 24); }
  const shN = Math.max(G.P.maxShield, G.P.shield || 0);   /* 12-07 溢血護盾：超過上限的護盾格也畫出來 */
  if (shN > 14) compact(G.P.maxShield, G.P.shield, sF, sE, 38, "⬡", "#7ad0ff");
  else if (sF && sE) for (let i = 0; i < shN; i++) blit(i < G.P.shield ? sF : sE, 18 + i * 18, 38, 0, 16);
  else for (let i = 0; i < shN; i++) { cx.fillStyle = i < G.P.shield ? "#7ad0ff" : "#223040"; cx.fillText("⬡", 10 + i * 18, 44); }
  // 12-01 藍量模式：護盾下方的藍色 MP 條（快沒了會閃、歸零變灰）；下面的列往下挪 MPO()
  if (G.R?.mana) { const mp = Math.max(0, G.P.mp ?? 0), mx = Math.max(1, G.P.maxMp ?? 1), f = Math.min(1, SM.mp / mx), low = f < 0.2 && Math.floor(performance.now() / 250) % 2, bw = 130, by = 54;
    cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; cx.fillStyle = "#0a0c10"; cx.fillRect(16, by - 1, bw + 4, 10); cx.fillStyle = "#1c2440"; cx.fillRect(18, by + 1, bw, 6); cx.fillStyle = "rgba(220,235,255,0.7)"; cx.fillRect(18, by + 1, Math.round(bw * Math.min(1, SM.mpT / mx)), 6);
    cx.fillStyle = mp < 1 ? "#4a5060" : low ? "#9ac8ff" : "#3a7aff"; cx.fillRect(18, by + 1, Math.round(bw * f), 6); cx.fillStyle = "rgba(255,255,255,0.35)"; cx.fillRect(18, by + 1, Math.round(bw * f), 1);
    cx.shadowOffsetX = 1; cx.shadowOffsetY = 1; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = mp < 1 ? "#aab" : "#9ac8ff"; cx.fillText(`MP ${Math.floor(mp)}/${mx}`, 24 + bw, by + 8); cx.font = "14px Cubic11, sans-serif"; }
  cx.font = "14px Cubic11, sans-serif"; popTxt("💰", `${Math.round(SM.coins)}`, 10, 66 + MPO(), "#ffd25a", "#fff6c0", SM.pc); popTxt("💎", `${Math.floor(SM.cry)}`, 80, 66 + MPO(), "#7ae8ff", "#e0fbff", SM.pk);
  // 12-02 貪心賭注看得見：結晶旁邊顯示「倒下只剩多少」（死亡保留 30%）
  if (G.R && G.R.crystals >= 1 && !G.R.ultraFree) { const w0 = cx.measureText(`${Math.floor(SM.cry)}`).width; cx.font = "11px Cubic11, sans-serif"; cx.fillStyle = "#c98080"; cx.fillText(`☠${G.R.sys ? 0 : Math.floor(G.R.crystals * 0.3 * (G.R.keepMul ?? 1))}`, 80 + 17 + w0 + 6, 66 + MPO()); cx.font = "14px Cubic11, sans-serif"; }
  cx.fillStyle = w.color; let gw; { const ws = wSpr(G.P.weapons[G.P.wi]); if (ws) { const sc = Math.min(24 / ws.w, 14 / ws.h), dw = ws.w * sc, dh = ws.h * sc; cx.save(); cx.imageSmoothingEnabled = false; cx.drawImage(ws.img, 0, 0, ws.w, ws.h, 10 + (24 - dw) / 2, 86 + MPO() - 12 + (14 - dh) / 2, dw, dh); cx.restore(); gw = 24; } else gw = icDraw("🔫", 10, 86 + MPO() - 11, 14); }   /* 12-03 狀態列畫目前武器自己的圖 */ cx.fillText(weaponLabel, 10 + gw + 4, 86 + MPO(), panelW - gw - 18);   /* 12-07 存錢筒：武器名字後面顯示現在加了多少 */
  // 11-29 endless: relics stack (same relic many times) -> show "icon×n" and wrap inside 300 px instead of one endless line
  cx.fillStyle = "#aaa"; cx.font = "12px Cubic11, sans-serif";
  let ry = 104 + MPO(); { let x = 10;
    for (const [k, n] of counts) { const tw = relW(k, n); if (x > 10 && x + tw > 310) { x = 10; ry += 15; } const w = icDraw(DATA.relics[k].icon, x, ry - 11, 14); if (n > 1) cx.fillText("×" + n, x + w + 1, ry); x += tw + 7; } }
  let sy = (G.P.relics.length ? ry : 86 + MPO()) + 16; for (const [c, s] of states) { cx.fillStyle = c; fillTextIc(s, 10, sy, 12); sy += 16; }   // 11-30 狀態在底板裡
  if (G.PL.length > 1) { cx.font = "12px Cubic11, sans-serif"; let yy = sy; for (const q of G.PL) { if (q === G.ME) continue;   /* 12-05 主人：一排愛心太擋畫面 → 固定寬度的短血條＋數字 */
      let nm = String(q.name ?? ""); while (nm.length > 1 && cx.measureText(nm).width > 50) nm = nm.slice(0, -1); if (nm !== String(q.name ?? "")) nm += "…"; cx.fillStyle = q.col; cx.fillText(nm, 10, yy); const bx = 10 + cx.measureText(nm).width + 6, bw = 64;
      if (q.down) { cx.fillStyle = "#c98080"; cx.fillText(_L("☠ 倒下"), bx, yy); }
      else { const mh = Math.max(1, q.maxHp || q.hp || 1), f = Math.max(0, Math.min(1, (q.hp || 0) / mh)); cx.save(); cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; cx.fillStyle = "#0a0c10"; cx.fillRect(bx - 1, yy - 9, bw + 2, 8); cx.fillStyle = "#3a1c24"; cx.fillRect(bx, yy - 8, bw, 6); cx.fillStyle = f < 0.3 ? "#ff8a4a" : "#ff4a6a"; cx.fillRect(bx, yy - 8, Math.round(bw * f), 6); cx.restore();
        cx.fillStyle = "#ffc0cc"; cx.fillText(`${Math.max(0, Math.ceil(q.hp || 0))}/${mh}${q.shield > 0 ? " ⬡" + Math.ceil(q.shield) : ""}${here(q) ? "" : _L("　🚪別間")}`, bx + bw + 5, yy); }   /* 12-05 分頭探索：隊友在別的房間 */
      yy += 16; } }
  if (G.P.rollCdT > 0) { cx.fillStyle = "#7ad0ff"; cx.fillRect(10, (G.P.relics.length ? ry : 86 + MPO()) + 16 * (states.length + Math.max(0, G.PL.length - 1)) + 4, 50 * (1 - G.P.rollCdT / (0.9 * G.P.rollCd)), 3); }
  cx.restore(); hudEnd();
  if (isTouch) {
    // 讓拇指附近直接看得到剩餘冷卻；只在進度跨過一格時寫入 DOM。
    const step = G.P.rollCdT > 0 ? Math.floor(clamp(1 - G.P.rollCdT / (0.9 * (G.P.rollCd || 1)), 0, 1) * 30) : 30;
    if (step !== HL.rollStep) {
      HL.rollStep = step;
      const roll = $("bRoll");
      if (roll) {
        roll.classList.toggle("recharging", step < 30);
        roll.style.setProperty("--charge", (step * 12) + "deg");
      }
    }
  }
  netStatus();
  if (G.P.grabId) { const v = G.enemies.find((q) => q.id === G.P.grabId); const g = Math.min(100, Math.round(v?.grip ?? 0)), bw = 240, bx = VW / 2 - bw / 2, by = VH - 78; cx.textAlign = "center"; cx.font = "16px Cubic11, sans-serif"; cx.fillStyle = "#9aff7a"; fillTextIc(_L("🌿 被纏住了！連按翻滾、射擊或推搖桿掙扎"), VW / 2, VH - 86, 16);
    cx.fillStyle = "#0a0c10"; cx.fillRect(bx - 2, by - 2, bw + 4, 14); cx.fillStyle = "#2a3a20"; cx.fillRect(bx, by, bw, 10); cx.fillStyle = "#9aff7a"; cx.fillRect(bx, by, bw * g / 100, 10);   /* 11-30 掙扎值條 */ cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; }
  { const cw = NET.role === "guest" ? G.R.curseWave : G.room.curse && !G.room.cleared ? G.room.wave : 0; if (cw) { cx.textAlign = "center"; cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = "#d8a8ff"; fillTextIc(_L`☠ 詛咒房 第 ${cw} / 3 波`, VW / 2, 40, 14); cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; } }
  { const tw = NET.role === "guest" ? G.R.trialW : G.room.trial ? G.room.tw ?? 0 : 0, TT = { 1: _L("⚔ 試煉之間：第一波"), 2: _L("⚔ 拿武器結束，或站上法陣接受試煉"), 3: _L("⚔ 試煉之間：困難波（門已鎖）"), 4: _L("✨ 選一個祝福") }[tw]; if (TT) { cx.textAlign = "center"; cx.font = "14px Cubic11, sans-serif"; cx.fillStyle = "#ffb07a"; fillTextIc(TT, VW / 2, 40, 14); cx.textAlign = "left"; cx.font = "12px Cubic11, sans-serif"; } }   // 12-05 試煉之間
  { const B = G.R.bless && DATA.trial.bless[G.R.bless.id]; if (B) { cx.textAlign = "center"; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#ffe14a"; fillTextIc(_L`${B.icon} ${B.name}（到第 ${G.R.bless.until} 層結束）${(G.P.gold ?? 0) > 0 ? _L("　🛡×") + G.P.gold : ""}${G.P.phoenix ? _L("　🪶") : ""}`, VW / 2, 58, 12); cx.textAlign = "left"; } }   // 12-05 試煉祝福
  { const vehicle=G.rig?.status(G.P);
    const c = DATA.chars[G.P.char]; if (vehicle) {cx.font="14px Cubic11, sans-serif";cx.fillStyle="#a6edff";cx.textAlign="left";cx.fillText(vehicle,10,VH-12);cx.font="12px Cubic11, sans-serif";}
    if (c?.skill || vehicle) { if(!vehicle){cx.font = "13px Cubic11, sans-serif"; cx.fillStyle = c.color; const st = G.P.skillT > 0 ? _L`生效中 ${G.P.skillT.toFixed(1)}s` : G.P.skillCd > 0 ? _L`冷卻 ${G.P.skillCd.toFixed(1)}s` : _L("就緒！"); fillTextIc(_L`${c.icon} ${c.skill}${isTouch ? "" : " [R]"}：${st}${G.P.pet ? _L`　森靈 ${Math.max(0, Math.ceil(G.P.pet.hp))}/${G.P.pet.maxHp}` : ""}`, 10, VH - 12); cx.font = "12px Cubic11, sans-serif"; }
    }
    const sb = isTouch && $("bSkill"); if (sb) { const display = c?.skill || G.P.ride || G.P.inMech ? "flex" : "none"; if (sb.style.display !== display) sb.style.display = display; sb.classList.toggle("cd", !G.P.ride && !G.P.inMech && G.P.skillCd > 0 && !(G.P.skillT > 0)); const sk = sb.querySelector(".bsk"), tx = !G.P.ride && !G.P.inMech && G.P.skillCd > 0 && !(G.P.skillT > 0) ? Math.ceil(G.P.skillCd) + "" : ""; if (sk && sk.textContent !== tx) sk.textContent = tx; } }   // 12-04 圖示＋冷卻秒數（不再寫技能名稱）
  // minimap（12-02 手機橫向縮小、半透明；直立時畫在上方空白）
  hudBegin("map");
  // 12-05 玩家：小地圖太小 → 框加大，而且照這層看得到的房間範圍自動放大、置中（以前固定 9×9 格，房間只擠在一角）
  const SD = !!(HL.side && HL.sCtx), BOX = SD ? Math.min(200, HL.sW - 20) : Math.round((isTouch && !HL.dock ? 112 : HL.dock ? 150 : 124) * hudK()),   /* 12-11 設定「介面大小」 */ mapL = SD ? VW - HL.sW + 10 : VW - BOX - 8, oy0 = 8;   /* 12-05 側邊黑邊模式：靠左、框放大 */ HL.mapX = mapL - 8;
  let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (const c of G.floorMap.values()) if (c.seen) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); }
  if (x1 < x0) { x0 = x1 = G.room.x; y0 = y1 = G.room.y; }
  const S = Math.max(9, Math.min(isTouch && !HL.dock ? 24 : 30, Math.floor((BOX - 10) / Math.max(x1 - x0 + 1, y1 - y0 + 1, 4))));
  const ox = mapL + Math.floor((BOX - (x1 - x0 + 1) * S) / 2) - x0 * S, oy = oy0 + Math.floor((BOX - (y1 - y0 + 1) * S) / 2) - y0 * S;
  cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; pixPanel(mapL - 5, oy0 - 5, BOX + 10, BOX + 10); HL.mapRect = [mapL - 5, oy0 - 5, BOX + 10, BOX + 10];
  moonRule(cx, mapL + BOX / 2, oy0 + 1, BOX / 4, "#b29154");
  moonRooms(cx, ox, oy, S);
  cx.shadowOffsetX = 1; cx.shadowOffsetY = 1;
  { const key = `${G.R.floor}|${G.R.depth}|${G.R.loop ?? 0}`, now = performance.now(); if (key !== HL.key) { HL.key = key; HL.keyT = now; }
    // 開局長橫幅可能延伸到地圖下方，文字錯開顯示，保留地圖本身。
    const sharingBanner = !HL.dock && !SD && G.bannerT > 0 && !G.ftl;
    const showInfo = !sharingBanner && (!isTouch || HL.dock || SD || (!G.ftl && now - HL.keyT < 6000 && !G.room?.camp));   // 手機橫向：進新樓層顯示 6 秒（完整資訊在暫停畫面）
    HL.mapH = oy0 + BOX + 8 + (showInfo ? 44 : 0);
    if (showInfo && SD) {   // 12-05 側邊黑邊：靠左、一行一件事，太寬就縮字
      const th = threat(), sc = scale(), hpX = sc.hp * DF().hp * th.hp * (altarOn() ? DATA.altar.hp : 1), fmt = (v) => v >= 10 ? Math.round(v) : v.toFixed(1), maxW = HL.sW - 16;
      let y = oy0 + BOX + (isTouch ? 32 : 26); cx.textAlign = "left";
      const ln = (t, col, gap = isTouch ? 23 : 17) => { let fs = isTouch ? 19 : 13;   /* 手機畫面縮得比較小 → 字放大 */ cx.font = fs + "px Cubic11, sans-serif"; while (fs > 9 && cx.measureText(t).width > maxW) { fs--; cx.font = fs + "px Cubic11, sans-serif"; } cx.fillStyle = col; fillTextIc(t, mapL - 4, y, fs); y += gap; };
      ln(`${G.R.daily ? _L("📅 每日挑戰 ") : ""}[${DF().name}] ${G.R.endless ? "∞ " : ""}${G.R.floor >= 4 ? _L("隱藏關") : _L`第 ${G.R.depth} 層`}`, "#ccc");
      ln(`${DATA.floors[G.R.floor].name}${G.R.endless ? _L` 第${G.R.loop + 1}輪` : ""}`, "#ccc");
      if (G.R.mult > 1) ln(_L`💎 結晶×${G.R.mult.toFixed(2)}`, "#7ae8ff");
      if ((G.R.str | 0) > 0) ln(_L`☠ 怪物強度 ${G.R.str}（強度倍率 ${100 + Math.round(DATA.strength.per * 100 * G.R.str)}%）`, "#ff8a8a");   // 12-16 主人：強度和強度倍率是兩個詞條
      y += 4; ln(_L`⚔ 怪物血量 ×${fmt(hpX)}${sc.dmg ? _L`、傷害 +${sc.dmg}` : ""}`, "#ff9a7a");
      ln(_L`（越往下越強${th.n > 0 ? _L`，你的遺物再 +${Math.round((th.hp - 1) * 100)}%` : ""}）`, "#c98070");
      if (altarOn()) ln(_L("☠ 貪婪詛咒：這層 Boss 結晶 ×2"), "#ff6a7a");
    } else if (showInfo) {
      { const th = threat(), sc = scale(), hpX = sc.hp * DF().hp * th.hp * (altarOn() ? DATA.altar.hp : 1), fmt = (v) => v >= 10 ? Math.round(v) : v.toFixed(1); cx.textAlign = "right"; cx.font = "12px Cubic11, sans-serif";   // 12-01 主人：要看得到越往下越強
        cx.fillStyle = "#ff9a7a"; fillTextIc(_L`⚔ 怪物血量 ×${fmt(hpX)}${sc.dmg ? _L`、傷害 +${sc.dmg}` : ""}（越往下越強${th.n > 0 ? _L`，你的遺物再 +${Math.round((th.hp - 1) * 100)}%` : ""}）`, VW - 8, BOX + 46); if (altarOn()) { cx.fillStyle = "#ff6a7a"; fillTextIc(_L("☠ 貪婪詛咒：這層 Boss 結晶 ×2"), VW - 8, BOX + 62); } }
      cx.textAlign = "right"; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#ccc"; cx.fillText(`${G.R.daily ? _L("📅 每日挑戰 ") : ""}[${DF().name}] ${G.R.endless ? "∞ " : ""}${G.R.floor >= 4 ? _L("隱藏關") : _L`第 ${G.R.depth} 層`} ${DATA.floors[G.R.floor].name}${G.R.endless ? _L` 第${G.R.loop + 1}輪` : ""}${G.R.mult > 1 ? _L`  結晶×${G.R.mult.toFixed(2)}` : ""}${(G.R.str | 0) > 0 ? _L`  ☠強度${G.R.str}` : ""}`, VW - 8, BOX + 26);
    } }
  cx.textAlign = "left"; hudEnd();
  dpsHud(SD);   // 12-16 每秒傷害
  const bossY = isTouch && !HL.dock ? 78 : G.waitTxt ? 48 : 26;
  // 11-30 幽幽之王：血條下列出吸收的天賦、被奪的武器
  { const gk = G.enemies.find((e) => e.ghost && !e.dead); if (gk && gk.absorbed?.length) { const by = bossY + 34; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#d8c8ff"; fillTextIc(_L("吸收的天賦：") + gk.absorbed.map(([k, n]) => DATA.relics[k].icon + (n > 1 ? "×" + n : "")).join(" "), VW / 2, by, 12); cx.textAlign = "left"; } }
  // boss bar
  const boss = G.enemies.find((e) => e.boss && !e.dead) ?? G.enemies.find((e) => e.boss);
  const bossAll = G.enemies.filter((e) => e.boss && !e.dead && !(e.projG && e !== e.projG.members[0])), bossN = bossAll.length;   // 12-09 系統模式一間 1～3 隻王：血條畫全部加起來的，名字後面寫還剩幾隻
  if (boss) {
    const by = bossY;
    const f = bossN > 1 ? clamp(bossAll.reduce((s, e) => s + Math.max(0, e.hp), 0) / bossAll.reduce((s, e) => s + e.maxHp, 0), 0, 1) : clamp(boss.hp / boss.maxHp, 0, 1);
    const left = HL.dock ? 206 : Math.max(HL.boxW + 15, 206);
    const right = SD || HL.dock ? VW - 206 : Math.min(HL.mapX - 15, VW - 206);
    const span = Math.max(88, Math.round(right - left)), x = Math.round(left), mid = x + span / 2;
    const bnm = bossN > 1 ? `${boss.name} ×${bossN}` : boss.name;
    const label = _L`${bnm}　${Math.ceil(f * 100)}%`;
    cx.save(); cx.shadowOffsetX = 0; cx.shadowOffsetY = 0;
    cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center";
    const tw = Math.min(span, Math.round(cx.measureText(label).width) + 24);
    pixPanel(mid - tw / 2, by - 22, tw, 24);
    cx.fillStyle = "#fff4d6"; cx.fillText(label, mid, by - 6, tw - 12);
    pixPanel(x - 6, by - 3, span + 12, 18);
    const fill = Math.round(span * f);
    cx.fillStyle = "#421d2b"; cx.fillRect(x, by + 1, span, 10);
    cx.fillStyle = "#ffe6bc"; cx.fillRect(x, by + 1, Math.round(span * Math.max(f, SM.bt)), 10);
    cx.fillStyle = boss.d.color; cx.fillRect(x, by + 1, fill, 10);
    cx.fillStyle = "#ffffff70"; cx.fillRect(x, by + 2, fill, 2);
    cx.fillStyle = "#300c264d"; cx.fillRect(x, by + 8, fill, 3);
    for (const t of (boss.projG ? DATA.rift.proj.phaseAt : DATA.bossRules.phaseAt)) {
      const px = x + Math.round(t * span);
      cx.fillStyle = "#251823"; cx.fillRect(px - 1, by, 2, 12);
      cx.fillStyle = "#ffe0a0"; cx.fillRect(px - 2, by, 4, 2); cx.fillRect(px - 2, by + 10, 4, 2);
    }
    moonSeal(cx, "pin", x - 4, by + 6, 18); moonSeal(cx, "pin", x + span + 4, by + 6, 18);
    cx.restore();
  }
  // 12-09 系統模式：畫面下方一行（幾條命＋這關的系統任務），太寬就縮字
  { const sh = sysHudTxt(); if (sh) { let fs = 13; cx.font = fs + "px Cubic11, sans-serif"; while (fs > 9 && cx.measureText(sh.t).width > VW - 200) { fs--; cx.font = fs + "px Cubic11, sans-serif"; } cx.textAlign = "center"; cx.shadowOffsetX = 0; cx.shadowOffsetY = 0; cx.fillStyle = "rgba(0,0,0,0.55)"; const w = cx.measureText(sh.t).width + 16; cx.fillRect(VW / 2 - w / 2, VH - 40, w, 18); cx.fillStyle = sh.c; fillTextIc(sh.t, VW / 2, VH - 27, fs); cx.textAlign = "left"; } }
  drawFloorTitle();
  if (G.bannerT > 0 && !G.ftl) {
    cx.save(); cx.globalAlpha = clamp(G.bannerT, 0, 1);
    // 優先讓出地圖與狀態欄。長文仍保留可讀字級，最後才縮到畫面內。
    const x0 = HL.dock || HL.boxH < 120 ? 8 : HL.boxW + 4;
    const x1 = HL.dock || SD ? VW - 8 : HL.mapX - 4;
    const space = Math.max(360, Math.min(x1 - x0, 2 * x1 - VW));
    let fs = 22; cx.font = "22px Cubic11, sans-serif";
    while (fs > 12 && cx.measureText(G.bannerTxt).width > (fs > 16 ? space - 40 : VW - 48)) {
      cx.font = --fs + "px Cubic11, sans-serif";
    }
    const bw = Math.min(VW - 8, cx.measureText(G.bannerTxt).width + 38);
    const mid = Math.round(bw <= x1 - x0 ? clamp(VW / 2, x0 + bw / 2, x1 - bw / 2) : VW / 2);
    cx.textAlign = "center"; cx.shadowOffsetX = 0; cx.shadowOffsetY = 0;
    if (bw > x1 - x0 && !HL.dock) cx.translate(0, clamp(Math.round(HL.boxH) - 118, 0, 36));
    pixPanel(mid - bw / 2, 122, bw, 40);
    moonRule(cx, mid, 161, Math.min(78, bw / 2 - 10), "#c49757", "pin");
    const line = Math.round(142 + fs * .35);
    cx.fillStyle = "#000"; fillTextIc(G.bannerTxt, mid + 1, line + 2, fs);
    cx.fillStyle = "#fff6df"; fillTextIc(G.bannerTxt, mid, line, fs);
    cx.restore();
  }
  cx.shadowOffsetX = 1; cx.shadowOffsetY = 1
  if (locked() && G.room.type !== "boss") { cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#ffacab"; cx.fillText(_L`門已鎖上：剩 ${G.enemies.length} 個敵人`, VW / 2, VH - 8); }
  cx.shadowColor = "transparent"; cx.shadowOffsetX = 0; cx.shadowOffsetY = 0
  drawCinema();
}

// 12-16 主人：畫面上的每秒傷害（最近 5 秒，06c dmgTick 算）；操作設定「每秒傷害（DPS）」可關。
//  電腦版右下角；手機橫向在小地圖下面；直立（資訊框移到上方）或側邊黑邊模式在畫面右上角。沒打過傷害不顯示，停手 2 秒後 1 秒淡出
const DH = { s: "", v: -1 };
function dpsHud(SD) {
  if (CTRL.dps === false || !G.ME || !(G.ME.dg > 0)) return;
  const v = DPS.val, a = v > 0 || DPS.idle < 2 ? 1 : Math.max(0, 1 - (DPS.idle - 2)); if (a <= 0) return;
  const r = Math.round(v); if (r !== DH.v) { DH.v = r; DH.s = "DPS " + bigNum(r); }   // 數字變了才重組字串
  const y = !isTouch ? VH - 10 : HL.dock || SD ? 22 : HL.mapH + 14;
  cx.save(); cx.globalAlpha = a * 0.85; cx.font = (isTouch ? 15 : 13) + "px Cubic11, sans-serif"; cx.textAlign = "right"; cx.shadowColor = "#000"; cx.shadowOffsetX = 1; cx.shadowOffsetY = 1; cx.shadowBlur = 0;
  cx.fillStyle = v > 0 ? "#ffd25a" : "#9aa0aa"; cx.fillText(DH.s, VW - 8, y); cx.restore();
}
// 12-03 主人：起始房間指路。從沒走出過起始房間的玩家（第一局），在出口前畫一個會閃的箭頭＋「往這裡出發」，走出去一次就永遠不再顯示
// 12-04 朋友回報：角色走到右下按鈕底下會被擋住 → 角色靠近哪顆按鈕，那顆就變很透明（每 0.1 秒檢查一次）
let btnFadeT = 0;
function btnFade() {
  const now = performance.now(); if (now - btnFadeT < 100) return; btnFadeT = now;
  if (!G.ME || G.state !== "play") return;
  const r = cv.getBoundingClientRect(), C = G.cam;
  const px = r.left + (C?.on ? (G.ME.x - C.x) * C.z : G.ME.x) * r.width / VW;
  const py = r.top + (C?.on ? (G.ME.y - C.y) * C.z : G.ME.y) * r.height / VH;
  for (const id of ["bFire", "bRoll", "bSwap", "bUse", "bSkill"]) { const b = document.getElementById(id); if (!b) continue; const q = b.getBoundingClientRect(); if (!q.width) continue;
    const near = px > q.left - 26 && px < q.right + 26 && py > q.top - 40 && py < q.bottom + 22; b.classList.toggle("ghost", near); }
}
// 12-13 主人選「門口有箭頭」：業配創作者說不知道怎麼去下一間房 → 前 3 局，房間清完（沒有活著的怪）時，
//   每個通往「還沒去過的房間」的門口都畫閃動箭頭；起始房間寫「往這裡出發」，其他房間寫「還沒去過」（只寫在第一個箭頭）
const GUIDE_RUNS = 3;
function drawExitGuide() {
  if (G.guideOff === undefined) { let v = false; try { v = localStorage.getItem("abyss_leftstart") === "1"; } catch { } G.guideOff = v; }
  if (G.state !== "play" || !G.R || !G.room || (G.R.t ?? 0) < 1.5) return;
  if (G.ftl) return;
  const start = G.room.type === "start" && G.R.depth === 1, newbie = !G.R.daily && (meta.runs || 0) <= GUIDE_RUNS;
  if (!(newbie || (start && !G.guideOff))) return;
  if (!G.room.cleared || G.enemies.some((e) => !e.dead)) return;
  const dirs = ["e", "n", "s", "w"].filter((d) => { if (!G.room.doors?.[d]) return false; const [dx, dy] = GEN.DIRS[d]; const o = G.floorMap?.get(GEN.key(G.room.x + dx, G.room.y + dy)); return !!o && !o.visited; });
  dirs.forEach((d, i) => guideArrow(d, i ? "" : start ? _L("往這裡出發") : _L("還沒去過")));
}
function guideArrow(dir, label) {
  const D = DOOR[dir], ux = dir === "e" ? 1 : dir === "w" ? -1 : 0, uy = dir === "s" ? 1 : dir === "n" ? -1 : 0;
  // 跟隨鏡頭時，門可能在畫面外。把箭頭固定在可見邊緣，靠近後仍指向真正的門。
  const C = G.cam, z = C?.on ? C.z : 1, left = C?.on ? C.x : 0, top = C?.on ? C.y : 0;
  const bob = CTRL.dimFlash ? 0 : Math.sin(performance.now() / 180) * 6;
  const x = clamp(D.x - ux * (78 - bob), left + 36 / z, left + (VW - 36) / z);
  const northInset = !HL.dock && (dir === "n" && (G.waitTxt || document.getElementById("toast")?.style.display === "block")) ? 90 : 40;
  const y = clamp(D.y - uy * (78 - bob), top + northInset / z, top + (VH - 40) / z);
  cx.save(); cx.globalAlpha = CTRL.dimFlash ? 1 : 0.75 + 0.25 * Math.sin(performance.now() / 260) ** 2;
  cx.translate(x, y); cx.rotate(Math.atan2(uy, ux));
  cx.fillStyle = "#0a0c10"; cx.beginPath(); cx.moveTo(26, 0); cx.lineTo(-6, -22); cx.lineTo(-6, -9); cx.lineTo(-24, -9); cx.lineTo(-24, 9); cx.lineTo(-6, 9); cx.lineTo(-6, 22); cx.closePath(); cx.fill();
  cx.fillStyle = "#ffd25a"; cx.beginPath(); cx.moveTo(20, 0); cx.lineTo(-3, -16); cx.lineTo(-3, -6); cx.lineTo(-20, -6); cx.lineTo(-20, 6); cx.lineTo(-3, 6); cx.lineTo(-3, 16); cx.closePath(); cx.fill();
  cx.restore();
  if (!label || (isTouch && G.room?.camp && G.R?.newbie)) return;
  cx.save(); cx.font = "15px Cubic11, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#000"; const half = cx.measureText(label).width / 2 + 6;
  const tx = clamp(x - ux * 70, left + half, left + VW / z - half), ty = clamp(y - uy * 50 + (uy === 0 ? -34 : 0), top + 16, top + VH / z - 16);
  cx.fillText(label, tx + 2, ty + 2); cx.fillStyle = "#ffd25a"; cx.fillText(label, tx, ty); cx.restore();
}
// 12-04 主人：連線時隊友離很遠、房主突然進門 → 看不清自己在哪。① 有人在門口等集合：門口畫閃動的圈＋從自己指向門的箭頭 ② 換房後自己的角色閃一圈「你」
let coopLast = 0;
function drawCoopGuide() {
  const now = performance.now(), dt = Math.min(0.1, (now - (coopLast || now)) / 1000); coopLast = now;
  if (!G.ME || G.PL.length < 2 || G.state === "lobby") return;
  const dc = G.doorCall;
  if (dc && dc[1] !== G.ME.id && DOOR[dc[0]]) {
    const D = DOOR[dc[0]], pulse = 0.5 + 0.5 * Math.sin(now / 150);
    cx.save(); cx.strokeStyle = "#ffd25a"; cx.lineWidth = 3; cx.globalAlpha = 0.5 + 0.5 * pulse; cx.beginPath(); cx.arc(D.x, D.y, 34 + pulse * 10, 0, TAU); cx.stroke();
    const a = Math.atan2(D.y - G.ME.y, D.x - G.ME.x), x = G.ME.x + Math.cos(a) * 44, y = G.ME.y + Math.sin(a) * 44;
    cx.translate(x, y); cx.rotate(a); cx.scale(1.6, 1.6); cx.globalAlpha = 0.9; cx.fillStyle = "#0a0c10"; cx.beginPath(); cx.moveTo(16, 0); cx.lineTo(-6, -11); cx.lineTo(-6, 11); cx.closePath(); cx.fill();
    cx.fillStyle = "#ffd25a"; cx.beginPath(); cx.moveTo(12, 0); cx.lineTo(-3, -7); cx.lineTo(-3, 7); cx.closePath(); cx.fill(); cx.restore();
  }
  if (G.meMark > 0) {
    G.meMark -= dt; const k = Math.max(0, G.meMark) / 1.6, r = 22 + (1 - k) * 26;
    cx.save(); cx.globalAlpha = k; cx.strokeStyle = G.ME.col || "#fff"; cx.lineWidth = 4; cx.beginPath(); cx.arc(G.ME.x, G.ME.y, r, 0, TAU); cx.stroke();
    cx.font = "14px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#000"; cx.fillText(_L("你在這裡"), G.ME.x + 1, G.ME.y - 55); cx.fillStyle = "#fff"; cx.fillText(_L("你在這裡"), G.ME.x, G.ME.y - 56); cx.restore();
  }
}

// 12-05 連線狀態小字（左下角，聯機才有）：卡的時候截圖就看得出是網路、房主還是自己的裝置
//   房客：延遲（來回毫秒）・最近 10 秒漏掉幾份畫面・房主 FPS・本機 FPS；房主：每位房客的延遲・本機 FPS
function netStatus() {
  if (!NET.role || !G.R || ["lobby", "mp", "over"].includes(G.state)) return;
  const col = (ms) => ms <= 0 ? "#9a96b8" : ms < 90 ? "#7aff8a" : ms < 180 ? "#ffd25a" : "#ff6a6a";
  const fpsC = (f) => f >= 45 ? "#7aff8a" : f >= 30 ? "#ffd25a" : "#ff6a6a";
  const parts = [];
  if (NET.role === "guest") {
    const miss = netMiss();
    parts.push([_L`延遲 ${NET.rtt ? Math.round(NET.rtt) + "ms" : "…"}`, col(NET.rtt)]);
    parts.push([_L`漏 ${miss}`, miss <= 2 ? "#7aff8a" : miss <= 10 ? "#ffd25a" : "#ff6a6a"]);
    parts.push([_L`房主 ${NET.hostFps || "…"}fps`, fpsC(NET.hostFps || 60)]);
  } else for (const g of NET.guests) parts.push([`${String(g.name || "").slice(0, 6)} ${g.rtt ? Math.round(g.rtt) + "ms" : "…"}`, col(g.rtt || 0)]);
  parts.push([_L`本機 ${Math.round(NET.fps)}fps`, fpsC(NET.fps)]);
  cx.save(); cx.font = "10px Cubic11, sans-serif"; cx.textAlign = "left"; cx.textBaseline = "alphabetic";
  let x = 6; const y = VH - 5, tw = parts.reduce((s, [t]) => s + cx.measureText(t).width + 10, 14);
  cx.globalAlpha = 0.55; cx.fillStyle = "#0b0c14"; cx.fillRect(2, y - 11, tw, 14); cx.globalAlpha = 0.9;
  cx.fillStyle = "#9a96b8"; cx.fillText("📶", x, y); x += 14;
  for (const [t, c] of parts) { cx.fillStyle = c; cx.fillText(t, x, y); x += cx.measureText(t).width + 10; }
  cx.restore();
}
// 12-05 鏡頭跟隨時，畫面外的怪物在邊緣畫箭頭（紅＝怪、紫＝Boss），才不會被看不到的怪偷襲
function camArrows() {
  const C = G.cam; if (!C?.on || G.state !== "play") return;
  const vw = VW / C.z, vh = VH / C.z;
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0) continue;
    if (e.x > C.x - 6 && e.x < C.x + vw + 6 && e.y > C.y - 6 && e.y < C.y + vh + 6) continue;
    const sx = (e.x - C.x) * C.z, sy = (e.y - C.y) * C.z, ax = clamp(sx, 14, VW - 14), ay = clamp(sy, 14, VH - 14), a = Math.atan2(sy - VH / 2, sx - VW / 2), r = e.boss ? 13 : 9;
    cx.save(); cx.translate(ax, ay); cx.rotate(a); cx.globalAlpha = 0.85; cx.fillStyle = e.boss ? "#c86bff" : "#ff5a5a";
    cx.beginPath(); cx.moveTo(r, 0); cx.lineTo(-r * 0.7, -r * 0.75); cx.lineTo(-r * 0.7, r * 0.75); cx.closePath(); cx.fill(); cx.restore();
  }
}
// 12-05 主人：點一下小地圖放大到幾乎全螢幕，點任何地方恢復（電腦也可以按 M）。單人時打開會暫停。
let BM = null;   // 全螢幕的地圖畫布（蓋住整個手機畫面，不只遊戲那一塊）
function mapStillCurrent() {
  return HL.mapReady && BM?.style.display === "block" && HL.mapFont === (document.fonts?.status === "loaded");
}
function drawBigMap() {
  if (!G.mapBig || !G.floorMap || !G.room) { if (BM && BM.style.display !== "none") BM.style.display = "none"; return; }
  if (!BM) { BM = document.createElement("canvas"); BM.id = "bigMap"; Object.assign(BM.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", zIndex: "55", touchAction: "none" }); document.body.appendChild(BM); }
  HL.mapReady = false; BM.style.display = "block";
  const W = innerWidth, H = innerHeight, d = G.lowFx ? 1 : Math.min(2, devicePixelRatio || 1);
  if (BM.width !== Math.round(W * d) || BM.height !== Math.round(H * d)) { BM.width = Math.round(W * d); BM.height = Math.round(H * d); }
  const c = BM.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.imageSmoothingEnabled = false; c.clearRect(0, 0, W, H);
  let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (const q of G.floorMap.values()) if (q.seen) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  if (x1 < x0) return;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, S = Math.max(10, Math.min(120, Math.floor(Math.min(W * 0.9 / w, (H - 132) * 0.95 / h))));
  const ox = Math.floor((W - w * S) / 2) - x0 * S, oy = Math.floor((H - h * S) / 2) - y0 * S;
  c.fillStyle = "rgba(4,15,22,.94)"; c.fillRect(0, 0, W, H);
  c.textAlign = "center"; c.textBaseline = "alphabetic";
  const mx = Math.round(W / 2), my = Math.round(H / 2), rad = Math.min(W, H) * .38;
  c.fillStyle = "#76cca310";
  for (let i = mx % 36; i < W; i += 36) c.fillRect(i, 0, 1, H);
  for (let i = my % 36; i < H; i += 36) c.fillRect(0, i, W, 1);
  c.strokeStyle = "#70cfb329"; c.lineWidth = 1;
  for (const r of [rad, rad - 5, rad * .67]) { c.beginPath(); c.arc(mx, my, Math.max(0, r), 0, TAU); c.stroke(); }
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32;
    c.save(); c.translate(mx, my); c.rotate(a);
    c.fillStyle = i % 4 ? "#39877c55" : "#c19f5277"; c.fillRect(-1, -rad, 2, i % 4 ? 5 : 14); c.restore();
  }
  for (const x of [18, W - 18]) for (const y of [18, H - 18]) {
    c.fillStyle = "#887649"; c.fillRect(x, y, x > mx ? -36 : 36, 1); c.fillRect(x, y, 1, y > my ? -36 : 36);
    moonSeal(c, "pin", x, y, 18);
  }
  moonRule(c, mx, 57, Math.min(200, mx - 33), "#b29154");
  moonRooms(c, ox, oy, S);
  c.font = "20px Cubic11, sans-serif"; c.fillStyle = "#ffd25a"; c.fillText(_L`🗺 ${DATA.floors[G.R.floor].name}　第 ${G.R.depth} 層`, W / 2, 46, W - 28);
  c.font = "13px Cubic11, sans-serif"; c.fillStyle = "#cee6de"; c.fillText(_L("白色＝你在這裡　☠ Boss　★ 寶箱　$ 商店　! 詛咒房"), W / 2, H - 46, W - 56); c.fillStyle = "#87c5b0"; c.fillText(_L("點任何地方關閉"), W / 2, H - 24, W - 20);
  HL.mapFont = document.fonts?.status === "loaded"; HL.mapReady = true;
}
// 點開大地圖就解除原本的移動與連射。地圖覆蓋中，鍵盤和觸控都不應直接觸發戰鬥動作。
function openBigMap() { releaseAll(); HL.mapReady = false; G.mapBig = true; }
addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  if (G.mapBig) { G.mapBig = false; e.preventDefault(); e.stopPropagation(); return; }
  if (!G.R || !G.floorMap || G.state !== "play" || !HL.mapRect || $("btnTut")) return;
  if (e.target instanceof Element && e.target.closest(".btn,button,input,select,textarea,.panel")) return;
  if (isTouch && !HL.dock && G.room && !G.room.cleared && G.enemies.some((q) => !q.dead)) return;   // 12-11 新手問卷：打怪時一直誤點到右上角小地圖（會開大地圖＋暫停）→ 手機上地圖在遊戲畫面裡時，戰鬥中點小地圖不開、觸控照常給操作；清完房間再點就會開
  if (HL.side && isTouch) return;   // 12-05 手機橫向小地圖在左邊黑邊＝拇指移動的地方 → 不攔截觸控，免得一按就開大地圖
  const sd = HL.side && HL.sEl, el = sd ? HL.sEl : HL.dock && HL.el ? HL.el : cv, r = el.getBoundingClientRect(); if (!r.width) return;
  const k = (sd ? HL.sW : VW) / r.width, ux = (e.clientX - r.left) * k + (sd ? VW - HL.sW : 0), uy = (e.clientY - r.top) * k, [x, y, w, h] = HL.mapRect;   // 12-05 側邊小地圖也能點開
  if (ux >= x && ux <= x + w && uy >= y && uy <= y + h) { openBigMap(); e.preventDefault(); e.stopPropagation(); }
}, true);
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typingTarget(e.target) || $("btnTut")) return;
  if ((e.code === "KeyM" || e.key === "m" || e.key === "M") && G.R && (G.state === "play" || G.mapBig)) {
    if (!e.repeat) { if (G.mapBig) G.mapBig = false; else openBigMap(); }
    e.preventDefault(); e.stopPropagation();
  } else if (e.key === "Escape" && G.mapBig) {
    G.mapBig = false; e.preventDefault(); e.stopPropagation();
  }
}, true);
// 12-05 主人：NPC 對話像劇情遊戲——畫面下方一條對話框，左上角名牌，文字一個字一個字打出來，打完右下角 ▼ 閃
function drawNpcDialog() {
  const S = G.npcSay, now = performance.now(); if (!S || now > S.until) { if (S) G.npcSay = null; return; }
  const t0 = S.t0 ?? (S.until - 5500), chars = [...String(S.t)], shown = Math.min(chars.length, Math.floor((now - t0) / 32)), full = shown >= chars.length;
  const land = isTouch && innerWidth > innerHeight, x = 12, w = VW - 24 - (land ? 190 : 0);   // 手機橫拿：右下角有按鈕，對話框讓開
  const FS = { s: 13, m: 15, l: 19 }[CTRL.dlg] || 15, LH = FS + 6;   // 設定「對話文字：小／中／大」
  cx.save(); cx.font = FS + "px Cubic11, sans-serif"; cx.textAlign = "left"; cx.textBaseline = "alphabetic";
  const rows = []; let cur = ""; for (const ch of chars) { if (ch === "\n" || cx.measureText(cur + ch).width > w - 36) { rows.push(cur); cur = ch === "\n" ? "" : ch; } else cur += ch; } if (cur) rows.push(cur);
  const h = 24 + Math.min(4, rows.length) * LH + 12, y = VH - h - 44, a = Math.min(1, (now - t0) / 150, (S.until - now) / 300);
  cx.globalAlpha = Math.max(0, a);
  pixPanel(x, y, w, h);
  cx.font = "13px Cubic11, sans-serif"; const nw = cx.measureText(S.who).width + 32;
  pixPanel(x + 14, y - 13, nw, 22); moonSeal(cx, "moon", x + 24, y - 2);
  cx.fillStyle = "#ffdfa1"; cx.fillText(S.who, x + 33, y + 3);
  cx.font = FS + "px Cubic11, sans-serif"; cx.fillStyle = "#f2f2f6"; let left = shown;
  rows.slice(0, 4).forEach((r, i) => { const part = [...r].slice(0, Math.max(0, left)).join(""); left -= [...r].length; if (part) cx.fillText(part, x + 18, y + 14 + FS + i * LH); });
  if (full && Math.floor(now / 400) % 2) { cx.fillStyle = "#c8f0a0"; cx.fillText("▼", x + w - 24, y + h - 10); }
  cx.restore();
}
// 12-06 主人：每個大關一進去，畫面中間淡入大關名字（字一個一個浮上來、金線往兩邊拉開、副標題），停一下再一起往上淡出
function drawFloorTitle() {
  const F = G.ftl; if (!F) return;
  const t = (performance.now() - F.t0) / 1000, D = G.R?.newbie ? 2.3 : 3.6; if (t > D) { G.ftl = null; return; }
  const ez = (x) => { x = clamp(x, 0, 1); return 1 - (1 - x) * (1 - x) * (1 - x); };
  const out = t > D - 0.9 ? clamp((D - t) / 0.9, 0, 1) : 1, rise = (1 - out) * 14, y = Math.round(VH * 0.36) - rise;
  cx.save(); cx.textAlign = "center"; cx.textBaseline = "alphabetic";
  // 12-06 主人：拿掉暗帶，改成每個字自己描黑邊（任何地板上都看得清楚）
  // 上面的小字（第 N 層）
  cx.globalAlpha = ez((t - 0.1) / 0.4) * out; cx.font = "13px Cubic11, sans-serif"; { const ty = y - 36 + (1 - ez((t - 0.1) / 0.4)) * 6; cx.lineJoin = "round"; cx.lineWidth = 4; cx.strokeStyle = "rgba(4,4,10,0.85)"; cx.strokeText(F.top, VW / 2, ty); cx.fillStyle = "#e8e0c8"; fillTextIc(F.top, VW / 2, ty, 13); }
  // 大字：一個字一個字往上浮、淡入，最後一起發光
  const chars = [...F.name], big = chars.length > 6 ? 30 : 40; cx.font = big + "px Cubic11, sans-serif";
  const gap = chars.length > 6 ? 2 : 10, ws = chars.map((c) => cx.measureText(c).width), total = ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = VW / 2 - total / 2; const glow = 0.5 + 0.5 * Math.sin(t * 3);
  chars.forEach((c, i) => {
    const k = ez((t - 0.2 - i * (chars.length > 6 ? 0.04 : 0.13)) / 0.45), cxp = x + ws[i] / 2;
    cx.globalAlpha = k * out; const yy = y + 10 + (1 - k) * 12;
    cx.lineJoin = "round"; cx.lineWidth = 6; cx.strokeStyle = "rgba(4,4,10,0.9)"; cx.strokeText(c, cxp, yy);
    cx.shadowColor = F.col; cx.shadowBlur = (4 + 6 * glow) * k * (G.bloomK || 0); cx.fillStyle = F.col; cx.fillText(c, cxp, yy); cx.shadowBlur = 0;
    cx.globalAlpha = k * out * 0.55; cx.fillStyle = "#ffffff"; cx.fillText(c, cxp, yy - 1); cx.globalAlpha = k * out; cx.fillStyle = F.col; cx.fillText(c, cxp, yy + 1);
    x += ws[i] + gap;
  });
  {
    const L = (total / 2 + 60) * ez((t - 0.35) / 0.7);
    cx.globalAlpha = ez((t - 0.35) / 0.3) * out;
    moonRule(cx, VW / 2, y + 24, L, F.col);
  }
  // 副標題
  if (F.sub) { const k = ez((t - 0.9) / 0.5); cx.globalAlpha = k * out * 0.9; cx.font = "14px Cubic11, sans-serif"; const sy = y + 46 + (1 - k) * 4; cx.lineJoin = "round"; cx.lineWidth = 4; cx.strokeStyle = "rgba(4,4,10,0.85)"; cx.strokeText(F.sub, VW / 2, sy); cx.fillStyle = "#f0e8d0"; fillTextIc(F.sub, VW / 2, sy, 14); }
  { // 一點點跟大關有關的小粒子（苔蘚綠點、冰屑、火星、幽光）往上飄
    cx.fillStyle = F.col;
    for (let i = 0; i < 14; i++) { const s = (i * 97) % 100 / 100, px = VW / 2 + (s - 0.5) * (total + 160), life = (t * 0.5 + s) % 1, py = y + 30 - life * 70; cx.globalAlpha = Math.sin(life * Math.PI) * 0.7 * out * ez(t / 0.6); const sz = F.n === 2 ? 2 : 3; cx.fillRect(Math.round(px + Math.sin(t * 2 + i) * 6), Math.round(py), sz, sz); }
  }
  cx.restore();
}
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
// ---------------------------------------------------------------- 12-03 積木模組（封閉測試）
// 玩家不寫程式：一個模組＝幾條「規則」，每條＝事件 → 條件（可疊，全部成立）→ 行為（可串，依序做）。存成 JSON，由這裡的直譯器執行；
// 不跑玩家的程式碼，碰不到帳號、結算、網路。所有積木都在 MB 這張表（RISKS_PLAN 第 5 項），數值一律夾在上下限內（第 3 項硬上限）。
// 有模組的局：不給結晶、不上排行、不算成就、不存「繼續上一局」（G.R.modRun；11_panels endRun 一開頭就轉到 modEnd）。
// 只有封閉測試網址（路徑含 rogue_mod 或 ?modbeta=1）才看得到入口；正式版不顯示。
const MOD_FORMAT = 1;
const MOD_LIM = { rules: 12, conds: 3, acts: 4, branches: 4, execPerSec: 40, execRule: 12, bullets: 260, enemies: 12, allies: 8, text: 20, name: 16, desc: 40 };
const MOD_BETA = /rogue_mod/.test(location.pathname) || new URLSearchParams(location.search).get("modbeta") === "1";
// 積木表：k＝參數名、t＝種類（n 數字／s 選項）、lo／hi 上下限、d 預設；zh 是卡片上顯示的字（{參數} 會換成值）
const MOD_FLAGS = { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F" };
const MOD_CNT = { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F" };   // 12-03 學 Scratch：自訂變數（計數器 A～F）
const MB = {
  ev: {
    start: { zh: _L("戰鬥開始時"), p: [] },
    every: { zh: _L("每隔 {sec} 秒"), p: [{ k: "sec", t: "n", lo: 1, hi: 60, d: 5, u: _L("秒") }] },
    hpBelow: { zh: _L("生命低於 {pct}% 時（{again}）"), p: [{ k: "pct", t: "n", lo: 5, hi: 95, d: 30, u: "%" }, { k: "again", t: "s", o: { once: _L("只一次"), again: _L("補回來再掉下去會再觸發") }, d: "once" }] },   /* 12-04 學 Scratch／GDevelop：條件從不成立變成立才觸發，可重複 */
    hurt: { zh: _L("受到傷害時"), p: [] },
    kill: { zh: _L("擊殺敵人時"), p: [], only: "player" },
    fire: { zh: _L("每開 {n} 槍時"), p: [{ k: "n", t: "n", lo: 1, hi: 30, d: 5, u: _L("槍") }], only: "player" },   /* 12-04 自訂武器用 */
    bhit: { zh: _L("我的子彈打中敵人時"), p: [], only: "player" },
    hitP: { zh: _L("打中玩家時（手下打中也算）"), p: [], only: "boss" },   /* 12-05 封閉測試朋友要「攻擊能回血」：配變數「這一下的傷害」＝吸血 */
  },
  cond: {
    chance: { zh: _L("機率 {pct}%"), p: [{ k: "pct", t: "n", lo: 1, hi: 100, d: 20, u: "%" }] },
    hp: { zh: _L("{who}生命低於 {pct}%"), p: [{ k: "who", t: "s", o: { self: _L("自己"), foe: _L("對手") }, d: "self" }, { k: "pct", t: "n", lo: 5, hi: 95, d: 50, u: "%" }] },
    flag: { zh: _L("開關 {f} {is}"), p: [{ k: "f", t: "s", o: MOD_FLAGS, d: "A" }, { k: "is", t: "s", o: { on: _L("已打開"), off: _L("還沒打開") }, d: "on" }] },   /* 12-03 朋友回報：要能「這段發生之後，下一段才開始」 */
    cvar: { zh: _L("計數器 {v} {cmp} {n}"), p: [{ k: "v", t: "s", o: MOD_CNT, d: "A" }, { k: "cmp", t: "s", o: { gt: ">", lt: "<", eq: "=" }, d: "gt" }, { k: "n", t: "n", lo: -999, hi: 999, d: 3, u: "" }] },
    count: { zh: _L("場上{what}少於 {n} 個"), p: [{ k: "what", t: "s", o: { mine: _L("我的召喚物"), foes: _L("敵人") }, d: "mine" }, { k: "n", t: "n", lo: 1, hi: 12, d: 5, u: _L("個") }] },
  },
  act: {
    bullets: { zh: _L("發射彈幕 {n} 發（{aim}・{kind}）"), p: [{ k: "n", t: "n", lo: 1, hi: 24, d: 8, u: _L("發") }, { k: "aim", t: "s", o: { ring: _L("一圈"), aim: _L("瞄準對手"), fan: _L("扇形") }, d: "ring" },
      { k: "kind", t: "s", o: { fire: _L("火球"), ice: _L("冰彈（減速）"), plain: _L("光彈") }, d: "fire" }, { k: "speed", t: "n", lo: 80, hi: 420, d: 200, u: _L("速度") }, { k: "dmg", t: "n", lo: 1, hi: 3, d: 1, u: _L("傷害") }] },
    summon: { zh: _L("召喚 {n} 隻{type}（{dur} 秒）"), p: [{ k: "type", t: "s", o: { slime: _L("史萊姆"), bat: _L("蝙蝠"), skel: _L("骷髏"), spark: _L("火花精靈") }, d: "skel" }, { k: "n", t: "n", lo: 1, hi: 5, d: 1, u: _L("隻") },
      { k: "dur", t: "n", lo: 3, hi: 60, d: 15, u: _L("秒") }] },
    heal: { zh: _L("{who}回復 {amt}"), p: [{ k: "who", t: "s", o: { self: _L("自己"), team: _L("全隊") }, d: "self" }, { k: "amt", t: "n", lo: 1, hi: 10, d: 2, u: _L("（玩家＝顆心、Boss＝%）") }] },
    speed: { zh: _L("{who}速度 ×{mul}（{dur} 秒）"), p: [{ k: "who", t: "s", o: { self: _L("自己"), foe: _L("對手") }, d: "self" }, { k: "mul", t: "n", lo: 0.5, hi: 2, d: 1.5, step: 0.1, u: _L("倍") }, { k: "dur", t: "n", lo: 0, hi: 60, d: 0, u: _L("秒（0＝一直）") }] },
    power: { zh: _L("{who}攻擊力 ×{mul}（{dur} 秒）"), p: [{ k: "who", t: "s", o: { self: _L("自己") }, d: "self" }, { k: "mul", t: "n", lo: 0.5, hi: 3, d: 1.5, step: 0.1, u: _L("倍") }, { k: "dur", t: "n", lo: 0, hi: 60, d: 5, u: _L("秒（0＝一直）") }] },
    hit: { zh: _L("對{who}造成 {amt} 傷害"), p: [{ k: "who", t: "s", o: { foe: _L("對手"), foes: _L("所有敵人") }, d: "foe" }, { k: "amt", t: "n", lo: 1, hi: 50, d: 10, u: _L("傷害") }] },
    flag: { zh: _L("{on}開關 {f}"), p: [{ k: "on", t: "s", o: { on: _L("打開"), off: _L("關掉") }, d: "on" }, { k: "f", t: "s", o: MOD_FLAGS, d: "A" }] },
    cset: { zh: _L("計數器 {v} {op} {n}"), p: [{ k: "v", t: "s", o: MOD_CNT, d: "A" }, { k: "op", t: "s", o: { add: _L("加上"), set: _L("設成") }, d: "add" }, { k: "n", t: "n", lo: -999, hi: 999, d: 1, u: "" }] },
    wait: { zh: _L("等待 {sec} 秒"), p: [{ k: "sec", t: "n", lo: 0.5, hi: 10, d: 1, step: 0.5, u: _L("秒") }] },
    say: { zh: _L("顯示「{msg}」"), p: [{ k: "msg", t: "t", d: _L("火焰的怒吼！") }] },
  },
};
// 數值可以是固定數字，或「變數×倍數＋基本值」：{ v: "lost"（已損失血量 %）| "time"（戰鬥秒數）| "kills"（擊殺數）, k, b }
const MOD_VARS = { lost: _L("已損失血量 %"), hp: _L("自己生命 %"), time: _L("戰鬥秒數"), kills: _L("擊殺數"), foes: _L("場上怪物數"), fired: _L("這條規則觸發次數"), dmg: _L("這一下的傷害"), cA: _L("計數器 A"), cB: _L("計數器 B"), cC: _L("計數器 C"), cD: _L("計數器 D"), cE: _L("計數器 E"), cF: _L("計數器 F") };   // 12-03 朋友回報後多 3 種＋計數器
const MOD_OPS = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => (b === 0 ? 0 : a / b) };   // 12-03 學 Scratch：數值可以是算式 { op, a, b }（最多 3 層）
const MOD_PN = { sec: _L("間隔"), pct: _L("百分比"), n: _L("數量"), speed: _L("子彈速度"), dmg: _L("每發傷害"), dur: _L("持續"), amt: _L("數值"), mul: _L("倍率") };   // 滑桿上的參數名稱
const MOD_SUMMON = { slime: "slime", bat: "icebat", skel: "archer", spark: "firewisp" };
const MOD_KIND = { fire: "#ff7a3a", ice: "#9adfff", plain: "#ffe14a" };
// 12-04 自訂武器：外觀從現有武器圖選、數值用滑桿；強度上限＝傷害×射速×發數 ≤ MOD_WDPS（超過就自動把傷害調低）
const MOD_WLOOK = { pistol: _L("手槍"), shotgun: _L("霰彈槍"), smg: _L("衝鋒槍"), rail: _L("電磁槍"), rocket: _L("火箭筒"), flamer: _L("噴火槍"), gatling: _L("加特林"), sniper: _L("狙擊槍"), bouncer: _L("彈跳槍"), frost: _L("冰杖"), orb: _L("星核"), thunder: _L("雷電槍"), laser: _L("雷射槍"), shuriken: _L("手裡劍"), trident: _L("三叉戟") };
const MOD_WFX = { none: _L("普通"), ice: _L("冰凍減速"), fire: _L("灼燒"), blast: _L("小爆炸"), homing: _L("追蹤") };
const MOD_WCOL = { "#ffd25a": _L("金"), "#ff5a5a": _L("紅"), "#ff9a3a": _L("橘"), "#7aff9a": _L("綠"), "#6ae0ff": _L("藍"), "#c89aff": _L("紫"), "#ffffff": _L("白") };
const MOD_WP = [["dmg", _L("每發傷害"), 0.5, 30, 0.5], ["rate", _L("每秒開幾槍"), 0.5, 12, 0.5], ["count", _L("一次幾發"), 1, 6, 1], ["spread", _L("散射角度（度）"), 0, 35, 1], ["speed", _L("子彈速度"), 200, 1400, 20], ["size", _L("子彈大小"), 3, 12, 1], ["range", _L("射程"), 200, 1400, 20], ["pierce", _L("穿透幾隻"), 0, 5, 1]];
const MOD_WDPS = 40;
function modWeaponClean(w, warn) {
  if (!w || typeof w !== "object") return null;
  const o = { look: MOD_WLOOK[w.look] ? w.look : "pistol", name: modText(w.name, 10) || _L("自訂武器"), color: MOD_WCOL[w.color] ? w.color : "#ffd25a", fx: MOD_WFX[w.fx] ? w.fx : "none" };
  for (const [k, , lo, hi] of /** @type {[string, string, number, number, number][]} */ (MOD_WP)) { const v = Number(w[k]); o[k] = Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : (k === "count" ? 1 : lo))); }
  o.count = Math.round(o.count); o.pierce = Math.round(o.pierce);
  const dps = o.dmg * o.rate * o.count; if (dps > MOD_WDPS) { o.dmg = Math.max(0.5, Math.floor(MOD_WDPS / (o.rate * o.count) * 10) / 10); warn?.push(_L`武器太強了，傷害自動調成 ${o.dmg}（傷害×射速×發數最多 ${MOD_WDPS}）`); }
  return o;
}
// ---------------------------------------------------------------- 範本（主人示意圖 01、03＋一個沒預先設計的）
const MOD_TEMPLATES = [
  { format: 1, name: _L("火球 Boss"), desc: _L("每 5 秒噴一圈火球，血少於 30% 會狂暴"), boss: { floor: 1, hp: 1 }, rules: [
    { who: "boss", on: { e: "every", sec: 5 }, if: [], do: [{ a: "bullets", n: 8, aim: "ring", kind: "fire", speed: 200, dmg: 1 }] },
    { who: "boss", on: { e: "hpBelow", pct: 30 }, if: [], do: [{ a: "speed", who: "self", mul: 1.5, dur: 0 }, { a: "summon", type: "spark", n: 3, dur: 20 }, { a: "say", msg: _L("我生氣了！") }] }] },
  { format: 1, name: _L("亡靈召喚師"), desc: _L("擊殺敵人有 20% 機率召喚友方骷髏"), boss: { floor: 1, hp: 1 }, rules: [
    { who: "player", on: { e: "kill" }, if: [{ c: "chance", pct: 20 }, { c: "count", what: "mine", n: 5 }], do: [{ a: "summon", type: "skel", n: 1, dur: 15 }] },
    { who: "player", on: { e: "start" }, if: [], do: [{ a: "summon", type: "skel", n: 2, dur: 15 }] }] },
  { format: 1, name: _L("越打越痛"), desc: _L("Boss 每 3 秒的彈幕數量跟著損失的血量變多"), boss: { floor: 2, hp: 1.2 }, rules: [
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [{ a: "bullets", n: { v: "lost", k: 0.2, b: 4 }, aim: "aim", kind: "ice", speed: 220, dmg: 1 }] },
    { who: "player", on: { e: "hurt" }, if: [{ c: "chance", pct: 50 }], do: [{ a: "power", who: "self", mul: 1.5, dur: 4 }, { a: "say", msg: _L("反擊！") }] }] },
  { format: 1, name: _L("看血量換招"), desc: _L("每 3 秒：血多就噴一圈火，血少就朝你噴冰；30% 機率嘲諷"), boss: { floor: 1, hp: 1.2 }, rules: [
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [
      { a: "if", if: [{ c: "hp", who: "self", pct: 50 }], do: [{ a: "bullets", n: 6, aim: "fan", kind: "ice", speed: 260, dmg: 1 }], else: [{ a: "bullets", n: 12, aim: "ring", kind: "fire", speed: 180, dmg: 1 }] },
      { a: "if", if: [{ c: "chance", pct: 30 }], do: [{ a: "say", msg: _L("就這點本事？") }], else: [] }] }] },
  { format: 1, name: _L("兩段變身 Boss"), desc: _L("血少於 50% 之後換招：每 2 秒瞄準你噴冰彈"), boss: { floor: 2, hp: 1.3 }, rules: [
    { who: "boss", on: { e: "every", sec: 4 }, if: [{ c: "flag", f: "A", is: "off" }], do: [{ a: "bullets", n: 10, aim: "ring", kind: "fire", speed: 180, dmg: 1 }] },
    { who: "boss", on: { e: "hpBelow", pct: 50 }, if: [], do: [{ a: "say", msg: _L("第二形態！") }, { a: "wait", sec: 1 }, { a: "speed", who: "self", mul: 1.3, dur: 0 }, { a: "flag", on: "on", f: "A" }] },
    { who: "boss", on: { e: "every", sec: 2 }, if: [{ c: "flag", f: "A", is: "on" }], do: [{ a: "bullets", n: 5, aim: "fan", kind: "ice", speed: 260, dmg: 1 }] }] },
  { format: 1, name: _L("連發冰槍"), desc: _L("自訂武器：每開 6 槍多噴一圈冰彈；子彈打中有 10% 機率回 1 顆心"), boss: { floor: 1, hp: 1.2 },   /* 12-04 自訂武器範本 */
    weapon: { look: "frost", name: _L("連發冰槍"), color: "#6ae0ff", fx: "ice", dmg: 3, rate: 5, count: 1, spread: 4, speed: 620, size: 6, range: 800, pierce: 0 }, rules: [
    { who: "player", on: { e: "fire", n: 6 }, if: [], do: [{ a: "bullets", n: 8, aim: "ring", kind: "ice", speed: 300, dmg: 1 }] },
    { who: "player", on: { e: "bhit" }, if: [{ c: "chance", pct: 10 }], do: [{ a: "heal", who: "self", amt: 1 }] }] },
  /* 12-04 官方範例第 2 批：全部用現有積木重新組合（PLAN「重組合性、不追數量」），learn＝這個範例示範什麼（套用時拿掉，不存進模組） */
  { format: 1, name: _L("倒數炸彈"), desc: _L("Boss 每秒倒數，數到 10 就炸出一圈 24 發火球"), boss: { floor: 2, hp: 1.2 }, learn: _L("計數器＋分支：數到某個數字才做事"), rules: [
    { who: "boss", on: { e: "every", sec: 1 }, if: [], do: [{ a: "cset", v: "A", op: "add", n: 1 },
      { a: "if", if: [{ c: "cvar", v: "A", cmp: "eq", n: 8 }], do: [{ a: "say", msg: _L("要爆了！") }], else: [] },
      { a: "if", if: [{ c: "cvar", v: "A", cmp: "gt", n: 9 }], do: [{ a: "bullets", n: 24, aim: "ring", kind: "fire", speed: 160, dmg: 1 }, { a: "cset", v: "A", op: "set", n: 0 }], else: [] }] },
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [{ a: "bullets", n: 3, aim: "aim", kind: "plain", speed: 240, dmg: 1 }] }] },
  { format: 1, name: _L("冰火交替"), desc: _L("Boss 每 3 秒輪流出招：一次火球圈、一次朝你噴冰"), boss: { floor: 1, hp: 1 }, learn: _L("開關當成「輪流」：這次打開、下次關掉"), rules: [
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [
      { a: "if", if: [{ c: "flag", f: "A", is: "on" }], do: [{ a: "bullets", n: 12, aim: "ring", kind: "fire", speed: 180, dmg: 1 }, { a: "flag", on: "off", f: "A" }],
        else: [{ a: "bullets", n: 5, aim: "fan", kind: "ice", speed: 260, dmg: 1 }, { a: "flag", on: "on", f: "A" }] }] }] },
  { format: 1, name: _L("連續掃射"), desc: _L("每 6 秒朝你連射 4 輪；血少於 50% 動作變快"), boss: { floor: 2, hp: 1 }, learn: _L("重複＋等待：一個事件做出連續動作"), rules: [
    { who: "boss", on: { e: "every", sec: 6 }, if: [], do: [{ a: "repeat", n: 4, do: [{ a: "bullets", n: 5, aim: "fan", kind: "plain", speed: 300, dmg: 1 }, { a: "wait", sec: 0.5 }] }] },
    { who: "boss", on: { e: "hpBelow", pct: 50 }, if: [], do: [{ a: "speed", who: "self", mul: 1.3, dur: 0 }, { a: "say", msg: _L("認真了！") }] }] },
  { format: 1, name: _L("援軍號角"), desc: _L("Boss 血到 70%、40% 各叫一次援軍；小兵太少會再補"), boss: { floor: 1, hp: 1.5 }, learn: _L("好幾個血量門檻＋「場上數量」條件"), rules: [
    { who: "boss", on: { e: "hpBelow", pct: 70 }, if: [], do: [{ a: "summon", type: "skel", n: 2, dur: 20 }, { a: "say", msg: _L("援軍！") }] },
    { who: "boss", on: { e: "hpBelow", pct: 40 }, if: [], do: [{ a: "summon", type: "bat", n: 3, dur: 15 }, { a: "say", msg: _L("全部上！") }] },
    { who: "boss", on: { e: "every", sec: 8 }, if: [{ c: "count", what: "mine", n: 2 }], do: [{ a: "summon", type: "slime", n: 1, dur: 12 }] }] },
  { format: 1, name: _L("獵人本能"), desc: _L("每殺 5 隻，攻擊力 ×1.5 五秒；子彈打中有 4% 機率回 1 顆心"), boss: { floor: 1, hp: 1 }, learn: _L("玩家規則＋計數器：自己做一個職業"), rules: [
    { who: "player", on: { e: "kill" }, if: [], do: [{ a: "cset", v: "A", op: "add", n: 1 },
      { a: "if", if: [{ c: "cvar", v: "A", cmp: "gt", n: 4 }], do: [{ a: "power", who: "self", mul: 1.5, dur: 5 }, { a: "say", msg: _L("獵殺！") }, { a: "cset", v: "A", op: "set", n: 0 }], else: [] }] },
    { who: "player", on: { e: "bhit" }, if: [{ c: "chance", pct: 4 }], do: [{ a: "heal", who: "self", amt: 1 }] },
    { who: "boss", on: { e: "every", sec: 4 }, if: [{ c: "count", what: "mine", n: 6 }], do: [{ a: "summon", type: "slime", n: 2, dur: 10 }] }] },
  { format: 1, name: _L("越拖越強"), desc: _L("戰鬥越久 Boss 子彈越多；你血少於 40% 會爆發（可以重複）"), boss: { floor: 1, hp: 1.2 }, learn: _L("數字跟著時間變＋「補回來再掉下去會再觸發」"), rules: [
    { who: "boss", on: { e: "every", sec: 4 }, if: [], do: [{ a: "bullets", n: { v: "time", k: 0.1, b: 4 }, aim: "ring", kind: "plain", speed: 200, dmg: 1 }] },
    { who: "player", on: { e: "hpBelow", pct: 40, again: "again" }, if: [], do: [{ a: "power", who: "self", mul: 2, dur: 6 }, { a: "speed", who: "self", mul: 1.3, dur: 6 }, { a: "say", msg: _L("背水一戰！") }] }] },
  { format: 1, name: _L("吸血伯爵"), desc: _L("Boss 每打中你一次就吸血回復，打得越痛回越多；別讓它碰到你"), boss: { floor: 2, hp: 1.2 }, learn: _L("「打中玩家時」＋數字跟著「這一下的傷害」變＝吸血"), rules: [   /* 12-05 封閉測試朋友的吸血鬼Boss 想要「攻擊能回血」 */
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [{ a: "bullets", n: 5, aim: "fan", kind: "plain", speed: 230, dmg: 1 }] },
    { who: "boss", on: { e: "hitP" }, if: [], do: [{ a: "heal", who: "self", amt: { v: "dmg", k: 2, b: 1 } }] },
    { who: "boss", on: { e: "hitP" }, if: [{ c: "chance", pct: 30 }], do: [{ a: "say", msg: _L("血的味道……") }] }] },
];
const MOD_TPL_INLINE = 6;   /* 12-04 編輯器上直接顯示前 6 個（教學影片第 1 段拍的就是這排），其他放「📚 全部範例」 */
// ---------------------------------------------------------------- 檢查器：不合規的直接修正或丟掉（回傳乾淨的模組＋問題清單）
const MOD_BAD = ["\u5e79\u4f60", "\u5e79\u59b3", "\u5e79\u4ed6", "\u5e79\u62ce", "\u5e79\u6797", "\u64cd\u4f60", "\u64cd\u59b3", "\u64cd\u4ed6", "\u808f", "\u5c44", "\u5c4c", "\u96de\u5df4", "\u9e21\u5df4", "\u96de\u63b0", "\u6a5f\u63b0", "\u9760\u5317", "\u9760\u676f", "\u4ed6\u5abd", "\u4f60\u5abd", "\u5abd\u7684", "\u5a4a", "\u8ce4\u4eba", "\u667a\u969c", "\u8166\u6b98", "\u767d\u7661", "\u767d\u75f4", "\u4f4e\u80fd", "\u53bb\u6b7b", "\u5f37\u59e6", "\u6027\u4ea4", "\u9670\u8396", "\u9670\u9053", "\u8272\u60c5", "\u652f\u90a3", "\u9ed1\u9b3c", "fuck", "shit", "bitch", "cunt", "nigg", "fag", "rape", "porn", "dick", "pussy", "whore", "slut", "retard", "kys"];   // 12-04 加強（和伺服器 mod_api.py 同一份）；用 \u 寫，翻譯工具才不會把它換成英文
const MOD_CONTACT = /(https?:|www\.|\.(com|net|org|tw|cn|io|gg|me|xyz)\b|discord\.gg|line\s*id|\u52a0line|\u52a0\u8cf4|t\.me|@\w{3,}|\d[\d\s-]{6,}\d)/i;   // 12-04 網址、聯絡方式、電話
function modText(s, n) { s = String(s ?? "").replace(/<[^>]*>/g, "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n); return MOD_BAD.some((w) => s.toLowerCase().includes(w)) || MOD_CONTACT.test(s) ? "" : s; }
// 算式樹檢查：{ op, a, b }（最多 3 層）、葉子＝數字或 { v: 變數 }（可帶 k、b）
function modExpr(v, depth) {
  if (typeof v === "number" || typeof v === "string") { const x = Number(v); return Number.isFinite(x) ? Math.max(-9999, Math.min(9999, x)) : 0; }
  if (!v || typeof v !== "object") return 0;
  if (v.op) return depth >= 3 || !MOD_OPS[v.op] ? 0 : { op: v.op, a: modExpr(v.a, depth + 1), b: modExpr(v.b, depth + 1) };
  return { v: MOD_VARS[v.v] ? v.v : "lost", k: Math.max(-5, Math.min(5, Number(v.k ?? 1) || 0)), b: Math.max(-9999, Math.min(9999, Number(v.b) || 0)) };
}
function modNum(v, p, warn) {
  if (v && typeof v === "object" && v.op) return modExpr(v, 0);
  if (v && typeof v === "object") { const k = MOD_VARS[v.v] ? v.v : "lost"; return { v: k, k: Math.max(-5, Math.min(5, Number(v.k) || 0)), b: Math.max(p.lo, Math.min(p.hi, Number(v.b) || p.lo)) }; }
  let x = Number(v); if (!Number.isFinite(x)) { warn.push(_L`${p.k} 不是數字，改成 ${p.d}`); x = p.d; }
  if (x < p.lo || x > p.hi) { warn.push(_L`${p.k} 超出範圍，夾到 ${p.lo}～${p.hi}`); x = Math.max(p.lo, Math.min(p.hi, x)); }
  return Math.round(x * 100) / 100;
}
function modBlock(table, id, src, warn) {
  const def = table[id]; if (!def) return null; const o = {};
  for (const p of def.p) { const v = src?.[p.k]; o[p.k] = p.t === "n" ? modNum(v ?? p.d, p, warn) : p.t === "t" ? (modText(v ?? p.d, MOD_LIM.text) || "…") : (p.o[v] ? v : p.d); }
  return o;
}
function modValidate(m) {
  const warn = [], out = { format: MOD_FORMAT, name: modText(m?.name, MOD_LIM.name) || _L("未命名模組"), desc: modText(m?.desc, MOD_LIM.desc), boss: { floor: [1, 2, 3].includes(Number(m?.boss?.floor)) ? Number(m.boss.floor) : 1, hp: Math.max(0.5, Math.min(3, Number(m?.boss?.hp) || 1)) }, rules: [] };
  if (m?.format && m.format > MOD_FORMAT) warn.push(_L("這個模組是用比較新的版本做的，有些積木可能不支援"));
  for (const r of (Array.isArray(m?.rules) ? m.rules : []).slice(0, MOD_LIM.rules)) {
    const who = r?.who === "player" ? "player" : "boss", e = r?.on?.e; if (!MB.ev[e]) { warn.push(_L`不認得的事件 ${e}，整條規則略過`); continue; }
    if (MB.ev[e].only && MB.ev[e].only !== who) { warn.push(MB.ev[e].only === "boss" ? _L`「${MB.ev[e].zh}」只能用在 Boss 身上` : _L`「${MB.ev[e].zh}」只能用在玩家身上`); continue; }
    const on = { e, ...modBlock(MB.ev, e, r.on, warn) };
    const one = (c) => MB.cond[c?.c] ? { c: c.c, ...modBlock(MB.cond, c.c, c, warn), ...(c.neg ? { neg: true } : {}) } : null;   // 12-03 neg＝「不是」
    const conds = (list) => (Array.isArray(list) ? list : []).slice(0, MOD_LIM.conds).map((c) => c?.c === "any" ? (() => { const of = (Array.isArray(c.of) ? c.of : []).slice(0, MOD_LIM.conds).map(one).filter(Boolean); return of.length ? { c: "any", of, ...(c.neg ? { neg: true } : {}) } : null; })() : one(c)).filter(Boolean);   /* any＝「或」 */
    const plain = (list) => (Array.isArray(list) ? list : []).slice(0, MOD_LIM.acts).map((a) => { if (a?.a === "if" || a?.a === "repeat") { warn.push(_L("分支或重複裡面不能再放分支／重複（只能一層），裡面那層已經略過")); return null; } if (a?.a && !MB.act[a.a]) warn.push(_L`不認得的行為 ${modText(a.a, 12)}，已略過`); return MB.act[a?.a] ? { a: a.a, ...modBlock(MB.act, a.a, a, warn) } : null; }).filter(Boolean);   /* 12-04 玩家情境模擬發現：「否則裡面再放如果」以前會被默默丟掉，現在會提醒 */
    const cond = conds(r.if); let nIf = 0;
    const acts = (Array.isArray(r.do) ? r.do : []).slice(0, MOD_LIM.acts).map((a) => {   // 12-03 分支（只一層：分支裡的 if 會被丟掉）
      if (a?.a === "if") { if (++nIf > MOD_LIM.branches) { warn.push(_L`每條規則最多 ${MOD_LIM.branches} 個分支`); return null; } const b = { a: "if", if: conds(a.if), do: plain(a.do), else: plain(a.else) }; return b.do.length || b.else.length ? b : null; }
      if (a?.a === "repeat") { if (++nIf > MOD_LIM.branches) { warn.push(_L`每條規則最多 ${MOD_LIM.branches} 個分支／重複`); return null; } const n = typeof a.n === "object" ? modExpr(a.n, 0) : Math.max(1, Math.min(10, Math.round(Number(a.n) || 1))); const d = plain(a.do); return d.length ? { a: "repeat", n, do: d } : null; }   /* 重複 1～10 次（只一層） */
      return MB.act[a?.a] ? { a: a.a, ...modBlock(MB.act, a.a, a, warn) } : null;
    }).filter(Boolean);
    if (!acts.length) { warn.push(_L("有一條規則沒有行為，略過")); continue; }
    out.rules.push({ who, on, if: cond, do: acts });
  }
  if ((m?.rules?.length ?? 0) > MOD_LIM.rules) warn.push(_L`規則最多 ${MOD_LIM.rules} 條，多的略過`);
  { const w = modWeaponClean(m?.weapon, warn); if (w) out.weapon = w; }   /* 12-04 自訂武器 */
  return { mod: out, warn };
}
// ---------------------------------------------------------------- 直譯器
function modVal(v, R, owner, depth = 0) {
  if (!v || typeof v !== "object") return v;
  if (v.op) { if (depth > 3 || !MOD_OPS[v.op]) return 0; const r = MOD_OPS[v.op](Number(modVal(v.a, R, owner, depth + 1)) || 0, Number(modVal(v.b, R, owner, depth + 1)) || 0); return Number.isFinite(r) ? Math.max(-99999, Math.min(99999, r)) : 0; }
  if (typeof v.v === "string" && /^c[A-F]$/.test(v.v)) return (v.b ?? 0) + (v.k ?? 1) * (R.cnt[v.v[1]] ?? 0);
  const hpPct = owner ? Math.round(100 * Math.max(0, owner.hp) / owner.maxHp) : 100;
  const x = v.v === "time" ? R.t : v.v === "kills" ? G.R.kills : v.v === "hp" ? hpPct : v.v === "foes" ? G.enemies.filter((e) => !e.dead && !e.boss).length : v.v === "fired" ? (R.fired[R.mod.rules.indexOf(R.cur)] ?? 0) : v.v === "dmg" ? (R.ctxDmg ?? 0) : 100 - hpPct;   /* dmg＝觸發這次的那一下傷害（等待之後變 0） */
  return v.b + v.k * x;
}
function modOwner(R, who) { return who === "boss" ? G.enemies.find((e) => e.boss && !e.dead) : G.ME; }
function modFoe(who, owner) {
  if (who === "boss") { let best = null, bd = 1e9; for (const p of alivePL()) { const d = Math.hypot(p.x - owner.x, p.y - owner.y); if (d < bd) { bd = d; best = p; } } return best; }
  const cf = G.R?.modRun?.ctxFoe; if (cf && !cf.dead) return cf;
  let best = null, bd = 1e9; for (const e of G.enemies) if (!e.dead && !e.modAlly && e.spawn <= 0) { const d = Math.hypot(e.x - owner.x, e.y - owner.y); if (d < bd) { bd = d; best = e; } } return best;
}
function modCond(c, rule, owner, R) {   // 12-03 學 Scratch：{ c: "any", of: [...] }＝「或」，neg: true＝「不是」
  const r = c.c === "any" ? (c.of ?? []).some((x) => modCond0(x, rule, owner, R) !== !!x.neg) : modCond0(c, rule, owner, R);
  return c.neg ? !r : r;
}
function modCond0(c, rule, owner, R) {
  if (c.c === "cvar") { const x = R.cnt[c.v] ?? 0; return c.cmp === "lt" ? x < c.n : c.cmp === "eq" ? x === c.n : x > c.n; }
  if (c.c === "chance") return Math.random() * 100 < c.pct;
  if (c.c === "hp") { const t = c.who === "foe" ? modFoe(rule.who, owner) : owner; return !!t && t.hp / t.maxHp * 100 < c.pct; }
  if (c.c === "flag") return !!R.flags[c.f] === (c.is === "on");
  if (c.c === "count") { const n = c.what === "mine" ? (rule.who === "boss" ? G.enemies.filter((e) => !e.dead && e.modSum).length : R.allies.length) : G.enemies.filter((e) => !e.dead && !e.boss).length; return n < c.n; }
  return false;
}
function modFire(e, ctx = {}) {
  const R = G.R?.modRun; if (!R || G.state !== "play") return;
  for (const rule of R.mod.rules) {
    if (rule.on.e !== e || (ctx.who && rule.who !== ctx.who)) continue;
    const owner = modOwner(R, rule.who); if (!owner) continue;
    if (e === "hurt") { const k = R.mod.rules.indexOf(rule); if ((R.hurtCd[k] ?? 0) > R.t) continue; R.hurtCd[k] = R.t + 0.5; }   // 受傷事件每條規則最快 0.5 秒一次
    if (e === "fire") { const k = R.mod.rules.indexOf(rule); R.shots[k] = (R.shots[k] ?? 0) + 1; if (R.shots[k] % Math.max(1, rule.on.n || 1)) continue; }   /* 12-04 每開 N 槍 */
    if (e === "bhit") { const k = R.mod.rules.indexOf(rule); if ((R.hurtCd["b" + k] ?? 0) > R.t) continue; R.hurtCd["b" + k] = R.t + 0.1; R.ctxFoe = ctx.e; }   /* 子彈打中：每條最快 0.1 秒一次，「對手」＝被打中的那隻 */
    if (e === "hitP") { const k = R.mod.rules.indexOf(rule); if ((R.hurtCd["p" + k] ?? 0) > R.t) continue; R.hurtCd["p" + k] = R.t + 0.3; }   /* 12-05 打中玩家：每條最快 0.3 秒一次 */
    R.ctxDmg = Math.max(0, Number(ctx.dmg) || 0);
    if (!rule.if.every((c) => modCond(c, rule, owner, R))) continue;
    modRunActs(rule, owner, R, 0);
    R.ctxFoe = null;
  }
  R.ctxDmg = 0;
}
// 依序做行為；碰到「等待」就把後面的排進 R.pending，時間到了在 modTick 接著做（最多同時 40 個等待）
// 12-03 分支：do 裡可以有 { a: "if", if: [條件], do: [行為], else: [行為] }（只一層）。用「框架堆疊」記走到哪裡，等待／分支都能接著走。
// 12-04 學 Scratch 的執行緒做法：
//  ① 同一條規則同時只跑一份：上一次還在「等待」或被延後，這次觸發就略過（不會越疊越多，也不會吃光別條規則的等待名額）
//  ② 執行額度每條規則各自一份（每秒 execRule 個行為），全部加起來每秒 execPerSec 個；額度用完不是丟掉，而是排到下一秒從斷掉的地方接著做
// 回傳 true＝這次有開始跑（給 hpBelow 判斷要不要算「用掉這一次」）
function modRunActs(rule, owner, R, from, frames) {
  const k = R.mod.rules.indexOf(rule);
  if (!frames) {
    if (R.busy[k]) { R.skip++; modLog(R, k, _L("略過：上一次還沒做完"), true); return false; }
    if (!from) R.fired[k] = (R.fired[k] ?? 0) + 1;
    frames = [{ list: rule.do, i: from }]; modLog(R, k, _L("觸發")); modHint(R, k);
  }
  R.cur = rule;
  const park = (at, why) => { R.busy[k] = true; R.pending.push({ at, rule, frames: frames.map((x) => ({ list: x.list, i: x.i, rep: x.rep })), why }); };
  let guard = 0;
  while (frames.length && guard++ < 200) {
    const f = frames[frames.length - 1];
    if (f.i >= f.list.length) { if (f.rep > 0) { f.rep--; f.i = 0; continue; } frames.pop(); continue; }   /* 重複 N 次：這串跑完再從頭 */
    const a = f.list[f.i++];
    if (a.a === "wait") { if (R.pending.length >= 40) { R.capHit++; break; } park(R.t + Math.max(0.5, Math.min(10, a.sec)), "wait"); return true; }
    if (a.a === "if") { const L = (a.if ?? []).every((c) => modCond(c, rule, owner, R)) ? a.do : a.else; if (L?.length) frames.push({ list: L, i: 0 }); continue; }
    if (a.a === "repeat") { const n = Math.max(1, Math.min(10, Math.round(Number(modVal(a.n, R, owner)) || 1))); if (a.do?.length) frames.push({ list: a.do, i: 0, rep: n - 1 }); continue; }
    if (R.exec >= MOD_LIM.execPerSec || (R.ex[k] ?? 0) >= MOD_LIM.execRule) {   /* 額度用完：退回這一格，下一秒接著做 */
      f.i--; R.capHit++; R.defer++; modLog(R, k, _L("額度用完，延到下一秒"), true);
      if (R.pending.length >= 40) break; park(R.t + Math.max(0.05, 1 - R.secT), "defer"); return true;
    }
    R.exec++; R.ex[k] = (R.ex[k] ?? 0) + 1; try { modAct(a, rule, owner, R); } catch (err) { R.err = String(err).slice(0, 80); }
  }
  R.busy[k] = false;
  return true;
}
// 測試房間除錯紀錄（學 Scratch 執行中積木會發光）：最近 6 件事
// 12-04 規則白話化：給沒做過模組的玩家看（分享連結面板、遊戲中觸發提示）
function modActTxt(a) {
  if (!a) return "";
  if (a.a === "if") {   /* 12-04 沒有「否則」的分支要講出條件，不然「每 1 秒 → 噴 24 發」會誤導（其實數到 10 才噴） */
    const d = modActTxt((a.do || [])[0]), e = modActTxt((a.else || [])[0]); if (d && e) return _L`看情況：${d}，不然 ${e}`;
    const cs = (a.if || []).filter((c) => !(c.c === "flag" || c.c === "cvar")).map(modCondTxt);
    const one = d || e; if (!one || !(a.if || []).length) return one;
    return cs.length ? _L`如果${d ? "" : _L("不是")} ${cs.join(_L(" 而且 "))} 就 ${one}` : _L`條件到了才 ${one}`;
  }
  if (a.a === "repeat") { const d = modActTxt((a.do || []).find((x) => !["flag", "cset", "wait"].includes(x.a))); return d ? _L`重複 ${typeof a.n === "number" ? a.n : _L("幾")} 次：${d}` : ""; }
  if (["flag", "cset", "wait"].includes(a.a)) return "";
  return MB.act[a.a] ? modFmt(MB.act[a.a], a) : "";
}
function modRuleTxt(r) {
  const ev = MB.ev[r.on?.e] ? modFmt(MB.ev[r.on.e], r.on) : "?";
  const conds = (r.if || []).filter((c) => !(c.c === "flag" || c.c === "cvar")).map(modCondTxt);
  const stage = (r.if || []).some((c) => c.c === "flag" && c.is === "on");
  const acts = (r.do || []).map(modActTxt).filter(Boolean);
  const what = acts.length ? acts.slice(0, 2).join(_L("、")) + (acts.length > 2 ? "…" : "") : _L("（切換到下一段）");
  return _L`${r.who === "boss" ? "👑 Boss" : _L("🧙 你")}｜${stage ? _L("（下一段）") : ""}${ev}${conds.length ? _L("，如果 ") + conds.join(_L(" 而且 ")) : ""} → ${what}`;
}
function modWeaponTxt(w) { return w ? _L`🔫 你會拿到「${modText(w.name, 10)}」：${w.dmg} 傷害 × ${w.rate}／秒 × ${w.count} 發${w.fx && w.fx !== "none" ? "・" + MOD_WFX[w.fx] : ""}` : ""; }
function modHint(R, k) {   /* 從分享連結試玩的人：規則一觸發，上方小字說明（同一條 4 秒內只說一次）；從編輯器進來的人看左下角除錯框就好 */
  if (R.dbg || G.state !== "play") return; try { modHintShow(R, k); } catch { }   /* 測試環境（node）沒有畫面 */
}
function modHintShow(R, k) {
  R.hintT = R.hintT || {}; if ((R.hintT[k] ?? -9) > R.t - 4) return; R.hintT[k] = R.t;
  let el = $("modHint"); if (!el) { el = document.createElement("div"); el.id = "modHint"; el.style.cssText = "position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:40;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:3px;font:11px/15px Cubic11,'Noto Sans TC',sans-serif"; document.body.appendChild(el); }
  const d = document.createElement("div"); d.textContent = modRuleTxt(R.mod.rules[k]); d.style.cssText = "background:rgba(13,16,12,0.8);color:#ffe9a8;padding:1px 6px;border:1px solid #6a5a2a;max-width:56vw;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .4s";
  el.appendChild(d); while (el.children.length > 2) el.firstChild.remove();
  setTimeout(() => { d.style.opacity = "0"; }, 2300); setTimeout(() => d.remove(), 2800);
}
function modLog(R, k, what, bad = false) { R.log.unshift({ t: R.t, k, what, bad }); if (R.log.length > 6) R.log.length = 6; }
function modAct(a, rule, owner, R) {
  const isBoss = rule.who === "boss";
  if (a.a === "bullets") {
    const n = Math.max(1, Math.min(24, Math.round(modVal(a.n, R, owner)))), foe = modFoe(rule.who, owner), base = foe ? Math.atan2(foe.y - owner.y, foe.x - owner.x) : 0, col = MOD_KIND[a.kind];
    const spd = Math.max(80, Math.min(420, modVal(a.speed, R, owner))), dmg = Math.max(1, Math.min(3, Math.round(modVal(a.dmg, R, owner))));
    for (let i = 0; i < n; i++) {
      if (G.bullets.length >= MOD_LIM.bullets) { R.capHit++; break; }
      const ang = a.aim === "ring" ? (i / n) * TAU : a.aim === "fan" ? base + (i - (n - 1) / 2) * 0.18 : base + (i - (n - 1) / 2) * 0.05;
      if (isBoss) enemyShot(owner, ang, spd, dmg, 7, col, a.kind === "ice" ? { slow: 1.2 } : {});
      else G.bullets.push({ x: owner.x + Math.cos(ang) * 16, y: owner.y + Math.sin(ang) * 16, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 6, dmg: 6 * dmg * (owner.dmgMul ?? 1) * (R.pow ?? 1), crit: false, own: "p", life: 1.6, pierce: 0, bounce: 0, chain: 0, ignite: a.kind === "fire", chill: a.kind === "ice" ? 1 : 0, homing: 0, blast: 0, color: col, hit: new Set(), pp: owner, modB: true });
    }
  } else if (a.a === "summon") {
    const n = Math.max(1, Math.min(5, Math.round(modVal(a.n, R, owner)))), dur = Math.max(3, Math.min(60, modVal(a.dur, R, owner)));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * TAU, x = Math.max(60, Math.min(VW - 60, owner.x + Math.cos(ang) * 50)), y = Math.max(60, Math.min(VH - 60, owner.y + Math.sin(ang) * 50));
      if (isBoss) {
        if (G.enemies.filter((e) => !e.dead && e.modSum).length >= MOD_LIM.enemies) { R.capHit++; break; }
        const t = MOD_SUMMON[a.type] && DATA.enemies[MOD_SUMMON[a.type]] ? MOD_SUMMON[a.type] : "slime";
        const e = addEnemy(t, x, y, Math.random, { noElite: true, noTp: true }); const q = e ?? G.enemies[G.enemies.length - 1]; if (q) { q.modSum = true; q.modT = dur; }
      } else {
        if (R.allies.length >= MOD_LIM.allies) { R.capHit++; break; }
        R.allies.push({ x, y, t: dur, cd: 0.4, type: a.type, hp: 3 }); burst(x, y, "#9af0a8", 10);
      }
    }
  } else if (a.a === "heal") {
    const amt = Math.max(1, Math.min(10, modVal(a.amt, R, owner)));
    if (isBoss) { owner.hp = Math.min(owner.maxHp, owner.hp + owner.maxHp * amt / 100); G.texts.push({ x: owner.x, y: owner.y - 40, t: `+${Math.round(amt)}%`, c: "#7aff9a", life: 1 }); }
    else for (const p of a.who === "team" ? alivePL() : [owner]) { p.hp = Math.min(p.maxHp, p.hp + Math.round(amt)); G.texts.push({ x: p.x, y: p.y - 36, t: `+${Math.round(amt)} ❤`, c: "#7aff9a", life: 1 }); }
  } else if (a.a === "speed") {
    const t = a.who === "foe" ? modFoe(rule.who, owner) : owner; if (!t) return; const mul = Math.max(0.5, Math.min(2, modVal(a.mul, R, owner))), dur = Math.max(0, Math.min(60, modVal(a.dur, R, owner)));
    if (t.modBaseSpd == null) t.modBaseSpd = t.speed; t.speed = t.modBaseSpd * mul; t.modSpdT = dur > 0 ? dur : Infinity;
    G.texts.push({ x: t.x, y: t.y - 44, t: mul >= 1 ? _L("⚡ 加速") : _L("🐌 減速"), c: "#ffd25a", life: 1 });
  } else if (a.a === "power") {
    const mul = Math.max(0.5, Math.min(3, modVal(a.mul, R, owner))), dur = Math.max(0, Math.min(60, modVal(a.dur, R, owner)));
    if (isBoss) { owner.modPow = mul; owner.modPowT = dur > 0 ? dur : Infinity; } else { R.pow = mul; R.powT = dur > 0 ? dur : Infinity; if (owner.modDmgBase == null) owner.modDmgBase = owner.dmgMul; owner.dmgMul = owner.modDmgBase * mul; }
    G.texts.push({ x: owner.x, y: owner.y - 50, t: _L`💪 攻擊 ×${mul}`, c: "#ff9a6a", life: 1 });
  } else if (a.a === "hit") {
    const amt = Math.max(1, Math.min(50, modVal(a.amt, R, owner)));
    const list = isBoss ? alivePL() : a.who === "foes" ? G.enemies.filter((e) => !e.dead && !e.boss) : [modFoe(rule.who, owner)].filter(Boolean);
    for (const t of list) { if (isBoss) withP(t, () => { G.P.hp -= Math.max(1, Math.round(amt / 10)); burst(t.x, t.y, "#ff4a4a", 10); if (G.P.hp <= 0) G.P.hp = 1; }); else damageEnemy(t, amt, false, "mod"); }
  } else if (a.a === "flag") { R.flags[a.f] = a.on === "on";
  } else if (a.a === "cset") { const n = Number(modVal(a.n, R, owner)) || 0; R.cnt[a.v] = Math.max(-9999, Math.min(9999, a.op === "set" ? n : (R.cnt[a.v] ?? 0) + n));
  } else if (a.a === "say") {
    G.texts.push({ x: owner.x, y: owner.y - 60, t: a.msg, c: "#fff2b0", life: 2 });
  }
}
// 每格畫面呼叫（13_update）：計時事件、生命門檻、召喚物壽命、友方單位、每秒執行次數歸零
function modTick(dt) {
  const R = G.R?.modRun; if (!R || G.state !== "play") return;
  R.t += dt; R.secT += dt; if (R.secT >= 1) { R.secT = 0; R.exec = 0; R.ex = {}; }
  if (R.pending.length) { const due = R.pending.filter((q) => q.at <= R.t); R.pending = R.pending.filter((q) => q.at > R.t); for (const q of due) { const o = modOwner(R, q.rule.who); if (o) modRunActs(q.rule, o, R, 0, q.frames); else R.busy[R.mod.rules.indexOf(q.rule)] = false; } }
  for (let k = 0; k < R.mod.rules.length; k++) {
    const rule = R.mod.rules[k], owner = modOwner(R, rule.who); if (!owner) continue;
    if (rule.on.e === "every") { R.timer[k] = (R.timer[k] ?? 0) + dt; if (R.timer[k] >= rule.on.sec) { R.timer[k] = 0; modFireOne(rule, owner, R); } }
    else if (rule.on.e === "hpBelow") {   /* 條件（例如上一段的開關）成立、真的開始跑才算「用掉這一次」 */
      if (owner.hp / owner.maxHp * 100 >= rule.on.pct) { if (rule.on.again === "again") R.done[k] = false; }   /* 12-04 可重複：血補回門檻以上就重新上膛 */
      else if (!R.done[k] && rule.if.every((c) => modCond(c, rule, owner, R)) && modRunActs(rule, owner, R, 0)) R.done[k] = true;
    }
  }
  for (const e of G.enemies) {
    if (e.modSum && !e.dead) { e.modT -= dt; if (e.modT <= 0) { e.dead = true; burst(e.x, e.y, "#888", 8); } }
    if (e.modSpdT != null) { e.modSpdT -= dt; if (e.modSpdT <= 0) { e.speed = e.modBaseSpd; e.modSpdT = null; } }
    if (e.modPowT != null) { e.modPowT -= dt; if (e.modPowT <= 0) { e.modPow = 1; e.modPowT = null; } }
  }
  const P = G.ME;
  if (P && P.modSpdT != null) { P.modSpdT -= dt; if (P.modSpdT <= 0) { P.speed = P.modBaseSpd; P.modSpdT = null; } }
  if (R.powT != null) { R.powT -= dt; if (R.powT <= 0) { R.pow = 1; R.powT = null; if (P && P.modDmgBase != null) P.dmgMul = P.modDmgBase; } }
  // 友方單位：走向最近的敵人，碰到就每 0.6 秒打一下
  for (const u of R.allies) {
    u.t -= dt; u.cd -= dt; let tgt = null, bd = 1e9;
    for (const e of G.enemies) if (!e.dead && e.spawn <= 0) { const d = Math.hypot(e.x - u.x, e.y - u.y); if (d < bd) { bd = d; tgt = e; } }
    if (tgt) { if (bd > tgt.r + 10) { u.x += (tgt.x - u.x) / bd * 140 * dt; u.y += (tgt.y - u.y) / bd * 140 * dt; } else if (u.cd <= 0) { u.cd = 0.6; damageEnemy(tgt, 6 * (P?.dmgMul ?? 1), false, "mod"); burst(tgt.x, tgt.y, "#c8ffc8", 4); } }
    else if (P) { const d = Math.hypot(P.x - u.x, P.y - u.y); if (d > 40) { u.x += (P.x - u.x) / d * 120 * dt; u.y += (P.y - u.y) / d * 120 * dt; } }
  }
  R.allies = R.allies.filter((u) => u.t > 0);
  // Boss 打倒 → 結算
  if (R.bossSeen && !G.enemies.some((e) => e.boss && !e.dead) && !R.endT) R.endT = R.t + 1.5;
  if (G.enemies.some((e) => e.boss && !e.dead)) R.bossSeen = true;
  if (R.endT && R.t >= R.endT) modEnd(true);
}
function modFireOne(rule, owner, R) {
  if (!rule.if.every((c) => modCond(c, rule, owner, R))) return;
  modRunActs(rule, owner, R, 0);
}
// Boss 攻擊力倍率（enemyShot 那邊乘上）

function modDraw(cx) {
  const R = G.R?.modRun; modDbgPanel(R); if (!R) return;
  for (const u of R.allies) {
    const blink = u.t < 2 && Math.floor(u.t * 8) % 2 === 0; cx.globalAlpha = blink ? 0.45 : 1;
    cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(u.x, u.y + 9, 9, 4, 0, 0, TAU); cx.fill();
    cx.fillStyle = u.type === "skel" ? "#e8e4d0" : u.type === "slime" ? "#7ae87a" : u.type === "bat" ? "#9ab8ff" : "#ffb04a";
    cx.fillRect(u.x - 6, u.y - 10, 12, 14); cx.fillStyle = "#1a2a1a"; cx.fillRect(u.x - 4, u.y - 6, 3, 3); cx.fillRect(u.x + 1, u.y - 6, 3, 3);
    cx.fillStyle = "#7aff9a"; cx.fillRect(u.x - 7, u.y - 16, 14 * Math.max(0, Math.min(1, u.t / 15)), 2);
    cx.globalAlpha = 1;
  }
}
// 12-04 學 Scratch（執行中的積木會發光、變數即時監看）：從編輯器進測試房間時，左下角顯示哪條規則剛觸發、計數器、開關、額度
function modDbgPanel(R) {
  let el = $("modDbg");
  if (!el) { el = document.createElement("div"); el.id = "modDbg"; el.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:40;pointer-events:none;background:rgba(13,16,12,0.78);color:#e8e4d0;font:12px/15px Cubic11,'Noto Sans TC',sans-serif;padding:4px 7px;border:2px solid #4a5a3a;white-space:pre"; document.body.appendChild(el); }
  if (!R?.dbg || G.state !== "play") { el.style.display = "none"; return; }
  if (R.t - (R.dbgT ?? -1) < 0.2) return; R.dbgT = R.t;   /* 每 0.2 秒更新一次就好 */
  const cnt = Object.entries(R.cnt).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(" "), fl = Object.keys(R.flags).filter((k) => R.flags[k]).join(" ");
  const L = [[_L`🧩 除錯　本秒 ${R.exec}/${MOD_LIM.execPerSec}　等待中 ${R.pending.length}`, "#ffd25a"]];
  for (const e of R.log.slice(0, 4)) L.push([_L`規則 ${e.k + 1}：${e.what}（${(R.t - e.t).toFixed(1)} 秒前）`, e.bad ? "#ff9a6a" : "#e8e4d0"]);
  L.push([_L`計數器 ${cnt || "—"}　開關 ${fl || "—"}`, "#e8e4d0"]);
  if (R.defer || R.skip || R.capHit) L.push([_L`延後 ${R.defer}・略過 ${R.skip}・碰上限 ${R.capHit}`, "#ff9a6a"]);
  if (R.err) L.push([_L`錯誤：${R.err}`, "#ff5a5a"]);
  el.replaceChildren(...L.map(([s, c]) => { const d = document.createElement("div"); d.textContent = s; d.style.color = c; return d; }));
  el.style.display = "block";
}// ---------------------------------------------------------------- 測試房間：直接進那一層的王房開打
function modStart(mod, dbg = false) {   // dbg＝從編輯器進來的（顯示除錯面板）；分享連結試玩不顯示
  const { mod: m, warn } = modValidate(mod);
  startRun(false, false, true);
  G.R.mult = 0; G.R.ultraFree = true;
  G.R.modRun = { mod: m, t: 0, secT: 0, exec: 0, ex: {}, busy: {}, skip: 0, defer: 0, log: [], dbg: !!dbg, capHit: 0, timer: {}, done: {}, hurtCd: {}, allies: [], pending: [], flags: {}, cnt: {}, fired: {}, shots: {}, ctxFoe: null, cur: null, pow: 1, bossSeen: false, endT: 0, id: MODS.curId, startedAt: Date.now(), tk: "" };
  if (MODS.curId) { const R0 = G.R.modRun; modApi("mod/start", { id: MODS.curId }).then((j) => { R0.tk = j.tk; }).catch(() => { }); }   /* 12-04 開局票：結算時交回，伺服器才算一局（擋灌數字） */
  const f = m.boss.floor; G.R.floor = f; G.R.depth = f;
  const c = { x: 4, y: 4, type: "boss", dist: 0, doors: {}, seed: 5150 + f, layout: 0, visited: false, cleared: false, items: [], crateHp: {} };
  c.grid = GEN.roomGrid(0, {}, null, c.seed, "boss");
  G.floorMap = new Map([[GEN.key(c.x, c.y), c]]);
  goRoom(c, null); for (const p of G.PL) p.y = VH - 80;
  for (const e of G.enemies) if (e.boss) { e.hp *= m.boss.hp; e.maxHp *= m.boss.hp; }
  if (m.weapon) { Object.assign(ABYSS_MODW, m.weapon, { spread: m.weapon.spread * Math.PI / 180 }); G.ME.weapons = ["modgun"]; G.ME.wi = 0; }   /* 12-04 自訂武器：開局就拿這把 */
  setState("play");
  banner(_L`🧩 測試模組：${m.name}（不給結晶）`);
  if (warn.length) setTimeout(() => banner("⚠ " + warn[0]), 2800);
  modFire("start");
}
// 結算：不碰帳號、不給結晶、不算成就；有存到伺服器的模組才回報遊玩數字
function modEnd(win) {
  const R = G.R?.modRun; if (!R || R.ended) return; R.ended = true; const de = $("modDbg"); if (de) de.style.display = "none";
  const sec = Math.round(R.t);
  if (R.id) modApi("mod/play", { id: R.id, sec, win: !!win, dev: modDev(), tk: R.tk }).catch(() => { });
  const m = R.mod, RR = G.R;   /* 12-04 玩家倒下時是在這一格的更新途中呼叫的，馬上把 G.R 清掉會讓同一格後面讀 G.R 的地方噴錯 → 等這一格跑完再清 */
  setTimeout(() => { if (G.R === RR) { RR.modRun = null; G.R = null; G.PL = []; G.ME = null; G.P = null; } }, 0);
  setState("lobby"); renderLobby(); modOpen();
  modMsg(_L`${win ? _L("🏆 打倒 Boss 了！") : _L("☠ 倒下了")}（${sec} 秒）${R.capHit ? _L`　⚠ 有 ${R.capHit} 次碰到效能上限（彈幕／召喚太多被擋下）` : ""}${R.err ? _L("　⚠ ") + R.err : ""}`);
  MODS.cur = m;
}
// ---------------------------------------------------------------- 伺服器（邀請碼、存模組、遊玩數字）
async function modApi(op, body) {
  const r = await fetch("/api/abyss/" + op, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || _L("連不到伺服器")); return j;
}
function modDev() { let d = prefGet("abyss_mod_dev"); if (!/^[0-9a-f]{16}$/.test(d || "")) { d = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join(""); prefSet("abyss_mod_dev", d); } return d; }
const MODS = { cur: null, curId: "", code: prefGet("abyss_mod_code") || "", el: null, /** @type {string|null} */ name: null, askedName: false };
// ---------------------------------------------------------------- 手機規則卡片編輯器（電腦也能用；拖拉積木版之後用 Blockly 另外做，同一份 JSON）
function modCss() {
  if (document.getElementById("modCss")) return;
  const s = document.createElement("style"); s.id = "modCss";
  s.textContent = `#modEd{position:fixed;inset:0;z-index:60;overflow-y:auto;padding:14px 10px 90px;background:#0b0c14 url() ;display:none;color:var(--paper,#f3e9d2);font-family:Cubic11,"Noto Sans TC",sans-serif}
#modEd .mw{max-width:560px;margin:0 auto}#modEd h2{font-size:22px;margin:4px 0 8px;text-shadow:0 3px 0 #000}#modEd .mrow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}
#modEd input[type=text]{flex:1;min-width:120px;font:inherit;padding:8px;background:#1a1d24;color:#f3e9d2;border:2px solid #3a4250}
#modEd .mcard{background:#1d221c;border:3px solid #4a5a3a;margin:10px 0;padding:8px;box-shadow:0 4px 0 #000;clip-path:polygon(6px 0,calc(100% - 6px) 0,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0 calc(100% - 6px),0 6px)}
#modEd .blk,#modPick .blk{display:block;width:100%;text-align:left;margin:4px 0;padding:8px 10px;font:inherit;font-size:15px;border:0;cursor:pointer;color:#111;box-shadow:0 3px 0 rgba(0,0,0,.6)}
#modEd .ev,#modPick .ev{background:#ffd25a}#modEd .cd,#modPick .cd{background:#7ac8ff}#modEd .ac,#modPick .ac{background:#c89aff}#modEd .add,#modPick .add{background:#2a2f3a;color:#cfd3c0;border:2px dashed #5a6270}
#modEd .who{font-size:13px;color:#cfd3c0}#modBk .mbtn,#modEd .tools button,#modEd .mbtn,#modPick .mbtn{font:inherit;font-size:14px;padding:6px 10px;background:#3a4250;color:#f3e9d2;border:0;box-shadow:0 3px 0 #000;cursor:pointer}
#modEd .big2,#modPick .big2{font:inherit;font-size:18px;padding:10px 14px;background:#3a7a3a;color:#fff;border:0;box-shadow:0 4px 0 #0e3a0e;cursor:pointer}
#modEd .msg{min-height:20px;color:#ffd25a;font-size:14px;margin:6px 0}
#modPick{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.75);display:none;overflow-y:auto;padding:20px 10px}#modPick .mrow{display:flex;gap:8px;margin-top:14px}#modPick h3{margin:4px 0 8px}#modPick .mw{color:#f3e9d2;font-family:Cubic11,"Noto Sans TC",sans-serif;max-width:520px;margin:0 auto;background:#1a1d24;border:3px solid #5a6270;padding:10px}
#modBk .blocklyToolbox,#modBk .blocklyToolboxDiv{background:#1d221c!important}#modBk .blocklyTreeLabel,#modBk .blocklyToolboxCategoryLabel{color:#f3e9d2!important;font-family:Cubic11,"Noto Sans TC",sans-serif!important}#modPick label{display:block;margin:10px 0 2px;font-size:14px}#modPick input[type=range]{width:100%}#modPick select{font:inherit;font-size:16px;padding:6px;width:100%}`;
  document.head.appendChild(s);
}
function modEl() {
  if (MODS.el) return MODS.el; modCss();
  const d = document.createElement("div"); d.id = "modEd"; d.innerHTML = _L`<div class="mw"><div class="mrow"><h2>🧩 積木模組（封閉測試）</h2><button class="mbtn" id="modClose">✕ 回大廳</button></div>
<div class="mrow"><input type="text" id="modName" maxlength="16"><input type="text" id="modDesc" maxlength="40"></div>
<div class="mrow"><span class="who">Boss：</span><select id="modFloor" class="mbtn"><option value="1">第 1 層的王</option><option value="2">第 2 層的王</option><option value="3">第 3 層的王</option></select>
<span class="who">血量 ×</span><select id="modHp" class="mbtn"><option>0.5</option><option selected>1</option><option>1.5</option><option>2</option><option>3</option></select></div>
<div class="mrow"><span class="who">範本：</span><span id="modTpl"></span></div>
<div id="modRules"></div>
<div class="mrow"><button class="blk add" id="modAddB">＋ 新增 Boss 規則</button><button class="blk add" id="modAddP">＋ 新增玩家（職業）規則</button></div>
<div class="msg" id="modMsg"></div>
<div class="mrow"><button class="big2" id="modTest">▶ 進測試房間</button><button class="mbtn" id="modSave">☁ 存到伺服器</button><button class="mbtn" id="modWant">💡 我想要但做不到</button></div>
<div class="mrow"><button class="mbtn" id="modExp">📤 匯出 JSON</button><button class="mbtn" id="modImp">📥 匯入 JSON</button></div>
<div class="who">有模組的局不給結晶、不上排行、不算成就。存到伺服器的模組會記「玩過人數、通關率、平均時間」。</div></div>`;
  document.body.appendChild(d); MODS.el = d; $v("modName").placeholder = _L("模組名稱"); $v("modDesc").placeholder = _L("一句簡介");
  const p = document.createElement("div"); p.id = "modPick"; p.innerHTML = `<div class="mw" id="modPickIn"></div>`; document.body.appendChild(p);
  p.onclick = (e) => { if (e.target === p) p.style.display = "none"; };
  $("modClose").onclick = () => { d.style.display = "none"; };
  $("modAddB").onclick = () => modNewRule("boss"); $("modAddP").onclick = () => modNewRule("player");
  $("modTest").onclick = () => { if (NET.role) { modMsg(_L("⚠ 連線房間裡不能測試模組，先離開房間再測")); return; } modSync(); d.style.display = "none"; modStart(MODS.cur, true); };   /* 12-04 測試發現：連線時開模組，房客收不到、房主多一個不會動的 P2 */
  $("modSave").onclick = modSave; $("modWant").onclick = modWant; $("modExp").onclick = modExport; $("modImp").onclick = modImport; bkButton();   /* 12-03 電腦版拖拉積木入口（16b） */
  { const sh = document.createElement("button"); sh.className = "mbtn"; sh.id = "modShareBtn"; sh.textContent = _L("🔗 分享"); sh.onclick = modShare; $("modSave").parentElement.insertBefore(sh, $("modSave").nextSibling);   /* 12-03 分享＋創作者名字 */
    const tu = document.createElement("button"); tu.className = "mbtn"; tu.id = "modTut"; tu.textContent = _L("📺 教學影片"); tu.style.background = "#3a5a8a"; tu.onclick = () => modTutorial(0); $("modClose").parentElement.appendChild(tu);   /* 12-04 主人：教學影片，自己決定要不要看、可以重複看 */
    const my = document.createElement("button"); my.className = "mbtn"; my.id = "modMine"; my.textContent = _L("📂 我的模組"); my.onclick = modMine; $("modSave").parentElement.insertBefore(my, $("modSave"));   /* 12-04 P0：找回存過的模組 */
    const av = document.createElement("button"); av.className = "mbtn"; av.id = "modAv"; av.title = _L("換頭像"); av.style.cssText = "padding:2px 4px;vertical-align:middle"; av.onclick = modAvatarPick; $("modClose").parentElement.appendChild(av);   /* 12-04 第 2 天：創作者頭像 */
    const wh = document.createElement("button"); wh.className = "mbtn"; wh.id = "modWho"; wh.onclick = modRename; $("modClose").parentElement.appendChild(wh); }
  for (const id of ["modName", "modDesc", "modFloor", "modHp"]) $(id).onchange = modSync;
  const tp = $("modTpl"); MOD_TEMPLATES.slice(0, MOD_TPL_INLINE).forEach((t) => { const b = document.createElement("button"); b.className = "mbtn"; b.textContent = t.name; b.onclick = () => modUseTpl(t); tp.appendChild(b); });
  { const b = document.createElement("button"); b.className = "mbtn"; b.id = "modTplAll"; b.style.background = "#5a4a2a"; b.textContent = _L`📚 全部範例（${MOD_TEMPLATES.length}）`; b.onclick = modTplList; tp.appendChild(b); }
  return d;
}
/** @param {string} id @returns {any} */ function $v(id) { return $(id); }
function modUseTpl(t) {
  if (!MODS.curId && MODS.cur?.rules?.length && !MOD_TEMPLATES.some((q) => q.name === MODS.cur.name) && !confirm(_L("套用範本會換掉現在編輯器裡還沒存到伺服器的內容，確定嗎？"))) return false;
  const { learn, ...m } = t; MODS.cur = JSON.parse(JSON.stringify(m)); MODS.curId = ""; modRender(); modMsg(_L`已套用範本「${t.name}」，可以直接進測試房間，或改一改再試`); return true;
}
// 12-04 官方範例清單：每個都寫「示範什麼」＋白話規則，看完再套用（學 Scratch 的範例專案）
function modTplList() {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = _L`<h3>📚 官方範例（${MOD_TEMPLATES.length} 個）</h3><p class="who">每個都只用現有的積木組出來。點「套用」放進編輯器，可以直接測試，或照著改。</p>`;
  for (const t of MOD_TEMPLATES) {
    const box = document.createElement("div"); box.className = "mcard"; box.style.cssText = "background:#1d221c;border:2px solid #4a5a3a;padding:6px 8px;margin:8px 0;font-size:14px;line-height:1.5";
    const h = document.createElement("b"); h.textContent = `🧩 ${t.name}`; box.appendChild(h);
    const ds = document.createElement("div"); ds.textContent = t.desc; box.appendChild(ds);
    if (t.learn) { const l = document.createElement("div"); l.style.color = "#ffd25a"; l.textContent = _L`💡 示範：${t.learn}`; box.appendChild(l); }
    const mm = modValidate(t).mod;
    for (const s of [modWeaponTxt(mm.weapon), ...mm.rules.map(modRuleTxt)].filter(Boolean)) { const x = document.createElement("div"); x.className = "who"; x.textContent = "・" + s; box.appendChild(x); }
    const b = document.createElement("button"); b.className = "mbtn"; b.style.marginTop = "4px"; b.textContent = _L("✓ 套用"); b.onclick = () => { if (modUseTpl(t)) P.style.display = "none"; }; box.appendChild(b);
    I.appendChild(box);
  }
  const row = document.createElement("div"); row.className = "mrow"; const no = document.createElement("button"); no.className = "mbtn"; no.textContent = _L("關閉"); no.onclick = () => { P.style.display = "none"; }; row.appendChild(no); I.appendChild(row);
}
function modMsg(t) { const m = $("modMsg"); if (m) m.textContent = t; }
function modSync() { const m = MODS.cur; m.name = $v("modName").value; m.desc = $v("modDesc").value; m.boss = { floor: Number($v("modFloor").value), hp: Number($v("modHp").value) }; modDraftSave(); }
// 12-04 P0：草稿自動存在這台裝置（每次改動都存），重新整理、手機切 App 回來不會不見；存到伺服器的編號也一起記
const MOD_DRAFT = "abyss_mod_draft";
function modDraftSave() { try { if (MODS.cur) localStorage.setItem(MOD_DRAFT, JSON.stringify({ mod: MODS.cur, id: MODS.curId || "", t: Date.now() })); } catch { } }
function modDraftLoad() { try { const d = JSON.parse(localStorage.getItem(MOD_DRAFT) || "null"); if (!d?.mod) return null; return { mod: modValidate(d.mod).mod, id: /^[a-z0-9]{8}$/.test(d.id) ? d.id : "" }; } catch { return null; } }
function modExprTxt(v) { if (v == null || typeof v !== "object") return String(v); if (v.op) return `(${modExprTxt(v.a)} ${v.op === "*" ? "×" : v.op === "/" ? "÷" : v.op} ${modExprTxt(v.b)})`; return (v.k ?? 1) === 1 && !v.b ? MOD_VARS[v.v] : `${v.b}+${MOD_VARS[v.v]}×${v.k}`; }
function modFmt(def, o) { return def.zh.replace(/\{(\w+)\}/g, (_, k) => { const p = def.p.find((q) => q.k === k), v = o[k] ?? p?.d; if (!p) return "";   /* 12-04 舊草稿沒有新參數 → 顯示預設值 */ if (p.t === "s") return p.o[v] ?? v; if (v && typeof v === "object") return modExprTxt(v); return String(v); }); }
function modCondTxt(cd) { const t = cd.c === "any" ? _L`（${(cd.of ?? []).map(modCondTxt).join(_L(" 或 "))}）` : MB.cond[cd.c] ? modFmt(MB.cond[cd.c], cd) : "?"; return (cd.neg ? _L("不是 ") : "") + t; }   /* 12-03 「或」「不是」 */
function modRender() {
  modEl(); const m = MODS.cur; $v("modName").value = m.name || ""; $v("modDesc").value = m.desc || ""; $v("modFloor").value = String(m.boss?.floor ?? 1); { const s = $v("modHp"), hv = String(m.boss?.hp ?? 1); if (![...s.options].some((o) => o.value === hv)) { const o = document.createElement("option"); o.textContent = hv; s.appendChild(o); } s.value = hv; }   /* 12-04 測試發現：1.2、1.3 這種倍率選單裡沒有 → 會被偷偷改成 1，現在自動加進選單 */
  const box = $("modRules"); box.innerHTML = "";
  { /* 12-04 自訂武器卡：玩家開局拿這把；搭配「每開 N 槍」「我的子彈打中敵人時」事件 */
    const c = document.createElement("div"); c.className = "mcard"; const b = document.createElement("button"); b.className = "blk ac";
    const w = m.weapon; b.textContent = w ? _L`🔫 自訂武器「${w.name}」：${w.dmg} 傷害 × ${w.rate}/秒 × ${w.count} 發${w.fx !== "none" ? "・" + MOD_WFX[w.fx] : ""}　✎` : _L("＋ 🔫 做一把自訂武器（玩家開局拿這把）");
    b.onclick = modWeaponEdit; c.appendChild(b); box.appendChild(c); }
  m.rules.forEach((r, i) => {
    const c = document.createElement("div"); c.className = "mcard";
    const head = document.createElement("div"); head.className = "mrow tools";
    head.innerHTML = `<span class="who">${r.who === "boss" ? _L("👑 Boss 規則") : _L("🧙 玩家規則")} #${i + 1}</span>`;
    for (const [t, f] of /** @type {[string, () => void][]} */ ([["⬆", () => { if (i) { [m.rules[i - 1], m.rules[i]] = [m.rules[i], m.rules[i - 1]]; modRender(); } }], ["⬇", () => { if (i < m.rules.length - 1) { [m.rules[i + 1], m.rules[i]] = [m.rules[i], m.rules[i + 1]]; modRender(); } }],
      [_L("⧉ 複製"), () => { if (m.rules.length >= MOD_LIM.rules) return modMsg(_L`規則最多 ${MOD_LIM.rules} 條`); m.rules.splice(i + 1, 0, JSON.parse(JSON.stringify(r))); modRender(); }], ["🗑", () => { m.rules.splice(i, 1); modRender(); }]])) { const b = document.createElement("button"); b.textContent = t; b.onclick = f; head.appendChild(b); }
    c.appendChild(head);
    const add = (cls, txt, fn) => { const b = document.createElement("button"); b.className = "blk " + cls; b.textContent = txt; b.onclick = fn; c.appendChild(b); };
    add("ev", _L("當 ") + modFmt(MB.ev[r.on.e], r.on), () => modPick("ev", r, r.on, (o) => { r.on = o; modRender(); }));
    r.if.forEach((cd, j) => add("cd", _L("如果 ") + modCondTxt(cd) + _L("　✎"), () => modPick("cond", r, cd, (o) => { if (o) r.if[j] = o; else r.if.splice(j, 1); modRender(); }, true)));
    if (r.if.length < MOD_LIM.conds) add("add", _L("＋ 加條件（全部成立才做）"), () => modPick("cond", r, null, (o) => { if (o) r.if.push(o); modRender(); }));
    r.do.forEach((a, j) => {
      if (a.a === "repeat") {   // 12-03 學 Scratch：重複 N 次（C 形積木）
        const bx = document.createElement("div"); bx.style.cssText = "margin:6px 0 6px 18px;padding:6px;border:2px dashed #ffb04a;";
        const sub = (cls, txt, fn) => { const b = document.createElement("button"); b.className = "blk " + cls; b.textContent = txt; b.onclick = fn; bx.appendChild(b); };
        sub("ev", _L`${j ? _L("然後 ") : _L("就 ")}🔁 重複 ${typeof a.n === "object" ? modExprTxt(a.n) : a.n} 次　✎`, () => { const v = prompt(_L("重複幾次？（1～10）"), String(typeof a.n === "number" ? a.n : 3)); if (v != null) { a.n = Math.max(1, Math.min(10, Math.round(Number(v) || 1))); modRender(); } });
        a.do.forEach((x, q) => sub("ac", _L("　") + modFmt(MB.act[x.a], x) + _L("　✎"), () => modPick("act", r, x, (o) => { if (o) a.do[q] = o; else a.do.splice(q, 1); modRender(); }, true)));
        if (a.do.length < MOD_LIM.acts) sub("add", _L("　＋ 重複做…"), () => modPick("act", r, null, (o) => { if (o) a.do.push(o); modRender(); }));
        sub("add", _L("🗑 刪掉這個重複"), () => { r.do.splice(j, 1); modRender(); });
        c.appendChild(bx); return;
      }
      if (a.a !== "if") { add("ac", (j ? _L("然後 ") : _L("就 ")) + modFmt(MB.act[a.a], a) + _L("　✎"), () => modPick("act", r, a, (o) => { if (o) r.do[j] = o; else r.do.splice(j, 1); modRender(); }, true)); return; }
      // 12-03 分支方塊：縮排的小框，裡面「如果…就…否則…」各自可以加
      const bx = document.createElement("div"); bx.style.cssText = "margin:6px 0 6px 18px;padding:6px;border:2px dashed #7ac8ff;";
      const sub = (cls, txt, fn) => { const b = document.createElement("button"); b.className = "blk " + cls; b.textContent = txt; b.onclick = fn; bx.appendChild(b); };
      const tag = document.createElement("div"); tag.className = "who"; tag.textContent = _L`${j ? _L("然後") : _L("就")} 分支：`; bx.appendChild(tag);
      if (!a.if.length) sub("add", _L("＋ 加分支條件（不加＝一定成立）"), () => modPick("cond", r, null, (o) => { if (o) a.if.push(o); modRender(); }));
      a.if.forEach((cd, q) => sub("cd", _L("如果 ") + modCondTxt(cd) + _L("　✎"), () => modPick("cond", r, cd, (o) => { if (o) a.if[q] = o; else a.if.splice(q, 1); modRender(); }, true)));
      if (a.if.length && a.if.length < MOD_LIM.conds) sub("add", _L("＋ 再加條件（全部成立）"), () => modPick("cond", r, null, (o) => { if (o) a.if.push(o); modRender(); }));
      for (const [key, word] of [["do", _L("　就 ")], ["else", _L("　否則 ")]]) {
        a[key].forEach((x, q) => sub("ac", word + modFmt(MB.act[x.a], x) + _L("　✎"), () => modPick("act", r, x, (o) => { if (o) a[key][q] = o; else a[key].splice(q, 1); modRender(); }, true)));
        if (a[key].length < MOD_LIM.acts) sub("add", key === "do" ? _L("　＋ 條件成立時做…") : _L("　＋ 否則做…"), () => modPick("act", r, null, (o) => { if (o) a[key].push(o); modRender(); }));
      }
      sub("add", _L("🗑 刪掉這個分支"), () => { r.do.splice(j, 1); modRender(); });
      c.appendChild(bx);
    });
    if (r.do.length < MOD_LIM.acts) add("add", _L("＋ 加行為（依序做）"), () => modPick("act", r, null, (o) => { if (o) r.do.push(o); modRender(); }));
    if (r.do.length < MOD_LIM.acts && r.do.filter((a) => a.a === "if" || a.a === "repeat").length < MOD_LIM.branches) add("add", _L("🔁 加重複（N 次）"), () => { r.do.push({ a: "repeat", n: 3, do: [] }); modRender(); });
    if (r.do.length < MOD_LIM.acts && r.do.filter((a) => a.a === "if").length < MOD_LIM.branches) add("add", _L("⑂ 加分支（如果…就…否則…）"), () => modPick("cond", r, null, (o) => { r.do.push({ a: "if", if: o ? [o] : [], do: [], else: [] }); modRender(); }));
    add("add", _L("⤵ 接著再加一段（這段發生過之後才開始）"), () => modLinkNext(i));
    if (modLinked(m, i)) { c.style.marginLeft = "22px"; c.style.borderColor = "#8a7a3a"; head.querySelector(".who").textContent = _L`↳ 接著（第 ${modStage(m, i)} 段）`; }
    box.appendChild(c);
  });
  modDraftSave();
  if (!m.rules.length) box.innerHTML = _L`<div class="mcard who">還沒有規則。按下面「＋ 新增 Boss 規則」，或先點一個範本試試看。</div>`;
}
// 12-03 朋友回報「事件→條件→行為 之後沒辦法再接事件」：往下疊一段＝上一段最後自動「打開開關 X」，新的一段加條件「開關 X 已打開」
function modLinked(m, i) { const r = m.rules[i], p = m.rules[i - 1]; if (!p) return false; return r.if.some((c) => c.c === "flag" && c.is === "on" && p.do.some((a) => a.a === "flag" && a.on === "on" && a.f === c.f)); }
function modStage(m, i) { let k = 1; while (i > 0 && modLinked(m, i)) { k++; i--; } return k; }
function modLinkNext(i) {
  const m = MODS.cur, r = m.rules[i]; if (m.rules.length >= MOD_LIM.rules) return modMsg(_L`規則最多 ${MOD_LIM.rules} 段`);
  let L = r.do.find((a) => a.a === "flag" && a.on === "on")?.f;
  if (!L) { if (r.do.length >= MOD_LIM.acts) return modMsg(_L`這一段的行為已經 ${MOD_LIM.acts} 個了，先刪掉一個才能往下接`); const used = new Set(m.rules.flatMap((q) => [...q.do.filter((a) => a.a === "flag").map((a) => a.f), ...q.if.filter((c) => c.c === "flag").map((c) => c.f)])); L = Object.keys(MOD_FLAGS).find((k) => !used.has(k)); if (!L) return modMsg(_L("開關都用完了（最多 6 個）")); r.do.push({ a: "flag", on: "on", f: L }); }
  modPick("ev", { who: r.who }, null, (on) => { if (!on) { modRender(); return; } const nr = { who: r.who, on, if: [{ c: "flag", f: L, is: "on" }], do: [] }; m.rules.splice(i + 1, 0, nr); modRender(); modPick("act", nr, null, (a) => { if (a) nr.do.push(a); modRender(); }); });
}
function modNewRule(who) {
  const m = MODS.cur; if (m.rules.length >= MOD_LIM.rules) return modMsg(_L`規則最多 ${MOD_LIM.rules} 條`);
  modPick("ev", { who }, null, (on) => { if (!on) return; m.rules.push({ who, on, if: [], do: [] }); modRender(); modPick("act", m.rules[m.rules.length - 1], null, (a) => { if (a) m.rules[m.rules.length - 1].do.push(a); modRender(); }); });
}
// 12-04 自訂武器編輯：名字、外觀、顏色、效果、8 個滑桿（強度上限在 modWeaponClean）
function modWeaponEdit() {
  const m = MODS.cur, o = Object.assign({ look: "pistol", name: _L("我的武器"), color: "#ffd25a", fx: "none", dmg: 4, rate: 3, count: 1, spread: 3, speed: 520, size: 5, range: 740, pierce: 0 }, m.weapon || {});
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = _L`<h3>🔫 自訂武器</h3><p class="who">玩家進測試房間就拿這把。強度上限：傷害×射速×發數最多 ${MOD_WDPS}（大約一般武器的 2～3 倍）。</p>`;
  const lab = (t) => { const l = document.createElement("label"); l.textContent = t; I.appendChild(l); return l; };
  lab(_L("名字（最多 10 字）")); const nm = document.createElement("input"); nm.type = "text"; nm.maxLength = 10; nm.value = o.name; nm.oninput = () => { o.name = nm.value; }; I.appendChild(nm);
  for (const [k, title, tbl] of /** @type {[string, string, any][]} */ ([["look", _L("外觀"), MOD_WLOOK], ["color", _L("子彈顏色"), MOD_WCOL], ["fx", _L("子彈效果"), MOD_WFX]])) { lab(title); const s = document.createElement("select"); for (const [v, t] of Object.entries(tbl)) { const op = document.createElement("option"); op.value = v; op.textContent = t; s.appendChild(op); } s.value = o[k]; s.onchange = () => { o[k] = s.value; }; I.appendChild(s); }
  const dps = lab(""); const showDps = () => { const d = o.dmg * o.rate * o.count; dps.textContent = _L`每秒傷害約 ${Math.round(d * 10) / 10}${d > MOD_WDPS ? _L`（超過 ${MOD_WDPS}，存檔時傷害會自動調低）` : ""}`; dps.style.color = d > MOD_WDPS ? "#ff8a8a" : "#9adfa0"; };
  for (const [k, title, lo, hi, st] of /** @type {[string, string, number, number, number][]} */ (MOD_WP)) { const l = lab(""); const r = document.createElement("input"); r.type = "range"; r.min = String(lo); r.max = String(hi); r.step = String(st); r.value = String(o[k]); const sh = () => { l.textContent = _L`${title}：${o[k]}`; }; r.oninput = () => { o[k] = Number(r.value); sh(); showDps(); }; sh(); I.appendChild(r); }
  showDps();
  const row = document.createElement("div"); row.className = "mrow";
  const ok = document.createElement("button"); ok.className = "big2"; ok.textContent = _L("✓ 好"); ok.onclick = () => { const warn = []; m.weapon = modWeaponClean(o, warn); P.style.display = "none"; modRender(); modMsg(warn[0] ? "⚠ " + warn[0] : _L`🔫 「${m.weapon.name}」做好了，按「測試」試試看`); };
  const del = document.createElement("button"); del.className = "mbtn"; del.textContent = _L("🗑 不要自訂武器"); del.onclick = () => { delete m.weapon; P.style.display = "none"; modRender(); };
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = _L("取消"); no.onclick = () => { P.style.display = "none"; };
  row.appendChild(ok); row.appendChild(del); row.appendChild(no); I.appendChild(row);
}
// 選積木＋調參數（大按鈕清單 → 滑桿）
function modPick(kind, rule, cur, done, canDel) {
  const tbl = kind === "ev" ? MB.ev : kind === "cond" ? MB.cond : MB.act, key = kind === "ev" ? "e" : kind === "cond" ? "c" : "a";
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  const list = () => {
    I.innerHTML = `<h3>${kind === "ev" ? _L("選事件（什麼時候）") : kind === "cond" ? _L("選條件（如果）") : _L("選行為（做什麼）")}</h3>`;
    for (const [id, def] of Object.entries(tbl)) { if (def.only && def.only !== rule.who) continue; const b = document.createElement("button"); b.className = "blk " + (kind === "ev" ? "ev" : kind === "cond" ? "cd" : "ac"); b.textContent = def.zh.replace(/\{(\w+)\}/g, "…"); b.onclick = () => edit(id, null); I.appendChild(b); }
    if (canDel) { const b = document.createElement("button"); b.className = "blk add"; b.textContent = _L("🗑 刪掉這個"); b.onclick = () => { P.style.display = "none"; done(null); }; I.appendChild(b); }
  };
  const edit = (id, o0) => {
    if (!tbl[id]) {   /* 「或」這類進階積木：手機卡片只能刪，要改請用電腦版拖拉積木 */
      I.innerHTML = _L`<h3>${o0 ? modCondTxt(o0) : "?"}</h3><p class="who">這是進階積木，請用電腦版「拖拉積木」修改。</p>`;
      const b = document.createElement("button"); b.className = "blk add"; b.textContent = _L("🗑 刪掉這個"); b.onclick = () => { P.style.display = "none"; done(null); }; I.appendChild(b); return;
    }
    const def = tbl[id], o = { [key]: id }; for (const p of def.p) o[p.k] = o0?.[p.k] ?? p.d;
    if (kind === "cond" && o0?.neg) o.neg = true;
    I.innerHTML = `<h3>${def.zh.replace(/\{(\w+)\}/g, "…")}</h3>`;
    for (const p of def.p) {
      const l = document.createElement("label"); I.appendChild(l);
      if (p.t === "s") { const s = document.createElement("select"); for (const [k, v] of Object.entries(p.o)) { const op = document.createElement("option"); op.value = k; op.textContent = v; s.appendChild(op); } s.value = o[p.k]; s.onchange = () => { o[p.k] = s.value; }; l.textContent = p.k === "who" ? _L("對象") : p.k === "aim" ? _L("方向") : p.k === "kind" ? _L("種類") : p.k === "type" ? _L("召喚什麼") : _L("選項"); I.appendChild(s); }
      else if (p.t === "t") { const t = document.createElement("input"); t.type = "text"; t.maxLength = MOD_LIM.text; t.value = o[p.k]; t.oninput = () => { o[p.k] = t.value; }; l.textContent = _L("文字（最多 20 字）"); I.appendChild(t); }
      else {   // 12-03 朋友回報：數字也要能「跟著變」（基本值＋倍數×變數），範本有、自己卻做不出來
        const box = document.createElement("div"); I.appendChild(box);
        const draw = () => {
          box.innerHTML = "";
          if (o[p.k]?.op) { l.textContent = _L`${MOD_PN[p.k] ?? p.k}：${modExprTxt(o[p.k])}`; const b = document.createElement("button"); b.className = "mbtn"; b.textContent = _L("改回一般數字（算式要在電腦版改）"); b.onclick = () => { o[p.k] = p.d; draw(); }; box.appendChild(b); return; }
          const isVar = !!o[p.k] && typeof o[p.k] === "object";
          const upd = () => { l.textContent = _L`${MOD_PN[p.k] ?? p.k}：${isVar ? _L`${o[p.k].b}＋${MOD_VARS[o[p.k].v]}×${o[p.k].k}（最後會夾在 ${p.lo}～${p.hi}）` : o[p.k]} ${p.u ?? ""}`; };
          const slider = (label, min, max, step, get, set) => { const l2 = document.createElement("small"); const r = document.createElement("input"); r.type = "range"; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(get()); const sh = () => { l2.textContent = _L`${label}：${r.value}`; }; r.oninput = () => { set(Number(r.value)); sh(); upd(); }; sh(); if (label) box.appendChild(l2); box.appendChild(r); };
          if (!isVar) slider("", p.lo, p.hi, p.step ?? 1, () => o[p.k], (v) => { o[p.k] = v; });
          else {
            const s = document.createElement("select"); for (const [k, v] of Object.entries(MOD_VARS)) { const op = document.createElement("option"); op.value = k; op.textContent = v; s.appendChild(op); } s.value = o[p.k].v; s.onchange = () => { o[p.k].v = s.value; upd(); }; box.appendChild(s);
            slider(_L("基本值"), p.lo, p.hi, p.step ?? 1, () => o[p.k].b, (v) => { o[p.k].b = v; });
            slider(_L("倍數（可以是負的）"), -5, 5, 0.05, () => o[p.k].k, (v) => { o[p.k].k = v; });
          }
          const tg = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = isVar; tg.appendChild(cb); tg.appendChild(document.createTextNode(_L(" 跟著變（例如血越少彈幕越多）"))); tg.style.cssText = "display:flex;gap:6px;align-items:center;font-size:14px";
          cb.onchange = () => { o[p.k] = cb.checked ? { v: "lost", k: 0.1, b: typeof o[p.k] === "number" ? o[p.k] : p.d } : (o[p.k]?.b ?? p.d); draw(); };
          box.appendChild(tg); upd();
        };
        draw();
      }
    }
    if (kind === "cond") { const tg = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!o.neg; cb.onchange = () => { if (cb.checked) o.neg = true; else delete o.neg; }; tg.appendChild(cb); tg.appendChild(document.createTextNode(_L(" 相反（「不是」這樣才成立）"))); tg.style.cssText = "display:flex;gap:6px;align-items:center;font-size:14px;margin-top:10px"; I.appendChild(tg); }   /* 12-03 學 Scratch 的「不是」 */
    const row = document.createElement("div"); row.className = "mrow";
    const ok = document.createElement("button"); ok.className = "big2"; ok.textContent = _L("✓ 好"); ok.onclick = () => { P.style.display = "none"; const { mod } = modValidate({ rules: [{ who: rule.who, on: kind === "ev" ? o : { e: "start" }, if: kind === "cond" ? [o] : [], do: kind === "act" ? [o] : [{ a: "say", msg: "x" }] }] }); const clean = mod.rules[0]; done(kind === "ev" ? clean.on : kind === "cond" ? clean.if[0] : clean.do[0]); };
    const back = document.createElement("button"); back.className = "mbtn"; back.textContent = _L("← 換一個"); back.onclick = list; row.appendChild(ok); row.appendChild(back); I.appendChild(row);
  };
  if (cur) edit(cur[key], cur); else list();
}
async function modSave() {
  modSync(); const { mod, warn } = modValidate(MODS.cur);
  if (!MODS.code) return modCode();
  try { const j = await modApi("mod/save", { code: MODS.code, id: MODS.curId, mod, consent: true, via: "editor" }); MODS.curId = j.id; modDraftSave(); modMsg(_L`☁ 已存到伺服器（編號 ${j.id}）${warn.length ? _L("　⚠ ") + warn[0] : ""}`); modApi("mod/get", { id: j.id }).then((g) => { if (g.plays) modMsg(_L`☁ 已存（編號 ${j.id}）　📊 ${modStatsTxt(g)}`); }).catch(() => { }); } catch (e) { modMsg("⚠ " + e.message); }
}
// 12-03 主人：封閉測試開放 Agent／AI 做模組 → 匯出給 AI 改、把 AI 寫的 JSON 貼回來（一樣過檢查器）
function modExport() {
  modSync(); const t = JSON.stringify(modValidate(MODS.cur).mod);
  try { navigator.clipboard.writeText(t).then(() => modMsg(_L("📤 已複製模組 JSON，可以貼給 AI 改，改完用「匯入」貼回來")), () => prompt(_L("複製下面的 JSON："), t)); } catch { prompt(_L("複製下面的 JSON："), t); }
}
function modImport() {
  const t = prompt(_L("貼上模組 JSON（格式說明：封閉測試網址後面加 agent.md）")); if (!t) return;
  let j; try { j = JSON.parse(t); } catch { return modMsg(_L("⚠ 這不是正確的 JSON")); }
  const { mod, warn } = modValidate(j); if (!mod.rules.length) return modMsg(_L("⚠ 沒有可以用的規則") + (warn[0] ? _L("：") + warn[0] : ""));
  MODS.cur = mod; MODS.curId = ""; modRender(); modMsg(_L`📥 已匯入「${mod.name}」（${mod.rules.length} 條規則）${warn.length ? _L`　⚠ 有 ${warn.length} 個地方被修正：${warn[0]}` : ""}`);
}
// 12-03 創作者取名＋分享（第 2 天提前做）：名字存在伺服器這組邀請碼底下；分享＝手機叫系統分享，電腦複製連結＋Threads／X 按鈕
async function modWhoLoad() {
  if (MODS.name == null) { try { const j = await modApi("mod/me", { code: MODS.code }); MODS.name = j.name || ""; MODS.av = j.av || ""; } catch { MODS.name = ""; } }
  const a = $("modAv"); if (a) a.innerHTML = avImg(MODS.av || "p:player", 28);
  const w = $("modWho"); if (w) w.textContent = MODS.name ? _L`✎ 創作者：${MODS.name}` : _L("✎ 取一個創作者名字");
  if (!MODS.name && !MODS.askedName) { MODS.askedName = true; modRename(); }
}
function modRename() {
  const n = (prompt(_L("你的創作者名字（1～12 個中英文、數字或底線，會顯示在你的模組上）"), MODS.name || "") || "").trim(); if (!n) return;
  modApi("mod/name", { code: MODS.code, name: n }).then((j) => { MODS.name = j.name; modWhoLoad(); modMsg(_L`✓ 創作者名字：${j.name}`); }).catch((e) => modMsg("⚠ " + e.message));
}
async function modShare() {
  if (!MODS.curId) { await modSave(); if (!MODS.curId) return; }
  modSync(); const url = `${location.origin}/intro/rogue_mod/?mod=${MODS.curId}`, name = MODS.cur?.name || _L("我的模組");
  const text = _L`我在深淵房間做了一個模組「${name}」${MODS.name ? _L`（作者 ${MODS.name}）` : ""}，來挑戰看看！`;
  if (isTouch && navigator.share) { try { await navigator.share({ title: name, text, url }); return; } catch { } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); } catch { }
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = _L`<h3>🔗 分享「${modText(name, 16)}」</h3><p class="who">連結已經複製了，可以直接貼給朋友。沒有邀請碼的人也能試玩，但不能進編輯器。</p>`;
  const inp = document.createElement("input"); inp.type = "text"; inp.value = url; inp.readOnly = true; inp.style.cssText = "width:100%;font:inherit;padding:6px"; inp.onclick = () => inp.select(); I.appendChild(inp);
  const row = document.createElement("div"); row.className = "mrow";
  for (const [lab, href] of [["Threads", `https://www.threads.net/intent/post?text=${encodeURIComponent(text + " " + url)}`], ["X", `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`], ["LINE", `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`]]) { const a = document.createElement("a"); a.className = "mbtn"; a.textContent = _L("分享到 ") + lab; a.href = href; a.target = "_blank"; a.rel = "noopener"; row.appendChild(a); }
  const ok = document.createElement("button"); ok.className = "big2"; ok.textContent = _L("✓ 好"); ok.onclick = () => { P.style.display = "none"; }; row.appendChild(ok); I.appendChild(row);
}
// 12-04 第 2 天：創作者頭像（預設＝遊戲角色造型，或上傳自己的圖：瀏覽器縮成 32×32 PNG，伺服器檢查格式；主人可移除）＋模組遊玩數據
const AV_PRE = ["player", "abyss", "astral", "ember", "engineer", "frost", "inkmiko", "lanternmaid", "lantern", "ninja", "prism", "ranger"];
function avSrc(av) {
  if (typeof av !== "string") return "";
  if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(av)) return av;
  if (!av.startsWith("p:")) return "";
  const k = av.slice(2), s = spr(k === "player" ? "player/player_idle" : `player/skin_${k}_idle`); if (!s) return "";
  const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  const sz = Math.min(s.w, s.h); x.drawImage(s.img, Math.round((s.w - sz) / 2), 0, sz, sz, 0, 0, 32, 32); return c.toDataURL();
}
function avImg(av, px) { const s = avSrc(av); return s ? `<img src="${s}" width="${px}" height="${px}" style="image-rendering:pixelated;vertical-align:middle;background:#1d221c">` : "🙂"; }
function modStatsTxt(g) { const m = Math.floor((g.avgSec || 0) / 60), s = (g.avgSec || 0) % 60; return _L`${g.players || 0} 人玩過・${g.plays || 0} 局・通關率 ${g.clear || 0}%・平均 ${m}:${String(s).padStart(2, "0")}`; }
function modAvatarPick() {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = _L`<h3>🖼 選一個頭像</h3><p class="who">會顯示在你的模組旁邊。可以選遊戲裡的造型，或上傳自己的圖（會縮成 32×32 像素）。</p><div id="avGrid" style="display:flex;flex-wrap:wrap;gap:8px"></div>`;
  const set = (av) => modApi("mod/avatar", { code: MODS.code, av }).then((j) => { MODS.av = j.av; P.style.display = "none"; modWhoLoad(); modMsg(_L("✓ 頭像換好了")); }).catch((e) => modMsg("⚠ " + e.message));
  for (const k of AV_PRE) { const b = document.createElement("button"); b.className = "mbtn"; b.innerHTML = avImg("p:" + k, 48); b.onclick = () => set("p:" + k); $("avGrid").appendChild(b); }
  const row = document.createElement("div"); row.className = "mrow";
  const up = document.createElement("label"); up.className = "mbtn"; up.textContent = _L("📷 上傳自己的圖"); up.style.cursor = "pointer";
  const fi = document.createElement("input"); fi.type = "file"; fi.accept = "image/*"; fi.style.display = "none"; up.appendChild(fi);
  fi.onchange = () => { const f = fi.files?.[0]; if (!f) return; const img = new Image(); img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); const sz = Math.min(img.width, img.height); x.drawImage(img, (img.width - sz) / 2, (img.height - sz) / 2, sz, sz, 0, 0, 32, 32); URL.revokeObjectURL(img.src); set(c.toDataURL("image/png")); }; img.onerror = () => modMsg(_L("⚠ 這張圖讀不出來")); img.src = URL.createObjectURL(f); };
  const no = document.createElement("button"); no.className = "big2"; no.textContent = _L("取消"); no.onclick = () => { P.style.display = "none"; };
  row.appendChild(up); row.appendChild(no); I.appendChild(row);
}
// 分享連結打開時：模組名字、作者（頭像）、簡介、遊玩數據，再問要不要試玩
function modInvite(mid, j) {
  modEl(); const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = _L`<h3>🧩 ${modText(j.mod.name, 16)}</h3><p class="who">${j.author ? _L`${avImg(j.authorAv || "p:player", 32)} 作者 ${modText(j.author, 12)}` : _L("作者還沒取名字")}</p>${j.mod.desc ? `<p>${modText(j.mod.desc, 40)}</p>` : ""}<p class="who">📊 ${j.plays ? modStatsTxt(j) : _L("還沒有人玩過，你是第一個！")}</p><p class="who">玩家用積木做的模組。試玩不會拿到結晶、也不算成就。</p>`;
  { /* 12-04 玩法說明：規則白話化 */ const box = document.createElement("div"); box.style.cssText = "background:#1d221c;border:2px solid #4a5a3a;padding:6px 8px;margin:6px 0;font-size:14px;line-height:1.5";
    const h = document.createElement("b"); h.textContent = _L("📜 玩法（這個模組會發生的事）"); box.appendChild(h);
    const lines = [modWeaponTxt(j.mod.weapon), ...(j.mod.rules || []).map(modRuleTxt)].filter(Boolean);
    for (const s of lines.slice(0, 13)) { const d = document.createElement("div"); d.textContent = "・" + s; box.appendChild(d); }
    const tip = document.createElement("div"); tip.className = "who"; tip.textContent = _L("打的時候，規則一觸發，畫面上方會用小字說是哪一條。"); box.appendChild(tip); I.appendChild(box); }
  const row = document.createElement("div"); row.className = "mrow";
  const go = document.createElement("button"); go.className = "big2"; go.textContent = _L("▶ 試玩"); go.onclick = () => { P.style.display = "none"; if (NET.role) { alert(_L("⚠ 連線房間裡不能測試模組，先離開房間再測")); return; } MODS.curId = mid; modStart(j.mod); };
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = _L("不用了"); no.onclick = () => { P.style.display = "none"; };
  const rp = document.createElement("button"); rp.className = "mbtn"; rp.textContent = _L("🚩 檢舉"); rp.onclick = () => modReport(mid);
  row.appendChild(go); row.appendChild(no); row.appendChild(rp); I.appendChild(row);
}
// 12-04 檢舉：選原因＋補充一句 → 伺服器先把模組隱藏、通知管理員
function modReport(mid) {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = _L`<h3>🚩 檢舉這個模組</h3><p class="who">送出後這個模組會先隱藏，管理員看過再決定刪掉或恢復。</p>`;
  const why = { nsfw: _L("不雅／色情"), ip: _L("侵權（用了別人的作品）"), hate: _L("歧視／霸凌"), spam: _L("廣告／洗版"), other: _L("其他") };
  for (const [k, v] of Object.entries(why)) { const b = document.createElement("button"); b.className = "blk cd"; b.textContent = v; b.onclick = () => { const note = prompt(_L("想補充說明嗎？（可以不填，最多 100 字）")) || ""; modApi("mod/report", { id: mid, why: k, text: note.slice(0, 100) }).then(() => { I.innerHTML = _L`<h3>✓ 收到了</h3><p class="who">謝謝你，管理員會盡快處理。</p>`; setTimeout(() => { P.style.display = "none"; }, 1800); }).catch((e) => alert("⚠ " + e.message)); }; I.appendChild(b); }
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = _L("取消"); no.onclick = () => { P.style.display = "none"; }; I.appendChild(no);
}
// 12-04 P0：「我的模組」：列出這組邀請碼存過的模組（伺服器 mod/list），點了就打開繼續改；也可以開一個新的
async function modMine() {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block"; I.innerHTML = _L`<h3>📂 我的模組</h3><p class="who">讀取中…</p>`;
  let L = []; try { L = (await modApi("mod/list", { code: MODS.code })).mods || []; } catch (e) { I.innerHTML = _L`<h3>📂 我的模組</h3><p class="who">⚠ ${modText(e.message, 60)}</p>`; }
  I.innerHTML = _L`<h3>📂 我的模組</h3><p class="who">${L.length ? _L("點一個繼續改（現在編輯器裡沒存的改動會被換掉）") : _L("還沒有存到伺服器的模組。做好之後按「☁ 存到伺服器」就會出現在這裡。")}</p>`;
  for (const x of L) {
    const b = document.createElement("button"); b.className = "blk ac"; const cur = x.id === MODS.curId;
    b.textContent = _L`${cur ? "✎ " : ""}${modText(x.name, 16) || _L("未命名模組")}　第 ${x.ver} 版・${x.players || 0} 人玩過${cur ? _L("（現在開著的）") : ""}${x.hidden ? _L("　🚩 被檢舉，暫時隱藏") : ""}`;
    b.onclick = async () => { try { const g = await modApi("mod/get", { id: x.id, code: MODS.code }); MODS.cur = g.mod; MODS.curId = x.id; P.style.display = "none"; modRender(); modMsg(_L`📂 已打開「${g.mod.name}」（編號 ${x.id}）`); } catch (e) { modMsg("⚠ " + e.message); } };
    I.appendChild(b);
  }
  const row = document.createElement("div"); row.className = "mrow";
  const nw = document.createElement("button"); nw.className = "big2"; nw.textContent = _L("＋ 開一個新模組"); nw.onclick = () => { if (!confirm(_L("開新模組？現在編輯器裡的內容如果還沒存到伺服器會不見。"))) return; MODS.cur = JSON.parse(JSON.stringify(MOD_TEMPLATES[0])); MODS.curId = ""; P.style.display = "none"; modRender(); modMsg(_L("已開一個新模組（從「火球 Boss」範本開始）")); };
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = _L("關閉"); no.onclick = () => { P.style.display = "none"; };
  row.appendChild(nw); row.appendChild(no); I.appendChild(row);
}
// 12-04 教學影片：6 段短片（自動重複播放），字幕跟著遊戲語言；面板裡可以切換段落、上一段／下一段
const MOD_TUT = [[_L("先玩一個範本"), 17], [_L("規則：當／如果／就"), 30], [_L("數字跟著變、分支"), 22], [_L("自訂武器"), 33], [_L("存檔、我的模組、分享"), 23], [_L("電腦版拖拉積木"), 13]];
function modTutorial(i) {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block"; i = Math.max(0, Math.min(MOD_TUT.length - 1, i));
  const lang = LANG === "en" ? "en" : "zh", n = i + 1;
  I.innerHTML = _L`<h3>📺 教學影片 ${n}／${MOD_TUT.length}：${i18nAny(MOD_TUT[i][0])}</h3>`;
  const v = document.createElement("video"); v.src = `tut/ch${n}.mp4`; v.poster = `tut/ch${n}.jpg`; v.loop = true; v.muted = true; v.autoplay = true; v.controls = true; v.playsInline = true; v.preload = "auto"; v.style.cssText = "width:100%;max-height:60vh;background:#000;display:block";
  const tr = document.createElement("track"); tr.kind = "subtitles"; tr.srclang = lang; tr.src = `tut/ch${n}.${lang}.vtt`; tr.default = true; v.appendChild(tr);
  v.addEventListener("loadedmetadata", () => { for (const q of v.textTracks) q.mode = "showing"; });
  I.appendChild(v); v.play?.().catch(() => { });
  const row = document.createElement("div"); row.className = "mrow"; row.style.flexWrap = "wrap";
  const nav = (txt, j, cls = "mbtn") => { const b = document.createElement("button"); b.className = cls; b.textContent = txt; b.onclick = () => modTutorial(j); row.appendChild(b); };
  if (i > 0) nav(_L("◀ 上一段"), i - 1); if (i < MOD_TUT.length - 1) nav(_L("下一段 ▶"), i + 1, "big2");
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = _L("關閉"); no.onclick = () => { v.pause(); P.style.display = "none"; }; row.appendChild(no); I.appendChild(row);
  const list = document.createElement("div"); list.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:10px";
  MOD_TUT.forEach(([name, sec], j) => { const b = document.createElement("button"); b.className = "mbtn"; b.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:2px;width:118px;${j === i ? "outline:3px solid #ffd25a" : ""}`; const img = document.createElement("img"); img.src = `tut/ch${j + 1}.jpg`; img.style.cssText = "width:110px;aspect-ratio:16/9;object-fit:cover"; const s = document.createElement("small"); s.textContent = _L`${j + 1}. ${i18nAny(name)}（${sec} 秒）`; b.appendChild(img); b.appendChild(s); b.onclick = () => modTutorial(j); list.appendChild(b); });
  I.appendChild(list);
}
function modWant() {
  const t = prompt(_L("你想做但現在的積木做不到的是什麼？（會傳給開發者，最多 200 字）")); if (!t) return;
  modApi("mod/want", { code: MODS.code, text: String(t).slice(0, 200) }).then(() => modMsg(_L("💡 收到了，謝謝！"))).catch((e) => modMsg("⚠ " + e.message));
}
function modCode() {
  const c = (prompt(_L("請輸入封閉測試邀請碼（例：ABYS-7K2M）")) || "").trim().toUpperCase(); if (!c) return false;
  modApi("mod/code", { code: c }).then(() => { MODS.code = c; prefSet("abyss_mod_code", c); modMsg(_L("✓ 邀請碼正確，可以開始做模組了")); if (!MODS.el || MODS.el.style.display !== "block") modOpen(); }).catch((e) => alert("⚠ " + e.message));
  return true;
}
function modOpen() {
  if (!MODS.code) { modCode(); return; }
  let restored = false;
  if (!MODS.cur) { const d = modDraftLoad(); if (d) { MODS.cur = d.mod; MODS.curId = d.id; restored = true; } else MODS.cur = JSON.parse(JSON.stringify(MOD_TEMPLATES[0])); }
  modEl().style.display = "block"; modRender(); modWhoLoad();
  if (!restored && !prefGet("abyss_mod_tut_hint")) { try { prefSet("abyss_mod_tut_hint", "1"); } catch { } modMsg(_L("📺 第一次做模組？右上角「教學影片」有 6 段短片，忘了隨時可以回來看")); }
  if (restored) modMsg(_L`↩ 已恢復上次的草稿「${MODS.cur.name}」${MODS.curId ? _L`（編號 ${MODS.curId}）` : _L("（還沒存到伺服器）")}`);
}
// 大廳入口（只有封閉測試網址看得到）＋分享連結 ?mod=<id>（沒有邀請碼也能直接試玩，不能進編輯器；分享按鈕第 2 天做）
if (MOD_BETA) {
  const add = () => { const lob = $("lobby"); if (!lob || $("bMod")) return; const b = document.createElement("button"); b.className = "big"; b.id = "bMod"; b.textContent = _L("🧩 積木模組（封閉測試）"); b.style.background = "linear-gradient(180deg,#c89aff,#7a4ad0)"; b.onclick = modOpen; const st = $("bStart"); st?.parentNode?.insertBefore(b, st.nextSibling); };
  add(); setTimeout(add, 500);
  const mid = new URLSearchParams(location.search).get("mod");
  if (mid && /^[a-z0-9]{6,12}$/.test(mid)) setTimeout(() => modApi("mod/get", { id: mid }).then((j) => modInvite(mid, j)).catch((e) => { if (/\u96b1\u85cf/.test(e.message)) alert("🚩 " + e.message); }), 1200);
}
// ---------------------------------------------------------------- 12-03 電腦版拖拉積木（學 Scratch；主人＋朋友：先讓一般玩家用手機卡片，進階的人用這個）
// 用 Blockly 13.5（Apache-2.0，vendor/blockly，Scratch 風格外觀 zelos）。積木直接從 16_mods 的積木表 MB 自動產生，
// 產出跟手機卡片同一份模組 JSON（再過一次 modValidate）。Blockly 只有打開這個編輯器時才載入（約 700KB）。
// 對應：帽子積木＝一條規則（誰／事件，可接「如果」條件）；C 形＝如果／否則、重複 N 次；六角＝條件（且／或／不是）；圓角＝數值（變數、＋−×÷）。
const BK = { loaded: false, ws: null, el: null };
const BC = { ev: "#ffbf00", cond: "#5cb1d6", act: "#9966ff", ctrl: "#ffab19", num: "#59c059" };
function bkLoad() {
  if (BK.loaded) return Promise.resolve();
  const add = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error(_L("載入失敗：") + src)); document.head.appendChild(s); });
  const lang = document.documentElement.lang === "en" ? "en" : "zh-hant";
  return add("vendor/blockly/blockly_compressed.js").then(() => add(`vendor/blockly/msg/${lang}.js`)).then(() => { bkDefine(); BK.loaded = true; });
}
// 把積木表的「{參數}」中文樣板換成 Blockly 的 %1 %2 …；數字參數＝可以接數值積木的插槽，選項＝下拉，文字＝輸入框
function bkSpec(def) {
  const args = []; let i = 0;
  const msg = def.zh.replace(/\{(\w+)\}/g, (_, k) => {
    const p = def.p.find((q) => q.k === k); if (!p) return "";
    i++;
    if (p.t === "s") args.push({ type: "field_dropdown", name: k, options: Object.entries(p.o).map(([v, l]) => [String(l), v]) });
    else if (p.t === "t") args.push({ type: "field_input", name: k, text: String(p.d) });
    else args.push({ type: "input_value", name: k, check: "Number" });
    return "%" + i;
  });
  let extra = "";   /* 樣板沒寫到的參數（例如彈幕的速度、傷害）接在後面，前面加名稱 */
  for (const p of def.p) if (!def.zh.includes("{" + p.k + "}")) { i++; extra += ` ${MOD_PN[p.k] ?? p.k} %${i}`; args.push(p.t === "s" ? { type: "field_dropdown", name: p.k, options: Object.entries(p.o).map(([v, l]) => [String(l), v]) } : { type: "input_value", name: p.k, check: "Number" }); }
  return { msg: msg + extra, args };
}
function bkDefine() {
  const B = /** @type {any} */ (window).Blockly, defs = [];
  // 規則（帽子）：誰＋事件＋（可選）如果
  for (const [id, def] of Object.entries(MB.ev)) {
    const { msg, args } = bkSpec(def), n = args.length;
    const who = { type: "field_dropdown", name: "WHO", options: def.only === "player" ? [[_L("🧙 玩家"), "player"]] : [["👑 Boss", "boss"], [_L("🧙 玩家"), "player"]] };
    defs.push({ type: "ev_" + id, message0: `%${n + 1} ${_L("當")} ${msg}`, args0: [...args, who], message1: `${_L("如果")} %1`, args1: [{ type: "input_value", name: "IF", check: "Boolean" }], message2: `${_L("就")} %1`, args2: [{ type: "input_statement", name: "DO" }], colour: BC.ev, tooltip: _L("一條規則：這件事發生時，條件成立就做下面的行為") });
  }
  for (const [id, def] of Object.entries(MB.cond)) { const { msg, args } = bkSpec(def); defs.push({ type: "cond_" + id, message0: msg, args0: args, output: "Boolean", colour: BC.cond }); }
  defs.push({ type: "c_and", message0: `%1 ${_L("且")} %2`, args0: [{ type: "input_value", name: "A", check: "Boolean" }, { type: "input_value", name: "B", check: "Boolean" }], inputsInline: true, output: "Boolean", colour: BC.cond });
  defs.push({ type: "c_or", message0: `%1 ${_L("或")} %2`, args0: [{ type: "input_value", name: "A", check: "Boolean" }, { type: "input_value", name: "B", check: "Boolean" }], inputsInline: true, output: "Boolean", colour: BC.cond });
  defs.push({ type: "c_not", message0: `${_L("不是")} %1`, args0: [{ type: "input_value", name: "A", check: "Boolean" }], output: "Boolean", colour: BC.cond });
  for (const [id, def] of Object.entries(MB.act)) { const { msg, args } = bkSpec(def); defs.push({ type: "act_" + id, message0: msg, args0: args, inputsInline: true, previousStatement: null, nextStatement: null, colour: id === "wait" || id === "flag" || id === "cset" ? BC.ctrl : BC.act }); }
  defs.push({ type: "x_if", message0: `${_L("如果")} %1 ${_L("那麼")}`, args0: [{ type: "input_value", name: "IF", check: "Boolean" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], message2: `${_L("否則")}`, message3: "%1", args3: [{ type: "input_statement", name: "ELSE" }], previousStatement: null, nextStatement: null, colour: BC.ctrl });
  defs.push({ type: "x_repeat", message0: `${_L("重複")} %1 ${_L("次")}`, args0: [{ type: "input_value", name: "N", check: "Number" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], previousStatement: null, nextStatement: null, colour: BC.ctrl });
  defs.push({ type: "n_num", message0: "%1", args0: [{ type: "field_number", name: "N", value: 0 }], output: "Number", colour: BC.num });
  defs.push({ type: "n_var", message0: "%1", args0: [{ type: "field_dropdown", name: "V", options: Object.entries(MOD_VARS).map(([v, l]) => [String(l), v]) }], output: "Number", colour: "#ff8c1a" });
  defs.push({ type: "n_op", message0: "%1 %2 %3", args0: [{ type: "input_value", name: "A", check: "Number" }, { type: "field_dropdown", name: "OP", options: [["+", "+"], ["−", "-"], ["×", "*"], ["÷", "/"]] }, { type: "input_value", name: "B", check: "Number" }], inputsInline: true, output: "Number", colour: BC.num });
  B.defineBlocksWithJsonArray(defs);
}
// 工具箱（左邊分類，跟 Scratch 一樣用顏色分）
function bkToolbox() {
  const num = (v) => ({ shadow: { type: "n_num", fields: { N: v } } });
  const withNums = (tbl, pre, id) => { const def = tbl[id], inputs = {}; for (const p of def.p) if (p.t === "n") inputs[p.k] = num(p.d); return { kind: "block", type: pre + id, inputs }; };
  return { kind: "categoryToolbox", contents: [
    { kind: "category", name: _L("事件"), colour: BC.ev, contents: Object.keys(MB.ev).map((id) => withNums(MB.ev, "ev_", id)) },
    { kind: "category", name: _L("行為"), colour: BC.act, contents: Object.keys(MB.act).filter((id) => !["wait", "flag", "cset"].includes(id)).map((id) => withNums(MB.act, "act_", id)) },
    { kind: "category", name: _L("控制"), colour: BC.ctrl, contents: [{ kind: "block", type: "x_if" }, { kind: "block", type: "x_repeat", inputs: { N: num(3) } }, withNums(MB.act, "act_", "wait"), withNums(MB.act, "act_", "flag"), withNums(MB.act, "act_", "cset")] },
    { kind: "category", name: _L("條件"), colour: BC.cond, contents: [...Object.keys(MB.cond).map((id) => withNums(MB.cond, "cond_", id)), { kind: "block", type: "c_and" }, { kind: "block", type: "c_or" }, { kind: "block", type: "c_not" }] },
    { kind: "category", name: _L("數值"), colour: BC.num, contents: [{ kind: "block", type: "n_num" }, { kind: "block", type: "n_var" }, { kind: "block", type: "n_op", inputs: { A: num(1), B: num(1) } }] },
  ] };
}
// ---- 模組 JSON → Blockly 積木
function bkNumState(v) {
  if (v && typeof v === "object") {
    if (v.op) return { block: { type: "n_op", fields: { OP: v.op }, inputs: { A: bkNumState(v.a), B: bkNumState(v.b) } } };
    const varB = { block: { type: "n_var", fields: { V: v.v } } }, k = v.k ?? 1, b = v.b ?? 0;   // 舊格式 b＋k×變數 → 算式積木
    const mul = k === 1 ? varB : { block: { type: "n_op", fields: { OP: "*" }, inputs: { A: { shadow: { type: "n_num", fields: { N: k } } }, B: varB } } };
    return b ? { block: { type: "n_op", fields: { OP: "+" }, inputs: { A: { shadow: { type: "n_num", fields: { N: b } } }, B: mul } } } : mul;
  }
  return { shadow: { type: "n_num", fields: { N: Number(v) || 0 } } };
}
function bkBlockState(tbl, pre, key, o) {
  const id = o[key], def = tbl[id]; if (!def) return null;
  const fields = {}, inputs = {};
  for (const p of def.p) { if (p.t === "n") inputs[p.k] = bkNumState(o[p.k] ?? p.d); else fields[p.k] = o[p.k] ?? p.d; }
  return { type: pre + id, fields, inputs };
}
function bkCondState(c) {
  let s = c.c === "any" ? (c.of ?? []).map((x) => bkCondState(x)).reduce((a, b) => (a ? { type: "c_or", inputs: { A: { block: a }, B: { block: b } } } : b), null) : bkBlockState(MB.cond, "cond_", "c", c);
  if (c.neg && s) s = { type: "c_not", inputs: { A: { block: s } } };
  return s;
}
function bkAnd(list) { return list.map(bkCondState).filter(Boolean).reduce((a, b) => (a ? { type: "c_and", inputs: { A: { block: a }, B: { block: b } } } : b), null); }
function bkStack(list) {
  /** @type {any} */ let first = null; /** @type {any} */ let cur = null;
  for (const a of list ?? []) {
    /** @type {any} */ let s;
    if (a.a === "if") { s = { type: "x_if", inputs: {} }; const c = bkAnd(a.if ?? []); if (c) s.inputs.IF = { block: c }; const d = bkStack(a.do), e = bkStack(a.else); if (d) s.inputs.DO = { block: d }; if (e) s.inputs.ELSE = { block: e }; }
    else if (a.a === "repeat") { s = { type: "x_repeat", inputs: { N: bkNumState(a.n) } }; const d = bkStack(a.do); if (d) s.inputs.DO = { block: d }; }
    else s = bkBlockState(MB.act, "act_", "a", a);
    if (!s) continue;
    if (!first) first = s; else cur.next = { block: s };
    cur = s;
  }
  return first;
}
function bkFromMod(m) {
  const blocks = m.rules.map((r, i) => { const s = bkBlockState(MB.ev, "ev_", "e", r.on); if (!s) return null; s.fields.WHO = r.who; s.x = 20; s.y = 20 + i * 260; const c = bkAnd(r.if ?? []); if (c) s.inputs.IF = { block: c }; const d = bkStack(r.do); if (d) s.inputs.DO = { block: d }; return s; }).filter(Boolean);
  return { blocks: { languageVersion: 0, blocks } };
}
// ---- Blockly 積木 → 模組 JSON（之後再過 modValidate；結構超過限制的地方記在 warn）
function bkNum(b) {
  if (!b) return 0;
  if (b.type === "n_num") return Number(b.getFieldValue("N")) || 0;
  if (b.type === "n_var") return { v: b.getFieldValue("V"), k: 1, b: 0 };
  if (b.type === "n_op") return bkSimplify({ op: b.getFieldValue("OP"), a: bkNum(b.getInputTargetBlock("A")), b: bkNum(b.getInputTargetBlock("B")) });
  return 0;
}
// 12-04 測試發現：「基本值＋倍數×變數」轉成積木再轉回來會變成算式，手機卡片就不能再用滑桿改 → 認得這兩種形狀就轉回 { v, k, b }
function bkSimplify(o) {
  const isV = (x) => x && typeof x === "object" && x.v && !x.op && (x.k ?? 1) === 1 && !x.b, num = (x) => typeof x === "number";
  const kv = (x) => x && typeof x === "object" && x.v && !x.op && !x.b ? { v: x.v, k: x.k ?? 1 } : x?.op === "*" && num(x.a) && isV(x.b) ? { v: x.b.v, k: x.a } : x?.op === "*" && isV(x.a) && num(x.b) ? { v: x.a.v, k: x.b } : null;
  if (o.op === "*") { const t = kv(o); if (t) return { v: t.v, k: t.k, b: 0 }; }
  if (o.op === "+") { const L = num(o.a) ? kv(o.b) : num(o.b) ? kv(o.a) : null; if (L) return { v: L.v, k: L.k, b: num(o.a) ? o.a : o.b }; }
  return o;
}
function bkFields(b, def, key, id) { const o = { [key]: id }; for (const p of def.p) o[p.k] = p.t === "n" ? bkNum(b.getInputTargetBlock(p.k)) : b.getFieldValue(p.k); return o; }
function bkConds(b, warn) {   // 回傳「全部成立」的條件清單（且＝攤平；或＝any；不是＝neg）
  if (!b) return [];
  if (b.type === "c_and") return [...bkConds(b.getInputTargetBlock("A"), warn), ...bkConds(b.getInputTargetBlock("B"), warn)];
  if (b.type === "c_not") { const x = bkConds(b.getInputTargetBlock("A"), warn); if (x.length !== 1) { warn.push(_L("「不是」裡面只能放一個條件")); return x; } return [{ ...x[0], neg: !x[0].neg }]; }
  if (b.type === "c_or") { const of = [...bkConds(b.getInputTargetBlock("A"), warn), ...bkConds(b.getInputTargetBlock("B"), warn)].flatMap((x) => (x.c === "any" && !x.neg ? x.of : [x])); if (of.some((x) => x.c === "any")) warn.push(_L("「或」裡面不能再放「不是（…或…）」")); return [{ c: "any", of: of.filter((x) => x.c !== "any") }]; }
  const id = b.type.replace(/^cond_/, ""); return MB.cond[id] ? [bkFields(b, MB.cond[id], "c", id)] : [];
}
function bkActs(b, warn, depth) {
  const out = [];
  for (; b; b = b.getNextBlock()) {
    if (b.type === "x_if" || b.type === "x_repeat") {
      if (depth > 0) { warn.push(_L("分支／重複裡面不能再放分支或重複（手機也要能改），裡面那個先略過")); continue; }
      if (b.type === "x_if") out.push({ a: "if", if: bkConds(b.getInputTargetBlock("IF"), warn), do: bkActs(b.getInputTargetBlock("DO"), warn, 1), else: bkActs(b.getInputTargetBlock("ELSE"), warn, 1) });
      else out.push({ a: "repeat", n: bkNum(b.getInputTargetBlock("N")), do: bkActs(b.getInputTargetBlock("DO"), warn, 1) });
      continue;
    }
    const id = b.type.replace(/^act_/, ""); if (MB.act[id]) out.push(bkFields(b, MB.act[id], "a", id));
  }
  return out;
}
function bkToMod() {
  const warn = [], m = MODS.cur, rules = [];
  const tops = BK.ws.getTopBlocks(true).filter((b) => b.type.startsWith("ev_"));
  if (BK.ws.getTopBlocks(false).some((b) => !b.type.startsWith("ev_"))) warn.push(_L("有積木沒有接在任何「當…」下面，不會生效"));
  for (const b of tops) { const id = b.type.replace(/^ev_/, ""); rules.push({ who: b.getFieldValue("WHO"), on: bkFields(b, MB.ev[id], "e", id), if: bkConds(b.getInputTargetBlock("IF"), warn), do: bkActs(b.getInputTargetBlock("DO"), warn, 0) }); }
  const { mod, warn: w2 } = modValidate({ ...m, rules });
  return { mod, warn: [...warn, ...w2] };
}
// 12-04 學 Blockly 官方做法：拖的當下就在積木上掛 ⚠ 警告（超過上限、巢狀、沒接上），不用等套用／存檔才被默默略過
function bkCheck() {
  const ws = BK.ws; if (!ws) return 0;
  const W = new Map(), add = (b, t) => { if (!W.has(b)) W.set(b, []); W.get(b).push(t); };
  const chain = (b) => { const L = []; for (; b; b = b.getNextBlock()) L.push(b); return L; };
  const leaves = (b) => !b ? 0 : b.type === "c_and" || b.type === "c_or" ? leaves(b.getInputTargetBlock("A")) + leaves(b.getInputTargetBlock("B")) : b.type === "c_not" ? leaves(b.getInputTargetBlock("A")) : 1;
  const ctl = (b) => b.type === "x_if" || b.type === "x_repeat";
  let nRule = 0;
  for (const t of ws.getTopBlocks(true)) {
    if (!t.type.startsWith("ev_")) { add(t, _L("沒有接在任何「當…」下面，不會生效")); continue; }
    if (++nRule > MOD_LIM.rules) add(t, _L`規則最多 ${MOD_LIM.rules} 條，這條會被略過`);
    if (leaves(t.getInputTargetBlock("IF")) > MOD_LIM.conds) add(t, _L`條件最多 ${MOD_LIM.conds} 個，多的會被略過`);
    const L = chain(t.getInputTargetBlock("DO"));
    if (!L.length) add(t, _L("「就」下面還沒有行為，這條不會生效"));
    if (L.length > MOD_LIM.acts) add(t, _L`「就」下面最多 ${MOD_LIM.acts} 個積木（如果、重複各算 1 個），第 ${MOD_LIM.acts + 1} 個起會被略過`);
    if (L.filter(ctl).length > MOD_LIM.branches) add(t, _L`每條規則最多 ${MOD_LIM.branches} 個如果／重複`);
    for (const b of L.filter(ctl)) {
      if (b.type === "x_if" && leaves(b.getInputTargetBlock("IF")) > MOD_LIM.conds) add(b, _L`條件最多 ${MOD_LIM.conds} 個`);
      for (const k of b.type === "x_if" ? ["DO", "ELSE"] : ["DO"]) {
        const I = chain(b.getInputTargetBlock(k));
        if (I.length > MOD_LIM.acts) add(b, _L`裡面最多 ${MOD_LIM.acts} 個積木，多的會被略過`);
        for (const x of I) if (ctl(x)) add(x, _L("如果／重複裡面不能再放如果或重複（手機也要能改），這個會被略過"));
      }
    }
  }
  for (const b of ws.getAllBlocks(false)) {
    if (b.type === "c_not" && b.getInputTargetBlock("A")?.type === "c_and") add(b, _L("「不是」裡面只能放一個條件（或用「或」）"));
    const w = W.get(b); b.setWarningText(w ? "⚠ " + w.join("\n⚠ ") : null);
  }
  const bad = W.size;
  $("bkMsg").textContent = bad ? _L`⚠ 有 ${bad} 個積木有問題，點積木上的 ⚠ 看原因（規則 ${nRule}/${MOD_LIM.rules}）` : _L`規則 ${nRule}/${MOD_LIM.rules}。從左邊拖積木出來；改好按「套用回卡片」或直接「進測試房間」。`;
  return bad;
}
// ---- 畫面
function bkOpen() {
  modSync();
  if (!BK.el) {
    const d = document.createElement("div"); d.id = "modBk";
    d.style.cssText = "position:fixed;inset:0;z-index:80;background:#111;display:flex;flex-direction:column;font-family:Cubic11,'Noto Sans TC',sans-serif";
    d.innerHTML = `<div style="display:flex;gap:8px;align-items:center;padding:6px 10px;background:#1d221c;border-bottom:3px solid #4a5a3a;flex-wrap:wrap"><b style="color:#f3e9d2" id="bkTitle"></b><button class="mbtn" id="bkApply"></button><button class="mbtn" id="bkTest"></button><button class="mbtn" id="bkClose"></button><span id="bkMsg" style="color:#ffd25a;font-size:14px"></span></div><div id="bkArea" style="flex:1;position:relative"></div>`;
    document.body.appendChild(d); BK.el = d;
    $("bkTitle").textContent = _L("🧩 拖拉積木（Scratch 風格）"); $("bkApply").textContent = _L("✓ 套用回卡片"); $("bkTest").textContent = _L("▶ 進測試房間"); $("bkClose").textContent = _L("✕ 不套用");
    $("bkClose").onclick = () => { d.style.display = "none"; };
    const apply = () => { const { mod, warn } = bkToMod(); MODS.cur = mod; MODS.curId = MODS.curId || ""; modRender(); modMsg(_L`🧩 已從拖拉積木套用（${mod.rules.length} 條規則）${warn.length ? _L("　⚠ ") + warn[0] : ""}`); return { mod, warn }; };
    $("bkApply").onclick = () => { apply(); d.style.display = "none"; };
    $("bkTest").onclick = () => { if (NET.role) { $("bkMsg").textContent = _L("⚠ 連線房間裡不能測試模組，先離開房間再測"); return; } const { mod } = apply(); if (!mod.rules.length) { $("bkMsg").textContent = _L("⚠ 還沒有可以用的規則"); return; } d.style.display = "none"; const ed = $("modEd"); if (ed) ed.style.display = "none"; modStart(mod, true); };
  }
  BK.el.style.display = "flex"; $("bkMsg").textContent = _L("載入中…");
  bkLoad().then(() => {
    const B = /** @type {any} */ (window).Blockly;
    if (!BK.ws) {
      BK.ws = B.inject("bkArea", { toolbox: bkToolbox(), renderer: "zelos", trashcan: true, zoom: { controls: true, wheel: true, startScale: 0.75 }, grid: { spacing: 24, length: 2, colour: "#2a2f2a", snap: true }, move: { scrollbars: true, drag: true, wheel: true } });
      let tm = 0; BK.ws.addChangeListener((e) => { if (e.isUiEvent) return; clearTimeout(tm); tm = setTimeout(bkCheck, 150); });   /* 12-04 拖完就檢查 */
    }
    BK.ws.clear(); B.serialization.workspaces.load(bkFromMod(MODS.cur), BK.ws); BK.ws.cleanUp();   /* 規則由上往下排整齊，不會疊在一起 */
    bkCheck();
    B.svgResize(BK.ws);
  }).catch((e) => { $("bkMsg").textContent = "⚠ " + e.message; });
}
// 編輯器上的入口按鈕（電腦才顯示；手機太小不好拖）
function bkButton() {
  if (isTouch || $("modBkBtn")) return; const row = $("modExp")?.parentElement; if (!row) return;
  const b = document.createElement("button"); b.className = "mbtn"; b.id = "modBkBtn"; b.textContent = _L("🖥 拖拉積木（Scratch 風格）"); b.onclick = bkOpen; row.appendChild(b);
}
// 12-06 主人：大廳改成可以走動的「大廳廣場」——找 NPC 選難度、職業（左右滑動）、神器商店、永久升級，走進傳送門出發。所有買賣都走原本的程式（帳號伺服器照樣檢查）。
// 12-18 主人：左右門通「田園」「工坊」。R2（同日）：三間房照主人定案的 R0 概念圖（plans/r0/）重畫——家具用 R1 像素貼圖（art/claude/hub/，產生器 art/claude_src/hub_furniture_1218.py），
//   房間比畫面大、鏡頭跟著角色捲；畫法分層：地板牆壁烘一張 → 家具＋角色依腳的 y 排序 → 光影（乘法＋加光，概念圖同一套光源）→ 發光物件、牌子。
//   座標：家具、光源、烘圖用「原生像素」（概念圖的座標，跟 R0 產生器 tools/concept_r0.py 對得起來），遊戲座標＝原生 ×2。
const HUB = { on: false, menu: false, x: 480, y: 470, face: 1, moving: false, modal: /** @type {any} */ (null), near: /** @type {any} */ (null), tgt: /** @type {any} */ (null), inPortal: false, parts: /** @type {any[]} */ ([]), ci: 0, buyArm: "", ui: /** @type {any} */ (null), back: /** @type {any[]} */ ([]), room: "main", fade: 0, bgs: /** @type {any} */ ({}), camX: 0, camY: 0, farmRe: /** @type {any} */ (null), toast: /** @type {any} */ (null), busy: false, giftTry: false };
HUB.on = true; try { if (new URLSearchParams(location.search).has("nohub")) HUB.on = false; } catch { }   // 12-06 主人：大廳廣場上正式版（網址加 ?nohub 可以看舊的按鈕大廳）
// 房間：w／h 遊戲座標；doorY 門洞中心；L／R＝[通到哪, 進去後的 x, y]；amb 環境光
const HUB_ROOMS = /** @type {any} */ ({
  main: { w: 960, h: 560, doorY: 284, ymin: 142, ymax: 506, amb: [0.65, 0.75, 0.76], L: ["farm", 1280, 332], R: ["work", 80, 332], D: ["hall", 640, 162], dx: 480 },
  hall: { w: 1280, h: 560, doorY: -999, ymin: 142, ymax: 506, amb: [0.60, 0.68, 0.74], U: ["main", 480, 500], ux: 640 },   // 12-18 主人：大廳下面的成就展示廳（D／U＝下／上的門，dx／ux 門的 x）
  farm: { w: 1360, h: 560, doorY: 332, ymin: 180, ymax: 506, amb: [0.58, 0.66, 0.7], R: ["main", 80, 284] },
  work: { w: 1360, h: 560, doorY: 332, ymin: 142, ymax: 506, amb: [0.6, 0.52, 0.5], L: ["main", 880, 284] },
});
const HUB_DOOR_H = 44;
const PORTAL = { x: 480, y: 150 };   // 走到 (480, 190)＝入口下的魔法陣就出發
// NPC：遊戲座標；sy＝牌子的位置；ny＝站哪裡算靠近（櫃台後面的莫格）；furn＝本身是家具（布告欄、附魔台、衣櫃），不畫村民、不擋路（家具自己有碰撞）
const NPCS = /** @type {any[]} */ ([
  { id: "diff", x: 196, y: 212, sy: 176, spr: 1, name: _L("守門人 歐恩"), role: _L("⚔ 難度"), col: "#ff9a6a", r: 18 },
  { id: "char", x: 220, y: 452, sy: 408, spr: 5, name: _L("教官 薇拉"), role: _L("🎭 職業"), col: "#7ad0ff", r: 18 },
  { id: "art", x: 748, y: 216, ny: 292, sy: 184, spr: 2, name: _L("古董商 莫格"), role: _L("✦ 神器"), col: "#ff6a6a", r: 18 },
  { id: "up", x: 872, y: 444, sy: 408, spr: 4, name: _L("鍛造師 巴頓"), role: _L("💎 永久升級"), col: "#ffd25a", r: 18, flip: true },
  { id: "more", x: 322, y: 152, sy: 76, name: _L("布告欄"), role: _L("📜 更多"), col: "#e8dcb0", furn: true },
  { id: "ench", x: 300, y: 304, sy: 222, name: _L("附魔台"), role: _L("✨ 附魔"), col: "#c89aff", furn: true },   // 12-13 附魔台
  { id: "armor", x: 630, y: 158, sy: 58, name: _L("衣櫃"), role: _L("🛡 盔甲"), col: "#9ae4ff", furn: true },   // 12-13 主人：三套大關盔甲（04a_armor）放衣櫃
]);
// 12-07 主人：流浪商人（不做每日簽到，改成每天換貨；資料在 data.js merchant）
const MERCH_ON = true;
const SHOP_NPC = { id: "shop", x: 664, y: 468, sy: 432, spr: 6, name: _L("流浪商人 鈴"), role: _L("🧳 今日的貨"), col: "#8affc8", r: 18 };
if (MERCH_ON) NPCS.push(SHOP_NPC);
const merchSeen = () => { try { return localStorage.getItem("abyss_merch_seen") === merchDay(); } catch { return true; } };
const HUB_GARD = { id: "gard", x: 624, y: 316, sy: 280, spr: 7, name: _L("種田教學"), role: _L("🌱 園丁"), col: "#8af0a0", r: 18 };
const HUB_CRAFT = { id: "craft", x: 304, y: 312, sy: 280, spr: 0, name: _L("鐵砧"), role: _L("🔨 工匠"), col: "#ffd090", r: 18, flip: true };
const hubActive = () => HUB.on && !HUB.menu && G.state === "lobby";
// 12-18 成就展示廳：牆上 10 塊成就牌（achieve.js 的 10 類，原生 x）、獎盃台、紀錄石碑、館長
const HALL_PX = [42, 96, 150, 204, 258, 382, 436, 490, 544, 598];
const HALL_PL = HALL_PX.map((x, i) => ({ id: "pl" + i, x: x * 2, y: 108, ny: 150, sy: 0, pl: i, furn: true, nosign: true, name: "", role: "", col: "#ffe28a" }));
const HALL_NPCS = /** @type {any[]} */ ([...HALL_PL,
  { id: "trophy", x: 640, y: 330, ny: 352, sy: 186, name: _L("全部成就一覽"), role: _L("🏆 榮譽獎盃"), col: "#ffd25a", furn: true },
  { id: "rec", x: 252, y: 304, ny: 326, sy: 214, name: _L("你的冒險數字"), role: _L("📊 紀錄石碑"), col: "#c8b8ff", furn: true },
  { id: "cur", x: 1040, y: 262, sy: 226, spr: 3, name: _L("館長 伊索"), role: _L("🗝 快要達成的"), col: "#9ae4ff", r: 18, flip: true }]);
const roomNpcs = () => HUB.room === "main" ? NPCS : HUB.room === "farm" ? [HUB_GARD, ...HUB_SPOTS.farm, ...FARM_SPOTS] : HUB.room === "hall" ? HALL_NPCS : [HUB_CRAFT, ...HUB_SPOTS.work];
const hubRm = () => HUB_ROOMS[HUB.room] ?? HUB_ROOMS.main;
try { if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) /** @type {any} */ (window).__hub = { HUB, go: (r, x, y) => hubGo(r, x, y), meta, hall: () => hallInfo(true) }; } catch { }   // 本機測試用（tests/hub_r2_shot.cjs）
function hubGo(to, x, y) {
  if (to === "farm") farmGiftAuto();   // 12-18 主人：新手種子一進田園就給（之前要找到園丁才領得到）
  HUB.room = to; HUB.x = x; HUB.y = y; HUB.tgt = null; HUB.near = null; HUB.inPortal = false; HUB.fade = 1; HUB.parts = [];
  SFX.pick?.();
  try { const k = "abyss_room_" + to; if (to !== "main" && !localStorage.getItem(k)) { localStorage.setItem(k, "1"); anaEv("hub_room", { r: to }); } } catch { }
}

// ---------------------------------------------------------------- 家具擺位（原生座標＝概念圖；f 動畫每秒格數、fr 固定第幾格、flat 貼地／貼牆（不排序）、em 發光（畫在光影之後）、ft 排序用的腳）
const hubF = (k, x, y, o = {}) => /** @type {any} */ (Object.assign({ k, x, y }, o));
const HUB_FURN = /** @type {any} */ ({
  main: [
    hubF("hub_window", 85, 4, { em: 1 }), hubF("hub_window", 373, 4, { em: 1 }),
    ...[33, 161, 305, 433].map((x) => hubF("hub_pillar", x, 4, { flat: 1 })),
    ...[23, 51, 151, 179, 295, 323, 423, 451].map((x, i) => hubF("hub_sconce", x, 32, { em: 1, f: 6 + (i % 3) })),
    hubF("hub_portal_frame", 194, 2, { flat: 1 }), hubF("hub_portal_swirl", 206, 6, { em: 1, f: 5 }), hubF("hub_magic_circle", 177, 77, { flat: 1, f: 2 }),
    hubF("hub_bookshelf", 15, 27), hubF("hub_bookshelf", 425, 27), hubF("hub_notice", 136, 38), hubF("hub_wardrobe", 297, 21), hubF("hub_stele", 61, 85),
    hubF("hub_enchant", 122, 110, { f: 3 }), hubF("hub_counter", 329, 104), hubF("hub_campfire_ring", 220, 188, { flat: 1 }),
    hubF("bench", 193, 205), hubF("bench", 257, 205), hubF("hub_dummy", 72, 200), hubF("hub_goods_rug", 296, 246, { flat: 1 }), hubF("barrel", 344, 225),
    hubF("hub_anvil_small", 394, 220), hubF("hub_pot", 18, 82), hubF("hub_pot", 440, 82), hubF("hub_pot", 18, 190), hubF("hub_pot", 440, 190),
    hubF("crate", 438, 237), hubF("crate", 418, 243), hubF("hub_flower_barrel", 20, 229), hubF("hub_stairs_down", 222, 246, { flat: 1 }),
  ],
  hall: [
    hubF("hall_door_arch", 298, 2, { flat: 1 }), hubF("hub_pillar", 282, 4, { flat: 1 }), hubF("hub_pillar", 344, 4, { flat: 1 }),
    ...[69, 123, 177, 231, 409, 463, 517, 571].map((x, i) => hubF("hub_sconce", x - 3, 30, { em: 1, f: 6 + (i % 3) })),
    hubF("hall_statue", 250, 80), hubF("hall_statue", 366, 80), hubF("hall_trophy", 288, 96, { f: 3 }),
    hubF("hall_rope", 244, 158), hubF("hall_rope", 356, 158), hubF("hall_records", 110, 110),
    ...[[150, 0], [210, 1], [400, 2], [460, 3]].map(([x, k]) => hubF("hall_case", x, 196, { fr: k })),
    hubF("bench", 278, 222), hubF("bench", 336, 222),
    hubF("hub_pot", 20, 82), hubF("hub_pot", 604, 82), hubF("hub_pot", 20, 226), hubF("hub_pot", 604, 226),
  ],
  farm: [
    ...[0, 80, 160, 240, 320, 400, 480, 560, 640].map((x) => hubF("farm_bay", x, 0, { em: 1 })),
    ...[126, 336, 536].map((x) => hubF("farm_hanging_lamp", x, 0, { em: 1, f: 2 })),
    // 12-18 階段 B：10 塊石花台和上面的作物改成照田園狀態畫（farmFurn）
    ...[150, 262, 374, 486].map((x) => hubF("farm_lamp_post", x - 5, 154, { f: 1.5 })),
    hubF("bench", 193, 135), hubF("farm_altar", 586, 108, { f: 2 }), hubF("farm_seed_cabinet", 17, 103), hubF("farm_tool_rack", 20, 152), hubF("farm_compost", 638, 228), hubF("farm_cookpot", 584, 192, { f: 4 }),   /* 12-18 階段 C 料理鍋 */
    ...[[22, 244], [34, 250], [650, 100], [642, 108], [560, 252]].map(([x, y]) => hubF("farm_glow_mushroom", x - 5, y - 6, { flat: 1, f: 1 })),
    hubF("pet_snail", 249, 240, { f: 1.5 }), hubF("pet_frog", 429, 87, { f: 1 }),
  ],
  work: [
    hubF("ws_pegboard", 195, 15, { flat: 1 }), hubF("ws_blueprint_a", 303, 16, { flat: 1 }), hubF("ws_blueprint_b", 349, 20, { flat: 1 }), hubF("ws_shelf", 399, 22, { flat: 1 }), hubF("ws_valve", 628, 16, { flat: 1 }),
    hubF("ws_furnace", 54, 0, { f: 6 }), hubF("ws_coal", 158, 93, { f: 2 }), hubF("ws_anvil", 84, 144), hubF("ws_drafting", 326, 122),
    hubF("ws_display", 457, 114, { f: 2 }), hubF("ws_display", 547, 114, { f: 2 }), hubF("ws_hologram", 472, 86, { f: 3, ft: 151 }),
    ...[0, 1, 2].map((k) => hubF("ws_chest", 23 + k * 40, 214, { fr: 0 })),
    hubF("ws_workbench", 228, 192), hubF("ws_lift", 394, 188), hubF("ws_barrel_green", 338, 230), hubF("ws_barrel_red", 354, 236),
    hubF("crate", 598, 195), hubF("crate", 588, 213), hubF("crate", 614, 221), hubF("ws_gear_pile", 538, 234), hubF("pet_robot", 299, 165, { f: 2 }),
  ],
});
// 擋路的地方（原生座標的腳底範圍 [x, y, w, h]）
const HUB_SOL = /** @type {any} */ ({
  main: [[136, 60, 50, 12], [297, 48, 36, 26], [61, 100, 24, 18], [124, 130, 52, 20], [329, 64, 90, 76], [222, 188, 36, 16], [195, 206, 26, 8], [259, 206, 26, 8],
    [76, 222, 14, 14], [346, 236, 14, 8], [398, 228, 28, 10], [20, 102, 18, 14], [442, 102, 18, 14], [20, 210, 18, 14], [442, 210, 18, 14], [418, 246, 42, 16], [22, 246, 14, 9]],
  farm: [...[0, 1, 2, 3, 4].flatMap((i) => [[42 + i * 112, 102, 74, 32], [42 + i * 112, 202, 74, 32]]), [588, 156, 60, 20], [17, 130, 36, 22], [22, 172, 28, 14], [640, 238, 18, 14], [195, 137, 26, 8], [588, 224, 40, 16],
    ...[150, 262, 374, 486].map((x) => [x - 2, 180, 5, 6])],
  work: [[54, 40, 96, 78], [158, 98, 30, 10], [92, 160, 44, 20], [330, 152, 100, 30], [460, 124, 58, 22], [550, 124, 58, 22], [24, 228, 120, 22], [230, 206, 70, 28],
    [396, 228, 96, 22], [340, 240, 30, 14], [590, 200, 50, 42], [540, 246, 36, 10]],
  hall: [[294, 140, 52, 24], [252, 124, 20, 12], [368, 124, 20, 12], [245, 168, 8, 8], [278, 168, 8, 8], [357, 168, 8, 8], [390, 168, 8, 8], [112, 140, 28, 14],
    ...[150, 210, 400, 460].map((x) => [x + 1, 220, 28, 14]), [280, 228, 26, 6], [338, 228, 26, 6], [20, 102, 18, 14], [606, 102, 18, 14], [20, 246, 18, 10], [606, 246, 18, 10]],
});
// 光源（原生座標，跟概念圖一樣）：[x, y, 半徑, 顏色, 強度]
const HUB_LIGHTS = /** @type {any} */ ({
  main: [[96, 92, 60, "#5a7ad0", 0.55], [384, 92, 60, "#5a7ad0", 0.55], ...[26, 54, 154, 182, 298, 326, 426, 454].map((x) => [x, 44, 34, "#ffb060", 0.5]),
    [240, 60, 90, "#8a5ae0", 0.9], [8, 142, 70, "#5ad070", 0.7], [472, 142, 70, "#ff9a40", 0.7], [150, 128, 40, "#a060ff", 0.6], [240, 190, 110, "#ffa040", 1.0]],
  farm: [[670, 166, 60, "#ff9a40", 0.6], [608, 236, 46, "#ff8a3a", 0.75], ...[130, 340, 540].map((x) => [x, 120, 110, "#ffc070", 0.55]), ...[0, 1, 2, 3].map((i) => [77 + i * 112, 206, 40, "#4ae0c0", 0.35]),
    [77, 160, 40, "#4ad0e0", 0.55], [301, 160, 40, "#7a6aff", 0.5], [618, 136, 60, "#c070ff", 0.8], ...[150, 262, 374, 486].map((x) => [x, 168, 46, "#ffc070", 0.45]),
    ...[[22, 244], [34, 250], [650, 100], [642, 108], [560, 252]].map(([x, y]) => [x, y, 20, "#4ad0e0", 0.35])],
  work: [[8, 166, 60, "#8a6ae0", 0.5], [102, 110, 150, "#ff7a2a", 1.25], [390, 144, 60, "#ffd080", 0.6], [490, 132, 50, "#ffe0a0", 0.55], [580, 132, 50, "#ffe0a0", 0.55], [490, 110, 40, "#4ad0e0", 0.45]],
  hall: [...HALL_PX.map((x) => [x, 30, 34, "#ffe0a0", 0.45]), ...[69, 123, 177, 231, 409, 463, 517, 571].map((x) => [x, 40, 26, "#ffb060", 0.4]),
    [320, 40, 50, "#8a5ae0", 0.6], [320, 130, 120, "#ffc040", 0.95], [126, 140, 44, "#c8b8ff", 0.45], [520, 140, 50, "#9ae4ff", 0.35],
    ...[165, 225, 415, 475].map((x) => [x, 212, 26, "#7ad0ff", 0.4])],
});
// 不是 NPC 的牌子（遊戲座標）：[x, y, 第一行, 第二行（空＝小牌子）, 顏色]
const HUB_SIGNS = /** @type {any} */ ({
  main: [],
  hall: [],
  farm: [], work: [],
});
// 12-18 主人：田園／工坊有牌子的地方也要能互動 → 改成「家具 NPC」（走近有互動鈕），種田／製作還沒開放，先跳準備中的說明
// [id, x, y（點擊範圍的底）, ny（站哪裡算靠近）, sy（牌子）, 第一行, 第二行（空＝小牌子）, 顏色, 說明]
const hubSpot = (a) => ({ id: a[0], x: a[1], y: a[2], ny: a[3], sy: a[4], role: a[5], name: a[6], col: a[7], say: a[8], furn: true, mini: !a[6] });
const HUB_SPOTS = /** @type {any} */ ({
  farm: [["f_seed", 70, 300, 326, 202, _L("🌱 種子櫃・倉庫"), "", "#ffe28a", ""],
    ["f_altar", 1236, 350, 372, 214, _L("🌸 靈花祭壇"), _L("換一次性遺物"), "#e0a0ff", ""],
    ["f_pot", 1216, 484, 498, 384, _L("🍲 料理鍋"), "", "#ffb070", ""]].map(hubSpot),
  work: [["w_furnace", 204, 236, 256, 76, _L("🔥 熔爐"), _L("製作坐騎・機甲"), "#ffb070", _L("做坐騎和機甲的地方：材料丟進熔爐，照藍圖做出零件。製作功能之後開放。")],
    ["w_draft", 760, 364, 384, 236, _L("📐 製圖桌"), _L("畫藍圖"), "#9ad0ff", _L("在這裡畫藍圖：決定要做哪一台坐騎或機甲、需要哪些材料。之後開放。")],
    ["w_show", 1070, 290, 310, 208, _L("⭐ 展示台"), _L("做好的坐騎・機甲停這裡"), "#ffe28a", _L("做好的坐騎、機甲會停在這裡，可以挑一台帶出門。之後開放。")],
    ["w_store", 168, 440, 425, 432, _L("📦 倉庫"), _L("材料・作物"), "#ffe28a", _L("放材料和作物的箱子。種田、製作開放後，收成和材料都會收在這裡。")],
    ["w_lift", 880, 450, 430, 372, _L("🔧 組裝台"), _L("花真實時間・時之砂加速"), "#ffb070", _L("照藍圖組裝要花真實時間；Boss 掉的時之砂可以讓它快一點。之後開放。")]].map(hubSpot),
});

// ---------------------------------------------------------------- 背景（地板、牆）烘一次：原生解析度畫，畫的時候放大 2 倍
function hubRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hubCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; return { c, g }; }
// 原生 1px 嵌線、磚縫和釉面。只在第一次造訪該房間時繪製，使用獨立亂數。
function hubInlay(R, g, W, H) {
  const garden = R === "farm", kiln = R === "work", hall = R === "hall", main = R === "main";
  const rng = hubRng(W + (garden ? 73 : 31)), chip = n => Math.floor(rng() * n);
  const ink = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const leaf = (x, y, dir, tone, bright) => {
    for (let i=0;i<5;i++) {
      const dy = Math.floor(i*.65), l = Math.min(2,i,4-i);
      ink(x+dir*i,y-dy-l,1,l+2,"#09221e");
      ink(x+dir*i,y-dy-l,1,l+1,tone);
      if(i>0 && i<4) ink(x+dir*i,y-dy-l,1,1,bright);
    }
  };
  const strand = (x,y,n) => {
    for(let i=0;i<n;i++) {
      x+=chip(3)-1; ink(x,y+i*3,1,4,"#33513a");
      leaf(x,y+i*3,i%2?-1:1,i%3?"#3f7142":"#56844a",i%3?"#7c9b4c":"#a9b857");
    }
    ink(x,y+n*3,1,2,"#6aac88");
  };
  const t = garden?86:64;
  g.save();
  if(!kiln) {
    // 頂部細亮邊與非對稱的礦脈，保留平靜、低對比的行走面。
    for(let y=t;y<258;y+=20) for(let x=16;x<W-34;x+=20){
      if((main||hall) && Math.abs(x+10-W/2)<21 && y>(main?100:60)) continue;
      if(garden && y>128 && y<178) continue;
      ink(x+1,y+1,18,1,"#93cbc21c");
      ink(x+1,y+2,1,17,"#b2d7b312");
      ink(x+3+chip(8),y+1,3+chip(5),1,"#9ccec525");
      ink(x+15,y+17,4,2,"#04161324");
      if (chip(4)===0) {
        let xx=x+3+chip(10);
        for(let k=0;k<4+chip(5);k++) {
          ink(xx,y+k+1,2,1,"#06181854"); ink(xx+2,y+k+1,1,1,"#a4d6b324");
          xx+=chip(3)-1;
        }
      }
      if(!hall && (chip(10)===0 || (x===16||x>W-57 || y>237) && chip(2)===0)){
        for(let j=0;j<8;j++){
          const u=x+2+chip(10),v=y-1+chip(4);
          ink(u,v,2+chip(4),2,"#132c23");ink(u+1,v,2,1,chip(2)?"#426138":"#60753d");
        }
        if(chip(3)===0)leaf(x+9,y+1,1,"#467347","#94af59");
      }
    }
    // 銅鑄隔扇與月牙鉚釘。
    if(!garden) for(let x=16;x<W-20;x+=12){
      ink(x,57,11,1,"#634d31");ink(x+2,58,7,3,"#1e4943");ink(x+3,58,5,1,"#487164");
      ink(x,61,11,1,"#071e20");ink(x+5,59,1,2,"#d4a460");
    }
  } else {
    for(let j=0;j<510;j++){
      const x=18+chip(W-53),y=65+chip(197);
      if(x<188 && y>116 && y<206)continue;
      ink(x,y,4+chip(13),1,chip(2)?"#ffc68a12":"#190f1835");
      if(j%11===0){ink(x+2,y-1,5,1,"#30151980");ink(x+4,y,2,1,"#33131788");}
    }
    for (const y of [69,238]) for(let x=20;x<W-24;x+=24){
      ink(x,y,23,4,"#21101a");ink(x+1,y,21,1,"#b87c43");ink(x+1,y+1,21,2,"#69402a");
      for(const dx of [2,19]){ink(x+dx,y+1,2,2,"#291b21");ink(x+dx,y+1,1,1,"#f4bc77");}
    }
  }
  if (main||hall) {
    const x=W/2, top=hall?65:113;
    for(const s of [-1,1]) for(let y=top;y<264;y++){
      const f=(y-top)%12;
      ink(x+s*13,y,1,1,f===5?"#f5c973":"#a76a37");
      ink(x+s*10,y,1,1,"#63232a");
      ink(x+s*(7+Math.floor(Math.abs(f-6)/2)),y,1,1,f===6?"#ffc372":"#cf7046");
      if(f%4===0)ink(x+s*5,y,1,1,"#b34c36");
    }
    for(const y of (hall?[97,157,217]:[153,213])){
      for(let dy=-5;dy<=5;dy++){
        const l=Math.floor(Math.sqrt(26-dy*dy));
        ink(x-l,y+dy,l*2+1,1,"#eebd6c");
        if(dy<4 && dy>-6)ink(x-l+2,y+dy,Math.max(0,l*2-1),1,"#812d2b");
      }
      ink(x+3,y-1,3,1,"#ffda89");ink(x+4,y-2,1,3,"#ffda89");
    }
  }
  // 燈下倒影與雨水淺灘。位置固定，不在更新迴圈中重新分配。
  const pools=main?[[85,108],[384,111],[208,204],[268,204],[107,233],[344,184]]:
        garden?[[70,120],[238,134],[391,100],[525,110],[586,230]]:
        hall?[[116,106],[523,105],[229,206],[413,204]]:[[124,184],[401,196],[580,142]];
  for(const [x,y] of pools){
    for(let j=0;j<34;j++){
      const k=chip(19), xx=x+chip(22)-12;
      ink(xx,y+k,2+chip(14),1,kiln?"#ffaf4e17":"#60cec71c");
      if(j%4===0)ink(x-4+chip(7),y+k,1+chip(5),1,kiln?"#ffbd695c":"#fcdb8463");
    }
  }
  if(!kiln){
    if(!hall) for(let x=18;x<W-18;x+=22+chip(24)) {
      strand(x,2+chip(4),5+chip(11)); strand(x+6,4,3+chip(5));
    }
    for(let x=4;x<W-5;x+=6+chip(7)){
      if(main && Math.abs(x-W/2)<26)continue;
      for(let j=0;j<4;j++) {
        const y=H-5-chip(12), xx=x+chip(6)-3;
        leaf(xx,y,j%2?1:-1,j===3?"#53713e":"#224637",j===3?"#a4ae56":"#477749");
        if(j===2 && !chip(6)){ ink(xx-1,y-2,3,1,"#e39095");ink(xx,y-3,1,3,"#ffccc0");ink(xx,y-2,1,1,"#ffe497"); }
      }
    }
  }
  g.restore();
}


function hubBakeRoom(R) {
  const rm = HUB_ROOMS[R], W = rm.w / 2, H = rm.h / 2, { c, g } = hubCanvas(W, H), rnd = hubRng(R === "main" ? 11 : R === "farm" ? 22 : R === "hall" ? 44 : 33);
  const r = (x, y, w, h, col) => { if (w > 0 && h > 0) { g.fillStyle = col; g.fillRect(x, y, w, h); } };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const tiles = (x0, y0, x1, y1, base, tones, grid, spec, sz) => {
    r(x0, y0, x1 - x0, y1 - y0, base);
    for (let ty = y0; ty < y1; ty += sz) for (let tx = x0; tx < x1; tx += sz) {
      const w = Math.min(sz, x1 - tx), h = Math.min(sz, y1 - ty); r(tx, ty, w, h, pick(tones)); r(tx, ty, w, 1, grid); r(tx, ty, 1, h, grid);
      if (rnd() < spec) r(tx + 3 + Math.floor(rnd() * (sz - 8)), ty + 3 + Math.floor(rnd() * (sz - 8)), 2 + Math.floor(rnd() * 3), 1, grid);
    }
  };
  const door = (x, top, h, cols, trim, line) => { r(x, top - 2, 16, h + 4, "#051514"); cols.forEach((col, i) => r(x + 2, top + i * 2, 12, h - i * 4, col)); r(x, top - 2, 16, 3, trim); if (line) r(x, top + h, 16, 2, line); };
  if (R === "main") {
    tiles(16, 64, 464, 264, "#1c3636", ["#203d38", "#27433d", "#1e3936", "#2a4841"], "#122c2a", 0.15, 20);
    r(0, 0, W, 8, "#08181b"); r(0, 7, W, 1, "#24443d");
    for (let ry = 0, yy = 8; yy < 60; ry++, yy += 8) for (let xx = ry % 2 ? -8 : 0; xx < W; xx += 16) { r(xx, yy, 16, 8, "#0f2928"); r(xx + 1, yy + 1, 14, 6, pick(["#25493e", "#24443d", "#2c5146"])); r(xx + 1, yy + 1, 14, 1, "#416354"); }
    r(0, 56, W, 1, "#b6894a"); r(0, 57, W, 7, "#10302d"); r(0, 63, W, 1, "#051514");
    g.fillStyle = "rgba(146,220,210,0.09)"; for (const wx of [96, 384]) { g.beginPath(); g.moveTo(wx - 9, 50); g.lineTo(wx + 9, 50); g.lineTo(wx + 26, 120); g.lineTo(wx - 18, 120); g.fill(); }   // 窗光
    r(226, 112, 28, 152, "#511f1f"); r(228, 112, 24, 152, "#903b30"); r(228, 112, 1, 152, "#b6894a"); r(251, 112, 1, 152, "#b6894a"); for (let yy = 118; yy < 262; yy += 10) r(239, yy, 2, 2, "#e0b046");   // 紅地毯
    g.fillStyle = "rgba(80,30,120,0.47)"; g.beginPath(); g.ellipse(150, 144, 26, 8, 0, 0, TAU); g.fill();   // 附魔台的紫光
    g.fillStyle = "rgba(110,30,40,0.35)"; g.fillRect(330, 128, 90, 22);   // 櫃台前的地毯
    for (const [x, cols, line] of [[0, ["#0a2a18", "#14502a", "#2a8a40"], 15], [464, ["#2a1208", "#6a2a10", "#c0601a"], 464]]) { r(x, 0, 16, H, "#08181b"); r(line, 0, 1, H, "#24443d"); door(x, 114, 56, cols, "#e0b046", "#6b4a1e"); }
    r(0, 264, W, 16, "#08181b"); r(0, 264, W, 1, "#24443d");
  } else if (R === "hall") {   // 12-18 成就展示廳：牆跟大廳同一種青石磚，成就牌嵌在壁龕裡；地板是黑白格大理石
    for (let ty = 64; ty < 264; ty += 20) for (let tx = 16; tx < 624; tx += 20) {
      const k = ((tx - 16) / 20 + (ty - 64) / 20) % 2; r(tx, ty, 20, 20, k ? pick(["#25403f", "#2a4743"]) : pick(["#132b2d", "#172f32"])); r(tx, ty, 20, 1, "#0b1e21"); r(tx, ty, 1, 20, "#0b1e21");
      if (k) r(tx + 3, ty + 3, 3, 1, "#42635a"); if (rnd() < 0.12) r(tx + 5 + Math.floor(rnd() * 8), ty + 8 + Math.floor(rnd() * 8), 4, 1, k ? "#1e3936" : "#27433d");
    }
    for (let ty = 84; ty < 264; ty += 40) for (let tx = 36; tx < 624; tx += 40) { r(tx - 1, ty, 3, 1, "#8a6424"); r(tx, ty - 1, 1, 3, "#8a6424"); }   // 格線交叉點的金釘
    r(0, 0, W, 8, "#08181b"); r(0, 7, W, 1, "#24443d");
    for (let ry = 0, yy = 8; yy < 60; ry++, yy += 8) for (let xx = ry % 2 ? -8 : 0; xx < W; xx += 16) { r(xx, yy, 16, 8, "#0f2928"); r(xx + 1, yy + 1, 14, 6, pick(["#25493e", "#24443d", "#2c5146"])); r(xx + 1, yy + 1, 14, 1, "#416354"); }
    for (const px of HALL_PX) { r(px - 25, 2, 50, 54, "#051514"); r(px - 24, 3, 48, 53, "#102a2c"); r(px - 24, 3, 48, 1, "#416354"); r(px - 25, 2, 50, 1, "#b6894a"); }   // 壁龕
    r(0, 56, W, 1, "#b6894a"); r(0, 57, W, 7, "#10302d"); r(0, 63, W, 1, "#051514");
    g.fillStyle = "rgba(120,30,50,0.5)"; g.beginPath(); g.ellipse(320, 152, 74, 28, 0, 0, TAU); g.fill();   // 獎盃下的圓地毯
    g.strokeStyle = "#b6894a"; g.lineWidth = 1; g.beginPath(); g.ellipse(320, 152, 70, 25, 0, 0, TAU); g.stroke();
    r(306, 64, 28, 200, "#511f1f"); r(308, 64, 24, 200, "#903b30"); r(308, 64, 1, 200, "#b6894a"); r(331, 64, 1, 200, "#b6894a"); for (let yy = 70; yy < 262; yy += 10) r(319, yy, 2, 2, "#e0b046");   // 紅地毯
    r(0, 0, 16, H, "#08181b"); r(15, 64, 1, H - 64, "#24443d"); r(624, 0, 16, H, "#08181b"); r(624, 64, 1, H - 64, "#24443d");
    r(0, 264, W, 16, "#08181b"); r(0, 264, W, 1, "#24443d");
  } else if (R === "farm") {
    tiles(16, 86, 664, 264, "#1b2f2c", ["#203631", "#223a35", "#1e332f", "#25403a"], "#16261f", 0.15, 20);
    tiles(16, 148, 664, 178, "#3a3a44", ["#44444e", "#4a4a54", "#40404a"], "#2a2a32", 0.3, 14);
    for (let i = 0; i < 70; i++) r(16 + Math.floor(rnd() * 644), 88 + Math.floor(rnd() * 174), 2, 1, pick(["#2f5a30", "#3a6a3a"]));
    for (const [fx, fy] of [[70, 250], [190, 254], [300, 248], [420, 252], [520, 246], [600, 256], [110, 136], [520, 138]]) { for (let k = 0; k < 5; k++) r(fx + Math.floor(rnd() * 13) - 6, fy + Math.floor(rnd() * 7) - 3, 2, 2, pick(["#e85060", "#ffe28a", "#c8a0ff", "#7ad0ff"])); r(fx - 6, fy + 3, 13, 1, "#2f5a30"); }
    r(0, 86, 16, H - 86, "#101820"); r(15, 86, 1, H - 86, "#2a3e48"); r(664, 86, 16, H - 86, "#101820"); r(664, 86, 1, H - 86, "#2a3e48");
    r(0, 264, W, 16, "#101820"); r(0, 264, W, 1, "#2a3e48"); door(664, 142, 48, ["#2a1208", "#6a2a10", "#a05020"], "#e0b046", "");
  } else {
    r(0, 0, W, 6, "#140a08");
    for (let x = 0; x < W; x += 10) { r(x, 6, 10, 58, pick(["#4a2418", "#522a1c", "#5a2e20", "#4e281a"])); r(x, 6, 1, 58, "#2a140c"); r(x + 1, 6, 1, 58, "#6a3a28"); if (rnd() < 0.3) r(x + 4, 14 + Math.floor(rnd() * 42), 2, 2, "#2a140c"); }
    for (const yy of [8, 56]) { r(0, yy, W, 7, "#2a140c"); r(0, yy, W, 1, "#5a3020"); for (let x = 12; x < W; x += 60) r(x, yy + 3, 2, 2, "#8a8a9a"); }
    r(0, 63, W, 1, "#0c0a14"); r(16, 64, W - 32, 200, "#2a1810");
    for (let yy = 64; yy < 264; yy += 10) { let x = 16 - Math.floor(rnd() * 50); while (x < W - 16) { const L = 40 + Math.floor(rnd() * 50), x0 = Math.max(16, x), x1 = Math.min(W - 16, x + L); r(x0, yy + 1, x1 - x0 - 1, 9, pick(["#4a2c1c", "#52321f", "#563420", "#4e2e1c"])); r(x0, yy + 1, x1 - x0 - 1, 1, "#6a4028"); x += L; } }
    r(36, 118, 150, 86, "#1e1e26");   // 熔爐旁的鐵板
    for (let yy = 118; yy < 204; yy += 21) for (let xx = 36; xx < 186; xx += 30) { r(xx + 1, yy + 1, 28, 19, pick(["#34343e", "#383842", "#30303a"])); r(xx + 1, yy + 1, 28, 1, "#4a4a56"); for (const [px, py] of [[3, 3], [26, 3], [3, 17], [26, 17]]) r(xx + px, yy + py, 1, 1, "#6a6a78"); }
    g.fillStyle = "rgba(110,30,30,0.43)"; g.fillRect(320, 166, 120, 32);   // 製圖桌下的地毯
    r(380, 4, 280, 5, "#0c0a14"); r(380, 5, 280, 3, "#a0603a"); r(380, 5, 280, 1, "#e09a5a"); r(636, 4, 5, 60, "#0c0a14"); r(637, 4, 3, 60, "#a0603a"); r(637, 4, 1, 60, "#e09a5a");   // 銅管
    for (const jx of [440, 520, 600]) r(jx, 3, 4, 7, "#5a5a68");
    g.fillStyle = "#0c0a14"; g.beginPath(); g.arc(567, 19, 7, 0, TAU); g.fill(); g.fillStyle = "#e8e0d0"; g.beginPath(); g.arc(567, 19, 6, 0, TAU); g.fill(); r(567, 15, 1, 4, "#c02828");   // 壓力表
    g.fillStyle = "rgba(255,230,160,0.1)"; for (const sx of [490, 580]) { g.beginPath(); g.moveTo(sx - 6, 0); g.lineTo(sx + 6, 0); g.lineTo(sx + 30, 142); g.lineTo(sx - 30, 142); g.fill(); }   // 聚光燈
    r(0, 64, 16, H - 64, "#1a0e0a"); r(15, 64, 1, H - 64, "#4a2418"); r(664, 64, 16, H - 64, "#1a0e0a"); r(664, 64, 1, H - 64, "#4a2418");
    r(0, 264, W, 16, "#1a0e0a"); r(0, 264, W, 1, "#4a2418"); door(0, 142, 48, ["#14102a", "#2a2448", "#4a3a7a"], "#e0b046", "");
  }
  // 門廳與成就廳的金線迴紋，直接畫進各自的地板，不另疊背景圖。
  if (R === "main" || R === "hall") {
    const mid = W / 2;
    for (let y = R === "main" ? 138 : 82; y < 256; y += 30) {
      for (let d = -4; d <= 4; d++) {
        const dx = (4 - Math.abs(d)) * 2;
        r(mid - dx - 1, y + d * 2, 2, 2, "#bd5b3e");
        r(mid + dx - 1, y + d * 2, 2, 2, "#bd5b3e");
      }
      r(mid - 2, y - 1, 4, 2, "#f3bb65");
      r(mid - 1, y - 2, 2, 4, "#ffdc8a");
    }
    // 下門與上門共用的銅包邊，位置與通行區一致。
    const y = R === "main" ? H - 16 : 0;
    r(mid - 23, y, 46, 16, "#391b1d");
    r(mid - 21, y, 42, 16, "#71302a");
    for (const side of [-1, 1]) {
      const x = mid + side * 22;
      r(x - 1, y, 2, 16, "#bd8e47");
      r(x - 2, y + 2, 4, 3, "#f4cd74");
      r(x - 2, y + 11, 4, 3, "#f4cd74");
    }
    for (let d = 0; d < 4; d++) {
      const h = R === "main" ? 11 - d * 2 : 3 + d * 2;
      r(mid - d * 2 - 1, y + h, 2, 2, "#f4cd74");
      r(mid + d * 2 - 1, y + h, 2, 2, "#f4cd74");
    }
  }
  hubInlay(R, g, W, H);
  return c;
}
// 光影圖：靜態柔光，避免大廳營火周圍明顯的同心色帶。乘法圖負責變暗、加光圖負責超過 1 的亮處
function hubBakeLight(R) {
  const rm = HUB_ROOMS[R], W = rm.w / 2, H = rm.h / 2, L = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { L[i * 3] = rm.amb[0]; L[i * 3 + 1] = rm.amb[1]; L[i * 3 + 2] = rm.amb[2]; }
  for (const [lx, ly, rad, col, k] of HUB_LIGHTS[R]) {
    const c = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16) / 255);
    for (let y = Math.max(0, Math.floor(ly - rad / 1.25)); y <= Math.min(H - 1, Math.ceil(ly + rad / 1.25)); y++) for (let x = Math.max(0, Math.floor(lx - rad)); x <= Math.min(W - 1, Math.ceil(lx + rad)); x++) {
      const d = Math.hypot(x - lx, (y - ly) * 1.25) / rad; if (d >= 1) continue;
      const f = (1 - d) * (1 - d) * (1 + 2 * d) * k, i = (y * W + x) * 3; L[i] += f * c[0]; L[i + 1] += f * c[1]; L[i + 2] += f * c[2];
    }
  }
  const m = hubCanvas(W, H), a = G.bloomK ? hubCanvas(W, H) : null, md = m.g.createImageData(W, H), ad = a?.g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v0 = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)), v = 1 - Math.min(1, Math.max(0, v0 - 0.75)) * 0.62, i = y * W + x;
    for (let ch = 0; ch < 3; ch++) { const l = L[i * 3 + ch] * v; md.data[i * 4 + ch] = Math.min(255, l * 255); if (ad) ad.data[i * 4 + ch] = Math.max(0, Math.min(255, (l - 1) * 110)); }
    md.data[i * 4 + 3] = 255; if (ad) ad.data[i * 4 + 3] = 255;
  }
  m.g.putImageData(md, 0, 0); if (a && ad) a.g.putImageData(ad, 0, 0);
  return { mul: m.c, add: a?.c };
}

// ---------------------------------------------------------------- 更新
function hubPush(bx, by, bw, bh) {   // 腳（HUB.x, HUB.y+10）推出遊戲座標的長方形
  const px = HUB.x, py = HUB.y + 10, m = 9, x0 = bx - m, x1 = bx + bw + m, y0 = by - m, y1 = by + bh + m;
  if (px <= x0 || px >= x1 || py <= y0 || py >= y1) return;
  const dl = px - x0, dr = x1 - px, du = py - y0, dd = y1 - py, mn = Math.min(dl, dr, du, dd);
  if (mn === dl) HUB.x = x0; else if (mn === dr) HUB.x = x1; else if (mn === du) HUB.y = y0 - 10; else HUB.y = y1 - 10;
}
function hubTick(dt) {
  if (!hubActive()) return;
  dt = Math.min(dt, 0.05);
  const rm = hubRm();
  let mx = 0, my = 0;
  if (!HUB.modal) {
    if (keys.has("a") || keys.has("arrowleft")) mx -= 1; if (keys.has("d") || keys.has("arrowright")) mx += 1;
    if (keys.has("w") || keys.has("arrowup")) my -= 1; if (keys.has("s") || keys.has("arrowdown")) my += 1;
    if (stick.dx || stick.dy) { mx = stick.dx; my = stick.dy; }
    if (mx || my) HUB.tgt = null;
    else if (HUB.tgt) {
      const v = HUB.tgt.via?.[0]; if (v && Math.hypot(v.x - HUB.x, v.y - HUB.y) < 12) HUB.tgt.via.shift();   // 繞路點（成就展示廳的獎盃台）
      const T = HUB.tgt.via?.[0] ?? HUB.tgt, dx = T.x - HUB.x, dy = T.y - HUB.y, d = Math.hypot(dx, dy);
      if (T === HUB.tgt && (d < 6 || (HUB.tgt.npc && d < 50))) { const n = HUB.tgt.npc; HUB.tgt = null; if (n) hubOpen(n.id); } else if (d > 0.5) { mx = dx / d; my = dy / d; }
    }
  }
  const m = Math.hypot(mx, my); HUB.moving = m > 0.05;
  if (HUB.moving) { const k = Math.min(1, m) / m, sp = 175; HUB.x += mx * k * sp * dt; HUB.y += my * k * sp * dt; if (Math.abs(mx) > 0.1) HUB.face = mx < 0 ? -1 : 1; }
  const inBand = Math.abs(HUB.y - rm.doorY) < HUB_DOOR_H;
  const vx = rm.D ? rm.dx : rm.U ? rm.ux : -999, inV = Math.abs(HUB.x - vx) < 24;   // 12-18 上下的門（大廳↔成就展示廳）
  HUB.x = Math.max(rm.L && inBand ? 10 : 46, Math.min(rm.R && inBand ? rm.w - 10 : rm.w - 46, HUB.x)); HUB.y = Math.max(rm.U && inV ? 60 : rm.ymin, Math.min(rm.D && inV ? rm.h - 6 : rm.ymax, HUB.y));
  if (HUB.x < 46 || HUB.x > rm.w - 46) HUB.y = Math.max(rm.doorY - HUB_DOOR_H + 1, Math.min(rm.doorY + HUB_DOOR_H - 1, HUB.y));   // 已經走進門洞就不能往上下穿牆
  if (HUB.y > rm.ymax || HUB.y < rm.ymin) HUB.x = Math.max(vx - 23, Math.min(vx + 23, HUB.x));
  for (const s of HUB_SOL[HUB.room] ?? []) hubPush(s[0] * 2, s[1] * 2, s[2] * 2, s[3] * 2);
  for (const o of roomNpcs()) { if (o.furn) continue; const dx = HUB.x - o.x, dy = HUB.y - o.y, d = Math.hypot(dx, dy), rr = (o.r ?? 16) + 12; if (d < rr && d > 0.01) { HUB.x = o.x + dx / d * rr; HUB.y = o.y + dy / d * rr; } }
  if (HUB.fade > 0) HUB.fade = Math.max(0, HUB.fade - dt * 3);
  if (!HUB.modal && rm.L && HUB.x < 26) { hubGo(rm.L[0], rm.L[1], rm.L[2]); return; }
  if (!HUB.modal && rm.R && HUB.x > rm.w - 26) { hubGo(rm.R[0], rm.R[1], rm.R[2]); return; }
  if (!HUB.modal && rm.D && HUB.y > rm.h - 30) { hubGo(rm.D[0], rm.D[1], rm.D[2]); return; }
  if (!HUB.modal && rm.U && HUB.y < 92) { hubGo(rm.U[0], rm.U[1], rm.U[2]); return; }
  let best = null, bd = 62; for (const n of roomNpcs()) { const d = Math.hypot(n.x - HUB.x, (n.ny ?? n.y) - HUB.y) + (n.plot != null ? 18 : 0);   /* 12-18 主人：田的互動點跟園丁重疊 → 田讓給 NPC */   /* ny：站在櫃台前面就算靠近 */ if (d < bd) { bd = d; best = n; } } HUB.near = best;
  const inP = HUB.room === "main" && Math.hypot(PORTAL.x - HUB.x, PORTAL.y + 40 - HUB.y) < 40; if (inP && !HUB.inPortal && !HUB.modal) hubOpen("start"); HUB.inPortal = inP;
  if (HUB.ui) { const b = HUB.ui.querySelector("#hubUse"); if (b) b.style.display = isTouch && (HUB.near || HUB.inPortal) && !HUB.modal ? "" : "none"; const c = HUB.ui.querySelector("#hubCry"); if (c) { let r = 0; try { r = rubies(); } catch { } const t = `💎 ${Math.floor(meta.crystals)}` + (r ? _L`　🔴 ${r}` : ""); updateUiText(c, t); } }
  // 粒子（遊戲座標）：營火火星、傳送門光點、溫室螢火蟲、熔爐火星、蒸氣、展示台亮粉
  const P = (p) => HUB.parts.push(p), rd = Math.random;
  const emit = dt * (G.particleRate ?? 1);
  if (HUB.room === "main") {
    if (rd() < emit * 14) P({ x: 480 + (rd() - 0.5) * 18, y: 366, vx: (rd() - 0.5) * 16, vy: -40 - rd() * 40, life: 1 + rd(), c: rd() < 0.5 ? "#ffb04a" : "#ffe08a", s: 2 });
    if (rd() < emit * 10) { const a = rd() * TAU; P({ x: 480 + Math.cos(a) * 60, y: 86 + Math.sin(a) * 66, vx: -Math.cos(a) * 40, vy: -Math.sin(a) * 44, life: 1.3, c: rd() < 0.5 ? "#c08aff" : "#7ae8ff", s: 2 }); }
    if (rd() < emit * 2.2) P({ x: 60 + rd() * 840, y: 180 + rd() * 320, vx: (rd() - 0.5) * 14, vy: (rd() - 0.5) * 10, life: 3, c: "#c8b8ff", s: 2, ff: 1 });
  } else if (HUB.room === "hall") {   // 金色浮塵、獎盃上的亮點
    if (rd() < emit * 4) P({ x: 40 + rd() * 1200, y: 150 + rd() * 340, vx: (rd() - 0.5) * 8, vy: -4 - rd() * 6, life: 3.5, c: rd() < 0.6 ? "#ffe08a" : "#ffffff", s: 2, ff: 1 });
    if (rd() < emit * 3) P({ x: 640 + (rd() - 0.5) * 56, y: 200 + rd() * 40, vx: 0, vy: -10 - rd() * 8, life: 1.2, c: "#fff0b4", s: 2 });
  } else if (HUB.room === "farm") {
    if (rd() < emit * 5) P({ x: 40 + rd() * 1280, y: 200 + rd() * 300, vx: (rd() - 0.5) * 14, vy: (rd() - 0.5) * 10, life: 3, c: rd() < 0.7 ? "#9affd8" : "#ffe08a", s: 2, ff: 1 });
    if (rd() < emit * 3) P({ x: 1236 + (rd() - 0.5) * 30, y: 240, vx: (rd() - 0.5) * 10, vy: -20 - rd() * 20, life: 1.5, c: "#e0a0ff", s: 2 });
  } else {
    if (rd() < emit * 8) P({ x: 196 + (rd() - 0.5) * 50, y: 150, vx: (rd() - 0.5) * 30, vy: -50 - rd() * 50, life: 0.9 + rd() * 0.6, c: rd() < 0.5 ? "#ffb04a" : "#ffe08a", s: 2 });
    if (rd() < emit * 3) P({ x: 1292, y: 40, vx: 8 + rd() * 10, vy: -18 - rd() * 10, life: 1.4, c: "#e8e8f0", s: 3, ff: 1 });
    if (rd() < emit * 3) P({ x: 40 + rd() * 1280, y: 160 + rd() * 320, vx: (rd() - 0.5) * 6, vy: -6 - rd() * 6, life: 4, c: "#c8b49a", s: 1, ff: 1 });
    if (rd() < emit * 2) P({ x: 1160 + (rd() - 0.5) * 40, y: 200 + rd() * 40, vx: 0, vy: -8, life: 1.2, c: "#fff0b4", s: 2 });
  }
  let kept = 0;
  for (const p of HUB.parts) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life > 0) HUB.parts[kept++] = p;
  }
  HUB.parts.length = kept;
  const cap = G.lowFx ? 80 : 240;
  if (kept > cap) HUB.parts.splice(0, kept - cap);
}

// ---------------------------------------------------------------- 畫
function glow(x, y, r, rgb, a) {
  if (!G.bloomK || x + r < HUB.camX || x - r > HUB.camX + VW || y + r < HUB.camY || y - r > HUB.camY + VH) return;
  moonGlow(x, y, r, rgb, a * 1.85);
}
function hubFurn(it) {
  if(it.k==="ws_hologram"&&meta.forge?.made?.wolf)return;
  const s = spr("hub/" + it.k); if (!s) return;
  if (it.x * 2 > HUB.camX + VW || (it.x + s.w) * 2 < HUB.camX || it.y * 2 > HUB.camY + VH || (it.y + s.h) * 2 < HUB.camY) return;
  const f = it.fr ?? (it.f ? animF(it.f, it.x * 0.37) : 0), fi = ((f % s.frames) + s.frames) % s.frames;
  cx.drawImage(s.img, fi * s.w, 0, s.w, s.h, it.x * 2, it.y * 2, s.w * 2, s.h * 2);
}
const hubFoot = (it) => { const s = spr("hub/" + it.k); return (it.ft ?? (it.y + (s ? s.h : 20) - 4)) * 2; };
// ---------------------------------------------------------------- 12-18 成就展示廳：每類拿了幾個、哪些拿到了還沒來看過（abyss_hall_seen；第一次來之前拿的都算看過）
const HALL = { t: -9, info: /** @type {any} */ (null) };
const HALL_SEEN = "abyss_hall_seen";
function hallInfo(force = false) {
  const now = performance.now() / 1000; if (!force && HALL.info && now - HALL.t < 1) return HALL.info;
  const s = statsNow(), done = new Set(achDone(s).map((a) => a.id)); let seen;
  try { const v = localStorage.getItem(HALL_SEEN); seen = v == null ? null : new Set(JSON.parse(v)); } catch { seen = new Set(); }
  if (!seen) { seen = new Set(done); try { localStorage.setItem(HALL_SEEN, JSON.stringify([...seen])); } catch { } }
  const gs = [...new Set(ACH.map((a) => a.g))].slice(0, HALL_PX.length).map((g, i) => {
    const L = ACH.filter((a) => a.g === g); return { g, i, L, n: L.filter((a) => done.has(a.id)).length, nw: L.filter((a) => done.has(a.id) && !seen.has(a.id)).length };
  });
  HALL.info = { s, done, seen, gs, total: done.size, nw: gs.reduce((a, b) => a + b.nw, 0) }; HALL.t = now; return HALL.info;
}
function hallMark(L) { const I = hallInfo(true); for (const a of L) if (I.done.has(a.id)) I.seen.add(a.id); try { localStorage.setItem(HALL_SEEN, JSON.stringify([...I.seen])); } catch { } HALL.t = -9; }
// 牆上的成就牌：框（受光影）先畫；徽章、獎章、名牌字畫在光影之後（像在發光）
function hallPlaques(lit, t) {
  const I = hallInfo(), ps = spr("hub/hall_plaque"), es = spr("hub/hall_emblems"), ms = spr("hub/hall_medal"); if (!ps) return;
  for (const G2 of I.gs) {
    const px = HALL_PX[G2.i], full = G2.n >= G2.L.length, X = (px - 22) * 2, Y = 8;
    if (!lit) { if (full) glow(px * 2, 60, 70, "255,210,90", 0.18 + 0.05 * Math.sin(t * 2 + G2.i)); cx.drawImage(ps.img, (full ? 1 : 0) * ps.w, 0, ps.w, ps.h, X, Y, ps.w * 2, ps.h * 2); continue; }
    if (es) cx.drawImage(es.img, (G2.i % es.frames) * es.w, 0, es.w, es.h, (px - 7) * 2, (4 + 10) * 2, es.w * 2, es.h * 2);
    const N = G2.L.length, rows = N > 5 ? 2 : 1;
    G2.L.forEach((a, k) => {
      const row = rows === 2 && k >= Math.ceil(N / 2) ? 1 : 0, inRow = rows === 2 ? (row ? N - Math.ceil(N / 2) : Math.ceil(N / 2)) : N, col = row ? k - Math.ceil(N / 2) : k;
      const mx = px - (inRow * 6 + 1) / 2 + col * 6, my = 4 + (rows === 2 ? 24 + row * 6 : 27), got = I.done.has(a.id), fr = got ? (I.seen.has(a.id) ? 1 : 2) : 0;
      if (ms) cx.drawImage(ms.img, fr * ms.w, 0, ms.w, ms.h, Math.round(mx * 2), my * 2, ms.w * 2, ms.h * 2);
      if (fr === 2 && Math.sin(t * 6 + k) > 0.6) { cx.fillStyle = "#fff"; cx.fillRect(Math.round(mx * 2) + 9, my * 2 - 1, 2, 2); }
    });
    let fs = 10; cx.font = `${fs}px Cubic11, sans-serif`; while (fs > 7 && cx.measureText(G2.g).width > 52) { fs--; cx.font = `${fs}px Cubic11, sans-serif`; }
    cx.textAlign = "center"; cx.fillStyle = "#241004"; cx.fillText(G2.g, px * 2, (4 + 41) * 2 + 4);
    if (G2.nw) {   // 拿到了還沒來看：右上角掛一個「新」的小紅牌（會輕輕晃）
      const s = _L`新 +${G2.nw}`; cx.font = "10px Cubic11, sans-serif"; const w = Math.ceil(cx.measureText(s).width / 2) * 2 + 8, tx = px * 2 + 30, ty = 14 + (Math.sin(t * 4 + G2.i) > 0 ? 2 : 0);
      cx.fillStyle = "#120b0c"; cx.fillRect(tx - w / 2 - 2, ty - 8, w + 4, 18); cx.fillStyle = "#d8402a"; cx.fillRect(tx - w / 2, ty - 6, w, 14); cx.fillStyle = "#ff8a5a"; cx.fillRect(tx - w / 2, ty - 6, w, 2);
      cx.fillStyle = "#fff4e0"; cx.fillText(s, tx, ty + 5);
    }
  }
}
function hubDraw() {
  const t = performance.now() / 1000, R = HUB.room, rm = hubRm();
  cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH);
  // 低畫質直接顯示原色。調高畫質時才產生該房間的光影貼圖，關閉泛光進房不會分配加光畫布，首次開啟後沿用快取。
  if (!HUB.bgs[R]) HUB.bgs[R] = { bg: hubBakeRoom(R) };
  const B = HUB.bgs[R], light = !G.lowFx && CTRL.gfx;
  if (light && (!B.mul || (G.bloomK && !B.add))) Object.assign(B, hubBakeLight(R));
  HUB.camX = Math.round(Math.max(0, Math.min(rm.w - VW, HUB.x - VW / 2))); HUB.camY = Math.round(Math.max(0, Math.min(rm.h - VH, HUB.y - VH / 2)));
  cx.save(); cx.translate(-HUB.camX, -HUB.camY); const sm = cx.imageSmoothingEnabled; cx.imageSmoothingEnabled = false;
  cx.drawImage(B.bg, 0, 0, rm.w, rm.h);
  const list = R === "farm" ? [...HUB_FURN.farm, ...farmFurn()] : HUB_FURN[R] ?? [];
  for (const it of list) if (it.flat && !it.em) hubFurn(it);
  if (R === "hall") hallPlaques(false, t);
  if (R === "main" && MERCH_ON) drawStall(t);
  // 依腳的 y 排序：家具、NPC、玩家、寵物
  const ents = list.filter((it) => !it.flat && !it.em).map((it) => ({ y: hubFoot(it), f: () => hubFurn(it) }));
  for (const n of roomNpcs()) if (!n.furn) ents.push({ y: n.y + 18, f: () => drawNpcHub(n, t) });
  ents.push({ y: HUB.y + 12, f: drawHubPlayer });
  if (R === "main") {
    const cs = spr("story/cat"); if (cs) ents.push({ y: 412, f: () => blit(cs, 552, 404, animF(3), 32) });
    const wx = 480 + Math.cos(t * 0.45) * 120, wy = 318 + Math.sin(t * 0.45) * 46 - 22, ws = spr("hub/pet_wisp");   // 燈靈繞著營火飄
    if (ws) ents.push({ y: wy + 40, f: () => { glow(wx, wy, 26, "74,208,224", 0.25); blit(ws, wx, wy + Math.sin(t * 3) * 3, animF(3), 22); } });
  }
  ents.sort((a, b) => a.y - b.y); for (const e of ents) e.f();
  // 光影
  if (light) {
    cx.globalCompositeOperation = "multiply"; cx.drawImage(B.mul, 0, 0, rm.w, rm.h);
  }
  if (G.bloomK) cx.globalCompositeOperation = "lighter";
  if (light && G.bloomK) {
    cx.globalAlpha = G.bloomK;
    cx.drawImage(B.add, 0, 0, rm.w, rm.h);
    cx.globalAlpha = 1;
  }
  if (R === "main") { glow(480, 370, 110, "255,140,60", 0.1 + 0.05 * Math.sin(t * 7)); glow(PORTAL.x, 86, 110, "140,90,255", 0.12 + 0.05 * Math.sin(t * 2)); }
  else if (R === "work") glow(204, 170, 160, "255,110,40", 0.1 + 0.06 * Math.sin(t * 6));
  else if (R === "hall") glow(640, 250, 130, "255,200,80", 0.1 + 0.04 * Math.sin(t * 2));
  cx.globalCompositeOperation = "source-over";
  if (R === "hall") hallPlaques(true, t);
  if (R === "farm") farmGlow(t);
  // 發光物件（不受光影變暗）
  if (R === "farm") { const ws = spr("hub/farm_water"); if (ws) for (let x = 0; x < rm.w; x += 40) blit(ws, x + 20, 158, animF(3, x * 0.01), 40); }
  for (const it of list) if (it.em) hubFurn(it);
  if(R==="work"){G.folio?.exhibit(cx,"wolf",980,263,3);G.folio?.exhibit(cx,"titan",1160,263,3);}
  if (R === "main") { const fs = spr("story/campfire"); if (fs) blit(fs, 480, 374, animF(8), 32); }
  cx.imageSmoothingEnabled = sm;
  for (const p of HUB.parts) { cx.globalAlpha = Math.min(1, p.life) * (p.ff ? 0.5 + 0.5 * Math.sin(t * 6 + p.x) : 1); cx.fillStyle = p.c; cx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); } cx.globalAlpha = 1;
  if (HUB.near?.furn) glow(HUB.near.x, HUB.near.y - 34, 56, "255,230,160", 0.16 + 0.05 * Math.sin(t * 5));   // 走近布告欄／附魔台／衣櫃時發一點光
  // 牌子、門牌
  if (R === "main") {
    miniSign(PORTAL.x, 40, _L("🌀 深淵入口"), "#e8d8ff");
    { const d = DATA.difficulty[meta.diff ?? "normal"] ?? DATA.difficulty.normal; cx.font = "10px Cubic11, sans-serif"; const Bq = 5, o = ovalPlate(146, 250, ovNeed(cx.measureText(d.name).width / 2, 6, Bq), Bq, PLATE_DARK, false, ""); cx.textAlign = "center"; cx.fillStyle = d.color; cx.fillText(d.name, o.xc, o.yc + 4); }   // 難度石碑：現在的難度
    { const ids = Object.keys(DATA.artifacts).slice(0, 3); ids.forEach((id, i) => { const s = spr("weapons/" + id), x = 724 + i * 36, y = 202 + Math.sin(t * 2 + i) * 2; glow(x, y, 20, "255,80,80", 0.16); if (s) { const sc = Math.min(28 / s.w, 18 / s.h); cx.drawImage(s.img, 0, 0, s.w, s.h, x - s.w * sc / 2, y - s.h * sc / 2, s.w * sc, s.h * sc); } }); }   // 莫格櫃台上的神器
  }
  const b = Math.round(Math.sin(t * 2.4) * 2);
  if (rm.L) miniSign(44, rm.doorY - 82 + b, R === "main" ? _L("🌱 田園 ←") : _L("← 回大廳"), R === "main" ? "#9aff7a" : "#c8a0ff");
  if (rm.R) miniSign(rm.w - 44, rm.doorY - 82 - b, R === "main" ? _L("工坊 🔧 →") : _L("回大廳 →"), R === "main" ? "#ffc87a" : "#ffb070");
  if (rm.D) miniSign(rm.dx - 92, rm.h - 42 + b, _L("🏆 成就展示廳 ↓"), "#ffe28a");
  if (rm.U) miniSign(rm.ux, 14 + b, _L("↑ 回大廳"), "#c8a0ff");
  for (const s of HUB_SIGNS[R] ?? []) { if (s[3]) sign(s[0], s[1], s[2], s[3], s[4]); else miniSign(s[0], s[1] - 10, s[2], s[4]); }
  for (const n of roomNpcs()) if (n.mini) miniSign(n.x, n.sy - 10, n.role, n.col); else if (!n.nosign) {
    // 展示廳的入口正對獎盃。將名牌偏向側邊，不動互動座標。
    const dx = n.id === "trophy" ? 94 : 0;
    sign(n.x + dx, n.sy, n.role, n.name, n.col);
  }
  if (R === "farm") farmSigns(t);
  if (R === "main" && !HUB.modal && hallInfo().nw) bubble(rm.dx - 92, rm.h - 82, _L("有新成就可以看"));
  if (!HUB.modal) {
    if (R === "main" && MERCH_ON && HUB.near !== SHOP_NPC && !merchSeen()) bubble(SHOP_NPC.x, SHOP_NPC.sy - SIGN_H - 20, _L("今天有新貨"));
    const n = HUB.near;
    if (n && n.plot != null) { const s = farmNearText(n.plot); if (s) bubble(n.x, n.by, s); }
    else if (n && n.pl != null) { const g = hallInfo().gs[n.pl]; if (g) bubble(n.x, 124, _L`${g.g} ${g.n} / ${g.L.length}　${isTouch ? _L("按按鈕看") : _L("E 查看")}`); }
    else if (n) bubble(n.x, n.sy - SIGN_H - 20, isTouch ? _L("按右下角按鈕") : _L("E 互動"));
    else if (HUB.inPortal) bubble(PORTAL.x, 120, isTouch ? _L("按右下角按鈕出發") : _L("E 出發"));
    if (R !== "main" && (rm.L || rm.R) && Math.abs(HUB.y - rm.doorY) < 70 && (rm.R ? HUB.x > rm.w - 170 : HUB.x < 170)) bubble(rm.R ? rm.w - 90 : 90, rm.doorY - 120, rm.R ? _L("往右走回大廳 →") : _L("← 往左走回大廳"));
  }
  cx.restore();
  if (!HUB.modal) { cx.fillStyle = "rgba(3,17,19,0.84)"; cx.fillRect(0,VH-23,VW,23); cx.fillStyle="#52644b"; cx.fillRect(0,VH-23,VW,1); cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#e0e5ca"; cx.fillText(R === "main" ? (isTouch ? _L("左半邊拖曳移動・點 NPC 直接走過去") : _L("WASD 移動・E 互動・也可以直接點 NPC")) : R === "hall" ? (isTouch ? _L("左半邊拖曳移動・點牆上的成就牌直接走過去") : _L("WASD 移動・E 查看・也可以直接點牆上的成就牌")) : (isTouch ? _L("左半邊拖曳移動・點門口直接走回大廳") : _L("WASD 移動・E 互動・也可以直接點門口走回大廳")), VW / 2, VH - 10); }
  hubToastDraw(); fadeDraw();
}
function fadeDraw() { if (HUB.fade > 0) { cx.fillStyle = `rgba(5,4,12,${HUB.fade.toFixed(3)})`; cx.fillRect(0, 0, VW, VH); } }
// 小牌子（一行字）：門口、深淵入口、種子櫃
function miniSign(x, y, txt, col) {
  cx.font = "11px Cubic11, sans-serif"; const B = 6, o = ovalPlate(x, y, ovNeed(cx.measureText(txt).width / 2, 7, B), B, PLATE_DARK, false, "");
  cx.textAlign = "center"; cx.fillStyle = col; fillTextIc(txt, o.xc, o.yc + 4, 11);
}
// 流浪商人腳邊的地毯（R1 貼圖）上擺著今天的三樣貨（買走的那格空著）
function drawStall(t) {
  const st = merchStock(), got = merchGot(), x0 = SHOP_NPC.x, y0 = 506;
  st.forEach((it, i) => {
    if (got.includes(i)) return; const x = x0 - 40 + i * 40, y = y0 - 2 + Math.sin(t * 2 + i) * 1.5, s = spr((it.kind === "w" ? "weapons/" : "relics/") + it.id);
    glow(x, y, 15, "140,255,200", 0.2 + 0.06 * Math.sin(t * 3 + i));
    if (s) { const sc = Math.min(22 / s.w, 16 / s.h); cx.drawImage(s.img, 0, 0, s.w, s.h, Math.round(x - s.w * sc / 2), Math.round(y - s.h * sc / 2), s.w * sc, s.h * sc); }
    else { cx.fillStyle = "#ffe08a"; cx.font = "13px sans-serif"; cx.textAlign = "center"; cx.fillText(it.kind === "r" ? DATA.relics[it.id].icon : "⚔", x, y + 4); }
  });
}
const OV_U = 2, OV_N = 2.4, SIGN_H = 48;
const ovF = (r) => r >= 1 ? 0 : Math.pow(1 - Math.pow(r, OV_N), 1 / OV_N);
// 文字半寬 hw、離中心最遠 e（px），牌子半高 B 格 → 需要的半寬（格）
const ovNeed = (hw, e, B) => Math.max(Math.ceil(B * 1.7), Math.ceil((hw + 3) / Math.max(0.3, ovF(e / ((B - 1) * OV_U))) / OV_U) + 1);
const PLATE_DARK = { out: "#041313", hi: "#f2d494", rim: "#b58b49", lo: "#79532d", fill: "#0c2827", sh: "#051716" };
const PLATE_LIGHT = { out: "#2a1808", hi: "#fff6d0", rim: "#f2c75c", lo: "#b07a26", fill: "#ffe08a", sh: "#ffe9a6" };
function ovalPlate(x, y, A, B, p, tail, gem) {
  const U = OV_U, xc = Math.round(x / U) * U, yc = Math.round(y / U) * U, R = [];
  for (let j = -B; j < B; j++) R.push(Math.max(1, Math.round(A * ovF(Math.abs(j + 0.5) / B))));
  const r = (j) => j < -B || j >= B ? 0 : R[j + B], row = (j, hw) => { if (hw > 0) cx.fillRect(xc - hw * U, yc + j * U, hw * 2 * U, U); };
  cx.fillStyle = p.out; for (let j = -B - 1; j <= B; j++) row(j, Math.max(r(j) + (r(j) ? 1 : 0), r(j - 1), r(j + 1)));
  if (tail) { cx.fillRect(xc - 3 * U, yc + B * U, 6 * U, U); cx.fillRect(xc - 2 * U, yc + (B + 1) * U, 4 * U, U); cx.fillRect(xc - U, yc + (B + 2) * U, 2 * U, U); }
  for (let j = -B; j < B; j++) { cx.fillStyle = j < -B * 0.4 ? p.hi : j < B * 0.35 ? p.rim : p.lo; row(j, r(j)); }
  if (tail) { cx.fillStyle = p.lo; cx.fillRect(xc - 2 * U, yc + B * U, 4 * U, U); cx.fillRect(xc - U, yc + (B + 1) * U, 2 * U, U); }
  let top = true; for (let j = -B; j < B; j++) { const hw = Math.min(r(j) - 1, r(j - 1), r(j + 1)); if (hw <= 0) continue; cx.fillStyle = top ? p.sh : p.fill; top = false; row(j, hw); }
  if (p === PLATE_DARK && B >= 6) {
    cx.fillStyle = "#22493e"; row(-B + 2, Math.max(1,r(-B + 2)-4));
    cx.fillStyle = "#183932"; row(-B + 3, Math.max(1,r(-B + 3)-4));
    cx.fillStyle = "#6d603c"; row(B - 2, Math.max(1,r(B - 2)-5));
  }
  if (gem) for (const s of [-1, 1]) { const gx = xc + s * (r(0) - 3) * U - U; cx.fillStyle = p.out; cx.fillRect(gx - U, yc - 2 * U, 4 * U, 4 * U); cx.fillStyle = gem; cx.fillRect(gx, yc - U, 2 * U, 2 * U); cx.fillStyle = "#ffffff"; cx.fillRect(gx, yc - U, U, U); }
  return { xc, yc };
}
function sign(x, y, t1, t2, col) {
  if (x < HUB.camX - 60 || x > HUB.camX + VW + 60 || y < HUB.camY || y > HUB.camY + VH + SIGN_H) return;
  const B = 10; cx.font = "12px Cubic11, sans-serif"; const w1 = cx.measureText(t1).width; cx.font = "10px Cubic11, sans-serif"; const w2 = cx.measureText(t2).width;
  const A = Math.max(ovNeed(w1 / 2, 12, B), ovNeed(w2 / 2, 13, B)) + 3;   // +3 格留給兩端的寶石
  const { xc, yc } = ovalPlate(x, y - SIGN_H + (B + 1) * OV_U, A, B, PLATE_DARK, true, col);
  cx.textAlign = "center"; cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = col; fillTextIc(t1, xc, yc - 1, 12); cx.fillStyle = "#e6dcc4"; cx.font = "10px Cubic11, sans-serif"; cx.fillText(t2, xc, yc + 11);
}
function bubble(x, y, s) { cx.font = "12px Cubic11, sans-serif"; const B = 6, b = Math.round(Math.sin(performance.now() / 200)) * OV_U, { xc, yc } = ovalPlate(x, y + b, ovNeed(cx.measureText(s).width / 2, 7, B), B, PLATE_LIGHT, true, ""); cx.fillStyle = "#1a1408"; cx.textAlign = "center"; cx.fillText(s, xc, yc + 4); }
function drawNpcHub(n, t) {
  const sp = spr("story/villager_" + n.spr); cx.fillStyle = "rgba(0,0,0,0.35)"; cx.beginPath(); cx.ellipse(n.x, n.y + 18, 12, 4, 0, 0, TAU); cx.fill();
  if (HUB.near === n) glow(n.x, n.y + 6, 40, "255,230,140", 0.18 + 0.06 * Math.sin(t * 5));
  if (sp) blit(sp, n.x, n.y, animF(2, n.x * 0.01), 48, n.flip ?? n.x > hubRm().w / 2); else { cx.fillStyle = n.col; cx.fillRect(n.x - 8, n.y - 14, 16, 30); }
}
function drawHubPlayer() {
  const sk = ownedSkin(meta.skin), pose = HUB.moving ? "walk" : "idle", ps = (sk && sk !== "explorer" && spr(`player/skin_${sk}_${pose}`)) || spr("player/player_" + pose);
  const c = DATA.chars[ownedChar(meta.char)]; cx.strokeStyle = c?.color ?? "#4a8aff"; cx.lineWidth = 2; cx.globalAlpha = 0.6; cx.beginPath(); cx.ellipse(HUB.x, HUB.y + 13, 15, 6, 0, 0, TAU); cx.stroke(); cx.globalAlpha = 1;
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(HUB.x, HUB.y + 12, 12, 5, 0, 0, TAU); cx.fill();
  if (globalThis.window?.MoonSkins?.hub(cx, HUB, sk, G.bloomK, G.lowFx)) drawArmOn({ arm: armWear(), armHide: !!meta.armHide }, HUB.x, HUB.y);
  else if (ps) { const dw = ps.w >= 48 ? 48 : 46, dh = dw * ps.h / ps.w; blit(ps, HUB.x, HUB.y + 12 - dh * ((ps.h >= 48 ? 42 : 21) / ps.h) + dh / 2, animF(HUB.moving ? 10 : 3), dw, HUB.face < 0); drawArmOn({ arm: armWear(), armHide: !!meta.armHide }, HUB.x, HUB.y); }   /* 12-13 穿著的盔甲 */
  else { cx.fillStyle = "#4a8aff"; cx.beginPath(); cx.arc(HUB.x, HUB.y, 12, 0, TAU); cx.fill(); }
}

// ---------------------------------------------------------------- 介面（DOM）：右上選單、結晶、手機互動鍵、各 NPC 的視窗
function hubCss() {
  if ($("hubCss")) return; const s = document.createElement("style"); s.id = "hubCss";
  s.textContent = `#hubUI{position:fixed;inset:0;pointer-events:none;z-index:5;font-family:Cubic11,sans-serif}
#hubUI .hb{pointer-events:auto;position:absolute;background:rgba(20,16,30,.88);color:#f0e6c8;border:2px solid #c9a45a;padding:6px 12px;font:14px Cubic11,sans-serif;cursor:pointer;box-shadow:0 2px 0 #000}
#hubCry{position:absolute;left:10px;top:10px;background:rgba(10,10,20,.75);color:#7ae8ff;padding:5px 10px;border:1px solid #33385a;font-size:15px}
#hubMenu{right:10px;top:10px}#hubUse{right:max(24px,env(safe-area-inset-right));bottom:24px;width:84px;height:84px;padding:0!important;border:0!important;display:flex;align-items:center;justify-content:center;clip-path:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%);background-image:linear-gradient(rgba(60,44,10,.35),rgba(30,20,6,.6)),url("art/claude/tiles/s1_wall_top.png?v=202612181937")!important;background-size:auto,36px 36px;background-color:rgba(255,210,90,.3)!important;image-rendering:pixelated;box-shadow:inset 0 3px 0 rgba(255,255,255,.22),inset 0 -4px 0 rgba(0,0,0,.35)!important}#hubUse img{width:58%;image-rendering:pixelated;pointer-events:none}#hubUse:active{transform:scale(.94)}
.hubModal{position:fixed;inset:0;background:rgba(4,3,10,.62);display:flex;align-items:center;justify-content:center;z-index:30;animation:hubIn .16s ease-out}
@keyframes hubIn{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}
.hubCard{width:min(680px,94vw);max-height:88vh;overflow:auto;background:linear-gradient(#221a30,#151220);border:3px solid #c9a45a;box-shadow:0 0 0 3px #000,0 10px 40px rgba(0,0,0,.6);color:#e8e0d0;padding:14px 16px;font-family:Cubic11,sans-serif}
.hubHead{display:flex;align-items:center;gap:10px;margin-bottom:8px}.hubHead h3{margin:0;flex:1;font-size:20px;letter-spacing:1px}.hubHead .hc{color:#7ae8ff}.hubHead button{background:none;border:1px solid #6a5a80;color:#ddd;font-size:18px;cursor:pointer;padding:2px 10px}
.hubSay{white-space:pre-line;background:rgba(0,0,0,.3);border-left:3px solid #c9a45a;padding:6px 10px;margin:0 0 10px;color:#d8ccb0;font-size:14px}
.hubGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.artC{background:#102c29;border:2px solid #507568;padding:8px;text-align:center;cursor:pointer;position:relative}.artC canvas{image-rendering:pixelated;display:block;margin:0 auto 4px;filter:none}
.artC.own{border-color:#7affc8}.artC.carry{box-shadow:inset 0 0 0 2px #97382e;border-color:#ff5a5a}.artC.sel{outline:2px solid #ffe08a}.artC b{color:#ff8a8a;display:block;font-size:14px}.artC small{color:#b0cabb}
.artD{display:flex;gap:12px;align-items:flex-start;background:rgba(0,0,0,.28);padding:10px;margin-bottom:10px;border:1px solid #507568}.artD canvas{image-rendering:pixelated;flex:none;position:static!important}.artD p{margin:4px 0;font-size:13px;line-height:1.5}
.hubBtn{background:#3a2a50;color:#fff;border:2px solid #c9a45a;padding:8px 14px;font:15px Cubic11,sans-serif;cursor:pointer;margin:4px 4px 0 0}.hubBtn.big{font-size:18px;padding:12px 18px;width:100%;margin:6px 0 0}.hubBtn.go{background:linear-gradient(#b07a24,#7a4a10)!important;border-color:#ffe08a!important;font-size:20px!important}.hubBtn:disabled{opacity:.5;cursor:default}.hubBtn.warn{background:#6a2a2a}
.chWrap{display:flex;align-items:center;gap:8px}.chArrow{background:#051919;border:2px solid #6a5a80;color:#fff;font-size:26px;width:48px;height:120px;cursor:pointer}
.chCard{flex:1;display:grid;grid-template-columns:150px 1fr;gap:4px 14px;align-items:center;text-align:left;padding:10px;background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.08),transparent 60%);border:2px solid #507568;touch-action:pan-y;user-select:none}
.chCard canvas{image-rendering:pixelated;display:block;width:140px!important;height:140px!important;position:static!important;grid-row:1/7;grid-column:1!important;margin:0 auto}.chCard>*{grid-column:2}.chCard .hubBtn{width:auto}.chCard h4{margin:4px 0;font-size:22px}.chCard p{font-size:13px;line-height:1.6;margin:2px 0;color:#d8d0c0}
.chDots{text-align:center;margin-top:6px}.chDots i{display:inline-block;width:8px;height:8px;margin:0 3px;background:#4a4460}.chDots i.on{background:#ffe08a}
.hubMove{border:1px dashed #507568;padding:8px;margin-top:4px}
.shopG{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.shopC{cursor:default;display:flex;flex-direction:column;gap:4px}.shopC b{color:#8affc8}.shopC p{font-size:12px;line-height:1.5;margin:0;color:#d8d0c0;flex:1;text-align:left}.shopC .hubBtn{margin:4px 0 0;width:100%}.shopC.own{opacity:.75}
.shopF{font-size:12px;color:#b0cabb;margin-top:8px;line-height:1.6}
.hubHead canvas{image-rendering:pixelated;position:static!important;flex:none}
.hallSum{display:flex;align-items:center;gap:10px;margin:0 0 10px;font-size:14px;color:#ffe08a}.hallBar{flex:1;min-width:32px;height:10px;background:#051919;border:2px solid #000}.hallBar i{display:block;height:100%;background:linear-gradient(#ffe08a,#c9a45a)}
.hallL{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:6px}
.hallA{display:flex;gap:10px;align-items:center;background:#102c29;border:2px solid #426257;padding:6px 8px;opacity:.72}.hallA.got{opacity:1;border-color:#c9a45a;background:#1c4036}.hallA.nw{box-shadow:inset 3px 0 #db5c3d}
.hallA .ic{font-size:22px;width:30px;text-align:center;flex:none}.hallA>div:last-child{flex:1;min-width:0}.hallA b{display:block;font-size:14px;color:#c8c0a8}.hallA.got b{color:#ffd25a}.hallA span{display:block;font-size:12px;color:#b8cec3;line-height:1.4}.hallA small{font-size:11px;color:#8a84a0}.hallA em{font-style:normal;color:#ff9a5a;font-size:11px;margin-left:6px}
.hallA i{display:block;height:5px;margin:3px 0 1px;background:linear-gradient(90deg,#ffd25a var(--p),#051919 var(--p))}
.hallG{display:grid;grid-template-columns:repeat(auto-fill,minmax(116px,1fr));gap:8px}.hallG button{min-width:0;overflow-wrap:anywhere;background:#102c29;border:2px solid #507568;color:#e8e0d0;padding:8px 4px;cursor:pointer;font:13px Cubic11,sans-serif;position:relative}.hallG button.full{border-color:#ffd25a;box-shadow:inset 0 0 0 2px #846136}.hallG canvas{image-rendering:pixelated;display:block;margin:0 auto 4px;position:static!important}.hallG small{display:block;color:#b0cabb}.hallG em{position:absolute;right:4px;top:3px;font-style:normal;color:#ff9a5a;font-size:11px}
.hallRec{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px}.hallRec div{background:#102c29;border:2px solid #426257;padding:8px 10px}.hallRec b{display:block;color:#a4d6bb;font-size:12px;font-weight:normal}.hallRec span{font-size:19px;color:#ffe08a}
.farmH{margin:12px 0 6px;padding:4px 8px;border-left:3px solid #c45b3f;color:#ffe3a2;font-size:15px;background:#09201f}.farmC b{color:#a8ffc0}.artD .hallBar{margin-top:6px;max-width:260px}`;
  document.head.appendChild(s);
}
function hubUiInit() {
  if (HUB.ui || !HUB.on) return; hubCss();
  const u = document.createElement("div"); u.id = "hubUI"; u.style.display = "none";
  u.innerHTML = `<div id="hubCry"></div><button class="hb" id="hubMenu"></button><button class="hb" id="hubUse"><img src="art/claude/ui/btn_swap.png?v=202612181937" alt=""></button>`; /** @type {any} */ (u.querySelector("#hubMenu")).textContent = _L("☰ 更多"); /** @type {any} */ (u.querySelector("#hubUse")).setAttribute("aria-label", _L("互動"));
  document.body.appendChild(u); HUB.ui = u;
  /** @type {any} */ (u.querySelector("#hubMenu")).onclick = () => hubOpen("more");
  /** @type {any} */ (u.querySelector("#hubUse")).onclick = () => hubUse();
  const lb = $("lobby"); if (lb) { const b = document.createElement("button"); b.className = "meta"; b.textContent = _L("🏰 回到大廳廣場"); b.style.cssText = "position:sticky;top:0;z-index:3;width:100%;margin-bottom:8px;border-color:#c9a45a;color:#ffe08a"; b.onclick = () => { HUB.menu = false; setState("lobby"); }; lb.insertBefore(b, lb.firstChild); }
  cv.addEventListener("pointerdown", (e) => { if (!hubActive() || HUB.modal) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VW + HUB.camX, y = (e.clientY - r.top) / r.height * VH + HUB.camY, rm = hubRm();
    const n = roomNpcs().find((q) => Math.hypot(q.x - x, q.y - y) < 34 || (q.furn && Math.abs(q.x - x) < 44 && y < q.y && y > q.y - 120)); if (n) { HUB.tgt = { x: n.x, y: (n.ny ?? n.y) + 30, npc: n }; hubVia(); return; }
    if (Math.abs(y - rm.doorY) < 80 && ((rm.L && x < 110) || (rm.R && x > rm.w - 110))) { HUB.tgt = { x: x < rm.w / 2 ? 0 : rm.w, y: rm.doorY }; return; }   // 12-18 點門口直接走過去
    if (rm.D && Math.abs(x - rm.dx) < 60 && y > rm.h - 80) { HUB.tgt = { x: rm.dx, y: rm.h }; return; }   // 12-18 點樓梯口／拱門直接走過去
    if (rm.U && Math.abs(x - rm.ux) < 60 && y < 132) { HUB.tgt = { x: rm.ux, y: 40 }; hubVia(); return; }
    if (HUB.room === "main" && Math.hypot(PORTAL.x - x, PORTAL.y - y) < 70) { HUB.tgt = { x: PORTAL.x, y: PORTAL.y + 40 }; return; }
    if (!isTouch) { HUB.tgt = { x, y }; hubVia(); } });
  addEventListener("keydown", (e) => { if (!hubActive()) return; if (HUB.modal) { if (e.key === "Escape") hubClose(); return; } if (e.code === "KeyE" || e.key === "Enter") hubUse(); if (e.key === "Escape") hubOpen("more"); });
}
// 成就展示廳：點的地方直線走會撞到中間的獎盃台／石像／圍欄，就先繞到旁邊（下面那條走道 y 400）
function hubVia() {
  const T = HUB.tgt; if (!T) return; if (HUB.room === "farm") { farmVia(T); return; } if (HUB.room !== "hall") return;
  let hit = false; for (let k = 1; k < 24 && !hit; k++) { const x = HUB.x + (T.x - HUB.x) * k / 24, y = HUB.y + (T.y - HUB.y) * k / 24; hit = x > 470 && x < 810 && y > 228 && y < 372; }
  if (!hit) return;
  const s = HUB.x + T.x < 1280 ? 440 : 840, yS = HUB.y > 300 ? 400 : 220, yT = T.y > 300 ? 400 : 220;   // 從比較近的那一邊繞
  T.via = yS === yT ? [{ x: s, y: yS }] : [{ x: s, y: yS }, { x: s, y: yT }];
}
function hubUse() { if (HUB.modal) return; if (HUB.near) hubOpen(HUB.near.id); else if (HUB.inPortal) hubOpen("start"); }
function hubOnState(s) {   // 11_panels setState 會叫：大廳廣場開著就把舊的按鈕大廳藏起來
  if (!HUB.on) return; hubUiInit();
  const act = s === "lobby" && !HUB.menu; if (HUB.ui) HUB.ui.style.display = act ? "" : "none";
  if (act && $("lobby")) /** @type {any} */ ($("lobby")).style.display = "none";
  if (!act) hubClose();
  if (act) { HUB.room = "main"; HUB.fade = 0; HUB.x = 480; HUB.y = 470; HUB.tgt = null; HUB.inPortal = false; }
}
// 把原本大廳裡的區塊（難度列、升級列）暫時搬進視窗，關掉再搬回去（購買／切換的程式完全沿用）
function borrow(id, into) { const el = $(id); if (!el || !el.parentNode) return; HUB.back.push([el, el.parentNode, el.nextSibling]); into.appendChild(el); }
function hubClose() { if (!HUB.modal) return; for (const [el, p, nx] of HUB.back.reverse()) p.insertBefore(el, nx); HUB.back = []; HUB.modal.remove(); HUB.modal = null; HUB.buyArm = ""; }
// 12-06 〈下一份宣告〉彩蛋：撿到那本手記的紙條後，四個 NPC 的招呼下面多一句（越多張說越多）
function hubEgg(id) {
  const L = LORE2?.HUB?.[id]; if (!L) return ""; const n = lore2Have().size; let pool = null;
  for (const [min, lines] of L) if (n >= min) pool = lines;
  return pool ? _L("\n「") + pool[Math.floor(Math.random() * pool.length)] + _L("」") : "";
}
function modal(title, say) {
  hubClose(); const m = document.createElement("div"); m.className = "hubModal";
  m.innerHTML = `<div class="hubCard"><div class="hubHead"><h3></h3><span class="hc"></span><button>✕</button></div>${say ? `<div class="hubSay"></div>` : ""}<div class="hubBody"></div></div>`;
  /** @type {any} */ (m.querySelector("h3")).textContent = title; if (say) /** @type {any} */ (m.querySelector(".hubSay")).textContent = say;
  /** @type {any} */ (m.querySelector(".hc")).textContent = `💎 ${Math.floor(meta.crystals)}`;
  /** @type {any} */ (m.querySelector(".hubHead button")).onclick = hubClose; m.addEventListener("pointerdown", (e) => { if (e.target === m) hubClose(); });
  document.body.appendChild(m); HUB.modal = m; return /** @type {HTMLElement} */ (m.querySelector(".hubBody"));
}
function hubRefresh() { if (!HUB.modal) return; const h = HUB.modal.querySelector(".hc"); if (h) h.textContent = `💎 ${Math.floor(meta.crystals)}`; const k = HUB.modal.dataset.k; if (k === "art") artBody(); else if (k === "char") charBody(); else if (k === "shop") shopBody(); else if (k === "armor") armBody(); else if (k === "ench") enchBody(); else if (k === "farm") HUB.farmRe?.(); }
// 12-06 主人：第一局自動用究極簡單；第二局開始前讓玩家自己選一次難度（只問一次；自己點過難度的人不問）
function diffAsk() { let picked = false, asked = false; try { picked = localStorage.getItem("abyss_diff_picked") === "1"; asked = localStorage.getItem("abyss_diff_asked") === "1"; } catch { } return !picked && !asked && (meta.runs ?? 0) >= 1 && !G.R?.modRun; }
function hubOpen(id) {
  SFX.pick?.();
  if (id === "start" && diffAsk()) id = "diff2";
  if (id === "diff2") { try { localStorage.setItem("abyss_diff_asked", "1"); } catch { } const b = modal(_L("⚔ 這局要玩什麼難度？"), _L("歐恩：「第一局是究極簡單，帶你熟悉一下。從這局開始你自己選——普通以上結晶可以全部帶回來。選好就往傳送門走吧。」")); renderDiff(); borrow("diffRow", b); borrow("diffInfo", b); borrow("todayState", b); }
  else if (id === "diff") { const b = modal(_L("⚔ 選擇難度"), _L("歐恩：「越深的黑暗，越亮的結晶。選好就往傳送門走吧。」") + hubEgg("diff")); renderDiff(); borrow("diffRow", b); borrow("diffInfo", b); borrow("todayState", b); }
  else if (id === "up") { const b = modal(_L("💎 永久升級"), _L("巴頓：「結晶拿來，我幫你把骨頭打硬一點。每一級都永久有效。」") + hubEgg("up")); renderLobby(); borrow("metaShop", b); }
  else if (id === "art") { modal(_L("✦ 神器商店"), _L("莫格：「這些都是從深淵底下撈上來的……買下來，每局開場都能帶一把。」") + hubEgg("art")); HUB.modal.dataset.k = "art"; artBody(); }
  else if (id === "char") { modal(_L("🎭 選擇職業"), _L("薇拉：「左右滑看看，每個職業都有自己的絕活。」") + hubEgg("char")); HUB.modal.dataset.k = "char"; HUB.ci = Math.max(0, Object.keys(DATA.chars).indexOf(ownedChar(meta.char))); charBody(); }
  else if (id === "shop") { try { localStorage.setItem("abyss_merch_seen", merchDay()); } catch { } modal(_L("🧳 流浪商人"), _L("鈴：「路過這裡，今天帶了三樣。買了我就幫你塞進包包，下一局開場直接帶著走。明天我就換別的貨了。」")); HUB.modal.dataset.k = "shop"; anaEv("shop", { a: "open" }); shopBody(); }
  else if (id === "armor") { modal(_L("🚪 衣櫃"), _L("從前三大關的守護者身上掉下來的盔甲都收在這裡。每個部位挑一件穿，可以混搭；同一套穿 2 件、3 件有套裝效果。任何難度都能穿（每日挑戰除外）。")); HUB.modal.dataset.k = "armor"; armBody(); }   // 12-13
  else if (id === "ench") { modal(_L("✨ 附魔台"), _L("書頁上的字在發光。用結晶把附魔一級一級往上升，最高 255 級，每升一級效果都加一樣多；越後面越貴（第 1 級 1000、第 255 級 1000 萬）。附魔永久有效、任何難度都有（每日挑戰除外）。")); HUB.modal.dataset.k = "ench"; enchBody(); }   // 12-13 附魔第一批
  else if (id === "gard") farmOpen("gard");   // 12-18 階段 B 田園
  else if (id === "craft" || (id.startsWith("w_") && id !== "w_store")) G.forge?.open(id);
  else if (id === "f_seed" || id === "w_store") farmOpen("store");
  else if (id === "f_altar") farmOpen("altar");
  else if (id === "f_pot") farmOpen("pot");   // 12-18 階段 C 料理鍋
  else if (/^plot\d$/.test(id)) farmOpen("plot", +id.slice(4));
  else if (/^[fw]_/.test(id)) { const sp = [...HUB_SPOTS.farm, ...HUB_SPOTS.work].find((q) => q.id === id); if (sp) modal(_L`${sp.role}（準備中）`, sp.say); }   // 12-18 田園／工坊的設施
  else if (/^pl\d$/.test(id)) hallPlaqueBody(+id.slice(2));   // 12-18 成就展示廳
  else if (id === "trophy") hallAllBody();
  else if (id === "rec") hallRecBody();
  else if (id === "cur") hallCurBody();
  else if (id === "start") startBody();
  else if (id === "more") { hubClose(); HUB.menu = true; renderLobby(); setState("lobby"); }
}
// ---------------------------------------------------------------- 12-18 田園（階段 B）：田、作物、種子櫃・倉庫、靈花祭壇（規則和存檔在 04c_farm.js）
// 10 塊石花台（原生座標）：0～3 前排亮著的、4 前排最右、5～9 後排；開墾照這個順序
const FARM_POS = [[41, 194], [153, 194], [265, 194], [377, 194], [489, 194], [41, 94], [153, 94], [265, 94], [377, 94], [489, 94]];
const FARM_SPOTS = FARM_POS.map(([x, y], i) => ({ id: "plot" + i, plot: i, x: (x + 39) * 2, y: (y + 46) * 2, ny: (y + 46) * 2 + 14, by: (y - 6) * 2, sy: 0, furn: true, nosign: true, name: "", role: "", col: "#8af0a0" }));
const FARM_GAPS = [270, 494, 718, 942, 1150];   // 前排花台之間走得過去的空隙（遊戲 x）
function farmFurn() {
  const fs = farmState(), out = [];
  FARM_POS.forEach(([x, y], i) => {
    out.push(hubF(i < fs.open ? "farm_planter" : "farm_planter_locked", x, y, { ft: y + 42 }));
    const I = farmPlotInfo(fs.plots[i]); if (I) out.push(hubF(I.c.spr, x + 1, y - 64, { fr: I.ready ? 2 : I.p < 0.4 ? 0 : 1, ft: y + 42.5 }));
  });
  return out;
}
// 光影之後：靈花發光、長好的作物旁邊繞著亮點
function farmGlow(t) {
  const fs = farmState();
  FARM_POS.forEach(([x, y], i) => {
    const I = farmPlotInfo(fs.plots[i]); if (!I) return; const X = (x + 39) * 2;
    if (G.bloomK && I.c.spirit && I.p >= 0.4) glow(X, (I.ready ? y - 32 : y - 6) * 2, I.ready ? 62 : 30, I.k === "slava" ? "255,140,60" : I.k === "sfrost" ? "140,170,255" : "90,240,200", 0.22 + 0.06 * Math.sin(t * 3 + i));
    if (I.ready) for (let k = 0; k < 3; k++) { const a = t * 1.5 + k * 2.1 + i; cx.fillStyle = "#fff4b0"; cx.fillRect(Math.round(X + Math.cos(a) * 46), Math.round((y + 4) * 2 + Math.sin(a * 1.3) * 26), 2, 2); }
  });
}
// 花台上的小牌子：長好了、下一塊可以開墾、空地（有種子才提示）
function farmSigns(t) {
  const fs = farmState(), hasSeed = Object.keys(fs.seeds).length > 0, b = Math.round(Math.sin(t * 2.4) * 2);
  FARM_POS.forEach(([x, y], i) => {
    const X = (x + 39) * 2, Y = (y + 14) * 2;
    if (i >= fs.open) { if (i === fs.open) miniSign(X, Y, _L`💎${DATA.farm.cost[fs.open - DATA.farm.start]} 開墾`, "#ffe28a"); return; }
    const I = farmPlotInfo(fs.plots[i]);
    if (I?.ready) miniSign(X, Y + b, _L("✿ 可以收成"), "#fff0a0"); else if (!I && hasSeed) miniSign(X, Y, _L("🌱 可以種"), "#8af0a0");
  });
}
function farmNearText(i) {
  const fs = farmState(), E = isTouch ? _L("按按鈕") : "E";
  if (i >= fs.open) return fs.open >= DATA.farm.max ? "" : _L`${E} 開墾（💎${DATA.farm.cost[fs.open - DATA.farm.start]}）`;
  const I = farmPlotInfo(fs.plots[i]);
  if (!I) return _L`${E} 種田`;
  return I.ready ? _L`${I.c.name}長好了！${E} 收成` : _L`${I.c.name} 還要 ${farmTime(I.left)}`;
}
// 田園裡點的地方要穿過前排花台 → 先走到最近的空隙
function farmVia(T) {
  const lo = (y) => y > 440; if (lo(HUB.y) === lo(T.y)) return;
  const gx = FARM_GAPS.reduce((a, g) => Math.abs(g - HUB.x) + Math.abs(g - T.x) < Math.abs(a - HUB.x) + Math.abs(a - T.x) ? g : a);
  T.via = [{ x: gx, y: lo(HUB.y) ? 496 : 380 }, { x: gx, y: lo(T.y) ? 496 : 380 }];
}
function hubToast(s) { HUB.toast = { s, t: performance.now() / 1000 }; }
function hubToastDraw() { const T = HUB.toast; if (!T) return; const a = performance.now() / 1000 - T.t; if (a > 3.2) { HUB.toast = null; return; } cx.globalAlpha = Math.max(0, Math.min(1, (3.2 - a) * 2)); bubble(VW / 2, 58, T.s); cx.globalAlpha = 1; }
function farmAct(act, a, ok) {
  if (HUB.busy) return; HUB.busy = true;
  farmDo(act, a).then((j) => { SFX.pick(); const m = typeof ok === "function" ? ok(j) : ok; if (m) hubToast(m); }).catch((e) => { hubToast("⚠ " + e.message); }).finally(() => { HUB.busy = false; HUB.buyArm = ""; hubRefresh(); });
}
function farmHarvest() {
  const fs = farmState(), got = {}; let sd = 0;
  for (let j = 0; j < fs.open; j++) { const I = farmPlotInfo(fs.plots[j]); if (I?.ready) { got[I.c.name] = (got[I.c.name] || 0) + I.c.yield; if (!I.c.spirit) sd++; } }
  if (!Object.keys(got).length) { hubToast(_L("還沒有長好的")); return; }
  farmAct("harvest", { plot: -1 }, _L`🧺 收成：${Object.entries(got).map(([n, v]) => `${n} ×${v}`).join(_L("、"))}${sd ? _L`（種子還你 ${sd} 顆）` : ""}`);
}
function farmIcon(k, h = 56) {
  const c = document.createElement("canvas"), s = spr("hub/" + (farmCrop(k)?.spr ?? "")); c.width = Math.round(h * 76 / 80); c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; if (s) g.drawImage(s.img, 2 * s.w, 0, s.w, s.h, 0, 0, c.width, c.height); return c;
}
const fEl = (tag, cls = "", txt = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
// 一張作物卡（種子／收成）；btn＝[文字, 動作, 要不要先確認一次]
function farmCard(k, line, btn) {
  const C = farmCrop(k), c = fEl("div", "artC shopC farmC"); c.appendChild(farmIcon(k));
  c.append(fEl("b", "", C.name), fEl("small", "", C.spirit ? _L("🌸 靈花") : ["", _L("苔石地窖"), _L("冰晶礦坑"), _L("熔岩神殿")][C.floor] + _L("的作物")), fEl("p", "", line));
  if (btn) { const b = fEl("button", "hubBtn", btn[0]); /** @type {any} */ (b).onclick = btn[1]; if (btn[2]) b.classList.add("warn"); c.appendChild(b); }
  return c;
}
function farmGiftAuto() {
  if (HUB.giftTry || farmState().gift || (ACC.on && !ACC.ok)) return; HUB.giftTry = true;
  setTimeout(() => farmAct("gift", {}, _L("🎁 園丁送你新手種子：鈴光草 ×2、金穗 ×2！找一塊空田種下去吧")), 700);
}
function farmGiftBtn(box) {
  if (farmState().gift) return; const G2 = DATA.farm.gift;
  const b = fEl("button", "hubBtn big go", _L`🎁 領新手種子（${Object.entries(G2).map(([k, v]) => `${farmCrop(k).name} ×${v}`).join(_L("、"))}）`);
  /** @type {any} */ (b).onclick = () => farmAct("gift", {}, _L("🎁 拿到新手種子了！找一塊亮著的田種下去吧")); box.appendChild(b);
}
// 12-18 階段 C：料理圖示（dish_icons 一格一道，順序＝data.js farm.dishes）
function dishIcon(id, h = 48) {
  const c = document.createElement("canvas"), s = spr("hub/dish_icons"), i = Object.keys(DATA.farm.dishes).indexOf(id); c.width = c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; if (s && i >= 0) g.drawImage(s.img, i * s.w, 0, s.w, s.h, 0, 0, h, h); return c;
}
function farmPotBody(b, fs) {
  const D = DATA.farm.dishes, eat = fs.eat;
  const top = fEl("div", "artD"); if (eat) top.appendChild(dishIcon(eat, 56)); const tx = fEl("div");
  tx.append(fEl("b", "", eat ? _L`下一局帶：${D[eat].name}（還有 ${fs.dish[eat]} 份）` : _L("下一局沒有帶料理")), fEl("p", "", eat ? D[eat].desc : _L("煮好的料理按「帶這道」，下一局開場就會吃掉它。")));
  if (eat) { const x = fEl("button", "hubBtn", _L("不帶了")); /** @type {any} */ (x).onclick = () => farmAct("eat", { id: "" }, _L("下一局不帶料理")); tx.appendChild(x); }
  top.appendChild(tx); b.appendChild(top);
  const g = fEl("div", "hubGrid shopG");
  for (const [id, d] of Object.entries(D)) {
    const have = fs.dish[id] || 0, c = fEl("div", "artC shopC farmC" + (eat === id ? " sel" : "")); c.appendChild(dishIcon(id, 48));
    const can = (n) => Object.entries(d.need).every(([k, v]) => (fs.bag[k] || 0) >= v * n);
    c.append(fEl("b", "", d.name), fEl("small", "", have ? _L`有 ${have} 份` : _L("還沒煮過")), fEl("p", "", d.desc));
    const need = fEl("p", "", _L("材料：") + Object.entries(d.need).map(([k, v]) => `${farmCrop(k).name} ${Math.min(fs.bag[k] || 0, 99)}/${v}`).join(_L("、"))); need.style.color = can(1) ? "#a8ffc0" : "#c8a0a0"; c.appendChild(need);
    const ck = fEl("button", "hubBtn", _L("🍲 煮 1 份")); if (!can(1)) /** @type {any} */ (ck).disabled = true; /** @type {any} */ (ck).onclick = () => farmAct("cook", { id, n: 1 }, _L`🍲 煮好了${d.name}！`); c.appendChild(ck);
    if (can(5)) { const c5 = fEl("button", "hubBtn", _L("煮 5 份")); /** @type {any} */ (c5).onclick = () => farmAct("cook", { id, n: 5 }, _L`🍲 煮好了 5 份${d.name}！`); c.appendChild(c5); }
    if (have && eat !== id) { const e = fEl("button", "hubBtn", _L("🎒 帶這道")); /** @type {any} */ (e).onclick = () => farmAct("eat", { id }, _L`🎒 下一局開場吃${d.name}：${d.desc}`); c.appendChild(e); }
    else if (have) c.appendChild(fEl("small", "", _L("✔ 下一局帶這道")));
    g.appendChild(c);
  }
  b.appendChild(g);
  b.appendChild(fEl("div", "shopF", _L("作物不夠的話：去田地種、長好收成，收成都在種子櫃旁邊的倉庫。")));
}
const FARM_HOW =_L("怎麼拿種子：在深淵清完房間有機會撿到這一關的作物種子；打倒每一關的守護者一定掉一顆，還有機會掉靈花種子。倒下也帶得回來（每日挑戰、連線當隊友不會掉）。");
function farmOpen(kind, i = -1) {
  if (kind === "plot" && i < farmState().open && farmPlotInfo(farmState().plots[i])?.ready) { farmHarvest(); return; }   // 走到長好的田按 E＝收全部長好的
  const T = { gard: [_L("🌱 園丁"), _L("園丁：「種子種下去，就算你去冒險、把網頁關掉，它也會照真實時間慢慢長。一般作物收成時會還你一顆種子，田不會斷種；靈花只能靠守護者掉的種子，長出來可以拿去祭壇換遺物。」")],
    store: [HUB.room === "work" ? _L("📦 倉庫") : _L("🌱 種子櫃・倉庫"), _L("作物可料理或製作裝備，靈花可換遺物。")],
    altar: [_L("🌸 靈花祭壇"), _L("把靈花放上祭壇，換一個遺物：它會放進流浪商人的包包，下一局開場帶著（用一次就沒了）。包包裡同時只能放一個祭壇換的遺物。")],
    plot: [_L("🌱 田地"), ""],
    pot: [_L("🍲 料理鍋"), _L("把倉庫裡的作物煮成料理。下一局開場可以帶 1 道，只在那一局有效，吃了就沒了（每日挑戰、連線當隊友時不會吃掉）。")] }[kind];
  modal(T[0], T[1]); HUB.modal.dataset.k = "farm"; HUB.farmRe = () => farmBody(kind, i); farmBody(kind, i);
}
function farmBody(kind, i) {
  const b = /** @type {HTMLElement} */ (HUB.modal?.querySelector(".hubBody")); if (!b) return; b.innerHTML = "";
  const F = DATA.farm, fs = farmState(), seeds = Object.keys(F.crops).filter((k) => fs.seeds[k] > 0), bag = Object.keys(F.crops).filter((k) => fs.bag[k] > 0);
  const grid = () => fEl("div", "hubGrid shopG"), note = (s) => fEl("div", "shopF", s);
  const growing = fs.plots.filter((p, j) => j < fs.open && p).length, ready = fs.plots.filter((p, j) => j < fs.open && farmPlotInfo(p)?.ready).length;
  if (kind === "plot") {
    if (i >= fs.open) {   // 還沒開墾
      farmGiftBtn(b);
      if (fs.open >= F.max) { b.appendChild(note(_L("田都開墾完了。"))); return; }
      const cost = F.cost[fs.open - F.start], arm = HUB.buyArm === "farm:open";
      b.append(fEl("div", "hubSay", _L`後面長滿藤蔓的石花台，用結晶清乾淨就能種。現在開了 ${fs.open} / ${F.max} 塊（照順序開：前排先、後排後）。`));
      const btn = fEl("button", "hubBtn big" + (arm ? " warn" : ""), arm ? _L`確定花 💎${cost} 開墾？` : _L`💎 ${cost} 開墾第 ${fs.open + 1} 塊田`);
      /** @type {any} */ (btn).onclick = () => { if (meta.crystals < cost) { hubToast(_L`結晶不足：還差 ${cost - Math.floor(meta.crystals)} 顆`); return; } if (!arm) { HUB.buyArm = "farm:open"; farmBody(kind, i); return; } farmAct("open", {}, _L`🌱 開墾好了！現在有 ${fs.open + 1} 塊田`); };
      b.appendChild(btn); return;
    }
    const I = farmPlotInfo(fs.plots[i]);
    if (I) {   // 長大中
      const d = fEl("div", "artD"); d.appendChild(farmIcon(I.k, 96)); const tx = fEl("div");
      tx.append(fEl("b", "", I.c.name), fEl("p", "", _L`還要 ${farmTime(I.left)}（全部要 ${farmTime(I.c.grow)}）`), fEl("p", "", I.c.spirit ? _L("長好收成 1 朵靈花，可以拿去祭壇換遺物。") : _L`長好收成 ×${I.c.yield}，再還你 1 顆種子。`));
      const bar = fEl("div", "hallBar"), fill = fEl("i"); fill.style.width = Math.round(I.p * 100) + "%"; bar.appendChild(fill); tx.appendChild(bar); G.forge?.crop(tx, i); d.appendChild(tx); b.appendChild(d);
      if (ready) { const h = fEl("button", "hubBtn", _L`🧺 收成其他長好的（${ready} 塊）`); /** @type {any} */ (h).onclick = farmHarvest; b.appendChild(h); }
      return;
    }
    b.appendChild(fEl("div", "hubSay", seeds.length ? _L("要種什麼？種下去就開始照真實時間長，去冒險、關掉網頁都照樣長。") : _L("你還沒有種子。")));
    if (seeds.length) { const g = grid(); for (const k of seeds) { const C = farmCrop(k); g.appendChild(farmCard(k, _L`有 ${fs.seeds[k]} 顆・要長 ${farmTime(C.grow)}・${C.spirit ? _L("長出 1 朵靈花") : _L`收成 ×${C.yield}＋還 1 顆種子`}`, [_L("🌱 種下"), () => farmAct("plant", { plot: i, c: k }, _L`🌱 種下了${C.name}，${farmTime(C.grow)}後回來收`)])); } b.appendChild(g); }
    farmGiftBtn(b); if (!seeds.length) b.appendChild(note(FARM_HOW));
    return;
  }
  if (kind === "gard") {
    b.appendChild(fEl("div", "hubSay", _L`你的田：開了 ${fs.open} / ${F.max} 塊，種著 ${growing} 塊${ready ? _L`，${ready} 塊長好了` : ""}。\n1. 走到亮著的田旁邊按互動，挑種子種下。\n2. 等它長大（10 分鐘～1 小時，看種類）。\n3. 長好了走過去按互動就收成，收成放在種子櫃旁邊的倉庫。\n4. 靈花拿去右邊的靈花祭壇換遺物。\n5. 一般作物拿去右下角的料理鍋煮成料理，下一局開場帶 1 道。`));
    farmGiftBtn(b);
    if (ready) { const h = fEl("button", "hubBtn big", _L`🧺 全部收成（${ready} 塊）`); /** @type {any} */ (h).onclick = farmHarvest; b.appendChild(h); }
    b.appendChild(note(FARM_HOW)); return;
  }
  if (kind === "store") {
    G.forge?.store(b);
    farmGiftBtn(b);
    b.appendChild(fEl("h4", "farmH", _L("🌱 種子")));
    if (seeds.length) { const g = grid(); for (const k of seeds) g.appendChild(farmCard(k, _L`${fs.seeds[k]} 顆・要長 ${farmTime(farmCrop(k).grow)}`, null)); b.appendChild(g); } else b.appendChild(note(_L("還沒有種子。") + FARM_HOW));
    b.appendChild(fEl("h4", "farmH", _L("🧺 倉庫（收成）")));
    if (bag.length) { const g = grid(); for (const k of bag) g.appendChild(farmCard(k, `${fs.bag[k]} ${farmCrop(k).spirit ? _L("朵") : _L("個")}・${farmCrop(k).spirit ? _L("可以拿去靈花祭壇換遺物") : _L("可以拿去料理鍋煮料理")}`, null)); b.appendChild(g); } else b.appendChild(note(_L("還沒有收成。")));
    const dk = Object.keys(fs.dish);
    if (dk.length) { b.appendChild(fEl("h4", "farmH", _L("🍲 料理"))); const g = grid(); for (const k of dk) { const D = farmDish(k), c = fEl("div", "artC shopC farmC"); c.appendChild(dishIcon(k, 48)); c.append(fEl("b", "", D.name), fEl("small", "", fs.eat === k ? _L("✔ 下一局帶這道") : ""), fEl("p", "", _L`${fs.dish[k]} 份・${D.desc}`)); g.appendChild(c); } b.appendChild(g); }
    return;
  }
  if (kind === "pot") { farmPotBody(b, fs); return; }
  // 靈花祭壇
  farmGiftBtn(b);
  const mb = merchBag(), aIn = mb.filter((x) => x.a).length, full = mb.length >= DATA.merchant.bagMax;
  const flowers = Object.keys(F.crops).filter((k) => F.crops[k].spirit);
  b.appendChild(fEl("div", "shopF", _L`🎒 包包（下一局開場帶上）：${mb.length ? mb.map((x) => (x.a ? "🌸" : "") + cxName(x.k, x.id)).join(_L("、")) : _L("空的")}`));
  if (aIn) { b.appendChild(note(_L("包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來。"))); }
  else if (full) { b.appendChild(note(_L("包包滿了，先去冒險用掉再來。"))); }
  for (const k of flowers) {
    const C = farmCrop(k), n = fs.bag[k] || 0, h = fEl("div", "artD"); h.appendChild(farmIcon(k, 64)); const tx = fEl("div");
    tx.append(fEl("b", "", _L`${C.name}　×${n}`), fEl("p", "", n ? _L("選一個要換的遺物：") : _L`還沒有。${["", _L("苔石地窖"), _L("冰晶礦坑"), _L("熔岩神殿")][C.floor]}的守護者有機會掉它的種子，種 ${farmTime(C.grow)} 就開花。`)); h.appendChild(tx); b.appendChild(h);
    if (!n || aIn || full) continue;
    const g = grid();
    for (const id of farmPool(k)) {
      const arm = HUB.buyArm === `altar:${k}:${id}`, c = fEl("div", "artC shopC"); c.appendChild(cxIcon("r", id, 48)); c.append(fEl("b", "", cxName("r", id)), fEl("p", "", cxDesc("r", id)[0]));
      const bt = fEl("button", "hubBtn" + (arm ? " warn" : ""), arm ? _L`確定用 1 朵${C.name}換？` : _L("🌸 換這個"));
      /** @type {any} */ (bt).onclick = () => { if (!arm) { HUB.buyArm = `altar:${k}:${id}`; farmBody(kind, i); return; } farmAct("altar", { c: k, id }, _L`🌸 ${cxName("r", id)}放進包包了，下一局開場帶著`); };
      c.appendChild(bt); g.appendChild(c);
    }
    b.appendChild(g);
  }
}
// ---------------------------------------------------------------- 12-18 成就展示廳的視窗
function hallEmb(i, px = 3) {
  const c = document.createElement("canvas"), s = spr("hub/hall_emblems"); c.width = c.height = 14 * px; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false;
  if (s) g.drawImage(s.img, (i % s.frames) * s.w, 0, s.w, s.h, 0, 0, 14 * px, 14 * px); return c;
}
const hallNum = (v) => Math.floor(v).toLocaleString();
function hallRows(box, L, I, nw) {
  const wrap = document.createElement("div"); wrap.className = "hallL"; box.appendChild(wrap);
  for (const a of L) {
    const v = Math.min(I.s[a.stat] || 0, a.n), ok = I.done.has(a.id), d = document.createElement("div");
    d.className = "hallA" + (ok ? " got" : "") + (nw?.has(a.id) ? " nw" : "");
    const val = a.stat === "time" ? _L`${Math.floor(v / 60)} / ${a.n / 60} 分鐘` : `${hallNum(v)} / ${hallNum(a.n)}`;
    d.innerHTML = `<div class="ic">${a.icon}</div><div><b>${esc(a.name)}${nw?.has(a.id) ? _L("<em>新！</em>") : ""}</b><span>${esc(a.desc)}</span><i style="--p:${Math.round(v / a.n * 100)}%"></i><small>${ok ? _L("已達成　+1 🔴") : val}</small></div>`;
    wrap.appendChild(d);
  }
}
function hallHead(i) { const h = HUB.modal?.querySelector(".hubHead"); if (h) h.insertBefore(hallEmb(i, 2), h.firstChild); }
function hallPlaqueBody(i) {
  const I = hallInfo(true), g = I.gs[i]; if (!g) return;
  const nw = new Set(g.L.filter((a) => I.done.has(a.id) && !I.seen.has(a.id)).map((a) => a.id)), full = g.n >= g.L.length;
  const b = modal(_L`${g.g}　${g.n} / ${g.L.length}`, full ? _L("這一類全部拿到了！牌子換成了金色的月桂框，頂上鑲著一顆紅寶石。") : _L("牌子上每一枚金章就是一個拿到的成就（每個 +1 顆紅寶石）。暗著的凹槽，就是還在等你的。"));
  hallHead(i); hallRows(b, g.L, I, nw); hallMark(g.L);
}
function hallAllBody() {
  const I = hallInfo(true), N = ACH.length;
  const b = modal(_L("🏆 榮譽獎盃"), _L("你在深淵裡做到的每一件事，都刻在這座獎盃底下。點一類看詳細。"));
  const sum = document.createElement("div"); sum.className = "hallSum"; sum.innerHTML = `<span></span><div class="hallBar"><i style="width:${Math.round(I.total / Math.max(1, N) * 100)}%"></i></div><span></span>`;
  /** @type {any} */ (sum.children[0]).textContent = _L`已達成 ${I.total} / ${N}`; /** @type {any} */ (sum.children[2]).textContent = `🔴 ${I.total}`; b.appendChild(sum);
  const grid = document.createElement("div"); grid.className = "hallG"; b.appendChild(grid);
  for (const g of I.gs) {
    const bt = document.createElement("button"); if (g.n >= g.L.length) bt.className = "full";
    bt.appendChild(hallEmb(g.i, 3)); const t = document.createElement("div"); t.textContent = g.g; bt.appendChild(t);
    const sm = document.createElement("small"); sm.textContent = `${g.n} / ${g.L.length}`; bt.appendChild(sm);
    if (g.nw) { const e = document.createElement("em"); e.textContent = _L`新 +${g.nw}`; bt.appendChild(e); }
    bt.onclick = () => hubOpen("pl" + g.i); grid.appendChild(bt);
  }
}
function hallRecBody() {
  const s = hallInfo(true).s, t = Math.floor(s.time || 0);
  const b = modal(_L("📊 紀錄石碑"), _L("石碑上的字會自己長出來。每一局結束，它就多記下一點。"));
  const box = document.createElement("div"); box.className = "hallRec"; b.appendChild(box);
  for (const [k, v] of [[_L("冒險次數"), _L`${hallNum(s.runs || 0)} 局`], [_L("通關"), _L`${hallNum(s.wins || 0)} 次`], [_L("最深到過"), _L`第 ${s.best || 0} 層`], [_L("無盡模式最深"), _L`第 ${s.bestEndless || 0} 層`],
    [_L("待在深淵的時間"), _L`${Math.floor(t / 3600)} 小時 ${Math.floor(t % 3600 / 60)} 分`], [_L("打倒的怪物"), hallNum(s.kills || 0)], [_L("打倒的精英"), hallNum(s.elites || 0)], [_L("打倒的首領"), hallNum(s.bosses || 0)],
    [_L("造成的傷害"), hallNum(s.dmg || 0)], [_L("開過的寶箱"), hallNum(s.chests || 0)], [_L("撿到的金幣"), hallNum(s.coins || 0)], [_L("找到的紙條"), hallNum((s.lore || 0) + (s.lore2 || 0))]]) {
    const d = document.createElement("div"), bb = document.createElement("b"), sp = document.createElement("span"); bb.textContent = k; sp.textContent = v; d.append(bb, sp); box.appendChild(d);
  }
}
function hallCurBody() {
  const I = hallInfo(true), left = ACH.filter((a) => !I.done.has(a.id));
  const near = left.map((a) => ({ a, p: Math.min(I.s[a.stat] || 0, a.n) / a.n })).sort((x, y) => y.p - x.p).slice(0, 3).map((q) => q.a);
  const b = modal(_L("🗝 館長 伊索"), left.length ? _L`伊索：「牆上每一塊牌子是一類成就，拿到的會亮起一枚金章。你已經點亮 ${I.total} 枚了。要我說的話……下面這幾個，你已經快摸到了。」` : _L("伊索：「……全部？你把整面牆都點亮了。我在這裡看守了這麼久，你是第一個。」"));
  if (near.length) hallRows(b, near, I, null);
}
function startBody() {
  const b = modal(_L("🌀 深淵入口"), ""), d = DATA.difficulty[meta.diff ?? "normal"] ?? DATA.difficulty.normal, c = DATA.chars[ownedChar(meta.char)];
  const info = document.createElement("div"); info.className = "hubSay"; info.innerHTML = _L`難度 <b style="color:${d.color}">${d.name}</b>　職業 <b style="color:${c.color}">${c.icon} ${c.name}</b>` + (meta.carry && meta.arts?.[meta.carry] ? _L`　✦ 帶著 <b style="color:#ff8a8a">${DATA.weapons[meta.carry].name}</b>` : "") + (() => { const w = armWear(), n = AR_SLOTS.filter((s) => w[s]).length; return n ? _L`　🛡 穿著盔甲 ${n} 件` : ""; })() + (() => { const k = farmDishWill(); return k ? _L`　🍲 帶著 <b style="color:#ffb070">${farmDish(k).name}</b>` : ""; })();   /* 12-18 階段 C */ b.appendChild(info);
  const add = (txt, id, cls = "") => { const src = $(id); if (!src || src.style.display === "none") return; const x = document.createElement("button"); x.className = "hubBtn big " + cls; x.textContent = txt; x.onclick = () => { hubClose(); src.click(); }; b.appendChild(x); };
  { const cont = $("bContinue"); if (cont && cont.style.display !== "none") add(cont.textContent || _L("▶ 繼續上一局"), "bContinue"); }
  add(_L("▶ 開始冒險"), "bStart", "go"); add(_L("∞ 無盡模式"), "bEndless"); add(_L("📅 今日挑戰（大家同一張地圖）"), "bDaily"); add(_L("👥 連線（最多 4 人）"), "bMp");
}
// 12-07 流浪商人的視窗：今天的三樣貨＋包包。伺服器會再檢查一次（價格、今天買過沒、包包滿了沒），這裡只是先擋明顯不行的
function shopBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const st = merchStock(), got = merchGot(), bag = merchBag(), M = DATA.merchant;
  const grid = document.createElement("div"); grid.className = "hubGrid shopG";
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:18px;margin:6px 0 2px"; msg.textContent = note;
  for (const it of st) {
    const k = it.kind, bought = got.includes(it.slot), arm = HUB.buyArm === "shop:" + it.slot, c = document.createElement("div"); c.className = "artC shopC" + (bought ? " own" : "");
    c.appendChild(cxIcon(k, it.id, 56));
    const nm = document.createElement("b"); nm.textContent = cxName(k, it.id);
    const tag = document.createElement("small"); tag.textContent = k === "w" ? _L("開局武器（換掉起始的手槍）") : _L("開局遺物");
    const ds = document.createElement("p"); ds.textContent = cxDesc(k, it.id)[0];
    const btn = document.createElement("button"); btn.className = "hubBtn";
    if (bought) { btn.textContent = _L("✔ 今天買過了"); btn.disabled = true; }
    else {
      btn.textContent = arm ? _L`確定花 💎${it.price} 買下？` : _L`💎 ${it.price} 買下`; if (arm) btn.classList.add("warn");
      btn.onclick = () => {
        const why = bag.length >= M.bagMax ? _L("包包滿了，先去冒險用掉再來。") : k === "w" && bag.some((x) => x.k === "w") ? _L("包包裡已經有一把武器了，先去冒險用掉再來。") : meta.crystals < it.price ? _L`結晶不足：還差 ${it.price - Math.floor(meta.crystals)} 顆` : "";
        if (why) { msg.textContent = why; return; }
        if (!arm) { HUB.buyArm = "shop:" + it.slot; shopBody(); return; } HUB.buyArm = "";
        if (ACC.on) { if (!ACC.ok) { msg.textContent = _L("⚠ 連不到進度伺服器，現在不能購買。"); return; } btn.disabled = true;
          api("merch", { slot: it.slot, day: merchDay() }).then(() => { SFX.pick(); anaEv("shop", { a: "buy", s: it.slot, id: it.id }); hubRefresh(); }).catch((e) => { if (HUB.modal?.dataset.k === "shop") shopBody("⚠ " + e.message); }); return; }
        meta.crystals -= it.price; meta.merch = { day: merchDay(), got: [...got, it.slot], bag: [...bag, { k, id: it.id }] }; saveNow(); SFX.pick(); hubRefresh();
      };
    }
    c.append(nm, tag, ds, btn); grid.appendChild(c);
  }
  const pack = document.createElement("div"); pack.className = "hubSay"; pack.style.margin = "4px 0 0";
  pack.textContent = bag.length ? _L`🎒 包包（下一局開場帶上）：${bag.map((x) => cxName(x.k, x.id)).join(_L("、"))}` : _L("🎒 包包是空的。買下的貨會在下一局開場帶上，只用一次。");
  const left = 86400000 - (Date.now() + 8 * 3600000) % 86400000, foot = document.createElement("div"); foot.className = "shopF";
  foot.textContent = _L`每樣每天只能買一次。今日挑戰和連線當隊友時不會用掉，會留在包包。${Math.floor(left / 3600000)} 小時 ${Math.floor(left % 3600000 / 60000)} 分後換貨。`;
  b.append(grid, msg, pack, foot);
}
// 伺服器回的訊息（放在這裡是為了讓翻譯工具收得到這幾句）
const MERCH_MSG = [_L("流浪商人還沒開張"), _L("商人已經換貨了，請重新打開看看"), _L("這樣今天已經買過了"), _L("包包滿了，先去冒險用掉再來"), _L("包包裡已經有一把武器了，先去冒險用掉再來")]; void MERCH_MSG;
function artBody() {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const ids = Object.keys(DATA.artifacts); if (!HUB.modal.dataset.sel) HUB.modal.dataset.sel = ids[0];
  const sel = HUB.modal.dataset.sel, own = (id) => !!meta.arts?.[id], price = DATA.artifacts[sel].price;
  const det = document.createElement("div"); det.className = "artD"; det.appendChild(cxIcon("a", sel, 96)); const tx = document.createElement("div"); const ds = cxDesc("a", sel);
  tx.innerHTML = `<b style="color:#ff6a6a;font-size:18px">${cxName("a", sel)}</b><p></p><p style="color:#c9b880;font-size:12px"></p>`; /** @type {any} */ (tx.querySelectorAll("p")[0]).textContent = ds[0]; /** @type {any} */ (tx.querySelectorAll("p")[1]).textContent = ds[1] || "";
  const btn = document.createElement("button"); btn.className = "hubBtn"; const msg = document.createElement("div"); msg.style.cssText = "font-size:12px;color:#ffb0b0;margin-top:4px";
  if (!own(sel)) {
    btn.textContent = HUB.buyArm === "art:" + sel ? _L`確定花 💎${price} 買下？` : _L`💎 ${price} 買下`; if (HUB.buyArm === "art:" + sel) btn.classList.add("warn");
    btn.onclick = () => { if (meta.crystals < price) { msg.textContent = _L`結晶不足：還差 ${price - Math.floor(meta.crystals)} 顆`; return; } if (HUB.buyArm !== "art:" + sel) { HUB.buyArm = "art:" + sel; artBody(); return; } HUB.buyArm = "";
      if (ACC.on) { if (!ACC.ok) { msg.textContent = _L("⚠ 連不到進度伺服器，現在不能購買。"); return; } api("buy", { kind: "art", id: sel }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => { msg.textContent = "⚠ " + e.message; }); return; }
      meta.crystals -= price; meta.arts = { ...(meta.arts || {}), [sel]: true }; meta.carry = sel; saveNow(); SFX.pick(); hubRefresh(); };
  } else {
    const on = meta.carry === sel; btn.textContent = on ? _L("✔ 開場會帶著它（點一下改成不帶）") : _L("帶著它開場");
    btn.onclick = () => { const v = on ? "" : sel; if (ACC.on) { api("set", { carry: v }).then(hubRefresh).catch((e) => { msg.textContent = "⚠ " + e.message; }); return; } meta.carry = v; saveNow(); hubRefresh(); };
  }
  tx.append(btn, msg); det.appendChild(tx); b.appendChild(det);
  const grid = document.createElement("div"); grid.className = "hubGrid";
  for (const id of ids) { const c = document.createElement("div"); c.className = "artC" + (own(id) ? " own" : "") + (meta.carry === id && own(id) ? " carry" : "") + (id === sel ? " sel" : ""); c.appendChild(cxIcon("a", id, 56)); const nm = document.createElement("b"); nm.textContent = cxName("a", id); const pr = document.createElement("small"); pr.textContent = own(id) ? (meta.carry === id ? _L("✦ 開場帶著") : _L("✔ 已擁有")) : `💎 ${DATA.artifacts[id].price}`; c.append(nm, pr); c.onclick = () => { HUB.modal.dataset.sel = id; HUB.buyArm = ""; artBody(); }; grid.appendChild(c); }
  b.appendChild(grid);
}
// 12-13 附魔台視窗：每種附魔一列，顯示等級、現在的效果、下一級價格，按鈕 +1／+10／升到買不起
const ENB = { busy: false };
function enFmt(id, l) {
  const f = DATA.ench.list[id].fmt, v = enVal(id, l);
  if (f === "int") return l === 1 ? _L("每 50 級 +1 格") : _L`+${Math.floor(v + 1e-9)} 格`;   // 12-13 耐久：護盾是整數格
  if (f === "x") return `×${Math.round(v * 100) / 100}`;   // 12-13 尖刺：基礎傷害的幾倍
  return (f === "neg" ? "-" : "+") + (Math.round(v * 1000) / 10) + "%";
}
function enchBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = "";
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:16px;margin:0 0 6px"; msg.textContent = note; b.append(msg);
  const buy = (id, n) => {
    if (ENB.busy) return; const P = enPlan(id, n); if (!P.n) { enchBody(_L("💎 結晶不夠")); return; }
    if (!ACC.on) { enBuyLocal(id, n); SFX.pick(); hubRefresh(); return; }
    if (!ACC.ok) { enchBody(_L("⚠ 連不到進度伺服器，現在不能附魔。")); return; }
    ENB.busy = true; api("buy", { kind: "ench", id, n: P.n }).then(() => { SFX.pick(); ENB.busy = false; hubRefresh(); }).catch((e) => { ENB.busy = false; enchBody("⚠ " + e.message); });
  };
  if (ENT.on) {   // 12-13 測試網址：直接設定下一局的附魔等級（不花結晶；用了的局不結算）
    const t = document.createElement("div"); t.style.cssText = "border:2px dashed #9aff7a;border-radius:8px;padding:8px 10px;margin:0 0 10px;font-size:13px;color:#c8f0b0";
    t.textContent = ENT.lv ? _L("🛠 測試等級開著：下一局用下面每一排右邊的「測試」等級，不結算、不帶回結晶。") : _L("🛠 測試網址專用：每一排可以直接設定測試等級（不花結晶）；用了測試等級的局不結算、不帶回結晶。");
    const row = document.createElement("div"); row.style.cssText = "display:flex;gap:6px;margin-top:6px;flex-wrap:wrap";
    const mk = (txt, fn) => { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = "flex:1;min-width:90px;font-size:13px;padding:5px 6px"; x.textContent = txt; x.onclick = () => { fn(); enchBody(); }; return x; };
    row.append(mk(_L("全部 255 級"), () => { ENT.lv = Object.fromEntries(Object.keys(DATA.ench.list).map((k) => [k, DATA.ench.max])); }), mk(_L("全部 50 級"), () => { ENT.lv = Object.fromEntries(Object.keys(DATA.ench.list).map((k) => [k, 50])); }), mk(_L("關掉測試等級"), () => { ENT.lv = null; }));
    t.append(row); b.append(t);
  }
  for (const [id, E] of Object.entries(DATA.ench.list)) {
    const l = ENT.lv ? enLv(id, ENT.lv) : enLv(id), max = DATA.ench.max, full = l >= max, row = document.createElement("div");
    row.style.cssText = "border:1px solid #4a3a6a;border-radius:8px;padding:8px 10px;margin:0 0 8px;background:rgba(60,40,90,0.25)";
    const top = document.createElement("div"); top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:baseline";
    const nm = document.createElement("b"); nm.style.color = "#e0c8ff"; nm.textContent = `${E.icon} ${E.name}`;
    const lvS = document.createElement("span"); lvS.style.cssText = "color:#c8b8e8;font-size:13px"; lvS.textContent = `Lv ${l} / ${max}`;
    top.append(nm, lvS);
    const ef = document.createElement("div"); ef.style.cssText = "font-size:13px;color:#b8b0d0;margin:3px 0 6px";
    ef.textContent = _L`${E.desc}：現在 ${enFmt(id, l)}` + (full ? _L("（已滿級）") : _L`　→ 下一級 ${enFmt(id, l + 1)}（每級 ${enFmt(id, 1)}）`);
    row.append(top, ef);
    if (ENT.lv) {   // 12-13 測試等級：每一排直接選 0／50／100／255
      const btns = document.createElement("div"); btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      for (const v of [0, 50, 100, 255]) { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = `flex:1;min-width:60px;font-size:13px;padding:5px 6px;${l === v ? "border-color:#9aff7a;color:#9aff7a" : ""}`; x.textContent = _L`測試 ${v}`; x.onclick = () => { ENT.lv[id] = v; enchBody(); }; btns.append(x); }
      row.append(btns); b.append(row); continue;
    }
    if (!full) {
      const btns = document.createElement("div"); btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      const P1 = enPlan(id, 1), P10 = enPlan(id, 10), PA = enPlan(id, max);
      const mk = (txt, P, n) => { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = "flex:1;min-width:90px;font-size:13px;padding:5px 6px"; x.textContent = txt; x.disabled = !P.n || ENB.busy; x.onclick = () => { if (!buyOk("ench:" + id + ":" + n, x, `💎${P.cost.toLocaleString()}`)) return; buy(id, n); }; return x; };   /* 跟永久升級一樣按兩次才買 */
      btns.append(mk(_L`+1　💎${enCost(l).toLocaleString()}`, P1, 1));
      if (P10.n > 1) btns.append(mk(_L`+${P10.n}　💎${P10.cost.toLocaleString()}`, P10, P10.n));
      if (PA.n > P10.n) btns.append(mk(_L`升到買不起 +${PA.n}　💎${PA.cost.toLocaleString()}`, PA, PA.n));
      row.append(btns);
    }
    b.append(row);
  }
  const ft = document.createElement("small"); ft.style.cssText = "display:block;color:#9aa0bc"; ft.textContent = _L`💎 現在有 ${Math.floor(meta.crystals).toLocaleString()} 結晶。鋒利只對近戰武器有效；保護是被打中時有機率整下擋掉。`; b.append(ft);
}// 12-13 主人：大廳附魔台（先放外觀）。黑曜石底座、紅布桌面、上面一本會飄的書，旁邊飄紫色符文
function armCanvas(set, slot, own, px = 4) { const c = document.createElement("canvas"); c.width = 12 * px + 2 * px; c.height = 10 * px + 2 * px; c.style.cssText = "image-rendering:pixelated;display:block;margin:2px auto 10px;filter:none;background:none;position:static"; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; drawArmIcon(g, set, slot, c.width / 2, c.height / 2 + px, px, !own); return c; }
function armBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const A = DATA.gear, w = armWear(), cnt = armCounts(w);
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:16px;margin:0 0 6px"; msg.textContent = note;
  { const hid = !!meta.armHide, hb = document.createElement("button"); hb.className = "hubBtn"; hb.style.margin = "0 0 8px"; hb.textContent = hid ? _L("👁 盔甲外觀：隱藏中（點一下顯示）") : _L("👁 盔甲外觀：顯示中（點一下隱藏）");   /* 12-13 主人：可以隱藏盔甲樣式，效果照樣有 */
    const tip = document.createElement("small"); tip.style.cssText = "display:block;color:#9aa0bc;margin:-4px 0 8px"; tip.textContent = _L("隱藏只是看不到，穿在身上的效果照樣有。");
    hb.onclick = () => { if (ACC.on) { if (!ACC.ok) { armBody(_L("⚠ 連不到進度伺服器，現在不能換。")); return; } api("set", { armHide: !hid }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => armBody("⚠ " + e.message)); return; } meta.armHide = !hid; saveNow(); SFX.pick(); hubRefresh(); };
    b.append(hb, tip); }
  const save = (nw) => { if (ACC.on) { if (!ACC.ok) { armBody(_L("⚠ 連不到進度伺服器，現在不能換。")); return; } api("set", { wear: nw }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => armBody("⚠ " + e.message)); return; } meta.wear = nw; saveNow(); SFX.pick(); hubRefresh(); };
  for (const [sid, S] of Object.entries(A.sets)) {
    const box = document.createElement("div"); box.style.cssText = `border:2px solid ${S.dark};background:rgba(0,0,0,.25);padding:8px;margin-bottom:8px`;
    const h = document.createElement("div"); h.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;gap:8px;flex-wrap:wrap";
    const own = AR_SLOTS.filter((k) => armOwned(sid, k)).length;
    h.innerHTML = `<b style="color:${S.col};font-size:17px"></b><small style="color:#9aa0bc"></small>`; /** @type {any} */ (h.querySelector("b")).textContent = _L`${S.name}（${S.theme}）`; /** @type {any} */ (h.querySelector("small")).textContent = (S.mode?S.theme+" · ":"")+_L`第 ${S.floor} 大關的守護者掉落・已收集 ${own}/3`;
    const grid = document.createElement("div"); grid.className = "hubGrid"; grid.style.gridTemplateColumns = "repeat(3,1fr)";
    for (const k of AR_SLOTS) {
      const has = armOwned(sid, k), on = w[k] === sid, c = document.createElement("div"); c.className = "artC" + (has ? " own" : "") + (on ? " carry" : ""); if (on) c.style.cssText = `border-color:${S.col};box-shadow:inset 0 0 0 2px ${S.col}`;
      c.appendChild(armCanvas(sid, k, has)); const nm = document.createElement("b"); nm.style.color = has ? S.col : "#777"; nm.textContent = has ? S[k].name : _L`？？？（${A.slots[k]}）`;
      const ds = document.createElement("small"); ds.style.display = "block"; ds.textContent = has ? S[k].desc : (S.mode?S.theme+" · ":"")+_L`在第 ${S.floor} 大關打倒守護者有機會掉落`;
      const st = document.createElement("small"); st.style.cssText = "display:block;margin-top:4px;color:" + (on ? "#7affc8" : "#c9b880"); st.textContent = !has ? "" : on ? _L`✔ 穿著（點一下脫下）` : _L`點一下穿上（${A.slots[k]}）`;
      c.append(nm, ds, st); if (has) c.onclick = () => { const nw = { ...(meta.wear || {}) }; for (const s of AR_SLOTS) if (!w[s]) delete nw[s]; if (on) delete nw[k]; else nw[k] = sid; save(nw); };
      else c.style.cursor = "default";
      grid.appendChild(c);
    }
    const bon = document.createElement("div"); bon.style.cssText = "font-size:12px;line-height:1.6;margin-top:6px";
    for (const [need, txt] of [[2, S.two], [3, S.three]]) { const d = document.createElement("div"); const ok = (cnt[sid] ?? 0) >= need; d.style.color = ok ? S.col : "#7a7890"; d.textContent = _L`${ok ? "✔" : "・"} 穿 ${need} 件：${txt}`; bon.appendChild(d); }
    box.append(h, grid, bon); b.appendChild(box);
  }
  const foot = document.createElement("div"); foot.className = "shopF"; foot.textContent = _L("每個部位只能穿一件，可以不同套混搭。第一次打倒該大關的守護者一定掉一件，之後每次有機會再掉（究極簡單機率很低）。每日挑戰不會穿盔甲；連線時每個人穿自己的。");
  b.prepend(msg); b.appendChild(foot);
}
function charBody() {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const ks = Object.keys(DATA.chars), n = ks.length; HUB.ci = (HUB.ci + n) % n;
  const k = ks[HUB.ci], c = DATA.chars[k], own = c.price === 0 || !!meta.chars?.[k], cur = ownedChar(meta.char) === k;
  const wrap = document.createElement("div"); wrap.className = "chWrap"; const L = document.createElement("button"), R = document.createElement("button"); L.className = R.className = "chArrow"; L.textContent = "◀"; R.textContent = "▶";
  L.onclick = () => { HUB.ci--; HUB.buyArm = ""; charBody(); }; R.onclick = () => { HUB.ci++; HUB.buyArm = ""; charBody(); };
  const card = document.createElement("div"); card.className = "chCard"; card.style.borderColor = c.color;
  const cv2 = document.createElement("canvas"); cv2.width = cv2.height = 140; { const g = /** @type {CanvasRenderingContext2D} */ (cv2.getContext("2d")); g.imageSmoothingEnabled = false; const gr = g.createRadialGradient(70, 80, 6, 70, 80, 70); gr.addColorStop(0, c.color + "66"); gr.addColorStop(1, c.color + "00"); g.fillStyle = gr; g.fillRect(0, 0, 140, 140);
    const ps = spr("player/player_idle"); if (ps) { const fw = ps.w, fh = ps.h, sc = 100 / Math.max(fw, fh); g.drawImage(ps.img, 0, 0, fw, fh, 70 - fw * sc / 2, 128 - fh * sc, fw * sc, fh * sc); } setCx(g); try { icDraw(c.icon, 94, 8, 38); } finally { setCx(null); } }
  const h = document.createElement("h4"); h.style.color = c.color; h.textContent = `${c.icon} ${c.name}`; const p = document.createElement("p"); p.textContent = c.desc;
  const st = document.createElement("div"); st.style.cssText = "font-size:15px;margin:4px 0"; st.textContent = cur ? _L("✔ 使用中") : own ? _L("已擁有") : `💎 ${c.price}`; st.style.color = cur ? "#7affc8" : own ? "#c8c8d8" : "#7ae8ff";
  const btn = document.createElement("button"); btn.className = "hubBtn big"; const msg = document.createElement("div"); msg.style.cssText = "font-size:12px;color:#ffb0b0;margin-top:4px";
  if (cur) { btn.textContent = _L("✔ 目前使用這個職業"); btn.disabled = true; }
  else if (own) { btn.textContent = _L("選擇這個職業"); btn.onclick = () => { if (ACC.on) { if (!ACC.ok) { msg.textContent = _L("⚠ 連不到進度伺服器，現在不能切換。"); return; } accDo("buy", { kind: "char", id: k }, false); return; } meta.char = k; saveNow(); SFX.pick(); hubRefresh(); }; }
  else { const arm = HUB.buyArm === "ch:" + k; btn.textContent = arm ? _L`確定花 💎${c.price} 購買？` : _L`💎 ${c.price} 購買並使用`; if (arm) btn.classList.add("warn");
    btn.onclick = () => { if (meta.crystals < c.price) { msg.textContent = _L`結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${Math.floor(meta.crystals)}）`; return; } if (!arm) { HUB.buyArm = "ch:" + k; charBody(); return; } HUB.buyArm = "";
      if (ACC.on) { if (!ACC.ok) { msg.textContent = _L("⚠ 連不到進度伺服器，現在不能購買。"); return; } accDo("buy", { kind: "char", id: k }, true); return; }
      meta.crystals -= c.price; meta.chars = { ...(meta.chars || {}), [k]: true }; meta.char = k; saveNow(); SFX.pick(); hubRefresh(); }; }
  card.append(cv2, h, st, p, btn, msg);
  let sx = null; card.addEventListener("pointerdown", (e) => { sx = e.clientX; }); card.addEventListener("pointerup", (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 40) { HUB.ci += e.clientX < sx ? 1 : -1; HUB.buyArm = ""; charBody(); } sx = null; });
  wrap.append(L, card, R); b.appendChild(wrap);
  const dots = document.createElement("div"); dots.className = "chDots"; dots.innerHTML = ks.map((_, i) => `<i class="${i === HUB.ci ? "on" : ""}"></i>`).join(""); b.appendChild(dots);
}
addEventListener("keydown", (e) => { if (!HUB.modal || HUB.modal.dataset.k !== "char") return; if (e.key === "ArrowLeft") { HUB.ci--; HUB.buyArm = ""; charBody(); } if (e.key === "ArrowRight") { HUB.ci++; HUB.buyArm = ""; charBody(); } });

// ---------------------------------------------------------------- loop + resize
function resize() {
  HL.mapReady = false;
  syncVisualSettings();
  let s = Math.min(innerWidth / VW, innerHeight / VH); const dpr = G.lowFx ? 1 : Math.min(G.visualTier === 1 ? 1.5 : 2, devicePixelRatio || 1);
  // 12-04 朋友回報：手機橫向時右下的按鈕會擋住角色 → 把畫面往左靠，左右兩邊的黑邊集中到右邊給按鈕用；
  // 黑邊不夠的話畫面最多縮小 12% 讓出空間，剩下重疊的部分靠「角色靠近按鈕時按鈕變透明」（14c btnFade）
  let lg = null;
  if (isTouch && innerWidth > innerHeight) {
    const bw = 230 * ctlScale() + 30;   // 12-06 按鍵排開一點 → 右邊多留一些
    if (innerWidth - VW * s < bw) s = Math.max(s * 0.88, Math.min(s, (innerWidth - bw) / VW));
    const free = innerWidth - VW * s; lg = Math.max(0, Math.round(free - bw)); if (lg > free / 2) lg = Math.round(free / 2);
  }
  // 左手配置把可用邊距留在射擊鍵那一側。玩家自訂時以射擊鍵實際位置判定。
  if (lg != null && stickOnRight()) lg = Math.max(0, Math.floor(innerWidth - VW * s - lg));
  G.cvLeft = lg;
  cv.style.width = VW * s + "px"; cv.style.height = VH * s + "px"; cv.style.marginLeft = lg == null ? "" : lg + "px"; cv.style.marginRight = lg == null ? "" : "auto";
  { const wr = document.getElementById("wrap"); if (wr) wr.style.justifyContent = lg == null ? "" : "flex-start"; } cv.width = VW * dpr; cv.height = VH * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = false;
  hudLayout(s, dpr);
  layoutBtnTut();
}
// 12-02 手機版面：直立且上方空白夠大 → 角色資訊和小地圖畫到上方的 #hudTop；橫向 → 暫停鈕移到旁邊黑邊（沒有黑邊就放在小地圖左邊），不再擋住上面的門
function hudLayout(s, dpr) {
  const el = /** @type {HTMLCanvasElement|null} */ (document.getElementById("hudTop")), pb = document.getElementById("bPause");
  const top = (innerHeight - VH * s) / 2, side = G.cvLeft ?? (innerWidth - VW * s) / 2;   /* 12-04 畫面靠左時，左邊黑邊＝G.cvLeft */
  HL.dock = !!el && isTouch && innerHeight > innerWidth && top >= 120;
  if (el) {
    if (HL.dock) {
      const h = Math.floor(top - 56);
      el.style.display = "block"; el.style.left = side + "px"; el.style.top = (top - h - 2) + "px"; el.style.width = VW * s + "px"; el.style.height = h + "px";
      el.width = Math.round(VW * dpr); el.height = Math.round(h / s * dpr);
      HL.el = el; HL.ctx = el.getContext("2d"); HL.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); HL.ctx.imageSmoothingEnabled = false;
    } else { el.style.display = "none"; HL.ctx = null; HL.el = null; }
  }
  // 12-05 主人：電腦寬螢幕左右有黑邊 → 小地圖和樓層資訊移到右邊黑邊（#hudSide），不再蓋住遊戲畫面
  // 12-05 手機橫向：右邊黑邊給按鈕用 → 小地圖放左邊黑邊、暫停鈕下面
  const tl = isTouch && !HL.dock && innerWidth > innerHeight && G.cvLeft != null, ctop = (innerHeight - VH * s) / 2;
  const mirrored = tl && stickOnRight(), rightGap = Math.max(0, innerWidth - VW * s - side);
  { const rm = tl && !mirrored ? side : rightGap, Ws = Math.min(260, Math.floor((rm - 8) / s)); let sc = /** @type {HTMLCanvasElement|null} */ (document.getElementById("hudSide"));
    HL.side = !HL.dock && (tl ? Ws >= 120 : !isTouch && Ws >= 150);
    if (HL.side && !sc) { sc = document.createElement("canvas"); sc.id = "hudSide"; sc.style.cssText = "position:fixed;pointer-events:none;z-index:2;border-radius:0;box-shadow:none"; document.body.appendChild(sc); }
    if (sc) {
      if (HL.side) {
        const top = tl ? Math.max(ctop, 60) : ctop, hh = tl ? innerHeight - top - 4 : VH * s;   // 手機：讓開上面的暫停鈕
        sc.style.display = "block"; sc.style.left = Math.round(tl && !mirrored ? (side - Ws * s) / 2 : side + VW * s + 4) + "px"; sc.style.top = Math.round(top) + "px"; sc.style.width = Math.round(Ws * s) + "px"; sc.style.height = Math.round(hh) + "px";
        sc.width = Math.round(Ws * dpr); sc.height = Math.round(hh / s * dpr); HL.sEl = sc; HL.sW = Ws; HL.sCtx = sc.getContext("2d");
        HL.sCtx.setTransform(dpr, 0, 0, dpr, -(VW - Ws) * dpr, 0); HL.sCtx.imageSmoothingEnabled = false;   // 照遊戲座標畫：x 在 VW-Ws～VW 的東西會落在側邊畫布
      } else { sc.style.display = "none"; HL.sCtx = null; HL.sEl = null; }
    } }
  { // 12-06 日本創作者回饋：手機橫屏時撿東西的提示字整行橫跨到兩邊黑邊（被小地圖和按鈕蓋住、不換行）→ 提示字只能在遊戲畫面寬度內、自動換行；橫屏放畫面下緣
    const hn = document.getElementById("hint"); if (hn) {
      if (HL.dock) { hn.style.left = ""; hn.style.width = ""; hn.style.right = ""; hn.style.top = "auto"; hn.style.bottom = Math.round(innerHeight - top + 4) + "px"; hn.style.fontSize = ""; }
      else { hn.style.left = Math.round(side + 10) + "px"; hn.style.width = Math.round(VW * s - 20) + "px"; hn.style.right = "auto";
        if (tl) { hn.style.top = "auto"; hn.style.bottom = Math.round(innerHeight - ctop - VH * s + 4) + "px"; hn.style.fontSize = Math.max(11, Math.min(14, Math.round(15 * s))) + "px"; } else { hn.style.top = ""; hn.style.bottom = ""; hn.style.fontSize = ""; } }
    } }
  const notes = document.getElementById("notices");
  if (notes) {
    notes.style.left = Math.round(side + VW * s / 2) + "px";
    notes.style.width = Math.round(VW * s * (tl ? 0.59 : 0.95)) + "px";
    notes.style.top = isTouch ? Math.round(HL.dock ? Math.max(56, top - 132) : ctop + 6) + "px" : "";
  }
  if (pb && !layNow()?.bPause) {
    if (!isTouch || HL.dock) { pb.style.left = ""; pb.style.right = ""; pb.style.top = ""; pb.style.transform = ""; }
    else if (Math.max(side, rightGap) >= 52) { pb.style.left = Math.round((side > rightGap ? side / 2 : innerWidth - rightGap / 2) - 20) + "px"; pb.style.right = "auto"; pb.style.top = "8px"; pb.style.transform = "none"; }
    else { pb.style.left = "auto"; pb.style.right = Math.round(rightGap + 134 * s + 12) + "px"; pb.style.top = "6px"; pb.style.transform = "none"; }
  }
}
addEventListener("resize", resize); resize();
// 畫面排程和已消耗的時間要分開。掉幀時排程落後，不能把同一段時間再算進下一幀。
let renderedAt = performance.now();

document.addEventListener("visibilitychange", () => {
  renderedAt = performance.now(); rafAt = 0; rafN = 0; rafIv = 1000 / 60;
  G.frameBudget.reset();
});
// 12-04 發熱與耗電：很多手機螢幕 120Hz，requestAnimationFrame 會每秒叫 120 次 → 最多畫 60 格；
// 大廳、選單、暫停這些靜態畫面只畫 30 格（連線房主要幫房客跑遊戲，維持 60）
function frameGap() { return (G.state === "play" && !G.mapBig) || NET.role || hubActive() ? 1000 / 60 : 1000 / 30; }
// 12-14 畫面節奏：以前用「時間到了才畫」限 60 格，144Hz／165Hz 螢幕會變成隔 2 格、隔 3 格交錯畫（13.9ms、20.8ms 輪流）→ 移動看起來一頓一頓。
//   改成先量螢幕更新率，固定「每 N 次 requestAnimationFrame 畫一次」：144Hz→72 格、165Hz→82 格、120Hz→60 格、90Hz→90 格，間隔永遠一樣長。
//   遊戲速度不受影響（dt 照樣用實際經過的時間）。
let rafAt = 0, rafIv = 1000 / 60, rafN = 0;
function frame(now) {
  if (rafAt) { const iv = now - rafAt; if (iv > 2 && iv < 50) rafIv += (iv - rafIv) * 0.05; } rafAt = now;
  const gap = frameGap(), div = Math.max(1, Math.floor(gap / rafIv + 0.15));
  if (++rafN < div && now - renderedAt < gap * 1.5) { requestAnimationFrame(frame); return; }
  rafN = 0;
  const raw = Math.max(0, now - renderedAt), dt = Math.min(0.05, raw / 1000);
  renderedAt = now;

  if(G.frameBudget.sample(raw))resize();
  // 11-30 最後一道保險：某一幀出錯（例如畫到壞掉的物件）也要繼續跑下一幀，不能整個遊戲卡死、玩家和東西全部消失
  if (raw > 0 && raw < 1000) NET.fps += (1000 / raw - NET.fps) * 0.05;   // 12-05 連線狀態用的本機 FPS（平滑）
  if (G.state === "play" && !G.mapBig && raw < 1000) { PF.f++; PF.ms += raw; if (raw > 33) PF.s33++; if (raw > 50) PF.s50++; }   // 12-03 玩家裝置效能（只算遊戲中）
  hudFrameStart();
  try { tick(dt); hudFrameEnd(); } catch (err) { anaErr("frame", err); if (!G.tickErrT || now - G.tickErrT > 5000) { G.tickErrT = now; console.error(err); } try { cx.reset?.(); } catch { } resize(); }
  requestAnimationFrame(frame);
}
// 12-03 每一段分開計時、分開保護：某一段出錯只跳過那一段這一格（例如更新壞了畫面照畫），錯誤回報位置（anaErr）
function stage(k, fn) { const t0 = performance.now(); try { fn(); } catch (err) { anaErr(k, err); } finally { if (G.state === "play") PF[k] += performance.now() - t0; } }
function tick(dt) {
  stage("misc", () => { toastTick(dt); musicTick(dt); anaTick(dt); codexTick(dt); dmgTick(dt); });   // 12-16 每秒傷害／戰鬥時間
  if (NET.role === "guest") { if (G.R && !["lobby", "mp", "over"].includes(G.state)) stage("upd", () => guestTick(dt)); }
  else if (simOn() && !(G.mapBig && !NET.role)) {   /* 12-05 單人時大地圖打開＝暫停 */ G.slowK = 1; if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.2; G.slowK = 0.2; } stage("upd", () => update(dt)); G.slowK = 1; }   /* 12-05 F050：命中停頓只讓怪物和子彈變慢，玩家照常速度（13_update updatePlayer 用 dt / slowK） */
  if (NET.role === "host") stage("net", () => hostNet(dt));
  // 單人地圖打開時模擬已停，沿用上次畫面。連線中仍須更新隊友和房間資訊。
  if (G.mapBig && !NET.role && mapStillCurrent()) { HL.used = true; return; }
  stage("drw", () => { if (G.R && G.room?.grid && G.floorMap && G.ME && !["lobby", "mp"].includes(G.state)) { G.P = G.ME; const o = meOffset(), me = G.ME, ox = o?.ox || 0, oy = o?.oy || 0; me.x += ox; me.y += oy; try { draw(); } finally { me.x -= ox; me.y -= oy; } }   /* 12-14 房客：自己的角色畫在「邏輯位置＋修正偏移」 */ else if (hubActive()) { hubTick(dt); hubDraw(); } else { cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH); } });
}
// 本機多人測試頁自行呼叫 tick()，同時啟動 rAF 會重複推進兩端時鐘，造成不實的延遲和跳格。
const manualNetTest = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && QS.get("nettest") === "1" && QS.get("manual") === "1";
renderLobby(); setState("lobby"); if (!manualNetTest) requestAnimationFrame(frame); accInit(); setTimeout(joinFromUrl, 900); quickStartMaybe();   /* 12-05 第一次來：跳過大廳 */   // 12-04 邀請連結 ?join=代碼
if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__abyss = { G, SYS, sysGate, sysOn, enterGhost, moonPlateReady, get sprites() { return ART; }, farmSeedRoll,   /* 12-18 田園測試 */ enterRift, newsShow, riftRoom(id) { const c = [...G.floorMap.values()].find((q) => q.rift?.id === id); if (c) goRoom(c, null); return !!c; },   /* 12-15 失序世界測試 */ goCurse() { const c = [...G.floorMap.values()].find((q) => q.curse); if (c) goRoom(c, null); return !!c; }, addEnemy(t, x, y, o) { return addEnemy(t, x, y, Math.random, o); }, goTrapRoom() { const c = [...G.floorMap.values()].find((q) => q.type === "normal" && q.grid.some((r) => r.includes(4) || r.includes(5))); if (c) goRoom(c, null); return !!c; }, spawn(type, x, y) { const e = addEnemy(type, x, y, Math.random, { noElite: true }); e.spawn = 0; return e; }, boss() { spawnBoss(); G.enemies[G.enemies.length - 1].spawn = 0; G.room.cleared = false; }, enterFloor(d) { enterFloor(d); }, giveRelic(id) { giveRelic(id, true); }, floorKind(x, y) { return floorKind(x, y); }, get temps() { return G.temps; }, step(dt) { if (G.state === "play") update(dt); if (G.R && G.room) draw(); }, hurt(e, n, src) { damageEnemy(e, n, false, !!src); }, clearRoom() { G.enemies.length = 0; G.room.cleared = true; G.bullets = []; }, setT(t) { G.R.t = t; }, setAuto() { G.usingMouse = false; }, get floorMap() { return G.floorMap; }, get pickups() { return G.pickups; }, get P() { return G.P; }, get R() { return G.R; }, get enemies() { return G.enemies; }, get room() { return G.room; }, startRun, setState, interact, floorDone, get state() { return G.state; }, tick, endRun, doAct, mpHost, mpJoin, mpStartRun, get NET() { return NET; }, get PL() { return G.PL; }, get ME() { return G.ME; }, get bullets() { return G.bullets; }, playFx, renderSkins, rubies, ownedSkin, get parts() { return G.parts; }, lorePlanFloor, loreGain, npcTalk, goRoom, statsNow, achDone, runStats, campSetup, get meta() { return meta; }, renderJournal, renderAch, openPanel, saveRun, resumeRun, breakCrate, get drones() { return G.drones; }, get lines() { return G.lines; }, snap() { return makeSnap(); }, get ACC() { return ACC; }, i18nMiss() { return [...I18N_MISS]; }, goShop() { const c = [...G.floorMap.values()].find((q) => q.type === "shop"); if (c) goRoom(c, null); return !!c; }, modValidate, armDrop, armWear, hurtMe(n, src) { withP(G.ME, () => hurtPlayer(n, src ?? "mob")); }, get atr() { return G.atr; }, hubOpen, roll() { withP(G.ME, roll); }, relicExclude() { return relicExclude(); } };   /* 12-13 盔甲測試 */   /* 12-17 relicExclude：測稀有遺物出現率 */   // test hook（12-04 加 modValidate：兩套檢查器比對用）
// ---------------------------------------------------------------- 12-07 創造模式（主人測特效用，像麥塊的創造模式）
// 只在特效測試網址（路徑含 rogue_pfx）和本機出現，正式版沒有入口。畫面左邊一顆 🛠 → 面板：換任何武器、生怪／木樁／王、無敵、每發暴擊、
// 新舊特效切換、補血、金幣、遺物、跳關。用過的局標成 G.R.sandbox，結算時不碰帳號、不給結晶（11_panels endRun）。連線房客不能用。
const CRE = { on: QS.get("localplay") !== "1" && (/rogue_pfx/.test(location.pathname) || location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)), btn: null, box: null, n: 1 };
function creSpot() { for (let k = 0; k < 40; k++) { const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4)); if (!hits(x, y, 18, "walk") && Math.hypot(x - G.P.x, y - G.P.y) > 110) return [x, y]; } return [VW / 2, VH / 2]; }
function creDo(a, id) {
  if (a === "x") { CRE.box.style.display = "none"; return; }
  if (a === "n") { CRE.n = CRE.n === 1 ? 5 : 1; creRender(); return; }
  if (!G.R || G.state !== "play" || !G.ME || NET.role === "guest") return;
  G.P = G.ME; if (!G.R.sandbox) { G.R.sandbox = 1; banner(_L("🛠 創造模式：這一局不結算、不帶回結晶")); }
  if (a === "w" && DATA.weapons[id]) { G.P.weapons[G.P.wi] = id; G.P.fireT = 0.15; G.texts.push({ x: G.P.x, y: G.P.y - 24, t: DATA.weapons[id].name, c: DATA.weapons[id].color, life: 1.2 }); CRE.box.style.display = "none"; return; }
  if (a === "e" && DATA.enemies[id]) for (let i = 0; i < CRE.n; i++) { const [x, y] = creSpot(), e = addEnemy(id, x, y, Math.random, { noElite: true }); e.spawn = 0.3; }
  if (a === "elite" ) for (let i = 0; i < CRE.n; i++) { const pool = DATA.floors[G.R.floor].pool, [x, y] = creSpot(), e = addEnemy(pool[Math.floor(Math.random() * pool.length)], x, y, Math.random, { forceElite: true }); e.spawn = 0.3; }
  if (a === "dummy") { const [x, y] = creSpot(), e = addEnemy("slime", x, y, Math.random, { noElite: true }); e.d = { ...e.d, name: _L("木樁"), touch: 0, ai: "none", shot: null, lob: null, splitInto: null, support: null }; e.speed = 0; e.hp = e.maxHp = 9999; e.regen = 99999; e.spawn = 0.3; }
  if (a === "boss") { spawnBoss(); G.enemies[G.enemies.length - 1].spawn = 0.6; G.room.cleared = false; CRE.box.style.display = "none"; }
  if (a === "clear") { for (const p of G.PL) p.grabId = 0; G.enemies.length = 0; G.bullets = G.bullets.filter((b) => b.own === "p"); G.temps = []; }
  if (a === "god") G.R.god = !G.R.god;
  if (a === "crit") G.R.allCrit = !G.R.allCrit;
  if (a === "pfx") PFX.on = !PFX.on;
  if (a === "heal") for (const p of G.PL) { p.hp = p.maxHp; p.shield = p.maxShield ?? p.shield; if (p.maxMp) p.mp = p.maxMp; }
  if (a === "coin") G.P.coins += 1000;
  if (a === "coin20") G.P.coins += 20;   /* 12-07 測存錢筒用 */
  if (a === "coin0") G.P.coins = 0;
  if (a === "low") G.P.hp = Math.min(G.P.hp, 2);   /* 12-07 測背水一戰用 */
  if (a === "r" && DATA.relics[id]) giveRelic(id);
  if (a === "f") { enterFloor(+id); CRE.box.style.display = "none"; return; }
  creRender();
}
function creRender() {
  const b = (a, i, t, on) => `<button data-a="${a}" data-i="${i}" style="font:inherit;margin:3px;padding:7px 9px;border-radius:6px;border:2px solid ${on ? "#9aff7a" : "#4a5578"};background:${on ? "#245a2c" : "#1a2036"};color:#eef;cursor:pointer">${t}</button>`;
  const sec = (t) => `<div style="margin:12px 3px 4px;color:#ffd25a">${t}</div>`, cur = G.ME?.weapons?.[G.ME.wi];
  let h = _L`<div style="display:flex;justify-content:space-between;align-items:center;position:sticky;top:-10px;background:#0d1020;padding:6px 0"><b style="color:#9aff7a">🛠 創造模式</b>${b("x", "", _L("✕ 關閉"))}</div>`;
  h += sec(_L("武器（點了直接換到手上）")) + Object.entries(DATA.weapons).filter(([k]) => k !== "modgun").map(([k, w]) => b("w", k, w.name, k === cur)).join("");
  h += sec(_L("開關")) + b("god", "", _L("無敵"), G.R?.god) + b("crit", "", _L("每一發都暴擊"), G.R?.allCrit) + b("pfx", "", _L("新版特效"), PFX.on);
  h += sec(_L("生怪")) + b("n", "", _L`一次生 ${CRE.n} 隻`, CRE.n > 1) + b("dummy", "", _L("打不死的木樁")) + b("elite", "", _L("菁英怪")) + b("boss", "", _L("這一關的王")) + b("clear", "", _L("清光怪物")) + "<br>" + Object.entries(DATA.enemies).map(([k, e]) => b("e", k, e.name)).join("");
  h += sec(_L("其他")) + b("heal", "", _L("補滿血")) + b("coin", "", _L("金幣 +1000")) + b("coin20", "", _L("金幣 +20")) + b("coin0", "", _L("金幣歸零")) + b("low", "", _L("血量降到 2")) + b("f", 1, _L("跳到第一關")) + b("f", 2, _L("跳到第二關")) + b("f", 3, _L("跳到第三關"));
  h += sec(_L("遺物（點了直接拿）")) + Object.entries(DATA.relics).map(([k, r]) => b("r", k, `${r.icon} ${r.name}`)).join("");
  h += _L`<div style="margin:12px 3px 2px;color:#8a93b8;font-size:12px">用過創造模式的局不結算、不帶回結晶。</div>`;
  CRE.box.innerHTML = h;
}
if (CRE.on) {
  const btn = CRE.btn = document.createElement("button"); btn.textContent = "🛠"; btn.title = _L("創造模式");
  btn.style.cssText = "position:fixed;left:6px;top:38%;z-index:60;width:42px;height:42px;font-size:20px;border-radius:10px;border:2px solid #9aff7a;background:rgba(13,16,32,0.85);color:#fff;cursor:pointer;display:none;padding:0";
  const box = CRE.box = document.createElement("div");
  box.style.cssText = "position:fixed;left:0;top:0;bottom:0;width:min(430px,88vw);z-index:61;overflow-y:auto;-webkit-overflow-scrolling:touch;background:rgba(13,16,32,0.94);border-right:2px solid #9aff7a;padding:10px 10px 30px;font:14px Cubic11,sans-serif;color:#eef;display:none;box-sizing:border-box;touch-action:pan-y";
  document.body.append(btn, box);
  btn.addEventListener("click", () => { creRender(); box.style.display = "block"; btn.blur(); });
  box.addEventListener("click", (e) => { const t = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.("button[data-a]")); if (t) { creDo(t.dataset.a, t.dataset.i); t.blur(); } });
  for (const ev of ["mousedown", "touchstart", "touchmove", "touchend", "pointerdown", "keydown"]) box.addEventListener(ev, (e) => e.stopPropagation());
  setInterval(() => { const show = G.state === "play" && !!G.R && NET.role !== "guest"; btn.style.display = show ? "block" : "none"; if (!show) box.style.display = "none"; }, 300);
}
})();
