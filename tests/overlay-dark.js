// Overlays on a dark map window (Dark flat; notes/themes.md, Overlays on a dark map window): white is the value 0, so an
// element in no ticked dataset is never white there. On the iNOS pathway with a small dataset: every faded element's
// body is the dark node grey #34363a, never white; a value of 0 (CaM) is white; a complex none of whose own names is in
// the data (IFNG:IFNGR1:IFNGR2:JAK1:JAK2) is dark with its measured members coloured; in White and blue the faded body
// is white as before.
//   node tests/overlay-dark.js [base] [--local]
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var csv = path.join(os.tmpdir(), 'overlay-dark.csv');
fs.writeFileSync(csv, 'name,lps\nIFNG,2\nSTAT1,3\niNOS,4\nIRF1,3\nJAK2,1.5\nIFNGR1,-2\nASS1,1\nCaM,0\n');
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var theme of ['dark-flat', null]) {
    var ctx = await b.newContext({ viewport: { width: 1500, height: 950 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    await ctx.addInitScript(function (t) { if (t) localStorage.setItem('atlas-theme', t); else localStorage.removeItem('atlas-theme'); }, theme);
    if (local) await page.route(/\/overlay\/[a-z]+\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    await page.goto(await mapAddr.url(base + '#inos-pathway'), { waitUntil: 'load' });
    await page.waitForSelector('#m2-rail .m2-ri[data-win="plug"]', { state: 'attached', timeout: 30000 });
    await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 });
    await page.waitForTimeout(2500);
    if (local) await page.evaluate(function () {   // the page's own call passes the theme once released; routed here
      var go = function () { var O = window.ViewerOverlay; if (!O || O.dk) return; var p = O.paint; O.paint = function (t, n, o) { var th = document.documentElement.getAttribute('data-theme'); return p(t, n, o || { dark: th === 'dark-flat' || th === 'cast-iron' }); }; O.dk = 1; };
      go(); setInterval(go, 50);
    });
    if (!(await page.$('#m2-info .m2-ov-head'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-file', { state: 'attached', timeout: 30000 });
    await page.setInputFiles('#m2-info .m2-ov-file', csv);
    await page.waitForSelector('#m2-info .m2-ov-set input[data-set]', { timeout: 30000 });
    for (var x of await page.$$('#m2-info .m2-ov-set input[data-set]')) if (!(await x.isChecked())) await x.check();
    await page.waitForFunction(function () { return /^blob:/.test(document.getElementById('m2-img').src); }, null, { timeout: 30000 });
    await page.waitForTimeout(2500);
    var r = await page.evaluate(function () {
      return fetch(document.getElementById('m2-img').src).then(function (x) { return x.text(); }).then(function (t) {
        var svg = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
        var own = function (g, s) { return Array.prototype.filter.call(g.querySelectorAll(s), function (x) { return x.closest('g[data-n]') === g; }); };
        var fill = function (x) { return (x.style.fill || x.getAttribute('fill') || '').toLowerCase().replace(/\s/g, ''); };
        var name = function (g) { return own(g, 'text').map(function (x) { return x.textContent.trim(); }).join(' '); };
        var main = function (g) { var c = own(g, '[class^="c-"], [class*=" c-"]'); return c.length ? c[0] : null; };
        var out = { faded: [], zero: null, complex: null };
        Array.prototype.forEach.call(svg.querySelectorAll('g[data-ov]'), function (g) {
          var m = main(g); if (!m) return;
          if (g.getAttribute('data-ov') === 'faded') out.faded.push([name(g), fill(m)]);
          if (/^CaM$/.test(name(g))) out.zero = fill(m.hasAttribute('data-ov-body') ? m : own(g, '[data-ov-body]')[0] || m);
          if (/IFNG:IFNGR1:IFNGR2:JAK1:JAK2/.test(name(g))) out.complex = [g.getAttribute('data-ov'), fill(m)];
        });
        return out;
      });
    });
    var WHITE = /^(#fff|#ffffff|white|rgb\(255,255,255\))$/, T = theme ? 'Dark flat' : 'White and blue';
    ok(T + ': some elements faded', r.faded.length > 5, r.faded.length);
    if (theme) {
      var white = r.faded.filter(function (f) { return WHITE.test(f[1]); });
      ok(T + ': no faded body white (white is 0)', !white.length, JSON.stringify(white.slice(0, 5)));
      ok(T + ': faded bodies the dark node grey #34363a', r.faded.every(function (f) { return /^(#34363a|rgb\(52,54,58\)|#45484d|rgb\(69,72,77\))$/.test(f[1]); }), JSON.stringify(r.faded.slice(0, 5)));
      ok(T + ': the unmeasured complex dark, not white', r.complex && r.complex[0] === 'faded' && !WHITE.test(r.complex[1]), JSON.stringify(r.complex));
    } else ok(T + ': faded bodies white as before', r.faded.every(function (f) { return WHITE.test(f[1]) || /^(#f2f2f2|rgb\(242,242,242\))$/.test(f[1]); }), JSON.stringify(r.faded.slice(0, 5)));
    ok(T + ': a value of 0 (CaM) white', r.zero && /^(#fff|#ffffff|white|rgb\(255,255,255\))$/.test(r.zero), r.zero);
    await ctx.close();
  }
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
