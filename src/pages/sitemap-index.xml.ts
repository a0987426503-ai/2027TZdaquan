import { buildSitemapIndexResponse } from '../lib/feed-xml.ts';

export function GET() {
  return buildSitemapIndexResponse([
    '/sitemap-main.xml',
    '/sitemap-reviews.xml',
    '/sitemap-compare.xml',
    '/sitemap-topics.xml',
    '/sitemap-guides.xml',
  ]);
}
