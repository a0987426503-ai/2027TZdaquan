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
  ]);
}
