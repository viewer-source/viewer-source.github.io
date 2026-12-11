// Delete map on a Website row, the next row shown, as a mailbox goes on to the next message (book/website-editing.md).
// GitHub played by this script, as in tests/spaces.js: three published maps in one group of the Website tab. The Edit
// window on the right (the default side), so the list stays in sight while a map is edited.
//   0. Each group of the Website tab under one heading, its maps together (the public versions sorted into their groups).
//   1. Cmd+Delete (Ctrl+Delete elsewhere) on the map shown: the next row shown and lit, the deleted row gone, and it
//      stays so (the list drawn again by the save and the build's reading never brings the deleted map back on screen).
//   2. Delete map on the row's right-click: the same.
//   3. The last row of the group deleted: the row before it shown.
//   4. While the map is edited, nothing selected on it, Cmd+Delete: editing ends, the next row shown and lit, its
//      picture on screen (not the deleted map's).
//   5. While the map is edited, Delete map on its right-click: the same.
//   6. Cmd+Z after 4: the map back in its row.
//   No script error.
//   node tests/website-delete-next.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page (the page's changes since REV,
// default HEAD), as tests/deleted.js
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
var W = ['delnext-a', 'delnext-b', 'delnext-c'], P = ['delnext-pub-a', 'delnext-pub-b', 'delnext-pub-c'], N = ['Delete next A', 'Delete next B', 'Delete next C'];
var page0 = function (title, order, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Delete next"\norder: ' + order + '\n' + (extra || '') + '---\nText.\n'; };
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
  var extra = P.map(function (p, i) { return Object.assign({}, tpl, { id: p, title: N[i], topic: N[i], group: 'Delete next', tag: 'public', published: true, publicAt: c1, editPath: '', order: i + 1 }); });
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
  var load = async function (h) { start(); await page.evaluate(function () { localStorage.removeItem('atlas-bin-pending'); }).catch(function () {}); await page.goto('about:blank'); await page.goto(base + Q + '#' + h, { waitUntil: 'load' }); await page.waitForTimeout(6000); if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var on = function () { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c ? c.dataset.id : ''; }); };
  var hash = function () { return page.evaluate(function () { return location.hash.slice(1); }); };
  var shown = function () { return page.evaluate(function () { var t = document.getElementById('m2-title'); return t ? t.textContent : ''; }); };
  var editing = function () { return page.evaluate(function () { return !!document.querySelector('.m2-editing'); }); };
  var rowThere = function (id) { return page.$('#m2-list .m2-map:not(.m2-binned)[data-id="' + id + '"]').then(function (x) { return !!x; }); };
  var gone = function (i) { return /deleted: /.test(D.files['maps/' + W[i] + '.md'] || ''); };
  var watch = async function (ms) {   // the state sampled for a while: every sample must hold
    var seen = [];
    for (var t = 0; t < ms; t += 500) { seen.push([await hash(), await on(), await shown()].join(' | ')); await page.waitForTimeout(500); }
    return seen.filter(function (s, i) { return seen.indexOf(s) === i; });
  };
  var menuDelete = async function (id) {
    var x = await page.$('#m2-list .m2-map[data-id="' + id + '"]'); if (!x) return false;
    await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await page.waitForTimeout(300);
    var d = await page.$('.m2-cx[role="menu"] > button:text-is("Delete map")'); if (!d) { await page.keyboard.press('Escape'); return false; }
    await d.click(); return true;
  };
  var expectNext = async function (what, i, to, more) {
    var s = await watch(8000), want = [P[to], P[to], N[to]].join(' | ');
    ok(what + ': ' + N[to] + ' shown and lit, and it stays', s.length === 1 && s[0] === want, JSON.stringify(s) + ' want ' + want);
    ok(what + ': ' + N[i] + ' in Deleted, its row gone', gone(i) && !(await rowThere(P[i])), String(gone(i)));
    if (more) await more();
  };
  var editOn = async function () { await page.mouse.click(800, 600); await page.keyboard.press('e'); await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {}); await page.waitForTimeout(1500); };
  var noEdit = async function (what) { ok(what + ': editing ended', !(await editing())); };

  // 1. Cmd+Delete on the map shown
  await load(P[0]);
  var heads = await page.$$eval('#m2-list .m2-group', function (l) { return l.map(function (h) { return h.getAttribute('data-group'); }); });
  ok('0. no group heading twice in Website', heads.length && heads.every(function (h, i) { return heads.indexOf(h) === i; }), heads.join(' / '));
  var dn = await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (b) { return b.getAttribute('data-group'); }); });
  ok('0. the group\'s three maps together', dn.join().indexOf('Delete next,Delete next,Delete next') >= 0, dn.join(','));
  ok('the three Website rows listed, A shown', (await rowThere(P[0])) && (await rowThere(P[1])) && (await rowThere(P[2])) && (await on()) === P[0], await on());
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+Backspace');
  await expectNext('1. Cmd+Delete', 0, 1);
  await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);   // A back, as each case starts
  // 2. Delete map on the right-click
  await load(P[0]);
  ok('2. A shown', (await on()) === P[0], await on());
  ok('2. Delete map on the shown row\'s right-click', await menuDelete(P[0]));
  await expectNext('2. Delete map', 0, 1);
  await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);
  // 3. the last row
  await load(P[2]);
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+Backspace');
  await expectNext('3. the last row', 2, 1);
  // 4. while edited, Cmd+Delete
  await load(P[0]); await editOn();
  ok('4. editing A', await editing());
  await page.keyboard.press('Escape'); await page.keyboard.press(mod + '+Backspace');
  await expectNext('4. edited, Cmd+Delete', 0, 1, function () { return noEdit('4'); });
  // 6. Cmd+Z after 4
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);
  ok('6. Cmd+Z: A back in its row', !gone(0) && (await rowThere(P[0])), D.files['maps/' + W[0] + '.md']);
  // 5. while edited, Delete map on the right-click
  await load(P[0]); await editOn();
  ok('5. Delete map on the edited row\'s right-click', await menuDelete(P[0]));
  await expectNext('5. edited, Delete map', 0, 1, function () { return noEdit('5'); });

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
