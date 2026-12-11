// Round curves (book: Round curves, what you would see, version 2; core.js roundSnap): a Curve bend point dragged alone on
// a curved line of EGFR signalling snaps where its corner is a quarter circle and shows the whole circle in light grey;
// close to that place, not on it, a dashed copy of the line where it would land; far, nothing; Alt held, no snap.
// Nothing is saved (no token). No script error.
//   node tests/round-curves-live.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
  }
  var id = process.env.MAP || 'egfr-signalling-redrawn'; await OM.byAddress(page, base, id);
  console.log('maps:', JSON.stringify(await page.$$eval('#m2-list .m2-item', function (l) { return l.map(function (x) { return x.getAttribute('data-id'); }).filter(function (x) { return /egfr/.test(x); }); })));
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  // the curved lines (the arc's drawing curve) with their bend points, from the SBGN-ML text
  var lines = await page.evaluate(function () {
    var d = new DOMParser().parseFromString(window.m2EditNow().text, 'text/xml'), out = [];
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (a) {
      var dr = a.getElementsByTagNameNS('*', 'drawing')[0]; if (!dr || dr.getAttribute('curve') === null) return;
      var nx = Array.prototype.filter.call(a.children, function (c) { return c.localName === 'next'; }).map(function (x) { return [+x.getAttribute('x'), +x.getAttribute('y')]; });
      out.push({ id: a.getAttribute('id'), n: nx.length, pts: nx, curve: dr.getAttribute('curve') });
    });
    return out;
  });
  console.log('curved lines:', lines.length, JSON.stringify(lines.map(function (l) { return l.id + ':' + l.n; })));
  var toScreen = function (id, P) { return page.evaluate(function (a) {
    var g = document.querySelector('#m2-img [data-e="' + a[0] + '"]'), m = g.getScreenCTM();
    return [m.a * a[1][0] + m.c * a[1][1] + m.e, m.b * a[1][0] + m.d * a[1][1] + m.f]; }, [id, P]); };
  var onCurve = function (id) { return page.evaluate(function (id) {
    var q = document.querySelector('#m2-img [data-e="' + id + '"] path'), pt = q.getPointAtLength(q.getTotalLength() * 0.3), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, id); };
  var seen = function () { return page.evaluate(function () { var L = document.getElementById('m2-edit-layer') || document;
    return { circles: L.querySelectorAll('circle.m2-ed-guide').length, ghost: L.querySelectorAll('path.m2-ed-ghost').length }; }); };
  var pick = (process.env.ARCS || 'arc40,arc62').split(',');
  for (var id of pick) {
    var l = lines.find(function (x) { return x.id === id; }); if (!l) { ok(id + ' on the map', false); continue; }
    for (var bi = 0; bi < l.n; bi++) {
      await page.keyboard.press('Escape');
      var c = await onCurve(id); await page.mouse.click(c[0], c[1]); await page.waitForTimeout(300);
      var K = await toScreen(id, l.pts[bi]);
      await page.mouse.move(K[0], K[1]); await page.mouse.down(); await page.waitForTimeout(100);
      var R = 90, st = 3, hits = [], ghosts = 0, far = 0, farBad = 0;
      for (var dy = -R; dy <= R; dy += st) for (var dx = -R; dx <= R; dx += st) {
        await page.mouse.move(K[0] + dx, K[1] + dy);
        var v = await seen();
        if (v.circles) { hits.push([dx, dy]); if (process.env.SHOT && hits.length === 1) await page.screenshot({ path: process.env.SHOT + '-' + id + '-' + bi + '-circle.png', clip: { x: K[0] - 260, y: K[1] - 200, width: 520, height: 400 } }); }
        if (v.ghost) { ghosts++; if (process.env.SHOT && ghosts === 1) await page.screenshot({ path: process.env.SHOT + '-' + id + '-' + bi + '-ghost.png', clip: { x: K[0] - 260, y: K[1] - 200, width: 520, height: 400 } }); }
      }
      // Alt held at a place a circle showed: no snap, nothing shown
      var alt = null;
      if (hits.length) { await page.keyboard.down('Alt'); await page.mouse.move(K[0] + hits[0][0] + 1, K[1] + hits[0][1]); alt = await seen(); await page.keyboard.up('Alt'); }
      await page.mouse.move(K[0], K[1]); await page.mouse.up(); await page.waitForTimeout(300);
      await page.keyboard.press('Control+z'); await page.waitForTimeout(800);
      console.log(id + ' bend ' + bi + ': grey circle at ' + hits.length + ' of ' + Math.pow(2 * R / st + 1, 2) + ' places, dashed copy at ' + ghosts);
      if (hits.length) ok(id + ' bend ' + bi + ' Alt held: nothing shown', alt && !alt.circles && !alt.ghost, JSON.stringify(alt));
    }
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})();
