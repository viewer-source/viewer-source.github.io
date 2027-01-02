// The page opening offline (sw.js, the site's service worker; atlas-app.html, kept for offline): the first visit keeps
// the page, its code and the maps seen; offline the same address opens with the list and the map; a map whose picture
// is not kept is grey and says so; the editor opens offline on a kept map; a new page is taken at the next load with a
// connection (the kept page first, the new one taken at a quiet moment). The kill switch is tried by a release (part G's note).
//   node tests/offline-page.js [base address]
// Parts: A first visit kept; B a reload offline; C a map not kept; D the editor offline; E online again; F a new page
// taken at the next load.
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var scope = new URL(base).pathname;
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); } catch (e) {} });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var names = function () { return page.evaluate(function () { return caches.keys(); }); };
  var keys = function () {
    return page.evaluate(function (scope) {
      return caches.open('offline-1:' + scope).then(function (c) { return c.keys(); }).then(function (ks) { return ks.map(function (k) { return new URL(k.url).pathname; }); });
    }, scope);
  };
  var rows = function () { return page.$$eval('#m2-list .m2-map', function (bs) { return bs.map(function (x) { return { id: x.dataset.stem, off: x.classList.contains('m2-off'), tip: x.getAttribute('data-tip') || '' }; }); }); };
  var shown = function () { return page.evaluate(function () { var i = document.getElementById('m2-img'); return !!i && i.style.visibility !== 'hidden' && (i.naturalWidth > 0 || i.tagName.toLowerCase() === 'svg'); }); };

  // A: the first visit
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'));
  await page.waitForFunction(function () { return navigator.serviceWorker && navigator.serviceWorker.controller; }, null, { timeout: 30000 }).catch(function () {});
  ok('A a worker controls the page', await page.evaluate(function () { return !!navigator.serviceWorker.controller; }));
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.visibility !== 'hidden'; }, null, { timeout: 30000 }).catch(function () {});
  var until = async function (want, ms) {   // the kept files once they hold every path of want (or ms passed)
    var t = Date.now(), k;
    do { k = await keys().catch(function () { return []; }); if (want.every(function (p) { return typeof p === 'function' ? k.some(p) : k.indexOf(p) >= 0; })) break; await wait(1000); } while (Date.now() - t < ms);
    return k;
  };
  var pic = function (p) { return /test-glycolysis-graphml.*\.svg$/.test(p); }, own = function (p) { return /^\/downloads\/test-glycolysis-graphml\.graphml$/.test(p); };
  var k = await until([scope, '/index.json', pic, own], 60000);
  ok('A the page kept', k.indexOf(scope) >= 0, k.length + ' files kept');
  ok('A the list kept', k.indexOf('/index.json') >= 0);
  ok('A the map shown kept (picture)', k.some(function (p) { return /test-glycolysis-graphml.*\.svg$/.test(p); }));
  ok('A the map shown kept (its own file)', k.some(function (p) { return /^\/downloads\/test-glycolysis-graphml\.graphml$/.test(p); }));
  var size = await page.evaluate(function () { return fetch('/index.json').then(function (r) { return r.json(); }).then(function (l) { return l.filter(function (m) { return m.size > 0; }).length + ' of ' + l.length; }); });
  ok('A sizes in the index', !/^0 of/.test(size), size);

  // D first part: the Edit tab opened online, the drawing code fetched ahead (a page with no editor: D skipped)
  var hasEd = await page.evaluate(function () { return getComputedStyle(document.documentElement).getPropertyValue('--m2-edit').trim() === '1'; });
  if (!hasEd) console.log('skip  D: no editor on this page (--m2-edit 0)');
  if (hasEd) {
  await page.keyboard.press('e').catch(function () {});
  await page.waitForFunction(function () { return !!window.m2Editor; }, null, { timeout: 30000 }).catch(function () {});
  var code = ['/editor/editor.js', '/renderers/converter/cdrender.js', '/renderers/converter/sbgn_edit.js', '/renderers/yrender/yrender.js'];
  k = await until(code.map(function (f) { return scope.replace(/\/$/, '') + f; }), 90000);
  code.forEach(function (f) {
    ok('D code kept ahead: ' + f, k.indexOf(scope.replace(/\/$/, '') + f) >= 0);
  });
  await page.keyboard.press('e').catch(function () {});
  await wait(1000);
  }

  // B: a reload offline
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(function (e) { ok('B reload offline', false, e.message); });
  await page.waitForFunction(function () { return document.querySelectorAll('#m2-list .m2-map').length > 3; }, null, { timeout: 20000 }).catch(function () {});
  var r = await rows();
  ok('B the list shown offline', r.length > 3, r.length + ' maps');
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.visibility !== 'hidden'; }, null, { timeout: 20000 }).catch(function () {});
  ok('B the map shown offline', await shown());

  // C: a map not kept (its picture taken out of the copies). Setup 2's list is small (43 maps), so the whole list is kept
  // ahead: the copies are let settle first (one still being written would come back) and the browser's own cache is
  // cleared after (it answers the worker's fetch offline, and the answer is kept again)
  var gone = r.filter(function (x) { return x.id !== 'test-glycolysis-graphml'; })[0].id;
  for (var t0 = Date.now(), n0 = -1, same = 0; Date.now() - t0 < 60000 && same < 3; await wait(1000)) { var kn = (await keys().catch(function () { return []; })).length; same = kn === n0 ? same + 1 : 0; n0 = kn; }
  await page.evaluate(function (a) {
    return caches.open('offline-1:' + a.scope).then(function (c) {
      return c.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return new URL(k.url).pathname.indexOf('/' + a.id) >= 0 && /\.(svg|png)$/.test(new URL(k.url).pathname); }).map(function (k) { return c.delete(k); })); });
    });
  }, { scope: scope, id: gone });
  await (await ctx.newCDPSession(page)).send('Network.clearBrowserCache');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(function () { return document.querySelector('#m2-list .m2-map.m2-off'); }, null, { timeout: 15000 }).catch(function () {});
  r = await rows();
  var g = r.filter(function (x) { return x.id === gone; })[0];
  ok('C the map not kept is grey', g && g.off, gone);
  ok('C its tip says Not available offline', g && /Not available offline/.test(g.tip));
  ok('C the kept map is not grey', r.filter(function (x) { return x.id === 'test-glycolysis-graphml'; }).every(function (x) { return !x.off; }));
  await page.click('#m2-list .m2-map[data-key~="' + gone + '"]');
  await page.waitForSelector('#m2-offnote', { timeout: 8000 }).catch(function () {});
  var note = await page.evaluate(function () { var n = document.getElementById('m2-offnote'); return !!n && /Not available offline/.test(n.textContent); });
  ok('C chosen, the view says Not available offline (or the browser\'s own cache still had the picture)', note || await shown(), note ? 'the note' : 'the picture');
  await page.click('#m2-list .m2-map[data-key~="test-glycolysis-graphml"]');
  await wait(1500);
  ok('C the note goes with a kept map', !(await page.$('#m2-offnote')));

  // D: the editor offline on the kept map
  if (hasEd) {
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2-editing'); }, null, { timeout: 20000 }).catch(function () {});
  ok('D editing starts offline', !!(await page.$('.m2-editing')));
  var red = await M.status(page);
  ok('D no red line', !/did not load|not found/.test(red), red);
  await page.keyboard.press('e').catch(function () {});
  }

  // E: online again, nothing grey
  await ctx.setOffline(false);
  await page.waitForFunction(function () { return !document.querySelector('#m2-list .m2-map.m2-off'); }, null, { timeout: 30000 }).catch(function () {});   // 10 s was short on GitHub's machines (Compare renderers 52388011095, green here)
  var greyE = (await rows()).filter(function (x) { return x.off; });
  ok('E online, nothing grey', !greyE.length, JSON.stringify(greyE).slice(0, 300));

  // F: a new page (marked by this script, a newer release: its BUILD one higher) taken with a connection, kept for
  // offline: the kept page answers the reload and the new one is staged behind it, then taken by the page itself at a
  // quiet moment (sw.js FIRST 'kept', the default), or at the next reload
  var mark = 'm2-test-' + Date.now();
  await ctx.route(function (u) { return u.pathname === scope; }, async function (route) {
    var res = await route.fetch(); var t = await res.text();
    t = t.replace(/var BUILD = '\?v=(\d+)'/, function (m, n) { return "var BUILD = '?v=" + (+n + 1) + "'"; });
    route.fulfill({ response: res, body: t.replace('</body>', '<i id="' + mark + '"></i></body>') });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(function (m) { return !!document.getElementById(m); }, mark, { timeout: 30000, polling: 250 }).catch(function () {});
  ok('F the new page taken online', !!(await page.$('#' + mark)));
  await ctx.unroute(function (u) { return u.pathname === scope; });
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  ok('F offline, the newest page kept', !!(await page.$('#' + mark)));
  await ctx.setOffline(false);

  // G, the kill switch, is tried by a release instead: this script cannot serve its own sw.js, the browser's update
  // check of the worker passes no route. A release with KILL true in one copy, then a visit with a profile that holds
  // the worker: no worker and no copies after it; KILL false again, both back.
  ok('no page error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
