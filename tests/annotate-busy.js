// The wait for the name tables said (editor/src/annotate.js busy, msgs.js sayBusy; book viewer/smart-opening-3, piece 9):
// with two of the sample tables (tests/annotate/tables/) held 7 s, Annotate on a CellDesigner map added from a file says
// nothing in its first second, then in a note by the pointer (the Edit window unmoved) that the name tables are being read, from 5 s with
// the tables' files counted, the page answering meanwhile, and the note gone with the result written; the second
// press, the tables in memory, says nothing.
//   node tests/annotate-busy.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), T = path.join(__dirname, 'annotate');
var CD = require('../renderers/converter/cd_make.js');
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  var page = await ctx.newPage(), errs = [], bad = 0, reqs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(here);
    await ctx.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await ctx.route('**/renderers/converter/*.js*', function (r) { var f = path.join(here, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); });
  }
  // the sample tables, as the site's annotation/ serves the real ones: tables.json and each table gzipped
  await ctx.route('**/annotation/*', function (r) {
    var f = new URL(r.request().url()).pathname.split('/').pop();
    if (f === 'tables.json') {
      var j = JSON.parse(fs.readFileSync(path.join(T, 'tables', f), 'utf8'));
      Object.keys(j.tables).forEach(function (n) { j.tables[n].file = j.tables[n].file.replace(/\.tsv$/, '.tsv.gz'); });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    }
    var src = path.join(T, 'tables', f.replace(/\.gz$/, ''));
    if (!fs.existsSync(src)) return r.fulfill({ status: 404, body: '' });
    var wait = /^(hgnc|chebi)\./.test(f) ? 7000 : 300;   // two tables slow, the rest at once: the count moves
    setTimeout(function () { r.fulfill({ status: 200, contentType: 'application/gzip', body: zlib.gzipSync(fs.readFileSync(src)) }); }, wait);
  });
  // the tables' worker: this folder's, bundled now, with --local; the site's otherwise (its fetches routed as the page's)
  await ctx.route('**/annotation/worker.js*', function (r) {
    var w = local && require('./editor-now.js').annotationWorker(here);
    if (!w) return r.continue();
    r.fulfill({ status: 200, contentType: 'application/javascript', body: w });
  });
  page.on('request', function (q) { reqs.push({ url: q.url(), body: q.postData() || '' }); });
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n && n.text; }); };
  var edit = async function () {
    if (!(await page.$('#m2-editwin.m2-on, #m2-editwin:not([hidden]) button[data-make]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 60000 }); await settle(page, 1500);
  };
  var box = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var menu = async function (P, item) {
    await page.keyboard.press('Escape'); await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 600);
    var bt = page.locator('.m2-cx button', { hasText: new RegExp('^' + item + '$') });
    var n = await bt.count();
    if (!n) { var all = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); await page.keyboard.press('Escape'); return all; }
    await bt.first().click(); await settle(page, 2500);
    return true;
  };
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var empty = async function (comp) { var c = await box(comp); return [c[0] + c[2] - 40, c[1] + c[3] - 30]; };   // the cytosol's lower right, no node there
  var mid = async function (id) { var c = await box(id); return [c[0] + c[2] / 2, c[1] + c[3] / 2]; };

  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, path.join(T, 'annotate-test.xml'));
  await edit();
  var busyNow = function () { return page.evaluate(function () { var l = document.querySelector('.m2-mbusy'), t = document.querySelector('#m2-editwin .m2-ed-trouble'), w = document.getElementById('m2-editwin'); return { said: window.m2Messages.busy(), line: l && !l.hidden ? l.textContent : '', fault: !!(t && !t.hidden), h: w ? Math.round(w.getBoundingClientRect().height) : 0 }; }); };
  var t0 = await now(), P = await empty('ca1');
  await page.keyboard.press('Escape'); await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 600);
  var at = Date.now();
  await page.locator('.m2-cx button', { hasText: /^Annotate$/ }).first().click();
  await page.waitForTimeout(500);
  var b1 = await busyNow();
  await page.waitForTimeout(Math.max(0, 2000 - (Date.now() - at)));
  var b2 = await busyNow();
  var stuck = await page.evaluate(function () { var t = performance.now(); return new Promise(function (r) { setTimeout(function () { r(performance.now() - t); }, 50); }); });
  await page.waitForTimeout(Math.max(0, 6000 - (Date.now() - at)));
  var b3 = await busyNow();
  await page.waitForFunction(function (b) { return window.m2EditNow().text !== b; }, t0, { timeout: 30000 });
  await settle(page, 600);
  var b4 = await busyNow();
  ok('nothing said in the first second', !b1.said && !b1.line, JSON.stringify(b1));
  ok('from 1 s: what is read, for what, in the background, keep working; in a note by the pointer, the Edit window unmoved', b2.said === 'Reading name tables for Annotate in the background. You can keep working.' && b2.line === b2.said && !b2.fault && b2.h === b1.h, JSON.stringify([b1, b2]));
  ok('the page answers meanwhile (a 50 ms timer within 200 ms)', stuck < 200, String(stuck));
  ok('from 5 s: the tables counted', /^Reading name tables for Annotate in the background \(\d+ of \d+\)\. You can keep working\.$/.test(b3.said) && b3.line === b3.said, JSON.stringify(b3));
  ok('the result written, the line gone', (await now()) !== t0 && !b4.said && !b4.line, JSON.stringify(b4));
  await undo();
  var t1 = await now();
  await page.keyboard.press('Escape'); await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 600);
  await page.locator('.m2-cx button', { hasText: /^Annotate$/ }).first().click();
  var seen = '';
  for (var i = 0; i < 8; i++) { await page.waitForTimeout(250); var q = await busyNow(); seen = seen || q.said || q.line; }
  ok('second press, the tables in memory: nothing said, written', !seen && (await now()) !== t1, seen);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
