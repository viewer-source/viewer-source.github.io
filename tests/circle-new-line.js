// A line drawn between two members of a circle belongs to the circle, and so do a member process's antennas. A map added by Add map from file: one circle (radius 112) holding a process with no lines yet at its top
// and a simple chemical on its right, a third glyph off the circle. Drawn with the palette's production:
//   1. from the process to the molecule: the process stays a member, its square turned on the circle and its antenna
//      tips on it; the new line one of the circle's own (every point of its drawing on the circle, within 0.5);
//   2. a consumption from the molecule back to the process, the other way round: the same, both lines on the circle;
//   3. a line from the molecule to the glyph off the circle: a plain line, the circle's members kept;
//   4. undo (Cmd+Z) of the line in 1 brings the process back as it was (a member, no lines).
// Nothing is saved (no token). No script error.
//   node tests/circle-new-line.js [base address] [viewer folder: its editor and converter served in place of the page's]
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var CX = 400, CY = 300, R = 112, H = 10, ANG = +(process.argv.find(function (a) { return /^--angle=/.test(a); }) || '--angle=-90').slice(8), MW = +(process.argv.find(function (a) { return /^--w=/.test(a); }) || '--w=40').slice(4);
var RR = Math.sqrt(R * R - H * H), PX = CX + RR * Math.cos(ANG * Math.PI / 180), PY = CY + RR * Math.sin(ANG * Math.PI / 180);
var MAP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">\n' +
  '<extension><drawing xmlns="https://viewer-source.github.io/ns/drawing"><circle id="circle1" cx="' + CX + '" cy="' + CY + '" r="' + R + '" members="p1 m1"/></drawing></extension>\n' +
  // the process at the top, its side middles on the circle (centre at sqrt(R^2 - 10^2) above the centre)
  '<glyph class="process" id="p1"><bbox x="' + (PX - H).toFixed(3) + '" y="' + (PY - H).toFixed(3) + '" w="20" h="20"/></glyph>\n' +
  '<glyph class="simple chemical" id="m1"><label text="A"/><bbox x="' + (CX + R - MW / 2) + '" y="' + (CY - 20) + '" w="' + MW + '" h="40"/></glyph>\n' +
  '<glyph class="simple chemical" id="m2"><label text="B"/><bbox x="' + (CX + R + 160) + '" y="' + (CY - 20) + '" w="40" h="40"/></glyph>\n' +
  '</map></sbgn>\n';
(async function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-new-line-')), file = path.join(dir, 'circle-new-line.sbgn');
  fs.writeFileSync(file, MAP);
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-drag-moves', 'off'); localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/**/*.js*', function (r) { var u = new URL(r.request().url()).pathname, k = u.indexOf('/renderers/'), f = path.join(local, u.slice(k + 1)); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
  }
  await OM.byFile(page, base, file);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="production"]', { state: 'visible', timeout: 30000 });
  await settle(page, 2500);
  var text = function () { return page.evaluate(function () { return window.m2EditNow().ed || window.m2EditNow().text; }); };
  var circ = function () { return page.evaluate(function () { return window.m2EditCircles(); }); };
  var at = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  // every point of a line's drawing (its path in the map's own units) off the circle by at most d
  var onRing = function (eid, d) { return page.evaluate(function (a) {
    var g = document.querySelector('#m2-img [data-e="' + a.eid + '"] path'); if (!g) return { ok: false, why: 'no line ' + a.eid };
    var L = g.getTotalLength(), worst = 0;
    for (var k = 0; k <= 40; k++) { var q = g.getPointAtLength(L * k / 40); worst = Math.max(worst, Math.abs(Math.hypot(q.x - a.CX, q.y - a.CY) - a.R)); }
    return { ok: worst <= a.d, why: 'off by ' + worst.toFixed(2) };
  }, { eid: eid, CX: CX, CY: CY, R: R, d: d }); };
  var newArc = function (t, before) { var m, out = []; var re = /<arc [^>]*id="([^"]+)"/g; while ((m = re.exec(t))) if (before.indexOf(m[1]) < 0) out.push(m[1]); return out; };
  var arcs = function (t) { var m, out = []; var re = /<arc [^>]*id="([^"]+)"/g; while ((m = re.exec(t))) out.push(m[1]); return out; };
  var ports = function (t) { var g = /<glyph [^>]*id="p1"[\s\S]*?<\/glyph>/.exec(t)[0], m, out = [], re = /<port [^>]*x="([-\d.]+)" y="([-\d.]+)"/g; while ((m = re.exec(g))) out.push([+m[1], +m[2]]); return out; };
  var draw = async function (kind, from, to) {
    await page.click('#m2-editwin button[data-make="' + kind + '"]'); await settle(page, 300);
    var A = await at(from), B = await at(to);
    await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move((A[0] + B[0]) / 2 + 20, (A[1] + B[1]) / 2 - 20, { steps: 8 });
    await page.mouse.move(B[0] + 3, B[1] + 2, { steps: 8 }); await page.mouse.up(); await settle(page, 1800);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await settle(page, 300);
  };
  var t0 = await text(), a0 = arcs(t0);
  ok('0. opened: p1 and m1 members', JSON.stringify(((await circ())[0] || {}).m) === '["p1","m1"]', JSON.stringify(await circ()));
  // 1.
  await draw('production', 'p1', 'm1');
  var t1 = await text(), n1 = newArc(t1, a0), c1 = (await circ())[0] || { m: [] };
  ok('1. a production drawn from the process to the molecule', n1.length === 1, JSON.stringify(n1));
  ok('1. the process still a member', c1.m.indexOf('p1') >= 0 && c1.m.indexOf('m1') >= 0, JSON.stringify(c1.m));
  var E1 = /<arc [^>]*id="([^"]+)"[\s\S]*?<start x="([-\d.]+)" y="([-\d.]+)"/.exec(t1.slice(t1.indexOf('id="' + n1[0] + '"') - 60)), st = E1 ? [+E1[2], +E1[3]] : [0, 0], off1 = Math.abs(Math.hypot(st[0] - CX, st[1] - CY) - R);
  ok('1. the line leaves from its antenna tip on the circle (' + off1.toFixed(2) + ')', off1 <= 0.5, JSON.stringify(st));
  if (n1.length) { var r1 = await onRing(n1[0], 0.5); ok('1. the new line along the circle (' + r1.why + ')', r1.ok); }
  // 2.
  await draw('consumption', 'm1', 'p1');
  var t2 = await text(), n2 = newArc(t2, arcs(t1)), c2 = (await circ())[0] || { m: [] };
  ok('2. a consumption drawn from the molecule to the process', n2.length === 1, JSON.stringify(n2));
  ok('2. both still members', c2.m.indexOf('p1') >= 0 && c2.m.indexOf('m1') >= 0, JSON.stringify(c2.m));
  if (n2.length) { var r2 = await onRing(n2[0], 0.5), r2b = await onRing(n1[0], 0.5); ok('2. the new line along the circle (' + r2.why + '), the first still (' + r2b.why + ')', r2.ok && r2b.ok); }
  // 3.
  await draw('production', 'p1', 'm2');
  var t3 = await text(), n3 = newArc(t3, arcs(t2)), c3 = (await circ())[0] || { m: [] };
  ok('3. a line to a glyph off the circle: drawn, the members kept', n3.length === 1 && c3.m.indexOf('p1') >= 0 && c3.m.indexOf('m1') >= 0 && c3.m.indexOf('m2') < 0, JSON.stringify([n3, c3.m]));
  if (n3.length) { var r3 = await onRing(n3[0], 0.5); ok('3. that line not along the circle', !r3.ok, r3.why); }
  // 4.
  for (var u = 0; u < 3; u++) { await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+z'); await settle(page, 900); }
  var t4 = await text(), c4 = (await circ())[0] || { m: [] };
  ok('4. three undos: no new line, the process a member again', arcs(t4).length === a0.length && c4.m.indexOf('p1') >= 0, JSON.stringify([arcs(t4), c4.m]));
  // 5. a process pulled from the palette and dropped 8 px (on screen) outside the circle at 35 degrees past the right
  var ringS = await page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r'), m.a]; });
  var drop = async function (sign, deg, out) {
    var before = await page.evaluate(function () { return window.m2EditNow().text.match(/id="glyph_\d+"/g) || []; });
    var s0 = await page.$eval('#m2-editwin button[data-make="' + sign + '"]', function (q) { var r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    var rr = ringS[2] + out, X = ringS[0] + rr * Math.cos(deg * Math.PI / 180), Y = ringS[1] + rr * Math.sin(deg * Math.PI / 180);
    await page.mouse.move(s0[0], s0[1]); await page.mouse.down(); await page.mouse.move(700, 450, { steps: 6 }); await page.mouse.move(X, Y, { steps: 10 }); await page.mouse.up(); await settle(page, 1500);
    await page.keyboard.press('Escape');
    var now = await page.evaluate(function () { return window.m2EditNow().text.match(/id="glyph_\d+"/g) || []; });
    return (now.filter(function (x) { return before.indexOf(x) < 0; })[0] || '').replace(/^id="|"$/g, '');
  };
  var bboxOf = function (t, id) { var g = new RegExp('<glyph [^>]*id="' + id + '"[\\s\\S]*?<bbox x="([^"]*)" y="([^"]*)" w="([^"]*)" h="([^"]*)"').exec(t); return g && g.slice(1).map(Number); };
  var P5 = await drop('process', 35, 8), c5 = (await circ())[0] || { m: [] }, b5 = bboxOf(await text(), P5);
  ok('5. a process dropped from the palette by the circle: a member', !!P5 && c5.m.indexOf(P5) >= 0, JSON.stringify([P5, c5.m]));
  if (b5) {
    var cx5 = b5[0] + b5[2] / 2, cy5 = b5[1] + b5[3] / 2, a5 = Math.atan2(cy5 - CY, cx5 - CX), off5 = Math.abs(Math.hypot(cx5 - CX, cy5 - CY) - Math.sqrt(R * R - 100));
    ok('5. its side middles on the circle (' + off5.toFixed(2) + ' off)', off5 <= 0.5);
    var rot = await page.evaluate(function (id) { var t = Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n="' + id + '"] g[transform], #m2-img [data-n="' + id + '"][transform]'), function (x) { return x.getAttribute('transform'); }).join(' '), m = /rotate\(([-\d.]+)/.exec(t); return m ? +m[1] : 0; }, P5);
    var want = (a5 * 180 / Math.PI) + 90; want -= Math.round(want / 90) * 90;
    ok('5. drawn turned with the circle (' + rot.toFixed(1) + ', expected ' + want.toFixed(1) + ')', Math.abs(Math.atan2(Math.sin((rot - want) * Math.PI / 90), Math.cos((rot - want) * Math.PI / 90))) < 0.03);
    // 6. dragged 60 px outward without Shift: held on the circle
    var Q = await at(P5), u = [Math.cos(a5), Math.sin(a5)];
    await page.mouse.move(Q[0], Q[1]); await page.mouse.down();
    for (var k6 = 1; k6 <= 10; k6++) { await page.mouse.move(Q[0] + u[0] * 6 * k6, Q[1] + u[1] * 6 * k6); await settle(page, 30); }
    await page.mouse.up(); await settle(page, 1500);
    var c6 = (await circ())[0] || { m: [] }, b6 = bboxOf(await text(), P5), off6 = b6 ? Math.abs(Math.hypot(b6[0] + b6[2] / 2 - CX, b6[1] + b6[3] / 2 - CY) - Math.sqrt(R * R - 100)) : 99;
    ok('6. dragged outward without Shift: still a member, on the circle (' + off6.toFixed(2) + ')', c6.m.indexOf(P5) >= 0 && off6 <= 0.5, JSON.stringify(c6.m));
  }
  // 7. a simple chemical dropped 8 px inside the circle at 120 degrees
  var M7 = await drop('simple chemical', 120, -8), c7 = (await circ())[0] || { m: [] }, b7 = bboxOf(await text(), M7);
  ok('7. a simple chemical dropped by the circle: a member, its centre on it', !!M7 && c7.m.indexOf(M7) >= 0 && !!b7 && Math.abs(Math.hypot(b7[0] + b7[2] / 2 - CX, b7[1] + b7[3] / 2 - CY) - R) <= 0.5, JSON.stringify([M7, c7.m, b7]));
  // 8. dropped 40 px outside: not taken
  var M8 = await drop('simple chemical', 200, 40), c8 = (await circ())[0] || { m: [] };
  ok('8. dropped 40 px off the circle: not a member', !!M8 && c8.m.indexOf(M8) < 0, JSON.stringify([M8, c8.m]));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
