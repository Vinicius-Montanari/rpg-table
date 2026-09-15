import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findViolations } from './design-rules.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = join(root, 'src');

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])));
  return files.flat().filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith('.test.ts'));
}

const problems = [];
for (const file of await walk(src)) {
  const rel = relative(root, file).replace(/\\/g, '/');
  for (const v of findViolations(rel, await readFile(file, 'utf8'))) problems.push(`${rel}:${v.line}  [${v.rule}]  ${v.text}`);
}

const css = await readFile(join(src, 'index.css'), 'utf8');
if (!/\.font-num\s*\{[^}]*tabular-nums/.test(css)) problems.push('src/index.css  [font-num]  .font-num com tabular-nums não está definido');

if (problems.length) {
  console.error(`Design system: ${problems.length} violação(ões)\n\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('Design system: nenhuma violação.');
