import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export const VIEWPORTS = [
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-360', width: 360, height: 800 }
];

/** Collects console errors, page errors, failed requests and HTTP errors. */
export function watchProblems(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`console.${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  return problems;
}

export async function expectNoOverflow(page: Page) {
  const { scroll, inner } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth
  }));
  expect(scroll, 'page must not scroll horizontally').toBeLessThanOrEqual(inner);
}

export async function expectNoEmDash(page: Page) {
  const html = await page.content();
  expect(html.includes(String.fromCharCode(0x2014)), 'em dash (U+2014) found in the page').toBe(false);
}

export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.help} [${v.nodes.map((n) => n.target.join(' ')).join(', ')}]`);
  expect(summary, 'axe accessibility violations').toEqual([]);
}

export async function waitForFigure(page: Page) {
  // The figure pauses while off screen (by design), so bring it into view first.
  await page.locator('[data-attractor]').scrollIntoViewIfNeeded();
  await page.waitForSelector('[data-attractor][data-state="done"]', { timeout: 30000 });
}
