// Clifford attractor renderer.
//   x(n+1) = sin(a * y(n)) + c * cos(a * x(n))
//   y(n+1) = sin(b * x(n)) + d * cos(b * y(n))
// Points are accumulated into a density buffer and tone mapped into colour,
// so the shape slowly "develops" like a photograph. Shared by the hero figure
// and by scripts/generate-assets.mjs (social image), so keep it dependency free.

export const PRESETS = [
  { a: -1.4, b: 1.6, c: 1.0, d: 0.7 },
  { a: 1.7, b: 1.7, c: 0.6, d: 1.2 },
  { a: -1.7, b: 1.3, c: -0.1, d: -1.2 },
  { a: 1.5, b: -1.8, c: 1.6, d: 0.9 },
  { a: -1.8, b: -2.0, c: -0.5, d: -0.9 },
  { a: 1.6, b: -0.6, c: -1.2, d: 1.6 },
  { a: -1.3, b: -1.3, c: -1.8, d: -1.9 }
];

// Colour ramp: transparent, then the site's blue, cyan, and near white at the densest points.
const RAMP = [
  [0.0, [96, 165, 250, 0]],
  [0.35, [96, 165, 250, 0.55]],
  [0.7, [103, 232, 249, 0.9]],
  [1.0, [241, 245, 249, 1]]
];

function ramp(t, out) {
  for (let i = 1; i < RAMP.length; i++) {
    if (t <= RAMP[i][0]) {
      const [t0, c0] = RAMP[i - 1];
      const [t1, c1] = RAMP[i];
      const k = (t - t0) / (t1 - t0);
      out[0] = c0[0] + (c1[0] - c0[0]) * k;
      out[1] = c0[1] + (c1[1] - c0[1]) * k;
      out[2] = c0[2] + (c1[2] - c0[2]) * k;
      out[3] = c0[3] + (c1[3] - c0[3]) * k;
      return out;
    }
  }
  out[0] = 241; out[1] = 245; out[2] = 249; out[3] = 1;
  return out;
}

/** Finds the bounds of the attractor so it can be centred and scaled. */
function measure(p) {
  let x = 0.1, y = 0.1;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 40000; i++) {
    const nx = Math.sin(p.a * y) + p.c * Math.cos(p.a * x);
    const ny = Math.sin(p.b * x) + p.d * Math.cos(p.b * y);
    x = nx; y = ny;
    if (i > 100) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, maxX, minY, maxY, x, y };
}

/**
 * Creates a renderer bound to a canvas.
 * width/height are in device pixels. `pad` is the margin as a fraction of the size.
 */
export function createAttractor(canvas, params, { pad = 0.08 } = {}) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const density = new Float32Array(w * h);
  const image = ctx.createImageData(w, h);
  const b = measure(params);
  const spanX = b.maxX - b.minX || 1;
  const spanY = b.maxY - b.minY || 1;
  const scale = Math.min((w * (1 - 2 * pad)) / spanX, (h * (1 - 2 * pad)) / spanY);
  const offX = (w - spanX * scale) / 2 - b.minX * scale;
  const offY = (h - spanY * scale) / 2 - b.minY * scale;
  let x = b.x, y = b.y;
  let max = 1;
  let total = 0;
  const colour = [0, 0, 0, 0];

  function step(count) {
    const { a, b: bb, c, d } = params;
    for (let i = 0; i < count; i++) {
      const nx = Math.sin(a * y) + c * Math.cos(a * x);
      const ny = Math.sin(bb * x) + d * Math.cos(bb * y);
      x = nx; y = ny;
      const px = (x * scale + offX) | 0;
      const py = (y * scale + offY) | 0;
      if (px >= 0 && px < w && py >= 0 && py < h) {
        const k = py * w + px;
        const v = ++density[k];
        if (v > max) max = v;
      }
    }
    total += count;
  }

  function paint() {
    const data = image.data;
    const logMax = Math.log1p(max);
    for (let k = 0; k < density.length; k++) {
      const v = density[k];
      const o = k * 4;
      if (v === 0) {
        data[o + 3] = 0;
        continue;
      }
      const t = Math.pow(Math.log1p(v) / logMax, 0.85);
      ramp(t, colour);
      data[o] = colour[0];
      data[o + 1] = colour[1];
      data[o + 2] = colour[2];
      data[o + 3] = colour[3] * 255;
    }
    ctx.putImageData(image, 0, 0);
  }

  return {
    step,
    paint,
    get total() {
      return total;
    },
    /** Iterations that give a well developed image for this canvas size. */
    target: Math.round(w * h * 7)
  };
}
