import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

export const repo = '/repos/Patternity/engiscrolls';
export const shaPattern = /^[a-f0-9]{40}$/;
export function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

export async function bounded(url: URL, max: number, headers: HeadersInit = {}): Promise<string> {
  let response: Response | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (![429, 502, 503, 504].includes(response.status) || attempt === 2) break;
      await response.body?.cancel();
    } catch (error) {
      if (attempt === 2) throw new Error(`Network request failed for ${url.hostname}${url.pathname}`, { cause: error });
    }
    await delay(250 * 2 ** attempt);
  }
  check(response, `No response from ${url.hostname}${url.pathname}`);
  check(response.ok && response.body, `GitHub returned HTTP ${response.status} for ${url.pathname}`);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      check(size <= max, 'GitHub response exceeds the byte limit');
      chunks.push(value);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  } finally {
    await reader.cancel();
  }
}

export async function api<T>(path: string, max = 2_500_000): Promise<T> {
  check(path.startsWith('/') && !path.startsWith('//'), 'Invalid GitHub API path');
  const headers: Record<string, string> = { accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return JSON.parse(await bounded(new URL('https://api.github.com' + path), max, headers)) as T;
}

export function blobId(bytes: Buffer) {
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

export interface Account { id: number; login: string; type: string }
export interface Repository { id: number; full_name: string; private: boolean; owner: Account }
export interface Verification { verified: boolean; reason: string; signature: string | null; payload: string | null }
export interface Commit { sha: string; tree: { sha: string }; verification: Verification }
export interface TreeItem { path: string; mode: string; type: string; sha: string; size?: number }

export async function readSource(repository: string, root: string, path: string, limit: number) {
  let tree = root;
  const segments = path.split('/');
  for (const [index, segment] of segments.entries()) {
    check(shaPattern.test(tree), 'Invalid tree identifier');
    const result = await api<{ sha: string; truncated: boolean; tree: TreeItem[] }>(`${repository}/git/trees/${tree}`);
    check(result.sha === tree && !result.truncated, 'Incomplete Git tree');
    const item = result.tree.find(node => node.path === segment);
    check(item && shaPattern.test(item.sha), 'Source path missing from approved revision');
    if (index < segments.length - 1) {
      check(item.type === 'tree' && item.mode === '040000', 'Source path is not a directory');
      tree = item.sha;
      continue;
    }
    check(item.type === 'blob' && item.mode === '100644' && item.size !== undefined && item.size <= limit,
      'Source file must be regular, non-executable and within the byte limit');
    const blob = await api<{ sha: string; encoding: string; content: string; size: number }>(
      `${repository}/git/blobs/${item.sha}`, limit * 2 + 4096);
    check(blob.encoding === 'base64' && blob.sha === item.sha, 'Invalid source blob response');
    const bytes = Buffer.from(blob.content, 'base64');
    check(bytes.length === blob.size && bytes.length === item.size && blobId(bytes) === item.sha, 'Source blob integrity mismatch');
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  }
  throw new Error('Empty source path');
}
