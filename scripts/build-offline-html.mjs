import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OFFLINE_DIR = path.join(ROOT_DIR, '离线预览-全站73页');
const SINGLE_OUT = path.join(ROOT_DIR, '离线预览-首页.html');

if (!fs.existsSync(DIST_DIR)) {
  console.error('[错误] dist/ 目录不存在，请先运行 npm run build。');
  process.exit(1);
}

function collectHtmlFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectHtmlFiles(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const cssCache = new Map();
function getCssContent(cssHref) {
  if (cssCache.has(cssHref)) return cssCache.get(cssHref);
  const cssPath = path.join(DIST_DIR, cssHref.replace(/^\//, ''));
  if (!fs.existsSync(cssPath)) return null;
  const content = fs.readFileSync(cssPath, 'utf8');
  cssCache.set(cssHref, content);
  return content;
}

function toOfflineHref(rawHref, fromRelDir) {
  if (!rawHref.startsWith('/') || rawHref.startsWith('//')) return rawHref;
  const hashIdx = rawHref.indexOf('#');
  const hashPart = hashIdx !== -1 ? rawHref.slice(hashIdx) : '';
  const beforeHash = hashIdx !== -1 ? rawHref.slice(0, hashIdx) : rawHref;

  const qIdx = beforeHash.indexOf('?');
  const queryPart = qIdx !== -1 ? beforeHash.slice(qIdx) : '';
  const cleanPath = qIdx !== -1 ? beforeHash.slice(0, qIdx) : beforeHash;

  let targetRel;
  if (cleanPath === '/' || cleanPath === '') {
    targetRel = 'index.html';
  } else if (/\.(xml|json|txt|html)$/i.test(cleanPath)) {
    targetRel = cleanPath.replace(/^\//, '');
  } else {
    targetRel = `${cleanPath.replace(/^\/|\/$/g, '')}/index.html`;
  }

  const relPosix = path.posix.relative(fromRelDir, targetRel) || 'index.html';
  return `${relPosix}${queryPart}${hashPart}`;
}

if (fs.existsSync(OFFLINE_DIR)) {
  fs.rmSync(OFFLINE_DIR, { recursive: true, force: true });
}
fs.mkdirSync(OFFLINE_DIR, { recursive: true });

// Copy non-HTML static artifacts (xml/json/txt) so offline directory links like /feed.xml also resolve
for (const entry of fs.readdirSync(DIST_DIR, { withFileTypes: true })) {
  if (entry.isFile() && /\.(xml|json|txt)$/i.test(entry.name)) {
    fs.copyFileSync(path.join(DIST_DIR, entry.name), path.join(OFFLINE_DIR, entry.name));
  }
}

const htmlFiles = collectHtmlFiles(DIST_DIR);
const directoryItems = [];

for (const srcHtmlPath of htmlFiles) {
  const relPosix = path.relative(DIST_DIR, srcHtmlPath).replace(/\\/g, '/');
  const fromRelDir = path.posix.dirname(relPosix) === '.' ? '' : path.posix.dirname(relPosix);

  let html = fs.readFileSync(srcHtmlPath, 'utf8');

  // 1. Inline built Tailwind CSS
  html = html.replace(
    /<link\s+rel="stylesheet"\s+href="(\/_astro\/[^"]+\.css)"\s*\/?>/gi,
    (match, cssHref) => {
      const css = getCssContent(cssHref);
      return css !== null ? `<style>\n${css}\n</style>` : match;
    },
  );

  // 2. Rewrite internal <a href="/..."> links to file://-safe relative paths
  html = html.replace(/<a\b([^>]*?)\bhref="(\/[^"]*)"([^>]*)>/gi, (_m, pre, hrefVal, post) => {
    const offlineHref = toOfflineHref(hrefVal, fromRelDir);
    return `<a${pre}href="${offlineHref}"${post}>`;
  });

  // 3. Rewrite search form action="/search/" to relative search/index.html
  html = html.replace(/<form\b([^>]*?)\baction="\/search\/"([^>]*)>/gi, (_m, pre, post) => {
    const offlineAction = toOfflineHref('/search/', fromRelDir);
    return `<form${pre}action="${offlineAction}"${post}>`;
  });

  const outPath = path.join(OFFLINE_DIR, relPosix);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');

  if (relPosix === 'index.html') {
    fs.writeFileSync(
      SINGLE_OUT,
      html.replace(/href="((?!https?:\/\/|#|mailto:)[^"]+)"/g, (_m, relHref) => {
        if (relHref === 'index.html') return 'href="离线预览-首页.html"';
        return `href="离线预览-全站73页/${relHref}"`;
      }),
      'utf8',
    );
  }

  const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(html);
  const title = titleMatch ? titleMatch[1].trim() : relPosix;
  const route = relPosix === 'index.html' ? '/' : `/${relPosix.replace(/index\.html$/, '')}`;
  directoryItems.push({ route, relPosix, title });
}

// Generate all-73-pages visual index inside offline folder
directoryItems.sort((a, b) => a.route.localeCompare(b.route));
const groups = [
  { label: '首页与核心栏目', test: (r) => !/^\/(reviews|compare|recommend|clients|guides|issues)\/.+/.test(r) },
  { label: '服务商评测档案（20 家）', test: (r) => r.startsWith('/reviews/') },
  { label: '1v1 对比横评（12 组）', test: (r) => r.startsWith('/compare/') && r !== '/compare/' },
  { label: '场景选型专题（8 大专题）', test: (r) => r.startsWith('/recommend/') && r !== '/recommend/' },
  { label: '客户端图谱文章（6 篇）', test: (r) => r.startsWith('/clients/') && r !== '/clients/' },
  { label: '技术指南与教程（7 篇）', test: (r) => r.startsWith('/guides/') && r !== '/guides/' },
  { label: '故障排查百科（5 篇）', test: (r) => r.startsWith('/issues/') && r !== '/issues/' },
];

const sectionsHtml = groups
  .map((g) => {
    const list = directoryItems.filter((x) => g.test(x.route));
    const cards = list
      .map(
        (x) =>
          `<a href="./${x.relPosix}" style="display:block;padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;background:#ffffff;text-decoration:none;color:#0f172a;">
            <div style="font-family:monospace;font-size:12px;color:#b45309;font-weight:700;">${x.route}</div>
            <div style="margin-top:4px;font-size:13px;font-weight:600;line-height:1.45;">${x.title}</div>
          </a>`,
      )
      .join('\n');
    return `<section style="margin-top:24px;">
      <h2 style="font-size:16px;font-weight:700;color:#1e293b;border-bottom:2px solid #d97706;padding-bottom:6px;">${g.label}（${list.length} 页）</h2>
      <div style="margin-top:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px;">${cards}</div>
    </section>`;
  })
  .join('\n');

const dirHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>智策云典（站点D）全站 ${directoryItems.length} 页离线导航目录</title>
</head>
<body style="margin:0;background:#f8fafc;color:#0f172a;font-family:'PingFang SC','Microsoft YaHei',sans-serif;">
  <header style="background:#1e293b;color:#ffffff;padding:20px 24px;">
    <div style="max-width:1200px;margin:0 auto;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
      <div>
        <div style="font-size:12px;color:#fde68a;font-weight:700;">变体 D（智策云典）2027 全站离线预览索引</div>
        <h1 style="margin:6px 0 0;font-size:22px;">全站 ${directoryItems.length} 个静态页面直达目录</h1>
      </div>
      <a href="./index.html" style="background:#d97706;color:#ffffff;padding:8px 16px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:700;">打开首页总览 →</a>
    </div>
  </header>
  <main style="max-width:1200px;margin:0 auto;padding:20px 24px 48px;">
    ${sectionsHtml}
  </main>
</body>
</html>`;

const dirOutPath = path.join(OFFLINE_DIR, '全站73页目录.html');
fs.writeFileSync(dirOutPath, dirHtml, 'utf8');

console.log(`[PASS] 已生成全站 ${directoryItems.length} 页离线可点击镜像: ${OFFLINE_DIR}`);
console.log(`[PASS] 已生成全站 73 页导航总目录: ${dirOutPath}`);
console.log(`[PASS] 已同步更新首页离线入口: ${SINGLE_OUT}`);
