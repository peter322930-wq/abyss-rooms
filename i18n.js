// 12-01 中英切換：最先載入。決定語言（網址 ?lang=en|zh ＞ 玩家選過的 ＞ 瀏覽器語言；自動測試〔webdriver〕預設中文），
// 並提供 ABYSS_TR(物件)：英文模式時把資料表（data.js／lore.js／achieve.js／skins.js）裡的中文字串換成 lang/en.js 的英文（要在凍結前呼叫）。
(function () {
  "use strict";
  var q = null, l = null;
  try { q = new URLSearchParams(location.search).get("lang"); } catch (e) { }
  var READY = true;   // 12-01 翻譯完成（false＝只有網址帶 ?lang=en 才進英文、藏起切換鈕；之後大改翻譯時可以暫時改回 false）
  if (!READY) { window.ABYSS_LANG = q === "en" ? "en" : "zh"; window.ABYSS_I18N_READY = false; document.documentElement.lang = q === "en" ? "en" : "zh-Hant"; }
  if (READY) {
  if (q === "en" || q === "zh") { l = q; try { localStorage.setItem("abyss_lang", q); } catch (e) { } }
  else { try { l = localStorage.getItem("abyss_lang"); } catch (e) { } }
  if (l !== "en" && l !== "zh") {
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    var zh = false; for (var i = 0; i < langs.length; i++) if (/^zh/i.test(langs[i] || "")) zh = true;
    l = zh || navigator.webdriver ? "zh" : "en";
  }
  window.ABYSS_LANG = l;
  document.documentElement.lang = l === "en" ? "en" : "zh-Hant";
  window.ABYSS_I18N_READY = true;
  }
  if (!window.ABYSS_I18N_READY && q !== "en") document.documentElement.classList.add("i18n-off");   // 還沒翻完：藏起切換鈕
  var l2 = window.ABYSS_LANG;
  var CJK = /[　-〿㐀-鿿豈-﫿＀-￯]/;
  window.ABYSS_TR = function (root) {
    if (window.ABYSS_LANG !== "en" || !window.ABYSS_EN) return root;
    var EN = window.ABYSS_EN, seen = [];
    (function walk(o) {
      if (!o || typeof o !== "object" || seen.indexOf(o) >= 0 || Object.isFrozen(o)) return; seen.push(o);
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
  // 切換語言：記住並重新整理
  window.ABYSS_SETLANG = function (x) { try { localStorage.setItem("abyss_lang", x); } catch (e) { } var u = new URL(location.href); u.searchParams.delete("lang"); location.replace(u.toString()); };
})();
