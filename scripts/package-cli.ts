import { check } from './github';
import { readLocalPackage, validatePackage } from './validate-package';

async function main() {
  check(process.argv.length === 3, 'Usage: npm run package:validate -- DIRECTORY');
  const result = validatePackage(await readLocalPackage(process.argv[2]));
  console.log(JSON.stringify({ id: result.manifest.id, version: result.manifest.version, files: result.inventory }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
