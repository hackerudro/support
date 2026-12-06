// Tests for the real site, built from config/support.json.
import { test, expect } from '@playwright/test';
import { loadConfig, activeMethods, groupByCategory } from '../scripts/lib/support-config.mjs';
import { watchProblems, expectNoEmDash, expectAccessible, waitForFigure, expectNoOverflow } from './helpers';

const config = loadConfig();
const methods = groupByCategory(activeMethods(config)).flatMap((g) => g.methods);

test('loads with no console errors, failed requests or missing assets', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('./');
  await waitForFigure(page);
  await page.evaluate(() => document.fonts.ready);
  expect(problems).toEqual([]);
});

test('title, description and social metadata', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle(config.site.title);
  const meta = (sel: string) => page.locator(sel).first().getAttribute('content');
  expect(await meta('meta[name="description"]')).toBe(config.site.description);
  expect(await meta('meta[property="og:title"]')).toBe(config.site.title);
  expect(await meta('meta[property="og:site_name"]')).toBe(config.site.name);
  expect(await meta('meta[name="twitter:card"]')).toBe('summary_large_image');
  const ogImage = await meta('meta[property="og:image"]');
  expect(ogImage).toContain('images/og-image.png');
  if (config.site.url) {
    expect(ogImage!.startsWith('https://')).toBe(true);
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(config.site.url);
  }
  // Social image and icons exist and have the right size.
  const og = await page.request.get(new URL(ogImage!, page.url()).href.replace(/^https:\/\/[^/]+\/support\//, './'));
  expect(og.status()).toBe(200);
  for (const href of await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((els) => els.map((e) => (e as HTMLLinkElement).href))) {
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
});

test('structured data is valid and contains no private details', async ({ page }) => {
  await page.goto('./');
  const raw = await page.locator('script[type="application/ld+json"]').textContent();
  const data = JSON.parse(raw!);
  expect(data['@type']).toBe('Person');
  expect(data.name).toBe(config.creator.name);
  for (const key of ['email', 'telephone', 'birthDate', 'address', 'worksFor', 'taxID', 'identifier']) {
    expect(data[key], `structured data must not include ${key}`).toBeUndefined();
  }
});

test('Content Security Policy is present and nothing violates it', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  await page.goto('./');
  await waitForFigure(page);
  expect(await page.locator('meta[http-equiv="content-security-policy"]').count()).toBe(1);
  expect(violations).toEqual([]);
});

test('renders exactly the enabled and complete payment methods', async ({ page }) => {
  await page.goto('./');
  const rendered = await page.locator('[data-method]').evaluateAll((els) => els.map((e) => e.getAttribute('data-method')));
  expect(rendered).toEqual(methods.map((m) => m.id));
  if (methods.length === 0) {
    await expect(page.locator('[data-support-empty]')).toBeVisible();
    await expect(page.locator('[data-category]')).toHaveCount(0);
  }
  // Disabled methods never appear anywhere in the HTML.
  const html = await page.content();
  for (const [key, label] of [
    ['patreon', 'Support on Patreon'],
    ['gumroadMembership', 'Join on Gumroad'],
    ['gumroadCoffee', 'Buy Me a Coffee'],
    ['bitcoin', 'Support with Bitcoin']
  ] as const) {
    if (!config.support[key].enabled) expect(html.includes(label), `${key} is disabled but "${label}" is on the page`).toBe(false);
  }
  if (!config.support.bkash.enabled) expect(html.includes('data-method="bkash"')).toBe(false);
});

test('every external link is https and opens safely', async ({ page }) => {
  await page.goto('./');
  const links = await page.locator('a[target="_blank"]').evaluateAll((els) =>
    els.map((a) => ({ href: (a as HTMLAnchorElement).href, rel: a.getAttribute('rel') || '' }))
  );
  for (const l of links) {
    expect(l.href.startsWith('https://') || l.href.startsWith('mailto:'), l.href).toBe(true);
    expect(l.rel).toContain('noopener');
    expect(l.rel).toContain('noreferrer');
  }
});

test('no em dashes anywhere on the page', async ({ page }) => {
  await page.goto('./');
  await expectNoEmDash(page);
});

test('passes automated accessibility checks (axe, WCAG 2.1 AA)', async ({ page }) => {
  await page.goto('./');
  await waitForFigure(page);
  await expectAccessible(page);
});

test('section navigation scrolls to the right place', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator('#about-title')).toBeInViewport();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Support' }).click();
  await expect(page).toHaveURL(/#support$/);
  await expect(page.locator('#support-title')).toBeInViewport();
  await page.getByRole('link', { name: 'Support My Work' }).first().scrollIntoViewIfNeeded();
});

test('keyboard: skip link first, visible focus on every control', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Tab');
  const first = page.locator(':focus');
  await expect(first).toHaveText('Skip to content');
  await expect(first).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);

  await page.goto('./');
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      return { text: (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40), outline: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
    });
    if (!info) break;
    seen.push(info.text);
    expect(info.outline, `focus outline on "${info.text}"`).not.toBe('none');
    expect(info.width, `focus outline width on "${info.text}"`).toBeGreaterThanOrEqual(2);
  }
  expect(seen.length).toBeGreaterThan(4);
});

test('the hero figure draws, and "Draw another" changes it', async ({ page }) => {
  await page.goto('./');
  await waitForFigure(page);
  const painted = () =>
    page.evaluate(() => {
      const c = document.querySelector('[data-attractor] canvas') as HTMLCanvasElement;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n;
    });
  expect(await painted()).toBeGreaterThan(5000);
  const before = await page.locator('[data-attractor-params]').textContent();
  await page.getByRole('button', { name: 'Draw another' }).click();
  await waitForFigure(page);
  expect(await page.locator('[data-attractor-params]').textContent()).not.toBe(before);
  expect(await painted()).toBeGreaterThan(5000);
});

test('reduced motion: no entrance animation, figure still complete', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('./');
  await waitForFigure(page);
  const longAnimations = await page.evaluate(() =>
    document.getAnimations().filter((a) => {
      const t = a.effect?.getComputedTiming();
      return t && typeof t.duration === 'number' && t.duration > 1;
    }).length
  );
  expect(longAnimations).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  await expect(page.locator('h1')).toHaveCSS('opacity', '1');
  await context.close();
});

test('web fonts load', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => ({
    grotesk: document.fonts.check('500 48px "Space Grotesk"'),
    inter: document.fonts.check('400 16px "Inter"'),
    mono: document.fonts.check('400 13px "JetBrains Mono"')
  }));
  expect(loaded).toEqual({ grotesk: true, inter: true, mono: true });
});

test('works without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('./');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('[data-attractor] noscript')).toHaveCount(1);
  // Buttons that need JavaScript stay hidden instead of doing nothing.
  await expect(page.locator('[data-attractor-next]')).toBeHidden();
  await context.close();
});

test('404 page, robots.txt and sitemap.xml', async ({ page, request }) => {
  const res = await page.goto('./this-page-does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText("This page doesn't exist.");
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
  const robots = await request.get('./robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('User-agent: *');
  const sitemap = await request.get('./sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain('<urlset');
});

test('no horizontal overflow on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('./');
  await expectNoOverflow(page);
});

test('header items never overlap', async ({ page }) => {
  for (const width of [320, 360, 390, 430, 768, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('./');
    const boxes = await page.evaluate(() =>
      ['.brand .logo', '.brand-name', '.nav-link:not(.nav-support)', '.nav-support']
        .map((s) => document.querySelector(s) as HTMLElement | null)
        .filter((el): el is HTMLElement => !!el && el.offsetParent !== null)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right };
        })
    );
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i].left, `header item ${i} overlaps the previous one at ${width}px`).toBeGreaterThanOrEqual(boxes[i - 1].right);
    }
    expect(boxes[boxes.length - 1].right).toBeLessThanOrEqual(width);
  }
});
