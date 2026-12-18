import { G, RH, RW, T, clamp, dist } from './00_setup.js';
import { anomPost } from './04x_anomaly.js';
import { locked } from './05_rooms.js';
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
export { distSq, hitCircle, hits, iceAt, isDoorTile, los, move, solidAt, unstick };
