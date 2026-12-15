// The circle as an element (book/make-a-circle-4.html, points 1 to 6; notes/make-a-circle/element.md), on small SBGN-ML
// maps written here, opened by Add map from file:
//   1. a first click on a line laid along the circle selects the circle (its band, no line selected); a second click on
//      that line selects the line alone; a click on the line of a circle not selected selects that circle again;
//   2. with the circle selected, Properties shows Diameter (2 r) and Smallest (2 floor), the map's own block hidden; the
//      block in the Edit window's type size and its two text colours; gone when the line is selected;
//   3. a diameter typed and Enter: the circle that size, one undo step; a diameter under the smallest: held at the
//      smallest, said under the field;
//   4. a node joined to one member only (MEK, DUSP6 beside their processes) moves with the circle as one picture on a
//      resize (book/circles-spaces.md, rule 9: its angle along the ring as its process's, its distance from the ring
//      kept, its line's bend point the same way) and with its process on a move of the circle; a node joined to two
//      members (Y) stays;
//   5. while a corner handle is dragged, the diameter is written by the pointer, and the members and the nodes riding
//      with them are drawn where the release puts them (no outlines);
//   6. the floor per pair of neighbours (stops.md, rule 9): two members 60 by 30, 20 degrees apart, no line between them,
//      hold a circle at radius 88, where their boxes would start to overlap; a
//      circle already tighter is kept as it is and held at its own size.
// Nothing is saved (no token). No script error.
//   node tests/circle-element.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var LOOP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">\n' +
  '<glyph id="erk" class="macromolecule"><label text="ERK"/><bbox x="60" y="180" w="80" h="40"/></glyph>\n' +
  '<glyph id="erkp" class="macromolecule"><label text="ERK-P"/><bbox x="360" y="180" w="80" h="40"/></glyph>\n' +
  '<glyph id="mek" class="macromolecule"><label text="MEK"/><bbox x="210" y="20" w="80" h="40"/></glyph>\n' +
  '<glyph id="dusp" class="macromolecule"><label text="DUSP6"/><bbox x="210" y="340" w="80" h="40"/></glyph>\n' +
  '<glyph id="y" class="simple chemical"><label text="Y"/><bbox x="460" y="20" w="30" h="30"/></glyph>\n' +
  '<glyph id="p1" class="process" orientation="horizontal"><bbox x="240" y="110" w="20" h="20"/><port id="p1.1" x="230" y="120"/><port id="p1.2" x="270" y="120"/></glyph>\n' +
  '<glyph id="p2" class="process" orientation="horizontal"><bbox x="240" y="270" w="20" h="20"/><port id="p2.1" x="270" y="280"/><port id="p2.2" x="230" y="280"/></glyph>\n' +
  '<arc id="a1" class="consumption" source="erk" target="p1.1"><start x="100" y="180"/><end x="230" y="120"/></arc>\n' +
  '<arc id="a2" class="production" source="p1.2" target="erkp"><start x="270" y="120"/><end x="400" y="180"/></arc>\n' +
  '<arc id="a3" class="consumption" source="erkp" target="p2.1"><start x="400" y="220"/><end x="270" y="280"/></arc>\n' +
  '<arc id="a4" class="production" source="p2.2" target="erk"><start x="230" y="280"/><end x="100" y="220"/></arc>\n' +
  '<arc id="a5" class="catalysis" source="mek" target="p1"><start x="250" y="60"/><next x="235" y="85"/><end x="250" y="110"/></arc>\n' +
  '<arc id="a6" class="catalysis" source="dusp" target="p2"><start x="250" y="340"/><end x="250" y="290"/></arc>\n' +
  '<arc id="a7" class="stimulation" source="y" target="p1"><start x="475" y="50"/><end x="260" y="115"/></arc>\n' +
  '<arc id="a8" class="inhibition" source="y" target="p2"><start x="475" y="50"/><end x="260" y="285"/></arc>\n' +
  '</map></sbgn>\n';
// three macromolecules 60 by 30 on a circle round (300, 300): at 180, 200 and 0 degrees (A and B 20 degrees apart)
function PAIR(r) {
  var at = function (deg) { var a = deg * Math.PI / 180; return [+(300 + r * Math.cos(a) - 30).toFixed(4), +(300 + r * Math.sin(a) - 15).toFixed(4)]; };
  var g = function (id, deg) { var p = at(deg); return '<glyph id="' + id + '" class="macromolecule"><label text="' + id.toUpperCase() + '"/><bbox x="' + p[0] + '" y="' + p[1] + '" w="60" h="30"/></glyph>\n'; };
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">\n' +
    '<extension><drawing xmlns="https://viewer-source.github.io/ns/drawing"><circle id="circle1" cx="300" cy="300" r="' + r + '" members="a b c"/></drawing></extension>\n' +
    g('a', 180) + g('b', 200) + g('c', 0) + '</map></sbgn>\n';
}
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
    var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {   // the working tree's page: its hunks applied to the page served
      var o = [], n = [];
      h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
      return [o.join('\n'), n.join('\n')]; });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-element-'));
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : null; }); };
  var boxes = function () { return page.evaluate(function () {   // the glyphs' boxes and the arcs' points, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = { g: {}, a: {} };
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0];
      if (bb) o.g[g.getAttribute('id')] = ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); });
    });
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (a) {
      o.a[a.getAttribute('id')] = Array.prototype.filter.call(a.children, function (c) { return /start|next|end/.test(c.localName); }).map(function (c) { return [parseFloat(c.getAttribute('x')), parseFloat(c.getAttribute('y'))]; });
    });
    return o; }); };
  var selE = function () { return page.evaluate(function () { var s = window.m2EditState(); for (var g in s) if (s[g] && 'selE' in s[g]) return s[g].selE.length; return -1; }); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var lineMid = function (id) { return page.evaluate(function (id) { var q = document.querySelector('#m2-img [data-e="' + id + '"] path'), p = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM(); return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]; }, id); };
  var ring = function () { return page.evaluate(function () {
    var c = document.querySelector('#m2-edit-layer .m2-ed-ring'); if (!c) return null;
    var m = c.getScreenCTM(), x = +c.getAttribute('cx'), y = +c.getAttribute('cy');
    return { c: [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, m.a * +c.getAttribute('r')], sel: !!document.querySelector('#m2-edit-layer .m2-ed-ringsel') }; }); };
  var props = function () { return page.evaluate(function () {   // the circle's Properties as shown
    var B = document.querySelector('#m2-editwin .m2-ed-pcircle'), vis = function (e) { return !!e && !e.hidden && e.getBoundingClientRect().height > 0; };
    if (!vis(B)) return { shown: false, pmap: vis(document.querySelector('#m2-editwin .m2-ed-pmap')) };
    var f = B.querySelector('#m2-ed-cdiam'), m = B.querySelector('#m2-ed-cmin'), n = B.querySelector('.m2-ed-cheld'), th = B.querySelector('th');
    return { shown: true, d: +f.value, min: +m.value, note: vis(n) ? n.textContent : '', pmap: vis(document.querySelector('#m2-editwin .m2-ed-pmap')),
      node: vis(document.querySelector('#m2-editwin .m2-ed-props:not(.m2-ed-pcircle)')), size: [getComputedStyle(th).fontSize, getComputedStyle(f).fontSize],
      col: [getComputedStyle(th).color, getComputedStyle(f).color] }; }); };
  var key = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await page.waitForTimeout(1500); };
  var type = async function (v) { await page.fill('#m2-ed-cdiam', String(v)); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1500); };
  var cen = function (q) { return [q[0] + q[2] / 2, q[1] + q[3] / 2]; };
  var shift = function (B0, B1, id) { var a = cen(B0.g[id]), b = cen(B1.g[id]); return [b[0] - a[0], b[1] - a[1]]; };
  var same = function (p, q, tol) { return Math.abs(p[0] - q[0]) <= (tol || 0.02) && Math.abs(p[1] - q[1]) <= (tol || 0.02); };
  var open = async function (name, text) {
    var f = path.join(dir, name); fs.writeFileSync(f, text);
    var id = (await OM.byFile(page, base, f)).id;
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function (lbl) { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf(lbl) >= 0; }, name === 'loop.sbgn' ? 'DUSP6' : '"C"', { timeout: 60000 }); await page.waitForTimeout(2500);
  };

  await open('loop.sbgn', LOOP);
  await page.evaluate(function () { var b = document.getElementById('m2-set-ring'); if (!b.checked) b.click(); });   // Settings, Proposed extensions, Circles
  await page.waitForTimeout(300);
  await page.mouse.click(700, 450); await page.keyboard.press('Control+a'); await page.waitForTimeout(500);
  var y0 = await nodeAt('y'); await page.keyboard.down('Shift'); await page.mouse.click(y0[0], y0[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(400);   // Y out: with it the selection holds two loops
  var e0 = await nodeAt('erk'); await page.mouse.click(e0[0], e0[1], { button: 'right' }); await page.waitForTimeout(400);
  await page.click('.m2-cx >> text="Make a circle"'); await page.waitForTimeout(1500);
  var C = await circles(), c = C && C[0];
  ok('a circle made of the loop', c && c.m.slice().sort().join() === 'erk,erkp,p1,p2', JSON.stringify(C));
  if (!c) { console.log(errs); await b.close(); process.exit(1); }
  await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(400);

  // 1. a click on a line on the circle
  var mid = await lineMid('a1');
  await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800);
  var R = await ring();
  ok('1. a first click on a line on the circle selects the circle', R && R.sel && (await selE()) === 0, JSON.stringify([R, await selE()]));
  var P = await props();
  ok('2. Properties: Diameter is twice the radius', P.shown && P.d === Math.round(2 * c.r), JSON.stringify([P, c.r]));
  ok('2. Smallest at least 96, a diameter (the floor of a default process, radius 48), the room of the members above it', P.shown && P.min >= 96 && P.min <= P.d, JSON.stringify(P));
  ok('2. the map\'s own block and a node\'s Properties hidden', P.shown && !P.pmap && !P.node, JSON.stringify(P));
  ok('2. in the Edit window\'s type size and colours (12 px; names #5f6368, values #202124)', P.shown && P.size.join() === '12px,12px' && P.col[0] === 'rgb(95, 99, 104)' && P.col[1] === 'rgb(32, 33, 36)', JSON.stringify(P));
  await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800);
  R = await ring(); P = await props();
  ok('1. a second click selects the line alone', R && !R.sel && (await selE()) === 1, JSON.stringify([R, await selE()]));
  ok('2. the circle\'s Properties gone with it', !P.shown, JSON.stringify(P));
  await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800);
  ok('1. a third click keeps the line', (await selE()) === 1 && !(await ring()).sel);
  await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(400);
  mid = await lineMid('a3'); await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800);
  ok('1. a click on another line of it, nothing selected: the circle again', (await ring()).sel && (await selE()) === 0);
  ok('2. the map\'s own block hidden while it is selected', !(await props()).pmap);
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  P = await props();
  ok('2. let go: its block gone, the map\'s own block back', !P.shown && P.pmap, JSON.stringify(P));
  await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800);

  // 3. and 4. a diameter typed
  var t0 = await now(), B0 = await boxes();
  await type(Math.round(2 * c.r) + 100);
  var c1 = (await circles())[0], B1 = await boxes();
  ok('3. a diameter typed: the circle that size', Math.abs(c1.r - (Math.round(2 * c.r) + 100) / 2) < 0.01, JSON.stringify([c.r, c1.r]));
  ok('3. still selected, Diameter shown', (await ring()).sel && (await props()).d === Math.round(2 * c1.r));
  var cn = function (b) { return [b[0] + b[2] / 2, b[1] + b[3] / 2]; };
  var picture = function (p, m0, m1) {   // point p riding with a member from m0 to m1 as the circle goes from c to c1 (rule 9)
    var an = function (C, q) { return Math.atan2(q[1] - C.y, q[0] - C.x); }, a = an(c, p) + an(c1, m1) - an(c, m0), d = Math.hypot(p[0] - c.x, p[1] - c.y) - c.r + c1.r;
    return [c1.x + d * Math.cos(a), c1.y + d * Math.sin(a)];
  };
  var near2 = function (u, v) { return Math.hypot(u[0] - v[0], u[1] - v[1]) <= 0.05; };
  ok('4. MEK carried with the circle as one picture', Math.hypot.apply(null, shift(B0, B1, 'p1')) > 10 && near2(cn(B1.g.mek), picture(cn(B0.g.mek), cn(B0.g.p1), cn(B1.g.p1))), JSON.stringify([cn(B1.g.mek), picture(cn(B0.g.mek), cn(B0.g.p1), cn(B1.g.p1))]));
  ok('4. DUSP6 carried with the circle as one picture', near2(cn(B1.g.dusp), picture(cn(B0.g.dusp), cn(B0.g.p2), cn(B1.g.p2))), JSON.stringify([cn(B1.g.dusp), picture(cn(B0.g.dusp), cn(B0.g.p2), cn(B1.g.p2))]));
  var bp0 = B0.a.a5[1], bp1 = B1.a.a5[1], bq = picture(bp0, cn(B0.g.p1), cn(B1.g.p1));
  ok('4. its line\'s bend point with it', B1.a.a5.length === 3 && Math.hypot(bp1[0] - bq[0], bp1[1] - bq[1]) <= 0.05, JSON.stringify([B0.a.a5, B1.a.a5, bq]));
  var whole = [c1.x - c.x, c1.y - c.y];   // the centre stays: its move is the map's own shift (the drawing kept off negative places)
  ok('4. Y, joined to two members, stays', same(shift(B0, B1, 'y'), whole), JSON.stringify([shift(B0, B1, 'y'), whole]));
  await key('Control+z');
  ok('3. one undo step back', (await now()) === t0);
  await key('Control+Shift+z');
  R = await ring(); if (!R.sel) { mid = await lineMid('a1'); await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800); }
  var fl = (await props()).min / 2;
  await type(20);
  var c2 = (await circles())[0], P2 = await props();
  ok('3. a diameter under the smallest: held at the smallest', Math.abs(c2.r - fl) < 0.01, JSON.stringify([fl, c2.r]));
  ok('3. said under the field', P2.note === 'Held at the smallest.' && P2.d === 2 * fl, JSON.stringify(P2));

  // 3. a diameter typed, the field left by a click on the map: applied
  c2 = (await circles())[0];
  await page.fill('#m2-ed-cdiam', String(Math.round(2 * c2.r) + 40)); await page.mouse.click(1300, 860); await page.waitForTimeout(1500);
  var c2b = (await circles())[0];
  ok('3. a diameter typed and the field left by a click on the map: applied', Math.abs(c2b.r - c2.r - 20) < 0.01, JSON.stringify([c2.r, c2b.r]));
  R = await ring(); if (!R.sel) { await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(800); }
  await type(20);

  // 4. a move of the circle: MEK with it
  B0 = await boxes(); R = await ring();
  await page.mouse.move(R.c[0], R.c[1]); await page.mouse.down(); await page.mouse.move(R.c[0] + 40, R.c[1] + 25, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  B1 = await boxes();
  ok('4. the circle moved: MEK and DUSP6 with it', Math.hypot.apply(null, shift(B0, B1, 'p1')) > 10 && same(shift(B0, B1, 'mek'), shift(B0, B1, 'p1')) && same(shift(B0, B1, 'dusp'), shift(B0, B1, 'p2')), JSON.stringify([shift(B0, B1, 'mek'), shift(B0, B1, 'p1')]));
  ok('4. Y stays', same(shift(B0, B1, 'y'), [0, 0]));
  ok('3. the note gone after another change', !(await props()).note);

  // 5. the diameter by the pointer while a handle is dragged
  R = await ring(); c2 = (await circles())[0];
  var k = R.c[2] / c2.r, h = [R.c[0] + R.c[2] + 3.3 * k, R.c[1] + R.c[2] + 3.3 * k];
  await page.mouse.move(h[0], h[1]); await page.mouse.down(); await page.mouse.move(h[0] + 30, h[1] + 30, { steps: 6 });
  var tx = await page.evaluate(function () { var t = document.querySelector('#m2-edit-layer .m2-ed-cdiam'); return t ? t.textContent : null; });
  var gh = await page.$$eval('#m2-edit-layer .m2-ed-ghost', function (l) { return l.length; });
  var drawnN = function () { return page.evaluate(function () { var o = {}, img = document.getElementById('m2-img'); img.querySelectorAll('[data-n]').forEach(function (el) { for (var x = el; x && x !== img; x = x.parentNode) if (x.style && x.style.display === 'none') return; var r = el.getBoundingClientRect(); o[el.getAttribute('data-n')] = [r.left + r.width / 2, r.top + r.height / 2]; }); return o; }); };
  var Dn = await drawnN(), Bh = await boxes();
  await page.mouse.up(); await page.waitForTimeout(1500);
  var En = await drawnN(), Bh1 = await boxes(), mvd = Object.keys(Bh1.g).filter(function (id) { return Math.hypot.apply(null, shift(Bh, Bh1, id)) > 1; });
  var off5 = mvd.filter(function (id) { return !Dn[id] || !En[id] || Math.hypot(Dn[id][0] - En[id][0], Dn[id][1] - En[id][1]) > 1.5; });
  var c3 = (await circles())[0];
  ok('5. the diameter by the pointer, as set on release', tx != null && +tx === Math.round(2 * c3.r), JSON.stringify([tx, c3.r]));
  ok('5. the members and the nodes riding with them (6) drawn where the release puts them, no outlines', mvd.length === 6 && !off5.length && gh === 0, JSON.stringify([mvd, off5, gh]));
  ok('5. gone after the release', !(await page.$('#m2-edit-layer .m2-ed-cdiam')));

  // 6. the floor per pair of neighbours
  await open('pair.sbgn', PAIR(200));
  C = await circles();
  ok('6. the circle of three read from the file', C && C.length === 1 && C[0].m.join() === 'a,b,c', JSON.stringify(C));
  R = await ring(); await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(800);
  P = await props();
  ok('6. selected by a click inside, Smallest 176 (radius 88, A and B 20 degrees apart: their boxes would overlap below it)', (await ring()).sel && P.min === 176, JSON.stringify(P));
  await type(100);
  c = (await circles())[0]; B1 = await boxes();
  ok('6. held at radius 88', Math.abs(c.r - 88) < 0.01, c.r);
  var ab = [Math.abs(cen(B1.g.a)[0] - cen(B1.g.b)[0]) - 60, Math.abs(cen(B1.g.a)[1] - cen(B1.g.b)[1]) - 30];
  ok('6. A and B not overlapping (no line between them: they may touch)', Math.max(ab[0], ab[1]) >= -0.05, JSON.stringify(ab));
  await open('pair-tight.sbgn', PAIR(80));
  C = await circles();
  ok('6. a circle already tighter kept as the file has it', C && C.length === 1 && Math.abs(C[0].r - 80) < 0.01, JSON.stringify(C));
  R = await ring(); await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(800);
  P = await props();
  ok('6. its smallest its own size', P.min === 160, JSON.stringify(P));
  await type(120);
  ok('6. held there', Math.abs((await circles())[0].r - 80) < 0.01, JSON.stringify(await circles()));
  await type(500);
  await open('pair-odd.sbgn', PAIR(80.37));
  R = await ring(); await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(800);
  P = await props(); var cr = (await circles())[0];
  ok('6. a radius with decimals: its smallest its own size, never above it', P.min === 160.74 && Math.abs(cr.r - 80.37) < 0.01, JSON.stringify([P, cr]));
  R = await ring(); k = R.c[2] / cr.r; h = [R.c[0] + R.c[2] + 3.3 * k, R.c[1] + R.c[2] + 3.3 * k];
  await page.mouse.move(h[0], h[1]); await page.mouse.down(); await page.mouse.move(h[0] - 1, h[1] - 1, { steps: 2 }); await page.mouse.up(); await page.waitForTimeout(1500);
  ok('6. a handle pressed and barely moved inward: not grown', (await circles())[0].r <= 80.37 + 0.01, JSON.stringify(await circles()));
  await open('pair-tight2.sbgn', PAIR(150));
  R = await ring(); await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(800);
  await type(500);
  ok('6. made larger freely', Math.abs((await circles())[0].r - 250) < 0.01, JSON.stringify(await circles()));

  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
