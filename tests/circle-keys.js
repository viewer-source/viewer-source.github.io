// The arrow keys on a circle's member (notes/make-a-circle/keys.md), on small SBGN-ML maps written here, opened by Add
// map from file:
//   1. processes at the four places (the tests' switch), a loop of three molecules and three processes made a circle: a molecule selected alone,
//      Down (along the tangent at its place) moves it 1 of arc that way, Shift+Down 10, Up 1 back, Right (across the
//      tangent, outward) 1 anticlockwise; it stays on the circle, the circle unchanged;
//   2. Shift+Down pressed on: it stops at its neighbour, as close as room allows (stops.md, rule 9: an arrowhead's
//      room where the line between them has one, none where it has none, along the circle), the order unchanged, still on the
//      circle; one undo puts it back where the run started;
//   3. a process at one of the four places whose next free place lies past a molecule: nothing moves, either way;
//   4. processes at any angle: a process at any angle slides 10 of arc by Shift and an arrow, its two ports on
//      the circle within 0.05, still a member;
//   5. two nodes selected: the keys move them as before, the circle not kept to;
//   6. a circle of two members (its one neighbour on both sides): a member slides by the keys, and stops at the other
//      as close as their boxes allow (no line between them).
// Nothing is saved (no token). No script error.
//   node tests/circle-keys.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var OM = require('./lib/open-map.js'), room = require('./lib/circle-room.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
// a loop of n simple chemicals and n processes round (300, 300), molecule i at angle 360 i / n, process i half way on
function LOOP(n, r, lbl) {
  var at = function (deg, rr) { var a = deg * Math.PI / 180; return [300 + (rr || r) * Math.cos(a), 300 + (rr || r) * Math.sin(a)]; }, f = function (v) { return v.toFixed(2); }, s = '';
  for (var i = 0; i < n; i++) {
    var m = at(360 * i / n), p = at(360 * (i + 0.5) / n);
    s += '<glyph id="m' + i + '" class="simple chemical"><label text="' + lbl + i + '"/><bbox x="' + f(m[0] - 15) + '" y="' + f(m[1] - 15) + '" w="30" h="30"/></glyph>\n';
    s += '<glyph id="p' + i + '" class="process" orientation="horizontal"><bbox x="' + f(p[0] - 10) + '" y="' + f(p[1] - 10) + '" w="20" h="20"/><port id="p' + i + '.1" x="' + f(p[0] - 20) + '" y="' + f(p[1]) + '"/><port id="p' + i + '.2" x="' + f(p[0] + 20) + '" y="' + f(p[1]) + '"/></glyph>\n';
  }
  for (var j = 0; j < n; j++) {
    var a = at(360 * j / n), q = at(360 * (j + 0.5) / n), b = at(360 * (j + 1) / n);
    s += '<arc id="c' + j + '" class="consumption" source="m' + j + '" target="p' + j + '.1"><start x="' + f(a[0]) + '" y="' + f(a[1]) + '"/><end x="' + f(q[0] - 20) + '" y="' + f(q[1]) + '"/></arc>\n';
    s += '<arc id="r' + j + '" class="production" source="p' + j + '.2" target="m' + ((j + 1) % n) + '"><start x="' + f(q[0] + 20) + '" y="' + f(q[1]) + '"/><end x="' + f(b[0]) + '" y="' + f(b[1]) + '"/></arc>\n';
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">\n' + s + '</map></sbgn>\n';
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
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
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
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-keys-'));
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : null; }); };
  var file = function () { return page.evaluate(function () {   // the glyphs' boxes and ports, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0], P = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'port'; });
      if (bb) o[g.getAttribute('id')] = { b: ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); }), p: P.map(function (q) { return [parseFloat(q.getAttribute('x')), parseFloat(q.getAttribute('y'))]; }) };
    });
    return o; }); };
  var turnOf = function (id) { return page.evaluate(function (id) {   // the drawn square's turn in degrees (0: level)
    var g = document.querySelector('#m2-img [data-n="' + id + '"] g[transform^="rotate"]'), m = g && /rotate\(([-\d.]+)/.exec(g.getAttribute('transform'));
    return m ? +m[1] : 0; }, id); };
  var bent = function (id, c) { return page.evaluate(function (a) {   // the antennas (the group's first path) sampled: largest distance off the circle
    var q = document.querySelector('#m2-img [data-n="' + a[0] + '"] path'), L = q.getTotalLength(), w = 0;
    for (var t = 0; t <= 1.0001; t += 0.05) { var s = q.getPointAtLength(L * t); w = Math.max(w, Math.abs(Math.hypot(s.x - a[1].x, s.y - a[1].y) - a[1].r)); }
    return w; }, [id, c]); };
  var ring = function () { return page.evaluate(function () {   // the circle's ring on screen: centre and radius, and the map's scale
    var c = document.querySelector('#m2-edit-layer .m2-ed-ring'); if (!c) return null;
    var m = c.getScreenCTM(), x = +c.getAttribute('cx'), y = +c.getAttribute('cy');
    return { c: [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, m.a * +c.getAttribute('r')], sel: !!document.querySelector('#m2-edit-layer .m2-ed-ringsel') }; }); };
  var screenOf = async function (c, p) { var R = await ring(), k = R.c[2] / c.r; return [R.c[0] + (p[0] - c.x) * k, R.c[1] + (p[1] - c.y) * k]; };
  var deg = function (a) { return a * 180 / Math.PI; };
  var cen = function (g) { return [g.b[0] + g.b[2] / 2, g.b[1] + g.b[3] / 2]; };
  var angOf = function (c, p) { return Math.atan2(p[1] - c.y, p[0] - c.x); };
  var wrap = function (a) { while (a <= -Math.PI) a += 2 * Math.PI; while (a > Math.PI) a -= 2 * Math.PI; return a; };
  var offC = function (c, p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r); };
  var quarter = function (a) { return a - Math.round(a / (Math.PI / 2)) * Math.PI / 2; };   // an angle less the nearest quarter
  var levelPorts = function (g) { var c = cen(g); return g.p.length === 2 && g.p.every(function (q) { return Math.abs(q[0] - c[0]) < 0.02 || Math.abs(q[1] - c[1]) < 0.02; }); };
  var anyAngle = async function (on) { await page.evaluate(function (v) { window.m2EditFourPlaces = !v; }, on); };   // a process at any angle (as Make a circle has it), else at the four places (the editor's test switch)
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  var redo = async function () { await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(1500); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var open = async function (name, text, lbl) {
    var f = path.join(dir, name); fs.writeFileSync(f, text);
    var id = (await OM.byFile(page, base, f)).id;
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function (l) { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf(l) >= 0; }, lbl, { timeout: 60000 }); await page.waitForTimeout(2500);
  };
  var make = async function (on) {   // everything selected, Make a circle on the first molecule's right-click
    await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.keyboard.press('Control+a'); await page.waitForTimeout(500);
    var e0 = await nodeAt(on || 'm0'); await page.mouse.click(e0[0], e0[1], { button: 'right' }); await page.waitForTimeout(400);
    await page.click('.m2-cx >> text="Make a circle (experimental)"'); await page.waitForTimeout(1500);
    await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(400);
    return (await circles())[0];
  };
  var warned = function () { return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-say, .m2-toast, [role="status"], #m2-msgs *'), function (e) { return e.textContent; }).join(' | '); }); };
  var PROC3 = ['p0', 'p1', 'p2'];
  // the members' angles and gaps; the processes' ports and turns
  var look = async function (c, ids) {
    var F = await file(), o = { ang: {}, off: 0, turnBad: [], bent: 0, gaps: [] };
    ids.forEach(function (id) { o.ang[id] = angOf(c, cen(F[id])); });
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], g = F[id];
      if (!/^p/.test(id)) continue;
      g.p.forEach(function (q) { o.off = Math.max(o.off, offC(c, q)); });
      var want = deg(quarter(Math.atan2(g.p[1][1] - g.p[0][1], g.p[1][0] - g.p[0][0]))), got = await turnOf(id);
      if (Math.abs(want) < 0.25) want = 0;
      if (Math.abs(got - want) > 0.05) o.turnBad.push([id, got, want]);
      o.bent = Math.max(o.bent, await bent(id, c));
    }
    return o;
  };

  var pickN = async function (id, add) {   // node clicked (Shift adds it)
    if (!add) { await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(400); }
    var q = await nodeAt(id);
    if (add) await page.keyboard.down('Shift');
    await page.mouse.click(q[0], q[1]);
    if (add) await page.keyboard.up('Shift');
    await page.waitForTimeout(500);
  };
  var press = async function (k, n, wait) { for (var j = 0; j < (n || 1); j++) { await page.keyboard.press(k); await page.waitForTimeout(wait || 120); } await page.waitForTimeout(900); };
  var where = async function (c, id) { var g = (await file())[id], p = cen(g); return { a: angOf(c, p), off: offC(c, p), g: g }; };
  var same = function (p, q) { return p && q && Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6 && Math.abs(p.r - q.r) < 1e-6; };
  var arc = function (c, a0, a1) { return wrap(a1 - a0) * c.r; };

  // 1. Circles alone, a molecule
  await open('keys3.sbgn', LOOP(3, 130, 'K'), '"K2"');
  await anyAngle(false);
  var c = await make();
  ok('1. a circle of the six made', c && c.m.length === 6, JSON.stringify(c));
  if (!c) { console.log(errs); await b.close(); process.exit(1); }
  await pickN('m1');
  var w0 = await where(c, 'm1'), tan = [-Math.sin(w0.a), Math.cos(w0.a)];
  var along = Math.abs(tan[0]) > Math.abs(tan[1]) ? (tan[0] > 0 ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight']) : (tan[1] > 0 ? ['ArrowDown', 'ArrowUp'] : ['ArrowUp', 'ArrowDown']);
  var outK = Math.abs(Math.cos(w0.a)) > Math.abs(Math.sin(w0.a)) ? (Math.cos(w0.a) > 0 ? 'ArrowRight' : 'ArrowLeft') : (Math.sin(w0.a) > 0 ? 'ArrowDown' : 'ArrowUp');
  var steps = [[along[0], 1], ['Shift+' + along[0], 10], [along[1], -1], [outK, -1]], prev = w0;
  for (var s = 0; s < steps.length; s++) {
    await press(steps[s][0]); await page.waitForTimeout(600);
    var w = await where(c, 'm1'), mv = arc(c, prev.a, w.a), c2 = (await circles())[0];
    ok('1. ' + steps[s][0] + ': ' + steps[s][1] + ' of arc (moved ' + mv.toFixed(3) + '), on the circle (off ' + w.off.toFixed(4) + '), the circle unchanged', Math.abs(mv - steps[s][1]) < 0.05 && w.off <= 0.05 && same(c2, c) && c2.m.indexOf('m1') >= 0, JSON.stringify([c2, c]));
    prev = w;
  }

  // 2. pressed on until its neighbour
  await page.waitForTimeout(1200);
  var before = await now(), a0 = prev.a;
  await press('Shift+' + along[0], 40, 60);
  var w2 = await where(c, 'm1'), c3 = (await circles())[0], F2 = await file();
  var A = {}; c3.m.forEach(function (id) { A[id] = angOf(c3, cen(F2[id])); });
  var ord0 = c.m.slice().sort(function (p, q) { return (wrap(A[p] - A['m0']) + 2 * Math.PI) % (2 * Math.PI) - (wrap(A[q] - A['m0']) + 2 * Math.PI) % (2 * Math.PI); });
  var minGap = Infinity;
  var head = function (u, v) { var p = /^p/.test(u) ? u : v, m = p === u ? v : u; return +m.slice(1) === (+p.slice(1) + 1) % 3 ? 11 : 0; };   // p_k's production ends at m_(k+1) in an arrowhead; a consumption has none
  var slid = 0;
  ord0.forEach(function (id, j) {
    var nx = ord0[(j + 1) % ord0.length], m = function (k) { var g = F2[k]; return { b: g.b, p: g.p, proc: /^p/.test(k) }; }, g = room.gap(c3, m(id), m(nx)) - head(id, nx);
    minGap = Math.min(minGap, g);
    if (id === 'm1' || nx === 'm1') slid = Math.max(slid, -Math.abs(g));
  });
  ok('2. pressed on: stopped at its neighbour with room for an arrowhead where the line has one, none where it has none (least room past that ' + minGap.toFixed(2) + '), on the circle, the circle unchanged', minGap >= -0.1 && slid >= -0.6 && w2.off <= 0.05 && same(c3, c) && Math.abs(arc(c, a0, w2.a)) > 10, JSON.stringify([arc(c, a0, w2.a), w2.off, slid]));
  await undo();
  var w3 = await where(c, 'm1');
  ok('2. one undo: back where the run started', Math.abs(wrap(w3.a - a0)) < 1e-4 && (await now()) === before, (wrap(w3.a - a0)).toString());

  // 3. a process at a place, its next free place past a molecule: nothing moves
  var F3 = await file(), pp = PROC3[0], pw = cen(F3[pp]), t0 = await now();
  await pickN(pp);
  var pa = angOf(c, pw), ptan = [-Math.sin(pa), Math.cos(pa)], pk = Math.abs(ptan[0]) > Math.abs(ptan[1]) ? (ptan[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (ptan[1] > 0 ? 'ArrowDown' : 'ArrowUp');
  var back = { ArrowRight: 'ArrowLeft', ArrowLeft: 'ArrowRight', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' }[pk];
  await press(pk); await press('Shift+' + pk);
  ok('3. a process at its place, a molecule before the next free one: nothing moves', (await now()) === t0);
  await press(back); await press('Shift+' + back);
  ok('3. the other way round too (the next free place more than half a turn off): nothing moves', (await now()) === t0);

  // 4. any angle: a process at any angle slides
  await open('keys3b.sbgn', LOOP(3, 130, 'K'), '"K2"');
  await anyAngle(true);
  var c4 = await make();
  var F4 = await file(), tp = PROC3.filter(function (p) { return Math.abs(quarter(angOf(c4, cen(F4[p])))) > 0.05; })[0] || 'p0';
  await pickN(tp);
  var a4 = angOf(c4, cen(F4[tp])), t4 = [-Math.sin(a4), Math.cos(a4)], k4 = Math.abs(t4[0]) > Math.abs(t4[1]) ? (t4[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (t4[1] > 0 ? 'ArrowDown' : 'ArrowUp');
  await press('Shift+' + k4);
  var g5 = (await file())[tp], a5 = angOf(c4, cen(g5)), c5 = (await circles())[0], poff = Math.max.apply(null, g5.p.map(function (q) { return offC(c5, q); }));
  ok('4. a process at any angle: Shift+' + k4 + ' slides it 10 of arc, ports on the circle (off ' + poff.toFixed(4) + '), a member', Math.abs(Math.abs(wrap(a5 - a4) * c4.r) - 10) < 0.05 && poff <= 0.05 && c5.m.indexOf(tp) >= 0 && same(c5, c4), JSON.stringify([wrap(a5 - a4) * c4.r, c5]));

  // 5. two selected: as before
  await pickN('m0'); await pickN('m1', true);
  var b5 = await file();
  await press('ArrowRight', 3);
  var b6 = await file();
  ok('5. two nodes selected: moved 3 to the right as before', Math.abs(b6.m0.b[0] - b5.m0.b[0] - 3) < 0.01 && Math.abs(b6.m1.b[0] - b5.m1.b[0] - 3) < 0.01, JSON.stringify([b5.m0.b, b6.m0.b]));

  // 6. a circle of two members (one neighbour, on both sides): the keys still slide a member, and it stops at the other
  var TWO = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">\n' +
    '<extension><drawing xmlns="https://viewer-source.github.io/ns/drawing"><circle id="circle1" cx="300" cy="300" r="100" members="t0 t1"/></drawing></extension>\n' +
    '<glyph id="t0" class="simple chemical"><label text="T0"/><bbox x="185" y="285" w="30" h="30"/></glyph>\n' +
    '<glyph id="t1" class="simple chemical"><label text="T1"/><bbox x="385" y="285" w="30" h="30"/></glyph>\n</map></sbgn>\n';
  await open('keys-two.sbgn', TWO, '"T1"');
  var c6 = (await circles())[0];
  await pickN('t0');
  var a6 = (await where(c6, 't0')).a;
  await press('Shift+ArrowDown');
  var w6 = await where(c6, 't0');
  ok('6. a circle of two: Shift+ArrowDown slides a member 10 of arc (moved ' + Math.abs(arc(c6, a6, w6.a)).toFixed(3) + '), on the circle', Math.abs(Math.abs(arc(c6, a6, w6.a)) - 10) < 0.05 && w6.off <= 0.05);
  for (var q6 = 0; q6 < 40; q6++) {   // on the way it went (the angle falling), each press by the arrow along the tangent there
    var a6q = (await where(c6, 't0')).a, d6 = [Math.sin(a6q), -Math.cos(a6q)];
    await press('Shift+' + (Math.abs(d6[0]) > Math.abs(d6[1]) ? (d6[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (d6[1] > 0 ? 'ArrowDown' : 'ArrowUp')), 1, 60);
  }
  var F6 = await file(), m6 = function (k) { return { b: F6[k].b, p: [], proc: false }; }, c6b = (await circles())[0], w6b = await where(c6b, 't0');
  var g6 = room.gap(c6b, m6('t1'), m6('t0'));   // t0 came down to t1 from the angle's growing side
  ok('6. pressed on: stopped at the other member, no line between them, so as close as their boxes allow (room ' + g6.toFixed(2) + '), still both members', g6 >= -0.1 && g6 <= 0.6 && c6b.m.length === 2 && w6b.off <= 0.05, JSON.stringify(c6b));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
