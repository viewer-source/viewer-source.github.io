// Undo and redo select nothing of their own (core.js back): the selection stays as it was, by id. Two nodes selected
// and dragged, a click on empty canvas takes the selection off; Cmd+Z puts them back with nothing selected, Cmd+Shift+Z
// moves them again, still nothing selected. Selected again, Cmd+Z and Cmd+Shift+Z keep them selected. On an SBGN-ML,
// a CellDesigner and a GraphML map. No script error.
// The maps from the test set, added by Add map from file (kept in this browser, editable without a token).
//   node tests/undo-select.js --data=<clone of the data repository> [viewer folder: its editor served in place of the page's]
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var local = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); })[0], BASE = 'https://viewer-source.github.io/';
var MAPS = process.env.ONE ? [process.env.ONE] : ['testing-glycolysis-sbgn', 'test-maps/test-set/maps/enos-celldesigner.xml', 'test-maps/test-set/maps/enos-graphml.graphml'];   // a test-set name, or a file of the test set
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var url of MAPS) {
    var page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
    if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
    page.on('pageerror', function (e) { errs.push(e.message); });
    console.log('-- ' + url);
    await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-drag-moves', 'off'); } catch (e) {} });
    if (/\//.test(url)) await OM.byFile(page, BASE, require('path').join(process.argv.filter(function (a) { return /^--data=/.test(a); })[0].slice(7), url));
    else await OM.open(page, BASE, url);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-ed-undo', { timeout: 30000 }); await settle(page, 2500);
    for (var z = 0; z < 4 && (await page.$$eval('#m2-img [data-n]', function (l) { var w = l.map(function (g) { return g.getBoundingClientRect().width; }).sort(function (a, b) { return a - b; }); return w[w.length >> 1]; })) < 30; z++) { await page.click('#m2-in'); await settle(page, 800); }   // a large map shown whole: zoomed in till its nodes can be taken
    var handles = function () { return page.$$eval('.m2-ed-handle', function (l) { return l.filter(function (h) { return h.getBoundingClientRect().width > 0; }).length; }); };
    // two small nodes in view, and an empty point of the canvas
    var P = await page.evaluate(function () {
      var img = document.querySelector('#m2-view').getBoundingClientRect();
      var ns = Array.prototype.slice.call(document.querySelectorAll('#m2-img [data-n]')).map(function (g) { var r = g.getBoundingClientRect(); return { id: g.getAttribute('data-n'), r: [r.left, r.top, r.width, r.height] }; })
        .filter(function (n) { return n.r[2] > 8 && n.r[2] < 120 && n.r[3] < 80 && n.r[0] > img.left + 20 && n.r[1] > img.top + 20 && n.r[0] + n.r[2] < img.right - 150 && n.r[1] + n.r[3] < img.bottom - 150; });
      var hit = function (x, y) { var e = document.elementFromPoint(x, y); return e && (e.id === 'm2-view' || (e.closest('#m2-img') && e.tagName === 'svg')); };
      var empty = null;
      for (var y = img.bottom - 30; y > img.top + 30 && !empty; y -= 20) for (var x = img.left + 30; x < img.right - 30; x += 20) if (hit(x, y)) { empty = [x, y]; break; }
      var over = function (p, q) { return !(p.r[0] + p.r[2] < q.r[0] - 4 || q.r[0] + q.r[2] < p.r[0] - 4 || p.r[1] + p.r[3] < q.r[1] - 4 || q.r[1] + q.r[3] < p.r[1] - 4); };
      var holds = function (q, p) { return q.r[0] <= p.r[0] + 1 && q.r[1] <= p.r[1] + 1 && q.r[0] + q.r[2] >= p.r[0] + p.r[2] - 1 && q.r[1] + q.r[3] >= p.r[1] + p.r[3] - 1; };
      var all = Array.prototype.slice.call(document.querySelectorAll('#m2-img [data-n]')).map(function (g) { var r = g.getBoundingClientRect(); return { r: [r.left, r.top, r.width, r.height] }; });
      ns = ns.filter(function (n) { return n.r[2] > 20 && n.r[3] > 15 && !all.some(function (q) { return q !== n && over(n, q) && !holds(q, n); }); });   // alone: no other node on it, its compartments aside (the node's own drawing too)
      var two = [];
      ns.forEach(function (n) { if (two.length < 2 && (!two.length || Math.abs(n.r[0] - two[0].r[0]) + Math.abs(n.r[1] - two[0].r[1]) > 80)) two.push(n); });
      return { ns: two, empty: empty };
    });
    ok('two nodes and an empty point found', P.ns.length === 2 && P.empty, JSON.stringify(P));
    if (P.ns.length < 2 || !P.empty) { await page.close(); continue; }
    var at = function (n) { return page.$eval('#m2-img [data-n="' + n.id + '"]', function (g) { var r = g.getBoundingClientRect(), m = document.querySelector('#m2-img').getBoundingClientRect(); return [Math.round(r.left - m.left), Math.round(r.top - m.top)]; }); };   // on the map (a bar above it may move it on screen)
    var c = function (r) { return [r[0] + r[2] / 2, r[1] + r[3] / 2]; };
    var a = c(P.ns[0].r), bb = c(P.ns[1].r);
    await page.mouse.click(a[0], a[1]); await settle(page, 400);
    await page.keyboard.down('Shift'); await page.mouse.click(bb[0], bb[1]); await page.keyboard.up('Shift'); await settle(page, 600);
    var h0 = await handles(), p0 = [await at(P.ns[0]), await at(P.ns[1])];
    ok('two nodes selected', h0 > 0, String(h0));
    await page.mouse.move(a[0], a[1]); await settle(page, 200); await page.mouse.down(); await settle(page, 150); await page.mouse.move(a[0] + 4, a[1] + 4, { steps: 2 }); await page.mouse.move(a[0] + 10, a[1] + 10, { steps: 3 }); await page.mouse.move(a[0] - 40, a[1] - 120, { steps: 8 }); await settle(page, 150); await page.mouse.up(); await settle(page, 1800);
    var p1 = [await at(P.ns[0]), await at(P.ns[1])];
    ok('both moved', p1[0][0] !== p0[0][0] && p1[1][0] !== p0[1][0], JSON.stringify([p0, p1]));
    await page.mouse.click(P.empty[0], P.empty[1]); await settle(page, 600);
    ok('a click on empty canvas takes the selection off', (await handles()) === 0, String(await handles()));
    await page.keyboard.press('Control+z'); await settle(page, 1800);
    var p2 = [await at(P.ns[0]), await at(P.ns[1])], h2 = await handles();
    ok('Cmd+Z: both back where they were', JSON.stringify(p2) === JSON.stringify(p0), JSON.stringify([p0, p2]));
    ok('Cmd+Z: nothing selected', h2 === 0, String(h2));
    await page.keyboard.press('Control+Shift+z'); await settle(page, 1800);
    var p3 = [await at(P.ns[0]), await at(P.ns[1])], h3 = await handles();
    ok('Cmd+Shift+Z: moved again', JSON.stringify(p3) === JSON.stringify(p1), JSON.stringify([p1, p3]));
    ok('Cmd+Shift+Z: nothing selected', h3 === 0, String(h3));
    var b3 = [await page.$eval('#m2-img [data-n="' + P.ns[0].id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }),
              await page.$eval('#m2-img [data-n="' + P.ns[1].id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })];
    await page.mouse.click(b3[0][0], b3[0][1]); await settle(page, 400);
    await page.keyboard.down('Shift'); await page.mouse.click(b3[1][0], b3[1][1]); await page.keyboard.up('Shift'); await settle(page, 600);
    var h4 = await handles();
    ok('the two selected again', h4 > 0, String(h4));
    await page.keyboard.press('Control+z'); await settle(page, 1800);
    ok('selected, Cmd+Z: back and still selected as they were', (await handles()) === h4 && JSON.stringify([await at(P.ns[0]), await at(P.ns[1])]) === JSON.stringify(p0), (await handles()) + ' of ' + h4);
    ok('no script error', !errs.length, errs.join(' | '));
    await page.close();
  }
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
