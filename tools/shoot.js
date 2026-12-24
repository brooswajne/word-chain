// Plays through the game and screenshots each situation. Usage: node tools/shoot.js <outdir> [site-dir] [name-filter]
// Exits 1 on a JS error, a stuck scene or sideways overflow. The date is pinned,
// because the daily word changes with it and some words end the scripted games early.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [out, repo = path.join(__dirname, '..'), filter = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const f = path.join(repo, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain', 'cache-control': 'no-store' }); r.end(d); });
});
const play = async (p, w) => { await p.fill('#input', w); await p.click('#go'); };
// A clean (no stem warning), familiar move from the current position
const next = p => p.evaluate(() => cleanMoves(current, used).sort((a, b) => familiarity(a) - familiarity(b))[0]);
const myTurn = p => p.waitForFunction(() => !computerThinking && !gameOver);
const scenes = {
  'vs-start': ['index.html', async () => {}],
  'vs-midgame': ['index.html', async p => { for (let i = 0; i < 3; i++) { await play(p, await next(p)); await myTurn(p); } }],
  'vs-error': ['index.html', async p => play(p, 'zzz')],
  'vs-stem-warning': ['index.html', async p => { await p.evaluate(() => { current = 'walk'; used = ['walk']; setCurrentWord(); }); await play(p, 'walks'); }],
  'vs-loss': ['index.html', async p => { await play(p, await next(p)); await myTurn(p); await p.click('#giveup'); await p.waitForTimeout(800); }],
  'vs-win': ['index.html', async p => { await p.evaluate(() => { computerMoves = () => []; }); await play(p, await next(p)); await p.waitForFunction(() => document.querySelector('#result').textContent); await p.waitForTimeout(300); }],
  'vs-hint': ['index.html', async p => p.waitForSelector('#hint:not([hidden])', { timeout: 12000 })],
  'vs-share-options': ['index.html', async p => { await play(p, await next(p)); await myTurn(p); await p.click('#giveup'); await p.click('#sharetoggle'); await p.waitForTimeout(800); }],
  'vs-resumed': ['index.html', async p => { await play(p, await next(p)); await myTurn(p); await p.click('#giveup'); await p.reload(); await p.waitForSelector('#share:not([hidden])'); }],
  'solo-start': ['solo.html', async () => {}],
  'solo-midgame': ['solo.html', async p => { for (let i = 0; i < 4; i++) await play(p, await next(p)); }],
  'solo-end': ['solo.html', async p => { for (let i = 0; i < 4; i++) await play(p, await next(p)); await p.click('#giveup'); await p.waitForTimeout(800); }],
  'solo-share-options': ['solo.html', async p => { for (let i = 0; i < 4; i++) await play(p, await next(p)); await p.click('#giveup'); await p.click('#sharetoggle'); await p.waitForTimeout(800); }],
  'solo-resumed': ['solo.html', async p => { for (let i = 0; i < 4; i++) await play(p, await next(p)); await p.click('#giveup'); await p.reload(); await p.waitForSelector('#share:not([hidden])'); }],
};
const views = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'light' },
  'phone-dark': { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' },
  desktop: { viewport: { width: 1280, height: 900 }, colorScheme: 'light' },
};
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();
  let bad = 0;
  const jobs = Object.entries(views).flatMap(([v, opts]) => Object.entries(scenes).map(([s, sc]) => [`${s}.${v}`, opts, sc])).filter(j => j[0].includes(filter));
  const run = async ([name, opts, [page, act]]) => {
    const c = await b.newContext({ ...opts, locale: 'en-GB' });
    await c.route(u => u.hostname !== '127.0.0.1', r => r.abort());   // never hit the maintainer's analytics
    await c.addInitScript(() => { let x = 7; Math.random = () => (x = (x * 16807) % 2147483647) / 2147483647; });  // repeatable games
    const p = await c.newPage(), errs = [];
    p.setDefaultTimeout(12000);
    await p.clock.setFixedTime(new Date('2026-12-22T12:00:00'));   // timers still run
    p.on('pageerror', e => errs.push(e.message));
    try { await p.goto(base + page, { waitUntil: 'load' }); await act(p); } catch (e) { errs.push(e.message); }
    await p.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (errs.length || over) bad++;
    console.log(errs.length || over ? 'BAD' : 'ok ', name, errs.join(' | '), over ? 'horizontal overflow' : '');
    await c.close();
  };
  const workers = Math.max(1, Math.min(4, require('os').cpus().length));
  await Promise.all(Array.from({ length: workers }, async () => { while (jobs.length) await run(jobs.shift()); }));
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
