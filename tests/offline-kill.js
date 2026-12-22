// The kill switch of the page kept for offline (sw.js, KILL): a release with KILL true drops every copy its scope kept
// and lets the worker go; with KILL false again, the next visit registers it and keeps the page as before. The browser
// fetches a worker's script past the test's routes, so the site is served here: a local server passes every request on
// to the live site and answers /sw.js with the live worker, KILL set as the part needs (localhost counts as a secure
// address, so the browser registers a worker there).
//   node tests/offline-kill.js [base address] [--local]
// --local: the root page's viewer and sw.js of the working tree served in place of the live ones (as tests/offline.js).
// Parts: A a visit keeps the page (worker and copies); B a release with KILL true, the tab closed: at the next visit no
// worker and no copy, and offline the page no longer opens; C KILL false again: the worker back and the page kept, opening offline.
// B's 8 s catch the page making the dropped store again (offOpen) only when the page reads its copies in that time: 1 of
// 2 runs without the fix; a deterministic check needs a tab that a KILL worker controls, which KILL never
// claims.
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright'), http = require('http'), cp = require('child_process');
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {   // Node's fetch takes the proxy only when told at start
  var run = cp.spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: Object.assign({}, process.env, { NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' }) });
  process.exit(run.status === null ? 1 : run.status);
}
var path = require('path'), args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
function viewerHunks() {   // per piece of the root page's viewer changed since HEAD, [old, new] with its context, then trimmed by
  // one line a side at a time (context Jekyll rewrote, a liquid tag, does not match the page)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [], tries = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    for (var k = 0; k < 3 && o.length - 2 * k > 0; k++) tries.push([o.slice(k, o.length - k).join('\n'), n.slice(k, n.length - k).join('\n')]);
    out.push(tries);
  });
  return out;
}
var hunks = local ? viewerHunks() : [];
var base = (process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/').replace(/\/?$/, '/');
var origin = new URL(base).origin, scope = new URL(base).pathname;
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var S = { kill: false, sw: 0 };
  var seen = {};
  var live = function (u) {   // the live site's answer, fetched once per address and kept for the run; a request the proxy
    // leaves hanging is tried again. Without both, hung requests held the browser's connections to this server, the old
    // worker never went idle and the new one never took over: a false failure of B.
    if (!seen[u]) seen[u] = (async function () {
      for (var i = 0; ; i++) {
        try { var r = await fetch(origin + u, { redirect: 'manual', signal: AbortSignal.timeout(10000) }); return { status: r.status, headers: r.headers, body: Buffer.from(await r.arrayBuffer()) }; }
        catch (e) { if (i >= 3) { delete seen[u]; throw e; } }
      }
    })();
    return seen[u];
  };
  var server = http.createServer(async function (req, res) {
    try {
      var r = await live(req.url), body = r.body, h = {};
      ['content-type', 'location'].forEach(function (k) { if (r.headers.get(k)) h[k] = r.headers.get(k); });
      if (new URL(req.url, origin).pathname === scope + 'sw.js') {
        S.sw++;
        var t = local ? require('fs').readFileSync(path.join(here, 'sw.js'), 'utf8') : body.toString('utf8');
        if (!/var KILL = false;/.test(t)) throw new Error('sw.js has no "var KILL = false;" line');
        body = Buffer.from(S.kill ? t.replace('var KILL = false;', 'var KILL = true;') : t, 'utf8');
        h['cache-control'] = 'no-store';
      } else if (local && new URL(req.url, origin).pathname === scope) {
        var html = body.toString('utf8'), miss = 0;
        hunks.forEach(function (tries) {
          var x = tries.filter(function (y) { return y[0] && html.indexOf(y[0]) >= 0; })[0];
          if (x) html = html.replace(x[0], function () { return x[1]; }); else miss++;
        });
        if (miss && !S.missSaid) { S.missSaid = 1; ok('the viewer\'s changes applied to the page', false, miss + ' of ' + hunks.length + ' missed'); }
        body = Buffer.from(html, 'utf8');
      }
      res.writeHead(r.status, h); res.end(body);
    } catch (e) { res.writeHead(502, { 'content-type': 'text/plain' }); res.end(String(e && e.message)); }
  });
  await new Promise(function (r) { server.listen(0, '127.0.0.1', r); });
  var at = 'http://localhost:' + server.address().port + scope;
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); } catch (e) {} });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var state = function () {
    return page.evaluate(function () {
      return Promise.all([navigator.serviceWorker.getRegistrations(), caches.keys()]).then(function (a) {
        return { workers: a[0].length, control: !!navigator.serviceWorker.controller, caches: a[1].filter(function (k) { return k.indexOf('offline-') === 0; }) };
      });
    });
  };
  var kept = function () {   // the paths the scope's copy holds
    return page.evaluate(function (s) {
      return caches.keys().then(function (ks) {
        var n = ks.filter(function (k) { return k.indexOf('offline-') === 0 && k.slice(k.indexOf(':') + 1) === s; })[0];
        return n ? caches.open(n).then(function (c) { return c.keys(); }).then(function (k) { return k.map(function (x) { return new URL(x.url).pathname; }); }) : [];
      });
    }, scope);
  };
  var until = async function (f, ms) { var t = Date.now(), v; do { v = await f().catch(function (e) { if (process.env.DEBUG) console.log("   until: " + e.message.split("\n")[0]); return null; }); if (v) return v; await wait(1000); } while (Date.now() - t < ms); return v; };
  var opensOffline = async function () {   // 'opened': the list shown from the copies; 'none': no page of the site at all (the
    // browser's own error page); anything else (a page of the site that did not draw its list) is neither
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(function () {});
    // any row: the list drawn from the copies (a visitor's list may be short: the site's maps may change)
    var got = await page.waitForFunction(function () { return document.querySelectorAll('#m2-list .m2-map').length > 0; }, null, { timeout: 15000 }).then(function () { return 'opened'; }, function () { return null; });
    if (!got) got = await page.evaluate(function () { return document.querySelector('.m2') ? 'a page of the site without its list' : 'none'; }).catch(function () { return 'none'; });
    await ctx.setOffline(false);
    return got;
  };
  // A: a visit keeps the page
  await page.goto(await mapAddr.url(at), { waitUntil: 'domcontentloaded', timeout: 60000 });
  var st = await until(async function () { var s = await state(); return s.control && s; }, 30000);
  ok('A a worker controls the page', st && st.control);
  var k = await until(async function () { var p = await kept(); return p.indexOf(scope) >= 0 && p.indexOf(scope + 'index.json') >= 0 && p; }, 60000);
  ok('A the page and the list kept', !!k, (k || []).length + ' files kept');
  ok('A offline, the page opens from the copy', (st = await opensOffline()) === 'opened', st);

  // B: a release with KILL true. The visit that fetches it installs it, but the old worker hands over only once it is idle
  // or no tab uses it, and an open page fetching the maps' files keeps it busy for a while (measured: from one
  // second to several minutes), so the tab is closed and the site opened again, as a reader comes back.
  S.kill = true;
  var before = S.sw;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.evaluate(function () { return navigator.serviceWorker.getRegistration().then(function (g) { return g && g.update(); }); }).catch(function () {});
  ok('B the new worker fetched', S.sw > before, (S.sw - before) + ' fetches of sw.js');
  await page.close();
  page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.goto(await mapAddr.url(at), { waitUntil: 'domcontentloaded', timeout: 60000 });
  st = await until(async function () { var s = await state(); return !s.workers && !s.caches.length && s; }, 30000);
  if (st) { await wait(8000); st = await state(); }   // and stays so
  ok('B no worker after the next visit', st && !st.workers, st ? st.workers + ' workers' : 'still there');
  ok('B no copy kept, 8 s on', st && !st.caches.length, st ? st.caches.join(', ') : '');
  await page.reload({ waitUntil: 'domcontentloaded' });   // a page registers the worker again at each load: it only repeats the drop
  st = await until(async function () { var s = await state(); return !s.workers && !s.caches.length && s; }, 30000);
  if (st) { await wait(8000); st = await state(); }
  ok('B a second visit leaves neither, 8 s on', st && !st.workers && !st.caches.length);
  ok('B offline, no page of the site opens', (st = await opensOffline()) === 'none', st);

  // C: KILL false again
  S.kill = false;
  await page.goto(await mapAddr.url(at), { waitUntil: 'domcontentloaded', timeout: 60000 });
  st = await until(async function () { var s = await state(); return s.control && s; }, 30000);
  ok('C the worker back', st && st.control);
  k = await until(async function () { var p = await kept(); return p.indexOf(scope) >= 0 && p.indexOf(scope + 'index.json') >= 0 && p; }, 60000);
  ok('C the page kept again', !!k, (k || []).length + ' files kept');
  ok('C offline, the page opens again', (st = await opensOffline()) === 'opened', st);

  ok('no page error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  server.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
