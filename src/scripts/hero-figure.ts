// Drives the hero figure: develops the attractor progressively within a small
// per-frame time budget, pauses while off screen, respects reduced motion,
// and lets the visitor draw another one.
import { PRESETS, createAttractor } from './attractor-core.js';

type Params = { a: number; b: number; c: number; d: number };

const figure = document.querySelector<HTMLElement>('[data-attractor]');
const canvas = figure?.querySelector<HTMLCanvasElement>('canvas');
const button = figure?.querySelector<HTMLButtonElement>('[data-attractor-next]');
const paramsOut = figure?.querySelector<HTMLElement>('[data-attractor-params]');
const plate = figure?.querySelector<HTMLElement>('.plate');

if (figure && canvas && canvas.getContext('2d')) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fmt = (n: number) => (n < 0 ? '−' : '') + Math.abs(n).toFixed(2);
  let index = 0;
  let frame = 0;
  let visible = true;
  let run: (() => void) | null = null;

  // Backing-store size in device pixels, capped to keep the work bounded on large screens.
  const backing = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return Math.min(Math.max(240, Math.round(rect.width * dpr)), 1100);
  };
  const size = () => {
    const px = backing();
    canvas.width = px;
    canvas.height = px;
  };

  const draw = (p: Params) => {
    cancelAnimationFrame(frame);
    size();
    const r = createAttractor(canvas, p);
    if (paramsOut) {
      paramsOut.textContent = `a = ${fmt(p.a)}   b = ${fmt(p.b)}   c = ${fmt(p.c)}   d = ${fmt(p.d)}`;
    }
    figure.dataset.state = 'drawing';
    let budget = 7; // milliseconds of work per frame
    let frames = 0;
    const tick = () => {
      if (!visible) {
        run = tick;
        return;
      }
      const t0 = performance.now();
      while (performance.now() - t0 < budget && r.total < r.target) r.step(4000);
      frames++;
      // In reduced motion the image appears once, complete, with no visible build up.
      const done = r.total >= r.target;
      if (done || (!reduced.matches && frames % 2 === 0)) r.paint();
      if (r.total < r.target) {
        frame = requestAnimationFrame(tick);
      } else {
        figure.dataset.state = 'done';
        run = null;
      }
    };
    run = null;
    frame = requestAnimationFrame(tick);
  };

  new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
    if (visible && run) {
      const resume = run;
      run = null;
      frame = requestAnimationFrame(resume);
    }
  }).observe(plate ?? canvas);

  if (button) button.hidden = false;
  button?.addEventListener('click', () => {
    index = (index + 1) % PRESETS.length;
    draw(PRESETS[index] as Params);
  });

  // Redraw only when the canvas backing size really changes (width or pixel ratio).
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (Math.abs(backing() - canvas.width) > 32) draw(PRESETS[index] as Params);
    }, 250);
  });

  const start = () => draw(PRESETS[index] as Params);
  if ('requestIdleCallback' in window) {
    (window as Window & { requestIdleCallback: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback(start, { timeout: 600 });
  } else {
    setTimeout(start, 150);
  }
}
