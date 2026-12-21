// The bead on CellDesigner maps (Process on its line, experimental, every CellDesigner map read with its holds; notes/process-on-line/cd-hold.md; cdcreate.js cdSlideDown,
// celldesigner.js cdHo, cd_edit's holds), on the AsthmaMap mast cell CellDesigner map of the test set, reaction re105
// (its square held off the middle of its straight run by one edit point):
//   2. the hold's point is not in the GraphML (no handle); the square dragged to 0.7 of its run: the file holds
//      it there (within 0.03 of the run) by one edit point; one undo step brings the file back;
//   3. selected by its line after the square, dragged to the middle: no edit point on the run;
//   4. no right-click Add bend point on the run;
//   5. during each slide the square, lit, is drawn under the pointer (its lines drawn live), not only after the drop;
//   6. the arrow keys slide it along its run (1, Shift 10), keys in a row one undo step, an arrow across it moves nothing;
//   7. Select all of this kind on its right-click selects every reaction of its type.
// Nothing is saved (no token). No script error.
//   node tests/cd-hold-live.js [base address] [viewer folder: its editor, renderers and page served in place of the site's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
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
      await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text();
        hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
    }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function (exp) { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full');  }, exp);
    await page.reload({ waitUntil: 'load' });   // the settings as the page reads them on opening
  };
  var open = async function (ref) {
    var id = await OM.resolve(page, base, ref); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; }, null, { timeout: 60000 }); await settle(page, 2500);
  };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  // the map as GraphML (an SBGN-ML file read as the editor reads it), for sbgn_edit's own measures
  var G = function () { return page.evaluate(function () { var s = window.m2EditState(), t = null; Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k].text === 'string') t = s[k].text; }); return t; }); };
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 400);
    if (process.env.SHOT) await page.screenshot({ path: path.join(require('os').tmpdir(), 'bead-menu-' + Date.now() + '.png') });
    return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return [x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(), x.disabled]; }); }); };
  var has = function (m, label) { return m.some(function (q) { return q[0] === label && !q[1]; }); };
  var click = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await settle(page, 1500); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  // a node's centre in map units, from the GraphML, and on screen by the drawing's transform
  var centre = function (g, id) { return page.evaluate(function (a) {
    var d = new DOMParser().parseFromString(a[0], 'text/xml'), r = null;
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') === a[1]) r = n.getElementsByTagNameNS('*', 'Geometry')[0]; });
    return r ? [parseFloat(r.getAttribute('x')) + parseFloat(r.getAttribute('width')) / 2, parseFloat(r.getAttribute('y')) + parseFloat(r.getAttribute('height')) / 2] : null; }, [g, id]); };
  var toScreen = function (P) { return page.evaluate(function (P) {
    var g = document.querySelector('#m2-img [data-e]') || document.querySelector('#m2-img [data-n]'), m = g.getScreenCTM();   // as the drawing places its lines
    return [m.a * P[0] + m.c * P[1] + m.e, m.b * P[0] + m.d * P[1] + m.f]; }, P); };
  var ed = require('../renderers/converter/cd_edit.js'), DP = require('@xmldom/xmldom').DOMParser;
  var R = function (t) {   // re105 as cd_edit reads it: its run's ends, its square's fraction of the run, its main line's edit points
    var d = ed.drawing(t, { DOMParser: DP }), all = d.model.getElementsByTagName('reaction'), r = null;
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute('id') === RID) r = ed.lines(d, all[i]);
    var A = r.line[r.run[0]], B = r.line[r.run[1]], D = [B[0] - A[0], B[1] - A[1]], L2 = D[0] * D[0] + D[1] * D[1];
    return { A: A, B: B, f: ((r.sq[0] - A[0]) * D[0] + (r.sq[1] - A[1]) * D[1]) / L2, n: r.bends.length, held: r.run[1] - r.run[0] - 1, sq: r.sq };
  };
  var pts = function (g, eid) { var m = new RegExp('<edge id="' + eid.replace(/[|]/g, '\\|') + '"[\\s\\S]*?</edge>').exec(g); return m ? (m[0].match(/<y:Point /g) || []).length : -1; };
  var at = function (r, f) { return [r.A[0] + f * (r.B[0] - r.A[0]), r.A[1] + f * (r.B[1] - r.A[1])]; };
  var slide = async function (from, to, by) {   // the reaction selected by a click on its square (by: on that point of its line), then the square dragged
    await page.keyboard.press('Escape');
    by = by || from; await page.mouse.click(by[0], by[1]); await settle(page, 400);
    await page.mouse.move(from[0], from[1]); await page.mouse.down();
    var mid = null;
    for (var k = 1; k <= 8; k++) {
      await page.mouse.move(from[0] + (to[0] - from[0]) * k / 8, from[1] + (to[1] - from[1]) * k / 8);
      if (k === 6) { await settle(page, 200); mid = await page.evaluate(function () {   // the lit square drawn during the drag
        var r = document.querySelector('#m2-img .m2-ed-copy.m2-ed-blue rect'); if (!r) return null; var b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }); }
    }
    await page.mouse.up(); await settle(page, 2500);
    return { mid: mid, want: [from[0] + (to[0] - from[0]) * 6 / 8, from[1] + (to[1] - from[1]) * 6 / 8] };
  };
  var follows = function (m) { return !!m.mid && Math.hypot(m.mid[0] - m.want[0], m.mid[1] - m.want[1]) < 4; };
  var undo = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var RID = 're105', ref = 'asthmamap-mast-cell-celldesigner';

  var t0, r0, g0, s0;
  await start(true); await open(ref);
  t0 = await now(); r0 = R(t0); g0 = await G();
  ok('the hold\'s point left out of the GraphML', pts(g0, RID + '|a') + pts(g0, RID + '|b') === r0.n - r0.held, pts(g0, RID + '|a') + ' ' + pts(g0, RID + '|b'));
  s0 = await toScreen(r0.sq);
  var m1 = await slide(s0, await toScreen(at(r0, 0.7)));
  ok('during the slide the lit square follows the pointer', follows(m1), JSON.stringify(m1));
  var t1 = await now(), r1 = R(t1);
  ok('slid to 0.7: the file holds the square there', Math.abs(r1.f - 0.7) < 0.03, r1.f);
  ok('slid to 0.7: one edit point holds it', r1.held === 1, JSON.stringify(r1));
  var gl = await G();
  ok('the hold still out of the GraphML after the slide', pts(gl, RID + '|a') + pts(gl, RID + '|b') === r1.n - r1.held);
  var m2 = await slide(await toScreen(r1.sq), await toScreen(at(r1, 0.5)), await toScreen(at(r1, 0.9)));   // selected by its line after the square
  ok('selected by its line: the lit square follows too', follows(m2), JSON.stringify(m2));
  var t2 = await now(), r2 = R(t2);
  ok('slid to the middle: no edit point on the run', r2.held === 0 && Math.abs(r2.f - 0.5) < 0.01, JSON.stringify(r2));
  await page.keyboard.press('Escape');
  await page.mouse.click((await toScreen(at(r2, 0.3)))[0], (await toScreen(at(r2, 0.3)))[1], { button: 'right' }); await settle(page, 400);
  var m = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); });
  ok('no Add bend point on the run', m.length > 0 && !m.some(function (x) { return /^Add bend point/.test(x); }), JSON.stringify(m));
  await page.keyboard.press('Escape');
  await undo();
  var tu = await now(); ok('undo: back to the slide to 0.7', tu === t1, tu === t0 ? 'the first file' : tu === t2 ? 'unchanged' : JSON.stringify(R(tu)));
  await undo();
  ok('undo: the file as it was', (await now()) === t0);
  // 6. the arrow keys on the reaction selected by its square: the square slides along its run (1, Shift 10), keys in a
  //    row one undo step, an arrow across the run moves nothing, never the next map
  var len = Math.hypot(r0.B[0] - r0.A[0], r0.B[1] - r0.A[1]), U = [(r0.B[0] - r0.A[0]) / len, (r0.B[1] - r0.A[1]) / len];
  var keysBy = [['ArrowRight', [1, 0]], ['ArrowLeft', [-1, 0]], ['ArrowDown', [0, 1]], ['ArrowUp', [0, -1]]].map(function (q) { return [q[0], q[1][0] * U[0] + q[1][1] * U[1]]; });
  var fw = keysBy.slice().sort(function (a, b2) { return b2[1] - a[1]; })[0], bw = keysBy.slice().sort(function (a, b2) { return a[1] - b2[1]; })[0];
  var way = r0.f < 0.5 ? fw : bw, sgn = way[1] > 0 ? 1 : -1;   // towards the run's middle and past it
  var hash0 = await page.evaluate(function () { return location.hash; });
  await page.keyboard.press('Escape'); s0 = await toScreen(r0.sq); await page.mouse.click(s0[0], s0[1]); await settle(page, 400);
  await page.keyboard.press('Shift+' + way[0]); await settle(page, 150); await page.keyboard.press('Shift+' + way[0]); await settle(page, 150); await page.keyboard.press(way[0]); await settle(page, 2500);
  var tk = await now(), rk = R(tk), moved = (rk.f - r0.f) * len * sgn, mid = Math.abs(r0.f - 0.5) * len;
  ok('arrow keys: the square slid along its run by 21 (two Shift steps and one)', mid > 30 ? Math.abs(moved - 21) < 4.5 : moved > 0, moved.toFixed(2) + ' from ' + (r0.f * len).toFixed(1) + ' of ' + len.toFixed(1));
  ok('arrow keys: the same map', (await page.evaluate(function () { return location.hash; })) === hash0);
  var across = keysBy.slice().sort(function (a, b2) { return Math.abs(a[1]) - Math.abs(b2[1]); })[0];
  if (Math.abs(across[1]) < 0.3) { await page.keyboard.press(across[0]); await settle(page, 1500); ok('an arrow across the run moves nothing', (await now()) === tk); }
  await undo();
  ok('keys in a row: one undo step back to the file as it was', (await now()) === t0, JSON.stringify(R(await now())));
  // 7. Select all of this kind on the square's right-click: every reaction of its type selected by its main lines
  var types = {}; (t0.match(/<reaction [^>]*id="[^"]+"[\s\S]*?<celldesigner:reactionType>[^<]+</g) || []).forEach(function (x) { types[/\sid="([^"]+)"/.exec(x)[1]] = /<celldesigner:reactionType>([^<]+)</.exec(x)[1]; });
  var want = Object.keys(types).filter(function (k) { return types[k] === types[RID]; }).sort();
  var mk = await menuAt(await toScreen(r0.sq));
  ok('the square\'s right-click has Select all of this kind', has(mk, 'Select all of this kind'), JSON.stringify(mk));
  if (has(mk, 'Select all of this kind')) {
    await click('Select all of this kind');
    var gotE = await page.evaluate(function () { return window.m2EditSelE(); }), gotR = {};
    gotE.forEach(function (id) { var m = /^(.*)\|(a|b)$/.exec(id); if (m) gotR[m[1]] = 1; });
    ok('Select all of this kind: every ' + types[RID] + ' (' + want.length + '), by main lines only', JSON.stringify(Object.keys(gotR).sort()) === JSON.stringify(want) && gotE.every(function (id) { return /\|(a|b)$/.test(id); }), Object.keys(gotR).length + ' of ' + want.length);
    ok('Select all of this kind: no file change', (await now()) === t0);
  }
  await page.close();
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
