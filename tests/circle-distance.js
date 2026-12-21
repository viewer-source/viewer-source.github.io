// Equal distance from a circle (book/circle-distance.html), on a copy of the folate cycle (test-maps/kept-for-tests) with ATP and NAD+ into MTHFR's
// process (ATP 120 from the rail, NAD+ 20, both outside, off their radial lines) and ADP out of it, opened by Add map
// from file:
//   1. ADP dropped 3 px beyond ATP's gap, elsewhere round the circle: at ATP's gap, the gaps marked during the drag;
//   2. the same with Alt held: no snap, left 3 px beyond;
//   3. ADP dropped inside the circle 3 px short of NAD+'s gap: at that gap inside (a gap inside matches one outside);
//   4. ADP dropped 3 px beside its radial line and 3 px beyond ATP's gap: on the radial line, at ATP's gap.
// Nothing is saved (no token). No script error.
//   node tests/circle-distance.js [base address] [viewer folder: its editor served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var dataArg = process.argv.find(function (a) { return /^--data=/.test(a); }), data = dataArg ? dataArg.slice(7) : null;
if (!data) { console.error('--data=<the site\'s data, cloned> needed'); process.exit(2); }
(async function () {
  var src = fs.readFileSync(path.join(data, 'test-maps/kept-for-tests/circle-folate-cycle-distance.sbgn'), 'utf8');
  var add = '<glyph id="atp" class="simple chemical"><label text="ATP"/><bbox x="614.98" y="291.36" w="40" h="40"/></glyph>\n'
    + '<glyph id="nad" class="simple chemical"><label text="NAD+"/><bbox x="513.73" y="241.18" w="40" h="40"/></glyph>\n'
    + '<arc id="cnad" class="consumption" source="nad" target="p2.1"><start x="533.73" y="261.18"/><end x="467.435" y="347.979"/></arc>\n'
    + '<glyph id="adp" class="simple chemical"><label text="ADP"/><bbox x="620" y="520" w="40" h="40"/></glyph>\n'
    + '<arc id="catp" class="consumption" source="atp" target="p2.1"><start x="634.98" y="311.36"/><end x="467.435" y="347.979"/></arc>\n'
    + '<arc id="padp" class="production" source="p2.2" target="adp"><start x="467.435" y="387.979"/><end x="640" y="540"/></arc>\n';
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-distance-')), file = path.join(dir, 'distance-folate-test.sbgn');
  fs.writeFileSync(file, src.replace('</map>', add + '</map>'));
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
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('atp') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  // map units to the screen, from the circle's ring
  var M = await page.evaluate(function () {
    var c = window.m2EditCircles().filter(function (q) { return q.m.indexOf('p1') >= 0; })[0], r0 = document.querySelector('#m2-img [data-n="p1"]').getBoundingClientRect(), P = [r0.left + r0.width / 2, r0.top + r0.height / 2], best = null;
    document.querySelectorAll('#m2-edit-layer .m2-ed-ring').forEach(function (e) {
      var m = e.getScreenCTM(), r = m.a * +e.getAttribute('r'), x = m.a * +e.getAttribute('cx') + m.e, y = m.d * +e.getAttribute('cy') + m.f;
      var g = Math.abs(Math.hypot(P[0] - x, P[1] - y) - r);
      if (!best || g < best.g) best = { x: x, y: y, r: r, s: r / c.r, c: c, g: g };
    });
    return best;
  });
  var scr = function (p) { return [M.x + (p[0] - M.c.x) * M.s, M.y + (p[1] - M.c.y) * M.s]; };
  var C = [M.x, M.y];
  var cen = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var edText = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var box = async function (id) { var t = await edText(), m = new RegExp('<glyph id="' + id + '"[^>]*>(?:(?!</glyph>)[\\s\\S])*?<bbox x="([-\\d.]+)" y="([-\\d.]+)" w="([-\\d.]+)" h="([-\\d.]+)"').exec(t); return scr([+m[1] + m[3] / 2, +m[2] + m[4] / 2]); };   // a node's box centre, as the editor holds it
  var port = async function (id) { var t = await edText(), m = new RegExp('<port id="' + id.replace('.', '\\.') + '" x="([-\\d.]+)" y="([-\\d.]+)"').exec(t); return scr([+m[1], +m[2]]); };
  var unit = function (a, b) { var d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; };
  var off = function (p, u) { var v = [p[0] - C[0], p[1] - C[1]]; return Math.abs(v[0] * u[1] - v[1] * u[0]); };
  var on = function (u, far, side) { return [C[0] + u[0] * far - u[1] * side, C[1] + u[1] * far + u[0] * side]; };
  var drag = async function (from, to, alt) {
    if (alt) await page.keyboard.down('Alt');
    await page.mouse.move(from[0], from[1]); await page.mouse.down();
    for (var k = 1; k <= 20; k++) { await page.mouse.move(from[0] + (to[0] - from[0]) * k / 20, from[1] + (to[1] - from[1]) * k / 20); await settle(page, 25); }
    await settle(page, 250);
    var lines = await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-snapline').length; });
    await page.mouse.up();
    if (alt) await page.keyboard.up('Alt');
    await settle(page, 1200);
    return lines;
  };
  var click = async function (p) { await page.mouse.click(p[0], p[1]); await settle(page, 400); };
  var R = M.r, s = M.s, cm = [M.c.x, M.c.y], Rm = M.c.r;
  var mapC = async function (id) { var p = await box(id); return [M.c.x + (p[0] - M.x) / s, M.c.y + (p[1] - M.y) / s]; };
  var gap = async function (id) { var p = await mapC(id), d = Math.hypot(p[0] - cm[0], p[1] - cm[1]); return d > Rm ? d - 20 - Rm : Rm - d - 20; };
  var marks = 0;
  var drag2 = async function (from, to, alt) {
    if (alt) await page.keyboard.down('Alt');
    await page.mouse.move(from[0], from[1]); await page.mouse.down();
    for (var k = 1; k <= 20; k++) { await page.mouse.move(from[0] + (to[0] - from[0]) * k / 20, from[1] + (to[1] - from[1]) * k / 20); await settle(page, 25); }
    await settle(page, 250);
    marks = await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-mark').length; });
    await page.mouse.up();
    if (alt) await page.keyboard.up('Alt');
    await settle(page, 1200);
  };
  var dirOf = function (deg) { var a = deg * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
  var gA = await gap('atp'), gN = await gap('nad');
  ok('0. ATP and NAD+ at their gaps (' + gA.toFixed(1) + ', ' + gN.toFixed(1) + ')', Math.abs(gA - 120) < 1 && Math.abs(gN - 20) < 1);
  // 1. ADP to ATP's gap, elsewhere round the circle
  var a0 = await cen('adp');
  await click(a0);
  await drag2(a0, on(dirOf(62), R + (gA + 20) * s + 3, 0));
  var g1 = await gap('adp');
  ok('1. ADP at ATP\'s gap (' + g1.toFixed(2) + ' against ' + gA.toFixed(2) + '), marks shown (' + marks + ')', Math.abs(g1 - gA) < 0.3 && marks >= 2);
  // 2. Alt: no snap
  await drag2(await cen('adp'), on(dirOf(66), R + (gA + 20) * s + 3, 0), true);
  var g2 = await gap('adp');
  ok('2. Alt held: left beyond (' + g2.toFixed(2) + '), no marks (' + marks + ')', g2 - gA > 1.5 && marks === 0);
  // 3. inside, 3 px short of NAD+'s gap
  await drag2(await cen('adp'), on(dirOf(45), R - (gN + 20) * s + 3, 0));
  var p3 = await mapC('adp'), g3 = await gap('adp'), in3 = Math.hypot(p3[0] - cm[0], p3[1] - cm[1]) < Rm;
  ok('3. ADP inside at NAD+\'s gap (' + g3.toFixed(2) + ' against ' + gN.toFixed(2) + ')', in3 && Math.abs(g3 - gN) < 0.3);
  // 4. beside its radial line, beyond ATP's gap
  var tip = await port('p2.2'), uO = unit(C, tip);
  await drag2(await cen('adp'), on(uO, R + (gA + 20) * s + 3, 3));
  var p4 = await box('adp'), g4 = await gap('adp');
  ok('4. ADP on its radial line (' + off(p4, uO).toFixed(2) + ' px off), at ATP\'s gap (' + g4.toFixed(2) + '), marks ' + marks, off(p4, uO) < 1 && Math.abs(g4 - gA) < 0.3);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
