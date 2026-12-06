import {
  assessedCatalog,
  clientEntries,
  issueEntries,
  postEntries,
  topicEntries,
  tutorialEntries,
} from '../lib/atlas-store.ts';

export function GET() {
  const items = [
    ...assessedCatalog.map((m) => ({
      type: 'provider',
      title: m.brand.name,
      url: `/reviews/${m.brand.slug}/`,
      summary: m.brand.plans_summary,
    })),
    ...topicEntries.map((t) => ({
      type: 'topic',
      title: t.title,
      url: `/recommend/${t.slug}/`,
      summary: t.summary,
    })),
    ...clientEntries.map((c) => ({
      type: 'client',
      title: c.name,
      url: `/clients/${c.slug}/`,
      summary: c.summary,
    })),
    ...postEntries.map((p) => ({
      type: 'guide',
      title: p.title,
      url: `/guides/${p.slug}/`,
      summary: p.summary,
    })),
    ...tutorialEntries.map((t) => ({
      type: 'tutorial',
      title: t.title,
      url: `/guides/${t.slug}/`,
      summary: t.summary,
    })),
    ...issueEntries.map((i) => ({
      type: 'issue',
      title: i.title,
      url: `/issues/${i.slug}/`,
      summary: i.summary,
    })),
  ];

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
