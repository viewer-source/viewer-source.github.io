// A joint dragged along its main circle (book/circles-spaces.md, the rule that every circle stays a perfect circle at
// every moment, a drag included): what is drawn at each step of the drag is what the drop there gives.
// On the owner's methionine and folate pair with MTR on both circles (test-maps/circles-forgiving/
// drag-methionine-folate-crossing, a copy of the demo map circle-methionine-folate-crossing as the owner saved it,
// opened by Add map from file): MTR dragged along the methionine circle and held at three steps; at each, the drawing
// read with the button held (the rings, every node's drawn centre, every line's drawn points), then the button let go
// there and the drawing read again: the rings within 1.5 px, every node within 1.5 px, every line's points within 3 px
// of the dropped line's (both ways). Then one undo step, back byte for byte. The same up and down the circle.
// Riders move as one picture with their circle (book/circles-spaces.md, rule 9): after
// each drop, serine and glycine on SHMT (no link outside the folate circle) keep their angle along the folate ring
// against SHMT's (within 1 degree) and their distance from the ring (within 1.5); drawn so at each step (above). On a
// copy where glycine also feeds another reaction (drag-methionine-folate-crossing-linked: a line to CTH's process),
// glycine stays where it is and serine is still carried.
// Nothing is saved (no token). No script error.
//   node tests/circle-drag.js [base address] [viewer folder] --data=<clone of the site's data repository>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var FILE = path.join(data, 'test-maps', 'circles-forgiving', 'drag-methionine-folate-crossing.sbgn'), LINKED = FILE.replace(/\.sbgn$/, '-linked.sbgn');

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
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  // the drawing on screen: the rings ([cx, cy, r]), each node's drawn centre, each line's points (its visible drawing's
  // outlines sampled every 3 px, in client pixels)
  var drawing = function () { return page.evaluate(function () {
    var o = { rings: [], n: {}, e: {} }, img = document.getElementById('m2-img');
    var seen = function (el) { for (var x = el; x && x !== img; x = x.parentNode) if (x.style && x.style.display === 'none') return false; return true; };
    document.querySelectorAll('.m2-ed-ring').forEach(function (el) { var r = el.getBoundingClientRect(); o.rings.push([r.left + r.width / 2, r.top + r.height / 2, r.width / 2]); });
    img.querySelectorAll('[data-n]').forEach(function (el) { if (!seen(el)) return; var r = el.getBoundingClientRect(); if (r.width) o.n[el.getAttribute('data-n')] = [r.left + r.width / 2, r.top + r.height / 2]; });
    img.querySelectorAll('[data-e]').forEach(function (g) {
      if (!seen(g)) {   // hidden while a drag runs: its live drawing is the copy put right after it (drawing.js yLines)
        var c = g.nextElementSibling;
        if (!c || c.hasAttribute('data-e') || c.hasAttribute('data-n') || !seen(c)) return;
        g = c;
      }
      var P = o.e[g.getAttribute('data-e') || g.previousElementSibling.getAttribute('data-e')] = [];
      g.querySelectorAll('path, line, polyline, polygon').forEach(function (s) {
        if (!seen(s) || !s.getTotalLength) return;
        var L = s.getTotalLength(), M = s.getScreenCTM(), n = Math.max(2, Math.ceil(L / 3));
        for (var k = 0; k <= n; k++) { var q = s.getPointAtLength(L * k / n); P.push([M.a * q.x + M.c * q.y + M.e, M.b * q.x + M.d * q.y + M.f]); }
      });
    });
    return o;
  }); };
  var boxes = function () { return page.evaluate(function () {   // the glyphs' centres, from the map's SBGN-ML
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0];
      if (bb && g.parentNode.localName === 'map') o[g.getAttribute('id')] = [parseFloat(bb.getAttribute('x')) + parseFloat(bb.getAttribute('w')) / 2, parseFloat(bb.getAttribute('y')) + parseFloat(bb.getAttribute('h')) / 2];
    });
    return o;
  }); };
  var folate = async function () { var L = await page.evaluate(function () { return window.m2EditCircles(); }); return L.filter(function (c) { return c.m.indexOf('pSHMT') >= 0; })[0]; };
  var polar = function (c, p, q) { var a = Math.atan2(p[1] - c.y, p[0] - c.x) - Math.atan2(q[1] - c.y, q[0] - c.x); return [Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI, Math.hypot(p[0] - c.x, p[1] - c.y) - c.r]; };
  var carried = async function (tag, c0, B0, ids) {   // each rider's angle along the folate ring against SHMT's and its distance from it, as at rest
    var c1 = await folate(), B1 = await boxes();
    var bad = ids.filter(function (id) { var u = polar(c0, B0[id], B0.pSHMT), v = polar(c1, B1[id], B1.pSHMT); return Math.abs(u[0] - v[0]) > 1 || Math.abs(u[1] - v[1]) > 1.5; });
    ok(tag + ': ' + ids.join(' and ') + ' carried with the folate circle as one picture', !bad.length, JSON.stringify(bad.map(function (id) { return [id, polar(c0, B0[id], B0.pSHMT), polar(c1, B1[id], B1.pSHMT)]; })));
  };
  var far = function (A, B) {   // the largest distance from a point of A to the nearest of B, both ways
    var one = function (X, Y) { var w = 0; X.forEach(function (p) { var d = Infinity; Y.forEach(function (q) { var h = Math.hypot(p[0] - q[0], p[1] - q[1]); if (h < d) d = h; }); if (d > w) w = d; }); return w; };
    if (!A.length || !B.length) return A.length || B.length ? Infinity : 0;
    return Math.max(one(A, B), one(B, A));
  };
  var compare = function (tag, D, E) {
    var rb = D.rings.length !== E.rings.length ? ['count'] : D.rings.map(function (r, k) { var q = E.rings[k]; return Math.hypot(r[0] - q[0], r[1] - q[1]) > 1.5 || Math.abs(r[2] - q[2]) > 1.5 ? k : -1; }).filter(function (k) { return k !== -1; });
    ok(tag + ': the rings drawn where the drop puts them', !rb.length, JSON.stringify([D.rings, E.rings]));
    var nb = Object.keys(E.n).filter(function (id) { var p = D.n[id], q = E.n[id]; return !p || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.5; });
    ok(tag + ': every node drawn where the drop puts it', !nb.length, JSON.stringify(nb.map(function (id) { return [id, D.n[id], E.n[id]]; })));
    var eb = Object.keys(E.e).map(function (id) { return [id, far(D.e[id] || [], E.e[id])]; }).filter(function (q) { return q[1] > 3; });
    ok(tag + ': every line drawn as the drop draws it', !eb.length, JSON.stringify(eb.map(function (q) { return [q[0], Math.round(q[1] * 10) / 10]; })));
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  var id = (await OM.byFile(page, base, FILE)).id;
  await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  var L0 = await page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : []; });
  ok('two circles read, MTR on both', L0.length === 2 && L0[0].m.indexOf('pMTR') >= 0 && L0[1].m.indexOf('pMTR') >= 0, JSON.stringify(L0.map(function (c) { return c.m; })));
  var p0 = await nodeAt('pMTR');
  await page.mouse.click(p0[0], p0[1]); await page.waitForTimeout(400);
  var T0 = await now(), F0 = await folate(), B0 = await boxes();
  var ways = [['up', [-12, -36]], ['down', [8, 40]]];
  for (var w = 0; w < ways.length; w++) {
    for (var s = 1; s <= 3; s++) {
      var tag = 'MTR dragged ' + ways[w][0] + ', step ' + s, d = ways[w][1], p = await nodeAt('pMTR');
      await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1]); await page.waitForTimeout(400);   // selected: a drag moves what is selected
      await page.mouse.move(p[0], p[1]); await page.mouse.down();
      for (var k = 1; k <= s; k++) { await page.mouse.move(p[0] + d[0] * k, p[1] + d[1] * k, { steps: 4 }); await page.waitForTimeout(120); }
      await page.waitForTimeout(400);
      var D = await drawing();
      await page.mouse.up(); await page.waitForTimeout(1800);
      var E = await drawing(), T1 = await now();
      ok(tag + ': dropped, the map changed', T1 !== T0);
      compare(tag, D, E);
      await carried(tag, F0, B0, ['ser1', 'gly']);
      await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
      await page.keyboard.press('Control+z'); await page.waitForTimeout(1500);
      ok(tag + ': one undo step, back byte for byte', (await now()) === T0);
    }
  }
  // a rider linked to another reaction stays
  await page.keyboard.press('Escape');
  var id2 = (await OM.byFile(page, base, LINKED)).id;
  await OM.byAddress(page, base, id2);
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && /a99/.test(n.ed); }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  var G0 = await folate(), C0 = await boxes(), q = await nodeAt('pMTR');
  await page.mouse.click(q[0], q[1]); await page.waitForTimeout(400);
  await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q[0] - 24, q[1] - 72, { steps: 8 }); await page.waitForTimeout(400);
  var D2 = await drawing(); await page.mouse.up(); await page.waitForTimeout(1800);
  compare('linked copy, MTR dragged', D2, await drawing());
  await carried('linked copy, MTR dragged', G0, C0, ['ser1']);
  var C1 = await boxes();
  ok('linked copy, MTR dragged: glycine, linked to another reaction, where it was', Math.hypot(C1.gly[0] - C0.gly[0], C1.gly[1] - C0.gly[1]) < 0.01 && Math.hypot(C1.pSHMT[0] - C0.pSHMT[0], C1.pSHMT[1] - C0.pSHMT[1]) > 5, JSON.stringify([C0.gly, C1.gly]));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
