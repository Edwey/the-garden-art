/* flowers.js — 12 painterly ASCII flowers.
   Engine: petals are filled interiors of dense typographic flow-lines
   following vein curves, shaded by a virtual key light + rim light,
   layered back-to-front with fake ambient occlusion and subsurface glow.
   All coordinates are flower-local units; +y is "down" (toward stem). */

const FLOWERS = [];
function F(name, key, palette, emit) { FLOWERS.push({ name, key, palette, emit }); }

/* ---------- small math ---------- */
function P(x, y, ch, c, d, extra) {
  return Object.assign({ x, y, ch, c, d: d || 0, a: 1, front: false, mote: false }, extra || {});
}
function bez(B, C, T, u) {
  const v = 1 - u;
  return [
    v * v * B[0] + 2 * v * u * C[0] + u * u * T[0],
    v * v * B[1] + 2 * v * u * C[1] + u * u * T[1],
  ];
}
function bezTan(B, C, T, u) {
  const v = 1 - u;
  return [
    2 * v * (C[0] - B[0]) + 2 * u * (T[0] - C[0]),
    2 * v * (C[1] - B[1]) + 2 * u * (T[1] - C[1]),
  ];
}
function nrand(seed) { return mulberry(seed)(); }

/* ---------- THE PAINTERLY PETAL ----------
   B=base, C=control (curl), T=tip, w=half-width profile, mat=material.
   Fills interior on a (u along, v across) grid:
   - midrib crease (|v| small): dense dark glyphs
   - vein flow-lines at v = ±0.45: medium glyphs
   - value = key-light diffuse + rim at edges -> char ramp + color ramp
   - translucent edge: lighter, lower alpha
   Returns an approx ellipse for AO tests. */
function petalFill(parts, B, C, T, w, mat, opts) {
  opts = opts || {};
  const STEPS_U = opts.stepsU || 9;
  const STEPS_V = opts.stepsV || 4;
  const light = mat.light;                    // [lx,ly] direction TO light
  const cols = [hexRgb(mat.deep), hexRgb(mat.mid), hexRgb(mat.tip), hexRgb(mat.rim)];
  const front = !!opts.front;
  const seed = opts.seed || 1;
  const ell = { cx: (B[0] + 2 * C[0] + T[0]) / 4, cy: (B[1] + 2 * C[1] + T[1]) / 4,
    rx: Math.hypot(T[0] - B[0], T[1] - B[1]) * 0.55 + w,
    ry: Math.hypot(T[0] - B[0], T[1] - B[1]) * 0.3 + w * 0.6,
    rot: Math.atan2(T[1] - B[1], T[0] - B[0]), front };

  for (let i = 0; i <= STEPS_U; i++) {
    const u = i / STEPS_U;
    const [px, py] = bez(B, C, T, u);
    const [tx, ty] = bezTan(B, C, T, u);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl, ny = tx / tl;         // petal normal (2D)
    const width = w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.12)), 0.65) * (1 - u * 0.25);
    const facing = (nx * light[0] + ny * light[1]);

    for (let j = -STEPS_V; j <= STEPS_V; j++) {
      const v = j / STEPS_V;
      const off = v * width;
      const x = px + nx * off, y = py + ny * off;
      const edge = Math.abs(v);
      // lighting value
      let val = 0.42 + facing * 0.28 * (1 - edge * 0.5);
      val += Math.pow(1 - edge, 3) * 0.22;                    // rim light at curled edge
      val -= Math.pow(edge, 2) * 0.10;                        // crease shadow near edge fold
      if (Math.abs(v) < 0.22) val -= 0.14;                    // midrib crease AO
      if (Math.abs(Math.abs(v) - 0.5) < 0.2) val -= 0.06;     // side veins
      val += (nrand(seed * 131 + i * 17 + j * 7) - 0.5) * 0.12; // hand-painted grain
      val = clamp(val + (mat.vShift || 0), 0, 1);

      // color: deep -> mid -> tip by u, rim tint at edge
      let c = mixRgb(cols[0], cols[1], smooth(u * 1.15));
      c = mixRgb(c, cols[2], smooth((u - 0.35) * 1.4));
      if (edge > 0.72) c = mixRgb(c, cols[3], (edge - 0.72) * 1.6);
      c = mixRgb(c, [255, 255, 255], Math.max(0, val - 0.8) * 0.5);

      // glyph: crease = dense dark; veins = medium; fill = value ramp
      let ch;
      if (Math.abs(v) < 0.2) ch = "•°*"[(i + j + 9) % 3 === 0 ? 0 : (Math.abs(j) === 0 ? 2 : 1)];
      else if (Math.abs(Math.abs(v) - 0.5) < 0.22) ch = ":;+=*"[(i * 3 + j * 5 + 20) % 5];
      else ch = rampChar(val * 0.85);
      if (edge > 0.85) ch = "'`.,:"[(i + j * 3 + 30) % 5];      // translucent edge

      parts.push(P(x, y, ch, c, 0.08 + u * 0.3 + nrand(seed + i * 31 + j) * 0.08,
        { a: front ? 1 : 0.85, front }));
    }
  }
  return ell;
}

/* sepals / leaves — simpler filled blades */
function bladeFill(parts, B, C, T, w, colA, colB, d0) {
  const STEPS_U = 8, STEPS_V = 2;
  for (let i = 0; i <= STEPS_U; i++) {
    const u = i / STEPS_U;
    const [px, py] = bez(B, C, T, u);
    const [tx, ty] = bezTan(B, C, T, u);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl, ny = tx / tl;
    const width = w * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (1 - u * 0.3);
    for (let j = -STEPS_V; j <= STEPS_V; j++) {
      const v = j / STEPS_V;
      parts.push(P(px + nx * v * width, py + ny * v * width,
        Math.abs(v) > 0.8 ? "'" : rampChar(0.35 + u * 0.4),
        mixRgb(colA, colB, u), d0 + u * 0.4));
    }
  }
}

/* stem: tapered wavy line with leaf nubs */
function stem(parts, x0, y0, x1, y1, col, leafCol, d0, seed) {
  const n = Math.max(10, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.9));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const sway = Math.sin(u * 5 + seed) * 0.5 * u;
    const x = lerp(x0, x1, u) + sway, y = lerp(y0, y1, u);
    parts.push(P(x, y, u > 0.8 ? "|" : ":;'`~"[(i * 7) % 6], col, d0 + u * 0.45));
    if (u > 0.3 && u < 0.85 && i % 4 === 0) {
      const side = (i % 8 === 0) ? 1 : -1;
      parts.push(P(x + side * 1.3, y - 0.4, "o", leafCol, d0 + u * 0.45));
      parts.push(P(x + side * 2.1, y - 0.9, "'", leafCol, d0 + u * 0.45));
    }
  }
}

/* flower center: spiraled stamens + pollen motes */
function centerCore(parts, cx, cy, r, stamenCol, pollenCol, d0, seed, motes) {
  const rnd = mulberry(seed);
  // spiral stamen disk
  const GA = Math.PI * (3 - Math.sqrt(5));
  const n = Math.round(46 * (r / 5));
  for (let i = 0; i < n; i++) {
    const rr = r * 0.8 * Math.sqrt(i / n);
    const a = i * GA;
    parts.push(P(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92,
      "xo+*•"[i % 5], mixRgb(hexRgb(stamenCol), hexRgb(pollenCol), (i % 7) / 7),
      d0 + 0.35 + (i / n) * 0.2));
  }
  // drifting pollen motes
  for (let i = 0; i < (motes || 26); i++) {
    const a = rnd() * Math.PI * 2, rr = r * (0.6 + rnd() * 1.4);
    parts.push(P(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8,
      "•.*+"[i % 4], [255, 240, 190], d0 + 0.4, { mote: true }));
  }
}

/* fake AO: darken back-layer particles sitting inside a front petal's ellipse */
function applyAO(parts, fronts) {
  if (!fronts.length) return;
  for (const p of parts) {
    if (p.front) continue;
    for (const f of fronts) {
      const dx = p.x - f.cx, dy = p.y - f.cy;
      const ca = Math.cos(-f.rot), sa = Math.sin(-f.rot);
      const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
      if ((lx / f.rx) ** 2 + (ly / f.ry) ** 2 < 1) {
        p.c = p.c.map(v => v * 0.62);
        p.a *= 0.8;
        break;
      }
    }
  }
}

/* material helper */
function mat(deep, mid, tip, rim, light, vShift) {
  return { deep, mid, tip, rim, light: light || [-0.55, -0.75], vShift: vShift || 0 };
}

/* ================================================================== */
/* 12 FLOWERS                                                          */
/* emit(s, dens) -> parts[] back-to-front                              */
/* ================================================================== */

/* 1. ROSE — spiral heart + layered cup petals + ruffled sepals */
F("rose", "1", { petal: "#ff4d6d", petal2: "#ff8fa3", deep: "#a4133c", stem: "#2d6a4f", leaf: "#40916c" }, (s, dens) => {
  const parts = [];
  const R = 6.2 * s;
  const d = dens || 1;
  const fronts = [];
  const M = mat("#7a0c2e", "#e5386d", "#ff8fa3", "#ffd6de");
  // back whorl: 6 petals
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    fronts.push(petalFill(parts,
      [Math.cos(a) * R * 0.15, Math.sin(a) * R * 0.15 - R * 0.1],
      [Math.cos(a + 0.5) * R * 0.5, Math.sin(a + 0.5) * R * 0.5 - R * 0.45],
      [Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.0 - R * 0.55],
      R * 0.34, mat("#6d0a28", "#c9184a", "#ff6d8a", "#ffc2cf"),
      { seed: 100 + k, stepsU: Math.round(8 * d) + 2 }));
  }
  // mid whorl: 5 petals
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.9;
    fronts.push(petalFill(parts,
      [Math.cos(a) * R * 0.1, Math.sin(a) * R * 0.1],
      [Math.cos(a - 0.4) * R * 0.45, Math.sin(a - 0.4) * R * 0.45 - R * 0.3],
      [Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85 - R * 0.35],
      R * 0.3, M, { seed: 200 + k, stepsU: Math.round(8 * d) + 2 }));
  }
  // front whorl: 3 curling lips (these get AO on the layers below)
  const lipElls = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.2;
    lipElls.push(petalFill(parts,
      [Math.cos(a) * R * 0.05, Math.sin(a) * R * 0.05 + R * 0.05],
      [Math.cos(a + 0.9) * R * 0.4, Math.sin(a + 0.9) * R * 0.4 + R * 0.1],
      [Math.cos(a + 0.4) * R * 0.7, Math.sin(a + 0.4) * R * 0.7 + R * 0.28],
      R * 0.26, mat("#a4133c", "#ff4d6d", "#ffb3c1", "#ffe0e6"),
      { seed: 300 + k, stepsU: Math.round(8 * d) + 2, front: true }));
  }
  applyAO(parts, lipElls);
  // spiral heart
  const rnd = mulberry(11);
  for (let i = 0; i < Math.round(90 * d); i++) {
    const t = i / 90;
    const a = t * 2.6 * Math.PI * 2 + rnd() * 0.1;
    const r = (0.12 + t * 0.8) * R * 0.4;
    parts.push(P(Math.cos(a) * r, Math.sin(a) * r * 0.95,
      rampChar(0.4 + t * 0.5), mixRgb(hexRgb("#a4133c"), hexRgb("#ffb3c1"), t), t * 0.3));
  }
  centerCore(parts, 0, 0, R * 0.32, "#ffd166", "#ffb703", 0.3, 5, Math.round(30 * d));
  // sepals
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k - 2) * 0.5;
    bladeFill(parts, [0, R * 0.7],
      [Math.cos(a) * R * 0.4, R * 0.7 + Math.sin(a) * R * 0.4],
      [Math.cos(a) * R * 0.75, R * 0.7 + Math.sin(a) * R * 0.75],
      R * 0.12, "#2d6a4f", "#40916c", 0.75);
  }
  stem(parts, 0, R * 0.85, Math.sin(1.3) * 0.4, R * 2.6, hexRgb("#2d6a4f"), hexRgb("#40916c"), 0.7, 3);
  return parts;
});

/* 2. TULIP — 3-petal cup + long arching leaves */
F("tulip", "2", { petal: "#ff5d8f", petal2: "#ffb3c7", deep: "#c9184a", stem: "#40916c", leaf: "#52b788" }, (s, dens) => {
  const parts = [];
  const R = 5.8 * s, d = dens || 1;
  const fronts = [];
  const M = mat("#a4133c", "#ff5d8f", "#ffb3c7", "#ffe0ea");
  // back petal
  fronts.push(petalFill(parts, [-R * 0.4, R * 0.4], [-R * 0.15, -R * 0.5], [-R * 0.3, -R * 1.35],
    R * 0.32, mat("#8f0f3e", "#d61f52", "#ff8fab", "#ffd9e4"), { seed: 401, stepsU: Math.round(8 * d) + 2 }));
  fronts.push(petalFill(parts, [R * 0.4, R * 0.4], [R * 0.15, -R * 0.5], [R * 0.3, -R * 1.35],
    R * 0.32, mat("#8f0f3e", "#d61f52", "#ff8fab", "#ffd9e4"), { seed: 402, stepsU: Math.round(8 * d) + 2 }));
  // front center petal
  fronts.push(petalFill(parts, [0, R * 0.45], [0, -R * 0.55], [0, -R * 1.5],
    R * 0.36, M, { seed: 403, stepsU: Math.round(9 * d) + 2, front: true }));
  applyAO(parts, fronts.slice(0, 2));
  // throat
  parts.push(P(0, -R * 0.2, "o", hexRgb("#8f0f3e"), 0.35));
  // long leaves
  for (const side of [-1, 1]) {
    bladeFill(parts, [side * R * 0.2, R * 0.6], [side * R * 0.9, R * 1.4], [side * R * 1.5, R * 2.2],
      R * 0.16, "#2d6a4f", "#52b788", 0.6);
  }
  stem(parts, 0, R * 0.8, 0, R * 3.0, hexRgb("#40916c"), hexRgb("#52b788"), 0.55, 8);
  return parts;
});

/* 3. LOTUS — radial petals over lily pads */
F("lotus", "3", { petal: "#ff9ebb", petal2: "#ffd6e8", deep: "#e56b9f", stem: "#2a9d8f", pad: "#43aa8b" }, (s, dens) => {
  const parts = [];
  const R = 6.4 * s, d = dens || 1;
  const fronts = [];
  const N = 9;
  for (let ring = 0; ring < 2; ring++) {
    const cnt = ring === 0 ? 5 : 4;
    const off = ring * 0.35;
    for (let k = 0; k < cnt; k++) {
      const a = -Math.PI / 2 + (k - (cnt - 1) / 2) * 0.5 + off;
      const len = R * (1.0 - ring * 0.18);
      fronts.push(petalFill(parts,
        [0, R * 0.15],
        [Math.cos(a) * len * 0.45, Math.sin(a) * len * 0.45 - R * 0.1],
        [Math.cos(a) * len, Math.sin(a) * len - R * 0.15],
        R * 0.24, ring === 0
          ? mat("#b23a6e", "#ff9ebb", "#ffd6e8", "#fff0f6")
          : mat("#d16a96", "#ffb7cd", "#ffe3ee", "#ffffff"),
        { seed: 500 + ring * 10 + k, stepsU: Math.round(8 * d) + 2, front: ring === 1 }));
    }
  }
  applyAO(parts, fronts.filter(f => f.front));
  // seed pod
  parts.push(P(0, -R * 0.1, "o", hexRgb("#8e4585"), 0.4));
  // lily pads
  for (const [px, py, pr] of [[-R * 2.4, R * 1.3, R * 0.65], [R * 2.3, R * 1.5, R * 0.5]]) {
    for (let i = 0; i < Math.round(26 * d); i++) {
      const a = (i / 26) * Math.PI * 2;
      parts.push(P(px + Math.cos(a) * pr * 0.5, py + Math.sin(a) * pr * 0.2 - 0.3,
        i % 4 === 0 ? "o" : ".", hexRgb("#43aa8b"), 0.55, { a: 0.8 }));
    }
    parts.push(P(px, py - 0.3, "o", hexRgb("#2a9d8f"), 0.5));
  }
  stem(parts, 0, R * 0.3, 0, R * 1.3, hexRgb("#2a9d8f"), hexRgb("#43aa8b"), 0.6, 13);
  return parts;
});

/* 4. SAKURA — clusters of 5-petal blossoms with notches */
F("sakura", "4", { petal: "#ffb7c9", petal2: "#ffd9e4", deep: "#ff8fab", center: "#e6397a", stem: "#6d4c41", leaf: "#558b2f" }, (s, dens) => {
  const parts = [];
  const R = 6 * s, d = dens || 1;
  const clusters = [[0, -R * 0.5, 1], [-R * 1.7, R * 0.4, 0.72], [R * 1.6, R * 0.6, 0.78]];
  for (const [ox, oy, cs] of clusters) {
    const Cr = R * cs;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      // petal as filled blade with notch at tip
      bladeFill(parts,
        [ox + Math.cos(a) * Cr * 0.25, oy + Math.sin(a) * Cr * 0.25],
        [ox + Math.cos(a + 0.3) * Cr * 0.6, oy + Math.sin(a + 0.3) * Cr * 0.6],
        [ox + Math.cos(a) * Cr * 0.95, oy + Math.sin(a) * Cr * 0.95],
        Cr * 0.3, "#e56b8c", "#ffd9e4", 0.15 + k * 0.03);
    }
    // stamens
    for (let i = 0; i < Math.round(14 * d); i++) {
      const a = (i / 14) * Math.PI * 2;
      parts.push(P(ox + Math.cos(a) * Cr * 0.2, oy + Math.sin(a) * Cr * 0.18,
        "*", hexRgb("#e6397a"), 0.3));
    }
    parts.push(P(ox, oy, "o", hexRgb("#ffd60a"), 0.32));
  }
  // branch
  for (let i = 0; i <= Math.round(18 * d); i++) {
    const u = i / 18;
    parts.push(P(lerp(-R * 0.6, R * 0.7, u), R * 1.5 - u * R * 0.6 + Math.sin(u * 4) * 0.4,
      i % 2 ? "-" : "~", hexRgb("#6d4c41"), 0.55));
  }
  parts.push(P(-R * 0.9, R * 1.4, "o", hexRgb("#558b2f"), 0.6), P(R * 0.5, R * 1.2, "o", hexRgb("#558b2f"), 0.6));
  return parts;
});

/* 5. SUNFLOWER — phyllotaxis disk + ray petals + big leaves */
F("sunflower", "5", { petal: "#ffd60a", petal2: "#ffb703", disk: "#6b3f00", disk2: "#8d5a00", stem: "#386641", leaf: "#52b788" }, (s, dens) => {
  const parts = [];
  const R = 6.8 * s, d = dens || 1;
  const fronts = [];
  const NR = 15;
  for (let k = 0; k < NR; k++) {
    const a = (k / NR) * Math.PI * 2;
    fronts.push(petalFill(parts,
      [Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5 * 0.95],
      [Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85 * 0.95],
      [Math.cos(a) * R * 1.5, Math.sin(a) * R * 1.5 * 0.95],
      R * 0.2, mat("#e09a00", "#ffd60a", "#ffe98a", "#fff6c8"),
      { seed: 600 + k, stepsU: Math.round(7 * d) + 2, light: [-0.4, -0.9] }));
  }
  // seed disk — phyllotaxis
  const rnd = mulberry(23), GA = Math.PI * (3 - Math.sqrt(5));
  const seeds = Math.round(120 * d);
  for (let i = 0; i < seeds; i++) {
    const r = R * 0.55 * Math.sqrt(i / seeds) * (1 + rnd() * 0.05);
    const a = i * GA;
    parts.push(P(Math.cos(a) * r, Math.sin(a) * r * 0.95,
      "xo*+"[i % 4], mixRgb(hexRgb("#6b3f00"), hexRgb("#8d5a00"), (i % 9) / 9),
      0.15 + (r / R) * 0.3));
  }
  centerCore(parts, 0, 0, R * 0.4, "#ffd60a", "#8d5a00", 0.4, 17, Math.round(24 * d));
  // thick stem + big leaves
  for (let i = 0; i <= Math.round(24 * d); i++) {
    const u = i / 24;
    parts.push(P(Math.sin(u * 3) * 0.4, R * 0.55 + u * R * 2.4, "|", hexRgb("#386641"), 0.6 + u * 0.25));
  }
  for (const side of [-1, 1]) {
    bladeFill(parts, [side * R * 0.3, R * 1.4], [side * R * 0.9, R * 2.0], [side * R * 1.4, R * 2.6],
      R * 0.2, "#2d6a4f", "#52b788", 0.6);
  }
  return parts;
});

/* 6. ORCHID — asymmetric exotic with dramatic lip */
F("orchid", "6", { petal: "#c77dff", petal2: "#e0aaff", deep: "#7b2cbf", lip: "#ff70a6", stem: "#40916c", leaf: "#2d6a4f" }, (s, dens) => {
  const parts = [];
  const R = 6.2 * s, d = dens || 1;
  const fronts = [];
  fronts.push(petalFill(parts, [0, R * 0.2], [-R * 0.1, -R * 0.7], [0, -R * 1.45],
    R * 0.3, mat("#5a189a", "#9d4edd", "#e0aaff", "#f3d9ff"), { seed: 701, stepsU: Math.round(8 * d) + 2 }));
  fronts.push(petalFill(parts, [-R * 0.7, R * 0.1], [-R * 1.15, -R * 0.45], [-R * 1.35, -R * 0.95],
    R * 0.24, mat("#5a189a", "#9d4edd", "#c77dff", "#e0aaff"), { seed: 702, stepsU: Math.round(7 * d) + 2 }));
  fronts.push(petalFill(parts, [R * 0.7, R * 0.1], [R * 1.15, -R * 0.45], [R * 1.35, -R * 0.95],
    R * 0.24, mat("#5a189a", "#9d4edd", "#c77dff", "#e0aaff"), { seed: 703, stepsU: Math.round(7 * d) + 2 }));
  // the lip — fringed, drooping, front-most
  fronts.push(petalFill(parts, [0, R * 0.35], [R * 0.15, R * 0.75], [0, R * 1.5],
    R * 0.42, mat("#a4133c", "#ff70a6", "#ffb3cd", "#ffd9e8"), { seed: 704, stepsU: Math.round(9 * d) + 2, front: true }));
  applyAO(parts, fronts.slice(0, 3));
  parts.push(P(0, R * 0.3, "o", hexRgb("#ffd60a"), 0.35));
  // arching stem
  for (let i = 0; i <= Math.round(20 * d); i++) {
    const u = i / 20;
    parts.push(P(Math.sin(u * Math.PI * 0.9) * R * 0.7 - R * 0.2, R * 0.4 + u * R * 2.3,
      "~", hexRgb("#40916c"), 0.55 + u * 0.3));
    if (i % 4 === 0 && i > 2) parts.push(P(Math.sin(u * Math.PI * 0.9) * R * 0.7 - R * 0.7, R * 0.4 + u * R * 2.3, "o", hexRgb("#2d6a4f"), 0.6));
  }
  return parts;
});

/* 7. LILY — 6 recurved tepals + stamens */
F("lily", "7", { petal: "#fff3b0", petal2: "#ffffff", deep: "#f4a261", anther: "#e76f51", stem: "#2a9d8f", leaf: "#43aa8b" }, (s, dens) => {
  const parts = [];
  const R = 6.4 * s, d = dens || 1;
  const fronts = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    fronts.push(petalFill(parts,
      [dx * R * 0.2, dy * R * 0.2 - R * 0.1],
      [dx * R * 0.75 - dy * R * 0.25, dy * R * 0.75 + dx * R * 0.1 - R * 0.25],
      [dx * R * 1.15 - dy * R * 0.55, dy * R * 1.15 + dx * R * 0.15 - R * 0.75],
      R * 0.22, mat("#e8a05c", "#fff3b0", "#ffffff", "#fffbe8"),
      { seed: 800 + k, stepsU: Math.round(8 * d) + 2 }));
  }
  // stamens
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      parts.push(P(Math.cos(a) * R * 0.2 * u, -R * 0.1 + u * R * 0.45, "|", hexRgb("#e76f51"), 0.3 + u * 0.2));
    }
    parts.push(P(Math.cos(a) * R * 0.2, -R * 0.1 + R * 0.45, "o", hexRgb("#e76f51"), 0.32));
  }
  parts.push(P(0, -R * 0.1, "o", hexRgb("#ffd60a"), 0.35));
  stem(parts, 0, R * 0.3, 0, R * 2.7, hexRgb("#2a9d8f"), hexRgb("#43aa8b"), 0.55, 21);
  return parts;
});

/* 8. PEONY — dense ruffled whorls */
F("peony", "8", { petal: "#ff8fab", petal2: "#ffc2d4", deep: "#fb6f92", stem: "#606c38", leaf: "#283618" }, (s, dens) => {
  const parts = [];
  const R = 6.6 * s, d = dens || 1;
  const rnd = mulberry(41);
  const fronts = [];
  for (let w = 0; w < 4; w++) {
    const cnt = Math.round((9 + w * 4) * Math.min(1.4, d));
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + w * 0.5 + rnd() * 0.25;
      const len = R * (0.8 - w * 0.09) * (0.85 + rnd() * 0.3);
      const dx = Math.cos(a), dy = Math.sin(a);
      const ell = petalFill(parts,
        [dx * R * 0.15, dy * R * 0.15],
        [dx * len * 0.55 - dy * 0.3, dy * len * 0.55 + dx * 0.3],
        [dx * len, dy * len * 0.92],
        R * 0.16, mat("#c9184a", "#fb6f92", "#ffc2d4", "#ffe3ec"),
        { seed: 900 + w * 20 + k, stepsU: Math.round(6 * d) + 2, front: w === 3 });
      if (w === 3) fronts.push(ell);
    }
  }
  applyAO(parts, fronts);
  centerCore(parts, 0, 0, R * 0.35, "#ffd166", "#ff8fab", 0.45, 31, Math.round(30 * d));
  stem(parts, 0, R * 0.7, 0, R * 2.5, hexRgb("#606c38"), hexRgb("#283618"), 0.6, 33);
  return parts;
});

/* 9. CARNATION — fringed ruffled petals */
F("carnation", "9", { petal: "#ff70a6", petal2: "#ffb3d1", deep: "#e6397a", stem: "#457b9d", leaf: "#1d3557" }, (s, dens) => {
  const parts = [];
  const R = 6 * s, d = dens || 1;
  const rnd = mulberry(7);
  const fronts = [];
  for (let w = 0; w < 3; w++) {
    const cnt = Math.round((8 + w * 5) * Math.min(1.4, d));
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + w * 0.7 + rnd() * 0.15;
      const len = R * (0.75 - w * 0.12) * (0.9 + rnd() * 0.2);
      const dx = Math.cos(a), dy = Math.sin(a);
      const ell = petalFill(parts,
        [dx * R * 0.15, dy * R * 0.15],
        [dx * len * 0.55 - dy * 0.25, dy * len * 0.55 + dx * 0.25],
        [dx * len, dy * len * 0.9],
        R * 0.18, mat("#a4133c", "#ff70a6", "#ffb3d1", "#ffd9e8"),
        { seed: 950 + w * 20 + k, stepsU: Math.round(7 * d) + 2, front: w === 2 });
      if (w === 2) fronts.push(ell);
    }
  }
  applyAO(parts, fronts);
  parts.push(P(0, 0, "o", hexRgb("#ffd60a"), 0.4));
  stem(parts, 0, R * 0.6, 0, R * 2.6, hexRgb("#457b9d"), hexRgb("#1d3557"), 0.6, 55);
  return parts;
});

/* 10. DAISY — clean rays + golden disk */
F("daisy", "0", { petal: "#ffffff", petal2: "#fff9db", disk: "#ffb703", stem: "#2d6a4f", leaf: "#40916c" }, (s, dens) => {
  const parts = [];
  const R = 6.2 * s, d = dens || 1;
  const fronts = [];
  const NR = Math.round(15 * Math.min(1.3, d));
  for (let k = 0; k < NR; k++) {
    const a = (k / NR) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    fronts.push(petalFill(parts,
      [dx * R * 0.22, dy * R * 0.22],
      [dx * R * 0.65, dy * R * 0.65],
      [dx * R * 1.35, dy * R * 1.3],
      R * 0.13, mat("#d8d8c8", "#ffffff", "#fffdf2", "#ffffff"),
      { seed: 1000 + k, stepsU: Math.round(7 * d) + 2, light: [-0.5, -0.8] }));
  }
  // disk
  const rnd = mulberry(3), GA = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < Math.round(48 * d); i++) {
    const r = R * 0.26 * Math.sqrt(i / 48);
    const a = i * GA;
    parts.push(P(Math.cos(a) * r, Math.sin(a) * r * 0.95,
      "xo+"[i % 3], mixRgb(hexRgb("#e09a00"), hexRgb("#ffb703"), (i % 6) / 6), 0.2));
  }
  centerCore(parts, 0, 0, R * 0.3, "#ffd60a", "#ffb703", 0.35, 61, Math.round(22 * d));
  stem(parts, 0, R * 0.3, 0, R * 2.9, hexRgb("#2d6a4f"), hexRgb("#40916c"), 0.55, 63);
  return parts;
});

/* 11. LAVENDER — vertical spike of tiny florets */
F("lavender", "-", { floret: "#9d6bff", floret2: "#c9b1ff", stem: "#5a7d5a", leaf: "#7ba05b" }, (s, dens) => {
  const parts = [];
  const R = 6.2 * s, d = dens || 1;
  const rnd = mulberry(19);
  // florets: tiny 4-dot crosses up the spike
  const rows = Math.round(34 * Math.min(1.4, d));
  for (let i = 0; i < rows; i++) {
    const u = i / rows;
    const y = -R * 1.5 + u * R * 2.5;
    const spread = R * (0.5 - u * 0.3) * (0.4 + 0.6 * Math.abs(Math.sin(i * 2.7)));
    const x = Math.sin(i * 1.3) * spread * 0.5 + (i % 2 ? spread * 0.4 : -spread * 0.4);
    const col = mixRgb(hexRgb("#9d6bff"), hexRgb("#c9b1ff"), u);
    parts.push(P(x, y, "xo+"[i % 3], col, 0.15 + u * 0.4));
    if (i % 3 === 0) {
      parts.push(P(x - 0.4, y, "'", col, 0.25), P(x + 0.4, y, "'", col, 0.25));
    }
  }
  // thin stem
  for (let i = 0; i <= Math.round(24 * d); i++) {
    const u = i / 24;
    parts.push(P(Math.sin(u * 2) * 0.3, -R * 0.1 + u * R * 1.8, "|", hexRgb("#5a7d5a"), 0.6 + u * 0.3));
  }
  for (const side of [-1, 1]) {
    bladeFill(parts, [side * 0.3, R * 1.1], [side * 1.0, R * 1.6], [side * 1.4, R * 1.9],
      R * 0.1, "#5a7d5a", "#7ba05b", 0.65);
  }
  return parts;
});

/* 12. HYDRANGEA — dome of tiny florets */
F("hydrangea", "=", { floret: "#a8dadc", floret2: "#cdb4db", floret3: "#ffc8dd", stem: "#52796f", leaf: "#2f3e46" }, (s, dens) => {
  const parts = [];
  const R = 6.4 * s, d = dens || 1;
  const rnd = mulberry(99);
  const cols3 = [hexRgb("#a8dadc"), hexRgb("#cdb4db"), hexRgb("#ffc8dd")];
  // dome florets — each a tiny 4-petal cross
  const n = Math.round(80 * Math.min(1.4, d));
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = Math.sqrt(rnd()) * R * 0.9;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr * 0.75 - R * 0.1 + rr * rr * 0.1;
    const col = cols3[i % 3];
    parts.push(P(x, y, "xo"[i % 2], col, 0.15 + rr / R * 0.35));
    if (i % 3 === 0) {
      parts.push(P(x - 0.45, y, "'", col, 0.28), P(x + 0.45, y, "'", col, 0.28),
        P(x, y - 0.45, ".", col, 0.28), P(x, y + 0.45, ".", col, 0.28));
    }
  }
  // inner depth dots
  for (let i = 0; i < Math.round(30 * d); i++) {
    const a = rnd() * Math.PI * 2, rr = rnd() * R * 0.4;
    parts.push(P(Math.cos(a) * rr, Math.sin(a) * rr * 0.7 - R * 0.15, ".", hexRgb("#7fb5b5"), 0.4, { a: 0.7 }));
  }
  stem(parts, 0, R * 0.5, 0, R * 2.7, hexRgb("#52796f"), hexRgb("#2f3e46"), 0.55, 77);
  for (const side of [-1, 1]) {
    bladeFill(parts, [side * R * 0.25, R * 1.5], [side * R * 0.8, R * 2.0], [side * R * 1.2, R * 2.4],
      R * 0.16, "#2f3e46", "#52796f", 0.6);
  }
  return parts;
});
