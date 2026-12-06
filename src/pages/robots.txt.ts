import type { APIRoute } from 'astro';
import { loadConfig } from '../../scripts/lib/support-config.mjs';

export const GET: APIRoute = () => {
  const { site } = loadConfig();
  const lines = ['User-agent: *', 'Allow: /'];
  if (site.url) lines.push('', `Sitemap: ${new URL('sitemap.xml', site.url).href}`);
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
