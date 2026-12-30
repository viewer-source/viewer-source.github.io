// A lean connection (the browser's Save-Data, or a 2G link): nothing fetched ahead of a press (atlas-app.html lean,
// V.lean; book viewer/smart-opening-9, improvement 6). Twice, Save-Data on (unslowed) and a 2G link (1.6 s round trip,
// 50 KB a second): the first map shown, then the page left alone; no other map's files, no editor code, no Overlays code,
// no legend card, no name-table piece fetched. Then Edit pressed: the editor and its drawing code come at the press and
// the map can be edited. The offline copy's worker is off in a driven browser (atlas-app.html offReg), so its lean test,
// the same function, is not seen here.
//   node tests/lean.js [base address] [--local]   (--local: the working tree's editor.js and its changes to
//   _includes/atlas-app.html since REV, default origin/main, put into the live page)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
async function serve(ctx) {
  if (!local) return;
  await ctx.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'editor/editor.js'), 'utf8') }); });
  var hunks = require('./lib/page-hunks.js')(here, process.env.REV || 'origin/main');
  if (hunks.length) await ctx.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, async function (r) {
    var res = await r.fetch(), t = await res.text(), miss = 0;
    hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
    if (miss) ok('the working tree\'s page changes applied', false, miss + ' of ' + hunks.length);
    r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
}
(async function () {
  var b = await chromium.launch();
  for (var kind of ['Save-Data', '2G']) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], urls = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    ctx.on('request', function (q) { urls.push([Date.now(), q.url()]); });
    await serve(ctx);
    await ctx.addInitScript(function (save) {
      try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {}
      if (save && navigator.connection) Object.defineProperty(Object.getPrototypeOf(navigator.connection), 'saveData', { get: function () { return true; } });
    }, kind === 'Save-Data');
    var cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    if (kind === '2G') await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 1600, downloadThroughput: 50000, uploadThroughput: 25000, connectionType: 'cellular2g' });
    console.log('-- ' + kind);
    await page.goto(base, { waitUntil: 'commit' });
    var lean = await page.evaluate(function () { var c = navigator.connection; return !!(c && (c.saveData || /2g/.test(c.effectiveType || ''))); });
    ok(kind + ': the browser says so', lean);
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && ((i.localName === 'img' && i.complete && i.naturalWidth > 0) || (i.localName === 'svg' && i.childElementCount)); }, null, { timeout: 180000, polling: 500 });
    var tShown = Date.now();
    await page.waitForTimeout(kind === '2G' ? 20000 : 8000);   // left alone: the queue's steps, the idle tier and the 3 s cap all passed
    var t0 = Date.now(), late = urls.filter(function (u) { return u[0] >= tShown && /^https?:/.test(u[1]); }).map(function (u) { return new URL(u[1]).pathname; });
    if (process.env.SHOW) console.log(late.join('\n'));
    var kinds = [['editor code', /\/editor\/editor\.js$|\/renderers\/(converter|yrender|layout|celldesigner)\//], ['Overlays code', /\/overlay\//], ['legend card', /legend/],
      ['name-table piece', /\/annotation\//], ['other map\'s file', /\.(png|svg|xml|sbgn|sbgnml|graphml|json\.gz)$/]];
    kinds.forEach(function (k) { var hit = late.filter(function (u) { return k[1].test(u); }); ok(kind + ': no ' + k[0] + ' fetched ahead', !hit.length, hit.length + ': ' + hit.slice(0, 4).join(', ')); });
    await page.keyboard.press('e');
    var edited = await page.waitForFunction(function () { return document.querySelector('.m2-editing') !== null && document.getElementById('m2-img').localName === 'svg'; }, null, { timeout: 240000, polling: 500 }).then(function () { return true; }, function () { return false; });
    var at = urls.filter(function (u) { return u[0] >= t0 && /\/editor\/editor\.js/.test(u[1]); }).length;
    ok(kind + ': Edit pressed: the editor comes at the press and the map can be edited', edited && at === 1, 'edited ' + edited + ', editor.js asked ' + at + ' times after the press');
    ok(kind + ': no script error', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e.stack || e); process.exit(1); });
