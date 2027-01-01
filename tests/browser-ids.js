// A map kept in this browser has its ID from its first moment (book/map-identity-2.md, With it: an ID in the browser
// too; own.js mineId, ghIds, idSaid; atlas-app.html named, mineHere). GitHub is played by this script, as
// tests/own-to-github.js plays it.
//   1. New SBGN-ML map with no token: its record has an ID (eight characters of Crockford's base32 in small letters, a
//      letter first), its address is #<ID>.
//   2. Rename map: the same ID.
//   3. Add map from file: an ID of its own; the file's text as it came (no ID written into it).
//   4. Make a copy: an ID of its own.
//   5. A reload at #<ID> opens that map; its old address (#mine-...) still opens it, the address then its ID.
//   6. A token in: every map sent to GitHub with the ID it had here (map-id in its page); a map whose ID the site holds
//      already gets a new one, said in one line, and the address follows when it is the map shown.
//   No script error.
//   node tests/browser-ids.js [base address] [--local]   (--local: the working tree's editor and atlas-app.html)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var M = require('./lib/messages.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var FORM = /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/, TAKEN = 'ktaken12';   // TAKEN: the ID of a map the site lists
function pageHunks() {   // the working tree's changes to atlas-app.html, put into the live page
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = pageHunks();
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    if (hunks.length) await page.route(function (u) { return u.origin + u.pathname === base.split('#')[0].split('?')[0].replace(/\/?$/, '/'); }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  // the data repository in memory: files (path -> text), blobs, a tree waiting for its commit
  var files = {}, blobs = {}, trees = {}, commits = 0;
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), type: 'file' }; }));
    if (rest === '/git/blobs' && meth === 'POST') { var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), s = gitSha(t); blobs[s] = t; return json(201, { sha: s }); }
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + commits } });
    if (/^\/git\/commits\/c\d+$/.test(rest)) return json(200, { tree: { sha: 't' + commits } });
    if (rest === '/git/trees' && meth === 'POST') { var id = 'n' + Object.keys(trees).length; trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
    if (rest === '/git/commits' && meth === 'POST') { var d0 = JSON.parse(r.postData()); trees['c:' + (commits + 1)] = trees[d0.tree]; return json(201, { sha: 'c' + (commits + 1) }); }
    if (rest === '/git/refs/heads/main' && meth === 'PATCH') { commits++; (trees['c:' + commits] || []).forEach(function (e) { files[e.path] = e.content != null ? e.content : blobs[e.sha]; }); return json(200, {}); }
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && meth === 'PUT') { var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData()); files[p] = Buffer.from(d.content, 'base64').toString('utf8'); return json(200, { content: { sha: gitSha(files[p]) } }); }
    if (c) {
      var p2 = decodeURIComponent(c[1]);
      if (files[p2] == null) return json(404, { message: 'Not Found' });
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: files[p2] });
      return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  // the site's list: the demo's, with one map more whose ID is TAKEN
  await page.route('**/index.json*', async function (route) {
    var res = await route.fetch(), list = JSON.parse(await res.text());
    list.push({ id: 'test-taken-id', mapId: TAKEN, title: 'A map of the site', topic: 'A map of the site', group: 'Tests', kind: 'map', draft: false, tag: '', tab: '', page: '',
      image: '/downloads/test-colour-test.svg', width: 1065, height: 738, scale: 1, annotation: '/atlas-data/test-colour-test.json', v: 'taken', legend: 'sbgn', colours: true, sbgn: null, editPath: 'maps/test-taken-id.sbgn', editBase: null, downloads: [] });
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
  });
  var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result.filter(function (r) { return !r.hidden; })); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };
  var rec = async function (id) { return (await recs()).filter(function (r) { return r.id === id; })[0] || null; };
  var hash = function () { return page.evaluate(function () { return location.hash.slice(1); }); };
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var menu = async function (sel, item) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 2000); };
  var lit = function () { return page.evaluate(function () { var r = document.querySelector('#m2-list .m2-map.m2-on'); return r ? r.dataset.stem : ''; }); };
  var open = async function (h) { await page.goto('about:blank');   // a page of its own: a change of the # alone is the old page's to follow, with the records it holds in memory
    await page.goto(base.split('#')[0] + '#' + h, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 4000); await list(); await settle(page, 500); };

  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 2000);
  // 1. New map in this browser
  await menu('#m2-list .m2-group:not(.m2-link-group) >> nth=0', 'New SBGN-ML map'); await settle(page, 1500);
  var all = await recs(), r1 = all[0];
  ok('1. New map with no token: kept in this browser with an ID of the current form', all.length === 1 && !r1.site && FORM.test(r1.mapId || ''), JSON.stringify(all.map(function (r) { return [r.id, r.mapId]; })));
  ok('1. its address is #<ID>', (await hash()) === (r1 && r1.mapId), await hash());
  var id1 = r1.id, mid1 = r1.mapId;
  // 2. renamed
  await menu('#m2-list .m2-map[data-key~="' + id1 + '"]', 'Rename map');
  await page.fill('#m2-list input.m2-map-edit', 'Browser ID test'); await page.keyboard.press('Enter'); await settle(page, 1200);
  r1 = await rec(id1);
  ok('2. Rename map: the same ID', r1 && r1.title === 'Browser ID test' && r1.mapId === mid1, JSON.stringify(r1 && [r1.title, r1.mapId]));
  // 3. Add map from file
  var sbgn = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="added" language="process description">\n    <glyph id="g1" class="macromolecule"><label text="Added protein"/><bbox x="100" y="100" w="120" h="60"/></glyph>\n  </map>\n</sbgn>\n';
  await list();
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', { name: 'added-file.sbgn', mimeType: '', buffer: Buffer.from(sbgn) });
  await page.waitForFunction(function () { return /added-file|Added/i.test(document.body.innerText); }, null, { timeout: 30000 }).catch(function () {}); await settle(page, 2500);
  var r2 = (await recs()).filter(function (r) { return r.id !== id1; })[0];
  ok('3. Add map from file: an ID of its own', r2 && FORM.test(r2.mapId || '') && r2.mapId !== mid1, JSON.stringify(r2 && [r2.id, r2.mapId]));
  ok('3. the file as it came, no ID written into it', r2 && r2.text === sbgn, r2 && r2.text.slice(0, 200));
  // 4. Make a copy
  await menu('#m2-list .m2-map[data-key~="' + id1 + '"]', 'Make a copy'); await settle(page, 1500);
  var r3 = (await recs()).filter(function (r) { return r.id !== id1 && r.id !== (r2 && r2.id); })[0];
  ok('4. Make a copy: an ID of its own', r3 && FORM.test(r3.mapId || '') && r3.mapId !== mid1 && r3.mapId !== (r2 && r2.mapId), JSON.stringify(r3 && [r3.id, r3.mapId]));
  // 5. reload, the old address
  await open(mid1);
  ok('5. a reload at #<ID> opens that map', (await lit()) === id1 && (await hash()) === mid1, (await lit()) + ' ' + (await hash()));
  ok('5. its ID kept through the reload', ((await rec(id1)) || {}).mapId === mid1);
  await open(id1);
  ok('5. its old address (#mine-...) still opens it, the address then its ID', (await lit()) === id1 && (await hash()) === mid1, (await lit()) + ' ' + (await hash()));
  // 6. to GitHub: the copy's ID made the one the site holds, as two browsers drawing the same ID would
  await page.evaluate(function (a) { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { var st = q.result.transaction('mine', 'readwrite').objectStore('mine'), g = st.get(a.id); g.onsuccess = function () { var r = g.result; r.mapId = a.to; st.put(r, r.id).onsuccess = res; }; }; }); }, { id: r3.id, to: TAKEN });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await open(r3.id);   // the copy shown, by its old address
  await settle(page, 6000);
  var md = function (mid) { return Object.keys(files).filter(function (p) { return /\.md$/.test(p) && files[p].indexOf('map-id: "' + mid + '"') >= 0; }); };
  var a1 = await rec(id1), a2 = await rec(r2.id), a3 = await rec(r3.id);
  ok('6. with a token every map sent to GitHub', a1 && a1.site && a2 && a2.site && a3 && a3.site, JSON.stringify([a1 && a1.site, a2 && a2.site, a3 && a3.site, Object.keys(files)]));
  ok('6. the new map and the added file keep their IDs on GitHub (map-id in their pages)', md(mid1).length === 1 && md(r2.mapId).length === 1 && a1.mapId === mid1 && a2.mapId === r2.mapId, JSON.stringify(Object.keys(files).filter(function (p) { return /\.md$/.test(p); }).map(function (p) { return files[p]; })));
  ok('6. an ID the site holds: a new one', a3 && FORM.test(a3.mapId || '') && a3.mapId !== TAKEN && md(TAKEN).length === 0 && md(a3.mapId).length === 1, JSON.stringify(a3 && a3.mapId));
  var said = (await M.list(page)).map(function (x) { return x.text; }).join(' | ');
  ok('6. said in one line', a3 && said.indexOf('has a new ID, ' + a3.mapId) >= 0 && said.indexOf(TAKEN + ' is taken on this site') >= 0, said);
  ok('6. the address follows it', a3 && (await hash()) === a3.mapId, (await hash()) + ' (the three: ' + [a1 && a1.mapId, a2 && a2.mapId, a3 && a3.mapId].join(' ') + ', shown ' + (await lit()) + ', the copy ' + r3.id + ')');
  ok('no script errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
