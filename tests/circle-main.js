// One main circle and one joined circle (notes/make-a-circle/main-circle.md, N1 to N7, piece 1: the joint in one place),
// on the scenario maps of the site's data repository (test-maps/circles-forgiving/main-*, written by
// tools/circles-forgiving/make_cases.py), each opened by Add map from file.
// Part 1: the owner's methionine and folate pair as saved (main-methionine-folate, as in the owner's recording): the
//   folate circle joined to the methionine circle at MTR's step, a process on the methionine circle only, its two lines
//   to the folate circle bent along it. MTR dragged along the methionine circle: during the drag, at each of three
//   steps, the methionine ring where it was and the folate ring moved by MTR's shift, every molecule of the folate circle
//   drawn on the folate ring (two circles moving, never an oval); after the drop: the methionine circle unmoved, the
//   folate circle moved by MTR's shift with its size, its lines to MTR moved with it, every member on its circle, one
//   undo step back byte for byte. The same by an arrow key. Shift drag of MTR and Take off the circle on it: MTR off the
//   methionine circle, the folate circle removed (its members kept, its lines straight), one undo step. The methionine
//   circle moved: the folate circle carried by MTR's shift, its size kept. The folate circle moved: the methionine
//   circle and MTR where they were.
// Part 2 (N1): main-three-loops: loop A made, loop B joined to it at m1 made; loop C, joined to B at x, not offered
//   (nothing joins the second circle); loop D, joined to A at m3, not offered (A has its one joined circle).
// Part 3 (N3, piece 2): shared-two-molecules: the first circle made, the second joined to it at m0 and m1 (p0 between
//   them on the first only). m0 dragged along the first circle away from m1, then towards it: during the drag, at each
//   of three steps, the first ring where it was and the second drawn round, m0, m1 and its molecules on it; after the
//   drop the first circle unmoved, the second through m0 and m1, grown as they part and shrunk as they near, its radius
//   scaled with the chord between them; one undo step. The same by an arrow key. The second circle's Diameter typed
//   under its floor (held at the smallest), then m0 dragged towards m1: m0 held (the chord not shorter), the second
//   circle not under its floor. Shift drag of m0: the second circle removed. The first circle's Diameter typed: the
//   second fitted again through m0 and m1 where they went. The second circle moved and its Diameter typed: the first
//   circle, m0 and m1 where they were, the second still through both.
// Nothing is saved (no token). No script error.
//   node tests/circle-main.js [base address] [viewer folder] --data=<clone of the site's data repository> [--only=1|2|3]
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

  if (!only || only === '1') {
    var t = 'part 1 (MTR, the methionine and folate pair)', FOLM = ['thf', 'mlthf', 'mthf'];
    await openFile(path.join(DIR, 'main-methionine-folate.sbgn'));
    await tick('m2-set-ring', true);
    var S0 = await state(), isP = await procs();
    ok(t + ': two circles read, the methionine one first', S0.L.length === 2 && S0.L[0].m.indexOf('pMTR') >= 0 && S0.L[1].m.indexOf('pMTR') < 0, JSON.stringify(S0.L.map(function (c) { return c.m; })));
    if (S0.L.length !== 2) throw new Error('no pair');
    var bend0 = { a9: await bends('a9'), a10: await bends('a10') };
    // 1. MTR dragged up along the methionine circle
    await select(['pMTR']);
    await dragSteps('pMTR', [0, -70], FOLM, async function (s, R0, R, P0, P) {
      var w = [P.pMTR[0] - P0.pMTR[0], P.pMTR[1] - P0.pMTR[1]], rf = R[1], off = FOLM.filter(function (id) { return Math.abs(Math.hypot(P[id][0] - rf[0], P[id][1] - rf[1]) - rf[2]) > 3; });
      ok(t + ', drag step ' + s + ': the methionine ring where it was', near(R[0], R0[0], 1) && Math.abs(R[0][2] - R0[0][2]) < 1, JSON.stringify([R0[0], R[0]]));
      ok(t + ', drag step ' + s + ': the folate ring moved by MTR\'s shift, its size kept', Math.hypot(w[0], w[1]) > 3 && near([R[1][0] - R0[1][0], R[1][1] - R0[1][1]], w, 2) && Math.abs(R[1][2] - R0[1][2]) < 1, JSON.stringify([w, R0[1], R[1]]));
      ok(t + ', drag step ' + s + ': every folate molecule drawn on the folate ring', !off.length, JSON.stringify(off));
    });
    var S1 = await state(), w1 = shiftOf(S0.B, S1.B, 'pMTR');
    ok(t + ', dragged: MTR moved along the methionine circle', Math.hypot(w1[0], w1[1]) > 5 && onIt(S1.L[0], S1.B.pMTR, true), JSON.stringify(w1));
    ok(t + ', dragged: the methionine circle unmoved', same(S0.L[0], S1.L[0]), JSON.stringify([S0.L[0], S1.L[0]]));
    ok(t + ', dragged: the folate circle moved by MTR\'s shift, its size kept', near([S1.L[1].x - S0.L[1].x, S1.L[1].y - S0.L[1].y], w1, 0.5) && Math.abs(S1.L[1].r - S0.L[1].r) < 0.01, JSON.stringify([w1, S0.L[1], S1.L[1]]));
    ok(t + ', dragged: every member on its circle', !allOn(S1, isP).length, JSON.stringify(allOn(S1, isP)));
    var b9 = await bends('a9'), b10 = await bends('a10'), bm = function (z, a) { return !!z && !!a && z.length === a.length && a.every(function (q, k) { return near([z[k][0] - q[0], z[k][1] - q[1]], w1, 0.5); }); };
    ok(t + ', dragged: its lines to MTR moved with the folate circle', bm(b9, bend0.a9) && bm(b10, bend0.a10), JSON.stringify([bend0, b9, b10]));
    await undo(t + ', dragged', S0);
    // 2. an arrow key
    await select(['pMTR']); await key('ArrowUp');
    var S2 = await state(), w2 = shiftOf(S0.B, S2.B, 'pMTR');
    ok(t + ', an arrow key: MTR moved, the methionine circle unmoved', Math.hypot(w2[0], w2[1]) > 0.5 && same(S0.L[0], S2.L[0]), JSON.stringify([w2, S2.L[0]]));
    ok(t + ', an arrow key: the folate circle moved by MTR\'s shift', near([S2.L[1].x - S0.L[1].x, S2.L[1].y - S0.L[1].y], w2, 0.5) && Math.abs(S2.L[1].r - S0.L[1].r) < 0.01, JSON.stringify([w2, S2.L[1]]));
    ok(t + ', an arrow key: every member on its circle', !allOn(S2, isP).length, JSON.stringify(allOn(S2, isP)));
    await undo(t + ', an arrow key', S0);
    // 3. Shift drag, and Take off the circle: the folate circle removed (N4)
    var removed = async function (tag) {
      var S = await state(), a9 = await bends('a9');
      ok(tag + ': MTR off the methionine circle, the folate circle removed', S.L.length === 1 && S.L[0].m.indexOf('pMTR') < 0 && S.L[0].m.indexOf('met') >= 0, JSON.stringify(S.L.map(function (c) { return c.m; })));
      ok(tag + ': the folate molecules kept, MTR\'s line from 5-methyl-THF straight', FOLM.every(function (id) { return !!S.B[id]; }) && !!a9 && a9.length === 0, JSON.stringify(a9));
      await undo(tag, S0);
    };
    await select(['pMTR']); await dragBy('pMTR', [120, 0], true);
    await removed(t + ', Shift drag');
    ok(t + ', Take off the circle offered on MTR', await offMenu('pMTR'));
    await removed(t + ', Take off the circle');
    // 4. the methionine circle moved: the folate circle carried (N6)
    await moveCircle(S0.L[0], 'hcy', 'thf', [-30, 25]);
    var S4 = await state(), w4 = shiftOf(S0.B, S4.B, 'pMTR');
    ok(t + ', the methionine circle moved: the folate circle carried by MTR\'s shift, its size kept', Math.hypot(w4[0], w4[1]) > 5 && near([S4.L[1].x - S0.L[1].x, S4.L[1].y - S0.L[1].y], w4, 0.5) && Math.abs(S4.L[1].r - S0.L[1].r) < 0.01, JSON.stringify([w4, S4.L]));
    ok(t + ', the methionine circle moved: every member on its circle', !allOn(S4, isP).length, JSON.stringify(allOn(S4, isP)));
    await undo(t + ', the methionine circle moved', S0);
    // 5. the folate circle moved: the methionine circle and MTR where they were (N5)
    await moveCircle(S0.L[1], 'hcy', 'thf', [30, -20]);
    var S5 = await state();
    ok(t + ', the folate circle moved: it moved, the methionine circle and MTR where they were', !same(S0.L[1], S5.L[1], 1) && same(S0.L[0], S5.L[0]) && near(cen(S0.B.pMTR), cen(S5.B.pMTR), 0.01), JSON.stringify(S5.L));
    ok(t + ', the folate circle moved: every member on its circle', !allOn(S5, isP).length, JSON.stringify(allOn(S5, isP)));
    await undo(t + ', the folate circle moved', S0);
  }
  if (!only || only === '2') {
    var t2 = 'part 2 (N1, main-three-loops)';
    await openFile(path.join(DIR, 'main-three-loops.sbgn'));
    await tick('m2-set-ring', true); await tick('m2-set-bead', false);
    ok(t2 + ': loop A made', await makeOn(A, 'm0'));
    ok(t2 + ': loop B, joined to A at m1, offered', await makeOn(B, 'x'));
    ok(t2 + ': two circles', (await circles()).length === 2);
    ok(t2 + ': loop C, joined to B at x, not offered', !(await makeOn(C3, 'u')));
    ok(t2 + ': loop D, joined to A at m3, not offered', !(await makeOn(D, 'z')));
    ok(t2 + ': still two circles', (await circles()).length === 2);
  }
  if (!only || only === '3') {
    var t3 = 'part 3 (N3, joined at m0 and m1)', UPM = ['x', 'y'];
    await openFile(path.join(DIR, 'shared-two-molecules.sbgn'));
    await tick('m2-set-ring', true); await tick('m2-set-bead', false);
    var L0 = await circles();
    if (!(L0.length === 2 && L0[0].m.indexOf('m2') >= 0)) { ok(t3 + ': the first circle made', await makeOn(SQ, 'm2')); ok(t3 + ': the second circle, through m0 and m1, made', await makeOn(UP, 'x')); }
    var T0 = await state(), isP3 = await procs();
    ok(t3 + ': two circles, m0 and m1 on both, p0 on the first only', T0.L.length === 2 && ['m0', 'm1'].every(function (id) { return T0.L.every(function (c) { return c.m.indexOf(id) >= 0; }); }) && T0.L[1].m.indexOf('p0') < 0, JSON.stringify(T0.L.map(function (c) { return c.m; })));
    if (T0.L.length !== 2) throw new Error('no pair');
    var chord = function (S) { return Math.hypot.apply(null, shiftOf(S.B, S.B, 'm0').map(function (v, k) { return cen(S.B.m1)[k] - cen(S.B.m0)[k]; })); };
    var through = function (S) { return ['m0', 'm1'].every(function (id) { var p = cen(S.B[id]); return Math.abs(Math.hypot(p[0] - S.L[1].x, p[1] - S.L[1].y) - S.L[1].r) <= TOL; }); };
    var scaled = function (S) { return Math.abs(S.L[1].r / T0.L[1].r - chord(S) / chord(T0)) < 0.01; };
    var u = await (async function () { var a = await nodeAt('m0'), z = await nodeAt('m1'), l = Math.hypot(z[0] - a[0], z[1] - a[1]); return [(z[0] - a[0]) / l, (z[1] - a[1]) / l]; })();
    var slid = async function (tag, d, grows) {   // m0 dragged by d (screen px), the drawing read at three steps
      await select(['m0']);
      await dragSteps('m0', d, UPM.concat(['m1']), async function (s, R0, R, P0, P) {
        var r2 = R[1], off = UPM.concat(['m0', 'm1']).filter(function (id) { return Math.abs(Math.hypot(P[id][0] - r2[0], P[id][1] - r2[1]) - r2[2]) > 3; });
        ok(tag + ', drag step ' + s + ': the first ring where it was', near(R[0], R0[0], 1) && Math.abs(R[0][2] - R0[0][2]) < 1, JSON.stringify([R0[0], R[0]]));
        ok(tag + ', drag step ' + s + ': m0, m1, x and y drawn on the second ring', !off.length, JSON.stringify([off, r2, P]));
      });
      var S = await state();
      ok(tag + ': m0 moved along the first circle, the first circle unmoved', !near(cen(S.B.m0), cen(T0.B.m0), 3) && onIt(S.L[0], S.B.m0, false) && same(T0.L[0], S.L[0]), JSON.stringify([S.L[0], S.B.m0]));
      ok(tag + ': the second circle through m0 and m1, ' + (grows ? 'grown' : 'shrunk') + ' with the chord', through(S) && (grows ? S.L[1].r > T0.L[1].r + 0.5 : S.L[1].r < T0.L[1].r - 0.5) && scaled(S), JSON.stringify([chord(T0), chord(S), T0.L[1], S.L[1]]));
      ok(tag + ': every member on its circles', !allOn(S, isP3).length, JSON.stringify(allOn(S, isP3)));
      await undo(tag, T0);
    };
    await slid(t3 + ', m0 dragged away from m1', [-30 * u[0], -30 * u[1]], true);
    await slid(t3 + ', m0 dragged towards m1', [12 * u[0], 12 * u[1]], false);
    // an arrow key
    var kk = Math.abs(u[0]) > Math.abs(u[1]) ? (u[0] > 0 ? 'ArrowLeft' : 'ArrowRight') : (u[1] > 0 ? 'ArrowUp' : 'ArrowDown');   // away from m1
    await select(['m0']); await key(kk);
    var T2 = await state();
    ok(t3 + ', an arrow key: m0 moved, the first circle unmoved', !near(cen(T2.B.m0), cen(T0.B.m0), 0.3) && same(T0.L[0], T2.L[0]), JSON.stringify([T2.B.m0, T2.L[0]]));
    ok(t3 + ', an arrow key: the second circle through m0 and m1, scaled with the chord', through(T2) && scaled(T2), JSON.stringify([chord(T0), chord(T2), T2.L[1]]));
    ok(t3 + ', an arrow key: every member on its circles', !allOn(T2, isP3).length, JSON.stringify(allOn(T2, isP3)));
    await undo(t3 + ', an arrow key', T0);
    // at its floor: m0 held
    await pickCircle(T0.L[1], 'x', 'm2');
    await page.fill('#m2-ed-cdiam', '10'); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1800);
    var TF = await state();
    ok(t3 + ', the second circle\'s Diameter under its floor: held at the smallest, the first circle, m0 and m1 where they were', TF.L[1].r < T0.L[1].r - 1 && same(T0.L[0], TF.L[0]) && near(cen(TF.B.m0), cen(T0.B.m0), 0.01) && near(cen(TF.B.m1), cen(T0.B.m1), 0.01) && through(TF), JSON.stringify(TF.L));
    await clear(); await select(['m0']); await dragBy('m0', [12 * u[0], 12 * u[1]]);
    var TG = await state();
    ok(t3 + ', at its floor, m0 dragged towards m1: m0 held, the second circle not under its floor', chord(TG) >= chord(TF) - 0.5 && TG.L[1].r >= TF.L[1].r - 0.5 && through(TG) && !allOn(TG, isP3).length, JSON.stringify([chord(TF), chord(TG), TF.L[1], TG.L[1]]));
    if (TG.t !== TF.t) await key('Control+z');
    await undo(t3 + ', the second circle\'s Diameter', T0);
    // Shift drag of m0: the second circle removed (N4)
    await select(['m0']); await dragBy('m0', [0, 120], true);
    var TS = await state();
    ok(t3 + ', Shift drag of m0: off the first circle, the second circle removed', TS.L.length === 1 && TS.L[0].m.indexOf('m0') < 0 && TS.L[0].m.indexOf('m2') >= 0, JSON.stringify(TS.L.map(function (c) { return c.m; })));
    await undo(t3 + ', Shift drag of m0', T0);
    // the first circle's Diameter: the second fitted again through m0 and m1 (N6)
    await pickCircle(T0.L[0], 'x', 'm2');
    await page.fill('#m2-ed-cdiam', String(Math.round(2 * T0.L[0].r) + 40)); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1800);
    var TD = await state();
    ok(t3 + ', the first circle\'s Diameter: grown, the second through m0 and m1 where they went, scaled with the chord', Math.abs(TD.L[0].r - T0.L[0].r - 20) < 0.5 && !near(cen(TD.B.m0), cen(T0.B.m0), 1) && through(TD) && scaled(TD), JSON.stringify([TD.L, chord(T0), chord(TD)]));
    ok(t3 + ', the first circle\'s Diameter: every member on its circles', !allOn(TD, isP3).length, JSON.stringify(allOn(TD, isP3)));
    await undo(t3 + ', the first circle\'s Diameter', T0);
    // the second circle moved, and its Diameter: the first circle, m0 and m1 where they were (N5)
    var kept = function (S) { return same(T0.L[0], S.L[0]) && near(cen(S.B.m0), cen(T0.B.m0), 0.01) && near(cen(S.B.m1), cen(T0.B.m1), 0.01) && through(S); };
    await moveCircle(T0.L[1], 'x', 'm2', [25, -20]);
    var TM = await state();
    ok(t3 + ', the second circle moved: it moved, the first circle, m0 and m1 where they were, it still through both', !same(T0.L[1], TM.L[1], 1) && kept(TM), JSON.stringify(TM.L));
    ok(t3 + ', the second circle moved: every member on its circles', !allOn(TM, isP3).length, JSON.stringify(allOn(TM, isP3)));
    await undo(t3 + ', the second circle moved', T0);
    await pickCircle(T0.L[1], 'x', 'm2');
    await page.fill('#m2-ed-cdiam', String(Math.round(2 * T0.L[1].r) + 40)); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1800);
    var TR = await state();
    ok(t3 + ', the second circle\'s Diameter: grown, the first circle, m0 and m1 where they were', Math.abs(TR.L[1].r - T0.L[1].r - 20) < 0.5 && kept(TR), JSON.stringify(TR.L));
    ok(t3 + ', the second circle\'s Diameter: every member on its circles', !allOn(TR, isP3).length, JSON.stringify(allOn(TR, isP3)));
    await undo(t3 + ', the second circle\'s Diameter', T0);
  }
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
