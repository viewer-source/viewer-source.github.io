// Maps deleted forever say so (book/map-ids-book/review.md, point 4: a tombstone, as DataCite keeps for an identifier
// withdrawn): the build writes the IDs of places.tsv's rows deleted forever into atlas-data/gone.json ({ID: date}), read
// beside moved.json only for an address whose ID no map or folder has. An ID there, or an old ID of moved.json pointing
// at one, says under the title that the map with that ID was deleted (on its date where one is kept), signed in and out, and an old ID's address is not
// rewritten to an ID the visitor never had.
//   1-5. Signed in (GitHub played by this script, as tests/map-ids-moved.js): a gone ID, an old ID moved to it, a gone
//        ID with its date, an old ID to a live map (still opens it), an ID neither list names (as before).
//   6-10. Signed out, the live site's maps: a map's own ID reads no gone.json; the same cases.
//   No script error.
//   node tests/map-ids-gone.js [base address] [--local]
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
    var liquid = function (t) { return t.replace(/\{\{ '([^']+)' \| relative_url \}\}/g, '$1'); };   // as Jekyll renders it on a site at the root
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var files = {}, trees = {}, n = 0;
  var ed = local ? require('./editor-now.js')(here) : null, hunks = local ? viewerHunks() : [];
  var MOVED = {}, GONE = {}, askedGone = 0;
  var lists = async function (page) {   // the two lists the build writes from the data repository, played here
    await page.route('**/atlas-data/moved.json*', function (r) { r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOVED) }); });
    await page.route('**/atlas-data/gone.json*', function (r) { askedGone++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(GONE) }); });
  };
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
    await lists(page);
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
  ['one', 'two'].forEach(function (k, i) { files['maps/priv-' + k + '.graphml'] = gml; files['maps/priv-' + k + '.md'] = pg('Private ' + k, 'Private work', i + 1); });
  var P = require('../places.js'), F = { pw: 'pw0000aa' }, ID = { 'priv-one': 'qa1aaa00', 'priv-two': 'qb2bbb00', gone: 'qd4g0ne0', gone2: 'qe5g0ne0' };
  files['places.tsv'] = P.write([
    { kind: 'folder', id: F.pw, space: 'github', folder: '', position: 1, name: 'Private work', file: '' },
    { kind: 'map', id: 'priv-one', mapId: ID['priv-one'], space: 'github', folder: F.pw, position: 1, name: 'Private one', file: '' },
    { kind: 'map', id: 'priv-two', mapId: ID['priv-two'], space: 'github', folder: F.pw, position: 2, name: 'Private two', file: '' },
    { kind: 'map', id: 'priv-gone', mapId: ID.gone, space: 'github', folder: F.pw, position: 3, name: 'Private gone', file: '', deleted: 'forever' }], 'id');
  MOVED = { 'a1b2c3d4e5': ID['priv-one'], 'q6old0': ID.gone, 'f9old7': ID.gone2 };
  GONE = {}; GONE[ID.gone] = ''; GONE[ID.gone2] = '2026-12-20';
  var page = await mk();
  var wait = function (t) { return idle(page, t || 800); };
  var shown = async function () {   // [the map shown (its list id), the address, the line under its title]
    return page.evaluate(function () {
      var cur = document.querySelector('#m2-list .m2-map.m2-on, #m2-list .m2-map[aria-current]'), l = document.getElementById('m2-mapid');
      return [cur ? cur.getAttribute('data-stem') : '', location.hash.slice(1), l && !l.hidden ? l.textContent : ''];
    });
  };
  var open = async function (h) { await page.keyboard.press('Escape'); await page.evaluate(function (h) { location.hash = h; }, h); await wait(2500); return shown(); };
  // 1. signed in
  var s1 = await open(ID.gone);
  ok('1. signed in, the ID of a map deleted forever: said deleted, the address kept', s1[1] === ID.gone && s1[2] === 'Map ' + ID.gone + ' was deleted.', s1.join(' | '));
  var s2 = await open('Q6OLD0');
  ok('2. signed in, an old ID moved to it: said deleted with the ID as typed, the address not rewritten', s2[1] === 'Q6OLD0' && s2[2] === 'Map Q6OLD0 was deleted.', s2.join(' | '));
  var s3 = await open(ID.gone2);
  ok('3. signed in, one with its date kept: said with the date', s3[2] === 'Map ' + ID.gone2 + ' was deleted on 20 December 2026.', s3.join(' | '));
  var s4 = await open('a1b2c3d4e5');
  ok('4. signed in, an old ID moved to a live map still opens it, the address its ID now', s4[1] === ID['priv-one'] && s4[2].indexOf(ID['priv-one']) >= 0, s4.join(' | '));
  var s5 = await open('zzzz9999');
  ok('5. signed in, an ID neither list names: No map with ID, as before', /^No map with ID zzzz9999\.$/.test(s5[2]), s5.join(' | '));
  await page.context().close();
  // signed out, the live site's maps
  var idx = await (await fetch(new URL('/index.json', base).href)).json();
  var pub = idx.filter(function (m) { return m.mapId && !m.deleted && !/^Tests/.test(m.group || ''); })[0];
  MOVED = { 'b2c3d4e5f6': pub.mapId, 'r7old0': 'zg0ne001' }; GONE = { 'zg0ne001': '', 'zg0ne002': '2026-12-21' };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' }), vp = await ctx.newPage();
  vp.on('pageerror', function (e) { errs.push(e.message); });
  await vp.route(new URL(base).origin + '/**', async function (route) {
    if (route.request().resourceType() !== 'document') return route.continue();
    var res = await route.fetch(), t = await res.text();
    hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
    return route.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
  await lists(vp);
  if (ed) await vp.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  var vshown = async function (h) {
    await vp.goto(new URL('/#' + h, base).href, { waitUntil: 'load' }); await idle(vp, 4000);
    return vp.evaluate(function () { var l = document.getElementById('m2-mapid'); return [location.hash.slice(1), l && !l.hidden ? l.textContent : '']; });
  };
  var a6 = askedGone, v6 = await vshown(pub.mapId);
  ok('6. signed out, a map\'s own ID opens it, gone.json not read', v6[0] === pub.mapId && v6[1].indexOf(pub.mapId) >= 0 && askedGone === a6, v6.join(' | ') + ' | read ' + (askedGone - a6));
  var v7 = await vshown('zg0ne002');
  ok('7. signed out, the ID of a map deleted forever: said deleted on its date', v7[0] === 'zg0ne002' && v7[1] === 'Map zg0ne002 was deleted on 21 December 2026.', v7.join(' | '));
  var v8 = await vshown('r7old0');
  ok('8. signed out, an old ID moved to one: said deleted, the ID as typed, the address kept', v8[0] === 'r7old0' && v8[1] === 'Map r7old0 was deleted.', v8.join(' | '));
  var v9 = await vshown('b2c3d4e5f6');
  ok('9. signed out, an old ID moved to a live map opens it', v9[0] === pub.mapId, v9.join(' | '));
  var v10 = await vshown('zzzz9999');
  ok('10. signed out, an ID neither list names: No public map with ID, as before', /^No public map with ID zzzz9999\.$/.test(v10[1]), v10.join(' | '));
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
