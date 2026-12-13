// A circle's own lines and a member slid alone, on the urea cycle on a circle (the test set's circle-urea-cycle-sbgn:
// eight members, the processes level or upright), opened by Add map from file, Settings as a new browser has them (Circles and Process on its line ticked), Drag selects an area ticked:
//   1. an area dragged over the line from ARG1's process to ornithine (a line of the circle, its points kept for other
//      tools) selects none of its points: no bend point marks drawn (core.js bendLocks, as a click);
//   2. ARG1's process dragged along the circle towards ornithine and dropped there, away from the four level or upright
//      places: still a member of the circle, its square turned as during the drag, its ends on the circle, its line to
//      ornithine laid along the circle (circles.js dropped: the circle the drag held it on keeps it).
// Nothing is saved (no token). No script error.
//   node tests/circle-drop.js [base address] [viewer folder: its editor served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-drag-moves', 'off'); } catch (e) {} });   // Drag selects an area
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  await OM.open(page, base, 'circle-urea-cycle-sbgn');
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('pARG') >= 0; }, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  var onLine = function (k) { return page.evaluate(function (k) {   // a point on line a8 (pARG to ornithine) on screen, at k of its length
    var p = document.querySelector('#m2-img [data-e="a8"] path'), q = p.getPointAtLength(p.getTotalLength() * k), m = p.getScreenCTM();
    return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; }, k); };
  // 1. an area over the circle line
  var P = await onLine(0.5);
  await page.mouse.move(P[0] - 60, P[1] - 50); await page.mouse.down();
  for (var k = 1; k <= 10; k++) { await page.mouse.move(P[0] - 60 + k * 10, P[1] - 50 + k * 9); await page.waitForTimeout(30); }
  await page.mouse.up(); await page.waitForTimeout(800);
  var marks = await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-bend').length; });
  ok('1. an area over a circle line: no bend point of it selected (' + marks + ' marks)', marks === 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 2. ARG1's process slid along the circle and dropped
  var ring = await page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r')]; });
  var n = await page.evaluate(function () { var r = document.querySelector('#m2-img [data-n="pARG"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  var at = function (d) { return [ring[0] + ring[2] * Math.cos(d * Math.PI / 180), ring[1] + ring[2] * Math.sin(d * Math.PI / 180)]; };
  await page.mouse.click(n[0], n[1]); await page.waitForTimeout(500);
  await page.mouse.move(n[0], n[1]); await page.mouse.down(); await page.mouse.move(n[0] + 1, n[1] - 3); await page.mouse.move(n[0] + 2, n[1] - 6);
  for (var d = 180; d <= 208; d += 2) { var q = at(d); await page.mouse.move(q[0], q[1]); await page.waitForTimeout(40); }
  await page.waitForTimeout(300);
  var during = await page.evaluate(function () { var t = Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n="pARG"]'), function (x) { return x.getAttribute('transform') || ''; }).join(' '), m = /rotate\(([-\d.]+)/.exec(t); return m ? +m[1] : 0; });   // the drag's pose: the node's group turned (live.js)
  await page.mouse.up(); await page.waitForTimeout(2000);
  var c = (await page.evaluate(function () { return window.m2EditCircles(); }))[0];
  ok('2. dropped away from the four places: still a member', c.m.indexOf('pARG') >= 0, JSON.stringify(c.m));
  var t = await page.evaluate(function () { return window.m2EditNow().text; });
  var g = /<glyph id="pARG"[\s\S]*?<\/glyph>/.exec(t)[0], bb = /<bbox x="([-\d.]+)" y="([-\d.]+)" w="([-\d.]+)" h="([-\d.]+)"/.exec(g).slice(1).map(Number);
  var ports = [], re = /<port id="[^"]*" x="([-\d.]+)" y="([-\d.]+)"/g, m;
  while ((m = re.exec(g))) ports.push([+m[1], +m[2]]);
  var off = function (p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r); };
  var ce = [bb[0] + bb[2] / 2, bb[1] + bb[3] / 2], ang = Math.atan2(ce[1] - c.y, ce[0] - c.x) * 180 / Math.PI;
  ok('2. its centre where the drag took it, away from the four places (' + ang.toFixed(1) + ' degrees)', Math.abs(Math.abs(ang) - 180) > 5 && Math.abs(Math.abs(ang) - 90) > 5);
  ok('2. its ends on the circle', ports.length === 2 && ports.every(function (p) { return off(p) <= 2; }), JSON.stringify(ports.map(off)));
  var after = await page.evaluate(function () { var t = document.querySelector('#m2-img [data-n="pARG"] g[transform^="rotate"]'), m = t && /rotate\(([-\d.]+)/.exec(t.getAttribute('transform')); return m ? +m[1] : 0; });
  ok('2. its square turned as during the drag (' + during.toFixed(1) + ', ' + after.toFixed(1) + ')', Math.abs(after) > 5 && Math.abs(after - during) < 1.5);
  var C = await page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r')]; });
  var worst = 0;
  for (var s = 0.1; s <= 0.9001; s += 0.1) { var w = await onLine(s); worst = Math.max(worst, Math.abs(Math.hypot(w[0] - C[0], w[1] - C[1]) - C[2])); }
  ok('2. its line to ornithine along the circle (' + worst.toFixed(2) + ' px off)', worst <= 1);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
