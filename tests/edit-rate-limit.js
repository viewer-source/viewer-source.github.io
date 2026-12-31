// GitHub's hourly allowance spent: E on the owner's map in the GitHub tab starts editing from the copy kept in this
// browser or the site's file, whatever GitHub answers to the read (a 429, a 5xx, no connection); only a token GitHub
// refuses (401, or a 403 not of the allowance) may stop it. A spent allowance is never said as a token fault.
//   1. the owner's map read from GitHub, under the GitHub tab, shown.
//   2. GitHub's allowance spent (a 403 with x-ratelimit-remaining 0), the page reloaded on the map: E starts editing.
//   2b. a move made meanwhile: kept in this browser, the wait said with the time GitHub gives, nothing sent.
//   3. no message naming the token.
//   4. the same with GitHub answering 503 (the wait let go): E starts editing.
//   No script error.
// GitHub played by tests/lib/gh-mock.js, the refusals by a route of this test.
//   node tests/edit-rate-limit.js [base address] [viewer folder: its editor served in place of the site's] [sbgn | graphml]
var settle = require('./lib/settle.js');
var mapAddr = require('./lib/map-id.js');
var msgs = require('./lib/messages.js');
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
(async function () {
  var b = await chromium.launch(), errs = [];
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var S = await require('./lib/gh-mock.js')(page, ctx, base);
  // the owner's map of the screenshot was SBGN-ML (edited as a copy of its own); a GraphML map beside it
  var kind = process.argv[4] || 'sbgn', src = kind === 'sbgn' ? 'test-glycolysis-sbgn' : 'test-glycolysis-graphml';
  var idx = await (await ctx.request.get(new URL('index.json', base).href)).json(), e = idx.filter(function (x) { return x.id === src; })[0];
  S.files['maps/rate-own.' + kind] = await (await ctx.request.get(new URL(e.downloads[0].url, base).href)).text();
  S.files['maps/rate-own.md'] = '---\ntitle: "Rate own map"\n---\n';
  S.listing = ['maps/rate-own.' + kind, 'maps/rate-own.md'];
  var mode = null, reset = 0;
  await page.route('https://api.github.com/**', function (route) {   // after gh-mock's, so asked first
    if (!mode) return route.fallback();
    if (mode === 503) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"Service unavailable"}' });
    route.fulfill({ status: 403, contentType: 'application/json', headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(reset / 1000)), 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset' }, body: '{"message":"API rate limit exceeded"}' });
  });
  await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
  var mineTab = async function () { if (!(await page.$('#m2-list:visible'))) await page.click('.m2-ri[data-win="list"]'); var t = await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="false"]'); if (t) { await t.click(); await settle(page, 800); } };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' }); await settle(page, 4000); await mineTab();
  var row = await page.$('#m2-list .m2-map[data-stem="rate-own"]');
  ok('1. the owner\'s map read from GitHub, under the GitHub tab', !!row);
  if (row) { await row.click(); await settle(page, 3000); }
  var at = await page.evaluate(function () { return location.href; });
  var editOn = async function () {
    await page.mouse.click(700, 450); await page.keyboard.press('e');
    return page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 20000 }).then(function () { return true; }, function () { return false; });
  };
  var tokenSaid = async function () { var l = await msgs.list(page), s = await msgs.status(page); return l.map(function (x) { return x.text; }).concat([s]).filter(function (t) { return /token/i.test(t || ''); }); };
  mode = 'limit'; reset = Date.now() + 30 * 60000;
  var fresh = async function () {   // a new visit on the map: nothing of this tab's reads kept, edit mode off
    await page.evaluate(function () { sessionStorage.clear(); });
    await page.goto('about:blank'); await page.goto(at, { waitUntil: 'load' }); await settle(page, 4000);
    if (await page.$('.m2-editing')) { await page.mouse.click(700, 450); await page.keyboard.press('e'); await settle(page, 1500); }
  };
  await fresh();
  ok('2. allowance spent: E on the owner\'s map starts editing', await editOn(), JSON.stringify(await msgs.status(page)));
  var puts0 = S.puts.length;
  await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('ArrowRight'); await settle(page, 4000);
  var wt = await msgs.waiting(page);
  ok('2b. a move made meanwhile kept in this browser, the wait said with its time, nothing sent', /hourly allowance is spent.*sent at/.test(wt) && S.puts.length === puts0, JSON.stringify(wt) + ' ' + (S.puts.length - puts0) + ' sent');
  var t1 = await tokenSaid();
  ok('3. no message naming the token', !t1.length, JSON.stringify(t1));
  mode = 503;
  await page.evaluate(function () { localStorage.removeItem('atlas-gh-wait'); });
  await fresh();
  ok('4. GitHub answering 503: E starts editing', await editOn(), JSON.stringify(await msgs.status(page)));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
