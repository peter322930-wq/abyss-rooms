import { $, ART, ART_SETS, CTRL, G, LANG, LAY_IDS, applyLayout, cx, icHtml, isTouch, layKey, prefGet, prefSet, saveCtrl, spr, stickOnRight } from './00_setup.js';
import { ACC, COMM_ON, accDo, accRunEnd, accSwitch, acctFmt, api, lv, meta, saveNow } from './01_save.js';
import { MUS, MY, SFX, musicToggle, myAdd, myClear, myNext, myRestore, setMusicSrc, setMusicVol } from './02_audio.js';
import { keys, mouse, releaseAll } from './03_input.js';
import { DF, addStrength, banner, clearRunSave, diffMulOf, difficultyAt, enterFloor, enterGhost, hasSyn, loadRunSave, manaOn, resumeRun, runSafe, saveRun, setManaOn, startRun, todayState } from './04_run.js';
import { farmRunEndLocal, farmRunSeeds, farmSeedLine } from './04c_farm.js';
import { sysAbandon, sysEnd, sysFloorDone, sysGate, sysOn } from './04s_sys.js';
import { riftMenu } from './04x_anomaly.js';
import { hasRelic, relicExclude, stageRelic } from './05_rooms.js';
import { move } from './06a_collision.js';
import { dmgHtml } from './06c_damage.js';
import { giveRelic, renderChars } from './08_player.js';
import { ACH, LORE, LORE2, achCheck, achDone, achQueue, codexHave, codexMerge, lore2Have, loreHave, runStats, stAdd, statsMerge, statsNow } from './09_story.js';
import { rubies } from './10_skins.js';
import { NET, extractWaitTxt, joinCode, mpHost, mpJoin, mpMsg, mpRender, mpReset, mpStartRun, netBroadcast, rd, shareInvite } from './12_net.js';
import { draw } from './14a_draw_world.js';
import { IS_ITCH, anaClick, apiPost } from './14d_analytics.js';
import { modEnd } from './16_mods.js';
import { diffAsk, hubOnState, hubOpen, hubRefresh } from './17_hub.js';
// ---------------------------------------------------------------- panels (choice / extraction / death / lobby)
function setState(s) {
  G.state = s; G.titan?.ui();
  if (G.mapBig) { G.mapBig = false; const bm = document.getElementById("bigMap"); if (bm) bm.style.display = "none"; }   // 12-05 換畫面就關掉大地圖
  { const bt = document.getElementById("boot"); if (bt) { bt.classList.add("out"); setTimeout(() => bt.remove(), 260); } }   // 12-05 開場載入畫面：第一次切畫面就淡出
  if (NET.role === "host") {   // what guests see while the host's game is stopped for a decision
    NET.wait = s === "choice" ? `等待 ${G.ME?.name ?? "P1"} 選遺物…` : s === "extract" ? extractWaitTxt() : s === "netwait" && NET.pick ? `等待 ${NET.pick.p.name} 選遺物…` : "";
    NET.waitFor = s === "netwait" && NET.pick ? NET.pick.p.id : G.ME?.id ?? "";
  } if (s !== "play") releaseAll(); for (const id of ["lobby", "choice", "extract", "over", "pause", "mp", "netwait", "journal", "ach", "skins", "board", "codex", "friends"]) if ($(id)) $(id).style.display = "none"; $("hud-touch").style.display = s === "play" && isTouch ? "block" : "none"; $("hint").style.display = s === "play" ? "" : "none"; if (s !== "play" && $(s)) $(s).style.display = "flex"; if (s !== "play") clearTut?.(); if (s === "play") btnTutMaybe(); if (s === "lobby" || s === "over") setTimeout(invShow, 400); hubOnState(s); }
// 12-04 主人：觸控按鈕改成像素圖示（沒有字）→ 第一次進遊戲說明一次每顆按鈕是幹嘛的；暫停畫面「再看一次按鍵說明」可以重看。
// 單人時說明期間遊戲暫停（G.state="btntut"，按鈕照樣看得到）；連線時不暫停（不能讓房主的遊戲停住），開局房間本來就沒有怪。
const BTN_TUT = [["bFire", "fire", "射擊", "按住連射，自動瞄準最近的敵人"], ["bRoll", "roll", "翻滾", "往前衝一段，翻滾中不會受傷"], ["bSwap", "swap", "換槍", "切換身上的武器"],
  ["bUse", "use", "互動", "撿東西、開寶箱、買東西（能用時會發亮）"], ["bSkill", "skill", "技能", "角色專屬技能，數字是冷卻秒數"]];
function btnTutMaybe() { const K = isTouch ? "abyss_btntut" : "abyss_keytut"; const seen = !!prefGet(K), run = G.R; if (!seen) setTimeout(() => { if (G.state === "play" && G.R === run && !prefGet(K)) showBtnTut(); }, 500); }   // 12-15 修：顯示前再核對還是同一局、還沒看過（上一局延遲的教學不打斷新一局）
// 12-11 玩家回報：電腦版第一次進來不知道按鍵在哪（以前只有畫面邊緣一行小字 7 秒）→ 電腦版也跳一整頁按鍵說明（鍵帽樣式），
// 單人時遊戲暫停；按任何鍵或點一下就關；暫停選單「再看一次按鍵說明」可以重看。
/** @type {[string[], string, string][]} */
const KEY_TUT = [[["W", "A", "S", "D"], "移動", "方向鍵也可以"], [["滑鼠"], "瞄準", "子彈往游標的方向飛"], [["左鍵"], "射擊", "按住連射（也可以按住 J）"], [["空白鍵"], "翻滾", "往前衝一段，翻滾中不會受傷"],
  [["Q"], "換武器", "切換身上的兩把武器"], [["E"], "互動", "撿東西、開寶箱、買東西、走傳送門"], [["R"], "角色技能", "有技能的角色才有"], [["M"], "大地圖", "看整層樓的房間"], [["Esc"], "暫停", "暫停畫面可以再看這一頁"]];
// 初次說明只指向眼前任務。從暫停選單重看時不重複起始房間的目標。
function tutGoal(ov) {
  const title = ov.querySelector("h3");
  title.id = "tutTitle";
  if (G.room?.type !== "start" || G.R?.depth !== 1 || G.R.daily || meta.runs > 3) return;
  const row = document.createElement("div"); row.className = "tutGoal";
  const arrow = document.createElement("i"); arrow.setAttribute("aria-hidden", "true");
  row.append(arrow, "跟著金色箭頭走出房間"); title.after(row);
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
  ov.innerHTML = `<div class="btBox"><h3>⌨ 電腦版按鍵</h3>${rows}<div class="btGo">按任何鍵或點一下開始</div></div>`;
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
  ov.innerHTML = `${rings}<div class="btBox"><h3>按鍵說明</h3><div class="btRow"><span class="btNum">←</span><span>左半邊畫面：手指按住拖曳＝移動</span></div>${rows}<div class="btGo">點任何地方開始</div></div>`;
  tutGoal(ov);
  ov.style.setProperty("--tut-space", Math.max(190, Math.floor(roomForText)) + "px");
  ov.classList.toggle("stick-right", right);
  if (right) {
    const row = ov.querySelector(".btRow");
    row.firstElementChild.textContent = "→";
    row.lastElementChild.textContent = "右半邊畫面：手指按住拖曳＝移動";
  }
  const nums = document.createElement("div"); nums.id = "btnTutN";
  for (const number of ov.querySelectorAll(".ringN")) nums.appendChild(number);
  document.body.append(nums);
}
function openChoice() {
  const r = G.R.rng, ids = []; for (let i = 0; i < 3; i++) { const k = G.R.relicDeck.draw(r, relicExclude(ids)); if (k) ids.push(k); }
  const sr = stageRelic(); if (sr && !hasRelic(sr) && Math.random() < 0.6) ids[0] = sr;
  // 11-30 防呆：萬一一張天賦都抽不到，改給金幣＋結晶，不開空的選擇畫面（沒按鈕可按會整個卡住）
  if (!ids.length) { const c = 20 + 5 * G.R.depth, k = Math.round(3 * G.R.mult); for (const q of G.PL) q.coins += c; G.R.crystals += k; G.texts.push({ x: G.P.x, y: G.P.y - 36, t: `寶箱裡沒有新天賦，改拿 +${c}💰 +${k}💎`, c: "#ffd25a", life: 1.8 }); SFX.pick(); return; }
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
  const rule = run.sandbox ? "練習不結算" : run.ultraFree ? "此模式不帶回結晶" : run.keepMul ? "帶回比例 50%" : "";
  const cap = cash.credit < cash.got ? "已計入帳號上限" : cash.raw > cash.got ? "已計入單局上限" : "";
  const result = finish ? `現在通關 +${cash.credit}` : `現在撤離 +${cash.credit}`;
  return [`本局 💎${Math.floor(run.crystals)}`, result, `若現在倒下 +${loss.credit}`, rule, cap].filter(Boolean).join("　·　");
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
    b.innerHTML = `<div class="ic">👑</div><b>挑戰幽幽之王（💎${c}）</b><span>${have >= c ? "會輪流使出三個王的招式、吸收你的天賦、奪走你的武器。打倒它多拿結晶" : `<b style="color:#ff8a8a">本局結晶不夠：要 💎${c}，你有 ${have}（還差 ${c - have}）</b>`}</span>`;
    if (have >= c) {
      const risk = document.createElement("span"); risk.style.color = "#f2b8ce";
      risk.textContent = `付費後若倒下 +${runPayout(G.R, false, false, meta.crystals, c).credit} 結晶`;
      b.appendChild(risk);
    }
    if (have < c) b.disabled = true; else b.onclick = () => { G.R.crystals -= c; stAdd("ghostTries"); setState("play"); enterGhost(); };
    return b; };
  if (!G.R.endless && ghostOk) {
    const box = $("extractBody"); box.innerHTML = ""; const bank = runPayout(G.R, false, true, meta.crystals).credit;
    showPayout(true, `三層已通關。挑戰幽幽之王需花 ${DATA.ghost.cost} 結晶。`);
    const w = document.createElement("button"); w.className = "card safe"; w.innerHTML = `<div class="ic">🏆</div><b>通關</b><span>帶走 ${bank} 結晶</span>`; w.onclick = () => endRun(true); box.appendChild(w);
    box.appendChild(ghostBtn()); setState("extract"); return;
  }
  const box = $("extractBody"); box.innerHTML = "";
  const bank = runPayout(G.R, false, true, meta.crystals).credit;
  const S0 = G.R.str | 0, strTxt = (S) => `怪物強度 ${S}（強度倍率 ${100 + Math.round(DATA.strength.per * 100 * S)}%，含難度共 ${Math.round(diffMulOf(G.R.diff, S) * 100)}%）`;   // 12-16 主人：強度＝點數、強度倍率＝換算後的百分比，兩個詞條分開
  showPayout(false, (G.R.endless ? `無盡模式 · 第 ${G.R.depth} 層　` : "") + strTxt(S0));
  const go = document.createElement("button"); go.className = "card safe"; go.innerHTML = `<div class="ic">⇧</div><b>結算並返回大廳</b><span>穩穩帶走 ${bank} 結晶，結束這一局</span>`; go.onclick = () => endRun(false, true); box.appendChild(go);
  // 12-16 主人：進下一層的三個選項（1 結算＝上面那顆；2 目前狀態＋強度 1；3 精英狀態＋強度 2）。一般模式與無盡共用
  const nextCard = (n, ic, name, extra) => { const c = document.createElement("button"); c.className = "card risk"; c.innerHTML = `<div class="ic">${ic}</div><b>${name}</b><span>怪物強度 +${n}：${S0} → ${S0 + n}（強度倍率 ${100 + Math.round(DATA.strength.per * 100 * (S0 + n))}%，含難度共 ${Math.round(diffMulOf(G.R.diff, S0 + n) * 100)}%）${extra}</span><span>結晶倍率 ×${(DATA.strength.crystal ** n).toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}</span><span style="color:#ff9a9a">倒下只剩 ${runPayout(G.R, false, false, meta.crystals).credit} 結晶</span>`; c.onclick = () => { addStrength(n); setState("play"); enterFloor(G.R.depth + 1); }; box.appendChild(c); };
  nextCard(1, G.R.endless ? "∞" : "⇩", "以目前狀態進入下一層", G.R.endless && G.R.floor >= 3 ? `。前往第 ${G.R.depth + 1} 層：回到苔石地窖開始第 ${G.R.loop + 2} 輪（地圖重來、怪物更強，天賦和結晶都保留）` : G.R.endless ? `。前往第 ${G.R.depth + 1} 層` : "");   /* 12-04 換輪要先講，不然玩家以為重新開始 */
  nextCard(2, "☠", "以精英狀態進入下一層", "");
  if (G.R.endless && ghostOk) $("extractBody").appendChild(ghostBtn());
  setState("extract");
}
// 12-06 主人：傳送門的選擇畫面可以先關掉（電腦按 X 或點按鈕、手機點按鈕），去別的房間逛完再走回傳送門按互動重新選。
//   選項是用種子固定的，關掉再開還是同樣兩個深入修飾，不能靠開關刷選項
function closeExtract() {
  if (G.state !== "extract") return;
  setState("play");
  if (G.P) G.texts.push({ x: G.P.x, y: G.P.y - 40, t: isTouch ? "想好了再走回傳送門，按「互動」" : "想好了再走回傳送門，按 E", c: "#b8a8ff", life: 2.5 });
}
onClick("extractX", closeExtract); if ($("extractX") && isTouch) $("extractX").textContent = "✕ 先不要，去別的房間逛逛";
addEventListener("keydown", (e) => { if (G.state === "extract" && (e.code === "KeyX" || e.key === "x" || e.key === "X")) { e.preventDefault(); closeExtract(); } });
function applyMod(m) { G.R.mods.push(m.name); G.R.mult *= m.crystals; if (m.hp) G.R.hpMul *= m.hp; if (m.count) G.R.countBonus += m.count; if (m.elite) G.R.eliteBonus += m.elite; if (m.bullet) G.R.bulletMul *= m.bullet; }
function die() { endRun(false, false); }
// 12-03 主人：死亡畫面變成「下一局的理由」（結晶怎麼算、離下一個目標還差多少、圖鑑進度、第 1 層死的話預告撤離抉擇）
function nextReasons(got, win, extracted) {
  const L = [], R = G.R, bank = Math.floor(R?.crystals ?? 0), have = Math.floor(meta.crystals ?? 0) + (ACC.on ? got : 0);   // 伺服器版：結算回來前先加上這局的
  if (R?.ultraFree) L.push("⭐ 究極簡單無盡的結晶只在局內用，換普通以上難度才帶得回來");
  else if (R?.keepMul && (win || extracted)) L.push(`⭐ 究極簡單：本局 ${Math.floor(R.crystals)} 顆 × 50% = 帶回 ${got} 顆（換普通難度可以全部帶回）`);
  else if (R?.keepMul && bank > 0) L.push(`💎 本局 ${bank} 顆 × 50%（究極簡單）× 30%（倒下）= 帶回 ${got} 顆（撤離或通關可以帶回一半）`);
  else if (R?.sys) { if (!extracted) L.push("⇧ 系統模式要打倒幽幽之王、走進傳送門撤離，結晶才帶得走"); }
  else if (!win && !extracted && bank > 0) L.push(`💎 本局 ${bank} 顆 × 30% = 帶回 ${got} 顆（撤離或通關可以全部帶走）`);
  if (!win && !extracted && R && !R.endless && R.depth <= 1) L.push("⇧ 打倒這層的守護者後，可以選「帶著結晶撤離」或「賭一把繼續深入」");
  const art = Object.entries(DATA.artifacts).find(([id]) => !meta.arts?.[id]);
  if (art) { const [id, A] = art; L.push(have >= A.price ? `✦ 結晶夠買${DATA.weapons[id].name}了（${A.price}），去大廳收藏圖鑑看看` : `✦ 離${DATA.weapons[id].name}（${A.price}）還差 ${A.price - have} 顆`); }
  { let best = null; for (const u of DATA.meta) { const lv = Math.floor(+meta.up?.[u.id] || 0); if (lv >= u.max) continue; const c = u.cost[lv]; if (!best || c < best.c) best = { n: u.name, c }; }
    if (best) L.push(have >= best.c ? `⬆ 現在就買得起升級「${best.n}」（${best.c}）<br><button class="upgGo" onclick="ABYSS_GOUPG()">💎 去買永久升級，下一局更強</button>` : `⬆ 下一個升級「${best.n}」還差 ${best.c - have} 顆`); }   // 12-05 主人：很多新手不知道有永久升級 → 買得起就給一顆會發光的按鈕，直接帶去升級
  { let n = 0, all = 0; for (const [k] of CX_TABS) { const ids = cxIds(k), h = codexHave(k); all += ids.length; n += ids.filter((id) => h.has(id) || (k === "a" && meta.arts?.[id])).length; } L.push(`📚 收藏圖鑑 ${n} / ${all}`); }
  return L.length ? `<div class="nextWhy">${L.map((s) => `<div>${s}</div>`).join("")}</div>` : "";
}
// 12-05 結算畫面「去買永久升級」：回大廳並打開永久升級區
/** @type {any} */ (window).ABYSS_GOUPG = () => { $("bAgain").click(); setTimeout(() => $("bUpg")?.click(), 150); };
function teamRelics() { return G.PL.length > 1 ? G.PL.map((p) => `${p.name}：${p.relics.map((k) => DATA.relics[k].icon + DATA.relics[k].name).join("、") || "無"}`).join("<br>") : G.P.relics.map((k) => DATA.relics[k].icon + DATA.relics[k].name).join("、") || "無"; }
// 11-30 給伺服器存的這一局摘要（種子碼查詢用）：種子、難度、模式、每個玩家的角色／武器／遺物、深入修飾
function runInfo() { return { seed: G.R.seed ?? 0, diff: G.R.diff, loop: G.R.loop ?? 0, kills: G.R.kills ?? 0, t: Math.round(G.R.t || 0), mods: G.R.mods ?? [], mana: !!G.R.mana, extracted: !!G.R.extracted, players: G.PL.map((p) => ({ n: p.name, ch: p.char, w: p.weapons, r: p.relics })) }; }
// 12-15 主人：結算頁寫出這局打倒第幾層的幽幽之王／不存在之物（無盡模式打倒好幾次就寫最深的那次）
function bossLine() { const R = G.R; if (!R || !(R.ghostD || R.riftD)) return ""; return `<div class="bossLine" style="margin:8px 0 2px;color:#e8dcff">${R.ghostD ? `👑 打倒第 ${R.ghostD} 層的幽幽之王` : ""}${R.ghostD && R.riftD ? "　" : ""}${R.riftD ? `⟁ 打倒第 ${R.riftD} 層的不存在之物` : ""}</div>`; }
function endRun(win, extracted) {
  if (G.R?.modRun) return modEnd(!!win);   // 12-03 積木模組測試：自己的結算（不碰帳號、不給結晶、不算成就）
  if (G.R?.sandbox) { if (!NET.role) clearRunSave(); G.R.got = 0; $("overTitle").textContent = "🛠 創造模式結束"; $("overBody").innerHTML = "用過創造模式的局不結算：不帶回結晶，也不算成就和紀錄。" + bossLine() + dmgHtml(); setState("over"); return; }   // 12-07 創造模式（15_main.js，只在特效測試網址有入口）：不碰帳號、不給結晶
  if (G.R) G.R.extracted = !!extracted;
  if (!NET.role) clearRunSave();
  const sys = !!G.R.sys; if (sys) sysEnd(!!extracted);   // 12-09 系統模式：撤離才帶得走，倒下全部歸零（扣押的帳號結晶也是）
  const {raw, got} = runPayout(G.R, win, extracted, meta.crystals); G.R.got = got;
  G.R.win = !!win; const st = runStats(); G.R.statsDone = true;   // 11-29 achievements
  codexMerge();   // 12-02 收藏圖鑑
  if (!ACC.on) { farmRunEndLocal(); G.forge?.settle(); statsMerge(st); meta.crystals = Math.min(DATA.crystalCap.hold, meta.crystals + got); if (DF().ultra) { /* 12-03 究極簡單不更新最佳紀錄 */ } else if (G.R.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, G.R.depth); else meta.best = Math.max(meta.best, G.R.floor); if (win) meta.wins++; saveNow(); }
  $("overTitle").textContent = sys ? (extracted ? `⇧ 系統模式：撤離成功（完成 ${G.R.sysLoops || 0} 輪）` : `☠ 系統模式：倒在第 ${G.R.depth} 層，結晶全部歸零`) : win ? "🏆 通關！" : extracted ? (G.R.endless ? `⇧ 結束無盡模式（第 ${G.R.depth} 層）` : "⇧ 成功撤離") : G.R.endless ? `☠ 無盡模式止步第 ${G.R.depth} 層` : "☠ 倒下了";
  if (G.R.mana) $("overTitle").textContent += "（💧 藍量模式）";
  if (G.R.daily) $("overTitle").textContent += "（📅 每日挑戰）";   // 12-01 主人：結算要看得出是藍量模式打的
  $("overBody").innerHTML = `<b>[${DF().name}]${G.R.mana ? `　💧 藍量模式（結晶 ×${DATA.mana.crystals}）` : ""}</b><br>${G.R.endless ? "∞ 無盡模式　" : ""}到達第 ${G.R.depth} 層${G.R.endless ? `（最佳 ${meta.bestEndless ?? G.R.depth} 層）` : ""}　擊殺 ${G.R.kills}　時間 ${Math.floor(G.R.t / 60)}:${String(Math.floor(G.R.t % 60)).padStart(2, "0")}<br>帶回結晶 <b>${got}</b>${raw > got && !sys ? `（這局拿到 ${raw}，每局最多帶回 10 億）` : ""}${G.R.ultraFree ? "（究極簡單不帶回結晶）" : sys ? (extracted ? (G.R.hold ? `（扣押的 ${Math.floor(G.R.hold)} 結晶也還給你了）` : "") : `（系統模式倒下：這局 ${Math.floor(G.R.crystals)} 顆${G.R.hold ? `和扣押的 ${Math.floor(G.R.hold)} 顆` : ""}全部歸零）`) : !win && !extracted ? "（死亡只留下 30%）" : ""}<br>遺物：${teamRelics()}${G.R.mods.length ? "<br>修飾：" + G.R.mods.join("、") : ""}<br><small>種子 ${G.R.seed}</small>`;
  if (G.R.ghostD || G.R.riftD) $("overBody").insertAdjacentHTML("beforeend", bossLine());   // 12-15 打倒第幾層的幽幽之王／不存在之物
  $("overBody").insertAdjacentHTML("beforeend", farmSeedLine());   // 12-18 田園：這局帶回的種子
  $("overBody").insertAdjacentHTML("beforeend", dmgHtml());   // 12-16 傷害統計（總傷害、各武器、最高一擊、平均每秒）
  $("overBody").insertAdjacentHTML("beforeend", nextReasons(got, win, extracted));   // 12-03 死亡／結算畫面給「下一局的理由」
  setState("over");
  if (NET.role === "host" && NET.guests.length) netBroadcast({ t: "over", ac:G.R.armorClears, work:G.R.work, st, got, win: !!win, endless: !!G.R.endless, depth: G.R.depth, floor: G.R.floor, title: $("overTitle").textContent, seed: G.R.seed, info: runInfo(), body: $("overBody").innerHTML.replace(/<br>(遺物：|Relics: )[\s\S]*?(?=<br>(修飾|Modifiers)|<br><small>)/, "").replace(/<!--dmgS-->[\s\S]*?<!--\/dmgS-->/, "") });   /* 12-16 傷害統計是房主自己的，不送給房客 */
  if (G.forge) $("overBody").insertAdjacentHTML("beforeend",G.forge.summary(G.R.work));
  if (ACC.on) { $("overBody").insertAdjacentHTML("beforeend", `<br><small id="overSrv">☁ 結算中…</small>`); accRunEnd({ got, depth: G.R.depth, floor: G.R.floor, win: !!win, endless: !!G.R.endless, st, ghostD: G.R.ghostD || 0, riftD: G.R.riftD || 0, info: runInfo(), codex: G.R.cx, seeds: farmRunSeeds() || undefined, ...(sys ? { sys: 1, loops: G.R.sysLoops || 0 } : {}) }); }
  achCheck();
  surveyOffer(win, extracted);
}
// ---------------------------------------------------------------- 12-05 主人：新手問卷
// 只給新手：前幾局（伺服器記的局數 ≤ SV_RUNS）結算時，結算畫面多一顆按鈕「花 30 秒幫遊戲變得更好玩，送 💎100」；
// 點了才開問卷（不擋畫面），按「不用了」或填完就不再出現，忽略的話最多出現 SV_SHOW 次。結晶不管填什麼都給（至少答一題），
// 伺服器版由伺服器發（每個帳號一次），本機版記在這台裝置。答案存在伺服器 abyss_survey.jsonl，每天的報表和意見資料庫會收。
const SV_KEY = "abyss_survey", SV_RUNS = 3, SV_SHOW = 3, SV_GIFT = 100, SV_REF = 50;
const SV_Q1 = [["fun", "😄 好玩"], ["ok", "🙂 還可以"], ["meh", "😐 普通"], ["bored", "🙁 無聊"]];
const SV_Q2 = [["feel", "操作手感"], ["lost", "不知道要做什麼"], ["hard", "太難"], ["easy", "太簡單"], ["touch", "手機操作不好用"], ["art", "畫面"], ["audio", "音樂音效"], ["variety", "武器遺物變化太少"], ["slow", "節奏太慢"], ["lag", "會卡頓"]];
const SV_Q3 = [["yes", "會"], ["maybe", "可能"], ["no", "不會"]];
function svState() { try { const o = JSON.parse(localStorage.getItem(SV_KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; } }
function svSave(o) { try { localStorage.setItem(SV_KEY, JSON.stringify(o)); } catch { } }
function surveyOffer(win, extracted) {
  const s = svState(); if (s.done || s.no || (s.n ?? 0) >= SV_SHOW || meta.survey || (meta.runs ?? 0) > SV_RUNS || G.R?.modRun) return;
  s.n = (s.n ?? 0) + 1; svSave(s);
  const ctx = G.R ? { depth: G.R.depth, floor: G.R.floor, diff: G.R.diff, endless: !!G.R.endless, mana: !!G.R.mana, win: !!win, ex: !!extracted, ch: (G.ME ?? G.P)?.char ?? "", t: Math.round(G.R.t || 0), net: NET.role || "" } : {};
  const box = document.createElement("div"); box.id = "svOffer"; box.className = "svOffer";
  const go = document.createElement("button"); go.className = "upgGo"; go.textContent = `📝 花 30 秒幫遊戲變得更好玩，送 💎${SV_GIFT}`; go.onclick = () => surveyOpen(ctx);
  const no = document.createElement("button"); no.className = "svNo"; no.textContent = "不用了"; no.onclick = () => { const t = svState(); t.no = 1; svSave(t); box.remove(); };
  box.append(go, no); $("overBody").appendChild(box);
}
function surveyOpen(ctx) {
  if ($("svWrap")) return;
  const pick = { q1: "", q2: [], q3: "" };
  const wrap = document.createElement("div"); wrap.id = "svWrap"; wrap.className = "svWrap";
  const card = document.createElement("div"); card.className = "svCard"; wrap.appendChild(card);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const x = el("button", "svX", "✕"); x.onclick = () => wrap.remove(); card.appendChild(x);
  card.appendChild(el("h3", "", "📝 幫深淵房間變得更好玩"));
  card.appendChild(el("p", "svSub", `點選就好，30 秒填完，送你 💎${SV_GIFT}`));
  const group = (title, opts, multi, key) => {
    card.appendChild(el("div", "svQ", title)); const row = el("div", "svRow");
    for (const [id, lab] of opts) { const b = el("button", "svOpt", lab); b.onclick = () => {
      if (multi) { const i = pick[key].indexOf(id); if (i >= 0) pick[key].splice(i, 1); else if (pick[key].length < 3) pick[key].push(id); }
      else pick[key] = pick[key] === id ? "" : id;
      for (const c of row.children) { const cid = /** @type {any} */ (c).dataset.id; c.classList.toggle("on", multi ? pick[key].includes(cid) : pick[key] === cid); } };
      b.dataset.id = id; row.appendChild(b); }
    card.appendChild(row);
  };
  group("1. 這局玩起來感覺怎樣？", SV_Q1, false, "q1");
  group("2. 哪裡最想改進？（可以複選，最多 3 個）", SV_Q2, true, "q2");
  group("3. 會想再玩一局嗎？", SV_Q3, false, "q3");
  card.appendChild(el("div", "svQ", "4. 還有什麼想說的？（選填）"));
  const ta = /** @type {HTMLTextAreaElement} */ (el("textarea", "svText")); ta.maxLength = 200; ta.rows = 3; ta.placeholder = "哪裡不好玩、想要什麼、遇到什麼問題都可以（200 字內）"; card.appendChild(ta);
  const msg = el("div", "svMsg"); const send = el("button", "svSend", `送出，領 💎${SV_GIFT}`);
  send.onclick = async () => {
    const text = ta.value.trim().slice(0, 200);
    if (!pick.q1 && !pick.q2.length && !pick.q3 && !text) { msg.textContent = "至少回答一題喔"; return; }
    send.disabled = true; msg.textContent = "送出中…";
    const body = { q1: pick.q1, q2: pick.q2, q3: pick.q3, text, ctx: { ...ctx, lang: LANG } };
    const finish = (txt, ref) => { const t = svState(); t.done = 1; svSave(t); $("svOffer")?.remove(); card.replaceChildren(el("h3", "", "🙏 謝謝你！"), el("p", "svSub", txt));
      if (ref) {   // 12-05 主人：填完可以分享連結，朋友用連結第一次玩送他 💎50
        card.appendChild(el("p", "svSub", `邀朋友來玩：朋友用你的連結第一次玩，開局就送他 💎${SV_REF}`));
        const url = location.origin + location.pathname + "?s=svref&ref=" + encodeURIComponent(ref), sm = el("div", "svMsg");
        const sh = el("button", "svSend svShare", "🔗 分享給朋友");
        sh.onclick = async () => { const text = `來玩深淵房間！用我的連結第一次玩，開局送你 💎${SV_REF}`;
          try { if (navigator.share) { await navigator.share({ title: "深淵房間", text, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
          try { await navigator.clipboard.writeText(text + " " + url); sm.textContent = "✔ 已複製連結，貼給朋友就好"; } catch { prompt("複製這個連結給朋友：", url); } };
        card.append(sh, sm);
      }
      const ok = el("button", "svSend svOk", "好"); ok.onclick = () => wrap.remove(); card.appendChild(ok); };
    if (!ACC.on) {   // 本機版：結晶記在這台裝置
      meta.crystals = Math.min(DATA.crystalCap.hold, (meta.crystals ?? 0) + SV_GIFT); meta.survey = 1; saveNow();
      let vid = ""; try { vid = localStorage.getItem("abyss_vid") || ""; } catch { }
      try { apiPost("/api/abyss/survey_anon", JSON.stringify({ ...body, vid, src: IS_ITCH ? "itch" : "local" })); } catch { }   // 12-05 itch 版／離線版：答案照樣送回我們的伺服器（結晶記在這台裝置）
      finish(`已經送你 💎${SV_GIFT}，你的意見我會一條一條看`); return;
    }
    try { const j = await api("survey", body); finish(`已經送你 💎${SV_GIFT}（目前結晶 ${meta.crystals}），你的意見我會一條一條看`, j.ref); }
    catch (e) { if (e.status === 409) { finish("這個帳號之前已經填過了，謝謝你再幫忙一次（結晶只送一次）", e.ref); return; } send.disabled = false; msg.textContent = "⚠ 送出失敗，等一下再按一次"; }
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
  { const P = G.ME ?? G.P, c = P && DATA.chars[P.char], el = $("pauseSkill"); if (el) el.textContent = c ? `${c.icon} ${c.name}：${c.desc}${c.skill ? (isTouch ? "（按「技能」按鈕施放）" : "（按 R 鍵施放）") : ""}` : ""; }   // 12-01 主人：暫停畫面顯示目前角色的技能
  const box = $("pauseRelics"); if (!box) return; box.innerHTML = ""; const P = G.ME ?? G.P; if (!P) return;
  const cnt = new Map(); for (const k of P.relics || []) if (DATA.relics[k]) cnt.set(k, (cnt.get(k) ?? 0) + 1);
  const t = document.createElement("div"); t.className = "rbTitle"; t.textContent = cnt.size ? `持有的天賦（${P.relics.length} 個）：點一下看效果` : "還沒有天賦（開寶箱、逛商店可以拿到）"; box.appendChild(t);
  for (const [k, n] of cnt) { const d = DATA.relics[k], b = document.createElement("button"); b.className = "relicBtn"; b.innerHTML = `${icHtml(d.icon)}${n > 1 ? `<small>×${n}</small>` : ""}`; b.title = d.name; b.onclick = () => showRelicInfo(k, n); box.appendChild(b); }
}
// 12-17 遺物組合技：這個遺物參與哪些組合技（給說明面板、圖鑑、選遺物卡片用）。have＝玩家身上的遺物（null＝不看有沒有）
function synOf(k) { return Object.entries(DATA.synergies || {}).filter(([, s]) => s.need.some((n) => Array.isArray(n) ? n.includes(k) : n === k)); }
function synText(k, P) {
  return synOf(k).map(([id, s]) => { const other = s.need.filter((n) => !(Array.isArray(n) ? n.includes(k) : n === k)).map((n) => (Array.isArray(n) ? n : [n]).map((q) => DATA.relics[q].name).join("或"));
    return `✨ 組合技 ${s.icon}${s.name}（＋${other.join("＋") || "—"}）：${s.desc}${P && hasSyn(P, id) ? "（已啟動）" : ""}`; });
}
function comboPreview(id, spec, player, item) {
  const remaining = relics => spec.need.map(n => Array.isArray(n) ? n : [n]).filter(group => !group.some(k => relics.includes(k)));
  const bag = player?.relics ?? [];
  const active = hasSyn(player, id) || remaining(bag).length === 0;
  const missing = remaining([...bag, item]).map(group => group.map(k => DATA.relics[k].name).join("或"));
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
    const status = active ? "已啟動" : ready ? "選取即啟動" : `還缺 ${missing.join("＋")}`;
    hint.style.whiteSpace = "pre-line"; hint.textContent = `${spec.icon} ${spec.name}\n${status}`;
    b.appendChild(hint);
    if (ready) { b.style.borderColor = "#edbf62"; const detail = document.createElement("span"); detail.textContent = spec.desc; b.appendChild(detail); }
  }
}
function showRelicInfo(k, n) { const d = DATA.relics[k]; $("riIcon").innerHTML = icHtml(d.icon); $("riName").textContent = d.name; $("riDesc").textContent = d.desc; $("riCount").innerHTML = [n > 1 ? `你有 ${n} 個（效果會疊加）` : "", ...synText(k, G.ME ?? G.P)].filter(Boolean).join("<br>"); $("relicInfo").hidden = false; }
function hideRelicInfo() { if ($("relicInfo")) $("relicInfo").hidden = true; }
if ($("riX")) { $("riX").onclick = hideRelicInfo; $("relicInfo").onclick = (e) => { if (e.target === $("relicInfo")) hideRelicInfo(); }; }
function togglePause() { $("saveQuitError")?.remove(); hideRelicInfo(); if (G.state === "play") { renderPauseRelics(); setState("pause"); if ($("bSaveQuit")) $("bSaveQuit").style.display = NET.role ? "none" : "block"; $("bEndOff").style.display = G.R?.endless && !G.R?.sys && NET.role !== "guest" ? "block" : "none"; $("bQuit").textContent = G.R?.sys ? "放棄這一局（系統模式：結晶全部歸零，扣押的也拿不回來）" : NET.role === "guest" ? "離開房間（這局的結晶拿不到）" : NET.role === "host" && G.PL.length > 1 ? "放棄這一局（全隊結束，結晶只留 30%）" : "放棄這一局（結晶只留 30%）"; } else if (G.state === "pause") setState("play"); }
// 12-01 終焉難度要花紅寶石解鎖（DATA.difficulty.xxx.lock）；伺服器模式由伺服器扣紅寶石，離線模式記在 meta.diffs
function diffUnlocked(k) { const v = DATA.difficulty[k]; return !v?.lock || !!meta.diffs?.[k]; }
// 12-03 主人：手機一摸就直接買、電腦買角色前不能先看 → 所有花結晶／紅寶石的購買：第一下＝預覽＋按鈕變「再按一次購買」，4 秒內再按一次才買（手機電腦都一樣）
const BUY = { key: "", t: 0 };
function buyOk(key, el, what, infoId, info) {
  const now = Date.now();
  if (BUY.key === key && now - BUY.t < 4000) { BUY.key = ""; return true; }
  BUY.key = key; BUY.t = now;
  if (infoId && info && $(infoId)) $(infoId).textContent = `👀 ${info}　→ 再按一次「${what}」就購買`;
  if (el) {
    const tgt = el.querySelector("span") ?? el, old = tgt.innerHTML; tgt.textContent = `✓ 再按一次購買（${what}）`; el.classList.add("armed");
    setTimeout(() => { if (BUY.key === key) BUY.key = ""; if (el.isConnected && el.classList.contains("armed")) { tgt.innerHTML = old; el.classList.remove("armed"); } }, 4000);
  }
  return false;
}
function unlockDiff(k, el) {
  const v = DATA.difficulty[k], done = () => { meta.diff = k; saveNow(); renderDiff(); SFX.pick(); };
  if (rubies() >= v.lock && !buyOk("diff:" + k, el, `🔴${v.lock}`, "diffInfo", `${v.name}：${v.desc ?? ""}`)) return;
  if (ACC.on) { if (!ACC.ok) { $("diffInfo").textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } api("buy", { kind: "diff", id: k }).then(() => { api("set", { diff: k }).catch(() => { }); done(); }).catch((e) => { $("diffInfo").textContent = "⚠ " + e.message; }); return; }
  if (rubies() < v.lock) { $("diffInfo").textContent = `紅寶石不足：解鎖「${v.name}」要 ${v.lock} 顆（你有 ${rubies()}）。達成成就就能拿到紅寶石。`; return; }
  meta.rubySpent = (meta.rubySpent || 0) + v.lock; meta.diffs = { ...(meta.diffs || {}), [k]: true }; done();
}
function renderDiff() {
  const box = $("diffRow"); if (!box) return; box.innerHTML = "";
  // 12-03 主人：第一次玩的人自動選究極簡單（自己點過難度就不再動）
  { let picked = false; try { picked = localStorage.getItem("abyss_diff_picked") === "1"; } catch { } if (!picked && !(meta.runs > 0) && meta.diff !== "ultra") { meta.diff = "ultra"; if (ACC.on && ACC.ok) api("set", { diff: "ultra" }).catch(() => { }); } }
  if (DATA.difficulty[meta.diff]?.sys && !sysOn()) meta.diff = "normal";   // 12-09 系統模式還沒正式上線的版本：選不到
  for (const [k, v] of Object.entries(DATA.difficulty)) { if (v.sys && !sysOn()) continue; const b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "110px"; const on = (meta.diff ?? "normal") === k; b.style.borderColor = on ? v.color : "#33385a"; b.style.color = on ? v.color : ""; const lk = !diffUnlocked(k); b.innerHTML = lk ? `<b>🔒 ${v.name}</b><span>🔴 ${v.lock} 解鎖</span>` : `<b>${v.sys ? "◆ " : ""}${v.name}</b><span>結晶 ×${v.crystals}</span>`; if (lk) b.style.opacity = "0.8";
    b.onclick = () => { if (lk) { unlockDiff(k, b); return; } meta.diff = k; try { localStorage.setItem("abyss_diff_picked", "1"); } catch { } saveNow(); renderDiff(); if (ACC.on && ACC.ok) api("set", { diff: k }).catch(() => { }); }; box.appendChild(b); }
  { const on = manaOn(), b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "110px"; b.style.borderColor = on ? "#4a8aff" : "#33385a"; b.style.color = on ? "#9ac8ff" : "";   // 12-01 藍量模式開關
    b.innerHTML = `<b>💧 藍量模式：${on ? "開" : "關"}</b><span>結晶 ×${DATA.mana.crystals}</span>`; b.onclick = () => { setManaOn(!manaOn()); renderDiff(); }; box.appendChild(b); }
  { const S = todayState(), el = $("todayState"); if (el) el.textContent = `🌑 今日深淵：${S.name}（${S.desc}）・每天台灣時間 00:00 換`; }   // 12-03
  const v = difficultyAt(DATA.difficulty[meta.diff] ? meta.diff : "normal", 0);
  const showMul = n => Math.round(n * 100000) / 100000;
  $("diffInfo").textContent = (v.sys ? `◆ 系統模式（只能單人、一定是無盡）：每關的守護者 1～${v.bossMax} 隻、血量 ×${v.bossHp}，小怪跟終焉一樣；${v.lives} 條命；每一輪都要打幽幽之王，打倒它才能撤離；每關有一個系統任務，完成當場發獎。⚠ 倒下或放棄：這局的結晶和帳號裡的結晶全部歸零（進場先扣押，撤離才還）；戰鬥中關掉遊戲再回來扣 1 條命。藍量模式在這裡不算｜` : "") + (v.ultra ? `⭐ 第一次玩推薦！遺物效果會「複利疊加」、上限放寬，越疊越爆；局內結晶 ×${v.crystals}，結算帶回一半（無盡模式不帶回）、不上排行榜、不算成就｜` : "") + `怪物血量 ×${showMul(v.hp)}、傷害 ×${showMul(v.dmg)}、子彈速度 ×${showMul(v.bullet)}、補血掉落 ×${v.heal}、詛咒房每層 ${v.curse} 間` + (v.tp ? `｜☠ 怪物移動速度 ×${showMul(v.spd)}、攻擊速度 ×${showMul(v.rate)}，部分怪物會瞬移，被怪打中會被隨機傳送` : "") + (manaOn() ? `｜💧 藍量模式：每次攻擊扣 MP（開局 ${DATA.mana.start}），沒 MP 會用血透支（每 ${DATA.mana.blood.mpPerHp} MP 扣 1 血），血只剩 1 就用身體撞怪（撞中回 MP、翻滾撞 ×2）；連續 ${DATA.mana.pity} 隻沒掉藍必掉，打太久房裡會長出藍晶，第二、三大關被怪打中有 ${Math.round(DATA.mana.drain.chance * 100)}% 機率扣 ${DATA.mana.drain.amount} MP，結晶 ×${DATA.mana.crystals}` : "");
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
  const sum = Object.entries(cnt).map(([id, n]) => `${DATA.meta.find((u) => u.id === id)?.name ?? id}（升 ${n} 級）`).join("、");
  if (!ACC.on) {
    for (const id of P.ids) { const u = DATA.meta.find((q) => q.id === id), l = lv(id); if (!u || l >= u.max || meta.crystals < u.cost[l]) break; meta.crystals -= u.cost[l]; meta.up[id] = l + 1; }
    saveNow(); ACC.msg = `⚡ 一鍵升級：${sum}　`; renderLobby(); SFX.pick(); return;
  }
  if (!ACC.ok) { ACC.msg = "⚠ 連不到進度伺服器，現在不能購買。　"; renderLobby(); return; }
  UPG.busy = true; renderLobby(); let done = 0;
  try { for (const id of P.ids) { await api("buy", { kind: "up", id }); done++; } ACC.msg = `⚡ 一鍵升級：${sum}　`; }
  catch (e) { ACC.msg = `⚠ 升到第 ${done} 級時停了：${/** @type {any} */ (e).message}　`; }
  UPG.busy = false; if (G.state === "lobby") renderLobby(); else hubRefresh(); SFX.pick();
}
// 12-12 帳號碼預設遮住（實況主開直播會外洩，實況主回報），玩家按「顯示」才看得到，15 秒後自動再遮住
let acctShow = false, acctHideT = 0, acctPaint = () => { };
/** @param {HTMLElement} a */
function acctLine(a) {
  const code = acctFmt(ACC.acct), s = document.createElement("span"), eye = document.createElement("button");
  eye.style.cssText = "font-size:12px;padding:2px 8px;margin-right:4px";
  const paint = () => { s.textContent = `☁ 進度存在伺服器　帳號碼 ${acctShow ? code : code.replace(/[A-Za-z0-9]/g, "•")}（換裝置時輸入，別給別人看）　`; eye.textContent = acctShow ? "🙈 遮住" : "👁 顯示"; };
  acctPaint = paint;   // 大廳重畫後，15 秒到時遮住的是現在畫面上那一行
  eye.onclick = () => { acctShow = !acctShow; clearTimeout(acctHideT); if (acctShow) acctHideT = setTimeout(() => { acctShow = false; acctPaint(); }, 15000); paint(); };
  paint(); a.append(s, eye);
}
function renderLobby() {
  renderDiff(); renderChars();
  { const s = loadRunSave(), b = $("bContinue"); if (b) { b.style.display = s ? "" : "none"; if (s) b.textContent = `▶ 繼續上一局（${s.R.endless ? "∞ 無盡 " : ""}第 ${s.R.depth} 層・${DATA.difficulty[s.R.diff]?.name ?? "普通"}・遺物 ${s.P.relics?.length ?? 0} 個）`; } }
  { const a = $("acctInfo"); if (a) { a.style.display = ACC.on ? "" : "none"; a.innerHTML = ""; if (ACC.on) { if (ACC.ok) acctLine(a); else a.append(ACC.err || "☁ 連線到進度伺服器中…　"); const b = document.createElement("button"); b.textContent = "換裝置／輸入帳號碼"; b.style.cssText = "font-size:12px;padding:2px 8px;margin-left:4px"; b.onclick = accSwitch; a.append(b); } } }
  if ($("bJournal")) $("bJournal").textContent = `📖 冒險者手記（${loreHave().size + lore2Have().size} / ${(LORE?.N ?? 12) + (LORE2?.N ?? 0)}）`;
  if ($("bCodex")) { let n = 0, all = 0; for (const [k] of CX_TABS) { const ids = cxIds(k), h = codexHave(k); all += ids.length; n += ids.filter((id) => h.has(id) || (k === "a" && meta.arts?.[id])).length; } $("bCodex").textContent = `📚 收藏圖鑑（${n} / ${all}）` + (meta.carry && meta.arts?.[meta.carry] ? `　✦ 帶著${DATA.weapons[meta.carry].name}` : ""); }   // 12-02
  if ($("bBoard")) $("bBoard").style.display = ACC.on ? "" : "none";   // 12-02 排行榜要伺服器
  if ($("bAch")) $("bAch").textContent = `🏆 成就（${achDone().length} / ${ACH.length}）　🔴 紅寶石 ${achDone().length}`;
  { const cb = $("crysBadge"); if (cb) { $("cbCry").textContent = `💎 ${Math.floor(meta.crystals)}`; let r = 0; try { r = rubies(); } catch { } $("cbRuby").textContent = r ? `🔴 ${r}` : ""; } }   // 12-04 大廳左上角結晶數
  $("lobbyStats").textContent = (ACC.msg || "") + G.saveWarn + `結晶 ${meta.crystals}　最深 ${meta.best} 層　通關 ${meta.wins}／${meta.runs} 局　∞ 無盡最深 ${meta.bestEndless ?? 0} 層` + (meta.bestSys ? `　◆ 系統最多 ${meta.bestSys} 輪` : "") + (meta.sysHold > 0 ? `　🔒 系統模式扣押中 ${Math.floor(meta.sysHold)} 結晶（那一局撤離才還）` : ""); ACC.msg = "";
  const box = $("metaShop"); box.innerHTML = "";
  { // 12-06 主人：一鍵升級（結晶夠的話一次升到買不起為止，每次挑最便宜的那一級，平均升）
    const P = upgPlan(); if (P.ids.length >= 2 && !UPG.busy) {
      const b = document.createElement("button"); b.className = "meta allUp"; b.style.cssText = "flex-basis:100%;border-color:#ffd25a";
      b.innerHTML = `<b>⚡ 一鍵升級</b><span>一次升 ${P.ids.length} 級（💎${P.spent}，每次挑最便宜的）</span>`;
      b.onclick = () => { const Q = upgPlan(); if (Q.ids.length < 1) return; if (!buyOk("upall", b, `💎${Q.spent}`)) return; upgAll(Q); };
      box.appendChild(b);
    } else if (UPG.busy) { const s = document.createElement("div"); s.className = "hint"; s.style.flexBasis = "100%"; s.textContent = "⚡ 升級中…"; box.appendChild(s); }
  }
  for (const u of DATA.meta) {
    const l = lv(u.id), maxed = l >= u.max, cost = u.cost[l], b = document.createElement("button");
    b.className = "meta" + (maxed ? " maxed" : ""); b.innerHTML = `<b>${u.name}</b><span>${maxed ? "已滿" : `Lv ${l}/${u.max}　💎${cost}`}</span>`;
    b.onclick = () => { if (maxed || meta.crystals < cost) return; if (!buyOk("up:" + u.id, b, `💎${cost}`)) return; if (ACC.on) { if (!ACC.ok) { ACC.msg = "⚠ 連不到進度伺服器，現在不能購買。　"; renderLobby(); return; } accDo("buy", { kind: "up", id: u.id }, true); return; } meta.crystals -= cost; meta.up[u.id] = l + 1; saveNow(); renderLobby(); SFX.pick(); };
    box.appendChild(b);
  }
  { // 12-05 主人：新手不知道有永久升級 → 有買得起的升級時，永久升級區和跳轉鈕會發光，標題加「有升級買得起！」
    const can = DATA.meta.some((u) => { const l = lv(u.id); return l < u.max && meta.crystals >= u.cost[l]; }), sb = $("shopBox"), sum = sb?.querySelector("summary");
    sb?.classList.toggle("canBuy", can); $("bUpg")?.classList.toggle("canBuy", can); if (sum) { let tag = sum.querySelector(".canTag"); if (can && !tag) { tag = document.createElement("span"); tag.className = "canTag"; tag.textContent = "　有升級買得起！"; sum.appendChild(tag); } else if (!can && tag) tag.remove(); } }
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
  const last = B.CHAPTERS.length - 1, title = two ? LORE2.title : "螢火與骰子";
  $("jInfo").textContent = have.size ? `〈${title}〉已找到 ${have.size} / ${B.N}　點一張重新閱讀` : two ? "這本手記的紙條只會出現在冰晶礦坑和熔岩神殿。那兩關的入口房間，也許有人知道些什麼。" : "冒險途中，偶爾會撿到一些不屬於你的紙條。撿到的會留在這裡，死掉也不會弄丟。";
  box.innerHTML = "";
  if (LORE2) {
    const tabs = document.createElement("div"); tabs.className = "jtabs"; tabs.style.cssText = "display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap";
    [["螢火與骰子", 0, loreHave().size, LORE.N], [LORE2.title, 1, lore2Have().size, LORE2.N]].forEach(([nm, k, n, N]) => {
      const b = document.createElement("button"); b.textContent = `〈${nm}〉 ${n} / ${N}`; b.style.cssText = "font:13px Cubic11,sans-serif;padding:4px 12px;background:#161a20;cursor:pointer;border:2px solid " + (k === jBook ? "#ffd25a;color:#ffd25a" : "#4a5060;color:#c8c0a8");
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
      b.innerHTML = got ? `${ART.ok.claude ? `<img class="jic" src="${ART_SETS.claude.base}story/frag_${f.id}.png?v=202612181937" alt="">` : ""}<b></b>` : `<b>？？？</b><span></span>`;
      if (got) /** @type {any} */ (b.querySelector("b")).textContent = f.t;
      else /** @type {any} */ (b.querySelector("span")).textContent = ch === last ? `集齊 ${B.N} 張後解鎖` : f.gate > have.size ? "還不是時候" : (B.HINT[f.where] ?? "");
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
  const done = achDone(s); $("achInfo").textContent = `已達成 ${done.length} / ${ACH.length}　🔴 紅寶石 ${done.length} 顆（每個成就 1 顆，用途之後公布）`;
  box.innerHTML = ""; let g = "";
  const fmt = (v) => LANG === "en" ? (v >= 1e9 ? (v / 1e9).toFixed(1) + "B" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e4 ? (v / 1e3).toFixed(1) + "K" : Math.floor(v).toLocaleString("en")).replace(".0", "") : (v >= 1e8 ?(v / 1e8).toFixed(1) + (LANG === "ko" ? "억" : " 億") : v >= 1e4 ? (v / 1e4).toFixed(1) + (LANG === "ko" ? "만" : " 萬") : v >= 1000 ? Math.floor(v).toLocaleString() : String(Math.floor(v))).replace(".0 ", " ");
  for (const a of ACH) {
    if (a.g !== g) { g = a.g; const h = document.createElement("div"); h.className = "jch"; h.textContent = g; box.appendChild(h); }
    const v = Math.min(s[a.stat] || 0, a.n), ok = v >= a.n, d = document.createElement("div");
    const val = a.stat === "time" ? `${Math.floor(v / 60)} / ${a.n / 60} 分鐘` : `${fmt(v)} / ${fmt(a.n)}`;
    d.className = "ach" + (ok ? " got" : "");
    d.innerHTML = `<div class="ic">${a.icon}</div><div><b>${esc(a.name)}${ok ? "　🔴" : ""}</b><span>${esc(a.desc)}</span><i style="--p:${Math.round(v / a.n * 100)}%"></i><small>${ok ? "已達成" : val}</small></div>`;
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
  if (!BOARD.data) { box.textContent = "讀取中…"; try { BOARD.data = await api("board"); } catch { box.textContent = "排行榜讀取失敗，等一下再試"; return; } }
  const d = BOARD.data, rows = d[BOARD.kind] || [], my = d[BOARD.kind + "Rank"];
  if (BOARD.kind === "daily") {   // 12-03 每日挑戰：最快通關（伺服器量的時間）；沒通關的照層數排在後面
    $("boardInfo").textContent = `今天 ${d.day}（台灣時間）全服同一張地圖，普通難度、不套永久升級，比誰最快通關；${d.dailyN ?? 0} 人挑戰過　` + (my ? `你目前第 ${my} 名` : "你今天還沒挑戰");
    box.innerHTML = ""; if (!rows.length) box.textContent = "今天還沒有人挑戰：大廳按「📅 每日挑戰」搶第一！";
    const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    rows.forEach((r, i) => { const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : ""); el.innerHTML = `<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${r.win ? "🏆 通關" : `到第 ${r.depth} 層`}</small><i>${mmss(r.took)}</i>`; el.querySelector("span").textContent = String(r.name); box.appendChild(el); });
    return;
  }
  if (BOARD.kind === "rift") {   // 12-16 失序世界榜：打倒「不存在之物」時的層數（同層比難度、再比這局花的時間）
    $("boardInfo").textContent = `🌀 失序世界榜：打倒「不存在之物」時在第幾層；同層比難度，再比整局花的時間。本週從 ${d.week} 開始，每週一 00:00（台灣時間）重置　` + (my ? `你目前第 ${my} 名` : "你這週還沒上榜");
    box.innerHTML = ""; if (!rows.length) box.textContent = "這週還沒有人上榜：打倒幽幽之王後進入失序世界，擊敗「不存在之物」就能上榜！";
    const hms = (s) => s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    rows.forEach((r, i) => { const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : ""); el.innerHTML = `<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${esc(DATA.difficulty[r.diff]?.name ?? "")}　${hms(r.took | 0)}</small><i>第 ${r.depth} 層</i>`; el.querySelector("span").textContent = String(r.name); box.appendChild(el); });
    const inpR = /** @type {HTMLInputElement} */ ($("boardName")); if (inpR && d.myName !== undefined && document.activeElement !== inpR) inpR.value = d.myName;
    return;
  }
  $("boardInfo").textContent = (BOARD.kind === "sysl" ? "◆ 系統模式輪數榜：成功撤離時打倒過幾次幽幽之王　" : BOARD.kind === "sys" ? "◆ 系統模式結晶榜：成功撤離帶回的結晶　" : "") + `本週從 ${d.week} 開始，每週一 00:00（台灣時間）重置　${BOARD.kind === "sys" || BOARD.kind === "sysl" ? "系統模式沒有每局結晶上限" : BOARD.kind === "endless" && sysOn() ? "每局最多算 10 億結晶（系統模式不限）" : "每局最多算 10 億結晶"}　` + (my ? `你目前第 ${my} 名` : "你這週還沒上榜");
  box.innerHTML = "";
  if (!rows.length) box.textContent = BOARD.kind === "sys" || BOARD.kind === "sysl" ? "這週還沒有人上榜：在系統模式打倒幽幽之王後撤離就能上榜！" : "這週還沒有人上榜：帶著結晶活著撤離就能上榜！";
  if (BOARD.kind === "sys" || BOARD.kind === "sysl") {
    rows.forEach((r, i) => { const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : ""); el.innerHTML = `<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${BOARD.kind === "sysl" ? `${r.got} 💎` : `${r.loops} 輪`}</small><i>${BOARD.kind === "sysl" ? `${r.loops} 輪` : `${r.got} 💎`}</i>`; el.querySelector("span").textContent = String(r.name); box.appendChild(el); });
    const inp0 = /** @type {HTMLInputElement} */ ($("boardName")); if (inp0 && d.myName !== undefined && document.activeElement !== inp0) inp0.value = d.myName;
    return;
  }
  rows.forEach((r, i) => {
    const el = document.createElement("div"); el.className = "brow" + (r.me ? " me" : "");
    el.innerHTML = `<b>${["🥇", "🥈", "🥉"][i] ?? i + 1}</b><span></span><small>${esc(DATA.difficulty[r.diff]?.name ?? "")}　${BOARD.kind === "endless" ? `第 ${r.depth} 層` : `${Math.min(3, r.depth)} 層`}</small><i>${r.got} 💎</i>`;
    el.querySelector("span").textContent = String(r.name).replace(/^無名冒險者#/, "無名冒險者#");   // 暱稱是玩家打的，一律當純文字
    box.appendChild(el);
  });
  const inp = /** @type {HTMLInputElement} */ ($("boardName")); if (inp && d.myName !== undefined && document.activeElement !== inp) inp.value = d.myName;
}
// 12-02 收藏圖鑑（展示櫃）：拿過的武器／神器／遺物、遇過的怪物和首領，有圖、名字和說明；神器可以在這裡用結晶買下、選擇開場要不要帶
const CX = { tab: "a", sel: null, shop: false };   // 12-04 主人：shop＝從大廳「✦ 神器商店」進來（只顯示神器、卡片上標價錢）
const CX_TABS = [["a", "神器"], ["w", "武器"], ["r", "遺物"], ["e", "怪物"], ["b", "首領"]];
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
  if (k === "w") { const w = DATA.weapons[id], tag = w.laser ? "瞬發激光，穿透整條直線" : w.shuriken ? "穿牆飛行，持續電擊附近的敵人" : w.orbit ? "光球環繞身邊，可以擋子彈" : w.melee ? "近戰揮砍，可以斬斷子彈" : w.chain ? `電流連鎖 ${w.chain} 個敵人` : w.spinup ? "越射越快" : w.ignite ? "點燃敵人" : w.chill ? "命中讓敵人變慢" : w.bounceW ? `子彈反彈 ${w.bounceW} 次` : w.pierce ? `子彈穿透 ${w.pierce} 個敵人` : w.blast ? "命中會爆炸" : w.six ? "每第 6 發是爆炸的大子彈" : "";
    return [`傷害 ${w.dmg}${w.count > 1 ? `×${w.count}` : ""}・射速 ${w.rate}` + (tag ? "・" + tag : "")]; }
  if (k === "r") return [DATA.relics[id].desc, ...synText(id, null)];   // 12-17 加上組合技
  if (k === "e") { const d = DATA.enemies[id], t = [d.splitInto ? "死掉會分裂" : "", d.support ? "會支援身邊的怪物，先打它" : "", d.ghost ? "可以穿牆" : "", d.fireproof ? "不怕岩漿" : ""].filter(Boolean).join("・");
    return [`血量 ${d.hp}・移動速度 ${d.speed}` + (t ? "・" + t : "")]; }
  const b = DATA.bosses[id]; return [id === "4" ? "藏在幽幽之境的王，會偷走你的武器" : `第 ${id} 層的守護者`, `血量 ${b.hp}`];
}
function cxName(k, id) { return k === "w" || k === "a" ? DATA.weapons[id].name : k === "r" ? DATA.relics[id].name : k === "e" ? DATA.enemies[id].name : DATA.bosses[id].name; }
function cxOwnedArt(id) { return !!meta.arts?.[id]; }
function renderCodex() {
  const tabs = $("cxTabs"), box = $("cxList"), rd = $("cxRead"); if (!box) return;
  let total = 0, got = 0; tabs.innerHTML = ""; if (CX.shop) CX.tab = "a"; tabs.style.display = CX.shop ? "none" : "";
  { const h = $("codex")?.querySelector("h2"); if (h) h.textContent = CX.shop ? "✦ 神器商店" : "📚 收藏圖鑑"; }
  for (const [k, label] of CX_TABS) {
    const ids = cxIds(k), have = codexHave(k), n = ids.filter((id) => have.has(id) || (k === "a" && cxOwnedArt(id))).length; total += ids.length; got += n;
    const b = document.createElement("button"); b.className = "meta btab" + (CX.tab === k ? " on" : ""); b.textContent = `${label} ${n}/${ids.length}`;
    b.onclick = () => { CX.tab = k; CX.sel = null; renderCodex(); }; tabs.appendChild(b);
  }
  $("cxInfo").textContent = CX.shop ? `💎 你的結晶：${meta.crystals}　買下的神器之後每局開場都可以選一把帶著` : `已收藏 ${got} / ${total}　拿過的武器、遺物和遇過的怪物都會留在這裡`;
  const k = CX.tab, have = codexHave(k); box.innerHTML = "";
  for (const id of cxIds(k)) {
    const ok = have.has(id) || (k === "a" && cxOwnedArt(id)), show = ok || k === "a", c = document.createElement("button");
    c.className = "cxcard" + (ok || CX.shop ? "" : " no") + (k === "a" ? " art" : "") + (CX.sel === id ? " on" : "");
    c.appendChild(cxIcon(k, id, 40)); const nm = document.createElement("b"); nm.textContent = show ? cxName(k, id) : "？？？"; c.appendChild(nm);
    if (CX.shop) { const pr = document.createElement("small"); pr.className = "cxprice"; pr.textContent = cxOwnedArt(id) ? (meta.carry === id ? "✦ 開場帶著" : "✔ 已擁有") : "💎 " + DATA.artifacts[id].price; c.appendChild(pr); }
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
      btn.textContent = `💎 ${price} 買下（之後每局開場都能帶）`;
      btn.onclick = () => { if (meta.crystals < price) { $("cxInfo").textContent = `結晶不足：還差 ${price - meta.crystals} 顆`; return; } if (!buyOk("art:" + id, btn, `💎${price}`)) return;
        if (ACC.on) { if (!ACC.ok) { $("cxInfo").textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } api("buy", { kind: "art", id }).then(() => { SFX.pick(); renderCodex(); }).catch((e) => { $("cxInfo").textContent = "⚠ " + e.message; }); return; }
        meta.crystals -= price; meta.arts = { ...(meta.arts || {}), [id]: true }; meta.carry = id; saveNow(); SFX.pick(); renderCodex(); };
    } else {
      const on = meta.carry === id; btn.textContent = on ? "✔ 開場會帶著它（點一下改成不帶）" : "開場不帶（點一下改成帶著它）";
      btn.onclick = () => { const v = on ? "" : id; if (ACC.on) { api("set", { carry: v }).then(renderCodex).catch((e) => { $("cxInfo").textContent = "⚠ " + e.message; }); return; } meta.carry = v; saveNow(); renderCodex(); };
    }
    row.appendChild(btn); txt.appendChild(row);
    if (!cxOwnedArt(id)) { const s = document.createElement("small"); s.textContent = "也可能在冒險途中清完房間時極低機率撿到（只能用在那一局）。"; s.style.color = "#9aa0bc"; txt.appendChild(s); }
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
  try { const j = await api("name", { name: inp.value.trim() }); msg.textContent = j.name ? `✔ 名稱改成「${j.name}」` : "✔ 已改回匿名"; BOARD.data = null; renderBoard(); }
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
    el.innerHTML = fight ? `<b>🏆 ${esc(a.name)}${more ? `　＋${more} 個成就` : ""}　+${1 + more} 🔴</b>` : `<b>🏆 成就達成：${esc(a.name)}</b><span>${esc(a.desc)}　+1 🔴 紅寶石</span>`;
    el.style.display = "block"; toastUntil = now + (fight ? 2000 : 3800); SFX.pick(); return; }
  // 先讓出劇情、成就與教學的空間。保留每個新名稱，一次至多兩個。
  if (G.state === "play" && G.codexNotice?.names.length) {
    const names = G.codexNotice.names.splice(0, 2).join(" · ");
    const label = document.createElement("b");
    label.textContent = `📚 圖鑑新增：${names}`;
    el.replaceChildren(label); el.dataset.codex = "1"; el.classList.add("mini");
    el.style.display = "block"; toastUntil = now + 2100; return;
  }
  el.style.display = "none";
}// 12-09 系統模式：存檔那一局如果是系統模式，蓋掉＝放棄（扣押的結晶拿不回來），要講清楚
const confirmNew = () => { const s = loadRunSave(); if (!s) return true; if (!confirm(s.R.sys ? `「繼續上一局」是系統模式的局。開新的一局＝放棄它：那一局的結晶${s.R.hold ? `和扣押的 ${Math.floor(s.R.hold)} 結晶` : ""}全部歸零，確定嗎？` : "開新的一局會蓋掉「繼續上一局」的存檔，確定嗎？")) return false; sysAbandon(s); return true; };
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
      if (isTouch && innerHeight > innerWidth) setTimeout(() => { if (G.state === "play") banner("📱 把手機橫過來玩，畫面會大很多"); }, 1500);
    })();
    return;
  }
  const ov = document.createElement("div"); ov.id = "quickStart";
  ov.innerHTML = `<b>深淵房間</b><small>清房間、撿遺物、打王，然後決定：帶著結晶撤離，還是賭一把往下？</small><button id="qsGo">▶ 開始冒險</button>${isTouch && innerHeight > innerWidth ? `<em>📱 把手機橫過來玩，畫面會大很多</em>` : ""}<a id="qsLobby" href="#">先看主選單</a>`;
  document.body.appendChild(ov);
  const done = (/** @type {string} */ w) => { prefSet("abyss_quick", "1"); ov.classList.add("out"); setTimeout(() => ov.remove(), 260); anaClick(w); };
  $("qsLobby").onclick = (e) => { e.preventDefault(); done("quick_lobby"); };
  $("qsGo").onclick = async () => {
    const b = /** @type {HTMLButtonElement} */ ($("qsGo")); if (b.disabled) return; b.disabled = true;
    if (ACC.on && !ACC.ok && !ACC.err) { b.textContent = "準備中…"; for (let i = 0; i < 40 && !ACC.ok && !ACC.err; i++) await new Promise((r) => setTimeout(r, 100)); }   // 等帳號建好（不然第一局的結晶存不進伺服器），最多 4 秒
    done("quick_start"); if (G.state === "lobby") startRun(false);
  };
}
if ($("bDaily")) $("bDaily").onclick = () => { if (NET.role) { $("diffInfo").textContent = "⚠ 每日挑戰只能一個人玩（離開連線房間再按）。"; return; } if (confirmNew()) startRun(false, true); };   // 12-03 每日挑戰
if ($("bContinue")) $("bContinue").onclick = () => { if (!resumeRun()) { renderLobby(); } };
if ($("bSaveQuit")) $("bSaveQuit").onclick = () => { const sysWas = !!G.R?.sys, ok = saveRun();
  // 有安全存檔點時，寫入失敗就留在暫停畫面。戰鬥中只有同一局的舊存檔可退回。
  if (!ok) {
    const previous = loadRunSave();
    if (runSafe() || !previous || previous.R.seed !== G.R?.seed || previous.R.sid !== G.R?.sid) {
      let note = $("saveQuitError");
      if (!note) { note = document.createElement("small"); note.id = "saveQuitError"; note.setAttribute("role", "alert"); $("bSaveQuit").after(note); }
      note.textContent = runSafe() ? "存檔失敗，這一局仍在。請允許瀏覽器儲存資料或騰出空間再試。" : "目前沒有可恢復的存檔。請先清完房間再存檔。";
      note.scrollIntoView({ block: "nearest" });
      return;
    }
  }
  G.R = null; G.PL = []; G.ME = null; G.P = null; renderLobby(); setState("lobby"); $("lobbyStats").textContent = (ok ? "💾 已存檔，" : sysWas ? "💾 戰鬥中離開：系統模式回來會扣 1 條命，" : "💾 戰鬥中，保留上一個清完房間的存檔，") + "按「繼續上一局」就能回來。　" + $("lobbyStats").textContent; };
$("bEndless").onclick = () => { if (confirmNew()) sysGate(() => startRun(true)); };
// 12-01 主人：結算畫面「再來一局」＝同一個模式（一般／無盡）直接再開；多人連線時跟「返回主選單」一樣回到房間
// 12-02 貪心賭注：結算後一鍵產生戰績卡（手機用系統分享，電腦直接下載）
function shareCard() {
  // 12-03 主人：改直式 1080×1350（手機 Threads／IG 版面不會被裁），一鍵：手機叫出系統分享（可存相簿），電腦直接下載
  const R = G.R; if (!R) return;
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#12161f"); g.addColorStop(1, "#1d2a22"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "#2a3a2e"; x.fillRect(0, 0, W, 14); x.fillRect(0, H - 14, W, 14); x.fillRect(0, 0, 14, H); x.fillRect(W - 14, 0, 14, H);
  x.textAlign = "center"; x.fillStyle = "#f0ead0"; x.font = "72px Cubic11, sans-serif"; x.fillText("深淵房間", W / 2, 150);
  x.fillStyle = "#9aa6b8"; x.font = "36px Cubic11, sans-serif"; x.fillText("Abyss Rooms", W / 2, 205);
  G.folio?.card(x);
  const ok = R.win || R.extracted;
  x.fillStyle = ok ? "#ffd25a" : "#ff8a8a"; x.font = "64px Cubic11, sans-serif"; x.fillText(R.win ? "🏆 通關！" : R.extracted ? "⇧ 撤離成功" : "☠ 倒下了", W / 2, 360);
  x.fillStyle = "#7ae8ff"; x.font = "120px Cubic11, sans-serif"; x.fillText(`💎 ${R.got ?? 0}`, W / 2, 520);
  x.fillStyle = "#cfe3b0"; x.font = "34px Cubic11, sans-serif"; x.fillText(ok ? "帶回的結晶" : R.sys ? "系統模式倒下：全部歸零" : "帶回的結晶（倒下只留 30%）", W / 2, 575);
  x.fillStyle = "#e8eaf4"; x.font = "40px Cubic11, sans-serif";
  x.fillText(`${DF().name}${R.endless ? "・無盡模式" : ""}${R.mana ? "・藍量模式" : ""}`, W / 2, 680);
  x.fillText(`到達第 ${R.depth ?? 1} 層　擊殺 ${R.kills ?? 0}　時間 ${Math.floor((R.t || 0) / 60)}:${String(Math.floor((R.t || 0) % 60)).padStart(2, "0")}`, W / 2, 740);
  { const cnt = new Map(); for (const k of (G.ME ?? G.P)?.relics ?? []) if (DATA.relics[k]) cnt.set(k, (cnt.get(k) ?? 0) + 1);
    const names = [...cnt].slice(0, 8).map(([k, n]) => DATA.relics[k].name + (n > 1 ? "×" + n : ""));
    if (names.length) { x.fillStyle = "#b8c0d8"; x.font = "30px Cubic11, sans-serif"; x.fillText("遺物", W / 2, 830); for (let i = 0; i < names.length; i += 3) x.fillText(names.slice(i, i + 3).join("　"), W / 2, 880 + (i / 3) * 46); } }
  x.fillStyle = "#e8eaf4"; x.font = "46px Cubic11, sans-serif"; x.fillText("打完 Boss，帶走還是賭下去？", W / 2, 1110);
  x.fillStyle = "#9aa6b8"; x.font = "30px Cubic11, sans-serif"; x.fillText("手機打開網頁就能玩・最多 4 人連線", W / 2, 1170);
  x.fillStyle = "#7ae8ff"; x.font = "44px Cubic11, sans-serif"; x.fillText("abyss.wujiegames.com", W / 2, 1255);  c.toBlob(async (blob) => {
    if (!blob) return; const file = new File([blob], "abyss-rooms.png", { type: "image/png" });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: "深淵房間 Abyss Rooms：https://abyss.wujiegames.com" }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "abyss-rooms.png"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }, "image/png");
}
if ($("bShare")) $("bShare").onclick = () => { shareCard(); };
if ($("bRetry")) $("bRetry").onclick = () => { const endless = !!G.R?.endless; if (NET.role && NET.alive) { $("bAgain").click(); return; } if (diffAsk()) { renderLobby(); mpReset(); setState("lobby"); setTimeout(() => hubOpen("diff2"), 250); return; }   /* 12-06 第二局先讓玩家自己選難度 */ renderLobby(); mpReset(); sysGate(() => startRun(endless)); };
for (const [id, w] of [["oFb", "feedback"], ["oSup", "support"]]) $(id)?.addEventListener("click", () => anaClick(w));
$("bAgain").onclick = () => { renderLobby(); if (NET.role && NET.alive) { setState("mp"); mpRender(); mpMsg(NET.role === "host" ? "同一個房間，按開始再來一局（房間代碼不變）。" : "等房主開下一局…"); } else { mpReset(); setState("lobby"); } };
function onClick(id, f) { if ($(id)) $(id).onclick = f; }
onClick("bMpInvite", () => { shareInvite(); });   // 12-04 邀請連結
onClick("bMp", () => { setState("mp"); mpRender(); mpMsg("建立房間把代碼給朋友，或輸入朋友的代碼加入。電腦和手機都可以一起玩。"); });
onClick("bMpHost", () => mpHost());
onClick("bMpJoin", () => mpJoin());
if ($("mpCode")) { $("mpCode").addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") mpJoin(); }); $("mpCode").addEventListener("input", () => { const input = /** @type {HTMLInputElement} */ ($("mpCode")); input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); }); }
onClick("bMpStart", () => mpStartRun(false));
onClick("bMpEndless", () => mpStartRun(true));
onClick("bMpLeave", () => { if (NET.role) { mpReset(); mpRender(); mpMsg("已離開房間。"); } else { renderLobby(); setState("lobby"); } });
onClick("bWaitLeave", () => { if (NET.role === "guest") { mpReset(); G.R = null; renderLobby(); setState("lobby"); } });
$("bResume").onclick = () => setState("play");
if ($("bBtnTut")) $("bBtnTut").onclick = () => { setState("play"); setTimeout(showBtnTut, 60); };
if ($("bKeyTut")) $("bKeyTut").onclick = () => { setState("play"); setTimeout(showKeyTut, 60); };   // 12-11 電腦版   // 12-04 暫停畫面：再看一次按鍵說明
$("bQuit").onclick = () => { { const q = $("bQuit"); if (NET.role !== "guest" && !(q.dataset.arm && Date.now() - +q.dataset.arm < 4000)) { const old = q.innerHTML; if (!q.dataset.old) q.dataset.old = old; q.dataset.arm = String(Date.now()); q.textContent = "⚠ 再按一次才會放棄（結晶只留 30%）"; q.classList.add("armed"); setTimeout(() => { if (q.classList.contains("armed")) { q.innerHTML = q.dataset.old; q.classList.remove("armed"); q.dataset.arm = ""; } }, 4000); return; } if (q.classList.contains("armed")) { q.innerHTML = q.dataset.old; q.dataset.arm = ""; q.classList.remove("armed"); } }   /* 12-13 修：以前一按就丟 70% 結晶，比照購買按兩下才生效 */ if (NET.role === "guest") { mpReset(); G.R = null; G.PL = []; G.ME = null; renderLobby(); setState("lobby"); return; } endRun(false, false); };
$("bEndOff").onclick = () => { if (G.R?.endless && !G.R.sys) endRun(false, true); };   // 11-29 owner: leave endless mode any time, crystals kept
// 11-30 操作設定：點一下就換下一個選項，存在這台裝置
const CTL_OPTS = [

  { lab: "左手模式", key: "left", opts: [[false, "關"], [true, "開"]] },
  { lab: "受傷震動", key: "vib", opts: [[true, "開"], [false, "關"]] },
    { lab: "打擊感", key: "feel", opts: [[true, "開"], [false, "關"]] },   /* 12-03 主人：要能整個關掉（關＝回到原本的手感）*/
    { lab: "泛光", key: "bloom", opts: [["auto", "自動"], [false, "關"], [true, "開"]] },
  { lab: "粒子特效", key: "particles", opts: [["auto", "自動"], ["low", "低"], ["mid", "中"], ["high", "高"]] },
  { lab: "動態光影", key: "gfx", opts: [[true, "開"], [false, "關"]] },   /* 12-05 畫面升級 A：動態光影、影子、灰塵 */
    { lab: "畫面震動", key: "shake", opts: [["mid", "中"], ["strong", "強"], ["off", "關"]] },
  { lab: "危險提示加強", key: "alerts", opts: [[true,"開"],[false,"關"]] },
  { lab: "自身特效亮度", key: "selfFX", opts: [[100,"100%"],[65,"65%"],[40,"40%"]] },
  { lab: "隊友特效亮度", key: "teamFX", opts: [[100,"100%"],[65,"65%"],[40,"40%"]] },
  { lab: "高對比敵彈", key: "contrast", opts: [[false, "關"], [true, "開"]] },
  { lab: "減少閃光", key: "dimFlash", opts: [[false, "關"], [true, "開"]] },
  { lab: "畫質", key: "quality", opts: [["auto", "自動"], ["low", "效能"], ["balanced", "均衡"], ["high", "極致"]] },
  { lab: "介面大小", key: "hud", opts: [["m", "中"], ["s", "小"], ["l", "大"]] },   /* 12-11 新手問卷：左上角資訊和小地圖擋畫面，希望能縮放 */
  { lab: "狀態列", key: "hudHide", opts: [[false, "顯示"], [true, "隱藏（受傷時短暫出現）"]] },   /* 12-13 玩家意見 F107 */
  { lab: "每秒傷害（DPS）", key: "dps", opts: [[true, "顯示"], [false, "隱藏"]] },   /* 12-16 主人：畫面角落顯示最近 5 秒的每秒傷害 */
  { lab: "對話文字", key: "dlg", opts: [["m", "中"], ["l", "大"], ["s", "小"]] },   /* 12-05 主人：NPC 對話框字的大小 */
  { lab: "鏡頭", key: "cam", opts: [["auto", "自動"], ["follow", "跟隨角色"], ["room", "整間房"]] },   /* 12-05 自動＝手機跟隨、電腦整間房 */
];
/** 12-03／12-06 按鈕大小＋按鈕不透明度兩條滑桿（操作設定和自訂按鍵畫面共用） */
function ctlSliders(row) {
  { const w = document.createElement("label"); w.className = "ctlSize ctlBsz"; const s = document.createElement("input"); s.type = "range"; s.min = "100"; s.max = "200"; s.step = "5"; s.value = String(Math.round(Math.max(1, Math.min(2, Number(CTRL.size) || 1)) * 100)); const t = document.createElement("span");   /* 12-03 主人：按鈕大小 100%～200% 滑桿（暫停和主頁都能調） */
    const show = () => { t.textContent = `按鈕大小：${s.value}%`; s.style.setProperty("--p", ((+s.value - 100)) + "%"); }; s.oninput = () => { CTRL.size = +s.value / 100; saveCtrl(); show(); if (!$("layEdit")) dispatchEvent(new Event("resize")); for (const o of document.querySelectorAll(".ctlBsz input")) if (o !== s) /** @type {HTMLInputElement} */ (o).value = s.value; }; show(); w.appendChild(t); w.appendChild(s); row.appendChild(w); }
  if (isTouch) { const w = document.createElement("label"); w.className = "ctlSize ctlAlpha"; const s = document.createElement("input"); s.type = "range"; s.min = "30"; s.max = "100"; s.step = "5"; s.value = String(Math.round(Math.max(0.3, Math.min(1, Number(CTRL.btnA) || 1)) * 100)); const t = document.createElement("span");   /* 12-06 玩家建議：手機按鈕半透明（按下去時會變清楚） */
    const show = () => { t.textContent = `按鈕不透明度：${s.value}%（越低越透明）`; s.style.setProperty("--p", Math.round((+s.value - 30) / 70 * 100) + "%"); }; s.oninput = () => { CTRL.btnA = +s.value / 100; saveCtrl(); show(); for (const o of document.querySelectorAll(".ctlAlpha input")) if (o !== s) /** @type {HTMLInputElement} */ (o).value = s.value; }; show(); w.appendChild(t); w.appendChild(s); row.appendChild(w); }
  { const w = document.createElement("label"); w.className = "ctlSize ctlHudA"; const s = document.createElement("input"); s.type = "range"; s.min = "20"; s.max = "100"; s.step = "5"; s.value = String(Math.round(Math.max(0.2, Math.min(1, Number(CTRL.hudA) || 1)) * 100)); const t = document.createElement("span");   /* 12-13 玩家意見 F107：左上狀態列透明度 */
    const show = () => { t.textContent = `狀態列不透明度：${s.value}%（越低越透明）`; s.style.setProperty("--p", Math.round((+s.value - 20) / 80 * 100) + "%"); }; s.oninput = () => { CTRL.hudA = +s.value / 100; saveCtrl(); show(); for (const o of document.querySelectorAll(".ctlHudA input")) if (o !== s) /** @type {HTMLInputElement} */ (o).value = s.value; }; show(); w.appendChild(t); w.appendChild(s); row.appendChild(w); }
}
function renderCtl() {
  for (const row of document.querySelectorAll(".ctlRow")) {
    row.textContent = "";
    const wrap = document.createElement("label"), slider = document.createElement("input"), label = document.createElement("span");
    wrap.className = "ctlSize moonBloom"; slider.type = "range"; slider.min = "0"; slider.max = "100"; slider.step = "1";
    slider.value = String(CTRL.bloomPower); slider.dataset.control = "bloomPower";
    const refresh = () => {
      label.textContent = `泛光強度：${slider.value}%`;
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
      b.className = "meta"; b.dataset.control = key; b.textContent = `${lab}：${opts[i][1]}`;
      if (key === "bloom") b.dataset.mode = String(CTRL.bloom);
      b.onclick = () => { CTRL[key] = opts[(i + 1) % opts.length][0]; if (key === "left") delete CTRL.lay; saveCtrl(); if (key === "vib" && CTRL.vib) try { navigator.vibrate?.(35); } catch { } if (key === "quality" || key === "left" || key === "hud") dispatchEvent(new Event("resize")); renderCtl(); };
      row.appendChild(b);
    }
    if (isTouch) { const b = document.createElement("button"); b.className = "meta"; b.textContent = "🎮 自訂按鍵位置"; b.onclick = () => openLayEdit(); row.appendChild(b); }   /* 12-06 主人：拖曳調整按鍵位置 */
  }
}
// 12-06 主人：手機玩家自由調整按鍵位置（拖曳）＋大小＋透明度。橫拿、直拿各存一套（CTRL.lay.l／.p），按鈕中心點存螢幕比例
function openLayEdit() {
  if ($("layEdit") || !isTouch) return;
  const hud = $("hud-touch"), prevDisp = hud.style.display, k = layKey();
  const ov = document.createElement("div"); ov.id = "layEdit";
  ov.innerHTML = `<div class="leBox"><b>🎮 自訂按鍵</b><span class="leTip">用手指把按鈕拖到順手的位置。橫拿、直拿各存一套；搖桿會在射擊鈕的另一邊。</span><div class="leRow"></div><div class="leBtns"><button class="meta" data-a="reset">恢復預設</button><button class="meta" data-a="left">左手預設</button><button class="meta" data-a="done">完成</button></div></div>`;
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
  const vBox = mk("label", "meta musVolBox"); mk("span", "", "🎚 音樂音量", vBox);
  const s = /** @type {HTMLInputElement} */ (mk("input", "musVol", null, vBox)); s.type = "range"; s.min = "0"; s.max = "100"; s.step = "5"; const tx = mk("span", "musVolTxt", "", vBox);
  // 12-10 晚（朋友說找不到自訂音樂；主人「照你說的改」）：「選音樂檔」拿到外面、不管音樂來源是什麼都看得到；選好檔自動切到「我的音樂」（音樂關著就順便打開）
  const bSrc = mk("button", "meta bMusSrc"), pick = mk("label", "meta musPick", "選音樂檔"), fi = /** @type {HTMLInputElement} */ (mk("input", "musFile", null, pick)); fi.type = "file"; fi.multiple = true; fi.accept = "audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac";
  const box = mk("div", "musMine"), now = mk("small", "musNow", "", box), row = mk("div", "row", null, box);
  const bNext = mk("button", "meta", "下一首", row), bClear = mk("button", "meta", "清空", row), tip = mk("small", "musTip");
  let warn = false;   // 選到的都不是音樂檔：就算來源不是「我的音樂」也把那一行提示亮出來
  const NAMES = { game: "遊戲配樂", mine: "我的音樂", ext: "外部 App" }, ORDER = ["game", "mine", "ext"];
  const draw = () => {
    bSfx.textContent = G.muted ? "🔇 音效關" : "🔊 音效開"; bMus.textContent = MUS.on ? "🎵 音樂開" : "🎵 音樂關";
    const v = String(Math.round(MUS.vol * 100)); if (s.value !== v) s.value = v; tx.textContent = v + "%"; s.style.setProperty("--p", v + "%");
    bSrc.textContent = "🎵 音樂來源：" + NAMES[MUS.src];
    box.hidden = MUS.src !== "mine" && !warn; row.hidden = MUS.src !== "mine"; tip.hidden = MUS.src === "game";
    tip.textContent = MUS.src === "ext" ? "遊戲不播配樂、只留音效。請自己開音樂 App 或另一個分頁播放。" : MUS.src === "mine" ? "音樂只在你這台裝置播放，不會上傳。直播或錄影時請自己留意音樂版權。" : "";
    const n = MY.list.length, t = MY.list[MY.i];
    now.textContent = warn ? "選到的不是音樂檔" : !n ? "還沒選音樂檔（mp3、m4a、ogg、wav…可以一次選很多首）" : MY.dead ? "這些檔案這個瀏覽器播不了，換成 mp3 試試" : `${MY.i + 1}/${n}　${t ? t.name : ""}` + (MY.saved ? "" : "（檔案太大沒辦法記住，下次要重選）");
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
function artLabel() { const ms = artModes(), cur = ART.ok[ART.mode] ? ART_SETS[ART.mode].label : "原版"; const t = ms.length > 1 ? `🎨 畫風：${cur}（點一下切換）` : "🎨 畫風：原版"; for (const id of ["bArt", "bArt2"]) if ($(id)) $(id).textContent = t; }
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
  if (!frOn()) { $("frInfo").textContent = "要連上進度伺服器才能用好友（重新整理試試）。"; return; }
  try {
    const j = await api("comm/friends"); FR.data = j;
    $("frInfo").textContent = j.me ? `你的玩家名稱：${j.me}（朋友用這個名字加你）` : "還沒取玩家名稱：先到「🥇 本週排行」或玩家社區取一個名字，才能加好友";
    const R = $("frReqs"), L = $("frList"), B = $("frBlocked"); R.innerHTML = L.innerHTML = B.innerHTML = "";
    if (j.reqs.length) { const h = document.createElement("div"); h.className = "frHead"; h.textContent = `📨 好友邀請（${j.reqs.length}）`; R.append(h);
      for (const n of j.reqs) R.append(frRow(n, "", [["同意", () => frDo("comm/faccept", n)], ["拒絕", () => frDo("comm/fdel", n)], ["封鎖", () => { if (confirm(`封鎖「${n}」？對方就不能再加你或邀請你。`)) frDo("comm/fblock", n); }]])); }
    const h2 = document.createElement("div"); h2.className = "frHead"; h2.textContent = `好友（${j.friends.length}）`; L.append(h2);
    if (!j.friends.length) { const e = document.createElement("small"); e.textContent = "還沒有好友：在上面輸入朋友的玩家名稱，按「＋ 加好友」。"; L.append(e); }
    const ST = { mp: "🟢 在連線房間", lobby: "🟢 在線上", play: "🟠 遊戲中", off: "⚫ 離線" };
    for (const f of j.friends) L.append(frRow(f.name, ST[f.st] || ST.off, [["邀請", () => frInvite(f.name)], ["刪除", () => { if (confirm(`刪除好友「${f.name}」？`)) frDo("comm/fdel", f.name); }]], f.st));
    if (j.sent.length) { const s = document.createElement("small"); s.style.color = "#8a9078"; s.textContent = "等對方同意：" + j.sent.join("、"); L.append(s); }
    if (j.blocked.length) { const h3 = document.createElement("div"); h3.className = "frHead"; h3.textContent = "已封鎖"; B.append(h3); for (const n of j.blocked) B.append(frRow(n, "", [["解除", () => frDo("comm/fblock", n, { off: true })]])); }
  } catch (e) { $("frInfo").textContent = "⚠ " + e.message; }
}
async function frDo(op, name, extra) { try { const j = await api(op, { name, ...(extra || {}) }); frMsg(j.friend ? `✔ 你和「${name}」成為好友了` : j.sent ? `✔ 已送出好友邀請給「${name}」，等對方同意` : "✔ 好了"); frLoad(); } catch (e) { frMsg("⚠ " + e.message); } }
async function frInvite(name) {
  // 還沒開房就先開房，拿到房間代碼再送邀請；邀請後停在連線畫面等朋友進來
  if (NET.role === "guest") { frMsg("你現在是房客，要邀請朋友請先離開房間、自己開房"); return; }
  if (NET.role !== "host" || !NET.code) { frMsg("正在幫你開房間…"); await mpHost(); for (let i = 0; i < 40 && !NET.code; i++) await new Promise((r) => setTimeout(r, 250)); }
  if (!NET.code) { frMsg("⚠ 開房間失敗，請再試一次"); return; }
  try { const j = await api("comm/finvite", { name, code: NET.code }); setState("mp"); mpRender(); mpMsg(j.online ? `已邀請「${name}」，等他進來（房間代碼 ${NET.code}）` : `「${name}」現在沒開遊戲，他 5 分鐘內打開就會看到邀請；也可以按「🔗 傳邀請連結給朋友」`); }
  catch (e) { frMsg("⚠ " + e.message); }
}
function invShow() {
  const pop = $("invPop"); if (!pop || !FR.pend.length || frState() === "play" || NET.role) return;
  const x = FR.pend.shift(); $("invTxt").textContent = `🤝 ${x.name} 邀請你一起玩`; pop.hidden = false;
  $("bInvJoin").onclick = () => { pop.hidden = true; FR.pend = []; joinCode(x.code, `加入 ${x.name} 的房間…`); };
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
onClick("bFrAdd", () => { const n = /** @type {HTMLInputElement} */ ($("frName")).value.trim(); if (!n) { frMsg("請輸入朋友的玩家名稱"); return; } frDo("comm/fadd", n); });
setTimeout(() => { frPing(); FR.timer = setInterval(frPing, 30000); }, 4000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) frPing(); });
export { choiceCard, payoutLine, artLabel, buyOk, cxDesc, cxIcon, cxName, die, diffUnlocked, endRun, esc, floorDone, layoutBtnTut, nextReasons, onClick, openChoice, openPanel, panelBack, quickStartMaybe, renderAch, renderDiff, renderJournal, renderLobby, setState, surveyOffer, toastTick, togglePause };
