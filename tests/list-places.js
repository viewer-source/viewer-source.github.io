// The map list on places.tsv over every kind of map (book/map-places.md; the map list chain, piece 2e): each origin moved,
// kept after a reload and undone, in the tab it is listed in, the old records never written, two browsers at once and a
// move made offline. GitHub played by this script (as tests/places-website.js). The data repository holds:
//   GitHub tab (maps/): lp-cd (CellDesigner, published as lp-pub-cd), lp-gm (GraphML), lp-c2 (CellDesigner), in Folder A;
//     Other, empty.
//   Website tab: Empty (an empty website folder, first), Folder A: lp-cd's public version, a CaSQ model (lp-casq),
//     lp-gm's SBGN-ML copy (lp-gm-sbgn); Second: an outside file (external-lp-out). The three the build makes alone have
//     no page; their github rows sit in Built.
//   1. Reading: Website: Empty drawn first (its row's place), then Folder A (pub, CaSQ, SBGN-ML), Second (outside);
//      GitHub: cd, gm, c2 in Folder A, Other empty.
//   2. The CaSQ model cut and pasted into Second (Website): its website row there, its github row unchanged; Cmd+Z:
//      back in Folder A; moved again, after a reload still there.
//   3. The SBGN-ML copy into Second the same.
//   4. The outside file into Folder A the same.
//   5. GitHub tab: lp-cd (CellDesigner) and lp-gm (GraphML) into Other; lp-cd's website row unchanged; after a reload
//      both there; lp-cd moved back and the move undone; both moved back.
//   6. Delete map on the SBGN-ML copy (Website) and on lp-c2 (GitHub): rows dated; Cmd+Z: cleared.
//   7. lp-gm moved to the website: its row at the end of the website's Folder A; Cmd+Z: back in GitHub.
//   8. Second dragged above Folder A in the Website tab: its row's position; after a reload drawn in that order.
//   9. Two browsers at once: lp-gm into Other in one, lp-c2 into Other in the other: both in the file.
//  10. A move made offline (lp-cd into Other): the list shows it, the file has it once the connection is back.
//  12. Deleted from places.tsv's deleted column: lp-c2 (GitHub) and the SBGN-ML copy (Website) deleted, both in Deleted
//      after a reload; lp-c2 restored, listed again after a reload; the copy deleted forever: its rows say forever,
//      listed nowhere after a reload.
//  11. Every write of places.tsv sound; no page's group:, order: or deleted:, no maps/groups.json or maps/deleted.json
//      written (the old records, gone where the file is: book/map-places.md, What goes).
//   No script error.
//   node tests/list-places.js [base address] [--local]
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
var PL = require('../places.js');
var CD = 'lp-cd', GM = 'lp-gm', C2 = 'lp-c2', PUB = 'lp-pub-cd', CASQ = 'lp-casq', SB = 'lp-gm-sbgn', OUT = 'external-lp-out';
var FG = 'ga2e00', FO = 'gq2e00', FB = 'gb2e00', WE = 'we2e00', WA = 'wa2e00', WS = 'ws2e00';
var page0 = function (t, o, extra) { return '---\ntitle: "' + t + '"\ntopic: "' + t + '"\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var cdText = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  var gmText = await (await fetch(base + 'downloads/test-glycolysis-graphml.graphml')).text();
  if (!/<sbml/.test(cdText) || !/<graphml/.test(gmText)) { console.log('WRONG the test maps were not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {}, down: false, puts: [] }, git = require('./lib/git-data.js')(D);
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
      { kind: 'map', id: C2, space: 'github', folder: FG, position: 3, name: 'List C2' },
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
  var bare = { mapId: undefined, folderIds: undefined };
  var extra = [
    Object.assign({}, tCd, bare, { id: PUB, stem: PUB, title: 'List CD', topic: 'List CD', group: 'Folder A', tag: 'public', published: true, publicAt: c1, editPath: '', order: 1 }),
    Object.assign({}, tCq, bare, { id: CASQ, stem: CASQ, title: 'List CaSQ', topic: 'List CaSQ', group: 'CaSQ models', pageless: true, tag: undefined, order: 2 }),
    Object.assign({}, tSb, bare, { id: SB, stem: SB, title: 'List GM', topic: 'List GM', group: 'Folder A', pageless: true, editPath: 'maps/sbgn-ml/' + SB + '.sbgn', tag: undefined, order: 3 }),
    Object.assign({}, tSb, bare, { id: OUT, stem: OUT, title: 'List outside', topic: 'List outside', group: 'Second', pageless: true, editPath: 'test-maps/sbgn-ml/lp-out.sbgn', tag: undefined, order: 4 })];
  var mk = async function () {
    var ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    await page.addInitScript(function () {   // the viewer's own window answered yes (Move to website's question when it asks there)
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
      var g0 = git(rest, meth, r.postData()); if (g0) return json(g0[0], g0[1]);   // a move between the tabs: one commit (own.js tabWrite)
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
  var reload = async function (h, p) { p = p || page; await p.goto('about:blank'); await p.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await settle(p, 6000); await listUp(p); };
  var load = async function (h) { start(); await page.evaluate(function () { ['atlas-bin-pending', 'atlas-gh-groups', 'atlas-places', 'atlas-space-last'].forEach(function (k) { localStorage.removeItem(k); }); }).catch(function () {}); await reload(h); };
  var tab = function (p) { return (p || page).evaluate(function () { var t = document.querySelector('.m2-space-sw [aria-pressed="true"]'); return t ? t.getAttribute('data-space') : ''; }); };
  var toTab = async function (s, p) { p = p || page; if ((await tab(p)) !== s) { await p.click('.m2-space-sw [data-space="' + s + '"]'); await settle(p, 2000); } };
  var choose = async function (sel, item, p) {
    p = p || page; var x = await p.$(sel); if (!x) return false; await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(p, 300);
    var r = await clip.pick(p, item); await settle(p, 600); return r === true;
  };
  var H = function (g) { return '#m2-list .m2-group:not(.m2-bin)[data-group=' + JSON.stringify(g) + ']'; };
  var R = function (id) { return '#m2-list .m2-map:not(.m2-binned)[data-key~="' + id + '"]'; };
  var heads = function () { return page.$$eval('#m2-list .m2-group:not(.m2-bin):not(.m2-link-group)', function (l) { return l.map(function (x) { return x.getAttribute('data-group'); }); }); };
  var drawn = function (g, p) { return (p || page).$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (x) { return (x.getAttribute('data-group') || '') === g; }).map(function (x) { return x.getAttribute('data-stem'); }); }, g); };
  var undo = async function () { await page.mouse.click(800, 600); await page.keyboard.press(mod + '+z'); await settle(page, 3500); };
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

  // 1. reading
  await load(CASQ);
  ok('1. setup: the Website tab', (await tab()) === 'site', await tab());
  var hs = await heads();
  for (var w1 = 0; w1 < 10 && !(hs.indexOf('Empty') >= 0 && hs.indexOf('Empty') < hs.indexOf('Folder A')); w1++) { await settle(page, 1000); hs = await heads(); }   // the first drawing may come before places.tsv is read
  ok('1. Website: Empty, Folder A, Second (the file\'s order, the empty folder in its place)', hs.indexOf('Empty') >= 0 && hs.indexOf('Empty') < hs.indexOf('Folder A') && hs.indexOf('Folder A') < hs.indexOf('Second'), hs.join(' / '));
  var d = await drawn('Folder A');
  ok('1. Website: Folder A holds the public version, the CaSQ model, the SBGN-ML copy', d.join(',') === [PUB, CASQ, SB].join(','), d.join(','));
  d = await drawn('Second');
  ok('1. Website: Second holds the outside file', d.join(',') === OUT, d.join(','));
  await toTab('mine');
  d = await drawn('Folder A');
  ok('1. GitHub: cd, gm, c2 in Folder A', d.join(',') === [CD, GM, C2].join(','), d.join(','));
  ok('1. GitHub: Other drawn empty', !!(await page.$(H('Other'))), (await heads()).join(' / '));
  await toTab('site');

  // 2 to 4. the maps the build makes alone, moved in Website
  var three = [[CASQ, 'Second', WS, WA, 'the CaSQ model', '2'], [SB, 'Second', WS, WA, 'the SBGN-ML copy', '3'], [OUT, 'Folder A', WA, WS, 'the outside file', '4']];
  for (var i = 0; i < three.length; i++) {
    var t = three[i], g0 = at(G(t[0]));
    await toTab('site');
    await moveIn(t[0], t[1], t[5] + '. ' + t[4]);
    ok(t[5] + '. its website row in ' + t[1] + ', its github row unchanged', W(t[0]).folder === t[2] && at(G(t[0])) === g0, at(W(t[0])) + ' ' + at(G(t[0])));
    await undo();
    ok(t[5] + '. Cmd+Z: its website row back', W(t[0]).folder === t[3], at(W(t[0])));
    await moveIn(t[0], t[1], t[5] + '. again');
    await reload(t[0]); await toTab('site');
    d = await drawn(t[1]);
    ok(t[5] + '. after a reload: drawn in ' + t[1], d.indexOf(t[0]) >= 0 && W(t[0]).folder === t[2], d.join(','));
  }

  // 5. GitHub tab: CellDesigner and GraphML maps into Other, kept after a reload
  await toTab('mine');
  var w0 = at(W(CD));
  await moveIn(CD, 'Other', '5. the CellDesigner map');
  await moveIn(GM, 'Other', '5. the GraphML map');
  ok('5. both github rows in Other', G(CD).folder === FO && G(GM).folder === FO, at(G(CD)) + ' ' + at(G(GM)));
  ok('5. the CellDesigner map\'s website row unchanged', at(W(CD)) === w0, at(W(CD)));
  await reload(CD); await toTab('mine');
  d = await drawn('Other');
  ok('5. after a reload: both drawn in Other', d.indexOf(CD) >= 0 && d.indexOf(GM) >= 0, d.join(','));
  await moveIn(CD, 'Folder A', '5. the CellDesigner map back');
  await undo();
  ok('5. Cmd+Z: the CellDesigner map in Other again', G(CD).folder === FO, at(G(CD)));
  await moveIn(CD, 'Folder A', '5. the CellDesigner map back');
  await moveIn(GM, 'Folder A', '5. the GraphML map back');
  ok('5. both back in Folder A', G(CD).folder === FG && G(GM).folder === FG, at(G(CD)) + ' ' + at(G(GM)));

  // 6. Delete map on the SBGN-ML copy (Website) and on lp-c2 (GitHub), each undone
  await toTab('site');
  ok('6. Delete map on the SBGN-ML copy', await choose(R(SB), 'Delete map')); await settle(page, 4000);
  ok('6. its rows dated', !!W(SB).deleted && !!G(SB).deleted, at(W(SB)) + ' ' + at(G(SB)));
  await undo();
  ok('6. Cmd+Z: cleared', !W(SB).deleted && !G(SB).deleted, at(W(SB)) + ' ' + at(G(SB)));
  await toTab('mine');
  ok('6. Delete map on lp-c2', await choose(R(C2), 'Delete map')); await settle(page, 4000);
  ok('6. its github row dated', !!G(C2).deleted, at(G(C2)));
  await undo();
  ok('6. Cmd+Z: cleared', !G(C2).deleted, at(G(C2)));

  // 7. lp-gm moved to the website: its row at the end of the website's Folder A
  await toTab('mine');
  ok('7. Move to website on lp-gm', await choose(R(GM), 'Move to website')); await settle(page, 5000);
  var wg = W(GM), last = rows().rows.filter(function (r) { return r.space === 'website' && r.kind === 'map' && r.folder === WA && !r.deleted; }).sort(function (x, y) { return y.position - x.position; })[0];
  ok('7. its website row last in Folder A, its github row gone', wg.folder === WA && last && last.id === GM && !row('github', 'map', GM), D.files['places.tsv']);
  await undo(); await settle(page, 2000);
  ok('7. Cmd+Z: its website row gone, its github row back', !row('website', 'map', GM) && !!row('github', 'map', GM), D.files['places.tsv']);

  // 8. Second dragged above Folder A in the Website tab
  await toTab('site');
  var hb = await page.$(H('Second')), ha = await page.$(H('Folder A'));
  if (hb && ha) {
    await hb.scrollIntoViewIfNeeded();
    var bb = await hb.boundingBox(), ab = await ha.boundingBox();
    await page.mouse.move(bb.x + 40, bb.y + bb.height / 2); await page.mouse.down();
    await page.mouse.move(bb.x + 40, ab.y + 4, { steps: 12 }); await page.mouse.move(ab.x + 40, ab.y + 2, { steps: 4 }); await page.mouse.up(); await settle(page, 4000);
  }
  var ps = row('website', 'folder', WS) || {}, pa = row('website', 'folder', WA) || {};
  ok('8. Second before Folder A in the file', ps.position < pa.position, D.files['places.tsv']);
  await reload(OUT); await toTab('site');
  hs = await heads();
  ok('8. after a reload: Second drawn before Folder A', hs.indexOf('Second') >= 0 && hs.indexOf('Second') < hs.indexOf('Folder A'), hs.join(' / '));

  // 9. two browsers at once
  await toTab('mine');
  var page2 = await mk(); await reload(C2, page2); await toTab('mine', page2);
  var r9 = await Promise.all([clip.cutPaste(page, R(GM), 'Other', 6000), clip.cutPaste(page2, R(C2), 'Other', 6000)]);
  await settle(page, 4000);
  ok('9. both moves made', r9[0] === true && r9[1] === true, r9.join());
  ok('9. both in Other in the file', G(GM).folder === FO && G(C2).folder === FO, at(G(GM)) + ' ' + at(G(C2)));
  await page2.context().close();

  // 10. a move made offline
  await reload(CD); await toTab('mine');
  D.down = true; await page.context().setOffline(true);
  var before = D.files['places.tsv'];
  ok('10. offline: Cut lp-cd, Paste on Other', (await clip.cutPaste(page, R(CD), 'Other', 3000)) === true);
  d = await drawn('Other');
  ok('10. the list shows it, the file unchanged', d.indexOf(CD) >= 0 && D.files['places.tsv'] === before, d.join(','));
  D.down = false; await page.context().setOffline(false);
  for (var k = 0; k < 25 && G(CD).folder !== FO; k++) await settle(page, 2000);
  ok('10. back online: the file has it', G(CD).folder === FO, at(G(CD)));

  // 12. Deleted read from places.tsv's deleted column: kept after a reload, Restore, Delete forever (no page, no maps/deleted.json)
  await reload(CD); await toTab('mine');
  var bins = function () { return page.$$eval('#m2-list .m2-binned', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
  var binOpen = async function () { var h = await page.$('#m2-list .m2-bin.m2-shut'); if (h) { await h.click(); await settle(page, 400); } };
  ok('12. Delete map on lp-c2 and on the SBGN-ML copy', (await choose(R(C2), 'Delete map')) && (await toTab('site'), await choose(R(SB), 'Delete map'))); await settle(page, 4000);
  await reload(CD); await toTab('mine'); await binOpen();
  var bn = await bins();
  ok('12. after a reload: both in Deleted, from the file', !!G(C2).deleted && !!G(SB).deleted && bn.indexOf(C2) >= 0 && bn.indexOf(SB) >= 0 && !(await page.$(R(C2))), bn.join(','));
  ok('12. Restore on lp-c2', await choose('#m2-list .m2-binned[data-key~="' + C2 + '"]', 'Restore')); await settle(page, 3000);
  await reload(CD); await toTab('mine');
  ok('12. after a reload: lp-c2 listed again, its row clear', !G(C2).deleted && !!(await page.$(R(C2))), at(G(C2)));
  await binOpen();
  ok('12. Delete forever on the SBGN-ML copy', await choose('#m2-list .m2-binned[data-key~="' + SB + '"]', 'Delete forever')); await settle(page, 4000);
  ok('12. its rows say forever', G(SB).deleted === 'forever', at(G(SB)));
  await reload(CD); await toTab('mine'); await binOpen();
  var gone = (await bins()).indexOf(SB) < 0 && !(await page.$(R(SB)));
  await toTab('site');
  ok('12. after a reload: listed nowhere', gone && !(await page.$(R(SB))), (await bins()).join(','));

  // 11.
  ok('11. every write of places.tsv sound (' + writes + ' seen)', sound === 0 && writes > 5, sound + ' with problems');
  ok('11. no maps/groups.json or maps/deleted.json written', !oldWrites().length, oldWrites().join(', '));
  ok('11. no page given group:, order: or deleted:', !placeLines().length, placeLines().join(', '));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
