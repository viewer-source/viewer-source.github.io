// The page scrolled down to the text under the map: the side panels go up with the map window as one block (book
// Gestures, The page and the wheel). The Edit panel on the right moves up by as much as the map window and keeps the
// map window's height, as the list's column on the left does; neither stays pinned at the window's top, and the text
// under the map stays between the two columns.
//   node tests/side-scroll.js <base address> [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv[2] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {   // [old, new] pieces of the page's include changed since REV (default HEAD), applied to the live page's text
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  var out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) {
      if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1));
    });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
var bad = 0, errs = [];
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
var near = function (a, b, d) { return Math.abs(a - b) <= (d || 2); };
(async function () {
  var b = await chromium.launch();
  var ctx = await b.newContext({ viewport: { width: 1400, height: 860 } }), page = await ctx.newPage();
  await page.addInitScript(function () { localStorage.setItem('atlas-map-text', 'below'); });   // the text under the map, kept in code with its Settings row hidden
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(await mapAddr.url(base + '#glycolysis'), { waitUntil: 'networkidle' });
  await page.waitForFunction(function () { var i = document.querySelector('#m2-view img'); return i && i.complete && i.naturalWidth > 0; });
  await settle(page, 1200);
  await page.click('#m2-rail .m2-ri[data-win="edit"]'); await settle(page, 2500);
  var r = function () {
    return page.evaluate(function () {
      var g = function (s) { var e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; var b = e.getBoundingClientRect(), m = parseFloat(e.style.maxHeight), z = e.currentCSSZoom || 1; return { t: b.top, b: b.bottom, l: b.left, r: b.right, h: b.height, end: m ? b.top + m * z : b.bottom }; };
      return { view: g('#m2-view'), ep: g('#m2-epanel-in'), nav: g('.m2-nav'), text: g('.m2-main .m2-title, #m2-title, .m2-main h1, .m2-main h2'), y: scrollY };
    });
  };
  var a = await r();
  ok('the Edit panel open on the right', !!a.ep);
  ok('at the top: the Edit panel\'s room ends with the map window', a.ep && near(a.ep.end, a.view.b, 3), a.ep && ('panel ' + a.ep.end.toFixed(0) + ', map window ' + a.view.b.toFixed(0)));
  var down = Math.min(300, await page.evaluate(function () { return document.documentElement.scrollHeight - innerHeight; }));
  ok('the page can scroll down', down > 100, down + ' px');
  await page.evaluate(function (d) { window.scrollTo(0, d); }, down); await settle(page, 400);
  var c = await r(), dy = c.y - a.y;
  ok('scrolled: the map window went up', near(a.view.t - c.view.t, dy));
  ok('scrolled: the Edit panel went up with it, not pinned at the top', c.ep && near(a.ep.t - c.ep.t, dy, 3), c.ep && ('moved ' + (a.ep.t - c.ep.t).toFixed(0) + ' of ' + dy));
  ok('scrolled: the Edit panel keeps its height', c.ep && near(c.ep.h, a.ep.h, 3), c.ep && (c.ep.h.toFixed(0) + ' against ' + a.ep.h.toFixed(0)));
  ok('scrolled: the Edit panel\'s room still ends with the map window', c.ep && near(c.ep.end, c.view.b, 3), c.ep && ('panel ' + c.ep.end.toFixed(0) + ', map window ' + c.view.b.toFixed(0)));
  ok('scrolled: the list\'s column went up as much', c.nav && near(a.nav.t - c.nav.t, dy, 3));
  if (c.text) ok('the text under the map between the two columns', c.text.l >= c.nav.r - 1 && c.text.r <= c.ep.l + 1, 'text ' + c.text.l.toFixed(0) + '-' + c.text.r.toFixed(0));
  await page.evaluate(function () { window.scrollTo(0, 0); }); await settle(page, 400);
  var e = await r();
  ok('back at the top: the Edit panel where it was', near(e.ep.t, a.ep.t) && near(e.ep.h, a.ep.h, 3));
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
