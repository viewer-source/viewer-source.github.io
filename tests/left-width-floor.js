// The left column narrows as the panel on the right does: dragged between 60 and 200 px it stays 200 px wide, dragged
// under 60 px it closes, with the icons on top, with the icons in the column on the left, in every theme. Drags the
// separator by the mouse from the usual 260 px to 150, then to 50, and reads the column's width and whether it closed;
// a click on the separator brings it back at the usual 260 px, as before.
//   node tests/left-width-floor.js [base] [viewer folder: the page's changes since HEAD put into the live page]
require('./lib/all-themes.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var argv = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; }), base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var hunks = local ? require('./lib/page-hunks.js')(local, 'origin/main') : [];
var src = fs.readFileSync(path.join(__dirname, '..', '_includes', 'atlas-app.html'), 'utf8');
var themes = JSON.parse(src.match(/window\.m2Themes = (\[.*\]);/)[1].replace(/'/g, '"')).map(function (t) { return t[0]; });
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var bar of ['top', 'left']) for (var theme of themes) {
    var p = await b.newPage({ viewport: { width: 1512, height: 860 } });
    p.on('pageerror', function (e) { errs.push(e.message); });
    await p.addInitScript(function (a) {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('atlas-list-width:') === 0 || k.indexOf('atlas-rail-shut:') === 0) localStorage.removeItem(k); });
      localStorage.setItem('atlas-theme', a.theme);
      if (a.bar === 'left') localStorage.setItem('atlas-icon-bar', 'left'); else localStorage.removeItem('atlas-icon-bar');
    }, { theme: theme, bar: bar });
    if (hunks.length) await p.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) { bad++; console.log('WRONG the page\'s changes did not apply to the live page (' + miss + ' of ' + hunks.length + ')'); }
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await p.goto(base + '#rcrkbg8v', { waitUntil: 'load' });
    await p.waitForSelector('#m2-split', { state: 'visible', timeout: 30000 });
    await settle(p, 1200);
    // the column's width as the page sets it (its own px; the page may be zoomed), and the page's zoom, screen px per px
    var col = function () { return p.evaluate(function () { var g = document.querySelector('.m2'), sh = g.classList.contains('m2-list-shut'); return { w: sh ? 0 : Math.round(parseFloat(g.style.getPropertyValue('--m2-list-w')) || 260), shut: sh, z: Math.round(g.getBoundingClientRect().width / g.offsetWidth * 1000) / 1000, saved: localStorage.getItem('atlas-list-width:' + location.pathname) }; }); };
    async function drag(to) {   // from the separator's middle, to the column's width 'to' (the page unzoomed)
      var s = await p.locator('#m2-split').boundingBox(), c = await col(), x = s.x + s.width / 2, y = s.y + Math.min(200, s.height / 2);
      await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 10, y, { steps: 2 });
      await p.mouse.move(x + (to - c.w) * c.z, y, { steps: 8 }); await p.mouse.up(); await settle(p, 300);
    }
    var tag = bar + ', ' + theme + ': ';
    var start = await col();
    await drag(150); var held = await col();
    ok(tag + 'dragged to 150 px the column stays 200 px (from ' + start.w + ')', !held.shut && held.w === 200, JSON.stringify(held));
    await drag(50); var gone = await col();
    ok(tag + 'dragged to 50 px the column closes', gone.shut, JSON.stringify(gone));
    var s = await p.locator('#m2-split').boundingBox();
    await p.mouse.click(s.x + s.width / 2, s.y + Math.min(200, s.height / 2)); await settle(p, 300);
    var back = await col();
    ok(tag + 'a click on the separator brings it back at the usual 260 px', !back.shut && back.w === 260, JSON.stringify(back));
    await p.close();
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
