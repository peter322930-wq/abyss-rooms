import { G } from './00_setup.js';
// ---------------------------------------------------------------- audio (tiny synth)
let AC = null; G.muted = false;
function beep(f, d = 0.06, type = "square", vol = 0.05, slide = 0) {
  if (G.muted) return; try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), AC.currentTime + d);
    g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch { }
}
const SFX = { shoot: () => beep(660, 0.04, "square", 0.025, -200), hit: () => beep(220, 0.05, "sawtooth", 0.04, -80), boom: () => beep(90, 0.25, "sawtooth", 0.08, -60),
  coin: () => beep(1200, 0.05, "triangle", 0.04, 300), hurt: () => beep(140, 0.2, "square", 0.08, -60), pick: () => beep(520, 0.15, "triangle", 0.06, 400), door: () => beep(300, 0.1, "triangle", 0.05, 100) };

export { SFX, beep };
