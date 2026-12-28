// Old IDs still open their maps (book/map-ids-book/build.md, piece 4c: every map and folder ID of eight characters since
// 24 December 2026; the data repository's map-ids/moved.tsv, published by the build as atlas-data/moved.json, played here):
// an address whose ID no map or folder has is looked up in the list, and the map or folder under its ID now opens, the
// address replaced by that ID.
//   1. Signed in (GitHub played by this script, as tests/map-ids-rows.js): an old ten-character ID, an old six-character
//      one and one of the IDs typed by hand that piece 3 replaced each open their map, the address its ID now.
//   2. An old folder ID opens the folder (its first map, at that map's address).
//   3. A map's own ID opens it without reading the list.
//   4. Make a copy still gives the copy an ID of eight characters, a letter first; 4b. a generator that offers an ID held
//      only as an old ID in the list gets another (book Map IDs, step 4, the one list of taken IDs: the editor counts
//      both columns of moved.tsv, as the Python tools did).
//   5. Signed out, the live site's maps: the three kinds of old ID each open their map, the address its ID now.
//   5b. Signed out, old addresses of a map's file name, of any length (an atlas addressed by names before its IDs:
//      #core, #ras-cycle): each opens its map, the address its ID now.
//   6. An ID no map has and the list does not name: said under the title, as before.
//   7. A map kept in this browser (IndexedDB) under an old ID: its record holds the ID now, and that ID opens it; the
//      same for an old ID of today's form, eight characters (review of 24 December 2026, point 5: the list asked for any
//      ID the register does not hold, whatever its form).
//   No script error.
//   node tests/map-ids-moved.js [base address] [--local]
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
  var MOVED = {}, asked = 0;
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
    await page.route('**/atlas-data/moved.json*', function (r) { asked++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOVED) }); });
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
  // the list before the page opens: the editor reads it once, at its start (own.js placesTaken), and the page keeps it
  MOVED = { 'a1b2c3d4e5': ID['priv-one'], 'q6old0': ID['priv-two'], 'pi29732a': ID['priv-three'], 'gyza88621i': F.pw, 'kq3m7v2x': ID['priv-one'] };
  var page = await mk();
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
  var s1 = await open('a1b2c3d4e5');
  ok('1. an old ten-character ID opens Private one, the address its ID now', opens(s1, 'priv-one', ID['priv-one']), s1.join(' | '));
  var s1b = await open('Q6OLD0');
  ok('1. an old six-character ID (typed in capitals) opens Private two', opens(s1b, 'priv-two', ID['priv-two']), s1b.join(' | '));
  var s1c = await open('pi29732a');
  ok('1. an ID piece 3 replaced opens Private three', opens(s1c, 'priv-three', ID['priv-three']), s1c.join(' | '));
  // 2.
  var s2 = await open('gyza88621i');
  ok('2. an old folder ID opens the folder, at its first map\'s address', s2[1] === ID['priv-one'], s2.join(' | '));
  // 3.
  var a3 = asked; await open(ID['priv-two']); var s3 = await shown();
  ok('3. a map\'s own ID opens it', opens(s3, 'priv-two', ID['priv-two']), s3.join(' | '));
  // 4.
  var before = rows().rows.map(function (r) { return r.id; });
  ok('4. Make a copy of Private two', await menu(M('priv-two'), ['Make a copy'])); await wait(4000);
  var cp4 = rows().rows.filter(function (r) { return r.kind === 'map' && before.indexOf(r.id) < 0; })[0];
  ok('4. the copy has an ID of eight characters, a letter first', !!cp4 && /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/.test(cp4.mapId || ''), files['places.tsv']);
  // 4b. the next random draw spelled as kq3m7v2x, an ID only moved.json holds (the bytes as the maker reads them: eight
  // a draw in the releases before the one port, sixteen since)
  await page.evaluate(function () {
    var C = '0123456789abcdefghjkmnpqrstvwxyz', real = crypto.getRandomValues.bind(crypto);
    window.__offer = 'kq3m7v2x'; window.__offered = 0;
    crypto.getRandomValues = function (b) {
      if (window.__offer && b instanceof Uint8Array && (b.length === 8 || b.length === 16)) {
        var id = window.__offer; window.__offer = null; window.__offered++;
        for (var i = 0; i < b.length; i++) b[i] = i >= 8 ? 0 : i === 0 && b.length === 8 ? C.indexOf(id[0]) - 10 : C.indexOf(id[i]);
        return b;
      }
      return real(b);
    };
  });
  before = rows().rows.map(function (r) { return r.id; });
  ok('4b. Make a copy of Private two again', await menu(M('priv-two'), ['Make a copy'])); await wait(4000);
  var cp4b = rows().rows.filter(function (r) { return r.kind === 'map' && before.indexOf(r.id) < 0; })[0], offered = await page.evaluate(function () { return window.__offered; });
  ok('4b. an ID held only as an old ID in moved.json is never given (offered ' + offered + ' time)', offered === 1 && !!cp4b && cp4b.mapId !== 'kq3m7v2x' && /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/.test(cp4b.mapId || ''), cp4b && cp4b.mapId);
  await page.context().close();
  // 5.
  var idx = await (await fetch(new URL('/index.json', base).href)).json();
  var pub = idx.filter(function (m) { return m.mapId && !m.deleted && !/^Tests/.test(m.group || ''); }).slice(0, 3);
  MOVED = { 'b2c3d4e5f6': pub[0].mapId, 'r7old0': pub[1].mapId, 'v3lj296c': pub[2].mapId, 'core': pub[0].mapId, 'ras-cycle': pub[1].mapId };   // 5b's names too: the page reads the list once
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' }), vp = await ctx.newPage();
  vp.on('pageerror', function (e) { errs.push(e.message); });
  await vp.route(new URL(base).origin + '/**', async function (route) {
    if (route.request().resourceType() !== 'document') return route.continue();
    var res = await route.fetch(), t = await res.text();
    hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
    return route.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
  await vp.route('**/atlas-data/moved.json*', function (r) { r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOVED) }); });
  if (ed) await vp.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  var vshown = async function (h) {
    await vp.goto(new URL('/#' + h, base).href, { waitUntil: 'load' }); await idle(vp, 4000);
    return vp.evaluate(function () { var l = document.getElementById('m2-mapid'), t = document.getElementById('m2-title') || document.querySelector('h1, .m2-title'); return [location.hash.slice(1), l && !l.hidden ? l.textContent : '']; });
  };
  var names = [['b2c3d4e5f6', 'ten-character'], ['r7old0', 'six-character'], ['v3lj296c', 'piece 3']];
  for (var i = 0; i < 3; i++) {
    var v = await vshown(names[i][0]);
    ok('5. signed out, an old ' + names[i][1] + ' ID opens ' + pub[i].title + ', the address its ID now', v[0] === pub[i].mapId && v[1].indexOf(pub[i].mapId) >= 0, v.join(' | '));
  }
  // 5b.
  var olds = [['core', 0], ['ras-cycle', 1]];
  for (var j = 0; j < olds.length; j++) {
    var vb = await vshown(olds[j][0]);
    ok('5b. signed out, the old name #' + olds[j][0] + ' opens ' + pub[olds[j][1]].title + ', the address its ID now', vb[0] === pub[olds[j][1]].mapId, vb.join(' | '));
  }
  // 6.
  var v6 = await vshown('zzzz9999');
  ok('6. an ID no map has and the list does not name: said under the title', v6[0] === 'zzzz9999' && /No (public )?map with ID zzzz9999/.test(v6[1]), v6.join(' | '));
  // 7.
  var sb = idx.filter(function (m) { return /\.sbgn$/.test(m.editPath || m.edit_path || '') || (m.sbgn && typeof m.sbgn === 'string'); })[0];
  var sbText = await (await fetch(new URL('/downloads/' + (sb ? sb.id : 'sbgn-glycolysis-lines-2') + '.sbgn', base).href)).text();
  MOVED['c4d5e6f7g8'] = 'kn0waaa1'; MOVED['m8aaq8xd'] = 'kn1waaa2';
  await vp.goto(base, { waitUntil: 'load' }); await idle(vp, 3000);
  await vp.evaluate(function (t) {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('atlas-edit-drafts', 3);
      r.onupgradeneeded = function () { ['maps', 'folder', 'mine'].forEach(function (n) { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }); };
      r.onsuccess = function () { var tx = r.result.transaction('mine', 'readwrite'); tx.objectStore('mine').put({ id: 'mine-kept', title: 'Kept here', file: 'kept-here.sbgn', text: t, group: '', at: Date.now(), mapId: 'c4d5e6f7g8' }, 'mine-kept'); tx.oncomplete = function () { r.result.close(); localStorage.setItem('atlas-mine', '1'); res(); }; tx.onerror = function () { rej(tx.error); }; };
      r.onerror = function () { rej(r.error); };
    });
  }, sbText);
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-mine', '1'); } catch (e) {} });   // the page's own flag of kept maps (own.js mineFlag), set before the page reads it
  await vp.goto(base, { waitUntil: 'load' });
  await vp.waitForFunction(function () { return !!window.m2Editor; }, null, { timeout: 30000 }).catch(function () {}); await idle(vp, 6000);   // the editor reads the browser's maps
  await vp.evaluate(function () { location.hash = 'kn0waaa1'; }); await idle(vp, 4000);
  var v7 = await vp.evaluate(function () {
    return new Promise(function (res) {
      var r = indexedDB.open('atlas-edit-drafts', 3);
      r.onsuccess = function () { var q = r.result.transaction('mine').objectStore('mine').get('mine-kept'); q.onsuccess = function () { var l = document.getElementById('m2-mapid'); res([q.result && q.result.mapId, location.hash.slice(1), l && !l.hidden ? l.textContent : '']); r.result.close(); }; };
    });
  });
  ok('7. a map kept in this browser under an old ID: its record holds its ID now, which opens it', v7[0] === 'kn0waaa1' && v7[1] === 'kn0waaa1' && v7[2].indexOf('kn0waaa1') >= 0, v7.join(' | '));
  // a second map kept under an old ID of eight characters, every ID this browser holds now of that form
  await vp.evaluate(function (t) {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('atlas-edit-drafts', 3);
      r.onsuccess = function () { var tx = r.result.transaction('mine', 'readwrite'); tx.objectStore('mine').put({ id: 'mine-kept8', title: 'Kept here too', file: 'kept-here-too.sbgn', text: t, group: '', at: Date.now(), mapId: 'm8aaq8xd' }, 'mine-kept8'); tx.oncomplete = function () { r.result.close(); res(); }; tx.onerror = function () { rej(tx.error); }; };
      r.onerror = function () { rej(r.error); };
    });
  }, sbText);
  await vp.goto(base, { waitUntil: 'load' });
  await vp.waitForFunction(function () { return !!window.m2Editor; }, null, { timeout: 30000 }).catch(function () {}); await idle(vp, 6000);
  var v8 = await vp.evaluate(function () {
    return new Promise(function (res) {
      var r = indexedDB.open('atlas-edit-drafts', 3);
      r.onsuccess = function () { var st = r.result.transaction('mine').objectStore('mine'), q = st.get('mine-kept'), q8 = st.get('mine-kept8'); q8.onsuccess = function () { res([q.result && q.result.mapId, q8.result && q8.result.mapId]); r.result.close(); }; };
    });
  });
  ok('7. the same for an old ID of eight characters, the form of today', v8[0] === 'kn0waaa1' && v8[1] === 'kn1waaa2', v8.join(' | '));
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
