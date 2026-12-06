// Tests every payment component using the all-enabled TEST fixture
// (tests/fixtures/support.all-enabled.json, built into dist-fixture/, never deployed).
import { test, expect } from '@playwright/test';
import { watchProblems, expectNoEmDash, expectAccessible, waitForFigure, expectNoOverflow } from './helpers';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('all categories and methods render in order', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('./');
  await waitForFigure(page);
  const cats = await page.locator('[data-category]').evaluateAll((els) => els.map((e) => e.getAttribute('data-category')));
  expect(cats).toEqual(['monthly', 'one-time', 'local']);
  const ids = await page.locator('[data-method]').evaluateAll((els) => els.map((e) => e.getAttribute('data-method')));
  expect(ids).toEqual(['patreon', 'gumroad-membership', 'gumroad-coffee', 'bitcoin', 'bkash']);
  await expect(page.locator('[data-support-empty]')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('Patreon card: price, recurring notice and a safe official link', async ({ page }) => {
  await page.goto('./');
  const card = page.locator('[data-method="patreon"]');
  await expect(card.getByText('From $3/month')).toBeVisible();
  await expect(card.getByText('Recurring monthly', { exact: true })).toBeVisible();
  await expect(card.getByText(/recurring monthly membership/i)).toBeVisible();
  const link = card.getByRole('link', { name: /Support on Patreon/ });
  await expect(link).toHaveAttribute('href', 'https://www.patreon.com/fixturecreator');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

test('Gumroad membership tiers and Coffee one-time details', async ({ page }) => {
  await page.goto('./');
  const membership = page.locator('[data-method="gumroad-membership"]');
  await expect(membership.getByText('Monthly Support, from $5/month')).toBeVisible();
  await expect(membership.getByRole('link', { name: /Patron, \$15\/month/ })).toHaveAttribute('href', /option=patron/);
  const coffee = page.locator('[data-method="gumroad-coffee"]');
  await expect(coffee.getByText('One-time', { exact: true })).toBeVisible();
  await expect(coffee.getByText(/Suggested amounts: \$5, \$10 or \$25\./)).toBeVisible();
  await expect(coffee.getByRole('link', { name: /Buy Me a Coffee/ })).toHaveAttribute('href', 'https://fixturecreator.gumroad.com/coffee');
});

test('bKash: copy number with an announced confirmation', async ({ page }) => {
  await page.goto('./');
  const card = page.locator('[data-method="bkash"]');
  await expect(card.getByText('01700-000000')).toBeVisible();
  await expect(card.getByText(/never ask for your PIN, password or OTP/)).toBeVisible();
  await card.getByRole('button', { name: 'Copy number' }).click();
  await expect(page.locator('[data-toast]')).toHaveText('bKash number copied to clipboard.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('01700000000');
  // The primary button copies too.
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await card.getByRole('button', { name: /Support via bKash/ }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('01700000000');
});

test('bKash: instructions expand and the QR dialog is keyboard accessible', async ({ page }) => {
  await page.goto('./');
  const card = page.locator('[data-method="bkash"]');
  const summary = card.getByText('How to send with bKash');
  await summary.click();
  await expect(card.getByText(/choose Send Money/)).toBeVisible();

  const open = card.getByRole('button', { name: 'Show QR code' });
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'bKash QR code' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  await open.click();
  await dialog.getByRole('button', { name: 'Close QR code' }).click();
  await expect(dialog).toBeHidden();
});

test('Bitcoin component works when (and only when) fully enabled', async ({ page }) => {
  await page.goto('./');
  const card = page.locator('[data-method="bitcoin"]');
  await expect(card.getByText('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBeVisible();
  await card.getByRole('button', { name: 'Copy address' }).click();
  await expect(page.locator('[data-toast]')).toHaveText('Bitcoin address copied to clipboard.');
});

test('fixture page: accessible, no em dash, no overflow on phones', async ({ page }) => {
  await page.goto('./');
  await waitForFigure(page);
  await expectAccessible(page);
  await expectNoEmDash(page);
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoOverflow(page);
  }
});
