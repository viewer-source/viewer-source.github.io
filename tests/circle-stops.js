// Stops on the rail, first version (notes/make-a-circle/stops.md), on a small SBGN-ML map written here, opened by Add
// map from file: a loop of three molecules and three processes and a process X off the circle, joined to molecule S1 by
// its consumption, its centre level with a point of S1's free arc. Circles ticked alone, the loop made a circle:
//   1. S1 dragged to 3 px past the crossing of the circle with X's level line: pulled onto it, its centre level with
//      X's (within 0.05), a thin grey guide shown during the drag; still a member, on the circle;
//   2. dragged to 3 px past the middle between its neighbours: pulled there, equal room on both sides (within 0.05);
//   3. dragged where no stop is within 8 px: it stays where the pointer has it (within 1 degree);
//   4. Alt held at the crossing: no pull;
//   3b. dragged past its neighbour: held before it as close as room allows (rule 9: edge to edge along the arc, an
//       arrowhead's room, 11, where the line between them has one, none where it has none);
//   4b. dragged far off without Shift: held on the circle;
//   5. dragged off the circle with Shift: during the drag its two circle lines drawn straight (copies with one segment); at the
//      drop no longer a member, those lines written with no bend point, the antennas on them by their first segment
//      (straight unless the plain line leaves within 15 degrees of the circle's tangent); one undo puts it back on the circle;
//      during the drag the neighbours' antennas on those lines as drawn after the drop (straight along the axis or bent);
//      Esc during a drag off changes nothing, and a later arrow key leaves its circle lines as they are;
//   7. a selection of S1 and X dragged along the tangent: S1 slides on the circle (drawn on it during the drag), X moves
//      freely, the circle stays; one undo; 7b dragged far: S1 held before its neighbour; 7c with Shift: as one; 7d a
//      process with X toward the place no process holds (its processes at the four places), a molecule there: kept; 7e with
//      processes at any angle: the process slides, its square turned with it during the drag and after;
//   7f. such a drag cancelled by Esc, then the arrow keys: both moved as one;
//   8. pulled onto a stop (7 px for a pointer move of 3): shown eased, positions between over a few frames, at the stop;
//   6. Snap to grid on (step 8): a circle made on a ring already round is left where it is (forgiving.md, A7, before
//      the grid; tests/circle-inplace.js, grid, for a drawing not round); moved by a drag, the centre on the grid; a diameter typed (285) kept through a move, the centre on the grid.
// Nothing is saved (no token). No script error.
//   node tests/circle-stops.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var OM = require('./lib/open-map.js'), room = require('./lib/circle-room.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
// the loop of circle-keys.js (three molecules S0..S2, three processes), and process X at (520, 218) consuming S1; drawn
// where Make a circle in place keeps it (notes/make-a-circle/forgiving.md, A): S1 upper right, at -45 degrees (X's level
// line crosses its free arc about 6 degrees from it), the processes at the top, right and bottom places
var MA = [180, -45, 45], PA = [-90, 0, 90];
function MAP(lbl) {
  var n = 3, r = 130, at = function (deg) { var a = deg * Math.PI / 180; return [300 + r * Math.cos(a), 300 + r * Math.sin(a)]; }, f = function (v) { return v.toFixed(2); }, s = '';
  for (var i = 0; i < n; i++) {
    var m = at(MA[i]), p = at(PA[i]);
    s += '<glyph id="m' + i + '" class="simple chemical"><label text="' + lbl + i + '"/><bbox x="' + f(m[0] - 15) + '" y="' + f(m[1] - 15) + '" w="30" h="30"/></glyph>\n';
    s += '<glyph id="p' + i + '" class="process" orientation="horizontal"><bbox x="' + f(p[0] - 10) + '" y="' + f(p[1] - 10) + '" w="20" h="20"/><port id="p' + i + '.1" x="' + f(p[0] - 20) + '" y="' + f(p[1]) + '"/><port id="p' + i + '.2" x="' + f(p[0] + 20) + '" y="' + f(p[1]) + '"/></glyph>\n';
  }
  for (var j = 0; j < n; j++) {
    var a = at(MA[j]), q = at(PA[j]), b = at(MA[(j + 1) % n]);
    s += '<arc id="c' + j + '" class="consumption" source="m' + j + '" target="p' + j + '.1"><start x="' + f(a[0]) + '" y="' + f(a[1]) + '"/><end x="' + f(q[0] - 20) + '" y="' + f(q[1]) + '"/></arc>\n';
    s += '<arc id="r' + j + '" class="production" source="p' + j + '.2" target="m' + ((j + 1) % n) + '"><start x="' + f(q[0] + 20) + '" y="' + f(q[1]) + '"/><end x="' + f(b[0]) + '" y="' + f(b[1]) + '"/></arc>\n';
  }
  s += '<glyph id="x" class="process" orientation="horizontal"><bbox x="510" y="208" w="20" h="20"/><port id="x.1" x="500" y="218"/><port id="x.2" x="540" y="218"/></glyph>\n';
  var m1 = at(MA[1]);
  s += '<arc id="cx" class="consumption" source="m1" target="x.1"><start x="' + f(m1[0]) + '" y="' + f(m1[1]) + '"/><end x="500" y="218"/></arc>\n';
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
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-stops-'));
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
  var sticks = function (id) { return page.evaluate(function (a) {   // the points of each antenna (the group's first path, one M a stick): 2 a straight one
    var q = document.querySelector('#m2-img [data-n="' + a + '"] path'); if (!q) return [];
    return q.getAttribute('d').split('M').filter(function (t) { return t.trim(); }).map(function (t) { return t.split('L').length; }); }, id); };
  var sticksNow = function (id) { return page.evaluate(function (a) {   // during a drag: the antennas as drawn (the drag's copy of the group where it is hidden), each stick's points
    var g = document.querySelector('#m2-img [data-n="' + a + '"]'); if (!g) return [];
    if (g.style.display === 'none' && g.nextElementSibling && g.nextElementSibling.classList.contains('m2-ed-copy')) g = g.nextElementSibling;
    var q = g.querySelector('path'); if (!q) return [];
    return q.getAttribute('d').split('M').filter(function (t) { return t.trim(); }).map(function (t) { return t.split('L').map(function (w) { var v = w.trim().split(/[\s,]+/); return [+v[0], +v[1]]; }); }); }, id); };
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
  var tick = async function (id, on) { await page.evaluate(function (a) { var b = document.getElementById(a[0]); if (b.checked !== a[1]) b.click(); }, [id, on]); await page.waitForTimeout(300); };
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
    await page.click('.m2-cx >> text="Make a circle"'); await page.waitForTimeout(1500);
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


  var nexts = function (id) { return page.evaluate(function (id) {   // the bend and control points of arc id in the map's SBGN-ML (next, point)
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), a = Array.prototype.filter.call(d.getElementsByTagNameNS('*', 'arc'), function (q) { return q.getAttribute('id') === id; })[0];
    return a ? a.getElementsByTagNameNS('*', 'next').length + a.getElementsByTagNameNS('*', 'point').length : -1; }, id); };
  var gapsOf = function (c, F, id) {   // the room before and after member id along the circle, edge to edge
    var A = {}; c.m.forEach(function (k) { A[k] = angOf(c, cen(F[k])); });
    var rel = function (k) { var w = wrap(A[k] - A[id]); return w <= 0 ? w + 2 * Math.PI : w; }, o = c.m.filter(function (k) { return k !== id; }).sort(function (p, q) { return rel(p) - rel(q); });
    var m = function (k) { return { b: F[k].b, p: F[k].p, proc: /^p/.test(k) }; }, nx = o[0], pv = o[o.length - 1];
    return [room.gap(c, m(pv), m(id)), room.gap(c, m(id), m(nx))]; };
  var headOf = function (c, F, id) {   // the arrowhead room each of those two lines asks (p_k's production ends at m_(k+1) in one)
    var A = {}; c.m.forEach(function (k) { A[k] = angOf(c, cen(F[k])); });
    var rel = function (k) { var w = wrap(A[k] - A[id]); return w <= 0 ? w + 2 * Math.PI : w; }, o = c.m.filter(function (k) { return k !== id; }).sort(function (p, q) { return rel(p) - rel(q); });
    var h = function (u, v) { var p = /^p/.test(u) ? u : /^p/.test(v) ? v : null, q = p === u ? v : u; return p && /^m/.test(q) && +q.slice(1) === (+p.slice(1) + 1) % 3 ? 11 : 0; };
    return [h(o[o.length - 1], id), h(id, o[0])]; };
  // node id dragged (pressed at its drawn centre) so that its centre lands at map point p, then moved d screen px
  // along the tangent there; mid: called while the button is held
  var dragTo = async function (c, id, p, d, alt, mid) {
    await pickN(id);
    var g = (await file())[id], s0 = await nodeAt(id), m0 = await screenOf(c, cen(g)), s1 = await screenOf(c, p), a = angOf(c, p), T = [-Math.sin(a), Math.cos(a)];
    var go = [s0[0] + s1[0] - m0[0] + (d || 0) * T[0], s0[1] + s1[1] - m0[1] + (d || 0) * T[1]];
    await page.mouse.move(s0[0], s0[1]); await page.mouse.down();
    if (alt) await page.keyboard.down(alt === true ? 'Alt' : alt);
    await page.mouse.move((s0[0] + go[0]) / 2, (s0[1] + go[1]) / 2, { steps: 6 }); await page.mouse.move(go[0], go[1], { steps: 6 }); await page.waitForTimeout(300);
    var r = mid ? await mid() : null;
    await page.mouse.up();
    if (alt) await page.keyboard.up(alt === true ? 'Alt' : alt);
    await page.waitForTimeout(1500);
    return r;
  };
  var guides = function () { return page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-snapline').length; }); };
  var straight = function () { return page.evaluate(function () {   // the copies following the drag whose line is one straight segment
    return Array.prototype.filter.call(document.querySelectorAll('#m2-img .m2-ed-copy path'), function (q) { return /^M[-\d. ]+L[-\d. ]+$/.test(q.getAttribute('d') || ''); }).length; }); };

  await open('stops.sbgn', MAP('S'), '"S2"');
  await tick('m2-set-ring', true); await tick('m2-set-bead', false);
  var c = await make();
  ok('a circle of the six made, X not in it', c && c.m.length === 6 && c.m.indexOf('x') < 0, JSON.stringify(c));
  if (!c) { console.log(errs); await b.close(); process.exit(1); }
  var F = await file(), X = cen(F.x), dy = X[1] - c.y, h = Math.sqrt(c.r * c.r - dy * dy), cross = [c.x + h, X[1]], a1 = angOf(c, cen(F.m1));
  ok('X level line crosses the circle 2 degrees or more from S1 (' + (wrap(angOf(c, cross) - a1) * 180 / Math.PI).toFixed(1) + ')', Math.abs(wrap(angOf(c, cross) - a1)) > 2 * Math.PI / 180);

  // 1. the alignment
  var gd = await dragTo(c, 'm1', cross, 3 * Math.sign(wrap(angOf(c, cross) - a1)), false, guides);
  var w = await where(c, 'm1'), c1 = (await circles())[0];
  ok('1. pulled onto the crossing: centre level with X (' + (cen(w.g)[1] - X[1]).toFixed(3) + '), on the circle, a member', Math.abs(cen(w.g)[1] - X[1]) <= 0.05 && w.off <= 0.05 && c1.m.indexOf('m1') >= 0 && same(c1, c));
  ok('1. a grey guide during the drag (' + gd + ')', gd >= 1);

  // 2. the middle
  F = await file();
  var P = c.m.filter(function (k) { return k !== 'm1'; }).map(function (k) { return { k: k, a: angOf(c, cen(F[k])) }; });
  var g0 = gapsOf(c, F, 'm1'), amid = angOf(c, cen(F.m1)) + (g0[1] - g0[0]) / 2 / c.r, pm = [c.x + c.r * Math.cos(amid), c.y + c.r * Math.sin(amid)];
  await dragTo(c, 'm1', pm, 3);
  var g2 = gapsOf(c, (await file()), 'm1');
  ok('2. pulled onto the middle: room ' + g2.map(function (v) { return v.toFixed(2); }).join(' and '), Math.abs(g2[0] - g2[1]) <= 0.05, JSON.stringify(g2));

  // 3. no stop near: where the pointer has it
  var afree = amid + (g2[1] - 30) / c.r, pf = [c.x + c.r * Math.cos(afree), c.y + c.r * Math.sin(afree)];
  await dragTo(c, 'm1', pf, 0);
  var w3 = await where(c, 'm1');
  ok('3. between stops: where the pointer has it (' + ((w3.a - afree) * 180 / Math.PI).toFixed(2) + ' degrees off), on the circle', Math.abs(wrap(w3.a - afree)) < Math.PI / 180 && w3.off <= 0.05);
  // 3b. dragged past its neighbour: held before it as close as room allows (rule 9), never past
  var apast = amid + (g2[1] + 60) / c.r, pp = [c.x + c.r * Math.cos(apast), c.y + c.r * Math.sin(apast)];
  await dragTo(c, 'm1', pp, 0);
  var g3b = gapsOf(c, (await file()), 'm1');
  var h3b = headOf(c, (await file()), 'm1'), p3b = [g3b[0] - h3b[0], g3b[1] - h3b[1]];
  ok('3b. dragged past its neighbour: held before it, as close as room allows (room ' + g3b.map(function (v) { return v.toFixed(1); }).join(' and ') + ', arrowheads ' + h3b.join(' and ') + ')', Math.min(p3b[0], p3b[1]) >= -0.1 && Math.min(p3b[0], p3b[1]) <= 0.6, JSON.stringify(p3b));
  await undo();

  // 4. Alt: no pull
  F = await file(); a1 = angOf(c, cen(F.m1));
  await dragTo(c, 'm1', cross, 3 * Math.sign(wrap(angOf(c, cross) - a1)), true);
  var w4 = await where(c, 'm1');
  ok('4. Alt held: not pulled to the crossing (' + (cen(w4.g)[1] - X[1]).toFixed(2) + ' off X\'s level)', Math.abs(cen(w4.g)[1] - X[1]) > 0.5);
  ok('4. Alt held: still on its circle, a member', w4.off <= 0.05 && (await circles())[0].m.indexOf('m1') >= 0);
  await undo();

  var t4b0 = await now();
  // 4b. a plain drag far off the circle: held on the rail (the point of the circle nearest the pointer)
  F = await file(); var a4 = angOf(c, cen(F.m1)), far = [c.x + (c.r + 90) * Math.cos(a4 + 0.02), c.y + (c.r + 90) * Math.sin(a4 + 0.02)];
  await dragTo(c, 'm1', far, 0, false);
  var w4b = await where(c, 'm1');
  ok('4b. dragged 90 off without Shift: still a member, on the circle (' + w4b.off.toFixed(3) + ' off)', w4b.off <= 0.05 && (await circles())[0].m.indexOf('m1') >= 0);
  if ((await now()) !== t4b0) await undo();

  // 5. dragged off the circle
  var k5a = [await sticks('p1'), await sticks('p0')];
  ok('5. before: the antennas toward it bent along the circle (p1 ' + k5a[0] + ', p0 ' + k5a[1] + ')', k5a[0][0] > 2 && k5a[1][k5a[1].length - 1] > 2);
  F = await file(); var a5 = angOf(c, cen(F.m1)), t5 = await now(), out = [c.x + (c.r + 90) * Math.cos(a5), c.y + (c.r + 90) * Math.sin(a5)];
  var dr = await dragTo(c, 'm1', out, 0, 'Shift', async function () { if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT }); return { st: await straight(), sk: [await sticksNow('p1'), await sticksNow('p0')] }; }), st = dr.st, c5 = (await circles())[0];
  ok('5. off the circle: its two circle lines drawn straight during the drag (' + st + ' straight copies)', st >= 2);
  ok('5. dropped: no longer a member', c5 && c5.m.indexOf('m1') < 0, JSON.stringify(c5));
  var k5 = [await sticks('p1'), await sticks('p0')], F5 = await file(), m5 = cen(F5.m1);
  var follows = function (g, tip) {   // the first-segment rule (book antennas-on-circle): the line from tip to m1 within 15 degrees of the tangent, nearer it than the axis
    var pc = cen(g), ax = [tip[0] - pc[0], tip[1] - pc[1]], tg = [-(tip[1] - c.y), tip[0] - c.x]; if (tg[0] * ax[0] + tg[1] * ax[1] < 0) tg = [-tg[0], -tg[1]];
    var d = [m5[0] - tip[0], m5[1] - tip[1]], an = function (u, v) { return Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(u[0], u[1]) / Math.hypot(v[0], v[1])); };
    return an(d, tg) < an(d, ax) && an(d, tg) <= Math.PI / 12; };
  var want = [follows(F5.p1, F5.p1.p[0]) ? 'bent' : 'straight', follows(F5.p0, F5.p0.p[1]) ? 'bent' : 'straight'];
  var got = [k5[0][0] === 2 ? 'straight' : 'bent', k5[1][k5[1].length - 1] === 2 ? 'straight' : 'bent'];
  ok('5. the antennas of its two lines by their first segment (p1 ' + got[0] + ', p0 ' + got[1] + '; expected ' + want.join(', ') + ')', got[0] === want[0] && got[1] === want[1] && want.indexOf('straight') >= 0);
  var D5 = [await page.evaluate(function () { var q = document.querySelector('#m2-img [data-n="p1"] path'); return q.getAttribute('d'); }), await page.evaluate(function () { var q = document.querySelector('#m2-img [data-n="p0"] path'); return q.getAttribute('d'); })];
  var stk = function (d) { return d.split('M').filter(function (t) { return t.trim(); }).map(function (t) { return t.split('L').map(function (w) { var v = w.trim().split(/[\s,]+/); return [+v[0], +v[1]]; }); }); };
  var dk = [dr.sk[0][0], dr.sk[1][dr.sk[1].length - 1]], ak = [stk(D5[0])[0], stk(D5[1]).slice(-1)[0]];
  var sameStick = function (u, v) { return u && v && u.length === 2 && v.length === 2 && [0, 1].every(function (j) { return Math.hypot(u[j][0] - v[j][0], u[j][1] - v[j][1]) < 0.15; }); };
  ok('5. during the drag the antennas on its two lines as drawn after the drop, straight along their axes or bent by the first segment (p1 ' + JSON.stringify(dk[0]) + ' / ' + JSON.stringify(ak[0]) + ', p0 ' + JSON.stringify(dk[1]) + ' / ' + JSON.stringify(ak[1]) + ')',
    [0, 1].every(function (j) { return dk[j] && (want[j] === 'bent' ? dk[j].length > 2 : sameStick(dk[j], ak[j])); }));
  var n5 = [await nexts('c1'), await nexts('r0')];
  ok('5. its two lines written with no bend point (' + n5.join(', ') + ')', n5[0] === 0 && n5[1] === 0);
  await undo();
  var c5b = (await circles())[0], w5 = await where(c, 'm1');
  ok('5. one undo: a member again, on the circle, the file as before', c5b.m.indexOf('m1') >= 0 && w5.off <= 0.05 && (await now()) === t5);
  await dragTo(c, 'm1', out, 0, 'Shift', async function () { await page.keyboard.press('Escape'); await page.waitForTimeout(300); });
  ok('5. Esc during the drag off: nothing changed', (await now()) === t5);
  await pickN('m1'); await press('ArrowRight'); await page.waitForTimeout(600);
  var n5b = [await nexts('c1'), await nexts('r0')];
  ok('5. then an arrow key: its circle lines keep their bend points (' + n5b.join(', ') + '), a member', n5b[0] > 0 && n5b[1] > 0 && (await circles())[0].m.indexOf('m1') >= 0);

  // 7. a mixed selection: S1 and X (off the circle) dragged together along the tangent at S1
  var multi = async function (ids, v, mid, sh) {   // ids selected (the first clicked, the others with Shift), dragged from the first by screen vector v
    await pickN(ids[0]); for (var j = 1; j < ids.length; j++) await pickN(ids[j], true);
    var s0 = await nodeAt(ids[0]);
    await page.mouse.move(s0[0], s0[1]); if (sh) await page.keyboard.down('Shift'); await page.mouse.down();
    await page.mouse.move(s0[0] + v[0] / 2, s0[1] + v[1] / 2, { steps: 6 }); await page.mouse.move(s0[0] + v[0], s0[1] + v[1], { steps: 6 }); await page.waitForTimeout(400);
    var r = mid ? await mid() : null;
    await page.mouse.up(); if (sh) await page.keyboard.up('Shift'); await page.waitForTimeout(1500);
    return r;
  };
  var F7 = await file(), a7 = angOf(c, cen(F7.m1)), x7 = cen(F7.x), R7 = await ring(), k7 = R7.c[2] / c.r, T7 = [-Math.sin(a7), Math.cos(a7)], t7 = await now();
  var g7 = await multi(['m1', 'x'], [-25 * T7[0], -25 * T7[1]], async function () {   // during the drag: S1 drawn on the circle
    var s = await nodeAt('m1'), R = await ring(); return Math.abs(Math.hypot(s[0] - R.c[0], s[1] - R.c[1]) - R.c[2]) / k7; });
  var F7b = await file(), c7 = (await circles())[0], w7 = await where(c, 'm1'), dx7 = [cen(F7b.x)[0] - x7[0], cen(F7b.x)[1] - x7[1]], arc7 = arc(c, a7, w7.a);
  ok('7. S1 and X dragged together: S1 drawn on the circle during the drag (' + g7.toFixed(2) + ' off)', g7 < 1);
  ok('7. dropped: S1 still a member, on the circle (' + w7.off.toFixed(3) + ' off), slid along it (' + arc7.toFixed(1) + ' of arc for ' + (25 / k7).toFixed(1) + ' moved)', c7.m.indexOf('m1') >= 0 && w7.off <= 0.05 && Math.abs(Math.abs(arc7) - 25 / k7) < 3);
  ok('7. X moved freely by the drag (' + dx7.map(function (v) { return v.toFixed(1); }) + ')', Math.abs(Math.hypot(dx7[0], dx7[1]) - 25 / k7) < 1.5);
  ok('7. the circle stays where it was', c7 && Math.abs(c7.x - c.x) < 1e-6 && Math.abs(c7.y - c.y) < 1e-6 && Math.abs(c7.r - c.r) < 1e-6);
  await undo();
  ok('7. one undo: the file as before', (await now()) === t7);
  await multi(['m1', 'x'], [-400 * T7[0], -400 * T7[1]]);
  var F7c = await file(), c7c = (await circles())[0], gp7 = gapsOf(c7c, F7c, 'm1');
  var hp7 = headOf(c7c, F7c, 'm1'), q7 = [gp7[0] - hp7[0], gp7[1] - hp7[1]];
  ok('7b. dragged far along: S1 held before its neighbour, as close as room allows (room ' + gp7.map(function (v) { return v.toFixed(1); }) + ', arrowheads ' + hp7.join(' and ') + ')', c7c.m.indexOf('m1') >= 0 && Math.min(q7[0], q7[1]) >= -0.1 && Math.min(q7[0], q7[1]) <= 0.6, JSON.stringify(q7));
  await undo();
  await multi(['m1', 'x'], [-25 * T7[0], -25 * T7[1]], null, true);
  var F7d = await file(), dm7 = [cen(F7d.m1)[0] - cen(F7.m1)[0], cen(F7d.m1)[1] - cen(F7.m1)[1]], dx7d = [cen(F7d.x)[0] - x7[0], cen(F7d.x)[1] - x7[1]];
  ok('7c. with Shift at the start: S1 and X moved as one (' + dm7.map(function (v) { return v.toFixed(1); }) + ' / ' + dx7d.map(function (v) { return v.toFixed(1); }) + ')', Math.hypot(dm7[0] - dx7d[0], dm7[1] - dx7d[1]) < 0.05 && Math.hypot(dx7d[0], dx7d[1]) > 10);
  await undo();

  var F7e = await file(), ap = angOf(c, cen(F7e.p1)), tp = await now(), free = [0, 1, 2, 3].map(function (q) { return q * Math.PI / 2 - Math.PI / 2; }).filter(function (q) { return ['p0', 'p1', 'p2'].every(function (id) { return Math.abs(wrap(angOf(c, cen(F7e[id])) - q)) > 0.01; }); })[0];
  var poseTurn = function () { return page.evaluate(function () {   // the turn the drag's pose gives the process's group (live.js posed)
    var g = document.querySelector('#m2-img [data-n="p1"]'), m = g && /rotate\(([-\d.e]+)\)/.exec(g.getAttribute('transform') || ''); return m ? +m[1] : 0; }); };
  var rr = c.r * 0.97, sp0 = await screenOf(c, cen(F7e.p1)), sp1 = await screenOf(c, [c.x + rr * Math.cos(free), c.y + rr * Math.sin(free)]);
  var pv = await multi(['p1', 'x'], [sp1[0] - sp0[0], sp1[1] - sp0[1]], poseTurn);
  var F7f = await file(), ap2 = angOf(c, cen(F7f.p1)), c7f = (await circles())[0], hold7 = c.m.filter(function (id) { return /^m/.test(id) && Math.abs(wrap(angOf(c, cen(F7e[id])) - free)) < 0.01; })[0];
  ok('7d. a process (its circle at the four places) and X dragged to the place no process holds, where ' + hold7 + ' sits: the process kept at its own place (' + deg(ap2).toFixed(2) + '), not on the molecule, shown so during the drag (turn ' + pv.toFixed(1) + '), its ports as they were, a member',
    !!hold7 && c7f.m.indexOf('p1') >= 0 && Math.abs(wrap(ap2 - ap)) < 0.01 && JSON.stringify(F7f.p1) === JSON.stringify(F7e.p1) && Math.abs(pv) < 0.01);
  await undo();
  ok('7d. one undo: the file as before', (await now()) === tp);

  await tick('m2-set-bead', true);   // processes at any angle: a process slides on its circle as a molecule, its square turned with it
  var F7g = await file(), ag = angOf(c, cen(F7g.p1)), Tg = [-Math.sin(ag), Math.cos(ag)], tg0 = await now(), tu0 = await turnOf('p1');
  var pg = await multi(['p1', 'x'], [-30 * Tg[0], -30 * Tg[1]], poseTurn);
  var F7h = await file(), ag2 = angOf(c, cen(F7h.p1)), c7h = (await circles())[0], tu1 = await turnOf('p1'), mg = deg(wrap(ag2 - ag));
  ok('7e. at any angle: the process and X dragged along: slid (' + mg.toFixed(2) + ' degrees), turned with it during the drag (' + pg.toFixed(2) + ') and as drawn after the drop (' + (tu1 - tu0).toFixed(2) + '), a member',
    c7h.m.indexOf('p1') >= 0 && Math.abs(mg) > 1 && Math.abs(pg - mg) < 0.5 && Math.abs(tu1 - tu0 - mg) < 0.5);
  await undo();
  ok('7e. one undo: the file as before', (await now()) === tg0);
  await tick('m2-set-bead', false);

  // 7f. a drag of S1 and X cancelled by Esc, then the same move by the arrow keys: both moved as one (the cancelled
  // drag's slide not taken)
  var F7i = await file(), R7i = await ring(), k7i = R7i.c[2] / c.r;
  await multi(['m1', 'x'], [3 * k7i, 0], async function () { await page.keyboard.press('Escape'); await page.waitForTimeout(300); });
  var t7i = await now(); await pickN('m1'); await pickN('x', true); await press('ArrowRight', 3);
  var F7j = await file(), dm7i = [cen(F7j.m1)[0] - cen(F7i.m1)[0], cen(F7j.m1)[1] - cen(F7i.m1)[1]], dx7i = [cen(F7j.x)[0] - cen(F7i.x)[0], cen(F7j.x)[1] - cen(F7i.x)[1]];
  ok('7f. Esc during such a drag, then the arrow keys: S1 and X moved as one (' + dm7i.map(function (v) { return v.toFixed(2); }) + ' / ' + dx7i.map(function (v) { return v.toFixed(2); }) + ')', t7i !== (await now()) && Math.hypot(dm7i[0] - dx7i[0], dm7i[1] - dx7i[1]) < 0.01 && Math.hypot(dx7i[0], dx7i[1]) > 0.5);
  await undo(); if ((await now()) !== t7i) await undo();

  // 8. the ease: S1 dragged to 10 px before the crossing (no stop), then 3 px on: pulled 7 px onto it, shown eased over a
  // few frames (positions between), ending at the stop
  var F8 = await file(), a8 = angOf(c, cen(F8.m1)), x8 = cen(F8.x), dy8 = x8[1] - c.y, h8 = Math.sqrt(c.r * c.r - dy8 * dy8), cr8 = [c.x + h8, x8[1]], sg8 = Math.sign(wrap(angOf(c, cr8) - a8)) || 1;
  var T8 = [-Math.sin(angOf(c, cr8)), Math.cos(angOf(c, cr8))], S8 = await screenOf(c, cr8), M8 = await screenOf(c, cen(F8.m1));
  await pickN('m1'); var s8 = await nodeAt('m1'), off8 = [s8[0] - M8[0], s8[1] - M8[1]];
  var A8 = [S8[0] + off8[0] - sg8 * 10 * T8[0], S8[1] + off8[1] - sg8 * 10 * T8[1]], B8 = [A8[0] + sg8 * 3 * T8[0], A8[1] + sg8 * 3 * T8[1]];
  await page.mouse.move(s8[0], s8[1]); await page.mouse.down(); await page.mouse.move(A8[0], A8[1], { steps: 12 }); await page.waitForTimeout(400);
  await page.evaluate(function () { window.__samp = new Promise(function (res) {   // the node's drawn centre each frame for 250 ms
    var out = [], t0 = performance.now(), go = function () { var r = document.querySelector('#m2-img [data-n="m1"]').getBoundingClientRect(); out.push([r.left + r.width / 2, r.top + r.height / 2]); if (performance.now() - t0 < 250) requestAnimationFrame(go); else res(out); };
    requestAnimationFrame(go); }); });
  await page.mouse.move(B8[0], B8[1]);
  var sm8 = await page.evaluate(function () { return window.__samp; });
  await page.mouse.up(); await page.waitForTimeout(1500);
  var e8 = sm8[sm8.length - 1], b8 = sm8[0], mid8 = sm8.filter(function (q) { var a = Math.hypot(q[0] - b8[0], q[1] - b8[1]), z = Math.hypot(q[0] - e8[0], q[1] - e8[1]); return a > 0.4 && z > 0.4; }).length, w8 = await where(c, 'm1');
  ok('8. pulled onto the crossing eased: ' + mid8 + ' frames between (' + sm8.length + ' sampled, ' + Math.hypot(e8[0] - b8[0], e8[1] - b8[1]).toFixed(1) + ' px in all), at the stop after (' + Math.abs(cen((await file()).m1)[1] - x8[1]).toFixed(3) + ' off X level)',
    mid8 >= 1 && Math.hypot(e8[0] - b8[0], e8[1] - b8[1]) > 5 && Math.abs(cen((await file()).m1)[1] - x8[1]) < 0.05 && w8.off <= 0.05);
  await undo();

  // 6. on the grid
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: true, snap: true, step: 8 })); });
  await page.goto(base, { waitUntil: 'load' });   // the editor reads the grid's settings as it starts
  await open('stops-grid.sbgn', MAP('G'), '"G2"');
  await tick('m2-set-ring', true); await tick('m2-set-bead', false);
  var c6 = await make(), on8 = function (v) { return Math.abs(v / 8 - Math.round(v / 8)) < 1e-6; };
  ok('6. made with Snap to grid on a ring already round: left where it is, not put on the grid (' + [c6.x, c6.y, 2 * c6.r].join(', ') + ')', Math.abs(c6.x - 300) < 0.1 && Math.abs(c6.y - 300) < 0.1 && Math.abs(2 * c6.r - 260) < 0.1);
  var R6 = await ring();
  await page.mouse.click(R6.c[0], R6.c[1]); await page.waitForTimeout(500);
  await page.mouse.move(R6.c[0], R6.c[1]); await page.mouse.down(); await page.mouse.move(R6.c[0] + 23, R6.c[1] + 17, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var c7 = (await circles())[0];
  ok('6. moved: the centre on the grid, the diameter kept (' + [c7.x, c7.y, 2 * c7.r].join(', ') + '), moved', on8(c7.x) && on8(c7.y) && c7.r === c6.r && (c7.x !== c6.x || c7.y !== c6.y));
  var R7 = await ring();
  await page.mouse.click(R7.c[0], R7.c[1]); await page.waitForTimeout(500);
  await page.fill('#m2-ed-cdiam', '285'); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1500);
  var c8 = (await circles())[0];
  R7 = await ring();
  await page.mouse.move(R7.c[0], R7.c[1]); await page.mouse.down(); await page.mouse.move(R7.c[0] - 21, R7.c[1] + 13, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var c9 = (await circles())[0];
  ok('6. a typed diameter (' + 2 * c8.r + ') kept through a move (' + 2 * c9.r + '), the centre on the grid', 2 * c8.r === 285 && 2 * c9.r === 285 && on8(c9.x) && on8(c9.y) && c9.x !== c8.x);

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
