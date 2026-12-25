// The owner's Website tab keeps every public version when one is matched late: the site's index lists three published
// maps, the data repository's pages mark two of them; the third page's public: arrives after (its map published while the
// page was open). Before the fix the late one took the others' place, so Website showed it alone.
//   1. The owner, two pages marked: two public versions, the third a plain website row.
//   2. The third page marked: three public versions, three rows in Website, none lost.
//   No script error.
//   node tests/late-public.js [base address]   (PAGE=<built page>: served in place of the site's root page)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), crypto = require('crypto'), fs = require('fs');
var Q = '?style=site-and-my-maps', base = process.argv[2] || 'https://viewer-source.github.io/';
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var page0 = function (title, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Late test"\norder: 1\n' + (extra || '') + '---\nText.\n'; };
var IDS = ['latetest-a', 'latetest-b', 'latetest-c'], PNS = ['latetest-pub-a', 'latetest-pub-b', 'latetest-pub-c'], C0 = 'a'.repeat(40);
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var F = {};
  IDS.forEach(function (id, i) { F['maps/' + id + '.xml'] = text; F['maps/' + id + '.md'] = page0('Late test ' + i, i < 2 ? 'public: "' + PNS[i] + '"\npublished: "' + C0 + '"\n' : ''); });
  var extra = PNS.map(function (pn, i) { return Object.assign({}, tpl, { id: pn, stem: pn, title: 'Late test ' + i, topic: 'Late test ' + i, group: 'Late test', tag: 'public', published: true, publicAt: C0, editPath: '', order: i + 1 }); });
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.addInitScript(function () {   // the viewer's names, as the editor gets them
    var f; Object.defineProperty(window, 'm2Editor', { configurable: true, set: function (x) { f = x; }, get: function () { return f && function (V) { window.__V = V; return f(V); }; } });
  });
  if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
  await page.route('**/index.json*', async function (route) { var r = await route.fetch(), l = await r.json(); route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(l.concat(extra)) }); });
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/);
    var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
    if (!m || /\.github\.io$/.test(m[1])) return json(404, {});
    var rest = m[2] || '';
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: C0 } });
    if (rest === '/contents/maps') return json(200, Object.keys(F).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
    var cf = rest.match(/^\/contents\/(.+)$/), p = cf && decodeURIComponent(cf[1]);
    if (p && F[p] != null) return /raw/.test(r.headers().accept || '') ? route.fulfill({ status: 200, contentType: 'text/plain', body: F[p] }) : json(200, { sha: gitSha(F[p]), content: Buffer.from(F[p]).toString('base64') });
    return json(404, { message: 'Not Found' });
  });
  await page.goto(base + Q, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'site'); });
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + PNS[0]), { waitUntil: 'load' });
  await page.waitForFunction(function () { return window.__V && (window.__V.publicVersions || []).length >= 2; }, null, { timeout: 30000 }).catch(function () {});
  await settle(page, 2000);
  var pvs = function () { return page.evaluate(function () { return (window.__V.publicVersions || []).map(function (m) { return m.id; }).filter(function (id) { return /^latetest/.test(id); }).sort().join(' '); }); };
  var rows = function () { return page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }).filter(function (id) { return /^latetest-pub/.test(id); }).sort().join(' '); }); };
  ok('1. two public versions', (await pvs()) === PNS.slice(0, 2).join(' '), await pvs());
  // 2. the third map's page marked, as the private maps read again after its publish give it (own.js privShow, setPrivate)
  await page.evaluate(function (a) {
    var V = window.__V, l = V.siteList.filter(function (m) { return m.priv; }).map(function (m) { return m.id === a[0] ? Object.assign({}, m, { publicName: a[1], publishedAt: a[2], tag: 'public' }) : m; });
    V.setPrivate(l);
  }, [IDS[2], PNS[2], C0]);
  await settle(page, 1500);
  ok('2. three public versions, none lost', (await pvs()) === PNS.join(' '), await pvs());
  ok('2. three rows in Website', (await rows()) === PNS.join(' '), await rows());
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
