// An SBGN-ML map with images on its units (the owner's APP breakdown, with images) drawn with its images from its first
// frame: never first as the glyphs' plain shapes and then again with the images ("First I see
// something and then I see something else"). As the connected owner, GitHub played from the data repository's real files
// (`gh api`, kept in the system's temporary folder by path and ref); the map opened by its address, then edit mode, then
// three reloads in edit mode. Every frame of the page is looked at (requestAnimationFrame): the map's drawing in view (an
// <img> of an SVG, read once per address, or the editor's own SVG) counted for its glyph labels and its <image>s.
// Wrong: a frame with the map drawn (its labels) and fewer images than the map has.
//   node tests/sbgn-images-first-draw.js [address] [--local]   env: N reloads (3)
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var URL0 = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/#pz65q4br';
var N = +(process.env.N || 3), OWNER = new URL(URL0).hostname.split('.')[0], REPO = OWNER + '/' + OWNER + '-data';
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var DISK = path.join(os.tmpdir(), 'images-first-draw-cache'); try { fs.mkdirSync(DISK, { recursive: true }); } catch (e) {}
var mem = {};
function gh(pq, raw) {   // a read of GitHub through `gh api`, kept on disk by address (the files do not change during a run)
  var k = (raw ? 'R' : 'J') + pq, f = path.join(DISK, require('crypto').createHash('sha1').update(k).digest('hex'));
  if (mem[k]) return mem[k];
  try { var h0 = JSON.parse(fs.readFileSync(f + '.json', 'utf8')); return mem[k] = Promise.resolve({ status: h0.status, etag: h0.etag, body: fs.readFileSync(f) }); } catch (e) {}
  return mem[k] = new Promise(function (res) {
    var a = ['api', '-i', pq]; if (raw) a.splice(1, 0, '-H', 'Accept: application/vnd.github.raw');
    cp.execFile('gh', a, { maxBuffer: 1 << 28, encoding: 'buffer', timeout: 90000 }, function (e, out) {
      out = out || Buffer.alloc(0); var i = out.indexOf('\r\n\r\n'), n = 4; if (i < 0) { i = out.indexOf('\n\n'); n = 2; }
      var head = out.slice(0, Math.max(i, 0)).toString(), st = +(head.match(/HTTP\/[\d.]+ (\d+)/) || [0, e ? 404 : 200])[1];
      var x = { status: st, etag: (head.match(/^etag: *(.+?)\s*$/mi) || [])[1] || null, body: i < 0 ? out : out.slice(i + n) };
      if (st === 200 && /[?&]ref=|\/git\/blobs\//.test(pq)) try { fs.writeFileSync(f, x.body); fs.writeFileSync(f + '.json', JSON.stringify({ status: st, etag: x.etag })); } catch (e2) {}
      res(x);
    });
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () {
    try { localStorage.setItem('atlas-remind-off', '{"site":1}'); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-say-test', '1'); } catch (e) {}
    // the frames: [ms since load, labels drawn, images drawn] each time either changes
    var seen = window.__frames = [], texts = {}, last = '';
    function count(svg) { return [(svg.match(/>sAPP</g) || []).length + (svg.match(/>c99</g) || []).length, (svg.match(/<image\b/g) || []).length]; }
    function look() {
      var r = [0, 0], st = document.querySelector('#m2-stage') || document.body;
      Array.prototype.forEach.call(st.querySelectorAll('img'), function (im) {
        var s = im.currentSrc || im.src; if (!s || im.offsetWidth < 200 || !im.complete) return;
        if (!(s in texts)) { texts[s] = null; fetch(s).then(function (x) { return x.text(); }).then(function (t) { texts[s] = t; }).catch(function () {}); }
        var c = texts[s] ? count(texts[s]) : null; if (c && c[0]) { r[0] += c[0]; r[1] += c[1]; }
      });
      Array.prototype.forEach.call(st.querySelectorAll('svg'), function (sv) {
        if (sv.getBoundingClientRect().width < 200 || getComputedStyle(sv).visibility === 'hidden') return;
        var c = count(sv.outerHTML); if (c[0]) { r[0] += c[0]; r[1] += c[1]; }
      });
      var k = r.join(' '); if (k !== last) { last = k; seen.push([Math.round(performance.now()), r[0], r[1]]); }
      requestAnimationFrame(look);
    }
    requestAnimationFrame(look);
  });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
  }
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url());
    if (r.method() !== 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"content":{"sha":"t"}}' });   // writes never sent
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"permissions":{"push":true}}' });
    var raw = /raw/.test(r.headers().accept || ''), x = await gh(u.pathname.slice(1) + u.search, raw);
    var h = { 'access-control-expose-headers': 'ETag, X-RateLimit-Remaining, X-RateLimit-Reset' }; if (x.etag) h.etag = x.etag;
    if (x.etag && r.headers()['if-none-match'] === x.etag) return route.fulfill({ status: 304, headers: h }).catch(function () {});
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', headers: h, body: x.body }).catch(function () {});
  });
  var want = 0;
  async function round(what) {   // until the map has been drawn with its images and stayed so 3 s, at most 120 s
    var t0 = Date.now(), F;
    for (;;) {
      await page.waitForTimeout(500);
      F = await page.evaluate(function () { return window.__frames.slice(); });
      var l = F[F.length - 1];
      if (l && l[1] && l[2] >= Math.max(want, 1) && performance.now) { var still = await page.evaluate(function () { return performance.now(); }) - l[0]; if (still > 3000) break; }
      if (Date.now() - t0 > 120000) break;
    }
    var drawn = F.filter(function (f) { return f[1] > 0; }), most = Math.max.apply(null, [0].concat(drawn.map(function (f) { return f[2]; })));
    if (!want) want = most;
    var short = drawn.filter(function (f) { return f[2] < want; });
    console.log('     ' + what + ': ' + F.map(function (f) { return f[0] + ' ms ' + f[1] + ' labels ' + f[2] + ' images'; }).join(' | '));
    if (!F.length) return ok(what + ': the drawing unchanged (' + want + ' images)', want > 0);   // nothing redrawn in view
    ok(what + ': the map drawn with its ' + want + ' images from its first frame', drawn.length && want > 0 && !short.length, short.length ? short.length + ' frames with fewer, first at ' + short[0][0] + ' ms: ' + short[0][2] + ' images' : 'never drawn with images');
  }
  await page.goto(URL0, { waitUntil: 'load' });
  await round('opened by its address, view mode');
  await page.evaluate(function () { window.__frames.length = 0; });
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 180000 }).catch(function () {});
  await round('edit mode entered');
  for (var i = 1; i <= N; i++) { await page.reload({ waitUntil: 'load' }); await round('reload ' + i + ' in edit mode'); }
  ok('no page error', !errs.length, errs.slice(0, 3).join(' / '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
