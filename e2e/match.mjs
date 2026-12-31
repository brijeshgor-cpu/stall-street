// Plays the built game in a real browser: a full match, a mid-day reload, offline, no-3D, and every size.
// Usage: npm run build && npm run e2e
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync, mkdirSync } from 'node:fs'; import { extname } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.env.DIR ?? 'dist'; // DIR=. checks the files GitHub Pages serves
const OUT = 'e2e/out'; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname; try { const f = DIR + (u === '/' ? '/index.html' : u), b = readFileSync(f); r.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
await new Promise(r => server.listen(0, r)); const URL_ = `http://localhost:${server.address().port}/`;
const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const problems = [], ok = (c, m) => { if (!c) problems.push(m); };
async function page(browser, w, h, opts = {}) { const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: opts.dpr ?? 1 }), p = await c.newPage(); p.on('pageerror', e => problems.push(`${w}x${h} error: ${e.message}`)); p.on('console', m => m.type() === 'error' && problems.push(`${w}x${h} console: ${m.text()}`)); await p.goto(URL_ + '#test'); await p.waitForSelector('.home'); return p; }
const tap = (p, s) => p.click(s), text = (p, s) => p.textContent(s);
const layout = async (p, name) => { const r = await p.evaluate(() => { const bad = []; if (document.documentElement.scrollWidth > innerWidth) bad.push('sideways scroll'); for (const b of document.querySelectorAll('#ui button')) { const q = b.getBoundingClientRect(); if (q.width && (q.height < 43.5 || q.width < 43.5)) bad.push(`small target ${b.textContent.trim() || b.ariaLabel} ${q.width | 0}x${q.height | 0}`); if (q.left < 0 || q.right > innerWidth + 0.5) bad.push('off screen: ' + b.textContent); } const s = document.querySelector('.panel'); return { bad, scroll: s ? s.scrollHeight - s.clientHeight : 0 }; }); r.bad.forEach(b => problems.push(`${name}: ${b}`)); return r.scroll; };

async function full(browser) {
  const p = await page(browser, 390, 844); await p.screenshot({ path: `${OUT}/1-home.png` }); await layout(p, 'home'); await tap(p, '[data-do=new]'); await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/2-prep.png` }); console.log('prep scroll', await layout(p, 'prep')); const ice = await text(p, '#v-ice'); await tap(p, '[data-step=ice][data-d="1"]'); ok((await text(p, '#v-ice')) !== ice, 'recipe button did nothing');
  await tap(p, '.tog[data-do=upgrades]'); await layout(p, 'upgrades'); await p.screenshot({ path: `${OUT}/3-upgrades.png` }); await tap(p, '[data-buy=signage]'); await tap(p, '[data-buy=signage]'); ok(await p.$('.own'), 'upgrade not bought'); await tap(p, '[data-do=prep]');
  const price = await text(p, '#v-price'); await tap(p, '[data-step=price][data-d="5"]'); ok((await text(p, '#v-price')) !== price, 'price button did nothing');
  let offers = 0; await tap(p, '[data-special=mint]'); ok((await p.getAttribute('[data-special=mint]', 'aria-pressed')) === 'true', 'mint not added'); await tap(p, '[data-special=honey]'); ok((await text(p, '#s-spec')).includes('unlock'), 'locked ingredient gives no hint'); ok(await p.evaluate(() => window.app.debug.save.match.you.next.special === 'mint'), 'locked tap changed the recipe');
  for (let day = 1; day <= 8; day++) {
    await tap(p, '[data-do=open]');
    if (day === 1) { const t = Date.now(); await p.waitForTimeout(8000); await p.screenshot({ path: `${OUT}/4-trade.png` }); await layout(p, 'trade'); console.log('scene', await p.evaluate(() => window.app.debug.market)); await p.evaluate(() => { window.seen = 0; const i = setInterval(() => { const e = document.querySelector('#h-sold'); if (e) window.seen = Number(e.textContent); else clearInterval(i); }, 10); }); await p.waitForSelector('.res', { timeout: 90000 }); console.log('day took', ((Date.now() - t) / 1000).toFixed(1), 's (software 3D)');
      const [sold, seen] = await p.evaluate(() => [window.app.debug.save.match.you.log[0].result.sold, window.seen]); ok(sold === seen, `animation showed ${seen} sales, books say ${sold}`); await p.screenshot({ path: `${OUT}/5-results.png` }); console.log('results scroll', await layout(p, 'results')); }
    else if (day === 2) { await p.waitForTimeout(400); const before = await p.evaluate(() => localStorage['stall-street']); await p.reload(); await p.waitForSelector('.home'); ok((await p.evaluate(() => localStorage['stall-street'])) === before, 'reload changed the save'); await tap(p, '[data-do=resume]'); ok(await p.$('.led'), 'reload mid-day did not land on results'); }
    else { await tap(p, '[data-do=skip]'); }
    if (day === 8) ok((await p.evaluate(() => window.app.debug.save.match.phase)) === 'over', 'match did not end');
    await tap(p, '[data-do=next]');
    if (day < 8 && (await p.$('#off:not([disabled])'))) { await tap(p, '#off'); offers++; } if (day === 1) ok((await text(p, '#v-price')) !== price, 'price was not carried forward');
  }
  ok(await p.$('.chart'), 'no final result'); ok(await p.$('.new'), 'no unlock shown after the first match'); console.log('offers taken', offers); await layout(p, 'over'); await p.screenshot({ path: `${OUT}/6-over.png` }); ok((await p.evaluate(() => window.app.debug.save.played)) === 1, 'match not counted once'); await p.reload(); await p.waitForSelector('.home'); ok((await p.evaluate(() => window.app.debug.save.played)) === 1, 'match counted again after reload');
  // offline
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500); await p.context().setOffline(true); await p.reload(); await p.waitForSelector('.home'); await tap(p, '[data-do=new]'); ok(await p.$('#v-price'), 'offline play failed'); await p.context().close();
}
async function sizes(browser) {
  for (const [w, h, seed] of [[375, 667, 0], [430, 932, 0], [820, 1180, 1], [1180, 820, 0], [360, 640, 2]]) {
    const p = await page(browser, w, h); await tap(p, '[data-do=new]'); if (seed) await p.evaluate(() => { const s = JSON.parse(localStorage['stall-street']); s.match.seed = 8; localStorage['stall-street'] = JSON.stringify(s); }); if (seed) { await p.reload(); await p.waitForSelector('.home'); await tap(p, '[data-do=resume]'); }
    await p.waitForTimeout(900); console.log(w, h, 'prep scroll', await layout(p, `${w} prep`)); await p.screenshot({ path: `${OUT}/${w}-prep.png` }); await tap(p, '[data-do=open]'); await p.evaluate(() => window.app.seek(68)); await p.waitForTimeout(1800); await p.screenshot({ path: `${OUT}/${w}-trade.png` }); await layout(p, `${w} trade`); await tap(p, '[data-do=skip]'); console.log('  results scroll', await layout(p, `${w} results`)); await p.screenshot({ path: `${OUT}/${w}-results.png` }); await tap(p, '[data-do=next]'); await p.waitForTimeout(700); console.log('  day 2 scroll', await layout(p, `${w} day 2`)); await p.screenshot({ path: `${OUT}/${w}-day2.png` }); await p.context().close();
  }
}
// Every crowd, special and offer on screen, on phones short and tall.
async function days(browser) {
  const want = [['school', 'coach', 'strawberry', 390, 844], ['joggers', 'judge', 'mint', 375, 667], ['office', 'helper', 'ginger', 360, 640], ['tourists', 'lemons', 'honey', 430, 932], ['joggers', 'coach', 'mint', 393, 750], ['school', 'judge', 'strawberry', 390, 664]];
  for (const [crowd, offer, special, w, h] of want) {
    const p = await page(browser, w, h); await tap(p, '[data-do=new]'); await p.evaluate(([c, o]) => { const f = window.find(c, o), s = window.app.debug.save; s.match.seed = f.seed; s.match.day = f.day; s.match.specials = ['mint', 'strawberry', 'ginger', 'honey']; s.match.you.log = [{ result: { sold: 20, comments: { 'too-sweet': 9 } }, ledger: { profit: 1200 } }]; s.match.rivals[0].log = [{ result: { sold: 20 }, decision: { price: 140 }, ledger: { profit: 900 } }]; window.app.show('prep'); }, [crowd, offer]);
    await tap(p, `[data-special=${special}]`); await tap(p, '#off'); ok((await p.getAttribute('#off', 'aria-pressed')) === 'true', offer + ' not accepted'); await p.waitForTimeout(700); const scroll = await layout(p, crowd); console.log(crowd, offer, w, h, 'scroll', scroll); ok(scroll < 2 || h < 650, `${w}x${h}: setting up a day needs scrolling (${scroll}px)`); await p.screenshot({ path: `${OUT}/d-${crowd}-${h}.png` });
    await p.evaluate(() => { const m = window.app.debug.save.match; m.you.log = []; m.rivals[0].log = []; });
    await tap(p, '[data-do=open]'); await p.evaluate(() => window.app.seek(66)); await p.waitForTimeout(1800); await p.screenshot({ path: `${OUT}/t-${crowd}.png` }); await tap(p, '[data-do=skip]'); await layout(p, crowd + ' results'); await p.screenshot({ path: `${OUT}/r-${crowd}.png` }); await p.context().close();
  }
}
async function flat() { const b = await chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis'] }), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); p.on('pageerror', e => problems.push('no-3D error: ' + e.message)); await p.goto(URL_ + '#test'); await p.waitForSelector('.home'); await tap(p, '[data-do=new]'); await tap(p, '[data-do=open]'); await p.waitForTimeout(500); await tap(p, '[data-do=skip]'); ok(await p.$('.led'), 'game stops without 3D'); await b.close(); }
const part = process.argv[2]; // full, sizes, days or flat; everything if left out
const [b1, b2, b3] = await Promise.all([1, 2, 3].map(() => chromium.launch({ args: gl })));
await Promise.all([(!part || part === 'full') && full(b1), (!part || part === 'sizes') && sizes(b2), (!part || part === 'days') && days(b3), (!part || part === 'flat') && flat()]).catch(e => problems.push(String(e)));
await b1.close(); await b2.close(); await b3.close(); server.close(); console.log(problems.length ? 'PROBLEMS\n' + problems.join('\n') : 'All browser checks passed'); process.exit(problems.length ? 1 : 0);
