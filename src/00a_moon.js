import { CTRL, G, clamp, cx, isTouch } from './00_setup.js';
import { here } from './04_run.js';
import { outsideView } from './14a_draw_world.js';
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
  document.documentElement.dataset.bloom = G.bloomK ? "on" : "off";
  document.documentElement.style.setProperty("--bloom-power", String(G.bloomK));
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
  const lamp = ["", "255,176,57", "112,218,255", "255,94,36", "169,131,255"][floor] || "255,188,95";
  cx.save(); cx.globalCompositeOperation = "lighter";
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0 || !e.boss || outsideView(e.x, e.y, e.r * 2)) continue;
    moonGlow(e.x, e.y - e.r * .93, e.r * .72, lamp, .72);
    moonGlow(e.x, e.y - e.r * .15, e.r * 1.2, lamp, .28);
  }
  for (const p of G.PL) if (p.hp > 0 && here(p) && p.recoil > 0 && !CTRL.dimFlash) {
    moonGlow(p.x + 29 * Math.cos(p.aim), p.y + 29 * Math.sin(p.aim), 26, "255,181,52", Math.min(.9, p.recoil * .22));
  }
  cx.restore();
}
export { courtLightPass, moonGlow, syncVisualSettings };
