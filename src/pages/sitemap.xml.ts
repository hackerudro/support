import type { APIRoute } from 'astro';
import { loadConfig } from '../../scripts/lib/support-config.mjs';

export const GET: APIRoute = () => {
  const { site } = loadConfig();
  const loc = site.url || '/';
  const today = new Date().toISOString().slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
  </url>
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
