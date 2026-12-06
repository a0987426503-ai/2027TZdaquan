import siteJson from '../data/site.json' with { type: 'json' };
import brandsJson from '../data/brands.json' with { type: 'json' };
import plansJson from '../data/plans.json' with { type: 'json' };
import clientsJson from '../data/clients.json' with { type: 'json' };
import postsJson from '../data/posts.json' with { type: 'json' };
import tutorialsJson from '../data/tutorials.json' with { type: 'json' };
import topicsJson from '../data/topics.json' with { type: 'json' };
import issuesJson from '../data/issues.json' with { type: 'json' };
import {
  buildAtlasSummary,
  evaluateAllVendors,
  generateMatrixBoards,
  generatePairComparisons,
} from './atlas-engine.ts';
import { getSiteHost, getSiteOrigin } from './domain-config.ts';
import type {
  AtlasSiteConfig,
  AtlasSummaryStats,
  ClientGuideEntry,
  IssueGuideEntry,
  MatrixBoard,
  PairMatchItem,
  PostGuideEntry,
  RawTierPlan,
  RawVendorItem,
  TopicEntry,
  TutorialGuideEntry,
  VendorAssessment,
} from '../types/atlas.ts';

export const atlasSite: AtlasSiteConfig = {
  ...(siteJson as AtlasSiteConfig),
  base_url: getSiteOrigin(),
  domain: getSiteHost(),
};

export const vendorRecords = brandsJson as RawVendorItem[];
export const planRecords = plansJson as RawTierPlan[];
export const clientEntries = clientsJson as ClientGuideEntry[];
export const postEntries = postsJson as PostGuideEntry[];
export const tutorialEntries = tutorialsJson as TutorialGuideEntry[];
export const topicEntries = topicsJson as TopicEntry[];
export const issueEntries = issuesJson as IssueGuideEntry[];

export const assessedCatalog: VendorAssessment[] = evaluateAllVendors(
  vendorRecords,
  planRecords,
  atlasSite,
);

export const assessmentById = new Map<string, VendorAssessment>(
  assessedCatalog.map((item) => [item.brand.id, item]),
);

export const vendorBySlug = new Map<string, RawVendorItem>(
  vendorRecords.map((item) => [item.slug, item]),
);

export const featuredVendors: RawVendorItem[] = vendorRecords
  .filter((item) => item.featured)
  .sort(
    (a, b) =>
      (a.featured_order ?? Number.MAX_SAFE_INTEGER) -
      (b.featured_order ?? Number.MAX_SAFE_INTEGER),
  );

export const featuredAssessments: VendorAssessment[] = featuredVendors
  .map((item) => assessmentById.get(item.id))
  .filter((item): item is VendorAssessment => item !== undefined);

export const matrixBoards: MatrixBoard[] = generateMatrixBoards(assessedCatalog);
export const comparePairs: PairMatchItem[] = generatePairComparisons(assessedCatalog);
export const atlasSummary: AtlasSummaryStats = buildAtlasSummary(assessedCatalog, atlasSite);
