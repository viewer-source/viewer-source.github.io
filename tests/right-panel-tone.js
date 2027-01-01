// Each column beside the map is one surface, top to foot, in every theme (those switched off too): the list's column
// on the left (the map list, a short search result, Settings) and the panel on the right (Overlays, dragged wider, the
// record of a click, the Edit window, with an item selected). For each column and content:
//   - the column itself reaches the foot of the window (or of the map window, if that ends higher);
//   - nothing inside it paints a surface of its own: no element as wide as most of the column and 40 px tall or more
//     has a background colour or image (controls keep their fills: icons, a row's highlight, a field, a button);
//     a pane that scrolls inside a column (the list, Settings, the Edit window) is painted by its column alone;
//   - the text in the right panel reads on the column's colour (contrast 3 or more), a dark theme included.
//   node tests/right-panel-tone.js [base] [viewer folder: the page's changes since origin/main put into the live page]
require('./lib/all-themes.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var argv = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; }), base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var hunks = local ? require('./lib/page-hunks.js')(local, 'origin/main') : [];
var src = fs.readFileSync(path.join(__dirname, '..', '_includes', 'atlas-app.html'), 'utf8');
var themes = JSON.parse(src.match(/window\.m2Themes = (\[.*\]);/)[1].replace(/'/g, '"')).map(function (t) { return t[0]; });
function look(p) { return p.evaluate(function () {
  function rgb(c) { var m = c.match(/[\d.]+/g) || [0, 0, 0, 0]; return { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 }; }
  function lum(c) { return [c.r, c.g, c.b].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  var foot = Math.min(innerHeight, document.getElementById('m2-view').getBoundingClientRect().bottom), out = [];
  [['left', document.querySelector('.m2-nav')], ['right', document.querySelector('.m2-info:not(.m2-over)')], ['right', document.getElementById('m2-epanel')]].forEach(function (x) {
    var col = x[1]; if (!col || !col.offsetParent) return;
    var cr = col.getBoundingClientRect(), cs = getComputedStyle(col), own = [], dim = [];
    col.querySelectorAll('*').forEach(function (e) {
      var s = getComputedStyle(e), r = e.getBoundingClientRect();
      if (!e.offsetParent || r.height < 1) return;
      if (r.height >= 40 && r.width >= 0.6 * cr.width && (rgb(s.backgroundColor).a > 0 || s.backgroundImage !== 'none')) own.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]) + ' ' + Math.round(r.height) + ' px');
      if (x[0] === 'right' && rgb(s.backgroundColor).a === 0 && Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })) {
        var a = lum(rgb(s.color)), bg = lum(rgb(cs.backgroundColor).a ? rgb(cs.backgroundColor) : rgb(getComputedStyle(document.body).backgroundColor)), k = (Math.max(a, bg) + 0.05) / (Math.min(a, bg) + 0.05);
        if (k < 3) dim.push('"' + e.textContent.trim().slice(0, 20) + '" ' + k.toFixed(1));
      }
    });
    out.push({ side: x[0], col: col.id || col.className.split(' ')[0], bottom: Math.round(cr.bottom), foot: Math.round(foot), own: own, dim: dim });
  });
  return out;
}); }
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
    if (hunks.length) await p.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) { bad++; console.log('WRONG the page\'s changes did not apply to the live page (' + miss + ' of ' + hunks.length + ')'); }
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await p.goto(base + '#pgrxmagx', { waitUntil: 'load' });
    await p.waitForSelector('[title*="Overlays" i]', { state: 'visible', timeout: 30000 });
    await settle(p, 1200);
    var rail = function (t) { return p.locator('#m2-rail [title^="' + t + '" i]:visible').first(); };
    var check = async function (what) {
      (await look(p)).forEach(function (c) {
        var tag = theme + ', ' + what + ', ' + c.side + ' (' + c.col + '): ';
        ok(tag + 'reaches the foot', Math.abs(c.bottom - c.foot) <= 2, c.bottom + ' px, the foot at ' + c.foot);
        ok(tag + 'nothing inside paints a surface of its own', !c.own.length, c.own.join(', '));
        if (c.side === 'right') ok(tag + 'its text reads on it', !c.dim.length, c.dim.slice(0, 4).join(', '));
      });
    };
    await check('the map list');
    await rail('Search').click(); await p.keyboard.type('IRF'); await settle(p, 600); await check('a short search result');
    await rail('Search').click(); await settle(p, 300);
    await rail('Settings').click(); await settle(p, 500); await check('Settings'); await rail('Settings').click(); await settle(p, 300);
    await rail('Overlays').click(); await settle(p, 500); await check('Overlays');
    var s = await p.locator('#m2-split-r').boundingBox();
    if (s) { var x = s.x + s.width / 2, y = s.y + 200; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 10, y, { steps: 2 }); await p.mouse.move(x - 80, y, { steps: 8 }); await p.mouse.up(); await settle(p, 400); }
    await check('Overlays dragged wider');
    var v = await p.locator('#m2-view').boundingBox();
    await p.mouse.click(v.x + v.width * 0.55, v.y + 135); await settle(p, 600); await check('the record of a click');
    await rail('Edit').click(); await settle(p, 1000); await check('the Edit window');
    await p.mouse.click(v.x + v.width * 0.47, v.y + 135); await settle(p, 600); await check('the Edit window, an item selected');
    await p.close();
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
