// The urea cycle and its shunt crossing at two process ports (book/circles-spaces.md, rules 6 to 8, piece 3), on a copy
// of the demo's urea cycle (test-maps/circles-forgiving/shared-urea-shunt, written by tools/circles-forgiving/make_cases.py),
// opened by Add map from file, Process on its line ticked (the shunt's steps sit on their lines).
// Made: Make a circle on the shunt (ASS1, argininosuccinate, ASL, fumarate, FH, malate, MDH, oxaloacetate, GOT,
//   aspartate): the run on the urea circle is ASS1, argininosuccinate, ASL; ASS1 and ASL members of both circles,
//   argininosuccinate the urea circle's alone. The urea circle and everything on it where they were; the new circle
//   through ASS1's input port (where aspartate's line ends) and ASL's output port (where fumarate's line starts), each on
//   both circles, its centre outside the urea circle, its other members on it; the line from aspartate to ASS1 and the
//   line from ASL to fumarate the new circle's own, argininosuccinate's two lines the urea circle's. Undone, back byte
//   for byte; redone, the same file.
// Gestures (rule 8), each one undo step back byte for byte, after each both circles kept with their members, every
//   member on its circle, the shunt circle through both ports: ASS1 dragged up along the urea circle (during the drag, at
//   each of three steps, the urea ring where it was, the shunt ring moved, every shunt molecule drawn on it; after the
//   drop the urea circle unmoved, the shunt circle grown as the ports part); ASL dragged left; ASS1 moved by an arrow
//   key; the urea circle's Diameter typed; the shunt circle moved (the urea circle, ASS1 and ASL where they were);
//   fumarate and malate selected and dragged together (both slid along the shunt circle, which stays); the urea circle
//   removed (the shunt circle kept with its own seven members, all on it; ASS1 and ASL let go); Shift drag of ASS1: off
//   the urea circle, the shunt circle removed.
// The file as saved opened again: both circles kept with their members, each circle's own lines as before.
// Nothing is saved (no token). No script error.
//   node tests/circle-urea.js [base address] [viewer folder] --data=<clone of the site's data repository>
var { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), DIR = path.join(data, 'test-maps', 'circles-forgiving');
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var TOL = 2;
var UREA = ['orn', 'pOTC', 'cit', 'pASS', 'as', 'pASL', 'arg', 'pARG'], SHUNT = ['pASS', 'as', 'pASL', 'fum', 'pFH', 'mal', 'pMDH', 'oaa', 'pGOT', 'asp'];
var WANT = ['pASS', 'pASL', 'fum', 'pFH', 'mal', 'pMDH', 'oaa', 'pGOT', 'asp'], MOLS = ['fum', 'mal', 'oaa', 'asp'];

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
  var ownLines = function () { return page.evaluate(function () { return window.m2EditOwnLines ? window.m2EditOwnLines() : {}; }); };
  var boxes = function () { return page.evaluate(function () {   // the glyphs' boxes, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0];
      if (bb && g.parentNode.localName === 'map') o[g.getAttribute('id')] = ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); });
    });
    return o;
  }); };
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
  var makeOn = async function (sel, rc) {
    await select(sel);
    var p0 = await nodeAt(rc);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await page.waitForTimeout(400);
    var it = await page.$('.m2-cx >> text="Make a circle"');
    if (it) { await it.click(); await page.waitForTimeout(1800); } else await page.keyboard.press('Escape');
    await clear();
    return !!it;
  };
  var setEq = function (a, z) { return !!a && !!z && a.slice().sort().join() === z.slice().sort().join(); };
  var cen = function (bx) { return [bx[0] + bx[2] / 2, bx[1] + bx[3] / 2]; };
  var offC = function (c, p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r); };
  var onIt = function (c, bx, proc) {   // a molecule's centre on the circle; a process's on its rail (its side middles on it)
    var p = cen(bx), d = Math.hypot(p[0] - c.x, p[1] - c.y);
    if (!proc) return Math.abs(d - c.r) <= TOL;
    var phi = Math.atan2(p[1] - c.y, p[0] - c.x), s = (Math.abs(Math.sin(phi)) >= Math.abs(Math.cos(phi)) ? bx[2] : bx[3]) / 2;
    return Math.abs(d - Math.sqrt(Math.max(0, c.r * c.r - s * s))) <= TOL || Math.abs(d - c.r) <= TOL;
  };
  var same = function (c0, c1, e) { return Math.abs(c0.x - c1.x) <= (e || 0.01) && Math.abs(c0.y - c1.y) <= (e || 0.01) && Math.abs(c0.r - c1.r) <= (e || 0.01); };
  var state = async function () { return { L: await circles(), B: await boxes(), O: await ownLines(), t: await now() }; };
  // the crossing points: ASS1's input port (aspartate's line ends there), ASL's output port (fumarate's line starts there)
  var ports = function (S) { var g = function (id, w) { var m = new RegExp('<arc id="' + id + '"[\\s\\S]*?<' + w + ' x="([^"]+)" y="([^"]+)"').exec(S.t); return m ? [parseFloat(m[1]), parseFloat(m[2])] : null; }; return { ass: g('a29', 'end'), asl: g('a28', 'start') }; };
  var through = function (S) { var E = ports(S); return S.L.length === 2 && !!E.ass && !!E.asl && [E.ass, E.asl].every(function (q) { return offC(S.L[0], q) <= 1 && offC(S.L[1], q) <= 1; }); };
  var said = function (S) { return JSON.stringify([ports(S), S.L]); };
  var allOn = function (S, isP) { var offs = []; S.L.forEach(function (c, k) { c.m.forEach(function (id) { if (k === 1 && (id === 'pASS' || id === 'pASL')) return; if (!onIt(c, S.B[id], isP[id])) offs.push(id); }); }); return offs; };   // the shared processes on the urea circle; on the shunt circle by their ports (through)
  var undo = async function (tag, S0) { await key('Control+z'); ok(tag + ': one undo step, back byte for byte', (await now()) === S0.t); };
  var rings = function () { return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-ed-ring'), function (el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }); }); };
  var drawn = function (ids) { return page.evaluate(function (ids) { var o = {}; ids.forEach(function (id) { var el = document.querySelector('#m2-img [data-n="' + id + '"]'); if (el) { var r = el.getBoundingClientRect(); o[id] = [r.left + r.width / 2, r.top + r.height / 2]; } }); return o; }, ids); };
  var near = function (u, v, e) { return Math.hypot(u[0] - v[0], u[1] - v[1]) <= e; };
  var dragSteps = async function (id, d, check) {
    var p = await nodeAt(id), R0 = await rings();
    await page.mouse.move(p[0], p[1]); await page.mouse.down();
    for (var s = 1; s <= 3; s++) {
      await page.mouse.move(p[0] + d[0] * s / 3, p[1] + d[1] * s / 3, { steps: 4 }); await page.waitForTimeout(350);
      await check(s, R0, await rings(), await drawn(MOLS));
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
  var pickCircle = async function (c) { var q = await toScr([c.x, c.y], 'orn', 'mal'); await clear(); await page.mouse.click(q[0], q[1]); await page.waitForTimeout(500); return q; };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });

  var t = 'urea and shunt';
  await openFile(path.join(DIR, 'shared-urea-shunt.sbgn'));
  await tick('m2-set-ring', true); await tick('m2-set-bead', true);
  var Sa = await state(), isP = await procs();
  ok(t + ': the urea circle read', Sa.L.length === 1 && setEq(Sa.L[0].m, UREA), JSON.stringify(Sa.L));
  ok(t + ': Make a circle on the shunt offered', await makeOn(SHUNT, 'mal'));
  var S0 = await state();
  ok(t + ', made: two circles', S0.L.length === 2, JSON.stringify(S0.L.map(function (c) { return c.m; })));
  if (S0.L.length !== 2) throw new Error('not made');
  ok(t + ', made: the shunt circle\'s members, ASS1 and ASL members of both, argininosuccinate not', setEq(S0.L[1].m, WANT) && S0.L[0].m.indexOf('pASS') >= 0 && S0.L[0].m.indexOf('pASL') >= 0, JSON.stringify(S0.L[1].m));
  ok(t + ', made: the urea circle as it was', same(Sa.L[0], S0.L[0]) && setEq(S0.L[0].m, UREA), JSON.stringify(S0.L[0]));
  var mv0 = UREA.concat(['eOTC', 'eASS', 'eASL', 'eARG']).filter(function (id) { return S0.B[id].some(function (v, k) { return Math.abs(v - Sa.B[id][k]) > 1e-6; }); });
  ok(t + ', made: nothing on the urea circle moved', !mv0.length, JSON.stringify(mv0));
  ok(t + ', made: the shunt circle through ASS1\'s input port and ASL\'s output port, each on both circles', through(S0), said(S0));
  ok(t + ', made: every other member on its circle', !allOn(S0, isP).length, JSON.stringify(allOn(S0, isP)));
  ok(t + ', made: the shunt circle\'s centre outside the urea circle', Math.hypot(S0.L[1].x - S0.L[0].x, S0.L[1].y - S0.L[0].y) > S0.L[0].r, JSON.stringify(S0.L));
  ok(t + ', made: aspartate\'s line to ASS1 and ASL\'s line to fumarate the shunt circle\'s own', S0.O.a29 === 1 && S0.O.a28 === 1, JSON.stringify(S0.O));
  ok(t + ', made: argininosuccinate\'s two lines the urea circle\'s own', S0.O.a4 === 0 && S0.O.a5 === 0, JSON.stringify(S0.O));
  await key('Control+z');
  ok(t + ', made: undone, back byte for byte', (await now()) === Sa.t && (await circles()).length === 1);
  await key('Control+y');
  ok(t + ', made: redone, the same file', (await now()) === S0.t);

  var after = async function (tag, more) {   // both circles with their members, all on, the shunt through both ports; one undo step
    var S1 = await state();
    ok(tag + ': two circles, every member kept', S1.L.length === 2 && S1.L.every(function (c, k) { return setEq(c.m, S0.L[k].m); }), JSON.stringify(S1.L.map(function (c) { return c.m; })));
    ok(tag + ': the shunt circle through both ports, each on both circles', through(S1), said(S1));
    ok(tag + ': every other member on its circle', !allOn(S1, isP).length, JSON.stringify(allOn(S1, isP)));
    ok(tag + ': each circle\'s own lines as before', JSON.stringify(S1.O) === JSON.stringify(S0.O), JSON.stringify([S0.O, S1.O]));
    if (more) await more(S1);
    await undo(tag, S0);
  };
  // ASS1 dragged up along the urea circle: the shunt circle fitted again through both ports, larger as they part
  await select(['pASS']);
  await dragSteps('pASS', [0, -60], async function (s, R0, R, P) {
    var off = MOLS.filter(function (id) { return Math.abs(Math.hypot(P[id][0] - R[1][0], P[id][1] - R[1][1]) - R[1][2]) > 3; });
    ok(t + ', ASS1 drag step ' + s + ': the urea ring where it was', near(R[0], R0[0], 1) && Math.abs(R[0][2] - R0[0][2]) < 1, JSON.stringify([R0[0], R[0]]));
    ok(t + ', ASS1 drag step ' + s + ': the shunt ring moved', !near(R[1], R0[1], 1) || Math.abs(R[1][2] - R0[1][2]) >= 1, JSON.stringify([R0[1], R[1]]));
    ok(t + ', ASS1 drag step ' + s + ': every shunt molecule drawn on the shunt ring', !off.length, JSON.stringify(off));
  });
  await after(t + ', ASS1 dragged', async function (S1) {
    ok(t + ', ASS1 dragged: ASS1 moved, the urea circle unmoved', !near(cen(S1.B.pASS), cen(S0.B.pASS), 5) && same(S0.L[0], S1.L[0]), JSON.stringify([cen(S0.B.pASS), cen(S1.B.pASS), S1.L[0]]));
    ok(t + ', ASS1 dragged: the shunt circle grown', S1.L[1].r > S0.L[1].r + 0.5, JSON.stringify([S0.L[1], S1.L[1]]));
  });
  // ASL dragged left along the urea circle
  await select(['pASL']); await dragBy('pASL', [-60, 0]);
  await after(t + ', ASL dragged', async function (S1) {
    ok(t + ', ASL dragged: ASL moved, the urea circle unmoved', !near(cen(S1.B.pASL), cen(S0.B.pASL), 5) && same(S0.L[0], S1.L[0]), JSON.stringify([cen(S1.B.pASL), S1.L[0]]));
  });
  // an arrow key on ASS1
  await select(['pASS']); await key('ArrowUp');
  await after(t + ', an arrow key on ASS1', async function (S1) {
    ok(t + ', an arrow key on ASS1: ASS1 moved, the urea circle unmoved', !near(cen(S1.B.pASS), cen(S0.B.pASS), 0.3) && same(S0.L[0], S1.L[0]), JSON.stringify([cen(S1.B.pASS), S1.L[0]]));
  });
  // the urea circle's Diameter
  await pickCircle(S0.L[0]);
  await page.fill('#m2-ed-cdiam', String(Math.round(2 * S0.L[0].r) + 40)); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1800);
  await after(t + ', the urea circle\'s Diameter', async function (S1) {
    ok(t + ', the urea circle\'s Diameter: grown, the shunt circle fitted again', Math.abs(S1.L[0].r - S0.L[0].r - 20) < 0.5 && !same(S0.L[1], S1.L[1]), JSON.stringify(S1.L));
  });
  // the shunt circle moved: the urea circle, ASS1 and ASL where they were
  var q = await pickCircle(S0.L[1]);
  await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] + 30, q[1] + 25, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1800);
  await after(t + ', the shunt circle moved', async function (S1) {
    var still = ['pASS', 'pASL', 'as'].every(function (id) { return S1.B[id].every(function (v, k) { return Math.abs(v - S0.B[id][k]) < 0.01; }); });
    ok(t + ', the shunt circle moved: it moved, the urea circle, ASS1, ASL and argininosuccinate where they were', !same(S0.L[1], S1.L[1], 1) && same(S0.L[0], S1.L[0]) && still, JSON.stringify(S1.L));
  });
  // fumarate and malate selected and dragged together: they slide along the shunt circle, ASS1 and ASL held
  await select(['fum', 'mal']); await dragBy('fum', [20, 20]);
  await after(t + ', fumarate and malate dragged together', async function (S1) {
    ok(t + ', fumarate and malate dragged together: both moved, the shunt circle where it was', !near(cen(S1.B.fum), cen(S0.B.fum), 3) && !near(cen(S1.B.mal), cen(S0.B.mal), 3) && same(S0.L[1], S1.L[1]), JSON.stringify([cen(S1.B.fum), cen(S1.B.mal), S1.L[1]]));
  });
  // the urea circle removed: the shunt circle kept with its own members, all on it; ASS1 and ASL, set level, let go
  await pickCircle(S0.L[0]); await key('Delete');
  var S5 = await state();
  ok(t + ', the urea circle removed: the shunt circle kept with its own members', S5.L.length === 1 && setEq(S5.L[0].m, MOLS.concat(['pFH', 'pMDH', 'pGOT'])), JSON.stringify(S5.L.map(function (c) { return c.m; })));
  ok(t + ', the urea circle removed: every member on the shunt circle', S5.L.length === 1 && S5.L[0].m.every(function (id) { return onIt(S5.L[0], S5.B[id], isP[id]); }), JSON.stringify(S5.L));
  await undo(t + ', the urea circle removed', S0);
  // Shift drag of ASS1: off the urea circle, the shunt circle removed
  await select(['pASS']); await dragBy('pASS', [80, 0], true);
  var S4 = await state();
  ok(t + ', Shift drag of ASS1: off the urea circle, the shunt circle removed', S4.L.length === 1 && S4.L[0].m.indexOf('pASS') < 0 && S4.L[0].m.indexOf('as') >= 0, JSON.stringify(S4.L.map(function (c) { return c.m; })));
  await undo(t + ', Shift drag of ASS1', S0);

  // the file as saved, opened again
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-urea-')), file = path.join(dir, 'shared-urea-shunt-saved.sbgn');
  fs.writeFileSync(file, S0.t);
  await openFile(file);
  await tick('m2-set-ring', true);
  var L3 = await circles(), O3 = await ownLines();
  ok(t + ', reopened: both circles kept with their members', L3.length === 2 && setEq(L3[0].m, S0.L[0].m) && setEq(L3[1].m, S0.L[1].m), JSON.stringify(L3.map(function (c) { return c.m; })));
  ok(t + ', reopened: each circle\'s own lines as before', JSON.stringify(Object.keys(O3).sort().map(function (k) { return k + ':' + O3[k]; })) === JSON.stringify(Object.keys(S0.O).sort().map(function (k) { return k + ':' + S0.O[k]; })), JSON.stringify([S0.O, O3]));
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
