// Offline where the browser keeps navigator.onLine true with no network (Firefox on a Mac with Wi-Fi off): the worker
// tells the page (sw.js net), so the list greys what is not kept, a chosen map not kept says Not available offline, and
// editing a map whose file is not kept says so; online again, nothing grey. Live, with the site's worker.
//   node tests/offline-flag.js [base address]
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () {
    try { localStorage.setItem('atlas-sw-test', '1'); } catch (e) {}
    Object.defineProperty(Navigator.prototype, 'onLine', { get: function () { return true; }, configurable: true });
  });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var rows = function () { return page.$$eval('#m2-list .m2-map', function (bs) { return bs.map(function (x) { return { id: x.dataset.stem, off: x.classList.contains('m2-off') }; }); }); };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(function () { return navigator.serviceWorker && navigator.serviceWorker.controller; }, null, { timeout: 30000 }).catch(function () {});
  ok('a worker controls the page', await page.evaluate(function () { return !!navigator.serviceWorker.controller; }));
  await wait(8000);   // the page and its list kept
  // a map not kept: setup 2's list is small (43 maps), so all of it is often kept ahead in those 8 s. The copies let
  // settle (one still being written would come back), one map's picture taken out of them, and the browser's own cache
  // cleared (it answers the worker's fetch offline, and the answer is kept again)
  var scope = new URL(base).pathname;
  var keys = function () { return page.evaluate(function (scope) { return caches.open('offline-1:' + scope).then(function (c) { return c.keys(); }).then(function (ks) { return ks.map(function (k) { return new URL(k.url).pathname; }); }); }, scope); };
  for (var t0 = Date.now(), n0 = -1, same = 0; Date.now() - t0 < 60000 && same < 3; await wait(1000)) { var kn = (await keys().catch(function () { return []; })).length; same = kn === n0 ? same + 1 : 0; n0 = kn; }
  var gone = { id: (await rows()).filter(function (x) { return x.id !== 'test-glycolysis-graphml'; })[0].id };
  await page.evaluate(function (a) {
    return caches.open('offline-1:' + a.scope).then(function (c) {
      return c.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { var p = new URL(k.url).pathname; return p.indexOf('/' + a.id + '.') >= 0 && /\.(svg|png)$/.test(p); }).map(function (k) { return c.delete(k); })); });
    });
  }, { scope: scope, id: gone.id });
  await (await ctx.newCDPSession(page)).send('Network.clearBrowserCache');

  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(function () {});
  await page.waitForFunction(function () { return document.querySelector('#m2-list .m2-map.m2-off'); }, null, { timeout: 20000 }).catch(function () {});
  var r = await rows();
  ok('offline with navigator.onLine true: the list greys the maps not kept', r.some(function (x) { return x.off; }), r.filter(function (x) { return x.off; }).length + ' of ' + r.length + ' grey');
  ok('the map kept is not grey', r.filter(function (x) { return x.id === 'test-glycolysis-graphml'; }).every(function (x) { return !x.off; }));
  ok('the map taken out of the copies is grey', !!gone && r.some(function (x) { return x.id === gone.id && x.off; }), gone && gone.id);
  var g = r.filter(function (x) { return gone && x.id === gone.id && x.off; })[0];
  if (g) {
    await page.click('#m2-list .m2-map[data-key~="' + g.id + '"]');
    await page.waitForSelector('#m2-offnote', { timeout: 8000 }).catch(function () {});
    ok('a grey map chosen says Not available offline', await page.evaluate(function () { var n = document.getElementById('m2-offnote'); return !!n && /Not available offline/.test(n.textContent); }));
  }

  await ctx.setOffline(false);
  await page.evaluate(function () { return fetch('/index.json', { cache: 'no-cache' }).catch(function () {}); });   // a fetch that comes through, as the page's own check of the list does
  await page.waitForFunction(function () { return !document.querySelector('#m2-list .m2-map.m2-off'); }, null, { timeout: 15000 }).catch(function () {});
  ok('online again, nothing grey', (await rows()).every(function (x) { return !x.off; }));
  ok('no page error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
