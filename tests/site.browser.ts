import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { markdown, revision, scroll } from './fixtures';

test('public navigation, catalog controls, empty detail refresh and templates', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(new URL(page.url()).origin)) errors.push(response.url());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /Engineering knowledge/ })).toBeVisible();
  await page.getByRole('link', { name: 'Explore Scrolls' }).click();
  await expect(page.getByRole('heading', { name: 'The registry is open' })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'The registry is open' })).toBeVisible();
});
