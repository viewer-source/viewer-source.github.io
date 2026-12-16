// A joined circle drawn inside its main (notes/make-a-circle/inner.md): Make a circle places the joined circle on the
// side of the main its own members are drawn on. On the scenario maps of the site's data repository
// (test-maps/circles-forgiving/inner-*, written by tools/circles-forgiving/make_cases.py), each opened by Add map from
// file, Circles and Process on its line ticked. In each: the main made, then the inner loop: offered and made; every member
// on its circles; the main where it was; the joined circle's own members inside the main; then the shared member slid by
// an arrow key: the main where it was, the joined circle fitted again, its own members still inside, two undo steps back
// byte for byte.
// Case 1, inner-two-shallow: joined at m0 and m1, its members on a shallow arc (its centre across the chord, near the
//   main's top, as the glyoxylate circle of Serafini 2019 Fig. 1).
// Case 2, inner-two-deep: the same with members on a deep arc (its centre inside the main); its Diameter typed larger:
//   m0, m1 and the main where they were, its own members still inside.
// Case 3, inner-one-molecule: joined at m2 alone, the joined circle inside, touching the main there.
// Case 4, inner-shared-process: joined at p0's two ports, its members inside.
// Nothing is saved (no token). No script error.
//   node tests/circle-inner.js [base address] [viewer folder] --data=<clone of the site's data repository> [--only=1|2|3|4]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), DIR = path.join(data, 'test-maps', 'circles-forgiving');
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var only = (process.argv.filter(function (a) { return /^--only=/.test(a); })[0] || '').slice(7);
var TOL = 2;
var SQ = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], UP = ['m1', 'q0', 'x', 'q1', 'y', 'q2', 'm0', 'p0'];
var A = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], B = ['m1', 'q0', 'x', 'q1', 'y', 'q2'], C3 = ['x', 'r0', 'u', 'r1', 'v', 'r2'], D = ['m3', 's0', 'z', 's1', 'w', 's2'];

(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : []; }); };
  var boxes = function () { return page.evaluate(function () {   // the glyphs' boxes, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0];
      if (bb && g.parentNode.localName === 'map') o[g.getAttribute('id')] = ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); });
    });
    return o;
  }); };
  var bends = function (id) { return page.evaluate(function (id) {   // an arc's bend points, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), a = Array.prototype.filter.call(d.getElementsByTagNameNS('*', 'arc'), function (q) { return q.getAttribute('id') === id; })[0];
    return a ? Array.prototype.filter.call(a.children, function (c) { return c.localName === 'next'; }).map(function (c) { return [parseFloat(c.getAttribute('x')), parseFloat(c.getAttribute('y'))]; }) : null;
  }, id); };
  var procs = function () { return page.evaluate(function () { var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {}; Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) { if (/process$/.test(g.getAttribute('class'))) o[g.getAttribute('id')] = 1; }); return o; }); };
  var tick = async function (id, on) { await page.evaluate(function (a) { var b = document.getElementById(a[0]); if (b.checked !== a[1]) b.click(); }, [id, on]); await page.waitForTimeout(300); };
  var key = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await page.waitForTimeout(1500); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var openFile = async function (file) {
    var id = (await OM.byFile(page, base, file)).id;
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  };
  var clear = async function () { await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(300); };
  var select = async function (ids) {
    await clear();
    for (var k = 0; k < ids.length; k++) {
      var p = await nodeAt(ids[k]);
      if (k) await page.keyboard.down('Shift');
      await page.mouse.click(p[0], p[1]); await page.waitForTimeout(150);
      if (k) await page.keyboard.up('Shift');
    }
  };
  var menu = async function (rc) {
    var p0 = await nodeAt(rc);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await page.waitForTimeout(400);
    return !!(await page.$('.m2-cx >> text="Make a circle"'));
  };
  var makeOn = async function (sel, rc) {
    await select(sel);
    var offered = await menu(rc);
    if (offered) { await page.click('.m2-cx >> text="Make a circle"'); await page.waitForTimeout(1800); }
    else { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    await clear();
    return offered;
  };
  var cen = function (bx) { return [bx[0] + bx[2] / 2, bx[1] + bx[3] / 2]; };
  var onIt = function (c, bx, proc) {   // a molecule's centre on the circle; a process's on its rail (its side middles on it)
    var p = cen(bx), d = Math.hypot(p[0] - c.x, p[1] - c.y);
    if (!proc) return Math.abs(d - c.r) <= TOL;
    var phi = Math.atan2(p[1] - c.y, p[0] - c.x), s = (Math.abs(Math.sin(phi)) >= Math.abs(Math.cos(phi)) ? bx[2] : bx[3]) / 2;
    return Math.abs(d - Math.sqrt(Math.max(0, c.r * c.r - s * s))) <= TOL || Math.abs(d - c.r) <= TOL;
  };
  var same = function (c0, c1, e) { return Math.abs(c0.x - c1.x) <= (e || 0.01) && Math.abs(c0.y - c1.y) <= (e || 0.01) && Math.abs(c0.r - c1.r) <= (e || 0.01); };
  var shiftOf = function (B0, B1, id) { var a = cen(B0[id]), z = cen(B1[id]); return [z[0] - a[0], z[1] - a[1]]; };
  var near = function (u, v, e) { return Math.hypot(u[0] - v[0], u[1] - v[1]) <= e; };
  var state = async function () { return { L: await circles(), B: await boxes(), t: await now() }; };
  var allOn = function (S, isP) { var offs = []; S.L.forEach(function (c) { c.m.forEach(function (id) { if (!onIt(c, S.B[id], isP[id])) offs.push(id); }); }); return offs; };
  var undo = async function (tag, S0) { await key('Control+z'); ok(tag + ': one undo step, back byte for byte', (await now()) === S0.t); };
  // the rings as drawn (client pixels): [cx, cy, r] by circle index, and the members' drawn centres
  var rings = function () { return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-ed-ring'), function (el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }); }); };
  var drawn = function (ids) { return page.evaluate(function (ids) { var o = {}; ids.forEach(function (id) { var el = document.querySelector('#m2-img [data-n="' + id + '"]'); if (el) { var r = el.getBoundingClientRect(); o[id] = [r.left + r.width / 2, r.top + r.height / 2]; } }); return o; }, ids); };
  // a drag of node id by d (screen px) in three steps, the drawing read at each while the button is held; check(step, R0, R, P0, P)
  var dragSteps = async function (id, d, mols, check) {
    var p = await nodeAt(id), R0 = await rings(), P0 = await drawn(mols.concat([id]));
    await page.mouse.move(p[0], p[1]); await page.mouse.down();
    for (var s = 1; s <= 3; s++) {
      await page.mouse.move(p[0] + d[0] * s / 3, p[1] + d[1] * s / 3, { steps: 4 }); await page.waitForTimeout(350);
      await check(s, R0, await rings(), P0, await drawn(mols.concat([id])));
    }
    await page.mouse.up(); await page.waitForTimeout(1800);
  };
  var dragBy = async function (id, d, shift) {
    var p = await nodeAt(id);
    await page.mouse.move(p[0], p[1]); await page.mouse.down();
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.move(p[0] + d[0] / 2, p[1] + d[1] / 2, { steps: 5 }); await page.mouse.move(p[0] + d[0], p[1] + d[1], { steps: 5 }); await page.waitForTimeout(300);
    await page.mouse.up(); if (shift) await page.keyboard.up('Shift'); await page.waitForTimeout(1800);
  };
  var toScr = async function (q, a, z) {   // map point q on screen, from two nodes a and z
    var B0 = await boxes(), pa = cen(B0[a]), pz = cen(B0[z]), sa = await nodeAt(a), sz = await nodeAt(z);
    return [0, 1].map(function (k) { return sa[k] + (q[k] - pa[k]) * (sz[k] - sa[k]) / (pz[k] - pa[k]); });
  };
  var pickCircle = async function (c, a, z) { var q = await toScr([c.x, c.y], a, z); await clear(); await page.mouse.click(q[0], q[1]); await page.waitForTimeout(500); return q; };
  var moveCircle = async function (c, a, z, d) { var q = await pickCircle(c, a, z); await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] + d[0], q[1] + d[1], { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1800); };
  var offMenu = async function (id) {
    await select([id]);
    var p0 = await nodeAt(id);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await page.waitForTimeout(400);
    var it = await page.$('.m2-cx >> text="Take off the circle"');
    if (it) { await it.click(); await page.waitForTimeout(1800); } else await page.keyboard.press('Escape');
    return !!it;
  };


  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });
  var MAIN = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'];
  var CASES = [
    { n: '1', f: 'inner-two-shallow', loop: ['m1', 'q0', 'x', 'q1', 'm0', 'p0'], rc: 'x', shared: ['m0', 'm1'], own: ['q0', 'x', 'q1'], slide: 'm1' },
    { n: '2', f: 'inner-two-deep', loop: ['m1', 'q0', 'x', 'q1', 'y', 'q2', 'm0', 'p0'], rc: 'x', shared: ['m0', 'm1'], own: ['q0', 'x', 'q1', 'y', 'q2'], slide: 'm1', diam: true },
    { n: '3', f: 'inner-one-molecule', loop: ['m2', 'r0', 'u', 'r1', 'v', 'r2'], rc: 'u', shared: ['m2'], own: ['r0', 'u', 'r1', 'v', 'r2'], slide: 'm2' },
    { n: '4', f: 'inner-shared-process', loop: ['p0', 'a', 'sa', 'b', 'sb', 'c'], rc: 'b', shared: ['p0'], own: ['a', 'sa', 'b', 'sb', 'c'], slide: 'p0' }
  ];
  var inside = function (S, ids) { var c = S.L[0]; return ids.filter(function (id) { var p = cen(S.B[id]); return Math.hypot(p[0] - c.x, p[1] - c.y) >= c.r - 1; }); };
  for (var q = 0; q < CASES.length; q++) {
    var K = CASES[q];
    if (only && only !== K.n) continue;
    var t = 'case ' + K.n + ' (' + K.f + ')';
    await openFile(path.join(DIR, K.f + '.sbgn'));
    await tick('m2-set-ring', true); await tick('m2-set-bead', true);
    ok(t + ': the main made', await makeOn(MAIN, 'm2'));
    var M0 = await state();
    ok(t + ': the inner loop offered and made', await makeOn(K.loop, K.rc));
    var S0 = await state(), isP = await procs();
    ok(t + ': two circles, the shared members on both', S0.L.length === 2 && K.shared.every(function (id) { return S0.L[0].m.indexOf(id) >= 0 && S0.L[1].m.indexOf(id) >= 0; }) && K.own.every(function (id) { return S0.L[1].m.indexOf(id) >= 0; }), JSON.stringify(S0.L.map(function (c) { return c.m; })));
    if (S0.L.length !== 2) continue;
    ok(t + ': every member on its circles', !allOn(S0, isP).length, JSON.stringify(allOn(S0, isP)));
    ok(t + ': the main where it was', same(M0.L[0], S0.L[0]), JSON.stringify([M0.L[0], S0.L[0]]));
    ok(t + ': the joined circle\'s own members inside the main', !inside(S0, K.own).length, JSON.stringify([inside(S0, K.own), S0.L, K.own.concat(K.shared).map(function (id) { return [id, cen(S0.B[id])]; })]));
    var tg = function (id) { var p = cen(S0.B[id]), c = S0.L[0], v = [p[0] - c.x, p[1] - c.y]; return [-v[1], v[0]]; }, arrow = function (v) { return Math.abs(v[0]) > Math.abs(v[1]) ? (v[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (v[1] > 0 ? 'ArrowDown' : 'ArrowUp'); };
    await select([K.slide]); await key(arrow(tg(K.slide))); await key(arrow(tg(K.slide)));
    var S1 = await state();
    var movedJ = K.shared.indexOf(K.slide) >= 0;
    ok(t + ', ' + K.slide + ' by an arrow key: the main where it was' + (movedJ ? ', the joined circle fitted again' : ', the joined circle where it was'), same(S0.L[0], S1.L[0]) && !near(cen(S0.B[K.slide]), cen(S1.B[K.slide]), 0.3) && (movedJ ? !same(S0.L[1], S1.L[1], 0.05) : same(S0.L[1], S1.L[1])), JSON.stringify([S0.L, S1.L]));
    ok(t + ', ' + K.slide + ' by an arrow key: every member on its circles, its own members inside the main', !allOn(S1, isP).length && !inside(S1, K.own).length, JSON.stringify([allOn(S1, isP), inside(S1, K.own)]));
    await key('Control+z'); await key('Control+z');
    ok(t + ', ' + K.slide + ': two undo steps, back byte for byte', (await now()) === S0.t);
    if (K.diam) {
      await pickCircle(S0.L[1], 'm0', 'm2');
      await page.fill('#m2-ed-cdiam', String(Math.round(2 * S0.L[1].r) + 40)); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1800);
      var S2 = await state();
      ok(t + ', the joined circle\'s Diameter: grown, the main, m0 and m1 where they were', S2.L[1].r > S0.L[1].r + 1 && same(S0.L[0], S2.L[0]) && K.shared.every(function (id) { return near(cen(S0.B[id]), cen(S2.B[id]), 0.3); }), JSON.stringify(S2.L));
      ok(t + ', the joined circle\'s Diameter: every member on its circles, its own members inside the main', !allOn(S2, isP).length && !inside(S2, K.own).length, JSON.stringify([allOn(S2, isP), inside(S2, K.own)]));
      await undo(t + ', the joined circle\'s Diameter', S0);
    }
  }
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
