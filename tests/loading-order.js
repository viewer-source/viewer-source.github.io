// The loading order (book/loading-order.md, How it is checked): a first visit, the visitor doing nothing, then
// clicking, then pressing Edit; slowed (80 ms, 3 MB/s, the CPU four times slower) but where said.
//   1. The editor's code not asked for before the first map is shown; when the first map is shown written out (target
//      1 s of the page's start, a check once step 2 is built).
//   2. Not slowed: no task on the page's thread over 200 ms in the first 15 s after the first view while the visitor
//      does nothing (slowed, the viewer's own pictures already pass it, so there the times are written out only).
//   3. Not slowed: only the shown map's own file read ahead for editing; no other map's file.
//   4. A click on the next map at 3 s: its picture swapped in under 300 ms.
//   5. Edit pressed at 5 s: editing ready within 1 s.
//   6. Bytes per tier written out, so growth shows.
//   node tests/loading-order.js [base address] [--local] [--fast] [--no-editor]
// --local: the working tree's editor, renderers and viewer page routed into the live page (the page's changes since REV, default
// HEAD); --fast: nothing slowed (a quick look); --no-editor: the editor's code refused, the viewer alone (to compare; part A
// only). Exit 1 when a check fails.
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, fast = args.indexOf('--fast') >= 0, noEditor = args.indexOf('--no-editor') >= 0;
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
var MAPFILE = /\.(graphml|xml|sbgn|sbgnml|sbml)(\?|$)/;
function viewerHunks() {   // [old, new] pieces of the viewer's page changed since REV, applied to the live page's text
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
function tier(u) {
  if (/\/editor\/editor\.js/.test(u)) return 'editor';
  if (/\/renderers\//.test(u)) return 'renderers';
  if (MAPFILE.test(u.split('#')[0])) return 'map files';
  if (/\.(svg|png|jpg|webp)(\?|$)/.test(u)) return 'pictures';
  if (/\.json(\?|$)/.test(u)) return 'click data and lists';
  return 'page and other';
}
(async function () {
  var b = await chromium.launch(), bad = 0, ed = local ? require('./editor-now.js')(here) : null, hunks = local ? viewerHunks() : null;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var open = async function (slow) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), reqs = [], errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await page.route(/\/renderers\/[\w\/.-]+\.js(\?|$)/, function (r) {   // the working tree's renderers and converter scripts (the read-ahead's worker among them)
        var f = path.join(here, 'renderers', r.request().url().split('/renderers/')[1].split('?')[0]);
        if (require('fs').existsSync(f)) r.fulfill({ contentType: 'application/javascript', body: require('fs').readFileSync(f, 'utf8') }); else r.continue();
      });
      await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text(), miss = 0;
        hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
        if (miss) { bad++; console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')'); }
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
      });
    }
    if (noEditor) await page.route(/\/editor\/editor\.js/, function (r) { r.abort(); });
    var cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    if (slow) {
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 80, downloadThroughput: 3e6, uploadThroughput: 1e6 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    var byId = {};
    cdp.on('Network.requestWillBeSent', function (e) { byId[e.requestId] = { url: e.request.url, at: e.wallTime, bytes: 0 }; });
    cdp.on('Network.loadingFinished', function (e) { var r = byId[e.requestId]; if (r) { r.bytes = e.encodedDataLength; reqs.push(r); } });
    await page.addInitScript(function () {
      window.__lt = []; window.__shown = null; window.__editTab = null;
      try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
      (function look() {
        var h = document.documentElement, g = document.querySelector('.m2'), t = performance.now();
        if (window.__shown == null && g && !h.classList.contains('m2-hold') && document.querySelector('#m2-img') && document.querySelector('#m2-img').style.visibility !== 'hidden') window.__shown = Math.round(t);
        var eb = document.querySelector('#m2-rail .m2-ri[data-win="edit"]');
        if (window.__editTab == null && eb && eb.offsetParent) window.__editTab = Math.round(t);
        if (t < 30000) requestAnimationFrame(look);
      })();
    });
    var t0 = Date.now();
    await page.goto(base, { waitUntil: 'commit' });
    var nav = await page.evaluate(function () { return performance.timeOrigin; });
    return { ctx: ctx, page: page, reqs: reqs, errs: errs, t0: t0, rel: function (r) { return Math.round(r.at * 1000 - nav); } };
  };
  var mb = function (n) { return (n / 1048576).toFixed(2) + ' MB'; };

  // A. The visitor does nothing for 15 s: slowed for the first view, not slowed for the freezes and the files read
  var A, page, s, reqs, after, longest, sum;
  var visit = async function (slow) {
    console.log('-- A first visit, nothing done for 15 s' + (slow ? ', slowed' : ', not slowed'));
    A = await open(slow); page = A.page;
    await page.waitForFunction(function () { return window.__shown != null; }, null, { timeout: 30000 }).catch(function () {});
    await page.waitForTimeout(15000);   // time must pass: a reader doing nothing for 15 s is what is measured
    s = await page.evaluate(function () { return { shown: window.__shown, edit: window.__editTab, lt: window.__lt, cur: document.getElementById('m2-title').textContent }; });
    reqs = A.reqs.slice().sort(function (x, y) { return x.at - y.at; });
    after = s.lt.filter(function (x) { return x[0] >= s.shown && x[0] < 15000; }); longest = after.reduce(function (a, x) { return Math.max(a, x[1]); }, 0);
    sum = function (lo, hi) { return s.lt.filter(function (x) { return x[0] >= lo && x[0] < hi; }).reduce(function (a, x) { return a + x[1]; }, 0); };
  };
  var freezes = function () {
    var big = after.filter(function (x) { return x[1] > 200; });
    return 'longest ' + longest + ' ms; blocked 0-3 s ' + sum(0, 3000) + ' ms, 3-8 s ' + sum(3000, 8000) + ' ms, 8-15 s ' + sum(8000, 15000) + ' ms' + (big.length ? '; over 200 ms at ' + big.map(function (x) { return x[0] + ' for ' + x[1]; }).join(', ') : '');
  };
  if (!fast) {
    await visit(true);
    console.log('      first map shown at ' + s.shown + ' ms (target 1 s, written out only until step 2: the viewer\'s script out of the page)');
    var edReq = reqs.filter(function (r) { return tier(r.url) === 'editor'; })[0];
    ok('1 the editor\'s code asked for after the first map is shown', noEditor || edReq && A.rel(edReq) >= s.shown, edReq ? 'asked at ' + A.rel(edReq) + ' ms' : 'not asked in 15 s');
    console.log('      Edit tab shown at ' + s.edit + ' ms; ' + freezes());
    ok('  no script errors', !A.errs.length, A.errs.slice(0, 3).join(' | '));
    await A.ctx.close();
  }
  await visit(false);
  ok('2 no task over 200 ms after the first view in the first 15 s', longest <= 200, freezes());
  var files = reqs.filter(function (r) { return tier(r.url) === 'map files'; }).map(function (r) { return r.url.split('?')[0].split('/').pop(); });
  var uniq = files.filter(function (f, i) { return files.indexOf(f) === i; });
  ok('3 at most the shown map\'s own files read ahead (' + s.cur + ')', uniq.length <= 2, uniq.length + ' map files: ' + uniq.slice(0, 6).join(', ') + (uniq.length > 6 ? ', ...' : ''));
  var tiers = {};
  reqs.forEach(function (r) { var k = tier(r.url); tiers[k] = (tiers[k] || 0) + r.bytes; });
  console.log('      bytes over the network in 15 s: ' + mb(reqs.reduce(function (a, r) { return a + r.bytes; }, 0)) + (local ? ' (the routed editor and page sent unpacked)' : ''));
  Object.keys(tiers).sort().forEach(function (k) { console.log('        ' + k + ': ' + mb(tiers[k])); });
  ok('  no script errors', !A.errs.length, A.errs.slice(0, 3).join(' | '));
  await A.ctx.close();
  if (noEditor) { await b.close(); return; }

  // B. A click on the next map at 3 s
  console.log('-- B the next map clicked 3 s after the first view');
  var B = await open(!fast); page = B.page;
  await page.waitForFunction(function () { return window.__shown != null; }, null, { timeout: 30000 }).catch(function () {});
  await page.waitForTimeout(3000);   // time must pass: the next map clicked 3 s after the first view
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  var dt = await page.evaluate(function () {
    var rows = Array.from(document.querySelectorAll('#m2-list .m2-map')).filter(function (r) { return r.offsetParent; });
    var cur = document.getElementById('m2-title').textContent, i = rows.findIndex(function (r) { return (r.querySelector('.m2-name') || r).textContent === cur; });
    var row = rows[i + 1] || rows[1], want = (row.querySelector('.m2-name') || row).textContent, t = performance.now();
    return new Promise(function (res) {
      row.click();
      (function w() {
        var im = document.getElementById('m2-img');
        if (document.getElementById('m2-title').textContent === want && im && im.style.visibility !== 'hidden') return res([Math.round(performance.now() - t), want]);
        if (performance.now() - t > 10000) return res([null, want]);
        requestAnimationFrame(w);
      })();
    });
  });
  ok('4 the next map swapped in under 300 ms', dt[0] != null && dt[0] < 300, dt[1] + ' in ' + dt[0] + ' ms');
  await B.ctx.close();

  // C. Edit pressed at 5 s
  console.log('-- C Edit pressed 5 s after the first view');
  var C = await open(!fast); page = C.page;
  await page.waitForFunction(function () { return window.__shown != null; }, null, { timeout: 30000 }).catch(function () {});
  await page.waitForTimeout(5000);   // time must pass: Edit pressed 5 s after
  var tab = await page.$('#m2-rail .m2-ri[data-win="edit"]');
  var visible = tab && await tab.isVisible();
  ok('5 the Edit tab there at 5 s', !!visible);
  if (visible) {
    var t1 = Date.now();
    await tab.click();
    var ready = await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n; }, null, { timeout: 15000 }).then(function () { return true; }, function () { return false; });
    var dt2 = Date.now() - t1;
    ok('5 editing ready within 1 s', ready && dt2 <= 1000, ready ? dt2 + ' ms' : 'not ready in 15 s');
  }
  ok('  no script errors', !C.errs.length, C.errs.slice(0, 3).join(' | '));
  await C.ctx.close();
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'All loading-order checks passed.');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
