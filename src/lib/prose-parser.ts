import type {
  ClientGuideEntry,
  ComparisonTable,
  IssueGuideEntry,
  PostGuideEntry,
  ProseSection,
  QaPair,
  TutorialGuideEntry,
} from '../types/atlas.ts';

export interface ParsedArticleBody {
  coreTakeaway: string;
  sections: ProseSection[];
  comparisonTable?: ComparisonTable;
  steps: string[];
  faqs: QaPair[];
}

export function extractPostBody(article: PostGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: article.core_takeaway,
    sections: article.sections,
    comparisonTable: article.comparison_table,
    steps: article.action_steps,
    faqs: article.faqs,
  };
}

export function extractTutorialBody(guide: TutorialGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: guide.core_takeaway,
    sections: guide.sections,
    comparisonTable: guide.comparison_table,
    steps: guide.outline,
    faqs: guide.faqs,
  };
}

export function extractClientBody(client: ClientGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: client.core_takeaway,
    sections: client.sections,
    comparisonTable: client.comparison_table,
    steps: client.setup_steps_outline,
    faqs: client.faqs,
  };
}

export function extractIssueBody(issue: IssueGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: issue.core_takeaway,
    sections: issue.sections,
    comparisonTable: issue.comparison_table,
    steps: issue.steps,
    faqs: issue.faqs,
  };
}

function joinBodyText(body: ParsedArticleBody, includeTable = false): string {
  const parts: string[] = [
    body.coreTakeaway,
    ...body.sections.flatMap((s) => [s.heading, ...s.paragraphs]),
    ...body.steps,
    ...body.faqs.flatMap((f) => [f.q, f.a]),
  ];
  if (includeTable && body.comparisonTable) {
    parts.push(
      body.comparisonTable.caption ?? '',
      ...body.comparisonTable.headers,
      ...body.comparisonTable.rows.flat(),
    );
  }
  return parts.join('');
}

export function countProseChars(body: ParsedArticleBody): number {
  return joinBodyText(body, false).replace(/\s+/g, '').length;
}

export function countHanziChars(body: ParsedArticleBody): number {
  const matches = joinBodyText(body, false).match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}
