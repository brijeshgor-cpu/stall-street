// Renders the PNG icons from public/icon.svg. Run once when the icon changes: node e2e/icons.mjs
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), svg = readFileSync('public/icon.svg', 'utf8');
for (const n of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`); await p.screenshot({ path: `public/icon-${n}.png` }); }
await b.close();
