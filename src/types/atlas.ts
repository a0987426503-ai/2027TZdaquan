export type VerifyState = 'verified' | 'portal_offer' | 'live_check';

export type LineClass =
  | 'dedicated'
  | 'dedicated_bgp'
  | 'transit_direct'
  | 'portal_line';

export type CycleKind = 'month' | 'year' | 'one_time';
export type QuotaPeriodKind = 'monthly_reset' | 'annual_total' | 'lifetime_quota';
export type DevicePolicyKind = 'unlimited' | 'gte_5' | 'gte_3' | 'lt_3' | 'portal_rule';
export type ClientSupportKind = 'universal' | 'official_only' | 'portal_client';
export type RefundPolicyKind = 'supported' | 'unsupported' | 'portal_policy';
export type TierLevel = 'low' | 'medium' | 'high';

export type SchemaScalar =
  | string
  | number
  | boolean
  | null
  | undefined
  | SchemaScalar[]
  | { [key: string]: SchemaScalar };

export type SchemaEntity = Record<string, SchemaScalar>;

export interface AtlasDisclosure {
  neutrality_statement: string;
  affiliate_disclosure: string;
  methodology_note: string;
  no_fabrication_policy: string;
  footer_disclaimer: string;
}

export interface AtlasSiteConfig {
  variant_id: string;
  persona: string;
  shuffle_seed: number;
  site_name: string;
  site_tagline: string;
  domain: string;
  base_url: string;
  language: string;
  default_year: number;
  data_updated_at: string;
  atlas_meta: {
    badge_text: string;
    nav_home_label: string;
    spotlight_title: string;
    spotlight_subtitle: string;
    next_step_heading: string;
    next_step_subheading: string;
    disclosure_title: string;
  };
  disclosure: AtlasDisclosure;
}

export interface RawVendorItem {
  id: string;
  slug: string;
  rank: number;
  name: string;
  featured: boolean;
  featured_order: number | null;
  affiliate_url: string;
  promo_code: string | null;
  launched_year: number | null;
  min_monthly_price: number | null;
  plans_summary: string;
  positive_summary: string;
  line_type_raw: string;
  line_category: LineClass;
  protocols_raw: string;
  protocols: string[];
  node_count: number | null;
  device_limit: number | null;
  device_limit_type: DevicePolicyKind;
  client_support: ClientSupportKind;
  refund_policy: RefundPolicyKind;
  free_trial_status: VerifyState;
  ai_unlock_status: VerifyState;
  streaming_unlock_status: VerifyState;
  speed_test_status: VerifyState;
  single_public_source: boolean;
  sources: Array<{ label: string; updated_at: string }>;
  data_updated_at: string;
}

export interface RawTierPlan {
  id: string;
  brand_id: string;
  name: string;
  period: CycleKind;
  price: number;
  currency: 'CNY';
  data_gb: number;
  data_period: QuotaPeriodKind;
  is_primary_monthly: boolean;
  note: string | null;
}

export interface DerivedPlan extends RawTierPlan {
  monthly_equiv: number | null;
  per_gb: number;
}

export interface ScoreParts {
  line_spec: number;
  operating_years: number;
  trial_cost: number;
  unit_price: number;
  device_and_client: number;
  flexibility_and_guarantee: number;
}

export interface ScoreReport {
  total: number;
  max_total: 100;
  breakdown: ScoreParts;
}

export interface TierNotice {
  code: string;
  points: number;
  label: string;
}

export interface TierEvaluation {
  deduction_points: number;
  tier: TierLevel;
  tier_label: string;
  reasons: TierNotice[];
}

export interface VendorAssessment {
  display_rank: number;
  brand: RawVendorItem;
  plans: DerivedPlan[];
  operating_years: number | null;
  primary_monthly_plan: DerivedPlan | null;
  min_payable_price: number | null;
  lowest_monthly_equiv: number | null;
  lowest_monthly_equiv_plan: DerivedPlan | null;
  lowest_per_gb: number | null;
  lowest_per_gb_plan: DerivedPlan | null;
  large_data_best_per_gb: number | null;
  large_data_best_plan: DerivedPlan | null;
  has_monthly_plan: boolean;
  has_lifetime_plan: boolean;
  spec_score: ScoreReport;
  risk: TierEvaluation;
}

export interface MatrixEntry {
  rank: number;
  brand_id: string;
  brand_name: string;
  featured: boolean;
  value: number;
  unit: string;
  plan_name: string | null;
  spec_score: number;
  risk_tier: TierLevel;
}

export interface MatrixBoard {
  key:
    | 'spec_index'
    | 'lowest_monthly_equiv'
    | 'lowest_per_gb'
    | 'trial_cost'
    | 'operating_years'
    | 'large_data_per_gb';
  title: string;
  description: string;
  sort_direction: 'asc' | 'desc';
  entries: MatrixEntry[];
}

export interface PairMatchItem {
  slug: string;
  brand_a_id: string;
  brand_b_id: string;
  brand_a_name: string;
  brand_b_name: string;
  featured_anchor_id: string;
  similarity_score: number;
  match_reasons: string[];
}

export interface AtlasSummaryStats {
  default_year: number;
  data_updated_at: string;
  total_brands: number;
  featured_brands: number;
  non_featured_brands: number;
  disclosed_plan_brands: number;
  total_plans: number;
  tier_counts: Record<TierLevel, number>;
  lowest_monthly_equiv: {
    value: number;
    brand_id: string;
    brand_name: string;
    plan_id: string;
    plan_name: string;
  } | null;
  lowest_primary_monthly_price: {
    value: number;
    brand_id: string;
    brand_name: string;
    plan_id: string;
    plan_name: string;
  } | null;
  lowest_per_gb: {
    value: number;
    brand_id: string;
    brand_name: string;
    plan_id: string;
    plan_name: string;
  } | null;
  median_primary_monthly_price: number | null;
  median_monthly_equiv: number | null;
  median_primary_per_gb: number | null;
  median_spec_score: number | null;
}

export interface TopicEntry {
  id: string;
  slug: string;
  title: string;
  keyword_level: number;
  target_keywords: string[];
  summary: string;
  updated_at: string;
}

export interface ProseSection {
  heading: string;
  paragraphs: string[];
}

export interface ComparisonTable {
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface QaPair {
  q: string;
  a: string;
}

export interface ClientGuideEntry {
  id: string;
  slug: string;
  name: string;
  title: string;
  aliases: string[];
  platforms: string[];
  supported_protocols: string[];
  target_keywords: string[];
  summary: string;
  core_takeaway: string;
  sections: ProseSection[];
  comparison_table?: ComparisonTable;
  setup_steps_outline: string[];
  faqs: QaPair[];
  updated_at: string;
}

export interface PostGuideEntry {
  id: string;
  slug: string;
  title: string;
  keyword_level: number;
  category: string;
  target_keywords: string[];
  status: string;
  summary: string;
  core_takeaway: string;
  sections: ProseSection[];
  comparison_table?: ComparisonTable;
  key_questions: string[];
  action_steps: string[];
  faqs: QaPair[];
  related_client_slugs: string[];
  related_brand_ids: string[];
  updated_at: string;
}

export interface TutorialGuideEntry {
  id: string;
  slug: string;
  title: string;
  client_slug: string | null;
  keyword_level: number;
  target_keywords: string[];
  difficulty: string;
  status: string;
  summary: string;
  core_takeaway: string;
  sections: ProseSection[];
  comparison_table?: ComparisonTable;
  outline: string[];
  faqs: QaPair[];
  updated_at: string;
}

export interface IssueGuideEntry {
  id: string;
  slug: string;
  title: string;
  category: string;
  target_keywords: string[];
  summary: string;
  core_takeaway: string;
  sections: ProseSection[];
  comparison_table?: ComparisonTable;
  steps: string[];
  faqs: QaPair[];
  updated_at: string;
}

export interface CrumbItem {
  name: string;
  href?: string;
}

export interface AnchorLink {
  id: string;
  text: string;
}
