// The list's right-click menu on a map (own.js listItems) and maps moved between groups, on the root page.
//   No token (GitHub answers 404; the reader's maps in this browser):
//   1. On a reader's own map: Rename map, Cut, Copy, Make a copy first, in that order; Delete map the menu's last line,
//      under a line of its own; of the list's items New folder alone (offered anywhere in the list), a group of its own,
//      not the new maps or Open all folders, as Finder's menu on a file.
//   2. Make a copy of it: Copy of <name>, the row right under the original, the copy opened (the address its id), no
//      name field open.
//   3. Make a copy of a site map (GraphML): Copy of <its name>, right under the original, opened.
//   3b. The same for a map of the site's example groups in SBML and SBGN-ML, the first of each the demo lists: the item
//      offered, the copy opened, its text the format of the original; a format the demo lists none of is said as not run.
//   4. A reader's own map dragged by its name onto a map of a site group: in that group; after a reload too.
//   5. A site map (not a published copy; 5b a published copy, kept in this browser without a token) dragged by its name onto a map of another
//      group: in that group; after a reload too (kept in this browser).
//   With a token (GitHub played by this script: a repository in memory, blob shas as git makes them):
//   6. On a site map with a page: Rename map, Cut, Copy, Make a copy first; Delete map last, under a line.
//   7. A site map dragged into another group: its maps/<id>.md written with that group (the move on the site).
//   8. Cut, then Paste on another group's heading: its page's group written too, the map first in that group in the list.
//   No script error, no dialog.
//   node tests/list-map-menu.js [base address] [--local]   (--local: the working tree's editor routed in)
var mapAddr = require('./lib/map-id.js');
var shownId = require('./lib/shown-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), clip = require('./lib/clip.js');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/', ed = local ? require('./editor-now.js')(path.join(__dirname, '..')) : null;
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var mk = async function () {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    if (ed) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { dialogs.push(d.message()); d.accept().catch(function () {}); });
    return page;
  };
  var H = function (page) {
    var o = {};
    o.list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
    o.load = async function (h) {
      await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + h), { waitUntil: 'load' });
      await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); await o.list();
    };
    o.menuOf = async function (sel) {   // the menu's lines: names, '|' for a line
      await o.list(); await page.click(sel, { button: 'right' }); await settle(page, 300);
      var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : x.classList.contains('m2-cx-sub') ? x.firstChild.textContent.trim() : '|'; }); });
      await page.keyboard.press('Escape'); await settle(page, 200);
      return l;
    };
    o.menu = async function (sel, item) { await o.list(); await page.click(sel, { button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 2000); };
    o.ids = function () { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
    o.row = function (id) { return page.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (x) { return [x.querySelector('.m2-name').textContent, x.dataset.group || '']; }).catch(function () { return null; }); };
    o.hash = function () { return shownId(page); };   // the map shown, as its list id (a map of this browser is addressed by its ID)
    o.toList = async function () { await page.keyboard.press('Escape'); await page.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(page, 800); if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="edit"]').catch(function () {}); await settle(page, 800); await page.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(page, 800); } await o.list(); };
    o.drag = async function (id, onto) {   // a map pressed on its name and dropped on the upper part of another map's row
      await page.$eval('#m2-list', function (x) { x.scrollTop = 0; });
      var src = await page.$('#m2-list .m2-map[data-key~="' + id + '"] .m2-name'); await src.scrollIntoViewIfNeeded();
      var s = await src.boundingBox(), t = await (await page.$('#m2-list .m2-map[data-key~="' + onto + '"]')).boundingBox();
      if (!t || t.y < 0 || t.y > 880) { var d = await page.$('#m2-list .m2-map[data-key~="' + onto + '"]'); await d.scrollIntoViewIfNeeded(); t = await d.boundingBox(); s = await (await page.$('#m2-list .m2-map[data-key~="' + id + '"] .m2-name')).boundingBox(); }
      if (s.y < 0 || s.y + s.height > 880) {   // the source past the window's edge (a long list): the list scrolled to bring it up, both measured again
        await page.$eval('#m2-list', function (x, d) { x.scrollTop += d; }, Math.round(s.y - 700)); await settle(page, 200);
        s = await (await page.$('#m2-list .m2-map[data-key~="' + id + '"] .m2-name')).boundingBox(); t = await (await page.$('#m2-list .m2-map[data-key~="' + onto + '"]')).boundingBox();
      }
      await page.mouse.move(s.x + 5, s.y + s.height / 2); await page.mouse.down();
      // rows further apart than the window (a long list): held at the list's edge, which scrolls it (atlas-app.html mark), as a person does, until the target is in sight
      var lb = await (await page.$('#m2-list')).boundingBox(), edge = t.y > s.y ? lb.y + lb.height - 10 : lb.y + 10;
      for (var n = 0; n < 400 && (t.y < lb.y + 40 || t.y + t.height > lb.y + lb.height - 40); n++) {
        await page.mouse.move(s.x + 5 + (n % 2), edge);
        if (n % 10 === 9) t = await (await page.$('#m2-list .m2-map[data-key~="' + onto + '"]')).boundingBox();
      }
      await page.mouse.move(s.x + 5, t.y + t.height * 0.3, { steps: 12 }); await page.mouse.up(); await settle(page, 2000);
    };
    return o;
  };
  // the site's maps, two groups to move between
  var site = function (page) { return page.$$eval('#m2-list .m2-map:not(.m2-binned):not(.m2-mine)', function (l) { return l.map(function (x) { return [x.dataset.stem, x.dataset.group || '', x.querySelector('.m2-name').textContent]; }); }); };

  // without a token
  var page = await mk(), o = H(page);
  await page.route('https://api.github.com/**', function (r) { r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }); });
  await o.load('test-acly-graphml');
  await o.menu('#m2-list .m2-group:not(.m2-link-group) >> nth=0', 'New SBGN-ML map'); var a = await o.hash(); await o.toList();
  var M = await o.menuOf('#m2-list .m2-map[data-key~="' + a + '"]');
  ok('1. own map: Rename map, Cut, Copy, Make a copy first', M.slice(0, 4).join() === 'Rename map,Cut,Copy,Make a copy', M.join(' / '));
  ok('1. Delete map the last line, under a line of its own', M[M.length - 1] === 'Delete map' && M[M.length - 2] === '|' && M.indexOf('Delete map') === M.length - 1, M.join(' / '));
  ok('1. the map\'s own items, New folder alone of the list\'s: no new maps or Open all folders', !M.some(function (k) { return /^(New SBGN-ML map|New CellDesigner map|Add map from file|Restore example maps|Open all folders|Close all folders)$/.test(k); }), M.join(' / '));
  var nfAt = M.indexOf('New folder');
  ok('1. New folder, a group of its own under the map\'s items', nfAt > 0 && M[nfAt - 1] === '|' && M[nfAt + 1] === '|', M.join(' / '));
  var n0 = (await o.row(a))[0];
  await o.menu('#m2-list .m2-map[data-key~="' + a + '"]', 'Make a copy');
  var cp = await o.hash(), I = await o.ids();
  ok('2. Make a copy: the copy opened', cp !== a && I.indexOf(cp) >= 0, a + ' -> ' + cp);
  ok('2. named Copy of <name>', ((await o.row(cp)) || [])[0] === 'Copy of ' + n0, JSON.stringify(await o.row(cp)));
  ok('2. right under the original', I.indexOf(cp) === I.indexOf(a) + 1, I.slice(0, 5).join());
  ok('2. no name field open', !(await page.$('#m2-list input.m2-map-edit')));
  await o.toList();
  var S = await site(page), sm = S.filter(function (x) { return /-graphml$/.test(x[0]); })[0];
  await o.menu('#m2-list .m2-map[data-key~="' + sm[0] + '"]', 'Make a copy');
  var cp2 = await o.hash(); I = await o.ids();
  ok('3. a site map copied: Copy of <its name>, opened', cp2 !== sm[0] && ((await o.row(cp2)) || [])[0] === 'Copy of ' + sm[2], cp2 + ' ' + JSON.stringify(await o.row(cp2)));
  ok('3. right under the original', I.indexOf(cp2) === I.indexOf(sm[0]) + 1, I.indexOf(sm[0]) + ' ' + I.indexOf(cp2));
  await o.toList();
  // the example maps by format, among those the demo lists now (any of them may be deleted): the first SBML map and the
  // first SBGN-ML map of the example groups
  var exOf = await page.evaluate(function () { return fetch('index.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (l) {
    var first = function (lab) { var m = l.filter(function (x) { return !x.deleted && /^(SBGN samples|SBML|CellDesigner samples)/.test(x.group || '') && x.downloads && x.downloads[0] && x.downloads[0].label === lab; })[0]; return m ? m.id : null; };
    return { sbml: first('SBML'), sbgn: first('SBGN-ML') };
  }); });
  var EXS = [[exOf.sbml, '<sbml', 'SBML'], [exOf.sbgn, '<sbgn', 'SBGN-ML']].filter(function (x) { if (!x[0]) console.log('not run 3b. ' + x[2] + ': the demo lists no ' + x[2] + ' map in its example groups'); return x[0]; });
  for (var ex of EXS) {
    var row = await o.row(ex[0]);
    if (!row) { ok('3b. ' + ex[0] + ' in the list', false); continue; }
    var MX = await o.menuOf('#m2-list .m2-map[data-key~="' + ex[0] + '"]');
    ok('3b. ' + ex[0] + ': Make a copy offered', MX.indexOf('Make a copy') >= 0, MX.join(' / '));
    if (MX.indexOf('Make a copy') < 0) continue;
    await page.keyboard.press('Escape');
    await o.menu('#m2-list .m2-map[data-key~="' + ex[0] + '"]', 'Make a copy');
    await settle(page, 3000);
    var cx = await o.hash(); I = await o.ids();
    ok('3b. ' + ex[0] + ' copied: Copy of <its name>, opened, right under it', cx !== ex[0] && ((await o.row(cx)) || [])[0] === 'Copy of ' + row[0] && I.indexOf(cx) === I.indexOf(ex[0]) + 1, cx + ' ' + JSON.stringify(await o.row(cx)));
    var tx = await page.evaluate(function (id) { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onerror = function () { res(null); }; q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { var r = g.result.filter(function (x) { return x.id === id; })[0]; res(r ? String(r.text || '').slice(0, 400) : null); }; g.onerror = function () { res(null); }; } catch (e) { res('err ' + e.message); } }; }); }, cx);
    ok('3b. ' + ex[0] + ': the copy\'s text is ' + ex[1], !!tx && tx.indexOf(ex[1]) >= 0, String(tx).slice(0, 120));
    await o.toList();
  }
  // 4. the own map dragged onto a site map of a site group
  S = await site(page);
  var tgt = S.filter(function (x) { return x[1] && x[1] !== sm[1]; })[0];
  await o.drag(a, tgt[0]);
  ok('4. own map dragged into the site group ' + tgt[1], ((await o.row(a)) || [])[1] === tgt[1], JSON.stringify(await o.row(a)));
  // 5. a site map dragged into another group
  // the mover not a published copy (setup 2: the site's first groups hold them), which moves only with a token (own.js movable)
  S = await site(page);
  var pub = await page.evaluate(function () { return fetch('index.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (l) { return l.filter(function (m) { return m.published; }).map(function (m) { return m.id; }); }); });
  var g0 = S[0][1], free = S.filter(function (x) { return pub.indexOf(x[0]) < 0 && x[0] !== sm[0] && x[0] !== cp2; });
  var mover = free.filter(function (x) { return x[1] && x[1] !== g0; })[1] || free.filter(function (x) { return x[1] !== g0; })[0];
  await o.drag(mover[0], S[0][0]);
  ok('5. site map dragged into ' + g0, ((await o.row(mover[0])) || [])[1] === g0, mover[1] + ' -> ' + JSON.stringify(await o.row(mover[0])));
  await page.reload({ waitUntil: 'load' }); await settle(page, 4000); await o.list();
  ok('4. after a reload: still in ' + tgt[1], ((await o.row(a)) || [])[1] === tgt[1], JSON.stringify(await o.row(a)));
  ok('5. after a reload: still in ' + g0, ((await o.row(mover[0])) || [])[1] === g0, JSON.stringify(await o.row(mover[0])));
  // 5b. a published copy moved the same way, with no token: kept in this browser
  S = await site(page);
  var pt = S.filter(function (x) { return x[1] && pub.indexOf(x[0]) < 0 && x[0] !== sm[0] && x[0] !== cp2; }).filter(function (x) { return S.some(function (y) { return pub.indexOf(y[0]) >= 0 && y[1] !== x[1]; }); })[0];
  var pm = pt && S.filter(function (x) { return pub.indexOf(x[0]) >= 0 && x[1] !== pt[1]; })[0];
  ok('5b. a published copy listed', !!pm && !!pt, JSON.stringify(S.slice(0, 6)));
  if (pm && pt) {
    await o.drag(pm[0], pt[0]);
    ok('5b. published copy dragged into ' + pt[1], ((await o.row(pm[0])) || [])[1] === pt[1], pm[1] + ' -> ' + JSON.stringify(await o.row(pm[0])));
    await page.reload({ waitUntil: 'load' }); await settle(page, 4000); await o.list();
    ok('5b. after a reload: still in ' + pt[1], ((await o.row(pm[0])) || [])[1] === pt[1], JSON.stringify(await o.row(pm[0])));
  }
  await page.context().close();

  // with a token, GitHub played by the script
  page = await mk(); o = H(page);
  var files = {}, blobs = {}, trees = {}, commits = 0, puts = [], SID = null;
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file' }; }));
    if (rest === '/git/blobs' && meth === 'POST') { var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), s = gitSha(t); blobs[s] = t; return json(201, { sha: s }); }
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + commits } });
    if (/^\/git\/commits\/c\d+$/.test(rest)) return json(200, { tree: { sha: 't' + commits } });
    if (rest === '/git/trees' && meth === 'POST') { var id = 'n' + Object.keys(trees).length; trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
    if (rest === '/git/commits' && meth === 'POST') { var d0 = JSON.parse(r.postData()); trees['c:' + (commits + 1)] = trees[d0.tree]; return json(201, { sha: 'c' + (commits + 1) }); }
    if (rest === '/git/refs/heads/main' && meth === 'PATCH') { commits++; (trees['c:' + commits] || []).forEach(function (e) { puts.push(e.path); if (e.sha === null) delete files[e.path]; else files[e.path] = e.content != null ? e.content : blobs[e.sha]; }); return json(200, {}); }
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && meth === 'PUT') { var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData()); puts.push(p); if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'sha does not match' }); files[p] = Buffer.from(d.content, 'base64').toString('utf8'); return json(200, { content: { sha: gitSha(files[p]) } }); }
    if (c) { var p2 = decodeURIComponent(c[1]); if (files[p2] == null) return json(404, { message: 'Not Found' }); return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') }); }
    return json(404, { message: 'Not Found' });
  });
  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await o.load('test-acly-graphml');
  S = await site(page);
  // two site maps with a page (held by the script's repository), of different groups
  var p1 = S.filter(function (x) { return /-graphml$/.test(x[0]) && x[1]; })[0], p2 = S.filter(function (x) { return x[1] && x[1] !== p1[1] && !/^(SBGN samples|SBML|CellDesigner samples)/.test(x[1]); })[0];   // not the example groups (published/), which take no page
  [p1, p2].forEach(function (x) { files['maps/' + x[0] + '.md'] = '---\ntitle: "' + x[2] + '"\ntopic: "' + x[2] + '"\ngroup: "' + x[1] + '"\norder: 5\n---\nIts text.\n'; });
  await page.reload({ waitUntil: 'load' }); await settle(page, 4000); await o.list();
  M = await o.menuOf('#m2-list .m2-map[data-key~="' + p1[0] + '"]');
  ok('6. site map with a token: Rename map, Cut, Copy, Make a copy first', M.slice(0, 4).join() === 'Rename map,Cut,Copy,Make a copy', M.join(' / '));
  ok('6. Delete map the last line, under a line of its own', M[M.length - 1] === 'Delete map' && M[M.length - 2] === '|', M.join(' / '));
  puts = [];
  await o.drag(p1[0], p2[0]); await settle(page, 2000);
  var g7 = (files['maps/' + p1[0] + '.md'].match(/^group: "(.*)"$/m) || [])[1];
  ok('7. dragged into ' + p2[1] + ': in that group in the list', ((await o.row(p1[0])) || [])[1] === p2[1], JSON.stringify(await o.row(p1[0])));
  ok('7. and its page written with that group', puts.indexOf('maps/' + p1[0] + '.md') >= 0 && g7 === p2[1], puts.join() + ' group ' + g7);
  puts = [];
  await o.list(); await clip.cutPaste(page, '#m2-list .m2-map[data-key~="' + p1[0] + '"]', p1[1], 3000);
  var g8 = (files['maps/' + p1[0] + '.md'].match(/^group: "(.*)"$/m) || [])[1];
  var first8 = await page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (x) { return (x.dataset.group || '') === g; }).map(function (x) { return x.dataset.stem; })[0]; }, p1[1]);
  ok('8. Cut and Paste back to ' + p1[1] + ': its page written with that group', puts.indexOf('maps/' + p1[0] + '.md') >= 0 && g8 === p1[1], puts.join() + ' group ' + g8);
  ok('8. first in that group in the list', first8 === p1[0], first8);
  ok('no dialog', !dialogs.length, dialogs.join(' | '));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
