import { readFile, mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { api, check, repo, shaPattern, type Account } from './github';
import { canSelfPublish, contribution, git, manifestPath, readEntry } from './policy';
import type { Entry } from '../src/model';
import { makeCatalog, resolveScroll } from './build-catalog';
import { verifyCommit } from './verify-signatures';

import { classifyApproval, verifyTrustedRun, type Approval, type Comment, type Review } from './approval';

const initialDirectCommits = new Set(['40e3025c68936fcd3387f46c7fa1e441c64cf402', '438aa137ab3ed22ef09d77588202a6bd0177821a']);
const bootstrap = '24ece30a0db05dd4fea28de8c9d44c369924520e';
interface Pull {
  number: number;
  user: Account;
  base: { sha: string; ref: string; repo: { full_name: string } };
  head: { sha: string };
  merge_commit_sha: string | null;
  merged_at: string | null;
  merged_by?: Account;
}

async function validatePull(base: string, head: string, actor: number, sources = true) {
  const result = contribution(base, head, actor);
  for (const commit of result.commits) await verifyCommit(repo, commit, actor);
  if (sources) {
    for (const entry of result.entries) await resolveScroll(entry, actor);
  }
  return result;
}

async function validateEvent() {
  check(process.env.GITHUB_EVENT_PATH && process.env.GITHUB_EVENT_NAME === 'pull_request_target', 'A trusted pull_request_target event is required');
  const event: { pull_request: Pull } = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pull = event.pull_request;
  check(Number.isSafeInteger(pull.number) && pull.number > 0 && shaPattern.test(pull.head.sha) &&
    shaPattern.test(pull.base.sha) && git('rev-parse', 'HEAD').trim() === pull.base.sha, 'Invalid pull request event revisions');
  check(pull.base.ref === 'main' && pull.base.repo.full_name.toLowerCase() === 'patternity/engiscrolls', 'Unexpected target');
  git('fetch', '--no-tags', '--filter=blob:limit=17k', 'origin', `refs/pull/${pull.number}/head`);
  check(git('rev-parse', 'FETCH_HEAD').trim() === pull.head.sha, 'Pull request changed during validation');
  await validatePull(pull.base.sha, pull.head.sha, pull.user.id);
  const fresh = await api<Pull>(`${repo}/pulls/${pull.number}`);
  check(fresh.head.sha === pull.head.sha && fresh.base.sha === pull.base.sha, 'Pull request moved during validation');
}

async function approval(merged: string, base: string, head: string, paths: string[]) {
  const pulls = await api<Pull[]>(`${repo}/commits/${merged}/pulls?per_page=100`);
  const pull = pulls.find(item => item.merge_commit_sha === merged && item.head.sha === head &&
    item.base.ref === 'main' && item.base.repo.full_name.toLowerCase() === 'patternity/engiscrolls' && item.merged_at);
  check(pull, 'Merge must correspond to a reviewed registry pull request');
  const [detail, reviews, comments] = await Promise.all([
    api<Pull>(`${repo}/pulls/${pull.number}`),
    api<Review[]>(`${repo}/pulls/${pull.number}/reviews?per_page=100`),
    api<Comment[]>(`${repo}/issues/${pull.number}/comments?per_page=100`),
  ]);
  check(detail.merged_by && detail.merged_at && reviews.length < 100 && comments.length < 100, 'Incomplete merge evidence');
  await verifyTrustedRun(pull.number, head, detail.merged_at);
  git('merge-base', '--is-ancestor', base, head);
  check(git('rev-parse', `${head}^{tree}`).trim() === git('rev-parse', `${merged}^{tree}`).trim(), 'Merged tree differs from validated head');
  const validated = await validatePull(base, head, pull.user.id, false);
  for (const path of paths) {
    check(validated.paths.includes(path), 'Merge introduced a manifest change outside the reviewed diff');
  }
  const kind = classifyApproval(pull.user.id, detail.merged_by.id, head, detail.merged_at, reviews, comments,
    { number: pull.number, base, merge: merged, paths, entries: validated.entries });
  if (kind === 'maintainer-self') {
    check(canSelfPublish(pull.user.id, paths), 'Self-publication is limited to the maintainer’s personal namespace and first-party registry entries');
  }
  return { kind, link: `https://github.com/Patternity/engiscrolls/pull/${pull.number}` };
}

async function verifyMain(head: string) {
  check(shaPattern.test(head), 'Invalid publication SHA');
  git('merge-base', '--is-ancestor', bootstrap, head);
  const history = git('rev-list', '--first-parent', '--parents', '--reverse', `${bootstrap}..${head}`).trim();
  const evidence = new Map<string, { kind: Approval; link: string }>();
  const revisions = new Map<string, Entry>();
  await verifyCommit(repo, bootstrap, 49353940);
  if (!history) return { evidence, revisions };
  for (const row of history.split('\n')) {
    const [merged, base, second, ...other] = row.split(' ');
    check(!other.length, 'Octopus merges are forbidden');
    const paths = git('diff', '--name-only', '--no-renames', '-z', base, merged, '--', 'manifest/').split('\0').filter(Boolean);
    if (!second) {
      check(paths.length === 0 && initialDirectCommits.has(merged), 'Direct changes after the initial bootstrap are forbidden');
      await verifyCommit(repo, merged, 49353940);
      continue;
    }
    await verifyCommit(repo, merged, 'github-merge');
    const link = await approval(merged, base, second, paths);
    for (const path of paths) {
      evidence.set(path, link);
      if (git('ls-tree', merged, '--', path).trim()) {
        const entry = readEntry(merged, path);
        if (entry.schemaVersion === 2) revisions.set(entry.id + '@' + entry.source.revision, entry);
      }
    }
  }
  return { evidence, revisions };
}

async function catalog() {
  const head = git('rev-parse', 'HEAD').trim();
  const files = git('ls-tree', '-r', '-z', '--name-only', head, '--', 'manifest/').split('\0')
    .filter(path => path && path !== 'manifest/.gitkeep');
  const entries = files.map(path => {
    check(manifestPath.test(path), 'Unexpected file in manifest tree');
    return readEntry(head, path);
  });
  const publishing = process.env.ENGISCROLLS_PUBLISH === 'true';
  const verified = publishing ? await verifyMain(head) : undefined;
  await rm('public/packages', { recursive: true, force: true });
  const result = await makeCatalog(entries, async entry => {
    const approvalLink = verified?.evidence.get(`manifest/${entry.id}.json`);
    check(!publishing || approvalLink, 'Missing publication evidence for registry entry');
    return { ...await resolveScroll(entry, undefined, true), approval: approvalLink?.link, approvalType: approvalLink?.kind };
  });
  const active = new Map(entries.map(entry => [entry.id, entry.source.revision]));
  for (const entry of verified?.revisions.values() ?? []) {
    if (!active.has(entry.id) || active.get(entry.id) === entry.source.revision) continue;
    try {
      await resolveScroll(entry, undefined, true);
    } catch {
      console.warn(`Historical package unavailable: ${entry.id} @ ${entry.source.revision}`);
    }
  }
  await mkdir('public', { recursive: true });
  await writeFile('public/catalog.json.tmp', JSON.stringify(result) + '\n');
  await rename('public/catalog.json.tmp', 'public/catalog.json');
}

const action = process.argv[2];
const run = action === 'validate' ? validateEvent : action === 'catalog' ? catalog : undefined;
check(run, 'Expected validate or catalog');
run().catch((error: unknown) => {
  console.error(JSON.stringify(error instanceof Error ? error.message : 'Validation failed'));
  process.exitCode = 1;
});
