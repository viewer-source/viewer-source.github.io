// One main circle and one joined circle (notes/make-a-circle/main-circle.md, N1 to N7, piece 1: the joint in one place),
// on the scenario maps of the site's data repository (test-maps/circles-forgiving/main-*, written by
// tools/circles-forgiving/make_cases.py), each opened by Add map from file.
// Part 1: the owner's methionine and folate pair as saved (main-methionine-folate, as in the owner's recording, MTR on
//   the methionine circle only): the two circles independent (book/circles-spaces.md, rule 4), MTR dragged leaves the
//   folate circle where it is. The folate circle removed and made again with MTR in the selection: MTR a member of both,
//   where it was, the folate circle through its two ports (rules 6 and 7), its centre outside the methionine circle.
//   MTR dragged along the methionine circle: during the drag, at each of three steps, the methionine ring where it was,
//   the folate ring moved with its size, every folate molecule drawn on it; after the drop the folate circle through
//   both ports, its size kept (rule 8), one undo step back byte for byte. The same by an arrow key. Shift drag of MTR and
//   Take off the circle on it: MTR off the methionine circle, the folate circle removed (its members kept, its lines
//   straight). The methionine circle moved: the folate circle carried by MTR's shift. The folate circle moved outward:
//   the methionine circle and MTR where they were, the folate circle still through both ports.
// Part 2 (N1): main-three-loops: loop A made, loop B joined to it at m1 made; loop C, joined to B at x, not offered
//   (nothing joins a joined circle); loop D, joined to A at m3, offered (a main takes several joined circles, each on
//   its own). m1 dragged along A: B carried, D where it was; m3 by an arrow key: D carried, B where it was; A moved:
//   B and D carried by their joints; B moved: A and D where they were. Every member on its circles, one undo step each.
// Part 3 (N3, piece 2): shared-two-molecules: the first circle made, the second joined to it at m0 and m1 (p0 between
//   them on the first only). m0 dragged along the first circle away from m1, then towards it: during the drag, at each
//   of three steps, the first ring where it was and the second drawn round, m0, m1 and its molecules on it; after the
//   drop the first circle unmoved, the second through m0 and m1, its own items moved less than m0 (of the circles
//   through both, the one they lie closest to; rule 8, changed on the owner's recording); one undo step. The same by an arrow key. The second circle's Diameter typed
//   under its floor (held at the smallest), then m0 dragged towards m1: m0 held (the chord not shorter), the second
//   circle not under its floor. Shift drag of m0: the second circle removed. The first circle's Diameter typed: the
//   second fitted again through m0 and m1 where they went. The second circle moved and its Diameter typed: the first
//   circle, m0 and m1 where they were, the second still through both.
// Part 4 (N1, two joined circles crossing): main-two-joined-tca (the base map of the demo's citric acid, glyoxylate
//   and methylcitrate cycles): the citric acid cycle made, the glyoxylate loop joined at isocitrate and malate, then
//   the methylcitrate loop joined at oxaloacetate and succinate, offered though its stretch on the main passes malate
//   (the glyoxylate circle's crossing item, staying the main's). The two joined circles share no member. Malate slid
//   along the main by an arrow key: the glyoxylate circle fitted again, the methylcitrate circle where it was;
//   succinate by an arrow key: the methylcitrate circle fitted again, the glyoxylate circle where it was; the main
//   moved: both carried. Every member on its circles, one undo step each.
// Part 5 (two joined circles at one crossing item): main-three-joined-tca, the same with the GABA shunt: the GABA loop
//   joined at 2-oxoglutarate and succinate, offered though succinate is the methylcitrate circle's crossing item too.
//   Succinate slid by an arrow key: both circles through it fitted again, the glyoxylate circle where it was;
//   2-oxoglutarate: the GABA circle alone; each joined circle's Diameter: it alone changes, every crossing item where it
//   was; the main moved: all three carried. Every member on its circles, undo back byte for byte.
// Nothing is saved (no token). No script error.
//   node tests/circle-main.js [base address] [viewer folder] --data=<clone of the site's data repository> [--only=1|2|3|4|5]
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
    return !!(await page.$('.m2-cx >> text="Make a circle (experimental)"'));
  };
  var makeOn = async function (sel, rc) {
    await select(sel);
    var offered = await menu(rc);
    if (offered) { await page.click('.m2-cx >> text="Make a circle (experimental)"'); await page.waitForTimeout(1800); }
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
    var t = 'part 1 (MTR, the methionine and folate pair)', FOLM = ['thf', 'mlthf', 'mthf'], FOL = ['mthf', 'pMTR', 'thf', 'pSHMT', 'mlthf', 'pMTHFR'];
    await openFile(path.join(DIR, 'main-methionine-folate.sbgn'));
    
    var Sa = await state(), isP = await procs();
    ok(t + ': two circles read, MTR on the methionine one only', Sa.L.length === 2 && Sa.L[0].m.indexOf('pMTR') >= 0 && Sa.L[1].m.indexOf('pMTR') < 0, JSON.stringify(Sa.L.map(function (c) { return c.m; })));
    if (Sa.L.length !== 2) throw new Error('no pair');
    // 0. independent (circles-spaces.md, rule 4): MTR beside the folate circle joins nothing; dragged, the folate circle stays
    await select(['pMTR']); await dragBy('pMTR', [0, -40]);
    var Sb = await state();
    ok(t + ', MTR beside the folate circle dragged: the folate circle where it was', Sb.L.length === 2 && same(Sa.L[1], Sb.L[1]), JSON.stringify(Sb.L));
    await undo(t + ', MTR beside the folate circle dragged', Sa);
    // the folate circle removed, then made again with MTR in the selection: MTR a member of both (rules 6 and 7)
    await pickCircle(Sa.L[1], 'hcy', 'thf'); await key('Delete');
    ok(t + ': the folate circle removed', (await circles()).length === 1);
    ok(t + ': Make a circle on the folate loop with MTR offered', await makeOn(FOL, 'thf'));
    var S0 = await state(), cm = S0.L[1];
    ok(t + ', made: MTR a member of both circles', S0.L.length === 2 && S0.L[0].m.indexOf('pMTR') >= 0 && !!cm && cm.m.indexOf('pMTR') >= 0, JSON.stringify(S0.L.map(function (c) { return c.m; })));
    if (S0.L.length !== 2) throw new Error('not made');
    ok(t + ', made: MTR where it was, on the methionine circle', near(cen(Sa.B.pMTR), cen(S0.B.pMTR), 0.01) && same(Sa.L[0], S0.L[0]));
    // the crossing points: MTR's two ports, the ends of 5-methyl-THF's line in and THF's line out
    var ends = function (S) { var g = function (id, w) { var m = new RegExp('<arc id="' + id + '"[\\s\\S]*?<' + w + ' x="([^"]+)" y="([^"]+)"').exec(S.t); return m ? [parseFloat(m[1]), parseFloat(m[2])] : null; }; return { in: g('a9', 'end'), out: g('a10', 'start') }; };
    var offC = function (c, p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r); };
    var through = function (S) { var E = ends(S); return !!E.in && !!E.out && offC(S.L[1], E.in) <= 1 && offC(S.L[1], E.out) <= 1 && offC(S.L[0], E.in) <= 1 && offC(S.L[0], E.out) <= 1; };
    var allOn2 = function (S) { var offs = []; S.L.forEach(function (c, k) { c.m.forEach(function (id) { if (k === 1 && id === 'pMTR') return; if (!onIt(c, S.B[id], isP[id])) offs.push(id); }); }); return offs; };
    ok(t + ', made: the folate circle through MTR\'s two ports, each on both circles', through(S0), JSON.stringify([ends(S0), S0.L]));
    ok(t + ', made: every other member on its circle', !allOn2(S0).length, JSON.stringify(allOn2(S0)));
    var c1 = S0.L[0];
    ok(t + ', made: the folate circle\'s centre outside the methionine circle', Math.hypot(cm.x - c1.x, cm.y - c1.y) > c1.r, JSON.stringify(S0.L));
    // 1. MTR dragged up along the methionine circle: the folate circle goes round with it, its size kept (rule 8)
    await select(['pMTR']);
    await dragSteps('pMTR', [0, -70], FOLM, async function (s, R0, R, P0, P) {
      var off = FOLM.filter(function (id) { return Math.abs(Math.hypot(P[id][0] - R[1][0], P[id][1] - R[1][1]) - R[1][2]) > 3; });
      ok(t + ', drag step ' + s + ': the methionine ring where it was', near(R[0], R0[0], 1) && Math.abs(R[0][2] - R0[0][2]) < 1, JSON.stringify([R0[0], R[0]]));
      ok(t + ', drag step ' + s + ': the folate ring moved, its size kept', !near(R[1], R0[1], 1) && Math.abs(R[1][2] - R0[1][2]) < 1, JSON.stringify([R0[1], R[1]]));
      ok(t + ', drag step ' + s + ': every folate molecule drawn on the folate ring', !off.length, JSON.stringify(off));
    });
    var S1 = await state(), w1 = shiftOf(S0.B, S1.B, 'pMTR');
    ok(t + ', dragged: MTR moved along the methionine circle', Math.hypot(w1[0], w1[1]) > 5 && onIt(S1.L[0], S1.B.pMTR, true), JSON.stringify(w1));
    ok(t + ', dragged: the methionine circle unmoved', same(S0.L[0], S1.L[0]), JSON.stringify([S0.L[0], S1.L[0]]));
    ok(t + ', dragged: the folate circle moved, its size kept, through MTR\'s two ports', !same(S0.L[1], S1.L[1], 1) && Math.abs(S1.L[1].r - S0.L[1].r) < 0.5 && through(S1), JSON.stringify([ends(S1), S0.L[1], S1.L[1]]));
    ok(t + ', dragged: every other member on its circle', !allOn2(S1).length, JSON.stringify(allOn2(S1)));
    await undo(t + ', dragged', S0);
    // 2. an arrow key
    await select(['pMTR']); await key('ArrowUp');
    var S2 = await state(), w2 = shiftOf(S0.B, S2.B, 'pMTR');
    ok(t + ', an arrow key: MTR moved, the methionine circle unmoved', Math.hypot(w2[0], w2[1]) > 0.5 && same(S0.L[0], S2.L[0]), JSON.stringify([w2, S2.L[0]]));
    ok(t + ', an arrow key: the folate circle through MTR\'s two ports, its size kept', through(S2) && Math.abs(S2.L[1].r - S0.L[1].r) < 0.5, JSON.stringify([ends(S2), S2.L[1]]));
    ok(t + ', an arrow key: every other member on its circle', !allOn2(S2).length, JSON.stringify(allOn2(S2)));
    await undo(t + ', an arrow key', S0);
    // 3. Shift drag, and Take off the circle: MTR off the methionine circle, the folate circle removed (rule 8)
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
    // 4. the methionine circle moved: the folate circle carried, its size kept
    await moveCircle(S0.L[0], 'hcy', 'thf', [-30, 25]);
    var S4 = await state(), w4 = shiftOf(S0.B, S4.B, 'pMTR');
    ok(t + ', the methionine circle moved: the folate circle carried by MTR\'s shift, its size kept', Math.hypot(w4[0], w4[1]) > 5 && near([S4.L[1].x - S0.L[1].x, S4.L[1].y - S0.L[1].y], w4, 0.5) && Math.abs(S4.L[1].r - S0.L[1].r) < 0.5 && through(S4), JSON.stringify([w4, S4.L]));
    ok(t + ', the methionine circle moved: every other member on its circle', !allOn2(S4).length, JSON.stringify(allOn2(S4)));
    await undo(t + ', the methionine circle moved', S0);
    // 5. the folate circle moved outward (two crossing points leave it that one way): the methionine circle and MTR where
    // they were, the folate circle larger and still through the ports
    var du = [S0.L[1].x - S0.L[0].x, S0.L[1].y - S0.L[0].y], dl = Math.hypot(du[0], du[1]);   // its one free way with two crossing points: along the line from the methionine centre
    var grab = null;   // a free spot inside it (its centre may hold an enzyme riding with its process): selected when its band shows
    for (var f of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.5, 0.2], [-0.5, -0.2]]) {
      var q5 = await toScr([S0.L[1].x + f[0] * S0.L[1].r, S0.L[1].y + f[1] * S0.L[1].r], 'hcy', 'thf'); await clear(); await page.mouse.click(q5[0], q5[1]); await page.waitForTimeout(400);
      if (await page.$('.m2-ed-ringsel')) { grab = q5; break; }
    }
    ok(t + ': the folate circle selected by a click inside it', !!grab);
    if (grab) { await page.mouse.move(grab[0], grab[1]); await page.mouse.down(); await page.mouse.move(grab[0] + 40 * du[0] / dl, grab[1] + 40 * du[1] / dl, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1800); }
    var S5 = await state();
    ok(t + ', the folate circle moved outward: it moved, the methionine circle and MTR where they were', !same(S0.L[1], S5.L[1], 1) && same(S0.L[0], S5.L[0]) && near(cen(S0.B.pMTR), cen(S5.B.pMTR), 0.01), JSON.stringify([S0.L[1], S5.L]));
    ok(t + ', the folate circle moved: still through MTR\'s two ports, every other member on its circle', through(S5) && !allOn2(S5).length, JSON.stringify([ends(S5), allOn2(S5)]));
    await undo(t + ', the folate circle moved', S0);
  }
  if (!only || only === '2') {
    var t2 = 'part 2 (N1, main-three-loops)';
    await openFile(path.join(DIR, 'main-three-loops.sbgn'));
    ok(t2 + ': loop A made', await makeOn(A, 'm0'));
    ok(t2 + ': loop B, joined to A at m1, offered', await makeOn(B, 'x'));
    ok(t2 + ': two circles', (await circles()).length === 2);
    ok(t2 + ': loop C, joined to B at x, not offered', !(await makeOn(C3, 'u')));
    ok(t2 + ': loop D, joined to A at m3, offered', await makeOn(D, 'z'));
    var U0 = await state(), isP2 = await procs();
    ok(t2 + ': three circles, B and D each sharing one member with A only', U0.L.length === 3 && U0.L[1].m.indexOf('m1') >= 0 && U0.L[2].m.indexOf('m3') >= 0 && !U0.L[1].m.some(function (id) { return U0.L[2].m.indexOf(id) >= 0; }), JSON.stringify(U0.L.map(function (c) { return c.m; })));
    if (U0.L.length !== 3) throw new Error('no third circle');
    ok(t2 + ': every member on its circles', !allOn(U0, isP2).length, JSON.stringify(allOn(U0, isP2)));
    var tang = function (S, id) { var p = cen(S.B[id]), c = S.L[0], v = [p[0] - c.x, p[1] - c.y], l = Math.hypot(v[0], v[1]); return [-v[1] / l, v[0] / l]; };
    var mv1 = tang(U0, 'm1'), z1 = await nodeAt('m0'), z2 = await nodeAt('m2'), sc = Math.hypot(z2[0] - z1[0], z2[1] - z1[1]) / Math.hypot.apply(null, shiftOf(U0.B, U0.B, 'm0').map(function (v, k) { return cen(U0.B.m2)[k] - cen(U0.B.m0)[k]; }));
    await select(['m1']); await dragBy('m1', [14 * sc * mv1[0], 14 * sc * mv1[1]]);
    var U1 = await state();
    ok(t2 + ', m1 dragged along A: A where it was, m1 moved on it', same(U0.L[0], U1.L[0]) && !near(cen(U0.B.m1), cen(U1.B.m1), 2) && onIt(U1.L[0], U1.B.m1, false), JSON.stringify([U0.L[0], U1.L[0], U1.B.m1]));
    ok(t2 + ', m1 dragged along A: B carried with its size, D where it was', !same(U0.L[1], U1.L[1], 1) && Math.abs(U0.L[1].r - U1.L[1].r) < 0.05 && same(U0.L[2], U1.L[2]) && near(cen(U0.B.z), cen(U1.B.z), 0.01), JSON.stringify([U0.L, U1.L]));
    ok(t2 + ', m1 dragged along A: every member on its circles', !allOn(U1, isP2).length, JSON.stringify(allOn(U1, isP2)));
    await undo(t2 + ', m1 dragged along A', U0);
    var t3d = tang(U0, 'm3'), kk = Math.abs(t3d[0]) > Math.abs(t3d[1]) ? (t3d[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (t3d[1] > 0 ? 'ArrowDown' : 'ArrowUp');
    await select(['m3']); await key(kk);
    var U2 = await state();
    ok(t2 + ', m3 by an arrow key: A where it was, D carried, B where it was', same(U0.L[0], U2.L[0]) && !same(U0.L[2], U2.L[2], 0.1) && same(U0.L[1], U2.L[1]) && near(cen(U0.B.x), cen(U2.B.x), 0.01), JSON.stringify([U0.L, U2.L]));
    ok(t2 + ', m3 by an arrow key: every member on its circles', !allOn(U2, isP2).length, JSON.stringify(allOn(U2, isP2)));
    await undo(t2 + ', m3 by an arrow key', U0);
    await moveCircle(U0.L[0], 'x', 'z', [40, 25]);
    var U3 = await state();
    ok(t2 + ', A moved: B and D carried with their sizes', !same(U0.L[0], U3.L[0], 1) && [1, 2].every(function (k) { return !same(U0.L[k], U3.L[k], 1) && Math.abs(U0.L[k].r - U3.L[k].r) < 0.05; }), JSON.stringify([U0.L, U3.L]));
    ok(t2 + ', A moved: every member on its circles', !allOn(U3, isP2).length, JSON.stringify(allOn(U3, isP2)));
    await undo(t2 + ', A moved', U0);
    await moveCircle(U0.L[1], 'x', 'z', [30, -20]);
    var U4 = await state();
    var g = shiftOf(U0.B, U4.B, 'u'), back = function (c) { return { x: c.x - g[0], y: c.y - g[1], r: c.r }; };   // u, on no circle: the map's own shift when a member goes past its top or left edge
    ok(t2 + ', B moved: A and D where they were, m1 where it was', !same(U0.L[1], back(U4.L[1]), 1) && same(U0.L[0], back(U4.L[0])) && same(U0.L[2], back(U4.L[2])) && near(cen(U0.B.m1), [cen(U4.B.m1)[0] - g[0], cen(U4.B.m1)[1] - g[1]], 0.01), JSON.stringify([g, U0.L, U4.L]));
    ok(t2 + ', B moved: every member on its circles', !allOn(U4, isP2).length, JSON.stringify(allOn(U4, isP2)));
    await undo(t2 + ', B moved', U0);
  }
  if (!only || only === '4') {
    var t4 = 'part 4 (N1, two joined circles crossing)';
    var TCA = ['oaa', 'pCS', 'cit', 'pACN', 'icit', 'pIDH', 'akg', 'pOGDH', 'sca', 'pSCS', 'suc', 'pSDH', 'fum', 'pFUM', 'mal', 'pMDH'];
    var GLX = ['icit', 'pICL', 'glx', 'pMS', 'mal', 'pMDH', 'oaa', 'pCS', 'cit', 'pACN'];
    var MCC = ['oaa', 'pPRPC', 'mcit', 'pPRPD', 'mcac', 'pACNB', 'micit', 'pPRPB', 'suc', 'pSDH', 'fum', 'pFUM', 'mal', 'pMDH'];
    await openFile(path.join(DIR, 'main-two-joined-tca.sbgn'));
    ok(t4 + ': the citric acid cycle made', await makeOn(TCA, 'akg'));
    ok(t4 + ': the glyoxylate loop, joined at isocitrate and malate, made', await makeOn(GLX, 'glx'));
    ok(t4 + ': the methylcitrate loop, joined at oxaloacetate and succinate past malate, offered', await makeOn(MCC, 'mcac'));
    var W0 = await state(), isP4 = await procs();
    ok(t4 + ': three circles, the two joined ones sharing no member', W0.L.length === 3 && !W0.L[1].m.some(function (id) { return W0.L[2].m.indexOf(id) >= 0; }) && ['icit', 'mal'].every(function (id) { return W0.L[1].m.indexOf(id) >= 0; }) && ['oaa', 'suc'].every(function (id) { return W0.L[2].m.indexOf(id) >= 0; }) && W0.L[2].m.indexOf('mal') < 0, JSON.stringify(W0.L.map(function (c) { return c.m; })));
    if (W0.L.length !== 3) throw new Error('no third circle');
    ok(t4 + ': every member on its circles', !allOn(W0, isP4).length, JSON.stringify(allOn(W0, isP4)));
    var tg = function (id) { var p = cen(W0.B[id]), c = W0.L[0], v = [p[0] - c.x, p[1] - c.y]; return [-v[1], v[0]]; }, arrow = function (t) { return Math.abs(t[0]) > Math.abs(t[1]) ? (t[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (t[1] > 0 ? 'ArrowDown' : 'ArrowUp'); };
    var slide = async function (id, moved, kept) {
      await select([id]); await key(arrow(tg(id))); await key(arrow(tg(id)));
      var S = await state();
      ok(t4 + ', ' + id + ' by an arrow key: the main where it was, the circle through it fitted again, the other where it was', same(W0.L[0], S.L[0]) && !near(cen(W0.B[id]), cen(S.B[id]), 0.3) && !same(W0.L[moved], S.L[moved], 0.05) && same(W0.L[kept], S.L[kept]), JSON.stringify([W0.L, S.L]));
      ok(t4 + ', ' + id + ' by an arrow key: every member on its circles', !allOn(S, isP4).length, JSON.stringify(allOn(S, isP4)));
      await key('Control+z'); await key('Control+z');
      ok(t4 + ', ' + id + ': two undo steps, back byte for byte', (await now()) === W0.t);
    };
    await slide('mal', 1, 2);
    await slide('suc', 2, 1);
    await moveCircle(W0.L[0], 'akg', 'mcac', [30, 20]);
    var W3 = await state();
    ok(t4 + ', the main moved: both joined circles carried with their sizes', !same(W0.L[0], W3.L[0], 1) && [1, 2].every(function (k) { return !same(W0.L[k], W3.L[k], 1) && Math.abs(W0.L[k].r - W3.L[k].r) < 0.05; }), JSON.stringify([W0.L, W3.L]));
    ok(t4 + ', the main moved: every member on its circles', !allOn(W3, isP4).length, JSON.stringify(allOn(W3, isP4)));
    await undo(t4 + ', the main moved', W0);
  }
  if (!only || only === '5') {
    var t5 = 'part 5 (two joined circles at one crossing item)';
    var TCA5 = ['oaa', 'pCS', 'cit', 'pACN', 'icit', 'pIDH', 'akg', 'pOGDH', 'sca', 'pSCS', 'suc', 'pSDH', 'fum', 'pFUM', 'mal', 'pMDH'];
    var GLX5 = ['icit', 'pICL', 'glx', 'pMS', 'mal', 'pMDH', 'oaa', 'pCS', 'cit', 'pACN'];
    var MCC5 = ['oaa', 'pPRPC', 'mcit', 'pPRPD', 'mcac', 'pACNB', 'micit', 'pPRPB', 'suc', 'pSDH', 'fum', 'pFUM', 'mal', 'pMDH'];
    var GAB5 = ['akg', 'pGDH', 'glu', 'pGAD', 'gaba', 'pGABT', 'ssa', 'pGABD', 'suc', 'pSCS', 'sca', 'pOGDH'];
    await openFile(path.join(DIR, 'main-three-joined-tca.sbgn'));
    ok(t5 + ': the citric acid cycle made', await makeOn(TCA5, 'akg'));
    ok(t5 + ': the glyoxylate loop made', await makeOn(GLX5, 'glx'));
    ok(t5 + ': the methylcitrate loop made', await makeOn(MCC5, 'mcac'));
    ok(t5 + ': the GABA loop, joined at 2-oxoglutarate and succinate, succinate on the methylcitrate circle too, offered', await makeOn(GAB5, 'gaba'));
    var V0 = await state(), isP5 = await procs();
    ok(t5 + ': four circles, succinate on the main, the methylcitrate and the GABA circles', V0.L.length === 4 && [0, 2, 3].every(function (k) { return V0.L[k].m.indexOf('suc') >= 0; }) && V0.L[3].m.indexOf('akg') >= 0, JSON.stringify(V0.L.map(function (c) { return c.m; })));
    if (V0.L.length !== 4) throw new Error('no fourth circle');
    ok(t5 + ': every member on its circles', !allOn(V0, isP5).length, JSON.stringify(allOn(V0, isP5)));
    var tg5 = function (id) { var p = cen(V0.B[id]), c = V0.L[0], v = [p[0] - c.x, p[1] - c.y]; return [-v[1], v[0]]; }, arrow5 = function (t) { return Math.abs(t[0]) > Math.abs(t[1]) ? (t[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (t[1] > 0 ? 'ArrowDown' : 'ArrowUp'); };
    var slide5 = async function (id, moved, kept) {
      await select([id]); await key(arrow5(tg5(id))); await key(arrow5(tg5(id)));
      var S = await state();
      ok(t5 + ', ' + id + ' by an arrow key: the main where it was, ' + moved.length + ' circle(s) through it fitted again, the others where they were', same(V0.L[0], S.L[0]) && !near(cen(V0.B[id]), cen(S.B[id]), 0.3) && moved.every(function (k) { return !same(V0.L[k], S.L[k], 0.05); }) && kept.every(function (k) { return same(V0.L[k], S.L[k]); }), JSON.stringify([V0.L, S.L]));
      ok(t5 + ', ' + id + ' by an arrow key: every member on its circles', !allOn(S, isP5).length, JSON.stringify(allOn(S, isP5)));
      await key('Control+z'); await key('Control+z');
      ok(t5 + ', ' + id + ': two undo steps, back byte for byte', (await now()) === V0.t);
    };
    await slide5('suc', [2, 3], [1]);
    await slide5('akg', [3], [1, 2]);
    // each joined circle's Diameter: it alone changes
    for (var q5 = 1; q5 <= 3; q5++) {
      var c5 = V0.L[q5], m5 = V0.L[0], v5 = [c5.x - m5.x, c5.y - m5.y], l5 = Math.hypot(v5[0], v5[1]) || 1;
      await pickCircle({ x: c5.x + v5[0] / l5 * c5.r * 0.5, y: c5.y + v5[1] / l5 * c5.r * 0.5 }, 'akg', 'mcac');   // a free place inside it, away from the main (its centre may hold a node)
      await page.fill('#m2-ed-cdiam', String(Math.round(2 * V0.L[q5].r) + 60)); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1800);
      var SR = await state();
      var d5 = [SR.L[0].x - V0.L[0].x, SR.L[0].y - V0.L[0].y], back5 = function (c) { return { x: c.x - d5[0], y: c.y - d5[1], r: c.r }; };   // the map's own shift, when a circle grows past its edge, taken off
      ok(t5 + ', joined circle ' + q5 + '\'s Diameter: grown, the others and every crossing item where they were', Math.abs(SR.L[q5].r - V0.L[q5].r - 30) < 0.5 && Math.abs(SR.L[0].r - V0.L[0].r) < 0.01 && [1, 2, 3].every(function (k) { return k === q5 || same(V0.L[k], back5(SR.L[k])); }) && ['icit', 'mal', 'oaa', 'suc', 'akg'].every(function (id) { var p = cen(SR.B[id]); return near([p[0] - d5[0], p[1] - d5[1]], cen(V0.B[id]), 0.01); }), JSON.stringify([V0.L, SR.L]));
      ok(t5 + ', joined circle ' + q5 + '\'s Diameter: every member on its circles', !allOn(SR, isP5).length, JSON.stringify(allOn(SR, isP5)));
      await undo(t5 + ', joined circle ' + q5 + '\'s Diameter', V0);
    }
    await moveCircle(V0.L[0], 'akg', 'mcac', [30, 20]);
    var V3 = await state();
    ok(t5 + ', the main moved: the three joined circles carried with their sizes', !same(V0.L[0], V3.L[0], 1) && [1, 2, 3].every(function (k) { return !same(V0.L[k], V3.L[k], 1) && Math.abs(V0.L[k].r - V3.L[k].r) < 0.05; }), JSON.stringify([V0.L, V3.L]));
    ok(t5 + ', the main moved: every member on its circles', !allOn(V3, isP5).length, JSON.stringify(allOn(V3, isP5)));
    await undo(t5 + ', the main moved', V0);
  }
  if (!only || only === '3') {
    var t3 = 'part 3 (N3, joined at m0 and m1)', UPM = ['x', 'y'];
    await openFile(path.join(DIR, 'shared-two-molecules.sbgn'));
    var L0 = await circles();
    if (!(L0.length === 2 && L0[0].m.indexOf('m2') >= 0)) { ok(t3 + ': the first circle made', await makeOn(SQ, 'm2')); ok(t3 + ': the second circle, through m0 and m1, made', await makeOn(UP, 'x')); }
    var T0 = await state(), isP3 = await procs();
    ok(t3 + ': two circles, m0 and m1 on both, p0 on the first only', T0.L.length === 2 && ['m0', 'm1'].every(function (id) { return T0.L.every(function (c) { return c.m.indexOf(id) >= 0; }); }) && T0.L[1].m.indexOf('p0') < 0, JSON.stringify(T0.L.map(function (c) { return c.m; })));
    if (T0.L.length !== 2) throw new Error('no pair');
    var chord = function (S) { return Math.hypot.apply(null, shiftOf(S.B, S.B, 'm0').map(function (v, k) { return cen(S.B.m1)[k] - cen(S.B.m0)[k]; })); };
    var through = function (S) { return ['m0', 'm1'].every(function (id) { var p = cen(S.B[id]); return Math.abs(Math.hypot(p[0] - S.L[1].x, p[1] - S.L[1].y) - S.L[1].r) <= TOL; }); };
    var scaled = function (S) { return Math.abs(S.L[1].r / T0.L[1].r - chord(S) / chord(T0)) < 0.01; };
    // the second circle's own items stayed: none moved as far as m0 did (rule 8, changed on the owner's recording
    // of citrulline on the urea and citrulline-NO circles: of the circles through m0 and m1, the one they lie closest to)
    var steadier = function (S) { var d0 = Math.hypot.apply(null, shiftOf(T0.B, S.B, 'm0')); return ['x', 'y', 'q0', 'q1', 'q2'].every(function (id) { return Math.hypot.apply(null, shiftOf(T0.B, S.B, id)) < d0; }); };
    var moves = function (S) { return ['m0', 'x', 'y', 'q0', 'q1', 'q2'].map(function (id) { return +Math.hypot.apply(null, shiftOf(T0.B, S.B, id)).toFixed(1); }); };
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
      ok(tag + ': the second circle through m0 and m1, its own items moved less than m0', through(S) && steadier(S), JSON.stringify([moves(S), T0.L[1], S.L[1]]));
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
    ok(t3 + ', an arrow key: the second circle through m0 and m1, its own items moved less than m0', through(T2) && steadier(T2), JSON.stringify([moves(T2), T2.L[1]]));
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
