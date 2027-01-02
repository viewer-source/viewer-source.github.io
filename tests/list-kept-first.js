// The map list at a reload comes from the copy the site's worker kept, never waiting on the network: with the worker in
// control, index.json's network answer held for HOLD ms, the list and the map are shown long before it comes, and when
// it comes the list is the network's (the shown map, changed there, swapped for its new version in place). Live, with the site's worker.
//   node tests/list-kept-first.js [address] [--local]
// --local: the working tree's changes to atlas-app.html since REV (default HEAD) put into the live page as the demo's
// build fills it in (the index's address)
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';   // the worker's own fetches pass the test's routes
var { chromium } = require('playwright'), path = require('path'), os = require('os'), fs = require('fs'), cp = require('child_process');
var url = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/#glycolysis-cardiac';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), HOLD = 15000;
function hunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  var fill = function (t) { return t.split('{{ include.index | relative_url }}').join('/index.json'); };
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([fill(o.join('\n')), fill(n.join('\n'))]);
  });
  return out;
}
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var H = local ? hunks() : [], prof = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-first-'));
  var ctx = await chromium.launchPersistentContext(prof, { headless: true, serviceWorkers: 'allow', viewport: { width: 1400, height: 800 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
  var hold = false, renamed = null, errs = [], t0 = 0, asked = {}, shownId = (url.split('#')[1] || '').split('/')[0];
  await ctx.route(function (u) { return u.origin === new URL(url).origin; }, async function (r) {
    var u = new URL(r.request().url()); asked[u.pathname + u.search] = 1;
    var res = await r.fetch().catch(function () { return null; });
    if (!res) return r.abort().catch(function () {});
    var body = await res.body().catch(function () { return null; });
    if (!body) return r.abort().catch(function () {});
    if ((u.pathname === '/' || u.pathname === '/index.html') && H.length) {
      var t = body.toString(), miss = 0;
      H.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) ok('the working tree applies to the page', false, miss + ' of ' + H.length);
      body = Buffer.from(t);
    }
    if (u.pathname === '/index.json' && hold) {
      var l = JSON.parse(body.toString()), m0 = l.filter(function (m) { return m.id === shownId; })[0]; if (m0) { m0.v = 'network' + Date.now().toString(36); renamed = m0.image.split('?')[0] + '?v=' + m0.v; } body = Buffer.from(JSON.stringify(l));
      await new Promise(function (s) { setTimeout(s, HOLD); });
    }
    return r.fulfill({ response: res, body: body }).catch(function () {});
  });
  var page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(6000);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(5000);   // the worker in control, the index kept
  ok('the worker in control', await page.evaluate(function () { return !!navigator.serviceWorker.controller; }));
  hold = true;
  t0 = Date.now();
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(function () { return document.querySelectorAll('#m2-list .m2-map').length > 3; }, null, { timeout: HOLD + 20000, polling: 100 }).catch(function () {});
  var tl = Date.now() - t0;
  ok('the list shown before the network\'s index answers', tl < HOLD - 3000, tl + ' ms, the index held ' + HOLD + ' ms');
  var shown = await page.evaluate(function () { var v = document.getElementById('m2-view'); return !!v && Array.prototype.some.call(v.querySelectorAll('img, svg'), function (e) { var r = e.getBoundingClientRect(); return r.width > 100 && r.height > 100; }); });
  ok('the map shown before it too', shown && Date.now() - t0 < HOLD);
  for (var w = 0; w < 120 && !(renamed && asked[renamed]); w++) await page.waitForTimeout(500);   // the held answer, then the new version's picture asked for
  ok('the network\'s list taken when it comes: the shown map swapped for its new version', !!renamed && !!asked[renamed], renamed)
  var fl = await page.evaluate(function () { return (window.__failures || []).map(function (f) { return f.where + ': ' + f.what; }); });
  if (fl.length) console.log('failures: ' + fl.slice(0, 5).join(' | '));
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close(); fs.rmSync(prof, { recursive: true, force: true });
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
