// Two joints the other circle cases lack (the second architecture review, C7 and C8; book/architecture-review-2.md),
// on the scenario maps test-maps/circles-forgiving/joint-* (tools/circles-forgiving/make_cases.py, joint_cases), each
// opened by Add map from file, the circles made by the test.
// Part 1 (C7, joint-long-slide): a main ring with three molecules, m0's stretch between its neighbours 280 degrees; a
//   second circle joined at m0 and m1. m0 slid the long way round towards its far neighbour p0, more than half a turn
//   from where it started, until the second circle is held at its floor: m0 stays in its own stretch (never across
//   p2, m2 or p1, the short way back) and is held where the second circle reaches its floor (Smallest in its
//   Properties), every member on its circles, one undo step.
// Part 2 (C8, joint-two-own): a second circle joined at m1 and the process p1, p1 with a line out to its own member y
//   and a line in from its own member z. The main moved: the second circle carried with it, its size kept, every
//   member on its circles, one undo step.
// Part 3 (joint-port-off-main, the map circle-random.js stood on before its try 377 on the glucose metabolism copy,
//   nine circles made): Make a circle on a loop sharing two neighbours with circle9, the molecule 576 and the process
//   2623, which circle9 holds by its other port (both its neighbours there feed it), so 2623's port towards the loop's
//   own member 578 is 7 units off circle9: the new circle through both crossing points (576's centre, that port), every
//   other member on it, one undo step.
// Nothing is saved (no token). No script error.
//   node tests/circle-joints.js [base address] [viewer folder] --data=<clone of the site's data repository> [--only=1|2|3]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), DIR = path.join(data, 'test-maps', 'circles-forgiving');
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var only = (process.argv.filter(function (a) { return /^--only=/.test(a); })[0] || '').slice(7);
var TOL = 2;
var SQ0 = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], UP = ['m1', 'q0', 'x', 'q1', 'y', 'q2', 'm0', 'p0'];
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
  var key = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await settle(page, 1500); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var openFile = async function (file) {
    var id = (await OM.byFile(page, base, file)).id;
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(page, 2500);
  };
  var clear = async function () { await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await settle(page, 300); };
  var select = async function (ids) {
    await clear();
    for (var k = 0; k < ids.length; k++) {
      var p = await nodeAt(ids[k]);
      if (k) await page.keyboard.down('Shift');
      await page.mouse.click(p[0], p[1]); await settle(page, 150);
      if (k) await page.keyboard.up('Shift');
    }
  };
  var menu = async function (rc) {
    var p0 = await nodeAt(rc);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await settle(page, 400);
    return !!(await page.$('.m2-cx >> text="Make a circle (experimental)"'));
  };
  var makeOn = async function (sel, rc) {
    await select(sel);
    var offered = await menu(rc);
    if (offered) { await page.click('.m2-cx >> text="Make a circle (experimental)"'); await settle(page, 1800); }
    else { await page.keyboard.press('Escape'); await settle(page, 200); }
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
      await page.mouse.move(p[0] + d[0] * s / 3, p[1] + d[1] * s / 3, { steps: 4 }); await settle(page, 350);
      await check(s, R0, await rings(), P0, await drawn(mols.concat([id])));
    }
    await page.mouse.up(); await settle(page, 1800);
  };
  var dragBy = async function (id, d, shift) {
    var p = await nodeAt(id);
    await page.mouse.move(p[0], p[1]); await page.mouse.down();
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.move(p[0] + d[0] / 2, p[1] + d[1] / 2, { steps: 5 }); await page.mouse.move(p[0] + d[0], p[1] + d[1], { steps: 5 }); await settle(page, 300);
    await page.mouse.up(); if (shift) await page.keyboard.up('Shift'); await settle(page, 1800);
  };
  var toScr = async function (q, a, z) {   // map point q on screen, from two nodes a and z
    var B0 = await boxes(), pa = cen(B0[a]), pz = cen(B0[z]), sa = await nodeAt(a), sz = await nodeAt(z);
    return [0, 1].map(function (k) { return sa[k] + (q[k] - pa[k]) * (sz[k] - sa[k]) / (pz[k] - pa[k]); });
  };
  var pickCircle = async function (c, a, z) { var q = await toScr([c.x, c.y], a, z); await clear(); await page.mouse.click(q[0], q[1]); await settle(page, 500); return q; };
  var moveCircle = async function (c, a, z, d) { var q = await pickCircle(c, a, z); await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] + d[0], q[1] + d[1], { steps: 6 }); await page.mouse.up(); await settle(page, 1800); };
  var offMenu = async function (id) {
    await select([id]);
    var p0 = await nodeAt(id);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await settle(page, 400);
    var it = await page.$('.m2-cx >> text="Take off the circle"');
    if (it) { await it.click(); await settle(page, 1800); } else await page.keyboard.press('Escape');
    return !!it;
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });

  var angle = function (S, id) { var p = cen(S.B[id]), c = S.L[0]; var a = Math.atan2(p[1] - c.y, p[0] - c.x) * 180 / Math.PI; return (a + 360) % 360; };
  if (!only || only === '1') {
    var t1 = 'part 1 (C7, m0 slid the long way)';
    await openFile(path.join(DIR, 'joint-long-slide.sbgn'));
    ok(t1 + ': the main circle made', await makeOn(['m0', 'p0', 'm1', 'p1', 'm2', 'p2'], 'm2'));
    // the members slid with Alt (no stops) to where m0's stretch passes half a turn: p2 to 158 degrees, m0 to 172, m1 to
    // 62, p0 to 48 (from 320, through 0), on the circle grown to a diameter of 600 so the room each takes is small; each
    // held before its neighbours as any slide
    var slideTo = async function (id, to, alt) {   // id slid on the first circle to angle to (degrees), the short way, unless to is past 360
      var S = await state(), c = S.L[0], from = angle(S, id), d = to - from, n = Math.max(2, Math.ceil(Math.abs(d) / 6)), pts = [];
      if (to < 360 && Math.abs(d) > 180) d -= 360 * Math.sign(d);
      for (var k = 1; k <= n; k++) { var r = (from + d * k / n) * Math.PI / 180; pts.push(await toScr([c.x + c.r * Math.cos(r), c.y + c.r * Math.sin(r)], 'm2', 'x')); }
      await select([id]);
      var s0 = await nodeAt(id);
      await page.mouse.move(s0[0], s0[1]); await page.mouse.down(); if (alt) await page.keyboard.down('Alt');
      for (var j = 0; j < pts.length; j++) await page.mouse.move(pts[j][0], pts[j][1], { steps: 2 });
      await settle(page, 400); await page.mouse.up(); if (alt) await page.keyboard.up('Alt'); await settle(page, 1800);
      return from;
    };
    var M0 = (await circles())[0];
    await pickCircle(M0, 'm2', 'x'); await page.fill('#m2-ed-cdiam', '600'); await page.press('#m2-ed-cdiam', 'Enter'); await settle(page, 1800); await clear();
    await slideTo('p2', 158, true); await slideTo('m0', 172, true); await slideTo('m1', 62, true); await slideTo('p0', 48 + 360, true);
    ok(t1 + ': the second circle, through m0 and m1, made', await makeOn(['m0', 'q0', 'x', 'q1', 'm1', 'p1', 'm2', 'p2'], 'x'));
    var T0 = await state(), isP = await procs();
    ok(t1 + ': two circles, m0 and m1 on both, p0 on the main only', T0.L.length === 2 && ['m0', 'm1'].every(function (id) { return T0.L.every(function (c) { return c.m.indexOf(id) >= 0; }); }) && T0.L[1].m.indexOf('p0') < 0, JSON.stringify(T0.L.map(function (c) { return c.m; })));
    if (T0.L.length !== 2) throw new Error('no pair');
    var A0 = {}; ['m0', 'p0', 'm1', 'p1', 'm2', 'p2'].forEach(function (id) { A0[id] = angle(T0, id); });
    console.log('      angles', JSON.stringify(A0));
    ok(t1 + ': m0\'s stretch, between p2 and p0, more than half a turn', (A0.p0 + 360 - A0.p2) % 360 > 200, JSON.stringify(A0));
    // the pointer taken round the main's centre from m0 the long way (through the top), in steps of 6 degrees, with Alt
    var c0 = T0.L[0], from = A0.m0, to = 362.5, scr = [];   // let go just past 0 degrees, where the second circle would be under its floor
    var pa = [];
    for (var a = from + 6; a < to + 6; a += 6) { a = Math.min(a, to); pa.push(a); var r = a * Math.PI / 180; scr.push(await toScr([c0.x + c0.r * Math.cos(r), c0.y + c0.r * Math.sin(r)], 'm2', 'x')); }
    await select(['m0']);
    var s0 = await nodeAt('m0');
    await page.mouse.move(s0[0], s0[1]); await page.mouse.down(); await page.keyboard.down('Alt');
    var seen = [], out = [], inS = function (a) { var u = a < A0.p2 ? a + 360 : a; return u > A0.p2 && u < A0.p0 + 360; };
    for (var k = 0; k < scr.length; k++) {   // m0 as drawn at each move: in its own stretch, never across a neighbour
      await page.mouse.move(scr[k][0], scr[k][1], { steps: 2 });
      var R = await rings(), P = await drawn(['m0']), da = (Math.atan2(P.m0[1] - R[0][1], P.m0[0] - R[0][0]) * 180 / Math.PI + 360) % 360;
      var du = da < A0.p2 ? da + 360 : da;
      seen.push(+da.toFixed(1)); if (!inS(da) || du > pa[k] + 1) out.push(k);   // never across a neighbour, never ahead of the pointer
    }
    await settle(page, 400); await page.mouse.up(); await page.keyboard.up('Alt'); await settle(page, 1800);
    ok(t1 + ': during the drag, m0 drawn in its own stretch at every move, never ahead of the pointer', !out.length, JSON.stringify({ out: out, seen: seen }));
    var T1 = await state(), a1 = angle(T1, 'm0'), lo = A0.p2, hi = A0.p0 + 360, a1u = a1 < lo ? a1 + 360 : a1;
    console.log('      m0 at', a1.toFixed(1));
    ok(t1 + ': m0 moved, the main circle unmoved', !near(cen(T1.B.m0), cen(T0.B.m0), 3) && same(T0.L[0], T1.L[0]), JSON.stringify([T1.L[0], T1.B.m0]));
    ok(t1 + ': m0 followed the long way, past half a turn, held at or before where the pointer was let go', a1u > from + 180 && a1u <= to + 1, JSON.stringify({ m0: a1, p2: lo, p0: A0.p0 }));
    await pickCircle(T1.L[1], 'm2', 'x');
    var F1 = await page.evaluate(function () { var m = document.querySelector('#m2-ed-cmin'); return m ? +m.value / 2 : null; });
    ok(t1 + ': the second circle not under its floor (m0 held there)', F1 != null && T1.L[1].r >= F1 - 0.5, JSON.stringify({ r: T1.L[1].r, floor: F1 }));
    await clear();
    ok(t1 + ': every member on its circles', !allOn(T1, isP).length, JSON.stringify(allOn(T1, isP)));
    await undo(t1, T0);
  }
  if (!only || only === '2') {
    var t2 = 'part 2 (C8, a joint at a process with two lines to its own members)';
    await openFile(path.join(DIR, 'joint-two-own.sbgn'));
    ok(t2 + ': the main circle made', await makeOn(['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], 'm3'));
    ok(t2 + ': the second circle, through m1 and p1, made', await makeOn(['p1', 'y', 'q0', 'z', 'q1', 'm1'], 'z'));
    var U0 = await state(), isP2 = await procs();
    ok(t2 + ': two circles, m1 and p1 on both', U0.L.length === 2 && ['m1', 'p1'].every(function (id) { return U0.L.every(function (c) { return c.m.indexOf(id) >= 0; }); }), JSON.stringify(U0.L.map(function (c) { return c.m; })));
    if (U0.L.length !== 2) throw new Error('no pair');
    await moveCircle(U0.L[0], 'm3', 'z', [-30, 25]);
    var U1 = await state();
    ok(t2 + ', the main moved: it moved, p1 still on both', !same(U0.L[0], U1.L[0], 1) && U1.L[1].m.indexOf('p1') >= 0, JSON.stringify([U0.L, U1.L]));
    ok(t2 + ', the main moved: the second circle carried with it, its size kept', !same(U0.L[1], U1.L[1], 1) && Math.abs(U0.L[1].r - U1.L[1].r) < 0.05 && Math.abs((U1.L[1].x - U0.L[1].x) - (U1.L[0].x - U0.L[0].x)) < 0.5 && Math.abs((U1.L[1].y - U0.L[1].y) - (U1.L[0].y - U0.L[0].y)) < 0.5, JSON.stringify([U0.L, U1.L]));
    var allOn2 = function (S) { var offs = []; S.L.forEach(function (c, k) { c.m.forEach(function (id) { if (k === 1 && id === 'p1') return; if (!onIt(c, S.B[id], isP2[id])) offs.push(id); }); }); return offs; };   // p1 crosses the second circle at its port
    ok(t2 + ': every member on its circles', !allOn2(U0).length, JSON.stringify(allOn2(U0)));
    ok(t2 + ', the main moved: every member on its circles', !allOn2(U1).length, JSON.stringify(allOn2(U1)));
    await key('Control+z'); var U2 = await now();
    if (U2 !== U0.t) { var a = U0.t.split('\n'), z = U2.split('\n'); console.log('      undo differs:', JSON.stringify(a.filter(function (l, j) { return l !== z[j]; }).slice(0, 3)), JSON.stringify(z.filter(function (l, j) { return l !== a[j]; }).slice(0, 3))); }
    ok(t2 + ', the main moved: one undo step, back byte for byte', U2 === U0.t);
  }
  if (!only || only === '3') {
    var t3 = 'part 3 (a joined circle whose crossing port is off its main)';
    await openFile(path.join(DIR, 'joint-port-off-main.sbgn'));
    var V0 = await state(), isP3 = await procs();
    ok(t3 + ': nine circles read', V0.L.length === 9, JSON.stringify(V0.L.length));
    var SEL = ['entityVertex_170804_589', 'entityVertex_170827_578', 'entityVertex_450094_576', 'entityVertex_450102_592', 'reactionVertex_170796_2625', 'reactionVertex_170810_2626', 'reactionVertex_170824_2623', 'reactionVertex_170825_2627'], RC = 'reactionVertex_170825_2627';
    await clear();
    await page.evaluate(function (ids) {   // planted as the editor's selection, as circle-random.js does
      var o = {}; for (var k = 0; k < 5000; k++) { window.m2EditPlant({ selN: [k] }); var s = window.m2EditSel(); if (!s.length || s[0] == null) break; o[s[0]] = k; }
      window.m2EditPlant({ selN: ids.map(function (id) { return o[id]; }) });
    }, SEL);
    for (var z = 0; z < 14; z++) {   // the view zoomed onto the node right-clicked until it is large enough to click
      var rr = await page.evaluate(function (id) { var q = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }, RC);
      var zx = (rr[0] + rr[2]) / 2, zy = (rr[1] + rr[3]) / 2;
      if (zx < 320 || zx > 1320 || zy < 100 || zy > 840) { await page.mouse.move(820, 470); await page.mouse.wheel(zx - 820, zy - 470); await settle(page, 200); continue; }
      if (Math.min(rr[2] - rr[0], rr[3] - rr[1]) >= 14) break;
      await page.mouse.move(zx, zy); await page.keyboard.down('Control'); await page.mouse.wheel(0, -150); await page.keyboard.up('Control'); await settle(page, 200);
    }
    var offered3 = await menu(RC);
    if (offered3) { await page.click('.m2-cx >> text="Make a circle (experimental)"'); await settle(page, 1800); }
    ok(t3 + ': Make a circle offered', offered3);
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await settle(page, 300);
    var V1 = await state(), nc = V1.L[V1.L.length - 1];
    ok(t3 + ': one circle more, joined to circle9 at 576 and 2623', V1.L.length === 10 && ['entityVertex_450094_576', 'reactionVertex_170824_2623'].every(function (id) { return nc.m.indexOf(id) >= 0 && V1.L[8].m.indexOf(id) >= 0; }), JSON.stringify(nc));
    var portOf = function (t, pid) { var m = new RegExp('<port id="' + pid.replace(/\./g, '\\.') + '" x="([-\\d.]+)" y="([-\\d.]+)"').exec(t); return m ? [+m[1], +m[2]] : null; };
    var offC = function (p) { return Math.abs(Math.hypot(p[0] - nc.x, p[1] - nc.y) - nc.r); };
    var X1 = cen(V1.B.entityVertex_450094_576), X2 = portOf(V1.t, 'reactionVertex_170824.2');
    ok(t3 + ': the new circle through 576\'s centre and 2623\'s port towards 578', X2 && offC(X1) <= TOL && offC(X2) <= TOL, JSON.stringify({ c576: X1, port: X2, C: [nc.x, nc.y, nc.r], off: [offC(X1), X2 && offC(X2)] }));
    var offs3 = nc.m.filter(function (id) { return id !== 'entityVertex_450094_576' && id !== 'reactionVertex_170824_2623' && !onIt(nc, V1.B[id], isP3[id]); });
    ok(t3 + ': every other member on the new circle', !offs3.length, JSON.stringify(offs3));
    ok(t3 + ': circle9 as it was', same(V0.L[8], V1.L[8]) && V0.L[8].m.join() === V1.L[8].m.join(), JSON.stringify([V0.L[8], V1.L[8]]));
    await undo(t3, V0);
  }
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
