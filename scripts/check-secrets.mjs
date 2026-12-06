// Scans the files that would be committed for secrets and private data.
// Uses `git ls-files` when inside a git repository, otherwise walks the project.
// With --dist it scans the built site (dist/) instead and rejects symbolic links,
// so nothing added during the build can slip into the deployed artifact.
// Usage: npm run check:secrets   |   node scripts/check-secrets.mjs --dist

import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, lstatSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { ROOT } from './lib/support-config.mjs';

const PATTERNS = [
  ['Private key block', /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['GitHub token', /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b/],
  ['OpenAI-style API key', /\bsk-(proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{20,}\b/],
  ['AWS access key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['Stripe secret key', /\b(sk|rk)_live_[A-Za-z0-9]{20,}\b/],
  ['Assigned password or secret', /\b(password|passwd|secret|api[_-]?key|access[_-]?token|client[_-]?secret)\s*[:=]\s*["'][^"'\s]{6,}["']/i],
  ['Seed or recovery phrase field', /\b(seed|mnemonic|recovery)[ _-]?(phrase|words)\s*[:=]/i],
  ['IBAN', /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b(?=.*iban)/i],
  ['Bank account field', /\b(account[_ -]?number|routing[_ -]?number|swift[_ -]?code)\s*[:=]\s*["']?\d/i]
];

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-fixture', '.astro', 'test-results', 'playwright-report']);
const BINARY = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.pdf']);
const SELF = /scripts[\\/]check-secrets\.mjs$/;
const FORBIDDEN_FILES = /(^|[\\/])(\.env(\..+)?|id_rsa|id_ed25519|.*\.pem|.*\.key|credentials\.json|\.npmrc)$/i;

const DIST = process.argv.includes('--dist');
const findings = [];

function listDist() {
  const root = join(ROOT, 'dist');
  if (!existsSync(root)) {
    console.error('dist/ not found. Run the build first.');
    process.exit(1);
  }
  const files = [];
  (function walk(d) {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) findings.push(`${relative(ROOT, full)}: symbolic link in build output`);
      else if (st.isDirectory()) walk(full);
      else files.push(full);
    }
  })(root);
  return files;
}

function listFiles() {
  if (DIST) return listDist();
  if (existsSync(join(ROOT, '.git'))) {
    try {
      const out = execSync('git ls-files --cached --others --exclude-standard', { cwd: ROOT, encoding: 'utf8' });
      return out.split(/\r?\n/).filter(Boolean).map((f) => join(ROOT, f));
    } catch {
      /* fall through */
    }
  }
  const files = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(full);
      } else files.push(full);
    }
  })(ROOT);
  return files;
}

for (const file of listFiles()) {
  if (!existsSync(file)) continue;
  const rel = relative(ROOT, file);
  if (FORBIDDEN_FILES.test(rel) && !rel.endsWith('.env.example')) findings.push(`${rel}: file type must not be committed`);
  if (BINARY.has(extname(file).toLowerCase()) || SELF.test(file) || file.endsWith('package-lock.json')) continue;
  const text = readFileSync(file, 'utf8');
  text.split(/\r?\n/).forEach((line, i) => {
    for (const [label, re] of PATTERNS) {
      if (re.test(line)) findings.push(`${rel}:${i + 1}: ${label}`);
    }
  });
}

if (findings.length) {
  console.error('Possible secrets or private data found:');
  for (const f of findings) console.error(`  ${f}`);
  process.exit(1);
}
console.log('No secrets or private data patterns found.');
