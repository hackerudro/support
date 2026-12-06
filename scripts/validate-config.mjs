// Validates config/support.json (or the file named by SUPPORT_CONFIG).
// Exits with code 1 if anything enabled is incomplete, invalid or unsafe.
// Usage: npm run validate

import { relative } from 'node:path';
import { ROOT, configPath, loadConfig, validateConfig, activeMethods, groupByCategory } from './lib/support-config.mjs';

const path = configPath();
let config;
try {
  config = loadConfig(path);
} catch (err) {
  console.error(`Could not read ${path}: ${err.message}`);
  process.exit(1);
}

const { errors, warnings } = validateConfig(config);
const groups = groupByCategory(activeMethods(config));
const all = ['patreon', 'gumroadMembership', 'gumroadCoffee', 'bkash', 'bitcoin'];
const enabled = all.filter((k) => config.support?.[k]?.enabled);

console.log(`Config: ${relative(ROOT, path)}`);
console.log(`Enabled in config: ${enabled.length ? enabled.join(', ') : 'none'}`);
console.log(`Rendered on the page: ${groups.length ? groups.map((g) => `${g.label} (${g.methods.map((m) => m.provider).join(', ')})`).join('; ') : 'none (the support section shows a short "coming soon" note)'}`);
console.log(`Hidden: ${all.filter((k) => !enabled.includes(k)).join(', ') || 'none'}`);

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  console.error(`\nConfiguration invalid (${errors.length} error${errors.length > 1 ? 's' : ''}).`);
  process.exit(1);
}
console.log('Configuration valid.');
