// Demerging arcs and the settings it depends on (notes/settings-dependencies.md, its rows for Demerging arcs). The edit
// panel's row: shown while Settings' tick is on, or on a map that already has a gate with several lines out; hidden under
// CellDesigner compatible; pale and not clickable under Strict SBGN, its own tick kept; its label ends in (experimental).
// Settings' own row pale under CellDesigner compatible. Nothing is saved (no token).
// Both maps added by Add map from file: testing-glycolysis-sbgn (test set) and proposal-hif-targets (two AND gates with several lines out).
//   node tests/fanout-deps.js [base address] --data=<clone of the data repository>
require('./lib/side-left.js');
var path = require('path'), om = require('./lib/open-map.js');
var { chromium } = require('playwright');
var base = process.argv.filter(function (a) { return /^https?:/.test(a); })[0] || 'https://viewer-source.github.io/';
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
if (!data) { console.log('usage: node tests/fanout-deps.js [base address] --data=<clone of the data repository>'); process.exit(2); }
var PLAIN = path.join(data, 'test-maps/test-set/maps/testing-glycolysis-sbgn.sbgn'), FANS = path.join(data, 'maps/proposal-hif-targets.sbgn');
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = null, errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var row = function () { return page.evaluate(function () {
    var e = document.querySelector('.m2-ed-pfan'), i = e && e.querySelector('input'), s = e && e.querySelector('span');
    return { shown: !!e && !e.hidden && !!e.getClientRects().length, ticked: !!i && i.checked, off: !!i && i.disabled && e.classList.contains('m2-ed-poff'), label: s ? s.textContent : '' };
  }); };
  var open = async function (id, keys) {   // a fresh page each time, the kept settings written before the page starts
    if (page) await page.close();
    page = await ctx.newPage(); page.on('pageerror', function (e) { errs.push(e.message); });
    await page.addInitScript(function (k) {
      if (sessionStorage.getItem('fd-set') === JSON.stringify(k)) return;
      sessionStorage.setItem('fd-set', JSON.stringify(k));
      ['atlas-proposed-fanout', 'atlas-cd-compatible', 'atlas-notation'].forEach(function (x) { localStorage.removeItem(x); });
      localStorage.setItem('atlas-edit-level', 'full');
      Object.keys(k).forEach(function (x) { localStorage.setItem(x, k[x]); });
    }, keys);
    await page.goto(base, { waitUntil: 'load' }); await om.byFile(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="and"]', { state: 'visible', timeout: 30000 }); await page.waitForTimeout(1500);
    var f = page.locator('.m2-ed-pfoldb'); if (await f.count() && await page.evaluate(function () { var e = document.querySelector('.m2-ed-pfan'); return !e || !e.getClientRects().length; })) { await f.first().click().catch(function () {}); await page.waitForTimeout(400); }
    return row();
  };
  var r = await open(PLAIN, {});
  ok('a map with no demerging arcs, Settings ticked: the row shown, ticked', r.shown && r.ticked, JSON.stringify(r));
  ok('its label ends in (experimental)', /\(experimental\)$/.test(r.label.trim()), r.label);
  r = await open(PLAIN, { 'atlas-proposed-fanout': 'off' });
  ok('a map with no demerging arcs, Settings unticked: the row hidden', !r.shown, JSON.stringify(r));
  r = await open(FANS, { 'atlas-proposed-fanout': 'off' });
  ok('a map with demerging arcs, Settings unticked: the row shown, unticked', r.shown && !r.ticked, JSON.stringify(r));
  r = await open(FANS, { 'atlas-cd-compatible': 'on' });
  ok('CellDesigner compatible ticked: the row hidden, on a map with demerging arcs too', !r.shown, JSON.stringify(r));
  await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(400);
  ok('CellDesigner compatible ticked: Settings’ Demerging arcs pale, its tick kept', await page.evaluate(function () { var i = document.getElementById('m2-set-fanout'); return i.disabled && i.checked && i.closest('.m2-set-nrow').classList.contains('m2-set-npale'); }));
  r = await open(PLAIN, {});   // a Process Description map: Strict SBGN is PD's (the HIF map is Activity Flow)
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
