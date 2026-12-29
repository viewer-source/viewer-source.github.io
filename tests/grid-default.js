// The grid's defaults (core.js STEP0, gridSet): a browser with nothing saved opens the editor with Grid size 16 and Snap to
// grid on, Grid shown; a setting saved before (atlas-edit-grid) keeps its saved values, Snap off and 8 among them.
//   node tests/grid-default.js [base address] [--local]
// --local: the editor of the working tree routed into the live page (as tests/undo-settings.js).
require('./lib/show-hidden.js');   // not lib/settle.js: it keeps the old grid for the other tests (lib/grid-before.js)
var idle = function (page, ms) { return page.waitForTimeout(ms); };
var { chromium } = require('playwright'), path = require('path'), OM = require('./lib/open-map.js');
var pos = process.argv.slice(2).filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = pos[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  async function open(saved) {   // a fresh browser context, saved the grid setting to put there first (null: nothing saved)
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function (s) { localStorage.clear(); if (s) localStorage.setItem('atlas-edit-grid', s); }, saved);
    var id = await OM.resolve(page, base, process.env.MAP || 'test-glycolysis-celldesigner');
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await idle(page, 2500);
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await idle(page, 1500);
    var r = await page.evaluate(function () { var q = function (s) { return document.querySelector(s); }; return { size: q('#m2-ed-gsize').value, snap: q('#m2-ed-snap').getAttribute('aria-pressed'), grid: q('#m2-ed-grid').getAttribute('aria-pressed') }; });
    await ctx.close(); return r;
  }
  var a = await open(null);
  ok('nothing saved: Grid size 16', a.size === '16', a.size);
  ok('nothing saved: Snap to grid on', a.snap === 'true', a.snap);
  ok('nothing saved: Grid shown', a.grid === 'true', a.grid);
  var s = await open(JSON.stringify({ shown: true, snap: false, step: 8 }));
  ok('saved 8 with Snap off: kept', s.size === '8' && s.snap === 'false', s.size + ' ' + s.snap);
  var t = await open(JSON.stringify({ shown: false }));
  ok('saved Grid hidden alone: Snap on and 16 by default', t.size === '16' && t.snap === 'true' && t.grid === 'false', t.size + ' ' + t.snap + ' ' + t.grid);
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? 'FAIL ' + bad : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
