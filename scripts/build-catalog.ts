import { createHash } from 'node:crypto';
import type { Catalog, Entry, Scroll } from '../src/model';
import { api, check, readSource, type Repository } from './github';
import { delegations } from './policy';
import { verifyCommit } from './verify-signatures';
import { markdownLimit, metadataLimit, parseScroll, screenScroll } from './validate-scroll';

export async function resolveScroll(entry: Entry, expectedSigner?: number): Promise<Scroll> {
  const repositoryPath = '/repositories/' + entry.source.repositoryId;
  const repository = await api<Repository>(repositoryPath);
  check(!repository.private && repository.id === entry.source.repositoryId &&
    repository.owner.id === entry.owner.githubId, 'Source repository identity or ownership mismatch');
  check(`https://github.com/${repository.full_name}`.toLowerCase() === entry.source.repository.toLowerCase(), 'Repository name changed; review a canonical source update');
  check(repository.owner.login.toLowerCase() === entry.owner.login.toLowerCase(), 'Owner login differs from GitHub');
  const delegated = delegations.filter(grant => grant.ownerId === repository.owner.id &&
    grant.repositoryId === repository.id).map(grant => grant.contributorId);
  const signers = repository.owner.type === 'User' ? [repository.owner.id, ...delegated] : delegated;
  if (expectedSigner !== undefined) check(signers.includes(expectedSigner), 'PR author is not authorized by the source repository');
  let verified: Awaited<ReturnType<typeof verifyCommit>> | undefined;
  for (const signer of signers) {
    try {
      verified = await verifyCommit(repositoryPath, entry.source.revision, signer);
      break;
    } catch (error) {
      if (signer === signers.at(-1)) throw error;
    }
  }
  check(verified, 'Organization sources require a maintainer-reviewed signing delegation');
  const [raw, markdown] = await Promise.all([
    readSource(repositoryPath, verified.commit.tree.sha, entry.source.metadataPath, metadataLimit),
    readSource(repositoryPath, verified.commit.tree.sha, entry.source.contentPath, markdownLimit),
  ]);
  const metadata = parseScroll(raw, markdown, entry.id.split('/')[1]);
  const signals = screenScroll(raw + '\n' + markdown);
  console.log(`Screening ${entry.id}: ${signals.length ? signals.join(', ') : 'no configured signals matched'}`);
  return { entry, metadata, markdown, signer: verified.signer, sha256: createHash('sha256').update(markdown).digest('hex') };
}

export async function makeCatalog(entries: Entry[], load = resolveScroll): Promise<Catalog> {
  const seen = new Set<string>();
  for (const entry of entries) {
    check(!seen.has(entry.id), 'Duplicate registry identifier');
    seen.add(entry.id);
  }
  const scrolls: Scroll[] = [];
  for (const entry of [...entries].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    scrolls.push(await load(entry));
  }
  return { schemaVersion: 1, scrolls };
}
