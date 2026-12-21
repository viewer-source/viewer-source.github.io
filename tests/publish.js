// Publish, Publish this version and Unpublish in the list's right-click menu (own.js markU; build.py stage_public): one public
// version per map, a state of the map itself. Publish writes public: <name> and published: <commit> into the map's page
// in the data repository, nothing into the site repository. GitHub played by this script: the data repository with its
// commits kept, so a file is read as it was at a commit, and the site repository apart.
//   1. Without a token no private map, no Publish.
//   2. With a token the private map is listed once, untagged; its menu has Publish, no Unpublish or Publish this version.
//   3. Publish asks once, with the design's words and the address; one write, to the map's page in the data repository:
//      public: its name in small letters with dashes, published: the newest commit, whose file is the one shown; nothing
//      written to the site repository.
//   4. The row tagged public, still one row; opened, the address is its ID (map-id); that address opens it after a reload.
//   5. The map's file changed on GitHub: the row still says public (no comparison with the published version); its
//      menu has Publish this version.
//   6. Publish this version: its confirm; published: moved to the newest commit.
//   7. Undo puts the earlier published: back; redo moves it again.
//   7b. On a map edited directly (published: live) the confirm adds that later saves stay on GitHub; published: a commit again.
//   8. Renamed after Publish: still public; the public name kept.
//   9. Unpublish: no dialog, both lines taken out, the tag gone; undo writes them back; redo takes them out.
//  10. A map whose public name is taken by another map of its format: -2.
//  11. A token the data repository refuses (403): nothing written, the map untagged, the token's refusal said (tests/lib/messages.js).
//  12. The build's public version in the site's index (id its public name, publicAt): the owner sees one row, the
//      map's ID opens the owner's map, Open the website's version offered; a visitor sees the public version at that ID
//      (the address is the ID alone: book Map identity).
//   No script error.
//   SAY=1: the viewer's own window in place of the browser's confirm and alert (editor/src/say.js; atlas-say-test set),
//   answered by clicking its buttons; adds 3. Cancel writes nothing, and the page behind not darkened (live only).
//   node tests/publish.js [base address] [viewer folder: its editor served in place of the site's]
var mapAddr = require('./lib/map-id.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto');
var msgs = require('./lib/messages.js');
var Q = '?style=default-edit';   // Default Edit: hidden in the picker, the sites' own list
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], fs = require('fs'), path = require('path');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var ID = 'pubtest-glycolysis', ID2 = 'pubtest-second', page0 = function (title, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Publish test"\norder: 1\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0, sayWin = !!process.env.SAY, sayNo = false, veils = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  // the data repository: files now, and each commit's files
  var D = { files: {}, commits: [], at: {} }, S = { writes: 0 }, puts = [], refuse = false, extra = [];   // extra: entries added to the site's index.json
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  D.files['maps/' + ID + '.xml'] = text; D.files['maps/' + ID + '.md'] = page0('Publish test map');
  D.files['maps/' + ID2 + '.xml'] = text; D.files['maps/' + ID2 + '.md'] = page0('Test glycolysis');   // a second map, for the names (10)
  commit('start');
  var head = function () { return D.commits[D.commits.length - 1]; };
  var mk = async function (tok) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
    page.on('dialog', function (d) { dialogs.push((sayWin ? 'browser: ' : '') + d.message()); d.accept().catch(function () {}); });
    if (sayWin) {   // the viewer's window: its text read, then answered by its own buttons (sayNo: Cancel once)
      await page.exposeFunction('m2SaySeen', function (t, bg) { dialogs.push(t); veils.push(bg); var a = sayNo ? 'no' : 'yes'; sayNo = false; return a; });
      await page.addInitScript(function () {
        try { localStorage.setItem('atlas-say-test', '1'); } catch (e) {}
        new MutationObserver(function () {
          document.querySelectorAll('.m2-say:not([data-seen])').forEach(function (w) {
            w.dataset.seen = '1';
            var t = [].map.call(w.querySelectorAll('p'), function (p) { return p.textContent; }).join('\n\n');
            window.m2SaySeen(t, getComputedStyle(w.parentNode).backgroundColor).then(function (a) { setTimeout(function () { w.querySelector(a === 'yes' ? '.m2-say-yes' : '.m2-say-no').click(); }, 100); });
          });
        }).observe(document, { childList: true, subtree: true });
      });
    }
    await page.route('**/index.json*', async function (route) {
      if (!extra.length) return route.continue();
      var r = await route.fetch(), l = await r.json();
      return route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(l.concat(extra)) });
    });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
      if (meth !== 'GET' && !/dispatches$/.test(rest)) puts.push((site ? 'site:' : 'data:') + meth + ':' + rest);
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (site) { if (meth !== 'GET') S.writes++; return json(404, { message: 'Not Found' }); }
      if (refuse && meth !== 'GET') return json(403, { message: 'Resource not accessible by personal access token' });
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
    await page.evaluate(function (tok) { if (tok) localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-addr', 'name'); }, tok);   // addresses by public name (plain)
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var load = async function (page, h) { await page.goto(await mapAddr.url(base + Q + (h ? '#' + h : '')), { waitUntil: 'load' }); await idle(page, 6000); };
  var row = async function (page, id) { await list(page); return page.$('#m2-list .m2-map[data-id="' + id + '"]'); };
  var menuOf = async function (page, id) {
    var x = await row(page, id); if (!x) return ['(no row)'];
    await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await idle(page, 300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : x.classList.contains('m2-cx-sub') ? x.firstChild.textContent.trim() : '|'; }); });
    await page.keyboard.press('Escape'); await idle(page, 200); return l;
  };
  var pick = async function (page, id, item) {
    var x = await row(page, id); await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await idle(page, 300);
    var bs = await page.$$('.m2-cx[role="menu"] > button');
    for (var i = 0; i < bs.length; i++) if ((await bs[i].textContent()).trim() === item) { await bs[i].click(); return true; }
    await page.keyboard.press('Escape'); return false;
  };
  var tags0 = function (page, id) { return page.$$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-draft', function (l) { return l.map(function (x) { return x.textContent.trim(); }).join(' '); }); };
  var tags = tags0, eq = function (t, want) { return t === want; };
  var count = function (page, id) { return page.$$eval('#m2-list .m2-map', function (l, id) { return l.filter(function (x) { return x.dataset.id === id; }).length; }, id); };
  var line = function (k, id) { var x = (D.files['maps/' + (id || ID) + '.md'] || '').match(new RegExp('^' + k + ': "([^"]*)"', 'm')); return x ? x[1] : null; };
  var settle = async function (page) { await idle(page, 5000); };
  // short IDs (map_ids: yes, tests/map-ids.js): the confirm of Publish this version names the version and the address is
  // the ID's; read here without them, and the address in Settings' Address 'name' form, so these checks hold with IDs on or off
  var plain = function (t) { return t.replace(/#[0-9a-z]{6}\/([a-z0-9-]+)/, '#$1').replace(/, [0-9a-z]{6}\.[0-9]+,/, ''); };

  // 1. without a token
  var page = await mk(false);
  await load(page);
  ok('1. no private map without a token', !(await row(page, ID)));
  await page.context().close();

  // 2. with a token
  page = await mk(true);
  await load(page);
  ok('2. the private map listed once, untagged', (await count(page, ID)) === 1 && eq(await tags(page, ID), ''), (await count(page, ID)) + ' ' + (await tags(page, ID)));
  var M = await menuOf(page, ID);
  ok('2. Publish in its menu, no Unpublish or Publish this version', M.indexOf('Publish') >= 0 && M.indexOf('Unpublish') < 0 && M.indexOf('Publish this version') < 0, M.join(' / '));

  // 3. Publish
  if (sayWin) {
    dialogs = []; puts = []; sayNo = true;
    await pick(page, ID, 'Publish'); await settle(page);
    ok('3. Cancel in our window: asked once, nothing written', dialogs.length === 1 && !puts.length && line('public') === null, dialogs.join(' | ') + ' ' + puts.join());
    if (!local) ok('3. the page behind not darkened', veils[0] === 'rgba(0, 0, 0, 0)', veils[0]);
  }
  dialogs = []; puts = []; var h0 = head();
  await pick(page, ID, 'Publish'); await settle(page);
  ok('3. one confirm, the design\'s words and the address', dialogs.length === 1 && plain(dialogs[0]) === 'This map goes on your website at ' + base + '#publish-test-map in a minute or two. Anyone can see and download it.', dialogs.join(' | '));
  ok('3. one write, to the map\'s page in the data repository', puts.length === 1 && puts[0] === 'data:PUT:/contents/maps/' + ID + '.md', puts.join());
  ok('3. public: the name in small letters with dashes', line('public') === 'publish-test-map', line('public'));
  ok('3. published: the newest commit before the write, holding the file shown', line('published') === h0 && D.at[h0]['maps/' + ID + '.xml'] === text, line('published') + ' ' + h0);
  ok('3. nothing written to the site repository', S.writes === 0);
  // 4. the row and the address
  ok('4. tagged public, one row', eq(await tags(page, ID), 'public') && (await count(page, ID)) === 1, (await tags(page, ID)));
  await (await row(page, ID)).click(); await idle(page, 1500);
  var mid = line('map-id');
  ok('4. opened, the address is its ID', !!mid && (await page.evaluate(function () { return location.hash; })) === '#' + mid, mid + ' ' + await page.evaluate(function () { return location.hash; }));
  await load(page, mid);
  ok('4. its ID opens the map after a reload', (await page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.id; })) === ID);

  // 5. the file changed on GitHub (a save elsewhere)
  D.files['maps/' + ID + '.xml'] = text.replace('</sbml>', '</sbml>\n<!-- edited -->'); commit('Moved in the viewer');
  await load(page);
  ok('5. the row still says public', eq(await tags(page, ID), 'public'), await tags(page, ID));
  M = await menuOf(page, ID);
  ok('5. Publish this version and Unpublish in its menu, no Publish', M.indexOf('Publish this version') >= 0 && M.indexOf('Unpublish') >= 0 && M.indexOf('Publish') < 0, M.join(' / '));
  // 6. Publish this version
  dialogs = []; var was = line('published'), h1 = head();
  await pick(page, ID, 'Publish this version'); await settle(page);
  ok('6. its confirm', dialogs.length === 1 && plain(dialogs[0]) === 'The version on your website is replaced by this one in a minute or two.', dialogs.join(' | '));
  ok('6. published: moved to the newest commit, the name kept', line('published') === h1 && line('published') !== was && line('public') === 'publish-test-map', line('published'));
  // 7. undo and redo
  await (await row(page, ID)).click(); await idle(page, 500);
  await page.keyboard.press('Control+z'); await settle(page);
  ok('7. undo: the earlier published: back', line('published') === was && eq(await tags(page, ID), 'public'), line('published') + ' ' + (await tags(page, ID)));
  await page.keyboard.press('Control+Shift+z'); await settle(page);
  ok('7. redo: moved again', line('published') === h1 && eq(await tags(page, ID), 'public'), line('published'));
  // 7b. a map edited directly (published: live, book/website-editing.md): Publish this version says later saves stop reaching the website
  var fixed = D.files['maps/' + ID + '.md'];
  D.files['maps/' + ID + '.md'] = fixed.replace(/^published: .*$/m, 'published: "live"'); commit('Map edited on the website in the viewer');
  await load(page); dialogs = []; var h7 = head();
  await pick(page, ID, 'Publish this version'); await settle(page);
  ok('7b. on a map edited directly, its confirm says later saves stay on GitHub', dialogs.length === 1 && plain(dialogs[0]) === 'The version on your website is replaced by this one in a minute or two. Later saves stay on GitHub until you publish again or edit it in Website.', dialogs.join(' | '));
  ok('7b. published: fixed at the newest commit again', line('published') === h7, line('published'));
  h1 = line('published');   // what Unpublish's undo (9) puts back
  // 8. renamed after Publish
  D.files['maps/' + ID + '.md'] = D.files['maps/' + ID + '.md'].replace(/^topic: .*$/m, 'topic: "Publish test map renamed"'); commit('Map renamed in the viewer');
  await load(page);
  ok('8. renamed: still public, the public name kept', eq(await tags(page, ID), 'public') && line('public') === 'publish-test-map', await tags(page, ID));
  // 9. Unpublish
  dialogs = [];
  await pick(page, ID, 'Unpublish'); await settle(page);
  ok('9. Unpublish: no dialog', !dialogs.length, dialogs.join(' | '));
  ok('9. both lines out, the tag gone', line('public') === null && line('published') === null && eq(await tags(page, ID), ''), D.files['maps/' + ID + '.md']);
  await (await row(page, ID)).click(); await idle(page, 500);
  await page.keyboard.press('Control+z'); await settle(page);
  ok('9. undo: both back', line('public') === 'publish-test-map' && line('published') === h1, D.files['maps/' + ID + '.md']);
  await page.keyboard.press('Control+Shift+z'); await settle(page);
  ok('9. redo: out again', line('public') === null && eq(await tags(page, ID), ''), D.files['maps/' + ID + '.md']);

  // 10. names: "Test glycolysis" is free (the site's test map is test-glycolysis-celldesigner); then the second map
  // given the first's name (renamed in 8), the first published again: publish-test-map-renamed taken by it
  await pick(page, ID2, 'Publish'); await settle(page);
  ok('10. a free name taken as it is', line('public', ID2) === 'test-glycolysis', line('public', ID2));
  await pick(page, ID2, 'Unpublish'); await settle(page);
  D.files['maps/' + ID2 + '.md'] = page0('Publish test map renamed'); commit('Map renamed in the viewer');
  await load(page);
  await pick(page, ID, 'Publish'); await settle(page);
  await pick(page, ID2, 'Publish'); await settle(page);
  ok('10. taken by another map of its format: -2', line('public', ID) === 'publish-test-map-renamed' && line('public', ID2) === 'publish-test-map-renamed-2', line('public', ID) + ' ' + line('public', ID2));   // the same format: -2 (the format's word only when another format took it)

  // 11. refused
  await pick(page, ID2, 'Unpublish'); await settle(page);
  refuse = true; dialogs = [];
  await pick(page, ID2, 'Publish'); await settle(page);
  // a refused token is the list's outbox's: the change kept in this browser, its one red line, as every list change
  ok('11. refused: nothing written, the map left untagged', eq(await tags(page, ID2), '') && line('public', ID2) === null, D.files['maps/' + ID2 + '.md']);
  var said = (await msgs.list(page)).map(function (x) { return x.text; }).join(' | ') + ' ' + (await msgs.status(page));   // wherever msgs.js shows it
  ok('11. the token refusal said', /GitHub refused the token/.test(said), said);
  refuse = false;

  // 13. Publish this version while the map is being edited (ID, published in 10): offered, its waiting save first
  await load(page, line('map-id'));   // its ID: the address the page reads for a map that has one
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('.m2-editing', { timeout: 30000 }); await idle(page, 2500);
  var before = D.files['maps/' + ID + '.xml'], mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await page.mouse.click(700, 500); await page.keyboard.press(mod + '+a'); await idle(page, 200); await page.keyboard.press('ArrowRight'); await idle(page, 150);
  M = await menuOf(page, ID);
  ok('13. Publish this version offered while the map is edited', M.indexOf('Publish this version') >= 0, M.join(' / '));
  ok('13. the move not saved yet when it is chosen', D.files['maps/' + ID + '.xml'] === before);
  await pick(page, ID, 'Publish this version'); await settle(page);
  var at13 = line('published'), f13 = at13 && D.at[at13] && D.at[at13]['maps/' + ID + '.xml'];
  ok('13. published: a commit whose file holds the move', !!f13 && f13 !== before && f13 === D.files['maps/' + ID + '.xml'], at13);

  // 12. the build's public version in the index
  await page.context().close();
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var pn = line('public');
  extra = [Object.assign({}, tpl, { id: pn, title: 'Publish test map', topic: 'Publish test map', group: 'Publish test', tag: 'public', published: true, publicAt: line('published'), editPath: '', mapId: line('map-id') })];
  page = await mk(true);
  await load(page);
  ok('12. the owner: one row, the map\'s own', (await count(page, ID)) === 1 && (await count(page, pn)) === 0, (await count(page, ID)) + ' ' + (await count(page, pn)));
  M = await menuOf(page, ID);
  ok('12. Open the website\'s version offered', M.indexOf("Open the website's version") >= 0, M.join(' / '));
  await load(page, line('map-id'));
  ok('12. its ID opens the owner\'s map', (await page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.id; })) === ID);
  await page.context().close();
  page = await mk(false);
  await load(page, line('map-id'));
  ok('12. a visitor: its ID opens the public version', (await page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.id; })) === pn);
  ok('12. a visitor sees no tag on it', eq(await tags(page, pn), ''), await tags(page, pn));
  extra = [];

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
