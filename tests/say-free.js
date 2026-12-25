// A message window that opens by itself never holds the page (editor/src/say.js, choose with free): the hidden elements
// window at a map's opening (core.js hidOpen) lets the arrow keys step to the next map, closes when another map is
// shown, lets a press on the page through (and closes), and closes on Escape; its Show them still works.
//   1. the Aspirin map of 4 December opened in edit: the window is there, free, nothing in it focused
//   2. Escape closes it; opened again, a press on the map goes through and closes it
//   3. opened again, ArrowDown shows the next map in the list and the window is gone
// Nothing is saved (no token). No script error.
//   node tests/say-free.js [base address] [--local] --data=<clone of the data repository>
require('./lib/side-left.js');
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var OM = require('./lib/open-map.js');
var base = args[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + JSON.stringify(more) : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = editorNow(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-say-test', '1'); });
  var win = function () { return page.evaluate(function () { var v = document.querySelector('.m2-me-veil.m2-say-free .m2-say'); return v ? { text: v.textContent, focused: v.contains(document.activeElement) } : null; }); };
  var chosen = function () { return page.evaluate(function () { var e = document.querySelector('#m2-list .m2-map.m2-on'); return e ? e.getAttribute('data-stem') : null; }); };
  var id = await OM.resolve(page, base, 'aspirin-stacked-celldesigner');
  var edit = async function () {
    await page.goto('about:blank'); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!document.querySelector('.m2-me-veil.m2-say-free .m2-say'); }, null, { timeout: 60000 }).catch(function () {});
    await settle(page, 300);
  };
  console.log('-- 1. the window at the opening');
  await edit();
  var w = await win();
  ok('the hidden elements window is there, free', w && /nobody sees them/.test(w.text), w);
  ok('nothing in it focused', w && !w.focused, w);
  console.log('-- 2. Escape; a press on the map');
  await page.keyboard.press('Escape'); await settle(page, 300);
  ok('Escape closes it', !(await win()));
  await page.evaluate(function () { sessionStorage.clear(); }); await page.reload({ waitUntil: 'load' });
  await edit();
  ok('opened again in a new visit', !!(await win()));
  var box = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.x + 60, r.y + 60]; });
  var got = await page.evaluate(function (p) { var e = document.elementFromPoint(p[0], p[1]); return !!(e && e.closest('#m2-view')); }, box);   // nothing of the window's in the way
  await page.mouse.click(box[0], box[1]); await settle(page, 300);
  ok('a press on the map reaches the map', got);
  ok('and closes the window', !(await win()));
  console.log('-- 3. the arrow keys go on to the next map');
  await page.reload({ waitUntil: 'load' }); await edit();
  ok('the window is there', !!(await win()));
  var was = await chosen();
  await page.keyboard.press('ArrowDown'); await settle(page, 2500);
  var now = await chosen();
  ok('ArrowDown shows the next map', now && now !== was, [was, now]);
  ok('the window is gone with the map it spoke of', !(await win()));
  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
