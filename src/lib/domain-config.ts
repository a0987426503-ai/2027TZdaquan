import fs from 'node:fs';

/**
 * 变体 D 单处站点域名配置变量：
 * 无正式域名时默认使用安全占位域名 `https://atlas-d.example.com`，构建与 SEO 质检不报错；
 * 正式上线只需修改此变量或注入环境变量 `SITE_URL` / `SITE_DOMAIN` 即可全站同步。
 */
export const SITE_DOMAIN_CONFIG = 'https://2027tizidaquan.homes';

export function parseOriginUrl(raw: string | undefined | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withProto).origin;
  } catch {
    return null;
  }
}

export function getSiteOrigin(): string {
  const fromEnv =
    parseOriginUrl(process.env.SITE_URL) ??
    parseOriginUrl(process.env.SITE_DOMAIN);
  if (fromEnv) return fromEnv;

  const fromOverride = parseOriginUrl(SITE_DOMAIN_CONFIG);
  if (fromOverride) return fromOverride;

  try {
    const jsonUrl = new URL('../data/site.json', import.meta.url);
    const parsed = JSON.parse(fs.readFileSync(jsonUrl, 'utf8')) as {
      base_url?: string;
      domain?: string;
    };
    return (
      parseOriginUrl(parsed.base_url) ??
      parseOriginUrl(parsed.domain) ??
      SITE_DOMAIN_CONFIG
    );
  } catch {
    return SITE_DOMAIN_CONFIG;
  }
}

export function getSiteHost(): string {
  return new URL(getSiteOrigin()).host;
}
