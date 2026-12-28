// Overlays across a browser restart: a dataset added on a map is shown again on that map after the browser is closed
// and opened again on the same profile, whatever name of the map its home was kept under. A Website row is <ID>@site
// while the owner's map with that ID is listed and <ID> while it is not, which changes with what loads first after a
// restart; a home kept under either form, or under the map's file name, is the map's.
//   node tests/overlay-restart.js [base] [--local]   (--local: the working tree's overlay/ and its changes to
//   _includes/atlas-app.html since REV, default origin/main, put into the live page)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var MAP = 'inos-pathway', DATA = path.join(here, 'overlay', 'test-data', 'inos', 'artificial-2-time-course.tsv');
var prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-restart-')), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
async function open(url) {
  var ctx = await chromium.launchPersistentContext(prof, { viewport: { width: 1500, height: 950 } }), page = ctx.pages()[0] || await ctx.newPage();
  if (local) {
    await ctx.route(/\/overlay\/[a-z]+\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    var hunks = require('./lib/page-hunks.js')(here, process.env.REV || 'origin/main');
    if (hunks.length) await ctx.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(function () { return /\.svg|^blob:/.test((document.getElementById('m2-img') || {}).src || ''); }, null, { timeout: 30000 });
  await settle(page, 3500);
  return { ctx: ctx, page: page };
}
var rows = function (page) { return page.evaluate(function () { return document.querySelectorAll('#m2-info .m2-ov-set').length; }); };
var panel = async function (page) { if (!await page.$('#m2-info .m2-ov-head')) { await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); await settle(page, 2000); } };
var rehome = function (page, f) { return page.evaluate(function (f) { return new Promise(function (res) {   // every kept file's home map renamed by f
  var q = indexedDB.open('atlas-overlays', 1); q.onsuccess = function () { var d = q.result, o = d.transaction('maps', 'readwrite').objectStore('maps'), g = o.getAll(), k = o.getAllKeys();
    g.onsuccess = function () { k.onsuccess = function () { g.result.forEach(function (r, i) { r.files.forEach(function (x) { x.home.map = new Function('m', 'return ' + f)(x.home.map); }); o.put(r, k.result[i]); }); o.transaction.oncomplete = function () { d.close(); res(); }; }; };
  };
}); }, f); };
(async function () {
  var url = await mapAddr.url(base + '#' + MAP), s = await open(url), n;
  await panel(s.page);
  await s.page.setInputFiles('#m2-info .m2-ov-file', DATA); await settle(s.page, 3000);
  n = await rows(s.page); ok('added: four datasets on the map', n === 4, n);
  await s.ctx.close();
  console.log('-- the browser closed and opened again');
  s = await open(url); await panel(s.page); n = await rows(s.page); ok('the four datasets back', n === 4, n);
  var at = [["m.replace(/@site$/, '') + '@site'", 'kept under <ID>@site'], ["m.replace(/@site$/, '')", 'kept under <ID>']];
  for (var i = 0; i < at.length; i++) {
    await rehome(s.page, at[i][0]); await s.ctx.close();
    s = await open(url); await panel(s.page); n = await rows(s.page); ok(at[i][1] + ': shown after a restart', n === 4, n);
  }
  await s.ctx.close(); fs.rmSync(prof, { recursive: true, force: true });
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
