import {
  assessedCatalog,
  clientEntries,
  comparePairs,
  issueEntries,
  postEntries,
  topicEntries,
  tutorialEntries,
} from '../lib/atlas-store.ts';
import { buildUrlSetXmlResponse } from '../lib/feed-xml.ts';

export function GET() {
  return buildUrlSetXmlResponse([
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/ranking/', changefreq: 'weekly', priority: '0.9' },
    { path: '/tier-list/', changefreq: 'weekly', priority: '0.8' },
    { path: '/providers/', changefreq: 'weekly', priority: '0.9' },
    { path: '/database/', changefreq: 'weekly', priority: '0.8' },
    { path: '/compare/', changefreq: 'weekly', priority: '0.8' },
    { path: '/recommend/', changefreq: 'weekly', priority: '0.8' },
    { path: '/guides/', changefreq: 'weekly', priority: '0.8' },
    { path: '/clients/', changefreq: 'weekly', priority: '0.8' },
    { path: '/issues/', changefreq: 'weekly', priority: '0.7' },
    { path: '/methodology/', changefreq: 'monthly', priority: '0.7' },
    { path: '/about/', changefreq: 'monthly', priority: '0.5' },
    { path: '/disclaimer/', changefreq: 'monthly', priority: '0.5' },
    { path: '/changelog/', changefreq: 'weekly', priority: '0.6' },
    ...assessedCatalog.map((m) => ({
      path: `/reviews/${m.brand.slug}/`,
      lastmod: m.brand.data_updated_at,
      changefreq: 'weekly' as const,
      priority: m.brand.featured ? '0.9' : '0.8',
    })),
    ...comparePairs.map((pair) => ({
      path: `/compare/${pair.slug}/`,
      changefreq: 'weekly' as const,
      priority: '0.7',
    })),
    ...topicEntries.map((topic) => ({
      path: `/recommend/${topic.slug}/`,
      lastmod: topic.updated_at,
      changefreq: 'weekly' as const,
      priority: '0.8',
    })),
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
