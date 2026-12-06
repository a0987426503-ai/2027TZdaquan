import { assessedCatalog } from '../lib/atlas-store.ts';
import { buildUrlSetXmlResponse } from '../lib/feed-xml.ts';

export function GET() {
  return buildUrlSetXmlResponse(
    assessedCatalog.map((m) => ({
      path: `/reviews/${m.brand.slug}/`,
      lastmod: m.brand.data_updated_at,
      changefreq: 'weekly',
      priority: m.brand.featured ? '0.9' : '0.8',
    })),
  );
}
