// A radial guide for a node held on a second circle (book/radial-guides.html): on a copy of the citric acid cycle
// (proposal-citric-acid-cycle: the steps on the main circle, their side molecules on a wider dashed ring round it),
// opened by Add map from file, NAD+ of isocitrate dehydrogenase slid along its own ring:
//   1. dropped 3 px along the ring beside where the radial line through the step's input tip crosses it: on that
//      crossing after the drop, still on its ring, the radial line shown during the drag;
//   2. the same with Alt held: no snap, left 3 px along;
//   3. dropped 25 px along the ring from the crossing: not caught, left where it was put.
// Nothing is saved (no token). No script error.
//   node tests/circle-ring-radial.js [base address] [viewer folder: its editor served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var dataArg = process.argv.find(function (a) { return /^--data=/.test(a); }), data = dataArg ? dataArg.slice(7) : null;
if (!data) { console.error('--data=<the site\'s data, cloned> needed'); process.exit(2); }
(async function () {
  var src = fs.readFileSync(path.join(data, 'maps/proposal-citric-acid-cycle.sbgn'), 'utf8');
  // CO2 of the same step sits on NAD+'s ring 24 units past the crossing, leaving NAD+ no room there (the slide rightly
  // held at CO2): in this copy it is moved 130 units back along the ring, so the crossing is free
  var co2 = /(<glyph id="co2a"[^>]*>[\s\S]*?<bbox )x="1149.5518" y="530.9266"/;
  if (!co2.test(src)) throw new Error('CO2 (co2a) not where this test expects it in proposal-citric-acid-cycle.sbgn');
  src = src.replace(co2, '$1x="1065.22" y="403.56"');
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ring-radial-')), file = path.join(dir, 'ring-radial-test.sbgn');
  fs.writeFileSync(file, src);
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-drag-moves', 'off'); } catch (e) {} });
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  await OM.byFile(page, base, file);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('nad1') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  // map units to the screen, from the main circle's ring (the two rings share their centre)
  var M = await page.evaluate(function () {
    var c = window.m2EditCircles().filter(function (q) { return q.m.indexOf('p1') >= 0; })[0], r0 = document.querySelector('#m2-img [data-n="p1"]').getBoundingClientRect(), P = [r0.left + r0.width / 2, r0.top + r0.height / 2], best = null;
    document.querySelectorAll('#m2-edit-layer .m2-ed-ring').forEach(function (e) {
      var m = e.getScreenCTM(), r = m.a * +e.getAttribute('r'), x = m.a * +e.getAttribute('cx') + m.e, y = m.d * +e.getAttribute('cy') + m.f;
      var g = Math.abs(Math.hypot(P[0] - x, P[1] - y) - r);
      if (!best || g < best.g) best = { x: x, y: y, r: r, s: r / c.r, c: c, g: g };
    });
    return best;
  });
  var outer = await page.evaluate(function () { return window.m2EditCircles().filter(function (q) { return q.m.indexOf('nad1') >= 0; })[0]; });
  var scr = function (p) { return [M.x + (p[0] - M.c.x) * M.s, M.y + (p[1] - M.c.y) * M.s]; };
  var C = [M.x, M.y], R2 = outer.r * M.s;
  var edText = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var box = async function (id) { var t = await edText(), m = new RegExp('<glyph id="' + id + '"[^>]*>(?:(?!</glyph>)[\\s\\S])*?<bbox x="([-\\d.]+)" y="([-\\d.]+)" w="([-\\d.]+)" h="([-\\d.]+)"').exec(t); return scr([+m[1] + m[3] / 2, +m[2] + m[4] / 2]); };
  var port = async function (id) { var t = await edText(), m = new RegExp('<port id="' + id.replace('.', '\\.') + '" x="([-\\d.]+)" y="([-\\d.]+)"').exec(t); return scr([+m[1], +m[2]]); };
  var ang = function (p) { return Math.atan2(p[1] - C[1], p[0] - C[0]); };
  var onRing = function (a) { return [C[0] + R2 * Math.cos(a), C[1] + R2 * Math.sin(a)]; };
  var along = function (p, a) { return Math.atan2(Math.sin(ang(p) - a), Math.cos(ang(p) - a)) * R2; };   // screen px along the ring from angle a
  var radius = function (p) { return Math.hypot(p[0] - C[0], p[1] - C[1]); };
  var off = function (p, u) { var v = [p[0] - C[0], p[1] - C[1]]; return Math.abs(v[0] * u[1] - v[1] * u[0]); };
  var drag = async function (from, to, alt, via) {   // via: a point passed first, so a short move still starts the drag
    if (alt) await page.keyboard.down('Alt');
    await page.mouse.move(from[0], from[1]); await page.mouse.down();
    if (via) { for (var j = 1; j <= 10; j++) { await page.mouse.move(from[0] + (via[0] - from[0]) * j / 10, from[1] + (via[1] - from[1]) * j / 10); await settle(page, 25); } from = via; }
    for (var k = 1; k <= 20; k++) { await page.mouse.move(from[0] + (to[0] - from[0]) * k / 20, from[1] + (to[1] - from[1]) * k / 20); await settle(page, 25); }
    await settle(page, 250);
    var lines = await page.evaluate(function () {
      var out = [];
      document.querySelectorAll('#m2-edit-layer .m2-ed-snapline').forEach(function (e) {
        var m = e.getScreenCTM(), L = e.getTotalLength(), a = e.getPointAtLength(0), b = e.getPointAtLength(L);
        out.push([[m.a * a.x + m.c * a.y + m.e, m.b * a.x + m.d * a.y + m.f], [m.a * b.x + m.c * b.y + m.e, m.b * b.x + m.d * b.y + m.f]]);
      });
      return out;
    });
    await page.mouse.up();
    if (alt) await page.keyboard.up('Alt');
    await settle(page, 1200);
    return lines;
  };
  var cen = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var click = async function (p) { await page.mouse.click(p[0], p[1]); await settle(page, 400); };
  var tip = await port('p2.1'), aX = ang(tip), uX = [Math.cos(aX), Math.sin(aX)];
  var start = await box('nad1');
  console.log('NAD+ starts ' + along(start, aX).toFixed(1) + ' px along its ring from the crossing');
  // 1. onto the crossing
  await click(start);
  var shown = await drag(start, onRing(aX - 3 / R2));
  var n1 = await box('nad1'), rad = shown.filter(function (g) { return off(g[0], uX) < 1.5 && off(g[1], uX) < 1.5; });
  ok('1. NAD+ on the crossing (' + along(n1, aX).toFixed(2) + ' px along), on its ring (' + (radius(n1) - R2).toFixed(2) + ' px off), the radial line shown (' + rad.length + ')',
    Math.abs(along(n1, aX)) < 1 && Math.abs(radius(n1) - R2) < 1 && rad.length > 0);
  // 2. Alt: no snap
  await page.keyboard.press('Escape'); await settle(page, 300);
  await click(await cen('nad1'));
  await drag(n1, onRing(aX + 3 / R2), true, onRing(aX + 15 / R2));
  var n2 = await box('nad1');
  ok('2. Alt held: left 3 px along (' + along(n2, aX).toFixed(2) + ')', Math.abs(along(n2, aX)) > 2);
  // 3. far: not caught
  await page.keyboard.press('Escape'); await settle(page, 300);
  await click(n2);
  await drag(n2, onRing(aX - 25 / R2));
  var n3 = await box('nad1');
  ok('3. 25 px along: not caught (' + along(n3, aX).toFixed(2) + ')', Math.abs(along(n3, aX)) > 15);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
