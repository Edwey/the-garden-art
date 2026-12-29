/* text.js — turn a name into hand-drawn ASCII "script" particles */

function sampleTextToParticles(text, fontSpec, colorFn, charFn) {
  // Draw text on a tight offscreen canvas, sample alpha -> particle specs.
  // Returns [{x,y,ch,c}] in "text cells" (origin top-left of text block).
  const fontPx = fontSpec.px;
  const font = `${fontSpec.weight || ""} ${fontPx}px ${fontSpec.family}`.trim();
  const meas = document.createElement("canvas").getContext("2d");
  meas.font = font;
  const tw = Math.ceil(meas.measureText(text).width) + fontPx * 0.6;
  const th = Math.ceil(fontPx * 1.9);

  const off = document.createElement("canvas");
  off.width = Math.max(4, tw); off.height = Math.max(4, th);
  const g = off.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff";
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, off.width / 2, off.height / 2);
  // fatten strokes so ASCII sampling picks them up
  g.strokeStyle = "#fff";
  g.lineWidth = Math.max(1.5, fontPx * 0.07);
  g.lineJoin = "round";
  g.strokeText(text, off.width / 2, off.height / 2);

  const img = g.getImageData(0, 0, off.width, off.height).data;
  const parts = [];
  const sample = fontSpec.sample;
  for (let y = 0; y < off.height; y += sample) {
    for (let x = 0; x < off.width; x += sample) {
      const a = img[(y * off.width + x) * 4 + 3];
      if (a > 60) {
        const darkness = a / 255;
        parts.push({
          x: x / sample,
          y: y / sample,
          ch: charFn ? charFn(darkness) : softChar(1 - darkness * 0.4),
          c: colorFn ? colorFn(parts.length) : [240, 220, 255],
        });
      }
    }
  }
  return parts;
}

function renderNameParticles(name, opts = {}) {
  const { cols } = opts.dim || { cols: G.cols };
  const cell = opts.dim ? opts.dim.cell : G.cell;
  const specs = sampleTextToParticles(name || "beloved", {
    px: Math.min(cell * 8, 72),
    weight: "",
    family: '"Segoe Script","Brush Script MT","Snell Roundhand","Apple Chancery",cursive',
    sample: Math.max(2, Math.round(cell * 0.7)),
  }, opts.colorFn, opts.charFn);
  // center horizontally; return in cell coords relative to cols
  const maxX = Math.max(...specs.map(s => s.x), 1);
  const offX = (cols - maxX) / 2;
  return specs.map(s => ({ ...s, x: s.x + offX }));
}

function renderLineParticles(line, opts = {}) {
  const { cols } = opts.dim || { cols: G.cols };
  const cell = opts.dim ? opts.dim.cell : G.cell;
  const specs = sampleTextToParticles(line, {
    px: Math.min(cell * 3, 26),
    weight: "",
    family: '"Courier New",monospace',
    sample: Math.max(2, Math.round(cell * 0.65)),
  });
  const maxX = Math.max(...specs.map(s => s.x), 1);
  const offX = (cols - maxX) / 2;
  return specs.map(s => ({ ...s, x: s.x + offX, c: [175, 145, 205] }));
}
