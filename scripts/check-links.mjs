// Checks that every enabled payment link actually resolves.
// Run locally after changing a link. Some providers block automated requests,
// so a 403 is reported as "blocked, check by hand" rather than as a failure.
// Usage: npm run check:links

import { loadConfig, activeMethods } from './lib/support-config.mjs';

const config = loadConfig();
const urls = [];
for (const m of activeMethods(config)) {
  if (m.url) urls.push([m.provider + ' ' + m.title, m.url]);
  if (m.paymentLink) urls.push(['bKash payment link', m.paymentLink]);
  for (const t of m.tiers || []) urls.push([`Gumroad tier ${t.name}`, t.url]);
}
if (config.site?.url) urls.push(['Live site', config.site.url]);

if (!urls.length) {
  console.log('No enabled links to check.');
  process.exit(0);
}

let failed = 0;
for (const [label, url] of urls) {
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (link check)' } });
    const finalUrl = res.url !== url ? ` -> ${res.url}` : '';
    if (res.ok) console.log(`ok   ${res.status} ${label}: ${url}${finalUrl}`);
    else if (res.status === 403 || res.status === 429) console.warn(`warn ${res.status} ${label}: ${url} (blocked automated check, open it by hand)`);
    else {
      failed++;
      console.error(`FAIL ${res.status} ${label}: ${url}`);
    }
  } catch (err) {
    failed++;
    console.error(`FAIL ${label}: ${url} (${err.message})`);
  }
}
process.exit(failed ? 1 : 0);
