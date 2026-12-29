/* flowers.js — 12 procedurally-drawn ASCII flowers.
   Each emits particle specs in flower-local space (origin = bloom center,
   stem extends toward +y). d = bloom delay 0..1, w = sway weight. */

const FLOWERS = [];

function F(name, key, palette, emit) {
  FLOWERS.push({ name, key, palette, emit });
}

function P(x, y, ch, c, d, w) { return { x, y, ch, c, d: d || 0, w: w === undefined ? 1 : w }; }

function petalArc(parts, cx, cy, a0, len, wid, bend, colA, colB, d0, step) {
  // a petal as a filled lens shape along direction a0
  const steps = step || 7;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const px = cx + Math.cos(a0) * len * s + Math.cos(a0 + Math.PI / 2) * bend * Math.sin(s * Math.PI) * 0.4;
    const py = cy + Math.sin(a0) * len * s + Math.sin(a0 + Math.PI / 2) * bend * Math.sin(s * Math.PI) * 0.4;
    const wHalf = wid * Math.sin(s * Math.PI) * (1 - s * 0.35);
    const across = Math.max(1, Math.round(wHalf / 0.8));
    for (let k = -across; k <= across; k++) {
      const off = k * 0.8;
      const tx = px + Math.cos(a0 + Math.PI / 2) * off;
      const ty = py + Math.sin(a0 + Math.PI / 2) * off;
      const edge = Math.abs(k) >= across - 0.5;
      const t = s * 0.7 + (k / (across + 1)) * 0.3;
      parts.push(P(tx, ty, edge ? "'*.:;"[(Math.abs(k * 7 + i) % 4)] : rampChar(t * 0.9),
        mixRgb(colA, colB, t * 0.8 + 0.1), d0 + s * 0.25 + Math.abs(k) * 0.01));
    }
  }
}

function stemParts(baseX, baseY, topX, topY, col, leafCol, d0) {
  const parts = [];
  const n = Math.max(8, Math.round(Math.hypot(topX - baseX, topY - baseY) / 1.1));
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const sway = Math.sin(s * 5 + baseX) * 0.6 * s;
    const x = lerp(baseX, topX, s) + sway;
    const y = lerp(baseY, topY, s);
    parts.push(P(x, y, s > 0.75 ? "|" : ":;|'`", col, d0 + s * 0.5, 0.4));
    if (s > 0.35 && s < 0.8 && i % 3 === 0) {
      const side = (i % 6 === 0) ? 1 : -1;
      parts.push(P(x + side * 1.6, y, ",;", leafCol, d0 + s * 0.5, 0.6));
      parts.push(P(x + side * 2.6, y - 0.6, "'", leafCol, d0 + s * 0.5, 0.6));
    }
  }
  return parts;
}

/* ---------- 1. ROSE — spiral core + layered cup petals ---------- */
F("rose", "1", { petal: "#ff4d6d", petal2: "#ff8fa3", deep: "#a4133c", stem: "#2d6a4f", leaf: "#40916c" }, (s) => {
  const parts = [];
  const R = 6.5 * s;
  const petal = hexRgb("#ff4d6d"), petal2 = hexRgb("#ff8fa3"), deep = hexRgb("#a4133c");
  const stemC = hexRgb("#2d6a4f"), leafC = hexRgb("#40916c");
  const rnd = mulberry(11);
  // spiral core — the rose's signature
  const turns = 2.6, nPts = 90;
  for (let i = 0; i < nPts; i++) {
    const t = i / nPts;
    const a = t * turns * Math.PI * 2 + rnd() * 0.15;
    const r = (0.15 + t * 0.85) * R * 0.62;
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.92;
    parts.push(P(x, y, rampChar(0.3 + t * 0.6), mixRgb(deep, petal2, t), t * 0.5));
  }
  // outer guard petals — overlapping arcs
  for (let k = 0; k < 7; k++) {
    const a0 = (k / 7) * Math.PI * 2 + 0.4;
    petalArc(parts, Math.cos(a0) * R * 0.28, Math.sin(a0) * R * 0.28,
      a0, R * 0.95, R * 0.34, 0, petal, petal2, 0.15 + k * 0.05, 8);
  }
  // sepals
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k - 2) * 0.5;
    petalArc(parts, 0, R * 0.75, a, R * 0.4, R * 0.1, 0, leafC, stemC, 0.7, 4);
  }
  parts.push(...stemParts(0, R * 0.9, 0, R * 2.4, stemC, leafC, 0.55));
  return parts;
});

/* ---------- 2. TULIP — cup of 3 upright petals + long leaves ---------- */
F("tulip", "2", { petal: "#ff5d8f", petal2: "#ffb3c7", deep: "#c9184a", stem: "#40916c", leaf: "#52b788" }, (s) => {
  const parts = [];
  const R = 6 * s;
  const petal = hexRgb("#ff5d8f"), petal2 = hexRgb("#ffb3c7"), deep = hexRgb("#c9184a");
  const stemC = hexRgb("#40916c"), leafC = hexRgb("#52b788");
  for (let k = 0; k < 3; k++) {
    const a = -Math.PI / 2 + (k - 1) * 0.55;
    // tulip petal: rises then flares at top
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const flare = Math.pow(u, 2.2);
      const bx = Math.cos(a) * R * 0.55 * flare * (k === 1 ? 0.4 : 1);
      const by = -R * 1.15 * u + Math.abs(bx) * 0.15;
      const wHalf = R * (0.16 + 0.3 * flare) * (1 - u * 0.2);
      for (let j = -2; j <= 2; j++) {
        const off = j * wHalf / 2.4;
        parts.push(P(bx + Math.cos(a + Math.PI / 2) * off, by + Math.sin(a + Math.PI / 2) * off,
          edge2(j, flare), mixRgb(deep, petal2, u * 0.75), 0.1 + u * 0.4 + Math.abs(j) * 0.02));
      }
    }
  }
  // two long leaves
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      parts.push(P(side * (R * 0.5 + u * R * 0.9), R * 0.8 + u * R * 0.7,
        "~", leafC, 0.5 + u * 0.3));
    }
  }
  parts.push(...stemParts(0, R * 1.1, 0, R * 3.2, stemC, leafC, 0.5));
  return parts;
});
function edge2(j, flare) { return Math.abs(j) === 2 ? "';"[j > 0 ? 0 : 1] : rampChar(0.4 + flare * 0.4); }

/* ---------- 3. LOTUS — radial petals rising from water ---------- */
F("lotus", "3", { petal: "#ff9ebb", petal2: "#ffd6e8", deep: "#e56b9f", stem: "#2a9d8f", pad: "#43aa8b" }, (s) => {
  const parts = [];
  const R = 6.8 * s;
  const petal = hexRgb("#ff9ebb"), petal2 = hexRgb("#ffd6e8"), deep = hexRgb("#e56b9f");
  const stemC = hexRgb("#2a9d8f"), padC = hexRgb("#43aa8b");
  const N = 9;
  for (let k = 0; k < N; k++) {
    const a = -Math.PI / 2 + (k - (N - 1) / 2) * 0.42;
    const len = R * (1.05 - Math.abs(k - (N - 1) / 2) * 0.06);
    // teardrop petal: point at tip, wide middle
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const w = Math.sin(u * Math.PI) * R * 0.16 * (1 - u * 0.3);
      const px = Math.cos(a) * len * u;
      const py = Math.sin(a) * len * u - u * u * R * 0.15; // slight upward curl
      for (let j = -2; j <= 2; j++) {
        const off = j * Math.max(0.4, w / 2.4);
        parts.push(P(px + Math.cos(a + Math.PI / 2) * off, py + Math.sin(a + Math.PI / 2) * off,
          Math.abs(j) === 2 ? "'" : rampChar(0.3 + u * 0.5),
          mixRgb(deep, petal2, u), 0.1 + u * 0.35 + Math.abs(j) * 0.02));
      }
    }
  }
  // lily pads on "water"
  for (const [px, py, pr] of [[-R * 2.6, R * 1.4, R * 0.7], [R * 2.4, R * 1.6, R * 0.55]]) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      parts.push(P(px + Math.cos(a) * pr * 0.5, py + Math.sin(a) * pr * 0.22,
        i % 4 === 0 ? "o" : ".", padC, 0.6));
    }
  }
  parts.push(...stemParts(0, R * 0.4, 0, R * 1.2, stemC, padC, 0.6));
  return parts;
});

/* ---------- 4. CHERRY BLOSSOM — 5 notched petals + stamen dots ---------- */
F("sakura", "4", { petal: "#ffb7c9", petal2: "#ffd9e4", deep: "#ff8fab", center: "#e6397a", stem: "#6d4c41", leaf: "#558b2f" }, (s) => {
  const parts = [];
  const R = 6.2 * s;
  const petal = hexRgb("#ffb7c9"), petal2 = hexRgb("#ffd9e4"), deep = hexRgb("#ff8fab");
  const cenC = hexRgb("#e6397a"), stemC = hexRgb("#6d4c41"), leafC = hexRgb("#558b2f");
  const clusters = [[0, -R * 0.4, 1], [-R * 1.6, R * 0.5, 0.7], [R * 1.5, R * 0.7, 0.75]];
  for (const [ox, oy, cs] of clusters) {
    const Cr = R * cs;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      for (let i = 0; i <= 9; i++) {
        const u = i / 9;
        const notch = Math.abs(Math.sin(u * Math.PI * 3)) * 0.15 * u; // sakura notch
        const px = ox + Math.cos(a) * Cr * (0.3 + u * 0.75) * (1 - notch);
        const py = oy + Math.sin(a) * Cr * (0.3 + u * 0.75) * (1 - notch) * 0.9;
        parts.push(P(px, py, i > 7 ? "'" : rampChar(0.4 + u * 0.4),
          mixRgb(petal, petal2, u), 0.1 + u * 0.3));
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push(P(ox + Math.cos(a) * Cr * 0.22, oy + Math.sin(a) * Cr * 0.2, "*", cenC, 0.25));
    }
  }
  // branch
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    parts.push(P(lerp(-R * 0.5, R * 0.6, u), R * 1.6 - u * R * 0.5 + Math.sin(u * 4) * 0.4,
      i % 2 ? "-" : "~", stemC, 0.55));
  }
  parts.push(P(-R * 0.8, R * 1.5, "o", leafC, 0.6), P(R * 0.4, R * 1.3, "o", leafC, 0.6));
  return parts;
});

/* ---------- 5. SUNFLOWER — phyllotaxis seed disk + ray petals ---------- */
F("sunflower", "5", { petal: "#ffd60a", petal2: "#ffb703", disk: "#6b3f00", disk2: "#8d5a00", stem: "#386641", leaf: "#52b788" }, (s) => {
  const parts = [];
  const R = 7 * s;
  const petalC = hexRgb("#ffd60a"), petal2 = hexRgb("#ffb703");
  const diskC = hexRgb("#6b3f00"), disk2 = hexRgb("#8d5a00");
  const stemC = hexRgb("#386641"), leafC = hexRgb("#52b788");
  const rnd = mulberry(23);
  const GA = Math.PI * (3 - Math.sqrt(5));
  const seeds = 110;
  for (let i = 0; i < seeds; i++) {
    const r = R * 0.55 * Math.sqrt(i / seeds) * (1 + rnd() * 0.06);
    const a = i * GA;
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.95;
    parts.push(P(x, y, "xo*+"[(i * 7) % 5], mixRgb(diskC, disk2, (i % 9) / 9), 0.15 + (r / R) * 0.3));
  }
  // ray petals
  const NR = 16;
  for (let k = 0; k < NR; k++) {
    const a = (k / NR) * Math.PI * 2;
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const px = Math.cos(a) * R * (0.55 + u * 0.55);
      const py = Math.sin(a) * R * (0.55 + u * 0.55) * 0.95;
      const w = Math.sin(u * Math.PI) * 0.8;
      for (let j = -1; j <= 1; j++) {
        parts.push(P(px + Math.cos(a + Math.PI / 2) * j * w * 0.4, py + Math.sin(a + Math.PI / 2) * j * w * 0.4,
          u > 0.85 ? "'" : rampChar(0.5 + u * 0.3),
          mixRgb(petalC, petal2, u), 0.3 + u * 0.3));
      }
    }
  }
  // thick stem + big leaves
  for (let i = 0; i <= 22; i++) {
    const u = i / 22;
    parts.push(P(Math.sin(u * 3) * 0.5, R * 0.6 + u * R * 2.6, "|", stemC, 0.6 + u * 0.25));
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      parts.push(P(side * (R * 0.4 + u * R * 1.1), R * 1.7 + u * R * 0.9, "~", leafC, 0.7));
    }
  }
  return parts;
});

/* ---------- 6. ORCHID — asymmetric exotic ---------- */
F("orchid", "6", { petal: "#c77dff", petal2: "#e0aaff", deep: "#7b2cbf", lip: "#ff70a6", stem: "#40916c", leaf: "#2d6a4f" }, (s) => {
  const parts = [];
  const R = 6.5 * s;
  const petal = hexRgb("#c77dff"), petal2 = hexRgb("#e0aaff"), deep = hexRgb("#7b2cbf");
  const lipC = hexRgb("#ff70a6"), stemC = hexRgb("#40916c"), leafC = hexRgb("#2d6a4f");
  // dorsal sepal (top), two lateral petals, one dramatic lip
  petalArc(parts, 0, -R * 0.5, -Math.PI / 2, R * 1.15, R * 0.3, -0.5, petal, petal2, 0.1, 8);
  petalArc(parts, -R * 0.75, 0, Math.PI * 0.85, R * 0.9, R * 0.26, 0.4, petal, deep, 0.15, 7);
  petalArc(parts, R * 0.75, 0, Math.PI * 0.15, R * 0.9, R * 0.26, -0.4, petal, deep, 0.18, 7);
  // the lip — larger, fringed, drooping
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const px = Math.sin(u * Math.PI) * R * 0.2;
    const py = R * 0.55 + u * R * 1.1;
    const w = Math.sin(u * Math.PI) * R * 0.42 * (1 - u * 0.25);
    const fringe = (i % 3 === 0) ? 1.3 : 1;
    for (let j = -3; j <= 3; j++) {
      parts.push(P(px + j * w * fringe / 3.4, py, Math.abs(j) === 3 ? "'" : rampChar(0.3 + u * 0.5),
        mixRgb(lipC, deep, u * 0.6), 0.25 + u * 0.4));
    }
  }
  parts.push(P(0, R * 0.4, "o", hexRgb("#ffd60a"), 0.3));
  // arching stem with leaves
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    parts.push(P(Math.sin(u * Math.PI * 0.9) * R * 0.7 - R * 0.2, R * 0.5 + u * R * 2.4,
      "~", stemC, 0.55 + u * 0.3));
    if (i % 4 === 0 && i > 2) {
      parts.push(P(Math.sin(u * Math.PI * 0.9) * R * 0.7 - R * 0.2 - R * 0.5, R * 0.5 + u * R * 2.4, "o", leafC, 0.6));
    }
  }
  return parts;
});

/* ---------- 7. LILY — 6 recurved tepals + stamens ---------- */
F("lily", "7", { petal: "#fff3b0", petal2: "#ffffff", deep: "#f4a261", anther: "#e76f51", stem: "#2a9d8f", leaf: "#43aa8b" }, (s) => {
  const parts = [];
  const R = 6.8 * s;
  const petal = hexRgb("#fff3b0"), petal2 = hexRgb("#ffffff"), deep = hexRgb("#f4a261");
  const antC = hexRgb("#e76f51"), stemC = hexRgb("#2a9d8f"), leafC = hexRgb("#43aa8b");
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    // tepal: goes out then curls back (recurve)
    const steps = 11;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const curl = Math.pow(u, 2.4) * R * 0.55;
      const px = Math.cos(a) * R * u * 1.15 - Math.cos(a + Math.PI / 2) * curl * Math.sign(Math.sin(a)) * 0;
      const py = Math.sin(a) * R * u * 1.05 - curl * 0.5;
      const w = Math.sin(u * Math.PI) * R * 0.14 * (1 - u * 0.4);
      for (let j = -2; j <= 2; j++) {
        parts.push(P(px + Math.cos(a + Math.PI / 2) * j * w / 2.4, py + Math.sin(a + Math.PI / 2) * j * w / 2.4,
          Math.abs(j) === 2 ? "'" : rampChar(0.55 + u * 0.3),
          mixRgb(deep, petal2, u), 0.1 + u * 0.35));
      }
    }
  }
  // stamens
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      parts.push(P(Math.cos(a) * R * 0.22 * u, -R * 0.15 + u * R * 0.5,
        "|", antC, 0.3 + u * 0.2));
    }
    parts.push(P(Math.cos(a) * R * 0.22, -R * 0.15 + R * 0.5, "o", antC, 0.35));
  }
  parts.push(...stemParts(0, R * 0.3, 0, R * 2.8, stemC, leafC, 0.55));
  return parts;
});

/* ---------- 8. PEONY — dense layered ruff ---------- */
F("peony", "8", { petal: "#ff8fab", petal2: "#ffc2d4", deep: "#fb6f92", stem: "#606c38", leaf: "#283618" }, (s) => {
  const parts = [];
  const R = 7 * s;
  const petal = hexRgb("#ff8fab"), petal2 = hexRgb("#ffc2d4"), deep = hexRgb("#fb6f92");
  const stemC = hexRgb("#606c38"), leafC = hexRgb("#283618");
  const rnd = mulberry(41);
  const whorls = 4;
  for (let w = 0; w < whorls; w++) {
    const cnt = 10 + w * 4;
    const baseR = R * (0.35 + w * 0.18);
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + w * 0.5 + rnd() * 0.2;
      const len = R * (0.75 - w * 0.1) * (0.85 + rnd() * 0.3);
      // ruffled petal: wavy edge
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const ruffle = Math.sin(u * Math.PI * 4 + k) * 0.12 * u;
        const px = Math.cos(a) * len * u * (1 + ruffle);
        const py = Math.sin(a) * len * u * (1 + ruffle) * 0.9;
        const wHalf = Math.sin(u * Math.PI) * R * 0.11;
        for (let j = -1; j <= 1; j++) {
          parts.push(P(px + Math.cos(a + Math.PI / 2) * j * wHalf * 0.5, py + Math.sin(a + Math.PI / 2) * j * wHalf * 0.5,
            j === 0 ? rampChar(0.55) : "'", mixRgb(deep, petal2, u * 0.7 + w * 0.08),
            0.15 + w * 0.15 + u * 0.3));
        }
      }
    }
    void baseR;
  }
  parts.push(...stemParts(0, R * 0.8, 0, R * 2.6, stemC, leafC, 0.6));
  return parts;
});

/* ---------- 9. CARNATION — fringed ruffle ---------- */
F("carnation", "9", { petal: "#ff70a6", petal2: "#ffb3d1", deep: "#e6397a", stem: "#457b9d", leaf: "#1d3557" }, (s) => {
  const parts = [];
  const R = 6.4 * s;
  const petal = hexRgb("#ff70a6"), petal2 = hexRgb("#ffb3d1"), deep = hexRgb("#e6397a");
  const stemC = hexRgb("#457b9d"), leafC = hexRgb("#1d3557");
  const rnd = mulberry(7);
  for (let w = 0; w < 3; w++) {
    const cnt = 8 + w * 5;
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + w * 0.7;
      const len = R * (0.8 - w * 0.14) * (0.9 + rnd() * 0.2);
      for (let i = 0; i <= 9; i++) {
        const u = i / 9;
        const fringe = Math.abs(Math.sin(u * Math.PI * 7 + k * 2)) * 0.22 * u; // frilled edge
        const px = Math.cos(a) * len * u;
        const py = Math.sin(a) * len * u * 0.92;
        for (let j = -2; j <= 2; j++) {
          const off = j * (Math.sin(u * Math.PI) * R * 0.09 + 0.3) * fringe * 2;
          parts.push(P(px + Math.cos(a + Math.PI / 2) * off, py + Math.sin(a + Math.PI / 2) * off,
            Math.abs(j) === 2 && u > 0.5 ? "'" : rampChar(0.45 + u * 0.4),
            mixRgb(deep, petal2, u * 0.6 + w * 0.1), 0.15 + w * 0.18 + u * 0.3));
        }
      }
    }
  }
  parts.push(P(0, 0, "o", hexRgb("#ffd60a"), 0.4));
  parts.push(...stemParts(0, R * 0.7, 0, R * 2.7, stemC, leafC, 0.6));
  return parts;
});

/* ---------- 10. DAISY — rays + disk ---------- */
F("daisy", "0", { petal: "#ffffff", petal2: "#fff9db", disk: "#ffb703", stem: "#2d6a4f", leaf: "#40916c" }, (s) => {
  const parts = [];
  const R = 6.5 * s;
  const petal = hexRgb("#ffffff"), petal2 = hexRgb("#fff9db"), diskC = hexRgb("#ffb703");
  const stemC = hexRgb("#2d6a4f"), leafC = hexRgb("#40916c");
  const NR = 14;
  for (let k = 0; k < NR; k++) {
    const a = (k / NR) * Math.PI * 2;
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const px = Math.cos(a) * R * (0.28 + u * 0.72);
      const py = Math.sin(a) * R * (0.28 + u * 0.72);
      const w = Math.sin(u * Math.PI) * 0.55;
      for (let j = -1; j <= 1; j++) {
        parts.push(P(px + Math.cos(a + Math.PI / 2) * j * w * 0.4, py + Math.sin(a + Math.PI / 2) * j * w * 0.4,
          i > 8 ? "'" : ":", mixRgb(petal, petal2, u), 0.15 + u * 0.3));
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4, r = R * 0.24 * Math.sqrt(i / 40);
    parts.push(P(Math.cos(a) * r, Math.sin(a) * r * 0.95, "xo+*"[i % 4], diskC, 0.2));
  }
  parts.push(...stemParts(0, R * 0.35, 0, R * 3, stemC, leafC, 0.55));
  return parts;
});

/* ---------- 11. LAVENDER — vertical spike of florets ---------- */
F("lavender", "-", { floret: "#9d6bff", floret2: "#c9b1ff", stem: "#5a7d5a", leaf: "#7ba05b" }, (s) => {
  const parts = [];
  const R = 6.5 * s;
  const fl = hexRgb("#9d6bff"), fl2 = hexRgb("#c9b1ff"), stemC = hexRgb("#5a7d5a"), leafC = hexRgb("#7ba05b");
  // main spike: florets dense at top tapering down
  for (let i = 0; i < 60; i++) {
    const u = i / 60;
    const y = -R * 1.5 + u * R * 2.6;
    const spread = R * (0.5 - u * 0.28) * (0.4 + 0.6 * Math.abs(Math.sin(i * 2.7)));
    const x = Math.sin(i * 1.3) * spread * 0.5 + (i % 2 ? spread * 0.4 : -spread * 0.4);
    parts.push(P(x, y, "xo+"[i % 3], mixRgb(fl, fl2, u), 0.15 + u * 0.4));
  }
  // thin stem + narrow leaves
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    parts.push(P(Math.sin(u * 2) * 0.3, -R * 0.2 + u * R * 1.9, "|", stemC, 0.6 + u * 0.3));
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      parts.push(P(side * (0.4 + u * 1.1), R * 1.2 + u * R * 0.5, "~", leafC, 0.65));
    }
  }
  return parts;
});

/* ---------- 12. HYDRANGEA — dome of tiny florets ---------- */
F("hydrangea", "=", { floret: "#a8dadc", floret2: "#cdb4db", floret3: "#ffc8dd", stem: "#52796f", leaf: "#2f3e46" }, (s) => {
  const parts = [];
  const R = 6.8 * s;
  const c1 = hexRgb("#a8dadc"), c2 = hexRgb("#cdb4db"), c3 = hexRgb("#ffc8dd");
  const stemC = hexRgb("#52796f"), leafC = hexRgb("#2f3e46");
  const rnd = mulberry(99);
  // dome of florets
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = Math.sqrt(rnd()) * R * 0.95;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr * 0.8 - R * 0.15 + rr * rr * 0.12; // dome curve
    const col = [c1, c2, c3][i % 3];
    parts.push(P(x, y, "xo+"[i % 3], col, 0.15 + rr / R * 0.35));
    // tiny 4-petal cross on some
    if (i % 4 === 0) {
      parts.push(P(x - 0.5, y, "'", col, 0.3), P(x + 0.5, y, "'", col, 0.3),
        P(x, y - 0.5, ".", col, 0.3), P(x, y + 0.5, ".", col, 0.3));
    }
  }
  // strong stem + big serrated leaves
  parts.push(...stemParts(0, R * 0.6, 0, R * 2.8, stemC, leafC, 0.55));
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      parts.push(P(side * (R * 0.3 + u * R * 0.8), R * 1.6 + u * R * 0.8, u > 0.5 ? "o" : "~", leafC, 0.6));
    }
  }
  return parts;
});
