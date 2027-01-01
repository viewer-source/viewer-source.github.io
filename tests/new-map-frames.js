// A new map drawn at once (release review C, 4b): after New SBGN-ML map (and New CellDesigner map) from the list's
// right-click, no frame of the map window draws the map shown before: from the click on the menu item on, every
// animation frame's picture is the new map's or none, and the Edit window opens on the new map. Nothing is saved
// (no token: the map is kept in this browser).
//   node tests/new-map-frames.js [base] [viewer folder: its editor routed in]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright');
var argv = process.argv.slice(2), base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var item of ['New SBGN-ML map', 'New CellDesigner map']) {
    var p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.on('pageerror', function (e) { errs.push(e.message); });
    if (local) { var ed = require('./editor-now.js')(local); await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
    console.log('-- ' + item);
    await p.goto(await mapAddr.url(base + '#test-glycolysis-sbgn'), { waitUntil: 'load' });
    await p.waitForSelector('#m2-img', { timeout: 30000 }); await settle(p, 3000);
    var lst = await p.locator('#m2-list').boundingBox();
    var y = Math.min(770, await p.evaluate(function () { var r = [].slice.call(document.querySelectorAll('#m2-list .m2-item')).filter(function (e) { return e.offsetParent; }).pop(); return r ? r.getBoundingClientRect().bottom : 100; }) + 60);
    await p.mouse.click(lst.x + 80, y, { button: 'right' }); await settle(p, 700);
    // every frame from the click on: the picture in the map window (its label), whether it holds glyphs, the row chosen
    await p.evaluate(function () {
      window.__frames = [];
      (function f() {
        var img = document.getElementById('m2-img'), on = document.querySelector('#m2-list .m2-on');
        window.__frames.push({ label: img && img.getAttribute('aria-label'), glyphs: img ? img.querySelectorAll('[data-n]').length : 0, visible: !!img && getComputedStyle(img).visibility !== 'hidden' && img.getBoundingClientRect().width > 0, row: on && on.textContent.trim(), editing: !!document.querySelector('.m2-editing') });
        if (window.__frames.length < 240) requestAnimationFrame(f);
      })();
    });
    await p.locator('.m2-cx button').filter({ hasText: new RegExp('^' + item + '$') }).last().click();
    await settle(p, 5000);
    var fr = await p.evaluate(function () { return window.__frames; });
    var rowNew = fr.findIndex(function (f) { return /^Unnamed map/.test(f.row || ''); });
    var old = fr.filter(function (f, i) { return i >= rowNew && rowNew >= 0 && f.visible && (f.glyphs > 0 || (!!f.label && !/^Unnamed map/.test(f.label))); }).length;
    ok('the list chose the new map', rowNew >= 0);
    ok('no frame draws the map shown before once the new map is chosen', old === 0, old + ' frames drew another map (first ' + JSON.stringify(fr[rowNew]) + ')');
    ok('the Edit window on the new map', await p.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!document.querySelector('.m2-editing'); }));
    await p.close();
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
