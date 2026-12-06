import type {
  ClientGuideEntry,
  IssueGuideEntry,
  PostGuideEntry,
  ProseSection,
  QaPair,
  TutorialGuideEntry,
} from '../types/atlas.ts';

export interface ParsedArticleBody {
  coreTakeaway: string;
  sections: ProseSection[];
  steps: string[];
  faqs: QaPair[];
}

export function extractPostBody(article: PostGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: article.core_takeaway,
    sections: article.sections,
    steps: article.action_steps,
    faqs: article.faqs,
  };
}

export function extractTutorialBody(guide: TutorialGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: guide.core_takeaway,
    sections: guide.sections,
    steps: guide.outline,
    faqs: guide.faqs,
  };
}

export function extractClientBody(client: ClientGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: client.core_takeaway,
    sections: client.sections,
    steps: client.setup_steps_outline,
    faqs: client.faqs,
  };
}

export function extractIssueBody(issue: IssueGuideEntry): ParsedArticleBody {
  return {
    coreTakeaway: issue.core_takeaway,
    sections: issue.sections,
    steps: issue.steps,
    faqs: issue.faqs,
  };
}

export function countProseChars(body: ParsedArticleBody): number {
  const parts: string[] = [
    body.coreTakeaway,
    ...body.sections.flatMap((s) => [s.heading, ...s.paragraphs]),
    ...body.steps,
    ...body.faqs.flatMap((f) => [f.q, f.a]),
  ];
  return parts.join('').replace(/\s+/g, '').length;
}
