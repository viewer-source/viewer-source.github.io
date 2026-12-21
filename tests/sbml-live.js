// SBML with a layout in the editor, on the live demo (no token: nothing saved), for a hand-drawn kinetic model, a
// COPASI drawing, an SBML-qual model and a MINERVA export:
// 1. the Edit tab starts editing; the palette is not shown (layout only);
// 2. a species selected and moved by the arrow keys: the file the editor would save differs from the file opened only
//    in numbers, and its glyph's position by the move;
// 3. Snap the whole map to the grid: the file still differs only in numbers (a point box put in for a reaction that had
//    none excepted), and undo gives the file back as it was opened;
// 4. no script error.
// The maps of the group SBML test files (the data repository's test-maps/sbml, the build's sbml_group.py), drawn only
// on a site with publish: all (build.py: the groups of test-maps are not drawn otherwise, as on the demo today); a map
// not listed is not tested (an address of a map not listed opens another map). Where they are not listed (the demo),
// the demo's own groups SBML with a layout and SBML without a layout (examples/ of the data repository) are tested in their place: a
// COPASI drawing, SBMLNetwork's repressilator, a MAPK cascade kept by PathwayDesigner and a model drawn by the first
// layout; neither listed: the test says so and stops with exit 2.
// SBML files added by Add map from file, as a person outside brings them: tests/sbml-files.js, which needs no build.
//   node tests/sbml-live.js [base address]
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv[2] || 'https://viewer-source.github.io/';
var MAPS = ['sbml-biomodels-biomd0000000899-ota2015', 'sbml-biomodels-biomd0000000786-lipniacki2004',
  'sbml-biomodels-model2101150001-corral2021', 'sbml-minerva-glycolysis-cardiac'];
var DEMO = ['sbml-biomodels-biomd0000000965-lebeau1999', 'sbml-sbmlnetwork-repressilator', 'sbml-pathwaydesigner-kholodenko2000-mapk',
  'sbml-first-biomodels-biomd0000000012-elowitz2000'];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var strip = function (s) { return s.replace(/<([\w.-]+:)?boundingBox><([\w.-]+:)?position [^>]*\/><([\w.-]+:)?dimensions [^>]*\/><\/([\w.-]+:)?boundingBox>/g, '').replace(/-?\d+(\.\d+)?([eE][-+]?\d+)?/g, '#'); };
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : null; }); };
  await page.goto(base, { waitUntil: 'load' });
  var listed = await page.evaluate(function () { return fetch('/index.json?r=' + Math.random()).then(function (r) { return r.json(); }).then(function (l) { return l.map(function (x) { return x.id; }); }); });
  var gone = MAPS.filter(function (id) { return listed.indexOf(id) < 0; });
  if (gone.length && DEMO.every(function (id) { return listed.indexOf(id) >= 0; })) { MAPS = DEMO; gone = []; console.log('the demo\'s SBML groups'); }
  if (gone.length) {
    console.log('not run: not listed on ' + base + ' (the group SBML is drawn only with publish: all): ' + gone.join(', '));
    await b.close(); process.exit(2);
  }
  for (var id of MAPS) {
    console.log('-- ' + id);
    await OM.byAddress(page, base, id);   // throws when the list shows another map
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 2500);
    var orig = await page.evaluate(function (id) {   // the file the site publishes for the map, from its entry
      return fetch('/index.json?r=' + Math.random()).then(function (r) { return r.json(); }).then(function (l) {
        var m = l.find(function (x) { return x.id === id; });
        return m ? fetch(m.downloads[0].url).then(function (r) { return r.text(); }) : null;
      });
    }, id);
    if (!(await page.evaluate(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 60000 }).catch(function () {});
    var t0 = await now();
    ok('editing starts', !!t0);
    if (!t0) continue;
    if (orig) ok('the file opened is the file published (or, where something is drawn left of or above 0, shifted out of it: numbers only)', t0 === orig || strip(t0) === strip(orig), t0 === orig ? '' : 'shifted');
    ok('no palette (layout only)', await page.evaluate(function () { var p = document.querySelector('#m2-editwin [data-make]'); return !p || !p.offsetParent; }));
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
    // a map drawn by the first layout is on the grid already (its last step is Snap): Snap puts the species moved by the
    // keys back on its grid point, the file as opened
    if (/^sbml-first-/.test(id)) ok('Snap the whole map to the grid: the moved species back on its grid point, the file as opened', t2 === t0);
    else ok('Snap the whole map to the grid: the file changed', t2 && t2 !== t0);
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
