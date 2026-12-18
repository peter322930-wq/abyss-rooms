// 12-01 中英切換：最先載入。決定語言（網址 ?lang=en|zh|ja ＞ 玩家選過的 ＞ 瀏覽器語言；自動測試〔webdriver〕預設中文），
// 並提供 ABYSS_TR(物件)：英文／日文模式時把資料表（data.js／lore.js／achieve.js／skins.js）裡的中文字串換成 lang/en.js／lang/ja.js 的翻譯（要在凍結前呼叫）。
// 12-05 加日文（ja）。JA_READY=false 時只有網址帶 ?lang=ja 才進日文（不會照瀏覽器自動選、切換鈕也不出現日文），主人看過再改 true。
(function () {
  "use strict";
  var q = null, l = null;
  try { q = new URLSearchParams(location.search).get("lang"); } catch (e) { }
  var READY = true;   // 12-01 翻譯完成（false＝只有網址帶 ?lang=en 才進英文、藏起切換鈕；之後大改翻譯時可以暫時改回 false）
  var JA_READY = true;   // 12-05 日文試營運：主人確認後改 true（12-05 主人說上正式服 → true）
  window.ABYSS_JA_READY = JA_READY;
  var ok = function (x) { return x === "en" || x === "zh" || x === "ja" || x === "zhs" || x === "ko"; };   // 12-06 加韓文 ko   // 12-05 加簡體中文 zhs
  if (!READY) { window.ABYSS_LANG = q === "en" ? "en" : "zh"; window.ABYSS_I18N_READY = false; document.documentElement.lang = q === "en" ? "en" : "zh-Hant"; }
  if (READY) {
  if (ok(q)) { l = q; try { localStorage.setItem("abyss_lang", q); } catch (e) { } }
  else { try { l = localStorage.getItem("abyss_lang"); } catch (e) { } }
  if (l === "ja" && !JA_READY && q !== "ja") l = null;   // 試營運期間：記住的日文不算，要網址帶 ?lang=ja
  if (!ok(l)) {
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    var zh = false, zhs = false, ja = false, ko = false; for (var i = 0; i < langs.length; i++) { var s = langs[i] || ""; if (/^zh/i.test(s)) { zh = true; zhs = /^zh-(cn|sg|my|hans)/i.test(s) && !/hant/i.test(s); break; } if (/^ja/i.test(s)) { ja = true; break; } if (/^ko/i.test(s)) { ko = true; break; } }
    l = navigator.webdriver ? "zh" : zh ? (zhs ? "zhs" : "zh") : ja && JA_READY ? "ja" : ko ? "ko" : "en";   // 12-05 簡體瀏覽器（zh-CN／SG／Hans）自動用簡體
  }
  window.ABYSS_LANG = l;
  document.documentElement.lang = l === "en" ? "en" : l === "ja" ? "ja" : l === "ko" ? "ko" : l === "zhs" ? "zh-Hans" : "zh-Hant";
  window.ABYSS_I18N_READY = true;
  if (JA_READY || l === "ja") document.documentElement.classList.add("ja-on");
  }
  if (!window.ABYSS_I18N_READY && q !== "en") document.documentElement.classList.add("i18n-off");   // 還沒翻完：藏起切換鈕
  var CJK = /[　-〿㐀-鿿豈-﫿＀-￯]/;
  window.ABYSS_TR = function (root) {
    var L = window.ABYSS_LANG, EN = L === "en" ? window.ABYSS_EN : L === "ja" ? window.ABYSS_JA : L === "ko" ? window.ABYSS_KO : L === "zhs" ? window.ABYSS_ZHS : null;
    if (!EN) return root;
    var seen = new WeakSet();
    (function walk(o) {
      if (!o || typeof o !== "object" || seen.has(o) || Object.isFrozen(o)) return; seen.add(o);
      for (var k in o) {
        if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
        var dsc = Object.getOwnPropertyDescriptor(o, k);
        if (dsc && dsc.get) continue;   // 12-04 自訂武器（modgun）的欄位是 getter，改不了也不用改（以前會丟錯、後面的資料就沒翻到）
        var v = o[k];
        if (typeof v === "string") { if (CJK.test(v) && EN[v] != null) o[k] = EN[v]; }
        else if (v && typeof v === "object") walk(v);
      }
    })(root);
    return root;
  };
  // 切換語言：記住並重新整理（試營運期間切到日文要帶 ?lang=ja 才會生效）
  window.ABYSS_SETLANG = function (x) { if (!ok(x)) return; var saved = false; try { localStorage.setItem("abyss_lang", x); saved = localStorage.getItem("abyss_lang") === x; } catch (e) { } var u = new URL(location.href); u.searchParams.delete("lang"); if (!saved || (x === "ja" && !JA_READY)) u.searchParams.set("lang", "ja"); location.replace(u.toString()); };
  // 大廳的語言按鈕：中文 → English →（日本語）→ 中文
  // 12-12 主人：一個一個輪流切（每按一次就重新整理）太麻煩 → 點語言按鈕跳出視窗，直接選要哪個語言
  window.ABYSS_LANGPICK = function () {
    var old = document.getElementById("langPick"); if (old) { old.remove(); return; }
    var L = window.ABYSS_LANG, list = [["zh", "繁體中文"], ["zhs", "简体中文"], ["en", "English"], ["ja", "日本語"], ["ko", "한국어"]];
    var bg = document.createElement("div"); bg.id = "langPick"; bg.setAttribute("translate", "no");
    bg.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center";
    var box = document.createElement("div");
    box.style.cssText = "background:#141a2e;border:2px solid #5a6a9a;border-radius:10px;padding:16px 18px;min-width:220px;max-width:86vw;display:flex;flex-direction:column;gap:8px;box-shadow:0 6px 24px rgba(0,0,0,.6);font-family:Cubic11,sans-serif";
    var h = document.createElement("div"); h.textContent = "🌐 Language / 語言"; h.style.cssText = "color:#cfe0ff;font-size:16px;text-align:center;margin-bottom:4px"; box.appendChild(h);
    list.forEach(function (it) {
      var b = document.createElement("button"); var on = it[0] === L;
      b.textContent = (on ? "✔ " : "") + it[1];
      b.style.cssText = "font:inherit;font-size:17px;padding:10px 14px;border-radius:8px;cursor:pointer;border:2px solid " + (on ? "#7ae8ff" : "#3a4670") + ";background:" + (on ? "#24406a" : "#1e2642") + ";color:#fff";
      b.onclick = function (e) { e.stopPropagation(); if (on) { bg.remove(); return; } window.ABYSS_SETLANG(it[0]); };
      box.appendChild(b);
    });
    var c = document.createElement("button"); c.textContent = "✕";
    c.style.cssText = "font:inherit;font-size:15px;padding:6px;border-radius:8px;cursor:pointer;border:1px solid #3a4670;background:transparent;color:#aab";
    c.onclick = function (e) { e.stopPropagation(); bg.remove(); }; box.appendChild(c);
    bg.onclick = function (e) { if (e.target === bg) bg.remove(); };
    box.onclick = function (e) { e.stopPropagation(); };
    bg.appendChild(box); document.body.appendChild(bg);
  };
  window.ABYSS_NEXTLANG = function () { var L = window.ABYSS_LANG; return L === "zh" ? "zhs" : L === "zhs" ? "en" : L === "en" ? (JA_READY ? "ja" : "ko") : L === "ja" ? "ko" : "zh"; };   // 繁中 → 简中 → English → 日本語 → 한국어
})();
