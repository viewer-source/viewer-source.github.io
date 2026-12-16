// Demerging arcs and the settings it depends on (notes/settings-dependencies.md, its rows for Demerging arcs). The edit
// panel's row: shown while Settings' tick is on, or on a map that already has a gate with several lines out; hidden under
// CellDesigner compatible; pale and not clickable under Strict SBGN, its own tick kept; its label ends in (experimental).
// Settings' own row pale under CellDesigner compatible. Nothing is saved (no token).
//   node tests/fanout-deps.js [base address]
require('./lib/side-left.js');
var { chromium } = require('playwright');
var om = require('./lib/open-map.js');
var base = process.argv[2] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  var row = function () { return page.evaluate(function () {
    var e = document.querySelector('.m2-ed-pfan'), i = e && e.querySelector('input'), s = e && e.querySelector('span');
    return { shown: !!e && !e.hidden && !!e.getClientRects().length, ticked: !!i && i.checked, off: !!i && i.disabled && e.classList.contains('m2-ed-poff'), label: s ? s.textContent : '' };
  }); };
  var open = async function (id, keys) {
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function (k) {
      ['atlas-proposed-fanout', 'atlas-cd-compatible', 'atlas-notation'].forEach(function (x) { localStorage.removeItem(x); });
      localStorage.setItem('atlas-edit-level', 'full');
      Object.keys(k).forEach(function (x) { localStorage.setItem(x, k[x]); });
    }, keys);
    await om.byAddress(page, base, id); await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="and"]', { state: 'visible', timeout: 30000 }); await page.waitForTimeout(1500);
    var f = page.locator('.m2-ed-pfoldb'); if (await f.count() && await page.evaluate(function () { var e = document.querySelector('.m2-ed-pfan'); return !e || !e.getClientRects().length; })) { await f.first().click().catch(function () {}); await page.waitForTimeout(400); }
    return row();
  };
  var r = await open('test-glycolysis-sbgn', {});
  ok('a map with no demerging arcs, Settings ticked: the row shown, ticked', r.shown && r.ticked, JSON.stringify(r));
  ok('its label ends in (experimental)', /\(experimental\)$/.test(r.label.trim()), r.label);
  r = await open('test-glycolysis-sbgn', { 'atlas-proposed-fanout': 'off' });
  ok('a map with no demerging arcs, Settings unticked: the row hidden', !r.shown, JSON.stringify(r));
  r = await open('proposal-hif-targets', { 'atlas-proposed-fanout': 'off' });
  ok('a map with demerging arcs, Settings unticked: the row shown, unticked', r.shown && !r.ticked, JSON.stringify(r));
  r = await open('proposal-hif-targets', { 'atlas-cd-compatible': 'on' });
  ok('CellDesigner compatible ticked: the row hidden, on a map with demerging arcs too', !r.shown, JSON.stringify(r));
  await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400);
  ok('CellDesigner compatible ticked: Settings’ Demerging arcs pale, its tick kept', await page.evaluate(function () { var i = document.getElementById('m2-set-fanout'); return i.disabled && i.checked && i.closest('.m2-set-nrow').classList.contains('m2-set-npale'); }));
  r = await open('proposal-hif-targets', {});
  ok('Strict SBGN unticked: the row in use', r.shown && !r.off, JSON.stringify(r));
  await page.click('.m2-ed-psbgn input'); await page.waitForTimeout(800);
  r = await row();
  ok('Strict SBGN ticked: the row shown, pale and not clickable, its tick kept', r.shown && r.off && r.ticked, JSON.stringify(r));
  await page.keyboard.press('ControlOrMeta+z'); await page.waitForTimeout(800);
  r = await row();
  ok('Strict SBGN undone: the row in use again', r.shown && !r.off, JSON.stringify(r));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
