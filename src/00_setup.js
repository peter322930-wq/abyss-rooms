import { syncVisualSettings } from './00a_moon.js';
import { artLabel, esc } from './11_panels.js';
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
  note.textContent = "⚠ 瀏覽器無法儲存資料，關閉分頁後可能遺失進度。點此關閉";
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
const CTRL = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem("abyss_ctrl") || "{}") || {}; } catch { } return Object.assign({ size: 1, left: false, vib: true, quality: "auto", bloom: /** @type {any} */ ("auto"), bloomPower: 65, particles: "auto", contrast: false, dimFlash: matchMedia("(prefers-reduced-motion: reduce)").matches, shake: "mid", feel: true, gfx: true, cam: "auto", dlg: "m", hud: "m", hudA: 1, hudHide: false, dps: true, btnA: 1, lay: /** @type {any} */ (null) }, o); })();   // 12-06 btnA：手機按鈕不透明度（玩家建議半透明）   // 12-03 shake：畫面震動 強／中／關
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
const ART_SETS = { claude: { label: "月影苔庭", base: QS.get("artbase2") || "art/claude/" } };   // artbase2= only for tests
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
    const put = (p, info, img) => { const fr = info.frames || Math.max(1, Math.round(img.width / (info.w || img.height))); const key = p.replace(/\.png$/i, ""); ART.S[set][key] = { img, frames: fr, blink: /^player\/skin_(foxfire|stardust|lily)_idle$/.test(key), w: info.w || img.width / fr, h: info.h || img.height, key }; };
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
  const dh = dw * s.h / s.w;
  // 第四格是閉眼。只在呼吸動畫結尾短暫顯示，避免每四格就長時間閉眼。
  if (s.blink) {
    const t = (performance.now() + (s.key === "player/skin_stardust_idle" ? 1200 : s.key === "player/skin_lily_idle" ? 2200 : 0)) % 3200;
    f = t >= 3072 ? 3 : Math.min(2, Math.floor((t % 1600) / 512));
  } else f = ((f % s.frames) + s.frames) % s.frames;
  cx.save(); cx.translate(x, y); if (flip) cx.scale(-1, 1);
  cx.drawImage(src || s.img, f * s.w, 0, s.w, s.h, -dw / 2, -dh * ay, dw, dh); cx.restore();
}
const animF = (fps, off = 0) => Math.floor(performance.now() / 1000 * fps + off);

export { $, ART, ART_SETS, CTRL, G, I18N_MISS, LANG, LAY_IDS, QS, RH, RW, T, TAU, VH, VW, animF, applyLayout, blit, clamp, ctlScale, cv, cx, dist, fillTextIc, i18nAny, icDraw, icHtml, icSpr, isTouch, layKey, layNow, prefGet, prefSet, saveCtrl, setCx, spr, stickOnRight, storageWarning, tinted, updateUiText, wSpr };
