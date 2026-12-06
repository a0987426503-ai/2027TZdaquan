import { topicEntries } from '../lib/atlas-store.ts';
import { buildUrlSetXmlResponse } from '../lib/feed-xml.ts';

export function GET() {
  return buildUrlSetXmlResponse(
    topicEntries.map((topic) => ({
      path: `/recommend/${topic.slug}/`,
      lastmod: topic.updated_at,
      changefreq: 'weekly',
      priority: '0.8',
    })),
  );
}
