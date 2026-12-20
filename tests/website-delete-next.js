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
//   A second folder, Delete after, holds one map whose number (2) lies between the first folder's (1, 3, 4).
//   7. Delete folder on the Website folder's right-click: its three maps in Deleted, the Website tab kept, the map shown
//      lit in Deleted there; Cmd+Z: the three back.
//   8. The folder's first map deleted: the folder stays before Delete after (its next map takes the number 1); Cmd+Z: the
//      number back.
//   9. The one map of Delete after deleted, shown: the Website tab kept, Deleted and its line in it, the map shown lit
//      in Deleted; the folder gone from both tabs (maps/groups.json does not keep it); Cmd+Z: the map back.
//   10. A click on a map in Website's Deleted: the Website tab kept, that map shown.
//   No script error.
//   node tests/website-delete-next.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page (the page's changes since REV,
// default HEAD), as tests/deleted.js
var mapAddr = require('./lib/map-id.js');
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
  var extra = P.map(function (p, i) { return Object.assign({}, tpl, { id: p, title: N[i], topic: N[i], group: G[i], tag: 'public', published: true, publicAt: c1, editPath: '', order: O[i], mapId: undefined, mapVersion: undefined, mapVersions: undefined }); });   // no short ID: the template's would give the three rows one address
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
  var load = async function (h) { start(); await page.evaluate(function () { localStorage.removeItem('atlas-bin-pending'); }).catch(function () {}); await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await page.waitForTimeout(6000); if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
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
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);   // A back: its mark in this browser would hide it after the next load

  var tab = function () { return page.evaluate(function () { var t = document.querySelector('.m2-space-sw [aria-pressed="true"]'); return t ? t.getAttribute('data-space') : ''; }); };
  var heads2 = function () { return page.$$eval('#m2-list .m2-group[data-group]', function (l) { return l.map(function (h) { return h.getAttribute('data-group'); }); }); };
  var binLit = function () { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-binned.m2-on'); return c ? c.dataset.id : ''; }); };
  var binSeen = function () { return page.evaluate(function () { return !!document.querySelector('#m2-list .m2-bin-line') && !!document.querySelector('#m2-list .m2-group.m2-bin'); }); };
  var headMenu = async function (g, item) {
    var h = await page.$('#m2-list .m2-group[data-group="' + g + '"]'); if (!h) return false;
    await h.scrollIntoViewIfNeeded(); await h.click({ button: 'right' }); await page.waitForTimeout(300);
    var d = await page.$('.m2-cx[role="menu"] > button:text-is("' + item + '")'); if (!d) { await page.keyboard.press('Escape'); return false; }
    await d.click(); return true;
  };
  var orderOf = function (i) { var t = D.files['maps/' + W[i] + '.md'] || '', x = t.match(/\norder: (-?\d+)/); return x ? +x[1] : null; };
  var kept = function () { try { return JSON.parse(D.files['maps/groups.json'] || '{"groups":[]}').groups; } catch (e) { return []; } };
  // 7. Delete folder on the Website folder
  await load(P[0]);
  ok('7. Delete folder on the Website folder\'s right-click', await headMenu('Delete next', 'Delete folder'));
  await page.waitForTimeout(8000);
  ok('7. the three maps in Deleted', gone(0) && gone(1) && gone(2), [gone(0), gone(1), gone(2)].join());
  ok('7. the Website tab kept', (await tab()) === 'site', await tab());
  ok('7. no row of the folder left', !(await rowThere(P[0])) && !(await rowThere(P[1])) && !(await rowThere(P[2])));
  ok('7. A shown, lit in Deleted', (await shown()) === N[0] && (await binLit()) === W[0], (await shown()) + ' / ' + (await binLit()));
  ok('7. the folder not kept in maps/groups.json', kept().indexOf('Delete next') < 0, kept().join());
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(8000);
  ok('7. Cmd+Z: the three back', !gone(0) && !gone(1) && !gone(2) && (await rowThere(P[0])) && (await rowThere(P[1])) && (await rowThere(P[2])), [gone(0), gone(1), gone(2)].join());
  // 8. the folder's place kept when its first map is deleted
  await load(P[0]);
  var hs = await heads2();
  ok('8. Delete next before Delete after at first', hs.indexOf('Delete next') >= 0 && hs.indexOf('Delete next') < hs.indexOf('Delete after'), hs.join(' / '));
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+Backspace'); await page.waitForTimeout(8000);
  hs = await heads2();
  ok('8. A deleted: Delete next still before Delete after', gone(0) && hs.indexOf('Delete next') >= 0 && hs.indexOf('Delete next') < hs.indexOf('Delete after'), hs.join(' / '));
  ok('8. B takes the number 1, C keeps 4', orderOf(1) === 1 && orderOf(2) === 4, orderOf(1) + ', ' + orderOf(2));
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(8000);
  ok('8. Cmd+Z: A back, B at 3 again', !gone(0) && orderOf(1) === 3, gone(0) + ' ' + orderOf(1));
  // 9. the one map of a folder deleted, shown
  await load(P[3]);
  ok('9. D shown', (await on()) === P[3], await on());
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+Backspace'); await page.waitForTimeout(8000);
  ok('9. D in Deleted', gone(3));
  ok('9. the Website tab kept', (await tab()) === 'site', await tab());
  ok('9. Deleted and its line in the Website tab', await binSeen());
  ok('9. D shown, lit in Deleted', (await shown()) === N[3] && (await binLit()) === W[3], (await shown()) + ' / ' + (await binLit()));
  ok('9. Delete after gone from the Website tab', (await heads2()).indexOf('Delete after') < 0, (await heads2()).join(' / '));
  ok('9. Delete after not kept in maps/groups.json', kept().indexOf('Delete after') < 0, kept().join());
  // 10. a click on a map in Website's Deleted
  var other = await page.$('#m2-list .m2-map:not(.m2-binned)');
  if (other) { await other.click(); await page.waitForTimeout(1500); }
  var dr = await page.$('#m2-list .m2-map.m2-binned[data-id="' + W[3] + '"]');
  if (dr) { await dr.click(); await page.waitForTimeout(2000); }
  ok('10. a click on D in Deleted: the Website tab kept, D shown', !!dr && (await tab()) === 'site' && (await shown()) === N[3], !!dr + ' ' + (await tab()) + ' ' + (await shown()));
  // 9, undo
  await page.mouse.click(800, 600); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(8000);
  ok('9. Cmd+Z: D back in its folder', !gone(3) && (await rowThere(P[3])) && (await heads2()).indexOf('Delete after') >= 0, gone(3) + ' ' + (await heads2()).join(' / '));
  await page.click('.m2-space-sw [data-space="mine"]'); await page.waitForTimeout(1500);
  ok('9. no empty Delete after in GitHub', !(await page.$('#m2-list .m2-empty[data-group="Delete after"]')));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
