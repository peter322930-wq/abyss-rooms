import { CTRL, G, VW, clamp, cx, isTouch } from './00_setup.js';
import { here } from './04_run.js';
import { outsideView } from './14a_draw_world.js';
import { stage } from './15_main.js';
// Load only the current biome. Retain two decoded plates for low-memory devices.
// The scene is decoration: no baked enemies, doors, barriers, hazards or projectiles.
const MOON_SCENES = ["", "garden", "frost", "forge", "dusk"];
const MOON_BG = new Map();
function moonPlateReady(stage) {
  if (!MOON_SCENES[stage]) return false;
  let im = MOON_BG.get(stage);
  if (!im) {
    im = new Image(); im.decoding = "async";
    im.src = "art/moon/" + MOON_SCENES[stage] + ".webp?v=202612181937";
    if (MOON_BG.size >= 2) MOON_BG.delete(MOON_BG.keys().next().value);
    MOON_BG.set(stage, im);
  }
  return im.complete && im.naturalWidth > 0;
}
function drawMoonPlate(ctx, stage, hub = false) {
  if (!moonPlateReady(stage)) return false;
  const im = MOON_BG.get(stage), w = im.naturalWidth, h = im.naturalHeight;
  // Fit the lintel above the first walkable row and keep the lower shoreline behind the threshold.
  const wall = Math.round(h * .23), edge = Math.round(h * .898), top = hub ? 92 : 74;
  ctx.save(); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(im, 0, 0, w, wall, 0, 0, VW, top);
  ctx.drawImage(im, 0, wall, w, edge - wall, 0, top, VW, 440 - top);
  ctx.drawImage(im, 0, edge, w, h - edge, 0, 440, VW, 40);
  if (!hub) {
    // Lightly veil decorative trim that overlaps the playable floor.
    ctx.fillStyle = "rgba(6,15,24,.25)";
    ctx.fillRect(40, 40, VW - 80, top - 40);
    ctx.fillStyle = "rgba(6,15,24,.13)";
    ctx.fillRect(40, top, 38, 440 - top); ctx.fillRect(VW - 78, top, 38, 440 - top);
  }
  ctx.restore(); return true;
}
const LAMP_POINTS = [
  [], [[145,46],[750,332]], [[111,50],[759,368],[314,28],[484,28]], [[70,48],[48,391],[754,391],[145,65],[656,65]], [[125,60],[764,359]]
];
function courtLamps(floor, hub = false) {
  if (!G.bloomK || !LAMP_POINTS[floor]) return;
  const phase = CTRL.dimFlash ? 0 : performance.now() / 660;
  const moon = ["", "255,208,93", "134,203,255", "255,113,24", "189,135,255"][floor];
  const lamp = floor === 4 ? "198,154,255" : floor === 3 ? "255,91,34" : "255,167,50";
  cx.save(); cx.globalCompositeOperation = "lighter";
  moonGlow(400, hub ? 42 : 35, 63, moon, .83);
  moonGlow(400, hub ? 45 : 36, 32, moon, .48);
  for (const [x,y] of LAMP_POINTS[floor]) {
    const py = hub && y < 80 ? y * 1.24 : y;
    moonGlow(x, py, 74, lamp, .56 + .06 * Math.sin(phase + x));
    moonGlow(x, py, 28, lamp, .79);
  }
  cx.restore();
}

// Moon Court. Device-only preferences never change collision, bullet count or timing.
function syncVisualSettings() {
  const tier = CTRL.quality === "low" || (CTRL.quality === "auto" && G.autoLow) ? 0 :
    CTRL.quality === "balanced" || (CTRL.quality === "auto" && isTouch) ? 1 : 2;
  G.lowFx = tier === 0;
  G.visualTier = tier;
  const amount = Number.isFinite(CTRL.bloomPower) ? clamp(CTRL.bloomPower, 0, 100) : 65;
  const bloom = CTRL.bloom === "auto" ? tier > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches : CTRL.bloom === true;
  G.bloomK = bloom ? amount * 0.01 * (CTRL.dimFlash ? 0.6 : 1) : 0;
  G.particleTier = CTRL.particles === "low" ? 0 : CTRL.particles === "mid" ? 1 : CTRL.particles === "high" ? 2 : tier;
  G.particleCap = [120, 260, 450][G.particleTier];
  G.particleRate = [0.35, 0.68, 1][G.particleTier];
  G.maxPfx = [5, 14, 28][G.particleTier];
  const html = document.documentElement, mode = G.bloomK ? "on" : "off";
  if (html.dataset.bloom !== mode) html.dataset.bloom = mode;
  if (html.style.getPropertyValue("--bloom-power") !== String(G.bloomK)) html.style.setProperty("--bloom-power", String(G.bloomK));
}
// Selected emissive sources only. No full-frame readback, CPU blur or framebuffer copies.
// The cached two-scale kernels retain a sharp core. Disabled and 0% never request one.
const MOON_LIGHTS = new Map();
function moonKernel(rgb) {
  let c = MOON_LIGHTS.get(rgb);
  if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = 96;
  const g = c.getContext("2d"), k = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, a] of [[0, 1], [0.12, .89], [.25, .58], [.46, .26], [.68, .095], [1, 0]]) k.addColorStop(at, "rgba(" + rgb + "," + a + ")");
  g.fillStyle = k; g.fillRect(0, 0, 96, 96);
  if (MOON_LIGHTS.size >= 24) MOON_LIGHTS.clear();
  MOON_LIGHTS.set(rgb, c); return c;
}
function moonGlow(x, y, radius, rgb, alpha) {
  if (!G.bloomK || !(radius > 0) || !(alpha > 0)) return;
  const a = cx.globalAlpha;
  cx.globalAlpha = Math.min(1, a * G.bloomK * alpha);
  cx.drawImage(moonKernel(rgb), x - radius, y - radius, radius * 2, radius * 2);
  cx.globalAlpha = a;
}
function courtLightPass() {
  if (!G.bloomK) return;
  const floor = G.R.floor;
  const lamp = ["", "255,176,57", "112,218,255", "255,94,36", "169,131,255", "151,142,235"][floor] || "255,188,95";
  cx.save(); cx.globalCompositeOperation = "lighter";
  for (const e of G.enemies) {
    if (e.dead || e.projG || e.spawn > 0 || !e.boss || outsideView(e.x, e.y, e.r * 2)) continue;
    moonGlow(e.x, e.y - e.r * .93, e.r * .72, lamp, .72);
    moonGlow(e.x, e.y - e.r * .15, e.r * 1.2, lamp, .28);
  }
  for (const p of G.PL) if (p.hp > 0 && here(p) && p.recoil > 0 && !CTRL.dimFlash) {
    moonGlow(p.x + 29 * Math.cos(p.aim), p.y + 29 * Math.sin(p.aim), 26, "255,181,52", Math.min(.9, p.recoil * .22));
  }
  cx.restore();
}
export { courtLamps, courtLightPass, drawMoonPlate, moonGlow, moonPlateReady, syncVisualSettings };
