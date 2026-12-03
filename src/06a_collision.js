import { G, RH, RW, T, clamp, dist } from './00_setup.js';
import { locked } from './05_rooms.js';
// ---------------------------------------------------------------- collision
function tileAt(x, y) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= RW || ty >= RH) return 1; return G.room.grid[ty][tx]; }
function isDoorTile(tx, ty) { return (ty === 0 || ty === RH - 1) && (tx === 9 || tx === 10) || (tx === 0 || tx === RW - 1) && (ty === 5 || ty === 6); }
function solidAt(tx, ty, mode) {
  if (tx < 0 || ty < 0 || tx >= RW || ty >= RH) return mode !== "player";   // the player may step into the doorway edge
  const v = G.room.grid[ty][tx];
  if (v === 0 && isDoorTile(tx, ty) && (mode !== "player" || locked())) return true;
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
function move(o, dx, dy, mode) {
  if (mode === "player" && hits(o.x, o.y, o.r, mode)) unstick(o, mode);
  let hitW = false;
  if (!hits(o.x + dx, o.y, o.r, mode)) o.x += dx; else hitW = true;
  if (!hits(o.x, o.y + dy, o.r, mode)) o.y += dy; else hitW = true;
  return hitW;
}function los(a, b) { const n = Math.ceil(dist(a, b) / 16); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; const v = tileAt(x, y); if (v === 1 || v === 2) return false; } return true; }

// ---------------------------------------------------------------- combat
export { hits, isDoorTile, los, move, solidAt };
