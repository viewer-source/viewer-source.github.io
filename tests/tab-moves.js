// Moving a map, several selected maps or a folder between the list's two tabs (own.js tabMove, book/website-editing.md):
// Move to website and Move to GitHub in the right-click menu. GitHub played by this script (its rows and pages kept in
// memory), so nothing real is written.
//   1. GitHub: Move to website on a map asks once, naming the ID's address; answered no, nothing changes; yes: one commit
//      of places.tsv and the page (public:, published: live), one row, in Website, in the folder of the same name at its
//      end; the list stays in GitHub without the row, the Website tab has it, its address the same ID; Cmd+Z puts tab,
//      folder and place back, Cmd+Shift+Z moves it again.
//   2. Website: Move to GitHub asks nothing; the row goes at once though the build still lists the map; undo.
//   3. Several selected maps, in both tabs (Cmd with a click), one commit, one undo.
//   4. A folder with a folder inside and an empty one: all it holds, one commit; its ID kept; joins the folder of its name
//      when there is one; the row a map in Website still had in GitHub goes too; one undo gives the same file back.
//   5. The commit refused once (another write came first): written again. Refused for good: the list as before, said.
//   6. No Publish, Unpublish or Publish this version in any menu; no Move item on a map the build makes alone; the hidden
//      Tests rows never touched.
//   7. Cut and Paste across the tabs: two maps pasted on a Website folder ask once (no: still cut), one commit, in their
//      order at its end; a Website map pasted in GitHub asks nothing; a folder goes into the folder it is pasted on with
//      its ID; a name taken there becomes "<name> (1)", undone too. Copy and Paste across makes a map of its own, its own
//      ID, public in Website (asked), private in GitHub (not asked), the original where it was.
//   8. Dragged onto the other tab: under half a second nothing opens; held, the tab opens, still dragged; dropped between two
//      maps it lands there, on a folder in it, at its end; released on the tab itself as by the menu; Escape, a drop outside
//      the list, a no and the first tab held again leave everything as it was, the first tab open; a folder between two
//      folders; several selected maps; the map shown stays shown; one undo each.
//   9. A first move refused for good, then made again: the page gets its ID; a selection held over the
//      other tab and back, or left by Escape there, is still the selection; the menu's move beside a map of the same name
//      gives "<name> (1)"; two moves made offline, one undone, the page loaded again: the list as after them, then sent;
//      a style of one list: a folder renamed and a map dragged keep one row a map, those on the website with the folder.
//   node tests/tab-moves.js [base address] [--local]
var settle = require('./lib/settle.js'), clip = require('./lib/clip.js'), PL = require('../places.js');
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process');
var Q = '?style=site-and-my-maps', base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
// tm-a, tm-b, tm-c, tm-d in GitHub (a, b, c in Alpha, d in Alpha/Inner), tm-w1 and tm-w2 in Website (Alpha there), tm-w1
// with a row in GitHub's Alpha too, as an earlier viewer kept it
var IDS = { 'tm-a': 'tma2d0', 'tm-b': 'tmb2d0', 'tm-c': 'tmc2d0', 'tm-d': 'tmd2d0', 'tm-w1': 'tmw1d0', 'tm-w2': 'tmw2d0' }, NAME = function (id) { return 'Move ' + id.slice(3).toUpperCase(); };
var LIVE = ['tm-w1', 'tm-w2'], GA = 'ga2d00', GI = 'gb2d00', GE = 'gc2d00', GZ = 'gz2d00', WA = 'wa2d00', WB = 'wb2d00';
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, mod = process.platform === 'darwin' ? 'Meta' : 'Control', asked = [], answer = true;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + (typeof more === 'string' ? more : JSON.stringify(more)) : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {}, trees: [] }, git = require('./lib/git-data.js')(D);
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  var row = function (kind, id, space, folder, position, name) { return { kind: kind, id: id, space: space, folder: folder, position: position, name: name }; };
  var start = function () {
    D.files = {}; D.refuse = 0; D.trees.length = 0;
    Object.keys(IDS).forEach(function (id) {
      D.files['maps/' + id + '.xml'] = text;
      D.files['maps/' + id + '.md'] = '---\ntitle: "' + NAME(id) + '"\ntopic: "' + NAME(id) + '"\nmap-id: "' + IDS[id] + '"\n' + (LIVE.indexOf(id) >= 0 ? 'public: "' + id + '-pub"\npublished: "live"\n' : '') + '---\nText.\n';
    });
    D.files['places.tsv'] = PL.write([
      row('folder', GA, 'github', '', 1, 'Alpha'), row('map', 'tm-a', 'github', GA, 1, 'A'), row('map', 'tm-w1', 'github', GA, 2, 'W1'), row('map', 'tm-b', 'github', GA, 3, 'B'), row('map', 'tm-c', 'github', GA, 4, 'C'),
      row('folder', GI, 'github', GA, 1, 'Inner'), row('map', 'tm-d', 'github', GI, 1, 'D'), row('folder', GE, 'github', GA, 2, 'Empty'), row('folder', GZ, 'github', '', 2, 'Zeta'),
      row('folder', WA, 'website', '', 1, 'Alpha'), row('map', 'tm-w2', 'website', WA, 1, 'W2'), row('map', 'tm-w1', 'website', WA, 2, 'W1'),
      row('folder', WB, 'website', '', 2, 'Web only'), row('folder', 'gt2d00', 'github', '', 3, 'Tests'), row('map', 'test-srebp-sbgn', 'github', 'gt2d00', 1, 'Hidden'), row('folder', 'wt2d00', 'website', '', 3, 'Tests'), row('map', 'test-srebp-sbgn', 'website', 'wt2d00', 1, 'Hidden')]);
    commit('start');
  };
  start();
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var extra = LIVE.map(function (id) { return Object.assign({}, tpl, { id: id + '-pub', stem: id + '-pub', title: NAME(id), topic: NAME(id), group: 'Alpha', tag: 'public', published: true, publicAt: 'live', editPath: '', mapId: IDS[id] }); });
  var ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { asked.push(d.message()); (answer ? d.accept() : d.dismiss()).catch(function () {}); });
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
    var rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (/\.github\.io$/.test(m[1])) return json(404, { message: 'Not Found' });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: D.commits[D.commits.length - 1] } });
    var g = git(rest, meth, r.postData()); if (g) return json(g[0], g[1]);
    var F = ref === 'main' ? D.files : D.at[ref]; if (!F) return json(404, { message: 'No commit found' });
    if (rest === '/contents/maps') return json(200, Object.keys(F).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
    var cf = rest.match(/^\/contents\/(.+)$/), p = cf && decodeURIComponent(cf[1]);
    if (cf && meth === 'PUT') {
      var d = JSON.parse(r.postData()); if (D.files[p] != null && d.sha !== gitSha(D.files[p])) return json(409, { message: 'sha does not match' });
      D.files[p] = Buffer.from(d.content, 'base64').toString('utf8'); commit(d.message); return json(200, { content: { sha: gitSha(D.files[p]) } });
    }
    if (!cf || F[p] == null) return json(404, { message: 'Not Found' });
    if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: F[p] });
    return json(200, { sha: gitSha(F[p]), content: Buffer.from(F[p]).toString('base64') });
  });
  await page.goto(base + Q, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-info-side', 'right'); });
  var load = async function (h, change, q) {   // change: made to the files first; q: another style
    start(); if (change) { change(); commit('changed'); } asked = []; answer = true;
    await page.evaluate(function () { ['atlas-bin-pending', 'atlas-gh-groups', 'atlas-places', 'atlas-space-last'].forEach(function (k) { localStorage.removeItem(k); }); Object.keys(localStorage).forEach(function (k) { if (/^atlas-page-sent/.test(k)) localStorage.removeItem(k); }); sessionStorage.clear(); }).catch(function () {});
    await page.goto('about:blank'); await page.goto(base + (q || Q) + '#' + h, { waitUntil: 'load' }); await settle(page, 6000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
  };
  var tab = function () { return page.evaluate(function () { var t = document.querySelector('.m2-space-sw [aria-pressed="true"]'); return t ? t.getAttribute('data-space') : ''; }); };
  var toTab = async function (s) { if ((await tab()) !== s) { await page.click('.m2-space-sw [data-space="' + s + '"]'); await settle(page, 2000); } };
  var R = function (id) { return '#m2-list .m2-map:not(.m2-binned)[data-key~="' + id + '"]'; }, H = clip.headSel;
  var menu = async function (sel) {
    for (var i = 0; ; i++) try { await page.locator(sel).scrollIntoViewIfNeeded(); break; } catch (e) { if (i > 2 || !/not attached/.test(e.message)) throw e; await settle(page, 300); }   // the list drawn again as its pending work ends: the row found anew
    await page.click(sel, { button: 'right' }); await settle(page, 300); return page.$$eval('.m2-cx[role="menu"] > button', function (l) { return l.map(function (x) { return x.firstChild ? x.firstChild.textContent.trim() : ''; }); }); };
  var labels = async function (sel) { var l = await menu(sel); await page.keyboard.press('Escape'); await settle(page, 200); return l; };
  var choose = async function (sel, item) { await menu(sel); var r = await clip.pick(page, item); await settle(page, 3000); return r === true; };
  var undo = async function () { await page.keyboard.press(mod + '+z'); await settle(page, 3000); }, redo = async function () { await page.keyboard.press(mod + '+Shift+z'); await settle(page, 3000); };
  var drawn = function (g) { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (x) { return (x.getAttribute('data-group') || '') === g; }).map(function (x) { return x.getAttribute('data-stem'); }).join(); }, g); };
  var rows = function (id) { return PL.parse(D.files['places.tsv']).rows.filter(function (r) { return r.id === id; }); };
  var at = function (id) { return rows(id).map(function (r) { return r.space + ':' + r.folder; }).join(); };   // where its rows are
  var line = function (id, k) { var x = D.files['maps/' + id + '.md'].match(new RegExp('^' + k + ': *"?([^"\\n]*)"?$', 'm')); return x ? x[1] : null; };
  var bare = function () { return Object.keys(IDS).map(function (id) { return D.files['maps/' + id + '.md'].replace(/^written:.*\n/m, ''); }).join('') + D.files['places.tsv'].split('\n').sort().join('\n'); };   // the pages and rows, the writes' times aside
  var hash = function () { return page.evaluate(function () { return location.hash.slice(1); }); };
  var OLD = function (l) { return !l.some(function (x) { return /publish/i.test(x); }); };

  // 1. one map to the website and back by undo
  await load(IDS['tm-b']);
  ok('1. setup: the GitHub tab, A, B, C in Alpha', (await tab()) === 'mine' && (await drawn('Alpha')) === 'tm-a,tm-b,tm-c', await drawn('Alpha'));
  var m1 = await labels(R('tm-b'));
  ok('1. Move to website in its menu, Move to GitHub not', m1.indexOf('Move to website') >= 0 && m1.indexOf('Move to GitHub') < 0 && OLD(m1), m1);
  var was = bare(); answer = false;
  await choose(R('tm-b'), 'Move to website');
  ok('1. asked once, naming the address', asked.length === 1 && /^Anyone can see and download this map on your website, at \S+#tmb2d0, in a minute or two\.$/.test(asked[0]), asked);
  ok('1. answered no: nothing changed', D.trees.length === 0 && bare() === was);
  answer = true; asked = [];
  await choose(R('tm-b'), 'Move to website');
  ok('1. one commit of its page and places.tsv', D.trees.length === 1 && D.trees[0].paths.sort().join() === 'maps/tm-b.md,places.tsv', D.trees);
  ok('1. public and live, the ID kept', !!line('tm-b', 'public') && line('tm-b', 'published') === 'live' && line('tm-b', 'map-id') === IDS['tm-b'], D.files['maps/tm-b.md']);
  ok('1. one row, in Website\'s Alpha at its end', at('tm-b') === 'website:' + WA && rows('tm-b')[0].position === 3, rows('tm-b'));
  ok('1. the list stays in GitHub, the row gone', (await tab()) === 'mine' && (await drawn('Alpha')) === 'tm-a,tm-c', (await tab()) + ' ' + await drawn('Alpha'));
  ok('1. the map stays shown, its address the ID', (await hash()) === IDS['tm-b'], await hash());
  await toTab('site');
  ok('1. Website: after W2 and W1', (await drawn('Alpha')) === 'tm-w2-pub,tm-w1-pub,' + line('tm-b', 'public'), await drawn('Alpha'));
  ok('1. the Website tab opens on it', (await hash()) === IDS['tm-b'], await hash());
  await undo();
  ok('1. Cmd+Z: tab, folder and place back', bare() === was, D.files['places.tsv']);
  ok('1. Website without it', (await drawn('Alpha')) === 'tm-w2-pub,tm-w1-pub', await drawn('Alpha'));
  await toTab('mine');
  ok('1. GitHub: A, B, C again', (await drawn('Alpha')) === 'tm-a,tm-b,tm-c', await drawn('Alpha'));
  await redo();
  ok('1. Cmd+Shift+Z: moved again', at('tm-b') === 'website:' + WA && line('tm-b', 'published') === 'live' && (await drawn('Alpha')) === 'tm-a,tm-c', at('tm-b'));

  // 2. a map of the website to GitHub
  await load(IDS['tm-w1']);
  ok('2. setup: the Website tab', (await tab()) === 'site', await tab());
  var m2 = await labels(R('tm-w1-pub'));
  ok('2. Move to GitHub in its menu, Move to website not', m2.indexOf('Move to GitHub') >= 0 && m2.indexOf('Move to website') < 0 && OLD(m2), m2);
  was = bare();
  await choose(R('tm-w1-pub'), 'Move to GitHub');
  ok('2. nothing asked, one commit', !asked.length && D.trees.length === 1, asked);
  ok('2. no public lines, the ID kept', line('tm-w1', 'public') === null && line('tm-w1', 'published') === null && line('tm-w1', 'map-id') === IDS['tm-w1'], D.files['maps/tm-w1.md']);
  ok('2. one row, at the end of GitHub\'s Alpha', at('tm-w1') === 'github:' + GA && rows('tm-w1')[0].position === 5, rows('tm-w1'));
  ok('2. gone from Website at once', (await tab()) === 'site' && (await drawn('Alpha')) === 'tm-w2-pub', (await tab()) + ' ' + await drawn('Alpha'));
  ok('2. the map stays shown, its address the ID', (await hash()) === IDS['tm-w1'], await hash());
  await toTab('mine');
  ok('2. GitHub: last in Alpha', (await drawn('Alpha')) === 'tm-a,tm-b,tm-c,tm-w1', await drawn('Alpha'));
  await undo();
  ok('2. Cmd+Z: back on the website, its place too', bare() === was, D.files['places.tsv']);
  await toTab('site');
  ok('2. Website: W2, W1', (await drawn('Alpha')) === 'tm-w2-pub,tm-w1-pub', await drawn('Alpha'));

  // 3. several selected maps
  await toTab('mine'); D.trees.length = 0; asked = []; was = bare();
  await page.click(R('tm-a')); await settle(page, 1500);
  await page.click(R('tm-c'), { modifiers: [mod] }); await settle(page, 300);
  var m3 = await labels(R('tm-c'));
  ok('3. GitHub: Move 2 maps to website', m3.indexOf('Move 2 maps to website') >= 0 && OLD(m3), m3);
  await choose(R('tm-c'), 'Move 2 maps to website');
  ok('3. asked once, saying how many', asked.length === 1 && /these 2 maps on your website in a minute/.test(asked[0]), asked);
  ok('3. one commit of both', D.trees.length === 1 && D.trees[0].paths.length === 3 && at('tm-a') === 'website:' + WA && at('tm-c') === 'website:' + WA, D.trees);
  ok('3. B alone left', (await drawn('Alpha')) === 'tm-b', await drawn('Alpha'));
  await undo();
  ok('3. one Cmd+Z for both', bare() === was, D.files['places.tsv']);
  await toTab('site'); D.trees.length = 0; asked = [];
  await page.click(R('tm-w2-pub')); await settle(page, 1500);
  await page.click(R('tm-w1-pub'), { modifiers: [mod] }); await settle(page, 300);
  var m3b = await labels(R('tm-w1-pub'));
  ok('3. Website: Cmd with a click selects, Move 2 maps to GitHub', m3b.indexOf('Move 2 maps to GitHub') >= 0 && m3b.indexOf('Delete 2 maps') >= 0, m3b);
  await choose(R('tm-w1-pub'), 'Move 2 maps to GitHub');
  ok('3. both in GitHub\'s Alpha in their order, nothing asked', !asked.length && at('tm-w1') === 'github:' + GA && at('tm-w2') === 'github:' + GA && rows('tm-w2')[0].position < rows('tm-w1')[0].position, D.files['places.tsv']);
  await undo();
  ok('3. one Cmd+Z', bare() === was, D.files['places.tsv']);

  // 4. a folder
  await toTab('mine'); D.trees.length = 0; asked = [];
  var m4 = await labels(H('Alpha'));
  ok('4. Move to website on the folder', m4.indexOf('Move to website') >= 0 && OLD(m4), m4);
  await choose(H('Alpha'), 'Move to website');
  ok('4. asked once, saying how many', asked.length === 1 && /the 4 maps in this folder/.test(asked[0]), asked);
  ok('4. one commit of the 4 pages and the rows', D.trees.length === 1 && D.trees[0].paths.length === 5, D.trees);
  ok('4. its maps joined Website\'s Alpha after those there', ['tm-a', 'tm-b', 'tm-c'].every(function (id) { return at(id) === 'website:' + WA; }) && rows('tm-a')[0].position === 3 && rows('tm-c')[0].position === 5, D.files['places.tsv']);
  ok('4. the folder inside moved under its own ID, the empty one too', at(GI) === 'website:' + WA && at('tm-d') === 'website:' + GI && at(GE) === 'website:' + WA, [at(GI), at('tm-d'), at(GE)]);
  ok('4. GitHub has no Alpha, W1\'s row there gone', !rows(GA).length && at('tm-w1') === 'website:' + WA && !(await page.$(H('Alpha'))), at('tm-w1'));
  ok('4. the file sound', !PL.parse(D.files['places.tsv']).problems.length, PL.parse(D.files['places.tsv']).problems);
  await toTab('site');
  ok('4. Website: all five, the folder inside', (await drawn('Alpha')).split(',').length === 5 && (await drawn('Alpha/Inner')).split(',').length === 1, await drawn('Alpha'));
  await undo();
  ok('4. one Cmd+Z: everything back', bare() === was, D.files['places.tsv']);
  asked = [];
  await choose(H('Alpha'), 'Move to GitHub');
  ok('4. the Website folder to GitHub: joined, nothing asked', !asked.length && !rows(WA).length && at('tm-w1') === 'github:' + GA && at('tm-w2') === 'github:' + GA && !(await page.$(H('Alpha'))), D.files['places.tsv']);
  await undo();
  ok('4. Cmd+Z', bare() === was, D.files['places.tsv']);
  await toTab('mine'); asked = [];
  await choose(H('Zeta'), 'Move to website');
  ok('4. an empty folder: moved under its ID, nothing asked', !asked.length && at(GZ) === 'website:', at(GZ));
  await undo();

  // 5. refused
  D.refuse = 1; D.trees.length = 0; was = bare();
  await choose(R('tm-a'), 'Move to website'); await settle(page, 3000);
  ok('5. refused once: written again', D.trees.length === 1 && at('tm-a') === 'website:' + WA, D.trees);
  await undo();
  D.refuse = 99; D.trees.length = 0;
  await choose(R('tm-a'), 'Move to website'); await page.waitForTimeout(4500); await settle(page, 4000);
  var said = await require('./lib/messages.js').status(page);
  ok('5. refused for good: nothing written, the list as before, said', !D.trees.length && bare() === was && (await drawn('Alpha')) === 'tm-a,tm-b,tm-c' && /Not moved \(/.test(said), said + ' ' + await drawn('Alpha'));
  D.refuse = 0;

  // 7. Cut and Paste across the tabs
  await load(IDS['tm-a']); was = bare();
  await page.click(R('tm-b')); await settle(page, 1500);
  await page.click(R('tm-c'), { modifiers: [mod] }); await settle(page, 300);
  ok('7. Cut 2 maps in GitHub', await choose(R('tm-b'), 'Cut 2 maps'));
  await toTab('site'); asked = []; answer = false;
  ok('7. Paste 2 maps offered on a Website folder', await choose(H('Web only'), 'Paste 2 maps'));
  ok('7. asked once; answered no: nothing moved', asked.length === 1 && /these 2 maps on your website in a minute/.test(asked[0]) && bare() === was, asked);
  answer = true; asked = [];
  ok('7. still cut: pasted again', await choose(H('Web only'), 'Paste 2 maps'));
  ok('7. one commit, both at its end in their order', D.trees.length === 1 && at('tm-b') === 'website:' + WB && at('tm-c') === 'website:' + WB && rows('tm-b')[0].position < rows('tm-c')[0].position, D.files['places.tsv']);
  ok('7. shown there at once', (await tab()) === 'site' && (await drawn('Web only')) === line('tm-b', 'public') + ',' + line('tm-c', 'public'), await drawn('Web only'));
  await undo();
  ok('7. one Cmd+Z: both back in GitHub', bare() === was, D.files['places.tsv']);
  asked = [];
  ok('7. Cut in Website', await choose(R('tm-w2-pub'), 'Cut'));
  await toTab('mine');
  ok('7. pasted on Zeta in GitHub, nothing asked', (await choose(H('Zeta'), 'Paste map')) && !asked.length && at('tm-w2') === 'github:' + GZ && line('tm-w2', 'public') === null, at('tm-w2'));
  await undo();
  ok('7. Cmd+Z', bare() === was, D.files['places.tsv']);
  ok('7. Cut on a folder', await choose(H('Alpha/Inner'), 'Cut'));
  await toTab('site'); asked = [];
  ok('7. Paste folder on Web only', await choose(H('Web only'), 'Paste folder'));
  ok('7. the folder in it with its ID, its map too', asked.length === 1 && at(GI) === 'website:' + WB && at('tm-d') === 'website:' + GI && (await drawn('Web only/Inner')) === line('tm-d', 'public'), at(GI) + ' ' + at('tm-d') + ' ' + await drawn('Web only/Inner'));
  await undo();
  ok('7. Cmd+Z: the folder back', bare() === was, D.files['places.tsv']);
  await toTab('mine');
  ok('7. Copy in GitHub', await choose(R('tm-a'), 'Copy'));
  await toTab('site'); asked = [];
  var had = Object.keys(D.files);
  ok('7. pasted on Web only', await choose(H('Web only'), 'Paste map')); await settle(page, 6000);
  var made = Object.keys(D.files).filter(function (f) { return had.indexOf(f) < 0 && /\.md$/.test(f); }).map(function (f) { return f.slice(5, -3); });
  ok('7. asked once, of the copy', asked.length === 1 && asked[0] === 'Anyone can see and download this copy on your website in a minute or two.', asked);
  ok('7. a map of its own in Website, public, its own ID', made.length === 1 && at(made[0]) === 'website:' + WB && line(made[0], 'published') === 'live' && line(made[0], 'topic') === NAME('tm-a') && !!line(made[0], 'map-id') && line(made[0], 'map-id') !== IDS['tm-a'], made[0] && D.files['maps/' + made[0] + '.md'] + at(made[0]));
  ok('7. the original where it was', at('tm-a') === 'github:' + GA && line('tm-a', 'public') === null);
  await toTab('mine');
  ok('7. A cut, pasted where its name is taken', (await choose(R('tm-a'), 'Cut')) && (await toTab('site'), await choose(H('Web only'), 'Paste map')));
  ok('7. named Move A (1)', line('tm-a', 'topic') === 'Move A (1)' && line('tm-a', 'title') === 'Move A (1)' && at('tm-a') === 'website:' + WB, D.files['maps/tm-a.md']);
  await undo();
  ok('7. Cmd+Z: its name and place back', line('tm-a', 'topic') === 'Move A' && line('tm-a', 'title') === 'Move A' && at('tm-a') === 'github:' + GA, D.files['maps/tm-a.md']);
  had = Object.keys(D.files); asked = [];
  ok('7. Copy in Website', await choose(R('tm-w2-pub'), 'Copy'));
  await toTab('mine');
  ok('7. pasted on Zeta in GitHub', await choose(H('Zeta'), 'Paste map')); await settle(page, 6000);
  made = Object.keys(D.files).filter(function (f) { return had.indexOf(f) < 0 && /\.md$/.test(f); }).map(function (f) { return f.slice(5, -3); });
  ok('7. private, nothing asked, the original on the website', made.length === 1 && !asked.length && at(made[0]) === 'github:' + GZ && line(made[0], 'public') === null && at('tm-w2') === 'website:' + WA, made[0] && D.files['maps/' + made[0] + '.md'] + at(made[0]));

  // 8. dragged onto the other tab
  var mid = async function (sel, fy) { await page.locator(sel).scrollIntoViewIfNeeded(); var r = await page.locator(sel).boundingBox(); return { x: r.x + Math.min(40, r.width / 2), y: r.y + r.height * (fy == null ? 0.5 : fy) }; };
  var TAB = function (s) { return '.m2-space-sw [data-space="' + s + '"]'; };
  var pick8 = async function (sel) { var p = await mid(sel); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x, p.y - 8, { steps: 3 }); };
  var over = async function (s, ms) { var p = await mid(TAB(s)); await page.mouse.move(p.x, p.y, { steps: 5 }); await page.waitForTimeout(ms); };
  var to8 = async function (sel, fy) { var p = await mid(sel, fy); await page.mouse.move(p.x, p.y, { steps: 5 }); await page.waitForTimeout(50); };
  var up8 = async function () { await page.mouse.up(); await settle(page, 3000); };
  await load(IDS['tm-a']); was = bare();
  await pick8(R('tm-b') + ' .m2-name'); await over('site', 200);
  ok('8. held 0.2 s: the tab lit, not opened', (await tab()) === 'mine' && !!(await page.$(TAB('site') + '.m2-drop-into')));
  await page.waitForTimeout(600);
  ok('8. held on: Website opened, the map shown still shown', (await tab()) === 'site' && (await hash()) === IDS['tm-a'], (await tab()) + ' ' + await hash());
  await to8(R('tm-w1-pub'), 0.2);
  ok('8. a line over W1', !!(await page.$(R('tm-w1-pub') + '.m2-drop')));
  await page.keyboard.press('Escape'); await settle(page, 500);
  ok('8. Escape: GitHub open again, nothing marked', (await tab()) === 'mine' && !(await page.$('.m2-drop, .m2-drop-into, .m2-dragging, .m2-moving')), await tab());
  await up8();
  ok('8. its release does nothing', bare() === was && (await tab()) === 'mine' && (await hash()) === IDS['tm-a'], await hash());
  asked = [];
  await pick8(R('tm-b') + ' .m2-name'); await over('site', 700); await to8(R('tm-w1-pub'), 0.2); await up8();
  ok('8. dropped between W2 and W1: asked once, there', asked.length === 1 && at('tm-b') === 'website:' + WA && (await tab()) === 'site' && (await drawn('Alpha')) === 'tm-w2-pub,' + line('tm-b', 'public') + ',tm-w1-pub', asked.length + ' ' + await drawn('Alpha'));
  await undo();
  ok('8. Cmd+Z', bare() === was, D.files['places.tsv']);
  await toTab('mine'); answer = false; asked = [];
  await pick8(R('tm-b') + ' .m2-name'); await over('site', 700); await to8(H('Web only')); await up8();
  ok('8. answered no: nothing moved, GitHub open again', asked.length === 1 && bare() === was && (await tab()) === 'mine', await tab());
  answer = true; asked = [];
  await pick8(R('tm-b') + ' .m2-name'); await over('site', 700); await page.mouse.move(1000, 500, { steps: 5 }); await up8();
  ok('8. dropped outside the list: nothing moved, GitHub open again', !asked.length && bare() === was && (await tab()) === 'mine', await tab());
  await pick8(R('tm-b') + ' .m2-name'); await to8(R('tm-a'), 0.2); var y8 = await mid(R('tm-a'), 0.2);
  await page.mouse.move(1000, y8.y, { steps: 5 }); await up8();   // within a tab too: released over the map, dropped where the line is, and the drag ended
  ok('8. within the tab, released over the map: dropped at the line, the drag ended', (await drawn('Alpha')) === 'tm-b,tm-a,tm-c' && !(await page.$('.m2-dragging')), await drawn('Alpha'));
  await undo();
  await pick8(R('tm-b') + ' .m2-name'); await over('site', 700); await over('mine', 700);
  ok('8. the first tab held again: open, still dragging', (await tab()) === 'mine' && !!(await page.$(R('tm-b') + '.m2-moving')));
  await page.keyboard.press('Escape'); await up8();
  await pick8(R('tm-b') + ' .m2-name'); await over('site', 100); await up8();
  ok('8. released on the tab: as by the menu, the list in GitHub', asked.length === 1 && at('tm-b') === 'website:' + WA && rows('tm-b')[0].position === 3 && (await tab()) === 'mine', at('tm-b'));
  await undo();
  await page.click(R('tm-a')); await settle(page, 1500);
  await page.click(R('tm-c'), { modifiers: [mod] }); await settle(page, 300); asked = [];
  await pick8(R('tm-c') + ' .m2-name'); await over('site', 700); await to8(H('Web only')); await up8();
  ok('8. two selected maps into a folder, in the list\'s order', asked.length === 1 && /these 2 maps/.test(asked[0]) && (await drawn('Web only')) === line('tm-a', 'public') + ',' + line('tm-c', 'public'), await drawn('Web only'));
  await undo();
  ok('8. one Cmd+Z', bare() === was, D.files['places.tsv']);
  await toTab('site'); asked = [];
  await pick8(R('tm-w2-pub') + ' .m2-name'); await over('mine', 700); await to8(R('tm-c'), 0.2); await up8();
  ok('8. from Website before C in GitHub, nothing asked', !asked.length && at('tm-w2') === 'github:' + GA && (await tab()) === 'mine' && (await drawn('Alpha')) === 'tm-a,tm-b,tm-w2,tm-c', await drawn('Alpha'));
  await undo();
  await toTab('mine'); asked = [];
  await pick8(H('Zeta')); await over('site', 700); await to8(H('Web only'), 0.1); await up8();
  ok('8. a folder before Web only, its ID kept', at(GZ) === 'website:' && rows(GZ)[0].position < rows(WB)[0].position && rows(GZ)[0].position > rows(WA)[0].position && (await tab()) === 'site', JSON.stringify(rows(GZ)));
  await undo();
  ok('8. Cmd+Z', bare() === was, D.files['places.tsv']);

  // 9. the review's cases
  await load('tm-a', function () { D.files['maps/tm-b.md'] = D.files['maps/tm-b.md'].replace(/^map-id:.*\n/m, ''); });
  await toTab('mine'); D.refuse = 99;
  await choose(R('tm-b'), 'Move to website'); await page.waitForTimeout(4500); await settle(page, 4000);
  ok('9. a first move refused: no ID written', line('tm-b', 'map-id') === null && at('tm-b') === 'github:' + GA);
  D.refuse = 0; asked = []; await choose(R('tm-b'), 'Move to website');
  ok('9. made again: asked once, public with an ID, no address promised before it has one', !!line('tm-b', 'public') && !!line('tm-b', 'map-id') && asked.length === 1 && asked[0].indexOf('#') < 0, asked.join() + D.files['maps/tm-b.md']);

  await load(IDS['tm-a']); was = bare();
  var picks = function () { return page.$$eval('#m2-list .m2-map.m2-on', function (l) { return l.map(function (x) { return x.getAttribute('data-stem'); }).join(); }); };
  await page.click(R('tm-c'), { modifiers: [mod] }); await settle(page, 300); var had = await picks();
  await pick8(R('tm-c') + ' .m2-name'); await over('site', 700); await page.keyboard.press('Escape'); await up8();
  ok('9. Escape in the other tab: the selection as it was', !!had && (await picks()) === had && bare() === was, had + ' / ' + await picks());
  await pick8(R('tm-c') + ' .m2-name'); await over('site', 700); await over('mine', 700); await to8(H('Zeta')); await up8();
  ok('9. held over the other tab and back: both dropped in the (empty) folder', at('tm-a') === 'github:' + GZ && at('tm-c') === 'github:' + GZ, at('tm-a') + ' ' + at('tm-c'));

  await load(IDS['tm-a'], function () { D.files['maps/tm-b.md'] = D.files['maps/tm-b.md'].replace(/Move B/g, 'Move W2'); });
  await choose(R('tm-b'), 'Move to website');
  ok('9. beside a map of its name: (1)', line('tm-b', 'topic') === 'Move W2 (1)' && at('tm-b') === 'website:' + WA, line('tm-b', 'topic'));
  await undo();
  ok('9. its name back by undo', line('tm-b', 'topic') === 'Move W2' && at('tm-b') === 'github:' + GA, line('tm-b', 'topic'));

  await load(IDS['tm-a']);
  var cut = function (r) { return r.abort('internetdisconnected'); };
  await page.route('https://api.github.com/**', cut);
  await choose(R('tm-b'), 'Move to website'); await choose(H('Alpha'), 'Move to website'); await undo();
  ok('9. offline, a map moved, then its folder, that undone: shown', (await drawn('Alpha')) === 'tm-a,tm-c' && D.trees.length === 0, await drawn('Alpha'));
  await page.goto('about:blank'); await page.goto(base + Q + '#' + IDS['tm-a'], { waitUntil: 'load' }); await settle(page, 8000);
  ok('9. loaded again, still offline: the same, in GitHub', (await tab()) === 'mine' && (await drawn('Alpha')) === 'tm-a,tm-c', (await tab()) + ' ' + await drawn('Alpha'));
  await page.unroute('https://api.github.com/**', cut); await page.evaluate(function () { window.dispatchEvent(new Event('online')); });
  for (var w9 = 0; w9 < 45 && D.trees.length < 3; w9++) await page.waitForTimeout(1000);
  await settle(page, 3000);
  ok('9. online: the three sent in order, B alone on the website', D.trees.length === 3 && at('tm-b') === 'website:' + WA && !!line('tm-b', 'public') && at('tm-a') === 'github:' + GA && !line('tm-a', 'public') && !line('tm-d', 'public'), D.trees.length + ' ' + D.files['places.tsv']);

  await load(IDS['tm-a'], null, '?style=default-edit');
  await choose(R('tm-b'), 'Move to website');
  ok('9. one list: moved, its row stays in sight', at('tm-b') === 'website:' + WA && !!(await page.$(R('tm-b'))), at('tm-b'));
  await choose(H('Alpha'), 'Rename folder'); await page.keyboard.press(mod + '+a'); await page.keyboard.type('Beta'); await page.keyboard.press('Enter'); await settle(page, 4000);
  ok('9. one list: the folder renamed in both tabs, no map left behind', rows(GA)[0].name === 'Beta' && rows(WA)[0].name === 'Beta' && !(await drawn('Alpha')) && /tm-b/.test(await drawn('Beta')), await drawn('Alpha') + ' / ' + await drawn('Beta'));
  await undo();
  ok('9. one list: undone', rows(GA)[0].name === 'Alpha' && rows(WA)[0].name === 'Alpha');
  await pick8(R('tm-b') + ' .m2-name'); await to8(H('Zeta')); await up8();
  ok('9. one list: a website map dragged to a folder keeps one row, in Website', rows('tm-b').length === 1 && rows('tm-b')[0].space === 'website' && (await drawn('Zeta')) === 'tm-b', at('tm-b') + ' ' + await drawn('Zeta'));

  // 6. what has no move
  await load(IDS['tm-a']); await toTab('site');
  var alone = idx.filter(function (x) { return !x.publicAt && !x.published && x.group !== 'Tests' && x.kind !== 'link'; })[0];
  if (alone && await page.$(R(alone.id))) { var m6 = await labels(R(alone.id)); ok('6. a map the build makes alone (' + alone.id + '): no Move item', !m6.some(function (x) { return /^Move to/.test(x); }), m6); }
  ok('6. the hidden Tests rows as they were', at('test-srebp-sbgn') === 'github:gt2d00,website:wt2d00', at('test-srebp-sbgn'));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
