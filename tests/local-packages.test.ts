import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { PackageStore } from '../scripts/local-packages';
import { preferencesHome, setPreference } from '../scripts/preferences';
import { sha256 } from '../scripts/validate-package';
import { onboardingDiscovery, onboardingId, promptBootstrap, resolutionDirectory, type Resolution } from '../src/resolution';
import { site } from '../src/community-model';

const targetId = '49353940/linecore-led-games-scroll';
function distribution(id: string, revision: string, release: string) {
  const skill = Buffer.from('# Fixture skill ' + release);
  const bytes = Buffer.from(zipSync({ 'SKILL.md': skill }));
  const digest = sha256(bytes);
  const directory = site + resolutionDirectory(id, revision, digest);
  const inventory = Buffer.from(JSON.stringify([{ path: 'SKILL.md', size: skill.length, sha256: sha256(skill) }]) + '\n');
  const metadata: Resolution = { version: 1, id, revision, release, sha256: digest, archive: directory + 'package.zip',
    inventory: directory + 'inventory.json', inventorySha256: sha256(inventory), skill: 'SKILL.md' };
  return { metadata, inventory, bytes, resolution: directory + 'resolution.json' };
}

test('storage convention is cross-platform and onboarding prompt never resolves itself recursively', () => {
  assert.equal(preferencesHome({}, 'linux', '/home/test'), '/home/test/.engiscrolls');
  assert.equal(preferencesHome({}, 'darwin', '/Users/test'), '/Users/test/.engiscrolls');
  assert.equal(preferencesHome({ LOCALAPPDATA: 'C:\\Users\\test\\AppData\\Local' }, 'win32', 'C:\\Users\\test'),
    'C:\\Users\\test\\AppData\\Local\\EngiScrolls');
  assert.equal(preferencesHome({ ENGISCROLLS_HOME: '/opt/operator-cache' }, 'linux', '/home/test'), '/opt/operator-cache');
  assert(promptBootstrap(onboardingId).includes('without resolving Onboarding again'));
  assert(!promptBootstrap(onboardingId).includes(onboardingDiscovery));
  assert(promptBootstrap(targetId).includes(onboardingDiscovery));
});

test('first bootstrap, cache reuse, approved update, offline reuse and revision isolation preserve preferences', async () => {
  const home = await mkdtemp(join(tmpdir(), 'engiscrolls-local-'));
  const first = distribution(onboardingId, 'a'.repeat(40), '1.0.0');
  const newer = distribution(onboardingId, 'b'.repeat(40), '2.0.0');
  const target = distribution(targetId, 'c'.repeat(40), '1.0.0');
  let approved = first;
  let offline = false;
  const calls: string[] = [];
  const content = new Map<string, Buffer>();
  for (const packageFiles of [first, newer, target]) {
    content.set(packageFiles.metadata.archive, packageFiles.bytes);
    content.set(packageFiles.metadata.inventory, packageFiles.inventory);
    content.set(packageFiles.resolution, Buffer.from(JSON.stringify(packageFiles.metadata)));
  }
  const store = new PackageStore(home, async url => {
    calls.push(url);
    if (offline) throw new Error('offline');
    if (url === onboardingDiscovery) return Buffer.from(JSON.stringify(approved.metadata));
    const found = content.get(url);
    assert(found, url);
    return found;
  });
  const archiveCount = () => calls.filter(url => url.endsWith('/package.zip')).length;
  try {
    await setPreference(home, 123, 'feedback', 'automatic');
    const preferences = await readFile(join(home, 'preferences.json'), 'utf8');
    assert(!(await store.onboarding()).reused);
    assert(!(await store.target(target.resolution, targetId, target.metadata.revision)).reused);
    assert.equal(archiveCount(), 2);

    assert((await store.onboarding()).reused);
    assert((await store.target(target.resolution, targetId, target.metadata.revision)).reused);
    assert.equal(calls.filter(url => url === onboardingDiscovery).length, 2);
    assert.equal(archiveCount(), 2);

    approved = newer;
    content.set(newer.metadata.archive, Buffer.from('tampered'));
    await assert.rejects(store.onboarding(), /Archive SHA-256 mismatch/);
    const previous = JSON.parse(await readFile(join(home, 'state', 'onboarding.json'), 'utf8'));
    assert.equal(previous.revision, first.metadata.revision);
    offline = true;
    const fallback = await store.onboarding();
    assert.equal(fallback.revision, first.metadata.revision);
    assert.equal(fallback.freshness, 'unknown');
    offline = false;

    content.set(newer.metadata.archive, newer.bytes);
    const updated = await store.onboarding();
    assert.equal(updated.revision, newer.metadata.revision);
    assert(!updated.reused);
    assert((await store.target(target.resolution, targetId, target.metadata.revision)).reused);
    assert((await store.onboarding({ offline: true, revision: first.metadata.revision })).reused);
    assert.equal(await readFile(join(home, 'preferences.json'), 'utf8'), preferences);

    await writeFile(updated.skill, 'tampered local skill');
    const before = archiveCount();
    await assert.rejects(store.onboarding({ offline: true }), /Invalid local file|integrity mismatch/);
    assert.equal(archiveCount(), before);
    assert((await store.cached(onboardingId, first.metadata.revision)).reused);
    await assert.rejects(store.target(target.resolution, targetId, 'f'.repeat(40)), /not pinned/);
    await assert.rejects(store.target('', targetId, 'f'.repeat(40), true), /approved local metadata/);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('invalid inventory and archive entries leave no accepted cache or onboarding state', async () => {
  const home = await mkdtemp(join(tmpdir(), 'engiscrolls-local-rejected-'));
  const fixture = distribution(onboardingId, 'd'.repeat(40), '1.0.0');
  try {
    const changed = Buffer.from('[]');
    const store = new PackageStore(home, async url => url === onboardingDiscovery
      ? Buffer.from(JSON.stringify(fixture.metadata)) : changed);
    await assert.rejects(store.onboarding(), /Inventory SHA-256 mismatch/);
    await assert.rejects(readFile(join(home, 'state', 'onboarding.json')), /ENOENT/);
    await assert.rejects(store.cached(onboardingId, fixture.metadata.revision), /approved local metadata/);
  } finally { await rm(home, { recursive: true, force: true }); }
});
