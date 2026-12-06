// Astro configuration.
// The public address comes from config/support.json (site.url), for example
// https://<github-username>.github.io/support/. Its origin becomes `site` and its
// path becomes `base`, so assets and links work under the repository subfolder.
import { defineConfig } from 'astro/config';
import { loadConfig } from './scripts/lib/support-config.mjs';

const config = loadConfig();
const fixture = !!process.env.SUPPORT_CONFIG;

let site;
let base = '/support/';
if (config.site?.url) {
  const u = new URL(config.site.url);
  site = u.origin;
  base = u.pathname;
}

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  outDir: fixture ? './dist-fixture' : './dist',
  build: {
    format: 'directory',
    inlineStylesheets: 'always',
    assets: '_assets'
  },
  // Content Security Policy as a <meta> tag. Astro hashes every inline script and style.
  // GitHub Pages cannot send custom headers, so a meta tag is the strongest option here.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "base-uri 'self'",
        "form-action 'none'",
        "object-src 'none'",
        "frame-src 'none'"
      ]
    }
  },
  devToolbar: { enabled: false },
  compressHTML: true
});
