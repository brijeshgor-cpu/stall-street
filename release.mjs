// Copies the built game to the repo root, which is what GitHub Pages serves (Settings > Pages: main, root).
// Never edit the copied files: change src/ and run `npm run release`.
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
rmSync('assets', { recursive: true, force: true });
for (const f of readdirSync('dist')) cpSync(`dist/${f}`, f, { recursive: true });
writeFileSync('.nojekyll', '');
// One list feeds the in-game page and this file.
const list = JSON.parse(readFileSync('src/versions.json', 'utf8'));
writeFileSync('CHANGELOG.md', '# Version history\n\nWritten by `npm run release` from `src/versions.json`.\n' + list.map(v => `\n## ${v.version}: ${v.title} (${v.date})\n\n${v.changes.map(c => `- ${c}`).join('\n')}\n`).join(''));
console.log('Site files updated:', readdirSync('dist').join(', '));
