// Several hard reloads in quick succession (Shift+Cmd+R), as the connected owner, with the offline copy's worker allowed:
// the page's loading ends (load event, the frame stops loading) within LIMIT s of the last reload and starts no further
// navigation by itself. Case: the owner's tab kept its spinner for minutes after several hard reloads of
// Glycolysis and MAPK cascade; not reproduced here yet, kept so a cause found later has its check.
// GitHub is played by `gh api` (reads only, every answer held DELAY ms), as tests/public-version-save.js does.
//   node tests/hard-reloads.js [address] [--soft] [--edit] [--local]   (--soft: ordinary reloads, the page under its worker;
//   --edit: editing started before the reloads; --local: the working tree's editor in the live page)   env: N reloads (7), GAP ms between them (400), DELAY (600), LIMIT (15)
var { chromium } = require('playwright'), cp = require('child_process');
var args = process.argv.slice(2), soft = args.indexOf('--soft') >= 0, edit = args.indexOf('--edit') >= 0, local = args.indexOf('--local') >= 0;
var URL0 = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/#fncvwrqj';
var N = +(process.env.N || 7), GAP = +(process.env.GAP || 400), DELAY = +(process.env.DELAY || 600), LIMIT = +(process.env.LIMIT || 15);
var cache = {};
function gh(pq, raw) { var k = (raw ? 'R' : 'J') + pq; if (cache[k]) return cache[k];
  return cache[k] = new Promise(function (res) { var a = ['api', '-i', pq]; if (raw) a.splice(1, 0, '-H', 'Accept: application/vnd.github.raw');
    cp.execFile('gh', a, { maxBuffer: 1 << 28 }, function (e, out) { out = String(out || ''); var i = out.indexOf('\r\n\r\n'); if (i < 0) i = out.indexOf('\n\n');
      res({ status: +(out.slice(0, i).match(/HTTP\/[\d.]+ (\d+)/) || [0, e ? 404 : 200])[1], body: out.slice(i).replace(/^\s+/, '') }); }); }); }
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), bad = 0;
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); localStorage.setItem('atlas-remind-off', '{"site":1}'); localStorage.setItem('atlas-edit-token', 'test-token'); } catch (e) {} });
  if (local) { var ed = require('./editor-now.js')(require('path').join(__dirname, '..')); await ctx.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  await ctx.route('https://api.github.com/**', async function (route) { var r = route.request(), u = new URL(r.url());
    if (r.method() !== 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"content":{"sha":"t"}}' });   // writes never sent
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"permissions":{"push":true}}' });
    await new Promise(function (s) { setTimeout(s, DELAY); });
    var raw = /raw/.test(r.headers().accept || ''), x = await gh(u.pathname.slice(1) + u.search, raw);
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', body: x.body }).catch(function () {}); });
  var page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), t0 = Date.now(), T = function () { return (Date.now() - t0) / 1000; };
  await cdp.send('Page.enable');
  var loading = false, starts = [], stops = [];
  cdp.on('Page.frameStartedLoading', function () { loading = true; starts.push(T()); });
  cdp.on('Page.frameStoppedLoading', function () { loading = false; stops.push(T()); });
  await page.goto(URL0, { waitUntil: 'load' });
  if (edit) { await page.keyboard.press('e'); await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 180000 }).catch(function () {}); }
  await page.waitForTimeout(soft ? 70000 : 8000);   // soft: past the offline copy's quiet minute, the page under its worker
  var ctl = await page.evaluate(function () { return !!navigator.serviceWorker.controller; });
  console.log((ctl ? 'ok    ' : 'WRONG ') + 'the offline worker controls the page before the reloads'); if (!ctl) bad++;
  for (var i = 0; i < N; i++) { cdp.send('Page.reload', { ignoreCache: !soft }).catch(function () {}); await page.waitForTimeout(GAP); }
  var last = T();
  while (loading && T() - last < LIMIT) await page.waitForTimeout(250);
  var took = stops.length ? stops[stops.length - 1] - last : Infinity;
  var ok1 = !loading; console.log((ok1 ? 'ok    ' : 'WRONG ') + 'loading ended ' + (ok1 ? took.toFixed(1) + ' s' : 'not within ' + LIMIT + ' s') + ' after the last of ' + N + (soft ? ' reloads' : ' hard reloads')); if (!ok1) bad++;
  var n0 = starts.length; await page.waitForTimeout(20000);
  var more = starts.filter(function (t) { return t > last + 1; }).length - 0, ok2 = starts.length === n0 && !loading;
  console.log((ok2 ? 'ok    ' : 'WRONG ') + 'no load started by the page itself in the 20 s after' + (ok2 ? '' : ' (' + (starts.length - n0) + ' started, loading ' + loading + ')')); if (!ok2) bad++;
  await b.close(); process.exit(bad ? 1 : 0);
})();
