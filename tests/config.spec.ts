// Unit tests for the config validator and the "what renders" filter.
// No browser needed. Each case starts from a known-good config and breaks one thing.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { validateConfig, activeMethods } from '../scripts/lib/support-config.mjs';

const fixture = JSON.parse(readFileSync('tests/fixtures/support.all-enabled.json', 'utf8'));
const clone = () => JSON.parse(JSON.stringify(fixture));
const ids = (c: unknown) => activeMethods(c).map((m: { id: string }) => m.id).sort();

test.beforeAll(() => {
  process.env.SUPPORT_CONFIG = 'tests/fixtures/support.all-enabled.json';
});

test('the all-enabled fixture is valid and renders all five methods', () => {
  expect(validateConfig(fixture).errors).toEqual([]);
  expect(ids(fixture)).toEqual(['bitcoin', 'bkash', 'gumroad-coffee', 'gumroad-membership', 'patreon']);
});

test('everything disabled renders nothing and is valid', () => {
  const c = clone();
  for (const k of Object.keys(c.support)) c.support[k].enabled = false;
  expect(validateConfig(c).errors).toEqual([]);
  expect(ids(c)).toEqual([]);
});

const invalid: Array<[string, (c: any) => void, RegExp]> = [
  ['string "false" as enabled', (c) => (c.support.patreon.enabled = 'false'), /patreon\.enabled must be true or false/],
  ['empty Patreon URL', (c) => (c.support.patreon.url = ''), /patreon: enabled but "url" is empty/],
  ['http instead of https', (c) => (c.support.patreon.url = 'http://www.patreon.com/x'), /https/],
  ['wrong domain', (c) => (c.support.patreon.url = 'https://patreon.com.evil.example/x'), /official domain|placeholder/],
  ['provider home page', (c) => (c.support.gumroadCoffee.url = 'https://gumroad.com/'), /home page/],
  ['credentials in URL', (c) => (c.support.patreon.url = 'https://user:pass@www.patreon.com/x'), /https/],
  ['placeholder URL', (c) => (c.support.patreon.url = 'https://www.patreon.com/your-page'), /placeholder/],
  ['price as string', (c) => (c.support.patreon.startingPrice = '3'), /startingPrice/],
  ['bad currency', (c) => (c.support.patreon.currency = 'dollars'), /currency/],
  ['null tier', (c) => (c.support.gumroadMembership.tiers = [null]), /tiers\[0\] must be an object/],
  ['off-site tier link', (c) => (c.support.gumroadMembership.tiers[1].url = 'https://example.com/x'), /tiers\[1\]\.url/],
  ['bKash without approval', (c) => (c.support.bkash.publicDisplayApproved = false), /publicDisplayApproved/],
  ['bKash bad number', (c) => (c.support.bkash.number = '12345'), /not a valid Bangladeshi/],
  ['bKash prototype key as type', (c) => (c.support.bkash.accountType = 'constructor'), /accountType/],
  ['bKash home page link', (c) => ((c.support.bkash.number = ''), (c.support.bkash.paymentLink = 'https://www.bkash.com/')), /home page/],
  ['missing QR file', (c) => (c.support.bkash.qrImage = 'images/nope.png'), /not found/],
  ['Bitcoin without legal review', (c) => (c.support.bitcoin.legalReviewConfirmed = false), /legalReviewConfirmed/],
  ['secret-looking key', (c) => (c.support.patreon.apiKey = 'x'), /Forbidden key/],
  ['private key field', (c) => (c.support.bitcoin.privateKey = 'x'), /Forbidden key/]
];

for (const [name, breakIt, message] of invalid) {
  test(`rejects: ${name}`, () => {
    const c = clone();
    breakIt(c);
    const { errors } = validateConfig(c);
    expect(errors.join('\n')).toMatch(message);
  });
}

test('invalid methods are never rendered, even if validation were skipped', () => {
  const c = clone();
  c.support.patreon.enabled = 'true';
  c.support.gumroadCoffee.url = 'https://gumroad.com/';
  c.support.bkash.publicDisplayApproved = false;
  c.support.bitcoin.legalReviewConfirmed = false;
  expect(ids(c)).toEqual(['gumroad-membership']);
});

test('the fixture Bitcoin address is rejected outside the test fixture', () => {
  const saved = process.env.SUPPORT_CONFIG;
  delete process.env.SUPPORT_CONFIG;
  try {
    expect(validateConfig(fixture).errors.join('\n')).toMatch(/genesis/);
    expect(ids(fixture)).not.toContain('bitcoin');
  } finally {
    process.env.SUPPORT_CONFIG = saved;
  }
});

test('production config: what is enabled is valid', () => {
  const prod = JSON.parse(readFileSync('config/support.json', 'utf8'));
  const saved = process.env.SUPPORT_CONFIG;
  delete process.env.SUPPORT_CONFIG;
  try {
    expect(validateConfig(prod).errors).toEqual([]);
    expect(prod.support.bitcoin.enabled).toBe(false);
  } finally {
    process.env.SUPPORT_CONFIG = saved;
  }
});
