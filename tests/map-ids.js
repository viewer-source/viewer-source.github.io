// Short IDs for published maps (map_ids: yes in _config.yml, the demo; book File names and map IDs, Build: an
// experiment; own.js idNext, atlas-app.html idAddr, addr, idLine; build.py stage_public). GitHub played by this script, as
// tests/publish.js plays it.
//   1. Publish writes map-id (six characters of Crockford's base32, small letters), map-id-version 1, map-id-versions "1 <today> <commit>"
//      into the map's page beside public: and published: (a page's map-id-trial line dropped); its confirm names the ID's address.
//   2. The owner opens it: its address is #<ID>/<name words>, the line under its title: ID <ID>.1, with Copy.
//   3. Publish this version: the same ID, version 2, versions "1 <today> <commit>, 2 <today> <commit>"; undo puts 1 back, redo 2.
//   4. Unpublish keeps the ID lines; Publish again: the same ID, version 3.
//   5. The first Publish of another map undone: its ID lines gone with public: and published:; a new ID, not the first's.
//   6. A visitor (the build's public version in the index with its ID): #<ID>, #<ID> in capitals and #<ID>/any words
//      open it, the address rewritten to #<ID>/<name words>; the public name still opens it, the address rewritten the same way; #<ID>.1 says version 1 is
//      not kept and which is shown; #<ID>.9 that there is none; an ID no map has said so.
//   7. Settings' Address: ID alone gives #<ID>, Name the public name; kept after a reload.
//   8. The same addresses in the site's Default style (Website and GitHub), the one a visitor opens.
//   9. A map shown without Publish (book Map identity, Decided: every map shown has an ID, given by
//      tools/map-ids/give.py): its page's map-id alone shows as ID <ID>, no version; its first Publish keeps that ID,
//      version 1, and its undo leaves the ID alone; a visitor's #<ID> opens it, the line the ID alone, #<ID>.2 says there is no version 2.
//   No script error.
//   [PAGE=<a built page with the working tree's atlas-app.html>] node tests/map-ids.js [base address] [viewer folder: its editor served in place of the site's]
var { chromium } = require('playwright'), crypto = require('crypto');
var msgs = require('./lib/messages.js');
var Q = '?style=default-edit';   // Default Edit: hidden in the picker, the sites' own list
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], fs = require('fs'), path = require('path');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var ID = 'pubtest-glycolysis', ID2 = 'pubtest-second', ID3 = 'pubtest-shown', SID = 'q9shwn', page0 = function (title, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Publish test"\norder: 1\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0, sayWin = !!process.env.SAY, sayNo = false, veils = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  // the data repository: files now, and each commit's files
  var D = { files: {}, commits: [], at: {} }, S = { writes: 0 }, puts = [], refuse = false, extra = [];   // extra: entries added to the site's index.json
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  D.files['maps/' + ID + '.xml'] = text; D.files['maps/' + ID + '.md'] = page0('Publish test map', 'map-id-trial: yes\n');   // a line of the trial's pages, dropped at the first Publish
  D.files['maps/' + ID2 + '.xml'] = text; D.files['maps/' + ID2 + '.md'] = page0('Test glycolysis');   // a second map, for the names (10)
  D.files['maps/' + ID3 + '.xml'] = text; D.files['maps/' + ID3 + '.md'] = page0('Shown map', 'map-id: "' + SID + '"\n');   // a map shown without Publish (9)
  commit('start');
  var head = function () { return D.commits[D.commits.length - 1]; };
  var mk = async function (tok) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });   // PAGE: a built page with the working tree's atlas-app.html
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
    await page.evaluate(function (tok) { if (tok) localStorage.setItem('atlas-edit-token', 'test-token'); }, tok);
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var load = async function (page, h) { await page.goto(base + Q + (h ? '#' + h : ''), { waitUntil: 'load' }); await page.waitForTimeout(6000); };
  var row = async function (page, id) { await list(page); return page.$('#m2-list .m2-map[data-id="' + id + '"]'); };
  var menuOf = async function (page, id) {
    var x = await row(page, id); if (!x) return ['(no row)'];
    await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await page.waitForTimeout(300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : x.classList.contains('m2-cx-sub') ? x.firstChild.textContent.trim() : '|'; }); });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); return l;
  };
  var pick = async function (page, id, item) {
    var x = await row(page, id); await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await page.waitForTimeout(300);
    var bs = await page.$$('.m2-cx[role="menu"] > button');
    for (var i = 0; i < bs.length; i++) if ((await bs[i].textContent()).trim() === item) { await bs[i].click(); return true; }
    await page.keyboard.press('Escape'); return false;
  };
  var tags0 = function (page, id) { return page.$$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-draft', function (l) { return l.map(function (x) { return x.textContent.trim(); }).join(' '); }); };
  var tags = tags0, eq = function (t, want) { return t === want; };
  var count = function (page, id) { return page.$$eval('#m2-list .m2-map', function (l, id) { return l.filter(function (x) { return x.dataset.id === id; }).length; }, id); };
  var line = function (k, id) { var x = (D.files['maps/' + (id || ID) + '.md'] || '').match(new RegExp('^' + k + ': "([^"]*)"', 'm')); return x ? x[1] : null; };
  var settle = async function (page) { await page.waitForTimeout(5000); };

  var today = (function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })();
  var bare = function (k, id) { var x = (D.files['maps/' + (id || ID) + '.md'] || '').match(new RegExp('^' + k + ': "?([^"\\r\\n]*)"?$', 'm')); return x ? x[1] : null; };
  var hash = function (page) { return page.evaluate(function () { return location.hash; }); };
  var under = function (page) { return page.evaluate(function () { var p = document.getElementById('m2-mapid'); return p && !p.hidden ? p.textContent : ''; }); };
  var on = function (page) { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.id; }); };

  var page = await mk(true);
  await load(page);
  // 1. Publish
  dialogs = []; puts = [];
  await pick(page, ID, 'Publish'); await settle(page);
  var MID = bare('map-id');
  ok('1. an ID of six Crockford characters in small letters', /^[0-9a-hjkmnp-tv-z]{6}$/.test(MID || ''), D.files['maps/' + ID + '.md']);
  var P1 = (bare('published') || '').slice(0, 7);
  ok('1. version 1, its date and commit, beside public: and published:', bare('map-id-version') === '1' && bare('map-id-versions') === '1 ' + today + ' ' + P1 && bare('map-id-trial') === null && bare('public') === 'publish-test-map' && /^[0-9a-f]{40}$/.test(bare('published') || ''), D.files['maps/' + ID + '.md']);
  ok('1. one write, nothing in the map\'s file', puts.length === 1 && puts[0] === 'data:PUT:/contents/maps/' + ID + '.md' && D.files['maps/' + ID + '.xml'] === text, puts.join());
  ok('1. the confirm names the ID\'s address', dialogs.length === 1 && dialogs[0] === 'This map goes on your website at ' + base + '#' + MID + '/publish-test-map in a minute or two. Anyone can see and download it.', dialogs.join(' | '));
  // 2. the owner's view
  await load(page);
  await (await row(page, ID)).click(); await page.waitForTimeout(1500);
  ok('2. the address is the ID with the name\'s words', (await hash(page)) === '#' + MID + '/publish-test-map', await hash(page));
  ok('2. the line under the title', /^ID [0-9a-z]{6}\.1Copy$/.test(await under(page)) && (await under(page)).indexOf(MID + '.1') === 3, await under(page));
  // 3. Publish this version, undo, redo
  D.files['maps/' + ID + '.xml'] = text.replace('</sbml>', '</sbml>\n<!-- edited -->'); commit('Moved in the viewer');
  await load(page); dialogs = [];
  await pick(page, ID, 'Publish this version'); await settle(page);
  var P2 = (bare('published') || '').slice(0, 7);
  ok('3. the same ID, version 2, both dates and commits', bare('map-id') === MID && bare('map-id-version') === '2' && P2 !== P1 && bare('map-id-versions') === '1 ' + today + ' ' + P1 + ', 2 ' + today + ' ' + P2, D.files['maps/' + ID + '.md']);
  ok('3. its confirm names the new version', dialogs.length === 1 && dialogs[0] === 'The version on your website is replaced by this one, ' + MID + '.2, in a minute or two.', dialogs.join(' | '));
  await (await row(page, ID)).click(); await page.waitForTimeout(500);
  await page.keyboard.press('Control+z'); await settle(page);
  ok('3. undo: version 1 back', bare('map-id') === MID && bare('map-id-version') === '1' && bare('map-id-versions') === '1 ' + today + ' ' + P1, D.files['maps/' + ID + '.md']);
  await page.keyboard.press('Control+Shift+z'); await settle(page);
  ok('3. redo: version 2 again', bare('map-id-version') === '2', D.files['maps/' + ID + '.md']);
  // 4. Unpublish keeps the ID; Publish again
  await pick(page, ID, 'Unpublish'); await settle(page);
  ok('4. Unpublish: public: and published: out, the ID kept', bare('public') === null && bare('published') === null && bare('map-id') === MID && bare('map-id-version') === '2', D.files['maps/' + ID + '.md']);
  await load(page);
  await pick(page, ID, 'Publish'); await settle(page);
  ok('4. published again: the same ID, version 3', bare('map-id') === MID && bare('map-id-version') === '3' && bare('public') === 'publish-test-map', D.files['maps/' + ID + '.md']);
  // 5. another map's first Publish undone
  await pick(page, ID2, 'Publish'); await settle(page);
  var MID2 = bare('map-id', ID2);
  ok('5. another map: an ID of its own', /^[0-9a-hjkmnp-tv-z]{6}$/.test(MID2 || '') && MID2 !== MID, MID2);
  await (await row(page, ID2)).click(); await page.waitForTimeout(500);
  await page.keyboard.press('Control+z'); await settle(page);
  ok('5. its first Publish undone: no ID lines left', bare('public', ID2) === null && bare('map-id', ID2) === null && bare('map-id-version', ID2) === null && bare('map-id-versions', ID2) === null && bare('map-id-trial', ID2) === null, D.files['maps/' + ID2 + '.md']);
  // 9. a map shown without Publish: its ID alone, then version 1 at its first Publish
  await load(page);
  await (await row(page, ID3)).click(); await page.waitForTimeout(1500);
  ok('9. the owner\'s view: the ID alone under the title', (await under(page)) === 'ID ' + SID + 'Copy', await under(page));
  ok('9. its address the ID with the name\'s words', (await hash(page)) === '#' + SID + '/shown-map', await hash(page));
  await pick(page, ID3, 'Publish'); await settle(page);
  ok('9. its first Publish keeps the ID, version 1', bare('map-id', ID3) === SID && bare('map-id-version', ID3) === '1' && /^1 /.test(bare('map-id-versions', ID3) || ''), D.files['maps/' + ID3 + '.md']);
  await (await row(page, ID3)).click(); await page.waitForTimeout(500);
  await page.keyboard.press('Control+z'); await settle(page);
  ok('9. that Publish undone: the ID alone again, no version lines', bare('map-id', ID3) === SID && bare('map-id-version', ID3) === null && bare('map-id-versions', ID3) === null && bare('public', ID3) === null, D.files['maps/' + ID3 + '.md']);
  await page.context().close();

  // 6. a visitor
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var pn = bare('public');
  extra = [Object.assign({}, tpl, { id: pn, title: 'Publish test map', topic: 'Publish test map', group: 'Publish test', tag: 'public', published: true, publicAt: bare('published'), editPath: '', mapId: MID, mapVersion: 3, mapVersions: bare('map-id-versions') })];
  page = await mk(false);
  await load(page, MID);
  ok('6. #<ID> opens it', (await on(page)) === pn, await on(page));
  ok('6. the address rewritten to the ID with the name\'s words', (await hash(page)) === '#' + MID + '/publish-test-map', await hash(page));
  ok('6. the line under the title', (await under(page)) === 'ID ' + MID + '.3Copy', await under(page));
  await load(page, MID.toUpperCase() + '/any-words');
  ok('6. capitals and other words open it too', (await on(page)) === pn && (await hash(page)) === '#' + MID + '/publish-test-map', (await on(page)) + ' ' + (await hash(page)));
  await load(page, pn);
  ok('6. the public name still opens it', (await on(page)) === pn);
  ok('6. opened by its public name, the address rewritten to the ID with the name\'s words', (await hash(page)) === '#' + MID + '/publish-test-map', await hash(page));
  await load(page, MID + '.1');
  ok('6. an older version: said not kept, the one shown named', (await on(page)) === pn && (await under(page)).indexOf('Version 1 is not kept. Showing version 3.') >= 0, await under(page));
  await load(page, MID + '.9');
  ok('6. a version that does not exist: said', (await under(page)).indexOf('No version 9. Showing version 3.') >= 0, await under(page));
  var none = MID === 'zzzzzz' ? 'yyyyyy' : 'zzzzzz';
  await load(page, none);
  ok('6. an ID no map has: said', (await under(page)) === 'No map with ID ' + none + '.', await under(page));
  // 7. Settings' Address
  await load(page, MID);
  await page.evaluate(function () { var s = document.getElementById('m2-set-addr'); s.value = 'id'; s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(300);
  ok('7. Address: ID alone', (await hash(page)) === '#' + MID, await hash(page));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(6000);
  ok('7. kept after a reload', (await hash(page)) === '#' + MID, await hash(page));
  await page.evaluate(function () { var s = document.getElementById('m2-set-addr'); s.value = 'name'; s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(300);
  ok('7. Address: Name, the public name', (await hash(page)) === '#' + pn, await hash(page));
  await page.evaluate(function () { localStorage.removeItem('atlas-addr'); });
  // 8. the site's Default style (Website and GitHub, flow spaces), as a visitor opens the site: the same addresses
  var Q0 = Q; Q = '?style=site-and-my-maps';
  await load(page, MID);
  ok('8. Default style: #<ID> opens it, the address the ID with the name\'s words', (await on(page)) === pn && (await hash(page)) === '#' + MID + '/publish-test-map', (await on(page)) + ' ' + (await hash(page)));
  await load(page, pn);
  ok('8. Default style: the public name opens it', (await on(page)) === pn, await on(page));
  ok('8. Default style: opened by its public name, the address the ID with the name\'s words', (await hash(page)) === '#' + MID + '/publish-test-map', await hash(page));
  await page.evaluate(function () { var s = document.getElementById('m2-set-addr'); s.value = 'id'; s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(300);
  ok('8. Default style: Address: ID alone', (await hash(page)) === '#' + MID, await hash(page));
  await page.evaluate(function () { localStorage.removeItem('atlas-addr'); });
  Q = Q0;
  // 9. a visitor: a map shown without Publish (no version)
  extra = [Object.assign({}, tpl, { id: 'shown-test', title: 'Shown map', topic: 'Shown map', group: 'Publish test', tag: 'public', editPath: '', mapId: SID, mapVersion: 0, mapVersions: '' })];
  await load(page, SID);
  ok('9. a visitor: #<ID> opens it, the address the ID with the name\'s words', (await on(page)) === 'shown-test' && (await hash(page)) === '#' + SID + '/shown-map', (await on(page)) + ' ' + (await hash(page)));
  ok('9. a visitor: the ID alone under the title', (await under(page)) === 'ID ' + SID + 'Copy', await under(page));
  await load(page, SID + '.2');
  ok('9. a visitor: a version asked for: there is none', (await on(page)) === 'shown-test' && (await under(page)) === 'ID ' + SID + 'CopyNo version 2.', await under(page));
  extra = [];

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
