// A burst of reloads in edit mode keeps the map where it was. The reload record (atlas-reload) is written as each page
// goes; a page reloaded after its map was chosen but before the map was placed once wrote the starting view (the
// standard zoom, the map at the view's top-left corner), and the next page restored it. GitHub played (lib/gh-mock.js,
// its answers DELAY ms late, so the owner's maps come as slowly as on the site). Editing started on MAP, the page reloaded
// once and settled, then BURSTS bursts of N reloads GAP ms apart, each not waited for: after each, the zoom shown and
// the map's box on screen must be those before the bursts. Map size 150% (atlas-map-size), where the starting view
// shows as 67%. Before the fix 3 of 3 bursts moved the map on the live site.
//   node tests/reload-burst-view.js [base address] [--local] [--map=fncvwrqj] [--bursts=3]
var { chromium } = require('playwright'), path = require('path');
var idle = require('./lib/settle.js');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var argv = process.argv.slice(2), opt = {}; argv.forEach(function (a) { var m = /^--(\w+)=(.*)$/.exec(a); if (m) opt[m[1]] = m[2]; });
var base = argv.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var local = argv.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var MAP = opt.map || 'fncvwrqj', BURSTS = +(opt.bursts || 3), N = +(opt.n || 10), GAP = +(opt.gap || 150), DELAY = +(opt.delay || 100);
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  if (local) {
    var ed = require('./editor-now.js')(here), H = require('./lib/page-hunks.js')(here, process.env.REV);
    await ctx.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === base; }, async function (r) {
      if (r.request().resourceType() !== 'document') return r.continue();
      var res = await r.fetch(), t = await res.text(), miss = 0;
      H.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) { console.log('WRONG ' + miss + ' of ' + H.length + ' changes did not apply to the live page'); process.exitCode = 1; }
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await ctx.addInitScript(function () {
    try { localStorage.setItem('atlas-remind-off', '{"site":1}'); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-say-test', '1'); } catch (e) {}
    try { if (!sessionStorage.getItem('rbv-size')) { localStorage.setItem('atlas-map-size', '1.5'); sessionStorage.setItem('rbv-size', '1'); } } catch (e) {}
  });
  await require('./lib/gh-mock.js')(ctx, ctx, base);
  await ctx.route('https://api.github.com/**', async function (route) { await new Promise(function (s) { setTimeout(s, DELAY); }); route.fallback(); });
  var page = await ctx.newPage();
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var state = function () {
    return page.evaluate(function () {
      var img = document.getElementById('m2-img'), r = img && img.getBoundingClientRect();
      return { zoom: (document.getElementById('m2-zoom') || {}).textContent, editing: document.querySelector('.m2').classList.contains('m2-editing'), box: r && [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] };
    });
  };
  page.on('pageerror', function (e) { if (process.env.DBG) console.log('pageerror ' + e.message); });
  var editing = function () { return page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 60000 }); };
  await page.goto(base, { waitUntil: 'load' }); await idle(page, 3000);
  await require('./lib/open-map.js').byAddress(page, base, MAP); await idle(page, 3000);
  if (process.env.DBG) console.log('opened ' + JSON.stringify(await state()) + ' ' + await page.evaluate(function () { return location.hash; }));
  if (!(await state()).editing) await page.click('.m2-ri[data-win="edit"]');
  await editing(); await idle(page, 3000);
  if (process.env.DBG) console.log('editing');
  await page.reload({ waitUntil: 'load' }); await editing(); await idle(page, 3000); await page.waitForTimeout(1500);
  var s0 = await state(), fails = 0;
  console.log('before ' + JSON.stringify(s0));
  for (var k = 1; k <= BURSTS; k++) {
    for (var i = 0; i < N; i++) { page.reload({ waitUntil: 'commit' }).catch(function () {}); await new Promise(function (s) { setTimeout(s, GAP); }); }
    await page.waitForLoadState('load').catch(function () {}); await editing().catch(function () {}); await idle(page, 3000); await page.waitForTimeout(1500);
    var s = await state(), ok = s.editing && s.zoom === s0.zoom && JSON.stringify(s.box) === JSON.stringify(s0.box);
    if (!ok) fails++;
    console.log((ok ? 'ok   ' : 'FAIL ') + 'burst ' + k + ' ' + JSON.stringify(s));
  }
  console.log(fails ? 'FAIL ' + fails + ' of ' + BURSTS + ' bursts moved the map' : 'PASS the map kept its place and zoom over ' + BURSTS + ' bursts');
  await b.close();
  if (fails) process.exitCode = 1;
})().catch(function (e) { console.log('FAIL ' + e.message); process.exit(1); });
