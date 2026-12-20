// The map list's functional consistency review, its small fixes (notes/list-review.md; the map list chain, piece 3). GitHub
// played by this script (the mock of tests/list-places.js). The data repository: GitHub tab Folder A (lp-cd published,
// lp-gm), Folder A/Inner (lp-c2), Other (empty), Built; Website tab Empty, Folder A (public version, CaSQ model, SBGN-ML
// copy), Second (an outside file).
//   1. A click on a folder's heading, then a Shift+click on it a moment later: no name field, and the Shift+click neither
//      opens nor closes it (step 7: a click with a modifier does nothing).
//   2. A click on the lit row of the map shown never opens its name field (step 7: renaming by the menu only), with or
//      without a press in the list before, on its name or beside it.
//   8. No maps yet (an empty folder's row): its right-click holds Copy link, as its heading's.
//   7. Website tab, the public version and the outside file selected (a click, a Cmd+click): the menu says Delete 2 maps;
//      Cmd+Delete dates both working maps' rows; Cmd+Z clears both.
//   5. A cut pastes only in the tab it was taken in: a GitHub cut, Paste on a Website heading greyed and Cmd+V there writes
//      nothing; a Website cut, Paste on a GitHub heading greyed; pasted in Website its website row moves, its GitHub row
//      stays; Cmd+Z takes it back.
//   9. Make a copy: in GitHub on the GraphML map, a page Copy of List GM and its github row right under the original; in
//      Website on the public version, the outside file, the CaSQ model and the SBGN-ML copy, each a page Copy of <name>,
//      public and following its map (published: live), its website row and its github row right under the original's
//      (a row with no working map is copied as a public version's is); every write sound.
//   4. Website: Copy offered on the public version; pasted on another folder (Second) a copy public and following its
//      map, its website row last there, its GitHub row right under its original's, no GitHub folder named Second; the
//      outside file's copy pasted on Folder A the same; pasted on its own folder, its website row right under the
//      original's; Cmd+Z: that copy in Deleted.
//   3. The SBGN-ML copy (named as its GraphML map; a row of the Website tab): Rename map greyed, Named as its GraphML map on its
//      hover, a click on it renames nothing; the GraphML map's Rename map as before.
//   6. A folder's heading: Cut with no key shown (no folder is ever selected: Cmd+X cuts the map shown); a map's Cut
//      keeps its key.
//  4b. Website: the folder renamed apart from its GitHub folder (Web A); a cut pasted on the public version's row goes
//      into Web A, no Website folder named as its GitHub one made; Cmd+Z twice.
//  10. A visitor (no token, the live site's list): Copy link on a site folder gives its website ID (index.json folderIds);
//      Rename folder and Cut and Paste arrange the reader's own view, kept after a reload, undone by Cmd+Z; Copy link on
//      the folder renamed so still gives the site folder's ID, and that link opened in a fresh browser shows one of the
//      folder's maps.
//   (Parts numbered by the findings of notes/list-review.md.)
//   No script error.
//   node tests/list-review-fixes.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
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
var PL = require('../places.js');
var CD = 'lp-cd', GM = 'lp-gm', C2 = 'lp-c2', PUB = 'lp-pub-cd', CASQ = 'lp-casq', SB = 'lp-gm-sbgn', OUT = 'external-lp-out';
var FI = 'gk2e00', FG = 'ga2e00', FO = 'gq2e00', FB = 'gb2e00', WE = 'we2e00', WA = 'wa2e00', WS = 'ws2e00';
var page0 = function (t, o, extra) { return '---\ntitle: "' + t + '"\ntopic: "' + t + '"\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var cdText = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  var gmText = await (await fetch(base + 'downloads/test-glycolysis-graphml.graphml')).text();
  if (!/<sbml/.test(cdText) || !/<graphml/.test(gmText)) { console.log('WRONG the test maps were not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {}, down: false, puts: [], blobs: {}, trees: {} };
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  var head = function () { return D.commits[D.commits.length - 1]; };
  var start = function () {
    D.files = {}; D.puts = [];
    D.files['maps/' + CD + '.xml'] = cdText; D.files['maps/' + GM + '.graphml'] = gmText; D.files['maps/' + C2 + '.xml'] = cdText;
    var c0 = commit('start');
    D.files['maps/' + CD + '.md'] = page0('List CD', 1, 'public: "' + PUB + '"\npublished: "' + c0 + '"\n');
    D.files['maps/' + GM + '.md'] = page0('List GM', 2);
    D.files['maps/' + C2 + '.md'] = page0('List C2', 3);
    D.files['places.tsv'] = PL.write([
      { kind: 'folder', id: FG, space: 'github', folder: '', position: 1, name: 'Folder A' },
      { kind: 'map', id: CD, space: 'github', folder: FG, position: 1, name: 'List CD' },
      { kind: 'map', id: GM, space: 'github', folder: FG, position: 2, name: 'List GM' },
      { kind: 'folder', id: FI, space: 'github', folder: FG, position: 3, name: 'Inner' },
      { kind: 'map', id: C2, space: 'github', folder: FI, position: 1, name: 'List C2' },
      { kind: 'folder', id: FO, space: 'github', folder: '', position: 2, name: 'Other' },
      { kind: 'folder', id: FB, space: 'github', folder: '', position: 3, name: 'Built' },
      { kind: 'map', id: CASQ, space: 'github', folder: FB, position: 1, name: 'List CaSQ' },
      { kind: 'map', id: SB, space: 'github', folder: FB, position: 2, name: 'List SBGN' },
      { kind: 'map', id: OUT, space: 'github', folder: FB, position: 3, name: 'List outside' },
      { kind: 'folder', id: WE, space: 'website', folder: '', position: 1, name: 'Empty' },
      { kind: 'folder', id: WA, space: 'website', folder: '', position: 2, name: 'Folder A' },
      { kind: 'folder', id: WS, space: 'website', folder: '', position: 3, name: 'Second' },
      { kind: 'map', id: CD, space: 'website', folder: WA, position: 1, name: 'List CD' },
      { kind: 'map', id: CASQ, space: 'website', folder: WA, position: 2, name: 'List CaSQ' },
      { kind: 'map', id: SB, space: 'website', folder: WA, position: 3, name: 'List SBGN' },
      { kind: 'map', id: OUT, space: 'website', folder: WS, position: 1, name: 'List outside' }]);
    return commit('publish');
  };
  var c1 = start();
  var idx = await (await fetch(base + 'index.json')).json();
  var tplOf = function (id) { return idx.filter(function (x) { return x.id === id; })[0]; };
  var tCd = tplOf('test-glycolysis-celldesigner'), tSb = tplOf('test-glycolysis-sbgn') || tCd, tCq = idx.filter(function (x) { return /^casq-/.test(x.id) && x.editPath; })[0] || tSb;
  var bare = { mapId: undefined, mapVersion: undefined, mapVersions: undefined, folderIds: undefined };
  var extra = [
    Object.assign({}, tCd, bare, { id: PUB, title: 'List CD', topic: 'List CD', group: 'Folder A', tag: 'public', published: true, publicAt: c1, editPath: '', order: 1 }),
    Object.assign({}, tCq, bare, { id: CASQ, title: 'List CaSQ', topic: 'List CaSQ', group: 'CaSQ models', pageless: true, tag: undefined, order: 2 }),
    Object.assign({}, tSb, bare, { id: SB, title: 'List GM', topic: 'List GM', group: 'Folder A', pageless: true, editPath: 'maps/sbgn-ml/' + SB + '.sbgn', tag: undefined, order: 3 }),
    Object.assign({}, tSb, bare, { id: OUT, title: 'List outside', topic: 'List outside', group: 'Second', pageless: true, editPath: 'test-maps/sbgn-ml/lp-out.sbgn', tag: undefined, order: 4 })];
  var mk = async function (visitor) {   // visitor: no token, the live site's own list
    var ctx = await b.newContext({ viewport: { width: 1500, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    await page.addInitScript(function () {   // the viewer's own window answered yes (Publish's confirm when it asks there)
      new MutationObserver(function () { document.querySelectorAll('.m2-say:not([data-seen])').forEach(function (w) { w.setAttribute('data-seen', '1'); setTimeout(function () { var y = w.querySelector('.m2-say-yes'); if (y) y.click(); }, 100); }); })
        .observe(document, { childList: true, subtree: true });
    });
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
    if (visitor) { await page.goto(base + Q, { waitUntil: 'load' }); return page; }
    await page.route('**/index.json*', async function (route) { var r = await route.fetch(), l = await r.json(); return route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(l.concat(extra)) }); });
    await page.route('https://api.github.com/**', async function (route) {
      if (D.down) return route.abort('internetdisconnected');
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (site) return json(404, { message: 'Not Found' });
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: head() } });
      if (/^\/git\/commits\/\w+$/.test(rest)) return json(200, { tree: { sha: 't' + rest.split('/').pop() } });   // a commit of many files (Make a copy: the map and its page), as places-github.js
      if (rest === '/git/blobs' && meth === 'POST') { var bt = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), bs = gitSha(bt); D.blobs[bs] = bt; return json(201, { sha: bs }); }
      if (rest === '/git/trees' && meth === 'POST') { var tid = 'tr' + Object.keys(D.trees).length; D.trees[tid] = JSON.parse(r.postData()).tree; return json(201, { sha: tid }); }
      if (rest === '/git/commits' && meth === 'POST') { var cd0 = JSON.parse(r.postData()), cs = crypto.createHash('sha1').update('g' + Object.keys(D.trees).length + cd0.message).digest('hex'); D.trees['c:' + cs] = { tree: D.trees[cd0.tree], message: cd0.message }; return json(201, { sha: cs }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
        var cr = D.trees['c:' + JSON.parse(r.postData()).sha]; if (!cr) return json(422, { message: 'no commit' });
        cr.tree.forEach(function (e) { D.puts.push('TREE ' + e.path); if (e.sha === null) delete D.files[e.path]; else D.files[e.path] = e.content != null ? e.content : D.blobs[e.sha]; });
        commit(cr.message); return json(200, { object: { sha: head() } });
      }
      var F = ref === 'main' ? D.files : D.at[ref];
      if (!F) return json(404, { message: 'No commit found for the ref ' + ref });
      if (rest === '/contents/maps') return json(200, Object.keys(F).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && (meth === 'PUT' || meth === 'DELETE')) {
        var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData() || '{}');
        if (D.files[p] != null && d.sha !== gitSha(D.files[p])) return json(409, { message: 'sha does not match' });
        D.puts.push(meth + ' ' + p);
        if (meth === 'DELETE') delete D.files[p]; else D.files[p] = Buffer.from(d.content, 'base64').toString('utf8');
        commit(d.message);
        return json(200, { content: meth === 'DELETE' ? null : { sha: gitSha(D.files[p]) } });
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
  var listUp = async function (p) { p = p || page; if (!(await p.$('#m2-list .m2-map:visible'))) await p.click('.m2-ri[data-win="list"]'); await p.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var reload = async function (h, p) { p = p || page; await p.goto('about:blank'); await p.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await p.waitForTimeout(6000); await listUp(p); };
  var load = async function (h) { start(); await page.evaluate(function () { ['atlas-bin-pending', 'atlas-gh-groups', 'atlas-places', 'atlas-space-last'].forEach(function (k) { localStorage.removeItem(k); }); }).catch(function () {}); await reload(h); };
  var tab = function (p) { return (p || page).evaluate(function () { var t = document.querySelector('.m2-space-sw [aria-pressed="true"]'); return t ? t.getAttribute('data-space') : ''; }); };
  var toTab = async function (s, p) { p = p || page; if ((await tab(p)) !== s) { await p.click('.m2-space-sw [data-space="' + s + '"]'); await p.waitForTimeout(2000); } };
  var choose = async function (sel, item, p) {
    p = p || page; var x = await p.$(sel); if (!x) return false; await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await p.waitForTimeout(300);
    var r = await clip.pick(p, item); await p.waitForTimeout(600); return r === true;
  };
  var H = function (g) { return '#m2-list .m2-group:not(.m2-bin)[data-group=' + JSON.stringify(g) + ']'; };
  var R = function (id) { return '#m2-list .m2-map:not(.m2-binned)[data-id="' + id + '"]'; };
  var heads = function () { return page.$$eval('#m2-list .m2-group:not(.m2-bin):not(.m2-link-group)', function (l) { return l.map(function (x) { return x.getAttribute('data-group'); }); }); };
  var drawn = function (g, p) { return (p || page).$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (x) { return (x.getAttribute('data-group') || '') === g; }).map(function (x) { return x.getAttribute('data-id'); }); }, g); };
  var undo = async function () { await page.mouse.click(800, 600); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(3500); };
  var rows = function () { return PL.parse(D.files['places.tsv'] || ''); };
  var row = function (space, kind, id) { return rows().rows.filter(function (r) { return r.kind === kind && r.id === id && r.space === space; })[0] || null; };
  var W = function (id) { return row('website', 'map', id) || {}; }, G = function (id) { return row('github', 'map', id) || {}; };
  var at = function (r) { return JSON.stringify({ folder: r.folder, deleted: r.deleted || '' }); };
  var sound = 0, writes = 0, lastText = null;
  setInterval(function () { var t = D.files['places.tsv']; if (t !== lastText) { lastText = t; writes++; if (rows().problems.length) sound++; } }, 100);
  var oldWrites = function () { return D.puts.filter(function (x) { return /maps\/(groups|deleted)\.json$/.test(x); }); };
  var placeLines = function () { return [CD, GM, C2].filter(function (id) { return /\n(group|order|deleted): /.test(D.files['maps/' + id + '.md'] || ''); }); };
  var moveIn = async function (id, to, what) {   // Cut on the row, Paste on the folder's heading, then a reload: kept
    ok(what + ': Cut, Paste on ' + to, (await clip.cutPaste(page, R(id), to, 4000)) === true);
  };

  var naming = function () { return page.evaluate(function () { return !!document.querySelector('#m2-list input'); }); };
  var esc = async function () { await page.keyboard.press('Escape'); await page.waitForTimeout(300); };
  await load(GM);
  await toTab('mine');

  // 1.
  await page.click(H('Other')); await page.waitForTimeout(1200);
  var shut1 = await page.$eval(H('Other'), function (h) { return h.classList.contains('m2-shut'); });
  await page.click(H('Other'), { modifiers: ['Shift'] }); await page.waitForTimeout(900);
  ok('1. a click, then a Shift+click on a heading: no name field, not opened or closed by the Shift+click', !(await naming()) && (await page.$eval(H('Other'), function (h) { return h.classList.contains('m2-shut'); })) === shut1);
  await page.waitForTimeout(500); await page.click(H('Other')); await page.waitForTimeout(800);   // back as it was (a click opens or closes)
  await esc();

  // 2.
  await page.click(R(GM) + ' .m2-name'); await page.waitForTimeout(1500); await esc();
  await page.mouse.click(900, 400); await page.waitForTimeout(500);
  await page.click(R(GM) + ' .m2-name'); await page.waitForTimeout(900);
  ok('2. after a press on the map, a click on the lit row\'s name: no name field', !(await naming()));
  await esc();
  await page.click(R(GM) + ' .m2-name'); await page.waitForTimeout(1500); await esc();
  var bx = await (await page.$(R(GM))).boundingBox();
  await page.mouse.click(bx.x + bx.width - 50, bx.y + bx.height / 2); await page.waitForTimeout(900);
  ok('2. a click on the lit row beside its name: no name field', !(await naming()));
  await esc();
  await page.waitForTimeout(3200);
  await page.click(R(GM) + ' .m2-name'); await page.waitForTimeout(900);
  ok('2. a click on the lit row\'s name, the list pressed before: no name field', !(await naming()));
  await esc();

  // 8.
  await page.click(H('Other'), { button: 'right' }); await page.waitForTimeout(300);
  var hasLink = function () { return page.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); return !!box && Array.prototype.some.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === 'Copy link'; }); }); };
  var onHead = await hasLink(); await esc();
  await page.click('#m2-list .m2-empty[data-group="Other"]', { button: 'right' }); await page.waitForTimeout(300);
  var onEmpty = await hasLink(); await esc();
  ok('8. No maps yet offers Copy link, as its heading', onHead && onEmpty, 'heading ' + onHead + ', No maps yet ' + onEmpty);

  // 7.
  await toTab('site');
  await page.click(R(PUB) + ' .m2-name'); await page.waitForTimeout(1500); await esc();
  await page.click(R(OUT), { modifiers: [mod] }); await page.waitForTimeout(400);
  await page.click(R(OUT), { button: 'right' }); await page.waitForTimeout(300);
  var dl = await page.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); return box ? Array.prototype.map.call(box.querySelectorAll('button'), function (x) { return x.firstChild ? x.firstChild.textContent.trim() : ''; }).filter(function (t) { return /^Delete/.test(t); }).join() : ''; });
  await esc();
  ok('7. two Website rows selected, one a public version: Delete 2 maps', dl === 'Delete 2 maps', dl);
  await page.click(R(OUT), { modifiers: [mod] }); await page.waitForTimeout(200); await page.click(R(OUT), { modifiers: [mod] }); await page.waitForTimeout(400);
  var picked7 = await page.$$eval('#m2-list .m2-map.m2-on', function (l) { return l.map(function (x) { return x.dataset.id; }).join(); });
  await page.keyboard.press(mod + '+Backspace'); await page.waitForTimeout(4000);
  ok('7. Cmd+Delete: both working maps dated', /\d/.test(G(CD).deleted || '') && /\d/.test(G(OUT).deleted || ''), picked7 + ' | ' + at(G(CD)) + ' ' + at(G(OUT)));
  await undo();
  ok('7. Cmd+Z: both cleared', !G(CD).deleted && !G(OUT).deleted, at(G(CD)) + ' ' + at(G(OUT)));
  await toTab('mine');

  // 5.
  var t5 = D.files['places.tsv'];
  ok('5. Cut on a GitHub row', (await clip.cut(page, R(GM))) === true);
  await toTab('site');
  ok('5. the GitHub cut: Paste on a Website heading greyed', (await clip.paste(page, 'Second')) === 'off');
  await page.click(R(OUT) + ' .m2-name'); await page.waitForTimeout(1500); await esc();
  await page.keyboard.press(mod + '+v'); await page.waitForTimeout(2500);
  ok('5. the GitHub cut: Cmd+V in Website writes nothing', D.files['places.tsv'] === t5);
  ok('5. Cut on a Website row', (await clip.cut(page, R(OUT))) === true);
  await toTab('mine');
  ok('5. the Website cut: Paste on a GitHub heading greyed', (await clip.paste(page, 'Other')) === 'off');
  ok('5. the GitHub tab untouched', D.files['places.tsv'] === t5);
  await toTab('site');
  ok('5. the Website cut pasted on a Website heading', (await clip.paste(page, 'Folder A', 4000)) === true);
  ok('5. its website row moved, its GitHub row kept', W(OUT).folder === WA && G(OUT).folder === FB, at(W(OUT)) + ' ' + at(G(OUT)));
  await undo();
  ok('5. Cmd+Z: the website row back', W(OUT).folder === WS, at(W(OUT)));
  await toTab('mine');

  // 9.
  var copies = function (t) { return Object.keys(D.files).filter(function (p) { return /^maps\/[^/]+\.md$/.test(p) && D.files[p].indexOf('title: "' + t + '"') >= 0; }); };
  var under = function (space, orig, made) {
    var rs = rows().rows.filter(function (r) { return r.kind === 'map' && r.space === space && !r.deleted; }), o = rs.filter(function (r) { return r.id === orig; })[0], n = rs.filter(function (r) { return r.id === made; })[0];
    if (!o || !n || o.folder !== n.folder) return false;
    var mid = rs.filter(function (r) { return r.folder === o.folder && r.position > o.position && r.position < n.position; });
    return n.position > o.position && !mid.length;
  };
  var made9 = function (t) { var c = copies(t); return c.length === 1 ? c[0].replace(/^maps\/|\.md$/g, '') : ''; };
  await toTab('mine');
  ok('9. GitHub: Make a copy chosen', await choose(R(GM), 'Make a copy')); await page.waitForTimeout(5000);
  var g9 = made9('Copy of List GM');
  ok('9. GitHub: the copy made, its row right under the original', g9 && under('github', GM, g9), JSON.stringify(copies('Copy of List GM')) + ' ' + JSON.stringify(G(g9)));
  await toTab('site');
  for (var w9 of [[PUB, CD, 'List CD'], [OUT, OUT, 'List outside'], [CASQ, CASQ, 'List CaSQ'], [SB, SB, 'List GM']]) {
    var was9 = Object.keys(D.files);
    var has = await choose(R(w9[0]), 'Make a copy'); ok('9. Website: Make a copy on ' + w9[2], has); await page.waitForTimeout(6000);
    var id9 = copies('Copy of ' + w9[2]).filter(function (p) { return was9.indexOf(p) < 0; }).map(function (p) { return p.replace(/^maps\/|\.md$/g, ''); })[0] || '', pg = id9 ? D.files['maps/' + id9 + '.md'] : '';
    ok('9. Website: the copy of ' + w9[2] + ' made, public and live', !!id9 && /\npublic: /.test(pg) && /\npublished: "live"/.test(pg), JSON.stringify(copies('Copy of ' + w9[2])) + ' ' + JSON.stringify(pg));
    ok('9. Website: its website row right under the original\'s', !!id9 && under('website', w9[1], id9), JSON.stringify(W(id9)) + ' ' + JSON.stringify(W(w9[1])));
    ok('9. Website: its GitHub row right under the original\'s', !!id9 && under('github', w9[1], id9), JSON.stringify(G(id9)) + ' ' + JSON.stringify(G(w9[1])));
  }
  ok('9. every write sound', !sound, sound + ' of ' + writes);

  // 3.
  for (var t3 of ['site']) {   // the build's own maps (an SBGN-ML copy) are rows of the Website tab only
    await toTab(t3);
    await page.click(R(SB), { button: 'right' }); await page.waitForTimeout(300);
    var r3 = await page.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); var c = box && Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === 'Rename map'; })[0]; return c ? { dim: c.classList.contains('m2-cx-dim') || c.disabled, why: c.title || c.getAttribute('data-t') || '' } : null; });
    var b3 = await page.$$eval('.m2-cx[role="menu"] button', function (l) { return l.filter(function (x) { return x.firstChild && x.firstChild.textContent.trim() === 'Rename map'; }).length; });
    if (r3) { var rb = await page.$('.m2-cx[role="menu"] button[title], .m2-cx[role="menu"] button[data-t]'); await rb.hover(); await page.waitForTimeout(1200); }
    var tip3 = await page.evaluate(function () { var t = document.getElementById('m2-tip'); return t && t.classList.contains('m2-on') ? t.textContent : ''; });
    if (r3) { await page.click('.m2-cx[role="menu"] button.m2-cx-dim'); await page.waitForTimeout(500); }
    var still3 = await naming();
    await esc();
    ok('3. ' + t3 + ': the SBGN-ML copy\'s Rename map greyed, its reason on hover, a click renames nothing', !!r3 && r3.dim && r3.why === 'Named as its GraphML map' && b3 === 1 && tip3 === 'Named as its GraphML map' && !still3, JSON.stringify(r3) + ' tip ' + tip3 + ' naming ' + still3);
  }
  await toTab('mine');
  await page.click(R(GM), { button: 'right' }); await page.waitForTimeout(300);
  var gm3 = await page.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); var c = box && Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === 'Rename map'; })[0]; return c ? !c.disabled && !c.classList.contains('m2-cx-dim') : false; });
  await esc();
  ok('3. its GraphML map\'s Rename map as before', gm3);
  await toTab('site');

  // 6.
  await page.click(H('Second'), { button: 'right' }); await page.waitForTimeout(300);
  var k6 = await page.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); var c = box && Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === 'Cut'; })[0]; return c ? (c.dataset.key || 'none') : 'no Cut'; });
  await esc();
  await page.click(R(PUB), { button: 'right' }); await page.waitForTimeout(300);
  var k6m = await page.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); var c = box && Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === 'Cut'; })[0]; return c ? (c.dataset.key || 'none') : 'no Cut'; });
  await esc();
  ok('6. a folder\'s Cut shows no key; a map\'s Cut keeps its key', k6 === 'none' && k6m !== 'none' && k6m !== 'no Cut', k6 + ' / ' + k6m);

  // 4.
  var menuHas = async function (sel, item) { await page.click(sel, { button: 'right' }); await page.waitForTimeout(300); var r = await page.evaluate(function (n) { var box = document.querySelector('.m2-cx[role="menu"]'); return !!box && Array.prototype.some.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === n; }); }, item); await esc(); return r; };
  var newPage4 = function (was, t) { return Object.keys(D.files).filter(function (p) { return /^maps\/[^/]+\.md$/.test(p) && D.files[p].indexOf('title: "' + t) >= 0; }).filter(function (p) { return was.indexOf(p) < 0; }).map(function (p) { return p.replace(/^maps\/|\.md$/g, ''); }); };
  var live4 = function (id) { var pg = D.files['maps/' + id + '.md'] || ''; return /\npublic: /.test(pg) && /\npublished: "live"/.test(pg); };
  var last4 = function (fid, id) { var rs = rows().rows.filter(function (r) { return r.kind === 'map' && r.space === 'website' && r.folder === fid && !r.deleted; }).sort(function (a, b) { return a.position - b.position; }); return rs.length && rs[rs.length - 1].id === id; };
  ok('4. Website: Copy offered on the public version', await menuHas(R(PUB), 'Copy'));
  var was4 = Object.keys(D.files);
  ok('4. Copy on the public version', await choose(R(PUB), 'Copy'));
  ok('4. its Paste on Second', (await clip.paste(page, 'Second', 7000)) === true);
  var p4 = newPage4(was4, 'Copy of List CD');
  ok('4. a copy made, public and live', p4.length === 1 && live4(p4[0]), JSON.stringify(p4));
  ok('4. its website row last in Second', p4.length === 1 && last4(WS, p4[0]), JSON.stringify(W(p4[0])));
  ok('4. its GitHub row right under List CD', p4.length === 1 && under('github', CD, p4[0]), JSON.stringify(G(p4[0])));
  ok('4. no GitHub folder named as the Website folder', !rows().rows.some(function (r) { return r.kind === 'folder' && r.space === 'github' && r.name === 'Second'; }));
  var was4b = Object.keys(D.files);
  ok('4. Copy on the outside file, Paste on Folder A', (await choose(R(OUT), 'Copy')) && (await clip.paste(page, 'Folder A', 7000)) === true);
  var p4b = newPage4(was4b, 'Copy of List outside');
  ok('4. the outside file\'s copy public, its website row last in Folder A, its GitHub row under its original', p4b.length === 1 && live4(p4b[0]) && last4(WA, p4b[0]) && under('github', OUT, p4b[0]), JSON.stringify(p4b) + ' ' + JSON.stringify(W(p4b[0] || '')));
  var was4c = Object.keys(D.files);
  ok('4. Copy on the public version, Paste on its own folder', (await choose(R(PUB), 'Copy')) && (await clip.paste(page, 'Folder A', 7000)) === true);
  var p4c = newPage4(was4c, 'Copy of List CD');
  ok('4. its website row right under the original\'s', p4c.length === 1 && live4(p4c[0]) && under('website', CD, p4c[0]), JSON.stringify(p4c) + ' ' + JSON.stringify(W(p4c[0] || '')));
  await undo();
  ok('4. Cmd+Z: that copy in Deleted', p4c.length === 1 && /\d/.test(G(p4c[0]).deleted || ''), JSON.stringify(G(p4c[0] || '')));
  // 4b.
  ok('4b. Website: Folder A renamed Web A', await choose(H('Folder A'), 'Rename folder'));
  await page.keyboard.press(mod + '+a'); await page.keyboard.type('Web A'); await page.keyboard.press('Enter'); await page.waitForTimeout(3000);
  var nameOf = function (fid) { var f = rows().rows.filter(function (r) { return r.kind === 'folder' && r.id === fid; })[0]; return f ? f.name : ''; };
  ok('4b. its row renamed', nameOf(WA) === 'Web A', nameOf(WA));
  ok('4b. Cut on the outside file', (await clip.cut(page, R(OUT))) === true);
  ok('4b. Paste map on the public version\'s row', await choose(R(PUB), 'Paste map')); await page.waitForTimeout(3000);
  ok('4b. the outside file in Web A, no Website folder named Folder A made', W(OUT).folder === WA && !rows().rows.some(function (r) { return r.kind === 'folder' && r.space === 'website' && r.name === 'Folder A'; }), at(W(OUT)));
  await undo(); await undo();
  ok('4b. Cmd+Z twice: Second and Folder A again', W(OUT).folder === WS && nameOf(WA) === 'Folder A', at(W(OUT)) + ' ' + nameOf(WA));
  ok('4. every write sound', !sound, sound + ' of ' + writes);
  await toTab('mine');

  // 10.
  var vp = await mk(true), vurl = base + Q;
  var vUp = async function () { await vp.waitForTimeout(5000); if (!(await vp.$('#m2-list .m2-map:visible'))) await vp.click('.m2-ri[data-win="list"]'); await vp.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); await vp.waitForTimeout(1000); };
  await vUp();
  var vHeads = function () { return vp.$$eval('#m2-list .m2-group:not(.m2-bin):not(.m2-link-group)', function (l) { return l.map(function (x) { return x.getAttribute('data-group'); }); }); };
  var vLink = async function (g) { await vp.click(H(g), { button: 'right' }); await vp.waitForTimeout(300); var r = await clip.pick(vp, 'Copy link'); await vp.waitForTimeout(500); return r === true ? vp.evaluate(function () { return navigator.clipboard.readText(); }) : ''; };
  var fids = {}; idx.forEach(function (x) { (x.folderIds || []).forEach(function (fid, i) { fids[(x.group || '').split('/').slice(0, i + 1).join('/')] = fid; }); });
  var vtop = (await vHeads()).filter(function (g) { return g.indexOf('/') < 0 && fids[g]; }), vg = vtop[vtop.length - 1], vin = vtop[0];
  var l10 = await vLink(vg);
  ok('10. a visitor\'s Copy link on ' + vg + ': its website ID', new RegExp('#' + fids[vg] + '$').test(l10), l10 + ' (ID ' + fids[vg] + ')');
  await vp.click(H(vg), { button: 'right' }); await vp.waitForTimeout(300); await clip.pick(vp, 'Rename folder'); await vp.waitForTimeout(400);
  await vp.keyboard.press(mod + '+a'); await vp.keyboard.type('Visitor renamed'); await vp.keyboard.press('Enter'); await vp.waitForTimeout(1500);
  ok('10. a visitor\'s Rename folder', (await vHeads()).indexOf('Visitor renamed') >= 0);
  var l10b = await vLink('Visitor renamed');
  ok('10. Copy link on the renamed folder: the site folder\'s ID', new RegExp('#' + fids[vg] + '$').test(l10b), l10b);
  await vp.mouse.click(800, 600); await vp.keyboard.press(mod + '+z'); await vp.waitForTimeout(2000);
  ok('10. Cmd+Z: the site\'s name back', (await vHeads()).indexOf(vg) >= 0);
  await vp.keyboard.press(mod + '+Shift+z'); await vp.waitForTimeout(2000);
  ok('10. Cut and Paste of the renamed folder into ' + vin, (await clip.cutPaste(vp, H('Visitor renamed'), vin, 2500)) === true && (await vHeads()).indexOf(vin + '/Visitor renamed') >= 0);
  var l10c = await vLink(vin + '/Visitor renamed');
  ok('10. Copy link on it moved: still the site folder\'s ID', new RegExp('#' + fids[vg] + '$').test(l10c), l10c);
  await vp.reload({ waitUntil: 'load' }); await vUp();
  ok('10. the visitor\'s arrangement kept after a reload', (await vHeads()).indexOf(vin + '/Visitor renamed') >= 0);
  var fresh = await mk(true); await fresh.goto('about:blank'); await fresh.goto(await mapAddr.url(l10c), { waitUntil: 'load' }); await fresh.waitForTimeout(6000);
  var shown = await fresh.evaluate(function () { return (location.hash.match(/^#([a-z0-9]{6})/) || [])[1] || ''; });
  ok('10. the link opened in a fresh browser: a map of ' + vg, idx.some(function (x) { return x.mapId === shown && x.group === vg; }) || idx.some(function (x) { return x.group === vg && (x.mapId || '').indexOf(shown) === 0 && shown; }), shown + ' ' + (await fresh.evaluate(function () { return location.hash; })));

  ok('no script error', !errs.length, errs.join(' / '));
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
