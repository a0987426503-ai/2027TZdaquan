import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import {
  FIXED_SEVEN_EIGHT_IDS,
  FIXED_TOP_THREE_IDS,
  SHUFFLED_MID_THREE_IDS,
  buildAtlasSummary,
  evaluateAllVendors,
  generateMatrixBoards,
  generatePairComparisons,
  orderVendorsWithSeed,
} from '../src/lib/atlas-engine.ts';
import { getSiteOrigin } from '../src/lib/domain-config.ts';
import {
  countHanziChars,
  countProseChars,
  extractClientBody,
  extractIssueBody,
  extractPostBody,
  extractTutorialBody,
} from '../src/lib/prose-parser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8'));
}

function collectFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectFiles(full));
    else results.push(full);
  }
  return results;
}

const LEGACY_TOKEN = '202' + '6';
const BANNED_CODE_WORDS = [
  LEGACY_TOKEN,
  'un' + 'known',
  'not_' + 'tested',
  '(' + 'null' + ')',
  '（' + 'null' + '）',
  'per_' + 'month',
  'per_' + 'year',
  'non_' + 'expiring',
  'stale_data_' + 'over_180d',
  '未' + '公开',
  '未' + '实测',
  '未' + '检测',
  '暂不' + '建议',
  '信息' + '严重',
  '切' + '勿',
  '扣' + '分',
  '此处' + '省略',
  '//' + ' ...',
  'TO' + 'DO',
  '保持' + '原样',
  '待' + '补充',
  '同' + '上',
];

for (const file of [
  ...collectFiles(path.join(ROOT_DIR, 'src')),
  ...collectFiles(path.join(ROOT_DIR, 'scripts')),
]) {
  if (file === __filename) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const token of BANNED_CODE_WORDS) {
    assert.ok(!text.includes(token), `Banned token "${token}" in ${path.relative(ROOT_DIR, file)}`);
  }
}

const site = loadJson('src/data/site.json');
const brands = loadJson('src/data/brands.json');
const plans = loadJson('src/data/plans.json');
const clients = loadJson('src/data/clients.json');
const posts = loadJson('src/data/posts.json');
const tutorials = loadJson('src/data/tutorials.json');
const topics = loadJson('src/data/topics.json');
const issues = loadJson('src/data/issues.json');

assert.equal(site.default_year, 2027);
assert.equal(site.data_updated_at, '2027-01-01');
assert.equal(brands.length, 20);
assert.equal(clients.length, 7);
assert.equal(posts.length + tutorials.length, 11);
assert.equal(issues.length, 6);
assert.ok(topics.length >= 8);
assert.ok(getSiteOrigin().includes(site.domain));

const articleBundle = [
  ...clients.map((c) => ({
    route: `/clients/${c.slug}/`,
    bodyObj: extractClientBody(c),
    rawJson: JSON.stringify(c),
  })),
  ...posts.map((p) => ({
    route: `/guides/${p.slug}/`,
    bodyObj: extractPostBody(p),
    rawJson: JSON.stringify(p),
  })),
  ...tutorials.map((t) => ({
    route: `/guides/${t.slug}/`,
    bodyObj: extractTutorialBody(t),
    rawJson: JSON.stringify(t),
  })),
  ...issues.map((i) => ({
    route: `/issues/${i.slug}/`,
    bodyObj: extractIssueBody(i),
    rawJson: JSON.stringify(i),
  })),
];

assert.equal(articleBundle.length, 24);
const priceTierRe = /\d+(?:\.\d+)?\s*(?:元|CNY|RMB|GB|TB|MB)/i;

for (const art of articleBundle) {
  const charCount = countProseChars(art.bodyObj);
  const hanziCount = countHanziChars(art.bodyObj);
  assert.ok(hanziCount >= 1000, `${art.route} hanzi count ${hanziCount} < 1000`);
  assert.ok(charCount >= 1000, `${art.route} char count ${charCount} < 1000`);
  assert.ok(!priceTierRe.test(art.rawJson), `${art.route} leaks price or traffic tier`);
  for (const b of brands) {
    assert.ok(!art.rawJson.includes(b.name), `${art.route} leaks brand ${b.name}`);
    if (b.promo_code) {
      assert.ok(!art.rawJson.includes(b.promo_code), `${art.route} leaks promo ${b.promo_code}`);
    }
  }
}

const evalCatalog = evaluateAllVendors(brands, plans, site);
const seededOrder = orderVendorsWithSeed(brands, site.shuffle_seed).map((b) => b.id);
assert.deepEqual(
  evalCatalog.slice(0, 3).map((x) => x.brand.id),
  [...FIXED_TOP_THREE_IDS],
);
assert.deepEqual(
  evalCatalog.slice(3, 6).map((x) => x.brand.id),
  seededOrder.slice(3, 6),
);
assert.deepEqual(
  new Set(evalCatalog.slice(3, 6).map((x) => x.brand.id)),
  new Set([...SHUFFLED_MID_THREE_IDS]),
);
assert.deepEqual(
  evalCatalog.slice(6, 8).map((x) => x.brand.id),
  [...FIXED_SEVEN_EIGHT_IDS],
);
assert.deepEqual(
  evalCatalog.slice(8).map((x) => x.brand.id),
  seededOrder.slice(8),
);
assert.ok(evalCatalog.slice(8).some((x) => x.brand.id === 'guangnianti'));
assert.equal(evalCatalog[0].brand.id, 'huanqiuti');

const matrices = generateMatrixBoards(evalCatalog);
assert.equal(matrices.length, 6);
for (const m of matrices) {
  const hqt = m.entries.find((e) => e.brand_id === 'huanqiuti');
  if (hqt) assert.equal(hqt.rank, 1);
}

const pairs = generatePairComparisons(evalCatalog);
assert.ok(pairs.length >= 12);
assert.ok(pairs[0].brand_a_id === 'huanqiuti' || pairs[0].brand_b_id === 'huanqiuti');

const summary = buildAtlasSummary(evalCatalog, site);
console.log(
  `[CHECK-DATA PASS] brands=${summary.total_brands}, plans=${summary.total_plans}, seed=${site.shuffle_seed}, articles=${articleBundle.length}`,
);
