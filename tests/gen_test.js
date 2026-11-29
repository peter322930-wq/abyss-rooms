// node tests/gen_test.js  - floor generator invariants over many seeds
const GEN = require("../gen.js"), DATA = require("../data.js");
let fails = 0, floors = 0, maxAttempts = 0;
const fail = (m) => { if (fails++ < 10) console.log("FAIL " + m); };
for (let seed = 1; seed <= 2000; seed++) for (const fno of [1, 2, 3]) {
  const f = GEN.floor(seed, fno, DATA.floors[fno].rooms); floors++; maxAttempts = Math.max(maxAttempts, f.attempts);
  const rooms = [...f.values()], by = (t) => rooms.filter((r) => r.type === t);
  if (by("start").length !== 1 || by("boss").length !== 1 || by("shop").length !== 1 || by("treasure").length < 1) fail(`seed ${seed} f${fno}: special rooms ${JSON.stringify(rooms.map((r) => r.type))}`);
  const [lo, hi] = DATA.floors[fno].rooms; if (rooms.length < lo || rooms.length > hi) fail(`seed ${seed} f${fno}: ${rooms.length} rooms`);
  for (const r of rooms) {
    if (r.dist === undefined) fail(`seed ${seed} f${fno}: unreachable room`);
    for (const d of Object.keys(r.doors)) { const [dx, dy] = GEN.DIRS[d], o = f.get(GEN.key(r.x + dx, r.y + dy)); if (!o || !o.doors[GEN.OPP[d]]) fail(`seed ${seed}: one-way door`); }
    if (["boss", "shop", "treasure"].includes(r.type) && Object.keys(r.doors).length !== 1) fail(`seed ${seed}: special room not a dead end`);
  }
  const boss = by("boss")[0], ends = rooms.filter((r) => r.type !== "start" && Object.keys(r.doors).length === 1);
  if (ends.some((e) => e.dist > boss.dist)) fail(`seed ${seed}: boss is not the farthest dead end`);
  if (boss.dist < 3) fail(`seed ${seed}: boss too close`);
  // every room interior: all doors reachable from each other (crates count as passable - they can be shot)
  for (const r of rooms) {
    const g = GEN.roomGrid(r.layout, r.doors, DATA.floors[fno].trap, r.seed, r.type), seen = new Set(), q = [[10, 6]];
    if (g[6][10] !== 0) { fail(`seed ${seed}: room centre blocked`); continue; }
    while (q.length) { const [x, y] = q.pop(); const k = x + "," + y; if (seen.has(k)) continue; seen.add(k); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < GEN.RW && ny < GEN.RH && (g[ny][nx] === 0 || g[ny][nx] === 2 || g[ny][nx] === 4 || g[ny][nx] === 5)) q.push([nx, ny]); } }
    const doorTile = { n: [9, 0], s: [9, 11], w: [0, 5], e: [19, 5] };
    for (const d of Object.keys(r.doors)) if (!seen.has(doorTile[d].join(","))) fail(`seed ${seed}: door ${d} unreachable in layout ${r.layout}`);
  }
}
// traps exist on stages 2 and 3, never on stage 1
for (const [fno, v] of [[1, 0], [2, 4], [3, 5]]) { let n = 0; for (let seed = 1; seed <= 200; seed++) for (const r of GEN.floor(seed, fno, DATA.floors[fno].rooms).values()) { const g = GEN.roomGrid(r.layout, r.doors, DATA.floors[fno].trap, r.seed, r.type); for (const row of g) for (const c of row) if (c === 4 || c === 5) { n++; if (c !== v) fail(`stage ${fno} has trap ${c}`); } } if ((v === 0) !== (n === 0)) fail(`stage ${fno} trap tiles ${n}`); console.log(`stage ${fno}: ${n} trap tiles in 200 floors`); }
// same seed -> same floor
const a = JSON.stringify([...GEN.floor(42, 2, [10, 12]).values()]), b = JSON.stringify([...GEN.floor(42, 2, [10, 12]).values()]);
if (a !== b) fail("not deterministic");
// deck: over one full cycle every entry appears exactly its weight
const r = GEN.rng(7), d = GEN.deck({ a: 3, b: 2, c: 1 }), cnt = {};
for (let i = 0; i < 6; i++) { const k = d.draw(r); cnt[k] = (cnt[k] ?? 0) + 1; }
if (cnt.a !== 3 || cnt.b !== 2 || cnt.c !== 1) fail("deck cycle " + JSON.stringify(cnt));
console.log(`${floors} floors checked, worst attempts ${maxAttempts}`);
console.log(fails ? `${fails} FAILED` : "ALL PASSED");
process.exit(fails ? 1 : 0);
