import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { api, check, repo, shaPattern, type Account } from './github';
import { contribution, git, maintainers, manifestPath, readEntry } from './policy';
import { makeCatalog, resolveScroll } from './build-catalog';
import { verifyCommit } from './verify-signatures';

const bootstrap = '24ece30a0db05dd4fea28de8c9d44c369924520e';
interface Pull {
  number: number;
  user: Account;
  base: { sha: string; ref: string; repo: { full_name: string } };
  head: { sha: string };
  merge_commit_sha: string | null;
  merged_at: string | null;
}
interface Review { user: Account; state: string; commit_id: string; submitted_at: string }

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
  const reviews = await api<Review[]>(`${repo}/pulls/${pull.number}/reviews?per_page=100`);
  check(reviews.length < 100, 'Review list exceeds supported limit');
  const decisions = new Map<number, Review>();
  for (const review of reviews) {
    if (review.submitted_at <= pull.merged_at! && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) {
      decisions.set(review.user.id, review);
    }
  }
  check([...decisions.values()].some(review => review.state === 'APPROVED' && review.commit_id === head &&
    review.user.id !== pull.user.id && maintainers.has(review.user.id)), 'Missing current maintainer approval for the exact merged head');
  const validated = await validatePull(base, head, pull.user.id, false);
  for (const path of paths) {
    check(validated.paths.includes(path), 'Merge introduced a manifest change outside the reviewed diff');
    check(!git('diff', '--name-only', head, merged, '--', path).trim(), 'Merged manifest differs from reviewed content');
  }
  return `https://github.com/Patternity/engiscrolls/pull/${pull.number}`;
}

async function verifyMain(head: string) {
  check(shaPattern.test(head), 'Invalid publication SHA');
  git('merge-base', '--is-ancestor', bootstrap, head);
  const history = git('rev-list', '--first-parent', '--parents', '--reverse', `${bootstrap}..${head}`).trim();
  const evidence = new Map<string, string>();
  await verifyCommit(repo, bootstrap, 49353940);
  if (!history) return evidence;
  for (const row of history.split('\n')) {
    const [merged, base, second, ...other] = row.split(' ');
    check(!other.length, 'Octopus merges are forbidden');
    const paths = git('diff', '--name-only', '--no-renames', '-z', base, merged, '--', 'manifest/').split('\0').filter(Boolean);
    if (!second) {
      check(paths.length === 0, 'Registry changes require a reviewed merge');
      await verifyCommit(repo, merged, 49353940);
      continue;
    }
    await verifyCommit(repo, merged, 'github-merge');
    const link = await approval(merged, base, second, paths);
    for (const path of paths) evidence.set(path, link);
  }
  return evidence;
}

async function catalog() {
  const head = git('rev-parse', 'HEAD').trim();
  const files = git('ls-tree', '-r', '-z', '--name-only', head, '--', 'manifest/').split('\0')
    .filter(path => path && path !== 'manifest/.gitkeep');
  const entries = files.map(path => {
    check(manifestPath.test(path), 'Unexpected file in manifest tree');
    return readEntry(head, path);
  });
  const evidence = process.env.ENGISCROLLS_PUBLISH === 'true' ? await verifyMain(head) : new Map<string, string>();
  const result = await makeCatalog(entries, async entry => {
    const approvalLink = evidence.get(`manifest/${entry.id}.json`);
    check(process.env.ENGISCROLLS_PUBLISH !== 'true' || approvalLink, 'Missing publication evidence for registry entry');
    return { ...await resolveScroll(entry), approval: approvalLink };
  });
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
