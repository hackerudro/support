// Captures full-page screenshots at every required viewport and checks for
// horizontal overflow. Screenshots go to tests/screenshots/ for visual review.
// `screens` uses the real site, `screens-fixture` the all-enabled test fixture.
import { test } from '@playwright/test';
import { VIEWPORTS, expectNoOverflow, waitForFigure } from './helpers';

for (const vp of VIEWPORTS) {
  test(`layout at ${vp.width}x${vp.height}`, async ({ page }, info) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('./');
    await waitForFigure(page);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(1200); // let entrance animations finish
    await expectNoOverflow(page);
    const suffix = info.project.name === 'screens-fixture' ? '-all-methods' : '';
    await page.screenshot({ path: `tests/screenshots/${vp.name}${suffix}-top.png` });
    await page.screenshot({ path: `tests/screenshots/${vp.name}${suffix}-full.png`, fullPage: true });
  });
}
