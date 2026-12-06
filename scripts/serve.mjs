// Tiny static server that behaves like GitHub Pages for local testing:
// serves a build folder under a base path (default /support/), resolves
// directory index.html files and returns 404.html for anything missing.
// Listens on 127.0.0.1 only.
// Usage: node scripts/serve.mjs [dir=dist] [port=4321] [base=/support/]

import { createServer } from 'node:http';
import { readFile, stat, realpath } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { ROOT } from './lib/support-config.mjs';

const dir = resolve(ROOT, process.argv[2] || 'dist');
const port = Number(process.argv[3] || 4321);
const base = process.argv[4] || '/support/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.ico': 'image/x-icon'
};

const realDir = await realpath(dir);

/** Resolves a request path to a real file inside the build folder, or null. */
async function resolveFile(rel) {
  let p = resolve(realDir, rel);
  try {
    if ((await stat(p)).isDirectory()) p = join(p, 'index.html');
    const real = await realpath(p);
    if (real !== realDir && !real.startsWith(realDir + sep)) return null;
    return (await stat(real)).isFile() ? real : null;
  } catch {
    return null;
  }
}

async function notFound(res) {
  const body = await readFile(join(realDir, '404.html')).catch(() => 'Not found');
  res.writeHead(404, { 'Content-Type': TYPES['.html'] });
  res.end(body);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let path;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400);
      return res.end('Bad request');
    }
    if (path === base.slice(0, -1)) {
      res.writeHead(301, { Location: base });
      return res.end();
    }
    if (!path.startsWith(base)) return notFound(res);
    const file = await resolveFile('.' + path.slice(base.length - 1));
    if (!file) return notFound(res);
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(500);
    res.end('Server error');
  }
}).listen(port, '127.0.0.1', () => console.log(`Serving ${dir} at http://localhost:${port}${base}`));
