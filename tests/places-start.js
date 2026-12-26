// places.tsv started by the editor on a site with none (own.js placesOn, plStartSet): a data repository that holds no
// map, page or folder yet, on a site whose build shows no map (index.json empty here), gets the table at its first
// folder or map, in the newer form (eight columns, the register of maps), each map's ID in its row and none in its
// page; a site with maps and no table keeps maps/groups.json and its pages, as before. GitHub played by this script
// (as tests/places-github.js).
//   1. An empty data repository (no maps/ at all): the GitHub tab drawn, empty, no script error.
//   2. New folder on the list, named Fresh: places.tsv written, eight columns, one folder row of eight characters, a
//      letter first; no maps/groups.json.
//   3. New SBGN-ML map in Fresh: its file and page written, the page with no map-id line; its row in Fresh with its ID
//      (eight characters) and its file name; places.tsv in the same commit as the map.
//   4. A second browser: Fresh and its map drawn from the table.
//   4b. Another empty data repository, its first change New SBGN-ML map: places.tsv started in the map's commit, one
//      map row at the top with its ID.
//   4c. A third empty repository, its first folder's write held back (GitHub answers 503): New SBGN-ML map in that
//      folder meanwhile, its page with no map-id line; once GitHub takes writes again, the folder's row and the map's
//      row with its ID in the table.
//   5. A site with a map and no table: New folder writes maps/groups.json, no places.tsv. (A site whose build shows maps
//      while its data repository holds none: tests/drag-new-folder.js, maps/groups.json too.)
//   6. Every places.tsv written read by places.js with no problem.
//   No script error.
//   node tests/places-start.js [base address] [--local]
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
  var noIndex = true, holdPlaces = false;   // the site's build shows no map (steps 1 to 4b): its index.json empty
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
      if (rest === '/contents/maps' && !Object.keys(files).some(function (p) { return /^maps\//.test(p); })) return json(404, { message: 'Not Found' });   // a new data repository: no maps/ yet
      if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file', sha: gitSha(files[p]) }; }));
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + n } });
      if (/^\/git\/commits\/\w+$/.test(rest)) return json(200, { tree: { sha: 't' + n } });
      if (rest === '/git/blobs' && meth === 'POST') { var bt = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), bs = gitSha(bt); trees['b:' + bs] = bt; return json(201, { sha: bs }); }
      if (rest === '/git/trees' && meth === 'POST') { var id = 'n' + Object.keys(trees).length; trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
      if (rest === '/git/commits' && meth === 'POST') { trees['c:' + (n + 1)] = trees[JSON.parse(r.postData()).tree]; return json(201, { sha: 'c' + (n + 1) }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') { n++; (trees['c:' + n] || []).forEach(function (e) { if (e.sha === null) delete files[e.path]; else files[e.path] = e.content != null ? e.content : trees['b:' + e.sha]; }); return json(200, {}); }
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT' && holdPlaces && decodeURIComponent(cf[1]) === 'places.tsv') return json(503, { message: 'held' });   // step 4c: the first write waits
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
    if (noIndex) await page.route('**/index.json*', function (r) { r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    if (ed) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'mine'); });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await idle(page, 5000);
    if (!(await page.$('#m2-list:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('.m2-space-sw button[data-space="mine"]', { state: 'visible', timeout: 30000 });
    await page.click('.m2-space-sw button[data-space="mine"]'); await idle(page, 3000);   // the list follows the map shown (a site map): the GitHub tab chosen
    return page;
  };
  var tp = await b.newPage();
  await tp.goto(base, { waitUntil: 'load' });
  var gml = await tp.evaluate(function (u) { return fetch(u).then(function (r) { return r.text(); }); }, new URL('/downloads/test-acly-graphml.graphml', base).href);
  await tp.close();
  var P = require('../places.js');
  var rows = function () { return P.parse(files['places.tsv'] || ''); };
  var sound = 0, writes = 0, lastText;
  var watch = function () { if (files['places.tsv'] != null && files['places.tsv'] !== lastText) { lastText = files['places.tsv']; writes++; if (rows().problems.length) sound++; } };
  setInterval(watch, 100);
  var page, wait = function (t) { return idle(page, t || 800); };
  var G = function (p) { return '#m2-list .m2-group[data-group="' + p + '"]'; };
  var heads = function () { return page.$$eval('#m2-list .m2-group[data-group]', function (l) { return l.map(function (x) { return x.getAttribute('data-group'); }); }); };
  var pick = async function (names) {
    for (var i = 0; i < names.length; i++) {
      var hit = await page.evaluateHandle(function (a) {
        var bs = document.querySelectorAll('.m2-cx'), box = a.i === 0 ? bs[0] : bs[bs.length - 1];
        return box ? Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === a.n; })[0] || null : null;
      }, { n: names[i], i: i });
      var el = hit.asElement();
      if (!el) { await page.keyboard.press('Escape'); return false; }
      await el.click(); await wait(400);
    }
    await wait(2500); return true;
  };
  var onList = async function () {   // a right click on the list's empty space, under its rows
    var bx = await (await page.$('#m2-list')).boundingBox();
    await page.mouse.click(bx.x + bx.width / 2, bx.y + bx.height - 12, { button: 'right' }); await wait(300);
  };
  var menu = async function (sel, names) { if (sel) { await page.click(sel, { button: 'right' }); await wait(300); } else await onList(); return pick(names); };

  // 1.
  page = await mk();
  var gh = await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="true"]');
  ok('1. an empty data repository: the GitHub tab drawn, empty', !!gh && !(await page.$('#m2-list .m2-map:visible')));
  // 2.
  ok('2. New folder on the list', await menu(null, ['New folder']));
  await page.keyboard.type('Fresh'); await page.keyboard.press('Enter'); await wait(5000); watch();
  var head = (files['places.tsv'] || '').split('\n')[0].split('\t');
  var fr = rows().rows.filter(function (r) { return r.kind === 'folder' && r.name === 'Fresh'; })[0];
  ok('2. places.tsv written, eight columns', head.join() === P.COLUMNS_ID.join(), files['places.tsv']);
  ok('2. one folder row Fresh, eight characters, a letter first', rows().rows.length === 1 && !!fr && /^[a-z][0-9a-z]{7}$/.test(fr.id) && fr.space === 'github', files['places.tsv']);
  ok('2. no maps/groups.json', files['maps/groups.json'] == null, files['maps/groups.json']);
  // 3.
  ok('3. New SBGN-ML map in Fresh', await menu(G('Fresh'), ['New SBGN-ML map'])); await wait(6000); watch();
  var mr = rows().rows.filter(function (r) { return r.kind === 'map'; })[0];
  var stem = mr && mr.id, page3 = stem ? files['maps/' + stem + '.md'] || '' : '';
  ok('3. its file and page written', !!stem && files['maps/' + stem + '.sbgn'] != null && !!page3, Object.keys(files).join());
  ok('3. the page with no map-id line', !!page3 && !/^map-id:/m.test(page3), page3);
  ok('3. its row in Fresh, its ID eight characters', !!mr && !!fr && mr.folder === fr.id && /^[a-z][0-9a-z]{7}$/.test(mr.mapId || ''), JSON.stringify(mr));
  var commits = Object.keys(trees).filter(function (k) { return /^c:/.test(k); }).map(function (k) { return trees[k] || []; });
  ok('3. places.tsv in the map\'s commit', commits.some(function (t) { return t.some(function (e) { return e.path === 'places.tsv'; }) && t.some(function (e) { return /\.sbgn$/.test(e.path); }); }));
  // 4.
  await page.context().close();
  page = await mk();
  var hs = await heads();
  var inFresh = await page.$$eval('#m2-list .m2-map[data-group="Fresh"]', function (l) { return l.length; }).catch(function () { return 0; });
  ok('4. a second browser: Fresh and its map drawn from the table', hs.indexOf('Fresh') >= 0 && inFresh === 1, hs.join() + ' | ' + inFresh);
  // 4b.
  await page.context().close();
  Object.keys(files).forEach(function (p) { delete files[p]; });
  var c0 = Object.keys(trees).length;
  page = await mk();
  ok('4b. New SBGN-ML map on an empty data repository', await menu(null, ['New SBGN-ML map'])); await wait(6000); watch();
  var r4 = rows().rows;
  ok('4b. places.tsv started with one map row at the top, its ID', r4.length === 1 && r4[0].kind === 'map' && !r4[0].folder && /^[a-z][0-9a-z]{7}$/.test(r4[0].mapId || '') && files['maps/' + r4[0].id + '.sbgn'] != null, files['places.tsv']);
  ok('4b. in the map\'s commit', Object.keys(trees).slice(c0).filter(function (k) { return /^c:/.test(k); }).some(function (k) { return (trees[k] || []).some(function (e) { return e.path === 'places.tsv'; }); }));
  // 4c.
  await page.context().close();
  Object.keys(files).forEach(function (p) { delete files[p]; });
  page = await mk(); holdPlaces = true;
  ok('4c. New folder, its write held', await menu(null, ['New folder']));
  await page.keyboard.type('Held'); await page.keyboard.press('Enter'); await wait(3000);
  ok('4c. New SBGN-ML map in Held meanwhile', await menu(G('Held'), ['New SBGN-ML map'])); await wait(6000);
  var st4 = Object.keys(files).filter(function (p) { return /^maps\/.*\.sbgn$/.test(p); }).map(function (p) { return p.slice(5, -5); })[0];
  ok('4c. its page with no map-id line', !!st4 && !/^map-id:/m.test(files['maps/' + st4 + '.md'] || ''), st4 + ': ' + (files['maps/' + (st4 || '') + '.md'] || 'no page'));
  holdPlaces = false;
  for (var t4 = 0; t4 < 30 && !(rows().rows.length >= 2); t4++) await page.waitForTimeout(3000);   // the outbox tries again 30 s after a 503
  watch();
  var h4 = rows().rows.filter(function (r) { return r.kind === 'folder' && r.name === 'Held'; })[0], m4 = rows().rows.filter(function (r) { return r.kind === 'map' && r.id === st4; })[0];
  ok('4c. then the folder\'s row and the map\'s, with its ID, in Held', !!h4 && !!m4 && m4.folder === h4.id && /^[a-z][0-9a-z]{7}$/.test(m4.mapId || ''), files['places.tsv'] || 'no places.tsv');
  // 5.
  await page.context().close(); noIndex = false;
  Object.keys(files).forEach(function (p) { delete files[p]; });
  files['maps/priv-one.graphml'] = gml; files['maps/priv-one.md'] = '---\ntitle: "Private one"\ntopic: "Private one"\ngroup: "Work"\norder: 1\nmap-id: "kq2m7xr4"\n---\n';
  page = await mk();
  ok('5. New folder on a site with a map and no table', await menu(G('Work'), ['New folder']));
  await page.keyboard.type('Older'); await page.keyboard.press('Enter'); await wait(5000);
  ok('5. maps/groups.json names it, no places.tsv', /Older/.test(files['maps/groups.json'] || '') && files['places.tsv'] == null, (files['maps/groups.json'] || 'none') + ' | ' + (files['places.tsv'] || 'none'));
  // 6.
  ok('6. every places.tsv written read with no problem (' + writes + ' writes)', writes > 0 && sound === 0);
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
