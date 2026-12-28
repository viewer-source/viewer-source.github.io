// Every map of the Website tab deleted: the view empty, as an emptied folder shows nothing, never the deleted map
// (book/after-delete.md, rule 5). GitHub played by this script as in tests/website-delete-next.js; the website's list holds only the four
// test maps (Delete next A, B, C; Delete after D).
//   1. Delete folder on Delete next: D shown (the tab not empty yet).
//   2. Cmd+Delete on D, the tab's last map: no title, no picture, no map's address, and it stays so.
//   3. A reload, and the deleted map's own address opened: still empty, no map of Deleted or of the GitHub tab in its place.
//   4. All four back; D, the one map of Delete after, edited with the Edit window on the right: Delete folder on its heading
//      D into Deleted, no longer shown.
//   No script error.
//   node tests/website-delete-all.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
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
var W = ['delnext-a', 'delnext-b', 'delnext-c', 'delnext-d'], P = ['delnext-pub-a', 'delnext-pub-b', 'delnext-pub-c', 'delnext-pub-d'], N = ['Delete next A', 'Delete next B', 'Delete next C', 'Delete after D'];
var G = ['Delete next', 'Delete next', 'Delete next', 'Delete after'], O = [1, 3, 4, 2];
var page0 = function (i, extra) { return '---\ntitle: "' + N[i] + '"\ntopic: "' + N[i] + '"\ngroup: "' + G[i] + '"\norder: ' + O[i] + '\n' + (extra || '') + '---\nText.\n'; };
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
    W.forEach(function (id, i) { D.files['maps/' + id + '.md'] = page0(i, 'public: "' + P[i] + '"\npublished: "' + c0 + '"\n'); });
    return commit('publish');
  };
  var c1 = start(), head = function () { return D.commits[D.commits.length - 1]; };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var extra = P.map(function (p, i) { return Object.assign({}, tpl, { id: p, stem: p, title: N[i], topic: N[i], group: G[i], tag: 'public', published: true, publicAt: c1, editPath: '', order: O[i], mapId: undefined }); });   // no short ID: the template's would give the three rows one address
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
    await page.route('**/index.json*', async function (route) { var r = await route.fetch(), l = await r.json(); return route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(extra) }); });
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
  var load = async function (h) { start(); await page.evaluate(function () { localStorage.removeItem('atlas-bin-pending'); }).catch(function () {}); await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await settle(page, 6000); if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var on = function () { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c ? c.dataset.stem : ''; }); };
  var hash = function () { return page.evaluate(function () { return location.hash.slice(1); }); };
  var shown = function () { return page.evaluate(function () { var t = document.getElementById('m2-title'); return t ? t.textContent : ''; }); };
  var editing = function () { return page.evaluate(function () { return !!document.querySelector('.m2-editing'); }); };
  var rowThere = function (id) { return page.$('#m2-list .m2-map:not(.m2-binned)[data-key~="' + id + '"]').then(function (x) { return !!x; }); };
  var gone = function (i) { return /deleted: /.test(D.files['maps/' + W[i] + '.md'] || ''); };
  var watch = async function (ms) {   // the state sampled for a while: every sample must hold
    var seen = [];
    for (var t = 0; t < ms; t += 500) { seen.push([await hash(), await on(), await shown()].join(' | ')); await settle(page, 500); }
    return seen.filter(function (s, i) { return seen.indexOf(s) === i; });
  };
  var menuDelete = async function (id) {
    var x = await page.$('#m2-list .m2-map[data-key~="' + id + '"]'); if (!x) return false;
    await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(page, 300);
    var d = await page.$('.m2-cx[role="menu"] > button:text-is("Delete map")'); if (!d) { await page.keyboard.press('Escape'); return false; }
    await d.click(); return true;
  };
  var expectNext = async function (what, i, to, more) {
    var s = await watch(8000), want = [P[to], P[to], N[to]].join(' | ');
    ok(what + ': ' + N[to] + ' shown and lit, and it stays', s.length === 1 && s[0] === want, JSON.stringify(s) + ' want ' + want);
    ok(what + ': ' + N[i] + ' in Deleted, its row gone', gone(i) && !(await rowThere(P[i])), String(gone(i)));
    if (more) await more();
  };
  var editOn = async function () { await page.mouse.click(800, 600); await page.keyboard.press('e'); await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {}); await settle(page, 1500); };
  var noEdit = async function (what) { ok(what + ': editing ended', !(await editing())); };

  var empty = function () { return page.evaluate(function () { var i = document.getElementById('m2-img'); return { title: document.getElementById('m2-title').textContent, hash: location.hash.slice(1), pic: !!i && getComputedStyle(i).visibility !== 'hidden' }; }); };
  var headMenu = async function (g, item) {
    var h = await page.$('#m2-list .m2-group[data-group="' + g + '"]'); if (!h) return false;
    await h.scrollIntoViewIfNeeded(); await h.click({ button: 'right' }); await settle(page, 300);
    var d = await page.$('.m2-cx[role="menu"] > button:text-is("' + item + '")'); if (!d) { await page.keyboard.press('Escape'); return false; }
    await d.click(); return true;
  };
  // 1. the first folder deleted
  await load(P[3]);
  ok('1. D shown', (await on()) === P[3], await on());
  ok('1. Delete folder on Delete next', await headMenu('Delete next', 'Delete folder'));
  await settle(page, 8000);
  ok('1. A, B, C in Deleted, D still shown', gone(0) && gone(1) && gone(2) && (await shown()) === N[3], (await shown()));
  // 2. the tab's last map
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+Backspace'); await settle(page, 8000);
  ok('2. D in Deleted', gone(3));
  var seen = [];
  for (var t = 0; t < 6000; t += 500) { seen.push(JSON.stringify(await empty())); await settle(page, 500); }
  seen = seen.filter(function (s, i) { return seen.indexOf(s) === i; });
  ok('2. the view empty and it stays: no title, no picture, no address', seen.length === 1 && seen[0] === JSON.stringify({ title: '', hash: '', pic: false }), seen.join(' '));
  // 3. a reload
  await page.reload({ waitUntil: 'load' }); await settle(page, 8000);
  var e3 = await empty();
  ok('3. reloaded: still empty', e3.title === '' && !e3.pic, JSON.stringify(e3));
  await page.goto(await mapAddr.url(base + Q + '#' + P[3]), { waitUntil: 'load' }); await settle(page, 8000);
  var e3b = await empty();
  ok('3. the deleted map\'s address opened: empty', e3b.title === '' && !e3b.pic, JSON.stringify(e3b));
  // 4. the folder whose one map is being edited, the Edit window on the right (owner: "I cannot delete a
  //    folder if I see it on the screen ... it's okay to see empty screen")
  await load(P[3]);
  await editOn();
  ok('4. D edited', await editing());
  ok('4. Delete folder on Delete after while D is edited', await headMenu('Delete after', 'Delete folder'));
  await settle(page, 8000);
  for (var t4 = 0; t4 < 22 && (await shown()) === N[3]; t4++) await page.waitForTimeout(1000);   // GitHub's machines took longer than 8 s to leave the map (Compare renderers 52398622042)
  ok('4. D in Deleted, its row gone, no longer shown', gone(3) && !(await rowThere(P[3])) && (await shown()) !== N[3], String(gone(3)) + ' ' + (await shown()));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
