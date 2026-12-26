// A Website row dragged among its group's rows: the website's order, written to its page (book/website-editing.md,
// Order in Website). GitHub played by this script, as in tests/website-delete-next.js: three maps published at a
// commit, one group of the Website tab, their pages' order: 1, 2, 3.
//   1. C dragged above A: the rows C, A, B at once; C's page says order: 0, the others unchanged; this browser's
//      reader order untouched.
//   2. Cmd+Z: A, B, C; C's page back to order: 3.
//   3. C dragged above A again, the page opened again (the pages read again from GitHub): still C, A, B.
//   4. A dragged between B and C (no whole number between 2 and 3): B, A, C; the pages 1, 2, 3 in that order.
//   5. C dragged by a plain press on its name (no Shift) onto the middle of another group's heading: the heading shaded
//      while over it, C's page says that group, C leaves Order test (as Cut and Paste there).
//   No script error.
//   node tests/website-order.js [base address] [--local]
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
var W = ['ord-a', 'ord-b', 'ord-c'], P = ['ord-pub-a', 'ord-pub-b', 'ord-pub-c'], N = ['Order A', 'Order B', 'Order C'];
var page0 = function (title, order, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Order test"\norder: ' + order + '\n' + (extra || '') + '---\nText.\n'; };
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
    W.forEach(function (id, i) { D.files['maps/' + id + '.md'] = page0(N[i], i + 1, 'public: "' + P[i] + '"\npublished: "' + c0 + '"\n'); });
    return commit('publish');
  };
  var c1 = start(), head = function () { return D.commits[D.commits.length - 1]; };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var extra = P.map(function (p, i) { return Object.assign({}, tpl, { id: p, stem: p, mapId: undefined, title: N[i], topic: N[i], group: 'Order test', tag: 'public', published: true, publicAt: c1, editPath: '', order: i + 1 }); });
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
  var load = async function (h, keep) { if (!keep) start(); await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await idle(page, 6000); if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map[data-key~="' + P[0] + '"]', { state: 'visible', timeout: 30000 }); };
  var rows = function () { return page.$$eval('#m2-list .m2-map[data-group="Order test"]', function (l) { return l.map(function (b) { return b.dataset.stem; }); }); };
  var want = function (ix) { return ix.map(function (i) { return P[i]; }).join(); };
  var ord = function (i) { var x = (D.files['maps/' + W[i] + '.md'] || '').match(/^order: *(-?\d+)/m); return x ? +x[1] : null; };
  var drag = async function (from, to, below) {   // the row from pressed on its name, dropped on the upper (or lower) part of the row to
    var a = await page.$('#m2-list .m2-map[data-key~="' + from + '"] .m2-name'), z = await page.$('#m2-list .m2-map[data-key~="' + to + '"]');
    await z.evaluate(function (e) { e.scrollIntoView({ block: 'center' }); }); await a.scrollIntoViewIfNeeded(); await idle(page, 200);   // away from the list's edges, where a drag scrolls the list under the pointer
    var s = await a.boundingBox(), d = await z.boundingBox(), y = d.y + d.height * (below ? 0.8 : 0.2);
    await page.mouse.move(s.x + 8, s.y + s.height / 2); await page.mouse.down();
    for (var i = 1; i <= 12; i++) await page.mouse.move(s.x + 8, s.y + s.height / 2 + (y - s.y - s.height / 2) * i / 12);
    var line = await page.$$eval('.m2-drop, .m2-drop-after', function (l) { return l.length; });
    await page.mouse.up();
    return line > 0;
  };
  var settle = async function (ms) { await idle(page, ms || 5000); };
  await load(P[0]);
  ok('the three Website rows A, B, C', (await rows()) === undefined ? false : (await rows()).join() === want([0, 1, 2]), (await rows()).join());
  // 1
  ok('1. a drop line while C is dragged over A', await drag(P[2], P[0]));
  ok('1. the rows C, A, B at once', (await rows()).join() === want([2, 0, 1]), (await rows()).join());
  await settle();
  ok('1. C\'s page: order 0, A and B unchanged', ord(2) === 0 && ord(0) === 1 && ord(1) === 2, [ord(0), ord(1), ord(2)].join());
  var ro = await page.evaluate(function () { return Object.keys(localStorage).filter(function (k) { return /^atlas-order:/.test(k) && /Order test/.test(localStorage.getItem(k)); }).length; });
  ok('1. this browser\'s reader order untouched', ro === 0, String(ro));
  // 2: Cmd+Z right after
  await page.mouse.move(100, 400); await page.mouse.down(); await page.mouse.up();   // a press in the list, so Cmd+Z is the list's
  await page.keyboard.press(mod + '+z'); await settle();
  ok('2. Cmd+Z: A, B, C', (await rows()).join() === want([0, 1, 2]), (await rows()).join());
  ok('2. C\'s page back to order 3', ord(2) === 3, String(ord(2)));
  // 3: again, then the page opened again (the pages read again from GitHub)
  await drag(P[2], P[0]); await settle();
  await load(P[0], true);
  ok('3. opened again: still C, A, B', (await rows()).join() === want([2, 0, 1]), (await rows()).join());
  // 4
  await load(P[0]);
  await drag(P[0], P[2]);
  ok('4. the rows B, A, C at once', (await rows()).join() === want([1, 0, 2]), (await rows()).join());
  await settle();
  ok('4. the pages B 1, A 2, C 3', ord(1) === 1 && ord(0) === 2 && ord(2) === 3, [ord(0), ord(1), ord(2)].join());
  // 5
  await load(P[0]);
  await (await page.$('#m2-list .m2-map[data-key~="' + P[2] + '"]')).evaluate(function (x) { x.scrollIntoView({ block: 'center' }); });
  var other = await page.$$eval('#m2-list .m2-group[data-group]:not(.m2-link-group):not(.m2-bin)', function (l) {   // a heading of another group in sight, away from the list's edges
    var box = document.getElementById('m2-list').getBoundingClientRect();
    var h = l.filter(function (x) { var r = x.getBoundingClientRect(), g = x.getAttribute('data-group'); return g !== 'Order test' && g.indexOf('/') < 0 && x.offsetParent && r.top > box.top + 40 && r.bottom < box.bottom - 40; })[0];
    return h ? h.getAttribute('data-group') : null;
  });
  var a5 = await page.$('#m2-list .m2-map[data-key~="' + P[2] + '"] .m2-name'), h5 = await page.$('#m2-list .m2-group[data-group=' + JSON.stringify(other) + ']');
  await a5.scrollIntoViewIfNeeded();
  var s5 = await a5.boundingBox(), d5 = await h5.boundingBox(), y5 = d5.y + d5.height / 2;
  await page.mouse.move(s5.x + 8, s5.y + s5.height / 2); await page.mouse.down();
  for (var k = 1; k <= 14; k++) await page.mouse.move(s5.x + 8, s5.y + s5.height / 2 + (y5 - s5.y - s5.height / 2) * k / 14);
  var shade = await page.$$eval('.m2-drop-into', function (l) { return l.length; });
  var d5b = await h5.boundingBox(); await page.mouse.move(s5.x + 8, d5b.y + d5b.height / 2);   // the group opened by the hold may have moved the list
  await page.mouse.up(); await settle(8000);
  var g5 = ((D.files['maps/' + W[2] + '.md'] || '').match(/^group: *"?([^"\n]*)"?/m) || [])[1];
  ok('5. setup: another group of the website (' + other + ')', !!other);
  ok('5. the heading shaded while C is over it', shade > 0, String(shade));
  ok('5. C\'s page says group: ' + other, g5 === other, D.files['maps/' + W[2] + '.md']);
  ok('5. C no longer in Order test', (await rows()).indexOf(P[2]) < 0, (await rows()).join());
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
