import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes sw.js with the exact list of built files, so the whole game is stored for offline play. */
function offline(): Plugin {
  return { name: 'offline', apply: 'build', generateBundle(_, bundle) {
    const files = ['./', ...Object.keys(bundle).filter(f => !f.endsWith('.map')).map(f => './' + f), './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png', './manifest.webmanifest'];
    const id = createHash('sha256').update(readFileSync('public/icon.svg', 'utf8') + JSON.stringify(Object.values(bundle).map(b => (b.type === 'chunk' ? b.code : String(b.source))))).digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('src/sw.template.js', 'utf8').replace('__ID__', id).replace('__FILES__', JSON.stringify([...new Set(files)])) });
  } };
}
export default defineConfig({ root: 'src', publicDir: '../public', base: './', plugins: [offline()], build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 900 }, test: { root: '.', include: ['tests/**/*.test.ts'] } });
