// SBML with a layout in the editor, on the live demo (no token: nothing saved), for a hand-drawn kinetic model, a
// COPASI drawing, an SBML-qual model and a MINERVA export:
// 1. the Edit tab starts editing; the palette is not shown (layout only), but on a model that carries CellDesigner's own
//    annotation, which opens as a CellDesigner map;
// 2. a species selected and moved by the arrow keys: the file the editor would save differs from the file opened only
//    in numbers, and its glyph's position by the move;
// 3. Snap the whole map to the grid: the file still differs only in numbers (a point box put in for a reaction that had
//    none excepted), and undo gives the file back as it was opened;
// 4. no script error.
// The four files are the test set's (test-maps/sbml of the data repository), each added by Add map from file
// (lib/open-map.js), so no map of the site's list is asked for; the file opened is compared with the file on disk.
// What an SBML file from outside shows and says: tests/sbml-files.js.
//   node tests/sbml-live.js [base address] --data=<clone of the data repository>
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv.slice(2).filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var MAPS = ['sbml-ota2015', 'sbml-lipniacki2004', 'sbml-corral2021', 'sbml-glycolysis-cardiac'];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var strip = function (s) { return s.replace(/<([\w.-]+:)?boundingBox><([\w.-]+:)?position [^>]*\/><([\w.-]+:)?dimensions [^>]*\/><\/([\w.-]+:)?boundingBox>/g, '').replace(/-?\d+(\.\d+)?([eE][-+]?\d+)?/g, '#'); };
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : null; }); };
  await page.goto(base, { waitUntil: 'load' });
  for (var id of MAPS) {
    console.log('-- ' + id);
    var s = await OM.open(page, base, id);   // throws when the list shows another map
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 2500);
    var orig = fs.readFileSync(require('./lib/forge.js')(OM.dataDir(), OM.TESTSET[id]), 'utf8');
    if (!(await page.evaluate(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 60000 }).catch(function () {});
    var t0 = await now();
    ok('editing starts', !!t0);
    if (!t0) continue;
    ok('the file opened is the file on disk (or, where something is drawn left of or above 0, shifted out of it: numbers only)', t0 === orig || strip(t0) === strip(orig), t0 === orig ? '' : 'shifted');
    var pal = await page.evaluate(function () { var p = document.querySelector('#m2-editwin [data-make]'); return !!p && !!p.offsetParent; });
    if (s.format === 'CellDesigner') ok('a CellDesigner map: its palette shown', pal);
    else ok('no palette (layout only)', !pal);
    // a species: a node whose group is drawn, in view
    var P = await page.$$eval('#m2-img [data-n]', function (l) {
      for (var g of l) { var r = g.getBoundingClientRect(); if (r.width > 20 && r.width < 200 && r.left > 300 && r.right < 1350 && r.top > 120 && r.bottom < 850) return [r.left + r.width / 2, r.top + r.height / 2]; }
      return null;
    });
    ok('a node in view', !!P);
    if (P) {
      await page.mouse.click(P[0], P[1]); await settle(page, 400);
      for (var k = 0; k < 5; k++) await page.keyboard.press('ArrowRight');
      await settle(page, 1500);
      var t1 = await now();
      ok('moved by the keys: the file changed', t1 && t1 !== t0);
      ok('only in numbers', t1 && strip(t1) === strip(t0));
    }
    await page.click('#m2-ed-tidy-grid'); await settle(page, 3000);
    var t2 = await now();
    ok('Snap the whole map to the grid: the file changed', t2 && t2 !== t0);
    ok('only in numbers', t2 && strip(t2) === strip(t0));
    for (var u = 0; u < 4; u++) { await page.keyboard.press('Control+z'); await settle(page, 700); }
    ok('undone: the file as opened', (await now()) === t0);
    await page.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(page, 800);
  }
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all right');
  process.exit(bad ? 1 : 0);
})();
