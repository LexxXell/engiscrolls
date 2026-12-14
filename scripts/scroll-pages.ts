import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Catalog, Scroll } from '../src/model';
import { scrollPath } from '../src/catalog';

function escape(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!);
}

export function scrollPage(template: string, scroll: Scroll) {
  if (scroll.entry.schemaVersion !== 2 || !scroll.package) return;
  const { entry, metadata, package: pkg } = scroll;
  const parent = pkg.archive.slice(0, -'package.zip'.length);
  const title = escape(metadata.title);
  const href = (path: string) => escape(path);
  const content = `<main><h1>${title}</h1>
<p>Share this Scroll link with your agent and describe your task. The agent can check and open the approved package within the scope you authorize.</p>
<p>${escape(metadata.summary)}</p>
<dl><dt>Scroll version</dt><dd>${escape(metadata.version)}</dd>
<dt>Approved Git revision</dt><dd><a href="${href(entry.source.repository + '/commit/' + entry.source.revision)}">${entry.source.revision}</a></dd>
<dt>Archive SHA-256</dt><dd><code>${pkg.sha256}</code></dd>
<dt>Skill entrypoint inside the archive</dt><dd><code>${pkg.manifest.entrypoints.skill}</code></dd></dl>
<ul><li><a href="${href(pkg.archive)}">Approved package ZIP</a></li>
<li><a href="${href(parent + 'SHA256SUMS')}">Archive checksum</a></li>
<li><a href="${href(parent + 'inventory.json')}">Inventory JSON</a></li>
<li><a href="catalog.json">Catalog JSON</a></li></ul></main>`;
  return template.replace('<head>', '<head><base href="../../../">')
    .replace('<title>EngiScrolls</title>', () => `<title>${title} · EngiScrolls</title>`)
    .replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
}

export function writeScrollPages(directory: string) {
  const template = readFileSync(join(directory, 'index.html'), 'utf8');
  const catalog: Catalog = JSON.parse(readFileSync(join(directory, 'catalog.json'), 'utf8'));
  for (const scroll of catalog.scrolls) {
    const page = scrollPage(template, scroll);
    if (!page) continue;
    const target = join(directory, scrollPath(scroll.entry.id));
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'index.html'), page);
  }
}
