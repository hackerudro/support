// Builds the site with the all-enabled TEST fixture config into dist-fixture/.
// Used only by the Playwright tests to exercise every payment component.
// dist-fixture/ is git-ignored and never deployed.
import { spawnSync } from 'node:child_process';
import { ROOT } from './lib/support-config.mjs';

const env = { ...process.env, SUPPORT_CONFIG: 'tests/fixtures/support.all-enabled.json', ASTRO_TELEMETRY_DISABLED: '1' };
const run = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, env, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run(['scripts/validate-config.mjs']);
run(['node_modules/astro/bin/astro.mjs', 'build']);
