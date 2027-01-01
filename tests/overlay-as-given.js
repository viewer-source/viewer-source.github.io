// Overlays draw the values as given, normalised only into -1 to 1 (notes/overlays-compact-panel.md, The values drawn as
// given): no significance cut, no value type read into the numbers. On
// the owner's iNOS pathway (CellDesigner), GitHub played by this script with the data repository's real files (each
// read answered by `gh api`, writes recorded, never sent), the viewer's own test files:
//   1. artificial-1 (log2 fold change, padj): two datasets, padj one of them; ASL, CaM, JAK1 and IFNGR2 (padj 0.31,
//      0.72, 0.45, 0.08, left white before) coloured by their values; Download with normalised values: name, value,
//      normalised, a normalised value on every row with a value, the # lines quoted so a spreadsheet keeps each in A
//   2. artificial-5 (ratios and p): two datasets, the ratios drawn as given (the legend 0 in its middle)
//   node tests/overlay-as-given.js [base] [--local]   (--local: overlay/ routed in from the working tree)
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path'), fs = require('fs');
var settle = require('./lib/settle.js'), ovAdd = require('./lib/ov-add.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var MAP = 'pgrxmagx', DATA = path.join(here, 'overlay', 'test-data', 'inos');
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var cache = {};
function gh(pq, raw) {   // a read of GitHub, answered once per address
  var k = (raw ? 'R' : 'J') + pq; if (cache[k]) return cache[k];
  return cache[k] = new Promise(function (res) {
    var a = ['api', '-i', pq]; if (raw) a.splice(1, 0, '-H', 'Accept: application/vnd.github.raw');
    cp.execFile('gh', a, { maxBuffer: 1 << 28 }, function (e, out) {
      out = String(out || ''); var i = out.indexOf('\r\n\r\n'); if (i < 0) i = out.indexOf('\n\n');
      var st = +(out.slice(0, i).match(/HTTP\/[\d.]+ (\d+)/) || [0, e ? 404 : 200])[1];
      res({ status: st, body: out.slice(i).replace(/^\s+/, '') });
    });
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
    r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') });
  });
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url());
    if (r.method() !== 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: 'test' } }) });
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: { push: true } }) });
    var raw = /raw/.test(r.headers().accept || ''), x = await gh(u.pathname.slice(1) + u.search, raw);
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', body: x.body }).catch(function () {});
  });
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); Object.keys(localStorage).filter(function (k) { return /^atlas-overlays/.test(k); }).forEach(function (k) { localStorage.removeItem(k); }); return new Promise(function (r) { var q = indexedDB.deleteDatabase('atlas-overlays'); q.onsuccess = q.onerror = q.onblocked = function () { r(); }; }); });
  await page.goto('about:blank'); await page.goto(base + '#' + MAP, { waitUntil: 'load' });
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && (i.tagName !== 'IMG' || /\.svg|^blob:/.test(i.src || '')); }, null, { timeout: 60000 });
  await settle(page, 3000);
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); await settle(page, 800);
  var sets = function (file) { return page.$$eval('#m2-info .m2-ov-set[data-file="' + file + '"] .m2-ov-title', function (l) { return l.map(function (x) { return x.textContent; }); }); };

  console.log('-- 1. fold changes with padj');
  var f1 = 'artificial-1-lps-ifng-fold-change.tsv';
  await page.setInputFiles('#m2-info .m2-ov-file', path.join(DATA, f1));
  await page.waitForSelector('#m2-info .m2-ov-set[data-file="' + f1 + '"]', { timeout: 30000 }); await settle(page, 2000);
  var t1 = await sets(f1);
  ok('two datasets, padj one of them (' + t1.join(', ') + ')', t1.length === 2 && t1.indexOf('padj') >= 0 && t1.indexOf('log2 fold change') >= 0);
  var row = '#m2-info .m2-ov-set[data-file="' + f1 + '"][data-set="0"]';
  await page.hover(row + ' .m2-ov-line'); await page.click(row + ' .m2-ov-dots'); await settle(page, 300);
  var dl = page.waitForEvent('download', { timeout: 10000 });
  await page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; var x = m && Array.prototype.filter.call(m.querySelectorAll('button'), function (y) { return y.textContent.trim() === 'Download with normalised values'; })[0]; if (x) x.click(); });
  var d = await dl, txt = fs.readFileSync(await d.path(), 'utf8'), all = txt.split('\n').filter(Boolean);
  console.log('   ' + all.slice(0, 4).join('\n   '));
  var comments = all.filter(function (l) { return /^"?#/.test(l); }), body = all.filter(function (l) { return !/^"?#/.test(l); });
  ok('the # lines quoted, each one cell for a spreadsheet', comments.length >= 2 && comments.every(function (l) { return /^"#.*"$/.test(l) && l.slice(1, -1).replace(/""/g, '').indexOf('"') < 0; }), comments.join(' | '));
  ok('no word of significance in the file', !/signific/i.test(txt), txt.slice(0, 300));
  ok('three columns: name, value, normalised', body[0] === 'name,log2 fold change,log2 fold change normalised', body[0]);
  var rows = {}; body.slice(1).forEach(function (l) { var c = l.split(','); rows[c[0]] = c; });
  ['ASL', 'CaM', 'JAK1', 'IFNGR2'].forEach(function (n) {
    var c = rows[n] || [];
    ok(n + ': its normalised value given (' + c.join(',') + ')', c.length === 3 && c[2] !== '' && Math.abs(Number(c[2]) - Number(c[1]) / 5.8) < 1e-5);
  });
  ok('every row with a value has its normalised value', body.slice(1).every(function (l) { var c = l.split(','); return c[1] === '' || c[2] !== ''; }));

  console.log('-- 2. ratios with p');
  var f5 = 'artificial-5-knockout-ratio-pvalue.csv';
  await ovAdd(page);
  await page.setInputFiles('#m2-info .m2-ov-file', path.join(DATA, f5));
  await page.waitForSelector('#m2-info .m2-ov-set[data-file="' + f5 + '"]', { timeout: 30000 }); await settle(page, 2000);
  var t5 = await sets(f5);
  ok('two datasets, p one of them (' + t5.join(', ') + ')', t5.length === 2 && t5.indexOf('p') >= 0);
  var r5 = '#m2-info .m2-ov-set[data-file="' + f5 + '"][data-set="0"]';
  await page.click(r5 + ' .m2-ov-more'); await settle(page, 800);
  var ends = await page.$$eval(r5 + ' .m2-ov-ends span', function (l) { return l.map(function (x) { return x.textContent; }); });
  ok('ratios drawn as given: 0 in the middle of the colours (' + ends.join(' ') + ')', ends.length === 3 && ends[1] === '0');
  ok('no significance line and no value type to change', !(await page.$('#m2-info .m2-ov-sig, #m2-info .m2-ov-change')));
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG stopped: ' + e.message); process.exit(1); });
