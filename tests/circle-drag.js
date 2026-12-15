// A joint dragged along its main circle (book/circles-spaces.md, the rule that every circle stays a perfect circle at
// every moment, a drag included): what is drawn at each step of the drag is what the drop there gives.
// On the owner's methionine and folate pair with MTR on both circles (test-maps/circles-forgiving/
// drag-methionine-folate-crossing, a copy of the demo map circle-methionine-folate-crossing as the owner saved it,
// opened by Add map from file): MTR dragged along the methionine circle and held at three steps; at each, the drawing
// read with the button held (the rings, every node's drawn centre, every line's drawn points), then the button let go
// there and the drawing read again: the rings within 1.5 px, every node within 1.5 px, every line's points within 3 px
// of the dropped line's (both ways). Then one undo step, back byte for byte. The same up and down the circle.
// The folate circle itself dragged (selected by a click inside it, then pressed and moved): moved out, in, and across, held at three steps each, quick moves; at each the drawing compared
// with the drop there as above (the dashed ring with the drawn arcs and members), no dashed ring drawn across a
// member's box, one undo step.
// Riders move as one picture with their circle (book/circles-spaces.md, rule 9): after
// each drop, serine and glycine on SHMT (no link outside the folate circle) keep their angle along the folate ring
// against SHMT's (within 1 degree) and their distance from the ring (within 1.5); drawn so at each step (above). On a
// copy where glycine also feeds another reaction (drag-methionine-folate-crossing-linked: a line to CTH's process),
// glycine stays where it is and serine is still carried.
// A circle joined at two shared molecules (the citrulline-NO circle on the urea circle's citrulline and arginine)
// resized and moved, and its main resized: drawn at each step as its drop (below).
// Nothing is saved (no token). No script error.
//   node tests/circle-drag.js [base address] [viewer folder] --data=<clone of the site's data repository>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var FILE = path.join(data, 'test-maps', 'circles-forgiving', 'drag-methionine-folate-crossing.sbgn'), LINKED = FILE.replace(/\.sbgn$/, '-linked.sbgn')
var UREA = path.join(data, 'test-maps', 'circles-forgiving', 'drag-urea-citrulline-no.sbgn');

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
  // the folate circle itself dragged
  var ringAt = async function () { var R = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-ed-ring'), function (el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }); }); return R[1]; };
  var crossed = function () { return page.evaluate(function () {   // members' drawn boxes a dashed stretch of a ring runs through (2 px in from each side)
    var bad = [], img = document.getElementById('m2-img');
    var boxes = Array.prototype.filter.call(img.querySelectorAll('[data-n]'), function (el) { for (var x = el; x && x !== img; x = x.parentNode) if (x.style && x.style.display === 'none') return false; return true; }).map(function (el) { var r = el.getBoundingClientRect(); return [el.getAttribute('data-n'), r]; });
    document.querySelectorAll('.m2-ed-ringgap').forEach(function (g) {
      var L = g.getTotalLength(), M = g.getScreenCTM();
      for (var k = 0; k <= 200; k++) { var q = g.getPointAtLength(L * k / 200), x = M.a * q.x + M.c * q.y + M.e, y = M.b * q.x + M.d * q.y + M.f;
        boxes.forEach(function (b) { var r = b[1]; if (r.width < 60 && x > r.left + 2 && x < r.right - 2 && y > r.top + 2 && y < r.bottom - 2 && bad.indexOf(b[0]) < 0) bad.push(b[0]); }); }
    });
    return bad;
  }); };
  var cways = [['out', [14, -10]], ['in', [-10, 7]], ['across', [10, 14]]];
  for (var w2 = 0; w2 < cways.length; w2++) {
    for (var s2 = 1; s2 <= 3; s2++) {
      var tg = 'the folate circle dragged ' + cways[w2][0] + ', step ' + s2, dd = cways[w2][1], R0 = await ringAt();
      await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(200);
      var cp = [R0[0] + 0.25 * R0[2], R0[1] + 0.2 * R0[2]];   // free space inside the circle
      await page.mouse.click(cp[0], cp[1]); await page.waitForTimeout(500);
      await page.mouse.move(cp[0], cp[1]); await page.mouse.down();
      for (var k2 = 1; k2 <= s2; k2++) { await page.mouse.move(cp[0] + dd[0] * k2, cp[1] + dd[1] * k2, { steps: 2 }); await page.waitForTimeout(60); }
      await page.waitForTimeout(400);
      var D3 = await drawing(), X3 = await crossed();
      await page.mouse.up(); await page.waitForTimeout(1800);
      var E3 = await drawing(), T3 = await now();
      ok(tg + ': dropped, the map changed', T3 !== T0);
      compare(tg, D3, E3);
      ok(tg + ': no dashed ring drawn across a member during the drag', !X3.length, JSON.stringify(X3));
      await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
      await page.keyboard.press('Control+z'); await page.waitForTimeout(1500);
      ok(tg + ': one undo step, back byte for byte', (await now()) === T0);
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
  // a circle joined at two shared molecules (test-maps/circles-forgiving/drag-urea-citrulline-no, a copy of the demo map
  // circle-urea-citrulline-no: the citrulline-NO circle through citrulline and arginine, the urea circle's): the second
  // circle resized and moved, the urea circle resized, each held at two steps; at each the drawing compared with the
  // drop there (its lines at citrulline and arginine end where the circle shown leaves their boxes), one undo step
  await page.keyboard.press('Escape');
  var id3 = (await OM.byFile(page, base, UREA)).id;
  await OM.byAddress(page, base, id3);
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && /pNOS1/.test(n.ed); }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  var U0 = await now(), ringsNow = function () { return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-ed-ring'), function (el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }); }); };
  var uways = [['the citrulline-NO circle resized', 1, 'handle', [24, -24]], ['the citrulline-NO circle moved', 1, 'inside', [16, 10]], ['the urea circle resized', 0, 'handle', [-20, -20]]];
  for (var w3 = 0; w3 < uways.length; w3++) {
    for (var s3 = 1; s3 <= 2; s3++) {
      var tu = uways[w3][0] + ', step ' + s3, du = uways[w3][3], RU = (await ringsNow())[uways[w3][1]];
      await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await page.waitForTimeout(200);
      var cu = [RU[0] + (uways[w3][1] ? 0.3 : -0.3) * RU[2], RU[1] + 0.25 * RU[2]];   // free space inside the circle
      await page.mouse.click(cu[0], cu[1]); await page.waitForTimeout(500);
      if (uways[w3][2] === 'handle') {
        var hs = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-ed-handle'), function (el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); });
        cu = hs[uways[w3][1] ? 1 : 0];   // the top right corner of the second circle, the top left of the urea circle
      }
      await page.mouse.move(cu[0], cu[1]); await page.mouse.down();
      for (var k3 = 1; k3 <= s3; k3++) { await page.mouse.move(cu[0] + du[0] * k3, cu[1] + du[1] * k3, { steps: 3 }); await page.waitForTimeout(80); }
      await page.waitForTimeout(400);
      var D4 = await drawing();
      await page.mouse.up(); await page.waitForTimeout(1800);
      var E4 = await drawing();
      ok(tu + ': dropped, the map changed', (await now()) !== U0);
      compare(tu, D4, E4);
      await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
      await page.keyboard.press('Control+z'); await page.waitForTimeout(1500);
      ok(tu + ': one undo step, back byte for byte', (await now()) === U0);
    }
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
