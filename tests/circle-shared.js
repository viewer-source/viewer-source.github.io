// Two circles sharing nodes, the record and making (notes/make-a-circle/forgiving.md, C and points 8, 11, 12), on the
// scenario maps of the site's data repository (test-maps/circles-forgiving/shared-*, written by
// tools/circles-forgiving/make_cases.py), each opened by Add map from file; the first circle made by Make a circle, then
// the second. For each second circle:
//   offered; its members as expected (a shared process left out, C3); the first circle's members all kept (no member
//   taken off another circle, C1); nothing on the first circle moved; every member of the new circle on it (a molecule's
//   centre, a process's centre on its rail); each circle's own lines its own (no line of the first circle taken by the
//   second); undone, back byte for byte; the file as saved opened again: both circles kept with the same members, the
//   same lines their own.
// Part 1: the methionine and folate cycles sharing MTR's step: the folate circle open where MTR sits on the methionine one.
// Part 2: the owner's second circle on a copy of proposal-citric-acid-cycle (pyruvate, PDH, acetyl-CoA, CS, oxaloacetate,
//   PC), the cycle made round first: oxaloacetate shared and not moved, CS left on the cycle, the new circle outside the
//   cycle, the two rails crossing again only inside oxaloacetate's box.
// Part 3: two shared molecules (m0 and m1, p0 between them on the first circle): the new circle through both, its other
//   members outside the first circle, the stretch between m0 and m1 open; then not offered: the first circle's loop again,
//   a loop through m0 (now on two circles), the chord step k0 from m0 to m1 (one member on no circle).
// Nothing is saved (no token). No script error.
//   node tests/circle-shared.js [base address] [viewer folder] --data=<clone of the site's data repository> [--only=<file>] [--shots=<folder>]
var { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), DIR = path.join(data, 'test-maps', 'circles-forgiving');
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var only = (process.argv.filter(function (a) { return /^--only=/.test(a); })[0] || '').slice(7), shots = (process.argv.filter(function (a) { return /^--shots=/.test(a); })[0] || '').slice(8);   // --shots=<folder>: a picture of each pair made
var TOL = 2;
var MET = ['sah', 'pAHCY', 'hcy', 'pMTR', 'met', 'pMAT', 'sam', 'pMT'], FOL = ['chthf', 'pMTR', 'thf', 'pSHMT', 'mthf', 'pMTHFR'];
var CIT = ['oaa', 'p0', 'cit', 'p1', 'icit', 'p2', 'akg', 'p3', 'sca', 'p4', 'suc', 'p5', 'fum', 'p6', 'mal', 'p7'], PYR = ['pyr', 'pPDH', 'accoa', 'p0', 'oaa', 'pPC'];
var SQ = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], UP = ['m1', 'q0', 'x', 'q1', 'y', 'q2', 'm0', 'p0'];
var PARTS = [
  { part: 1, f: 'shared-methionine-folate', first: MET, rc1: 'met', sel: FOL, rc: 'thf', want: ['chthf', 'thf', 'pSHMT', 'mthf', 'pMTHFR'], fixed: [] },
  { part: 2, f: 'shared-citric-acid-pyruvate', first: CIT, rc1: 'oaa', sel: PYR, rc: 'pyr', want: ['pyr', 'pPDH', 'accoa', 'oaa', 'pPC'], fixed: ['oaa'], bead: true },
  { part: 3, f: 'shared-two-molecules', first: SQ, rc1: 'm2', sel: UP, rc: 'x', want: ['m1', 'q0', 'x', 'q1', 'y', 'q2', 'm0'], fixed: ['m0', 'm1'],
    refuse: [{ sel: SQ, rc: 'm2', what: 'the first circle\'s loop again' }, { sel: ['m0', 's0', 'z', 's1', 'w', 's2', 'm3', 'p3'], rc: 'z', what: 'a loop through m0, now on two circles' },
      { sel: ['m0', 'k0', 'm1', 'p0'], rc: 'k0', what: 'the chord step k0 (one member on no circle)' }] }
];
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
    return o; }); };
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
  var fit = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { var b = document.querySelector('[data-act="fit"], #m2-fit'); if (b) b.click(); }); await page.waitForTimeout(500); };
  var select = async function (ids) {
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(300);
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
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(300);
    return offered;
  };
  var setEq = function (a, z) { return !!a && !!z && a.slice().sort().join() === z.slice().sort().join(); };
  var cen = function (bx) { return [bx[0] + bx[2] / 2, bx[1] + bx[3] / 2]; };
  var onIt = function (c, bx, proc) {   // a molecule's centre on the circle; a process's on its rail (its side middles on it)
    var p = cen(bx), d = Math.hypot(p[0] - c.x, p[1] - c.y);
    if (!proc) return Math.abs(d - c.r) <= TOL;
    var phi = Math.atan2(p[1] - c.y, p[0] - c.x), s = (Math.abs(Math.sin(phi)) >= Math.abs(Math.cos(phi)) ? bx[2] : bx[3]) / 2;
    return Math.abs(d - Math.sqrt(Math.max(0, c.r * c.r - s * s))) <= TOL || Math.abs(d - c.r) <= TOL;
  };
  var crossing = function (O, C, P) { var d = [C[0] - O[0], C[1] - O[1]], l = d[0] * d[0] + d[1] * d[1], t = ((P[0] - O[0]) * d[0] + (P[1] - O[1]) * d[1]) / l, f = [O[0] + t * d[0], O[1] + t * d[1]]; return [2 * f[0] - P[0], 2 * f[1] - P[1]]; };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });

  for (var pi = 0; pi < PARTS.length; pi++) {
    var P = PARTS[pi], tag = 'part ' + P.part + ' (' + P.f.replace(/^shared-/, '') + ')';
    if (only && P.f.indexOf(only) < 0) continue;
    await openFile(path.join(DIR, P.f + '.sbgn'));
    await tick('m2-set-ring', true); await tick('m2-set-bead', !!P.bead);
    ok(tag + ': the first circle made', await makeOn(P.first, P.rc1));
    var L1 = await circles(), B1 = await boxes(), O1 = await ownLines(), isP = await procs();
    ok(tag + ': one circle of the first loop', L1.length === 1 && setEq(L1[0].m, P.first), JSON.stringify(L1.map(function (c) { return c.m; })));
    var t1 = await now();
    var offered = await makeOn(P.sel, P.rc);
    ok(tag + ': Make a circle offered for the second loop', offered);
    if (!offered) continue;
    if (shots) await page.screenshot({ path: path.join(shots, P.f + '.png') });
    var L2 = await circles(), B2 = await boxes(), O2 = await ownLines();
    ok(tag + ': two circles', L2.length === 2, JSON.stringify(L2.map(function (c) { return c.m; })));
    if (L2.length !== 2) continue;
    var c1 = L2[0], c2 = L2[1];
    ok(tag + ': the new circle\'s members as expected (a shared process left out)', setEq(c2.m, P.want), JSON.stringify(c2.m));
    ok(tag + ': the first circle keeps every member', setEq(c1.m, L1[0].m), JSON.stringify(c1.m));
    ok(tag + ': the first circle as it was (centre, radius)', Math.abs(c1.x - L1[0].x) < 1e-6 && Math.abs(c1.y - L1[0].y) < 1e-6 && Math.abs(c1.r - L1[0].r) < 1e-6);
    var moved = c1.m.filter(function (id) { return B2[id].some(function (v, k) { return Math.abs(v - B1[id][k]) > 1e-6; }); });
    ok(tag + ': nothing on the first circle moved', !moved.length, JSON.stringify(moved));
    var offC = c2.m.filter(function (id) { return !onIt(c2, B2[id], isP[id]); });
    ok(tag + ': every member on the new circle', !offC.length, JSON.stringify(offC));
    var keep1 = Object.keys(O1).every(function (id) { return O2[id] === 0; });
    ok(tag + ': the first circle\'s own lines still its own', keep1 && Object.keys(O2).filter(function (id) { return O2[id] === 0; }).length === Object.keys(O1).length, JSON.stringify([O1, O2]));
    ok(tag + ': the new circle has lines of its own', Object.keys(O2).some(function (id) { return O2[id] === 1; }));
    var O = [c1.x, c1.y], Cn = [c2.x, c2.y];
    if (P.fixed.length === 1) {
      var m = B2[P.fixed[0]], pc = cen(m), X = crossing(O, Cn, pc);
      ok(tag + ': the new centre outside the first circle', Math.hypot(Cn[0] - O[0], Cn[1] - O[1]) > c1.r);
      ok(tag + ': the rails cross again only inside ' + P.fixed[0] + '\'s box', X[0] >= m[0] - 0.01 && X[0] <= m[0] + m[2] + 0.01 && X[1] >= m[1] - 0.01 && X[1] <= m[1] + m[3] + 0.01, JSON.stringify([X, m]));
    }
    if (P.fixed.length === 2) {
      var through = P.fixed.every(function (id) { var q = cen(B2[id]); return Math.abs(Math.hypot(q[0] - Cn[0], q[1] - Cn[1]) - c2.r) <= TOL; });
      ok(tag + ': the new circle through both shared molecules', through);
      var inside = c2.m.filter(function (id) { if (P.fixed.indexOf(id) >= 0) return false; var q = cen(B2[id]); return Math.hypot(q[0] - O[0], q[1] - O[1]) < c1.r; });
      ok(tag + ': its other members outside the first circle', !inside.length, JSON.stringify(inside));
    }
    var saved = await now();
    // undo: back byte for byte
    await key('Control+z');
    ok(tag + ': undone, back byte for byte', (await now()) === t1 && (await circles()).length === 1);
    await key('Control+y');
    ok(tag + ': redone, the same file', (await now()) === saved);
    for (var r = 0; r < (P.refuse || []).length; r++) {
      var q = P.refuse[r];
      await select(q.sel);
      var off2 = await menu(q.rc);
      ok(tag + ': not offered: ' + q.what, !off2, JSON.stringify(await page.evaluate(function () { return window.m2EditLoop; })));
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    }
    // the file as saved, opened again
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-shared-')), file = path.join(dir, P.f + '-saved.sbgn');
    fs.writeFileSync(file, saved);
    await openFile(file);
    await tick('m2-set-ring', true);
    var L3 = await circles(), O3 = await ownLines();
    ok(tag + ': reopened: both circles kept with their members', L3.length === 2 && setEq(L3[0].m, c1.m) && setEq(L3[1].m, c2.m), JSON.stringify(L3.map(function (c) { return c.m; })));
    ok(tag + ': reopened: each circle\'s own lines as before', JSON.stringify(Object.keys(O3).sort().map(function (k) { return k + ':' + O3[k]; })) === JSON.stringify(Object.keys(O2).sort().map(function (k) { return k + ':' + O2[k]; })), JSON.stringify([O2, O3]));
  }
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
