// Reloads recorded frame by frame as the connected owner (GitHub played as in tests/owner-reads.js): three in view
// mode, three in edit mode; the frame on screen every 100 ms of the first 5 s written to OUT (default /tmp/rl).
//   OUT=<dir> QUIET=8 node tests/video/reload-look.js [address] [--local]
// GitHub reads of one load as the connected owner, counted by kind, for a cold load (a new browser), a warm reload (the
// same browser) and a reload after one map changed on GitHub. GitHub is played by this script with the data
// repository's real files (each read answered by `gh api`, held back DELAY ms, default 100), the repository said
// writable, writes never sent; an If-None-Match that matches the answer's ETag is answered 304, as GitHub does (a 304
// is not counted against the hourly allowance). A load is over once no read came for QUIET s (default 20).
// Checks: a warm reload and a reload after one change read at most WARM reads (default 40) counted against the
// allowance; the changed map is read (its file once) and its new version shown in the list. Passed on the working
// tree (--local), it writes tests/owner-reads-stamp.json, which release/check.js reads (release/owner-reads-stamp.js):
// a release is refused when the code that reads GitHub changed since, or a reload read over 20 files. The play keeps
// what never changes (a file by its blob sha) in the system's temporary folder, so a run after the first asks GitHub
// a few dozen times, not a thousand.
// With --limit: every read answered 403 with x-ratelimit-remaining 0 from the warm reload on; the page says the hourly
// limit in one line with the time, and the map shown stays drawn.
//   node tests/owner-reads.js [address] [--local] [--limit]   (--local: the working tree's editor in the live page)
var { chromium } = require('playwright'), F = require('./lib/frames.js'), cp = require('child_process'), path = require('path'), crypto = require('crypto');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, limit = args.indexOf('--limit') >= 0, here = path.join(__dirname, '..', '..');
var URL0 = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/#fncvwrqj';
var DELAY = +(process.env.DELAY || 100), QUIET = +(process.env.QUIET || 20), WARM = +(process.env.WARM || 20), MAX = +(process.env.MAX || 300);
var OWNER = new URL(URL0).hostname.split('.')[0], REPO = OWNER + '/' + OWNER + '-data', CHANGED = process.env.CHANGED || 'maps/sample-glycolysis-cardiac.sbgn';
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var cache = {}, fs = require('fs'), os = require('os'), DISK = path.join(os.tmpdir(), 'owner-reads-cache'), shaOf = {};
try { fs.mkdirSync(DISK, { recursive: true }); } catch (e) {}
function lasting(pq, raw) {   // the blob sha an answer is fixed by, or null: a blob by sha, a file of main read by its path
  var m = pq.match(/\/git\/blobs\/([0-9a-f]{40})/); if (m) return m[1] + (raw ? 'r' : 'j');
  m = pq.match(/\/contents\/([^?]+)\?ref=(main|click-data)$/); var s = m && raw && shaOf[m[2] + ':' + decodeURIComponent(m[1])]; if (s) return s + 'r';
  return null;
}
function gh(pq, raw, tries) {   // a read of GitHub, answered once per address: status, ETag, body; a 403 of this script's own token asked again
  var k = (raw ? 'R' : 'J') + pq; if (cache[k] && !tries) return cache[k];
  var lk = lasting(pq, raw), f = lk && path.join(DISK, lk);
  if (f && !tries) try { var h0 = JSON.parse(fs.readFileSync(f + '.json', 'utf8')); return cache[k] = Promise.resolve({ status: h0.status, etag: h0.etag, body: fs.readFileSync(f) }); } catch (e) {}
  return cache[k] = new Promise(function (res) {
    var a = ['api', '-i', pq]; if (raw) a.splice(1, 0, '-H', 'Accept: application/vnd.github.raw');
    cp.execFile('gh', a, { maxBuffer: 1 << 28, encoding: 'buffer', timeout: 90000 }, function (e, out) {
      out = out || Buffer.alloc(0); var i = out.indexOf('\r\n\r\n'), n = 4; if (i < 0) { i = out.indexOf('\n\n'); n = 2; }
      var head = out.slice(0, Math.max(i, 0)).toString(), st = +(head.match(/HTTP\/[\d.]+ (\d+)/) || [0, e ? 404 : 200])[1];
      if ((st === 403 || st === 429) && (tries || 0) < 5) return setTimeout(function () { res(gh(pq, raw, (tries || 0) + 1)); }, 3000);
      var x = { status: st, etag: (head.match(/^etag: *(.+?)\s*$/mi) || [])[1] || null, body: i < 0 ? out : out.slice(i + n) };
      if (f && st === 200) try { fs.writeFileSync(f, x.body); fs.writeFileSync(f + '.json', JSON.stringify({ status: st, etag: x.etag })); } catch (e2) {}
      res(x);
    });
  });
}
function kind(u) {   // a read's kind, for the counts
  var p = decodeURIComponent(u.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '')), q = u.search;
  if (/^\/contents\/maps\/[^/]+$/.test(p)) return /\.md$/.test(p) ? 'contents/maps/<page>.md' : 'contents/maps/<file>';
  if (/^\/contents\/atlas-data\/./.test(p)) return 'contents/atlas-data/<map>.json';
  if (/^\/git\/blobs\//.test(p)) return extraShas[p.split('/').pop()] ? 'git/blobs/<sha> (extra downloads)' : 'git/blobs/<sha> (a map or page)';
  if (/^\/git\/trees\//.test(p)) return 'git/trees';
  if (/^\/contents\/?[^/]*$/.test(p) || /^\/contents\/maps\/?$/.test(p)) return 'listing ' + p.replace(/^\/contents\/?/, '') + (/click-data/.test(q) ? ' (click-data)' : '');
  return p.split('/').slice(0, 3).join('/');
}
var extraShas = {};
(async function () {
  var xt = await gh('repos/' + REPO + '/git/trees/main:maps/extra?recursive=1');
  try { JSON.parse(xt.body.toString()).tree.forEach(function (e) { extraShas[e.sha] = 1; }); } catch (e) {}
  for (var br of ['main', 'click-data']) {   // every file's blob sha on the two branches the page reads, for the kept answers
    var all = await gh('repos/' + REPO + '/git/trees/' + br + '?recursive=1');
    try { JSON.parse(all.body.toString()).tree.forEach(function (e) { if (e.type === 'blob') shaOf[br + ':' + e.path] = e.sha; }); } catch (e) {}
  }
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-say-test', '1'); } catch (e) {} });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); if (process.env.DBG) console.log('pageerror ' + e.message); });
  if (process.env.DBG) page.on('console', function (m) { if (/DBG|rror/.test(m.text())) console.log(m.text().slice(0, 300)); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('../editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
  }
  // the one map changed on GitHub (phase 3): its text with a comment added, its blob sha in every listing
  var change = null;
  async function changeOne() {
    var x = await gh('repos/' + REPO + '/contents/' + CHANGED + '?ref=main', true), t = Buffer.concat([x.body, Buffer.from('\n<!-- changed by the test -->\n')]);
    var sha = crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + t.length + '\0'), t])).digest('hex');
    var old = JSON.parse((await gh('repos/' + REPO + '/contents/maps?ref=main')).body.toString()).filter(function (f) { return f.path === CHANGED; })[0].sha;
    change = { text: t, sha: sha, old: old };
  }
  var phase = 'cold', counts = {}, last = Date.now(), limited = false, inflight = 0;
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url());
    if (r.method() !== 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"content":{"sha":"t"}}' });   // writes never sent
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"permissions":{"push":true}}' });
    last = Date.now();
    var c = counts[phase] = counts[phase] || { billed: {}, n304: 0, all: 0, seen: {}, twice: 0, changedRead: 0 }, k = kind(u);
    c.all++;
    var key = u.pathname + u.search + ' ' + (r.headers().accept || '');
    if (c.seen[key]) { c.twice++; c.dup = c.dup || {}; c.dup[k] = (c.dup[k] || 0) + 1; } c.seen[key] = 1;
    if (limited) {
      c.billed['refused (limit)'] = (c.billed['refused (limit)'] || 0) + 1;
      return route.fulfill({ status: 403, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'ETag, X-RateLimit-Remaining, X-RateLimit-Reset', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800) }, body: '{"message":"API rate limit exceeded"}' });
    }
    await new Promise(function (s) { setTimeout(s, DELAY); });
    var raw = /raw/.test(r.headers().accept || ''), pq = u.pathname.slice(1) + u.search;
    inflight++; var x = await gh(pq, raw); inflight--; last = Date.now();
    var body = x.body, etag = x.etag;
    if (change) {   // the changed map, as GitHub would give it
      var p = decodeURIComponent(u.pathname);
      if (p.indexOf('/contents/' + CHANGED) >= 0 && raw) { body = change.text; etag = '"' + change.sha + '"'; c.changedRead++; }
      else if (p.indexOf('/git/blobs/' + change.sha) >= 0) { body = Buffer.from(JSON.stringify({ sha: change.sha, size: change.text.length, encoding: 'base64', content: change.text.toString('base64') })); etag = '"' + change.sha + '"'; c.changedRead++; }
      else if (body.indexOf(change.old) >= 0) { body = Buffer.from(body.toString().split(change.old).join(change.sha)); if (etag) etag = etag.replace(/"$/, 'c"'); }
    }
    var inm = r.headers()['if-none-match'];
    if (etag && inm && inm === etag) { c.n304++; return route.fulfill({ status: 304, headers: { etag: etag } }).catch(function () {}); }
    c.billed[k] = (c.billed[k] || 0) + 1;
    var h = { 'access-control-expose-headers': 'ETag, X-RateLimit-Remaining, X-RateLimit-Reset' }; if (etag) h.etag = etag;
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', headers: h, body: body }).catch(function () {});
  });
  async function settle() { var t0 = Date.now(); last = Date.now(); while ((inflight > 0 || Date.now() - last < QUIET * 1000) && Date.now() - t0 < MAX * 1000) await page.waitForTimeout(1000); }
  var OUT = process.env.OUT || '/tmp/rl';
  try { fs.mkdirSync(OUT, { recursive: true }); } catch (e) {}
  await page.goto(URL0, { waitUntil: 'load' }); await settle();
  console.log('cold load settled');
  await page.reload({ waitUntil: 'load' }); await settle();
  var state = function () { return page.evaluate(function () {
    var g = document.querySelector('.m2'), h = document.documentElement;
    return { editing: !!(g && g.classList.contains('m2-editing')), rows: document.querySelectorAll('#m2-list .m2-map').length,
      hold: h.className, img: !!document.querySelector('#m2-img svg, #m2-img img') };
  }); };
  async function one(label) {
    var rec = await F.record(page, async function () { await page.reload({ waitUntil: 'commit' }); },
      { max: 15000, settle: 1500, until: async function () { var s = await state(); return s.rows > 5 && (label.indexOf('edit') < 0 || s.editing); } });
    var t0 = rec.tStart, fr = rec.frames.filter(function (f) { return f.t >= t0 - 50; });
    console.log(label + ': ' + fr.length + ' frames, last change at ' + ((fr[fr.length - 1].t - t0) / 1000).toFixed(2) + ' s');
    // one picture every 100 ms of the first 5 s: the frame shown at that moment
    var k = 0;
    for (var ms = 0; ms <= 5000; ms += 100) {
      var f = null; rec.frames.forEach(function (x) { if (x.t <= t0 + ms) f = x; });
      if (f) fs.writeFileSync(path.join(OUT, label + '-' + String(ms).padStart(4, '0') + '.jpg'), f.jpg);
    }
    return rec;
  }
  for (var i = 1; i <= 3; i++) await one('view' + i);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  for (var j = 1; j <= 3; j++) await one('edit' + j);
  console.log('errors: ' + errs.length + (errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
})();
