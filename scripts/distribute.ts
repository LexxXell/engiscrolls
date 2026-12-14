import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { zipSync, type Zippable } from 'fflate';
import type { Distribution } from '../src/package-model';
import { site } from '../src/community-model';
import { resolutionDirectory, type Resolution } from '../src/resolution';
import { sha256, type validatePackage } from './validate-package';

export function archivePackage(pkg: ReturnType<typeof validatePackage>) {
  const files: Zippable = Object.fromEntries(pkg.ordered.map(([path, bytes]) => [path,
    [bytes, { mtime: new Date(2000, 0, 1, 0, 0, 0), attrs: 0 }]]));
  return zipSync(files, { level: 0 });
}

export async function publishPackage(pkg: ReturnType<typeof validatePackage>, key: string, revision: string): Promise<Distribution> {
  const archive = archivePackage(pkg);
  const digest = sha256(archive);
  const relative = resolutionDirectory(key, revision, digest);
  const dir = join('public', relative);
  await mkdir(dir, { recursive: true });
  const imagePaths = pkg.inventory.filter(file => /\.svg$/i.test(file.path)).map(file => file.path);
  const images: Record<string, string> = Object.create(null);
  for (const [index, path] of imagePaths.entries()) {
    const name = `image-${index}.svg`;
    await writeFile(join(dir, name), pkg.files.get(path)!);
    images[path] = relative + name;
  }
  await writeFile(join(dir, 'package.zip'), archive);
  await writeFile(join(dir, 'SHA256SUMS'), `${digest}  package.zip\n`);
  const inventory = JSON.stringify(pkg.inventory) + '\n';
  await writeFile(join(dir, 'inventory.json'), inventory);
  const resolution: Resolution = { version: 1, id: key, release: pkg.manifest.version, revision,
    archive: site + relative + 'package.zip', sha256: digest, inventory: site + relative + 'inventory.json',
    inventorySha256: sha256(inventory), skill: pkg.manifest.entrypoints.skill };
  await writeFile(join(dir, 'resolution.json'), JSON.stringify(resolution) + '\n');
  return { manifest: pkg.manifest, requirements: pkg.requirements,
    readme: pkg.files.get('README.md')!, skill: pkg.files.get('SKILL.md')!, inventory: pkg.inventory,
    archive: relative + 'package.zip', sha256: digest, images };
}
