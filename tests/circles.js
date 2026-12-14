// Circles in the editor (circles.js; sbgn_edit circle with a given circle), on a small SBGN-ML map written here: ERK and
// ERK-P joined by two processes (phosphorylation by MEK, dephosphorylation by DUSP6), opened by Add map from file:
//   0. Settings, Proposed extensions, Circles unticked: no Make a circle on the right-click; then ticked for the rest;
//      ERK and its phosphorylation alone selected (no loop among them): no Make a circle offered; ERK, the phosphorylation
//      and ERK-P selected (the dephosphorylation left out, the one node that closes the loop): offered, and chosen takes the
//      four, the dephosphorylation selected with them; undone
//   1. all selected, the right-click on ERK offers Make a circle; chosen: one circle kept, its four members ERK, the two
//      processes and ERK-P (the enzymes left out), the molecules' centres and the processes' side middles on it, its
//      radius at least the smallest (50), the processes level, the four lines on the circle's side drawn as curves; drawn
//      while editing as a light grey ring only where its own lines leave it uncovered (none here), never in the map's drawing;
//   2. undo: the file as it was; redo: as made;
//   3. a click on free space inside the circle selects it (a band and handles); its corner handle dragged out: the circle
//      larger, every member on it; dragged far in: the circle never under its smallest radius; one undo step each;
//   4. the selected circle dragged by its inside: moved with its members, one undo step;
//   5. Delete removes the circle, from the file too, nothing else changed, its antennas drawn straight, its four lines
//      straight with no bend point and no curve mark; undone, back, bent;
//   6. Add circle on empty map space: a circle of radius 50, selected; MEK dragged near its rim lands on it and joins it;
//      undone, MEK off it; redone, a member; the circle of one member moved and undone, back and drawn;
//   7. ERK made wider in Properties while on a circle: the circle grown in the same step, ERK on it;
//   8. an Activity Flow map of two activities joined both ways: Make a circle takes them, a line on each side, the
//      lines' ends on the circle at the boxes' borders;
//   9. the circle in the SBGN-ML file (book/make-a-circle-3.html, rules 2 to 4): after Make a circle the file holds one
//      <circle> in the map's drawing extension with the four members, and the four lines as points on the circle every
//      15 degrees or less, each with two control points, no curve mark; the file opened again as another map: the circle
//      there; opened with ERK moved 5 off: no circle, the drawing as the file has it. Since book/file-form.md: what is saved
//      holds the four lines straight (the editor's own text the curves); opened again, turned back and saved byte for byte;
//      with ERK moved 5 off, ERK let go and the circle kept with the other three.
//  11. a circle an earlier version kept in this browser: taken into the file once editing starts, a step of its own;
//      another file's left alone
//  10. the same loop as GraphML: Make a circle keeps the circle as the graph's property Circles (nothing in this browser),
//      undone and redone with the file; opened again: there, saved byte for byte; opened with ERK moved 5 off: ERK let go.
// Nothing is saved (no token). No script error.
//   node tests/circles.js [base address] [viewer folder: its editor and renderers served in place of the page's]
//   (REV=<commit>: the page's own changes since that commit applied to the page served; default HEAD)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var MAP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">\n' +
  '<glyph id="erk" class="macromolecule"><label text="ERK"/><bbox x="60" y="180" w="80" h="40"/></glyph>\n' +
  '<glyph id="erkp" class="macromolecule"><label text="ERK-P"/><bbox x="360" y="180" w="80" h="40"/></glyph>\n' +
  '<glyph id="mek" class="macromolecule"><label text="MEK"/><bbox x="210" y="20" w="80" h="40"/></glyph>\n' +
  '<glyph id="dusp" class="macromolecule"><label text="DUSP6"/><bbox x="210" y="340" w="80" h="40"/></glyph>\n' +
  '<glyph id="p1" class="process" orientation="horizontal"><bbox x="240" y="110" w="20" h="20"/><port id="p1.1" x="230" y="120"/><port id="p1.2" x="270" y="120"/></glyph>\n' +
  '<glyph id="p2" class="process" orientation="horizontal"><bbox x="240" y="270" w="20" h="20"/><port id="p2.1" x="270" y="280"/><port id="p2.2" x="230" y="280"/></glyph>\n' +
  '<arc id="a1" class="consumption" source="erk" target="p1.1"><start x="100" y="180"/><end x="230" y="120"/></arc>\n' +
  '<arc id="a2" class="production" source="p1.2" target="erkp"><start x="270" y="120"/><end x="400" y="180"/></arc>\n' +
  '<arc id="a3" class="consumption" source="erkp" target="p2.1"><start x="400" y="220"/><end x="270" y="280"/></arc>\n' +
  '<arc id="a4" class="production" source="p2.2" target="erk"><start x="230" y="280"/><end x="100" y="220"/></arc>\n' +
  '<arc id="a5" class="catalysis" source="mek" target="p1"><start x="250" y="60"/><end x="250" y="110"/></arc>\n' +
  '<arc id="a6" class="catalysis" source="dusp" target="p2"><start x="250" y="340"/><end x="250" y="290"/></arc>\n' +
  '</map></sbgn>\n';
var AF = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="activity flow">\n' +
  '<glyph id="ga" class="biological activity"><label text="RAS"/><bbox x="60" y="100" w="80" h="40"/></glyph>\n' +
  '<glyph id="gb" class="biological activity"><label text="SOS"/><bbox x="260" y="100" w="80" h="40"/></glyph>\n' +
  '<arc id="x1" class="positive influence" source="ga" target="gb"><start x="140" y="115"/><end x="260" y="115"/></arc>\n' +
  '<arc id="x2" class="positive influence" source="gb" target="ga"><start x="260" y="125"/><end x="140" y="125"/></arc>\n' +
  '</map></sbgn>\n';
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
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circles-')), file = path.join(dir, 'erk-loop.sbgn');
  fs.writeFileSync(file, MAP);
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };   // the file as the editor holds it (turned)
  var saved = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };   // as saved (book/file-form.md)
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
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var ring = function () { return page.evaluate(function () {   // the ring on screen: [cx, cy, r], and whether it is selected
    var c = document.querySelector('#m2-edit-layer .m2-ed-ring'); if (!c) return null;
    var m = c.getScreenCTM(), x = +c.getAttribute('cx'), y = +c.getAttribute('cy');
    return { c: [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, m.a * +c.getAttribute('r')], sel: !!document.querySelector('#m2-edit-layer .m2-ed-ringsel') }; }); };
  var menuAt = async function (p) { await page.mouse.click(p[0], p[1], { button: 'right' }); await page.waitForTimeout(400);
    return page.$$eval('.m2-cx button, .m2-cx .m2-cx-item', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }); };
  var click = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await page.waitForTimeout(1500); };
  var key = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await page.waitForTimeout(1500); };
  // every member on circle c: a molecule's centre, a process's two side middles (level: left and right;
  // notes/make-a-circle/sides.md), within tol
  var onIt = function (B, c, tol) {
    return c.m.every(function (id) {
      var q = B.g[id], x = q[0] + q[2] / 2, y = q[1] + q[3] / 2, P = /^p/.test(id) ? [[q[0], y], [q[0] + q[2], y]] : [[x, y]];
      return P.every(function (p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r) <= tol; });
    });
  };

  var id = (await OM.byFile(page, base, file)).id;
  await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  var t0 = await now();

  // 0. Make a circle is offered only with Settings, Proposed extensions, Circles ticked
  await page.evaluate(function () { var b = document.getElementById('m2-set-ring'); if (b.checked) b.click(); });   // the presets tick it
  await page.waitForTimeout(300);
  await page.mouse.click(700, 450); await page.keyboard.press('Control+a'); await page.waitForTimeout(500);
  var items = await menuAt(await nodeAt('erk'));
  ok('0. Circles unticked: no Make a circle', items.indexOf('Make a circle') < 0, JSON.stringify(items));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(function () { var b = document.getElementById('m2-set-ring'); if (!b.checked) b.click(); });
  await page.waitForTimeout(300);
  await page.mouse.click(700, 450); await page.waitForTimeout(300);
  var pe = await nodeAt('erk'), pp1 = await nodeAt('p1');
  await page.mouse.click(pe[0], pe[1]); await page.waitForTimeout(300);
  await page.keyboard.down('Shift'); await page.mouse.click(pp1[0], pp1[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(500);
  var two = await page.evaluate(function () { return window.m2EditSel ? window.m2EditSel() : null; });
  items = await menuAt(pe);
  ok('0. no loop among the selected: no Make a circle', JSON.stringify(two) === '["erk","p1"]' && items.length > 0 && items.indexOf('Make a circle') < 0, JSON.stringify(items) + ' ' + JSON.stringify(two));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  var pk = await nodeAt('erkp');
  await page.keyboard.down('Shift'); await page.mouse.click(pk[0], pk[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(500);
  var three = await page.evaluate(function () { return window.m2EditSel ? window.m2EditSel() : null; });
  items = await menuAt(pe);
  ok('0. one node short of a loop: no Make a circle (the loop from the selected nodes only)', JSON.stringify(three) === '["erk","erkp","p1"]' && items.length > 0 && items.indexOf('Make a circle') < 0, JSON.stringify(items) + ' ' + JSON.stringify(three));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  var pq2 = await nodeAt('p2');
  await page.keyboard.down('Shift'); await page.mouse.click(pq2[0], pq2[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(500);
  items = await menuAt(pe);
  ok('0. the whole loop selected: Make a circle offered', items.indexOf('Make a circle') >= 0, JSON.stringify(items));
  if (items.indexOf('Make a circle') >= 0) {
    var t00 = await now();
    await click('Make a circle');
    var C0 = await circles(), sel0 = await page.evaluate(function () { return window.m2EditSel(); });
    ok('0. the circle: ERK, the processes, ERK-P', C0 && C0.length === 1 && C0[0].m.slice().sort().join() === 'erk,erkp,p1,p2', JSON.stringify(C0));
    ok('0. its members selected', sel0.join() === 'erk,erkp,p1,p2', sel0.join());
    await key('Control+z');
    ok('0. undone: no circle, the file as it was', ((await circles()) || []).length === 0 && (await now()) === t00);
  } else await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 1. Make a circle
  await page.mouse.click(700, 450); await page.keyboard.press('Control+a'); await page.waitForTimeout(500);
  items = await menuAt(await nodeAt('erk'));
  ok('the right-click on a node of the selection offers Make a circle', items.indexOf('Make a circle') >= 0, JSON.stringify(items));
  if (items.indexOf('Make a circle') >= 0) await click('Make a circle'); else await page.keyboard.press('Escape');
  var C = await circles(), c = C && C[0], B = await boxes();
  ok('one circle kept', C && C.length === 1, JSON.stringify(C));
  if (!c) { console.log(errs); await b.close(); process.exit(1); }
  ok('its members: ERK, the processes, ERK-P', c.m.slice().sort().join() === 'erk,erkp,p1,p2', c.m.join());
  ok('its radius at least 50', c.r >= 50 - 0.01, c.r);
  ok('and at least 48, the floor of a process of 20 with antennas of 10', c.r >= 48 - 0.01, c.r);
  var tP = await now();
  ok('the processes\' ports at their antenna tips on the circle, 10 of arc past the sides', ['p1', 'p2'].every(function (p) {
    var q = B.g[p]; return ['1', '2'].every(function (k) { var m = tP.match(new RegExp('<port id="' + p + '.' + k + '" x="([\\d.-]+)" y="([\\d.-]+)"')); return m && Math.abs(Math.hypot(+m[1] - c.x, +m[2] - c.y) - c.r) < 0.6 && Math.abs(Math.abs(+m[1] - (q[0] + q[2] / 2)) - (q[2] / 2 + 10)) < 0.6; }); }));
  ok('the members on it', onIt(B, c, 1), JSON.stringify(B.g));
  var lev = ['p1', 'p2'].every(function (p) { var q = B.g[p], y = q[1] + q[3] / 2; return Math.abs(Math.abs(y - c.y) - Math.sqrt(c.r * c.r - Math.pow(q[2] / 2, 2))) < 1 && Math.abs(q[0] + q[2] / 2 - c.x) < 1; });
  ok('the processes at the top and bottom places', lev, JSON.stringify([B.g.p1, B.g.p2, c]));
  var curved = ['a1', 'a2', 'a3', 'a4'].every(function (a) { var P = B.a[a]; return P.length >= 3 && [P[0], P[P.length - 1]].every(function (p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r) < 0.6; }); });
  var drawn = await page.evaluate(function (c) {   // the drawn lines sampled: every point within 3 of the circle
    return ['a1', 'a2', 'a3', 'a4'].map(function (a) {
      var q = document.querySelector('#m2-img [data-e="' + a + '"] path'), L = q.getTotalLength(), w = 0;
      for (var t = 0.1; t < 0.9; t += 0.1) { var p = q.getPointAtLength(L * t); w = Math.max(w, Math.abs(Math.hypot(p.x - c.x, p.y - c.y) - c.r)); }
      return w; }); }, c);
  ok('the four lines laid along the circle, their ends on it', curved, JSON.stringify(B.a));
  ok('and drawn along it', drawn.every(function (w) { return w < 3; }), JSON.stringify(drawn));
  ok('drawn as the circle itself, whatever points the file holds (arcs.md: within 0.05)', drawn.every(function (w) { return w < 0.05; }), JSON.stringify(drawn));
  var bent = await page.evaluate(function (c) {   // each process's antennas: the first path of its group, sampled
    return ['p1', 'p2'].map(function (p) {
      var q = document.querySelector('#m2-img [data-n="' + p + '"] path'), L = q.getTotalLength(), w = 0;
      for (var t = 0; t <= 1.0001; t += 0.05) { var s = q.getPointAtLength(L * t); w = Math.max(w, Math.abs(Math.hypot(s.x - c.x, s.y - c.y) - c.r)); }
      return w; }); }, c);
  ok('the processes\' antennas bent along the circle (arcs.md: within 0.05)', bent.every(function (w) { return w < 0.05; }), JSON.stringify(bent));
  var tc = await now(), arcs1 = tc.match(/<arc id="a[1-4]"[\s\S]*?<\/arc>/g) || [];
  ok('9. the file holds the circle once, in the map\'s drawing extension', (tc.match(/<circle /g) || []).length === 1 && new RegExp('<drawing xmlns="https://viewer-source.github.io/ns/drawing"[^>]*>\\s*<circle id="circle1" cx="[\\d.]+" cy="[\\d.]+" r="[\\d.]+" members="' + c.m.join(' ') + '"/>').test(tc), tc.slice(0, 600));
  ok('9. the four lines as SBGN-ML\'s own curve: each piece two control points, no curve mark', arcs1.length === 4 && arcs1.every(function (a) { return !/curve=/.test(a) && /<end [^>]*>\s*<point [^>]*\/>\s*<point /.test(a) && (a.match(/<point /g) || []).length === 2 * ((a.match(/<next /g) || []).length + 1); }), arcs1.join('\n'));
  ok('9. their points on the circle, at most 15 degrees apart', ['a1', 'a2', 'a3', 'a4'].every(function (a) { var P = B.a[a]; return P.every(function (p, i) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r) < 0.6 && (!i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) <= 2 * c.r * Math.sin(Math.PI / 24) + 0.6); }); }), JSON.stringify(B.a));
  var tf = await saved(), arcsF = tf.match(/<arc id="a[1-4]"[\s\S]*?<\/arc>/g) || [];
  ok('9. saved (book/file-form.md): the circle kept, the four lines straight, no bend or control point', (tf.match(/<circle /g) || []).length === 1 && arcsF.length === 4 && arcsF.every(function (a) { return !/<next |<point /.test(a); }), arcsF.join('\n'));
  var R = await ring();
  ok('the ring drawn while editing', !!R);
  ok('the ring not in the map drawing', !(await page.$('#m2-img circle.m2-ed-ring')));
  ok('the ring not drawn where its own lines run all round (rail.md, rule 4)', await page.evaluate(function () { var s = getComputedStyle(document.querySelector('#m2-edit-layer .m2-ed-ring')); return s.stroke === 'none' && !document.querySelector('#m2-edit-layer .m2-ed-ringgap'); }), await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-ringgap').length + ' stretches'; }));
  // rule 1: the circle's own lines. a1 selected: its ends' squares alone, no bend point's; a press on a bend point takes the line,
  // a drag of the line laid back along the circle (one undo step, or no change)
  var tA = await now(), mid = await page.evaluate(function () {
    var q = document.querySelector('#m2-img [data-e="a1"] path'), p = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM();
    return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]; });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);   // Make a circle left its members selected: a press on their line would take the selection
  await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800);
  var R1 = await ring(), s1 = await page.evaluate(function () { var s = window.m2EditState(); for (var g in s) if (s[g] && 'selE' in s[g]) return s[g].selE.length; return -1; });
  ok('1. a first click on a line on the circle selects the circle, not the line (book/make-a-circle-4.html, point 1)', R1 && R1.sel && s1 === 0, JSON.stringify([R1, s1]));
  await page.mouse.click(mid[0], mid[1]); await page.waitForTimeout(800);   // the second click: the line alone
  var sq = await page.evaluate(function () { return [document.querySelectorAll('#m2-edit-layer .m2-ed-bend').length, JSON.stringify((function () { var s = window.m2EditState(), f = function (k) { for (var g in s) if (s[g] && k in s[g]) return s[g][k]; }; return { e: f('selE'), n: f('selN'), p: f('selP') }; })())]; }); sq = sq[0] + ' ' + sq[1];
  ok('1. a line on the circle selected: no bend point squares, its two ends only', /^2 /.test(sq), sq);
  await page.mouse.move(mid[0], mid[1]); await page.mouse.down(); await page.mouse.move(mid[0] + 20, mid[1] - 30, { steps: 6 }); await page.mouse.move(mid[0] + 40, mid[1] - 60, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var BA = await boxes(), tB = await now();
  ok('1. dragged: still along the circle', ['a1', 'a2', 'a3', 'a4'].every(function (a) { var P = BA.a[a]; return P.every(function (p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r) < 0.6; }); }), JSON.stringify(BA.a.a1));
  ok('1. the members where they were', onIt(BA, c, 1));
  if (tB !== tA) { await key('Control+z'); ok('1. one undo step back', (await now()) === tA); }
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  var t1 = await now(), c1m = c.m.join();

  // 2. undo and redo
  await key('Control+z');
  ok('undo: the file as it was', (await now()) === t0);
  await key('Control+Shift+z');
  ok('redo: as made', (await now()) === t1);
  C = await circles(); c = C[0];
  ok('the circle kept through undo and redo', C.length === 1 && !c.off && c.m.length === 4, JSON.stringify(C));

  // 3. selected by a click inside; resized
  await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(300);
  R = await ring();
  await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(600);
  R = await ring();
  ok('a click inside selects the circle', R.sel);
  var hs = await page.$$eval('#m2-edit-layer .m2-ed-handle', function (l) { return l.length; });
  ok('with its four corner handles', hs === 4, hs);
  var k = R.c[2] / c.r, h = [R.c[0] + R.c[2] + 3.3 * k, R.c[1] + R.c[2] + 3.3 * k];
  await page.mouse.move(h[0], h[1]); await page.mouse.down(); await page.mouse.move(h[0] + 20, h[1] + 20, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var c2 = (await circles())[0]; B = await boxes();
  ok('the handle dragged out: larger', c2.r > c.r + 5, c.r + ' to ' + c2.r);
  ok('every member on the larger circle', onIt(B, c2, 1), JSON.stringify([B.g, c2]));
  var t2 = await now();
  await key('Control+z');
  ok('one undo step back to the circle before', (await now()) === t1);
  await key('Control+Shift+z');
  R = await ring(); k = R.c[2] / c2.r;
  if (!R.sel) { await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(600); R = await ring(); }
  h = [R.c[0] + R.c[2] + 3.3 * k, R.c[1] + R.c[2] + 3.3 * k];
  await page.mouse.move(h[0], h[1]); await page.mouse.down(); await page.mouse.move(R.c[0] + 5, R.c[1] + 5, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var c3 = (await circles())[0];
  ok('dragged far in: not under the smallest radius', c3.r >= 50 - 0.01, c3.r);
  ok('every member on it', onIt(await boxes(), c3, 1));

  // 4. moved by its inside
  R = await ring();
  if (!R.sel) { await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(600); R = await ring(); }
  var tm = await now(); k = R.c[2] / c3.r;
  await page.mouse.move(R.c[0], R.c[1]); await page.mouse.down(); await page.mouse.move(R.c[0] + 30, R.c[1] + 15, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  var c4 = (await circles())[0];
  ok('the circle moved', Math.abs(c4.x - c3.x - 30 / k) < 2 && Math.abs(c4.y - c3.y - 15 / k) < 2, JSON.stringify([c3, c4]));
  var B4 = await boxes(); ok('its members with it', onIt(B4, c4, 1), JSON.stringify([B4.g, c4]));
  await key('Control+z');
  ok('one undo step back', (await now()) === tm);
  await key('Control+Shift+z');

  // 5a. Take off the circle on a member's right-click: one step, the circle kept without it, its lines straight; undone
  var tOff = await now(), dItems = await menuAt(await nodeAt('erkp'));
  ok('a member\'s right-click offers Take off the circle', dItems.indexOf('Take off the circle') >= 0, JSON.stringify(dItems));
  if (dItems.indexOf('Take off the circle') >= 0) await click('Take off the circle'); else await page.keyboard.press('Escape');
  var cOff = (await circles())[0];
  ok('taken off: ERK-P no longer a member, the circle kept with the other three', cOff && cOff.m.indexOf('erkp') < 0 && cOff.m.length === 3, JSON.stringify(cOff));
  ok('a stretch of the ring drawn where its lines left it', await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-ed-ringgap').length >= 1; }));
  await key('Control+z');
  ok('undone in one step', (await now()) === tOff);

  // 5. Delete
  R = await ring();
  if (!R.sel) { await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(600); }
  R = await ring(); var selItems = await menuAt([R.c[0], R.c[1]]);
  ok('the selected circle\'s right-click: Remove circle', selItems.some(function (x) { return x.indexOf('Remove circle') === 0; }) && !selItems.some(function (x) { return x.indexOf('Delete') === 0; }), JSON.stringify(selItems));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  R = await ring();
  if (!R.sel) { await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(600); }
  var td = await now();
  await key('Delete');
  ok('Delete removes the circle', (await circles()).length === 0);
  var tdd = await now();
  var noEnds = function (t) { return t.replace(/\s*<extension>[\s\S]*?<\/extension>/, '').replace(/<(port|start|end) [^>]*\/>/g, '').replace(/(<arc [^>]*>)[\s\S]*?<\/arc>/g, '$1'); };   // the processes' tips back on their axes, so their lines leave the circle's own form (sides.md, rule 7)
  ok('from the file too, nothing else changed but the processes\' tips', !/<circle /.test(tdd) && noEnds(tdd) === noEnds(td), tdd.slice(0, 400));
  ok('no ring drawn', !(await ring()));
  var B5 = await boxes();
  var arcs5 = (tdd.match(/<arc [^>]*id="a[1-4]"[\s\S]*?<\/arc>/g) || []);
  ok('its four lines straight: no bend points, no curve', arcs5.length === 4 && arcs5.every(function (a) { return !/<next |<point |curve=|rounded=/.test(a); }) && ['a1', 'a2', 'a3', 'a4'].every(function (a) { return B5.a[a] && B5.a[a].length === 2; }), JSON.stringify(arcs5.concat([B5.a])).slice(0, 600));
  var antPts = function () { return page.evaluate(function () { var q = document.querySelector('#m2-img [data-n="p1"] path'); return q ? (q.getAttribute('d').match(/[ML]/g) || []).length : -1; }); };
  ok('the antennas straight again, drawn without the circle (arcs.md)', (await antPts()) === 4, await antPts());
  await key('Control+z');
  ok('undone: the circle back, the file as before', (await circles()).length === 1 && (await now()) === td);
  ok('and the antennas bent along it again', (await antPts()) > 4, await antPts());
  await key('Control+Shift+z');

  // 6. Add circle, a node snapped onto it
  var mek = await nodeAt('mek'), spot = [mek[0] + 260, mek[1] + 40];
  items = await menuAt(spot);
  ok('Add circle on empty space', items.indexOf('Add circle') >= 0, JSON.stringify(items));
  if (items.indexOf('Add circle') >= 0) await click('Add circle'); else await page.keyboard.press('Escape');
  C = await circles(); var a = C && C[0];
  ok('a circle of radius 50', a && a.r === 50 && a.m.length === 0, JSON.stringify(C));
  R = await ring();
  ok('selected', R && R.sel);
  ok('an empty circle: the whole ring drawn', await page.evaluate(function () { return !!document.querySelector('#m2-edit-layer circle.m2-ed-ringgap'); }));
  await page.mouse.click(1300, 860); await page.waitForTimeout(300);
  R = await ring(); k = R.c[2] / a.r;
  mek = await nodeAt('mek'); await page.mouse.click(mek[0], mek[1]); await page.waitForTimeout(500);   // selected first: a drag on a node not selected moves the map
  var tgt = [R.c[0] - R.c[2] - 2, R.c[1]];   // on the rim's left, two pixels out
  await page.mouse.move(mek[0], mek[1]); await page.mouse.down(); await page.mouse.move((mek[0] + tgt[0]) / 2, (mek[1] + tgt[1]) / 2, { steps: 5 }); await page.mouse.move(tgt[0], tgt[1], { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(1500);
  a = (await circles())[0]; B = await boxes();
  var q = B.g.mek, dd = Math.abs(Math.hypot(q[0] + q[2] / 2 - a.x, q[1] + q[3] / 2 - a.y) - a.r);
  ok('MEK dropped near the rim: on it', dd < 1, dd);
  ok('and a member', a.m.indexOf('mek') >= 0, JSON.stringify(a));
  await key('Control+z');
  var u = (await circles())[0];
  ok('undo: MEK off it, the circle still drawn', u && !u.off && u.m.length === 0 && !!(await ring()), JSON.stringify(u));
  await key('Control+Shift+z');
  u = (await circles())[0];
  ok('redo: MEK a member again', u && !u.off && u.m.join() === 'mek', JSON.stringify(u));
  R = await ring(); await page.mouse.click(R.c[0], R.c[1]); await page.waitForTimeout(600); R = await ring();
  await page.mouse.move(R.c[0], R.c[1]); await page.mouse.down(); await page.mouse.move(R.c[0] + 30, R.c[1] + 20, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
  await key('Control+z');
  u = (await circles())[0];
  ok('a circle of one member moved and undone: back where it was, drawn', u && !u.off && Math.abs(u.x - a.x) < 0.01 && Math.abs(u.y - a.y) < 0.01 && u.m.join() === 'mek', JSON.stringify([a, u]));
  await key('Control+Shift+z');
  a = (await circles())[0];

  // 7. a member made wider: the circle grown
  await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await page.waitForTimeout(300);
  var mk = await nodeAt('mek'); await page.mouse.click(mk[0], mk[1]); await page.waitForTimeout(800);
  var wIn = page.locator('.m2-ed-pnode #m2-ed-w');
  if (await wIn.count()) {
    await wIn.fill('200'); await wIn.press('Enter'); await page.waitForTimeout(1500);
    var a2 = (await circles())[0];
    ok('MEK made 200 wide: the circle grown', a2.r > a.r, a.r + ' to ' + a2.r);
    ok('MEK on it', onIt(await boxes(), a2, 1));
  } else ok('the Width field found', false);

  // 8. a loop of two
  var file2 = path.join(dir, 'two-loop.sbgn'); fs.writeFileSync(file2, AF);
  var id2 = (await OM.byFile(page, base, file2)).id;
  await OM.byAddress(page, base, id2);
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('two-loop') < 0 && n.text.indexOf('RAS') >= 0; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  ok('the other map has no circle of the first', (await circles()).length === 0, JSON.stringify(await circles()));
  await page.mouse.click(700, 750); await page.keyboard.press('Control+a'); await page.waitForTimeout(500);
  items = await menuAt(await nodeAt('ga'));
  ok('two activities joined both ways: Make a circle offered', items.indexOf('Make a circle') >= 0, JSON.stringify(items));
  if (items.indexOf('Make a circle') >= 0) await click('Make a circle'); else await page.keyboard.press('Escape');
  C = await circles(); c = C && C[0]; B = await boxes();
  ok('a circle of the two', c && c.m.slice().sort().join() === 'ga,gb', JSON.stringify(C));
  if (c) {
    ok('both on it', onIt(B, c, 1));
    var ends = ['x1', 'x2'].map(function (a) { var P = B.a[a]; return [P[0], P[P.length - 1]]; });
    ok('the lines\' ends on the circle', ends.every(function (E) { return E.every(function (p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r) < 0.6; }); }), JSON.stringify(B.a));
    var side = ['x1', 'x2'].map(function (a) { var P = B.a[a], m = P[Math.floor(P.length / 2)]; return Math.sign(m[1] - c.y); });
    ok('one line on each side', side[0] * side[1] < 0, JSON.stringify(B.a));
  }

  // 9. opened again
  var reopen = async function (name, text) {
    var f = path.join(dir, name); fs.writeFileSync(f, text);
    var i3 = (await OM.byFile(page, base, f)).id;
    await OM.byAddress(page, base, i3);
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('DUSP6') >= 0; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
    return circles();
  };
  var C9 = await reopen('erk-loop-again.sbgn', tf);
  ok('9. the file opened again: its circle there, every member', C9.length === 1 && C9[0].m.join() === c1m, JSON.stringify(C9));
  ok('9. turned back as made: the four lines along the circle again', ((await now()).match(/<arc id="a[1-4]"[\s\S]*?<\/arc>/g) || []).every(function (a) { return /<point /.test(a); }));
  ok('9. and saved as it was opened, byte for byte', (await saved()) === tf);
  var off5 = tf.replace(/(<glyph id="erk"[\s\S]*?<bbox x=")([-\d.]+)/, function (m0, a, x) { return a + (parseFloat(x) + 5); });
  C9 = await reopen('erk-loop-moved.sbgn', off5);
  ok('9. opened with ERK moved 5 off: ERK let go, the circle kept with the other three (book/file-form.md, point 6)', off5 !== tf && C9.length === 1 && C9[0].m.indexOf('erk') < 0 && C9[0].m.length === 3, JSON.stringify(C9));

  // 10. a GraphML map (the same loop as yEd GraphML, sbgnml_read): the circle kept as the graph's property Circles
  var GM = require('../renderers/converter/sbgnml_read.js').graphml(MAP, { DOMParser: require('@xmldom/xmldom').DOMParser }).text;
  var reopenG = async function (name, text) {
    var f = path.join(dir, name); fs.writeFileSync(f, text);
    var i4 = (await OM.byFile(page, base, f)).id;
    await OM.byAddress(page, base, i4);
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && /<graphml/.test(n.text) && n.text.indexOf('DUSP6') >= 0; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
    return circles();
  };
  ok('10. a GraphML map with no circle: none', (await reopenG('erk-loop.graphml', GM)).length === 0);
  await page.mouse.click(700, 450); await page.keyboard.press('Control+a'); await page.waitForTimeout(500);
  items = await menuAt(await nodeAt('erk'));
  if (items.indexOf('Make a circle') >= 0) await click('Make a circle'); else await page.keyboard.press('Escape');
  var tg = await now(), Cg = await circles(), dat = (tg.match(/<data key="d\d+">(circle1 [^<]*)<\/data>/) || [])[1] || '';
  ok('10. Make a circle on GraphML: one circle of four', Cg.length === 1 && Cg[0].m.length === 4, JSON.stringify(Cg));
  ok('10. in the file as the graph\'s property Circles', /<key attr.name="Circles" attr.type="string" for="graph"/.test(tg) && dat.split(' ').length === 8, dat);
  ok('10. nothing kept in this browser for it', await page.evaluate(function () { return !/erk-loop/.test(localStorage.getItem('atlas-circles') || ''); }));
  await key('Control+z');
  ok('10. undo: the property gone with it', !/attr.name="Circles"/.test(await now()) && (await circles()).length === 0);
  await key('Control+Shift+z');
  ok('10. redo: back', (await now()) === tg && (await circles()).length === 1);
  var tgF = await saved();
  ok('10. saved: the circle\'s lines straight', /attr.name="Circles"/.test(tgF) && !/QuadCurveEdge/.test(tgF));
  var G10 = await reopenG('erk-loop-again.graphml', tgF);
  ok('10. and saved as it was opened, byte for byte', (await saved()) === tgF);
  ok('10. the GraphML opened again: its circle there', G10.length === 1 && G10[0].m.join() === Cg[0].m.join(), JSON.stringify(G10));
  var offG = tgF.replace(/(<node id="erk"[\s\S]*?<y:Geometry [^>]*?x=")([-\d.]+)/, function (m0, a, x) { return a + (parseFloat(x) + 5); });   // toward the centre, as 9
  G10 = await reopenG('erk-loop-moved.graphml', offG);
  ok('10. opened with ERK moved 5 off: ERK let go, the circle kept with the other three', offG !== tgF && G10.length === 1 && G10[0].m.indexOf('erk') < 0 && G10[0].m.length === 3, JSON.stringify(G10));

  // 11. a circle an earlier version kept in this browser (localStorage atlas-circles, by the map's name): taken into the
  //     file once editing of the map starts, a step of its own (undone: gone from the file), the browser's entry cleared;
  //     one whose members are none of this map's (another file of the same name) is not taken
  var bare = tg.replace(/\s*<data key="d\d+">circle1[^<]*<\/data>/, '').replace(/\s*<key attr.name="Circles"[^>]*\/>/, '');
  var idA = (await OM.byFile(page, base, (function () { var f = path.join(dir, 'erk-loop-kept.graphml'); fs.writeFileSync(f, bare); return f; })())).id;
  await OM.byAddress(page, base, idA);
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && /<graphml/.test(n.text) && n.text.indexOf('DUSP6') >= 0 && !/attr.name="Circles"/.test(n.text); }, null, { timeout: 60000 }); await page.waitForTimeout(2000);
  var keyA = await page.evaluate(function () { return window.m2EditCirclesKey(); });
  await page.evaluate(function (a) { var o = {}; o[a[0]] = [{ id: 'circle1', x: a[1].x, y: a[1].y, r: a[1].r, m: a[1].m }]; o['other-map'] = [{ id: 'circle1', x: 1, y: 1, r: 50, m: ['zz'] }]; localStorage.setItem('atlas-circles', JSON.stringify(o)); }, [keyA, Cg[0]]);
  await reopenG('erk-loop-other.graphml', GM);   // another map, then back: as a page that loads with the entry already there
  await OM.byAddress(page, base, idA);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 }); await page.waitForTimeout(3000);
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && /attr.name="Circles"/.test(n.text); }, null, { timeout: 30000 }).catch(function () {});
  var C11 = await circles(), st = await page.evaluate(function () { return JSON.parse(localStorage.getItem('atlas-circles') || '{}'); });
  ok('11. the browser\'s circle taken into the file', C11.length === 1 && C11[0].m.join() === Cg[0].m.join() && /attr.name="Circles"/.test(await now()), JSON.stringify(C11));
  ok('11. its entry cleared, another map\'s left', !st[keyA] && !!st['other-map'], JSON.stringify(Object.keys(st)));
  await page.mouse.click(700, 450); await page.waitForTimeout(300);
  await key('Control+z');
  ok('11. undone: out of the file again', !/attr.name="Circles"/.test(await now()) && (await circles()).length === 0);

  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
