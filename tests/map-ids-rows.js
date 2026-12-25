// A map's ID in its row of places.tsv alone (book/map-ids-book/build.md, piece 4a): the table in the newer form, the
// maps' pages holding no map-id line; the editor with a token takes each map's ID from its row, keeps it through a move,
// a copy and a rename, and writes a new map's ID into its row only. GitHub played by this script (as places-github.js).
//   1. #<ID> of Private one opens it, its address the ID, the line under its title the ID.
//   2. Private three cut and pasted into Private work: its row the same ID, its page still without map-id; #<ID> opens it.
//   3. Make a copy of Private two: a new row with an ID of its own (eight characters, a letter first, not Private
//      two's), the copy's page without map-id; Private two's row its ID still; #<the copy's ID> opens the copy.
//   4. Rename map on Private one: its row the same ID, its page without map-id; #<ID> opens it.
//   5. Every write a file places.js reads with no problem, in the newer form. No script error.
//   node tests/map-ids-rows.js [base address] [--local]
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
      if (rest === '/git/commits' && meth === 'POST') { trees['c:' + (n + 1)] = trees[JSON.parse(r.postData()).tree]; return json(201, { sha: 'c' + (n + 1) }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') { n++; (trees['c:' + n] || []).forEach(function (e) { if (e.sha === null) delete files[e.path]; else files[e.path] = e.content != null ? e.content : trees['b:' + e.sha]; }); return json(200, {}); }
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') { var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData()); if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'sha does not match' }); files[p] = Buffer.from(d.content, 'base64').toString('utf8'); return json(200, { content: { sha: gitSha(files[p]) } }); }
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
  var P = require('../places.js'), F = { pw: 'pw0000aa', ot: 'zt0000aa' }, ID = { 'priv-one': 'qa1aaa00', 'priv-two': 'qb2bbb00', 'priv-three': 'qc3three' };
  files['places.tsv'] = P.write([
    { kind: 'folder', id: F.pw, space: 'github', folder: '', position: 1, name: 'Private work', file: '' },
    { kind: 'folder', id: F.ot, space: 'github', folder: '', position: 2, name: 'Other', file: '' },
    { kind: 'map', id: 'priv-one', mapId: ID['priv-one'], space: 'github', folder: F.pw, position: 1, name: 'Private one', file: '' },
    { kind: 'map', id: 'priv-two', mapId: ID['priv-two'], space: 'github', folder: F.pw, position: 2, name: 'Private two', file: '' },
    { kind: 'map', id: 'priv-three', mapId: ID['priv-three'], space: 'github', folder: F.ot, position: 1, name: 'Private three', file: '' }], 'id');
  var rows = function () { return P.parse(files['places.tsv'] || ''); };
  var row = function (id) { return rows().rows.filter(function (r) { return r.kind === 'map' && r.id === id; })[0] || null; };
  var noLine = function (id) { return files['maps/' + id + '.md'] != null && !/^(twin-)?map-id:/m.test(files['maps/' + id + '.md']); };
  var bad5 = 0, writes = 0, lastText = files['places.tsv'];
  var watch = function () { if (files['places.tsv'] !== lastText) { lastText = files['places.tsv']; writes++; var g = rows(); if (g.problems.length || g.form !== 'id') bad5++; } };
  var page = await mk();
  setInterval(watch, 100);
  var wait = function (t) { return idle(page, t || 800); }, settle = function () { return wait(2500); };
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
  var shown = async function () {   // [the map shown (its list id), the address, the line under its title]
    return page.evaluate(function () {
      var cur = document.querySelector('#m2-list .m2-map.m2-on, #m2-list .m2-map[aria-current]'), l = document.getElementById('m2-mapid');
      return [cur ? cur.getAttribute('data-stem') : '', location.hash.slice(1), l && !l.hidden ? l.textContent : ''];
    });
  };
  var open = async function (h) { await page.keyboard.press('Escape'); await page.evaluate(function (h) { location.hash = h; }, h); await wait(2500); return shown(); };
  var opens = function (s, id, mid) { return s[1] === mid && s[2].indexOf(mid) >= 0 && (!s[0] || s[0] === id); };
  // 1.
  var s1 = await open(ID['priv-one']);
  ok('1. #<ID> opens Private one, its address the ID, the ID under its title', opens(s1, 'priv-one', ID['priv-one']), s1.join(' | '));
  // 2.
  ok('2. Cut and Paste of Private three into Private work', await clip.cutPaste(page, M('priv-three'), 'Private work')); await settle();
  var r2 = row('priv-three');
  ok('2. its row in Private work, the same ID', r2 && r2.folder === F.pw && r2.mapId === ID['priv-three'], files['places.tsv']);
  ok('2. its page without map-id', noLine('priv-three'), files['maps/priv-three.md']);
  var s2 = await open(ID['priv-three']);
  ok('2. #<ID> opens it', opens(s2, 'priv-three', ID['priv-three']), s2.join(' | '));
  // 3.
  var before = rows().rows.map(function (r) { return r.id; });
  ok('3. Make a copy of Private two', await menu(M('priv-two'), ['Make a copy'])); await wait(4000);
  var cp3 = rows().rows.filter(function (r) { return r.kind === 'map' && before.indexOf(r.id) < 0; })[0];
  ok('3. a new row with an ID of its own', !!cp3 && /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/.test(cp3.mapId || '') && cp3.mapId !== ID['priv-two'], files['places.tsv']);
  ok('3. the copy\'s page without map-id', !!cp3 && noLine(cp3.id), cp3 && files['maps/' + cp3.id + '.md']);
  ok('3. Private two keeps its ID', (row('priv-two') || {}).mapId === ID['priv-two'], files['places.tsv']);
  if (cp3) { var s3 = await open(cp3.mapId); ok('3. #<the copy\'s ID> opens the copy', opens(s3, cp3.id, cp3.mapId), s3.join(' | ')); }
  // 4.
  await open(ID['priv-one']);
  ok('4. Rename map on Private one', await menu(M('priv-one'), ['Rename map']));
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a'); await page.keyboard.type('Private one renamed'); await page.keyboard.press('Enter'); await settle();
  ok('4. renamed, its page without map-id', /^title: "Private one renamed"$/m.test(files['maps/priv-one.md'] || '') && noLine('priv-one'), files['maps/priv-one.md']);
  ok('4. its row the same ID', (row('priv-one') || {}).mapId === ID['priv-one'], files['places.tsv']);
  var s4 = await open(ID['priv-one']);
  ok('4. #<ID> opens it', opens(s4, 'priv-one', ID['priv-one']), s4.join(' | '));
  // 5.
  watch();
  ok('5. every write read with no problem, in the newer form (' + writes + ' writes)', writes > 0 && bad5 === 0, rows().problems.join('; '));
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
