import { check } from './github';

export const reviewCriteria = [
  'technical coherence', 'completeness', 'reproducibility', 'engineering value',
  'security', 'contradictions', 'permission scope', 'evidence quality',
] as const;

export interface Review {
  outcome: 'passed' | 'needs maintainer review' | 'rejected' | 'not performed';
  findings: { criterion: typeof reviewCriteria[number]; explanation: string }[];
}

export interface ReviewAdapter {
  // Implementations must send the submission as data to an isolated, tool-free model.
  assess(input: Readonly<{ markdown: string; metadata: string }>, criteria: typeof reviewCriteria): Promise<Review>;
}

export async function reviewScroll(input: { markdown: string; metadata: string }, adapter?: ReviewAdapter): Promise<Review> {
  if (!adapter) return { outcome: 'not performed', findings: [] };
  const report = await adapter.assess(Object.freeze({ ...input }), reviewCriteria);
  check(['passed', 'needs maintainer review', 'rejected', 'not performed'].includes(report.outcome) &&
    Array.isArray(report.findings) && report.findings.length <= 40 &&
    report.findings.every(item => reviewCriteria.includes(item.criterion) &&
      typeof item.explanation === 'string' && item.explanation.length <= 2000), 'Invalid AI review report');
  return report;
}
