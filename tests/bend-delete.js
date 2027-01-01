// Delete on a bend point picked on a selected line (core.js, the bend point's Delete before the formats' own): on
// Testing Glycolysis SBGN-ML and iNOS pathway (CellDesigner), the first drawn line with a bend in view is
// selected, its bend point clicked, Delete pressed: the line stays, with one bend fewer and still selected; Ctrl+Z
// brings the bend back; Delete on the line selected with no bend point picked still removes the whole line; a first
// click on a bend point of a line not selected selects the line with that point picked, so Delete takes the point.
// Nothing is saved (no token). No script error.
//   node tests/bend-delete.js [base address] [map addresses, comma-separated] [--local]   (--local: the working tree's editor routed in)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var path = require('path'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/';
var MAPS = args[1] ? args[1].split(',') : ['test-glycolysis-sbgn', 'inos-pathway'];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) { var ed = editorNow(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var line = function (id, skip) { return page.evaluate(function (a) { var id = a[0], skip = a[1] || [];   // a drawn line with a bend (the given one, else the first in view): its points on screen
    var r = document.getElementById('m2-img').getBoundingClientRect(), seen = {};
    var inView = function (p) { return p[0] > r.left + 20 && p[0] < Math.min(r.right, 1380) - 20 && p[1] > r.top + 40 && p[1] < Math.min(r.bottom, 860) - 20 && !document.elementFromPoint(p[0], p[1]).closest('.m2-win, #m2-editwin, #m2-list, aside, [role=dialog]'); };   // on the map, not under a window
    var els = document.querySelectorAll('#m2-img [data-e]');
    for (var i = 0; i < els.length; i++) {
      var k = els[i].getAttribute('data-e');
      if (id && k !== id) continue;
      if (!id && skip.indexOf(k) >= 0) continue;
      var qs = [els[i]].concat(Array.prototype.slice.call(els[i].querySelectorAll('path, polyline'))).filter(function (q) { return /^(path|polyline)$/.test(q.tagName); });
      var best = null;
      qs.forEach(function (q) {
        var d = q.getAttribute('d') || q.getAttribute('points') || '';
        if (/[QCAZz]/.test(d)) return;
        var m = q.getScreenCTM(), pts = (d.match(/-?[\d.]+[\s,]+-?[\d.]+/g) || []).map(function (s) { var v = s.split(/[\s,]+/).map(Number); return [m.a * v[0] + m.c * v[1] + m.e, m.b * v[0] + m.d * v[1] + m.f]; });
        if (!best || pts.length > best.length) best = pts;
      });
      if (id) { if (best && (!seen[k] || best.length > seen[k].length)) seen[k] = best; continue; }
      if (best && best.length >= 3 && best.slice(0, 3).every(inView) && Math.hypot(best[1][0] - best[0][0], best[1][1] - best[0][1]) > 20 && Math.hypot(best[2][0] - best[1][0], best[2][1] - best[1][1]) > 20) return { id: k, pts: best };
    }
    return id ? (seen[id] ? { id: id, pts: seen[id] } : { id: id, pts: [], gone: true }) : null;
  }, [id, skip]); };
  var marks = function () { return page.$$eval('rect.m2-ed-bend', function (l) { return l.length; }); };
  for (var map of MAPS) {
    console.log('-- ' + map);
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + map), { waitUntil: 'networkidle' }); await settle(page, 2500);
    await page.click('button[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(page, 2500);
    // a line whose second point is a bend point (a mark shown there once the line is selected), not a reaction's
    // process square on a CellDesigner map, which is drawn on the line too
    var L = null, tried = [];
    for (var k = 0; k < 12; k++) {
      var c = await line(null, tried); if (!c) break; tried.push(c.id);
      var cm = [(c.pts[1][0] + c.pts[2][0]) / 2, (c.pts[1][1] + c.pts[2][1]) / 2];
      await page.mouse.click(cm[0], cm[1]); await settle(page, 600);
      var at = await page.$$eval('rect.m2-ed-bend', function (l, p) { return l.some(function (r) { var b = r.getBoundingClientRect(); return Math.abs(b.x + b.width / 2 - p[0]) < 4 && Math.abs(b.y + b.height / 2 - p[1]) < 4; }); }, c.pts[1]);
      await page.keyboard.press('Escape'); await settle(page, 300);
      if (at) { L = c; break; }
    }
    ok('a line with a bend in view', !!L, await page.evaluate(function () { return document.querySelectorAll('#m2-img [data-e]').length + ' lines drawn, the map ' + (window.m2EditNow() || {}).id; })); if (!L) continue;
    var n0 = L.pts.length, t0 = await now();
    var mid = [(L.pts[1][0] + L.pts[2][0]) / 2, (L.pts[1][1] + L.pts[2][1]) / 2];   // the second part: lines from one node often share their first
    await page.mouse.click(mid[0], mid[1]); await settle(page, 700);
    ok('the line selected (its bend marks shown)', (await marks()) > 0);
    await page.mouse.click(L.pts[1][0], L.pts[1][1]); await settle(page, 700);
    await page.keyboard.press('Delete'); await settle(page, 1800);
    var L1 = await line(L.id);
    ok('Delete on the picked bend point keeps the line', !L1.gone);
    ok('the line has one bend fewer', L1.pts.length === n0 - 1, n0 + ' points before, ' + L1.pts.length + ' after');
    ok('the line still selected', (await marks()) > 0);
    ok('the file changed', (await now()) !== t0);
    await page.keyboard.press('Control+z'); await settle(page, 1500);
    var tu = await now();
    ok('Ctrl+Z brings the bend back', tu === t0 && (await line(L.id)).pts.length === n0, (tu === t0 ? 'text same' : 'text differs') + ', ' + (await line(L.id)).pts.length + ' points');
    var L2 = await line(L.id);
    await page.keyboard.press('Escape');
    var m2 = [(L2.pts[1][0] + L2.pts[2][0]) / 2, (L2.pts[1][1] + L2.pts[2][1]) / 2];
    await page.mouse.click(m2[0], m2[1]); await settle(page, 700);
    await page.keyboard.press('Delete'); await settle(page, 1800);
    ok('Delete on the line with no bend point picked removes the line', (await line(L.id)).gone);
    await page.keyboard.press('Control+z'); await settle(page, 1500);
    // a first click on a bend point of a line not selected: the line selected and that point picked, so Delete (as the
    // right-click there, Remove bend point) takes the point, not the line
    await page.keyboard.press('Escape'); await settle(page, 300);
    var L3 = await line(L.id), t3 = await now();
    await page.mouse.click(L3.pts[1][0], L3.pts[1][1]); await settle(page, 700);
    ok('a first click on a bend point selects its line', (await marks()) > 0);
    await page.keyboard.press('Delete'); await settle(page, 1800);
    var L4 = await line(L.id);
    ok('Delete after a first click on a bend point keeps the line', !L4.gone);
    ok('... and takes that bend point', !L4.gone && L4.pts.length === L3.pts.length - 1, L3.pts.length + ' points before, ' + L4.pts.length + ' after');
    await page.keyboard.press('Control+z'); await settle(page, 1500);
    ok('Ctrl+Z puts it back', (await now()) === t3);
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
