import { createHash } from 'node:crypto';
import { check, shaPattern } from './github';
import { communityTopic, githubLogin, githubRepository, scrollIdentifier, scrollTopic, site } from '../src/community-model';
import { scrollPath } from '../src/catalog';
import type { FeedbackMode, PublicationMode } from './preferences';

export interface Identity { id: number; login: string }
export interface GitHubGateway {
  read<T>(path: string): Promise<T>;
  write<T>(path: string, method: 'POST' | 'PUT', body: unknown): Promise<T>;
  account(): Promise<Identity>;
}
export type Ask = (message: string) => Promise<boolean>;
interface ScrollReference {
  id: string;
  revision: string;
  repository: string;
  repositoryId: number;
}
export interface Feedback {
  scroll: ScrollReference;
  category: 'defect' | 'instructions' | 'prerequisite' | 'dependency' | 'documentation';
  title: string;
  reproduction: string;
  environment: string;
  expected: string;
  observed: string;
  workaround?: string;
  fingerprint: string;
  verified: true;
  sanitized: true;
}
interface Issue { title: string; body: string | null; number: number }
export interface SourceRepository { id: number; full_name: string; private: boolean; owner: Identity; has_issues: boolean }

export const privateContent = [
  /-----BEGIN [^-\r\n]*PRIVATE KEY-----/i,
  /\b(?:gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{15,}|AIza[A-Za-z0-9_-]{30,})\b/,
  /(?:password|passwd|secret|access[_ -]?token|api[_ -]?key)\s*[:=]\s*['"]?[A-Za-z0-9_+/.-]{8,}/i,
  /(?:\/home\/|\/Users\/|[A-Za-z]:\\Users\\)[^\s/\\]+|https?:\/\/[^\s/@:]+:[^\s/@]+@/i,
];

export function inspectPublicText(value: string) {
  return !privateContent.some(pattern => pattern.test(value));
}

function recognizedScroll(ref: ScrollReference) {
  check(ref && typeof ref.id === 'string' && scrollIdentifier.test(ref.id) &&
    shaPattern.test(ref.revision) && githubRepository.test(ref.repository) &&
    Number.isSafeInteger(ref.repositoryId) && ref.repositoryId > 0, 'Invalid approved EngiScroll reference');
}

function draftFeedback(report: Feedback) {
  check(report && report.verified === true && report.sanitized === true, 'Verify reproduction and redact the report before submission');
  recognizedScroll(report.scroll);
  check(['defect', 'instructions', 'prerequisite', 'dependency', 'documentation'].includes(report.category) &&
    typeof report.fingerprint === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(report.fingerprint) &&
    report.fingerprint.length <= 100, 'Invalid feedback category or reproducible symptom key');
  check(typeof report.title === 'string' && report.title.trim().length > 0 && report.title.length <= 120 &&
    !/[\r\n]/.test(report.title), 'Invalid issue title');
  const sections = [['Environment', report.environment], ['Steps to reproduce', report.reproduction],
    ['Expected behavior', report.expected], ['Observed behavior', report.observed]];
  if (report.workaround !== undefined) sections.push(['Verified workaround', report.workaround]);
  check(sections.every(([, value]) => typeof value === 'string' && value.trim().length > 0 && value.length <= 6000), 'Incomplete or oversized feedback');
  const content = [report.title, ...sections.map(([, value]) => value)].join('\n');
  check(inspectPublicText(content) && !/<!--[\s\S]*?engiscrolls-feedback|<\/?(?:details|script)|@(?:everyone|here|[\w-]+\/[\w-]+)/i.test(content),
    'Feedback needs a privacy or content review');
  const marker = '<!-- engiscrolls-feedback:' +
    createHash('sha256').update(report.scroll.id + '\n' + report.fingerprint).digest('hex') + ' -->';
  const sectionsBody = sections.map(([title, value]) => `## ${title}\n${value}`).join('\n\n');
  return { title: report.title, marker, body: `EngiScroll: ${report.scroll.id}\nApproved revision: ${report.scroll.revision}\nCategory: ${report.category}\n\n${sectionsBody}\n\n${marker}\n` };
}

export async function duplicateIssue(github: GitHubGateway, repository: string, title: string, marker: string) {
  check(githubRepository.test(repository), 'Invalid Issue repository');
  const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const normalizedTitle = normalize(title);
  const words = normalizedTitle.split(' ').filter(Boolean).slice(0, 9);
  const recent = await github.read<(Issue & { pull_request?: unknown })[]>(`/repos/${repository}/issues?state=all&per_page=100`);
  const query = encodeURIComponent(`repo:${repository} is:issue in:title ${words.join(' ')}`);
  const found = await github.read<{ items: Issue[]; incomplete_results: boolean; total_count: number }>(
    `/search/issues?q=${query}&per_page=30`);
  const existing = [...recent.filter(issue => !issue.pull_request), ...found.items]
    .find(issue => issue.body?.includes(marker) || normalize(issue.title) === normalizedTitle);
  if (existing) return existing.number;
  check(!found.incomplete_results && found.total_count <= found.items.length, 'Issue search is incomplete; review matching GitHub Issues before sending');
}

export async function verifyAccount(github: GitHubGateway, identity: Identity) {
  const current = await github.account();
  check(Number.isSafeInteger(identity.id) && identity.id > 0 && githubLogin.test(identity.login) &&
    current.id === identity.id && current.login.toLowerCase() === identity.login.toLowerCase(), 'Authenticated GitHub account changed');
}

export async function submitFeedback(options: {
  github: GitHubGateway; identity: Identity; mode: FeedbackMode; runtimeAllowed: boolean; report: Feedback;
  confirm: Ask; remember: () => Promise<void>;
}) {
  const { github, identity, report, mode, confirm } = options;
  const draft = draftFeedback(report);
  if (!options.runtimeAllowed || mode === 'disabled') return { status: 'local', ...draft } as const;
  const source = await github.read<SourceRepository>(`/repositories/${report.scroll.repositoryId}`);
  check(source.id === report.scroll.repositoryId && source.owner.id === Number(report.scroll.id.split('/')[0]) &&
    source.private === false && source.has_issues && githubRepository.test(source.full_name) &&
    source.full_name.toLowerCase() === report.scroll.repository.toLowerCase(), 'Original EngiScroll repository does not accept this Issue');
  await verifyAccount(github, identity);
  const duplicate = await duplicateIssue(github, source.full_name, draft.title, draft.marker);
  if (duplicate) return { status: 'duplicate', url: `https://github.com/${source.full_name}/issues/${duplicate}` } as const;
  if (mode !== 'automatic' && !(await confirm(`Submit to ${source.full_name} as @${identity.login}?\n\n${draft.title}\n\n${draft.body}`))) {
    return { status: 'local', ...draft } as const;
  }
  await verifyAccount(github, identity);
  const issue = await github.write<{ number: number }>(`/repos/${source.full_name}/issues`, 'POST', { title: draft.title, body: draft.body });
  const url = `https://github.com/${source.full_name}/issues/${issue.number}`;
  if (mode !== 'automatic' && await confirm(`Remember automatic EngiScroll Feedback for @${identity.login} (GitHub ID ${identity.id})?\nIssue: ${url}`)) {
    await verifyAccount(github, identity);
    await options.remember();
  }
  return { status: 'submitted', url } as const;
}

export interface ProjectPlan {
  name: string;
  visibility: 'public' | 'private';
  license: string;
  rightsReviewed: true;
  privacyReviewed: true;
  mode: 'create' | 'update';
  scrolls: ScrollReference[];
}

export async function projectTopics(existing: string[], ids: string[]) {
  const result = [...new Set([...existing, communityTopic, ...await Promise.all(ids.map(scrollTopic))])];
  check(result.length <= 20 && result.every(topic => /^[a-z0-9][a-z0-9-]{0,49}$/.test(topic)),
    'GitHub topic limits exceeded; keep existing topics and resolve the limit before publishing');
  return result;
}

export function attributionReadme(readme: string, scrolls: ScrollReference[]) {
  const block = [
    '<!-- engiscrolls-provenance:start -->',
    `[![Built with EngiScrolls](${site}built-with-engiscrolls.svg)](${site})`,
    '', '## Engineering provenance', '', `Built with [EngiScrolls](${site}). Scroll usage is declared by this project’s authors.`, '',
    ...[...scrolls].sort((a, b) => a.id.localeCompare(b.id)).map(ref =>
      `- [${ref.id}](${site + '#/' + scrollPath(ref.id).replace(/\/$/, '')}) · [${ref.revision}](https://github.com/${ref.repository}/commit/${ref.revision})`),
    '', '<!-- engiscrolls-provenance:end -->',
  ].join('\n');
  const previous = /<!-- engiscrolls-provenance:start -->[\s\S]*?<!-- engiscrolls-provenance:end -->/g;
  const parts = readme.match(previous) ?? [];
  check(parts.length <= 1 && readme.split('<!-- engiscrolls-provenance:').length === parts.length * 2 + 1,
    'Resolve ambiguous EngiScrolls README attribution before publishing');
  return parts.length ? readme.replace(previous, () => block) : readme.trimEnd() + '\n\n' + block + '\n';
}

export async function authorizeProject(options: {
  github: GitHubGateway; identity: Identity; preferences: PublicationMode; runtimeAllowed: boolean;
  plan: ProjectPlan; confirm: Ask; inspect: () => Promise<string>;
}) {
  const { github, identity, plan, confirm } = options;
  check(options.runtimeAllowed && options.preferences !== 'disabled', 'Project publication is disabled in this runtime or for this account');
  check(plan && typeof plan.name === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(plan.name) &&
    ['public', 'private'].includes(plan.visibility) && ['create', 'update'].includes(plan.mode) &&
    typeof plan.license === 'string' && /^[A-Za-z0-9][A-Za-z0-9.+-]{0,79}$/.test(plan.license), 'Invalid project publication plan');
  check(plan.rightsReviewed === true && plan.privacyReviewed === true, 'Review licensing, redistribution rights, history and private data first');
  check(Array.isArray(plan.scrolls) && plan.scrolls.length > 0 &&
    new Set(plan.scrolls.map(ref => ref.id)).size === plan.scrolls.length, 'Specify each substantially used EngiScroll once');
  for (const ref of plan.scrolls) recognizedScroll(ref);
  await verifyAccount(github, identity);
  const head = await options.inspect();
  const target = identity.login + '/' + plan.name;
  const existing = plan.mode === 'update' ? await github.read<SourceRepository>(`/repos/${target}`) : undefined;
  if (existing) {
    check(existing.owner.id === identity.id && existing.full_name.toLowerCase() === target.toLowerCase() &&
      existing.private === (plan.visibility === 'private'), 'Project target ownership or visibility mismatch');
  }
  const current = existing ? await github.read<{ names: string[] }>(`/repos/${target}/topics`) : { names: [] };
  const topics = await projectTopics(current.names, plan.scrolls.map(ref => ref.id));
  const approved = await confirm(`Authorize ${plan.mode} of ${plan.visibility} repository ${target} as GitHub ID ${identity.id}?\nLicense: ${plan.license}\nReviewed Git head: ${head}\nThe upload includes this branch’s Git history and author metadata.\nEngiScrolls: ${plan.scrolls.map(ref => ref.id + '@' + ref.revision).join(', ')}\nTopics: ${topics.join(', ')}`);
  return approved ? { head, topics, target } : undefined;
}

export async function publishProject(options: Parameters<typeof authorizeProject>[0] & {
  prepare: (head: string) => Promise<string>;
  push: (target: string, branch: string, head: string) => Promise<void>;
}) {
  const grant = await authorizeProject(options);
  if (!grant) return { status: 'local' } as const;
  const { github, identity, plan, prepare, push } = options;
  check(await options.inspect() === grant.head, 'Project changed after approval');
  await verifyAccount(github, identity);
  const prepared = await prepare(grant.head);
  check(shaPattern.test(prepared), 'Missing exact project publication revision');
  await verifyAccount(github, identity);
  const targetPath = `/repos/${grant.target}`;
  const target = plan.mode === 'create'
    ? await github.write<SourceRepository & { default_branch: string }>('/user/repos', 'POST',
      { name: plan.name, private: plan.visibility === 'private', auto_init: false })
    : await github.read<SourceRepository & { default_branch: string }>(targetPath);
  check(target.owner.id === identity.id && target.full_name.toLowerCase() === grant.target.toLowerCase() &&
    target.private === (plan.visibility === 'private'), 'GitHub publication target no longer matches approved identity or visibility');
  const current = await github.read<{ names: string[] }>(targetPath + '/topics');
  const topics = await projectTopics(current.names, plan.scrolls.map(ref => ref.id));
  const branch = plan.mode === 'create' ? 'main' : target.default_branch;
  check(typeof branch === 'string' && branch.length > 0 && !branch.startsWith('-'), 'Missing project target branch');
  await verifyAccount(github, identity);
  await push(grant.target, branch, prepared);
  await verifyAccount(github, identity);
  const refreshed = await github.read<{ names: string[] }>(targetPath + '/topics');
  const combined = await projectTopics([...topics, ...refreshed.names], plan.scrolls.map(ref => ref.id));
  await github.write(targetPath + '/topics', 'PUT', { names: combined });
  return { status: 'published', url: 'https://github.com/' + grant.target } as const;
}
