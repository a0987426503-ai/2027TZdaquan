import {
  clientEntries,
  issueEntries,
  postEntries,
  tutorialEntries,
} from '../lib/atlas-store.ts';
import { buildUrlSetXmlResponse } from '../lib/feed-xml.ts';

export function GET() {
  return buildUrlSetXmlResponse([
    ...postEntries.map((p) => ({
      path: `/guides/${p.slug}/`,
      lastmod: p.updated_at,
      changefreq: 'weekly' as const,
      priority: '0.7',
    })),
    ...tutorialEntries.map((t) => ({
      path: `/guides/${t.slug}/`,
      lastmod: t.updated_at,
      changefreq: 'weekly' as const,
      priority: '0.7',
    })),
    ...clientEntries.map((c) => ({
      path: `/clients/${c.slug}/`,
      lastmod: c.updated_at,
      changefreq: 'weekly' as const,
      priority: '0.7',
    })),
    ...issueEntries.map((i) => ({
      path: `/issues/${i.slug}/`,
      lastmod: i.updated_at,
      changefreq: 'weekly' as const,
      priority: '0.6',
    })),
  ]);
}
