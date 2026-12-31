// Takes the help guide's screenshots from the built game. Usage: npm run shots
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync } from 'node:fs'; import { extname } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), OUT = 'src/ui/help/', TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer((q, r) => { try { const u = new URL(q.url, 'http://x').pathname, f = 'dist' + (u === '/' ? '/index.html' : u), b = readFileSync(f); r.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
await new Promise(r => server.listen(0, r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async () => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage(); await p.goto(`http://localhost:${server.address().port}/#test`); await p.waitForSelector('.home'); return p; };
/** Capture from the top of one element to the bottom of another, with a little margin. */
const snap = async (p, name, from, to = from, pad = 10) => { const a = await p.locator(from).first().boundingBox(), b = await p.locator(to).last().boundingBox(), y = Math.max(0, a.y - pad); await p.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 80, clip: { x: 0, y, width: 390, height: Math.min(844, b.y + b.height + pad) - y } }); };
const quick = async () => {
  const p = await open(); await p.click('[data-do=new]');
  await p.evaluate(() => { const f = window.find('joggers', 'lemons', 'hot'), s = window.app.debug.save, m = s.match, c = { 'too-sweet': 9 }; Object.assign(m, f, { specials: ['mint', 'strawberry', 'ginger', 'honey'] }); m.you.next.special = 'mint'; m.you.next.cups = 32; m.you.log = [{ result: { sold: 20, comments: c, by: { lemonade: { sold: 20, made: 20, comments: c } } }, ledger: { profit: 1840 } }]; m.rivals[0].log = [{ result: { sold: 20 }, decision: { price: 140 }, ledger: { profit: 1210 } }]; window.app.show('prep'); });
  await p.waitForTimeout(1500); await snap(p, 'setup', '.wx', '.go'); await snap(p, 'forecast', '.wx', '.vs'); await snap(p, 'recipe', '.seg', '.spec', 6);
  await p.evaluate(() => { const m = window.app.debug.save.match; m.you.log = []; m.rivals[0].log = []; m.you.next.cups = 30; }); await p.click('[data-do=open]'); await p.evaluate(() => window.app.seek(52)); await p.waitForTimeout(6000);
  await p.screenshot({ path: OUT + 'market.jpg', type: 'jpeg', quality: 80, clip: { x: 0, y: 190, width: 390, height: 400 } }); await p.click('[data-do=skip]'); await p.waitForTimeout(500); await snap(p, 'results', '.panel', '.says', 0);
};
const career = async () => {
  const p = await open(); await p.click('[data-do=career]'); const go = () => p.evaluate(() => { const c = window.app.debug.save.career; c.made = 1e5; c.match.you.cash = 260000; c.match.you.reputation = 0.8; window.app.show('journey'); });
  await go(); await p.click('[data-do=move]'); await p.evaluate(() => { const c = window.app.debug.save.career; c.made = 8400; c.match.you.reputation = 0.57; window.app.show('journey'); }); await p.waitForTimeout(600); await snap(p, 'journey', '.panel h2', '.goals', 14);
  await go(); await p.click('[data-do=move]'); await go(); await p.click('[data-do=move]'); await p.click('[data-do=found]'); await p.evaluate(() => { const y = window.app.debug.save.career.match.you; y.cash = 200000; Object.assign(y.shop, { tables: 5, fizz: true, staff: ['priya', 'lena'], decor: ['plants', 'lights'] }); window.app.show('prep'); });
  await p.click('[data-tab=lemonade]'); await p.evaluate(() => { const n = window.app.debug.save.career.match.you.next; n.cups = 45; n.price = 140; n.menu[0].cups = 25; window.app.show('prep'); }); await p.click('[data-do=open]'); await p.evaluate(() => window.app.seek(40)); await p.waitForTimeout(4500);
  await p.screenshot({ path: OUT + 'shop.jpg', type: 'jpeg', quality: 80, clip: { x: 0, y: 190, width: 390, height: 400 } });
};
await Promise.all([quick(), career()]); await browser.close(); server.close(); console.log('Help screenshots updated');
