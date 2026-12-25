// Make a copy keeps its place: in the GitHub tab the copy lands right under the
// original, and stays there once the data repository lists it under its own id a few seconds later (own.js withMine
// hands the record's place in the reader's order to the repository's entry: atlas-app orderSwap), and after a reload.
// GitHub played by this script (the data repository in memory, its Git data calls as in tests/spaces.js).
//   1. Make a copy of the group's first map: the copy right under it, before the second.
//   2. The repository lists the copy: its entry in the same place, the browser's record gone.
//   3. A reload: still there.
//   4. The same for the group's second map: its copy right under it, not at the group's end after the first copy.
//   node tests/copy-place.js [base address] [viewer folder: its editor served in place of the site's]
//   PAGE=<a built index.html>: that page served in place of the site's (the working tree's atlas-app.html)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), crypto = require('crypto'), fs = require('fs'), path = require('path');
var Q = '?style=site-and-my-maps';
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3];
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var A = 'copyplace-first', B = 'copyplace-second', C = 'copyplace-third', page0 = function (title, n) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Copy place"\norder: ' + n + '\n---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var G = { blobs: {}, trees: {}, commits: {} }, D = { files: {}, commits: [], at: {} };
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  [[A, 'Copy place first', 1], [B, 'Copy place second', 2], [C, 'Copy place third', 3]].forEach(function (x) { D.files['maps/' + x[0] + '.xml'] = text; D.files['maps/' + x[0] + '.md'] = page0(x[1], x[2]); });
  commit('start');
  var head = function () { return D.commits[D.commits.length - 1]; };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
  if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
      if (meth !== 'GET' && !/dispatches$/.test(rest)) 0;
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (site) return json(404, { message: 'Not Found' });
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: head() } });
      // the Git data calls a new map (Make a copy) is written by: blobs, a tree on the commit's, a commit, the ref moved
      var gb = function () { return JSON.parse(r.postData() || '{}'); };
      if (rest === '/git/blobs' && meth === 'POST') { var bt = gb().content; G.blobs[gitSha(bt)] = bt; return json(201, { sha: gitSha(bt) }); }
      var gc = rest.match(/^\/git\/commits\/([0-9a-f]+)$/);
      if (gc) return json(200, { sha: gc[1], tree: { sha: 'tree-' + gc[1] } });
      if (rest === '/git/trees' && meth === 'POST') {
        var tb = gb(), base = Object.assign({}, (G.trees[tb.base_tree] || D.at[tb.base_tree.replace(/^tree-/, '')] || D.files));
        tb.tree.forEach(function (x) { if (x.sha === null) delete base[x.path]; else base[x.path] = x.content != null ? x.content : G.blobs[x.sha]; });
        var ts = 'tree-' + crypto.createHash('sha1').update(JSON.stringify(base)).digest('hex'); G.trees[ts] = base; return json(201, { sha: ts });
      }
      if (rest === '/git/commits' && meth === 'POST') { var cb = gb(), cs = crypto.createHash('sha1').update(cb.tree + cb.message + D.commits.length).digest('hex'); G.commits[cs] = G.trees[cb.tree]; return json(201, { sha: cs }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') { var rs = gb().sha; D.files = Object.assign({}, G.commits[rs]); D.commits.push(rs); D.at[rs] = Object.assign({}, D.files); return json(200, { object: { sha: rs } }); }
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
  var rows = function () { return page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var github = async function () { await list(); var t = await page.$('#m2-list .m2-spaces button:has-text("GitHub")'); if (t && (await t.getAttribute('aria-pressed')) !== 'true') { await t.click(); await settle(page, 3000); } await list(); };
  var load = async function () { await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + A), { waitUntil: 'load' }); await settle(page, 6000); await github(); };
  var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };
  var refresh = async function () { await page.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); }); await settle(page, 4000); await list(); };
  var after = async function (o) { var r = await rows(), i = r.indexOf(o); return i >= 0 ? r[i + 1] : null; };
  var copy = async function (o) {   // Make a copy of map o: { id (the browser's record), site (the repository's id) }
    var before = await rows();
    var x = await page.$('#m2-list .m2-map[data-key~="' + o + '"]'); await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(page, 300);
    await page.click('.m2-cx button:text-is("Make a copy")'); await settle(page, 4000); await list();
    var id = (await rows()).filter(function (y) { return before.indexOf(y) < 0; })[0], r = (await recs()).filter(function (y) { return y.id === id; })[0];
    return { id: id, site: r ? r.site : id };   // listed already (the record gone): the row is the repository's entry
  };

  await page.goto(base + Q, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await load();
  var r0 = await rows();
  ok('0. the group in the GitHub tab: first, second, third', r0.indexOf(A) >= 0 && r0.indexOf(B) === r0.indexOf(A) + 1 && r0.indexOf(C) === r0.indexOf(B) + 1, r0.join(' '));

  // 1. the copy right under the original
  var c1 = await copy(A);
  ok('1. Make a copy: on GitHub, right under the original', !!c1.site && (await after(A)) === c1.id && (await after(c1.id)) === B, JSON.stringify(c1) + ' | ' + (await rows()).join(' '));

  // 2. the repository lists it (the page's next read of the data repository): its entry in the same place
  await refresh(); await refresh();
  var r2 = await rows();
  ok('2. listed by the repository: its entry right under the original, the record gone', (c1.id === c1.site || r2.indexOf(c1.id) < 0) && (await after(A)) === c1.site && (await after(c1.site)) === B, r2.join(' '));

  // 3. a reload
  await load();
  ok('3. after a reload: still right under the original', (await after(A)) === c1.site && (await after(c1.site)) === B, (await rows()).join(' '));

  // 4. the second map's copy, listed too
  var c2 = await copy(B);
  await refresh(); await refresh();
  ok('4. the second map\'s copy: right under it, listed, before the third', !!c2.site && (await after(B)) === c2.site && (await after(c2.site)) === C, JSON.stringify(c2) + ' | ' + (await rows()).join(' '));
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
