// A new map on GitHub, its page and its row of places.tsv in one commit, and a map deleted forever keeps its ID (the
// review of 24 December 2026, book Where a map's ID lives, step 3, points 1 and 3; own.js toSiteMany, placesMadeActs;
// places.js apply). GitHub played by this script, places.tsv in the newer form (as tests/map-ids-moved.js), with rows
// of maps deleted forever whose files are gone (the folder's listing lacks them):
//   1. Make a copy of Private two: one commit holds the copy's file, its page and places.tsv; places.tsv written by no
//      other commit or PUT.
//   2. The copy's file name is none a row deleted forever holds; those rows unchanged (their IDs, forever).
//   3. Its row: live, in Private work right after Private two, an ID of eight characters, a letter first, none of the
//      gone maps'.
//   4. GitHub refuses the branch's move once (another commit came in, giving places.tsv a row): the editor reads the
//      table again and writes in one commit on it, the other commit's row kept.
//   5. Cmd+Z after the copy: its row in Deleted; the rows deleted forever still so.
//   6. Every write of places.tsv read with no problem, in the newer form.
//   No script error.
//   node tests/map-ids-one-commit.js [base address] [--local]
require('./lib/side-left.js');
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
function viewerHunks() {   // the page's changes not yet released, applied to the live page (as tests/delete-group.js)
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
  var files = {}, trees = {}, n = 0;
  var ed = local ? require('./editor-now.js')(here) : null, hunks = local ? viewerHunks() : [];
  var MOVED = {}, asked = 0, commits = [], msgs = {}, puts = [], refuse = null;
  var mk = async function (sw) {   // sw: the site's worker on (the list's Keep for offline needs it)
    var ctx = await b.newContext(Object.assign({ viewport: { width: 1400, height: 900 } }, sw ? {} : { serviceWorkers: 'block' })), page = await ctx.newPage();
    if (sw) await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); } catch (e) {} });
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '';
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (site) return /runs$/.test(rest) ? json(200, { workflow_runs: [] }) : rest === '' ? json(200, { permissions: { push: true } }) : json(404, { message: 'Not Found' });
      if (u.searchParams.get('ref') === 'click-data') return json(404, { message: 'No commit found for the ref click-data' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file', sha: gitSha(files[p]) }; }));
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + n } });
      if (/^\/git\/commits\/\w+$/.test(rest)) return json(200, { tree: { sha: 't' + n } });
      if (rest === '/git/blobs' && meth === 'POST') { var bt = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), bs = gitSha(bt); trees['b:' + bs] = bt; return json(201, { sha: bs }); }
      if (rest === '/git/trees' && meth === 'POST') { var id = 'n' + Object.keys(trees).length; trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
      if (rest === '/git/commits' && meth === 'POST') { var cb = JSON.parse(r.postData()); msgs['c' + (n + 1)] = cb.message; trees['c:' + (n + 1)] = trees[cb.tree]; return json(201, { sha: 'c' + (n + 1) }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
        if (refuse) { refuse(); refuse = null; return json(422, { message: 'Update is not a fast forward' }); }   // another commit came in meanwhile
        var sent = trees['c:' + (n + 1)] || []; commits.push({ message: msgs['c' + (n + 1)], paths: sent.map(function (e) { return e.path; }) });
        n++; (trees['c:' + n] || []).forEach(function (e) { if (e.sha === null) delete files[e.path]; else files[e.path] = e.content != null ? e.content : trees['b:' + e.sha]; }); return json(200, {}); }
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') { puts.push(decodeURIComponent(cf[1])); var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData()); if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'sha does not match' }); files[p] = Buffer.from(d.content, 'base64').toString('utf8'); return json(200, { content: { sha: gitSha(files[p]) } }); }
      if (cf && meth === 'DELETE') { var pd = decodeURIComponent(cf[1]); delete files[pd]; return json(200, {}); }
      if (cf) {
        var p2 = decodeURIComponent(cf[1].split('?')[0]); if (files[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: files[p2] });
        return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.route(new URL(base).origin + '/**', async function (route) {   // the page as a site of private maps (no publish: all)
      if (route.request().resourceType() !== 'document') return route.continue();
      var res = await route.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      t = t.replace(/(var PUBLISH_ALL = !!CLOSED \|\| ONE_REPO \|\| )(null|"[^"]*")( === 'all')/, function (x, a, v, c) { return a + 'null' + c; });
      return route.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    if (ed) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'mine'); });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await idle(page, 5000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
    await page.click('.m2-space-sw button[data-space="mine"]'); await idle(page, 2000);   // the list follows the map shown (a site map): the GitHub tab chosen
    return page;
  };
  var tp = await b.newPage();
  await tp.goto(base, { waitUntil: 'load' });
  var gml = await tp.evaluate(function (u) { return fetch(u).then(function (r) { return r.text(); }); }, new URL('/downloads/test-acly-graphml.graphml', base).href);
  await tp.close();
  var pg = function (t, g, o) { return '---\ntitle: ' + JSON.stringify(t) + '\ntopic: ' + JSON.stringify(t) + '\ngroup: ' + JSON.stringify(g) + '\norder: ' + o + '\n---\n'; };
  ['one', 'two', 'three'].forEach(function (k, i) { files['maps/priv-' + k + '.graphml'] = gml; files['maps/priv-' + k + '.md'] = pg('Private ' + k, i < 2 ? 'Private work' : 'Other', i + 1); });
  var GONE = ['private-two', 'private-two-copy', 'copy-of-private-two', 'private-two-2', 'private-two-copy-2'], GID = ['ga000001', 'ga000002', 'ga000003', 'ga000004', 'ga000005'];   // maps deleted forever, their files gone: every name a copy of Private two might take
  var P = require('../places.js'), F = { pw: 'pw0000aa', ot: 'zt0000aa' }, ID = { 'priv-one': 'qa1aaa00', 'priv-two': 'qb2bbb00', 'priv-three': 'qc3three' };
  files['places.tsv'] = P.write([
    { kind: 'folder', id: F.pw, space: 'github', folder: '', position: 1, name: 'Private work', file: '' },
    { kind: 'folder', id: F.ot, space: 'github', folder: '', position: 2, name: 'Other', file: '' },
    { kind: 'map', id: 'priv-one', mapId: ID['priv-one'], space: 'github', folder: F.pw, position: 1, name: 'Private one', file: '' },
    { kind: 'map', id: 'priv-two', mapId: ID['priv-two'], space: 'github', folder: F.pw, position: 2, name: 'Private two', file: '' },
    { kind: 'map', id: 'priv-three', mapId: ID['priv-three'], space: 'github', folder: F.ot, position: 1, name: 'Private three', file: '' }].concat(GONE.map(function (g, i) {
      return { kind: 'map', id: g, mapId: GID[i], space: 'github', folder: '', position: 10 + i, name: 'Gone ' + i, deleted: 'forever', file: '' };
    })), 'id');
  var rows = function () { return P.parse(files['places.tsv'] || ''); };
  var row = function (id) { return rows().rows.filter(function (r) { return r.kind === 'map' && r.id === id; })[0] || null; };
  var noLine = function (id) { return files['maps/' + id + '.md'] != null && !/^(twin-)?map-id:/m.test(files['maps/' + id + '.md']); };
  var bad5 = 0, writes = 0, lastText = files['places.tsv'];
  var watch = function () { if (files['places.tsv'] !== lastText) { lastText = files['places.tsv']; writes++; var g = rows(); if (g.problems.length || g.form !== 'id') bad5++; } };
  var page = await mk();
  var wait = function (t) { return idle(page, t || 800); };
  var menu = async function (sel, names) {
    await page.click(sel, { button: 'right' }); await wait(300);
    for (var i = 0; i < names.length; i++) {
      var hit = await page.evaluateHandle(function (a) {
        var bs = document.querySelectorAll('.m2-cx'), box = a.i === 0 ? bs[0] : bs[bs.length - 1];
        return Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === a.n; })[0] || null;
      }, { n: names[i], i: i });
      var el = hit.asElement();
      if (!el) { await page.keyboard.press('Escape'); return false; }
      await el.click(); await wait(400);
    }
    await wait(2500); return true;
  };
  var M = function (id) { return '#m2-list .m2-map[data-key~="' + id + '"]'; };
  var FORM = /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/;
  var probs = 0, seen = files['places.tsv'];
  var watch = function () { if (files['places.tsv'] !== seen) { seen = files['places.tsv']; var g = rows(); if (g.problems.length || g.form !== 'id') probs++; } };
  var tick = setInterval(watch, 100);
  var goneKept = function () { return GONE.every(function (g, i) { var r = row(g); return r && r.deleted === 'forever' && r.mapId === GID[i]; }); };
  var newOne = function (had) { return rows().rows.filter(function (r) { return r.kind === 'map' && had.indexOf(r.id) < 0; }); };
  // 1.
  var had = rows().rows.map(function (r) { return r.id; }), c0 = commits.length;
  ok('1. Make a copy of Private two', await menu(M('priv-two'), ['Make a copy'])); await wait(5000);
  var made = newOne(had), cp1 = made[0], with1 = commits.slice(c0).filter(function (c) { return c.paths.some(function (p) { return /^maps\/.+\.graphml$/.test(p); }); });
  var one = with1[0];
  ok('1. one commit with the copy\'s file, its page and places.tsv', with1.length === 1 && cp1 && one.paths.indexOf('maps/' + cp1.id + '.graphml') >= 0 && one.paths.indexOf('maps/' + cp1.id + '.md') >= 0 && one.paths.indexOf('places.tsv') >= 0, JSON.stringify(commits.slice(c0)));
  ok('1. places.tsv written by no other commit or PUT', commits.slice(c0).filter(function (c) { return c.paths.indexOf('places.tsv') >= 0; }).length === 1 && puts.indexOf('places.tsv') < 0, JSON.stringify([commits.slice(c0), puts]));
  // 2.
  ok('2. the copy\'s file name none a map deleted forever holds', made.length === 1 && GONE.indexOf(cp1.id) < 0, JSON.stringify(made));
  ok('2. the rows deleted forever unchanged', goneKept(), files['places.tsv']);
  // 3.
  var ord = rows().rows.filter(function (r) { return r.kind === 'map' && r.folder === F.pw && !r.deleted; }).sort(function (a, b) { return a.position - b.position; }).map(function (r) { return r.id; });
  ok('3. its row live, right after Private two, with an ID of its own', cp1 && !cp1.deleted && ord[ord.indexOf('priv-two') + 1] === cp1.id && FORM.test(cp1.mapId || '') && GID.indexOf(cp1.mapId) < 0, JSON.stringify([cp1, ord]));
  ok('3. its page holds no ID (the row holds it)', cp1 && !/^map-id:/m.test(files['maps/' + cp1.id + '.md'] || 'map-id:'), cp1 && files['maps/' + cp1.id + '.md']);
  // 4.
  refuse = function () {   // the other commit: a folder row added to the table
    var g = rows().rows.concat([{ kind: 'folder', id: 'w4qthr11', space: 'github', folder: '', position: 9, name: 'Other writer', file: '' }]);
    files['places.tsv'] = P.write(g); n++; commits.push({ message: 'another', paths: ['places.tsv'] });
  };
  had = rows().rows.map(function (r) { return r.id; }); var c1 = commits.length;
  ok('4. Make a copy of Private one, GitHub refusing the first move', await menu(M('priv-one'), ['Make a copy'])); await wait(6000);
  var made4 = newOne(had).filter(function (r) { return r.kind === 'map'; }), w4 = commits.slice(c1).filter(function (c) { return c.message !== 'another'; });
  ok('4. refused once, written in one commit on the table read again', refuse === null && w4.length === 1 && w4[0].paths.indexOf('places.tsv') >= 0 && made4.length === 1 && w4[0].paths.indexOf('maps/' + made4[0].id + '.graphml') >= 0, JSON.stringify([commits.slice(c1), made4]));
  ok('4. the other commit\'s row kept', rows().rows.some(function (r) { return r.kind === 'folder' && r.id === 'w4qthr11'; }), files['places.tsv']);
  ok('4. the copy\'s row with an ID of its own', made4[0] && FORM.test(made4[0].mapId || '') && !made4[0].deleted, JSON.stringify(made4));
  // 5.
  await page.keyboard.press('Escape'); await page.click('#m2-list .m2-map[data-key~="priv-three"]').catch(function () {}); await wait(800);
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+z'); await wait(5000);
  var u5 = made4[0] && row(made4[0].id);
  ok('5. Cmd+Z: the last copy in Deleted', u5 && u5.deleted && u5.deleted !== 'forever', JSON.stringify(u5));
  ok('5. the rows deleted forever still so', goneKept(), files['places.tsv']);
  // 6.
  clearInterval(tick); watch();
  ok('6. every write of places.tsv read with no problem, in the newer form', probs === 0, rows().problems.join('; '));
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
