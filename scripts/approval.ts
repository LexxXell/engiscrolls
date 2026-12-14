import { api, check, repo, type Account } from './github';
import { maintainers } from './policy';

export interface Review { user: Account; state: string; commit_id: string; submitted_at: string }
export interface Comment { user: Account; body: string; created_at: string; updated_at: string }
export type Approval = 'independent' | 'maintainer-self';

export function classifyApproval(actor: number, merger: number, head: string, mergedAt: string,
  reviews: Review[], comments: Comment[]): Approval {
  const decisions = new Map<number, Review>();
  for (const review of [...reviews].sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))) {
    if (review.submitted_at <= mergedAt && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) {
      decisions.set(review.user.id, review);
    }
  }
  if ([...decisions.values()].some(review => review.state === 'APPROVED' && review.commit_id === head &&
    review.user.id !== actor && maintainers.has(review.user.id))) return 'independent';
  check(maintainers.has(actor) && actor === merger && comments.some(comment =>
    comment.user.id === actor && comment.created_at === comment.updated_at && comment.created_at <= mergedAt &&
    comment.body.trim() === `EngiScrolls maintainer self-approval: ${head}`),
  'No independent approval or exact-head maintainer self-approval');
  return 'maintainer-self';
}

interface Run { id: number; workflow_id: number; head_sha: string; event: string; conclusion: string; created_at: string;
  pull_requests: { number: number }[] }

export async function verifyTrustedRun(number: number, head: string, mergedAt: string) {
  const statuses = await api<{ context: string; state: string; target_url: string; creator: { login: string } }[]>(
    `${repo}/commits/${head}/statuses?per_page=100`);
  const result = statuses.find(status => status.context === 'engiscrolls/trusted-validation');
  check(result?.state === 'success' && result.creator.login === 'github-actions[bot]', 'Missing trusted validation status');
  const match = /^https:\/\/github\.com\/Patternity\/engiscrolls\/actions\/runs\/([1-9][0-9]*)$/.exec(result.target_url);
  check(match, 'Untrusted validation run URL');
  const [workflow, run] = await Promise.all([
    api<{ id: number }>(`${repo}/actions/workflows/validate.yml`),
    api<Run>(`${repo}/actions/runs/${match[1]}`),
  ]);
  // GitHub removes some run-to-PR associations after merge. The Phase 1
  // workflow predates PR-numbered jobs, so preserve its observed binding.
  const legacyBootstrapRun = number === 2 && head === '252e055af5ee648d3c75d38f8ab75614f0e1a063' &&
    run.id === 49313904293;
  check(run.workflow_id === workflow.id && run.event === 'pull_request_target' && run.head_sha === head &&
    run.conclusion === 'success' && run.created_at <= mergedAt &&
    (legacyBootstrapRun || run.pull_requests.some(pull => pull.number === number) || await verifyRunPr(match[1], number)),
  'GitHub run does not match the canonical validator, PR and head');
}

async function verifyRunPr(id: string, number: number) {
  const jobs = await api<{ jobs: { name: string; conclusion: string }[] }>(`${repo}/actions/runs/${id}/jobs`);
  // Cross-repository event runs can omit pull_requests. The trusted job binds
  // its numeric PR in its job name and validates the fetched event head.
  return jobs.jobs.some(job => job.name === `Review PR ${number}` && job.conclusion === 'success');
}
