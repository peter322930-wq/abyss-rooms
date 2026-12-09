// 12-09 幽幽之王實打測試用的機器人（只在本機 file:// 的 index.html 裡用 chrome-devtools 載入；不進正式版、不進 test_all）。
// 跟 test_bot.html 的差別：不無敵、不偷扣王的血，真的用按鍵移動／翻滾／開槍，被打到會扣血、會死。
// 用法：載入後 __gk.fight({ relics:[...], old:true|false, want:95 }) 打一場回傳結果；__gk.record(cfg, 秒數) 邊打邊存畫面。
(() => {
  const A = window.__abyss, T = 40, VW = GEN.RW * T, VH = GEN.RH * T;
  const CODE = { w: "KeyW", a: "KeyA", s: "KeyS", d: "KeyD", j: "KeyJ", " ": "Space" };
  const key = (k, down) => dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { key: k, code: CODE[k] }));
  function setup(cfg) {
    try { localStorage.removeItem("abyss_rooms_run_v1"); } catch { }
    for (const k of Object.keys(CODE)) key(k, false);
    A.startRun(false); A.setAuto(); A.R.diff = cfg.diff || "normal";
    const P = A.P; P.weapons = [cfg.weapon || "smg"]; P.wi = 0;
    for (const r of cfg.relics) A.giveRelic(r);
    A.enterFloor(3); A.clearRoom(); A.R.crystals = 20; A.floorDone();
    const b = [...document.querySelectorAll("#extractBody button")].find((x) => x.textContent.includes("幽幽之王")); if (!b) throw new Error("no ghost button, state=" + A.state);
    b.click();
    const gk = A.enemies.find((e) => e.ghost && !e.dead);
    if (cfg.old) gk.orbitE = gk.scopeE = gk.knuckleE = gk.lastE = 0;   // 舊版行為：這四個不吸
    P.hp = P.maxHp; P.inv = 0;
    key("j", true);
    return gk;
  }
  function botStep(gk, cfg, S) {
    const P = A.P; let fx = 0, fy = 0, danger = 0;
    for (const b of A.bullets) {
      if (b.own !== "e") continue;
      for (const t of [0, 0.12, 0.26]) {
        const dx = P.x - (b.x + b.vx * t), dy = P.y - (b.y + b.vy * t), d = Math.hypot(dx, dy) || 1;
        if (d < 76) { const w = (76 - d) / 76 * (t === 0 ? 1.6 : 1); fx += dx / d * w * 2.2; fy += dy / d * w * 2.2; if (d < 20 + (b.r || 6)) danger = Math.max(danger, 1 - t * 2); }
      }
    }
    const bx = P.x - gk.x, by = P.y - gk.y, D = Math.hypot(bx, by) || 1, ux = bx / D, uy = by / D;
    const rad = Math.max(-1, Math.min(1, (cfg.want - D) / 50)); fx += ux * rad * 1.4; fy += uy * rad * 1.4;
    S.strafeT -= 1 / 60; if (S.strafeT <= 0) { S.strafeT = 1.5 + Math.random() * 2.5; S.dir *= Math.random() < 0.5 ? -1 : 1; }
    fx += -uy * 0.55 * S.dir; fy += ux * 0.55 * S.dir;
    const m = 70; if (P.x < T + m) fx += (T + m - P.x) / 20; if (P.x > VW - T - m) fx -= (P.x - (VW - T - m)) / 20; if (P.y < T + m) fy += (T + m - P.y) / 20; if (P.y > VH - T - m) fy -= (P.y - (VH - T - m)) / 20;
    key("a", fx < -0.25); key("d", fx > 0.25); key("w", fy < -0.25); key("s", fy > 0.25);
    if (danger > 0.6 && (P.rollCdT ?? 0) <= 0 && P.rollT <= 0) { key(" ", true); key(" ", false); S.rolls++; }
  }
  function fight(cfg, onFrame) {
    const gk = setup(cfg), S = { strafeT: 0, dir: 1, rolls: 0 }, P0 = A.P, maxT = cfg.maxT || 240;
    let hits = 0, dmg = 0, steps = 0, last = P0.hp + (P0.shield || 0), minD = 1e9, sumD = 0;
    const hp0 = P0.hp, sh0 = P0.shield || 0;
    for (; steps < maxT * 60; steps++) {
      if (A.state !== "play" || gk.dead || A.P.down) break;
      botStep(gk, cfg, S); A.step(1 / 60);
      const P = A.P, now = P.hp + (P.shield || 0); if (now < last) { hits++; dmg += last - now; } last = now;
      const D = Math.hypot(P.x - gk.x, P.y - gk.y); sumD += D; if (D < minD) minD = D;
      if (onFrame && onFrame(steps) === false) break;
    }
    for (const k of Object.keys(CODE)) key(k, false);
    return { win: !!gk.dead, dead: !!A.P.down || A.state === "over", t: Math.round(steps / 60), hits, dmg: Math.round(dmg * 10) / 10, hp0, sh0, bossLeft: Math.round(Math.max(0, gk.hp) / gk.maxHp * 100), avgD: Math.round(sumD / Math.max(1, steps)), rolls: S.rolls, stolen: !!A.R.stolen, absorbed: gk.absorbed.map(([k, n]) => k + (n > 1 ? "x" + n : "")).join(",") };
  }
  function record(cfg, sec, fromSec = 0, every = 3, w = 800) {
    const src = document.getElementById("game"), h = Math.round(w * src.height / src.width), cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c2 = cv.getContext("2d");
    const frames = []; window.__gkFrames = frames;
    const res = fight({ ...cfg, maxT: fromSec + sec }, (i) => { if (i >= fromSec * 60 && i % every === 0) { c2.drawImage(src, 0, 0, w, h); frames.push(cv.toDataURL("image/jpeg", 0.8).slice(23)); } });
    return { ...res, frames: frames.length, w, h };
  }
  window.__gk = { fight, record, setup };
})();
