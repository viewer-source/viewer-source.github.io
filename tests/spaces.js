// Default (?style=site-and-my-maps, flow spaces; book/untangle.md and book/keeping.md): the list in two spaces, the tabs
// Website and GitHub. GitHub played by this script, as in tests/publish.js: a data repository with one published map (its page's
// public: and published:) and one private, and the build's public version of the first in the site's index.
//   1. A visitor: no switch; the public version in the one list.
//   2. The owner: the switch; Website holds the public version, not the private maps; no tag on any row, each its extension.
//   3. GitHub holds the two private maps, not the public version, and Deleted.
//   4. The address: the working version's ID opens it in GitHub, the public name the site's state in Website.
//   5. The working version changed since published: no mark on either row (no comparison kept between the two).
//   6. Right-click on the public version in Website: Rename map, Cut, Copy (pasted as the website's copy, list-review
//      R4), Make a copy, Open in GitHub, Delete map; no Publish.
//   7. E on the public version in Website: editing in Website, never another space, the map's row chosen, the address its
//      public name.
//   8. A reload keeps the space (the map's address kept), the map as edited; the list is never drawn without the switch first.
//   9. Editing the working version (E in GitHub), then a click on the public version in Website: editing goes on, on the
//      map behind it, in Website at its public name (book/website-editing.md).
//  10. A map published under its own ID: both rows, the site's state at <ID>@site.
//  11. Leaving edit after E on the public version (E again, Maps): still in Website, the map as edited on screen (no jump
//      to another map); the GitHub tab shows it as its own row.
//  12. The picker: Default first, ] steps to the next shown style; Default Edit (hidden) not in the menu, by its
//      address on the owner's map: one row, no switch, as that way has it.
//  13. An SBGN-ML map's public version in Website: the Edit tab shown (judged by its working map); E edits it there.
//  14. Each tab opens on the map last shown there, also after a reload.
//  15. A website map edited directly (book/website-editing.md): the bar while editing, no Update the website, the public
//      version following each save; Settings has no Website maps not editable.
//  17. A Website row renamed (a double-click, or Rename map on its right-click), as an edit made in Website: its working
//      map's page takes the name, its public version follows the map from then on (published: live), the row shows the
//      new name at once and keeps its address; Cmd+Z gives the name back; a visitor gets no rename. Run before 16.
//  18. A Website row's Make a copy, Cut and Paste, and Delete map (book/website-editing.md): each done on its working map,
//      its public version following the map, the row at once; each undone by Cmd+Z.
//  19. A search keeps the tabs in sight and reads the tab chosen; the other tab clicked repeats it there. Run after 3.
//  20. The website window: on E in Website, each time; no buttons, the cross, Escape or a click beside it close it and editing goes on; Don't show this again recorded when ticked
//      turns it off, its row in Settings, Warnings, shown ticked before, is unticked then, and ticking it brings the window back. Run after 15.
//  16. The GitHub tab emptied by deleting its last map: the tabs stay, GitHub chosen, Deleted in sight; Cmd+Z brings it back
//      there.
//   No script error.
//   node tests/spaces.js [base address] [viewer folder: its editor served in place of the site's]
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), crypto = require('crypto'), clip = require('./lib/clip.js');
var Q = '?style=site-and-my-maps';
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], fs = require('fs'), path = require('path');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var ID = 'spacetest-glycolysis', ID2 = 'spacetest-second', PN = 'spacetest-regulation', page0 = function (title, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Space test"\norder: 1\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0, sayWin = false;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var G = { blobs: {}, trees: {}, commits: {} }, D = { files: {}, commits: [], at: {} }, S = { writes: 0 }, puts = [], refuse = false, extra = [];
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  D.files['maps/' + ID + '.xml'] = text; D.files['maps/' + ID2 + '.xml'] = text; D.files['maps/' + ID2 + '.md'] = page0('Space test second');
  D.files['maps/' + ID + '.md'] = page0('Space test map'); var c0 = commit('start');
  D.files['maps/' + ID + '.md'] = page0('Space test map', 'public: "' + PN + '"\npublished: "' + c0 + '"\n'); commit('publish');
  var ID4 = 'spacetest-sbgn', PN4 = 'spacetest-sbgn-public', sbTpl = null, sbText = '';   // 12: an SBGN-ML pair
  var ID3 = 'spacetest-same'; D.files['maps/' + ID3 + '.xml'] = text; D.files['maps/' + ID3 + '.md'] = page0('Space test same', 'public: "' + ID3 + '"\npublished: "' + c0 + '"\n'); commit('same');   // published under its own ID (10)
  var head = function () { return D.commits[D.commits.length - 1]; };
  var mk = async function (tok, warn) {   // warn: the website window on (20); off for the other checks, which test what comes after it
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });   // PAGE: a built page with the working tree's atlas-app.html
    if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
    page.on('dialog', function (d) { dialogs.push((sayWin ? 'browser: ' : '') + d.message()); d.accept().catch(function () {}); });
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
      // the Git data calls a new map (Make a copy) is written by: blobs, a tree on the commit's, a commit, the ref moved
      var gb = function () { return JSON.parse(r.postData() || '{}'); };
      if (rest === '/git/blobs' && meth === 'POST') { var bt = gb().content; G.blobs[gitSha(bt)] = bt; return json(201, { sha: gitSha(bt) }); }
      var gc = rest.match(/^\/git\/commits\/([0-9a-f]+)$/);
      if (gc) return json(200, { sha: gc[1], tree: { sha: 'tree-' + gc[1] } });
      if (rest === '/git/trees' && meth === 'POST') {
        var tb = gb(), base = Object.assign({}, (G.trees[tb.base_tree] || D.at[tb.base_tree.replace(/^tree-/, '')] || D.files));
        tb.tree.forEach(function (x) { if (x.sha === null) delete base[x.path]; else base[x.path] = x.content != null ? x.content : G.blobs[x.sha]; });
        var ts = 'tree-' + crypto.createHash('sha1').update(JSON.stringify(base)).digest('hex'); G.trees[ts] = base; return json(201, { sha: ts });
      }
      if (rest === '/git/commits' && meth === 'POST') { var cb = gb(), cs = crypto.createHash('sha1').update(cb.tree + cb.message + D.commits.length).digest('hex'); G.commits[cs] = G.trees[cb.tree]; return json(201, { sha: cs }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') { var rs = gb().sha; D.files = Object.assign({}, G.commits[rs]); D.commits.push(rs); D.at[rs] = Object.assign({}, D.files); return json(200, { object: { sha: rs } }); }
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
    if (tok) await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    if (!warn) await page.evaluate(function () { localStorage.setItem('atlas-remind-off', '{"site":1}'); });
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var load = async function (page, h) { await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + (h ? '#' + h : '')), { waitUntil: 'load' }); await page.waitForTimeout(6000); };   // a full load each time: an address differing by its # alone would not reload the page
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
  var count = function (page, id) { return page.$$eval('#m2-list .m2-map', function (l, id) { return l.filter(function (x) { return x.dataset.id === id; }).length; }, id); };
  var sw = function (page) { return page.$$eval('#m2-list .m2-spaces button', function (l) { return l.map(function (x) { return x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : ''); }).join(' '); }); };
  var edOn = async function (page) { await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {}); await page.waitForTimeout(1000); };   // E: editing once the editor has the map
  var on = function (page) { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.id; }); };
  var exts = function (page) { return page.$$eval('#m2-list .m2-map', function (l) { return l.filter(function (r) { return !r.querySelector('.m2-fx'); }).length; }); };   // rows without their extension
  var marks = function (page) { return page.$$eval('#m2-list .m2-map .m2-draft', function (l) { return l.length; }); };
  var dot = function (page, id) { return page.$$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-draft', function (l) { return l.length; }); };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  sbTpl = idx.filter(function (x) { return /\.sbgn$/.test(((x.downloads || [])[0] || {}).url || '') && x.publicAt; })[0];
  if (sbTpl) {
    sbText = await (await fetch(new URL(sbTpl.downloads[0].url, base).href)).text();
    D.files['maps/' + ID4 + '.sbgn'] = sbText; D.files['maps/' + ID4 + '.md'] = page0('Space test SBGN', 'public: "' + PN4 + '"\npublished: "' + head() + '"\n'); commit('sbgn');
  }
  extra = [Object.assign({}, tpl, { id: PN, title: 'Space test map', topic: 'Space test map', group: 'Space test', tag: 'public', published: true, publicAt: c0, editPath: '', order: 1, mapId: '', mapVersion: 0, mapVersions: '' }),
    Object.assign({}, tpl, { id: ID3, title: 'Space test same', topic: 'Space test same', group: 'Space test', tag: 'public', published: true, publicAt: c0, editPath: '', order: 2, mapId: '', mapVersion: 0, mapVersions: '' })];
  if (sbTpl) extra.push(Object.assign({}, sbTpl, { id: PN4, title: 'Space test SBGN', topic: 'Space test SBGN', group: 'Space test', tag: 'public', published: true, publicAt: head(), editPath: '', order: 3, mapId: '', mapVersion: 0, mapVersions: '' }));   // no short ID of its own: the copied one would open the map it was copied from

  // 1. a visitor
  var page = await mk(false);
  await load(page);
  ok('1. a visitor: no switch', (await sw(page)) === '', await sw(page));
  ok('1. a visitor: the public version listed', (await count(page, PN)) === 1);
  var tip1 = await page.$eval('#m2-list .m2-map[data-id="' + PN + '"]', function (x) { return x.getAttribute('data-tip') || ''; }).catch(function () { return ''; });
  ok('1. a visitor: no rename on it', !/Double-click to rename/.test(tip1), tip1);
  await page.context().close();

  // 2. the owner, Site
  page = await mk(true);
  await load(page, PN);
  ok('2. the owner: the switch, Site on', (await sw(page)) === 'Website* GitHub', await sw(page));
  ok('2. Site: the public version, no private map', (await count(page, PN)) === 1 && (await count(page, ID)) === 0 && (await count(page, ID2)) === 0, [await count(page, PN), await count(page, ID), await count(page, ID2)].join(' '));
  ok('2. no tag on any row, each its extension', (await marks(page)) === 0 && (await exts(page)) === 0, (await marks(page)) + ' ' + (await exts(page)));
  ok('2. no Deleted in Site', !(await page.$('#m2-list .m2-bin')));
  var tabs = await page.evaluate(function () { var s = document.querySelector('#m2-list .m2-space-sw'), r = s.getBoundingClientRect(), p = s.querySelector('svg path'), bs = [].map.call(s.querySelectorAll('button'), function (x) { return x.getBoundingClientRect().width; }); return { h: Math.round(r.height), w: Math.round(r.width), fill: getComputedStyle(p).fill, bs: bs.map(Math.round) }; });
  ok('2. the tabs drawn as a strip: one line high, the line not filled, each tab half the width', tabs.h < 40 && tabs.fill === 'none' && tabs.bs.every(function (x) { return x > tabs.w / 3; }), JSON.stringify(tabs));   // a CSS comment left open dropped the tab rules

  // 3. GitHub
  await page.click('#m2-list .m2-spaces button:has-text("GitHub")'); await page.waitForTimeout(3000);
  ok('3. GitHub: the switch follows', (await sw(page)) === 'Website GitHub*', await sw(page));
  ok('3. GitHub: both private maps, not the public version', (await count(page, ID)) === 1 && (await count(page, ID2)) === 1 && (await count(page, PN)) === 0, [await count(page, ID), await count(page, ID2), await count(page, PN)].join(' '));
  ok('3. GitHub: no Deleted while nothing is deleted', !(await page.$('#m2-list .m2-bin')));
  ok('3. no tag on any row, each its extension', (await marks(page)) === 0 && (await exts(page)) === 0, (await marks(page)) + ' ' + (await exts(page)));

  // 19. a search keeps the tabs: it reads the tab in sight, the other tab repeats it
  var srch = function (v) { return page.evaluate(function (v) { var s = document.getElementById('m2-search'); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
  await srch('Space test'); await page.waitForTimeout(1500);
  ok('19. searching in GitHub: the tabs in sight, GitHub on', (await sw(page)) === 'Website GitHub*', await sw(page));
  ok('19. searching in GitHub: its two maps only', (await count(page, ID)) === 1 && (await count(page, ID2)) === 1 && (await count(page, PN)) === 0, [await count(page, ID), await count(page, ID2), await count(page, PN)].join(' '));
  await page.click('#m2-list .m2-spaces button:has-text("Website")'); await page.waitForTimeout(3000);
  ok('19. Website clicked while searching: the search kept, Website on', (await page.$eval('#m2-search', function (x) { return x.value; })) === 'Space test' && (await sw(page)) === 'Website* GitHub', await sw(page));
  ok('19. searching in Website: the public versions, no private map', (await count(page, PN)) === 1 && (await count(page, ID)) === 0 && (await count(page, ID2)) === 0, [await count(page, PN), await count(page, ID), await count(page, ID2)].join(' '));
  await srch(''); await page.waitForTimeout(500);

  // 4. addresses
  await load(page, ID);
  ok('4. the working version\'s ID opens it, in GitHub', (await on(page)) === ID && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));
  await load(page, PN);
  ok('4. the public name opens the site\'s state, in Site', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));

  // 5. changed since published
  D.files['maps/' + ID + '.xml'] = text.replace('</sbml>', '<!-- changed --></sbml>'); commit('changed');
  await load(page, PN);
  ok('5. Site: no mark on the public version', (await dot(page, PN)) === 0);
  await load(page, ID);
  ok('5. GitHub: no mark on the working version', (await dot(page, ID)) === 0);

  // 6. right-click in Site
  await load(page, PN);
  var M = await menuOf(page, PN);
  ok('6. Rename map, Cut, Copy, Make a copy, Open in GitHub, Delete map last; no Publish', M.slice(0, 5).join() === 'Rename map,Cut,Copy,Make a copy,Open in GitHub' && M[M.length - 1] === 'Delete map' && !M.some(function (x) { return /^(Publish|Publish this version|Unpublish)$/.test(x); }), M.join(' / '));

  // 7. E on the public version
  await load(page, PN);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  ok('7. E: editing in Website, the map\'s row chosen, its address kept', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub' && page.url().endsWith('#' + PN) && await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; }), (await on(page)) + ' ' + (await sw(page)) + ' ' + page.url());

  var x7 = await row(page, PN); await x7.click({ button: 'right' }); await page.waitForTimeout(300);
  ok('7. right-click on the edited Website row keeps it lit', (await on(page)) === PN, await on(page));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);

  // 8. a reload keeps the space; the list's first drawing already the owner's (never the site's maps alone first, then
  // the switch once the private maps are read)
  await page.addInitScript(function () { window.__noSw = 0; new MutationObserver(function () { var l = document.getElementById('m2-list'); if (l && l.querySelector('.m2-map') && !l.querySelector('.m2-space-sw')) window.__noSw++; }).observe(document, { childList: true, subtree: true }); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(8000);
  ok('8. a reload keeps Site, the map as edited (Edit tab of the working map)', (await sw(page)) === 'Website* GitHub' && (await on(page)) === PN, (await sw(page)) + ' ' + (await on(page)));
  var noSw = await page.evaluate(function () { return window.__noSw; });
  ok('8. after a reload the list never showed without the switch', noSw === 0, noSw + ' drawings without it');

  // 9. editing, then the site's state
  var editing = function (page) { return page.evaluate(function () { return document.querySelector('.m2-editing') !== null; }); };
  await load(page, ID); await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);   // E in GitHub
  ok('9. editing the working version first', await editing(page));
  await page.evaluate(function (pn) { location.hash = pn; }, await mapAddr.hash(page, PN)); await page.waitForTimeout(4000);   // the website row opened while editing (the list beside the Edit panel, as in a wide window; here the list would take the Edit window's place, which ends editing)
  ok('9. editing goes on, the map in Site at its public name', (await on(page)) === PN && (await editing(page)) && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await editing(page)) + ' ' + (await sw(page)));
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await page.waitForTimeout(2000);

  // 10. published under its own ID
  await load(page, ID3);
  ok('10. the working version at its ID, in GitHub', (await on(page)) === ID3 && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));
  await load(page, ID3 + '@site');
  ok('10. the site\'s state at <ID>@site, in Site', (await on(page)) === ID3 + '@site' && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
  M = await menuOf(page, ID3 + '@site');
  ok('10. its menu: the Website row\'s items', M.slice(0, 5).join() === 'Rename map,Cut,Copy,Make a copy,Open in GitHub' && M[M.length - 1] === 'Delete map', M.join(' / '));

  // 11. leaving edit after E on the public version: back in Site on it
  await load(page, PN);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await page.waitForTimeout(4000);
  var pic = await page.evaluate(function () { var i = document.getElementById('m2-img'); return i ? i.src : ''; });
  ok('11. the picture after editing: the map as edited, not the site\'s state', pic.indexOf(ID) >= 0 && pic.indexOf(PN) < 0, pic.slice(0, 120));
  ok('11. E again: still in Site on the map\'s row, editing ended', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub' && page.url().endsWith('#' + PN) && !(await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; })), (await on(page)) + ' ' + (await sw(page)));
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  await page.click('#m2-rail .m2-ri[data-win="list"]'); await page.waitForTimeout(4000);
  var stillEd = await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; });
  ok('11. E, then Maps: still in Site on the map\'s row', (await on(page)) === PN && (await sw(page)) === 'Website* GitHub', stillEd + ' ' + (await on(page)) + ' ' + (await sw(page)));
  await page.click('#m2-list .m2-spaces button:has-text("GitHub")'); await page.waitForTimeout(2000);
  ok('11. the GitHub tab: the same map as its own row', (await on(page)) === ID && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));

  // 12. the picker: none at the root; on /picker/ every style but Default, ] to the next, an old address sent there,
  // Default Edit only by its address
  await load(page, PN);
  ok('12. no picker at the root', (await page.$('#sp')) === null);
  var was = page.url();
  await page.mouse.click(700, 450); await page.keyboard.press(']'); await page.waitForTimeout(1500);
  ok('12. ] at the root changes nothing', page.url() === was, page.url());
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + 'picker/'), { waitUntil: 'load' }); await page.waitForTimeout(4000);
  var pick = await page.$$eval('#sp-menu button', function (l) { return l.map(function (x) { return x.textContent; }); });
  ok('12. /picker/: Default Code first, no Default, Default Edit or Names Only', pick[0] === 'Default Code' && pick.indexOf('Default') < 0 && pick.indexOf('Default Edit') < 0 && pick.indexOf('Names Only') < 0, pick.slice(0, 3).join(' / '));
  ok('12. /picker/ shows Default Code', /style=default-panel-code/.test(page.url()) && /Default Code/.test(await page.$eval('#sp-name', function (x) { return x.textContent; })), page.url());
  await page.mouse.click(700, 450); await page.keyboard.press(']'); await page.waitForTimeout(3000);
  ok('12. ] steps to Default Code Linen', /\/picker\/\?style=default-panel-code-linen/.test(page.url()), page.url());
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '?style=minerva#' + PN), { waitUntil: 'load' }); await page.waitForTimeout(4000);
  ok('12. an old root address of a style opens it on /picker/, the map kept', /\/picker\/\?style=minerva#/.test(page.url()), page.url());
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '?style=default-edit#' + ID), { waitUntil: 'load' }); await page.waitForTimeout(6000);
  ok('12. Default Edit by its address: the owner\'s map, the public version not listed apart, no switch', (await on(page)) === ID && (await count(page, PN)) === 0 && (await sw(page)) === '', (await on(page)) + ' ' + (await count(page, PN)) + ' ' + (await sw(page)));

  // 13. an SBGN-ML map's public version in Website
  if (!sbTpl) ok('13. an SBGN-ML public version on the site to copy', false);
  else {
    await load(page, PN4);
    ok('13. the SBGN-ML public version shown, in Site', (await on(page)) === PN4 && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
    ok('13. the Edit tab shown on it', await page.$eval('#m2-rail .m2-ri[data-win="edit"]', function (x) { return !!x.offsetParent; }));
    await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
    ok('13. E: the SBGN-ML map editing, in Site', (await on(page)) === PN4 && (await sw(page)) === 'Website* GitHub' && await page.evaluate(function () { return document.querySelector('.m2-editing') !== null; }), (await on(page)) + ' ' + (await sw(page)));
    await page.mouse.click(700, 450); await page.keyboard.press('e'); await page.waitForTimeout(4000);
  }

  // 14. each tab opens on the map last shown in its space, not the space's first map
  var tab = async function (name) { await page.click('#m2-list .m2-spaces button:has-text("' + name + '")'); await page.waitForTimeout(3000); };
  await load(page, ID2);
  await tab('Website');
  var siteTo = sbTpl ? PN4 : ID3 + '@site';
  await load(page, siteTo);
  ok('14. a second Website map shown', (await on(page)) === siteTo && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
  await tab('GitHub');
  ok('14. GitHub opens on the map last shown there', (await on(page)) === ID2 && (await sw(page)) === 'Website GitHub*', (await on(page)) + ' ' + (await sw(page)));
  await tab('Website');
  ok('14. Website opens on the map last shown there', (await on(page)) === siteTo && (await sw(page)) === 'Website* GitHub', (await on(page)) + ' ' + (await sw(page)));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(6000);
  await tab('GitHub');
  ok('14. after a reload, GitHub still opens on its last map', (await on(page)) === ID2, await on(page));

  ok('nothing written to GitHub: E and opening rows while editing publish nothing by themselves', !puts.length, puts.join(' | '));

  // 15. Editing the website's map directly (book/website-editing.md): E in Website edits it, its public version follows
  //     the map as saved (published: live), the bar says so with no button, no Update the website anywhere, no question
  var bar = function () { return page.evaluate(function () { var x = document.getElementById('m2-keepbar'); return x && !x.hidden ? x.querySelector('.m2-kb-say').textContent + ' [' + [].filter.call(x.querySelectorAll('button'), function (y) { return !y.hidden; }).map(function (y) { return y.textContent; }).join(', ') + ']' : ''; }); };
  await load(page, PN);
  ok('15. not editing: no bar in Website', (await bar()) === '', await bar());
  var rm = await menuOf(page, PN);
  ok('15. the Website row\'s menu: no Update the website', rm.indexOf('Update the website') < 0, rm.join(' / '));
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await edOn(page);
  ok('15. E: editing in Website, no bar, the page not written yet', !/published: "live"/.test(D.files['maps/' + ID + '.md']) && (await bar()) === '', await bar());
  var xmlWas = D.files['maps/' + ID + '.xml'], dn = dialogs.length;
  await page.mouse.click(700, 450); await page.keyboard.press('Control+a'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(6000);
  ok('15. a move saved, the public version following it, nothing asked', D.files['maps/' + ID + '.xml'] !== xmlWas && /published: "live"/.test(D.files['maps/' + ID + '.md']) && dialogs.length === dn, dialogs.slice(dn).join(' | '));
  ok('15. nothing written to the site repository', !S.writes, S.writes);
  extra[0] = Object.assign({}, extra[0], { publicAt: 'live' });   // the website rebuilt: the page reads the site's list again
  await page.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(6000);
  ok('15. the website rebuilt: still editing, no bar', await page.evaluate(function () { return !!document.querySelector('.m2-editing'); }) && (await bar()) === '', await bar());
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await page.waitForTimeout(3000);
  ok('15. editing ended: no bar', (await bar()) === '', await bar());
  rm = await menuOf(page, PN);
  ok('15. after the first save: still no Update the website', rm.indexOf('Update the website') < 0, rm.join(' / '));
  // Website maps not editable removed: no such tick in Settings for the owner
  await list(page); await page.click('.m2-ri[data-win="set"]').catch(function () {}); await page.waitForTimeout(500);
  ok('15. Settings has no Website maps not editable', !(await page.$('#m2-set-webro')) && !/Website maps not editable/.test(await page.$eval('#m2-setwin', function (x) { return x.textContent; })));
  await page.evaluate(function () { sessionStorage.removeItem('atlas-site-held'); });
  // 17. a Website row renamed: ID3 (published at a commit, under its own ID) by a click on it shown
  var mod = process.platform === 'darwin' ? 'Meta' : 'Control', NEW3 = 'Space test same renamed', front3 = function () { return D.files['maps/' + ID3 + '.md']; };
  var name = function (id) { return page.$eval('#m2-list .m2-map[data-id="' + id + '"] .m2-name', function (x) { return x.textContent; }).catch(function () { return '(no row)'; }); };
  await load(page, ID3 + '@site');
  tip17 = await page.$eval('#m2-list .m2-map[data-id="' + ID3 + '@site"]', function (x) { return x.getAttribute('data-tip') || ''; });
  ok('17. the Website row\'s hover tells no gesture', !/click/i.test(tip17), tip17);
  var w0 = puts.length;
  var nm17 = '#m2-list .m2-map[data-id="' + ID3 + '@site"] .m2-name';   // the map shown: a click on its name, the list pressed before, renames it, as in Finder (list-review R2)
  await page.click(nm17); await page.waitForTimeout(1500); await page.keyboard.press('Escape'); await page.waitForTimeout(3200);
  await page.click(nm17); await page.waitForTimeout(800);
  var field = await page.$eval('#m2-list input.m2-map-edit', function (f) { return f.value; }).catch(function () { return null; });
  ok('17. a click on the map shown: the name in a field in place', field === 'Space test same', field);
  await page.fill('#m2-list input.m2-map-edit', NEW3); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  var soon = await name(ID3 + '@site');
  ok('17. the Website row\'s new name a moment after Enter, before the private maps are read again', soon === NEW3, soon);
  await page.waitForTimeout(6000);
  ok('17. the working map\'s page: the new topic and title, its public version following the map, nothing asked', /topic: "Space test same renamed"/.test(front3()) && /title: "Space test same renamed"/.test(front3()) && /published: "live"/.test(front3()) && /public: "spacetest-same"/.test(front3()), front3());
  ok('17. the Website row shows the new name at once (the website not rebuilt), its address kept', (await name(ID3 + '@site')) === NEW3 && (await on(page)) === ID3 + '@site' && page.url().endsWith('#' + ID3 + '@site') && (await sw(page)) === 'Website* GitHub', (await name(ID3 + '@site')) + ' ' + (await on(page)) + ' ' + page.url());
  ok('17. nothing written to the site repository', !S.writes, S.writes);
  ok('17. written to the data repository only', puts.slice(w0).length > 0 && puts.slice(w0).every(function (x) { return /^data:/.test(x); }), puts.slice(w0).join(' | '));
  await page.mouse.click(700, 450); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);
  ok('17. Cmd+Z: the old name back on the page and the row, the map still followed', /topic: "Space test same"\n/.test(front3()) && /published: "live"/.test(front3()) && (await name(ID3 + '@site')) === 'Space test same', front3() + ' | ' + (await name(ID3 + '@site')));
  await page.keyboard.press(mod + '+Shift+z'); await page.waitForTimeout(6000);
  ok('17. Cmd+Shift+Z: the new name again', /topic: "Space test same renamed"/.test(front3()) && (await name(ID3 + '@site')) === NEW3, front3() + ' | ' + (await name(ID3 + '@site')));
  // the website rebuilt with the new name: the row stays
  extra[1] = Object.assign({}, extra[1], { title: NEW3, topic: NEW3, publicAt: 'live' });
  await page.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(6000);
  ok('17. the website rebuilt: one row, the new name', (await count(page, ID3 + '@site')) === 1 && (await name(ID3 + '@site')) === NEW3, (await count(page, ID3 + '@site')) + ' ' + (await name(ID3 + '@site')));
  // by Rename map on the right-click, on PN (already following its map since 15)
  await load(page, PN);
  var rr = await row(page, PN); await rr.click({ button: 'right' }); await page.waitForTimeout(300);
  var ri = await page.$('.m2-cx[role="menu"] > button:text-is("Rename map")'); if (ri) await ri.click();
  ok('17. Rename map on the Website row\'s right-click', !!ri);
  await page.waitForTimeout(300);
  await page.fill('#m2-list input.m2-map-edit', 'Space test map renamed'); await page.keyboard.press('Enter'); await page.waitForTimeout(6000);
  ok('17. its working map renamed, the row too', /topic: "Space test map renamed"/.test(D.files['maps/' + ID + '.md']) && (await name(PN)) === 'Space test map renamed', D.files['maps/' + ID + '.md'] + ' | ' + (await name(PN)));
  await page.click('#m2-list .m2-spaces button:has-text("GitHub")'); await page.waitForTimeout(3000);
  ok('17. the GitHub tab: no row of the working map, its public version following it (the website\'s, in Website only)', !(await row(page, ID)) && !(await row(page, PN)), String(await name(ID)));
  await page.evaluate(function (id) { location.hash = id; }, await mapAddr.hash(page, ID)); await page.waitForTimeout(3000);
  var lit17 = await page.evaluate(function () { var r = document.querySelector('#m2-list .m2-map.m2-on'); return r ? r.dataset.id : ''; });
  ok('17. its own ID opens it in Website, on its Website row', (await sw(page)) === 'Website* GitHub' && lit17 === PN, (await sw(page)) + ' ' + lit17);
  var r17 = await row(page, PN); await r17.click({ button: 'right' }); await page.waitForTimeout(300);
  var m17 = await page.$$eval('.m2-cx[role="menu"] button', function (l) { return l.map(function (x) { return x.textContent; }); });
  await page.keyboard.press('Escape');
  ok('17. its Website row offers Publish this version and Unpublish, no Open in GitHub', m17.indexOf('Publish this version') >= 0 && m17.indexOf('Unpublish') >= 0 && m17.indexOf('Open in GitHub') < 0, JSON.stringify(m17));
  // 18. the Website row's folder actions (book/website-editing.md), on PN: each on its working map, its row at once
  var pick = async function (page, id, item) {
    var x = await row(page, id); if (!x) return false; await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await page.waitForTimeout(300);
    var b = await page.$('.m2-cx[role="menu"] > button:text-is("' + item + '")'); if (b) { await b.click(); return true; }
    await page.keyboard.press('Escape'); return false;
  };
  var front1 = function () { return D.files['maps/' + ID + '.md']; }, NAME1 = 'Space test map renamed';
  var rowOf = function (n) { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, n) { var r = l.filter(function (x) { var t = x.querySelector('.m2-name'); return t && t.textContent === n; })[0]; return r ? { id: r.dataset.id, group: r.getAttribute('data-group') || '' } : null; }, n); };
  await load(page, PN);
  ok('18. Make a copy', await pick(page, PN, 'Make a copy'));
  await page.waitForTimeout(8000);
  var cmd = Object.keys(D.files).filter(function (f) { return /^maps\/copy-of-[^/]*\.md$/.test(f); })[0] || '', cfront = function () { return D.files[cmd] || ''; };
  var crow = await rowOf('Copy of ' + NAME1);
  ok('18. the copy: a map of the data repository, public at once and following its map', !!cmd && /public: "[a-z0-9-]+"/.test(cfront()) && /published: "live"/.test(cfront()) && /group: "Space test"/.test(cfront()), cmd + ' | ' + cfront());
  ok('18. its Website row at once, in the group, still in Website', !!crow && crow.group === 'Space test' && (await sw(page)) === 'Website* GitHub', JSON.stringify(crow) + ' ' + (await sw(page)));
  await page.mouse.click(700, 450); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);
  ok('18. Cmd+Z: the copy in Deleted (off the website), its row gone', /deleted: /.test(cfront()) && !(await rowOf('Copy of ' + NAME1)), cfront() + ' | ' + JSON.stringify(await rowOf('Copy of ' + NAME1)));
  // Cut, then Paste on a Website group's heading
  await load(page, PN); await list(page);
  var cut18 = await clip.cut(page, '#m2-list .m2-map[data-id="' + PN + '"]');
  var paste18 = cut18 === true && await clip.paste(page, 'SBGN samples - Website examples', 300);
  ok('18. Cut on the Website row, Paste on a Website group\'s heading', cut18 === true && paste18 === true, cut18 + ' ' + paste18);
  await page.waitForTimeout(6000);
  var g18 = await page.$eval('#m2-list .m2-map[data-id="' + PN + '"]', function (x) { return x.getAttribute('data-group'); }).catch(function () { return '(no row)'; });
  ok('18. moved: its page in the new group, following its map, the row there at once', /group: "SBGN samples - Website examples"/.test(front1()) && /published: "live"/.test(front1()) && g18 === 'SBGN samples - Website examples', front1() + ' | ' + g18);
  await page.mouse.click(700, 450); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);
  g18 = await page.$eval('#m2-list .m2-map[data-id="' + PN + '"]', function (x) { return x.getAttribute('data-group'); }).catch(function () { return '(no row)'; });
  ok('18. Cmd+Z: back in its group, page and row', /group: "Space test"/.test(front1()) && g18 === 'Space test', front1() + ' | ' + g18);
  // Delete map
  await load(page, PN);
  ok('18. Delete map', await pick(page, PN, 'Delete map'));
  await page.waitForTimeout(6000);
  ok('18. deleted: its working map in Deleted (off the website once built), its Website row gone, still in Website', /deleted: /.test(front1()) && !(await page.$('#m2-list .m2-map:not(.m2-binned)[data-id="' + PN + '"]')) && (await sw(page)) === 'Website* GitHub', front1() + ' | ' + (await sw(page)));
  await page.mouse.click(700, 450); await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);
  ok('18. Cmd+Z: the map back, its row too', !/deleted: /.test(front1()) && !!(await page.$('#m2-list .m2-map:not(.m2-binned)[data-id="' + PN + '"]')), front1());
  // Cmd+Delete on the Website row shown, as its Delete map
  await load(page, PN); await list(page);
  await page.mouse.click(700, 450); await page.keyboard.press(mod + '+Backspace'); await page.waitForTimeout(6000);
  ok('18. ' + (mod === 'Meta' ? 'Cmd' : 'Ctrl') + '+Delete on the Website row shown: its map in Deleted, the row gone', /deleted: /.test(front1()) && !(await page.$('#m2-list .m2-map:not(.m2-binned)[data-id="' + PN + '"]')), front1());
  await page.keyboard.press(mod + '+z'); await page.waitForTimeout(6000);
  ok('18. Cmd+Z: back again', !/deleted: /.test(front1()) && !!(await page.$('#m2-list .m2-map:not(.m2-binned)[data-id="' + PN + '"]')), front1());
  ok('18. nothing written to the site repository', !S.writes, S.writes);

  // 20. the website window (book/website-editing.md, A window each time)
  var p20 = await mk(true, true); await load(p20, PN); await list(p20);
  var win20 = function () { return p20.evaluate(function () { var w = document.querySelector('.m2-sitewarn'); return w ? w.querySelector('p').textContent : ''; }); };
  var ed20 = function () { return p20.evaluate(function () { return !!document.querySelector('.m2-editing'); }); };
  var row20 = function () { return p20.evaluate(function () { var l = document.querySelector('#m2-setwin .m2-set-rm[data-rm="site"]'); return !l || l.hidden ? 'hidden' : l.querySelector('input').checked ? 'on' : 'off'; }); };
  var e20 = async function () { await p20.mouse.click(700, 450); await p20.keyboard.press('e'); await p20.waitForTimeout(2500); };
  ok('20. Settings before: the website window\'s row shown ticked', (await row20()) === 'on', await row20());
  await e20();
  ok('20. E on a website map: the window, its words', (await win20()) === 'This map is on the website. Visitors see each change a minute or two after it is saved.', await win20());
  ok('20. no buttons but the cross, nothing focused', await p20.evaluate(function () { var w = document.querySelector('.m2-sitewarn'); return w.querySelectorAll('button').length === 1 && !!w.querySelector('.m2-ask-x') && !w.contains(document.activeElement); }));
  ok('20. no focus ring anywhere: the cross focused draws no outline', await p20.evaluate(function () { var x = document.querySelector('.m2-sitewarn .m2-ask-x'); x.focus(); var o = getComputedStyle(x).outlineStyle; x.blur(); return o === 'none'; }));
  await p20.click('.m2-sitewarn .m2-ask-x'); await p20.waitForTimeout(1500);
  var frame20 = function () { return p20.evaluate(function () { var v = document.getElementById('m2-view'); return v.classList.contains('m2-site-edit') && parseFloat(getComputedStyle(v, '::after').borderTopWidth) >= 2 && getComputedStyle(v, '::before').content === '"Editing the website"'; }); };
  ok('20. the cross: the window gone, editing goes on, the map window framed in blue, its tag Editing the website', !(await win20()) && (await ed20()) && (await frame20()));
  await e20(); var fr20 = await frame20(); await e20();
  ok('20. leaving: no frame; E again: the window each time', !fr20 && !!(await win20()));
  await p20.keyboard.press('Escape'); await p20.waitForTimeout(800);
  ok('20. Escape: the window gone, editing goes on', !(await win20()) && (await ed20()));
  await e20(); await e20();
  await p20.click('.m2-sitewarn input[type="checkbox"]'); await p20.waitForTimeout(300);
  ok('20. ticked: recorded at once, the window still open', !!(await win20()) && await p20.evaluate(function () { try { return /"site"/.test(localStorage.getItem('atlas-remind-off') || ''); } catch (e) { return false; } }));
  await p20.mouse.click(1000, 200); await p20.waitForTimeout(800);   // a press beside on the map (the window sits in the middle): the window holds nothing, so the press goes on to what is under it
  var nt20 = await p20.evaluate(function () { var n = [].filter.call(document.querySelectorAll('.m2-mnote'), function (y) { return !y.hidden; })[0]; return n ? n.textContent : ''; });
  ok('20. Don\'t show this again: editing, the note says where it comes back, the row shows unticked', (await ed20()) && nt20 === 'Turned off. Turn it on again in Settings, Warnings.' && (await row20()) === 'off', nt20 + ' / ' + (await row20()));
  await e20(); await e20();
  ok('20. turned off: no window', !(await win20()) && (await ed20()));
  await e20(); await list(p20); await p20.click('.m2-ri[data-win="set"]').catch(function () {}); await p20.waitForTimeout(500);
  await p20.click('#m2-setwin .m2-set-rm[data-rm="site"] input').catch(function () {}); await p20.waitForTimeout(400);
  ok('20. the row ticked in Settings: on, the row stays for the visit', (await row20()) === 'on', await row20());
  await e20();
  ok('20. on again: the window', !!(await win20()));
  await p20.close();

  // 16. the GitHub tab emptied: the tabs stay, GitHub chosen with Deleted in sight; Cmd+Z brings the map back there
  ['maps/' + ID + '.xml', 'maps/' + ID + '.md', 'maps/' + ID3 + '.xml', 'maps/' + ID3 + '.md', 'maps/' + ID4 + '.sbgn', 'maps/' + ID4 + '.md'].concat(Object.keys(D.files).filter(function (f) { return /^maps\/copy-of-/.test(f); })).forEach(function (f) { delete D.files[f]; });   // the copy of 18 too
  commit('only the second'); extra = [];
  var mod16 = process.platform === 'darwin' ? 'Meta' : 'Control', p16 = await mk(true); await load(p16, ID2); await list(p16);
  var bin16 = function () { return p16.$eval('#m2-list .m2-bin', function (h) { return h.textContent; }).catch(function () { return ''; }); };
  ok('16. one private map: GitHub chosen', (await sw(p16)) === 'Website GitHub*' && (await count(p16, ID2)) === 1, await sw(p16));
  var r16 = await row(p16, ID2); await r16.click({ button: 'right' }); await p16.waitForTimeout(300);
  await p16.click('.m2-cx[role="menu"] > button:text-is("Delete map")'); await p16.waitForTimeout(3000);
  ok('16. its only map deleted: the tabs stay, GitHub chosen, Deleted (1) in sight', (await sw(p16)) === 'Website GitHub*' && /^Deleted \(1\)/.test(await bin16()) && !(await p16.$('#m2-list .m2-map:not(.m2-binned)[data-id="' + ID2 + '"]')), (await sw(p16)) + ' | ' + await bin16());
  await p16.keyboard.press(mod16 + '+z'); await p16.waitForTimeout(3000);
  ok('16. Cmd+Z: the map back in sight, GitHub still chosen', (await sw(p16)) === 'Website GitHub*' && !!(await p16.$('#m2-list .m2-map:not(.m2-binned)[data-id="' + ID2 + '"]')), await sw(p16));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
