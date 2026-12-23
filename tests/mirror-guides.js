// Mirror guides around any process and the same place as in the next reaction (book/mirror-guides.md), opened by Add
// map from file:
//   on a copy of the urea cycle demo (circle-urea-cycle.sbgn):
//   1. HCO3- dragged 2 units beside Pi's mirror across CPS1's cross axis (a level process off the circle): x on the
//      mirror, the guide's kind mirror1, though 2 ATP's centre line is 4 units off;
//   1b. the equal distances from CPS1 to Pi and to HCO3- marked, as the equal gaps; 1c. Pi at both its mirrors: four marks,
//      the nearest partner a direction (HCO3- across, 2 ADP below);
//   2. 2 ATP dragged 2 units beside HCO3-'s mirror across CPS1's main axis: y on it, kind mirror2;
//   3. a real drag of HCO3- to the same place: on the mirror after the drop, a grey line shown during the drag;
//   4. the same drag with Alt held: left where dropped;
//   5. (10. with its line bent) H2O dragged near urea's mirror around ARG1 (a process on the circle): on the mirror (crossing of both lines), the
//      same distance from the process as urea, not taken by the rail's equal gap; dropped under 4 px from where it was
//      pressed after going out 40 px, a drag, not a second click;
//   5b. (10b.) while held there, the equal distances from ARG1 to urea and to H2O marked (two marks: the mirror line lies
//      inside H2O at the full mirror and shows nothing);
//   13. Circle grid on (Grid size 16, Snap on), urea moved off its ring: H2O dropped near urea's mirror stays on it, as
//      far from ARG1 as urea, not on the mirror line's crossing with the nearest ring; the two marks shown;
//   on a made-up process turned 45 degrees with a side input S:
//   14. T, its side output, 2 units beside S's mirror across the cross axis: onto it, kind mirror-turned, the equal
//      distances from the process to S and to T marked (four marks: along the main axis and off it);
//   on a made-up line of three reactions drawn top to bottom (the middle one with no side participant) and a process
//   beside it, joined through a molecule of the line but not on it:
//   6. ATP of the third reaction 2 units from ATP of the first one's place along the line: y snapped, kind next;
//   7. ADP of the third the same from ADP of the first;
//   8. ATP of the third where the process beside the line would put it: no guide of kind next;
//   9. the side participant of the process beside the line: no guide of kind next (its process is on no line);
//   on a copy of the urea cycle with its processes on their lines (test-maps/circles-forgiving/random-proposal-urea-cycle.sbgn), GOT and its turned process:
//   11. GOT 2 units beside the line square to the process's line through its centre: onto it, kind axis-turned;
//   12. a real drag of GOT to the same place: on that line after the drop, a guide shown during the drag;
// Nothing is saved (no token). No script error.
//   node tests/mirror-guides.js [base address] [viewer folder: its editor served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var dataArg = process.argv.find(function (a) { return /^--data=/.test(a); }), data = dataArg ? dataArg.slice(7) : null;
if (!data) { console.error('--data=<the site\'s data, cloned> needed'); process.exit(2); }
var bad = 0, errs = [];
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var glyph = function (id, cls, text, cx, cy, w, h, extra) {
  return '<glyph id="' + id + '" class="' + cls + '"' + (extra || '') + '>' + (text ? '<label text="' + text + '"/>' : '')
    + '<bbox x="' + (cx - w / 2) + '" y="' + (cy - h / 2) + '" w="' + w + '" h="' + h + '"/>';
};
var mol = function (id, text, cx, cy) { return glyph(id, 'simple chemical', text, cx, cy, 40, 40) + '</glyph>\n'; };
var proc = function (id, cx, cy, vert) {
  return glyph(id, 'process', '', cx, cy, 20, 20, ' orientation="' + (vert ? 'vertical' : 'horizontal') + '"')
    + '<port id="' + id + '.1" x="' + (vert ? cx : cx - 20) + '" y="' + (vert ? cy - 20 : cy) + '"/>'
    + '<port id="' + id + '.2" x="' + (vert ? cx : cx + 20) + '" y="' + (vert ? cy + 20 : cy) + '"/></glyph>\n';
};
var arc = function (id, cls, s, t) { return '<arc id="' + id + '" class="' + cls + '" source="' + s + '" target="' + t + '"><start x="0" y="0"/><end x="0" y="0"/></arc>\n'; };
function lineMap() {   // three reactions top to bottom at x 220, the middle one without side participants; one beside them
  var g = mol('m0', 'A', 220, 100) + mol('m1', 'B', 220, 300) + mol('m2', 'C', 220, 500) + mol('m3', 'D', 220, 700)
    + proc('p1', 220, 200, true) + proc('p2', 220, 400, true) + proc('p3', 220, 600, true)
    + mol('atpA', 'ATP', 150, 170) + mol('adpA', 'ADP', 150, 230) + mol('atpC', 'ATP', 150, 575) + mol('adpC', 'ADP', 150, 640)
    + proc('p4', 300, 400, true) + mol('m4', 'E', 300, 480) + mol('sp4', 'X', 370, 375);
  var a = arc('a0', 'consumption', 'm0', 'p1.1') + arc('a1', 'production', 'p1.2', 'm1') + arc('a2', 'consumption', 'm1', 'p2.1')
    + arc('a3', 'production', 'p2.2', 'm2') + arc('a4', 'consumption', 'm2', 'p3.1') + arc('a5', 'production', 'p3.2', 'm3')
    + arc('a6', 'consumption', 'atpA', 'p1.1') + arc('a7', 'production', 'p1.2', 'adpA')
    + arc('a8', 'consumption', 'atpC', 'p3.1') + arc('a9', 'production', 'p3.2', 'adpC')
    + arc('a10', 'consumption', 'm1', 'p4.1') + arc('a11', 'production', 'p4.2', 'm4') + arc('a12', 'consumption', 'sp4', 'p4.1');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="map" language="process description">\n'
    + g + a + '</map></sbgn>\n';
}
function turnedMap() {   // a process at (200, 200) turned 45 degrees, A in, B out, S a side input, T a side output
  var g = mol('tA', 'A', 100, 100) + mol('tB', 'B', 300, 300) + mol('tS', 'S', 240, 140) + mol('tT', 'T', 300, 110)
    + glyph('tp', 'process', '', 200, 200, 20, 20) + '<port id="tp.1" x="186" y="186"/><port id="tp.2" x="214" y="214"/></glyph>\n';
  var a = arc('b0', 'consumption', 'tA', 'tp.1') + arc('b1', 'production', 'tp.2', 'tB') + arc('b2', 'consumption', 'tS', 'tp.1') + arc('b3', 'production', 'tp.2', 'tT');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="map" language="process description">\n'
    + g + a + '</map></sbgn>\n';
}
async function open(b, file, ring) {
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  await ctx.addInitScript(function (ring) { try { localStorage.setItem('atlas-drag-moves', 'off'); if (ring) { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: true, snap: true, step: 16 })); localStorage.setItem('atlas-circle-grid', 'on'); } } catch (e) {} }, !!ring);
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  await OM.byFile(page, base, file);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 });
  await settle(page, 2500);
  return page;
}
async function onCircle(page, label, ring) {   // H2O dragged near urea's mirror around ARG1 on the circle
  // ARG1 on the circle: urea mirrored across the radial line through the process (its cross axis)
  var arg = await boxOf(page, 'pARG'), urea = await boxOf(page, 'urea'), h2o = await boxOf(page, 'h2o1');
  var C = await page.evaluate(function () { var c = window.m2EditCircles().filter(function (q) { return q.m.indexOf('pARG') >= 0; })[0]; return [c.x, c.y]; });
  var u = [arg[0] - C[0], arg[1] - C[1]], l = Math.hypot(u[0], u[1]); u = [u[0] / l, u[1] / l];
  var v = [urea[0] - C[0], urea[1] - C[1]], al = v[0] * u[0] + v[1] * u[1], mir = [C[0] + 2 * al * u[0] - v[0], C[1] + 2 * al * u[1] - v[1]];
  var sw = await scrOf(page, 'h2o1'), sU = await scrOf(page, 'urea');
  var s = (sU[1] - sw[1]) / (urea[1] - h2o[1]); var scr = function (p) { return [sw[0] + (p[0] - h2o[0]) * s, sw[1] + (p[1] - h2o[1]) * s]; };   // the view may have moved
  await page.keyboard.press('Escape'); await page.mouse.click(sw[0], sw[1]); await settle(page, 400);
  await drag(page, sw, scr([mir[0] + 2, mir[1] - 2]));
  var w1 = await boxOf(page, 'h2o1'), g = Math.hypot(w1[0] - mir[0], w1[1] - mir[1]);
  var du = Math.hypot(urea[0] - arg[0], urea[1] - arg[1]), dw = Math.hypot(w1[0] - arg[0], w1[1] - arg[1]);
  ok(label + ' on urea\'s mirror around ARG1 on the circle (' + g.toFixed(2) + ' off at ' + w1.map(function (x) { return x.toFixed(1); }) + '; from the process ' + du.toFixed(1) + ' and ' + dw.toFixed(1) + (ring ? '; urea ' + Math.hypot(urea[0] - C[0], urea[1] - C[1]).toFixed(1) + ' from the circle\'s centre' : '') + ')', g < 0.05 && Math.abs(du - dw) < 0.05);
  return lastMarks;
}
var lastMarks = 0;
var snapAt = function (page, id, dx, dy) { return page.evaluate(function (a) { return window.m2EditSnapAt ? window.m2EditSnapAt(a[0], a[1], a[2]) : { dx: 0, dy: 0, x: [], y: [] }; }, [id, dx, dy]); };
var boxOf = async function (page, id) {   // a node's box centre in map units, as the editor holds it
  var t = await page.evaluate(function () { return window.m2EditNow().ed; });
  var m = new RegExp('<glyph id="' + id + '"[^>]*>(?:(?!</glyph>)[\\s\\S])*?<bbox x="([-\\d.]+)" y="([-\\d.]+)" w="([-\\d.]+)" h="([-\\d.]+)"').exec(t);
  return [+m[1] + m[3] / 2, +m[2] + m[4] / 2];
};
var scrOf = function (page, id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
async function drag(page, from, to, alt) {
  if (alt) await page.keyboard.down('Alt');
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  var via = [from[0] + 40, from[1] + 40];   // out first: a short way alone stays under the drag's start
  for (var k = 1; k <= 10; k++) { await page.mouse.move(from[0] + (via[0] - from[0]) * k / 10, from[1] + (via[1] - from[1]) * k / 10); await settle(page, 25); }
  for (k = 1; k <= 20; k++) { await page.mouse.move(via[0] + (to[0] - via[0]) * k / 20, via[1] + (to[1] - via[1]) * k / 20); await settle(page, 25); }
  await settle(page, 250);
  var lines = await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-snapline').length; });
  lastMarks = await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-mark').length; });
  await page.mouse.up();
  if (alt) await page.keyboard.up('Alt');
  await settle(page, 1200);
  return lines;
}
(async function () {
  var b = await chromium.launch(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirror-'));
  // ---- the urea cycle
  var f1 = path.join(dir, 'mirror-urea-test.sbgn');
  fs.copyFileSync(path.join(data, 'maps/circle-urea-cycle.sbgn'), f1);
  var page = await open(b, f1);
  var hco3 = await boxOf(page, 'hco3'), pi = await boxOf(page, 'pi2'), cps = await boxOf(page, 'pCPS'), atp = await boxOf(page, 'atp1');
  var mx = 2 * cps[0] - pi[0];   // Pi mirrored across CPS1's cross axis
  var r1 = await snapAt(page, 'hco3', mx + 2 - hco3[0], 0);
  ok('1. HCO3- onto Pi\'s mirror across CPS1 (x ' + (hco3[0] + r1.dx).toFixed(2) + ', mirror ' + mx + ', kinds ' + r1.x.join(' ') + ')',
    Math.abs(hco3[0] + r1.dx - mx) < 0.01 && r1.x.indexOf('mirror1') >= 0);
  ok('1b. its equal distances from CPS1 marked, to Pi and to HCO3- (' + r1.marks + ' marks)', r1.marks === 2);
  var r1c = await snapAt(page, 'pi2', 0, 2 * cps[1] - 414.38 + 1 - pi[1]);   // Pi 1 unit beside 2 ADP's mirror across the main axis, on HCO3-'s across the cross axis
  ok('1c. Pi at both mirrors: four marks, one partner a direction (' + r1c.marks + ', kinds ' + r1c.x.concat(r1c.y).join(' ') + ')', r1c.marks === 4 && r1c.y.indexOf('mirror2') >= 0);
  var my = 2 * cps[1] - hco3[1];   // HCO3- mirrored across CPS1's main axis
  var r2 = await snapAt(page, 'atp1', 0, my - 2 - atp[1]);   // Pi's own mirror lies 2 below HCO3-'s
  ok('2. 2 ATP onto HCO3-\'s mirror across CPS1\'s main axis (y ' + (atp[1] + r2.dy).toFixed(2) + ', mirror ' + my.toFixed(2) + ', kinds ' + r2.y.join(' ') + ')',
    Math.abs(atp[1] + r2.dy - my) < 0.01 && r2.y.indexOf('mirror2') >= 0);
  // real drags: map units to the screen from two nodes
  var sA = await scrOf(page, 'hco3'), sB = await scrOf(page, 'cp'), mB = await boxOf(page, 'cp'), s = (sB[0] - sA[0]) / (mB[0] - hco3[0]);
  var scr = function (p) { return [sA[0] + (p[0] - hco3[0]) * s, sA[1] + (p[1] - hco3[1]) * s]; };
  await page.mouse.click(sA[0], sA[1]); await settle(page, 400);
  var shown = await drag(page, sA, scr([mx + 2, hco3[1] + 15]));
  var h1 = await boxOf(page, 'hco3');
  ok('3. HCO3- dropped beside the mirror: on it (x ' + h1[0].toFixed(2) + '), a guide shown (' + shown + ')', Math.abs(h1[0] - mx) < 0.01 && shown > 0);
  var s1 = await scrOf(page, 'hco3');
  await drag(page, s1, scr([mx + 3, hco3[1] + 30]), true);
  var h2 = await boxOf(page, 'hco3');
  ok('4. Alt held: left beside the mirror (x ' + h2[0].toFixed(2) + ')', Math.abs(h2[0] - mx) > 2);
  var m5 = await onCircle(page, '5. H2O');
  ok('5b. the equal distances from ARG1 to urea and to H2O marked while held (' + m5 + ' marks)', m5 === 2);
  await page.context().close();
  // the same with H2O's line to ARG1 bent: the mirror still offered
  var f3 = path.join(dir, 'mirror-bent-test.sbgn');
  fs.writeFileSync(f3, fs.readFileSync(f1, 'utf8').replace(/(<arc id="a26"[^>]*>\s*<start[^>]*\/>)/, '$1\n      <next x="470" y="720"/>'));
  page = await open(b, f3);
  var m10 = await onCircle(page, '10. H2O, its line bent,');
  ok('10b. its equal distances marked (' + m10 + ' marks)', m10 === 2);
  await page.context().close();
  // the circle grid on, urea off its ring (6 to the left: 309.8 from the circle's centre, rings at 304 and 320)
  var f5 = path.join(dir, 'mirror-ring-test.sbgn');
  fs.writeFileSync(f5, fs.readFileSync(f1, 'utf8').replace(/(<glyph id="urea"[^>]*>(?:(?!<\/glyph>)[\s\S])*?<bbox x=")([-\d.]+)/, function (m, a, x) { return a + (+x - 6); }));
  page = await open(b, f5, true);
  var m13 = await onCircle(page, '13. Circle grid on: H2O', true);
  ok('13b. its equal distances marked (' + m13 + ' marks)', m13 === 2);
  await page.context().close();
  // a process turned 45 degrees: S's mirror across its cross axis
  var f6 = path.join(dir, 'mirror-turned-test.sbgn');
  fs.writeFileSync(f6, turnedMap());
  page = await open(b, f6);
  var tS = await boxOf(page, 'tT'), r14 = await snapAt(page, 'tT', 262 - tS[0], 158 - tS[1]);
  var at14 = [tS[0] + r14.dx, tS[1] + r14.dy];
  ok('14. T onto S\'s mirror across the turned process\'s cross axis (at ' + at14.map(function (x) { return x.toFixed(2); }) + ', kinds ' + r14.y.join(' ') + ', ' + r14.marks + ' marks)',
    Math.hypot(at14[0] - 260, at14[1] - 160) < 0.05 && r14.y.indexOf('mirror-turned') >= 0 && r14.marks === 4);
  // ---- a line of reactions
  var f2 = path.join(dir, 'mirror-line-test.sbgn');
  fs.writeFileSync(f2, lineMap());
  page = await open(b, f2);
  var r6 = await snapAt(page, 'atpC', 0, -3);   // 572; ATP of the first reaction is 30 above its process: 570
  ok('6. ATP of the third reaction as far along the line as ATP of the first (y ' + (575 + r6.dy) + ', kinds ' + r6.y.join(' ') + ')', 575 + r6.dy === 570 && r6.y.indexOf('next') >= 0);
  var r7 = await snapAt(page, 'adpC', 0, -9.5);   // 630.5; ADP of the first is 30 below its process: 630
  ok('7. ADP of the third the same from ADP of the first (y ' + (640 + r7.dy) + ', kinds ' + r7.y.join(' ') + ')', 640 + r7.dy === 630 && r7.y.indexOf('next') >= 0);
  var r8 = await snapAt(page, 'atpC', 0, 1);   // 576; the process beside the line would give 575
  ok('8. no place from the process beside the line (kinds ' + (r8.y.join(' ') || 'none') + ')', r8.y.indexOf('next') < 0);
  var r9 = await snapAt(page, 'sp4', 0, 0);
  ok('9. the process beside the line gives its own participant no such guide (kinds ' + (r9.x.concat(r9.y).join(' ') || 'none') + ')', r9.x.concat(r9.y).indexOf('next') < 0);
  // ---- a turned process: its cross axis
  var f4 = path.join(dir, 'axis-turned-test.sbgn');
  fs.copyFileSync(path.join(data, 'test-maps/circles-forgiving/random-proposal-urea-cycle.sbgn'), f4);
  page = await open(b, f4);
  var got = await boxOf(page, 'epGOT'), r0 = await snapAt(page, 'epGOT', 0, 0);
  var r10 = null, O, nn;
  for (var t = -3; t <= 3 && !r10; t++) {   // find the axis from a place near it: its line comes back with the snap
    var q = await snapAt(page, 'epGOT', 0, t * 8);
    if (q.turned) q.turned.forEach(function (l) { if (l.axis) { r10 = q; O = l.R; nn = l.dir; } });
  }
  if (!r10) { ok('11. the cross axis of GOT\'s turned process offered somewhere near GOT', false); }
  else {
    var uu = [nn[1], -nn[0]], v = [got[0] - O[0], got[1] - O[1]], bn = v[0] * nn[0] + v[1] * nn[1];
    var T4 = [O[0] + bn * nn[0] + 2 * uu[0], O[1] + bn * nn[1] + 2 * uu[1]];   // 2 units off the axis, along the process's line
    var r11 = await snapAt(page, 'epGOT', T4[0] - got[0], T4[1] - got[1]);
    var at11 = [got[0] + r11.dx, got[1] + r11.dy], off11 = (at11[0] - O[0]) * uu[0] + (at11[1] - O[1]) * uu[1];
    ok('11. GOT onto the line square to its turned process (' + off11.toFixed(3) + ' off it, kinds ' + r11.y.join(' ') + ')', Math.abs(off11) < 0.05 && r11.y.indexOf('axis-turned') >= 0);
    var gA = await scrOf(page, 'epGOT'), gB = await scrOf(page, 'glu'), mG = await boxOf(page, 'glu'), sg = (gB[0] - gA[0]) / (mG[0] - got[0]);
    await page.keyboard.press('Escape'); await page.mouse.click(gA[0], gA[1]); await settle(page, 400);
    var shown4 = await drag(page, gA, [gA[0] + (T4[0] - got[0]) * sg, gA[1] + (T4[1] - got[1]) * sg]);
    var g1 = await boxOf(page, 'epGOT'), off12 = (g1[0] - O[0]) * uu[0] + (g1[1] - O[1]) * uu[1];
    ok('12. GOT dropped beside that line: on it (' + off12.toFixed(3) + ' off), a guide shown (' + shown4 + ')', Math.abs(off12) < 0.05 && shown4 > 0);
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
