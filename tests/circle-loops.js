// Make a circle finds the loop (notes/make-a-circle/forgiving.md, B and points 2, 17, 18), on the scenario maps of the
// site's data repository (test-maps/circles-forgiving/loops-*, written by tools/circles-forgiving/make_cases.py), one case
// per Selection scenario: the nodes selected by clicks, the right-click on one of them, then
//   offered or not as the case says;
//   where offered: the pointer on Make a circle lights the loop on the map (the lit nodes are the loop found), the circle
//     made holds exactly the expected members, the lit nodes equal its members; undone, back byte for byte; the same
//     nodes selected again in the other order give the same loop (the loop the menu keeps, window.m2EditLoop).
// The loop from the selected nodes only (piece 5):
// the exact loop; the loop with extras (an enzyme, a side molecule, a node joined to nothing: left out); only the
// molecules, only the processes, one node alone (not offered: no node not selected added); two loops apart (the one
// with more selected nodes; a tie not offered, the right-click not deciding); two loops sharing a stretch (each taken
// when its nodes are selected); a reversible step; a loop closed only by a modifier, or only through a logic gate (not
// offered); a cycle drawn as a row with the same molecule at both ends (the clone pair: no loop of lines, not offered); a member inside a
// complex (the complex taken); five processes (not offered at the four places, offered with Process on its line); a
// selection of 40 nodes (Ctrl+A); and the owner's glucose metabolism map (Reactome R-HSA-70326, a copy): glycolysis and
// gluconeogenesis between the same metabolites, two loops of four selected a tie, a full tie not offered.
// Nothing is saved (no token). No script error.
//   node tests/circle-loops.js [base address] [viewer folder] --data=<clone of the site's data repository> [--no-preview]
// --no-preview: the lit loop not checked (a local run whose page, atlas-app.html, is the live one from before the preview)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1], noPreview = process.argv.indexOf('--no-preview') >= 0;
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), DIR = path.join(data, 'test-maps', 'circles-forgiving');
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var only = (process.argv.filter(function (a) { return /^--only=/.test(a); })[0] || '').slice(7);
var LOOP8 = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], HEX = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2'], NHEX = HEX.map(function (s) { return 'n' + s; });
var R10 = [], R16 = []; for (var k = 0; k < 16; k++) { var id = k % 2 ? 'p' + (k >> 1) : 'm' + (k >> 1); if (k < 10) R10.push(id); R16.push(id); }
// the glucose metabolism map's glyphs (Reactome's ids): G6P, Fru(6)P and F1,6PP of the glycolysis column, the steps between
var G6P = 'entityVertex_30537_80', F6P = 'entityVertex_29512_81', F16 = 'entityVertex_30014_86';
var PGI = 'reactionVertex_70471_79', PGIr = 'reactionVertex_70475_168', PFK = 'reactionVertex_70467_83', FBP = 'reactionVertex_70479_178';
var PG3 = 'entityVertex_29728_128', PG2 = 'entityVertex_30485_134', PEP = 'entityVertex_29492_142';
var CASES = [
  { f: 'loops-exact', sel: LOOP8, rc: 'm0', want: LOOP8 },
  { f: 'loops-extras', sel: LOOP8.concat(['enz', 'side', 'far']), rc: 'm0', want: LOOP8 },
  { f: 'loops-only-molecules', sel: ['m0', 'm1', 'm2', 'm3'], rc: 'm0', want: null },
  { f: 'loops-only-processes', sel: ['p0', 'p1', 'p2', 'p3'], rc: 'p0', want: null },
  { f: 'loops-one-node', sel: ['m1'], rc: 'm1', want: null },
  { f: 'loops-two-apart', sel: HEX.concat(['nm0', 'nm1', 'nm2']), rc: 'nm0', want: HEX },
  { f: 'loops-two-apart-right-clicked', sel: HEX.concat(NHEX), rc: 'nm1', want: null, tag: 'a tie, the right-click not deciding' },
  { f: 'loops-shared-stretch-inner', sel: ['a', 'px0', 'x', 'px1', 'b', 'py1', 'y', 'py0'], rc: 'a', want: ['a', 'px0', 'x', 'px1', 'b', 'py1', 'y', 'py0'] },
  { f: 'loops-shared-stretch-outer', sel: ['a', 'px0', 'x', 'px1', 'b', 'pz1', 'z', 'pz0'], rc: 'a', want: ['a', 'px0', 'x', 'px1', 'b', 'pz1', 'z', 'pz0'] },
  { f: 'loops-reversible', sel: LOOP8, rc: 'm0', want: LOOP8 },
  { f: 'loops-modifier-only', sel: ['m0', 'p0', 'm1'], rc: 'm0', want: null },
  { f: 'loops-logic-gate', sel: ['g0', 'and', 'pg'], rc: 'g0', want: null },
  { f: 'loops-clone-pair', sel: ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm0b'], rc: 'm0', want: null, tag: 'no loop of lines' },
  { f: 'loops-complex', sel: ['m0', 'p0', 'm1', 'p1', 'm2', 'p2', 'm3', 'p3'], rc: 'm0', want: ['m0', 'p0', 'cx', 'p1', 'm2', 'p2', 'm3', 'p3'] },
  { f: 'loops-over-four', all: true, rc: 'm0', want: null, tag: 'four places' },
  { f: 'loops-over-four', all: true, rc: 'm0', want: R10, bead: true, tag: 'Process on its line' },
  { f: 'loops-big-selection', all: true, rc: 'm0', want: R16, bead: true },
  { f: 'loops-glucose-metabolism', sel: [G6P, F6P], rc: G6P, want: null, tag: 'G6P and Fru(6)P, the steps not selected' },
  { f: 'loops-glucose-metabolism', sel: [F6P, PFK, F16, FBP], rc: F16, want: [F6P, PFK, F16, FBP], tag: 'Fru(6)P, F1,6PP and the two steps' },
  { f: 'loops-glucose-metabolism', sel: [G6P, PGI, F6P, PGIr], rc: G6P, want: [G6P, PGI, F6P, PGIr], tag: 'G6P, Fru(6)P and the two steps' },
  { f: 'loops-glucose-metabolism', sel: [G6P, PGI, F6P, PGIr, PFK, F16, FBP], rc: F16, want: null, tag: 'two loops of four, a tie' },
  { f: 'loops-glucose-metabolism', sel: [G6P, PGI, F6P, PGIr, PFK, F16], rc: F16, want: [G6P, PGI, F6P, PGIr], tag: 'FBP not selected: the loop of G6P' }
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
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : null; }); };
  var anyAngle = async function (on) { await page.evaluate(function (v) { window.m2EditFourPlaces = !v; }, on); };   // a process at any angle (as Make a circle has it), else at the four places (the editor's test switch)
  var key = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await page.waitForTimeout(1500); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var opened = '';
  var open = async function (name) {
    if (opened === name && name.indexOf('glucose') < 0) return;   // the glucose map opened again for each case: fitted, so the zoom onto its steps starts from the same view
    var id = (await OM.byFile(page, base, path.join(DIR, name + '.sbgn'))).id;
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
    opened = name;
  };
  var select = async function (ids, all) {
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(300);
    if (all) { await page.keyboard.press('Control+a'); await page.waitForTimeout(500); return; }
    var rects = function () { return page.evaluate(function (ids) { return ids.map(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }); }, ids); };
    var out = function (R) { return R.some(function (r) { return r[0] < 300 || r[1] < 80 || r[2] > 1340 || r[3] > 860; }); };
    for (var z = 0; z < 12; z++) {   // every glyph in view and large enough to click (the glucose map's steps are a few pixels at first)
      var R = await rects();
      if (out(R)) { await page.mouse.move(800, 100); await page.keyboard.down('Control'); await page.mouse.wheel(0, 150); await page.keyboard.up('Control'); await page.waitForTimeout(250); continue; }
      if (Math.min.apply(null, R.map(function (r) { return Math.min(r[2] - r[0], r[3] - r[1]); })) >= 14) break;
      await page.mouse.move(R.reduce(function (s, r) { return s + (r[0] + r[2]) / 2; }, 0) / R.length, R.reduce(function (s, r) { return s + (r[1] + r[3]) / 2; }, 0) / R.length);
      await page.keyboard.down('Control'); await page.mouse.wheel(0, -150); await page.keyboard.up('Control'); await page.waitForTimeout(250);
      if (out(await rects())) { await page.keyboard.down('Control'); await page.mouse.wheel(0, 150); await page.keyboard.up('Control'); await page.waitForTimeout(250); break; }
    }
    for (var k = 0; k < ids.length; k++) {
      var p = await nodeAt(ids[k]);
      if (k) await page.keyboard.down('Shift');
      await page.mouse.click(p[0], p[1]); await page.waitForTimeout(150);
      if (k) await page.keyboard.up('Shift');
    }
  };
  var menu = async function (rc) {   // the right-click on rc: Make a circle offered?
    var p0 = await nodeAt(rc);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await page.waitForTimeout(400);
    return !!(await page.$('.m2-cx >> text="Make a circle (experimental)"'));
  };
  var setEq = function (a, z) { return !!a && !!z && a.slice().sort().join() === z.slice().sort().join(); };
  var ringEq = function (a, z) {   // the same nodes in the same cyclic order, either way round
    if (!a || !z || a.length !== z.length) return false;
    var n = a.length, s = z.indexOf(a[0]);
    if (s < 0) return false;
    var fw = a.every(function (id, j) { return z[(s + j) % n] === id; }), bw = a.every(function (id, j) { return z[(s - j + n) % n] === id; });
    return fw || bw;
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });

  for (var ci = 0; ci < CASES.length; ci++) {
    var c = CASES[ci], tag = c.f.replace(/^loops-/, '') + (c.tag ? ' (' + c.tag + ')' : '');
    if (only && c.f.indexOf(only) < 0) continue;
    await open(c.f);
    await anyAngle(!!c.bead);
    var t0 = await now();
    await select(c.sel, c.all);
    var offered = await menu(c.rc);
    if (!c.want) {
      ok(tag + ': Make a circle not offered', !offered, JSON.stringify(await page.evaluate(function () { return window.m2EditLoop; })));
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      continue;
    }
    ok(tag + ': Make a circle offered', offered);
    if (!offered) { await page.keyboard.press('Escape'); continue; }
    var found = await page.evaluate(function () { return window.m2EditLoop; });
    var lit = null;
    if (!noPreview) {
      await page.hover('.m2-cx >> text="Make a circle (experimental)"'); await page.waitForTimeout(300);
      lit = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('#m2-edit-layer .m2-ed-ringlit'), function (r) { return r.getAttribute('data-n'); }); });
      ok(tag + ': the pointer on the item lights the loop found', setEq(lit, found), JSON.stringify([lit, found]));
    }
    await page.click('.m2-cx >> text="Make a circle (experimental)"'); await page.waitForTimeout(1500);
    var C = (await circles()) || [], m = C[0] && C[0].m;
    ok(tag + ': one circle of the expected members', C.length === 1 && setEq(m, c.want), JSON.stringify([m, c.want]));
    ok(tag + ': in the loop\'s order', ringEq(found, c.want), JSON.stringify(found));
    if (lit) ok(tag + ': the lit nodes are the circle\'s members', setEq(lit, m), JSON.stringify([lit, m]));
    ok(tag + ': nothing lit after the menu', (await page.$$('#m2-edit-layer .m2-ed-ringlit')).length === 0);
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(300);
    await key('Control+z');
    ok(tag + ': undone, the file byte for byte', (await now()) === t0 && !((await circles()) || []).length);
    await select(c.all ? null : c.sel.slice().reverse(), c.all);   // the same nodes, the other order
    var again = (await menu(c.rc)) && await page.evaluate(function () { return window.m2EditLoop; });
    ok(tag + ': the same selection again, the same loop', JSON.stringify(again) === JSON.stringify(found), JSON.stringify([again, found]));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  }
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
