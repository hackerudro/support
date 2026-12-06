// Turns the logo artwork on a white background into a transparent, trimmed PNG.
// Method: "colour to alpha" against white. Each pixel's opacity is how far it is from white,
// and its colour is un-blended accordingly, so soft glows stay soft instead of getting a white halo.
// Output:
//   brand/logo-transparent.png   full resolution, trimmed (source for favicons and the social image)
//   public/images/logo.png       360 px wide, used on the site (also encoded to logo.webp)
// Usage: npm run logo   (reads brand/logo-original.webp)

import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/support-config.mjs';

const input = process.argv[2] || join(ROOT, 'brand/logo-original.webp');
const src = 'data:image/webp;base64,' + readFileSync(input).toString('base64');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const result = await page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const im = ctx.getImageData(0, 0, w, h);
  const d = im.data;
  const N = w * h;
  // "Whiteness distance" of each pixel: 0 = pure white, 1 = fully coloured.
  const dist = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const i = k * 4;
    dist[k] = Math.max(255 - d[i], 255 - d[i + 1], 255 - d[i + 2]) / 255;
  }
  const LIGHT = 0.25;
  // 1) Background = light pixels connected to the image border (flood fill).
  const bg = new Uint8Array(N);
  const stack = [];
  const seed = (k) => {
    if (!bg[k] && dist[k] < LIGHT) {
      bg[k] = 1;
      stack.push(k);
    }
  };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  const flood = () => {
    while (stack.length) {
      const k = stack.pop();
      const x = k % w, y = (k / w) | 0;
      if (x > 0) seed(k - 1);
      if (x < w - 1) seed(k + 1);
      if (y > 0) seed(k - w);
      if (y < h - 1) seed(k + w);
    }
  };
  flood();
  // 2) Large enclosed light areas (letter counters) are background too.
  //    Small light areas are the artwork's own highlights and stay opaque.
  const seen = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    if (bg[k] || seen[k] || dist[k] >= LIGHT) continue;
    const comp = [k];
    seen[k] = 1;
    for (let j = 0; j < comp.length; j++) {
      const q = comp[j];
      const x = q % w, y = (q / w) | 0;
      for (const n of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, y > 0 ? q - w : -1, y < h - 1 ? q + w : -1]) {
        if (n >= 0 && !seen[n] && !bg[n] && dist[n] < LIGHT) {
          seen[n] = 1;
          comp.push(n);
        }
      }
    }
    if (comp.length > 2500) for (const q of comp) bg[q] = 1;
  }
  // 3) Pixels within 2 px of the background are anti-aliased edges: they get colour-to-alpha too.
  const edge = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    if (!bg[k]) continue;
    const x = k % w, y = (k / w) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && xx < w && yy >= 0 && yy < h) edge[yy * w + xx] = 1;
    }
  }
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      const i = k * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      let a;
      if (!edge[k]) {
        a = 1; // inside the artwork: keep the pixel exactly as drawn
      } else {
        a = dist[k];
        // Compression noise in the near-white background becomes fully transparent.
        a = a < 0.035 ? 0 : Math.min(1, (a - 0.035) / (1 - 0.035));
      }
      if (a === 0) {
        d[i + 3] = 0;
        continue;
      }
      const un = (v) => Math.max(0, Math.min(255, Math.round((v - 255 * (1 - a)) / a)));
      d[i] = un(r);
      d[i + 1] = un(g);
      d[i + 2] = un(b);
      d[i + 3] = Math.round(a * 255);
      if (a > 0.1) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  ctx.putImageData(im, 0, 0);
  const pad = Math.round((maxX - minX) * 0.02);
  const cx = Math.max(0, minX - pad), cy = Math.max(0, minY - pad);
  const cw = Math.min(w, maxX + pad + 1) - cx, ch = Math.min(h, maxY + pad + 1) - cy;
  const full = document.createElement('canvas');
  full.width = cw;
  full.height = ch;
  full.getContext('2d').drawImage(c, cx, cy, cw, ch, 0, 0, cw, ch);
  const small = document.createElement('canvas');
  small.width = 360;
  small.height = Math.round((ch / cw) * small.width);
  const sctx = small.getContext('2d');
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(full, 0, 0, small.width, small.height);
  return {
    full: full.toDataURL('image/png'),
    small: small.toDataURL('image/png'),
    size: [cw, ch],
    smallSize: [small.width, small.height]
  };
}, src);
await browser.close();

const save = (dataUrl, rel) => writeFileSync(join(ROOT, rel), Buffer.from(dataUrl.split(',')[1], 'base64'));
save(result.full, 'brand/logo-transparent.png');
save(result.small, 'public/images/logo.png');
console.log(`brand/logo-transparent.png ${result.size.join('x')}`);
console.log(`public/images/logo.png ${result.smallSize.join('x')}`);
