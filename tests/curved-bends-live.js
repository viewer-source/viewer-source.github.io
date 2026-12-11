// Curved bends in the editor (create.js Bends, m2EditBendKind, m2EditCircle; core.js twinsOf, curveLine; sbgn_edit
// rekind, recurve, circle, bendsOut; yrender quadLine), on Testing Glycolysis SBGN-ML and the AsthmaMap mast cell GraphML
// of the test set:
//   1. a line with bend points selected: Bends offers Curved; chosen, the GraphML edge is a QuadCurveEdge (SBGN-ML: the
//      arc's drawing curve="0.0"), the line drawn along the curve (no rounded corners), Bends shows Curved; a click on
//      the curve away from its bend points' frame selects it;
//   2. the right-click on one of its bend points offers Make bend sharp: the point kept as a pair half a unit apart,
//      Bends shows Mixed, the selected line one square for the pair; the pair dragged moves as one point, the line drawn as its curve while dragged, where the drop draws it; the right-click then offers Make bend curved;
//   3. the right-click on the line offers Lay along a circle and Make bends sharp; Lay along a circle changes the line,
//      one undo step; undone to the start, the file as it was;
//   4. on an Activity Flow map in the SBGN AF view, a curved line's ends dragged on their nodes: the line and its head
//      while dragged where the drop draws them.
// Nothing is saved (no token). No script error.
//   node tests/curved-bends-live.js --data=<clone of the data repository> [base address] [viewer folder: its editor and renderers served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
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
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var gml = function () { return page.evaluate(function () { return window.m2EditNow().graphml || null; }); };
  // a map point on screen, by the drawing's own transform
  var toScreen = function (id, P) { return page.evaluate(function (a) {
    var g = document.querySelector('#m2-img [data-e="' + a[0] + '"]'), m = g.getScreenCTM();
    return [m.a * a[1][0] + m.c * a[1][1] + m.e, m.b * a[1][0] + m.d * a[1][1] + m.f]; }, [id, P]); };
  var pathOf = function (id) { return page.$eval('#m2-img [data-e="' + id + '"] path', function (p) { return p.getAttribute('d'); }); };
  var onCurve = function (id) { return page.evaluate(function (id) {   // a point a third along the drawn line, on screen
    var q = document.querySelector('#m2-img [data-e="' + id + '"] path'), pt = q.getPointAtLength(q.getTotalLength() * 0.4), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, id); };
  var menuAt = async function (p) { await page.mouse.click(p[0], p[1], { button: 'right' }); await page.waitForTimeout(400);
    return page.$$eval('.m2-cx button, .m2-cx .m2-cx-item', function (l) { return l.map(function (x) { return x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(); }); }); };
  var click = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await page.waitForTimeout(1500); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  var open = async function (ref) {
    var id = await OM.resolve(page, base, ref); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  };
  // the editor's GraphML of the line: its bend points (map units) and whether it is a curve
  var edgeOf = function (id) { return page.evaluate(function (id) {
    var n = window.m2EditNow(), d = new DOMParser().parseFromString(n.text, 'text/xml'), e = null;
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (x) { if (x.getAttribute('id') === id) e = x; });
    if (e) { var dr = e.getElementsByTagNameNS('*', 'drawing')[0];   // SBGN-ML: the arc's next points, its curve on the drawing
      return { quad: !!(dr && dr.getAttribute('curve') !== null), pts: Array.prototype.map.call(e.getElementsByTagNameNS('*', 'next'), function (q) { return [parseFloat(q.getAttribute('x')), parseFloat(q.getAttribute('y'))]; }) }; }
    Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (x) { if (x.getAttribute('id') === id) e = x; });
    if (!e) return null;
    return { quad: e.getElementsByTagNameNS('*', 'QuadCurveEdge').length > 0, pts: Array.prototype.map.call(e.getElementsByTagNameNS('*', 'Point'), function (q) { return [parseFloat(q.getAttribute('x')), parseFloat(q.getAttribute('y'))]; }) }; }, id); };
  var bendy = function (fmt) { return page.evaluate(function (fmt) {   // a drawn line with two or three bend points, wholly on screen
    var d = new DOMParser().parseFromString(window.m2EditNow().text, 'text/xml'), best = null;
    var els = fmt === 'sbgn' ? d.getElementsByTagNameNS('*', 'arc') : d.getElementsByTagNameNS('*', 'edge');
    Array.prototype.forEach.call(els, function (a) {
      var n = fmt === 'sbgn' ? a.getElementsByTagNameNS('*', 'next').length : a.getElementsByTagNameNS('*', 'Point').length, id = a.getAttribute('id'), g = document.querySelector('#m2-img [data-e="' + id + '"] path');
      if (!g || n < 1) return;
      var r = g.getBoundingClientRect();
      if (r.left > 380 && r.right < 1380 && r.top > 40 && r.bottom < 860 && r.width + r.height > 80 && (!best || (n >= 2) > (best[1] >= 2) || ((n >= 2) === (best[1] >= 2) && n < best[1]))) best = [id, n];
    });
    return best && best[0]; }, fmt); };

  for (var fmt of ['graphml', 'sbgn']) {
    var F = fmt === 'sbgn' ? 'SBGN-ML: ' : 'GraphML: ';
    await open(fmt === 'sbgn' ? 'testing-glycolysis-sbgn' : 'asthmamap-mast-cell-graphml');
    var t0 = await now(), L = await bendy(fmt);
    ok(F + 'a line with bend points found on screen', !!L);
    if (!L) continue;
    await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
    await page.mouse.click.apply(page.mouse, await onCurve(L)); await page.waitForTimeout(600);
    var opts = await page.$$eval('#m2-ed-bend option', function (l) { return l.filter(function (o) { return !o.hidden; }).map(function (o) { return o.value; }); });
    ok(F + 'Bends offers Curved', opts.indexOf('Curved') >= 0 && opts.indexOf('Mixed') < 0, JSON.stringify(opts));
    await page.selectOption('#m2-ed-bend', 'Curved'); await page.waitForTimeout(1800);
    var t1 = await now(), E1 = await edgeOf(L);
    ok(F + 'Curved written into the file', fmt === 'sbgn' ? new RegExp('id="' + L + '"[\\s\\S]*?<drawing [^>]*curve="0.0"').test(t1.split('<arc').filter(function (a) { return a.indexOf('id="' + L + '"') >= 0; })[0] || '') : E1 && E1.quad, fmt);
    var d1 = await pathOf(L);
    ok(F + 'drawn along the curve', !/Q/.test(d1) && (d1.match(/L/g) || []).length > 10, d1.slice(0, 80));
    ok(F + 'Bends shows Curved', (await page.inputValue('#m2-ed-bend')) === 'Curved');
    await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
    await page.mouse.click.apply(page.mouse, await onCurve(L)); await page.waitForTimeout(600);
    ok(F + 'a click on the curve selects the line', (await page.evaluate(function () { return document.querySelectorAll('#m2-ed-bend').length && !document.querySelector('#m2-ed-bend').closest('tr').hidden; })));
    var sq0 = await page.$$eval('rect.m2-ed-bend', function (l) { return l.length; });
    // 2. a bend point made sharp
    var P1 = E1.pts[0], sp = await toScreen(L, P1), m1 = await menuAt(sp);
    ok(F + 'bend point right-click: Make bend sharp', m1.indexOf('Make bend sharp') >= 0, JSON.stringify(m1));
    if (m1.indexOf('Make bend sharp') >= 0 && E1.pts.length < 2) { await click('Make bend sharp'); var E2 = await edgeOf(L);
      ok(F + 'its only bend point sharp: a plain line', E2 && !E2.quad && E2.pts.length === 1, JSON.stringify(E2)); await undo(); }
    else if (m1.indexOf('Make bend sharp') >= 0) {
      await click('Make bend sharp');
      var E2 = await edgeOf(L);
      ok(F + 'kept as two points half a unit apart', E2 && E2.quad && E2.pts.length === E1.pts.length + 1 && Math.hypot(E2.pts[1][0] - E2.pts[0][0], E2.pts[1][1] - E2.pts[0][1]) <= 1.01, JSON.stringify(E2 && E2.pts.slice(0, 2)));
      await page.mouse.click.apply(page.mouse, await onCurve(L)); await page.waitForTimeout(600);
      var mixed = await page.inputValue('#m2-ed-bend');
      ok(F + 'Bends shows Mixed', mixed === 'Mixed', mixed);
      var sp2 = await toScreen(L, P1);   // drag the pair: press on it (the line selected), move, release
      await page.mouse.click(sp2[0], sp2[1]); await page.waitForTimeout(400);
      await page.mouse.move(sp2[0], sp2[1]); await page.mouse.down(); await page.mouse.move(sp2[0] + 9, sp2[1] + 7, { steps: 4 }); await page.mouse.move(sp2[0] + 20, sp2[1] + 15, { steps: 6 });
      var lv = await page.evaluate(function (id) {   // the outline the editor draws, or the line redrawn by the renderer
        return Array.prototype.map.call(document.querySelectorAll('path.m2-ed-live, #m2-img [data-e="' + id + '"] path'), function (p) { return p.getAttribute('d'); }); }, L);
      ok(F + 'while dragged, the line drawn as its curve', lv.some(function (d) { return !/Q/.test(d) && (d.match(/L/g) || []).length > 10; }), JSON.stringify(lv.map(function (d) { return d.slice(0, 60); })));
      // the longest line of the drawing (the copy that follows the drag, or the line drawn after the drop), as points
      var longest = function (sel) { return page.evaluate(function (sel) {
        var best = [];
        document.querySelectorAll(sel).forEach(function (p) { var v = (p.getAttribute('d') || '').match(/-?[\d.]+(?:e-?\d+)?/g) || [], q = [];
          for (var i = 0; i + 1 < v.length; i += 2) q.push([+v[i], +v[i + 1]]); if (q.length > best.length) best = q; });
        return best; }, sel); };
      var during = await longest('.m2-ed-copy path');
      await page.mouse.up(); await page.waitForTimeout(1500);
      var after = await longest('#m2-img [data-e="' + L + '"] path');
      var off = function (P, Q) { var m = 0; P.forEach(function (p) { var b = Infinity; for (var i = 1; i < Q.length; i++) { var a = Q[i - 1], c = Q[i], dx = c[0] - a[0], dy = c[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0; b = Math.min(b, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } m = Math.max(m, b); }); return m; };
      ok(F + 'the line while dragged lies where the drop draws it (within 1.5 units)', during.length > 10 && after.length > 10 && off(during, after) < 1.5 && off(after, during) < 1.5, during.length + ' / ' + after.length + ' points, ' + (during.length && after.length ? off(during, after).toFixed(2) + ' and ' + off(after, during).toFixed(2) : ''));
      var E3 = await edgeOf(L), dA = [E3.pts[0][0] - E2.pts[0][0], E3.pts[0][1] - E2.pts[0][1]], dB = [E3.pts[1][0] - E2.pts[1][0], E3.pts[1][1] - E2.pts[1][1]];
      var sq1 = await page.$$eval('rect.m2-ed-bend', function (l) { return l.length; });
      // the pair, the part the keys move after the drag: its four small squares, the other points one square each
      ok(F + 'the pair marked once, as one bend point', sq0 > 0 && sq1 === sq0 - 1 + 4, sq0 + ' squares before, ' + sq1 + ' after');
      ok(F + 'the pair dragged moves as one point', Math.hypot(dA[0], dA[1]) > 3 && Math.abs(dA[0] - dB[0]) < 0.01 && Math.abs(dA[1] - dB[1]) < 0.01, JSON.stringify([dA, dB]));
      await page.keyboard.press('Escape');
      var m2 = await menuAt(await toScreen(L, [(E3.pts[0][0] + E3.pts[1][0]) / 2, (E3.pts[0][1] + E3.pts[1][1]) / 2]));
      ok(F + 'then offers Make bend curved', m2.indexOf('Make bend curved') >= 0, JSON.stringify(m2));
      await page.keyboard.press('Escape');
    }
    // 3. the line's right-click
    var m3 = await menuAt(await onCurve(L));
    ok(F + 'line right-click: Lay along a circle and Make bends sharp', m3.indexOf('Lay along a circle') >= 0 && m3.indexOf('Make bends sharp') >= 0, JSON.stringify(m3));
    if (m3.indexOf('Lay along a circle') >= 0) {
      var tb = await now();
      await click('Lay along a circle');
      var E4 = await edgeOf(L), ta = await now();
      ok(F + 'Lay along a circle: the line all Curve points', ta !== tb && E4.quad, JSON.stringify(E4 && E4.pts));
      await undo();
      ok(F + 'one undo step', (await now()) === tb);
    }
    for (var u = 0; u < 6 && (await now()) !== t0; u++) await undo();
    ok(F + 'undone to the start: the file as it was', (await now()) === t0);
  }
  // 4. on an Activity Flow map in the SBGN AF view (its lines drawn as copies that follow the drag, live.js followCurve):
  // a curved line's end dragged from its node's centre to near its side, the line and its head while dragged where the
  // drop draws them (was: the line stopping short of the node, the head turned on the control polygon's last segment).
  // Within 5 units of the drawing, not 1.5: the curve while dragged is the one at rest stretched to its new cuts, so a
  // piece that changes its shape much can sit a few units off the drop's
  await open('pd2af-n024-glycolysis-alt-af');
  await page.click('button[role=radio][data-look="sbgn"]'); await page.waitForTimeout(2500);
  var A0 = await now(), LA = await bendy('sbgn');
  if (!LA) {   // none has bend points: the longest line on screen given one, grabbed at its middle and dragged aside
    var lg = await page.evaluate(function () { var best = null, d = new DOMParser().parseFromString(window.m2EditNow().text, 'text/xml'), ends = {};
      Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (a) { ends[a.getAttribute('id')] = [a.getAttribute('source'), a.getAttribute('target')]; });
      document.querySelectorAll('#m2-img [data-e]').forEach(function (g) { var p = g.querySelector('path'), E = ends[g.getAttribute('data-e')];   // between two nodes drawn on their own (no gate, no port)
        if (!p || !E || E.some(function (n) { return !document.querySelector('#m2-img [data-n="' + n + '"]'); })) return; var r = p.getBoundingClientRect(), L = p.getTotalLength();
        if (r.left > 380 && r.right < 1300 && r.top > 80 && r.bottom < 820 && (!best || L > best[1])) { var q = p.getPointAtLength(L / 2), m = p.getScreenCTM(); best = [g.getAttribute('data-e'), L, m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; } });
      return best; });
    if (lg) {
      await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
      await page.mouse.click(lg[2], lg[3]); await page.waitForTimeout(500);
      await page.mouse.move(lg[2], lg[3]); await page.mouse.down(); await page.mouse.move(lg[2] + 25, lg[3] - 25, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1500);
      var Eg = await edgeOf(lg[0]); if (Eg && Eg.pts.length) LA = lg[0];
    }
  }
  ok('AF: a line with bend points found on screen', !!LA);
  if (LA) {
    await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
    await page.mouse.click.apply(page.mouse, await onCurve(LA)); await page.waitForTimeout(600);
    await page.selectOption('#m2-ed-bend', 'Curved'); await page.waitForTimeout(1800);
    var pointsOf = function (sel) { return page.evaluate(function (sel) {   // every point of the line's path and heads
      var q = [];
      document.querySelectorAll(sel).forEach(function (p) { var v = (p.getAttribute('d') || p.getAttribute('points') || '').match(/-?[\d.]+(?:e-?\d+)?/g) || [];
        for (var i = 0; i + 1 < v.length; i += 2) q.push([+v[i], +v[i + 1]]); });
      return q; }, sel); };
    for (var end of ['source', 'target']) {
      var nid = await page.evaluate(function (a) { var d = new DOMParser().parseFromString(window.m2EditNow().text, 'text/xml'), r = null;
        Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (x) { if (x.getAttribute('id') === a[0]) r = x.getAttribute(a[1]); }); return r; }, [LA, end]);
      var nb = await page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!g) return null; var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, nid);
      if (!nb) { ok('AF: the ' + end + ' node drawn', false, nid); continue; }
      if (nb[2] < 80) {   // zoomed in on the node, as a person does to place an end
        await page.mouse.move(nb[0] + nb[2] / 2, nb[1] + nb[3] / 2); await page.keyboard.down('Control');
        for (var zi = 0; zi < 6; zi++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(150); }
        await page.keyboard.up('Control'); await page.waitForTimeout(1500);
        nb = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, nid);
      }
      await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
      await page.mouse.click.apply(page.mouse, await onCurve(LA)); await page.waitForTimeout(600);
      // the end's square: the small mark nearest the drawn line's end (the line is cut at the outline, before a head)
      var c0 = await page.evaluate(function (a) {
        var p = document.querySelector('#m2-img [data-e="' + a[0] + '"] path'), m = p.getScreenCTM(), L = p.getTotalLength(), q = p.getPointAtLength(a[1] === 'source' ? 0 : L), x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f, best = null;
        document.querySelectorAll('rect').forEach(function (r) { var b = r.getBoundingClientRect(), d = Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y);
          if (b.width > 0 && b.width < 14 && d < 45 && (!best || d < best[2])) best = [b.left + b.width / 2, b.top + b.height / 2, d]; });
        return best; }, [LA, end]);
      if (!c0) { ok('AF: the ' + end + ' end\'s square found', false); continue; }
      var t0a = await now();
      await page.mouse.move(c0[0], c0[1]); await page.mouse.down();
      var cy = Math.max(nb[1] + 4, Math.min(nb[1] + nb[3] - 4, c0[1]));   // along the node, to near its left side, inside it
      await page.mouse.move((c0[0] + nb[0] + 6) / 2, cy, { steps: 4 }); await page.mouse.move(nb[0] + 6, cy, { steps: 4 }); await page.waitForTimeout(300);
      var duringA = await pointsOf('.m2-ed-copy path, .m2-ed-copy polygon');
      await page.mouse.up(); await page.waitForTimeout(1500);
      var afterA = await pointsOf('#m2-img [data-e="' + LA + '"] path, #m2-img [data-e="' + LA + '"] polygon');
      var near = function (P, Q) { var m = 0; P.forEach(function (p) { var b = Infinity; Q.forEach(function (q) { b = Math.min(b, Math.hypot(p[0] - q[0], p[1] - q[1])); }); m = Math.max(m, b); }); return m; };
      var moved = (await now()) !== t0a;
      ok('AF: the ' + end + ' end dragged on its node, drawn while dragged where the drop draws it (within 5 units of the drawing; before this, 18 to 100 off)', moved && duringA.length > 10 && afterA.length > 10 && near(duringA, afterA) < 5 && near(afterA, duringA) < 5,
        'moved ' + moved + ', ' + duringA.length + ' / ' + afterA.length + ' points' + (duringA.length && afterA.length ? ', ' + near(duringA, afterA).toFixed(2) + ' and ' + near(afterA, duringA).toFixed(2) : ''));
    }
    for (var ua = 0; ua < 6 && (await now()) !== A0; ua++) { await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); }
    ok('AF: undone to the start: the file as it was', (await now()) === A0);
  }
  ok('no script error', !errs.length, errs.join(' / '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
