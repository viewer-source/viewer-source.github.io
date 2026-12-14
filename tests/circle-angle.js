// Make a circle, step 6: a process at any angle on its circle (book/make-a-circle-6.html; notes/make-a-circle/angle.md),
// on small SBGN-ML maps written here, opened by Add map from file:
//   0. Settings, Proposed extensions, Circles ticked, Process on its line unticked: Make a circle on a loop of three
//      molecules and three processes puts the processes at the level and upright places, none turned; a molecule
//      moved 3 by the keys (along the circle, notes/make-a-circle/keys.md) leaves them so; a level process dragged off at a slant stays level; a loop of five
//      processes refused (four at most);
//   1. both ticked: Make a circle on the loop of three: every member at its own angle, neighbours at least 21 apart
//      along the circle, every process's two ports in the file on the circle within 0.05, the processes off the four
//      places drawn turned with the tangent (the angle less the nearest quarter), their antennas bent along it;
//   2. a turned process selected: eight handles turned with it;
//   3. its right-click: no Put on line, no Take off line;
//   4. dragged along the circle: it slides, its ports on the circle, its square turned with it; one undo step;
//   5. dragged on past its neighbour: held before it as close as room allows (stops.md, rule 9), still a member; on past
//      the half turn: held there still;
//   6. dragged 80 px off: without Shift still a member on the circle; with Shift not a member, its ports level or upright, drawn level; undone: a member again, turned;
//   7. the circle resized (Diameter typed): every member keeps its angle;
//   8. the circle deleted: its processes free, their ports level or upright, drawn level; undone: turned again;
//   9. the file opened again: the circle there with every member, the processes drawn turned;
//  10. the loop of five processes with both ticks: made, every process's ports on the circle;
//  11. the loop of three as GraphML: made at any angle, opened again: the circle there.
// Nothing is saved (no token). No script error.
//   node tests/circle-angle.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var OM = require('./lib/open-map.js'), rm = require('./lib/circle-room.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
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
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-angle-'));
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
  var levelPair = function (g) { return g.p.length === 2 && (Math.abs(g.p[0][1] - g.p[1][1]) < 0.02 || Math.abs(g.p[0][0] - g.p[1][0]) < 0.02); };   // a member's two tips level or upright with each other (on its circle they lie a little inward of its axis: sides.md)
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
    if (await page.$('.m2-cx >> text="Make a circle"')) { await page.click('.m2-cx >> text="Make a circle"'); await page.waitForTimeout(1500); }   // not offered where it makes no circle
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

  // 0. Circles alone
  await open('loop3.sbgn', LOOP(3, 130, 'T'), '"T2"');
  await tick('m2-set-ring', true); await tick('m2-set-bead', false);
  var c0 = await make();
  ok('0. Circles alone: a circle of the six made', c0 && c0.m.length === 6, JSON.stringify(c0));
  if (c0) {
    var F0 = await file(), atPl = PROC3.every(function (p) { var a = angOf(c0, cen(F0[p])); return Math.abs(quarter(a)) < 0.01; });
    ok('0. its processes at the level and upright places, drawn level', atPl && (await Promise.all(PROC3.map(turnOf))).every(function (t) { return t === 0; }), JSON.stringify(PROC3.map(function (p) { return deg(angOf(c0, cen(F0[p]))); })));
    var made0 = await now();
    await undo();
    ok('0. undone: no circle', (await circles()).length === 0);
    await redo();
    ok('0. redone: as made', (await now()) === made0);
    // a molecule moved 3 by the keys (along the circle): its processes still level or upright
    await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(300);
    var q0 = await nodeAt('m0'); await page.mouse.click(q0[0], q0[1]); await page.waitForTimeout(400);
    for (var kk = 0; kk < 3; kk++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(400); }
    await page.waitForTimeout(1500);
    var Fn = await file(), tn = await Promise.all(PROC3.map(turnOf));
    ok('0. a molecule moved 3 by the keys: the processes still level or upright, drawn level', PROC3.every(function (p) { return levelPair(Fn[p]); }) && tn.every(function (t) { return t === 0; }), JSON.stringify([tn, (await circles())[0]]));
    await open('loop3a.sbgn', LOOP(3, 130, 'T'), '"T2"'); await make();
    // a level process dragged 80 off at a slant: it keeps its own way (level stays level)
    var F0b = await file(), pw = PROC3.filter(function (p) { var g = F0b[p]; return Math.abs(g.p[0][1] - g.p[1][1]) < 0.02; })[0];
    await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(300);
    var w0 = await nodeAt(pw); await page.mouse.click(w0[0], w0[1]); await page.waitForTimeout(400);
    var wc = cen(F0b[pw]), wa = angOf(c0, wc) + 55 * Math.PI / 180, wd = Math.hypot(wc[0] - c0.x, wc[1] - c0.y) + 80;
    var s0 = await screenOf(c0, wc), s1 = await screenOf(c0, [c0.x + wd * Math.cos(wa), c0.y + wd * Math.sin(wa)]);
    await page.mouse.move(s0[0], s0[1]); await page.mouse.down(); await page.keyboard.down('Shift');   // Shift: off the rail
    for (kk = 1; kk <= 8; kk++) { await page.mouse.move(s0[0] + (s1[0] - s0[0]) * kk / 8, s0[1] + (s1[1] - s0[1]) * kk / 8); await page.waitForTimeout(30); }
    await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(1500);
    var gw = (await file())[pw];
    ok('0. a level process dragged off at a slant: still level, not made upright', (await circles())[0].m.indexOf(pw) < 0 && Math.abs(gw.p[0][1] - gw.p[1][1]) < 0.02 && (await turnOf(pw)) === 0, JSON.stringify(gw));
  }
  await open('loop3b.sbgn', LOOP(3, 130, 'T'), '"T2"');

  // 1. both ticked
  await tick('m2-set-bead', true);
  var c1 = await make(), ALL3 = ['m0', 'p0', 'm1', 'p1', 'm2', 'p2'];
  ok('1. both ticked: a circle of the six made', c1 && c1.m.length === 6, JSON.stringify(c1));
  if (!c1) { console.log(errs); await b.close(); process.exit(1); }
  var L1 = await look(c1, ALL3), F1 = await file();
  var turnedN = PROC3.filter(function (p) { return Math.abs(quarter(L1.ang[p])) > 0.05; });
  ok('1. every member at its own angle: processes off the four places (' + turnedN.length + ' of 3)', turnedN.length >= 2, JSON.stringify(Object.keys(L1.ang).map(function (k) { return k + ' ' + deg(L1.ang[k]).toFixed(1); })));
  var ord = c1.m.slice().sort(function (p, q) { return L1.ang[p] - L1.ang[q]; }), minGap = Infinity;
  ord.forEach(function (id, j) {   // along the circle between neighbours' outlines: the angle between them less their half extents
    var nx = ord[(j + 1) % ord.length], g = wrap(L1.ang[nx] - L1.ang[id]); if (g < 0) g += 2 * Math.PI;
    var hx = function (k) { return /^p/.test(k) ? 20 : 15; };
    minGap = Math.min(minGap, g * c1.r - hx(id) - hx(nx));
  });
  ok('1. neighbours 21 or more apart along the circle (least ' + minGap.toFixed(2) + ')', minGap >= 20.9);
  ok('1. every process\'s ports in the file on the circle (largest off ' + L1.off.toFixed(4) + ')', L1.off <= 0.05);
  ok('1. each process drawn turned with the tangent, less the nearest quarter', !L1.turnBad.length, JSON.stringify(L1.turnBad));
  ok('1. their antennas bent along the circle (largest off ' + L1.bent.toFixed(4) + ')', L1.bent < 0.05);
  var tp = turnedN[0], tTurn = await turnOf(tp);

  // 2. selected
  var pt = await nodeAt(tp); await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(600);
  var hz = await page.evaluate(function () { var h = document.querySelectorAll('.m2-ed-handle'), g = h.length && h[0].parentNode, m = g && /rotate\(([-\d.]+)/.exec(g.getAttribute('transform') || ''); return [h.length, m ? +m[1] : 0]; });
  var dA = Math.abs(((hz[1] - tTurn) % 90 + 135) % 90 - 45);
  ok('2. a turned process selected: eight handles turned with it', hz[0] === 8 && dA < 0.5, JSON.stringify(hz) + ' turn ' + tTurn);
  // 3. its right-click
  await page.mouse.click(pt[0], pt[1], { button: 'right' }); await page.waitForTimeout(400);
  var menu = await page.evaluate(function () { var m = document.querySelector('.m2-cx'); return m ? m.textContent : ''; });
  ok('3. its right-click: no Put on line, no Take off line', menu && menu.indexOf('Put on line') < 0 && menu.indexOf('Take off line') < 0, menu);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  var pick = async function () {   // nothing selected, then the process clicked: selected alone, so a drag moves it
    await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(400);
    var q = await nodeAt(tp); await page.mouse.click(q[0], q[1]); await page.waitForTimeout(500);
  };

  // 4. slide along the circle by 12 degrees (clockwise when its next neighbour is clockwise)
  var a0 = L1.ang[tp], p0c = cen(F1[tp]), d0 = Math.hypot(p0c[0] - c1.x, p0c[1] - c1.y);
  var drag = async function (from, toAng, toD, steps, key) {   // key: a modifier held through the drag (Shift takes a member off)
    var s = await screenOf(c1, from); await page.mouse.move(s[0], s[1]); await page.mouse.down();
    if (key) await page.keyboard.down(key);
    for (var k = 1; k <= steps; k++) { var a = a0 + (toAng - a0) * k / steps, dd = d0 + (toD - d0) * k / steps, q = await screenOf(c1, [c1.x + dd * Math.cos(a), c1.y + dd * Math.sin(a)]); await page.mouse.move(q[0], q[1]); await page.waitForTimeout(30); }
    await page.mouse.up(); if (key) await page.keyboard.up(key); await page.waitForTimeout(1500);
  };
  await pick();
  var before = await now();
  await drag(p0c, a0 + 12 * Math.PI / 180, d0, 8);
  var c4 = (await circles())[0], L4 = await look(c4, ALL3);
  ok('4. slid along the circle by about 12 degrees (' + deg(wrap(L4.ang[tp] - a0)).toFixed(2) + ')', Math.abs(deg(wrap(L4.ang[tp] - a0)) - 12) < 1.5);
  ok('4. still a member, its ports on the circle (largest off ' + L4.off.toFixed(4) + '), turned with it', c4.m.indexOf(tp) >= 0 && L4.off <= 0.05 && !L4.turnBad.length, JSON.stringify(L4.turnBad));
  ok('4. its turn changed with it', Math.abs((await turnOf(tp)) - tTurn) > 5);
  await undo();
  ok('4. undone: the file as before the slide', (await now()) === before);

  // 5. past its neighbour
  var nxt = ord[(ord.indexOf(tp) + 1) % ord.length], an = L1.ang[nxt], goal = an + 10 * Math.PI / 180;
  if (wrap(goal - a0) < 0) goal += 2 * Math.PI;
  await pick();
  await drag(p0c, goal, d0, 16);
  var c5 = (await circles())[0], L5 = await look(c5, ALL3), g5 = wrap(L5.ang[nxt] - L5.ang[tp]); if (g5 < 0) g5 += 2 * Math.PI;
  var F5 = await file(), mm = function (k) { return { b: F5[k].b, p: F5[k].p, proc: /^p/.test(k) }; }, need = +nxt.slice(1) === (+tp.slice(1) + 1) % 3 ? 11 : 0;   // p_k's production ends at m_(k+1) in an arrowhead
  var room = rm.gap(c5, mm(tp), mm(nxt)) - need, off = rm.apart(mm(tp), mm(nxt)) - rm.want(mm(tp), mm(nxt), need);   // held by whichever binds first: the arc's arrowhead room or the shapes' clearance (stops.md, rules 9 and 10)
  ok('5. dragged past its neighbour: held before it as close as room allows (' + room.toFixed(2) + ' past the arrowhead room ' + need + ' along the circle, ' + off.toFixed(2) + ' past the antenna and arrowhead off it), still a member, still before it', c5.m.indexOf(tp) >= 0 && room >= -0.1 && off >= -0.1 && Math.min(room, off) <= 0.6 && g5 < Math.PI, deg(g5).toFixed(1));
  await undo();
  ok('5. undone: as before', (await now()) === before);
  await pick();
  await drag(p0c, a0 + (wrap(an - a0) > 0 ? 1 : -1) * 200 * Math.PI / 180, d0, 30);   // on round, past the half turn
  var c5b = (await circles())[0], L5b = await look(c5b, ALL3), g5b = wrap(L5b.ang[nxt] - L5b.ang[tp]); if (g5b < 0) g5b += 2 * Math.PI;
  ok('5. dragged on past the half turn: still held before that neighbour (' + deg(g5b).toFixed(1) + ' degrees to it), no jump to the other side', c5b.m.indexOf(tp) >= 0 && Math.abs(g5b - g5) < 0.01, deg(g5).toFixed(1));
  await undo();
  ok('5. undone: as before', (await now()) === before);

  // 6. dragged off: a plain drag keeps it on the rail, Shift takes it off (notes/make-a-circle/stops.md, rule 5)
  await pick();
  await drag(p0c, a0, d0 + 80, 8);
  var c6p = (await circles())[0];
  ok('6. dragged 80 off without Shift: still a member, on the circle', c6p && c6p.m.indexOf(tp) >= 0, JSON.stringify(c6p));
  if ((await now()) !== before) await undo();
  await pick();
  await drag(p0c, a0, d0 + 80, 8, 'Shift');
  var c6 = (await circles())[0], F6 = await file();
  ok('6. dragged 80 off with Shift: no longer a member', c6 && c6.m.indexOf(tp) < 0, JSON.stringify(c6));
  ok('6. its ports level or upright, drawn level', levelPorts(F6[tp]) && (await turnOf(tp)) === 0, JSON.stringify(F6[tp]));
  await undo();
  var c6u = (await circles())[0];
  ok('6. undone: a member again, turned', (await now()) === before && c6u.m.indexOf(tp) >= 0 && Math.abs((await turnOf(tp)) - tTurn) < 0.05);

  // 7. resized by Diameter
  await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(300);
  var rc = await ring(); await page.mouse.click(rc.c[0] + 3, rc.c[1] + 3); await page.waitForTimeout(600);
  await page.fill('#m2-ed-cdiam', String(Math.round(2 * c1.r) + 80)); await page.press('#m2-ed-cdiam', 'Enter'); await page.waitForTimeout(1500);
  var c7 = (await circles())[0], L7 = await look(c7, ALL3);
  var moved = ALL3.map(function (id) { return Math.abs(deg(wrap(L7.ang[id] - L1.ang[id]))); });
  ok('7. resized (' + c1.r + ' to ' + c7.r + '): every member keeps its angle (largest change ' + Math.max.apply(null, moved).toFixed(3) + ' degrees)', c7.r > c1.r + 30 && Math.max.apply(null, moved) < 0.2);
  ok('7. the processes\' ports on it and turned', L7.off <= 0.05 && !L7.turnBad.length, JSON.stringify(L7.turnBad));
  await undo();
  ok('7. undone: as before', (await now()) === before);

  // 8. deleted
  await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(300);
  rc = await ring(); await page.mouse.click(rc.c[0] + 3, rc.c[1] + 3); await page.waitForTimeout(600);
  await page.keyboard.press('Delete'); await page.waitForTimeout(1500);
  var F8 = await file(), t8 = await Promise.all(PROC3.map(turnOf));
  ok('8. the circle deleted: none left', (await circles()).length === 0);
  ok('8. its processes free, their ports level or upright, drawn level', PROC3.every(function (p) { return levelPorts(F8[p]); }) && t8.every(function (t) { return t === 0; }), JSON.stringify([PROC3.map(function (p) { return F8[p]; }), t8]));
  ok('8. nothing else moved', ALL3.every(function (id) { return JSON.stringify(F8[id].b) === JSON.stringify(F1[id].b); }));
  await undo();
  ok('8. undone: the circle back, the processes turned', (await now()) === before && (await circles()).length === 1 && Math.abs((await turnOf(tp)) - tTurn) < 0.05);

  // 9. opened again
  var tc = await now();
  await open('loop3-again.sbgn', tc, '"T2"');
  var c9 = await circles();
  ok('9. the file opened again: its circle there, every member', c9.length === 1 && c9[0].m.slice().sort().join() === c1.m.slice().sort().join(), JSON.stringify(c9));
  ok('9. the processes drawn turned as before', Math.abs((await turnOf(tp)) - tTurn) < 0.05);

  // 10. five processes
  await tick('m2-set-bead', false);
  await open('loop5.sbgn', LOOP(5, 190, 'F'), '"F4"');
  await make();
  ok('10. Circles alone: a loop of five processes refused', (await circles()).length === 0, await warned());
  await tick('m2-set-bead', true);
  var c10 = await make(), ALL5 = []; for (var i = 0; i < 5; i++) ALL5.push('m' + i, 'p' + i);
  ok('10. both ticked: the loop of five processes made', c10 && c10.m.length === 10, JSON.stringify(c10));
  if (c10) { var L10 = await look(c10, ALL5); ok('10. every process\'s ports on the circle (largest off ' + L10.off.toFixed(4) + '), turned with it', L10.off <= 0.05 && !L10.turnBad.length, JSON.stringify(L10.turnBad)); }

  // 11. GraphML
  var GM = require('../renderers/converter/sbgnml_read.js').graphml(LOOP(3, 130, 'G'), { DOMParser: require('@xmldom/xmldom').DOMParser }).text;
  await open('loop3.graphml', GM, '>G2<');
  var c11 = await make();
  ok('11. GraphML: a circle of the six made', c11 && c11.m.length === 6, JSON.stringify(c11));
  if (c11) {
    var t11 = await Promise.all(c11.m.filter(function (id) { return /^p/.test(id); }).map(turnOf));
    ok('11. its processes off the places drawn turned (' + t11.map(function (t) { return t.toFixed(1); }) + ')', t11.filter(function (t) { return Math.abs(t) > 1; }).length >= 2);
    var g11 = await now();
    await open('loop3-again.graphml', g11, '>G2<');
    var c11b = await circles();
    ok('11. opened again: the circle there, every member, turned', c11b.length === 1 && c11b[0].m.length === 6 && (await Promise.all(c11.m.filter(function (id) { return /^p/.test(id); }).map(turnOf))).join() === t11.join(), JSON.stringify(c11b));
  }
  ok('no script error', !errs.length, JSON.stringify(errs));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
