// Make a circle in place (notes/make-a-circle/forgiving.md, A and point 7), on the scenario maps of the site's data
// repository (test-maps/circles-forgiving/, one case per file, written by tools/circles-forgiving/make_cases.py), each opened by Add map from file, the loop's members selected by clicks, Make a
// circle on the right-click. For every case: every member on the circle (a molecule's centre, a process's centre on its
// rail), no two members' boxes overlapping, nothing outside the loop and its riders moved, undo back byte for byte. And
// per case:
//   round: nothing moves (every box as it was);
//   rows-riders: the molecules keep their angles; an enzyme (and its line's bend point), a side molecule and a branch of
//     three keep their offset to their member; a molecule between two members moves by the mean of their moves; a branch
//     reaching two members stays;
//   anticlockwise: the flow still runs anticlockwise, the molecules within 3 degrees of their angles;
//   one-spot (all members pasted on one spot): centred there, a process at the top, the flow clockwise;
//   nearly-a-row: the common checks;
//   under-the-floor: grown, the molecules within 3 degrees of their angles;
//   grid (Snap to grid on, step 10): the centre on the grid;
//   crowded-quarter (two processes in one quarter): the even spread, every process at a level or upright place, the flow
//     clockwise as drawn, the enzyme turned with its process (still outside the circle);
//   citric-acid-cycle-recording (the owner's recording, processes at any angle): the eight molecules stay where they
//     are (the ring not turned), the eight steps on the circle, every enzyme and side molecule with its step, acetyl-CoA
//     (joined to the pyruvate branch reaching oxaloacetate) and the glutamine branch (over 8 nodes) not moved.
// Nothing is saved (no token). No script error.
//   node tests/circle-inplace.js [base address] [viewer folder] --data=<clone of the site's data repository>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), DIR = path.join(data, 'test-maps', 'circles-forgiving');
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var LOOP8 = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], LOOP6 = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2'];
var CIT = ['oaa', 'p0', 'cit', 'p1', 'icit', 'p2', 'akg', 'p3', 'sca', 'p4', 'suc', 'p5', 'fum', 'p6', 'mal', 'p7'];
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
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : null; }); };
  var boxes = function () { return page.evaluate(function () {   // the glyphs' boxes and the arcs' points, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = { g: {}, a: {} };
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0];
      if (bb && g.parentNode.localName === 'map') o.g[g.getAttribute('id')] = ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); });
    });
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (a) {
      o.a[a.getAttribute('id')] = Array.prototype.filter.call(a.children, function (c) { return /next/.test(c.localName); }).map(function (c) { return [parseFloat(c.getAttribute('x')), parseFloat(c.getAttribute('y'))]; });
    });
    return o; }); };
  var anyAngle = async function (on) { await page.evaluate(function (v) { window.m2EditFourPlaces = !v; }, on); };   // a process at any angle (as Make a circle has it), else at the four places (the editor's test switch)
  var key = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await page.waitForTimeout(1500); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var open = async function (name) {
    var id = (await OM.byFile(page, base, path.join(DIR, name + '.sbgn'))).id;
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  };
  var make = async function (ids, all) {   // the members selected (all: Ctrl+A), Make a circle on the first's right-click: offered?
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(300);
    if (all) { await page.keyboard.press('Control+a'); await page.waitForTimeout(500); }
    else {
      for (var k = 0; k < ids.length; k++) {
        var p = await nodeAt(ids[k]);
        if (k) await page.keyboard.down('Shift');
        await page.mouse.click(p[0], p[1]); await page.waitForTimeout(150);
        if (k) await page.keyboard.up('Shift');
      }
    }
    var p0 = await nodeAt(ids[0]);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await page.waitForTimeout(400);
    if (!(await page.$('.m2-cx >> text="Make a circle (experimental)"'))) { await page.keyboard.press('Escape'); return false; }
    await page.click('.m2-cx >> text="Make a circle (experimental)"'); await page.waitForTimeout(1500);
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(400);
    return true;
  };
  var cen = function (q) { return [q[0] + q[2] / 2, q[1] + q[3] / 2]; };
  var ang = function (c, q) { var p = cen(q); return Math.atan2(p[1] - c.y, p[0] - c.x); };
  var wrap = function (a) { return Math.atan2(Math.sin(a), Math.cos(a)); };
  var deg = function (a) { return a * 180 / Math.PI; };
  var isP = function (id) { return /^p/.test(id); };
  var same = function (q, r) { return q && r && q.every(function (v, k) { return Math.abs(v - r[k]) < 0.011; }); };
  var shift = function (B0, B1, id) { var a = cen(B0.g[id]), z = cen(B1.g[id]); return [z[0] - a[0], z[1] - a[1]]; };
  // the checks every case shares; riders: node ids allowed to move besides the members
  var common = async function (tag, ids, B0, t0, riders) {
    var C = (await circles()) || [], c = C[0], B = await boxes();
    ok(tag + ': one circle of the loop\'s members', C.length === 1 && c.m.slice().sort().join() === ids.slice().sort().join(), JSON.stringify(C));
    if (!c) return null;
    var offC = ids.filter(function (id) { var p = cen(B.g[id]), d = Math.hypot(p[0] - c.x, p[1] - c.y); return isP(id) ? !(d <= c.r + 0.6 && d >= c.r - 12) : Math.abs(d - c.r) > 0.6; });
    ok(tag + ': every member on the circle', !offC.length, offC.join());
    var over = [];
    ids.forEach(function (a, k) { ids.slice(k + 1).forEach(function (z) { var p = B.g[a], q = B.g[z]; if (p[0] < q[0] + q[2] - 0.05 && q[0] < p[0] + p[2] - 0.05 && p[1] < q[1] + q[3] - 0.05 && q[1] < p[1] + p[3] - 0.05) over.push(a + '/' + z); }); });
    ok(tag + ': no two members overlapping', !over.length, over.join());
    var moved = Object.keys(B0.g).filter(function (id) { return ids.indexOf(id) < 0 && (riders || []).indexOf(id) < 0 && !same(B0.g[id], B.g[id]); });
    ok(tag + ': nothing outside the loop and its riders moved', !moved.length, moved.join());
    return { c: c, B: B };
  };
  var undoBack = async function (tag, t0) { await key('Control+z'); ok(tag + ': undone, the file byte for byte', (await now()) === t0 && !((await circles()) || []).length); };
  var flowWay = function (c, B, ids) {   // +1: every step clockwise along the flow, -1 every one anticlockwise, 0 mixed
    var d = ids.map(function (id, k) { return wrap(ang(c, B.g[ids[(k + 1) % ids.length]]) - ang(c, B.g[id])); });
    return d.every(function (x) { return x > 0; }) ? 1 : d.every(function (x) { return x < 0; }) ? -1 : 0;
  };
  var molsKept = function (c, B0, B, ids, lim) { var w = 0; ids.filter(function (id) { return !isP(id); }).forEach(function (id) { w = Math.max(w, Math.abs(deg(wrap(ang(c, B.g[id]) - ang(c, B0.g[id]))))); }); return { ok: w <= lim, w: w }; };

  var run = async function (name, ids, opt) {
    opt = opt || {};
    await open(name);
    await anyAngle(!!opt.bead);
    var t0 = await now(), B0 = await boxes();
    var made = await make(ids, opt.all);
    ok(name + ': Make a circle offered', made);
    if (!made) return;
    var r = await common(name, ids, B0, t0, opt.riders);
    if (r && opt.check) await opt.check(r.c, B0, r.B);
    await undoBack(name, t0);
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });

  await run('round', LOOP8, { check: async function (c, B0, B) {
    var mv = LOOP8.filter(function (id) { return !same(B0.g[id], B.g[id]); });
    ok('round: nothing moved', !mv.length, mv.join());
  } });
  await run('rows-riders', LOOP8, { riders: ['enz', 'side', 'pb', 'bx', 'be', 'x'], check: async function (c, B0, B) {
    var k = molsKept(c, B0, B, LOOP8, 0.01);
    ok('rows-riders: the molecules keep their angles (largest change ' + k.w.toFixed(3) + ' degrees)', k.ok);
    var keep = function (n, m) { var a = shift(B0, B, n), z = shift(B0, B, m); return Math.hypot(a[0] - z[0], a[1] - z[1]) < 0.02 && Math.hypot(z[0], z[1]) > 1; };
    ok('rows-riders: the enzyme rides with its process', keep('enz', 'p0'), JSON.stringify([shift(B0, B, 'enz'), shift(B0, B, 'p0')]));
    var bp0 = (await page.evaluate(function () { return 1; })) && B0.a.a9, bp1 = B.a.a9, s0 = shift(B0, B, 'p0');
    ok('rows-riders: its line\'s bend point with it', bp0 && bp1 && bp0.length === 1 && Math.hypot(bp1[0][0] - bp0[0][0] - s0[0], bp1[0][1] - bp0[0][1] - s0[1]) < 0.02, JSON.stringify([bp0, bp1, s0]));
    ok('rows-riders: the side molecule rides with its process', keep('side', 'p1'));
    ok('rows-riders: the branch of three rides with its member', keep('pb', 'm2') && keep('bx', 'm2') && keep('be', 'm2'));
    var x = shift(B0, B, 'x'), a2 = shift(B0, B, 'p2'), a3 = shift(B0, B, 'p3');
    ok('rows-riders: the molecule between two members moves by the mean of their moves', Math.hypot(x[0] - (a2[0] + a3[0]) / 2, x[1] - (a2[1] + a3[1]) / 2) < 0.02, JSON.stringify([x, a2, a3]));
    ok('rows-riders: the branch reaching two members stays', same(B0.g.y, B.g.y) && same(B0.g.z, B.g.z));
  } });
  await run('anticlockwise', LOOP8, { check: async function (c, B0, B) {
    ok('anticlockwise: the flow still runs anticlockwise', flowWay(c, B, LOOP8) === -1);
    var k = molsKept(c, B0, B, LOOP8, 3);
    ok('anticlockwise: the molecules within 3 degrees of their angles (' + k.w.toFixed(2) + ')', k.ok);
  } });
  await run('one-spot', LOOP6, { all: true, check: async function (c, B0, B) {
    ok('one-spot: centred where they were', Math.hypot(c.x - 400, c.y - 400) <= 1, JSON.stringify(c));
    ok('one-spot: a process at the top', LOOP6.some(function (id) { return isP(id) && Math.abs(deg(wrap(ang(c, B.g[id]) + Math.PI / 2))) < 0.5; }));
    ok('one-spot: the flow clockwise', flowWay(c, B, LOOP6) === 1);
  } });
  await run('nearly-a-row', LOOP6);
  await run('under-the-floor', LOOP6, { check: async function (c, B0, B) {
    ok('under-the-floor: grown (radius ' + c.r + ')', c.r > 45);
    var k = molsKept(c, B0, B, LOOP6, 3);
    ok('under-the-floor: the molecules within 3 degrees of their angles (' + k.w.toFixed(2) + ')', k.ok);
  } });
  await run('crowded-quarter', LOOP8, { riders: ['enz'], check: async function (c, B0, B) {
    var off = LOOP8.filter(isP).filter(function (id) { var a = deg(ang(c, B.g[id])); return Math.abs(a / 90 - Math.round(a / 90)) * 90 > 0.5; });
    ok('crowded-quarter: every process at a level or upright place', !off.length, off.join());
    ok('crowded-quarter: the flow clockwise as drawn', flowWay(c, B, LOOP8) === 1);
    var e = cen(B.g.enz), p = cen(B.g.p0), de = Math.hypot(e[0] - c.x, e[1] - c.y), dp = Math.hypot(p[0] - c.x, p[1] - c.y);
    var rel = function (BB) { var e1 = cen(BB.g.enz), p1 = cen(BB.g.p0); return wrap(Math.atan2(e1[1] - p1[1], e1[0] - p1[0]) - ang(c, BB.g.p0)); };   // the enzyme's way from its process against the circle's radius there
    ok('crowded-quarter: the enzyme turned with its process, still outside', de > dp + 50 && Math.abs(deg(wrap(rel(B) - rel(B0)))) < 0.5, JSON.stringify([e, p, de, dp, deg(rel(B0)), deg(rel(B))]));
  } });
  var CITR = ['e0', 'coa1', 'e1', 'e2', 'nad1', 'nadh1', 'co2a', 'e3', 'nad2', 'coa2', 'nadh2', 'co2b', 'e4', 'gdp', 'gtp', 'coa3', 'e5', 'q', 'qh2', 'e6', 'h2o1', 'e7', 'nad3', 'nadh3'];
  await run('citric-acid-cycle-recording', CIT, { bead: true, riders: CITR, check: async function (c, B0, B) {
    var mv = CIT.filter(function (id) { return !isP(id) && !same(B0.g[id], B.g[id]); });
    ok('citric: the eight molecules stay where they are (the ring not turned)', !mv.length, mv.join());
    var pr = { e0: 'p0', coa1: 'p0', e1: 'p1', e2: 'p2', nad1: 'p2', nadh1: 'p2', co2a: 'p2', e3: 'p3', nad2: 'p3', coa2: 'p3', nadh2: 'p3', co2b: 'p3', e4: 'p4', gdp: 'p4', gtp: 'p4', coa3: 'p4', e5: 'p5', q: 'p5', qh2: 'p5', e6: 'p6', h2o1: 'p6', e7: 'p7', nad3: 'p7', nadh3: 'p7' };
    var lost = Object.keys(pr).filter(function (n) { var a = shift(B0, B, n), z = shift(B0, B, pr[n]); return Math.hypot(a[0] - z[0], a[1] - z[1]) > 0.02 || Math.hypot(z[0], z[1]) < 1; });
    ok('citric: every enzyme and side molecule with its step', !lost.length, lost.join());
    ok('citric: acetyl-CoA and the glutamine branch not moved', ['accoa', 'glu', 'gln', 'pGLUD', 'epGLUD'].every(function (id) { return same(B0.g[id], B.g[id]); }));
  } });

  // grid last: Snap to grid on, step 10
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: true, snap: true, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });
  await run('grid', LOOP8, { check: async function (c) {
    ok('grid: the centre on the grid (' + c.x + ', ' + c.y + ')', Math.abs(c.x / 10 - Math.round(c.x / 10)) < 1e-6 && Math.abs(c.y / 10 - Math.round(c.y / 10)) < 1e-6);
  } });
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });

  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
