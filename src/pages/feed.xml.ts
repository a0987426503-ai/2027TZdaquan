import {
  assessedCatalog,
  atlasSite,
  clientEntries,
  issueEntries,
  postEntries,
  tutorialEntries,
} from '../lib/atlas-store.ts';
import { buildAbsoluteUrl, escapeXml, formatUtcRfc822 } from '../lib/feed-xml.ts';

export function GET() {
  const entries = [
    ...assessedCatalog.slice(0, 8).map((m) => ({
      title: `${m.brand.name} 评测 ${atlasSite.default_year}（百科指数 ${m.spec_score.total}/100）`,
      link: buildAbsoluteUrl(`/reviews/${m.brand.slug}/`),
      description: m.brand.positive_summary,
      pubDate: formatUtcRfc822(m.brand.data_updated_at),
    })),
    ...clientEntries.map((c) => ({
      title: c.title,
      link: buildAbsoluteUrl(`/clients/${c.slug}/`),
      description: c.summary,
      pubDate: formatUtcRfc822(c.updated_at),
    })),
    ...postEntries.map((p) => ({
      title: p.title,
      link: buildAbsoluteUrl(`/guides/${p.slug}/`),
      description: p.summary,
      pubDate: formatUtcRfc822(p.updated_at),
    })),
    ...tutorialEntries.map((t) => ({
      title: t.title,
      link: buildAbsoluteUrl(`/guides/${t.slug}/`),
      description: t.summary,
      pubDate: formatUtcRfc822(t.updated_at),
    })),
    ...issueEntries.map((i) => ({
      title: i.title,
      link: buildAbsoluteUrl(`/issues/${i.slug}/`),
      description: i.summary,
      pubDate: formatUtcRfc822(i.updated_at),
    })),
  ];

  const itemsXml = entries
    .map((item) =>
      [
        '    <item>',
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.link)}</link>`,
        `      <guid>${escapeXml(item.link)}</guid>`,
        `      <pubDate>${escapeXml(item.pubDate)}</pubDate>`,
        `      <description>${escapeXml(item.description)}</description>`,
        '    </item>',
      ].join('\n'),
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(atlasSite.site_name)}</title>
    <link>${escapeXml(buildAbsoluteUrl('/'))}</link>
    <description>${escapeXml(atlasSite.site_tagline)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${escapeXml(formatUtcRfc822(atlasSite.data_updated_at))}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
