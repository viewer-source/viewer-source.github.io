// Distribute nodes evenly (book/distribute-evenly.html), on small SBGN-ML maps written here, opened by Add map from file:
//   1. processes at the four places (the tests' switch), a loop of three molecules and three processes made a circle, one molecule slid 20 along it by
//      the keys: the circle's right-click offers Distribute nodes evenly and Remove circle; chosen, the processes (at the
//      four places, anchors) do not move and the room on both sides of each molecule is equal; one undo step back; chosen
//      again once even, nothing changes (no step);
//   2. processes at any angle: the same loop, a molecule slid: every member spread, the room between all six
//      neighbours equal, the member nearest the top unmoved;
//   3. two members selected, the right-click on one of them: Distribute nodes evenly moves only those two, the others stay.
// Nothing is saved (no token). No script error.
//   node tests/circle-even.js [base address] [viewer folder: its editor and renderers served in place of the page's]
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
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-even-'));
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : null; }); };
  var file = function () { return page.evaluate(function () {   // the glyphs' boxes and ports, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0], P = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'port'; });
      if (bb) o[g.getAttribute('id')] = { b: ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); }), p: P.map(function (q) { return [parseFloat(q.getAttribute('x')), parseFloat(q.getAttribute('y'))]; }) };
    });
    return o; }); };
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
  var menuOn = async function (p) { await page.mouse.click(p[0], p[1], { button: 'right' }); await page.waitForTimeout(400);
    return page.$$eval('.m2-cx button, .m2-cx .m2-cx-item', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }); };
  var choose = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await page.waitForTimeout(1800); };
  var M = function (F, id) { return { b: F[id].b, p: F[id].p, proc: /^p/.test(id) }; };
  // the members in order round the circle and the room between each and the next
  var gaps = async function (c) {
    var F = await file(), ids = c.m.slice().sort(function (p, q) { return angOf(c, cen(F[p])) - angOf(c, cen(F[q])); });
    return ids.map(function (id, j) { var nx = ids[(j + 1) % ids.length]; return { a: id, b: nx, g: room.gap(c, M(F, id), M(F, nx)) }; });
  };
  var slideM1 = async function (c) {   // m1 selected alone, 20 of arc along its tangent
    await pickN('m1');
    var w = await where(c, 'm1'), t = [-Math.sin(w.a), Math.cos(w.a)];
    var k = Math.abs(t[0]) > Math.abs(t[1]) ? (t[0] > 0 ? 'ArrowRight' : 'ArrowLeft') : (t[1] > 0 ? 'ArrowDown' : 'ArrowUp');
    await press('Shift+' + k, 2);
    await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(500);
  };
  var circleMenu = async function () { var R = await ring(); await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(600); return menuOn([R.c[0], R.c[1]]); };   // a click inside selects the circle, its right-click its own menu

  // 1. Circles alone: the processes at their places stay, the molecules spread between them
  await open('even3.sbgn', LOOP(3, 130, 'E'), '"E2"');
  await anyAngle(false);
  var c = await make();
  ok('1. a circle of the six made', c && c.m.length === 6, JSON.stringify(c));
  if (!c) { console.log(errs); await b.close(); process.exit(1); }
  await slideM1(c);
  var F0 = await file(), t0 = await now(), items = await circleMenu();
  ok("1. the circle's right-click: Distribute nodes evenly, Remove circle", items.indexOf('Distribute nodes evenly') >= 0 && items.some(function (x) { return /^Remove circle(Del|⌫)?$/.test(x); }) && !items.some(function (x) { return /keep nodes/.test(x); }), JSON.stringify(items));
  if (items.indexOf('Distribute nodes evenly') >= 0) await choose('Distribute nodes evenly'); else await page.keyboard.press('Escape');
  var c1 = (await circles())[0], F1 = await file(), G1 = await gaps(c1);
  var procStill = ['p0', 'p1', 'p2'].every(function (p) { return Math.abs(F1[p].b[0] - F0[p].b[0]) < 0.01 && Math.abs(F1[p].b[1] - F0[p].b[1]) < 0.01; });
  ok('1. the processes at their places did not move', procStill, JSON.stringify(['p0', 'p1', 'p2'].map(function (p) { return [F0[p].b, F1[p].b]; })));
  var eq1 = ['m0', 'm1', 'm2'].every(function (m) { var a = G1.filter(function (g) { return g.b === m; })[0], z = G1.filter(function (g) { return g.a === m; })[0]; return a && z && Math.abs(a.g - z.g) < 0.3; });
  ok('1. each molecule with equal room on both sides', eq1, JSON.stringify(G1));
  ok('1. m1 moved back', Math.abs(F1.m1.b[0] - F0.m1.b[0]) + Math.abs(F1.m1.b[1] - F0.m1.b[1]) > 5);
  var t1 = await now();
  await undo();
  ok('1. one undo step back', (await now()) === t0);
  await redo();
  ok('1. redone', (await now()) === t1);
  items = await circleMenu();
  if (items.indexOf('Distribute nodes evenly') >= 0) await choose('Distribute nodes evenly'); else await page.keyboard.press('Escape');
  ok('1. chosen again once even: nothing changes', (await now()) === t1);
  await undo();
  ok('1. and it made no step: one undo goes back to before the first', (await now()) === t0);

  // 2. any angle: every member spread
  await open('even3b.sbgn', LOOP(3, 130, 'E'), '"E2"');
  await anyAngle(true);
  var c2 = await make();
  await slideM1(c2);
  var F2 = await file(), cA = (await circles())[0], topId = cA.m.slice().sort(function (p, q) { var d = function (id) { return Math.abs(wrap(angOf(cA, cen(F2[id])) + Math.PI / 2)); }; return d(p) - d(q); })[0];
  items = await circleMenu();
  if (items.indexOf('Distribute nodes evenly') >= 0) await choose('Distribute nodes evenly'); else { await page.keyboard.press('Escape'); ok('2. offered', false, JSON.stringify(items)); }
  var c3 = (await circles())[0], F3 = await file(), G3 = await gaps(c3), gs = G3.map(function (g) { return g.g; });
  ok('2. the room between all six neighbours equal (' + gs.map(function (g) { return g.toFixed(2); }).join(', ') + ')', gs.length === 6 && Math.max.apply(null, gs) - Math.min.apply(null, gs) < 0.3);
  ok('2. the member nearest the top (' + topId + ') unmoved', Math.abs(F3[topId].b[0] - F2[topId].b[0]) < 0.05 && Math.abs(F3[topId].b[1] - F2[topId].b[1]) < 0.05, JSON.stringify([F2[topId].b, F3[topId].b]));
  ok('2. every member still on it', c3.m.length === 6);

  // 3. two members selected: only they move
  await slideM1(c3);
  var F4 = await file();
  await pickN('m1'); await pickN('m2', true);
  items = await menuOn(await nodeAt('m1'));
  ok("3. two members selected, a member's right-click: Distribute nodes evenly", items.indexOf('Distribute nodes evenly') >= 0, JSON.stringify(items));
  if (items.indexOf('Distribute nodes evenly') >= 0) await choose('Distribute nodes evenly'); else await page.keyboard.press('Escape');
  var F5 = await file(), others = ['m0', 'p0', 'p1', 'p2'].every(function (id) { return Math.abs(F5[id].b[0] - F4[id].b[0]) < 0.05 && Math.abs(F5[id].b[1] - F4[id].b[1]) < 0.05; });
  ok('3. the members not selected stay', others);
  ok('3. a selected one moved', ['m1', 'm2'].some(function (id) { return Math.abs(F5[id].b[0] - F4[id].b[0]) + Math.abs(F5[id].b[1] - F4[id].b[1]) > 1; }));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
