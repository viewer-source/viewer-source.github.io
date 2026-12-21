// A circle as a space (book/circles-spaces.md, rule 3): any node let go on a circle's ring joins it, also on a
// circle of two members joined by a line, whose line lies on the shorter way round and leaves the other stretch free.
// On test-maps/circles-forgiving/space-two-members.sbgn (the urea cycle, a second circle holding FH's process and
// malate only), opened by Add map from file:
//   1. the second circle's free stretch is drawn in edit mode (the ring was not drawn at all);
//   2. oxaloacetate, aspartate and GOT's process, each dragged onto the second circle's ring and let go, join it;
//   3. the first circle is unchanged.
// Nothing is saved (no token). No script error.
//   node tests/circle-space.js [base address] [viewer folder] --data=<clone of the site's data repository>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-drag-moves', 'off'); } catch (e) {} });
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  await OM.byFile(page, base, path.join(data, 'test-maps', 'circles-forgiving', 'space-two-members.sbgn'));
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('pARG') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  var L0 = await page.evaluate(function () { return window.m2EditCircles(); });
  var rings = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('#m2-edit-layer .m2-ed-ring'), function (c) { var m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r')]; }); });
  var R = rings[1];
  var gaps = await page.evaluate(function (R) {   // ring stretches drawn on the second circle: their points at its radius
    return Array.prototype.filter.call(document.querySelectorAll('#m2-edit-layer .m2-ed-ringgap'), function (p) {
      var m = p.getScreenCTM(), d = p.getAttribute('d') || '', q = /M([-\d.]+) ([-\d.]+)/.exec(d); if (!q) return false;
      var x = m.a * +q[1] + m.e, y = m.d * +q[2] + m.f; return Math.abs(Math.hypot(x - R[0], y - R[1]) - R[2]) < 2;
    }).length;
  }, R);
  ok('1. the second circle (two members) has its free stretch drawn (' + gaps + ')', gaps >= 1);
  var ids = ['oaa', 'asp', 'pGOT'];
  for (var id of ids) {
    var n = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id);
    var a = Math.atan2(n[1] - R[1], n[0] - R[0]) - 25 * Math.PI / 180, T = [R[0] + R[2] * Math.cos(a), R[1] + R[2] * Math.sin(a)];
    await page.mouse.click(n[0], n[1]); await settle(page, 300);
    await page.mouse.move(n[0], n[1]); await page.mouse.down();
    for (var k = 1; k <= 12; k++) { await page.mouse.move(n[0] + (T[0] - n[0]) * k / 12, n[1] + (T[1] - n[1]) * k / 12); await settle(page, 40); }
    await settle(page, 300); await page.mouse.up(); await settle(page, 1500);
    var L = await page.evaluate(function () { return window.m2EditCircles(); });
    ok('2. ' + id + ' let go on the second circle joins it', L[1] && L[1].m.indexOf(id) >= 0, JSON.stringify(L.map(function (c) { return c.m; })));
  }
  var L1 = await page.evaluate(function () { return window.m2EditCircles(); });
  ok('3. the first circle unchanged', JSON.stringify(L1[0]) === JSON.stringify(L0[0]), JSON.stringify(L1[0]));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
