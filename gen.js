// 深淵房間 - seeded RNG, floor generator, drop decks, room layouts. Pure functions (node tests: tests/gen_test.js).
// Floor layout = room-grid method (idea from witchblast, GPL - mechanism only, our own code): grow a grid of rooms from the
// start, then give the dead ends their jobs: the farthest one is the boss, the others treasure / shop. A floor that cannot
// host every special room is thrown away and generated again.
// Drops use "decks" (idea from Shattered Pixel Dungeon): each draw lowers that entry's weight, the deck refills when empty.
const GEN = (() => {
  function rng(seed) {   // mulberry32
    let a = seed >>> 0;
    const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.int = (n) => Math.floor(r() * n);
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.range = (a2, b) => a2 + r() * (b - a2);
    r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    return r;
  }
  const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  const OPP = { n: "s", s: "n", e: "w", w: "e" };
  const W = 9, H = 9;
  const key = (x, y) => x + "," + y;

  function tryFloor(r, nRooms) {
    const cells = new Map(), sx = 4, sy = 4;
    cells.set(key(sx, sy), { x: sx, y: sy, type: "start" });
    const nb = (x, y) => Object.values(DIRS).filter(([dx, dy]) => cells.has(key(x + dx, y + dy))).length;
    let guard = 0;
    while (cells.size < nRooms && guard++ < 2000) {
      const from = r.pick([...cells.values()]);
      const [dx, dy] = r.pick(Object.values(DIRS)), x = from.x + dx, y = from.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H || cells.has(key(x, y))) continue;
      if (nb(x, y) > 1) continue;                 // no loops: every new room touches exactly one room
      if (r() < 0.5 && nb(from.x, from.y) >= 3) continue;   // keep it branchy, not a blob
      cells.set(key(x, y), { x, y, type: "normal" });
    }
    if (cells.size < nRooms) return null;
    // distances from the start (BFS)
    const dist = new Map([[key(sx, sy), 0]]), q = [[sx, sy]];
    while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of Object.values(DIRS)) { const k = key(x + dx, y + dy); if (cells.has(k) && !dist.has(k)) { dist.set(k, dist.get(key(x, y)) + 1); q.push([x + dx, y + dy]); } } }
    for (const c of cells.values()) {
      c.dist = dist.get(key(c.x, c.y));
      c.doors = {}; for (const [d, [dx, dy]] of Object.entries(DIRS)) if (cells.has(key(c.x + dx, c.y + dy))) c.doors[d] = true;
    }
    const ends = [...cells.values()].filter((c) => c.type !== "start" && Object.keys(c.doors).length === 1);
    if (ends.length < 3) return null;             // boss + treasure + shop need three dead ends
    ends.sort((a, b) => b.dist - a.dist);
    if (ends[0].dist < 3) return null;            // the boss must be a few rooms away
    ends[0].type = "boss";
    const rest = r.shuffle(ends.slice(1));
    rest[0].type = "treasure"; rest[1].type = "shop";
    if (rest[2] && r() < 0.6) rest[2].type = "treasure";
    return cells;
  }
  function floor(seed, floorNo, range) {
    const r = rng(seed * 31 + floorNo * 7919);
    for (let attempt = 0; attempt < 500; attempt++) {
      const n = range[0] + r.int(range[1] - range[0] + 1);
      const f = tryFloor(r, n);
      if (f) { f.attempts = attempt + 1; for (const c of f.values()) { c.seed = Math.floor(r() * 1e9); c.layout = c.type === "normal" ? r.int(LAYOUTS.length) : 0; } return f; }
    }
    throw new Error("floor generation failed");
  }

  // ---- drop decks
  function deck(weights) {   // weights: { id: w }
    const base = { ...weights }; let cur = { ...weights };
    return {
      draw(r, exclude = []) {
        let ids = Object.keys(cur).filter((k) => cur[k] > 0 && !exclude.includes(k));
        if (!ids.length) { cur = { ...base }; ids = Object.keys(cur).filter((k) => !exclude.includes(k)); if (!ids.length) return null; }
        const tot = ids.reduce((s, k) => s + cur[k], 0); let x = r() * tot;
        for (const k of ids) { x -= cur[k]; if (x <= 0) { cur[k] = Math.max(0, cur[k] - 1); return k; } }
        return ids[ids.length - 1];
      },
      state: () => ({ ...cur }),
      load(c) { cur = { ...base, ...(c || {}) }; },   // 11-29 run save
    };
  }

  // ---- room interiors: 20 x 12 tiles, border = wall, doors at the middle of each side. 0 floor, 1 wall, 2 crate (breakable), 3 pit, 6 boss-room cover
  const RW = 20, RH = 12;
  const LAYOUTS = [
    () => [],                                                                     // open hall
    () => [[4, 3, 1], [15, 3, 1], [4, 8, 1], [15, 8, 1]],                         // four pillars
    () => [[8, 5, 1], [9, 5, 1], [10, 5, 1], [11, 5, 1], [8, 6, 1], [11, 6, 1]],  // centre block with a gap
    () => { const o = []; for (let x = 3; x <= 6; x++) o.push([x, 3, 2], [RW - 1 - x, 8, 2]); return o; },   // crate rows
    () => [[5, 4, 3], [6, 4, 3], [5, 7, 3], [6, 7, 3], [13, 4, 3], [14, 4, 3], [13, 7, 3], [14, 7, 3], [7, 2, 6], [12, 2, 6], [7, 9, 6], [12, 9, 6]],   // pits（12-05 主人：有洞也要有掩體 → 四個角加掩體，擋人也擋子彈；避開門口走道 x9～10）
    () => { const o = []; for (let y = 2; y <= 4; y++) o.push([6, y, 1], [13, y, 1]); for (let y = 7; y <= 9; y++) o.push([6, y, 1], [13, y, 1]); return o; },   // pillars lanes
    () => [[3, 2, 2], [16, 2, 2], [3, 9, 2], [16, 9, 2], [9, 3, 2], [10, 8, 2], [6, 6, 1], [13, 5, 1]],   // scattered
  ];
  // 11-29: stage traps. 4 = frost floor (slows), 5 = lava vent (turns to lava every 5 s). Patches avoid the door corridors and the room centre.
  function addTraps(g, kind, seed, big) {
    const r = rng(seed + 77), v = kind === "frost" ? 4 : 5, keep = new Set();
    for (let y = 4; y <= 7; y++) for (let x = 8; x <= 11; x++) keep.add(x + "," + y);   // centre (spawn / chest / portal)
    for (let k = 0; k <= 4; k++) { keep.add((RW / 2 - 1) + "," + k); keep.add((RW / 2) + "," + k); keep.add((RW / 2 - 1) + "," + (RH - 1 - k)); keep.add((RW / 2) + "," + (RH - 1 - k)); keep.add(k + "," + (RH / 2 - 1)); keep.add(k + "," + (RH / 2)); keep.add((RW - 1 - k) + "," + (RH / 2 - 1)); keep.add((RW - 1 - k) + "," + (RH / 2)); }
    const patches = (big ? 6 : 3) + r.int(3);
    for (let p = 0; p < patches; p++) {
      const cx = 2 + r.int(RW - 4), cy = 2 + r.int(RH - 4), shape = r.int(3);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (shape === 0 && Math.abs(dx) + Math.abs(dy) > 2) continue;   // diamond
        if (shape === 1 && dy !== 0 && Math.abs(dx) > 1) continue;      // plus-ish bar
        if (shape === 2 && r() < 0.35) continue;                          // ragged blob
        const x = cx + dx, y = cy + dy;
        if (x < 1 || y < 1 || x > RW - 2 || y > RH - 2 || keep.has(x + "," + y) || g[y][x] !== 0) continue;
        g[y][x] = v;
      }
    }
    return g;
  }
  // 12-04 主人：Boss 房放 1～3 個掩體（打不壞的牆，擋子彈）。只放在四個角落區，避開中央（Boss 出生點）和門口走道。
  const COVER_SLOTS = [
    [[4, 3], [5, 3]], [[14, 3], [15, 3]], [[4, 8], [5, 8]], [[14, 8], [15, 8]],          // 橫的
    [[5, 3], [5, 4]], [[14, 3], [14, 4]], [[5, 7], [5, 8]], [[14, 7], [14, 8]],          // 直的（同一角落二選一）
  ];
  function addCovers(g, seed) {
    const r = rng(seed + 313), n = 1 + r.int(3), corners = [0, 1, 2, 3];
    for (let i = corners.length - 1; i > 0; i--) { const j = r.int(i + 1); [corners[i], corners[j]] = [corners[j], corners[i]]; }
    for (const c of corners.slice(0, n)) for (const [x, y] of COVER_SLOTS[c + (r() < 0.5 ? 0 : 4)]) if (g[y][x] === 0) g[y][x] = 6;   // 6 = 掩體：跟牆一樣擋人，而且任何子彈（含穿牆彈、貫穿雷射、Boss 光束）都擋
    return g;
  }
  function roomGrid(layout, doors, trap, seed, type) {
    const g = []; for (let y = 0; y < RH; y++) { g.push([]); for (let x = 0; x < RW; x++) g[y].push(x === 0 || y === 0 || x === RW - 1 || y === RH - 1 ? 1 : 0); }
    for (const [x, y, t] of LAYOUTS[layout]()) g[y][x] = t;
    // doors: two tiles wide, and keep a 3-tile corridor inward clear
    const mx = RW / 2, my = RH / 2;
    const door = { n: [[mx - 1, 0], [mx, 0]], s: [[mx - 1, RH - 1], [mx, RH - 1]], w: [[0, my - 1], [0, my]], e: [[RW - 1, my - 1], [RW - 1, my]] };
    for (const [d, tiles] of Object.entries(door)) if (doors[d]) for (const [x, y] of tiles) {
      g[y][x] = 0;
      for (let k = 1; k <= 3; k++) { const ix = d === "w" ? x + k : d === "e" ? x - k : x, iy = d === "n" ? y + k : d === "s" ? y - k : y; if (g[iy][ix] !== 0) g[iy][ix] = 0; }
    }
    if (type === "boss" && seed !== undefined) addCovers(g, seed);
    if (trap && seed !== undefined && type !== "start" && type !== "shop" && type !== "treasure") addTraps(g, trap, seed, type === "boss");
    return g;
  }
  return { rng, floor, deck, roomGrid, LAYOUTS, RW, RH, DIRS, OPP, key };
})();
if (typeof module !== "undefined") module.exports = GEN;
