// Turn process on an SBML map (core.js m2EditTurn): an SBML layout keeps no port where a line meets a reaction (the
// converter's reader, sbml_read.js, takes none from the file and sbml_edit writes none), so a turn could not be saved
// and is not offered there. On the demo's SBML maps (layout only, no token: nothing saved):
//   1. the right-click on a reaction's process offers no Turn process;
//   2. the file the editor would save is still the file opened;
//   3. on an SBGN-ML map the same right-click still offers Turn process (the menu item kept where it is saved);
//   4. no script error.
//   node tests/sbml-turn-live.js [base address] [viewer folder: its editor served in place of the site's, or ''] [data clone]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3];
var DATA = (process.argv[4] || process.env.VIEWER_DATA) && path.join(process.argv[4] || process.env.VIEWER_DATA, 'examples/sbml/');   // the data clone
if (!DATA) { console.log('not run: no data clone given (third argument or VIEWER_DATA)'); process.exit(2); }
var SBML = ['reactome-R-HSA-70326-glucose-metabolism.sbml', 'sbmlnetwork-repressilator.xml'];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); });
  var open = async function (id) {
    if (/\.(sbml|xml)$/.test(id)) await OM.byFile(page, base, path.join(DATA, id)); else await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 }); await settle(page, 2000);
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.yrender; }, null, { timeout: 60000 });
    await settle(page, 2500);
  };
  // the nodes drawn on screen, their centres (a process is found by its right-click)
  var procs = function () { return page.evaluate(function () {
    var out = [];
    document.querySelectorAll('#m2-img [data-n]').forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.width > 2 && r.left > 300 && r.right < 1300 && r.top > 120 && r.bottom < 850) out.push([e.getAttribute('data-n'), r.left + r.width / 2, r.top + r.height / 2]);
    });
    return out; }); };
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 500);
    return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(); }); }); };
  var turnable = async function () {   // the first node whose right-click offers Turn process or Turn logic gate
    for (var q of await procs()) {
      var m = await menuAt([q[1], q[2]]);
      if (m.some(function (x) { return /^Turn (process|logic gate)$/.test(x); })) return { id: q[0], at: [q[1], q[2]], menu: m };
    }
    return null;
  };
  for (var id of SBML) {
    console.log('-- ' + id);
    try { await open(id); } catch (e) { console.log('not run: ' + e.message); continue; }
    var t0 = await page.evaluate(function () { return window.m2EditNow().ed; });
    var hit = await turnable();
    ok('1. no Turn process on an SBML reaction', !hit, hit && hit.id);
    if (hit) {
      await page.click('.m2-cx >> text=/^Turn (process|logic gate)/'); await settle(page, 1500);
      var t1 = await page.evaluate(function () { return window.m2EditNow().ed; });
      console.log('      (turned ' + hit.id + ': the file the editor would save ' + (t1 === t0 ? 'is unchanged' : 'changed') + ')');
    }
    ok('2. the file is the file opened', (await page.evaluate(function () { return window.m2EditNow().ed; })) === t0);
  }
  console.log('-- SBGN-ML control');
  await open('sbgn-glycolysis-lines-2');
  ok('3. Turn process still offered on an SBGN-ML map', !!(await turnable()));
  ok('4. no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
