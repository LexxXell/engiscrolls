import { execFileSync } from 'node:child_process';
import { lstat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { check, shaPattern } from './github';
import { attributionReadme, inspectPublicText, type ProjectPlan } from './agent-actions';

const excluded = /(?:^|\/)(?:\.env(?:$|\.(?!example$|sample$|template$))|\.gitmodules$|\.npmrc$|\.netrc$|id_(?:rsa|ed25519)$|[^/]+\.(?:p12|pfx|key)$|preferences\.json$|\.engiscroll(?:s)?(?:\/|$))/i;

export function projectGit(root: string, args: string[], input?: string) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', input, timeout: 45_000, maxBuffer: 8 * 1024 * 1024 });
}

export function inspectProject(root: string) {
  check(!projectGit(root, ['status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none']).trim(),
    'Review and commit project edits before publication');
  const head = projectGit(root, ['rev-parse', 'HEAD']).trim();
  check(shaPattern.test(head), 'Project has no supported Git revision');
  const licenses = projectGit(root, ['ls-tree', '--name-only', 'HEAD']).trim().split('\n');
  check(licenses.some(name => /^(?:LICENSE|LICENCE|COPYING)(?:\.[A-Za-z0-9]+)?$/i.test(name)), 'Include explicit repository license terms');
  check(inspectPublicText(projectGit(root, ['log', '--format=%B', 'HEAD'])), 'Project commit messages need a privacy or secret review');
  const historyPaths = projectGit(root, ['log', '--format=', '--name-only', '-z', 'HEAD']).split('\0');
  check(!historyPaths.some(path => excluded.test(path.trim())), 'Project history contains a sensitive or local-state filename');
  const objects = projectGit(root, ['rev-list', '--objects', '--no-object-names', 'HEAD']).trim().split('\n');
  check(objects.length <= 2000 && objects.every(sha => shaPattern.test(sha)), 'Project history exceeds the local inspection limit');
  const types = projectGit(root, ['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize)'], objects.join('\n') + '\n');
  let total = 0;
  for (const ref of types.trim().split('\n')) {
    const [sha, type, rawSize] = ref.split(' ');
    check(shaPattern.test(sha), 'Unable to inspect Git history');
    if (type !== 'blob') continue;
    const size = Number(rawSize);
    total += size;
    check(size <= 1024 * 1024 && total <= 40 * 1024 * 1024, 'Project blobs exceed the local inspection limit');
    const blob = execFileSync('git', ['cat-file', 'blob', sha], { cwd: root, timeout: 15_000, maxBuffer: 1024 * 1024 + 128 });
    let text: string;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(blob); }
    catch { throw new Error('Review binary project history outside the local publication helper'); }
    check(!text.includes('\0') && inspectPublicText(text), 'Project history needs a privacy, secret or binary-content review');
  }
  return head;
}

export async function prepareProject(root: string, head: string, plan: ProjectPlan) {
  check(inspectProject(root) === head, 'Project changed before README preparation');
  const name = 'README.md';
  const file = join(root, name);
  let text = '';
  try {
    check((await lstat(file)).isFile(), 'README.md must be a regular file');
    text = projectGit(root, ['show', 'HEAD:README.md']);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const updated = attributionReadme(text, plan.scrolls);
  if (updated === text) return head;
  await writeFile(file, updated);
  projectGit(root, ['add', '--', name]);
  projectGit(root, ['-c', 'gpg.format=openpgp', 'commit', '-S', '-m', 'Document EngiScrolls engineering provenance', '--', name]);
  return inspectProject(root);
}

export function pushProject(root: string, target: string, branch: string, revision: string) {
  check(projectGit(root, ['check-ref-format', 'refs/heads/' + branch]).trim() === '', 'Invalid project target branch');
  projectGit(root, ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential',
    '-c', 'push.recurseSubmodules=no', 'push', '--no-follow-tags', 'https://github.com/' + target + '.git', revision + ':refs/heads/' + branch]);
}
