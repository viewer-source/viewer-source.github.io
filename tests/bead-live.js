// A process on its line (Settings, Proposed extensions, Process on its line; core.js m2EditTurn, beadSlide, beadIds; sbgn_edit beadOn, beadOff,
// beadsFit, beadsOut; yrender turn), on Testing Glycolysis SBGN-ML and the AsthmaMap mast cell GraphML of the test set:
//   1. Process on its line unticked: the right-click on a process with one line in and one out offers Turn process, no Put on line;
//   2. ticked (Settings, Proposed extensions): Put on line offered; chosen, the process stands on the straight line between its two
//      neighbours, turned with it (SBGN-ML: its glyph's drawing bead="..."; GraphML: the style property, its two lines
//      ending on its level box's outline), one undo step;
//   3. the process dragged across its line: it stays on the line, between its ends;
//   4. the node at its line's start moved: the process keeps its place along the line, still on it;
//   3b. selected, its eight handles turned with its square;
//   5. the right-click on it offers Take off line, no Turn process; chosen, the bead is gone;
//   6. undone to the start: the file as it was.
// Nothing is saved (no token). No script error.
//   node tests/bead-live.js [base address] [viewer folder: its editor, renderers and page served in place of the site's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page;
  var start = async function (exp) {
    page = await b.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = require('./editor-now.js')(local);
      await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
      await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
      await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
      var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
      var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {   // the working tree's page: its hunks applied to the page served
        var o = [], n = [];
        h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
        return [o.join('\n'), n.join('\n')]; });
      var tick = (fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8').match(/<div class="m2-set-nrow"><label[^>]*><input type="checkbox" id="m2-set-bead">.*?<\/div><div class="m2-set-nrow"><label[^>]*><input type="checkbox" id="m2-set-ring">.*?<\/div>(?=<p class="m2-set-padk")/) || [''])[0];   // Proposed extensions' two rows
      await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text();
        hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
        if (t.indexOf('id="m2-set-bead"') < 0 && tick) t = t.replace('<p class="m2-set-padk" title="When editing starts on a CellDesigner map">', function (m) { return tick + m; });   // the Settings line as Jekyll gave it, which no hunk of the source matches
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
    }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function (exp) { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-proposed-bead', exp ? 'on' : 'off'); }, exp);
    await page.reload({ waitUntil: 'load' });   // the settings as the page reads them on opening
  };
  var open = async function (ref) {
    var id = await OM.resolve(page, base, ref); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  // the map as GraphML (an SBGN-ML file read as the editor reads it), for sbgn_edit's own measures
  var G = function () { return page.evaluate(function () { var s = window.m2EditState(), t = null; Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k].text === 'string') t = s[k].text; }); return t; }); };
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await page.waitForTimeout(400);
    if (process.env.SHOT) await page.screenshot({ path: path.join(require('os').tmpdir(), 'bead-menu-' + Date.now() + '.png') });
    return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return [x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(), x.disabled]; }); }); };
  var has = function (m, label) { return m.some(function (q) { return q[0] === label && !q[1]; }); };
  var click = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await page.waitForTimeout(1500); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  // a node's centre in map units, from the GraphML, and on screen by the drawing's transform
  var centre = function (g, id) { return page.evaluate(function (a) {
    var d = new DOMParser().parseFromString(a[0], 'text/xml'), r = null;
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') === a[1]) r = n.getElementsByTagNameNS('*', 'Geometry')[0]; });
    return r ? [parseFloat(r.getAttribute('x')) + parseFloat(r.getAttribute('width')) / 2, parseFloat(r.getAttribute('y')) + parseFloat(r.getAttribute('height')) / 2] : null; }, [g, id]); };
  var toScreen = function (P) { return page.evaluate(function (P) {
    var g = document.querySelector('#m2-img [data-e]') || document.querySelector('#m2-img [data-n]'), m = g.getScreenCTM();   // as the drawing places its lines
    return [m.a * P[0] + m.c * P[1] + m.e, m.b * P[0] + m.d * P[1] + m.f]; }, P); };
  // a process with one line in and one out, wholly on screen, whose line is long enough to slide on: [id, kin, kout]
  var pick = function () { return page.evaluate(function () {
    var SE = window.sbgn_edit, s = window.m2EditState(), g = null; Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k].text === 'string') g = s[k].text; });
    var d = new DOMParser().parseFromString(g, 'text/xml'), best = null;
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) {
      var id = n.getAttribute('id'), pr = SE.beadPair(g, id, []);
      if (!pr || best) return;
      var r = SE.beadRail(SE.beadOn(g, id, pr.kin, pr.kout), id), el = document.querySelector('#m2-img [data-n="' + id + '"]');
      if (!r || !el || Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) < 30) return;
      var bb = el.getBoundingClientRect();
      if (bb.left > 420 && bb.right < 1050 && bb.top > 150 && bb.bottom < 750 && bb.width > 6) best = [id, pr.kin, pr.kout];
    });
    return best; }); };
  var drawn = function (id) { return page.evaluate(function (id) { var e = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!e) return null; var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };   // a node's middle as drawn on screen
  var rail = function (g, id) { return page.evaluate(function (a) { return window.sbgn_edit.beadRail(a[0], a[1]); }, [g, id]); };
  var off = function (r, c) { var ab = [r.b[0] - r.a[0], r.b[1] - r.a[1]], L = Math.hypot(ab[0], ab[1]); return Math.abs((c[0] - r.a[0]) * ab[1] - (c[1] - r.a[1]) * ab[0]) / L; };
  // a GraphML bead's two lines end where they meet its level box's outline (book/process-on-line-3.html, GraphML): the
  // ends' distances from its centre against the outline along their direction (why: the ends and the outline instead)
  var onOutline = function (g, id, kin, kout, why) {
    var X = require('@xmldom/xmldom'), d = new X.DOMParser().parseFromString(g, 'text/xml'), B = null, E = [];
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') === id) { var q = n.getElementsByTagNameNS('*', 'Geometry')[0]; B = [+q.getAttribute('width'), +q.getAttribute('height')]; } });
    Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) {
      if (e.getAttribute('id') !== kin && e.getAttribute('id') !== kout) return;
      var p = e.getElementsByTagNameNS('*', 'Path')[0], o = e.getAttribute('target') === id ? [+p.getAttribute('tx'), +p.getAttribute('ty')] : [+p.getAttribute('sx'), +p.getAttribute('sy')], L = Math.hypot(o[0], o[1]);
      var R = L ? Math.min(Math.abs(o[0]) > 1e-9 ? B[0] / 2 * L / Math.abs(o[0]) : Infinity, Math.abs(o[1]) > 1e-9 ? B[1] / 2 * L / Math.abs(o[1]) : Infinity) : 0;
      E.push([L, R]);
    });
    return why ? E : E.length === 2 && E.every(function (q) { return q[0] > 0.5 && Math.abs(q[0] - q[1]) < 0.05; });
  };
  var along = function (r, c) { var ab = [r.b[0] - r.a[0], r.b[1] - r.a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1]; return ((c[0] - r.a[0]) * ab[0] + (c[1] - r.a[1]) * ab[1]) / L2; };

  for (var fmt of ['sbgn', 'graphml']) {
    var F = fmt === 'sbgn' ? 'SBGN-ML: ' : 'GraphML: ', ref = fmt === 'sbgn' ? 'testing-glycolysis-sbgn' : 'asthmamap-mast-cell-graphml';
    await start(false); await open(ref);
    var P = await pick();
    ok(F + 'a process with one line in and one out found on screen', !!P);
    if (!P) { await page.close(); continue; }
    var g0 = await G(), c0 = await centre(g0, P[0]), m = await menuAt(await drawn(P[0]));
    ok(F + 'Process on its line unticked: Turn process offered, no Put on line', has(m, 'Turn process') && !m.some(function (q) { return q[0] === 'Put on line'; }), JSON.stringify(m));
    await page.close();

    await start(true); await open(ref);
    ok(F + 'Settings: Process on its line ticked', await page.evaluate(function () { var c = document.getElementById('m2-set-bead'); return !!(c && c.checked); }));
    var t0 = await now(); g0 = await G(); c0 = await centre(g0, P[0]);
    m = await menuAt(await drawn(P[0]));
    ok(F + 'Put on line offered', has(m, 'Put on line'), JSON.stringify(m));
    await click('Put on line');
    var t1 = await now(), g1 = await G(), r1 = await rail(g1, P[0]), c1 = await centre(g1, P[0]);
    var dc = await drawn(P[0]);   // the bead as drawn, for a look (not checked)
    if (dc) await page.screenshot({ path: path.join(require('os').tmpdir(), 'bead-on-' + fmt + '.png'), clip: { x: dc[0] - 90, y: dc[1] - 60, width: 180, height: 120 } });
    ok(F + 'the bead is in the file', fmt === 'sbgn' ? /bead="[^"]+"/.test(t1) : /style\.bead/.test(t1));
    if (fmt === 'graphml') ok(F + 'its two lines end on its level box\'s outline (yEd draws no antennas)', onOutline(g1, P[0], P[1], P[2]), JSON.stringify([P, onOutline(g1, P[0], P[1], P[2], true)]));
    ok(F + 'the process on its straight line, between its ends', !!r1 && off(r1, c1) < 0.6 && along(r1, c1) > -0.01 && along(r1, c1) < 1.01, r1 && off(r1, c1) + ' ' + along(r1, c1));

    // dragged across its line: stays on it
    var s1 = await toScreen(c1), dn = r1 ? [-(r1.b[1] - r1.a[1]), r1.b[0] - r1.a[0]] : [0, 1], dl = Math.hypot(dn[0], dn[1]);
    await page.keyboard.press('Escape');
    await page.mouse.click(s1[0], s1[1]); await page.waitForTimeout(300);
    await page.mouse.move(s1[0], s1[1]); await page.mouse.down();
    for (var k = 1; k <= 6; k++) await page.mouse.move(s1[0] + 6 * k * dn[0] / dl + 3 * k, s1[1] + 6 * k * dn[1] / dl);
    await page.mouse.up(); await page.waitForTimeout(1800);
    var g2 = await G(), c2 = await centre(g2, P[0]), r2 = await rail(g2, P[0]);
    ok(F + 'dragged across its line: still on it, between its ends', !!r2 && off(r2, c2) < 0.6 && along(r2, c2) > -0.01 && along(r2, c2) < 1.01, r2 && off(r2, c2) + ' ' + along(r2, c2));
    ok(F + 'still a bead after the drag', /style\.bead/.test(g2));
    // selected, its eight handles turned with its square (the rail's angle, a half turn aside)
    var hz = await page.evaluate(function () { var h = document.querySelectorAll('.m2-ed-handle'), g = h.length && h[0].parentNode, m = g && /rotate\(([-\d.]+)/.exec(g.getAttribute('transform') || ''); return [h.length, m ? +m[1] : 0]; });
    var ra = r2 ? Math.atan2(r2.b[1] - r2.a[1], r2.b[0] - r2.a[0]) * 180 / Math.PI : 0, dA = Math.abs(((hz[1] - ra) % 180 + 270) % 180 - 90);
    ok(F + 'selected: eight handles, turned with it', hz[0] === 8 && dA < 1, JSON.stringify(hz) + ' rail ' + ra.toFixed(1));

    // the node at its line's start moved: still on the line, at the same place along it
    var f2 = r2 ? along(r2, c2) : 0, src = await page.evaluate(function (a) {   // the far node of the line in
      var d = new DOMParser().parseFromString(a[0], 'text/xml'), r = null;
      Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) { if (e.getAttribute('id') === a[1]) r = e.getAttribute('source') === a[2] ? e.getAttribute('target') : e.getAttribute('source'); });
      return r; }, [g2, P[1], P[0]]);
    var cs = src && await centre(g2, src);
    if (cs) {
      var ss = await toScreen(cs);
      await page.keyboard.press('Escape');
      await page.mouse.click(ss[0], ss[1]); await page.waitForTimeout(300);
      await page.mouse.move(ss[0], ss[1]); await page.mouse.down();
      for (k = 1; k <= 5; k++) await page.mouse.move(ss[0] - 5 * k, ss[1] + 8 * k);
      await page.mouse.up(); await page.waitForTimeout(1800);
      var g3 = await G(), c3 = await centre(g3, P[0]), r3 = await rail(g3, P[0]);
      ok(F + 'its line\'s start moved: the process still on the line', !!r3 && off(r3, c3) < 0.6, r3 && off(r3, c3));
      if (fmt === 'graphml') ok(F + 'after its line\'s start moved: its lines still end on the outline', onOutline(g3, P[0], P[1], P[2]));
      ok(F + 'and at the same place along it', !!r3 && Math.abs(along(r3, c3) - f2) < 0.02, r3 && along(r3, c3) + ' was ' + f2);
    } else ok(F + 'the node at the line\'s start found', false);

    var c4 = await centre(await G(), P[0]);
    m = await menuAt(await drawn(P[0]));
    ok(F + 'on the bead: Take off line offered, no Turn process', has(m, 'Take off line') && !m.some(function (q) { return q[0] === 'Turn process'; }), JSON.stringify(m));
    await click('Take off line');
    var g5 = await G();
    ok(F + 'taken off: no bead left', !/style\.bead/.test(g5) && !/bead="/.test(await now()));
    for (k = 0; k < 6 && (await now()) !== t0; k++) await undo();
    ok(F + 'undone to the start: the file as it was', (await now()) === t0);
    await page.screenshot({ path: path.join(require('os').tmpdir(), 'bead-live-' + fmt + '.png') });
    await page.close();
  }
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
