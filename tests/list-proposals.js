// The map list's proposals P1 to P4 (notes/list-review.md, Proposals). GitHub played by
// this script (the mock of tests/list-review-fixes.js): GitHub tab Folder A (lp-cd published, lp-gm), Folder A/Inner
// (lp-c2), Other (empty), Built; Website tab Empty, Folder A (public version, CaSQ model, SBGN-ML copy), Second (an
// outside file).
//   P4. Deleted: a map deleted, Deleted opened; its row has the ···, its menu Restore and Delete forever; the heading's ···
//       Delete all forever; Restore by the row's ··· clears the map's row.
//   P2. Copy link on one map's right-click: in GitHub and in Website, the address that opened in this browser lights that
//       map's row; none on several maps selected nor on a map in Deleted; a visitor's Copy link on a site map opens that
//       map in a fresh browser.
//   P1. Return after a press in the list: on the map shown its name field, also after a press on a folder's heading
//       (step 6: the keys act on the map shown, never a folder); a folder renamed by its menu, written to places.tsv and
//       undone by Cmd+Z; after a press on the map, or with two maps selected, no field; in Website on the public version
//       its name field.
//   P3. Make a copy on a folder's heading: GitHub, Folder A gives Folder A copy right after it (before Other), Folder A
//       copy/Inner, a copy of each of its three maps under its own name in the same place; Cmd+Z: the copies dated and the
//       folders gone; Cmd+Shift+Z: both back. Other (empty) twice: Other copy, Other copy 2; undone. Website, Second gives
//       Second copy holding a public copy of the outside file, no GitHub row of it; undone. A
//       visitor's copy of a site folder: a folder of their own with as many maps, undone.
//   Every write sound. No script error.
//   node tests/list-proposals.js [base address] [--local]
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
  var bare = { mapId: undefined, folderIds: undefined };
  var extra = [
    Object.assign({}, tCd, bare, { id: PUB, stem: PUB, title: 'List CD', topic: 'List CD', group: 'Folder A', tag: 'public', published: true, publicAt: c1, editPath: '', order: 1 }),
    Object.assign({}, tCq, bare, { id: CASQ, stem: CASQ, title: 'List CaSQ', topic: 'List CaSQ', group: 'CaSQ models', pageless: true, tag: undefined, order: 2 }),
    Object.assign({}, tSb, bare, { id: SB, stem: SB, title: 'List GM', topic: 'List GM', group: 'Folder A', pageless: true, editPath: 'maps/sbgn-ml/' + SB + '.sbgn', tag: undefined, order: 3 }),
    Object.assign({}, tSb, bare, { id: OUT, stem: OUT, title: 'List outside', topic: 'List outside', group: 'Second', pageless: true, editPath: 'test-maps/sbgn-ml/lp-out.sbgn', tag: undefined, order: 4 })];
  var mk = async function (visitor) {   // visitor: no token, the live site's own list
    var ctx = await b.newContext({ viewport: { width: 1500, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await ctx.newPage();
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
      if (rest === '/git/commits' && meth === 'POST') { var cd0 = JSON.parse(r.postData()), cs = crypto.createHash('sha1').update('g' + Object.keys(D.trees).length + cd0.message).digest('hex'); D.trees['c:' + cs] = { tree: D.trees[cd0.tree], message: cd0.message, parents: cd0.parents || [] }; return json(201, { sha: cs }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
        var cr = D.trees['c:' + JSON.parse(r.postData()).sha]; if (!cr) return json(422, { message: 'no commit' });
        if (cr.parents.length && cr.parents[0] !== head() && !JSON.parse(r.postData()).force) return json(422, { message: 'Update is not a fast forward' });   // as GitHub: the branch moved since the commit's parent was read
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

  var naming = function () { return page.evaluate(function () { return !!document.querySelector('#m2-list input'); }); };
  var esc = async function () { await page.keyboard.press('Escape'); await settle(page, 300); };
  await load(GM);
  await toTab('mine');

  var menuItems = async function (sel, p) { p = p || page; await p.click(sel, { button: 'right' }); await settle(p, 300); var r = await p.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); return box ? Array.prototype.map.call(box.querySelectorAll('button'), function (x) { return x.firstChild ? x.firstChild.textContent.trim() : ''; }) : []; }); await p.keyboard.press('Escape'); await settle(p, 200); return r; };
  var moreItems = async function (sel) { await page.click(sel); await settle(page, 400); var r = await page.evaluate(function () { var box = document.querySelector('.m2-cx[role="menu"]'); return box ? Array.prototype.map.call(box.querySelectorAll('button'), function (x) { return x.firstChild ? x.firstChild.textContent.trim() : ''; }) : []; }); return r; };
  var field = function () { return page.evaluate(function () { var f = document.querySelector('#m2-list input'); return !f ? '' : f.classList.contains('m2-map-edit') ? 'map:' + f.value : 'folder:' + f.value; }); };
  var readClip = function (p) { return (p || page).evaluate(function () { return navigator.clipboard.readText(); }); };
  var lit = function (p) { return (p || page).evaluate(function () { var r = document.querySelectorAll('#m2-list .m2-map.m2-on'); return r.length === 1 ? r[0].dataset.stem : ''; }); };
  var folderRow = function (space, name) { return rows().rows.filter(function (r) { return r.kind === 'folder' && r.space === space && r.name === name; }); };

  // P4.
  ok('P4. Delete map on List GM', await choose(R(GM), 'Delete map')); await settle(page, 3000);
  var binH = '#m2-list .m2-bin';
  if (await page.$eval(binH, function (x) { return x.classList.contains('m2-shut'); })) { await page.$eval(binH + ' .m2-gx', function (a) { a.click(); }); await settle(page, 800); }
  var binRow = '#m2-list .m2-map.m2-binned[data-key~="' + GM + '"]';
  ok('P4. its row in Deleted has the ···', !!(await page.$(binRow + ' .m2-more')));
  var it4 = await moreItems(binRow + ' .m2-more');
  ok('P4. the row\'s ···: Restore, Delete forever', JSON.stringify(it4) === '["Restore","Delete forever"]', JSON.stringify(it4));
  await esc();
  var ih4 = await moreItems(binH + ' > .m2-more');
  ok('P4. the heading\'s ···: Delete all forever', JSON.stringify(ih4) === '["Delete all forever"]', JSON.stringify(ih4));
  await esc();
  await page.waitForTimeout(400);   // time must pass: a ··· clicked again within 400 ms of its menu closing stays shut (atlas-app.html, the row's ···)
  await moreItems(binRow + ' .m2-more'); await clip.pick(page, 'Restore'); await settle(page, 3500);
  ok('P4. Restore by the row\'s ···: the map back', !G(GM).deleted && !!(await page.$(R(GM))), at(G(GM)));

  // P2.
  var linkOf = async function (sel, p) { p = p || page; await p.click(sel, { button: 'right' }); await settle(p, 300); var r = await clip.pick(p, 'Copy link'); await settle(p, 400); return r === true ? readClip(p) : ''; };
  var l2 = await linkOf(R(GM));
  ok('P2. GitHub: Copy link on List GM', l2.indexOf(base.replace(/\/$/, '') + '/#') === 0 || l2.indexOf(base + '#') === 0, l2);
  await reload(l2.split('#')[1]);
  ok('P2. GitHub: its address lights List GM', (await lit()) === GM, await lit());
  await toTab('site');
  var l2w = await linkOf(R(PUB));
  ok('P2. Website: Copy link on the public version', /#./.test(l2w), l2w);
  await reload(l2w.split('#')[1]);
  await toTab('site');
  ok('P2. Website: its address lights the public version', (await lit()) === PUB, await lit() + ' ' + l2w);
  await toTab('mine');
  await page.click(R(CD) + ' .m2-name'); await settle(page, 1500); await esc();
  await page.click(R(GM), { modifiers: [mod] }); await settle(page, 400);
  var sev = await menuItems(R(GM));
  ok('P2. two maps selected: no Copy link', sev.length > 0 && sev.indexOf('Copy link') < 0, JSON.stringify(sev));
  await page.click(R(GM) + ' .m2-name'); await settle(page, 1500); await esc();

  // P1.
  await settle(page, 3200);
  await page.click(R(GM) + ' .m2-fx'); await settle(page, 600); await esc();
  await page.keyboard.press('Enter'); await settle(page, 600);
  ok('P1. Return after a press on the map shown: its name field', (await field()) === 'map:List GM', await field());
  await esc();
  await settle(page, 3200);
  await page.click(H('Other')); await settle(page, 500);
  await page.keyboard.press('Enter'); await settle(page, 600);
  ok('P1. Return after a press on a heading: the map shown\'s name field, not the folder\'s', (await field()) === 'map:List GM', await field());
  await esc();
  await page.click(H('Other'), { button: 'right' }); await settle(page, 300);
  await page.evaluate(function () { Array.prototype.filter.call(document.querySelectorAll('.m2-cx[role="menu"] button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === 'Rename folder'; })[0].click(); }); await settle(page, 600);
  ok('P1. Rename folder on its menu: the folder\'s name field', (await field()) === 'folder:Other', await field());
  await page.keyboard.press(mod + '+a'); await page.keyboard.type('Other named'); await page.keyboard.press('Enter'); await settle(page, 3000);
  var nameOf = function (fid) { var f = rows().rows.filter(function (r) { return r.kind === 'folder' && r.id === fid; })[0]; return f ? f.name : ''; };
  ok('P1. the name written to places.tsv', nameOf(FO) === 'Other named', nameOf(FO));
  await undo();
  ok('P1. Cmd+Z: Other again', nameOf(FO) === 'Other', nameOf(FO));
  await page.click(R(CD) + ' .m2-name'); await settle(page, 1500);
  await page.keyboard.press('Enter'); await settle(page, 600);
  ok('P1. another map chosen: Return renames that map', (await field()) === 'map:List CD', await field());
  await esc();
  await page.mouse.click(900, 400); await settle(page, 500);
  await page.keyboard.press('Enter'); await settle(page, 600);
  ok('P1. after a press on the map: no field', !(await field()), await field());
  await page.click(R(GM), { modifiers: [mod] }); await settle(page, 400);
  await page.keyboard.press('Enter'); await settle(page, 600);
  ok('P1. two maps selected: no field', !(await field()), await field());
  await esc();
  await toTab('site');
  await page.click(R(PUB) + ' .m2-fx'); await settle(page, 1500); await esc();
  await page.keyboard.press('Enter'); await settle(page, 600);
  ok('P1. Website: Return on the public version: its name field', /^map:/.test(await field()), await field());
  await esc();
  await toTab('mine');

  // P3.
  var titled = function (t) { return Object.keys(D.files).filter(function (p) { return /^maps\/[^/]+\.md$/.test(p) && D.files[p].indexOf('title: "' + t + '"') >= 0; }).map(function (p) { return p.replace(/^maps\/|\.md$/g, ''); }); };
  var was3 = { cd: titled('List CD'), gm: titled('List GM'), c2: titled('List C2') };
  var newOf = function (k, t) { return titled(t).filter(function (x) { return was3[k].indexOf(x) < 0; }); };
  var pathOf = function (space, id) { var t = PL.tree(rows().rows, space); var m = t.maps.filter(function (x) { return x.id === id; })[0]; return m ? m.path : null; };
  ok('P3. Make a copy on Folder A', await choose(H('Folder A'), 'Make a copy')); await settle(page, 12000);
  var n3 = { cd: newOf('cd', 'List CD'), gm: newOf('gm', 'List GM'), c2: newOf('c2', 'List C2') };
  ok('P3. one copy of each map, under its own name', n3.cd.length === 1 && n3.gm.length === 1 && n3.c2.length === 1, JSON.stringify(n3));
  ok('P3. in Folder A copy and Folder A copy/Inner', pathOf('github', n3.cd[0]) === 'Folder A copy' && pathOf('github', n3.gm[0]) === 'Folder A copy' && pathOf('github', n3.c2[0]) === 'Folder A copy/Inner', [pathOf('github', n3.cd[0]), pathOf('github', n3.gm[0]), pathOf('github', n3.c2[0])].join(' | '));
  var hd = await heads();
  ok('P3. Folder A copy right after Folder A, before Other', hd.indexOf('Folder A copy') > hd.indexOf('Folder A/Inner') && hd.indexOf('Folder A copy') < hd.indexOf('Other') && hd.indexOf('Folder A copy/Inner') > hd.indexOf('Folder A copy'), JSON.stringify(hd));
  var ord = PL.tree(rows().rows, 'github').maps.filter(function (x) { return x.path === 'Folder A copy'; }).map(function (x) { return x.id; });
  ok('P3. the copies in the original\'s order', ord.join() === [n3.cd[0], n3.gm[0]].join(), ord.join());
  await undo(); await settle(page, 2000);
  ok('P3. Cmd+Z: the copies in Deleted, the folders gone', /\d/.test(G(n3.cd[0]).deleted || '') && /\d/.test(G(n3.c2[0]).deleted || '') && (await heads()).indexOf('Folder A copy') < 0, at(G(n3.cd[0])) + ' ' + JSON.stringify(await heads()));
  await page.keyboard.press(mod + '+Shift+z'); await settle(page, 6000);
  ok('P3. Cmd+Shift+Z: both back', !G(n3.cd[0]).deleted && !G(n3.c2[0]).deleted && (await heads()).indexOf('Folder A copy/Inner') >= 0, at(G(n3.cd[0])) + ' ' + JSON.stringify(await heads()));
  await undo(); await settle(page, 2000);
  ok('P3. Make a copy on Other (empty)', await choose(H('Other'), 'Make a copy')); await settle(page, 2000);
  ok('P3. Make a copy on Other again', await choose(H('Other'), 'Make a copy')); await settle(page, 2000);
  ok('P3. Other copy and Other copy 2, in the file', folderRow('github', 'Other copy').length === 1 && folderRow('github', 'Other copy 2').length === 1 && (await heads()).indexOf('Other copy 2') >= 0, JSON.stringify(await heads()));
  await undo(); await undo();
  ok('P3. Cmd+Z twice: both gone', (await heads()).indexOf('Other copy') < 0 && (await heads()).indexOf('Other copy 2') < 0, JSON.stringify(await heads()));
  await toTab('site');
  var wasOut = titled('Copy of List outside');
  ok('P3. Website: Make a copy on Second', await choose(H('Second'), 'Make a copy')); await settle(page, 8000);
  var w3 = titled('Copy of List outside').filter(function (x) { return wasOut.indexOf(x) < 0; });
  var pg3 = w3.length === 1 ? D.files['maps/' + w3[0] + '.md'] : '';
  ok('P3. Website: Second copy holds a public copy of the outside file', w3.length === 1 && pathOf('website', w3[0]) === 'Second copy' && /\npublished: "live"/.test(pg3), JSON.stringify(w3) + ' ' + pathOf('website', w3[0] || ''));
  ok('P3. Website: no GitHub row of it', w3.length === 1 && !G(w3[0]).id, JSON.stringify(G(w3[0] || '')));
  ok('P3. Website: no GitHub folder Second copy', !folderRow('github', 'Second copy').length);
  await undo(); await settle(page, 2000);
  ok('P3. Website: Cmd+Z, the copy in Deleted and Second copy gone', w3.length === 1 && /\d/.test(W(w3[0]).deleted || '') && (await heads()).indexOf('Second copy') < 0, JSON.stringify(await heads()));
  ok('every write sound', !sound, sound + ' of ' + writes);
  await toTab('mine');

  // visitor: P2 and P3
  var vp = await mk(true);
  await settle(vp, 5000); if (!(await vp.$('#m2-list .m2-map:visible'))) await vp.click('.m2-ri[data-win="list"]'); await vp.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); await settle(vp, 1000);
  var vrow = await vp.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.map(function (x) { return [x.dataset.stem, x.getAttribute('data-group') || '']; }); });
  var vlast = vrow[vrow.length - 1];
  var vl = await linkOf(R(vlast[0]), vp);
  var fresh = await mk(true); await fresh.goto('about:blank'); await fresh.goto(await mapAddr.url(vl), { waitUntil: 'load' }); await settle(fresh, 6000);
  if (!(await fresh.$('#m2-list .m2-map:visible'))) await fresh.click('.m2-ri[data-win="list"]').catch(function () {});
  await settle(fresh, 1000);
  ok('P2. a visitor\'s Copy link opens that map in a fresh browser', (await lit(fresh)) === vlast[0], vl + ' -> ' + (await lit(fresh)));
  var vcount = {}; vrow.forEach(function (r) { vcount[r[1]] = (vcount[r[1]] || 0) + 1; });
  var vg = Object.keys(vcount).filter(function (g) { return g && g.indexOf('/') < 0 && g !== 'Tests'; }).sort(function (a, c) { return vcount[a] - vcount[c]; })[0];
  ok('P3. a visitor: Make a copy on ' + vg + ' (' + vcount[vg] + ' maps)', await choose(H(vg), 'Make a copy', vp)); await settle(vp, 6000 + 3000 * vcount[vg]);
  var vin = await vp.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (x) { return (x.getAttribute('data-group') || '') === g; }).length; }, vg + ' copy');
  ok('P3. a visitor: ' + vg + ' copy with as many maps', vin === vcount[vg], vin + ' of ' + vcount[vg]);
  await vp.mouse.click(800, 600); await vp.keyboard.press(mod + '+z'); await settle(vp, 4000);
  var vgone = await vp.$$eval('#m2-list .m2-group:not(.m2-bin)', function (l, g) { return l.some(function (x) { return x.getAttribute('data-group') === g; }); }, vg + ' copy');
  ok('P3. a visitor: Cmd+Z, the folder gone', !vgone);
  await vp.keyboard.press(mod + '+Shift+z'); await settle(vp, 4000);
  var vback = await vp.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (x) { return (x.getAttribute('data-group') || '') === g; }).length; }, vg + ' copy');
  ok('P3. a visitor: Cmd+Shift+Z, the folder and its copies back', vback === vcount[vg], vback + ' of ' + vcount[vg]);

  ok('no script error', !errs.length, errs.join(' / '));
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
