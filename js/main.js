/* main.js — engine, scene timeline, interactions for "the garden of one eye" */

const G = {
  cols: 0, rows: 0, cell: 10, w: 0, h: 0,
  time: 0, mouse: { x: 0, y: 0 },
  parts: [],
  scene: "title", sceneT: 0,
  name: "", line: "",
  chosen: -1, hoverFlower: -1,
  quality: 1,
  eye: null, eyeParts: null,
  flowers: [],
  nameParts: [], lineParts: [],
  ecgParts: [], glowParts: [],
  matrixMode: 0,
};

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const $ = id => document.getElementById(id);

/* ---------------- boot / resize ---------------- */

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  G.w = window.innerWidth; G.h = window.innerHeight;
  canvas.width = G.w * dpr; canvas.height = G.h * dpr;
  canvas.style.width = G.w + "px"; canvas.style.height = G.h + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  G.cell = clamp(Math.min(G.w / 175, G.h / 105), 7, 11);
  G.cols = Math.ceil(G.w / G.cell);
  G.rows = Math.ceil(G.h / G.cell);
  G.quality = clamp(105000 / (G.cols * G.rows), 0.45, 1);
}
window.addEventListener("resize", resize);
resize();

/* ---------------- particle helpers ---------------- */

function mkParticle(x, y, ch, c, mode, extra) {
  return Object.assign({
    x, y, vx: 0, vy: 0, tx: x, ty: y, ch, c,
    baseC: c.slice(),
    mode: mode || "idle", seed: Math.random() * 1000,
    alpha: 1, dead: false, life: undefined,
  }, extra || {});
}

/* ---------------- ambient dust (title screen) ---------------- */

const dustParts = [];
function buildDust() {
  dustParts.length = 0;
  const n = Math.round(380 * G.quality);
  for (let i = 0; i < n; i++) {
    dustParts.push(mkParticle(
      Math.random() * G.cols, Math.random() * G.rows,
      " .·:;"[(Math.random() * 5) | 0],
      mixRgb([120, 90, 160], [220, 160, 230], Math.random()),
      "dust"
    ));
  }
}
buildDust();

/* ---------------- heartbeat scene ---------------- */

function ecgY(u) {
  const g = (c, w, a) => a * Math.exp(-Math.pow((u - c) / w, 2));
  return -(g(0.16, 0.012, 0.25) + g(0.24, 0.006, 1.0) - g(0.27, 0.008, 0.35) + g(0.30, 0.02, 0.3));
}

function buildHeartbeat() {
  G.ecgParts = []; G.glowParts = [];
  const cy = G.rows * 0.52;
  const x0 = G.cols * 0.08, x1 = G.cols * 0.92;
  const N = Math.round(1400 * G.quality);
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const x = lerp(x0, x1, u);
    const y = cy + ecgY(u) * G.rows * 0.045;
    G.ecgParts.push(mkParticle(x, y, rampChar(0.3 + Math.abs(ecgY(u)) * 0.6),
      mixRgb([255, 140, 190], [255, 200, 220], Math.abs(ecgY(u))), "idle", { meta: { u } }));
  }
  const M = Math.round(340 * G.quality);
  for (let i = 0; i < M; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * G.cols * 0.09;
    G.glowParts.push(mkParticle(G.cols / 2 + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6,
      " .·:;+*"[(Math.random() * 6) | 0],
      mixRgb([200, 90, 160], [255, 170, 210], Math.random()), "idle",
      { meta: { a, r, sp: 0.2 + Math.random() * 0.5 } }));
  }
  G.parts.push(...G.ecgParts, ...G.glowParts);
}

/* ---------------- eye scene ---------------- */

function buildEyeScene(kind) {
  // kind: 'main' (big, center) | 'merge' (higher, tinted, slightly smaller)
  const tinted = kind === "merge";
  const chosenDef = tinted && G.chosen >= 0 ? FLOWERS[G.chosen].def : null;
  const tint = chosenDef && chosenDef.palette.petal ? hexRgb(chosenDef.palette.petal) : null;

  const cx = G.cols / 2;
  const cy = kind === "merge" ? G.rows * 0.26 : G.rows * 0.44;
  const scale = (kind === "merge" ? 0.85 : 1) * clamp(Math.min(G.cols / 150, G.rows / 80), 0.6, 1.1);
  G.eye = buildEye(cx, cy, scale, G.quality * 0.7);
  G.eyeParts = [];
  for (const s of G.eye.parts) {
    const c = (tinted && tint && (s.meta.kind === "iris" || s.meta.kind === "limbal" || s.meta.kind === "spark"))
      ? mixRgb(s.c, tint, 0.4) : s.c;
    const p = mkParticle(
      s.x + (Math.random() - 0.5) * G.cols * 0.8,
      s.y + (Math.random() - 0.5) * G.rows * 0.8,
      s.ch, c, "eyefly");
    p.meta = s.meta;
    p.baseC = c.slice();
    G.eyeParts.push(p);
  }
  G.parts.push(...G.eyeParts);
  eyeState.openness = kind === "merge" ? 0.1 : 0.15;
  eyeState.blinkT = -1; eyeState.nextBlink = 2.5;
}

function scatterEye() {
  if (!G.eyeParts) return;
  const cx = G.eye.cx, cy = G.eye.cy;
  for (const p of G.eyeParts) {
    p.mode = "free";
    const a = Math.atan2(p.y - cy, p.x - cx) + (Math.random() - 0.5);
    const sp = 0.5 + Math.random() * 1.4;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 0.4;
    p.fade = true;
    p.life = 3 + Math.random() * 2;
  }
  G.eyeParts = null;
}

/* ---------------- flowers ---------------- */

function flowerScale() { return clamp(Math.min(G.cols / 210, G.rows / 95), 0.5, 1); }

function buildFlowers() {
  G.flowers = [];
  const K = 2.1 * flowerScale();           // cells per flower-local unit
  const perRow = 6;
  const grounds = [G.rows * 0.58, G.rows * 0.85];
  FLOWERS.forEach((def, i) => {
    const row = (i / perRow) | 0, col = i % perRow;
    const inRow = Math.min(perRow, FLOWERS.length - row * perRow);
    const spacing = G.cols / (inRow + 1);
    const gx = spacing * (col + 1) + (G.cols - spacing * (inRow + 1)) / 2;
    const gy = grounds[row];
    const raw = def.emit(1, G.quality * 0.75);
    let yMax = 0;
    for (const s of raw) yMax = Math.max(yMax, s.y);
    const parts = [];
    for (const sp of raw) {
      const wx = gx + sp.x * K;
      const wy = gy - (yMax - sp.y) * K;
      const p = mkParticle(
        wx + (Math.random() - 0.5) * G.cols,
        wy + (Math.random() - 0.5) * G.rows,
        sp.ch, sp.c, "flower");
      p.flower = i;
      p.sx = sp.x; p.sy = sp.y;          // flower-local spec coords
      p.bloomD = sp.d || 0;
      p.isStem = sp.y > yMax * 0.7;
      p.baseC = sp.c.slice();
      p.baseCh = sp.ch;
      p.alpha = sp.a !== undefined ? sp.a : 1;
      p.mote = !!sp.mote;
      parts.push(p);
    }
    G.parts.push(...parts);
    G.flowers.push({ def, index: i, parts, gx, gy, yMax, K, bloomT: -1, state: "wait" });
  });
}

/* scene choreography frame for a flower: {ox,oy,k} — origin + scale */
function flowerFrame(f) {
  let ox = f.gx, oy = f.gy, sc = 1;
  const post = ["chosen", "bouquet", "merge", "endcard"].includes(G.scene);
  if (post) {
    const t = easeInOut(clamp(G.sceneT / (G.scene === "chosen" ? 3.5 : 3), 0, 1));
    if (f.index === G.chosen) {
      ox = lerp(f.gx, G.cols / 2, t);
      oy = lerp(f.gy, G.rows * 0.92, t);
      sc = lerp(1, 1.55, t);
    } else {
      const others = G.flowers.filter(x => x.index !== G.chosen);
      const idx = others.findIndex(x => x.index === f.index);
      const ringN = others.length;
      const a = (idx / ringN) * Math.PI * 2 - Math.PI / 2;
      const radX = G.cols * 0.3, radY = G.rows * 0.15;
      const headY = G.rows * 0.55 + Math.sin(a) * radY;
      const headX = G.cols / 2 + Math.cos(a) * radX;
      const headLift = f.yMax * f.K * sc * 0.55;
      ox = lerp(f.gx, headX, t);
      oy = lerp(f.gy, headY + headLift, t);
      sc = lerp(1, 0.8, t);
    }
  }
  return { ox, oy, k: f.K * sc };
}

/* world target for one flower particle, honoring scene choreography */
function flowerTarget(f, p, bloom) {
  const fr = flowerFrame(f);
  const bx = fr.ox + p.sx * fr.k;
  const by = fr.oy - (f.yMax - p.sy) * fr.k;
  // bloom: grow from bloom origin
  const obx = fr.ox, oby = fr.oy - f.yMax * fr.k * 0.55;
  return [lerp(obx, bx, bloom), lerp(oby, by, bloom)];
}

/* ---------- flower sprites: render a bloomed flower once, blit per frame ---------- */

function buildFlowerSprite(f) {
  const k = f.K; // cells per unit at sc = 1
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of f.parts) {
    minX = Math.min(minX, p.sx); maxX = Math.max(maxX, p.sx);
    minY = Math.min(minY, p.sy); maxY = Math.max(maxY, p.sy);
  }
  const pad = 1.5;
  minX -= pad; minY -= pad; maxX += pad; maxY += pad;
  f.minX = minX; f.minY = minY; f.maxX = maxX; f.maxY = maxY;
  const w = Math.max(2, Math.ceil((maxX - minX) * k * G.cell));
  const h = Math.max(2, Math.ceil((maxY - minY) * k * G.cell));
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d");
  g.font = `${Math.round(G.cell * 0.92)}px "Courier New",monospace`;
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const p of f.parts) {
    g.fillStyle = css(p.baseC, p.alpha);
    g.fillText(p.baseCh, (p.sx - minX) * k * G.cell, (p.sy - minY) * k * G.cell);
  }
  f.sprite = { cv, w, h };
  for (const p of f.parts) p.hidden = true;
}

function drawFlowerSprite(f) {
  if (!f.sprite) return;
  const fr = flowerFrame(f);
  const left = fr.ox + f.minX * fr.k;
  const top = fr.oy - (f.yMax - f.minY) * fr.k;
  const w = (f.maxX - f.minX) * fr.k * G.cell;
  const h = (f.maxY - f.minY) * fr.k * G.cell;
  const hovered = G.scene === "pick" && G.hoverFlower === f.index;
  const pulse = hovered ? 1 + Math.sin(G.time * 5) * 0.015 : 1;
  ctx.drawImage(f.sprite.cv, left * G.cell, top * G.cell, w * pulse, h * pulse);
}

function dissolveFlower(f) {
  if (!f.sprite) return;
  f.sprite = null;
  const rnd = Math.random;
  for (const p of f.parts) {
    p.hidden = false;
    if (p.isStem) continue;                    // stems stay planted
    const r = rnd();
    if (r < 0.08) {                            // a few petals drift away
      const [tx, ty] = flowerTarget(f, p, 1);
      p.x = tx; p.y = ty;
      p.mode = "free";
      const a = Math.random() * Math.PI * 2;
      p.vx = Math.cos(a) * (0.3 + Math.random() * 0.7);
      p.vy = -(0.6 + Math.random() * 1.4);
      p.life = 6 + Math.random() * 4;
    } else if (r < 0.12) {
      // sparse ghost petals remain
    } else {
      p.dead = true;
    }
  }
}

/* ---------------- name + line ---------------- */

function buildNameParticles() {
  for (const p of G.nameParts) p.dead = true;
  for (const p of G.lineParts) p.dead = true;
  G.nameParts = []; G.lineParts = [];

  const headCy = G.rows * 0.55;
  const gold = () => mixRgb([255, 205, 120], [255, 160, 210], Math.random());
  const nameSpecs = renderNameParticles(G.name || "beloved", {
    dim: { cols: G.cols, rows: G.rows, cell: G.cell },
    colorFn: () => gold(),
  });
  const total = Math.max(1, nameSpecs.length);
  const vScale = clamp(G.cols / (Math.sqrt(total) * 5), 0.55, 1.3);
  nameSpecs.forEach((s, i) => {
    const p = mkParticle(
      G.cols / 2 + (Math.random() - 0.5) * G.cols,
      headCy + (Math.random() - 0.5) * G.rows,
      s.ch, s.c, "textfly");
    p.tx = s.x;
    p.ty = headCy + (s.y - 12) * vScale;
    p.delay = (i / total) * 2.2;
    G.nameParts.push(p); G.parts.push(p);
  });

  const lineSpecs = renderLineParticles(G.line, {
    dim: { cols: G.cols, rows: G.rows, cell: G.cell },
  });
  const ly = headCy + G.rows * 0.15;
  lineSpecs.forEach((s, i) => {
    const p = mkParticle(
      G.cols / 2 + (Math.random() - 0.5) * G.cols,
      ly + (Math.random() - 0.5) * G.rows,
      s.ch, s.c, "textfly");
    p.tx = s.x;
    p.ty = ly + s.y * 1.3;
    p.delay = 2.4 + (i / Math.max(1, lineSpecs.length)) * 2.0;
    p.alpha = 0;
    G.lineParts.push(p); G.parts.push(p);
  });
}

/* ---------------- scene control ---------------- */

function toScene(name) {
  const prev = G.scene;
  G.scene = name; G.sceneT = 0;
  if (prev === "heartbeat" && name !== "heartbeat") {
    for (const p of [...(G.ecgParts || []), ...(G.glowParts || [])]) p.dead = true;
  }
  if (prev === "eyeidle" && name === "gallery") scatterEye();
  AudioEngine.setScene(
    name === "title" ? "off" :
    (name === "endcard" || name === "garden" ? "garden" : "dark"));

  if (name === "heartbeat") buildHeartbeat();
  if (name === "eyeform") buildEyeScene("main");
  if (name === "merge") buildEyeScene("merge");
  if (name === "gallery" && !G.flowers.length) buildFlowers();
  if (name === "endcard") {
    // petals keep falling; name forms
    buildNameParticles();
  }
}

function nextScene() {
  switch (G.scene) {
    case "heartbeat": toScene("eyeform"); break;
    case "eyeform": toScene("eyeidle"); break;
    case "eyeidle": toScene("gallery"); break;
    case "gallery": toScene("pick"); $("pickHint").classList.remove("hidden"); break;
    case "pick": break;
    case "chosen": toScene("bouquet"); break;
    case "bouquet": toScene("merge"); break;
    case "merge": toScene("endcard"); break;
    case "endcard": break;
  }
}

/* ---------------- updaters ---------------- */

function updDust(dt) {
  for (const p of dustParts) {
    p.y -= dt * 0.6; p.x += Math.sin(G.time + p.seed) * dt * 0.3;
    if (p.y < -1) { p.y = G.rows + 1; p.x = Math.random() * G.cols; }
  }
}

function updHeartbeat() {
  const period = 1.9;
  const ph = (G.sceneT % period) / period;
  const headU = (G.sceneT * 0.55) % 1;
  for (const p of G.ecgParts) {
    const d = Math.abs(p.meta.u - headU);
    const near = Math.min(d, 1 - d);
    if (near < 0.025) { p.ch = "@#"[(p.seed | 0) % 2]; p.alpha = 1; }
    else { p.ch = rampChar(0.25 + Math.abs(ecgY(p.meta.u)) * 0.55); p.alpha = 0.4; }
  }
  const beat = Math.exp(-Math.pow((ph - 0.18) / 0.05, 2)) + 0.6 * Math.exp(-Math.pow((ph - 0.3) / 0.04, 2));
  for (const p of G.glowParts) {
    const r = p.meta.r * (1 + beat * 0.35);
    p.x = G.cols / 2 + Math.cos(p.meta.a + G.time * p.meta.sp) * r;
    p.y = G.rows * 0.52 + Math.sin(p.meta.a + G.time * p.meta.sp) * r * 0.6;
    p.ch = rampChar(0.3 + beat * 0.5 + Math.sin(G.time * 2 + p.seed) * 0.1);
    p.alpha = 0.4 + beat * 0.5;
  }
}

function updEye(dt) {
  if (!G.eye) return;
  eyeUpdate(dt, G.mouse.x, G.mouse.y, G.eye.cx, G.eye.cy);
  const forming = G.scene === "eyeform" || G.scene === "merge";
  for (const p of G.eyeParts) {
    const [tx, ty] = eyeTransform(p, G.eye);
    if (forming) {
      const stag = (p.seed % 1) * (G.scene === "merge" ? 2.5 : 1.8);
      const kk = smooth(clamp((G.sceneT - stag) / (G.scene === "merge" ? 6 : 5.5), 0, 1));
      p.x = lerp(p.x, tx, 0.015 + kk * 0.14);
      p.y = lerp(p.y, ty, 0.015 + kk * 0.14);
    } else {
      p.x = tx; p.y = ty;
    }
  }
}

function updFlowers(dt) {
  const active = ["gallery", "pick", "chosen", "bouquet", "merge", "endcard"].includes(G.scene);
  if (!active) return;
  for (const f of G.flowers) {
    // staggered bloom during gallery
    if (f.bloomT < 0 && G.scene === "gallery" && G.sceneT > f.index * 1.7) {
      f.bloomT = 0;
    }
    if (f.bloomT >= 0 && f.bloomT < 1) f.bloomT = Math.min(1, f.bloomT + dt / 3.4);

    const dissolving = G.scene === "merge" || G.scene === "endcard";
    if (dissolving && f.sprite) dissolveFlower(f);

    if (f.bloomT >= 1 && !f.sprite && !dissolving) buildFlowerSprite(f);
    if (f.sprite) continue; // blitted as one image — particles hidden

    for (const p of f.parts) {
      if (p.hidden || p.dead) continue;
      if (dissolving && !p.isStem && p.mode !== "free") {
        p.mode = "free";
        const [tx0, ty0] = flowerTarget(f, p, 1);
        p.x = tx0; p.y = ty0;
        const a = Math.random() * Math.PI * 2;
        const sp = 0.4 + Math.random() * 1.1;
        p.vx = Math.cos(a) * sp;
        p.vy = -(0.7 + Math.random() * 1.8);
        p.life = 6 + Math.random() * 4;
      }
      if (p.mode === "free") continue; // handled by updFree

      const d = p.bloomD || 0;
      const bloom = f.bloomT < 0 ? 0 : easeOut(clamp(f.bloomT * 1.2 - d * 0.4, 0, 1));
      const [bx, by] = flowerTarget(f, p, bloom);
      // pollen motes drift on their own small orbits
      const tx = bx + (p.mote ? Math.sin(G.time * 0.9 + p.seed) * 1.1 : 0);
      const ty = by + (p.mote ? Math.cos(G.time * 0.7 + p.seed) * 0.9 : 0);
      const sway = Math.sin(G.time * 0.8 + f.index * 1.7 + p.seed * 0.1) * 0.35 * Math.min(1, Math.abs(p.sx) / 8 + 0.4);
      const kk = 1 - Math.pow(0.002, dt);
      p.x = lerp(p.x, tx + sway, kk);
      p.y = lerp(p.y, ty, kk);
      p.c = p.baseC;
      p.ch = p.baseCh;
    }
  }
}

function updText(dt) {
  for (const p of [...G.nameParts, ...G.lineParts]) {
    if (p.delay > 0) { p.delay -= dt; p.alpha = 0; continue; }
    const kk = 1 - Math.pow(0.005, dt);
    p.x = lerp(p.x, p.tx, kk);
    p.y = lerp(p.y, p.ty + Math.sin(G.time * 0.9 + p.seed) * 0.35, kk);
    p.alpha = Math.min(p.alpha === 0 ? 0.9 : p.alpha, 1);
    if (p.alpha < 1) p.alpha = Math.min(1, p.alpha + dt);
  }
}

/* free particles: falling petals, bursts, scattered eye */
function updFree(dt) {
  for (const p of G.parts) {
    if (p.dead || p.mode !== "free") continue;
    if (p.life !== undefined) {
      p.life -= dt;
      if (p.life < 2) p.alpha = Math.max(0, p.life / 2);
      if (p.life <= 0) { p.dead = true; continue; }
    }
    p.vy += dt * 0.14;
    p.vx *= (1 - dt * 0.4); p.vy *= (1 - dt * 0.1);
    p.x += (p.vx + Math.sin(G.time * 1.5 + p.seed) * 0.35) * dt * 7;
    p.y += p.vy * dt * 7;
    if (p.y > G.rows + 2 || p.x < -3 || p.x > G.cols + 3) p.dead = true;
  }
  G.parts = G.parts.filter(p => !p.dead);
}

/* ---------------- easter eggs ---------------- */

function triggerHeartBurst() {
  for (let i = 0; i < 320; i++) {
    const a = Math.random() * Math.PI * 2;
    const t = Math.random() * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    G.parts.push(mkParticle(
      G.mouse.x + hx * 0.3 + (Math.random() - 0.5) * 2,
      G.mouse.y - hy * 0.3 + (Math.random() - 0.5) * 2,
      "*+o", mixRgb([255, 80, 130], [255, 190, 205], Math.random()),
      "free", { vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5 - 0.6, life: 3 }));
  }
}

function spawnGhostFlower() {
  const specs = [];
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    specs.push({ x: G.cols * 0.88 + Math.cos(a) * 2.2, y: G.rows * 0.14 + Math.sin(a) * 1.7,
      ch: "o", c: [240, 240, 255] });
  }
  for (const s of specs) {
    const p = mkParticle(s.x, s.y, s.ch, s.c, "idle");
    p.life = 6; p.mode = "free"; p.vy = -0.05;
    G.parts.push(p);
  }
}

function spawnFallingPetal() {
  const f = G.flowers[(Math.random() * G.flowers.length) | 0];
  if (!f || f.bloomT < 0.6) return;
  const col = f.def.palette.petal ? hexRgb(f.def.palette.petal) : [255, 150, 180];
  G.parts.push(mkParticle(
    f.gx + (Math.random() - 0.5) * 8, f.gy - f.yMax * f.K * 0.5 - Math.random() * 6,
    "o*.,"[(Math.random() * 4) | 0], col, "free",
    { vx: (Math.random() - 0.5) * 0.4, vy: 0.1 + Math.random() * 0.25, life: 8 }));
}

/* ---------------- input ---------------- */

const KEY_FLOWER = { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4, "6": 5, "7": 6, "8": 7, "9": 8, "0": 9, "-": 10, "=": 11 };
let typedBuffer = "", eyeClicks = 0, petalTimer = 0;

window.addEventListener("mousemove", e => {
  G.mouse.x = e.clientX / G.cell; G.mouse.y = e.clientY / G.cell;
});
window.addEventListener("mousedown", () => { onTap(); });
window.addEventListener("touchstart", e => {
  const t = e.touches[0];
  G.mouse.x = t.clientX / G.cell; G.mouse.y = t.clientY / G.cell;
  onTap();
}, { passive: true });
window.addEventListener("touchmove", e => {
  const t = e.touches[0];
  G.mouse.x = t.clientX / G.cell; G.mouse.y = t.clientY / G.cell;
}, { passive: true });

window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  typedBuffer = (typedBuffer + k).slice(-4);
  if (typedBuffer === "love") { typedBuffer = ""; triggerHeartBurst(); }
  if (k === "m") G.matrixMode = 4;
  if (k === "n" && G.scene === "endcard") reopenDedicate();

  if (G.scene === "pick") {
    const idx = KEY_FLOWER[e.key];
    if (idx !== undefined && idx < FLOWERS.length) chooseFlower(idx);
    return;
  }
  if ((G.scene === "eyeidle" || G.scene === "eyeform") && (e.key === " " || e.key === "Enter")) nextScene();
});

function onTap() {
  if (G.scene === "pick") {
    let best = -1, bd = Math.pow(G.cols * 0.1, 2);
    for (const f of G.flowers) {
      if (f.bloomT < 0.8) continue;
      const d = dist2(G.mouse.x, G.mouse.y, f.gx, f.gy - f.yMax * f.K * 0.5);
      if (d < bd) { bd = d; best = f.index; }
    }
    if (best >= 0) chooseFlower(best);
    return;
  }
  if (G.scene === "eyeidle") { nextScene(); return; }
  if (G.scene === "gallery" && G.sceneT > 30) { nextScene(); return; }
  if (G.scene === "endcard" && Math.abs(G.mouse.y - G.rows * 0.55) < G.rows * 0.14) {
    reopenDedicate(); return;
  }
  if ((G.scene === "eyeidle" || G.scene === "eyeform") && G.eye) {
    eyeClicks++;
    if (eyeClicks >= 5) { eyeClicks = 0; eyeState.blinkT = 0; spawnGhostFlower(); }
  }
}

function chooseFlower(idx) {
  G.chosen = idx;
  G.hoverFlower = -1;
  $("pickHint").classList.add("hidden");
  toScene("chosen");
}

function reopenDedicate() {
  $("intro").classList.remove("hidden");
  $("nameInput").value = G.name;
  $("nameInput").focus();
}

$("beginBtn").addEventListener("click", () => {
  AudioEngine.init();
  if (AudioEngine.ctx && AudioEngine.ctx.state === "suspended") AudioEngine.ctx.resume();
  G.name = $("nameInput").value.trim() || "beloved";
  G.line = pickLine();
  $("intro").classList.add("hidden");
  toScene("heartbeat");
});
$("nameInput").addEventListener("keydown", e => {
  if (e.key === "Enter") $("beginBtn").click();
});

/* ---------------- render ---------------- */

function draw() {
  ctx.clearRect(0, 0, G.w, G.h);
  ctx.font = `${Math.round(G.cell * 0.92)}px "Courier New",monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (G.matrixMode > 0) {
    G.matrixMode -= 0.016;
    ctx.save();
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = "rgba(120,255,150,0.45)";
      ctx.fillText("01"[(Math.random() * 2) | 0], Math.random() * G.cols * G.cell, Math.random() * G.rows * G.cell);
    }
    ctx.restore();
  }

  // bloomed flowers as sprites (cheap blits)
  for (const f of G.flowers) if (f.sprite) drawFlowerSprite(f);

  for (const p of G.parts) {
    if (p.dead || p.hidden || p.alpha <= 0.02) continue;
    if (p.ch === " ") continue;
    ctx.fillStyle = css(p.c, p.alpha);
    ctx.fillText(p.ch, p.x * G.cell, p.y * G.cell);
  }
  for (const p of dustParts) {
    ctx.fillStyle = css(p.c, 0.5 + Math.sin(G.time * 2 + p.seed) * 0.3);
    ctx.fillText(p.ch, p.x * G.cell, p.y * G.cell);
  }
}

/* ---------------- main loop ---------------- */

let last = performance.now();
let wasSecond = -1;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt; G.sceneT += dt;

  // timed scene transitions
  if (G.scene === "heartbeat" && G.sceneT > 6.5) nextScene();
  if (G.scene === "eyeform" && G.sceneT > 7.5) nextScene();
  if (G.scene === "gallery" && G.sceneT > 47) nextScene();
  if (G.scene === "chosen" && G.sceneT > 4) nextScene();
  if (G.scene === "bouquet" && G.sceneT > 8) nextScene();
  if (G.scene === "merge" && G.sceneT > 10.5) nextScene();

  updDust(dt);
  if (G.scene === "heartbeat") updHeartbeat();
  if (["eyeform", "eyeidle", "merge", "endcard"].includes(G.scene)) updEye(dt);
  updFlowers(dt);
  if (G.scene === "endcard") updText(dt);
  updFree(dt);

  // hover detection during pick
  if (G.scene === "pick") {
    G.hoverFlower = -1;
    let bd = Math.pow(G.cols * 0.1, 2);
    for (const f of G.flowers) {
      if (f.bloomT < 0.8) continue;
      const d = dist2(G.mouse.x, G.mouse.y, f.gx, f.gy - f.yMax * f.K * 0.5);
      if (d < bd) { bd = d; G.hoverFlower = f.index; }
    }
    canvas.style.cursor = G.hoverFlower >= 0 ? "pointer" : "crosshair";
  }

  // ambient petals once the bouquet exists
  if (["bouquet", "merge", "endcard"].includes(G.scene)) {
    petalTimer -= dt;
    if (petalTimer <= 0) { petalTimer = 0.5 + Math.random() * 1.3; spawnFallingPetal(); }
  }

  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
