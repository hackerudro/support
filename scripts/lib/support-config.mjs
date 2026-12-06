// Shared support configuration logic.
// Used by the Astro page at build time and by scripts/validate-config.mjs.
// Plain JavaScript (ESM) so both Node scripts and Astro can import it.

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// When this file runs from scripts/lib the project root is two levels up. When Astro
// bundles it into the build, that path no longer applies, so fall back to the working
// directory (builds always run from the project root).
const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = /[\\/]scripts[\\/]lib$/.test(here) ? resolve(here, '..', '..') : process.cwd();
export const DEFAULT_CONFIG_PATH = resolve(ROOT, 'config', 'support.json');

/** Path of the config file in use. SUPPORT_CONFIG overrides it (used only for test fixtures). */
export function configPath() {
  return process.env.SUPPORT_CONFIG ? resolve(ROOT, process.env.SUPPORT_CONFIG) : DEFAULT_CONFIG_PATH;
}

export function loadConfig(path = configPath()) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

// Words that suggest a value was never replaced with real data.
const PLACEHOLDER = /(^|[^a-z])(example|placeholder|dummy|lorem|changeme)([^a-z]|$)|your[-_]?(name|page|link|number|url)|xxxx/i;

// Keys that must never appear in a public config file.
const FORBIDDEN_KEYS = /^(password|passwd|pin|otp|secret|token|apikey|api_key|privatekey|private_key|seed|seedphrase|mnemonic|recoveryphrase|recovery_phrase|routing|iban|swift|accountnumber|account_number|nid|passport|dob|dateofbirth|address_line|homeaddress)$/i;

const CATEGORY_LABELS = {
  monthly: 'Monthly support',
  'one-time': 'One-time support',
  local: 'Local support'
};
export const CATEGORY_ORDER = ['monthly', 'one-time', 'local'];

/** Parses an absolute URL. Rejects embedded credentials and non-default ports. */
function parseUrl(value) {
  try {
    const u = new URL(value);
    if (u.username || u.password || u.port) return null;
    return u;
  } catch {
    return null;
  }
}

const isPrice = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isCurrency = (v) => typeof v === 'string' && /^[A-Z]{3}$/.test(v);
const hasType = (t) => typeof t === 'string' && Object.prototype.hasOwnProperty.call(BKASH_ACCOUNT_TYPES, t);
// Publicly known example address (used only in the test fixture). Never valid for production.
const EXAMPLE_BTC = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';

/** Strict type checks, so that for example "enabled": "false" can never switch a method on. */
function checkTypes(s, errors) {
  const bools = {
    patreon: ['enabled'],
    gumroadMembership: ['enabled'],
    gumroadCoffee: ['enabled', 'customAmounts'],
    bkash: ['enabled', 'publicDisplayApproved'],
    bitcoin: ['enabled', 'legalReviewConfirmed']
  };
  for (const [key, fields] of Object.entries(bools)) {
    const m = s[key];
    if (m == null) continue;
    if (typeof m !== 'object' || Array.isArray(m)) {
      errors.push(`support.${key} must be an object.`);
      continue;
    }
    for (const f of fields) {
      if (f in m && typeof m[f] !== 'boolean') errors.push(`support.${key}.${f} must be true or false (without quotes).`);
    }
    if ('currency' in m && !isCurrency(m.currency)) errors.push(`support.${key}.currency must be a 3-letter code such as USD.`);
  }
}

export function hostIs(url, host) {
  const h = url.hostname.toLowerCase();
  return h === host || h.endsWith('.' + host);
}

/** Returns a normalized Bangladeshi mobile number (01XXXXXXXXX) or null. */
export function normalizeBdNumber(value) {
  if (typeof value !== 'string') return null;
  let digits = value.replace(/[\s()-]/g, '');
  if (digits.startsWith('+880')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('880')) digits = '0' + digits.slice(3);
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

/** Formats 01XXXXXXXXX as 01XXX-XXXXXX for readability. */
export function formatBdNumber(n) {
  return `${n.slice(0, 5)}-${n.slice(5)}`;
}

export const BKASH_LINK_STEPS = [
  'Tap Support via bKash to open the official bKash payment page.',
  'Enter any amount in BDT.',
  'Check the recipient name, then confirm in bKash.'
];

export const BKASH_ACCOUNT_TYPES = {
  personal: {
    menu: 'Send Money',
    label: 'Personal account',
    steps: [
      'Open the bKash app (or dial *247#) and choose Send Money.',
      'Enter the number shown here, or tap Copy number and paste it.',
      'Enter any amount in BDT. You may add "Support" as the reference.',
      'Check the name and number, then confirm in your own app.'
    ]
  },
  merchant: {
    menu: 'Make Payment',
    label: 'Merchant account',
    steps: [
      'Open the bKash app (or dial *247#) and choose Make Payment.',
      'Enter the merchant number shown here, or scan the QR code if one is shown.',
      'Enter any amount in BDT. You may add "Support" as the reference.',
      'Check the merchant name, then confirm in your own app.'
    ]
  }
};

function placeholderCheck(label, value, errors) {
  if (typeof value === 'string' && PLACEHOLDER.test(value)) {
    errors.push(`${label} looks like a placeholder ("${value}"). Use the real value or disable the method.`);
  }
}

function walkKeys(obj, path, errors) {
  if (!obj || typeof obj !== 'object') return;
  for (const [key, value] of Object.entries(obj)) {
    const here = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEYS.test(key)) {
      errors.push(`Forbidden key "${here}": secrets and private financial data never belong in the public config.`);
    }
    walkKeys(value, here, errors);
  }
}

function publicFileExists(relPath) {
  return existsSync(resolve(ROOT, 'public', relPath.replace(/^\/+/, '')));
}

function checkUrlMethod(id, m, hostRule, errors, warnings) {
  const url = parseUrl(m.url || '');
  if (!m.url) {
    errors.push(`${id}: enabled but "url" is empty.`);
    return false;
  }
  if (!url || url.protocol !== 'https:') {
    errors.push(`${id}: "url" must be a full https:// address.`);
    return false;
  }
  if (!hostRule(url)) {
    errors.push(`${id}: "url" (${m.url}) is not on the provider's official domain.`);
    return false;
  }
  if (url.pathname === '/' || url.pathname === '') {
    errors.push(`${id}: "url" points at the provider's home page, not your page.`);
    return false;
  }
  placeholderCheck(`${id}.url`, m.url, errors);
  for (const field of ['title', 'description', 'button']) {
    if (!m[field] || typeof m[field] !== 'string') {
      errors.push(`${id}: "${field}" text is missing.`);
    }
  }
  return errors.length === 0;
}

/**
 * Validates the whole config.
 * Rule: a disabled method may be incomplete. An enabled method must be complete and valid,
 * otherwise validation fails so a broken payment link can never be deployed.
 */
export function validateConfig(config) {
  const errors = [];
  const warnings = [];

  walkKeys(config, '', errors);
  checkTypes(config.support || {}, errors);

  const site = config.site || {};
  for (const field of ['name', 'title', 'description']) {
    if (!site[field]) errors.push(`site.${field} is required.`);
  }
  if (site.url) {
    const u = parseUrl(site.url);
    if (!u || u.protocol !== 'https:') errors.push('site.url must be a full https:// address.');
    else if (!site.url.endsWith('/')) errors.push('site.url must end with "/" (for example https://name.github.io/support/).');
    placeholderCheck('site.url', site.url, errors);
  } else {
    warnings.push('site.url is empty. Canonical and social links will be relative until it is set.');
  }
  if (site.socialImage && !publicFileExists(site.socialImage)) {
    errors.push(`site.socialImage "${site.socialImage}" was not found in public/.`);
  }

  const creator = config.creator || {};
  if (!creator.name) errors.push('creator.name is required.');
  if (creator.photo && !publicFileExists(creator.photo)) {
    errors.push(`creator.photo "${creator.photo}" was not found in public/.`);
  }
  if (creator.photo && !creator.photoAlt) errors.push('creator.photoAlt is required when a photo is set.');
  if (creator.contact?.enabled) {
    const c = parseUrl(creator.contact.url || '');
    if (!c || !['https:', 'mailto:'].includes(c.protocol)) {
      errors.push('creator.contact.url must be an https:// or mailto: address when contact is enabled.');
    }
    if (!creator.contact.label) errors.push('creator.contact.label is required when contact is enabled.');
    placeholderCheck('creator.contact.url', creator.contact.url, errors);
  }

  const s = config.support || {};

  // Patreon
  if (s.patreon?.enabled) {
    const before = errors.length;
    checkUrlMethod('patreon', s.patreon, (u) => hostIs(u, 'patreon.com'), errors, warnings);
    if (!isPrice(s.patreon.startingPrice)) errors.push('patreon.startingPrice must be a positive number (without quotes).');
    if (errors.length === before && !/\/(c\/)?[A-Za-z0-9_.-]+\/?$/.test(new URL(s.patreon.url).pathname)) {
      warnings.push('patreon.url does not look like a creator page (expected https://www.patreon.com/<name>).');
    }
  }

  // Gumroad membership
  if (s.gumroadMembership?.enabled) {
    checkUrlMethod('gumroadMembership', s.gumroadMembership, (u) => hostIs(u, 'gumroad.com'), errors, warnings);
    const m = s.gumroadMembership;
    if (m.price != null && !isPrice(m.price)) errors.push('gumroadMembership.price must be a positive number or null.');
    if (!Array.isArray(m.tiers)) errors.push('gumroadMembership.tiers must be an array (it can be empty).');
    else {
      m.tiers.forEach((t, i) => {
        if (!t || typeof t !== 'object') {
          errors.push(`gumroadMembership.tiers[${i}] must be an object.`);
          return;
        }
        if (!t.name || !isPrice(t.price)) errors.push(`gumroadMembership.tiers[${i}] needs a name and a positive price.`);
        if (t.url) {
          const tu = parseUrl(t.url);
          if (!tu || tu.protocol !== 'https:' || !hostIs(tu, 'gumroad.com') || tu.pathname.length < 2) {
            errors.push(`gumroadMembership.tiers[${i}].url must be an https://*.gumroad.com address.`);
          }
        }
      });
    }
  }

  // Gumroad Coffee
  if (s.gumroadCoffee?.enabled) {
    checkUrlMethod('gumroadCoffee', s.gumroadCoffee, (u) => hostIs(u, 'gumroad.com'), errors, warnings);
    const c = s.gumroadCoffee;
    if (!Array.isArray(c.suggestedAmounts) || c.suggestedAmounts.some((a) => !isPrice(a))) {
      errors.push('gumroadCoffee.suggestedAmounts must be a list of positive numbers.');
    }
    const u = parseUrl(c.url || '');
    if (u && !/coffee/i.test(u.pathname)) {
      warnings.push('gumroadCoffee.url does not contain "coffee". Gumroad Coffee pages usually look like https://<name>.gumroad.com/coffee.');
    }
  }

  // bKash
  if (s.bkash?.enabled) {
    const b = s.bkash;
    if (b.publicDisplayApproved !== true) {
      errors.push('bkash: enabled, but publicDisplayApproved is not true. The owner must approve publishing these details.');
    }
    if (!hasType(b.accountType)) {
      errors.push(`bkash.accountType must be one of: ${Object.keys(BKASH_ACCOUNT_TYPES).join(', ')}.`);
    }
    const n = b.number ? normalizeBdNumber(b.number) : null;
    if (b.number && !n) errors.push('bkash.number is not a valid Bangladeshi mobile number (01XXXXXXXXX).');
    if (b.paymentLink) {
      const pl = parseUrl(b.paymentLink);
      if (!pl || pl.protocol !== 'https:' || !hostIs(pl, 'bkash.com') || pl.pathname.length < 2) {
        errors.push('bkash.paymentLink must be an official https://*.bkash.com payment page (not the home page).');
      }
      placeholderCheck('bkash.paymentLink', b.paymentLink, errors);
    }
    if (!n && !b.paymentLink) errors.push('bkash: enabled, but neither "number" nor "paymentLink" is set.');
    if (b.qrImage && !publicFileExists(b.qrImage)) errors.push(`bkash.qrImage "${b.qrImage}" was not found in public/.`);
    for (const field of ['title', 'description', 'button']) {
      if (!b[field]) errors.push(`bkash: "${field}" text is missing.`);
    }
  }

  // Bitcoin: off by default, guarded twice.
  if (s.bitcoin?.enabled) {
    if (s.bitcoin.legalReviewConfirmed !== true) {
      errors.push('bitcoin: enabled without legalReviewConfirmed. Receiving crypto must be confirmed legal in your jurisdiction and with the provider first.');
    }
    if (!/^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(s.bitcoin.address || '')) {
      errors.push('bitcoin.address is missing or not a valid public Bitcoin receiving address.');
    }
    if (s.bitcoin.address === EXAMPLE_BTC && !process.env.SUPPORT_CONFIG) {
      errors.push('bitcoin.address is the well-known example (genesis) address from the test fixture. Use your own, verified address.');
    }
  }

  return { errors, warnings };
}

/**
 * Builds the list of methods to render. Anything disabled or incomplete is left out.
 * The page never shows an empty category.
 */
export function activeMethods(config) {
  const s = config.support || {};
  const out = [];
  const ok = (id, m, host) => {
    if (m?.enabled !== true) return false;
    const u = parseUrl(m.url || '');
    return !!u && u.protocol === 'https:' && hostIs(u, host) && u.pathname.length > 1 && !PLACEHOLDER.test(m.url);
  };
  const money = (amount, currency) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: isCurrency(currency) ? currency : 'USD', maximumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2 }).format(Number(amount));

  if (ok('patreon', s.patreon, 'patreon.com') && isPrice(s.patreon.startingPrice)) {
    const p = s.patreon;
    out.push({
      id: 'patreon', kind: 'link', category: 'monthly', provider: 'Patreon', recurring: true,
      title: p.title, subtitle: `From ${money(p.startingPrice, p.currency)}/month`,
      description: p.description, note: p.note, button: p.button, url: p.url, host: 'patreon.com'
    });
  }
  if (ok('gumroadMembership', s.gumroadMembership, 'gumroad.com')) {
    const g = s.gumroadMembership;
    const tierUrl = (t) => {
      const u = t.url ? parseUrl(t.url) : null;
      return u && u.protocol === 'https:' && hostIs(u, 'gumroad.com') && u.pathname.length > 1 ? t.url : g.url;
    };
    const tiers = Array.isArray(g.tiers) ? g.tiers.filter((t) => t && typeof t === 'object' && t.name && isPrice(t.price)) : [];
    out.push({
      id: 'gumroad-membership', kind: 'link', category: 'monthly', provider: 'Gumroad', recurring: true,
      title: g.title,
      subtitle: isPrice(g.price) ? `${g.subtitle}, from ${money(g.price, g.currency)}/month` : g.subtitle,
      description: g.description, note: g.note, button: g.button, url: g.url, host: 'gumroad.com',
      tiers: tiers.map((t) => ({ name: t.name, price: `${money(t.price, g.currency)}/month`, url: tierUrl(t) }))
    });
  }
  if (ok('gumroadCoffee', s.gumroadCoffee, 'gumroad.com')) {
    const c = s.gumroadCoffee;
    const amounts = (Array.isArray(c.suggestedAmounts) ? c.suggestedAmounts : []).filter(isPrice).map((a) => money(a, c.currency));
    out.push({
      id: 'gumroad-coffee', kind: 'link', category: 'one-time', provider: 'Gumroad', recurring: false,
      title: c.title, subtitle: c.subtitle, description: c.description, note: c.note,
      button: c.button, url: c.url, host: 'gumroad.com', amounts, customAmounts: c.customAmounts === true
    });
  }
  if (s.bkash?.enabled === true && s.bkash.publicDisplayApproved === true && hasType(s.bkash.accountType)) {
    const b = s.bkash;
    const n = b.number ? normalizeBdNumber(b.number) : null;
    const link = b.paymentLink && parseUrl(b.paymentLink);
    const linkOk = !!link && link.protocol === 'https:' && hostIs(link, 'bkash.com') && link.pathname.length > 1 && !PLACEHOLDER.test(b.paymentLink);
    if (n || linkOk) {
      const type = BKASH_ACCOUNT_TYPES[b.accountType];
      out.push({
        id: 'bkash', kind: 'bkash', category: 'local', provider: 'bKash', recurring: false,
        title: b.title, subtitle: b.subtitle, description: b.description, button: b.button,
        number: n, numberDisplay: n ? formatBdNumber(n) : null,
        paymentLink: linkOk ? b.paymentLink : null,
        qrImage: b.qrImage && publicFileExists(b.qrImage) ? b.qrImage.replace(/^\/+/, '') : null,
        accountType: b.accountType, menu: type.menu, accountLabel: type.label, steps: n ? type.steps : BKASH_LINK_STEPS
      });
    }
  }
  // Bitcoin: rendered only when enabled AND legal review is confirmed AND the address is valid.
  // Default config keeps it disabled. See CLAUDE.md before changing this.
  const btc = s.bitcoin;
  if (
    btc?.enabled === true &&
    btc.legalReviewConfirmed === true &&
    /^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(btc.address || '') &&
    (btc.address !== EXAMPLE_BTC || !!process.env.SUPPORT_CONFIG)
  ) {
    out.push({
      id: 'bitcoin', kind: 'crypto', category: 'one-time', provider: btc.provider || 'Bitcoin', recurring: false,
      title: btc.title, subtitle: `${btc.network || 'Bitcoin'} network only`, description: btc.description,
      address: btc.address
    });
  }

  return out;
}

export function groupByCategory(methods) {
  return CATEGORY_ORDER.map((key) => ({
    key,
    label: CATEGORY_LABELS[key],
    methods: methods.filter((m) => m.category === key)
  })).filter((g) => g.methods.length > 0);
}
