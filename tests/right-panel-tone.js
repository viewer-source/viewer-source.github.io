// The panel on the right is one tone from top to foot: Overlays, the record a click shows, at the usual width and dragged
// wider, in every theme. The panel reaches the foot of its column as the list's column does (align-self: stretch in the
// look files), so a short panel never leaves the page's own colour under it (Fog grey down to the
// Overlays text, white below). Reads the panel's and the list column's bottoms and the panel's colour at its foot.
//   node tests/right-panel-tone.js [base]
require('./lib/all-themes.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var src = fs.readFileSync(path.join(__dirname, '..', '_includes', 'atlas-app.html'), 'utf8');
var themes = JSON.parse(src.match(/window\.m2Themes = (\[.*\]);/)[1].replace(/'/g, '"')).map(function (t) { return t[0]; });
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var theme of themes) {
    var p = await b.newPage({ viewport: { width: 1512, height: 860 } });
    p.on('pageerror', function (e) { errs.push(e.message); });
    await p.addInitScript(function (t) {
      Object.keys(localStorage).forEach(function (k) { if (/^atlas-(info|edit|list)-width:/.test(k)) localStorage.removeItem(k); });
      localStorage.setItem('atlas-theme', t);
    }, theme);
    await p.goto(base + '#pgrxmagx', { waitUntil: 'load' });
    await p.waitForSelector('[title*="Overlays" i]', { state: 'visible', timeout: 30000 });
    await settle(p, 1200);
    var look = function () { return p.evaluate(function () {
      var i = document.querySelector('.m2-info'), n = document.querySelector('.m2-nav');
      if (!i || !i.offsetParent) return null;
      var ir = i.getBoundingClientRect(), nr = n.getBoundingClientRect();
      return { top: Math.round(ir.top), bottom: Math.round(ir.bottom), navBottom: Math.round(nr.bottom), w: Math.round(ir.width), bg: getComputedStyle(i).backgroundColor, text: i.textContent.slice(0, 24) };
    }); };
    var check = function (what, r) { ok(theme + ', ' + what + ': the panel reaches the column\'s foot', r && Math.abs(r.bottom - r.navBottom) <= 2 && r.bottom - r.top > 400, JSON.stringify(r)); };
    await p.click('[title*="Overlays" i]'); await settle(p, 500);
    var r = await look(); check('Overlays', r);
    var s = await p.locator('#m2-split-r').boundingBox();
    if (s) { var x = s.x + s.width / 2, y = s.y + 200; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 10, y, { steps: 2 }); await p.mouse.move(x - 80, y, { steps: 8 }); await p.mouse.up(); await settle(p, 400); }
    var r2 = await look(); check('Overlays dragged wider', r2); ok(theme + ': the drag widened the panel', r2 && r && r2.w > r.w + 40, JSON.stringify([r && r.w, r2 && r2.w]));
    var v = await p.locator('#m2-view').boundingBox();
    await p.mouse.click(v.x + v.width * 0.55, v.y + 135); await settle(p, 600);
    var r3 = await look(); check('the record of a click (' + (r3 && r3.text) + ')', r3);
    await p.close();
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
