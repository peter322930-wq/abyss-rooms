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
function move(o, dx, dy, mode) {
  let hitW = false;
  if (!hits(o.x + dx, o.y, o.r, mode)) o.x += dx; else hitW = true;
  if (!hits(o.x, o.y + dy, o.r, mode)) o.y += dy; else hitW = true;
  return hitW;
}
function los(a, b) { const n = Math.ceil(dist(a, b) / 16); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; const v = tileAt(x, y); if (v === 1 || v === 2) return false; } return true; }

// ---------------------------------------------------------------- combat
export { hits, isDoorTile, los, move, solidAt };
