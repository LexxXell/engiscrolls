import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { readFile } from 'node:fs/promises';
import { schemaBase, type PackageManifest } from '../src/package-model';
import { markdown, revision, scroll } from './fixtures';

const realPublished = Boolean(process.env.ENGISCROLLS_EXPECT_AUTHORING);

test('public navigation, catalog controls, empty detail refresh and templates', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(new URL(page.url()).origin)) errors.push(response.url());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /Engineering knowledge/ })).toBeVisible();
  await page.getByRole('link', { name: 'Explore Scrolls' }).click();
  if (realPublished) await expect(page.getByRole('link', { name: 'Engineering Scroll Authoring', exact: true })).toBeVisible();
  else await expect(page.getByRole('heading', { name: 'The registry is open' })).toBeVisible();
  await page.getByRole('searchbox').fill('network');
  await page.getByLabel('Scroll type').selectOption('Research');
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await page.goto('./#/scroll/123/unpublished');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Scroll not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Specification', exact: true }).click();
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Markdown template' }).click();
  expect((await file).suggestedFilename()).toBe('SCROLL.md');
  await page.getByRole('link', { name: 'About', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Patternity meta repository' })).toHaveAttribute('href', 'https://github.com/Patternity/meta');
  expect(errors).toEqual([]);
});

test('approved detail via isolated fixture, search, filters, sorting, exact copy/download and safe Markdown', async ({ page, context }) => {
  const content = markdown + '\n<script>alert(1)</script>\n\n[Unsafe](javascript:alert%281%29)\n\n![tracking](https://example.invalid/x.png)\n';
  const another = { ...scroll, entry: { ...scroll.entry, id: '123/other' }, metadata: { ...scroll.metadata, title: 'Another fixture', platforms: ['Windows'] } };
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('**/catalog.json', route => route.fulfill({ json: { schemaVersion: 1, scrolls: [{ ...scroll, markdown: content }, another] } }));
  await page.goto('./#/catalog');
  await expect(page.getByRole('link', { name: 'Another fixture' })).toBeVisible();
  await page.getByLabel('Sort').selectOption('title-desc');
  await expect(page.locator('.result h2').first()).toHaveText('Demo Fixture');
  await page.getByRole('combobox', { name: /^Platform/ }).selectOption('Linux');
  await expect(page.getByRole('link', { name: 'Another fixture' })).toHaveCount(0);
  await page.getByRole('searchbox').fill('xyz');
  await expect(page.getByRole('heading', { name: 'No matching scrolls' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await page.getByRole('link', { name: 'Demo Fixture' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Demo Fixture' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View Approved Revision' })).toHaveAttribute('href', 'https://github.com/example/demo/commit/' + revision);
  await expect(page.getByRole('link', { name: 'Unsafe' })).toHaveCount(0);
  await expect(page.locator('.document script, .document img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Copy Scroll' }).click();
  await expect(page.getByRole('status')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(content);
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Scroll' }).click();
  const artifact = await file;
  expect(await readFile((await artifact.path())!, 'utf8')).toBe(content);
});

test('mobile layout, manifest generation and catalog retry', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('https://api.github.com/repos/example/demo', route => route.fulfill({
    json: { id: 456, full_name: 'example/demo', private: false, owner: { id: 123, login: 'example' } },
  }));
  await page.goto('./#/submit');
  await page.getByLabel('GitHub repository').fill('https://github.com/example/demo');
  await page.getByLabel('Source commit SHA').fill(revision);
  await page.getByLabel('Proposed identifier slug').fill('demo');
  await page.getByRole('button', { name: 'Generate manifest' }).click();
  await expect(page.getByRole('heading', { name: 'Generated manifest' })).toBeVisible();
  await expect(page.locator('pre')).toContainText('"id": "123/demo"');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.route('**/catalog.json', route => route.fulfill({ status: 503 }));
  await page.goto('./#/catalog');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
  await page.unroute('**/catalog.json');
  await page.getByRole('button', { name: 'Try again' }).click();
  if (realPublished) await expect(page.getByRole('link', { name: 'Engineering Scroll Authoring', exact: true })).toBeVisible();
  else await expect(page.getByRole('heading', { name: 'The registry is open' })).toBeVisible();
});

test('real package distribution, versioned schemas, human documentation and approved skill', async ({ page, context, request }) => {
  test.skip(!realPublished, 'Requires the approved first-party package on the target deployment');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  for (const [family, version] of [['manifest', '1.0.0'], ['manifest', '2.0.0'], ['registry', '2'], ['execution', '1.0.0'], ['requirements', '1.0.0']]) {
    const response = await request.get(`./schemas/${family}/${version}/schema.json`);
    expect(response.ok()).toBeTruthy();
    expect((await response.json()).$id).toBe(`${schemaBase}${family}/${version}/schema.json`);
  }
  await page.goto('./scroll/249921293/engineering-scroll-authoring/');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Engineering Scroll Authoring' }).first()).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('img', { name: 'From engineering evidence to a validated package' })).toBeVisible();
  const picture = page.getByRole('img', { name: 'From engineering evidence to a validated package' });
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.getByRole('link', { name: 'Maintainer self-approval' })).toBeVisible();
  const actions = page.getByRole('group', { name: 'Scroll actions' });
  await expect(actions.locator('button, a')).toHaveText(['Copy for Agent', 'Copy Link', 'Download Package', 'View Source']);
  await expect(actions.locator('.primary')).toHaveText('Copy for Agent');
  await expect(actions.getByRole('button', { name: 'Copy for Agent' }))
    .toHaveAccessibleDescription('Paste into your AI agent and describe your task.');
  await expect(page.getByRole('link', { name: 'View Source', exact: true })).toHaveAttribute('href', /github\.com\/Patternity\/engineering-scroll-authoring\/commit\/[a-f0-9]{40}$/i);
  await page.getByRole('button', { name: 'Agent Skill', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Download SKILL.md' })).toBeVisible();
  await page.getByRole('button', { name: 'Methodology', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Acceptance criteria' })).toBeVisible();
  await page.getByRole('button', { name: 'Files and checksums' }).click();
  const inventory = await request.get((await page.getByRole('link', { name: 'Inventory JSON' }).getAttribute('href'))!);
  expect(inventory.ok()).toBeTruthy();
  const approved: { path: string; size: number; sha256: string }[] = await inventory.json();
  const sum = await request.get((await page.getByRole('link', { name: 'Archive checksum' }).getAttribute('href'))!);
  const event = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download Package', exact: true }).click();
  const zip = await readFile((await (await event).path())!);
  const hash = createHash('sha256').update(zip).digest('hex');
  expect(await sum.text()).toBe(hash + '  package.zip\n');
  const contents = unzipSync(zip);
  expect(Object.keys(contents).sort()).toEqual(approved.map(file => file.path).sort());
  expect(contents['SKILL.md']).toBeDefined();
  for (const file of approved) {
    expect(contents[file.path].length).toBe(file.size);
    expect(createHash('sha256').update(contents[file.path]).digest('hex')).toBe(file.sha256);
  }
  await page.getByRole('button', { name: 'Copy Link' }).click();
  await expect(page.getByRole('status')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  const archive = await page.getByRole('link', { name: 'Download Package', exact: true })
    .evaluate((link: HTMLAnchorElement) => link.href);
  const approvedRevision = new URL(await page.getByRole('link', { name: 'View Source', exact: true }).getAttribute('href') ?? '')
    .pathname.split('/').at(-1);
  const inventoryUrl = new URL('inventory.json', archive).href;
  await page.getByRole('button', { name: 'Copy for Agent' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(
    `Use Engineering Scroll Authoring for my task. Retrieve or inspect the approved package at ${archive} (Git revision ${approvedRevision}). Verify its ZIP SHA-256 ${hash} and the extracted files against ${inventoryUrl}. Inspect requirements.json, establish the scope I authorize, and follow SKILL.md. Ask for my task or missing authorization before proceeding.`,
  );
  expect(errors).toEqual([]);
});

test('version 2 Markdown highlights code and suppresses active or remote media', async ({ page }) => {
  const manifest: PackageManifest = {
    $schema: schemaBase + 'manifest/2.0.0/schema.json', schemaVersion: '2.0.0', id: 'demo',
    version: '1.0.0', title: 'Versioned Markdown Fixture', description: 'Check the Markdown renderer.',
    authors: ['Fixture Author'], license: 'MIT', type: 'Investigation', categories: ['Developer Tools'],
    entrypoints: { readme: 'README.md', agents: 'AGENTS.md', skill: 'SKILL.md', scroll: 'SCROLL.md' },
    requirements: 'requirements.json',
  };
  const entry = { ...scroll.entry, schemaVersion: 2,
    source: { repository: scroll.entry.source.repository, repositoryId: scroll.entry.source.repositoryId, revision, packageRoot: '.' } };
  const readme = [
    '# Versioned document', '', '| Column |', '| --- |', '| Value |', '',
    '```javascript', 'const value = 2;', '```', '',
    '<script>alert(1)</script>', '', '<video src="https://example.invalid/video.mp4"></video>', '',
    '<iframe src="https://example.invalid/unsafe"></iframe>', '', '![Tracking](https://example.invalid/tracking.svg)', '',
    '[Unsafe](javascript:alert%281%29)',
  ].join('\n');
  await page.route('**/catalog.json', route => route.fulfill({ json: { schemaVersion: 1, scrolls: [{
    ...scroll, entry, package: { manifest, readme, requirements: { operatingSystems: ['any'], architectures: ['any'],
      agentCapabilities: [], tools: [], network: 'none' }, skill: '# Skill', inventory: [], archive: 'packages/demo.zip',
      sha256: 'a'.repeat(64), images: {} },
  }] } }));
  const external: string[] = [];
  page.on('request', request => { if (request.url().includes('example.invalid')) external.push(request.url()); });
  await page.goto('./#/scroll/123/demo');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('.package-document .hljs-keyword')).toHaveText('const');
  await expect(page.locator('.package-document script, .package-document iframe, .package-document img, .package-document video')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Unsafe', exact: true })).toHaveCount(0);
  expect(external).toEqual([]);
});

test('shareable Scroll reveals approved assets with JavaScript disabled', async ({ browser, baseURL }) => {
  test.skip(!realPublished, 'Requires the approved first-party package on the target deployment');
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto('./scroll/249921293/engineering-scroll-authoring/');
    await expect(page.getByRole('heading', { name: 'Engineering Scroll Authoring' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Approved package ZIP' })).toHaveAttribute('href', /^packages\/.+\/package\.zip$/);
    const revision = page.getByRole('link', { name: /^[0-9a-f]{40}$/ });
    const sha = await revision.textContent();
    await expect(revision).toHaveAttribute('href', new RegExp('/commit/' + sha + '$'));
    await expect(page.getByText('SKILL.md', { exact: true })).toBeVisible();
    const checksum = await context.request.get(new URL((await page.getByRole('link', { name: 'Archive checksum' }).getAttribute('href'))!, baseURL).href);
    expect(checksum.ok()).toBeTruthy();
    await expect(page.getByText((await checksum.text()).split(' ')[0], { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
