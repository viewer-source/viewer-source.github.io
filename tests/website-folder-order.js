// A Website folder dragged among the website's folders (book/website-editing.md, Order in Website): the website lists
// its folders by their maps' numbers (order: in the pages), so the drop writes those. GitHub played by this script, as in
// tests/website-order.js: three folders of published maps, Fold A (two maps, order 2001 and 2002), Fold B (2005),
// Fold C (2010).
//   1. Fold A dragged with Shift onto the upper part of Fold C's heading: the headings B, A, C at once; A's pages 2007
//      and 2008 (the middle of the gap between 2005 and 2010), B's and C's unchanged.
//   2. Cmd+Z: A, B, C; A's pages back to 2001 and 2002.
//   3. Fold A dragged again, the page opened again (the pages read again from GitHub): still B, A, C.
//   No script error.
//   node tests/website-folder-order.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process');
var Q = '?style=site-and-my-maps';
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var W = ['fo-a1', 'fo-a2', 'fo-b', 'fo-c'], P = ['fo-pub-a1', 'fo-pub-a2', 'fo-pub-b', 'fo-pub-c'], N = ['Fold A one', 'Fold A two', 'Fold B one', 'Fold C one'], G = ['Fold A', 'Fold A', 'Fold B', 'Fold C'], O = [2001, 2002, 2005, 2010];
var page0 = function (title, order, extra, group) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "' + group + '"\norder: ' + order + '\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {} };
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  var start = function () {
    D.files = {}; W.forEach(function (id) { D.files['maps/' + id + '.xml'] = text; });
    var c0 = commit('start');
    W.forEach(function (id, i) { D.files['maps/' + id + '.md'] = page0(N[i], O[i], 'public: "' + P[i] + '"\npublished: "' + c0 + '"\n', G[i]); });
    return commit('publish');
  };
  var c1 = start(), head = function () { return D.commits[D.commits.length - 1]; };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var extra = P.map(function (p, i) { return Object.assign({}, tpl, { id: p, stem: p, mapId: undefined, title: N[i], topic: N[i], group: G[i], tag: 'public', published: true, publicAt: c1, editPath: '', order: O[i] }); });
  var mk = async function () {
    var ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) {
      var ed = require('./editor-now.js')(here), hunks = viewerHunks();
      await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text(), miss = 0;
        hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
        if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
      });
    }
    await page.route('**/index.json*', async function (route) { var r = await route.fetch(), l = await r.json(); return route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(l.concat(extra)) }); });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (site) return json(404, { message: 'Not Found' });
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: head() } });
      var F = ref === 'main' ? D.files : D.at[ref];
      if (!F) return json(404, { message: 'No commit found for the ref ' + ref });
      if (rest === '/contents/maps') return json(200, Object.keys(F).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') {
        var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData());
        if (D.files[p] != null && d.sha !== gitSha(D.files[p])) return json(409, { message: 'sha does not match' });
        D.files[p] = Buffer.from(d.content, 'base64').toString('utf8'); commit(d.message);
        return json(200, { content: { sha: gitSha(D.files[p]) } });
      }
      if (cf) {
        var p2 = decodeURIComponent(cf[1]); if (F[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: F[p2] });
        return json(200, { sha: gitSha(F[p2]), content: Buffer.from(F[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.goto(base + Q, { waitUntil: 'load' });
    await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-info-side', 'right'); });
    return page;
  };
  var page = await mk();
  var load = async function (h, keep) { if (!keep) start(); await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await idle(page, 6000); if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-group[data-group="Fold A"]', { state: 'visible', timeout: 30000 }); };
  var heads = function () { return page.$$eval('#m2-list .m2-group[data-group^="Fold "]', function (l) { return l.map(function (b) { return b.getAttribute('data-group'); }); }); };
  var ord = function (i) { var x = (D.files['maps/' + W[i] + '.md'] || '').match(/^order: *(-?\d+)/m); return x ? +x[1] : null; };
  var ords = function () { return [0, 1, 2, 3].map(ord).join(); };
  var drag = async function (from, to) {   // the heading from, with Shift, dropped on the upper part of the heading to
    var a = await page.$('#m2-list .m2-group[data-group="' + from + '"]'), z = await page.$('#m2-list .m2-group[data-group="' + to + '"]');
    await z.evaluate(function (x) { x.scrollIntoView({ block: 'center' }); });   // away from the list's edges, where a drag scrolls the list
    var s = await a.boundingBox(), d = await z.boundingBox(), y = d.y + d.height * 0.12;
    await page.keyboard.down('Shift');
    await page.mouse.move(s.x + 30, s.y + s.height / 2); await page.mouse.down();
    for (var i = 1; i <= 12; i++) await page.mouse.move(s.x + 30, s.y + s.height / 2 + (y - s.y - s.height / 2) * i / 12);
    var line = await page.$$eval('.m2-drop, .m2-drop-after', function (l) { return l.length; });
    await page.mouse.up(); await page.keyboard.up('Shift');
    return line > 0;
  };
  var settle = async function (ms) { await idle(page, ms || 5000); };
  await load(P[0]);
  ok('the Website headings Fold A, B, C', (await heads()).join() === 'Fold A,Fold B,Fold C', (await heads()).join());
  // 1
  ok('1. a drop line while Fold A is dragged over Fold C', await drag('Fold A', 'Fold C'));
  ok('1. the headings B, A, C at once', (await heads()).join() === 'Fold B,Fold A,Fold C', (await heads()).join());
  await settle();
  ok('1. the pages: A 2007 and 2008, B 2005, C 2010', ords() === '2007,2008,2005,2010', ords());
  // 2
  await page.mouse.move(100, 400); await page.mouse.down(); await page.mouse.up();   // a press in the list, so Cmd+Z is the list's
  await page.keyboard.press(mod + '+z'); await settle();
  ok('2. Cmd+Z: A, B, C', (await heads()).join() === 'Fold A,Fold B,Fold C', (await heads()).join());
  ok('2. A\'s pages back to 2001 and 2002', ords() === '2001,2002,2005,2010', ords());
  // 3
  await drag('Fold A', 'Fold C'); await settle();
  await load(P[0], true);
  ok('3. opened again: still B, A, C', (await heads()).join() === 'Fold B,Fold A,Fold C', (await heads()).join());
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
