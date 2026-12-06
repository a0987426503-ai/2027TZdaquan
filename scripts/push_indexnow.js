import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSiteOrigin, parseOriginUrl } from '../src/lib/domain-config.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function parseArgs(argv) {
  const args = {};
  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const eqIdx = raw.indexOf('=');
    if (eqIdx !== -1) args[raw.slice(2, eqIdx)] = raw.slice(eqIdx + 1);
    else args[raw.slice(2)] = 'true';
  }
  return args;
}

function readPublicKey() {
  if (!fs.existsSync(PUBLIC_DIR)) return '';
  const hit = fs.readdirSync(PUBLIC_DIR).find((n) => /^[0-9a-f]{32}\.txt$/i.test(n));
  return hit ? fs.readFileSync(path.join(PUBLIC_DIR, hit), 'utf8').trim() : '';
}

function collectXmlUrls(xmlPath, sourceBase, targetBase, visited = new Set()) {
  if (!fs.existsSync(xmlPath) || visited.has(xmlPath)) return [];
  visited.add(xmlPath);

  const xml = fs.readFileSync(xmlPath, 'utf8');
  const out = [];

  if (/<sitemapindex\b/i.test(xml)) {
    for (const sm of xml.matchAll(/<sitemap\b[^>]*>([\s\S]*?)<\/sitemap>/gi)) {
      const m = /<loc>(.*?)<\/loc>/i.exec(sm[1]);
      if (!m) continue;
      const loc = m[1].trim();
      const childRel = loc.startsWith(sourceBase)
        ? loc.slice(sourceBase.length).replace(/^\//, '')
        : path.basename(loc);
      out.push(...collectXmlUrls(path.join(DIST_DIR, childRel), sourceBase, targetBase, visited));
    }
  }

  if (/<urlset\b/i.test(xml)) {
    for (const u of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)) {
      const m = /<loc>(.*?)<\/loc>/i.exec(u[1]);
      if (!m) continue;
      const loc = m[1].trim();
      if (!loc || loc.endsWith('.xml')) continue;
      out.push(loc.startsWith(sourceBase) ? `${targetBase}${loc.slice(sourceBase.length)}` : loc);
    }
  }

  return out;
}

async function main() {
  const cli = parseArgs(process.argv.slice(2));
  const dryRun = cli['dry-run'] === 'true';

  const key = cli.key ?? process.env.INDEXNOW_KEY ?? readPublicKey();
  const cliOrigin =
    parseOriginUrl(cli['base-url']) ??
    parseOriginUrl(cli.host) ??
    parseOriginUrl(cli.domain);
  const envOrigin = parseOriginUrl(process.env.INDEXNOW_HOST);
  const targetBaseUrl = cliOrigin ?? envOrigin ?? getSiteOrigin();
  const host = new URL(targetBaseUrl).host;
  const endpoint =
    cli.endpoint ?? process.env.INDEXNOW_ENDPOINT ?? 'https://api.indexnow.org/indexnow';

  if (!key || !/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
    console.error('[IndexNow] 未能读取到合法 8~128 位密钥。');
    process.exit(1);
  }

  const rootSitemap = path.join(DIST_DIR, 'sitemap.xml');
  if (!fs.existsSync(rootSitemap)) {
    console.error(`[IndexNow] 未找到 ${rootSitemap}，请先运行 npm run build。`);
    process.exit(1);
  }

  const sourceBase = getSiteOrigin();
  const urlList = [
    ...new Set(collectXmlUrls(rootSitemap, sourceBase, targetBaseUrl.replace(/\/$/, ''))),
  ];

  const payload = {
    host,
    key,
    keyLocation: `${targetBaseUrl.replace(/\/$/, '')}/${key}.txt`,
    urlList,
  };

  console.log(`[IndexNow] 目标主机: ${host} | 提取 URL: ${urlList.length} 条`);
  if (dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`[IndexNow] 推送失败 HTTP ${res.status}: ${text}`);
    process.exit(1);
  }
  console.log(`[IndexNow] 推送成功 HTTP ${res.status}`);
}

main().catch((err) => {
  console.error('[IndexNow] 异常:', err);
  process.exit(1);
});
