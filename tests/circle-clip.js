// Copy, cut, paste, Select all and the arrow keys on a circle (consistency chain piece 4), on the urea cycle on a circle
// (the test set's circle-urea-cycle-sbgn: eight members, the map's own id urea also a glyph's), opened by Add map from
// file, and on a GraphML of it (the reader's GraphML with the circle as the graph's property Circles, sbgn_edit circlesIn):
//   1. Cmd+A, Cmd+C, Cmd+V: the copy is a circle too (two circles, the second on the eight pasted members, its centre one
//      grid step right and down), every pasted member on it; one undo step back byte for byte;
//   2. Cmd+A, Cmd+X: no glyph left in the file and no circle (its last members cut, it goes with them); Cmd+V: the
//      eight members back and one circle on them; two undo steps back byte for byte;
//   3. one member (OTC's process) cut: the circle keeps the seven others; undone byte for byte;
//   4. one member copied and pasted: the circle as it was, the copy a member of none;
//   5. the circle selected (a click on its own line), ArrowRight: the circle and its members 1 to the right, the map
//      still the one open; Shift+ArrowDown twice: 20 down; the presses one undo step, back byte for byte;
//   6. a CellDesigner map (the test set's sites-tag-2026-celldesigner): Cmd+A, then ArrowRight moves it all;
//   7. the circle selected alone (piece 4b, what you select is what you copy): Cmd+C, Cmd+V give an empty circle one grid
//      step right and down, selected, Cmd+V again one further, no glyph copied; Cmd+X removes it as Remove circle (members
//      kept), Cmd+V puts an empty circle where it was; its right-click starts with Cut, Copy and a line, Paste on empty
//      space; each paste one undo step, back byte for byte.
// Nothing is saved (no token). No script error.
//   node tests/circle-clip.js [base address] [viewer folder: its editor, layout and converter served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var dataArg = process.argv.filter(function (a) { return /^--data=/.test(a); })[0];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var sb = path.join(dataArg.slice(7), OM.TESTSET['circle-urea-cycle-sbgn']);
  var se = require(path.join(__dirname, '..', 'renderers/converter/sbgn_edit.js')), RB = require('./lib/readback.js'), X = require('@xmldom/xmldom');
  var s0 = fs.readFileSync(sb, 'utf8'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-clip-')), gfile = path.join(dir, 'circle-urea-cycle-graphml.graphml');
  fs.writeFileSync(gfile, se.circlesIn(s0, RB.graphml(s0), { DOMParser: X.DOMParser }));
  for (var run of [['SBGN-ML', null], ['GraphML', gfile]]) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), fmt = run[0] + ': ';
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.dismiss(); });
    if (local) {
      var ed = require('./editor-now.js')(local);
      await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
      await page.route('**/renderers/layout/layout.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/layout/layout.js'), 'utf8') }); });
      await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
    }
    if (run[1]) { var sh = await OM.byFile(page, base, run[1]); await OM.byAddress(page, base, sh.id); } else await OM.open(page, base, 'circle-urea-cycle-sbgn');
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return window.m2EditCircles && window.m2EditCircles().length === 1; }, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    var M = process.platform === 'darwin' ? 'Meta' : 'Control';
    var key = async function (k) { await page.keyboard.press(k); await page.waitForTimeout(1300); };
    var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
    var circles = function () { return page.evaluate(function () { return window.m2EditCircles(); }); };
    var glyphs = function (t) { return (t.match(run[1] ? /<node /g : /<glyph /g) || []).length; };
    var mapId = function () { return page.evaluate(function () { return window.m2EditNow().id; }); };
    var T0 = await text(), C0 = (await circles())[0], id0 = await mapId(), G0 = glyphs(T0);
    var ring = await page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r')]; });
    var away = async function () { await page.keyboard.press('Escape'); await page.mouse.click(ring[0] + ring[2] + 300, ring[1] - ring[2] - 30); await page.waitForTimeout(300); };
    var onRing = function (C) { return page.evaluate(function (C) { return C.m.every(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]'); return !!r; }); }, C); };
    var undoTo = async function (n) { for (var i = 0; i < n; i++) await key(M + '+z'); return (await text()) === T0; };
    // 1.
    await away(); await key(M + '+a'); await key(M + '+c'); await key(M + '+v');
    var L = await circles(), C1 = L[1];
    ok(fmt + '1. the copy of the whole map holds a second circle', L.length === 2, JSON.stringify(L.map(function (c) { return c.id + ':' + c.m.length; })));
    ok(fmt + '1. on eight pasted members, one grid step on', !!C1 && C1.m.length === 8 && C1.m.every(function (q) { return C0.m.indexOf(q) < 0; }) && C1.x - C0.x > 0 && Math.abs((C1.x - C0.x) - (C1.y - C0.y)) < 0.01 && C1.r === C0.r, JSON.stringify(C1));
    ok(fmt + '1. its members drawn', !!C1 && await onRing(C1));
    ok(fmt + '1. one undo step back byte for byte', await undoTo(1));
    // 2.
    await away(); await key(M + '+a'); await key(M + '+x');
    var T2 = await text();
    ok(fmt + '2. Cmd+A, Cmd+X: no glyph and no circle left', glyphs(T2) === 0 && (await circles()).length === 0, glyphs(T2) + ' glyphs, ' + (await circles()).length + ' circles');
    await key(M + '+v');
    L = await circles();
    ok(fmt + '2. Cmd+V: the members back, one circle on all eight', glyphs(await text()) === G0 && L.length === 1 && L[0].m.length === 8, glyphs(await text()) + ' glyphs, ' + JSON.stringify(L));
    ok(fmt + '2. two undo steps back byte for byte', await undoTo(2));
    // 3.
    await away();
    var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
    var P = await nodeAt('pOTC'); await page.mouse.click(P[0], P[1]); await page.waitForTimeout(500);
    await key(M + '+x');
    L = await circles();
    ok(fmt + '3. a member cut: the circle keeps the seven others', L.length === 1 && L[0].m.length === 7 && L[0].m.indexOf('pOTC') < 0, JSON.stringify(L));
    ok(fmt + '3. undone byte for byte', await undoTo(1));
    // 4.
    await away();
    P = await nodeAt('orn'); await page.mouse.click(P[0], P[1]); await page.waitForTimeout(500);
    await key(M + '+c'); await key(M + '+v');
    L = await circles();
    ok(fmt + '4. a member copied and pasted: the circle as it was, the copy on none', L.length === 1 && JSON.stringify(L[0]) === JSON.stringify(C0), JSON.stringify(L));
    ok(fmt + '4. undone byte for byte', await undoTo(1));
    // 5.
    await away();
    var lineId = await page.evaluate(function () { return Object.keys(window.m2EditOwnLines())[0]; });
    P = await page.evaluate(function (id) { var p = document.querySelector('#m2-img [data-e="' + id + '"] path'), q = p.getPointAtLength(p.getTotalLength() * 0.5), m = p.getScreenCTM(); return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; }, lineId);
    await page.mouse.click(P[0], P[1]); await page.waitForTimeout(700);
    ok(fmt + '5. the circle selected', await page.evaluate(function () { return !!document.querySelector('#m2-edit-layer .m2-ed-ringsel'); }));
    var box0 = await page.evaluate(function () { var r = document.querySelector('#m2-img [data-n="orn"]').getBoundingClientRect(); return [r.left, r.top]; });
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400);
    ok(fmt + '5. ArrowRight: the same map still open', (await mapId()) === id0);
    L = await circles();
    ok(fmt + '5. the circle 1 to the right', L.length === 1 && Math.abs(L[0].x - C0.x - 1) < 0.01 && Math.abs(L[0].y - C0.y) < 0.01, JSON.stringify(L[0]));
    await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(300); await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(1200);
    L = await circles();
    ok(fmt + '5. Shift+ArrowDown twice: 20 down', L.length === 1 && Math.abs(L[0].x - C0.x - 1) < 0.01 && Math.abs(L[0].y - C0.y - 20) < 0.01, JSON.stringify(L[0]));
    var box1 = await page.evaluate(function () { var r = document.querySelector('#m2-img [data-n="orn"]').getBoundingClientRect(); return [r.left, r.top]; });
    ok(fmt + '5. its members moved with it', box1[1] - box0[1] > 5, JSON.stringify([box0, box1]));
    ok(fmt + '5. the presses one undo step, back byte for byte', await undoTo(1));
    // 7. what you select is what you copy (piece 4b): the circle selected alone copied as itself, no members
    var pickRing = async function () { await away(); await page.mouse.click(P[0], P[1]); await page.waitForTimeout(700); return page.evaluate(function () { return !!document.querySelector('#m2-edit-layer .m2-ed-ringsel'); }); };
    ok(fmt + '7. the circle selected', await pickRing());
    await key(M + '+c'); await key(M + '+v');
    L = await circles();
    var st7 = L[1] ? L[1].x - C0.x : 0;
    ok(fmt + '7. Cmd+C, Cmd+V: an empty circle one grid step right and down', L.length === 2 && L[1].m.length === 0 && st7 > 0 && Math.abs(L[1].y - C0.y - st7) < 0.01 && L[1].r === C0.r && JSON.stringify(L[0]) === JSON.stringify(C0), JSON.stringify(L));
    ok(fmt + '7. no glyph copied', glyphs(await text()) === G0);
    ok(fmt + '7. the pasted circle selected', await page.evaluate(function () { return !!document.querySelector('#m2-edit-layer .m2-ed-ringsel'); }));
    await key(M + '+v');
    L = await circles();
    ok(fmt + '7. Cmd+V again: one step further', L.length === 3 && L[2].m.length === 0 && Math.abs(L[2].x - C0.x - 2 * st7) < 0.01 && Math.abs(L[2].y - C0.y - 2 * st7) < 0.01, JSON.stringify(L));
    ok(fmt + '7. each paste one undo step, back byte for byte', await undoTo(2));
    ok(fmt + '7. selected again', await pickRing());
    await key(M + '+x');
    L = await circles();
    ok(fmt + '7. Cmd+X: the circle gone, its members kept', L.length === 0 && glyphs(await text()) === G0, L.length + ' circles, ' + glyphs(await text()) + ' glyphs');
    await key(M + '+v');
    L = await circles();
    ok(fmt + '7. Cmd+V after the cut: an empty circle where it was', L.length === 1 && L[0].m.length === 0 && L[0].x === C0.x && L[0].y === C0.y && L[0].r === C0.r, JSON.stringify(L));
    ok(fmt + '7. two undo steps back byte for byte', await undoTo(2));
    // its right-click: Cut and Copy at the top, a line under them; Copy there copies the circle alone, Paste on empty space
    ok(fmt + '7. selected for its menu', await pickRing());
    await page.mouse.click(ring[0], ring[1] - ring[2] * 0.3, { button: 'right' }); await page.waitForTimeout(600);
    var menu = await page.evaluate(function () { var m = document.querySelector('.m2-cx'); return m ? Array.prototype.map.call(m.children, function (b) { return b.tagName === 'BUTTON' ? b.textContent.trim().replace(/[\u2318]|Ctrl\+/g, '').replace(/[CXV]$/, '') : '-'; }) : []; });
    if (/^Save changes/.test(menu[0]) && menu[1] === '-') menu = menu.slice(2);   // Save changes first while the change is kept in this browser only (no token)
    ok(fmt + '7. its menu: Cut, Copy, a line, then its own items', menu[0] === 'Cut' && menu[1] === 'Copy' && menu[2] === '-' && menu.some(function (q, j) { return j > 2 && q.indexOf('Remove circle') === 0; }), JSON.stringify(menu));
    await page.evaluate(function () { Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim().indexOf('Copy') === 0; }).click(); });
    await page.waitForTimeout(500);
    await page.mouse.click(ring[0] + ring[2] + 300, ring[1] - ring[2] - 30, { button: 'right' }); await page.waitForTimeout(600);
    var hasPaste = await page.evaluate(function () { return Array.prototype.some.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim().indexOf('Paste') === 0; }); });
    ok(fmt + '7. Paste on empty space', hasPaste);
    if (hasPaste) { await page.evaluate(function () { Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim().indexOf('Paste') === 0; }).click(); }); await page.waitForTimeout(1300); }
    L = await circles();
    ok(fmt + '7. the menu\'s Paste: an empty circle one step on', L.length === 2 && L[1].m.length === 0 && Math.abs(L[1].x - C0.x - st7) < 0.01, JSON.stringify(L));
    ok(fmt + '7. undone byte for byte', await undoTo(1));
    await ctx.close();
  }
  // 6. a CellDesigner map (no circles): a node selected, ArrowRight moves it (the circles' key hook asked first reads no list)
  var ctx6 = await b.newContext({ viewport: { width: 1400, height: 900 } }), p6 = await ctx6.newPage();
  p6.on('pageerror', function (e) { errs.push(e.message); }); p6.on('dialog', function (d) { d.dismiss(); });
  if (local) {
    var ed6 = require('./editor-now.js')(local);
    await p6.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed6 }); });
    await p6.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
  }
  await OM.open(p6, base, 'sites-tag-2026-celldesigner');
  await p6.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await p6.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await p6.click('.m2-ri[data-win="edit"]');
  await p6.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 60000 }); await p6.waitForTimeout(2500);
  var n6 = await p6.evaluate(function () { var e = document.querySelector('#m2-img [data-n]'), r = e.getBoundingClientRect(); return { id: e.getAttribute('data-n'), P: [r.left + r.width / 2, r.top + r.height / 2] }; });
  await p6.mouse.click(n6.P[0], n6.P[1]); await p6.waitForTimeout(500);
  await p6.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a'); await p6.waitForTimeout(300);
  var t6 = await p6.evaluate(function () { return window.m2EditNow().text; });
  await p6.keyboard.press('ArrowRight'); await p6.waitForTimeout(1500);
  ok('6. CellDesigner: Cmd+A, ArrowRight changes the file', (await p6.evaluate(function () { return window.m2EditNow().text; })) !== t6, n6.id);
  await ctx6.close();
  ok('no script error', !errs.length, errs.join(' | '));
  fs.rmSync(dir, { recursive: true, force: true });
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
