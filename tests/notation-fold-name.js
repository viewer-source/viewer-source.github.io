// The Notation fold's word in the edit panel names the preset the map's own ticks match, else Custom, as soon as the map's ticks
// are changed (book/settings-and-maps.md, The panel folds in place).
//   1. colour-glycolysis-sbgn under Default: Default;
//   2. the map's Association and dissociation ticked: Custom; undone: Default;
//   3. Settings' environment All allowed: the fold names the map's ticks, not Settings' (Custom: Association and Clone
//      markers are the file's, off; Show sites, with no choice kept for this map, follows Settings' New maps, on);
//   4. Association and Clone markers ticked on the map (Show sites ticked if it is not): All allowed;
//   5. the fold has no Notation in Settings line.
// Nothing is saved (no token). No script error.
//   node tests/notation-fold-name.js [base address]
var { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await b.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on'); });
  await page.reload({ waitUntil: 'load' }); if (process.env.DBG) await page.evaluate(function () { window.DBG = 1; });
  var word = function () { return page.evaluate(function () {
    var r = ['psbgn', 'pcdc', 'pstrict', 'pbind', 'pclone', 'psites'].map(function (c) { var e = document.querySelector('#m2-editwin .m2-ed-' + c), i = e && e.querySelector('input[type="checkbox"]'); return c + ':' + (!e || e.hidden ? '-' : (i.checked ? 1 : 0)); }).join(' ');
    return document.querySelector('#m2-editwin .m2-ed-pfoldv').textContent + (window.DBG ? '  [' + r + ']' : ''); }); };
  var tick = async function (cls) { await page.click('#m2-editwin ' + cls + ' input[type="checkbox"]'); await settle(page, 1000); };
  var shown = function (cls) { return page.evaluate(function (cls) { var e = document.querySelector('#m2-editwin ' + cls); return !!e && !e.hidden && !!e.getClientRects().length; }, cls); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1200); };
  var id = await OM.resolve(page, base, 'colour-glycolysis-sbgn'); await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  var ready = function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; };
  if (!(await page.evaluate(ready))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(ready, null, { timeout: 60000 }); await settle(page, 2500);
  ok('1. Default', (await word()).split('  ')[0] === 'Preset: Default', await word());
  await tick('.m2-ed-pbind');
  ok('2. Association ticked: Custom', (await word()).split('  ')[0] === 'Preset: Custom', await word());
  await undo();
  ok('2. undone: Default', (await word()).split('  ')[0] === 'Preset: Default', await word());
  await page.evaluate(function () { var s = document.getElementById('m2-set-within'); s.value = 'All allowed'; s.dispatchEvent(new Event('change')); });
  await settle(page, 800);
  ok('3. Settings on All allowed: the map\u2019s own ticks (Custom)', (await word()).split('  ')[0] === 'Preset: Custom', await word());
  await tick('.m2-ed-pbind'); await tick('.m2-ed-pclone');
  if (await shown('.m2-ed-psites') && !(await page.evaluate(function () { return document.querySelector('#m2-editwin .m2-ed-psites input').checked; }))) await tick('.m2-ed-psites');
  ok('4. every choice on: All allowed', (await word()).split('  ')[0] === 'Preset: All allowed', await word());
  ok('5. no Notation in Settings line', !(await page.evaluate(function () { return /Notation in Settings/.test(document.getElementById('m2-editwin').textContent); })));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
