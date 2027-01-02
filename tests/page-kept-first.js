// The page kept first (sw.js FIRST 'kept', this browser's switch atlas-sw-first while on trial): a reload is answered by
// the page the worker kept, never waiting on the network; a release found behind it is kept only with its code, so the
// next reload shows it whole; the page served keeps its own code meanwhile; KILL still drops every copy and the worker.
// The browser fetches a worker's script past the routes, so the site is served here from localhost: every address
// passed on to the live site, /sw.js the working tree's, a release made by the server (the page marked, one code file
// at a new version).
//   node tests/page-kept-first.js [--local]
// --local: the page with the working tree's changes to atlas-app.html since REV (default HEAD), as the demo's build fills
// them in (the switch's registration is the page's)
var { chromium } = require('playwright'), http = require('http'), cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {   // Node's fetch takes the proxy only when told at start
  var run = cp.spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: Object.assign({}, process.env, { NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1', NO_PROXY: 'localhost,127.0.0.1', no_proxy: 'localhost,127.0.0.1' }) });
  process.exit(run.status === null ? 1 : run.status);
}
var LIVE = 'https://viewer-source.github.io', here = path.join(__dirname, '..'), bad = 0, S = { release: false, kill: false, hold: 0, asked: {} };
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var seen = {}, FILE = '', local = process.argv.indexOf('--local') > 0;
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
var H = local ? hunks() : [];
function live(u) { if (!seen[u]) seen[u] = fetch(LIVE + u, { redirect: 'manual', signal: AbortSignal.timeout(20000) }).then(async function (r) { return { status: r.status, type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) }; }, function (e) { delete seen[u]; throw e; }); return seen[u]; }
(async function () {
  var server = http.createServer(async function (req, res) {
    try {
      var p = new URL(req.url, LIVE).pathname, r = await live(req.url.split('?')[0] === '/' ? '/' : req.url), body = r.body;
      S.asked[req.url] = (S.asked[req.url] || 0) + 1;
      if (p === '/sw.js') { var t = fs.readFileSync(path.join(here, 'sw.js'), 'utf8'); body = Buffer.from(S.kill ? t.replace('var KILL = false;', 'var KILL = true;') : t); }
      if (p === '/' && H.length) {
        var tx = body.toString(), miss = 0;
        H.forEach(function (h) { if (tx.indexOf(h[0]) < 0) miss++; else tx = tx.replace(h[0], function () { return h[1]; }); });
        if (miss && !S.missSaid) { S.missSaid = 1; ok('the working tree applies to the page', false, miss + ' of ' + H.length); }
        body = Buffer.from(tx);
      }
      if (p === '/' && S.release) {
        var h = body.toString(), m = /var CODE_V = (\{[^\n]*?\});/.exec(h), cv = JSON.parse(m[1]);
        S.ver = cv[FILE] = 'rel' + Date.now().toString(36); h = h.replace(m[0], 'var CODE_V = ' + JSON.stringify(cv) + ';').replace('</body>', '<meta name="m2-release-test" content="new"></body>'); body = Buffer.from(h);
      }
      if (p === '/' && S.hold) await wait(S.hold);
      res.writeHead(r.status, { 'content-type': r.type || 'application/octet-stream', 'cache-control': p === '/sw.js' ? 'no-store' : 'no-cache' });
      res.end(body);
    } catch (e) { res.writeHead(502); res.end(); }
  });
  await new Promise(function (r) { server.listen(0, '127.0.0.1', r); });
  var base = 'http://localhost:' + server.address().port + '/', prof = fs.mkdtempSync(path.join(os.tmpdir(), 'page-kept-'));
  var ctx = await chromium.launchPersistentContext(prof, { headless: true, serviceWorkers: 'allow', viewport: { width: 1300, height: 800 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); localStorage.setItem('atlas-sw-first', 'kept'); localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
  var page = ctx.pages()[0] || await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var state = function () { return page.evaluate(function () { var c = navigator.serviceWorker.controller; return { ctl: c ? c.scriptURL : '', mark: !!document.querySelector('meta[name="m2-release-test"]') }; }); };
  await page.goto(base + '#glycolysis-cardiac', { waitUntil: 'load' }); await wait(6000);
  await page.reload({ waitUntil: 'load' }); await wait(6000);
  await page.reload({ waitUntil: 'load' }); await wait(4000);
  var s = await state();
  ok('the worker with the switch in control', /sw\.js\?first=kept$/.test(s.ctl), s.ctl);
  S.hold = 20000; var t0 = Date.now();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); var tp = Date.now() - t0;
  ok('a reload answered by the kept page, the network held 20 s', tp < 5000, tp + ' ms');
  S.hold = 0; await wait(21000);
  FILE = await page.evaluate(function () {   // a code file this browser kept: the release's new version of it is staged
    var m = /var CODE_V = (\{[^\n]*?\});/.exec(document.documentElement.outerHTML), cv = m ? JSON.parse(m[1]) : {};
    return caches.keys().then(function (ks) { return caches.open(ks.filter(function (k) { return k.indexOf('offline-') === 0; })[0]); }).then(function (c) { return c.keys(); })
      .then(function (ks) { var p = ks.map(function (k) { return new URL(k.url).pathname.slice(1); }); return Object.keys(cv).filter(function (f) { return p.indexOf(f) >= 0 && /\.js$/.test(f); })[0] || ''; });
  });
  ok('a code file kept to stage', !!FILE, FILE);
  S.release = true;
  await page.reload({ waitUntil: 'load' }); s = await state();
  ok('the reload after a release still shows the release kept', !s.mark);
  for (var i = 0; i < 40 && !S.asked['/' + FILE + '?v=' + S.ver]; i++) await wait(500);
  ok('the new release\'s code file fetched behind it', !!S.asked['/' + FILE + '?v=' + S.ver], FILE + '?v=' + S.ver);
  await wait(3000);
  var n0 = S.asked['/' + FILE + '?v=' + S.ver] || 0;
  await page.reload({ waitUntil: 'load' }); await wait(3000); s = await state();
  ok('the next reload shows the new release', s.mark);
  var got = await page.evaluate(function (u) { return fetch(u).then(function (r) { return r.status; }); }, base + FILE + '?v=' + S.ver);
  ok('its code file answered from the staged copy, not the network', got === 200 && (S.asked['/' + FILE + '?v=' + S.ver] || 0) === n0, 'network asks ' + n0 + ' -> ' + (S.asked['/' + FILE + '?v=' + S.ver] || 0));
  S.kill = true; await page.close(); page = await ctx.newPage(); await page.goto(base, { waitUntil: 'load' }); await wait(5000); await page.close(); await wait(3000);
  page = await ctx.newPage(); await page.goto(base, { waitUntil: 'load' }); await wait(4000);
  var k = await page.evaluate(function () { return Promise.all([navigator.serviceWorker.getRegistrations(), caches.keys()]).then(function (x) { return { regs: x[0].length, caches: x[1].filter(function (n) { return n.indexOf('offline-') === 0; }).length }; }); });
  ok('KILL drops the worker and every copy, the switch on', k.regs === 0 && k.caches === 0, JSON.stringify(k));
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close(); server.close(); fs.rmSync(prof, { recursive: true, force: true });
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
