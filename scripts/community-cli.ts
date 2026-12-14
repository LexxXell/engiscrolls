import { readFile, writeFile } from 'node:fs/promises';
import { buildCommunity } from './community';
import type { Catalog } from '../src/model';
import type { CommunitySnapshot } from '../src/community-model';

const catalog: Catalog = JSON.parse(await readFile('public/catalog.json', 'utf8'));
const fallback: CommunitySnapshot = { version: 1, generatedAt: new Date().toISOString(),
  projects: { status: 'unavailable', projects: [] }, repos: {}, authors: {}, byScroll: {} };
const snapshot = await buildCommunity(catalog).catch(() => fallback);
await writeFile('public/community.json', JSON.stringify(snapshot) + '\n');
console.log(`Community projects: ${snapshot.projects.status} (${snapshot.projects.projects.length}); source repositories: ${Object.keys(snapshot.repos).length}`);
