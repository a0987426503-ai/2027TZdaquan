import { atlasSite } from './atlas-store.ts';

export interface XmlUrlItem {
  path: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export function escapeXml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildAbsoluteUrl(routePath: string): string {
  const base = atlasSite.base_url.replace(/\/$/, '');
  const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${base}${clean}`;
}

export function buildUrlSetXmlResponse(items: XmlUrlItem[]): Response {
  const body = items
    .map((entry) => {
      const loc = escapeXml(buildAbsoluteUrl(entry.path));
      const lastmod = escapeXml(entry.lastmod ?? atlasSite.data_updated_at);
      const changefreq = entry.changefreq ?? 'weekly';
      const priority = entry.priority ?? '0.7';
      return [
        '  <url>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}

export function buildSitemapIndexResponse(subPaths: string[]): Response {
  const lastmod = escapeXml(atlasSite.data_updated_at);
  const rows = subPaths
    .map((p) => {
      const loc = escapeXml(buildAbsoluteUrl(p));
      return [
        '  <sitemap>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        '  </sitemap>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</sitemapindex>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}

export function formatUtcRfc822(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) {
    return new Date(`${atlasSite.data_updated_at}T00:00:00Z`).toUTCString();
  }
  return new Date(
    Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0),
  ).toUTCString();
}
