// GitHub reads of one load as the connected owner, counted by kind, for a cold load (a new browser), a warm reload (the
// same browser) and a reload after one map changed on GitHub. GitHub is played by this script with the data
// repository's real files (each read answered by `gh api`, held back DELAY ms, default 100), the repository said
// writable, writes never sent; an If-None-Match that matches the answer's ETag is answered 304, as GitHub does (a 304
// is not counted against the hourly allowance). A load is over once no read came for QUIET s (default 20).
// Checks: a warm reload and a reload after one change read at most WARM reads (default 40) counted against the
// allowance; the changed map is read (its file once) and its new version shown in the list. A cold load waits, besides, until
// the maps are kept (the pack is worked on with no read for a while). Passed on the working
// tree (--local), it writes tests/owner-reads-stamp.json, which release/check.js reads (release/owner-reads-stamp.js):
// a release is refused when the code that reads GitHub changed since, or a reload read over 20 files. The play keeps
// what never changes (a file by its blob sha) in the system's temporary folder, so a run after the first asks GitHub
// a few dozen times, not a thousand.
// With PACK_DIR=<folder>: the pack the site's build writes into the branch click-data (build.py pack) played from that
// folder's pack/ (made by build.py pack from a clone of the data), for a run before the build has written it.
// With --limit: every read answered 403 with x-ratelimit-remaining 0 from the warm reload on; the page says the hourly
// limit in one line with the time, and the map shown stays drawn.
//   node tests/owner-reads.js [address] [--local] [--limit]   (--local: the working tree's editor in the live page)
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path'), crypto = require('crypto');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, limit = args.indexOf('--limit') >= 0, here = path.join(__dirname, '..');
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
  if (/^\/git\/blobs\//.test(p) && packBy[p.split('/').pop()]) return 'git/blobs/<sha> (pack)';
  if (/^\/git\/blobs\//.test(p)) return extraShas[p.split('/').pop()] ? 'git/blobs/<sha> (extra downloads)' : 'git/blobs/<sha> (a map or page)';
  if (/^\/git\/trees\//.test(p)) return 'git/trees';
  if (/^\/contents\/?[^/]*$/.test(p) || /^\/contents\/maps\/?$/.test(p)) return 'listing ' + p.replace(/^\/contents\/?/, '') + (/click-data/.test(q) ? ' (click-data)' : '');
  return p.split('/').slice(0, 3).join('/');
}
var LEFT = 4500, writes = [], extraShas = {}, packFiles = {};   // PACK_DIR: { name: { sha, body } }
if (process.env.PACK_DIR) fs.readdirSync(path.join(process.env.PACK_DIR, 'pack')).forEach(function (n) {
  var b = fs.readFileSync(path.join(process.env.PACK_DIR, 'pack', n));
  packFiles[n] = { sha: crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'), body: b };
});
var packBy = {}; Object.keys(packFiles).forEach(function (n) { packBy[packFiles[n].sha] = packFiles[n]; });
(async function () {
  var xt = await gh('repos/' + REPO + '/git/trees/main:maps/extra?recursive=1');
  try { JSON.parse(xt.body.toString()).tree.forEach(function (e) { extraShas[e.sha] = 1; }); } catch (e) {}
  for (var br of ['main', 'click-data']) {   // every file's blob sha on the two branches the page reads, for the kept answers
    var all = await gh('repos/' + REPO + '/git/trees/' + br + '?recursive=1');
    try { JSON.parse(all.body.toString()).tree.forEach(function (e) { if (e.type === 'blob') shaOf[br + ':' + e.path] = e.sha; }); } catch (e) {}
  }
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-say-test', '1'); localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); if (process.env.DBG) console.log('pageerror ' + e.message); });
  if (process.env.DBG) page.on('console', function (m) { if (/DBG|rror/.test(m.text())) console.log(m.text().slice(0, 300)); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here);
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
    if (r.method() !== 'GET') {   // writes never sent; a file's PUT answered with the blob sha of what it sent, as GitHub does
      var ws = 't'; try { var pd = JSON.parse(r.postData() || '{}'); if (pd.content) { var wb = Buffer.from(pd.content, 'base64'); ws = crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + wb.length + '\0'), wb])).digest('hex'); writes.push(u.pathname); } } catch (e) {}
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: ws } }) });
    }
    var rlh = { 'x-ratelimit-remaining': String(LEFT), 'x-ratelimit-limit': '5000', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800) };
    if (u.pathname === '/rate_limit') return route.fulfill({ status: 200, contentType: 'application/json', headers: rlh, body: JSON.stringify({ resources: { core: { limit: 5000, remaining: LEFT, reset: +rlh['x-ratelimit-reset'] } } }) });   // free, as GitHub's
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
    var pb = packBy[u.pathname.split('/').pop()];
    inflight++; var x = pb && /\/git\/blobs\//.test(u.pathname) ? { status: 200, etag: '"' + pb.sha + '"', body: pb.body } : await gh(pq, raw); inflight--; last = Date.now();
    var body = x.body, etag = x.etag;
    if (Object.keys(packFiles).length && /\/git\/trees\/click-data$/.test(u.pathname) && x.status === 200) {   // the pack in the branch's tree
      var tr = JSON.parse(body.toString()); tr.tree = tr.tree.filter(function (e) { return !/^pack(\/|$)/.test(e.path); });
      Object.keys(packFiles).forEach(function (n) { tr.tree.push({ path: 'pack/' + n, mode: '100644', type: 'blob', sha: packFiles[n].sha, size: packFiles[n].body.length }); });
      body = Buffer.from(JSON.stringify(tr)); etag = etag && etag.replace(/"$/, 'p"');
    }
    if (change) {   // the changed map, as GitHub would give it
      var p = decodeURIComponent(u.pathname);
      if (p.indexOf('/contents/' + CHANGED) >= 0 && raw) { body = change.text; etag = '"' + change.sha + '"'; c.changedRead++; }
      else if (p.indexOf('/git/blobs/' + change.sha) >= 0) { body = Buffer.from(JSON.stringify({ sha: change.sha, size: change.text.length, encoding: 'base64', content: change.text.toString('base64') })); etag = '"' + change.sha + '"'; c.changedRead++; }
      else if (body.indexOf(change.old) >= 0) { body = Buffer.from(body.toString().split(change.old).join(change.sha)); if (etag) etag = etag.replace(/"$/, 'c"'); }
    }
    var inm = r.headers()['if-none-match'];
    if (etag && inm && inm === etag) { c.n304++; return route.fulfill({ status: 304, headers: { etag: etag } }).catch(function () {}); }
    c.billed[k] = (c.billed[k] || 0) + 1;
    if (process.env.DBG_KIND && k.indexOf(process.env.DBG_KIND) >= 0) console.log('  read ' + phase + ' ' + u.pathname.split('/').pop());
    var h = Object.assign({ 'access-control-expose-headers': 'ETag, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset' }, rlh); if (etag) h.etag = etag;
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', headers: h, body: body }).catch(function () {});
  });
  async function settle() {   // until no read came for QUIET s
    var t0 = Date.now(); last = Date.now();
    while ((inflight > 0 || Date.now() - last < QUIET * 1000) && Date.now() - t0 < MAX * 1000) await page.waitForTimeout(1000);
    return (Date.now() - t0) / 1000;
  }
  function report(p, took) {
    var c = counts[p] || { billed: {}, n304: 0, all: 0, twice: 0, changedRead: 0 }, sum = Object.keys(c.billed).reduce(function (s, k) { return s + c.billed[k]; }, 0);
    console.log('-- ' + p + ': ' + sum + ' reads counted against the allowance, ' + c.n304 + ' answered 304, ' + c.twice + ' asked twice, over ' + took.toFixed(0) + ' s');
    Object.keys(c.billed).sort(function (a, b) { return c.billed[b] - c.billed[a]; }).forEach(function (k) { console.log('     ' + String(c.billed[k]).padStart(5) + '  ' + k); });
    if (c.dup) console.log('     asked twice: ' + Object.keys(c.dup).map(function (k) { return c.dup[k] + ' ' + k; }).join(', '));
    return sum;
  }
  var kept = function () {   // the owner's maps kept in this browser (the folder store's private-maps): { id: sha }
    return page.evaluate(function () { return new Promise(function (res) {
      var r = indexedDB.open('atlas-edit-drafts', 3);
      r.onerror = function () { res({}); };
      r.onsuccess = function () { try { var q = r.result.transaction('folder', 'readonly').objectStore('folder').get('private-maps');
        var st = q.source || r.result.transaction('folder', 'readonly').objectStore('folder');
        q.onsuccess = function () {   // one record per map (private-maps:<id>) under the ids, or all in one record (before)
          var o = {}, k = q.result || {}, m = k.maps || {};
          Object.keys(m).forEach(function (id) { o[id] = m[id].sha; });
          var ids = k.ids || [], n = ids.length; if (!n) { r.result.close(); return res(o); }
          ids.forEach(function (id) { var g = st.get('private-maps:' + id); g.onsuccess = function () { if (g.result) o[id] = g.result.sha; if (!--n) { r.result.close(); res(o); } }; });
        };
        q.onerror = function () { res({}); }; } catch (e) { res({}); } };
    }); }).catch(function () { return {}; });
  };
  var privCount = async function () {   // the GitHub tab's rows
    await page.evaluate(function () { var b = [].slice.call(document.querySelectorAll('.m2-space-sw button')).filter(function (x) { return x.textContent.trim() === 'GitHub'; })[0]; if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }).catch(function () {});
    await page.waitForTimeout(800);
    var n = await page.evaluate(function () { return document.querySelectorAll('#m2-list .m2-map[data-id]').length; }).catch(function () { return -1; });
    await page.evaluate(function () { var b = [].slice.call(document.querySelectorAll('.m2-space-sw button')).filter(function (x) { return x.textContent.trim() === 'Website'; })[0]; if (b) b.click(); }).catch(function () {});   // back to the map of the address
    await page.waitForTimeout(800);
    return n;
  };
  await page.goto(URL0, { waitUntil: 'load' });
  var t = await settle();
  // the first opening reads the pack's parts in bulk and then works on them with no read for a while (over QUIET s on a
  // loaded machine): the cold load is over once the maps are kept, and no read came for QUIET s after that
  for (var tk = Date.now(); Object.keys(await kept()).length <= 100 && Date.now() - tk < MAX * 1000;) await page.waitForTimeout(2000);
  t += await settle();
  var n0 = report('cold', t), p0 = await privCount();
  ok('cold load: the owner\'s maps arrived (' + p0 + ' in the list)', p0 > 100);
  var k0 = await kept(); ok('cold load: the owner\'s maps kept in this browser (' + Object.keys(k0).length + ')', Object.keys(k0).length > 100);
  if (limit) {
    limited = true; phase = 'limit';
    await page.evaluate(function () { try { localStorage.removeItem('atlas-gh-wait'); } catch (e) {} });
    await page.goto('about:blank'); await page.goto(URL0, { waitUntil: 'load' }); var tl = await settle(); report('limit', tl); await page.waitForTimeout(3000);
    var say = await page.evaluate(function () { return [].slice.call(document.querySelectorAll('.m2-say')).map(function (x) { return x.innerText; }).join('\n'); });
    if (process.env.DBG) await page.screenshot({ path: process.env.DBG });
    var line = (say.match(/[^\n]*hourly[^\n]*/i) || [''])[0];
    ok('the hourly limit said in one line with its time: "' + line.trim() + '"', /\d\d?:\d\d/.test(line));
    var drawn = await page.evaluate(function () { var i = document.getElementById('m2-img'); return !!i && i.getBoundingClientRect().width > 50 && (i.tagName === 'IMG' ? i.complete && i.naturalWidth > 0 : !!i.querySelector('[data-n], path, rect, text')); });
    ok('the map shown stays drawn', drawn);
    var p2 = await privCount(); ok('the owner\'s maps kept in the list (' + p2 + ')', p2 >= p0 * 0.95);
    await b.close(); process.exit(bad ? 1 : 0);
  }
  phase = 'warm'; await page.reload({ waitUntil: 'load' });
  t = await settle(); var n1 = report('warm', t), p1 = await privCount();
  ok('warm reload: at most ' + WARM + ' reads (' + n1 + '), the owner\'s maps there (' + p1 + ')', n1 <= WARM && p1 >= p0 * 0.95);
  await changeOne(); phase = 'changed'; await page.reload({ waitUntil: 'load' });
  t = await settle(); var n2 = report('changed', t), cr = counts.changed ? counts.changed.changedRead : 0;
  var k2 = await kept(), shown = Object.keys(k2).some(function (id) { return k2[id] === change.sha; });
  ok('reload after one map changed: at most ' + WARM + ' reads (' + n2 + '), the changed map read (' + cr + ') and its new version in the list', n2 <= WARM && cr >= 1 && shown);
  // one save: a map of the GitHub tab opened, a node moved, saved by the editor; the reads that follow are that map's only
  await page.evaluate(function () { var b = [].slice.call(document.querySelectorAll('.m2-space-sw button')).filter(function (x) { return x.textContent.trim() === 'GitHub'; })[0]; if (b) b.click(); });
  await page.waitForTimeout(800);
  var row = await page.evaluate(function () { var l = [].slice.call(document.querySelectorAll('#m2-list .m2-map[data-id]')).filter(function (e) { var f = e.querySelector('.m2-fx'); return e.getBoundingClientRect().height > 0 && f && /sbgn/.test(f.textContent); }); if (!l[0]) return null; l[0].click(); return l[0].getAttribute('data-id'); });
  await page.waitForTimeout(3000);
  await page.click('.m2-ri[data-win="edit"]').catch(function () {});
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }).catch(function () {});
  await page.waitForTimeout(1500);
  phase = 'save'; writes.length = 0;
  var c0 = await page.$$eval('#m2-img [data-n]', function (l) { for (var g of l) { var q = g.getBoundingClientRect(); if (q.width > 25 && q.height > 15 && q.width < 300 && q.height < 200 && q.left > 300 && q.top > 100 && q.right < 1380 && q.bottom < 880) return [q.left + q.width / 2, q.top + q.height / 2]; } return null; }).catch(function () { return null; });
  if (c0) { await page.mouse.click(c0[0], c0[1]); await page.waitForTimeout(400); for (var ni = 0; ni < 3; ni++) { await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(150); } }
  await page.waitForTimeout(7000);   // the autosave
  if (process.env.DBG_SAVE) { await page.screenshot({ path: process.env.DBG_SAVE }); console.log('save: editing ' + (await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); })) + ', node ' + JSON.stringify(c0)); }
  t = await settle(); var n3 = report('save', t), sv = counts.save || { billed: {} };
  var others = Object.keys(sv.billed).filter(function (k) { return /contents\/maps\/|git\/blobs|pack/.test(k); }).reduce(function (s2, k) { return s2 + sv.billed[k]; }, 0);
  ok('one save (' + row + ', ' + writes.length + ' written): at most 4 reads (' + n3 + '), no other map\'s file read (' + others + ')', writes.length >= 1 && n3 <= 4 && others === 0, writes.join(' '));
  // the allowance line: silent with 4,500 left; with 1,200 left it gives what is left and the time of the reset
  var line = function () { return page.evaluate(function () { var w = document.querySelector('#m2-list > p.m2-wait'); return w ? w.textContent : ''; }); };
  var l0 = await line();
  LEFT = 1200; phase = 'low'; await page.reload({ waitUntil: 'load' }); await settle(); await privCount();
  await page.evaluate(function () { var b = [].slice.call(document.querySelectorAll('.m2-space-sw button')).filter(function (x) { return x.textContent.trim() === 'GitHub'; })[0]; if (b) b.click(); }); await page.waitForTimeout(800);
  var l1 = await line(), rd = await page.evaluate(function () { return window.m2GhReads ? window.m2GhReads() : null; });
  ok('the allowance line: none with 4,500 left ("' + l0 + '"), "' + l1 + '" with 1,200', !/left this hour/.test(l0) && /1,200 of 5,000 left this hour, back at \d\d?:\d\d/.test(l1));
  ok('the reads by kind in m2GhReads (' + (rd ? Object.keys(rd.reads).length : 0) + ' kinds)', rd && Object.keys(rd.reads).length > 2 && rd.left && rd.left.remaining === 1200);
  LEFT = 4500;
  if (errs.length) console.log('page errors: ' + errs.slice(0, 3).join(' | '));
  var fl = await page.evaluate(function () { return (self.__failures || []).map(function (x) { return x.where + ': ' + x.what; }); }).catch(function () { return []; });
  console.log('failures noted by the page (self.__failures): ' + fl.length + (fl.length ? ', ' + fl.slice(0, 5).join(' | ') : ''));
  if (!bad && local) {
    var st = require('../../release/owner-reads-stamp.js'), out = { cold: n0, warm: n1, changed: n2, save: n3, source: st.sourceHash(here), maps: p0 };
    fs.writeFileSync(path.join(here, st.STAMP), JSON.stringify(out, null, 1) + '\n'); console.log('written ' + st.STAMP + ': ' + JSON.stringify(out));
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
