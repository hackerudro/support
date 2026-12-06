// Enforces the project's punctuation rule: the em dash (U+2014) is not allowed anywhere.
// Scans source text files by default; with --dist it scans the built site in dist/.
// With --fix it replaces each em dash with ", " in source files (review the result).
// Usage: npm run check:punctuation   |   node scripts/check-punctuation.mjs --dist

import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { ROOT } from './lib/support-config.mjs';

const EM_DASH = String.fromCharCode(0x2014);
const args = new Set(process.argv.slice(2));
const scanDist = args.has('--dist');
const fix = args.has('--fix') && !scanDist;

const TEXT_EXT = new Set(['.astro', '.ts', '.js', '.mjs', '.cjs', '.json', '.md', '.css', '.html', '.svg', '.txt', '.yml', '.yaml', '.xml', '.webmanifest']);
const SKIP_DIRS = new Set(['node_modules', '.git', '.astro', 'test-results', 'playwright-report', 'screenshots', 'dist-fixture']);
if (!scanDist) SKIP_DIRS.add('dist');
// Third-party licence texts are kept verbatim.
const SKIP_FILES = /(^|[\\/])LICENSE[^\\/]*$|package-lock\.json$/;

const start = scanDist ? join(ROOT, 'dist') : ROOT;
if (scanDist && !existsSync(start)) {
  console.error('dist/ not found. Run the build first.');
  process.exit(1);
}

const hits = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(full);
      continue;
    }
    if (!TEXT_EXT.has(extname(name).toLowerCase()) && !['CLAUDE.md', 'README.md', '.gitignore'].includes(name)) continue;
    if (SKIP_FILES.test(full)) continue;
    const text = readFileSync(full, 'utf8');
    if (!text.includes(EM_DASH)) continue;
    text.split(/\r?\n/).forEach((line, i) => {
      if (line.includes(EM_DASH)) hits.push(`${relative(ROOT, full)}:${i + 1}: ${line.trim().slice(0, 120)}`);
    });
    if (fix) writeFileSync(full, text.replaceAll(` ${EM_DASH} `, ', ').replaceAll(EM_DASH, ', '));
  }
}
walk(start);

if (hits.length) {
  console.error(`Found ${hits.length} em dash${hits.length > 1 ? 'es' : ''} (U+2014)${fix ? ', replaced with commas. Review the wording.' : ':'}`);
  for (const h of hits) console.error(`  ${h}`);
  if (!fix) process.exit(1);
} else {
  console.log(`No em dashes found in ${scanDist ? 'dist/' : 'source files'}.`);
}
