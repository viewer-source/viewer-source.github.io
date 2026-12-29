// The Website tab on places.tsv (book/map-places.md; the map list chain, piece 2d): its rows' folders and order are the
// file's website rows, every change made there an action on them, apart from the GitHub tab's. GitHub played by this
// script, as tests/new-folder-anywhere.js: two published maps A and B (Website rows) and a working map C, all in Folder
// A on GitHub; the website's rows B before A in Folder A, and an empty Website folder Second.
//   1. Website: B drawn before A (the file's order, the pages say A, B); Second drawn empty; GitHub: A, B, C.
//   2. B cut and pasted into Second: its website row there, its github row and its page unchanged; GitHub still A, B,
//      C; Cmd+Z: back first in Folder A.
//   3. New folder on the empty space, named Web new: a website folder row; groups.json not written; Cmd+Z: gone.
//   4. Rename folder Second to Renamed: the same ID, its name; Cmd+Z: Second again.
//   5. Delete map on A in Website: A's rows in both tabs dated, Folder A kept (B in it); Cmd+Z: cleared.
//   6. B (Website) moved to GitHub: its website row out; Cmd+Z: back.
//   7. Copy link on Folder A in Website: #<its website ID> alone (book Map identity, The address is the ID alone); opened in a fresh page with no token (a visitor, the
//      index giving folderIds): a map of Folder A shown.
//   8. Delete folder on the empty Second: its row dropped; Cmd+Z: back.
//  10. A cut and pasted into Other in the GitHub tab: its github row there, its website row and the Website tab unchanged.
//  11. The folder Tests (hide= on the include), its map live in both tabs: drawn in neither tab, not as an empty folder either.
//  12. Ghost, a folder whose only row is a map the list does not have: Delete folder leaves the file as it is and says why.
//  14. A dragged from Folder A onto the upper part of B in Second: website rows A, B there, drawn A, B (not at the end).
//  13. places.tsv in its newer form (map IDs), Make a copy on B in Website: its copy's website row right after B, before A; drawn B, the copy, A.
//   9. No page of a map written in 2 to 5, 8; every write a file places.js reads with no problem.
//   No script error.
//   node tests/places-website.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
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
var W = ['pw-a', 'pw-b', 'pw-c'], P = ['pw-pub-a', 'pw-pub-b'], N = ['Places A', 'Places B', 'Places C'], O = [1, 2, 3];
var page0 = function (i, extra) { return '---\ntitle: "' + N[i] + '"\ntopic: "' + N[i] + '"\ngroup: "Folder A"\norder: ' + O[i] + '\n' + (extra || '') + '---\nText.\n'; };
var PL = require('../places.js'), FG = 'ga2d00', FW = 'wa2d00', FS = 'ws2d00';
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {} }, git = require('./lib/git-data.js')(D);
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  var newer = false;   // places.tsv in its newer form (map IDs in the rows, the list's keys those IDs): step 13
  var start = function () {
    D.files = {}; W.forEach(function (id) { D.files['maps/' + id + '.xml'] = text; });
    var c0 = commit('start');
    W.forEach(function (id, i) { D.files['maps/' + id + '.md'] = page0(i, i < 2 ? 'public: "' + P[i] + '"\npublished: "' + c0 + '"\n' : ''); });
    D.files['places.tsv'] = PL.write([
      { kind: 'folder', id: FG, space: 'github', folder: '', position: 1, name: 'Folder A' },
      { kind: 'map', id: W[0], space: 'github', folder: FG, position: 1, name: N[0] },
      { kind: 'map', id: W[1], space: 'github', folder: FG, position: 2, name: N[1] },
      { kind: 'map', id: W[2], space: 'github', folder: FG, position: 3, name: N[2] },
      { kind: 'folder', id: 'gq2d00', space: 'github', folder: '', position: 2, name: 'Other' },
      { kind: 'folder', id: FW, space: 'website', folder: '', position: 1, name: 'Folder A' },
      { kind: 'folder', id: FS, space: 'website', folder: '', position: 2, name: 'Second' },
      { kind: 'map', id: W[1], space: 'website', folder: FW, position: 1, name: N[1] },   // the website's order: B before A (the pages say A, B)
      { kind: 'map', id: W[0], space: 'website', folder: FW, position: 2, name: N[0] },
      { kind: 'folder', id: 'gt2d00', space: 'github', folder: '', position: 3, name: 'Tests' },
      { kind: 'map', id: 'test-srebp-sbgn', space: 'github', folder: 'gt2d00', position: 1, name: 'Hidden' },
      { kind: 'folder', id: 'wt2d00', space: 'website', folder: '', position: 3, name: 'Tests' },
      { kind: 'map', id: 'test-srebp-sbgn', space: 'website', folder: 'wt2d00', position: 1, name: 'Hidden' },
      { kind: 'map', id: 'pw-ghost', space: 'github', folder: '', position: 1, name: 'Ghost map' },
      { kind: 'folder', id: 'wg2d00', space: 'website', folder: '', position: 4, name: 'Ghost' },
      { kind: 'map', id: 'pw-ghost', space: 'website', folder: 'wg2d00', position: 1, name: 'Ghost map' }].filter(function (r, i, all) { return !newer || r.kind !== 'map' || r.space === 'website' || !all.some(function (x) { return x.kind === 'map' && x.id === r.id && x.space === 'website'; }); })   // the newer form: a map in one tab only, its website row kept
      .map(function (r) { return !newer ? r : Object.assign({}, r, r.kind === 'map' ? { mapId: { 'pw-a': 'pwa13xzz', 'pw-b': 'pwb13xzz', 'pw-c': 'pwc13xzz', 'test-srebp-sbgn': 'pws13xzz', 'pw-ghost': 'pwg13xzz' }[r.id] } : {}, { file: '' }); }));
    return commit('publish');
  };
  var c1 = start(), head = function () { return D.commits[D.commits.length - 1]; };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var extra = P.map(function (p, i) { return Object.assign({}, tpl, { id: p, stem: p, title: N[i], topic: N[i], group: 'Folder A', tag: 'public', published: true, publicAt: c1, editPath: '', order: O[i], mapId: undefined }); });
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
      var g0 = git(rest, meth, r.postData()); if (g0) return json(g0[0], g0[1]);   // a move between the tabs: one commit (own.js tabWrite)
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
  var load = async function (h) { start(); await page.evaluate(function () { localStorage.removeItem('atlas-bin-pending'); localStorage.removeItem('atlas-gh-groups'); localStorage.removeItem('atlas-places'); }).catch(function () {}); await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await settle(page, 6000); if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var tab = function () { return page.evaluate(function () { var t = document.querySelector('.m2-space-sw [aria-pressed="true"]'); return t ? t.getAttribute('data-space') : ''; }); };
  var toTab = async function (s) { if ((await tab()) !== s) { await page.click('.m2-space-sw [data-space="' + s + '"]'); await settle(page, 2000); } };
  var labels = function () { return page.$$eval('.m2-cx[role="menu"] > button', function (l) { return l.map(function (x) { return x.firstChild ? x.firstChild.textContent.trim() : ''; }); }); };
  var menuOf = async function (sel) {   // the labels of the menu of sel ('' the empty space); the menu closed after
    if (sel) { var x = await page.$(sel); if (!x) return null; await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(page, 300); }
    else await clip.menuOn(page, '');
    var l = await labels(); await page.keyboard.press('Escape'); await settle(page, 200); return l;
  };
  var choose = async function (sel, item) {   // item chosen on sel's menu ('' the empty space)
    if (sel) { var x = await page.$(sel); if (!x) return false; await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(page, 300); }
    else await clip.menuOn(page, '');
    var r = await clip.pick(page, item); await settle(page, 600); return r === true;
  };
  var H = function (g) { return '#m2-list .m2-group:not(.m2-bin)[data-group=' + JSON.stringify(g) + ']'; };
  var R = function (id) { return '#m2-list .m2-map:not(.m2-binned)[data-key~="' + id + '"]'; };
  var heads = function () { return page.$$eval('#m2-list .m2-group:not(.m2-bin):not(.m2-link-group), #m2-list input.m2-group-edit', function (l) { return l.map(function (x) { return x.tagName === 'INPUT' ? '[' + x.value + ']' : x.getAttribute('data-group'); }); }); };
  var topHeads = async function () { return (await heads()).filter(function (h) { return h.indexOf('/') < 0; }); };
  var field = function () { return page.evaluate(function () { var f = document.querySelector('#m2-list input.m2-group-edit'), box = document.getElementById('m2-list'); if (!f) return null; var r = f.getBoundingClientRect(), q = box.getBoundingClientRect(); return { value: f.value, seen: r.top >= q.top - 1 && r.bottom <= q.bottom + 1 }; }); };
  var gj = function () { try { return JSON.parse(D.files['maps/groups.json'] || '{}'); } catch (e) { return {}; } };
  var mdOf = function (i) { return D.files['maps/' + W[i] + '.md'] || ''; };
  var orderOf = function (i) { var x = mdOf(i).match(/\norder: (-?\d+)/); return x ? +x[1] : null; };
  var undo = async function (redo) { await page.mouse.click(800, 600); await page.keyboard.press(mod + (redo ? '+Shift+z' : '+z')); await settle(page, 3000); };
  var has = function (l, k) { return !!l && l.indexOf(k) >= 0; };

  var rows = function () { return PL.parse(D.files['places.tsv'] || ''); };
  var wrow = function (kind, id) { return rows().rows.filter(function (r) { return r.kind === kind && r.id === id && r.space === 'website'; })[0] || null; };
  var grow = function (kind, id) { return rows().rows.filter(function (r) { return r.kind === kind && r.id === id && r.space === 'github'; })[0] || null; };
  var drawn = function (g) { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (x) { return (x.getAttribute('data-group') || '') === g; }).map(function (x) { return x.getAttribute('data-stem'); }); }, g); };
  var sound = 0, writes = 0, lastText = null;
  setInterval(function () { var t = D.files['places.tsv']; if (t !== lastText) { lastText = t; writes++; if (rows().problems.length) { sound++; console.log('PROBLEM ' + rows().problems.join(' | ')); } } }, 100);
  var mds = function () { return W.map(function (id, i) { return mdOf(i); }).join('\n'); };

  // 1. reading
  await load(P[0]);
  ok('1. setup: the Website tab', (await tab()) === 'site', await tab());
  var d = await drawn('Folder A');
  ok('1. Website: B before A in Folder A (the file\'s order)', d.join(',') === [P[1], P[0]].join(','), d.join(','));
  ok('1. Website: Second drawn, No maps yet', !!(await page.$(H('Second'))) && !!(await page.$('#m2-list .m2-empty[data-group="Second"]')), (await heads()).join(' / '));
  ok('11. Website: no Tests', !(await page.$(H('Tests'))), (await heads()).join(' / '));
  await toTab('mine');
  d = await drawn('Folder A');
  ok('1. GitHub: A, B, C', d.join(',') === W.join(','), d.join(','));
  ok('11. GitHub: no Tests', !(await page.$(H('Tests'))), (await heads()).join(' / '));
  ok('1. GitHub: no Second', !(await page.$(H('Second'))), (await heads()).join(' / '));
  await toTab('site');

  // 2. B into Second
  var md0 = mds();
  ok('2. Cut B, Paste on Second', (await clip.cutPaste(page, R(P[1]), 'Second', 4000)) === true);
  var wb = wrow('map', W[1]);
  ok('2. B\'s website row in Second', !!wb && wb.folder === FS, JSON.stringify(wb));
  ok('2. B\'s github row and page unchanged', grow('map', W[1]).folder === FG && mds() === md0, JSON.stringify(grow('map', W[1])));
  d = await drawn('Second');
  ok('2. B drawn in Second', d.join(',') === P[1], d.join(','));
  await toTab('mine'); d = await drawn('Folder A');
  ok('2. GitHub still A, B, C', d.join(',') === W.join(','), d.join(','));
  await toTab('site');
  await undo();
  wb = wrow('map', W[1]); d = await drawn('Folder A');
  ok('2. Cmd+Z: B back first in Folder A', !!wb && wb.folder === FW && d.join(',') === [P[1], P[0]].join(','), JSON.stringify(wb) + ' ' + d.join(','));

  // 14. a Website row dragged into another folder, dropped above its first map: first there, not at its end
  //     (before: dropped on the folder's first line, the map went to the folder's end)
  ok('14. Cut B, Paste on Second', (await clip.cutPaste(page, R(P[1]), 'Second', 4000)) === true);
  d = await drawn('Second');
  ok('14. setup: Second holds B, Folder A holds A', d.join(',') === P[1] && (await drawn('Folder A')).join(',') === P[0], d.join(',') + ' / ' + (await drawn('Folder A')).join(','));
  var a14 = await page.$(R(P[0]) + ' .m2-name'), z14 = await page.$(R(P[1]));
  await z14.evaluate(function (e) { e.scrollIntoView({ block: 'center' }); }); await settle(page, 200);
  var s14 = await a14.boundingBox(), t14 = await z14.boundingBox(), y14 = t14.y + t14.height * 0.2;
  await page.mouse.move(s14.x + 8, s14.y + s14.height / 2); await page.mouse.down();
  for (var i14 = 1; i14 <= 12; i14++) await page.mouse.move(s14.x + 8, s14.y + s14.height / 2 + (y14 - s14.y - s14.height / 2) * i14 / 12);
  await page.mouse.up(); await settle(page, 4000);
  var w14 = rows().rows.filter(function (r) { return r.kind === 'map' && r.space === 'website' && r.folder === FS && !r.deleted; }).sort(function (x, y) { return x.position - y.position; }).map(function (r) { return r.id; });
  ok('14. A dropped above B in Second: website rows A, B', w14.join(',') === [W[0], W[1]].join(','), w14.join(','));
  d = await drawn('Second');
  ok('14. drawn: A, B', d.join(',') === [P[0], P[1]].join(','), d.join(','));

  await undo(); await undo(); await settle(page, 2000);
  d = await drawn('Folder A');
  ok('14. Cmd+Z twice: B, A in Folder A again', d.join(',') === [P[1], P[0]].join(','), d.join(','));

  // 3. New folder in Website
  var gj0 = D.files['maps/groups.json'] || '';
  ok('3. New folder on the empty space', await choose('', 'New folder'));
  await page.keyboard.type('Web new'); await page.keyboard.press('Enter'); await settle(page, 3000);
  var wn = rows().rows.filter(function (r) { return r.kind === 'folder' && r.name === 'Web new'; });
  ok('3. a website folder row Web new', wn.length === 1 && wn[0].space === 'website' && /^[a-z][0-9a-z]{7}$/.test(wn[0].id), JSON.stringify(wn));
  ok('3. drawn, groups.json not written', !!(await page.$(H('Web new'))) && (D.files['maps/groups.json'] || '') === gj0);
  await undo();
  ok('3. Cmd+Z: Web new gone', !rows().rows.some(function (r) { return r.name === 'Web new'; }) && !(await page.$(H('Web new'))));

  // 4. Rename Second
  ok('4. Rename folder on Second', await choose(H('Second'), 'Rename folder'));
  await page.keyboard.press(mod + '+a'); await page.keyboard.type('Renamed'); await page.keyboard.press('Enter'); await settle(page, 3000);
  var ws = wrow('folder', FS);
  ok('4. the same ID, named Renamed', !!ws && ws.name === 'Renamed' && !!(await page.$(H('Renamed'))), JSON.stringify(ws));
  await undo();
  ws = wrow('folder', FS);
  ok('4. Cmd+Z: Second again', !!ws && ws.name === 'Second' && !!(await page.$(H('Second'))), JSON.stringify(ws));
  ok('2 to 4. no page of a map written', mds() === md0);

  // 5. Delete map on A in Website
  ok('5. Delete map on A', await choose(R(P[0]), 'Delete map')); await settle(page, 4000);
  var wa = wrow('map', W[0]), ga = grow('map', W[0]);
  ok('5. A\'s rows dated in both tabs', !!wa && !!wa.deleted && !!ga && !!ga.deleted, JSON.stringify([wa, ga]));
  ok('5. Folder A kept (B in it)', !wrow('folder', FW).deleted && !!(await page.$(H('Folder A'))));
  await undo(); await settle(page, 2000);
  wa = wrow('map', W[0]); ga = grow('map', W[0]);
  ok('5. Cmd+Z: the dates cleared', !wa.deleted && !ga.deleted, JSON.stringify([wa, ga]));

  // 10. a move in GitHub leaves the website unchanged
  await toTab('mine');
  ok('10. GitHub: Cut A, Paste on Other', (await clip.cutPaste(page, R(W[0]), 'Other', 4000)) === true);
  ok('10. A\'s github row in Other, its website row still in Folder A', grow('map', W[0]).folder === 'gq2d00' && wrow('map', W[0]).folder === FW, JSON.stringify([grow('map', W[0]), wrow('map', W[0])]));
  await toTab('site'); d = await drawn('Folder A');
  ok('10. Website still B, A in Folder A', d.join(',') === [P[1], P[0]].join(','), d.join(','));

  // 6. B moved to GitHub
  await toTab('site');
  ok('6. Move to GitHub on B', await choose(R(P[1]), 'Move to GitHub')); await settle(page, 4000);
  ok('6. B\'s website row out', !wrow('map', W[1]) && !!grow('map', W[1]), D.files['places.tsv']);
  await undo(); await settle(page, 2000);
  ok('6. Cmd+Z: back', !!wrow('map', W[1]), D.files['places.tsv']);
  await toTab('site');

  // 7. Copy link on Folder A in Website
  var link = null;
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(function () {});
  if (await choose(H('Folder A'), 'Copy link')) link = await page.evaluate(function () { return navigator.clipboard.readText().catch(function () { return null; }); });
  ok('7. Copy link: #<its website ID> alone', !!link && new RegExp('#' + FW + '$').test(link), String(link));
  if (link) {
    var vc = await b.newContext({ viewport: { width: 1400, height: 900 } }), vp = await vc.newPage();
    await vp.route('**/index.json*', async function (route) { var r = await route.fetch(), l = await r.json(); var x = extra.map(function (e) { return Object.assign({}, e, { folderIds: [FW] }); }); return route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(l.concat(x)) }); });
    if (local) { var ed2 = require('./editor-now.js')(here), hk = viewerHunks(); await vp.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed2 }); }); await vp.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) { var res = await r.fetch(), t = await res.text(); hk.forEach(function (h) { t = t.replace(h[0], function () { return h[1]; }); }); r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); }); }
    await vp.goto(await mapAddr.url(base + Q + '#' + FW), { waitUntil: 'load' }); await settle(vp, 6000);
    var h = await vp.evaluate(function () { return location.hash; });
    ok('7. a visitor opening it: a map of Folder A shown', h.indexOf(P[0]) >= 0 || h.indexOf(P[1]) >= 0, h);
    await vc.close();
  }

  // 8. Delete folder on the empty Second
  var md1 = mds();
  ok('8. Delete folder on Second', await choose(H('Second'), 'Delete folder')); await settle(page, 3000);
  ok('8. its row dropped', !wrow('folder', FS) && !(await page.$(H('Second'))), D.files['places.tsv']);
  await undo();
  ok('8. Cmd+Z: back with its ID', !!wrow('folder', FS) && !!(await page.$(H('Second'))), D.files['places.tsv']);
  ok('8. no page of a map written', mds() === md1);

  // 12. a folder that cannot go says so
  var t12 = D.files['places.tsv'];
  ok('12. Delete folder on Ghost', await choose(H('Ghost'), 'Delete folder')); await settle(page, 2000);
  var said = await require('./lib/messages.js').status(page);
  ok('12. the file as it was, the reason said', D.files['places.tsv'] === t12 && /not deleted: it holds maps/.test(said), said);

  // 13. Make a copy in Website: the copy right after its original, not at the folder's end
  newer = true; await load(P[0]); await toTab('site');
  d = await drawn('Folder A');
  ok('13. setup: Website B, A in Folder A', d.join(',') === [P[1], P[0]].join(','), d.join(','));
  ok('13. Make a copy on B', await choose(R(P[1]), 'Make a copy')); await settle(page, 6000);
  var cw = rows().rows.filter(function (r) { return r.kind === 'map' && r.space === 'website' && r.folder === FW && !r.deleted; }).sort(function (x, y) { return x.position - y.position; }).map(function (r) { return r.id; });
  ok('13. website rows of Folder A: B, its copy, A', cw.length === 3 && cw[0] === W[1] && cw[2] === W[0], cw.join(','));
  d = await drawn('Folder A');
  ok('13. drawn: B, its copy, A', d.length === 3 && d[0] === P[1] && d[2] === P[0], d.join(','));

  ok('9. every write of places.tsv sound (' + writes + ' seen)', sound === 0 && writes > 2, sound + ' with problems');
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
