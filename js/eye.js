/* eye.js — builds the particle eye: sclera, petal-stroke iris, pupil, lashes.
   Particles carry meta {lx,ly,kind} so blink/pupil-follow can be applied live. */

function buildEye(cx, cy, scale, dens) {
  dens = dens === undefined ? 1 : dens;
  const parts = [];
  const W = Math.min(G.cols * 0.46, 46) * scale;   // eye width in cells
  const H = W * 0.46;                                // eye height
  const rx = W / 2, ry = H / 2;
  const ir = H * 0.44;                               // iris radius
  const prx = ir * 0.4, pry = ir * 0.48;             // pupil radii
  const rnd = mulberry(777);

  const add = (lx, ly, kind, ch, c, extra) => {
    parts.push({
      x: cx + lx, y: cy + ly, ch, c,
      meta: Object.assign({ lx, ly, kind }, extra || {}),
      seed: rnd() * 1000,
    });
  };

  // ---- sclera: fill ellipse outside iris ----
  let guard = 0;
  const scleraN = Math.round(2400 * dens);
  while (parts.length < scleraN && guard++ < 30000 * dens + 5000) {
    const x = (rnd() * 2 - 1) * rx;
    const y = (rnd() * 2 - 1) * ry;
    const e = (x / rx) ** 2 + (y / ry) ** 2;
    if (e > 1) continue;
    const irE = (x / ir) ** 2 + (y / (ir * 1.02)) ** 2;
    if (irE < 1.15) continue;
    const edge = Math.sqrt(e);
    const shade = clamp(0.75 - y / ry * 0.25 + rnd() * 0.15, 0, 1);
    const ch = edge > 0.92 ? "':;"[(rnd() * 3) | 0] : rampChar(0.55 + shade * 0.3);
    const c = mixRgb([226, 228, 245], [150, 160, 205], edge * 0.7 + (1 - shade) * 0.2);
    add(x, y, "sclera", ch, c, { a: rnd() });
  }

  // ---- veins: a few faint red curves across sclera ----
  for (let v = 0; v < Math.max(2, Math.round(5 * dens)); v++) {
    const y0 = (rnd() * 2 - 1) * ry * 0.6;
    const dir = rnd() > 0.5 ? 1 : -1;
    for (let i = 0; i < 22; i++) {
      const u = i / 22;
      const x = lerp(-rx * 0.85, rx * 0.85, u) * dir;
      const y = y0 + Math.sin(u * Math.PI * 2 + v) * ry * 0.18 + u * ry * 0.2 * dir;
      if ((x / rx) ** 2 + (y / ry) ** 2 < 1 && (x / ir) ** 2 + (y / ir) ** 2 > 1.1) {
        add(x, y, "vein", ".", [205, 95, 115], { a: 0.5 });
      }
    }
  }

  // ---- iris: petal-stroke striations ----
  const N_PETALS = 42;
  const irisCount = Math.round(2400 * dens);
  for (let i = 0; i < irisCount; i++) {
    const f = Math.sqrt(rnd());                       // uniform in disc
    const th = rnd() * Math.PI * 2;
    const stroke = Math.pow(0.5 + 0.5 * Math.sin(th * N_PETALS + Math.sin(th * 3) * 2), 2.2);
    const rad = lerp(prx * 1.25, ir, f);
    const wob = 1 + (stroke - 0.5) * 0.28;
    const x = Math.cos(th) * rad * wob;
    const y = Math.sin(th) * rad * wob * 0.96;
    // pupil region: leave dark
    if ((x / prx) ** 2 + (y / pry) ** 2 < 1) continue;
    const t = f;                                       // 0 inner -> 1 outer
    const c = mixRgb([255, 205, 110], [168, 45, 95], Math.pow(t, 0.8));
    const c2 = mixRgb(c, [90, 15, 45], stroke * 0.45);
    const ch = stroke > 0.72 ? rampChar(0.75) : rampChar(0.35 + t * 0.4);
    add(x, y, "iris", ch, c2, { th, f, stroke });
  }

  // ---- limbal ring (dark iris edge) ----
  for (let i = 0; i < Math.round(220 * dens); i++) {
    const th = (i / Math.round(220 * dens)) * Math.PI * 2;
    const rad = ir * (0.97 + rnd() * 0.05);
    add(Math.cos(th) * rad, Math.sin(th) * rad * 0.96, "limbal", "'", [60, 10, 30], { th });
  }

  // ---- pupil: dark, sparse ----
  for (let i = 0; i < Math.round(380 * dens); i++) {
    const x = (rnd() * 2 - 1) * prx;
    const y = (rnd() * 2 - 1) * pry;
    if ((x / prx) ** 2 + (y / pry) ** 2 > 1) continue;
    add(x, y, "pupil", rnd() > 0.6 ? "." : " ", [10, 4, 14], { a: rnd() });
  }

  // ---- catchlights ----
  for (let i = 0; i < Math.round(26 * dens); i++) {
    const x = -prx * 0.4 + rnd() * prx * 0.8;
    const y = -pry * 0.5 + rnd() * pry * 0.6;
    add(x, y, "spark", "+*"[i % 2], [255, 250, 235], { a: 0.9 });
  }

  // ---- upper lashes ----
  const lashN = Math.max(14, Math.round(26 * dens));
  for (let i = 0; i < lashN; i++) {
    const u = i / (lashN - 1);
    const x = lerp(-rx * 0.95, rx * 0.95, u);
    const lidY = -ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
    const len = (0.8 + Math.sin(u * Math.PI) * 1.6) * (u > 0.5 && u < 0.8 ? 1.6 : 1);
    for (let j = 0; j <= len; j++) {
      const v = j / len;
      add(x + v * 0.4, lidY - v * v * (1.2 + len * 0.4) - v * 0.3,
        "lash", j === len ? "'" : ".", [35, 18, 45], { a: 1 - v * 0.5 });
    }
  }
  // lower lid hint
  for (let i = 0; i < Math.round(60 * dens); i++) {
    const u = i / Math.round(60 * dens);
    const x = lerp(-rx * 0.9, rx * 0.9, u);
    const lidY = ry * 0.92 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
    add(x, lidY + rnd() * 0.5, "lid", ".", [120, 110, 150], { a: 0.4 });
  }

  return { parts, W, H, rx, ry, ir, prx, pry, cx, cy };
}

/* Blink + pupil controller */
const eyeState = {
  openness: 1,
  nextBlink: 4,
  blinkT: -1,          // -1 idle, else 0..1
  pupilTX: 0, pupilTY: 0,
  pupilX: 0, pupilY: 0,
};

function eyeUpdate(dt, mouseX, mouseY, eyeCx, eyeCy) {
  const s = eyeState;
  s.nextBlink -= dt;
  if (s.nextBlink <= 0 && s.blinkT < 0) { s.blinkT = 0; s.nextBlink = 3.5 + Math.random() * 5; }
  if (s.blinkT >= 0) {
    s.blinkT += dt / 0.38;
    if (s.blinkT >= 1) { s.blinkT = -1; s.openness = 1; }
    else s.openness = 1 - Math.sin(s.blinkT * Math.PI) * 0.92;
  }
  // pupil eases toward mouse
  const dx = mouseX - eyeCx, dy = mouseY - eyeCy;
  const d = Math.hypot(dx, dy) || 1;
  const maxP = G.cols * 0.045;
  const k = clamp(d / (G.cols * 0.4), 0, 1);
  s.pupilTX = (dx / d) * maxP * k;
  s.pupilTY = (dy / d) * maxP * k * 0.5;
  s.pupilX = lerp(s.pupilX, s.pupilTX, 1 - Math.pow(0.001, dt));
  s.pupilY = lerp(s.pupilY, s.pupilTY, 1 - Math.pow(0.001, dt));
}

/* apply eye transforms to a particle with meta */
function eyeTransform(p, eye) {
  const m = p.meta;
  const open = eyeState.openness;
  let ox = 0, oy = 0;
  if (m.kind === "pupil" || m.kind === "spark") {
    ox = eyeState.pupilX; oy = eyeState.pupilY * 0.8;
  } else if (m.kind === "iris" || m.kind === "limbal") {
    ox = eyeState.pupilX * 0.25; oy = eyeState.pupilY * 0.2;
  }
  const sway = Math.sin(G.time * 0.7 + p.seed) * 0.12;
  return [
    eye.cx + m.lx * (1 + sway * 0.02) + ox,
    eye.cy + m.ly * open + oy,
  ];
}
