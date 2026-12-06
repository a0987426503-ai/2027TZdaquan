import { comparePairs } from '../lib/atlas-store.ts';
import { buildUrlSetXmlResponse } from '../lib/feed-xml.ts';

export function GET() {
  return buildUrlSetXmlResponse(
    comparePairs.map((pair) => ({
      path: `/compare/${pair.slug}/`,
      changefreq: 'weekly',
      priority: '0.7',
    })),
  );
}
