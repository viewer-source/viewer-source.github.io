// New folder from anywhere in the list: on every right-click of it but Deleted's, in both tabs. GitHub played by this script, as tests/website-delete-next.js:
// two published maps in the folder Folder A (Website rows A and B, numbers 1 and 2) and a third working map there, not
// published (GitHub only, number 3).
//   1. New folder on the right-click of the empty space, a heading and a row, in both tabs (New folder inside on a
//      heading too); not in Deleted (its heading, a map in it).
//   2. GitHub tab, New folder on a map row: the field at the bottom of the top level, in sight; named GH new, written
//      last of maps/groups.json's groups; Cmd+Z: gone from the list and the file; Cmd+Shift+Z: back.
//   3. Website tab, New folder on the empty space: the field at the bottom; named Web new: its heading last, No maps yet,
//      written to groups.json's web (not its groups), no map's page written; not in the GitHub tab.
//   4. Row B cut and pasted into Web new: its working map's page says group Web new, its number above every other; the
//      row under Web new, still the last folder.
//   5. Cmd+Z: B back in Folder A, Web new empty again; Cmd+Z: Web new gone from the list and from groups.json's web.
//   6. New folder inside on Folder A in the Website tab, named Inner: Folder A/Inner first inside it, in web.
//   7. Delete folder on the empty Folder A/Inner: gone, out of web; Cmd+Z: back.
//   No script error.
//   node tests/new-folder-anywhere.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page (the page's changes since REV,
// default HEAD), as tests/website-delete-next.js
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
var W = ['nfa-a', 'nfa-b', 'nfa-c'], P = ['nfa-pub-a', 'nfa-pub-b'], N = ['New folder A', 'New folder B', 'New folder C'], O = [1, 2, 3];
var page0 = function (i, extra) { return '---\ntitle: "' + N[i] + '"\ntopic: "' + N[i] + '"\ngroup: "Folder A"\norder: ' + O[i] + '\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {} };
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  var start = function () {
    D.files = {}; W.forEach(function (id) { D.files['maps/' + id + '.xml'] = text; });
    var c0 = commit('start');
    W.forEach(function (id, i) { D.files['maps/' + id + '.md'] = page0(i, i < 2 ? 'public: "' + P[i] + '"\npublished: "' + c0 + '"\n' : ''); });
    return commit('publish');
  };
  var c1 = start(), head = function () { return D.commits[D.commits.length - 1]; };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var extra = P.map(function (p, i) { return Object.assign({}, tpl, { id: p, title: N[i], topic: N[i], group: 'Folder A', tag: 'public', published: true, publicAt: c1, editPath: '', order: O[i], mapId: undefined, mapVersion: undefined, mapVersions: undefined }); });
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
  var load = async function (h) { start(); await page.evaluate(function () { localStorage.removeItem('atlas-bin-pending'); localStorage.removeItem('atlas-gh-groups'); }).catch(function () {}); await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await settle(page, 6000); if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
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
  var R = function (id) { return '#m2-list .m2-map:not(.m2-binned)[data-id="' + id + '"]'; };
  var heads = function () { return page.$$eval('#m2-list .m2-group:not(.m2-bin):not(.m2-link-group), #m2-list input.m2-group-edit', function (l) { return l.map(function (x) { return x.tagName === 'INPUT' ? '[' + x.value + ']' : x.getAttribute('data-group'); }); }); };
  var topHeads = async function () { return (await heads()).filter(function (h) { return h.indexOf('/') < 0; }); };
  var field = function () { return page.evaluate(function () { var f = document.querySelector('#m2-list input.m2-group-edit'), box = document.getElementById('m2-list'); if (!f) return null; var r = f.getBoundingClientRect(), q = box.getBoundingClientRect(); return { value: f.value, seen: r.top >= q.top - 1 && r.bottom <= q.bottom + 1 }; }); };
  var gj = function () { try { return JSON.parse(D.files['maps/groups.json'] || '{}'); } catch (e) { return {}; } };
  var mdOf = function (i) { return D.files['maps/' + W[i] + '.md'] || ''; };
  var orderOf = function (i) { var x = mdOf(i).match(/\norder: (-?\d+)/); return x ? +x[1] : null; };
  var undo = async function (redo) { await page.mouse.click(800, 600); await page.keyboard.press(mod + (redo ? '+Shift+z' : '+z')); await settle(page, 3000); };
  var has = function (l, k) { return !!l && l.indexOf(k) >= 0; };

  // 1. the menus
  await load(P[0]);
  ok('setup: the Website tab, Folder A with rows A and B', (await tab()) === 'site' && !!(await page.$(H('Folder A'))) && !!(await page.$(R(P[0]))) && !!(await page.$(R(P[1]))), await tab());
  var m = await menuOf('');
  ok('1. Website, the empty space: New folder', has(m, 'New folder'), String(m));
  m = await menuOf(H('Folder A'));
  ok('1. Website, a heading: New folder and New folder inside', has(m, 'New folder') && has(m, 'New folder inside'), String(m));
  m = await menuOf(R(P[0]));
  ok('1. Website, a row: New folder', has(m, 'New folder'), String(m));
  await toTab('mine');
  m = await menuOf('');
  ok('1. GitHub, the empty space: New folder', has(m, 'New folder'), String(m));
  m = await menuOf(H('Folder A'));
  ok('1. GitHub, a heading: New folder and New folder inside', has(m, 'New folder') && has(m, 'New folder inside'), String(m));
  m = await menuOf(R(W[2]));
  ok('1. GitHub, a row: New folder', has(m, 'New folder'), String(m));
  ok('1. setup: Delete map on C', await choose(R(W[2]), 'Delete map')); await settle(page, 5000);
  var bh = await page.$('#m2-list .m2-group.m2-bin');
  if (bh && await bh.evaluate(function (x) { return x.classList.contains('m2-shut'); })) { var ar = await bh.$('.m2-gx'); await (ar || bh).click(); await settle(page, 500); }
  m = await menuOf('#m2-list .m2-group.m2-bin');
  ok('1. Deleted\'s heading: no New folder', !!m && !has(m, 'New folder'), String(m));
  m = await menuOf('#m2-list .m2-map.m2-binned[data-id="' + W[2] + '"]');
  ok('1. a map in Deleted: no New folder', !!m && !has(m, 'New folder'), String(m));
  ok('1. setup: C restored', await choose('#m2-list .m2-map.m2-binned[data-id="' + W[2] + '"]', 'Restore')); await settle(page, 5000);

  // 2. GitHub tab, from a map row
  await load(W[2]); await toTab('mine');
  ok('2. New folder on C\'s row', await choose(R(W[2]), 'New folder'));
  var f = await field(), th = await topHeads();
  ok('2. the field, at the bottom of the top level, in sight', !!f && f.value === 'New folder' && f.seen && th[th.length - 1] === '[New folder]', JSON.stringify(f) + ' ' + th.join(' / '));
  await page.keyboard.type('GH new'); await page.keyboard.press('Enter'); await settle(page, 4000);
  th = await topHeads();
  var gs = gj().groups || [];
  ok('2. GH new the last folder', th[th.length - 1] === 'GH new', th.join(' / '));
  ok('2. groups.json: GH new last of groups', gs[gs.length - 1] === 'GH new' && !has(gj().web, 'GH new'), JSON.stringify(gj()));
  await undo();
  ok('2. Cmd+Z: GH new gone from the list and groups.json', !(await page.$(H('GH new'))) && !has(gj().groups, 'GH new'), JSON.stringify(gj()));
  await undo(true);
  ok('2. Cmd+Shift+Z: GH new back, last', !!(await page.$(H('GH new'))) && has(gj().groups, 'GH new'), JSON.stringify(gj()));

  // 3. Website tab, from the empty space
  await load(P[0]);
  var mds = W.map(function (id, i) { return mdOf(i); }).join('\n');
  ok('3. New folder on the empty space', await choose('', 'New folder'));
  f = await field(); th = await topHeads();
  ok('3. the field, at the bottom of the top level, in sight', !!f && f.value === 'New folder' && f.seen && th[th.length - 1] === '[New folder]', JSON.stringify(f) + ' ' + th.join(' / '));
  await page.keyboard.type('Web new'); await page.keyboard.press('Enter'); await settle(page, 4000);
  th = await topHeads();
  ok('3. Web new the last folder of the Website tab, No maps yet', th[th.length - 1] === 'Web new' && !!(await page.$('#m2-list .m2-empty[data-group="Web new"]')), th.join(' / '));
  ok('3. groups.json: Web new in web, not in groups', has(gj().web, 'Web new') && !has(gj().groups, 'Web new'), JSON.stringify(gj()));
  ok('3. no map\'s page written', W.map(function (id, i) { return mdOf(i); }).join('\n') === mds);
  await toTab('mine');
  ok('3. not in the GitHub tab', !(await page.$(H('Web new'))), (await heads()).join(' / '));
  await toTab('site');
  ok('3. back in Website: Web new there', !!(await page.$(H('Web new'))), (await heads()).join(' / '));

  // 4. B cut and pasted into Web new
  ok('4. Cut B, Paste on Web new', (await clip.cutPaste(page, R(P[1]), 'Web new', 6000)) === true);
  ok('4. B\'s page: group Web new, its number above every other', /\ngroup: "Web new"/.test(mdOf(1)) && orderOf(1) > 3, mdOf(1));
  var bg = await page.evaluate(function (id) { var r = document.querySelector('#m2-list .m2-map:not(.m2-binned)[data-id="' + id + '"]'); return r ? r.getAttribute('data-group') : null; }, P[1]);
  th = await topHeads();
  ok('4. the row under Web new, still the last folder', bg === 'Web new' && th[th.length - 1] === 'Web new', bg + ' ' + th.join(' / '));

  // 5. undo
  await undo();
  ok('5. Cmd+Z: B back in Folder A', /\ngroup: "Folder A"/.test(mdOf(1)), mdOf(1));
  ok('5. Web new empty again', !!(await page.$(H('Web new'))) && !!(await page.$('#m2-list .m2-empty[data-group="Web new"]')), (await heads()).join(' / '));
  await undo();
  ok('5. Cmd+Z: Web new gone from the list and web', !(await page.$(H('Web new'))) && !has(gj().web, 'Web new'), JSON.stringify(gj()));

  // 6. New folder inside in Website
  ok('6. New folder inside on Folder A', await choose(H('Folder A'), 'New folder inside'));
  f = await field();
  ok('6. the field open', !!f && f.value === 'New folder', JSON.stringify(f));
  await page.keyboard.type('Inner'); await page.keyboard.press('Enter'); await settle(page, 4000);
  var hs = await heads();
  ok('6. Folder A/Inner first inside Folder A', hs.indexOf('Folder A/Inner') === hs.indexOf('Folder A') + 1, hs.join(' / '));
  ok('6. in web', has(gj().web, 'Folder A/Inner'), JSON.stringify(gj()));

  // 7. Delete folder on it
  ok('7. Delete folder on Folder A/Inner', await choose(H('Folder A/Inner'), 'Delete folder')); await settle(page, 4000);
  ok('7. gone, out of web', !(await page.$(H('Folder A/Inner'))) && !has(gj().web, 'Folder A/Inner'), JSON.stringify(gj()));
  await undo();
  ok('7. Cmd+Z: back', !!(await page.$(H('Folder A/Inner'))) && has(gj().web, 'Folder A/Inner'), JSON.stringify(gj()));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
