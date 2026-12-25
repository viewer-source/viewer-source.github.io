// Delete map on the map being edited, in every way maps are kept: in this browser, in a folder, on GitHub; GraphML,
// SBGN-ML and CellDesigner. The map is copied from an example, opened for editing, moved (Cmd+A, an arrow), and deleted
// at once, from the list's menu or by Cmd+Delete (Ctrl+Delete elsewhere) with nothing selected:
//   1. editing ends, the map in Deleted, out of the list; the map shown is not edited any more.
//   2. Cmd+Delete with something selected on the map: the map kept (the key is for the selection).
//   3. In this browser: its record hidden; after a reload still in Deleted.
//   4. In a folder: its file in Deleted/, none of it left at the folder's top, also after the last move's write.
//   5. On GitHub: its page has deleted:, the move saved in its file before or after; after a reload still in Deleted.
// The folder is played by the browser's private file system, GitHub by tests/lib/gh-mock.js. The Website tab's rows
// (public versions) offer no Delete map: tests/spaces.js, 6.
//   node tests/delete-editing.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var shownId = require('./lib/shown-id.js');   // the map shown, as its list id
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var { chromium } = require('playwright'), path = require('path');
var M = require('./lib/messages.js');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var MAPS = [['GraphML', 'test-glycolysis-graphml'], ['SBGN-ML', 'test-colour-glycolysis-sbgn'], ['CellDesigner', 'test-tag-celldesigner']];
var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
(async function () {
  var b = await chromium.launch(), errs = [];
  async function run(how) {   // how: 'browser', 'folder', 'github'
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), S = null;
    page.on('pageerror', function (e) { errs.push(how + ': ' + e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
    await page.addInitScript(function () { window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); }; });
    if (how === 'github') {
      S = await require('./lib/gh-mock.js')(page, ctx, base);
      // the owner's own maps on GitHub (the GitHub tab): copies of the three examples' files, listed in maps/
      var idx = await (await ctx.request.get(new URL('index.json', base).href)).json();
      S.listing = [];
      for (var mm of MAPS) {
        var e = idx.filter(function (x) { return x.id === mm[1]; })[0], own = 'del-edit-' + mm[0].toLowerCase(), ext = mm[0] === 'GraphML' ? '.graphml' : mm[0] === 'SBGN-ML' ? '.sbgn' : '.xml';
        S.files['maps/' + own + ext] = await (await ctx.request.get(new URL(e.downloads[0].url, base).href)).text();
        S.files['maps/' + own + '.md'] = '---\ntitle: "Del edit ' + mm[0] + '"\n---\n';
        S.listing.push('maps/' + own + ext, 'maps/' + own + '.md');
      }
      await page.addInitScript(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    }
    var ids = function () { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
    var binned = function () { return page.$$eval('#m2-list .m2-binned', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
    var editing = function () { return page.evaluate(function () { return !!document.querySelector('.m2-editing'); }); };
    var hash = async function () { return decodeURIComponent(await shownId(page)).replace(/^[a-z0-9]+\//, ''); };   // a map of this browser by its list id (its address is its ID)
    var list = async function () { if (!(await page.$('#m2-list:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list', { state: 'visible', timeout: 30000 }); await settle(page, 300); };   // a tab emptied by the deletes holds no map, only Deleted
    var menu = async function (sel, item) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); };
    var mineTab = async function () { var t = await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="false"]'); if (t) { await t.click(); await settle(page, 800); } };
    var openBin = async function () { var h = await page.$('#m2-list .m2-bin.m2-shut'); if (h) { await h.click(); await settle(page, 300); } };
    var load = async function (h) { await page.goto(await mapAddr.url(base + '#' + h), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); };
    var editOn = async function () { await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('.m2-editing', { timeout: 30000 }); await settle(page, 2500); };
    var move = async function () { await page.mouse.click(700, 500); await page.keyboard.press(mod + '+a'); await settle(page, 200); await page.keyboard.press('ArrowRight'); await settle(page, 150); };
    var folderFiles = function () { return page.evaluate(async function () { var out = []; var d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true }); async function walk(h, pre) { for await (var [n, x] of h.entries()) { if (x.kind === 'file') out.push(pre + n); else if (n !== '.viewer') await walk(x, pre + n + '/'); } } await walk(d, ''); return out; }); };
    var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };

    await load(MAPS[0][1]);
    if (how === 'folder') { await editOn(); await M.chooseFolder(page); await settle(page, 2500); await page.click('.m2-ri[data-win="edit"]'); await settle(page, 1500); }
    var made = [];
    for (var i = 0; i < MAPS.length; i++) {
      var fmt = MAPS[i][0], src = MAPS[i][1], t = how + ', ' + fmt + ': ';
      await load(src);
      await list(); await mineTab();
      var had = await ids(), id;
      if (how === 'github') {   // the owner's own map, opened from the GitHub tab
        id = had.filter(function (x) { return /del-edit-/.test(x) && x.indexOf(fmt.toLowerCase()) >= 0; })[0];
        if (!id) { ok(t + 'the owner\'s own map listed', false, had.join(',')); continue; }
        await page.click('#m2-list .m2-map[data-key~="' + id + '"]'); await settle(page, 2500);
      } else {
      await menu('#m2-list .m2-map[data-key~="' + src + '"]', 'Make a copy'); await settle(page, how === 'github' ? 5000 : 2500);
      await mineTab();
      id = (await ids()).filter(function (x) { return had.indexOf(x) < 0; })[0] || await hash();
      if (!id || id === src) { ok(t + 'a copy made', false, String(id)); continue; }
      if ((await hash()) !== id) { await page.click('#m2-list .m2-map[data-key~="' + id + '"]'); await settle(page, 2000); }
      }
      await editOn();
      await move();
      if (i === 1) {   // Cmd+Delete: with the selection kept, then with nothing selected
        await page.keyboard.press(mod + '+Delete'); await settle(page, 800);
        ok(t + mod + '+Delete with a selection on the map: the map kept', (await ids()).indexOf(id) >= 0 && (await editing()));
        await page.keyboard.press('Escape'); await settle(page, 200);
        await list();
        await page.keyboard.press(mod + '+Delete');
      } else { await page.click('.m2-ri[data-win="list"]'); await menu('#m2-list .m2-map[data-key~="' + id + '"]', 'Delete map'); }
      await settle(page, 4000); await list(); await mineTab(); await openBin();
      ok(t + 'editing ended, in Deleted, out of the list', !(await editing()) && (await ids()).indexOf(id) < 0 && (await binned()).indexOf(id) >= 0, (await editing()) + ' ' + (await binned()).join(','));
      made.push([id, fmt]);
    }
    await settle(page, 3000);   // every write settled (the last move's own included)
    if (how === 'browser') {
      var rs = await recs();
      ok(how + ': every record hidden', made.every(function (m) { var r = rs.filter(function (x) { return x.id === m[0]; })[0]; return r && r.hidden; }));
    }
    if (how === 'folder') {
      var fs1 = await folderFiles();
      ok(how + ': three files in Deleted/, none of them at the top', fs1.filter(function (f) { return /^Deleted\//.test(f); }).length >= 3 && !fs1.some(function (f) { return /^copy-of-/i.test(f); }), fs1.join(' | '));
    }
    if (how === 'github') {
      var pages = Object.keys(S.files).filter(function (p) { return /^maps\/del-edit-.*\.md$/.test(p); });
      ok(how + ': the three maps\' pages each with deleted:', pages.length >= 3 && pages.every(function (p) { return /^deleted: /m.test(S.files[p]); }), pages.map(function (p) { return p + (/^deleted: /m.test(S.files[p]) ? ' deleted' : ' NOT'); }).join(', '));
      S.built = {};
    }
    if (how !== 'github') {   // GitHub's build is not played here, so a reload would list what the build gives
      await load(MAPS[0][1]); await list(); await mineTab(); await openBin();
      var bn = await binned(), live = await ids();
      ok(how + ': after a reload every copy in Deleted, none in the list', made.every(function (m) { return bn.indexOf(m[0]) >= 0 && live.indexOf(m[0]) < 0; }), bn.join(','));
    }
    await ctx.close();
  }
  for (var how of ['browser', 'folder', 'github']) { try { await run(how); } catch (e) { ok(how + ': ran to the end', false, e.message.split('\n')[0]); } }
  ok('no script errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
