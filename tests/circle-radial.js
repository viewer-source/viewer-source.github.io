// Radial guides on a circle (book/radial-guides.html), on a copy of the folate cycle with ATP into MTHFR's process and
// ADP out of it, opened by Add map from file:
//   1. MTHFR (catalysis of a process on the circle) dropped 3 px beside the radial line through the process's centre:
//      on that line after the drop, a grey line shown during the drag, running from 60 px on screen past the process
//      toward the circle's centre (never past it) to 20 px on screen past the node's edge;
//   2. the same with Alt held: no snap, left 3 px off;
//   3. ATP (consumption into the process's antenna tip) dropped 3 px beside the radial line through that tip: on it;
//   4. ADP dropped 3 px from ATP's mirror across the process's radial line: on the mirror, the same distance from the
//      process's centre as ATP;
//   5. a bend point made on SHMT1's catalysis line and dropped 3 px beside the radial line through SHMT1's process: on it;
//   6. zoomed in, MTHFR dragged onto its radial line again: the guide's inner end 50 px on screen past the process,
//      short of the centre.
// Nothing is saved (no token). No script error.
//   node tests/circle-radial.js [base address] [viewer folder: its editor served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var dataArg = process.argv.find(function (a) { return /^--data=/.test(a); }), data = dataArg ? dataArg.slice(7) : null;
if (!data) { console.error('--data=<the site\'s data, cloned> needed'); process.exit(2); }
(async function () {
  var src = fs.readFileSync(path.join(data, 'maps/circle-folate-cycle.sbgn'), 'utf8');
  var add = '<glyph id="atp" class="simple chemical"><label text="ATP"/><bbox x="600" y="250" w="40" h="40"/></glyph>\n'
    + '<glyph id="adp" class="simple chemical"><label text="ADP"/><bbox x="620" y="520" w="40" h="40"/></glyph>\n'
    + '<arc id="catp" class="consumption" source="atp" target="p2.1"><start x="620" y="270"/><end x="467.435" y="347.979"/></arc>\n'
    + '<arc id="padp" class="production" source="p2.2" target="adp"><start x="467.435" y="387.979"/><end x="640" y="540"/></arc>\n';
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'radial-')), file = path.join(dir, 'radial-folate-test.sbgn');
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
  var where = function () { return page.evaluate(function () {
    var c = window.m2EditCircles().filter(function (q) { return q.m.indexOf('p1') >= 0; })[0], r0 = document.querySelector('#m2-img [data-n="p1"]').getBoundingClientRect(), P = [r0.left + r0.width / 2, r0.top + r0.height / 2], best = null;
    document.querySelectorAll('#m2-edit-layer .m2-ed-ring').forEach(function (e) {
      var m = e.getScreenCTM(), r = m.a * +e.getAttribute('r'), x = m.a * +e.getAttribute('cx') + m.e, y = m.d * +e.getAttribute('cy') + m.f;
      var g = Math.abs(Math.hypot(P[0] - x, P[1] - y) - r);
      if (!best || g < best.g) best = { x: x, y: y, r: r, s: r / c.r, c: c, g: g };
    });
    return best;
  }); };
  var M = await where();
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
    var lines = await page.evaluate(function () {
      var out = [];
      document.querySelectorAll('#m2-edit-layer .m2-ed-snapline').forEach(function (e) {   // each path's two ends on the screen
        var m = e.getScreenCTM(), L = e.getTotalLength(), a = e.getPointAtLength(0), b = e.getPointAtLength(L);
        out.push([[m.a * a.x + m.c * a.y + m.e, m.b * a.x + m.d * a.y + m.f], [m.a * b.x + m.c * b.y + m.e, m.b * b.x + m.d * b.y + m.f]]);
      });
      return out;
    });
    seen = lines;
    await page.mouse.up();
    if (alt) await page.keyboard.up('Alt');
    await settle(page, 1200);
    return lines;
  };
  var seen = [];
  var click = async function (p) { await page.mouse.click(p[0], p[1]); await settle(page, 400); };
  var R = M.r;
  // 1. MTHFR onto the process's radial line
  var p2 = await box('p2'), u2 = unit(C, p2), m0 = await cen('mthfr');
  await click(m0);
  var t1 = on(u2, R + 90, 3 / 1);
  var shown = await drag(m0, t1);
  var m1 = await box('mthfr');
  ok('1. MTHFR on the radial line through its process (' + off(m1, u2).toFixed(2) + ' px off), a guide shown (' + shown.length + ')', off(m1, u2) < 1 && shown.length > 0);
  // the radial guide: the line along u2; its inner end 60 px on screen past the process's centre toward the circle's
  // centre (never past it), its outer end 20 px on screen past the node's edge (its half size along u2, from its box)
  var half = await (async function (id) { var t = await edText(), m = new RegExp('<glyph id="' + id + '"[^>]*>(?:(?!</glyph>)[\\s\\S])*?<bbox x="([-\\d.]+)" y="([-\\d.]+)" w="([-\\d.]+)" h="([-\\d.]+)"').exec(t); return (Math.abs(u2[0]) * m[3] / 2 + Math.abs(u2[1]) * m[4] / 2) * M.s; })('mthfr');
  var sp = seen.filter(function (g) { return off(g[0], u2) < 1.5 && off(g[1], u2) < 1.5; })[0];
  var dist = function (p) { return (p[0] - C[0]) * u2[0] + (p[1] - C[1]) * u2[1]; };
  var lo = sp ? Math.min(dist(sp[0]), dist(sp[1])) : 0, hi = sp ? Math.max(dist(sp[0]), dist(sp[1])) : 0, mf = dist(m1), pf = dist(p2);
  ok('1b. the radial guide reaches 50 px past the process toward the centre (' + (pf - lo).toFixed(1) + ' px, the process ' + pf.toFixed(1) + ' px from the centre), runs ' + (hi - mf).toFixed(1) + ' px past MTHFR (' + half.toFixed(1) + ' px to its edge, then 20)',
    sp && Math.abs(lo - Math.max(0, pf - 50)) < 2 && Math.abs(hi - mf - half - 20) < 2);
  // 2. Alt: no snap
  var t2 = on(u2, R + 120, 3);
  await drag(await cen('mthfr'), t2, true);
  var m2 = await box('mthfr');
  ok('2. Alt held: left off the line (' + off(m2, u2).toFixed(2) + ' px)', off(m2, u2) > 2);
  // 3. ATP onto the radial line through the antenna tip it joins
  var tipIn = await port('p2.1'), uIn = unit(C, tipIn), a0 = await cen('atp');
  await click(a0);
  await drag(a0, on(uIn, R + 80, 3));
  var a1 = await box('atp');
  ok('3. ATP on the radial line through its tip (' + off(a1, uIn).toFixed(2) + ' px off)', off(a1, uIn) < 1);
  // 4. ADP onto ATP's mirror across the process's radial line
  p2 = await box('p2'); u2 = unit(C, p2);
  var v = [a1[0] - C[0], a1[1] - C[1]], al = v[0] * u2[0] + v[1] * u2[1], mir = [C[0] + 2 * al * u2[0] - v[0], C[1] + 2 * al * u2[1] - v[1]];
  var d0 = await cen('adp');
  await click(d0);
  await drag(d0, [mir[0] + 2, mir[1] - 2]);
  var d1 = await box('adp'), g = Math.hypot(d1[0] - mir[0], d1[1] - mir[1]);
  var da = Math.hypot(a1[0] - p2[0], a1[1] - p2[1]), dd = Math.hypot(d1[0] - p2[0], d1[1] - p2[1]);
  ok('4. ADP on ATP\'s mirror (' + g.toFixed(2) + ' px off), the same distance from the process (' + da.toFixed(1) + ', ' + dd.toFixed(1) + ')', g < 1 && Math.abs(da - dd) < 1);
  // 5. a bend point on SHMT1's catalysis line, onto the radial line through its process
  var p1 = await box('p1'), u1 = unit(C, p1), s0 = await cen('shmt'), mid = [(s0[0] + p1[0]) / 2, (s0[1] + p1[1]) / 2];
  await page.keyboard.press('Escape');
  await click(mid);
  var tb = on(u1, R + 40, 3);
  await drag(mid, tb);
  var t = await edText(), mk = /<arc id="k0"[\s\S]*?<\/arc>/.exec(t)[0], nx = /<next x="([-\d.]+)" y="([-\d.]+)"/.exec(mk);
  var bp = nx ? scr([+nx[1], +nx[2]]) : null;
  ok('5. a bend point on the radial line through SHMT1\'s process' + (bp ? ' (' + off(bp, u1).toFixed(2) + ' px off)' : ' (no bend point made)'), bp && off(bp, u1) < 1);
  // 6. zoomed in, the process more than 50 px on screen from the centre: the guide's inner end 50 px past it, short of the centre
  await page.keyboard.press('Escape'); await settle(page, 300);
  for (var zw = 0; zw < 3; zw++) { await page.mouse.move(C[0], C[1]); await page.keyboard.down('Control'); await page.mouse.wheel(0, -200); await page.keyboard.up('Control'); await settle(page, 300); }
  M = await where(); C = [M.x, M.y]; R = M.r;
  p2 = await box('p2'); u2 = unit(C, p2);
  var m6 = await cen('mthfr');
  await click(m6);
  await drag(m6, on(u2, Math.hypot(m6[0] - C[0], m6[1] - C[1]) + 15, 3));
  var m6b = await box('mthfr'), sp6 = seen.filter(function (g) { return off(g[0], u2) < 1.5 && off(g[1], u2) < 1.5; })[0];
  var lo6 = sp6 ? Math.min(dist(sp6[0]), dist(sp6[1])) : 0, pf6 = dist(p2);
  ok('6. zoomed in (the process ' + pf6.toFixed(0) + ' px from the centre): MTHFR on the line, the guide 50 px past the process (' + (pf6 - lo6).toFixed(1) + ' px)',
    pf6 > 130 && off(m6b, u2) < 1 && sp6 && Math.abs(pf6 - lo6 - 50) < 2, JSON.stringify([pf6, lo6, off(m6b, u2)]));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
