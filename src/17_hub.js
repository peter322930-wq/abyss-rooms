import { $, CTRL, G, T, TAU, VH, VW, animF, blit, cv, cx, fillTextIc, icDraw, isTouch, setCx, spr, updateUiText } from './00_setup.js';
import { moonGlow } from './00a_moon.js';
import { ACC, accDo, api, meta, saveNow } from './01_save.js';
import { SFX } from './02_audio.js';
import { keys, stick } from './03_input.js';
import { merchBag, merchDay, merchGot, merchStock } from './04_run.js';
import { AR_SLOTS, armCounts, armOwned, armWear, drawArmIcon, drawArmOn } from './04a_armor.js';
import { ENT, enBuyLocal, enCost, enLv, enPlan, enVal } from './04b_ench.js';
import { farmCrop, farmDish, farmDishWill, farmDo, farmPlotInfo, farmPool, farmState, farmTime } from './04c_farm.js';
import { ownedChar } from './08_player.js';
import { ACH, LORE2, achDone, lore2Have, statsNow } from './09_story.js';
import { ownedSkin, rubies } from './10_skins.js';
import { buyOk, cxDesc, cxIcon, cxName, esc, renderDiff, renderLobby, setState } from './11_panels.js';
import { rd } from './12_net.js';
import { anaEv } from './14d_analytics.js';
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
  { id: "diff", x: 196, y: 212, sy: 176, spr: 1, name: "守門人 歐恩", role: "⚔ 難度", col: "#ff9a6a", r: 18 },
  { id: "char", x: 220, y: 452, sy: 408, spr: 5, name: "教官 薇拉", role: "🎭 職業", col: "#7ad0ff", r: 18 },
  { id: "art", x: 748, y: 216, ny: 292, sy: 184, spr: 2, name: "古董商 莫格", role: "✦ 神器", col: "#ff6a6a", r: 18 },
  { id: "up", x: 872, y: 444, sy: 408, spr: 4, name: "鍛造師 巴頓", role: "💎 永久升級", col: "#ffd25a", r: 18, flip: true },
  { id: "more", x: 322, y: 152, sy: 76, name: "布告欄", role: "📜 更多", col: "#e8dcb0", furn: true },
  { id: "ench", x: 300, y: 304, sy: 222, name: "附魔台", role: "✨ 附魔", col: "#c89aff", furn: true },   // 12-13 附魔台
  { id: "armor", x: 630, y: 158, sy: 58, name: "衣櫃", role: "🛡 盔甲", col: "#9ae4ff", furn: true },   // 12-13 主人：三套大關盔甲（04a_armor）放衣櫃
]);
// 12-07 主人：流浪商人（不做每日簽到，改成每天換貨；資料在 data.js merchant）
const MERCH_ON = true;
const SHOP_NPC = { id: "shop", x: 664, y: 468, sy: 432, spr: 6, name: "流浪商人 鈴", role: "🧳 今日的貨", col: "#8affc8", r: 18 };
if (MERCH_ON) NPCS.push(SHOP_NPC);
const merchSeen = () => { try { return localStorage.getItem("abyss_merch_seen") === merchDay(); } catch { return true; } };
const HUB_GARD = { id: "gard", x: 624, y: 316, sy: 280, spr: 7, name: "種田教學", role: "🌱 園丁", col: "#8af0a0", r: 18 };
const HUB_CRAFT = { id: "craft", x: 304, y: 312, sy: 280, spr: 0, name: "鐵砧", role: "🔨 工匠", col: "#ffd090", r: 18, flip: true };
const hubActive = () => HUB.on && !HUB.menu && G.state === "lobby";
// 12-18 成就展示廳：牆上 10 塊成就牌（achieve.js 的 10 類，原生 x）、獎盃台、紀錄石碑、館長
const HALL_PX = [42, 96, 150, 204, 258, 382, 436, 490, 544, 598];
const HALL_PL = HALL_PX.map((x, i) => ({ id: "pl" + i, x: x * 2, y: 108, ny: 150, sy: 0, pl: i, furn: true, nosign: true, name: "", role: "", col: "#ffe28a" }));
const HALL_NPCS = /** @type {any[]} */ ([...HALL_PL,
  { id: "trophy", x: 640, y: 330, ny: 352, sy: 186, name: "全部成就一覽", role: "🏆 榮譽獎盃", col: "#ffd25a", furn: true },
  { id: "rec", x: 252, y: 304, ny: 326, sy: 214, name: "你的冒險數字", role: "📊 紀錄石碑", col: "#c8b8ff", furn: true },
  { id: "cur", x: 1040, y: 262, sy: 226, spr: 3, name: "館長 伊索", role: "🗝 快要達成的", col: "#9ae4ff", r: 18, flip: true }]);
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
  farm: [["f_seed", 70, 300, 326, 202, "🌱 種子櫃・倉庫", "", "#ffe28a", ""],
    ["f_altar", 1236, 350, 372, 214, "🌸 靈花祭壇", "換一次性遺物", "#e0a0ff", ""],
    ["f_pot", 1216, 484, 498, 384, "🍲 料理鍋", "", "#ffb070", ""]].map(hubSpot),
  work: [["w_furnace", 204, 236, 256, 76, "🔥 熔爐", "製作坐騎・機甲", "#ffb070", "做坐騎和機甲的地方：材料丟進熔爐，照藍圖做出零件。製作功能之後開放。"],
    ["w_draft", 760, 364, 384, 236, "📐 製圖桌", "畫藍圖", "#9ad0ff", "在這裡畫藍圖：決定要做哪一台坐騎或機甲、需要哪些材料。之後開放。"],
    ["w_show", 1070, 290, 310, 208, "⭐ 展示台", "做好的坐騎・機甲停這裡", "#ffe28a", "做好的坐騎、機甲會停在這裡，可以挑一台帶出門。之後開放。"],
    ["w_store", 168, 440, 425, 432, "📦 倉庫", "材料・作物", "#ffe28a", "放材料和作物的箱子。種田、製作開放後，收成和材料都會收在這裡。"],
    ["w_lift", 880, 450, 430, 372, "🔧 組裝台", "花真實時間・時之砂加速", "#ffb070", "照藍圖組裝要花真實時間；Boss 掉的時之砂可以讓它快一點。之後開放。"]].map(hubSpot),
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
  if (HUB.ui) { const b = HUB.ui.querySelector("#hubUse"); if (b) b.style.display = isTouch && (HUB.near || HUB.inPortal) && !HUB.modal ? "" : "none"; const c = HUB.ui.querySelector("#hubCry"); if (c) { let r = 0; try { r = rubies(); } catch { } const t = `💎 ${Math.floor(meta.crystals)}` + (r ? `　🔴 ${r}` : ""); updateUiText(c, t); } }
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
      const s = `新 +${G2.nw}`; cx.font = "10px Cubic11, sans-serif"; const w = Math.ceil(cx.measureText(s).width / 2) * 2 + 8, tx = px * 2 + 30, ty = 14 + (Math.sin(t * 4 + G2.i) > 0 ? 2 : 0);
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
    miniSign(PORTAL.x, 40, "🌀 深淵入口", "#e8d8ff");
    { const d = DATA.difficulty[meta.diff ?? "normal"] ?? DATA.difficulty.normal; cx.font = "10px Cubic11, sans-serif"; const Bq = 5, o = ovalPlate(146, 250, ovNeed(cx.measureText(d.name).width / 2, 6, Bq), Bq, PLATE_DARK, false, ""); cx.textAlign = "center"; cx.fillStyle = d.color; cx.fillText(d.name, o.xc, o.yc + 4); }   // 難度石碑：現在的難度
    { const ids = Object.keys(DATA.artifacts).slice(0, 3); ids.forEach((id, i) => { const s = spr("weapons/" + id), x = 724 + i * 36, y = 202 + Math.sin(t * 2 + i) * 2; glow(x, y, 20, "255,80,80", 0.16); if (s) { const sc = Math.min(28 / s.w, 18 / s.h); cx.drawImage(s.img, 0, 0, s.w, s.h, x - s.w * sc / 2, y - s.h * sc / 2, s.w * sc, s.h * sc); } }); }   // 莫格櫃台上的神器
  }
  const b = Math.round(Math.sin(t * 2.4) * 2);
  if (rm.L) miniSign(44, rm.doorY - 82 + b, R === "main" ? "🌱 田園 ←" : "← 回大廳", R === "main" ? "#9aff7a" : "#c8a0ff");
  if (rm.R) miniSign(rm.w - 44, rm.doorY - 82 - b, R === "main" ? "工坊 🔧 →" : "回大廳 →", R === "main" ? "#ffc87a" : "#ffb070");
  if (rm.D) miniSign(rm.dx - 92, rm.h - 42 + b, "🏆 成就展示廳 ↓", "#ffe28a");
  if (rm.U) miniSign(rm.ux, 14 + b, "↑ 回大廳", "#c8a0ff");
  for (const s of HUB_SIGNS[R] ?? []) { if (s[3]) sign(s[0], s[1], s[2], s[3], s[4]); else miniSign(s[0], s[1] - 10, s[2], s[4]); }
  for (const n of roomNpcs()) if (n.mini) miniSign(n.x, n.sy - 10, n.role, n.col); else if (!n.nosign) {
    // 展示廳的入口正對獎盃。將名牌偏向側邊，不動互動座標。
    const dx = n.id === "trophy" ? 94 : 0;
    sign(n.x + dx, n.sy, n.role, n.name, n.col);
  }
  if (R === "farm") farmSigns(t);
  if (R === "main" && !HUB.modal && hallInfo().nw) bubble(rm.dx - 92, rm.h - 82, "有新成就可以看");
  if (!HUB.modal) {
    if (R === "main" && MERCH_ON && HUB.near !== SHOP_NPC && !merchSeen()) bubble(SHOP_NPC.x, SHOP_NPC.sy - SIGN_H - 20, "今天有新貨");
    const n = HUB.near;
    if (n && n.plot != null) { const s = farmNearText(n.plot); if (s) bubble(n.x, n.by, s); }
    else if (n && n.pl != null) { const g = hallInfo().gs[n.pl]; if (g) bubble(n.x, 124, `${g.g} ${g.n} / ${g.L.length}　${isTouch ? "按按鈕看" : "E 查看"}`); }
    else if (n) bubble(n.x, n.sy - SIGN_H - 20, isTouch ? "按右下角按鈕" : "E 互動");
    else if (HUB.inPortal) bubble(PORTAL.x, 120, isTouch ? "按右下角按鈕出發" : "E 出發");
    if (R !== "main" && (rm.L || rm.R) && Math.abs(HUB.y - rm.doorY) < 70 && (rm.R ? HUB.x > rm.w - 170 : HUB.x < 170)) bubble(rm.R ? rm.w - 90 : 90, rm.doorY - 120, rm.R ? "往右走回大廳 →" : "← 往左走回大廳");
  }
  cx.restore();
  if (!HUB.modal) { cx.fillStyle = "rgba(3,17,19,0.84)"; cx.fillRect(0,VH-23,VW,23); cx.fillStyle="#52644b"; cx.fillRect(0,VH-23,VW,1); cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = "#e0e5ca"; cx.fillText(R === "main" ? (isTouch ? "左半邊拖曳移動・點 NPC 直接走過去" : "WASD 移動・E 互動・也可以直接點 NPC") : R === "hall" ? (isTouch ? "左半邊拖曳移動・點牆上的成就牌直接走過去" : "WASD 移動・E 查看・也可以直接點牆上的成就牌") : (isTouch ? "左半邊拖曳移動・點門口直接走回大廳" : "WASD 移動・E 互動・也可以直接點門口走回大廳"), VW / 2, VH - 10); }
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
  u.innerHTML = `<div id="hubCry"></div><button class="hb" id="hubMenu"></button><button class="hb" id="hubUse"><img src="art/claude/ui/btn_swap.png?v=202612181937" alt=""></button>`; /** @type {any} */ (u.querySelector("#hubMenu")).textContent = "☰ 更多"; /** @type {any} */ (u.querySelector("#hubUse")).setAttribute("aria-label", "互動");
  document.body.appendChild(u); HUB.ui = u;
  /** @type {any} */ (u.querySelector("#hubMenu")).onclick = () => hubOpen("more");
  /** @type {any} */ (u.querySelector("#hubUse")).onclick = () => hubUse();
  const lb = $("lobby"); if (lb) { const b = document.createElement("button"); b.className = "meta"; b.textContent = "🏰 回到大廳廣場"; b.style.cssText = "position:sticky;top:0;z-index:3;width:100%;margin-bottom:8px;border-color:#c9a45a;color:#ffe08a"; b.onclick = () => { HUB.menu = false; setState("lobby"); }; lb.insertBefore(b, lb.firstChild); }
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
  return pool ? "\n「" + pool[Math.floor(Math.random() * pool.length)] + "」" : "";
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
  if (id === "diff2") { try { localStorage.setItem("abyss_diff_asked", "1"); } catch { } const b = modal("⚔ 這局要玩什麼難度？", "歐恩：「第一局是究極簡單，帶你熟悉一下。從這局開始你自己選——普通以上結晶可以全部帶回來。選好就往傳送門走吧。」"); renderDiff(); borrow("diffRow", b); borrow("diffInfo", b); borrow("todayState", b); }
  else if (id === "diff") { const b = modal("⚔ 選擇難度", "歐恩：「越深的黑暗，越亮的結晶。選好就往傳送門走吧。」" + hubEgg("diff")); renderDiff(); borrow("diffRow", b); borrow("diffInfo", b); borrow("todayState", b); }
  else if (id === "up") { const b = modal("💎 永久升級", "巴頓：「結晶拿來，我幫你把骨頭打硬一點。每一級都永久有效。」" + hubEgg("up")); renderLobby(); borrow("metaShop", b); }
  else if (id === "art") { modal("✦ 神器商店", "莫格：「這些都是從深淵底下撈上來的……買下來，每局開場都能帶一把。」" + hubEgg("art")); HUB.modal.dataset.k = "art"; artBody(); }
  else if (id === "char") { modal("🎭 選擇職業", "薇拉：「左右滑看看，每個職業都有自己的絕活。」" + hubEgg("char")); HUB.modal.dataset.k = "char"; HUB.ci = Math.max(0, Object.keys(DATA.chars).indexOf(ownedChar(meta.char))); charBody(); }
  else if (id === "shop") { try { localStorage.setItem("abyss_merch_seen", merchDay()); } catch { } modal("🧳 流浪商人", "鈴：「路過這裡，今天帶了三樣。買了我就幫你塞進包包，下一局開場直接帶著走。明天我就換別的貨了。」"); HUB.modal.dataset.k = "shop"; anaEv("shop", { a: "open" }); shopBody(); }
  else if (id === "armor") { modal("🚪 衣櫃", "從前三大關的守護者身上掉下來的盔甲都收在這裡。每個部位挑一件穿，可以混搭；同一套穿 2 件、3 件有套裝效果。任何難度都能穿（每日挑戰除外）。"); HUB.modal.dataset.k = "armor"; armBody(); }   // 12-13
  else if (id === "ench") { modal("✨ 附魔台", "書頁上的字在發光。用結晶把附魔一級一級往上升，最高 255 級，每升一級效果都加一樣多；越後面越貴（第 1 級 1000、第 255 級 1000 萬）。附魔永久有效、任何難度都有（每日挑戰除外）。"); HUB.modal.dataset.k = "ench"; enchBody(); }   // 12-13 附魔第一批
  else if (id === "gard") farmOpen("gard");   // 12-18 階段 B 田園
  else if (id === "craft" || (id.startsWith("w_") && id !== "w_store")) G.forge?.open(id);
  else if (id === "f_seed" || id === "w_store") farmOpen("store");
  else if (id === "f_altar") farmOpen("altar");
  else if (id === "f_pot") farmOpen("pot");   // 12-18 階段 C 料理鍋
  else if (/^plot\d$/.test(id)) farmOpen("plot", +id.slice(4));
  else if (/^[fw]_/.test(id)) { const sp = [...HUB_SPOTS.farm, ...HUB_SPOTS.work].find((q) => q.id === id); if (sp) modal(`${sp.role}（準備中）`, sp.say); }   // 12-18 田園／工坊的設施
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
    if (i >= fs.open) { if (i === fs.open) miniSign(X, Y, `💎${DATA.farm.cost[fs.open - DATA.farm.start]} 開墾`, "#ffe28a"); return; }
    const I = farmPlotInfo(fs.plots[i]);
    if (I?.ready) miniSign(X, Y + b, "✿ 可以收成", "#fff0a0"); else if (!I && hasSeed) miniSign(X, Y, "🌱 可以種", "#8af0a0");
  });
}
function farmNearText(i) {
  const fs = farmState(), E = isTouch ? "按按鈕" : "E";
  if (i >= fs.open) return fs.open >= DATA.farm.max ? "" : `${E} 開墾（💎${DATA.farm.cost[fs.open - DATA.farm.start]}）`;
  const I = farmPlotInfo(fs.plots[i]);
  if (!I) return `${E} 種田`;
  return I.ready ? `${I.c.name}長好了！${E} 收成` : `${I.c.name} 還要 ${farmTime(I.left)}`;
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
  if (!Object.keys(got).length) { hubToast("還沒有長好的"); return; }
  farmAct("harvest", { plot: -1 }, `🧺 收成：${Object.entries(got).map(([n, v]) => `${n} ×${v}`).join("、")}${sd ? `（種子還你 ${sd} 顆）` : ""}`);
}
function farmIcon(k, h = 56) {
  const c = document.createElement("canvas"), s = spr("hub/" + (farmCrop(k)?.spr ?? "")); c.width = Math.round(h * 76 / 80); c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; if (s) g.drawImage(s.img, 2 * s.w, 0, s.w, s.h, 0, 0, c.width, c.height); return c;
}
const fEl = (tag, cls = "", txt = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
// 一張作物卡（種子／收成）；btn＝[文字, 動作, 要不要先確認一次]
function farmCard(k, line, btn) {
  const C = farmCrop(k), c = fEl("div", "artC shopC farmC"); c.appendChild(farmIcon(k));
  c.append(fEl("b", "", C.name), fEl("small", "", C.spirit ? "🌸 靈花" : ["", "苔石地窖", "冰晶礦坑", "熔岩神殿"][C.floor] + "的作物"), fEl("p", "", line));
  if (btn) { const b = fEl("button", "hubBtn", btn[0]); /** @type {any} */ (b).onclick = btn[1]; if (btn[2]) b.classList.add("warn"); c.appendChild(b); }
  return c;
}
function farmGiftAuto() {
  if (HUB.giftTry || farmState().gift || (ACC.on && !ACC.ok)) return; HUB.giftTry = true;
  setTimeout(() => farmAct("gift", {}, "🎁 園丁送你新手種子：鈴光草 ×2、金穗 ×2！找一塊空田種下去吧"), 700);
}
function farmGiftBtn(box) {
  if (farmState().gift) return; const G2 = DATA.farm.gift;
  const b = fEl("button", "hubBtn big go", `🎁 領新手種子（${Object.entries(G2).map(([k, v]) => `${farmCrop(k).name} ×${v}`).join("、")}）`);
  /** @type {any} */ (b).onclick = () => farmAct("gift", {}, "🎁 拿到新手種子了！找一塊亮著的田種下去吧"); box.appendChild(b);
}
// 12-18 階段 C：料理圖示（dish_icons 一格一道，順序＝data.js farm.dishes）
function dishIcon(id, h = 48) {
  const c = document.createElement("canvas"), s = spr("hub/dish_icons"), i = Object.keys(DATA.farm.dishes).indexOf(id); c.width = c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; if (s && i >= 0) g.drawImage(s.img, i * s.w, 0, s.w, s.h, 0, 0, h, h); return c;
}
function farmPotBody(b, fs) {
  const D = DATA.farm.dishes, eat = fs.eat;
  const top = fEl("div", "artD"); if (eat) top.appendChild(dishIcon(eat, 56)); const tx = fEl("div");
  tx.append(fEl("b", "", eat ? `下一局帶：${D[eat].name}（還有 ${fs.dish[eat]} 份）` : "下一局沒有帶料理"), fEl("p", "", eat ? D[eat].desc : "煮好的料理按「帶這道」，下一局開場就會吃掉它。"));
  if (eat) { const x = fEl("button", "hubBtn", "不帶了"); /** @type {any} */ (x).onclick = () => farmAct("eat", { id: "" }, "下一局不帶料理"); tx.appendChild(x); }
  top.appendChild(tx); b.appendChild(top);
  const g = fEl("div", "hubGrid shopG");
  for (const [id, d] of Object.entries(D)) {
    const have = fs.dish[id] || 0, c = fEl("div", "artC shopC farmC" + (eat === id ? " sel" : "")); c.appendChild(dishIcon(id, 48));
    const can = (n) => Object.entries(d.need).every(([k, v]) => (fs.bag[k] || 0) >= v * n);
    c.append(fEl("b", "", d.name), fEl("small", "", have ? `有 ${have} 份` : "還沒煮過"), fEl("p", "", d.desc));
    const need = fEl("p", "", "材料：" + Object.entries(d.need).map(([k, v]) => `${farmCrop(k).name} ${Math.min(fs.bag[k] || 0, 99)}/${v}`).join("、")); need.style.color = can(1) ? "#a8ffc0" : "#c8a0a0"; c.appendChild(need);
    const ck = fEl("button", "hubBtn", "🍲 煮 1 份"); if (!can(1)) /** @type {any} */ (ck).disabled = true; /** @type {any} */ (ck).onclick = () => farmAct("cook", { id, n: 1 }, `🍲 煮好了${d.name}！`); c.appendChild(ck);
    if (can(5)) { const c5 = fEl("button", "hubBtn", "煮 5 份"); /** @type {any} */ (c5).onclick = () => farmAct("cook", { id, n: 5 }, `🍲 煮好了 5 份${d.name}！`); c.appendChild(c5); }
    if (have && eat !== id) { const e = fEl("button", "hubBtn", "🎒 帶這道"); /** @type {any} */ (e).onclick = () => farmAct("eat", { id }, `🎒 下一局開場吃${d.name}：${d.desc}`); c.appendChild(e); }
    else if (have) c.appendChild(fEl("small", "", "✔ 下一局帶這道"));
    g.appendChild(c);
  }
  b.appendChild(g);
  b.appendChild(fEl("div", "shopF", "作物不夠的話：去田地種、長好收成，收成都在種子櫃旁邊的倉庫。"));
}
const FARM_HOW ="怎麼拿種子：在深淵清完房間有機會撿到這一關的作物種子；打倒每一關的守護者一定掉一顆，還有機會掉靈花種子。倒下也帶得回來（每日挑戰、連線當隊友不會掉）。";
function farmOpen(kind, i = -1) {
  if (kind === "plot" && i < farmState().open && farmPlotInfo(farmState().plots[i])?.ready) { farmHarvest(); return; }   // 走到長好的田按 E＝收全部長好的
  const T = { gard: ["🌱 園丁", "園丁：「種子種下去，就算你去冒險、把網頁關掉，它也會照真實時間慢慢長。一般作物收成時會還你一顆種子，田不會斷種；靈花只能靠守護者掉的種子，長出來可以拿去祭壇換遺物。」"],
    store: [HUB.room === "work" ? "📦 倉庫" : "🌱 種子櫃・倉庫", "作物可料理或製作裝備，靈花可換遺物。"],
    altar: ["🌸 靈花祭壇", "把靈花放上祭壇，換一個遺物：它會放進流浪商人的包包，下一局開場帶著（用一次就沒了）。包包裡同時只能放一個祭壇換的遺物。"],
    plot: ["🌱 田地", ""],
    pot: ["🍲 料理鍋", "把倉庫裡的作物煮成料理。下一局開場可以帶 1 道，只在那一局有效，吃了就沒了（每日挑戰、連線當隊友時不會吃掉）。"] }[kind];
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
      if (fs.open >= F.max) { b.appendChild(note("田都開墾完了。")); return; }
      const cost = F.cost[fs.open - F.start], arm = HUB.buyArm === "farm:open";
      b.append(fEl("div", "hubSay", `後面長滿藤蔓的石花台，用結晶清乾淨就能種。現在開了 ${fs.open} / ${F.max} 塊（照順序開：前排先、後排後）。`));
      const btn = fEl("button", "hubBtn big" + (arm ? " warn" : ""), arm ? `確定花 💎${cost} 開墾？` : `💎 ${cost} 開墾第 ${fs.open + 1} 塊田`);
      /** @type {any} */ (btn).onclick = () => { if (meta.crystals < cost) { hubToast(`結晶不足：還差 ${cost - Math.floor(meta.crystals)} 顆`); return; } if (!arm) { HUB.buyArm = "farm:open"; farmBody(kind, i); return; } farmAct("open", {}, `🌱 開墾好了！現在有 ${fs.open + 1} 塊田`); };
      b.appendChild(btn); return;
    }
    const I = farmPlotInfo(fs.plots[i]);
    if (I) {   // 長大中
      const d = fEl("div", "artD"); d.appendChild(farmIcon(I.k, 96)); const tx = fEl("div");
      tx.append(fEl("b", "", I.c.name), fEl("p", "", `還要 ${farmTime(I.left)}（全部要 ${farmTime(I.c.grow)}）`), fEl("p", "", I.c.spirit ? "長好收成 1 朵靈花，可以拿去祭壇換遺物。" : `長好收成 ×${I.c.yield}，再還你 1 顆種子。`));
      const bar = fEl("div", "hallBar"), fill = fEl("i"); fill.style.width = Math.round(I.p * 100) + "%"; bar.appendChild(fill); tx.appendChild(bar); G.forge?.crop(tx, i); d.appendChild(tx); b.appendChild(d);
      if (ready) { const h = fEl("button", "hubBtn", `🧺 收成其他長好的（${ready} 塊）`); /** @type {any} */ (h).onclick = farmHarvest; b.appendChild(h); }
      return;
    }
    b.appendChild(fEl("div", "hubSay", seeds.length ? "要種什麼？種下去就開始照真實時間長，去冒險、關掉網頁都照樣長。" : "你還沒有種子。"));
    if (seeds.length) { const g = grid(); for (const k of seeds) { const C = farmCrop(k); g.appendChild(farmCard(k, `有 ${fs.seeds[k]} 顆・要長 ${farmTime(C.grow)}・${C.spirit ? "長出 1 朵靈花" : `收成 ×${C.yield}＋還 1 顆種子`}`, ["🌱 種下", () => farmAct("plant", { plot: i, c: k }, `🌱 種下了${C.name}，${farmTime(C.grow)}後回來收`)])); } b.appendChild(g); }
    farmGiftBtn(b); if (!seeds.length) b.appendChild(note(FARM_HOW));
    return;
  }
  if (kind === "gard") {
    b.appendChild(fEl("div", "hubSay", `你的田：開了 ${fs.open} / ${F.max} 塊，種著 ${growing} 塊${ready ? `，${ready} 塊長好了` : ""}。\n1. 走到亮著的田旁邊按互動，挑種子種下。\n2. 等它長大（10 分鐘～1 小時，看種類）。\n3. 長好了走過去按互動就收成，收成放在種子櫃旁邊的倉庫。\n4. 靈花拿去右邊的靈花祭壇換遺物。\n5. 一般作物拿去右下角的料理鍋煮成料理，下一局開場帶 1 道。`));
    farmGiftBtn(b);
    if (ready) { const h = fEl("button", "hubBtn big", `🧺 全部收成（${ready} 塊）`); /** @type {any} */ (h).onclick = farmHarvest; b.appendChild(h); }
    b.appendChild(note(FARM_HOW)); return;
  }
  if (kind === "store") {
    G.forge?.store(b);
    farmGiftBtn(b);
    b.appendChild(fEl("h4", "farmH", "🌱 種子"));
    if (seeds.length) { const g = grid(); for (const k of seeds) g.appendChild(farmCard(k, `${fs.seeds[k]} 顆・要長 ${farmTime(farmCrop(k).grow)}`, null)); b.appendChild(g); } else b.appendChild(note("還沒有種子。" + FARM_HOW));
    b.appendChild(fEl("h4", "farmH", "🧺 倉庫（收成）"));
    if (bag.length) { const g = grid(); for (const k of bag) g.appendChild(farmCard(k, `${fs.bag[k]} ${farmCrop(k).spirit ? "朵" : "個"}・${farmCrop(k).spirit ? "可以拿去靈花祭壇換遺物" : "可以拿去料理鍋煮料理"}`, null)); b.appendChild(g); } else b.appendChild(note("還沒有收成。"));
    const dk = Object.keys(fs.dish);
    if (dk.length) { b.appendChild(fEl("h4", "farmH", "🍲 料理")); const g = grid(); for (const k of dk) { const D = farmDish(k), c = fEl("div", "artC shopC farmC"); c.appendChild(dishIcon(k, 48)); c.append(fEl("b", "", D.name), fEl("small", "", fs.eat === k ? "✔ 下一局帶這道" : ""), fEl("p", "", `${fs.dish[k]} 份・${D.desc}`)); g.appendChild(c); } b.appendChild(g); }
    return;
  }
  if (kind === "pot") { farmPotBody(b, fs); return; }
  // 靈花祭壇
  farmGiftBtn(b);
  const mb = merchBag(), aIn = mb.filter((x) => x.a).length, full = mb.length >= DATA.merchant.bagMax;
  const flowers = Object.keys(F.crops).filter((k) => F.crops[k].spirit);
  b.appendChild(fEl("div", "shopF", `🎒 包包（下一局開場帶上）：${mb.length ? mb.map((x) => (x.a ? "🌸" : "") + cxName(x.k, x.id)).join("、") : "空的"}`));
  if (aIn) { b.appendChild(note("包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來。")); }
  else if (full) { b.appendChild(note("包包滿了，先去冒險用掉再來。")); }
  for (const k of flowers) {
    const C = farmCrop(k), n = fs.bag[k] || 0, h = fEl("div", "artD"); h.appendChild(farmIcon(k, 64)); const tx = fEl("div");
    tx.append(fEl("b", "", `${C.name}　×${n}`), fEl("p", "", n ? "選一個要換的遺物：" : `還沒有。${["", "苔石地窖", "冰晶礦坑", "熔岩神殿"][C.floor]}的守護者有機會掉它的種子，種 ${farmTime(C.grow)} 就開花。`)); h.appendChild(tx); b.appendChild(h);
    if (!n || aIn || full) continue;
    const g = grid();
    for (const id of farmPool(k)) {
      const arm = HUB.buyArm === `altar:${k}:${id}`, c = fEl("div", "artC shopC"); c.appendChild(cxIcon("r", id, 48)); c.append(fEl("b", "", cxName("r", id)), fEl("p", "", cxDesc("r", id)[0]));
      const bt = fEl("button", "hubBtn" + (arm ? " warn" : ""), arm ? `確定用 1 朵${C.name}換？` : "🌸 換這個");
      /** @type {any} */ (bt).onclick = () => { if (!arm) { HUB.buyArm = `altar:${k}:${id}`; farmBody(kind, i); return; } farmAct("altar", { c: k, id }, `🌸 ${cxName("r", id)}放進包包了，下一局開場帶著`); };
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
    const val = a.stat === "time" ? `${Math.floor(v / 60)} / ${a.n / 60} 分鐘` : `${hallNum(v)} / ${hallNum(a.n)}`;
    d.innerHTML = `<div class="ic">${a.icon}</div><div><b>${esc(a.name)}${nw?.has(a.id) ? "<em>新！</em>" : ""}</b><span>${esc(a.desc)}</span><i style="--p:${Math.round(v / a.n * 100)}%"></i><small>${ok ? "已達成　+1 🔴" : val}</small></div>`;
    wrap.appendChild(d);
  }
}
function hallHead(i) { const h = HUB.modal?.querySelector(".hubHead"); if (h) h.insertBefore(hallEmb(i, 2), h.firstChild); }
function hallPlaqueBody(i) {
  const I = hallInfo(true), g = I.gs[i]; if (!g) return;
  const nw = new Set(g.L.filter((a) => I.done.has(a.id) && !I.seen.has(a.id)).map((a) => a.id)), full = g.n >= g.L.length;
  const b = modal(`${g.g}　${g.n} / ${g.L.length}`, full ? "這一類全部拿到了！牌子換成了金色的月桂框，頂上鑲著一顆紅寶石。" : "牌子上每一枚金章就是一個拿到的成就（每個 +1 顆紅寶石）。暗著的凹槽，就是還在等你的。");
  hallHead(i); hallRows(b, g.L, I, nw); hallMark(g.L);
}
function hallAllBody() {
  const I = hallInfo(true), N = ACH.length;
  const b = modal("🏆 榮譽獎盃", "你在深淵裡做到的每一件事，都刻在這座獎盃底下。點一類看詳細。");
  const sum = document.createElement("div"); sum.className = "hallSum"; sum.innerHTML = `<span></span><div class="hallBar"><i style="width:${Math.round(I.total / Math.max(1, N) * 100)}%"></i></div><span></span>`;
  /** @type {any} */ (sum.children[0]).textContent = `已達成 ${I.total} / ${N}`; /** @type {any} */ (sum.children[2]).textContent = `🔴 ${I.total}`; b.appendChild(sum);
  const grid = document.createElement("div"); grid.className = "hallG"; b.appendChild(grid);
  for (const g of I.gs) {
    const bt = document.createElement("button"); if (g.n >= g.L.length) bt.className = "full";
    bt.appendChild(hallEmb(g.i, 3)); const t = document.createElement("div"); t.textContent = g.g; bt.appendChild(t);
    const sm = document.createElement("small"); sm.textContent = `${g.n} / ${g.L.length}`; bt.appendChild(sm);
    if (g.nw) { const e = document.createElement("em"); e.textContent = `新 +${g.nw}`; bt.appendChild(e); }
    bt.onclick = () => hubOpen("pl" + g.i); grid.appendChild(bt);
  }
}
function hallRecBody() {
  const s = hallInfo(true).s, t = Math.floor(s.time || 0);
  const b = modal("📊 紀錄石碑", "石碑上的字會自己長出來。每一局結束，它就多記下一點。");
  const box = document.createElement("div"); box.className = "hallRec"; b.appendChild(box);
  for (const [k, v] of [["冒險次數", `${hallNum(s.runs || 0)} 局`], ["通關", `${hallNum(s.wins || 0)} 次`], ["最深到過", `第 ${s.best || 0} 層`], ["無盡模式最深", `第 ${s.bestEndless || 0} 層`],
    ["待在深淵的時間", `${Math.floor(t / 3600)} 小時 ${Math.floor(t % 3600 / 60)} 分`], ["打倒的怪物", hallNum(s.kills || 0)], ["打倒的精英", hallNum(s.elites || 0)], ["打倒的首領", hallNum(s.bosses || 0)],
    ["造成的傷害", hallNum(s.dmg || 0)], ["開過的寶箱", hallNum(s.chests || 0)], ["撿到的金幣", hallNum(s.coins || 0)], ["找到的紙條", hallNum((s.lore || 0) + (s.lore2 || 0))]]) {
    const d = document.createElement("div"), bb = document.createElement("b"), sp = document.createElement("span"); bb.textContent = k; sp.textContent = v; d.append(bb, sp); box.appendChild(d);
  }
}
function hallCurBody() {
  const I = hallInfo(true), left = ACH.filter((a) => !I.done.has(a.id));
  const near = left.map((a) => ({ a, p: Math.min(I.s[a.stat] || 0, a.n) / a.n })).sort((x, y) => y.p - x.p).slice(0, 3).map((q) => q.a);
  const b = modal("🗝 館長 伊索", left.length ? `伊索：「牆上每一塊牌子是一類成就，拿到的會亮起一枚金章。你已經點亮 ${I.total} 枚了。要我說的話……下面這幾個，你已經快摸到了。」` : "伊索：「……全部？你把整面牆都點亮了。我在這裡看守了這麼久，你是第一個。」");
  if (near.length) hallRows(b, near, I, null);
}
function startBody() {
  const b = modal("🌀 深淵入口", ""), d = DATA.difficulty[meta.diff ?? "normal"] ?? DATA.difficulty.normal, c = DATA.chars[ownedChar(meta.char)];
  const info = document.createElement("div"); info.className = "hubSay"; info.innerHTML = `難度 <b style="color:${d.color}">${d.name}</b>　職業 <b style="color:${c.color}">${c.icon} ${c.name}</b>` + (meta.carry && meta.arts?.[meta.carry] ? `　✦ 帶著 <b style="color:#ff8a8a">${DATA.weapons[meta.carry].name}</b>` : "") + (() => { const w = armWear(), n = AR_SLOTS.filter((s) => w[s]).length; return n ? `　🛡 穿著盔甲 ${n} 件` : ""; })() + (() => { const k = farmDishWill(); return k ? `　🍲 帶著 <b style="color:#ffb070">${farmDish(k).name}</b>` : ""; })();   /* 12-18 階段 C */ b.appendChild(info);
  const add = (txt, id, cls = "") => { const src = $(id); if (!src || src.style.display === "none") return; const x = document.createElement("button"); x.className = "hubBtn big " + cls; x.textContent = txt; x.onclick = () => { hubClose(); src.click(); }; b.appendChild(x); };
  { const cont = $("bContinue"); if (cont && cont.style.display !== "none") add(cont.textContent || "▶ 繼續上一局", "bContinue"); }
  add("▶ 開始冒險", "bStart", "go"); add("∞ 無盡模式", "bEndless"); add("📅 今日挑戰（大家同一張地圖）", "bDaily"); add("👥 連線（最多 4 人）", "bMp");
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
    const tag = document.createElement("small"); tag.textContent = k === "w" ? "開局武器（換掉起始的手槍）" : "開局遺物";
    const ds = document.createElement("p"); ds.textContent = cxDesc(k, it.id)[0];
    const btn = document.createElement("button"); btn.className = "hubBtn";
    if (bought) { btn.textContent = "✔ 今天買過了"; btn.disabled = true; }
    else {
      btn.textContent = arm ? `確定花 💎${it.price} 買下？` : `💎 ${it.price} 買下`; if (arm) btn.classList.add("warn");
      btn.onclick = () => {
        const why = bag.length >= M.bagMax ? "包包滿了，先去冒險用掉再來。" : k === "w" && bag.some((x) => x.k === "w") ? "包包裡已經有一把武器了，先去冒險用掉再來。" : meta.crystals < it.price ? `結晶不足：還差 ${it.price - Math.floor(meta.crystals)} 顆` : "";
        if (why) { msg.textContent = why; return; }
        if (!arm) { HUB.buyArm = "shop:" + it.slot; shopBody(); return; } HUB.buyArm = "";
        if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } btn.disabled = true;
          api("merch", { slot: it.slot, day: merchDay() }).then(() => { SFX.pick(); anaEv("shop", { a: "buy", s: it.slot, id: it.id }); hubRefresh(); }).catch((e) => { if (HUB.modal?.dataset.k === "shop") shopBody("⚠ " + e.message); }); return; }
        meta.crystals -= it.price; meta.merch = { day: merchDay(), got: [...got, it.slot], bag: [...bag, { k, id: it.id }] }; saveNow(); SFX.pick(); hubRefresh();
      };
    }
    c.append(nm, tag, ds, btn); grid.appendChild(c);
  }
  const pack = document.createElement("div"); pack.className = "hubSay"; pack.style.margin = "4px 0 0";
  pack.textContent = bag.length ? `🎒 包包（下一局開場帶上）：${bag.map((x) => cxName(x.k, x.id)).join("、")}` : "🎒 包包是空的。買下的貨會在下一局開場帶上，只用一次。";
  const left = 86400000 - (Date.now() + 8 * 3600000) % 86400000, foot = document.createElement("div"); foot.className = "shopF";
  foot.textContent = `每樣每天只能買一次。今日挑戰和連線當隊友時不會用掉，會留在包包。${Math.floor(left / 3600000)} 小時 ${Math.floor(left % 3600000 / 60000)} 分後換貨。`;
  b.append(grid, msg, pack, foot);
}
// 伺服器回的訊息（放在這裡是為了讓翻譯工具收得到這幾句）
const MERCH_MSG = ["流浪商人還沒開張", "商人已經換貨了，請重新打開看看", "這樣今天已經買過了", "包包滿了，先去冒險用掉再來", "包包裡已經有一把武器了，先去冒險用掉再來"]; void MERCH_MSG;
function artBody() {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const ids = Object.keys(DATA.artifacts); if (!HUB.modal.dataset.sel) HUB.modal.dataset.sel = ids[0];
  const sel = HUB.modal.dataset.sel, own = (id) => !!meta.arts?.[id], price = DATA.artifacts[sel].price;
  const det = document.createElement("div"); det.className = "artD"; det.appendChild(cxIcon("a", sel, 96)); const tx = document.createElement("div"); const ds = cxDesc("a", sel);
  tx.innerHTML = `<b style="color:#ff6a6a;font-size:18px">${cxName("a", sel)}</b><p></p><p style="color:#c9b880;font-size:12px"></p>`; /** @type {any} */ (tx.querySelectorAll("p")[0]).textContent = ds[0]; /** @type {any} */ (tx.querySelectorAll("p")[1]).textContent = ds[1] || "";
  const btn = document.createElement("button"); btn.className = "hubBtn"; const msg = document.createElement("div"); msg.style.cssText = "font-size:12px;color:#ffb0b0;margin-top:4px";
  if (!own(sel)) {
    btn.textContent = HUB.buyArm === "art:" + sel ? `確定花 💎${price} 買下？` : `💎 ${price} 買下`; if (HUB.buyArm === "art:" + sel) btn.classList.add("warn");
    btn.onclick = () => { if (meta.crystals < price) { msg.textContent = `結晶不足：還差 ${price - Math.floor(meta.crystals)} 顆`; return; } if (HUB.buyArm !== "art:" + sel) { HUB.buyArm = "art:" + sel; artBody(); return; } HUB.buyArm = "";
      if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } api("buy", { kind: "art", id: sel }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => { msg.textContent = "⚠ " + e.message; }); return; }
      meta.crystals -= price; meta.arts = { ...(meta.arts || {}), [sel]: true }; meta.carry = sel; saveNow(); SFX.pick(); hubRefresh(); };
  } else {
    const on = meta.carry === sel; btn.textContent = on ? "✔ 開場會帶著它（點一下改成不帶）" : "帶著它開場";
    btn.onclick = () => { const v = on ? "" : sel; if (ACC.on) { api("set", { carry: v }).then(hubRefresh).catch((e) => { msg.textContent = "⚠ " + e.message; }); return; } meta.carry = v; saveNow(); hubRefresh(); };
  }
  tx.append(btn, msg); det.appendChild(tx); b.appendChild(det);
  const grid = document.createElement("div"); grid.className = "hubGrid";
  for (const id of ids) { const c = document.createElement("div"); c.className = "artC" + (own(id) ? " own" : "") + (meta.carry === id && own(id) ? " carry" : "") + (id === sel ? " sel" : ""); c.appendChild(cxIcon("a", id, 56)); const nm = document.createElement("b"); nm.textContent = cxName("a", id); const pr = document.createElement("small"); pr.textContent = own(id) ? (meta.carry === id ? "✦ 開場帶著" : "✔ 已擁有") : `💎 ${DATA.artifacts[id].price}`; c.append(nm, pr); c.onclick = () => { HUB.modal.dataset.sel = id; HUB.buyArm = ""; artBody(); }; grid.appendChild(c); }
  b.appendChild(grid);
}
// 12-13 附魔台視窗：每種附魔一列，顯示等級、現在的效果、下一級價格，按鈕 +1／+10／升到買不起
const ENB = { busy: false };
function enFmt(id, l) {
  const f = DATA.ench.list[id].fmt, v = enVal(id, l);
  if (f === "int") return l === 1 ? "每 50 級 +1 格" : `+${Math.floor(v + 1e-9)} 格`;   // 12-13 耐久：護盾是整數格
  if (f === "x") return `×${Math.round(v * 100) / 100}`;   // 12-13 尖刺：基礎傷害的幾倍
  return (f === "neg" ? "-" : "+") + (Math.round(v * 1000) / 10) + "%";
}
function enchBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = "";
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:16px;margin:0 0 6px"; msg.textContent = note; b.append(msg);
  const buy = (id, n) => {
    if (ENB.busy) return; const P = enPlan(id, n); if (!P.n) { enchBody("💎 結晶不夠"); return; }
    if (!ACC.on) { enBuyLocal(id, n); SFX.pick(); hubRefresh(); return; }
    if (!ACC.ok) { enchBody("⚠ 連不到進度伺服器，現在不能附魔。"); return; }
    ENB.busy = true; api("buy", { kind: "ench", id, n: P.n }).then(() => { SFX.pick(); ENB.busy = false; hubRefresh(); }).catch((e) => { ENB.busy = false; enchBody("⚠ " + e.message); });
  };
  if (ENT.on) {   // 12-13 測試網址：直接設定下一局的附魔等級（不花結晶；用了的局不結算）
    const t = document.createElement("div"); t.style.cssText = "border:2px dashed #9aff7a;border-radius:8px;padding:8px 10px;margin:0 0 10px;font-size:13px;color:#c8f0b0";
    t.textContent = ENT.lv ? "🛠 測試等級開著：下一局用下面每一排右邊的「測試」等級，不結算、不帶回結晶。" : "🛠 測試網址專用：每一排可以直接設定測試等級（不花結晶）；用了測試等級的局不結算、不帶回結晶。";
    const row = document.createElement("div"); row.style.cssText = "display:flex;gap:6px;margin-top:6px;flex-wrap:wrap";
    const mk = (txt, fn) => { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = "flex:1;min-width:90px;font-size:13px;padding:5px 6px"; x.textContent = txt; x.onclick = () => { fn(); enchBody(); }; return x; };
    row.append(mk("全部 255 級", () => { ENT.lv = Object.fromEntries(Object.keys(DATA.ench.list).map((k) => [k, DATA.ench.max])); }), mk("全部 50 級", () => { ENT.lv = Object.fromEntries(Object.keys(DATA.ench.list).map((k) => [k, 50])); }), mk("關掉測試等級", () => { ENT.lv = null; }));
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
    ef.textContent = `${E.desc}：現在 ${enFmt(id, l)}` + (full ? "（已滿級）" : `　→ 下一級 ${enFmt(id, l + 1)}（每級 ${enFmt(id, 1)}）`);
    row.append(top, ef);
    if (ENT.lv) {   // 12-13 測試等級：每一排直接選 0／50／100／255
      const btns = document.createElement("div"); btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      for (const v of [0, 50, 100, 255]) { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = `flex:1;min-width:60px;font-size:13px;padding:5px 6px;${l === v ? "border-color:#9aff7a;color:#9aff7a" : ""}`; x.textContent = `測試 ${v}`; x.onclick = () => { ENT.lv[id] = v; enchBody(); }; btns.append(x); }
      row.append(btns); b.append(row); continue;
    }
    if (!full) {
      const btns = document.createElement("div"); btns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      const P1 = enPlan(id, 1), P10 = enPlan(id, 10), PA = enPlan(id, max);
      const mk = (txt, P, n) => { const x = document.createElement("button"); x.className = "hubBtn"; x.style.cssText = "flex:1;min-width:90px;font-size:13px;padding:5px 6px"; x.textContent = txt; x.disabled = !P.n || ENB.busy; x.onclick = () => { if (!buyOk("ench:" + id + ":" + n, x, `💎${P.cost.toLocaleString()}`)) return; buy(id, n); }; return x; };   /* 跟永久升級一樣按兩次才買 */
      btns.append(mk(`+1　💎${enCost(l).toLocaleString()}`, P1, 1));
      if (P10.n > 1) btns.append(mk(`+${P10.n}　💎${P10.cost.toLocaleString()}`, P10, P10.n));
      if (PA.n > P10.n) btns.append(mk(`升到買不起 +${PA.n}　💎${PA.cost.toLocaleString()}`, PA, PA.n));
      row.append(btns);
    }
    b.append(row);
  }
  const ft = document.createElement("small"); ft.style.cssText = "display:block;color:#9aa0bc"; ft.textContent = `💎 現在有 ${Math.floor(meta.crystals).toLocaleString()} 結晶。鋒利只對近戰武器有效；保護是被打中時有機率整下擋掉。`; b.append(ft);
}// 12-13 主人：大廳附魔台（先放外觀）。黑曜石底座、紅布桌面、上面一本會飄的書，旁邊飄紫色符文
function armCanvas(set, slot, own, px = 4) { const c = document.createElement("canvas"); c.width = 12 * px + 2 * px; c.height = 10 * px + 2 * px; c.style.cssText = "image-rendering:pixelated;display:block;margin:2px auto 10px;filter:none;background:none;position:static"; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); g.imageSmoothingEnabled = false; drawArmIcon(g, set, slot, c.width / 2, c.height / 2 + px, px, !own); return c; }
function armBody(note = "") {
  const b = /** @type {HTMLElement} */ (HUB.modal.querySelector(".hubBody")); b.innerHTML = ""; const A = DATA.gear, w = armWear(), cnt = armCounts(w);
  const msg = document.createElement("div"); msg.style.cssText = "font-size:13px;color:#ffb0b0;min-height:16px;margin:0 0 6px"; msg.textContent = note;
  { const hid = !!meta.armHide, hb = document.createElement("button"); hb.className = "hubBtn"; hb.style.margin = "0 0 8px"; hb.textContent = hid ? "👁 盔甲外觀：隱藏中（點一下顯示）" : "👁 盔甲外觀：顯示中（點一下隱藏）";   /* 12-13 主人：可以隱藏盔甲樣式，效果照樣有 */
    const tip = document.createElement("small"); tip.style.cssText = "display:block;color:#9aa0bc;margin:-4px 0 8px"; tip.textContent = "隱藏只是看不到，穿在身上的效果照樣有。";
    hb.onclick = () => { if (ACC.on) { if (!ACC.ok) { armBody("⚠ 連不到進度伺服器，現在不能換。"); return; } api("set", { armHide: !hid }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => armBody("⚠ " + e.message)); return; } meta.armHide = !hid; saveNow(); SFX.pick(); hubRefresh(); };
    b.append(hb, tip); }
  const save = (nw) => { if (ACC.on) { if (!ACC.ok) { armBody("⚠ 連不到進度伺服器，現在不能換。"); return; } api("set", { wear: nw }).then(() => { SFX.pick(); hubRefresh(); }).catch((e) => armBody("⚠ " + e.message)); return; } meta.wear = nw; saveNow(); SFX.pick(); hubRefresh(); };
  for (const [sid, S] of Object.entries(A.sets)) {
    const box = document.createElement("div"); box.style.cssText = `border:2px solid ${S.dark};background:rgba(0,0,0,.25);padding:8px;margin-bottom:8px`;
    const h = document.createElement("div"); h.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;gap:8px;flex-wrap:wrap";
    const own = AR_SLOTS.filter((k) => armOwned(sid, k)).length;
    h.innerHTML = `<b style="color:${S.col};font-size:17px"></b><small style="color:#9aa0bc"></small>`; /** @type {any} */ (h.querySelector("b")).textContent = `${S.name}（${S.theme}）`; /** @type {any} */ (h.querySelector("small")).textContent = (S.mode?S.theme+" · ":"")+`第 ${S.floor} 大關的守護者掉落・已收集 ${own}/3`;
    const grid = document.createElement("div"); grid.className = "hubGrid"; grid.style.gridTemplateColumns = "repeat(3,1fr)";
    for (const k of AR_SLOTS) {
      const has = armOwned(sid, k), on = w[k] === sid, c = document.createElement("div"); c.className = "artC" + (has ? " own" : "") + (on ? " carry" : ""); if (on) c.style.cssText = `border-color:${S.col};box-shadow:inset 0 0 0 2px ${S.col}`;
      c.appendChild(armCanvas(sid, k, has)); const nm = document.createElement("b"); nm.style.color = has ? S.col : "#777"; nm.textContent = has ? S[k].name : `？？？（${A.slots[k]}）`;
      const ds = document.createElement("small"); ds.style.display = "block"; ds.textContent = has ? S[k].desc : (S.mode?S.theme+" · ":"")+`在第 ${S.floor} 大關打倒守護者有機會掉落`;
      const st = document.createElement("small"); st.style.cssText = "display:block;margin-top:4px;color:" + (on ? "#7affc8" : "#c9b880"); st.textContent = !has ? "" : on ? `✔ 穿著（點一下脫下）` : `點一下穿上（${A.slots[k]}）`;
      c.append(nm, ds, st); if (has) c.onclick = () => { const nw = { ...(meta.wear || {}) }; for (const s of AR_SLOTS) if (!w[s]) delete nw[s]; if (on) delete nw[k]; else nw[k] = sid; save(nw); };
      else c.style.cursor = "default";
      grid.appendChild(c);
    }
    const bon = document.createElement("div"); bon.style.cssText = "font-size:12px;line-height:1.6;margin-top:6px";
    for (const [need, txt] of [[2, S.two], [3, S.three]]) { const d = document.createElement("div"); const ok = (cnt[sid] ?? 0) >= need; d.style.color = ok ? S.col : "#7a7890"; d.textContent = `${ok ? "✔" : "・"} 穿 ${need} 件：${txt}`; bon.appendChild(d); }
    box.append(h, grid, bon); b.appendChild(box);
  }
  const foot = document.createElement("div"); foot.className = "shopF"; foot.textContent = "每個部位只能穿一件，可以不同套混搭。第一次打倒該大關的守護者一定掉一件，之後每次有機會再掉（究極簡單機率很低）。每日挑戰不會穿盔甲；連線時每個人穿自己的。";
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
  const st = document.createElement("div"); st.style.cssText = "font-size:15px;margin:4px 0"; st.textContent = cur ? "✔ 使用中" : own ? "已擁有" : `💎 ${c.price}`; st.style.color = cur ? "#7affc8" : own ? "#c8c8d8" : "#7ae8ff";
  const btn = document.createElement("button"); btn.className = "hubBtn big"; const msg = document.createElement("div"); msg.style.cssText = "font-size:12px;color:#ffb0b0;margin-top:4px";
  if (cur) { btn.textContent = "✔ 目前使用這個職業"; btn.disabled = true; }
  else if (own) { btn.textContent = "選擇這個職業"; btn.onclick = () => { if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能切換。"; return; } accDo("buy", { kind: "char", id: k }, false); return; } meta.char = k; saveNow(); SFX.pick(); hubRefresh(); }; }
  else { const arm = HUB.buyArm === "ch:" + k; btn.textContent = arm ? `確定花 💎${c.price} 購買？` : `💎 ${c.price} 購買並使用`; if (arm) btn.classList.add("warn");
    btn.onclick = () => { if (meta.crystals < c.price) { msg.textContent = `結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${Math.floor(meta.crystals)}）`; return; } if (!arm) { HUB.buyArm = "ch:" + k; charBody(); return; } HUB.buyArm = "";
      if (ACC.on) { if (!ACC.ok) { msg.textContent = "⚠ 連不到進度伺服器，現在不能購買。"; return; } accDo("buy", { kind: "char", id: k }, true); return; }
      meta.crystals -= c.price; meta.chars = { ...(meta.chars || {}), [k]: true }; meta.char = k; saveNow(); SFX.pick(); hubRefresh(); }; }
  card.append(cv2, h, st, p, btn, msg);
  let sx = null; card.addEventListener("pointerdown", (e) => { sx = e.clientX; }); card.addEventListener("pointerup", (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 40) { HUB.ci += e.clientX < sx ? 1 : -1; HUB.buyArm = ""; charBody(); } sx = null; });
  wrap.append(L, card, R); b.appendChild(wrap);
  const dots = document.createElement("div"); dots.className = "chDots"; dots.innerHTML = ks.map((_, i) => `<i class="${i === HUB.ci ? "on" : ""}"></i>`).join(""); b.appendChild(dots);
}
addEventListener("keydown", (e) => { if (!HUB.modal || HUB.modal.dataset.k !== "char") return; if (e.key === "ArrowLeft") { HUB.ci--; HUB.buyArm = ""; charBody(); } if (e.key === "ArrowRight") { HUB.ci++; HUB.buyArm = ""; charBody(); } });

export { modal, hubToast, farmOpen, diffAsk, glow, hubActive, hubDraw, hubOnState, hubOpen, hubRefresh, hubTick };
