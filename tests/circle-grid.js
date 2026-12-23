// The circle grid (book/circle-grid-looks.html), on a copy of the folate cycle with MTR
// also joined to a process off the circle, opened by Add map from file:
//   0. the ring step kept with the circle: an SBGN-ML circle's step attribute and a GraphML circle's word step=N read
//      back as written, a circle without one written as before (no step);
//   1. with the grid shown, rings round the circle at the ring step (twice Grid size, 16 at Grid size 8) on the grid's
//      canvas: drawn at a ring's radius, not between two rings;
//  16. the square grid left out within 120 of the rail (none 100 out, there 130 out); the rail and rings in its greys;
//   2. Snap on: MTHFR (joined only to a member, its process) dropped between two rings lands on the nearer ring; while
//      dragged, as at rest, no square grid between the rings; Shift held, it keeps to the square grid; 
//   3. MTR (a line to a member's process and one to a process off the circle) dropped there follows the rings too, on the
//      nearer ring; 3c. dropped 3 off the level of p9's centre, near a ring: at that ring's crossing with the level;
//   3b. MTHFR dropped 140 from the rail, past the rings' reach (120): the square grid;
//   4. Alt held, and Snap off: MTHFR left where dropped;
//   5. dropped 3 px beside the radial line through its process: at the crossing of that line and the nearer ring;
//   (the drops kept clear of the other nodes' gaps from the circle, the equal gap guide, which goes before the grid as every guide)
//   6. Ring step typed in the circle's Properties: kept with the circle in the file, the rings at that step for a drop,
//      Cmd+Z takes the drop and then the step back;
//   6b. no Ring step in Settings: Grid size 16 typed, the rings every 32 for a drop, Cmd+Z back to 8;
//  17. a light dot every 30 degrees from the top on the outermost ring (R0 + 128), none between;
//  18. O9 (joined only off the circle, it follows the square grid) dragged into the band: the square grid over the band and the rings faded while it moves, back
//      out of the band once dropped; THF (a member) slid: no square grid in the band;
//  19. Add circle with Snap on, at a point off the grid: its centre on a grid point, its diameter in whole ring steps;
//   7. Snap map to grid: MTHFR, left off the rings with Alt, put on its nearer ring along its own radial line; MTR not;
//      run again, MTHFR stays on its ring;
//   8. Settings' Circle grid (Editing) unticked: no rings, MTHFR dropped between them keeps to the square grid, the
//      circle's Properties without Ring step; ticked by hand at the start (unticked by default, Cmd+Z and Cmd+Shift+Z);
//   9. Grid off: the grid's canvas, rings with it, hidden;
//  10. on the map opened again with ATP into MTHFR's process and ADP out of it, ATP left off the rings with Alt;
//  11. ADP dropped 2 beside the radial line through its tip, near ATP's gap from the rail (an equal gap off the rings):
//      at the radial line's crossing with the nearer ring, the radial guide shown;
//  10b. ADP dropped near ATP's mirror across the process's radial line (off the rings): on the mirror line's crossing
//      with the nearer ring, a guide shown.
//  12. spokes every Angle step (5) from the top, across the band of rings; inside, thinned toward the centre as step 2's
//      Fig. 47 (book/circle-grid-build1-centre.html): every 10 degrees between rings 56 and 104, every 30 between 24
//      and 56, the axes alone further in; none unticked (0, 8);
//  13. MTHFR dropped near a ring's crossing with a spoke: on it;
//  14. THF, a member, slid on its circle and dropped 1.5 degrees past a spoke: at the spoke;
//  15. Settings' Angle step (under Circle grid): 5, 15 picked from its list for a drop on a spoke of 7.5 (15 halved outward), Cmd+Z back to 5;
//   7 also: Snap map to grid puts MTHFR on its nearest crossing and leaves every member where it was (off the spokes).
//  20. Settings' Look under Circle grid: Rings by default, its two choices Rings and Rays from the square grid (look 2,
//      Grown from the square grid, removed: 21 to 25 went with it); Rings picked again
//      at the end, the key gone;
//  16 also: the square grid ends on the outermost ring, none between the last two rings;
//  26. a circle wider than the band (diameter 400): no square grid inside it, Rays and Rings.
//  27. Look: Rays from the square grid picked (atlas-circle-look=rays), the Angle step row hidden, Cmd+Z and Cmd+Shift+Z;
//  28. Rays: straight from the band's edge toward the centre, every ring step of the square grid, ending by order (odd on
//      the rail, then two, four and six rings in), the axes at the centre;
//  29. snapping as Rings on the rays: MTHFR dropped in the band, and inside, on its nearer ring where a ray reaching it crosses;
//  30. MTR (joined to the circle and off it) dropped near the outer ring: at a ray's start, on a square line; farther out,
//      the square grid; Shift, neither;
//  31. THF slid on its circle stops at a ray on the rail;
//  32. Snap map to grid: MTHFR on its nearer ring on a ray.
// Nothing is saved (no token). No script error.
//   node tests/circle-grid.js [base address] [viewer folder: its editor served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var dataArg = process.argv.find(function (a) { return /^--data=/.test(a); }), data = dataArg ? dataArg.slice(7) : null;
if (!data) { console.error('--data=<the site\'s data, cloned> needed'); process.exit(2); }
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var src = fs.readFileSync(path.join(data, 'maps/circle-folate-cycle.sbgn'), 'utf8');

function pageHunks(dir) {   // [old, new] of _includes/atlas-app.html changed since REV, else since the commit main has on GitHub (what is live), each cut to its changed part and 80 characters round it (a long line holds Liquid the live page no longer has)
  var rev = process.env.REV; if (!rev) try { rev = cp.execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: dir }).toString().trim(); } catch (e) { rev = 'HEAD'; }
  var d = cp.execFileSync('git', ['diff', '-U1', rev, '--', '_includes/atlas-app.html'], { cwd: dir, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    var A = o.join('\n'), B = n.join('\n'), i = 0, j = 0;
    while (i < A.length && A[i] === B[i]) i++;
    while (j < A.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
    var a = Math.max(0, i - 80), e = Math.min(j, 80);
    out.push([A.slice(a, A.length - j + e), B.slice(a, B.length - j + e)]);
  });
  return out;
}

// 0. the record, without a window
(function () {
  var here = path.join(__dirname, '..'), DP = require('@xmldom/xmldom').DOMParser, se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), o = { DOMParser: DP };
  var L = se.circlesOf(src, o);
  ok('0. the folate cycle\'s circles read with no step', L.length === 2 && L.every(function (c) { return !('step' in c); }), JSON.stringify(L));
  var t0 = se.setCircles(src, L, o);
  ok('0. written back without a step', !/<([\w.-]+:)?circle\s[^>]*step=/.test(t0));
  L[1].step = 30;
  var t1 = se.setCircles(src, L, o), L1 = se.circlesOf(t1, o);
  ok('0. an SBGN-ML circle\'s step written and read back', /<circle id="circle1"[^>]*\sstep="30"/.test(t1) && L1[1].step === 30 && !('step' in L1[0]), JSON.stringify(L1));
  var g = '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml"><key for="node" id="d6" yfiles.type="nodegraphics"/><graph edgedefault="directed" id="G">' +
    '<node id="n0"><data key="d6"><y:ShapeNode><y:Geometry height="30" width="30" x="0" y="0"/></y:ShapeNode></data></node><node id="n1"><data key="d6"><y:ShapeNode><y:Geometry height="30" width="30" x="100" y="0"/></y:ShapeNode></data></node></graph></graphml>';
  var g1 = se.setGraphmlCircles(g, [{ id: 'circle1', x: 65, y: 15, r: 50, m: ['n0', 'n1'], step: 24 }, { id: 'circle2', x: 0, y: 0, r: 10, m: [] }], o), G1 = se.graphmlCircles(g1, o);
  ok('0. a GraphML circle\'s step kept as the word step=24 after its members, read back, its members as they were', /n0 n1 step=24/.test(g1) && G1[0].step === 24 && G1[0].m.join() === 'n0,n1' && !('step' in G1[1]), JSON.stringify(G1));
  var cp = se.pasteCircles([], se.clipCircles([L1[1]], { thf: 1, p1: 1, mthf: 1, p2: 1, mthf5: 1, p3: 1 }), { thf: 'a', p1: 'b', mthf: 'c', p2: 'd', mthf5: 'e', p3: 'f' }, 10, 10);
  ok('0. a copied circle keeps its step', cp.length === 1 && cp[0].step === 30, JSON.stringify(cp));
})();

(async function () {
  var add = '<glyph id="o9" class="macromolecule"><label text="O9"/><bbox x="40" y="395" w="60" h="30"/></glyph>\n'
    + '<glyph id="p9" class="process" orientation="horizontal"><bbox x="160" y="400" w="20" h="20"/><port id="p9.1" x="150" y="410"/><port id="p9.2" x="190" y="410"/></glyph>\n'
    + '<arc id="c9" class="consumption" source="mtr" target="p9.1"><start x="177.6" y="371.961"/><end x="150" y="410"/></arc>\n'
    + '<arc id="r9" class="production" source="p9.2" target="o9"><start x="190" y="410"/><end x="100" y="410"/></arc>\n';
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-grid-')), file = path.join(dir, 'circle-grid-test.sbgn');
  fs.writeFileSync(file, src.replace('</map>', add + '</map>'));
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-drag-moves', 'off'); localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: true, snap: false, step: 8 })); } catch (e) {} });
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  if (local) {   // the editor bundled from the folder's sources, and the page's own changes since HEAD put into the live page
    var ed = require('./editor-now.js')(local), hunks = pageHunks(local);
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply to the live page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  await OM.byFile(page, base, file);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('O9') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  var where = function () { return page.evaluate(function () {   // map units to the screen, from the circle's ring
    var c = window.m2EditCircles().filter(function (q) { return q.m.indexOf('p1') >= 0; })[0], r0 = document.querySelector('#m2-img [data-n="p1"]').getBoundingClientRect(), P = [r0.left + r0.width / 2, r0.top + r0.height / 2], best = null;
    document.querySelectorAll('#m2-edit-layer .m2-ed-ring').forEach(function (e) {
      var m = e.getScreenCTM(), r = m.a * +e.getAttribute('r'), x = m.a * +e.getAttribute('cx') + m.e, y = m.d * +e.getAttribute('cy') + m.f;
      var g = Math.abs(Math.hypot(P[0] - x, P[1] - y) - r);
      if (!best || g < best.g) best = { x: x, y: y, r: r, s: r / c.r, c: c, g: g };
    });
    return best;
  }); };
  var M = await where();
  if (!M) { console.log('WRONG no circle drawn', errs); await b.close(); process.exit(1); }
  var C = [M.x, M.y], R0 = M.c.r;
  var ringPx = function () { return page.evaluate(function (q) {   // the grid canvas's ink on a ring one step (16) out and half a step out
    var cv = document.querySelector('#m2-ed-gridcv'); if (!cv || cv.style.display === 'none') return null;
    var r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d'), out = { ring: [], mid: [], mid3: [], rail: [] };
    for (var a = 2.5; a < 360; a += 5) {   // between the spokes (every 5 degrees from the top)
      [['ring', q.R + q.s], ['mid', q.R + q.s / 2], ['rail', q.R]].forEach(function (w) {
        var t = a * Math.PI / 180, x = Math.round((q.x + w[1] * q.z * Math.cos(t) - r.left) * k), y = Math.round((q.y + w[1] * q.z * Math.sin(t) - r.top) * k);
        var d = c.getImageData(x - 1, y - 1, 3, 3).data, m = 0; for (var j = 3; j < d.length; j += 4) m = Math.max(m, d[j]);
        out[w[0]].push(w[0] === 'mid' ? d[19] : m);   // half a step out the centre pixel alone (the spokes in the band run 3 px from it), and its 3 by 3 as mid3, for counting the square grid's lines
        if (w[0] === 'mid') out.mid3.push(m);
      });
    }
    return out;
  }, { x: M.x, y: M.y, R: R0, s: 16, z: M.s }); };
  var spokeInk = function (R) { return page.evaluate(function (q) {   // the grid canvas's ink at radius R on the spokes (every 5 degrees from the top) and halfway between them: [on, between], means
    var cv = document.querySelector('#m2-ed-gridcv'); if (!cv || cv.style.display === 'none') return null;
    var r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d'), on = 0, off = 0, n = 0;
    for (var a = -90; a < 270; a += 5) [[0, 1], [2.5, 0]].forEach(function (w) {
      var t = (a + w[0]) * Math.PI / 180, x = Math.round((q.x + q.R * q.z * Math.cos(t) - r.left) * k), y = Math.round((q.y + q.R * q.z * Math.sin(t) - r.top) * k);
      var d = c.getImageData(x - 1, y - 1, 3, 3).data, m = 0; for (var j = 3; j < d.length; j += 4) m = Math.max(m, d[j]);
      if (w[1]) { on += m; n++; } else off += m;
    });
    return [on / n, off / n];
  }, { x: M.x, y: M.y, R: R, z: M.s }); };
  var cgrid = async function () { await page.evaluate(function () { document.getElementById('m2-set-cgrid').click(); }); await settle(page, 600); };   // Settings, Editing, Circle grid
  var cgridOn = function () { return page.evaluate(function () { return document.getElementById('m2-set-cgrid').checked && localStorage.getItem('atlas-circle-grid') === 'on'; }); };
  // 0. Settings' Circle grid: unticked by default, no rings; ticked, Cmd+Z unticks it and Cmd+Shift+Z ticks it again
  var mn = function (A) { return A.reduce(function (s, v) { return s + v; }, 0) / A.length; }, px0 = await ringPx();
  ok('0. Circle grid unticked in Settings by default', !(await cgridOn()) && !(await page.evaluate(function () { return document.getElementById('m2-set-cgrid').checked; })));
  var hit0 = px0 ? px0.ring.filter(function (v) { return v > 0; }).length / px0.ring.length : 1;
  ok('0. unticked: no ring drawn, ink one step out only where the square grid crosses (' + (100 * hit0).toFixed(0) + ' % of the points)', px0 && hit0 < 0.9, JSON.stringify(px0));
  var sk0 = await spokeInk(R0 + 24);
  ok('0. unticked: no spokes (ink ' + (sk0 ? sk0.map(function (v) { return v.toFixed(1); }).join(' on, ') + ' between' : '-') + ')', sk0 && sk0[0] <= 1.2 * sk0[1] + 2, JSON.stringify(sk0));
  await cgrid();
  ok('0. Circle grid ticked: kept in the browser', await cgridOn());
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 600);
  ok('0. Cmd+Z: Circle grid unticked again', !(await cgridOn()));
  await page.keyboard.press('Control+Shift+z'); await settle(page, 600);
  ok('0. Cmd+Shift+Z: ticked again', await cgridOn());
  var scr = function (p) { return [M.x + (p[0] - M.c.x) * M.s, M.y + (p[1] - M.c.y) * M.s]; };
  var edText = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var mapC = async function (id) { var t = await edText(), m = new RegExp('<glyph id="' + id + '"[^>]*>(?:(?!</glyph>)[\\s\\S])*?<bbox x="([-\\d.]+)" y="([-\\d.]+)" w="([-\\d.]+)" h="([-\\d.]+)"').exec(t); return [+m[1] + m[3] / 2, +m[2] + m[4] / 2]; };   // a node's box centre in map units
  var dist = async function (id) { var p = await mapC(id); return Math.hypot(p[0] - M.c.x, p[1] - M.c.y); };
  var angOf = async function (id) { var p = await mapC(id); return Math.atan2(p[1] - M.c.y, p[0] - M.c.x); };
  var at = function (a, d, side) { return scr([M.c.x + d * Math.cos(a) - (side || 0) * Math.sin(a), M.c.y + d * Math.sin(a) + (side || 0) * Math.cos(a)]); };
  var drag = async function (id, toF, alt, shift, during) {   // shift: held from the first move; during: read before the release   // toF: the target, worked out after the view is read again; through a point 60 px aside, so a short move is still a drag
    await page.keyboard.press('Escape'); await settle(page, 200);
    var M1 = await where(); if (M1) { M = M1; C = [M.x, M.y]; }
    var f = scr(await mapC(id)), to = toF(), via = [f[0] + 60, f[1] - 60];
    await page.mouse.click(f[0], f[1]); await settle(page, 300);
    if (alt) await page.keyboard.down('Alt');
    await page.mouse.move(f[0], f[1]); await page.mouse.down();
    var go = async function (A, B, n) { for (var k = 1; k <= n; k++) { await page.mouse.move(A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n); await settle(page, 25); } };
    await go(f, via, 1); if (shift) await page.keyboard.down('Shift');
    await go(via, via, 1); await go(f, via, 7); await go(via, to, 12);
    await settle(page, 200); if (during) await during();
    await page.mouse.up();
    if (alt) await page.keyboard.up('Alt');
    if (shift) await page.keyboard.up('Shift');
    await settle(page, 1200);
  };
  var press = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await settle(page, 1500); };
  var near = function (v, w, tol) { return Math.abs(v - w) <= (tol || 0.6); };
  var circNow = async function () { return (await page.evaluate(function () { return window.m2EditCircles(); })).filter(function (q) { return q.m.indexOf('p1') >= 0; })[0]; };
  var spokeOff = function (a, _, c, st) { st = (st || 5) * Math.PI / 180; var w = a + Math.PI / 2; return w - Math.round(w / st) * st; };   // angle a's distance to the nearest spoke (0 at the top), in radians
  var memOff = async function () { var c = await circNow(), o = []; for (var k = 0; k < c.m.length; k++) { var p = await mapC(c.m[k]); if (!p) continue; var a = Math.atan2(p[1] - c.y, p[0] - c.x); o.push(Math.abs(spokeOff(a)) * Math.hypot(p[0] - c.x, p[1] - c.y)); } return o; };   // each member's distance from its nearest spoke, in map units
  var offRing = function (d) { var t = ((d - R0) % 16 + 16) % 16; return Math.min(t, 16 - t) > 0.15; };   // not on any ring (a node on a ring sits on it to a hundredth) of step 16

  // 1. the rings on the grid's canvas
  var px = await ringPx();
  var hit = function (A) { return A.filter(function (v) { return v > 0; }).length / A.length; }, mean = function (A) { return A.reduce(function (s, v) { return s + v; }, 0) / A.length; };
  ok('1. a ring drawn one step (16) from the circle, all round (' + (px ? (100 * hit(px.ring)).toFixed(0) : '-') + ' % of the points)', px && hit(px.ring) >= 0.95, JSON.stringify(px));
  ok('1. one step out, ink at more points than the square grid\'s crossings alone (' + (px && px0 ? (100 * hit(px.ring)).toFixed(0) + ' % against ' + (100 * hit(px0.ring)).toFixed(0) + ' %' : '-') + ')', px && px0 && hit(px.ring) > hit(px0.ring) + 0.2);
  var band = function (d) { return page.evaluate(function (q) {   // the share of points at distance d from the rail, between the spokes, with any ink
    var cv = document.querySelector('#m2-ed-gridcv'), r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d'), n = 0, h = 0;
    for (var a = 2.5; a < 360; a += 5) { var t = a * Math.PI / 180, x = Math.round((q.x + q.R * q.z * Math.cos(t) - r.left) * k), y = Math.round((q.y + q.R * q.z * Math.sin(t) - r.top) * k); if (x < 2 || y < 2 || x > cv.width - 2 || y > cv.height - 2) continue; var dd = c.getImageData(x - 1, y - 1, 3, 3).data, m = 0; for (var j = 3; j < dd.length; j += 4) m = Math.max(m, dd[j]); n++; if (m > 0) h++; }
    return n ? h / n : null;
  }, { x: M.x, y: M.y, R: R0 + d, z: M.s }); };
  var b100 = await band(104), b130 = await band(130);
  ok('16. no square grid inside the band: 104 from the rail (between two rings), ink at ' + (b100 == null ? '-' : (100 * b100).toFixed(0)) + ' % of the points between the spokes; 130 from it, the square grid at ' + (b130 == null ? '-' : (100 * b130).toFixed(0)) + ' %', b100 != null && b130 != null && b100 < 0.05 && b130 > 0.3, JSON.stringify([b100, b130]));
  var b122 = await band(121.5);
  ok('16. the square grid ends on the outermost ring (128 from the rail): 121.5 out, between the last two rings, ink at ' + (b122 == null ? '-' : (100 * b122).toFixed(0)) + ' % of the points between the spokes', b122 != null && b122 < 0.05, b122);
  ok('1. half a step out, no ring: well under the ring\'s ink, the square grid\'s and the spokes\' edges only (' + (px ? mean(px.mid).toFixed(1) + ' against ' + mean(px.ring).toFixed(1) + ' on the ring' : '-') + ')', px && mean(px.mid) < 0.6 * mean(px.ring));

  var sk1 = await spokeInk(R0 + 24);
  var degInk = function (R, D) { return page.evaluate(function (q) {   // the grid canvas's mean ink at radius R on the spokes at degrees D from the top
    var cv = document.querySelector('#m2-ed-gridcv'); if (!cv || cv.style.display === 'none') return null;
    var r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d'), sum = 0;
    q.D.forEach(function (a) { var t = (a - 90) * Math.PI / 180, x = Math.round((q.x + q.R * q.z * Math.cos(t) - r.left) * k), y = Math.round((q.y + q.R * q.z * Math.sin(t) - r.top) * k); var d = c.getImageData(x - 1, y - 1, 3, 3).data, m = 0; for (var j = 3; j < d.length; j += 4) m = Math.max(m, d[j]); sum += m; });
    return sum / q.D.length;
  }, { x: M.x, y: M.y, R: R, z: M.s, D: D }); };
  var degs = function (f) { var o = []; for (var a = 0; a < 360; a += 5) if (f(a)) o.push(a); return o; };
  ok('12. spokes every 5 degrees from the top across the rings (ink ' + (sk1 ? sk1.map(function (v) { return v.toFixed(1); }).join(' on, ') + ' between' : '-') + ')', sk1 && sk1[0] > 1.5 * sk1[1] + 5, JSON.stringify(sk1));
  var i80 = [await degInk(R0 - 24, degs(function (a) { return a % 10 === 0 && a % 90; })), await degInk(R0 - 24, degs(function (a) { return a % 10; }))];
  var i48 = [await degInk(R0 - 56, degs(function (a) { return a % 30 === 0 && a % 90; })), await degInk(R0 - 56, degs(function (a) { return a % 30 && a % 5 === 0; }))];
  var i16 = [await degInk(R0 - 88, [0, 90, 180, 270]), await degInk(R0 - 88, degs(function (a) { return a % 90 && a % 30 === 0; }))];
  ok('12. inside, the spokes thinned toward the centre: every 10 degrees 24 inside the rail (ink ' + (i80[0] == null ? '-' : i80.map(function (v) { return v.toFixed(1); }).join(' on them, ') + ' on the others') + '), every 30 at 48 from the centre (' + (i48[0] == null ? '-' : i48.map(function (v) { return v.toFixed(1); }).join(', ')) + '), the axes alone at 16 (' + (i16[0] == null ? '-' : i16.map(function (v) { return v.toFixed(1); }).join(', ')) + ')',
    i80[0] != null && i80[0] > 8 && i80[1] < 3 && i48[0] > 8 && i48[1] < 3 && i16[0] > 8 && i16[1] < 3, JSON.stringify([i80, i48, i16]));
  var tint = await page.evaluate(function (q) {   // the canvas's colour on the rail and on a ring one step out: blue over red
    var cv = document.querySelector('#m2-ed-gridcv'), r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d'), o = [];
    [q.R, q.R + q.s].forEach(function (R) { var b = 0, rd = 0, a = 0; for (var t = 0.1; t < 6.2; t += 0.3) { var x = Math.round((q.x + R * q.z * Math.cos(t) - r.left) * k), y = Math.round((q.y + R * q.z * Math.sin(t) - r.top) * k), d = c.getImageData(x - 1, y - 1, 3, 3).data; for (var j = 0; j < d.length; j += 4) { rd += d[j] * d[j + 3]; b += d[j + 2] * d[j + 3]; a += d[j + 3]; } } o.push([rd, b, a]); });
    return o;
  }, { x: M.x, y: M.y, R: R0, s: 16, z: M.s });
  ok('16. the rail and the rings grey, the square grid\'s black with its alpha, no blue', tint.every(function (t) { return t[2] > 0 && t[0] / t[2] < 20 && t[1] / t[2] < 20 && Math.abs(t[1] - t[0]) / t[2] < 5; }), JSON.stringify(tint));
  var alph = await page.evaluate(function (q) {   // the strongest alpha on the rail and on ring 1 (a finer one) and ring 2 (a stronger one)
    var cv = document.querySelector('#m2-ed-gridcv'), r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d'), o = [];
    [q.R, q.R + q.s, q.R + 2 * q.s].forEach(function (R) { var v = []; for (var a = 2.5; a < 360; a += 5) { var t = a * Math.PI / 180, x = Math.round((q.x + R * q.z * Math.cos(t) - r.left) * k), y = Math.round((q.y + R * q.z * Math.sin(t) - r.top) * k), d = c.getImageData(x - 1, y - 1, 3, 3).data, m = 0; for (var j = 3; j < d.length; j += 4) m = Math.max(m, d[j]); v.push(m); } v.sort(function (p, w) { return p - w; }); o.push(v[v.length >> 1]); });   // between the spokes, the median round the circle
    return o;
  }, { x: M.x, y: M.y, R: R0, s: 16, z: M.s });
  ok('16. the grid\'s tones: a finer ring under a stronger one under the rail (alpha ' + alph.join(', ') + ' of 255; the square grid\'s 18 and 33)', alph[1] > 8 && alph[1] <= 22 && alph[2] > alph[1] && alph[2] <= 38 && alph[0] > alph[2], JSON.stringify(alph));
  var dots = await page.evaluate(function (q) {   // 17. the strongest alpha on the outermost ring at every 30 degrees from the top, and 2.5 degrees past each
    var cv = document.querySelector('#m2-ed-gridcv'), r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d'), on = [], off = [];
    for (var a = -90; a < 270; a += 30) [[0, on], [2.5, off]].forEach(function (w) {
      var t = (a + w[0]) * Math.PI / 180, x = Math.round((q.x + q.R * q.z * Math.cos(t) - r.left) * k), y = Math.round((q.y + q.R * q.z * Math.sin(t) - r.top) * k);
      if (x < 2 || y < 2 || x > cv.width - 2 || y > cv.height - 2) return;
      var d = c.getImageData(x - 1, y - 1, 3, 3).data, m = 0; for (var j = 3; j < d.length; j += 4) m = Math.max(m, d[j]);
      w[1].push(m);
    });
    return [on, off];
  }, { x: M.x, y: M.y, R: R0 + 128, z: M.s });
  ok('17. a light dot every 30 degrees on the outermost ring (alpha ' + mean(dots[0]).toFixed(0) + ' on the dots, ' + mean(dots[1]).toFixed(0) + ' on the ring between, of 255)', dots[0].length >= 6 && dots[0].every(function (v) { return v >= 60 && v <= 130; }) && mean(dots[1]) < 0.6 * mean(dots[0]), JSON.stringify(dots));
  await page.click('#m2-ed-snap'); await settle(page, 300);
  ok('Snap switched on', (await page.getAttribute('#m2-ed-snap', 'aria-pressed')) === 'true');
  // 2. MTHFR between ring 3 (R0 + 48) and ring 4 (R0 + 64), nearer 3
  var a0 = await angOf('mthfr') + 0.35;
  await drag('mthfr', function () { return at(a0, R0 + 52); });
  var d2 = await dist('mthfr');
  ok('2. MTHFR on the ring at R0 + 48 (' + d2.toFixed(2) + ')', near(d2, R0 + 48), d2);
  // 13. MTHFR dropped near a crossing of a ring and a spoke: on it
  var sp13 = -Math.PI / 2 + Math.round((a0 + Math.PI / 2) / (Math.PI / 36)) * Math.PI / 36;
  await drag('mthfr', function () { return at(sp13 + 0.015, R0 + 50); });
  var d13 = await dist('mthfr'), a13 = await angOf('mthfr');
  ok('13. MTHFR dropped near a crossing: on the ring at R0 + 48 (' + d13.toFixed(2) + ') and on the spoke (' + (Math.abs(spokeOff(a13)) * d13).toFixed(3) + ' units off)', near(d13, R0 + 48) && Math.abs(spokeOff(a13)) * d13 < 0.1 && Math.abs(a13 - sp13) < 0.01, JSON.stringify([d13, a13, sp13]));
  // 14. a member slid along its circle, dropped 1.5 degrees past a spoke: it stops at the spoke
  var a14 = await angOf('thf'), s14 = -Math.PI / 2 + (Math.round((a14 + Math.PI / 2) / (Math.PI / 36)) + 2) * Math.PI / 36;
  var memMid = null;
  await drag('thf', function () { return at(s14 + 1.5 * Math.PI / 180, R0); }, false, false, async function () { memMid = await ringPx(); });
  var b14 = await angOf('thf'), d14 = await dist('thf');
  ok('14. THF slid on its circle stops at a spoke (' + (Math.abs(spokeOff(b14)) * d14).toFixed(3) + ' units off, ' + ((b14 - a14) * 180 / Math.PI).toFixed(2) + ' degrees round)', Math.abs(spokeOff(b14)) * d14 < 0.1 && Math.abs(b14 - a14) > 0.05, JSON.stringify([a14, b14, s14]));
  ok('18. THF, a member, slid on its circle: no square grid in the band while it moves (ink ' + (memMid ? mean(memMid.mid).toFixed(1) : '-') + ' half a step out)', memMid && mean(memMid.mid) < 3, JSON.stringify(memMid && memMid.mid));
  await press('Control+z');
  // 2b. while MTHFR is dragged, as at rest, no square grid between its circle's rings; Shift held: the square grid, on no ring
  var restMid = await ringPx(), dragMid = null;
  await drag('mthfr', function () { return at(a0, R0 + 52); }, false, false, async function () { dragMid = await ringPx(); });
  ok('2b. between the rings no square grid, at rest and while dragged (ink ' + (dragMid && restMid ? mean(restMid.mid).toFixed(1) + ' and ' + mean(dragMid.mid).toFixed(1) : '-') + ')', dragMid && restMid && mean(dragMid.mid) < 3 && mean(restMid.mid) < 3);
  await drag('mthfr', function () { return at(a0 + 0.1, R0 + 52); }, false, true);
  var d2s = await dist('mthfr');
  ok('2b. Shift held: MTHFR on no ring, near where dropped (' + d2s.toFixed(2) + ')', offRing(d2s) && Math.abs(d2s - R0 - 52) < 6, d2s);
  // 18. O9 (joined only off the circle, to p9) dragged into the band: the square grid over the band while it moves, the circle grid faded; back once undone
  var o9Mid = null;
  await drag('o9', function () { return at(a0 + 0.9, R0 + 60); }, false, false, async function () { o9Mid = await ringPx(); });
  var aftMid = await ringPx();
  ok('18. O9 dragged: the square grid over the band while it moves (ink at ' + (o9Mid ? (100 * hit(o9Mid.mid3)).toFixed(0) : '-') + ' % of the points half a step out, ' + (restMid ? (100 * hit(restMid.mid3)).toFixed(0) : '-') + ' % at rest)', o9Mid && restMid && hit(o9Mid.mid3) > hit(restMid.mid3) + 0.3, JSON.stringify(o9Mid && o9Mid.mid));
  ok('18. O9 dragged: the circle grid faded (ink ' + (o9Mid ? mean(o9Mid.rail).toFixed(1) : '-') + ' on the rail, ' + (restMid ? mean(restMid.rail).toFixed(1) : '-') + ' at rest)', o9Mid && restMid && mean(o9Mid.rail) < 0.7 * mean(restMid.rail), JSON.stringify(o9Mid && o9Mid.rail));
  ok('18. O9 dropped: the band clear of the square grid again (ink ' + (aftMid ? mean(aftMid.mid).toFixed(1) : '-') + ')', aftMid && mean(aftMid.mid) < 3);
  await press('Control+z');
  // 3. MTR, joined to a member's process and to p9 off the circle (book/circle-grid-ring-80, the owner's carbamoyl phosphate): it follows the rings
  var a3 = await angOf('mtr') + 0.2;
  await drag('mtr', function () { return at(a3, R0 + 60); });
  var d3 = await dist('mtr'), p3 = await mapC('mtr');
  ok('3. MTR, joined off the circle too, on the nearer ring (' + d3.toFixed(2) + ' from the centre, R0 + 64)', near(d3, R0 + 64), JSON.stringify([d3, p3]));
  // 3c. MTR dropped 3 off the level of p9's centre (the process it is joined to off the circle), near ring R0 + 64 (clear of p3's upright line and the equal gaps): at that ring's crossing with the level line (the owner's carbamoyl phosphate and CPS1)
  var y9 = (await mapC('p9'))[1], R3 = R0 + 64, h3 = R3 * R3 - (y9 - M.c.y) * (y9 - M.c.y), x3 = h3 > 0 ? M.c.x - Math.sqrt(h3) : null;
  if (x3 != null) {
    var b3 = Math.atan2(y9 - 3 - M.c.y, x3 - M.c.x);
    await drag('mtr', function () { return at(b3, R3 + 3); });
    var q3 = await mapC('mtr'), e3 = Math.hypot(q3[0] - M.c.x, q3[1] - M.c.y);
    ok('3c. MTR stops where ring R0 + 64 crosses the level of p9 (' + e3.toFixed(2) + ' from the centre, ' + (q3[1] - y9).toFixed(2) + ' off the level)', near(e3, R3) && Math.abs(q3[1] - y9) < 0.6, JSON.stringify([q3, y9, x3]));
  } else ok('3c. ring R0 + 64 crosses the level of p9', false, JSON.stringify([y9, M.c]));
  // MTR left off the rings with Alt, for 7 (Snap map to grid leaves a node joined off the circle where it is)
  await drag('mtr', function () { return at(a3, R0 + 60); }, true);
  // 3b. the rings reach 120 from the rail: MTHFR dropped 140 out follows the square grid, on no ring
  await drag('mthfr', function () { return at(a0, R0 + 140); });
  var d3b = await dist('mthfr');
  ok('3b. MTHFR dropped 140 from the rail, past the rings\' reach of 120: on no ring (' + d3b.toFixed(2) + ')', offRing(d3b) && Math.abs(d3b - R0 - 140) < 6, d3b);
  // 4. Alt, then Snap off
  await drag('mthfr', function () { return at(a0, R0 + 60); }, true);
  var d4 = await dist('mthfr');
  ok('4. Alt held: MTHFR left where dropped (' + d4.toFixed(2) + ')', Math.abs(d4 - R0 - 60) < 1.5, d4);
  await page.click('#m2-ed-snap'); await settle(page, 300);
  await drag('mthfr', function () { return at(a0, R0 + 125); });
  var d4b = await dist('mthfr');
  ok('4. Snap off: left where dropped (' + d4b.toFixed(2) + ')', Math.abs(d4b - R0 - 125) < 1.5, d4b);
  await page.click('#m2-ed-snap'); await settle(page, 300);
  // 5. beside the radial line through its process
  var ap = await angOf('p2');
  await drag('mthfr', function () { return at(ap, R0 + 75, 3 / M.s); });
  var d5 = await dist('mthfr'), a5 = await angOf('mthfr'), off5 = Math.abs(Math.sin(a5 - ap)) * d5;
  ok('5. at the radial line\'s crossing with the ring at R0 + 80 (' + d5.toFixed(2) + ', ' + off5.toFixed(2) + ' off the line)', near(d5, R0 + 80) && off5 < 0.8, JSON.stringify([d5, off5]));
  // 6. Ring step typed
  await page.keyboard.press('Escape'); await settle(page, 300);
  var t0 = await edText(), rr = /<arc id="r0"[^>]*>[\s\S]*?<\/arc>/.exec(t0);
  var mid = await page.evaluate(function () { var q = document.querySelector('#m2-img [data-e="r0"] path'), p = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM(); return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]; });
  await page.mouse.click(mid[0], mid[1]); await settle(page, 800);
  var shown = await page.evaluate(function () { var f = document.querySelector('#m2-ed-cstep'); return f && f.getBoundingClientRect().height > 0 ? f.value : null; });
  ok('6. Ring step shown in the circle\'s Properties, following Grid size (16)', shown === '16', shown + (rr ? '' : ' (no r0)'));
  await page.fill('#m2-ed-cstep', '30'); await page.press('#m2-ed-cstep', 'Enter'); await settle(page, 1200);
  var c6 = (await page.evaluate(function () { return window.m2EditCircles(); })).filter(function (q) { return q.m.indexOf('p1') >= 0; })[0];
  ok('6. the step kept with the circle, in the file', c6 && c6.step === 30 && /<circle id="circle1"[^>]*\sstep="30"/.test(await edText()), JSON.stringify(c6));
  await page.keyboard.press('Escape'); await settle(page, 300);
  await drag('mthfr', function () { return at(a0, R0 + 118); });
  var d6 = await dist('mthfr');
  ok('6. MTHFR on the ring at 4 steps of 30 (' + d6.toFixed(2) + ')', near(d6, R0 + 120), d6);
  await press('Control+z');
  ok('6. Cmd+Z: the drop undone', Math.abs((await dist('mthfr')) - d5) < 0.6);
  await press('Control+z');
  var c6b = (await page.evaluate(function () { return window.m2EditCircles(); })).filter(function (q) { return q.m.indexOf('p1') >= 0; })[0];
  ok('6. Cmd+Z again: the step back to following Grid size', c6b && !('step' in c6b) && !/<circle id="circle1"[^>]*\sstep=/.test(await edText()), JSON.stringify(c6b));
  // 6b. no Ring step in Settings: Grid size 16, the rings every 32 for a drop; Cmd+Z the drop, then Grid size back to 8
  var noRow = await page.evaluate(function () { return !document.getElementById('m2-set-cring') && !document.getElementById('m2-set-crdrop'); });
  ok('6b. no Ring step row in Settings', noRow);
  var gsz = async function (v) { await page.fill('#m2-ed-gsize', String(v)); await page.press('#m2-ed-gsize', 'Enter'); await settle(page, 800); };
  await gsz(16);
  await drag('mthfr', function () { return at(a0, R0 + 52); });
  var d6c = await dist('mthfr');
  ok('6b. Grid size 16: MTHFR on the ring at R0 + 64, two steps of 32 (' + d6c.toFixed(2) + ')', near(d6c, R0 + 64), d6c);
  await press('Control+z'); await press('Control+z');
  var gs2 = await page.evaluate(function () { return document.getElementById('m2-ed-gsize').value; });
  ok('6b. Cmd+Z: the drop, then Grid size back to 8', gs2 === '8' && near(await dist('mthfr'), d5), JSON.stringify([gs2, await dist('mthfr')]));
  // 15. Settings' Angle step: 5 shown under Ring step; 15 picked from its list, a drop between spokes of 5 lands on a spoke of 7.5 (15 halved
  //     where the cells stay near square, 0.7 to 1.4 ring steps along the ring); Cmd+Z back to 5
  var ca = function () { return page.evaluate(function () { var f = document.getElementById('m2-set-cang'); return f ? [f.value, localStorage.getItem('atlas-circle-angle'), f.closest('label').style.display !== 'none'] : null; }); };
  var ca0 = await ca();
  ok('15. Settings\' Angle step shown under Circle grid, 5', ca0 && ca0[0] === '5' && ca0[1] == null && ca0[2], JSON.stringify(ca0));
  await page.evaluate(function () { document.getElementById('m2-set-cadrop').click(); }); await settle(page, 300);
  await page.evaluate(function () { var b = [].slice.call(document.querySelectorAll('.m2-gs-menu button')).filter(function (x) { return x.textContent === '15'; })[0]; if (b) b.click(); }); await settle(page, 800);
  var ca1 = await ca();
  ok('15. 15 picked from its list, kept in the browser', ca1 && ca1[0] === '15' && ca1[1] === '15', JSON.stringify(ca1));
  var sp15 = -Math.PI / 2 + (Math.round((a0 + Math.PI / 2) / (Math.PI / 12)) + 0.4) * Math.PI / 12;   // 6 degrees past a spoke of 15: 1 past a spoke of 5, 1.5 short of one of 7.5
  await drag('mthfr', function () { return at(sp15, R0 + 50); });
  var a15 = await angOf('mthfr'), d15 = await dist('mthfr');
  ok('15. MTHFR on a spoke of 7.5 degrees (' + (Math.abs(spokeOff(a15, 0, 0, 7.5)) * d15).toFixed(3) + ' units off)', near(d15, R0 + 48) && Math.abs(spokeOff(a15, 0, 0, 7.5)) * d15 < 0.1, JSON.stringify([a15, d15]));
  await press('Control+z'); await press('Control+z');
  var ca2 = await ca();
  ok('15. Cmd+Z: the drop, then the Angle step back to 5', ca2 && ca2[0] === '5' && ca2[1] == null, JSON.stringify(ca2));
  // 7. Snap map to grid
  await drag('mthfr', function () { return at(a0, R0 + 58); }, true);
  var a7 = await angOf('mthfr'), mtr7 = await mapC('mtr');
  var mem7b = await memOff();
  await page.click('#m2-ed-tidy-grid'); await settle(page, 3000);
  var d7 = await dist('mthfr'), a7b = await angOf('mthfr'), d7m = await dist('mtr');
  var C7 = await circNow();
  ok('7. Snap map to grid: MTHFR on the ring at R0 + 64 (' + d7.toFixed(2) + '), on a spoke (' + (spokeOff(a7b, 0, C7) * 180 / Math.PI).toFixed(3) + ' degrees off)', near(d7, R0 + 64) && Math.abs(spokeOff(a7b, 0, C7)) * d7 < 0.1, JSON.stringify([d7, a7, a7b]));
  var mem7 = await memOff();
  ok('7. Snap map to grid: the members left where they were (' + mem7.map(function (v) { return v.toFixed(2); }).join(', ') + ' units off a spoke, as before)', mem7.length && mem7.every(function (v, k) { return Math.abs(v - mem7b[k]) < 0.01; }) && mem7.some(function (v) { return v > 0.5; }), JSON.stringify([mem7b, mem7]));
  ok('7. MTR on no ring (' + d7m.toFixed(2) + ')', offRing(d7m), JSON.stringify([d7m, mtr7]));
  await page.click('#m2-ed-tidy-grid'); await settle(page, 3000);
  var d7c = await dist('mthfr');
  ok('7. Snap map to grid again: MTHFR stays on its ring (' + d7c.toFixed(2) + ')', near(d7c, R0 + 64), d7c);
  // 8. Circle grid unticked: MTHFR dropped between the rings keeps to the square grid, the Ring step row hidden
  await cgrid();
  ok('8. Circle grid unticked', !(await cgridOn()));
  var sk8 = await spokeInk(R0 + 24), ca8 = await ca();
  ok('8. unticked: no spokes, the Angle step row hidden', sk8 && sk8[0] <= 1.2 * sk8[1] + 2 && ca8 && !ca8[2], JSON.stringify([sk8, ca8]));
  await drag('mthfr', function () { return at(a0, R0 + 52); });
  var d8 = await dist('mthfr');
  ok('8. unticked: MTHFR on no ring, near where dropped (' + d8.toFixed(2) + ')', offRing(d8) && Math.abs(d8 - R0 - 52) < 6, d8);
  await page.keyboard.press('Escape'); await settle(page, 300);
  var mid8 = await page.evaluate(function () { var q = document.querySelector('#m2-img [data-e="r0"] path'), p = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM(); return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]; });
  await page.mouse.click(mid8[0], mid8[1]); await settle(page, 800);
  var row8 = await page.evaluate(function () { var f = document.querySelector('#m2-ed-cdiam'), g = document.querySelector('#m2-ed-cstep'); return [!!f && f.getBoundingClientRect().height > 0, !!g && g.getBoundingClientRect().height > 0]; });
  ok('8. unticked: the circle\'s Properties without Ring step', row8[0] && !row8[1], JSON.stringify(row8));
  await page.keyboard.press('Escape'); await settle(page, 300);
  await cgrid();
  // 9. Grid off
  await page.click('#m2-ed-grid'); await settle(page, 500);
  var hid = await page.evaluate(function () { var cv = document.querySelector('#m2-ed-gridcv'); return !cv || cv.style.display === 'none'; });
  ok('9. Grid off: the grid and its rings hidden', hid);
  // 10-11. on the rings, the guides kept: the same map with ATP into MTHFR's process and ADP out of it, opened again
  var add2 = '<glyph id="atp" class="simple chemical"><label text="ATP"/><bbox x="600" y="250" w="40" h="40"/></glyph>\n'
    + '<glyph id="adp" class="simple chemical"><label text="ADP"/><bbox x="620" y="520" w="40" h="40"/></glyph>\n'
    + '<arc id="catp" class="consumption" source="atp" target="p2.1"><start x="620" y="270"/><end x="467.435" y="347.979"/></arc>\n'
    + '<arc id="padp" class="production" source="p2.2" target="adp"><start x="467.435" y="387.979"/><end x="640" y="540"/></arc>\n';
  var file2 = path.join(dir, 'circle-grid-guides-test.sbgn');
  fs.writeFileSync(file2, src.replace('</map>', add + add2 + '</map>'));
  await OM.byFile(page, base, file2);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('ADP') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  M = await where(); C = [M.x, M.y]; R0 = M.c.r;
  if (!(await cgridOn())) await cgrid();
  if ((await page.getAttribute('#m2-ed-snap', 'aria-pressed')) !== 'true') { await page.click('#m2-ed-snap'); await settle(page, 300); }
  var snapLines = function () { return page.evaluate(function () {   // the guide lines shown, their ends in map units
    var out = [];
    document.querySelectorAll('#m2-edit-layer .m2-ed-snapline').forEach(function (e) { var L = e.getTotalLength(), a = e.getPointAtLength(0), b = e.getPointAtLength(L); out.push([[a.x, a.y], [b.x, b.y]]); });
    return out;
  }); };
  var toMap = function (p) { return [M.c.x + (p[0] - M.x) / M.s, M.c.y + (p[1] - M.y) / M.s]; };
  var lineMap = async function () { var L = await snapLines(), m = await page.evaluate(function () { var e = document.querySelector('#m2-edit-layer'); var q = e && e.querySelector('.m2-ed-snapline'); if (!q) return null; var t = q.getScreenCTM(); return [t.a, t.b, t.c, t.d, t.e, t.f]; }); return !m ? [] : L.map(function (g) { return g.map(function (p) { return toMap([m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]]); }); }); };
  var side = function (p, A) { return (p[0] - M.c.x) * Math.sin(A) * -1 + (p[1] - M.c.y) * Math.cos(A); };   // across the radial line at angle A, signed
  var ap2 = Math.atan2((await mapC('p2'))[1] - M.c.y, (await mapC('p2'))[0] - M.c.x);
  // ATP left off the rings with Alt, at R0 + 54, half a radian round from the process
  await drag('atp', function () { return at(ap2 + 0.5, R0 + 54); }, true);
  var atp = await mapC('atp'), datp = Math.hypot(atp[0] - M.c.x, atp[1] - M.c.y);
  ok('10. ATP left off the rings with Alt (' + datp.toFixed(2) + ')', offRing(datp) && Math.abs(datp - R0 - 54) < 1, datp);
  // 11. ADP 2 off the radial line through the process's outgoing tip, near ATP's gap from the rail: on that line's crossing with the ring, the radial guide shown
  var tm = /<port id="p2\.2" x="([-\d.]+)" y="([-\d.]+)"/.exec(await edText()), tip = [+tm[1], +tm[2]], at2 = Math.atan2(tip[1] - M.c.y, tip[0] - M.c.x);
  var ln11 = null;
  await drag('adp', function () { return at(at2, R0 + 55, 2); }, false, false, async function () { ln11 = await lineMap(); });
  var adp = await mapC('adp'), dadp = Math.hypot(adp[0] - M.c.x, adp[1] - M.c.y), o11 = Math.abs(side(adp, at2));
  var rl11 = (ln11 || []).some(function (g) { return Math.abs(side(g[0], at2)) < 1 && Math.abs(side(g[1], at2)) < 1; });
  ok('11. ADP on the ring at R0 + 48 (' + dadp.toFixed(2) + '), on the radial line through its tip (' + o11.toFixed(2) + ' off), the radial guide shown (' + (ln11 || []).length + ' lines)', near(dadp, R0 + 48) && o11 < 0.3 && rl11, JSON.stringify([dadp, o11, ln11]));
  // 10b. ADP near ATP's mirror across the process's radial line: on the mirror line, on the ring nearest, the mirror guide shown
  var v10 = [atp[0] - M.c.x, atp[1] - M.c.y], al10 = v10[0] * Math.cos(ap2) + v10[1] * Math.sin(ap2), mirP = [M.c.x + 2 * al10 * Math.cos(ap2) - v10[0], M.c.y + 2 * al10 * Math.sin(ap2) - v10[1]];
  var ln10 = null;
  await drag('adp', function () { return scr([mirP[0] + 1, mirP[1] - 1]); }, false, false, async function () { ln10 = await lineMap(); });
  adp = await mapC('adp'); dadp = Math.hypot(adp[0] - M.c.x, adp[1] - M.c.y);
  var s10 = side(adp, ap2) + side(atp, ap2);
  ok('10b. ADP on ATP\'s mirror line (' + s10.toFixed(2) + ' off), on the ring at R0 + 48 (' + dadp.toFixed(2) + '), a guide shown (' + (ln10 || []).length + ' lines)', Math.abs(s10) < 0.3 && near(dadp, R0 + 48) && (ln10 || []).length > 0, JSON.stringify([s10, dadp, ln10]));
  // 19. Add circle with Snap on at a point off the grid: its centre on a grid point, its diameter in ring steps (16)
  await page.keyboard.press('Escape'); await settle(page, 300);
  var c19a = (await page.evaluate(function () { return window.m2EditCircles(); })).length;
  var sp19 = scr([M.c.x + R0 + 400 + 3.3, M.c.y + 5.7]);
  await page.mouse.click(sp19[0], sp19[1], { button: 'right' }); await settle(page, 600);
  var hasAdd = await page.evaluate(function () { return [].slice.call(document.querySelectorAll('.m2-cx button, .m2-cx [role="menuitem"]')).some(function (b) { return b.textContent.trim() === 'Add circle (experimental)'; }); });
  if (hasAdd) { await page.click('.m2-cx >> text="Add circle (experimental)"'); await settle(page, 1500); } else await page.keyboard.press('Escape');
  var L19 = await page.evaluate(function () { return window.m2EditCircles(); }), c19 = L19.length > c19a ? L19[L19.length - 1] : null;
  ok('19. Add circle with Snap on: its centre on a grid point, its diameter in whole ring steps of 16 (' + (c19 ? [c19.x, c19.y, 2 * c19.r].join(', ') : '-') + ')', c19 && c19.x % 8 === 0 && c19.y % 8 === 0 && (2 * c19.r) % 16 === 0 && 2 * c19.r >= 100, JSON.stringify([hasAdd, c19]));
  // 20. Settings' Look under Circle grid: Rings and Rays from the square grid (look 2 removed)
  await page.keyboard.press('Escape'); await settle(page, 300);
  if (await page.evaluate(function () { var cv = document.querySelector('#m2-ed-gridcv'); return !cv || cv.style.display === 'none'; })) { await page.click('#m2-ed-grid'); await settle(page, 500); }   // the grid shown again (off since 9)
  M = await where(); C = [M.x, M.y]; R0 = M.c.r;
  var lk = function () { return page.evaluate(function () { var f = document.getElementById('m2-set-clook'), g = document.getElementById('m2-set-cang'); return f ? [f.value, localStorage.getItem('atlas-circle-look'), f.closest('label').style.display !== 'none', g.closest('label').style.display !== 'none'] : null; }); };
  var setLook = async function (v) { await page.evaluate(function (v) { var f = document.getElementById('m2-set-clook'); f.value = v; f.dispatchEvent(new Event('change', { bubbles: true })); }, v); await settle(page, 800); };
  var lk0 = await lk();
  ok('20. Settings\' Look under Circle grid: Rings by default, Angle step shown', lk0 && lk0[0] === 'rings' && lk0[1] == null && lk0[2] && lk0[3], JSON.stringify(lk0));
  var opts = await page.evaluate(function () { var f = document.getElementById('m2-set-clook'); return f ? [].map.call(f.options, function (o) { return o.value; }) : null; });
  ok('20. Look offers Rings and Rays from the square grid, and nothing else (' + (opts || []).join(', ') + ')', opts && opts.join() === 'rings,rays', JSON.stringify(opts));
  var inkAt = function (P) { return page.evaluate(function (q) {   // the grid canvas's strongest alpha round each map point (3 by 3 pixels), -1 off the canvas
    var cv = document.querySelector('#m2-ed-gridcv'); if (!cv || cv.style.display === 'none') return null;
    var r = cv.getBoundingClientRect(), k = cv.width / r.width, c = cv.getContext('2d');
    return q.P.map(function (p) { var x = Math.round((q.x + (p[0] - q.cx) * q.z - r.left) * k), y = Math.round((q.y + (p[1] - q.cy) * q.z - r.top) * k); if (x < 2 || y < 2 || x > cv.width - 2 || y > cv.height - 2) return -1; var d = c.getImageData(x - 1, y - 1, 3, 3).data, m = 0; for (var j = 3; j < d.length; j += 4) m = Math.max(m, d[j]); return m; });
  }, { x: M.x, y: M.y, cx: M.c.x, cy: M.c.y, z: M.s, P: P }); };
  var Ro = R0 + 128, RS = 16;   // the band's edge (8 rings of 16, as 17)
  function phiOff2(u, p) { return Math.abs(Math.atan2(Math.sin(u - p), Math.cos(u - p))); }
  var ink = async function (P) { var v = await inkAt(P); return v ? mean(v.filter(function (x) { return x >= 0; })) : null; };
  var a22 = -Math.PI / 2 + (Math.round((1.95 + Math.PI / 2) / (Math.PI / 36)) + 0.5) * Math.PI / 36;   // lower left, clear of ATP and ADP (10, 11): halfway between two spokes of 5 degrees
  var re23 = /<glyph id="([^"]+)"[^>]*>(?:(?!<\/glyph>)[\s\S])*?<bbox x="([-\d.]+)" y="([-\d.]+)" w="([-\d.]+)" h="([-\d.]+)"/g;
  // 27-32. Settings' Look: Rays from the square grid (book/circle-grid-build3.html, step 7's Fig. 4 of book/circle-grid-zoned.html)
  if (lk0) await setLook('rays');
  var lk5 = await lk();
  ok('27. Rays from the square grid picked: kept in the browser, Angle step hidden', lk5 && lk5[0] === 'rays' && lk5[1] === 'rays' && lk5[2] && !lk5[3], JSON.stringify(lk5));
  await press('Control+z');
  var lk6 = await lk();
  ok('27. Cmd+Z: Rings again', lk6 && lk6[0] === 'rings' && lk6[1] == null, JSON.stringify(lk6));
  await press('Control+Shift+z');
  var lk7 = await lk();
  ok('27. Cmd+Shift+Z: Rays again', lk7 && lk7[0] === 'rays' && lk7[1] === 'rays', JSON.stringify(lk7));
  // the rays: from every crossing of the outer ring with a square line one ring step apart, straight toward the centre,
  // ending by order (the line's number from the axis): odd ones on the rail, 2 mod 4 two rings in, 4 mod 8 four rings
  // in, the rest six rings in or on the innermost ring (here 24), the axes at the centre
  var raysFor = function (Rc, Roc) { var o = [], inn3 = Rc - Math.floor((Rc - RS) / RS) * RS, depth = function (n) { if (!n) return 0; var k = 0; while (n % 2 === 0) { n /= 2; k++; } return Math.max(inn3, Rc - 2 * Math.min(k, 3) * RS); };
    for (var j26 = 0; RS * j26 < Roc * Math.SQRT1_2; j26++) [1, -1].forEach(function (sg) { if (!j26 && sg < 0) return; var x = sg * RS * j26, p = Math.atan2(-Math.sqrt(Roc * Roc - x * x), x); for (var k = 0; k < 4; k++) o.push({ a: p + k * Math.PI / 2, n: j26, r: depth(j26) }); });
    return o; };
  var rays = raysFor(R0, Ro);
  var rayOff = function (a, R) { return Math.min.apply(null, rays.filter(function (y) { return R == null || y.r <= R + 1e-6; }).map(function (y) { return Math.abs(Math.atan2(Math.sin(a - y.a), Math.cos(a - y.a))); })); };
  var mid = function (y) { var q = rays.filter(function (w) { return w !== y; }).sort(function (u, v) { return phiOff2(u.a, y.a) - phiOff2(v.a, y.a); })[0]; return y.a + Math.atan2(Math.sin(q.a - y.a), Math.cos(q.a - y.a)) / 2; };
  var pt = function (a, d) { return [M.c.x + d * Math.cos(a), M.c.y + d * Math.sin(a)]; };
  var r27 = Ro - 40, bOn = await ink(rays.map(function (y) { return pt(y.a, r27); })), bOff = await ink(rays.map(function (y) { return pt(mid(y), r27); }));
  ok('28. Rays: straight through the band toward the centre (ink ' + (bOn == null ? '-' : bOn.toFixed(1) + ' on the rays\' angles 40 inside the edge, ' + bOff.toFixed(1) + ' between') + ')', bOn != null && bOn > 1.5 * bOff + 4, JSON.stringify([bOn, bOff]));
  var odd = rays.filter(function (y) { return y.n % 2; }), two = rays.filter(function (y) { return y.n && y.n % 4 === 2; }), four = rays.filter(function (y) { return y.n && y.n % 8 === 4; });
  var iOdd = await ink(odd.map(function (y) { return pt(y.a, R0 - 8); })), iTwo = await ink(two.map(function (y) { return pt(y.a, R0 - 8); })), iTwo2 = await ink(two.map(function (y) { return pt(y.a, R0 - 40); })), iFour = await ink(four.map(function (y) { return pt(y.a, R0 - 40); }));
  ok('28. Rays end by order: the odd ones on the rail (ink 8 inside ' + (iOdd == null ? '-' : iOdd.toFixed(1)) + '), 2 mod 4 two rings in (' + (iTwo == null ? '-' : iTwo.toFixed(1) + ' 8 inside, ' + iTwo2.toFixed(1) + ' 40 inside') + '), 4 mod 8 further (' + (iFour == null ? '-' : iFour.toFixed(1)) + ' 40 inside)', iOdd != null && iOdd < 3 && iTwo > 8 && iTwo2 < 3 && iFour > 8, JSON.stringify([iOdd, iTwo, iTwo2, iFour]));
  var cAx3 = await ink([[M.c.x, M.c.y - 8], [M.c.x + 8, M.c.y], [M.c.x, M.c.y + 8], [M.c.x - 8, M.c.y]]), cDg3 = await ink([45, 135, 225, 315, 22.5, 67.5].map(function (d) { var t = d * Math.PI / 180; return [M.c.x + 8 * Math.cos(t), M.c.y + 8 * Math.sin(t)]; }));
  ok('28. Rays: the axes alone reach the centre (ink ' + (cAx3 == null ? '-' : cAx3.toFixed(1) + ' on the axes 8 from it, ' + cDg3.toFixed(1) + ' off them') + ')', cAx3 != null && cAx3 > 8 && cDg3 < 3, JSON.stringify([cAx3, cDg3]));
  // 29. snapping as Rings, on the rays: a node that follows the rings goes to its nearer ring where a ray that reaches it crosses
  await drag('mthfr', function () { return at(a22, R0 + 52); });
  var d28 = await dist('mthfr'), b28 = await angOf('mthfr');
  ok('29. Rays: MTHFR dropped in the band on the ring at R0 + 48 (' + d28.toFixed(2) + ') on a ray (' + (rayOff(b28) * d28).toFixed(3) + ' units off)', near(d28, R0 + 48) && rayOff(b28) * d28 < 0.05, JSON.stringify([d28, a22, b28]));
  await drag('mthfr', function () { return at(a22, R0 - 38); });
  var d28b = await dist('mthfr'), b28b = await angOf('mthfr');
  ok('29. Rays: MTHFR dropped inside on the ring at R0 - 32 (' + d28b.toFixed(2) + ') on a ray that reaches it (' + (rayOff(b28b, R0 - 32) * d28b).toFixed(3) + ' units off)', near(d28b, R0 - 32) && rayOff(b28b, R0 - 32) * d28b < 0.05, JSON.stringify([d28b, b28b]));
  // 30. MTR, joined to a member's process and to a process off the circle: near the outer ring, at a ray's start (on a
  // column or a row of the square grid); farther out, the square grid alone
  var bx29 = [], g29, me29 = null, t29 = await edText();
  re23.lastIndex = 0;
  while ((g29 = re23.exec(t29))) { var B9 = [+g29[2], +g29[3], +g29[4], +g29[5]]; if (g29[1] === 'mtr') me29 = B9; else bx29.push(B9); }
  var e29 = null, best29 = -1, m29 = await mapC('mtr'), a29m = Math.atan2(m29[1] - M.c.y, m29[0] - M.c.x);
  rays.forEach(function (y) {   // the ray start farthest from every level or upright guide another node offers
    var E = pt(y.a, Ro), g = Infinity;
    bx29.forEach(function (B) { [0, 1].forEach(function (k) { [B[k], B[k] + B[k + 2] / 2, B[k] + B[k + 2]].forEach(function (w) { [-1, 0, 1].forEach(function (h) { g = Math.min(g, Math.abs(E[k] + h * me29[k + 2] / 2 - w)); }); }); }); });
    if (g > best29) { best29 = g; e29 = E; }
  });
  var u29 = [(e29[0] - M.c.x) / Ro, (e29[1] - M.c.y) / Ro];
  await drag('mtr', function () { return scr([e29[0] + 3 * u29[0] - 2 * u29[1], e29[1] + 3 * u29[1] + 2 * u29[0]]); });
  var p29 = await mapC('mtr'), o29 = Math.hypot(p29[0] - e29[0], p29[1] - e29[1]), w29 = Math.abs(p29[0] - M.c.x) <= Math.abs(p29[1] - M.c.y) ? p29[0] - M.c.x : p29[1] - M.c.y;
  ok('30. Rays: MTR dropped 3 past the outer ring at a ray\'s start (' + o29.toFixed(3) + ' off), on a ' + (Math.abs(p29[0] - M.c.x) <= Math.abs(p29[1] - M.c.y) ? 'column' : 'row') + ' of the square grid (' + Math.abs(w29 - RS * Math.round(w29 / RS)).toFixed(3) + ' off)', o29 < 0.05 && Math.abs(w29 - RS * Math.round(w29 / RS)) < 0.05, JSON.stringify([p29, e29]));
  await drag('mtr', function () { return scr([e29[0] + 40 * u29[0] - 2 * u29[1], e29[1] + 40 * u29[1] + 2 * u29[0]]); });
  var p29b = await mapC('mtr'), d29b = Math.hypot(p29b[0] - M.c.x, p29b[1] - M.c.y);
  ok('30. Rays: MTR dropped 40 past the outer ring keeps to the square grid, off the ring (' + d29b.toFixed(2) + ' from the centre)', d29b > Ro + 20, JSON.stringify([p29b, d29b]));
  await drag('mtr', function () { return scr([e29[0] + 3 * u29[0] - 2 * u29[1], e29[1] + 3 * u29[1] + 2 * u29[0]]); }, false, true);
  var p29c = await mapC('mtr');
  ok('30. Rays: Shift held, MTR is not put on the ray\'s start (' + Math.hypot(p29c[0] - e29[0], p29c[1] - e29[1]).toFixed(2) + ' off)', Math.hypot(p29c[0] - e29[0], p29c[1] - e29[1]) > 0.5, JSON.stringify([p29c, e29]));
  // 31. a member slid along its circle stops at a ray on the rail
  var a30 = await angOf('thf'), s30 = rays.slice().sort(function (u, v) { return phiOff2(u.a, a30 + 0.12) - phiOff2(v.a, a30 + 0.12); })[0].a;
  await drag('thf', function () { return at(s30 + 0.8 * Math.PI / 180, R0); });
  var b30 = await angOf('thf'), d30 = await dist('thf');
  ok('31. Rays: THF slid on its circle stops at a ray on the rail (' + (rayOff(b30) * d30).toFixed(3) + ' units off, ' + ((b30 - a30) * 180 / Math.PI).toFixed(2) + ' degrees round)', rayOff(b30) * d30 < 0.1 && Math.abs(b30 - a30) > 0.05, JSON.stringify([a30, b30, s30]));
  await press('Control+z');
  // 32. Snap map to grid: MTHFR left off the rings with Alt put on its nearer ring where a ray crosses it
  await drag('mthfr', function () { return at(a22, R0 + 58); }, true);
  await page.click('#m2-ed-tidy-grid'); await settle(page, 3000);
  var d31 = await dist('mthfr'), b31 = await angOf('mthfr');
  ok('32. Rays: Snap map to grid puts MTHFR on the ring at R0 + 64 (' + d31.toFixed(2) + ') on a ray (' + (rayOff(b31) * d31).toFixed(3) + ' units off)', near(d31, R0 + 64) && rayOff(b31) * d31 < 0.05, JSON.stringify([d31, b31]));
  // 26. a circle wider than the band (radius 200, the band 120): no square grid inside it, in both looks
  var spokesFor = function (r) {   // Rings' spokes (every 5 degrees) and where each ends inside, as step 2's Fig. 47: 5 from where they are 8 apart, then 10, 30, the axes to the centre, each on the ring at or past it
    var o = [], up = function (x) { return Math.max(RS, r + Math.ceil((x - r) / RS - 1e-9) * RS); };
    var g = Math.max(8, 6 / M.s);   // as drawn: never closer than half a ring step, nor 6 px on screen
    for (var a = 0; a < 360; a += 5) o.push({ a: (a - 90) * Math.PI / 180, r: a % 90 === 0 ? 0 : up(g / ((a % 30 === 0 ? 30 : a % 10 === 0 ? 10 : 5) * Math.PI / 180)) });
    return o; };
  var inner = async function (sp, gap) {   // the share of points inside the circle, at about a tenth and half its radius, midway between two rings and clear of the spokes or rays sp ({ a, r: where it ends inside }; any point within 6 of one left out), with any ink
    M = await where(); C = [M.x, M.y];
    var r = M.c.r, P = [];
    sp = sp || [];
    for (var a = 0.5; a < 360; a += 1) [0.48, 0.1].forEach(function (f) { var t = a * Math.PI / 180, d = r - (Math.round((r - f * r - RS / 2) / RS) * RS + RS / 2); if (sp.some(function (l) { return l.r <= d + 6 && Math.abs(Math.atan2(Math.sin(t - l.a), Math.cos(t - l.a))) * d < (gap || 6); })) return; P.push([M.c.x + d * Math.cos(t), M.c.y + d * Math.sin(t)]); });
    var v = await inkAt(P); return v && P.length > 20 ? v.filter(function (x) { return x > 0; }).length / v.filter(function (x) { return x >= 0; }).length : null;
  };
  await page.keyboard.press('Escape'); await settle(page, 300);
  var mid26 = await page.evaluate(function () { var q = document.querySelector('#m2-img [data-e="r0"] path'), p = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM(); return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]; });
  await page.mouse.click(mid26[0], mid26[1]); await settle(page, 800);
  await page.fill('#m2-ed-cdiam', '400'); await page.press('#m2-ed-cdiam', 'Enter'); await settle(page, 1500);
  await page.keyboard.press('Escape'); await settle(page, 500);
  var c26 = await circNow(), in26g = await inner(c26 ? raysFor(c26.r, c26.r + 128) : []);
  if (lk0) await setLook('rings');
  var in26r = await inner(spokesFor(c26 ? c26.r : 200), 4 / M.s);
  var ring24 = await ink([15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345].map(function (a) { var t = (a - 90) * Math.PI / 180; return [M.c.x + 24 * Math.cos(t), M.c.y + 24 * Math.sin(t)]; }));
  ok('26. Rings on the circle of diameter 400: rings down to the centre, the innermost (24, 11 rings in) drawn (ink ' + (ring24 == null ? '-' : ring24.toFixed(1)) + ')', ring24 != null && ring24 > 8, JSON.stringify(ring24));
  ok('26. a circle of diameter ' + (c26 ? 2 * c26.r : '-') + ': no square grid inside it, Rays (ink at ' + (in26g == null ? '-' : (100 * in26g).toFixed(0)) + ' % of the points at a tenth and half its radius, between rings and rays) and Rings (' + (in26r == null ? '-' : (100 * in26r).toFixed(0)) + ' %)', c26 && c26.r === 200 && in26g != null && in26r != null && in26g < 0.05 && in26r < 0.05, JSON.stringify([c26 && c26.r, in26g, in26r]));
  var lk4 = await lk();
  ok('20. Rings picked again: the key gone, Angle step shown', lk4 && lk4[0] === 'rings' && lk4[1] == null && lk4[3], JSON.stringify(lk4));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
