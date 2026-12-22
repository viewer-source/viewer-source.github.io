// The Website tab and an address it cannot find (Website clicked from a GitHub map, the address changed to the Website
// map last shown there, which that browser could not find; the first map of the whole list was shown, a GitHub map, and
// the list went back to the GitHub tab, so Website could not be reached):
//   1. Website tab, an address no map has: the tab stays Website, its first map shown.
//   2. GitHub clicked, then Website: Website shown, a Website map open.
//   3. A row clicked in Website, then back: Website still.
//   No script error.
//   node tests/tab-missing-address.js [base address] [--local] [--data=<the data folder>]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var dataArg = process.argv.filter(function (x) { return /^--data=/.test(x); })[0], root = path.join(here, '..');
var DATA = dataArg ? dataArg.slice(7) : process.env.VIEWER_DATA || path.join(root, '..', path.basename(path.resolve(root)) + '-data');   // else the data clone beside this repository, named after it
if (!fs.existsSync(path.join(DATA, 'places.tsv'))) { console.log('WRONG the data repository is not cloned at ' + DATA); process.exit(1); }
var gitSha = function (t) { var b = Buffer.isBuffer(t) ? t : Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var isDir = function (p) { if (p === '') return true; try { return fs.statSync(path.join(DATA, p)).isDirectory(); } catch (e) { return false; } };
var read = function (p) { try { return fs.statSync(path.join(DATA, p)).isFile() ? fs.readFileSync(path.join(DATA, p)) : null; } catch (e) { return null; } };
var bySha = {}, all = [];
(function walk(d) { fs.readdirSync(path.join(DATA, d)).forEach(function (n) { if (n[0] === '.') return; var q = (d ? d + '/' : '') + n; if (isDir(q)) { if (d.split('/').length < 3) walk(q); } else { var t = fs.readFileSync(path.join(DATA, q)), h = gitSha(t); bySha[h] = q; all.push({ path: q, mode: '100644', type: 'blob', sha: h, size: t.length }); } }); })('');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1500, height: 1300 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var hunks = viewerHunks();
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await ctx.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), meth = r.method(), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (rest === '') return json(200, { permissions: { push: true }, default_branch: 'main' });
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (/actions\/workflows\/build\.yml\/runs/.test(rest)) return json(200, { workflow_runs: [{ status: 'completed', conclusion: 'success' }] });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c0' } });
    if (/^\/git\/commits\//.test(rest)) return json(200, { sha: 'c0', tree: { sha: 't0' }, parents: [] });
    if (/^\/git\/trees\//.test(rest)) return json(200, { sha: 't0', tree: all, truncated: false });
    var bl = rest.match(/^\/git\/blobs\/([0-9a-f]+)$/);
    if (bl) { var tb = bySha[bl[1]] && read(bySha[bl[1]]); return tb ? json(200, { sha: bl[1], content: tb.toString('base64'), encoding: 'base64', size: tb.length }) : json(404, {}); }
    var c = rest.match(/^\/contents\/?(.*)$/);
    if (c && meth === 'GET') {
      var p = decodeURIComponent(c[1]);
      if (isDir(p)) return json(200, fs.readdirSync(path.join(DATA, p)).filter(function (n) { return n[0] !== '.'; }).map(function (n) { var q = (p ? p + '/' : '') + n, dir = isDir(q), t = dir ? null : read(q); return { type: dir ? 'dir' : 'file', name: n, path: q, sha: dir ? 'd' : gitSha(t), size: t ? t.length : 0 }; }));
      var t = read(p); if (t == null) return json(404, { message: 'Not Found' });
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: t });
      return json(200, { type: 'file', path: p, sha: gitSha(t), size: t.length, content: t.toString('base64'), encoding: 'base64' });
    }
    return json(404, { message: 'Not Found' });   // nothing written in this test
  });
  var state = function () { return page.evaluate(function () { var t = document.querySelector('.m2-space-sw [aria-pressed="true"]'), h = document.querySelector('#m2-list .m2-group.m2-on'), r = document.querySelectorAll('#m2-list .m2-map.m2-on'); return { hash: location.hash, tab: t && t.getAttribute('data-space'), head: h && h.getAttribute('data-group'), rows: r.length }; }); };
  var heading = function (n) { return page.evaluate(function (n) { return [].slice.call(document.querySelectorAll('#m2-list .m2-group')).some(function (g) { return g.getAttribute('data-group') === n && g.getBoundingClientRect().height > 0; }); }, n); };
  var st = function () { return page.evaluate(function () { var t = document.querySelector('.m2-space-sw [aria-pressed="true"]'), r = document.querySelector('#m2-list .m2-map.m2-on'); return { hash: location.hash, tab: t && t.getAttribute('data-space'), row: r && r.textContent }; }); };
  await page.goto(base + '#hw4gvp3eh1');
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await page.goto(base + '#hw4gvp3eh1'); await page.reload(); await page.waitForTimeout(12000); await settle(page, 3000);
  if ((await st()).tab !== 'site') { await page.click('.m2-space-sw [data-space="site"]'); await settle(page, 3000); }
  await page.evaluate(function () { location.hash = 'zzzzzzzzq1'; }); await settle(page, 3000);
  var s1 = await st();
  ok('1. an address no map has, in Website: the tab stays Website', s1.tab === 'site', JSON.stringify(s1));
  ok('1. a map of the Website tab shown, its row lit', !!s1.row, JSON.stringify(s1));
  await page.click('.m2-space-sw [data-space="mine"]'); await settle(page, 3000);
  await page.click('.m2-space-sw [data-space="site"]'); await settle(page, 3000);
  var s2 = await st();
  ok('2. GitHub then Website clicked: Website shown, a row lit', s2.tab === 'site' && !!s2.row, JSON.stringify(s2));
  await page.click('#m2-list .m2-map:nth-of-type(4)'); await settle(page, 2000);
  await page.goBack(); await settle(page, 2000);
  var s3 = await st();
  ok('3. a row clicked, then back: Website still', s3.tab === 'site', JSON.stringify(s3));
  ok('no script error', !errs.length, JSON.stringify(errs));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
