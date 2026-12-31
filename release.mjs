// Copies the built game to the repo root, which is what GitHub Pages serves (Settings > Pages: main, root).
// Never edit the copied files: change src/ and run `npm run release`.
import { cpSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
rmSync('assets', { recursive: true, force: true });
for (const f of readdirSync('dist')) cpSync(`dist/${f}`, f, { recursive: true });
writeFileSync('.nojekyll', '');
console.log('Site files updated:', readdirSync('dist').join(', '));
