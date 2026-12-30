// The offline copy starts a quiet minute after the page's own loading (atlas-app.html offQuiet), judged by the page's
// own queue, never by watching every request: at the real wait (atlas-off-quiet 60000, as a visitor has it; a driven
// browser otherwise waits none), with a repeated background request every 20 s that is no loading of the page's (the
// kind that once reset the minute for ever: the list's 30 s check, before it was left out by name), the copy must start
// (the drawing code of every format asked for, offCode: layout/first_layout.js marks it), and not before the minute.
// Its worker is on for this test (atlas-sw-test), so it tests a released page only (a worker's requests pass no route).
// About two minutes.
//   node tests/offline-quiet.js [base address]
var { chromium } = require('playwright');
var args = process.argv.slice(2);
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
(async function () {
  var b = await chromium.launch();
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], urls = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  ctx.on('request', function (q) { urls.push([Date.now(), q.url()]); });
  await ctx.addInitScript(function () {
    try { localStorage.setItem('atlas-remind-off', '{"site":1}'); localStorage.setItem('atlas-sw-test', '1'); localStorage.setItem('atlas-off-quiet', '60000'); } catch (e) {}
    var n = 0; setInterval(function () { fetch('/style.css?ping=' + (++n), { cache: 'no-store' }).catch(function () {}); }, 20000);   // a repeated check of its own, no loading of the page's
  });
  var t0 = Date.now();
  await page.goto(base, { waitUntil: 'load' });
  // the page's own loading over: its queue empty and the rest of the list asked for (V is not on window: read by the
  // last request of a map's picture, data or the editor's code)
  var mark = function () { return urls.filter(function (u) { return /layout\/first_layout\.js/.test(u[1]); })[0]; };
  var deadline = Date.now() + 150000;
  while (!mark() && Date.now() < deadline) await page.waitForTimeout(1000);
  var m = mark();
  var own = urls.filter(function (u) { return !/ping=|index\.json|first_layout|sw\.js/.test(u[1]) && (!m || u[0] < m[0]); });
  var lastOwn = own.length ? own[own.length - 1][0] : t0;
  ok('the offline copy started, though a request came every 20 s', !!m, 'no first_layout.js in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  if (m) {
    var gap = (m[0] - lastOwn) / 1000;
    console.log('       the page\'s last own file at ' + ((lastOwn - t0) / 1000).toFixed(1) + ' s, the copy at ' + ((m[0] - t0) / 1000).toFixed(1) + ' s (' + gap.toFixed(1) + ' s after)');
    ok('not before the quiet minute', (m[0] - t0) / 1000 >= 60, ((m[0] - t0) / 1000).toFixed(1) + ' s after the load');
  }
  ok('the pings went on meanwhile (the test\'s check did run)', urls.filter(function (u) { return /ping=/.test(u[1]); }).length >= 3);
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
