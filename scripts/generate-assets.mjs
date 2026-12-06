// Generates raster assets with headless Chrome (via Playwright):
//   public/images/og-image.png        1200x630 social sharing image
//   public/images/attractor.png       800x800 still of the hero figure (no-JavaScript fallback)
//   public/icons/favicon-32.png       32x32 favicon (transparent)
//   public/icons/favicon-192.png      192x192 favicon / Android (transparent)
//   public/icons/apple-touch-icon.png 180x180 on the site background colour
// The GM logo comes from brand/logo-transparent.png (made by npm run logo).
// Text is rendered with the project's own self-hosted fonts.
// Usage: npm run assets

import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/support-config.mjs';

const font = (f) => 'data:font/woff2;base64,' + readFileSync(join(ROOT, 'src/assets/fonts', f)).toString('base64');
const core = readFileSync(join(ROOT, 'src/scripts/attractor-core.js'), 'utf8').replace(/^export /gm, '');
const logo = 'data:image/png;base64,' + readFileSync(join(ROOT, 'brand/logo-transparent.png')).toString('base64');

const fontCss = `
@font-face { font-family: 'Space Grotesk'; src: url(${font('space-grotesk-latin-wght-normal.woff2')}) format('woff2'); font-weight: 300 700; }
@font-face { font-family: 'Inter'; src: url(${font('inter-latin-wght-normal.woff2')}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'JetBrains Mono'; src: url(${font('jetbrains-mono-latin-wght-normal.woff2')}) format('woff2'); font-weight: 100 800; }
`;

// Renders an attractor fully into a canvas with the given id.
const renderAttractor = (id, preset) => `
${core}
(() => {
  const c = document.getElementById('${id}');
  const r = createAttractor(c, PRESETS[${preset}]);
  while (r.total < r.target) r.step(50000);
  r.paint();
  document.body.dataset.ready = 'true';
})();
`;

const ogHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss}
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; background: #080B12; overflow: hidden; }
body { position: relative; font-family: Inter, sans-serif; color: #F1F5F9; }
.rule { position: absolute; top: 0; bottom: 0; width: 1px; background: #1a2333; }
.plate { position: absolute; right: 64px; top: 55px; width: 520px; height: 520px; border: 1px solid #263247;
  background: radial-gradient(closest-side, rgba(96,165,250,0.08), transparent 75%), #0c111b; }
.plate::before, .plate::after { content: ''; position: absolute; width: 14px; height: 14px; border: solid #94A3B8; opacity: .6; }
.plate::before { top: 10px; left: 10px; border-width: 1px 0 0 1px; }
.plate::after { bottom: 10px; right: 10px; border-width: 0 1px 1px 0; }
canvas { width: 100%; height: 100%; display: block; }
.copy { position: absolute; left: 72px; top: 64px; bottom: 64px; width: 520px; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 16px; font-family: 'Space Grotesk'; font-size: 26px; font-weight: 500; letter-spacing: -0.01em; }
.brand img { height: 50px; width: auto; }
h1 { font-family: 'Space Grotesk'; font-weight: 500; font-size: 104px; line-height: 0.92; letter-spacing: -0.045em; margin-top: auto; }
.motto { margin-top: 36px; padding-top: 22px; border-top: 1px solid #263247; font-family: 'JetBrains Mono'; font-size: 22px; color: #94A3B8; display: flex; gap: 22px; }
.motto span:nth-child(2) { color: #60A5FA; }
.motto span:nth-child(3) { color: #67E8F9; }
</style></head><body>
<div class="rule" style="left:40px"></div><div class="rule" style="right:32px"></div>
<div class="copy">
  <div class="brand"><img src="${logo}" alt=""><span>Golam Morshed</span></div>
  <h1>Fuel My<br>Curiosity.</h1>
  <div class="motto"><span>Think.</span><span>Build.</span><span>Explore.</span></div>
</div>
<div class="plate"><canvas id="a" width="1040" height="1040"></canvas></div>
<script>${renderAttractor('a', 0)}</script>
</body></html>`;

const stillHtml = `<!doctype html><html><head><style>
html, body { margin: 0; width: 800px; height: 800px; background: #0c111b; }
canvas { display: block; width: 800px; height: 800px; }
</style></head><body><canvas id="a" width="800" height="800"></canvas><script>${renderAttractor('a', 0)}</script></body></html>`;

// The logo is wide, so it is centred in a square. `pad` is the margin as a fraction of the size.
const iconHtml = (size, { bg = 'transparent', pad = 0 } = {}) => `<!doctype html><html><head><style>
html, body { margin: 0; width: ${size}px; height: ${size}px; background: ${bg}; }
body { display: grid; place-items: center; }
img { display: block; width: ${Math.round(size * (1 - 2 * pad))}px; height: auto; }
</style></head><body><img src="${logo}" alt=""><script>
document.querySelector('img').decode().then(() => (document.body.dataset.ready = 'true'));
</script></body></html>`;

mkdirSync(join(ROOT, 'public/images'), { recursive: true });
mkdirSync(join(ROOT, 'public/icons'), { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
async function shot(html, width, height, out, { transparent = false } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(ROOT, out), omitBackground: transparent, type: 'png' });
  await page.close();
  console.log(`wrote ${out}`);
}

await shot(ogHtml, 1200, 630, 'public/images/og-image.png');
await shot(stillHtml, 800, 800, 'public/images/attractor.png');
await shot(iconHtml(32), 32, 32, 'public/icons/favicon-32.png', { transparent: true });
await shot(iconHtml(192, { pad: 0.02 }), 192, 192, 'public/icons/favicon-192.png', { transparent: true });
await shot(iconHtml(180, { bg: '#080B12', pad: 0.1 }), 180, 180, 'public/icons/apple-touch-icon.png');
await browser.close();
