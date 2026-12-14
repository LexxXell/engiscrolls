import Ajv from 'ajv';
import schema from '../schemas/registry-entry.schema.json';
import type { Entry } from './model';

const validate = new Ajv().compile<Entry>(schema);
export interface SourceInput { repository: string; revision: string; metadataPath: string; contentPath: string; slug: string }
interface GitHubRepo { id: number; full_name: string; private: boolean; owner: { id: number; login: string } }

export async function makeEntry(input: SourceInput): Promise<Entry> {
  const repository = /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39}\/[A-Za-z0-9_.-]{1,100})\/?$/.exec(input.repository.trim());
  if (!repository || /\/\.{1,2}$/.test(repository[1])) throw new Error('Enter a public GitHub repository URL.');
  if (!/^[a-f0-9]{40}$/.test(input.revision.trim())) throw new Error('Enter a full lowercase commit SHA.');
  if (!input.metadataPath.trim().endsWith('.json') || !input.contentPath.trim().endsWith('.md')) {
    throw new Error('Use a JSON metadata path and a Markdown content path.');
  }
  const response = await fetch('https://api.github.com/repos/' + repository[1], { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`GitHub repository lookup failed (HTTP ${response.status}).`);
  const result: GitHubRepo = await response.json();
  if (result.private) throw new Error('The author repository must be public.');
  const entry: Entry = {
    schemaVersion: 1,
    id: `${result.owner.id}/${input.slug.trim()}`,
    owner: { githubId: result.owner.id, login: result.owner.login },
    source: {
      repository: 'https://github.com/' + result.full_name,
      repositoryId: result.id, revision: input.revision.trim(),
      metadataPath: input.metadataPath.trim(), contentPath: input.contentPath.trim(),
    },
  };
  if (!validate(entry)) throw new Error('Check the slug, paths and source revision. Use lowercase hyphenated words for the slug.');
  return entry;
}
