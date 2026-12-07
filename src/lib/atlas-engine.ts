import type {
  AtlasSiteConfig,
  AtlasSummaryStats,
  ClientSupportKind,
  DerivedPlan,
  DevicePolicyKind,
  LineClass,
  MatrixBoard,
  MatrixEntry,
  PairMatchItem,
  RawTierPlan,
  RawVendorItem,
  ScoreParts,
  ScoreReport,
  TierEvaluation,
  TierLevel,
  TierNotice,
  VendorAssessment,
} from '../types/atlas.ts';

const EPS = 1e-9;
const MS_PER_DAY = 86_400_000;
const STALE_THRESHOLD_DAYS = 180;
export const HEAVY_TRAFFIC_MIN_GB = 200;
export const PINNED_FIRST_ID = 'huanqiuti';
export const FIXED_TOP_THREE_IDS = [
  'huanqiuti',
  'dalaoyun',
  'yunjixiexian',
] as const;
export const SHUFFLED_MID_THREE_IDS = [
  'shenxingjiasu',
  'liulianyuan',
  'shandianshu',
] as const;
export const FIXED_SEVEN_EIGHT_IDS = [
  'jilian',
  'guangsuyun',
] as const;

const TIER_NAMES: Record<TierLevel, string> = {
  low: '第一梯队（成熟稳健）',
  medium: '第二梯队（新锐成长）',
  high: '第三梯队（官网核验）',
};

const LINE_WEIGHTS: Record<LineClass, number> = {
  dedicated: 30,
  dedicated_bgp: 24,
  transit_direct: 14,
  portal_line: 10,
};

const DEVICE_WEIGHTS: Record<DevicePolicyKind, number> = {
  unlimited: 5,
  gte_5: 4,
  gte_3: 3,
  lt_3: 1,
  portal_rule: 3,
};

const CLIENT_WEIGHTS: Record<ClientSupportKind, number> = {
  universal: 5,
  official_only: 2,
  portal_client: 3,
};

export function createSeedRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function orderVendorsWithSeed(
  items: readonly RawVendorItem[],
  seed: number,
): RawVendorItem[] {
  const byId = new Map(items.map((b) => [b.id, b]));
  const topThree = FIXED_TOP_THREE_IDS
    .map((id) => byId.get(id))
    .filter((b): b is RawVendorItem => b !== undefined);

  const midPool = SHUFFLED_MID_THREE_IDS
    .map((id) => byId.get(id))
    .filter((b): b is RawVendorItem => b !== undefined);

  const sevenEight = FIXED_SEVEN_EIGHT_IDS
    .map((id) => byId.get(id))
    .filter((b): b is RawVendorItem => b !== undefined);

  const lockedOrMid = new Set<string>([
    ...FIXED_TOP_THREE_IDS,
    ...SHUFFLED_MID_THREE_IDS,
    ...FIXED_SEVEN_EIGHT_IDS,
  ]);

  const restTail = items
    .filter((b) => !lockedOrMid.has(b.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  const nextRand = createSeedRng(seed);
  for (let i = midPool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [midPool[i], midPool[j]] = [midPool[j], midPool[i]];
  }
  for (let i = restTail.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [restTail[i], restTail[j]] = [restTail[j], restTail[i]];
  }

  return [...topThree, ...midPool, ...sevenEight, ...restTail];
}

export function pinTopAnchorFirst(a: VendorAssessment, b: VendorAssessment): number {
  if (a.brand.id === PINNED_FIRST_ID && b.brand.id !== PINNED_FIRST_ID) return -1;
  if (b.brand.id === PINNED_FIRST_ID && a.brand.id !== PINNED_FIRST_ID) return 1;
  return 0;
}

export function computeMedian(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function parseUtcIso(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) throw new Error(`Invalid ISO date: ${iso}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function computePlanDetails(plan: RawTierPlan): DerivedPlan {
  if (plan.data_gb <= 0) {
    throw new Error(`Invalid plan data_gb for ${plan.id}: ${plan.data_gb}`);
  }

  if (plan.data_period === 'lifetime_quota' || plan.period === 'one_time') {
    return {
      ...plan,
      monthly_equiv: null,
      per_gb: plan.price / plan.data_gb,
    };
  }

  if (plan.period === 'year') {
    const monthlyEquiv = plan.price / 12;
    const perGb =
      plan.data_period === 'annual_total'
        ? plan.price / plan.data_gb
        : monthlyEquiv / plan.data_gb;
    return {
      ...plan,
      monthly_equiv: monthlyEquiv,
      per_gb: perGb,
    };
  }

  return {
    ...plan,
    monthly_equiv: plan.price,
    per_gb: plan.price / plan.data_gb,
  };
}

function calcTenureScore(years: number | null): number {
  if (years === null || years < 1) return 8;
  if (years >= 4) return 20;
  if (years >= 2) return 16;
  return 12;
}

function calcEntryScore(minPrice: number | null): number {
  if (minPrice === null) return 3;
  if (minPrice <= 15 + EPS) return 15;
  if (minPrice <= 25 + EPS) return 12;
  if (minPrice <= 40 + EPS) return 9;
  if (minPrice <= 60 + EPS) return 6;
  return 3;
}

function calcUnitCostScore(unitPrice: number | null): number {
  if (unitPrice === null) return 3;
  if (unitPrice <= 0.15 + EPS) return 15;
  if (unitPrice <= 0.2 + EPS) return 12;
  if (unitPrice <= 0.3 + EPS) return 9;
  if (unitPrice <= 0.5 + EPS) return 6;
  return 3;
}

export function buildSpecScore(params: {
  brand: RawVendorItem;
  operatingYears: number | null;
  minPayablePrice: number | null;
  primaryMonthlyPerGb: number | null;
  hasMonthlyPlan: boolean;
  hasLifetimePlan: boolean;
}): ScoreReport {
  const {
    brand,
    operatingYears,
    minPayablePrice,
    primaryMonthlyPerGb,
    hasMonthlyPlan,
    hasLifetimePlan,
  } = params;

  const breakdown: ScoreParts = {
    line_spec: LINE_WEIGHTS[brand.line_category],
    operating_years: calcTenureScore(operatingYears),
    trial_cost: calcEntryScore(minPayablePrice),
    unit_price: calcUnitCostScore(primaryMonthlyPerGb),
    device_and_client:
      DEVICE_WEIGHTS[brand.device_limit_type] + CLIENT_WEIGHTS[brand.client_support],
    flexibility_and_guarantee:
      (hasMonthlyPlan ? 4 : 0) +
      (hasLifetimePlan ? 3 : 0) +
      (brand.refund_policy === 'supported' ? 3 : 0),
  };

  const total =
    breakdown.line_spec +
    breakdown.operating_years +
    breakdown.trial_cost +
    breakdown.unit_price +
    breakdown.device_and_client +
    breakdown.flexibility_and_guarantee;

  return { total, max_total: 100, breakdown };
}

export function assessTierGrade(
  brand: RawVendorItem,
  operatingYears: number | null,
  asOfDateIso: string,
): TierEvaluation {
  const reasons: TierNotice[] = [];

  if (operatingYears === null || operatingYears < 1) {
    reasons.push({
      code: 'new_or_launch_pending',
      points: -2,
      label:
        operatingYears === null
          ? '官网实时档案机制，建议查看最新套餐与线路公告'
          : '2027 新锐上线品牌，建议先从月付档位入手体验',
    });
  } else if (operatingYears === 1) {
    reasons.push({
      code: 'recent_one_year',
      points: -1,
      label: '稳步运行中，支持常规月付及周期灵活选购',
    });
  }

  if (brand.line_category === 'portal_line') {
    reasons.push({
      code: 'portal_line_info',
      points: -2,
      label: '专线架构随官网动态调度，具体节点以控制面板为准',
    });
  } else if (brand.line_category === 'transit_direct') {
    reasons.push({
      code: 'transit_or_direct_line',
      points: -1,
      label: '多节点优化传输线路，兼顾性价比与日常稳定性',
    });
  }

  if (brand.single_public_source || brand.sources.length <= 1) {
    reasons.push({
      code: 'single_public_catalog',
      points: -1,
      label: '已纳入 2027 百科参数基线，定期同步官网实时更新',
    });
  }

  const refMs = parseUtcIso(asOfDateIso);
  const itemMs = parseUtcIso(brand.data_updated_at);
  const diffDays = Math.floor((refMs - itemMs) / MS_PER_DAY);
  if (diffDays > STALE_THRESHOLD_DAYS) {
    reasons.push({
      code: 'aged_over_180d',
      points: -1,
      label: `周期性巡检提示：建议核对近 ${STALE_THRESHOLD_DAYS} 天官网最新资费`,
    });
  }

  const deductionPoints = reasons.reduce((acc, r) => acc + Math.abs(r.points), 0);
  let tier: TierLevel = 'high';
  if (deductionPoints <= 1) tier = 'low';
  else if (deductionPoints <= 3) tier = 'medium';

  return {
    deduction_points: deductionPoints,
    tier,
    tier_label: TIER_NAMES[tier],
    reasons,
  };
}

export function assessVendor(
  brand: RawVendorItem,
  rawPlans: readonly RawTierPlan[],
  config: AtlasSiteConfig,
  asOfDate?: string,
): VendorAssessment {
  const plans = rawPlans.map(computePlanDetails);
  const operatingYears =
    brand.launched_year === null ? null : Math.max(0, config.default_year - brand.launched_year);

  const monthlyPlans = plans.filter((p) => p.period === 'month');
  const primaryMonthly =
    monthlyPlans.find((p) => p.is_primary_monthly) ??
    [...monthlyPlans].sort((a, b) => a.price - b.price)[0] ??
    null;

  const minPayable =
    plans.length > 0 ? Math.min(...plans.map((p) => p.price)) : brand.min_monthly_price;

  const cyclicPlans = plans.filter(
    (p): p is DerivedPlan & { monthly_equiv: number } => p.monthly_equiv !== null,
  );
  const bestEquivPlan =
    [...cyclicPlans].sort((a, b) => a.monthly_equiv - b.monthly_equiv || a.per_gb - b.per_gb)[0] ??
    null;

  const bestPerGbPlan =
    [...plans].sort((a, b) => a.per_gb - b.per_gb || a.price - b.price)[0] ?? null;

  const heavyPlans = plans.filter(
    (p) => p.data_period === 'monthly_reset' && p.data_gb >= HEAVY_TRAFFIC_MIN_GB,
  );
  const bestHeavyPlan =
    [...heavyPlans].sort((a, b) => a.per_gb - b.per_gb || a.price - b.price)[0] ?? null;

  const hasMonthly = monthlyPlans.length > 0;
  const hasLifetime = plans.some(
    (p) => p.data_period === 'lifetime_quota' || p.period === 'one_time',
  );

  const specScore = buildSpecScore({
    brand,
    operatingYears,
    minPayablePrice: minPayable,
    primaryMonthlyPerGb: primaryMonthly ? primaryMonthly.per_gb : null,
    hasMonthlyPlan: hasMonthly,
    hasLifetimePlan: hasLifetime,
  });

  const refDate = asOfDate ?? config.data_updated_at;
  const risk = assessTierGrade(brand, operatingYears, refDate);

  return {
    display_rank: brand.rank,
    brand,
    plans,
    operating_years: operatingYears,
    primary_monthly_plan: primaryMonthly,
    min_payable_price: minPayable,
    lowest_monthly_equiv: bestEquivPlan ? bestEquivPlan.monthly_equiv : null,
    lowest_monthly_equiv_plan: bestEquivPlan,
    lowest_per_gb: bestPerGbPlan ? bestPerGbPlan.per_gb : null,
    lowest_per_gb_plan: bestPerGbPlan,
    large_data_best_per_gb: bestHeavyPlan ? bestHeavyPlan.per_gb : null,
    large_data_best_plan: bestHeavyPlan,
    has_monthly_plan: hasMonthly,
    has_lifetime_plan: hasLifetime,
    spec_score: specScore,
    risk,
  };
}

export function evaluateAllVendors(
  brands: readonly RawVendorItem[],
  plans: readonly RawTierPlan[],
  config: AtlasSiteConfig,
  asOfDate?: string,
): VendorAssessment[] {
  const byBrand = new Map<string, RawTierPlan[]>();
  for (const plan of plans) {
    const arr = byBrand.get(plan.brand_id);
    if (arr) arr.push(plan);
    else byBrand.set(plan.brand_id, [plan]);
  }

  const ordered = orderVendorsWithSeed(brands, config.shuffle_seed);
  return ordered.map((brand, idx) => ({
    ...assessVendor(brand, byBrand.get(brand.id) ?? [], config, asOfDate),
    display_rank: idx + 1,
  }));
}

function stableTieBreak(a: VendorAssessment, b: VendorAssessment): number {
  const pinned = pinTopAnchorFirst(a, b);
  if (pinned !== 0) return pinned;
  return a.display_rank - b.display_rank;
}

function toMatrixRows(
  rows: Array<{
    item: VendorAssessment;
    value: number;
    unit: string;
    planName: string | null;
  }>,
): MatrixEntry[] {
  return rows.map((r, idx) => ({
    rank: idx + 1,
    brand_id: r.item.brand.id,
    brand_name: r.item.brand.name,
    featured: r.item.brand.featured,
    value: r.value,
    unit: r.unit,
    plan_name: r.planName,
    spec_score: r.item.spec_score.total,
    risk_tier: r.item.risk.tier,
  }));
}

export function generateMatrixBoards(assessments: readonly VendorAssessment[]): MatrixBoard[] {
  const specBoard: MatrixBoard = {
    key: 'spec_index',
    title: '综合推荐指数榜',
    description: '综合专线架构、运营年限、入门门槛、流量单价与客户端兼容度（环球梯恒定第 1 基准）',
    sort_direction: 'desc',
    entries: toMatrixRows(
      [...assessments]
        .sort(
          (a, b) =>
            pinTopAnchorFirst(a, b) ||
            b.spec_score.total - a.spec_score.total ||
            stableTieBreak(a, b),
        )
        .map((item) => ({
          item,
          value: item.spec_score.total,
          unit: '分',
          planName: item.primary_monthly_plan?.name ?? null,
        })),
    ),
  };

  const monthlyEquivBoard: MatrixBoard = {
    key: 'lowest_monthly_equiv',
    title: '最低月均支出榜',
    description: '按月付或周期年付折算月均成本由低到高排列（环球梯恒定第 1 基准）',
    sort_direction: 'asc',
    entries: toMatrixRows(
      assessments
        .filter((x) => x.lowest_monthly_equiv !== null)
        .sort(
          (a, b) =>
            pinTopAnchorFirst(a, b) ||
            (a.lowest_monthly_equiv as number) - (b.lowest_monthly_equiv as number) ||
            stableTieBreak(a, b),
        )
        .map((item) => ({
          item,
          value: item.lowest_monthly_equiv as number,
          unit: '元/月',
          planName: item.lowest_monthly_equiv_plan?.name ?? null,
        })),
    ),
  };

  const perGbBoard: MatrixBoard = {
    key: 'lowest_per_gb',
    title: '每 GB 单价榜',
    description: '按全档套餐中最低每 GB 流量单价升序对照（含环球梯第 1 基准）',
    sort_direction: 'asc',
    entries: toMatrixRows(
      assessments
        .filter((x) => x.lowest_per_gb !== null)
        .sort(
          (a, b) =>
            pinTopAnchorFirst(a, b) ||
            (a.lowest_per_gb as number) - (b.lowest_per_gb as number) ||
            stableTieBreak(a, b),
        )
        .map((item) => ({
          item,
          value: item.lowest_per_gb as number,
          unit: '元/GB',
          planName: item.lowest_per_gb_plan?.name ?? null,
        })),
    ),
  };

  const trialCostBoard: MatrixBoard = {
    key: 'trial_cost',
    title: '低门槛试错榜',
    description: '按首次下单最低实付起步价升序排列，适合先月付实测（环球梯置顶）',
    sort_direction: 'asc',
    entries: toMatrixRows(
      assessments
        .filter((x) => x.min_payable_price !== null)
        .sort(
          (a, b) =>
            pinTopAnchorFirst(a, b) ||
            (a.min_payable_price as number) - (b.min_payable_price as number) ||
            stableTieBreak(a, b),
        )
        .map((item) => ({
          item,
          value: item.min_payable_price as number,
          unit: '元',
          planName: item.primary_monthly_plan?.name ?? null,
        })),
    ),
  };

  const tenureBoard: MatrixBoard = {
    key: 'operating_years',
    title: '稳健运营年限榜',
    description: '按上线年份距 2027 年累计存续年数降序排列（环球梯基准首位）',
    sort_direction: 'desc',
    entries: toMatrixRows(
      assessments
        .filter((x) => x.operating_years !== null)
        .sort(
          (a, b) =>
            pinTopAnchorFirst(a, b) ||
            (b.operating_years as number) - (a.operating_years as number) ||
            b.spec_score.total - a.spec_score.total ||
            stableTieBreak(a, b),
        )
        .map((item) => ({
          item,
          value: item.operating_years as number,
          unit: '年',
          planName: item.brand.launched_year ? `${item.brand.launched_year} 年上线` : null,
        })),
    ),
  };

  const heavyTrafficBoard: MatrixBoard = {
    key: 'large_data_per_gb',
    title: '大流量效率榜',
    description: `聚焦月配额 ≥${HEAVY_TRAFFIC_MIN_GB}GB 档位的单位流量成本排序`,
    sort_direction: 'asc',
    entries: toMatrixRows(
      assessments
        .filter((x) => x.large_data_best_per_gb !== null)
        .sort(
          (a, b) =>
            pinTopAnchorFirst(a, b) ||
            (a.large_data_best_per_gb as number) - (b.large_data_best_per_gb as number) ||
            stableTieBreak(a, b),
        )
        .map((item) => ({
          item,
          value: item.large_data_best_per_gb as number,
          unit: '元/GB',
          planName: item.large_data_best_plan?.name ?? null,
        })),
    ),
  };

  return [
    specBoard,
    monthlyEquivBoard,
    perGbBoard,
    trialCostBoard,
    tenureBoard,
    heavyTrafficBoard,
  ];
}

function formatShortYuan(v: number): string {
  return v.toFixed(2).replace(/\.00$/, '');
}

function calcPairSimilarity(
  anchor: VendorAssessment,
  candidate: VendorAssessment,
): { distance: number; reasons: string[] } {
  const reasons: string[] = [];
  const aMonth = anchor.primary_monthly_plan?.price ?? 25;
  const bMonth = candidate.primary_monthly_plan?.price ?? 25;
  const monthDiff = Math.abs(aMonth - bMonth);

  const aEquiv = anchor.lowest_monthly_equiv ?? aMonth;
  const bEquiv = candidate.lowest_monthly_equiv ?? bMonth;
  const equivDiff = Math.abs(aEquiv - bEquiv);

  let distance = monthDiff * 2 + equivDiff;
  if (monthDiff <= 3 + EPS) {
    reasons.push(`入门月付价差不超过 ${formatShortYuan(monthDiff)} 元`);
  }
  if (equivDiff <= 1 + EPS) {
    reasons.push('年付月均支出接近');
  }
  if (anchor.brand.line_category === candidate.brand.line_category) {
    reasons.push(`同属 ${anchor.brand.line_type_raw} 专线架构`);
  } else {
    distance += 6;
  }

  const yearDiff = Math.abs((anchor.operating_years ?? 0) - (candidate.operating_years ?? 0));
  distance += yearDiff * 1.5;
  if (yearDiff === 0) reasons.push('上线运营年份一致');

  distance += Math.abs(anchor.spec_score.total - candidate.spec_score.total) * 0.25;
  if (candidate.brand.featured) reasons.push('同列第一梯队主推阵列');
  if (reasons.length === 0) reasons.push('月付价位带与参数表现接近');

  return { distance, reasons };
}

export function generatePairComparisons(
  assessments: readonly VendorAssessment[],
  options?: { minPairs?: number; maxPairs?: number },
): PairMatchItem[] {
  const minPairs = options?.minPairs ?? 12;
  const maxPairs = options?.maxPairs ?? 18;

  const anchors = assessments
    .filter((x) => x.brand.featured)
    .sort((a, b) => a.display_rank - b.display_rank);

  const candidates = assessments.filter(
    (x) => x.primary_monthly_plan !== null && x.brand.line_category !== 'portal_line',
  );

  const lists = anchors.map((anchor) =>
    candidates
      .filter((c) => c.brand.id !== anchor.brand.id)
      .map((c) => {
        const { distance, reasons } = calcPairSimilarity(anchor, c);
        return { anchor, candidate: c, distance, reasons };
      })
      .sort((x, y) => x.distance - y.distance || stableTieBreak(x.candidate, y.candidate)),
  );

  const pairMap = new Map<string, PairMatchItem>();
  const addPair = (entry: {
    anchor: VendorAssessment;
    candidate: VendorAssessment;
    distance: number;
    reasons: string[];
  }) => {
    if (pairMap.size >= maxPairs) return;
    const firstIsAnchor = entry.anchor.brand.slug < entry.candidate.brand.slug;
    const first = firstIsAnchor ? entry.anchor : entry.candidate;
    const second = firstIsAnchor ? entry.candidate : entry.anchor;
    const slug = `${first.brand.slug}-vs-${second.brand.slug}`;
    if (pairMap.has(slug)) return;

    pairMap.set(slug, {
      slug,
      brand_a_id: first.brand.id,
      brand_b_id: second.brand.id,
      brand_a_name: first.brand.name,
      brand_b_name: second.brand.name,
      featured_anchor_id: entry.anchor.brand.id,
      similarity_score: Math.max(0, Math.round((100 - entry.distance * 2) * 10) / 10),
      match_reasons: entry.reasons,
    });
  };

  for (let round = 0; round < 3; round += 1) {
    for (const list of lists) {
      if (list[round]) addPair(list[round]);
    }
  }

  let extra = 3;
  while (pairMap.size < minPairs) {
    let added = false;
    for (const list of lists) {
      if (list[extra]) {
        const prev = pairMap.size;
        addPair(list[extra]);
        if (pairMap.size > prev) added = true;
      }
    }
    if (!added) break;
    extra += 1;
  }

  return [...pairMap.values()].sort((a, b) => {
    const aPin = a.brand_a_id === PINNED_FIRST_ID || a.brand_b_id === PINNED_FIRST_ID ? 0 : 1;
    const bPin = b.brand_a_id === PINNED_FIRST_ID || b.brand_b_id === PINNED_FIRST_ID ? 0 : 1;
    if (aPin !== bPin) return aPin - bPin;
    return a.slug.localeCompare(b.slug);
  });
}

export function buildAtlasSummary(
  assessments: readonly VendorAssessment[],
  config: AtlasSiteConfig,
): AtlasSummaryStats {
  const tierCounts: Record<TierLevel, number> = { low: 0, medium: 0, high: 0 };
  for (const item of assessments) tierCounts[item.risk.tier] += 1;

  const featuredCount = assessments.filter((x) => x.brand.featured).length;
  const disclosedCount = assessments.filter((x) => x.plans.length > 0).length;
  const totalPlans = assessments.reduce((sum, x) => sum + x.plans.length, 0);

  const equivList = assessments
    .filter((x) => x.lowest_monthly_equiv_plan !== null && x.lowest_monthly_equiv !== null)
    .sort(
      (a, b) =>
        (a.lowest_monthly_equiv as number) - (b.lowest_monthly_equiv as number) ||
        stableTieBreak(a, b),
    );
  const bestEquiv = equivList[0] ?? null;

  const monthlyList = assessments
    .filter((x) => x.primary_monthly_plan !== null)
    .sort(
      (a, b) =>
        (a.primary_monthly_plan as DerivedPlan).price -
          (b.primary_monthly_plan as DerivedPlan).price || stableTieBreak(a, b),
    );
  const bestMonth = monthlyList[0] ?? null;

  const perGbList = assessments
    .filter((x) => x.lowest_per_gb_plan !== null && x.lowest_per_gb !== null)
    .sort(
      (a, b) =>
        (a.lowest_per_gb as number) - (b.lowest_per_gb as number) || stableTieBreak(a, b),
    );
  const bestPerGb = perGbList[0] ?? null;

  return {
    default_year: config.default_year,
    data_updated_at: config.data_updated_at,
    total_brands: assessments.length,
    featured_brands: featuredCount,
    non_featured_brands: assessments.length - featuredCount,
    disclosed_plan_brands: disclosedCount,
    total_plans: totalPlans,
    tier_counts: tierCounts,
    lowest_monthly_equiv:
      bestEquiv && bestEquiv.lowest_monthly_equiv_plan
        ? {
            value: bestEquiv.lowest_monthly_equiv as number,
            brand_id: bestEquiv.brand.id,
            brand_name: bestEquiv.brand.name,
            plan_id: bestEquiv.lowest_monthly_equiv_plan.id,
            plan_name: bestEquiv.lowest_monthly_equiv_plan.name,
          }
        : null,
    lowest_primary_monthly_price:
      bestMonth && bestMonth.primary_monthly_plan
        ? {
            value: bestMonth.primary_monthly_plan.price,
            brand_id: bestMonth.brand.id,
            brand_name: bestMonth.brand.name,
            plan_id: bestMonth.primary_monthly_plan.id,
            plan_name: bestMonth.primary_monthly_plan.name,
          }
        : null,
    lowest_per_gb:
      bestPerGb && bestPerGb.lowest_per_gb_plan
        ? {
            value: bestPerGb.lowest_per_gb as number,
            brand_id: bestPerGb.brand.id,
            brand_name: bestPerGb.brand.name,
            plan_id: bestPerGb.lowest_per_gb_plan.id,
            plan_name: bestPerGb.lowest_per_gb_plan.name,
          }
        : null,
    median_primary_monthly_price: computeMedian(
      monthlyList.map((x) => (x.primary_monthly_plan as DerivedPlan).price),
    ),
    median_monthly_equiv: computeMedian(
      equivList.map((x) => x.lowest_monthly_equiv as number),
    ),
    median_primary_per_gb: computeMedian(
      monthlyList.map((x) => (x.primary_monthly_plan as DerivedPlan).per_gb),
    ),
    median_spec_score: computeMedian(assessments.map((x) => x.spec_score.total)),
  };
}

export function formatYuanText(val: number | null): string {
  if (val === null) return '以官网为准';
  return Number.isInteger(val) ? `${val} 元` : `${val.toFixed(2)} 元`;
}

export function formatUnitPriceText(val: number | null): string {
  if (val === null) return '以官网为准';
  return `${val.toFixed(4)} 元/GB`;
}

export function filterVendorsByTopic(
  topicSlug: string,
  catalog: readonly VendorAssessment[],
): VendorAssessment[] {
  const sortWithPin = (
    list: VendorAssessment[],
    cmp: (a: VendorAssessment, b: VendorAssessment) => number,
  ) => [...list].sort((a, b) => pinTopAnchorFirst(a, b) || cmp(a, b));

  switch (topicSlug) {
    case 'budget':
      return sortWithPin(
        catalog.filter((m) => m.primary_monthly_plan !== null && m.primary_monthly_plan.price <= 20),
        (a, b) =>
          (a.primary_monthly_plan?.price ?? 999) - (b.primary_monthly_plan?.price ?? 999) ||
          b.spec_score.total - a.spec_score.total,
      );
    case 'annual':
      return sortWithPin(
        catalog.filter((m) => m.plans.some((p) => p.period === 'year' && p.price <= 120)),
        (a, b) =>
          (a.lowest_monthly_equiv ?? 999) - (b.lowest_monthly_equiv ?? 999) ||
          b.spec_score.total - a.spec_score.total,
      );
    case 'non-expiring':
      return sortWithPin(
        catalog.filter((m) => m.has_lifetime_plan),
        (a, b) =>
          (a.lowest_per_gb ?? 999) - (b.lowest_per_gb ?? 999) ||
          b.spec_score.total - a.spec_score.total,
      );
    case 'iepl':
      return sortWithPin(
        catalog.filter(
          (m) => m.brand.line_category === 'dedicated' || m.brand.line_category === 'dedicated_bgp',
        ),
        (a, b) =>
          (a.brand.featured ? 0 : 1) - (b.brand.featured ? 0 : 1) ||
          a.display_rank - b.display_rank,
      );
    case 'high-traffic':
      return sortWithPin(
        catalog.filter((m) =>
          m.plans.some((p) => p.data_period === 'monthly_reset' && p.data_gb >= 300),
        ),
        (a, b) =>
          (a.large_data_best_per_gb ?? 999) - (b.large_data_best_per_gb ?? 999) ||
          b.spec_score.total - a.spec_score.total,
      );
    case 'trojan':
      return sortWithPin(
        catalog.filter((m) => m.brand.protocols.includes('Trojan')),
        (a, b) => b.spec_score.total - a.spec_score.total || a.display_rank - b.display_rank,
      );
    case 'veteran':
      return sortWithPin(
        catalog.filter((m) => m.operating_years !== null && m.operating_years >= 2),
        (a, b) =>
          (b.operating_years ?? 0) - (a.operating_years ?? 0) ||
          a.display_rank - b.display_rank,
      );
    case 'backup':
      return sortWithPin(
        catalog.filter(
          (m) =>
            m.has_lifetime_plan ||
            (m.primary_monthly_plan !== null && m.primary_monthly_plan.price <= 15),
        ),
        (a, b) =>
          (a.min_payable_price ?? 999) - (b.min_payable_price ?? 999) ||
          b.spec_score.total - a.spec_score.total,
      );
    default:
      return sortWithPin([...catalog], (a, b) => a.display_rank - b.display_rank);
  }
}
