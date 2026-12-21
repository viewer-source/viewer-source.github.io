// The switch from GitHub to a folder and back (own.js moveOut, moveBack; core.js askOff): with a token, Disconnect offers
// Copy to a folder, then disconnect; the site's maps are copied into the folder (read back), the token removed only
// then, each map shown once (its copy in the site's place), GitHub unchanged. A copy changed in the folder (as yEd or
// CellDesigner would) is read again; connected again, only that one is saved over its file on GitHub, the unchanged ones
// give their place back to the site's maps, and no map is listed twice at any step. A copy stopped halfway (GitHub
// refusing a file) leaves the token and the list as they were. GitHub is played by this script (the site's published
// files as the data repository), the folder by the browser's private file system. Four maps of the demo: CellDesigner,
// GraphML, SBGN-ML.
// Each copy is written into its group's folder inside the folder (own.js diskSync).
//   node tests/gh-to-folder.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var KEEP = ['test-colour-test', 'test-glycolysis-graphml', 'test-colour-glycolysis-sbgn', 'test-tag-celldesigner'];
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  await page.addInitScript(function () { window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); }; });
  page.on('pageerror', function (e) { errs.push(e.message); });
  var S = await require('./lib/gh-mock.js')(page, ctx, base, KEEP), files = S.files, gitSha = S.gitSha;   // GitHub played here
  // the list's maps, in both tabs where the connected owner has them (Website and GitHub, book/keeping.md): each tab read,
  // the one open first, then the tab open before pressed again
  var rows = async function (f) {
    var all = await page.$$eval('#m2-list .m2-map', f), first = all, tabs = await page.$$eval('#m2-list .m2-spaces button', function (l) { return l.map(function (x) { return x.getAttribute('aria-pressed') === 'true'; }); });
    if (tabs.length < 2) return all;
    var on = tabs.indexOf(true), other = on ? 0 : 1;
    await page.click('#m2-list .m2-spaces button >> nth=' + other); await settle(page, 800);
    var second = await page.$$eval('#m2-list .m2-map', f);
    all = all.concat(second); all.parts = [first, second];   // each tab its own list: a published map is in both
    await page.click('#m2-list .m2-spaces button >> nth=' + on); await settle(page, 800);
    return all;
  };
  var ids = function () { return rows(function (l) { return l.map(function (x) { return x.dataset.id; }); }); };
  var titles = function () { return rows(function (l) { return l.map(function (x) { var n = x.querySelector('.m2-name'); return (n || x).textContent.trim(); }); }); };   // the name alone, not the extension beside it
  var twice = function (a) { return [].concat.apply([], (a.parts || [a]).map(function (p) { return p.filter(function (x, i) { return p.indexOf(x) !== i; }); })); };   // listed twice within one tab
  var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };
  // the folder's files by name, in the folder itself and the folders inside it (each map's in its group's), not Deleted/
  var inFolder = function () { return page.evaluate(async function () { var o = [], walk = async function (d, top) { for await (var h of d.values()) { if (h.kind === 'file') o.push(h.name); else if (!(top && h.name === 'Deleted') && h.name.charAt(0) !== '.') await walk(h, false); } }; await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true }), true); return o.sort(); }); };
  var FIND = 'async function find(d, n, top) { try { return await d.getFileHandle(n); } catch (e) {} for await (var h of d.values()) if (h.kind === "directory" && !(top && h.name === "Deleted") && h.name.charAt(0) !== ".") { var x = await find(h, n, false); if (x) return x; } return null; }';
  var token = function () { return page.evaluate(function () { return localStorage.getItem('atlas-edit-token'); }); };
  var open = async function () { await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 3000); };
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); await settle(page, 500); };
  // connected again as a person would: Switch where maps are saved, from the folder, Work on GitHub, the token, Connect
  var byWindow = async function (tag) {
    await list(); await page.click('#m2-list .m2-map'); await settle(page, 1500);   // a map of the list open, as a person would
    await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-ed-gh-off', { state: 'visible', timeout: 30000 }); await page.click('#m2-ed-gh-off');
    await page.waitForSelector('.m2-ask', { timeout: 10000 });
    var w = await page.$eval('.m2-ask-pick', function (e) { return { now: e.querySelector('.m2-ask-now').textContent, cards: Array.prototype.map.call(e.querySelectorAll('.m2-ask-opt b'), function (b) { return b.textContent; }) }; });
    ok(tag + ' from the folder: Now Folder, GitHub, then this browser', /^Now: Folder \(/.test(w.now) && w.cards.join('|') === 'Work on GitHub|Work in this browser', JSON.stringify(w));
    await page.click('.m2-ask-gh');   // Work on GitHub: the token field at once
    await page.fill('.m2-ask-tin', 'test-token'); await page.keyboard.press('Enter');
    await page.waitForSelector('.m2-ask-switch', { state: 'detached', timeout: 15000 });
    ok(tag + ' the token kept by Connect', (await token()) === 'test-token');
  };
  var askOff = async function () { await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-ed-gh-off', { state: 'visible', timeout: 30000 }); await page.click('#m2-ed-gh-off'); await page.waitForSelector('.m2-ask', { timeout: 10000 }); };

  await page.goto(await mapAddr.url(base + '#test-colour-test'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await open(); await list();
  var before = await ids();
  ok('0. connected: the four maps, each once', new Set(before).size === 4 && !twice(before).length, before.join(' '));

  // a copy refused halfway: nothing changes
  S.refuse = 'maps/test-tag-celldesigner.xml';
  await askOff();
  ok('1. Disconnect offers the copy, Cancel focused', !!(await page.$('.m2-ask-copy')) && (await page.evaluate(function () { return document.activeElement.className; })) === 'm2-ask-no');
  await page.click('.m2-ask-copy');
  await page.waitForSelector('.m2-ask-say.m2-ask-bad', { timeout: 60000 }).catch(function () {});
  var said = await page.$eval('.m2-ask-say', function (e) { return e.textContent; }).catch(function () { return ''; });
  ok('1. refused halfway: said in the window, still connected', /Not copied, still on GitHub/.test(said) && (await token()) === 'test-token', said);
  await page.keyboard.press('Escape'); await settle(page, 800);
  await list();
  var mid = await ids();
  ok('1. the list as before, no copies left in it', JSON.stringify(mid) === JSON.stringify(before) && !(await recs()).some(function (r) { return r.from; }), mid.join(' '));

  // the copy
  S.refuse = null; S.puts = [];
  await askOff(); await page.click('.m2-ask-copy');
  await page.waitForSelector('.m2-ask-done:not([hidden])', { timeout: 120000 });
  var doneSaid = await page.$eval('.m2-ask-done', function (e) { return e.textContent; });
  ok('2. the window says where it now works, OK closes it', /Working from .*Every change is saved in this folder/.test(doneSaid), doneSaid);
  await page.click('.m2-ask-ok'); await page.waitForSelector('.m2-ask', { state: 'detached', timeout: 5000 });
  await settle(page, 2500);
  var rs = (await recs()).filter(function (r) { return r.from; }), fl = await inFolder();
  ok('2. copied: four copies, their files in the folder (the one stopped before reused, not doubled)', rs.length === 4 && fl.filter(function (n) { return /\.(xml|graphml|sbgn)$/.test(n); }).length === 4, fl.join(' '));
  var paths = await page.evaluate(async function () { var o = [], walk = async function (d, p) { for await (var h of d.values()) { var q = p ? p + '/' + h.name : h.name; if (h.kind === 'file') o.push(q); else if (h.name !== 'glyphs' && h.name.charAt(0) !== '.') await walk(h, q); } }; await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('maps'), ''); return o; });
  ok('2. each copy in its group\'s folder (Tests/)', paths.filter(function (n) { return /^Tests\/[^/]+\.(xml|graphml|sbgn)$/.test(n); }).length === 4, paths.join(' '));
  ok('2. each copy\'s file as GitHub has it', rs.every(function (r) { return r.text === files[r.from.path] && r.from.sha === gitSha(files[r.from.path]); }), JSON.stringify(rs.map(function (r) { return [r.from.path, r.text === files[r.from.path], r.from.sha === gitSha(files[r.from.path] || ''), (r.text || '').length, (files[r.from.path] || '').length]; })));
  ok('2. token removed only after, GitHub unchanged', (await token()) === null && S.puts.length === 0, String(S.puts));
  await list();
  var after = await ids(), tt = await titles();
  ok('2. each map listed once, from the folder', after.length === 4 && after.every(function (x) { return /^mine-/.test(x); }) && !twice(tt).length, after.join(' ') + ' | ' + tt.join(' / '));
  var red = (await M.list(page)).map(function (e) { return e.text; }).join(' | ');   // said as a note, kept in the list
  ok('2. said: copied, saved there from now on', /4 maps copied to .* and saved there from now on/.test(red), red);

  // a reload: still once each, read from the folder; a file changed there as another program would
  await open(); await list();
  after = await ids();
  ok('3. after a reload: still each map once', after.length === 4 && after.every(function (x) { return /^mine-/.test(x); }), after.join(' '));
  var changed = rs.filter(function (r) { return r.from.site === 'test-colour-test'; })[0];
  await page.evaluate(async function (a) {
    var find = eval('(' + a[1] + ')'), name = a[0];
    var d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps'), h = await find(d, name, true), t = await (await h.getFile()).text();
    var w = await h.createWritable(); await w.write(t.replace('</sbml>', '<!-- changed in the folder -->\n</sbml>')); await w.close();
  }, [changed.file, FIND]);
  await open(); await list();
  var c2 = (await recs()).filter(function (r) { return r.id === changed.id; })[0];
  ok('3. the file changed in the folder read again into its copy', c2 && /changed in the folder/.test(c2.text));
  after = await ids();
  ok('3. still each map once', after.length === 4 && !twice(after).length, after.join(' '));

  // while in the folder: one copy renamed, one deleted (as the list's menu would leave their records)
  var tagC = rs.filter(function (r) { return r.from.site === 'test-tag-celldesigner'; })[0], glyC = rs.filter(function (r) { return r.from.site === 'test-glycolysis-graphml'; })[0];
  await page.evaluate(function (a) { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { var st = q.result.transaction('mine', 'readwrite').objectStore('mine'), g1 = st.get(a[0]); g1.onsuccess = function () { var r = g1.result; r.title = 'Renamed in the folder'; st.put(r, r.id); var g2 = st.get(a[1]); g2.onsuccess = function () { var r2 = g2.result; r2.hidden = true; r2.deleted = Date.now(); st.put(r2, r2.id); }; }; st.transaction.oncomplete = function () { res(); }; }; }); }, [tagC.id, glyC.id]);

  // connected again
  S.puts = [];
  await page.reload({ waitUntil: 'load' }); await settle(page, 3000); await byWindow('4.'); await settle(page, 3000); await list();
  var mapPuts = S.puts.filter(function (p) { return !/\.md$/.test(p); });
  ok('4. all back cleanly: no window', !(await page.$('.m2-back')));
  ok('4. connected again: only the changed map saved to GitHub', mapPuts.length === 1 && mapPuts[0] === changed.from.path && /changed in the folder/.test(files[changed.from.path]), String(S.puts));
  ok('4. the renamed copy: its page renamed on GitHub', /Renamed in the folder/.test(files['maps/test-tag-celldesigner.md'] || ''), files['maps/test-tag-celldesigner.md']);
  ok('4. the deleted copy: its site map in Deleted on GitHub', /deleted:/.test(files['maps/test-glycolysis-graphml.md'] || ''), files['maps/test-glycolysis-graphml.md']);
  rs = await recs();
  ok('4. no copy waiting any more', !rs.some(function (r) { return r.from; }), JSON.stringify(rs.map(function (r) { return [r.id, r.site]; })));
  after = await ids(); tt = await titles();
  ok('4. each map listed once (the changed one from this browser until the build has its save), the deleted one gone', after.length === 3 && !twice(tt).length && after.filter(function (x) { return /^mine-/.test(x); }).length === 1 && after.indexOf('test-colour-test') < 0 && after.indexOf('test-glycolysis-graphml') < 0, after.join(' ') + ' | ' + tt.join(' / '));
  ok('4. the renamed one under its new name', tt.some(function (x) { return /Renamed in the folder/.test(x); }) && !tt.some(function (x) { return /Triacylglycerol/.test(x); }), tt.join(' / '));
  // the site's build of that save: its map takes the copy's place
  S.built[changed.from.site] = gitSha(files[changed.from.path]); S.built['test-tag-celldesigner'] = gitSha(files['maps/test-tag-celldesigner.xml']);
  await page.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); }); await settle(page, 3000);
  after = await ids();
  ok('5. the builds of the saves: the site\'s maps in the copies\' places, each once', !twice(after).length && !after.some(function (x) { return /^mine-/.test(x); }) && after.indexOf('test-colour-test') >= 0 && after.indexOf('test-tag-celldesigner') >= 0 && !(await recs()).length, after.join(' '));
  // a second time in the folder: one copy changed both there and on GitHub (joined, a clash: GitHub's kept as the other version), one GitHub refuses (not back yet)
  await askOff(); await page.click('.m2-ask-copy');
  await page.waitForSelector('.m2-ask-done:not([hidden])', { timeout: 120000 }); await page.click('.m2-ask-ok'); await settle(page, 2500);
  var rs2 = (await recs()).filter(function (r) { return r.from; });
  var bothC = rs2.filter(function (r) { return r.from.site === 'test-colour-glycolysis-sbgn'; })[0], failC = rs2.filter(function (r) { return r.from.site === 'test-colour-test'; })[0];
  ok('6. copied again', !!bothC && !!failC, JSON.stringify(rs2.map(function (r) { return r.from.site; })));
  if (bothC && failC) {
    await page.evaluate(async function (a) {
      var find = eval('(' + a.pop() + ')'), d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps');
      for (var name of a) { var h = await find(d, name, true), t = await (await h.getFile()).text(), w = await h.createWritable(); await w.write(t + '\n<!-- changed in the folder again -->\n'); await w.close(); }
    }, [bothC.file, failC.file, FIND]);
    await open();
    files[bothC.from.path] = files[bothC.from.path] + '\n<!-- changed on GitHub meanwhile -->\n';
    S.refusePut = failC.from.path;
    S.listing = Object.keys(files).filter(function (k) { return /^maps\/[^/]+$/.test(k) && files[k] != null; });   // maps/ listed as GitHub has it: the other version made as a new map reads it (own.js toSiteMany)
    await byWindow('7.');
    await page.waitForSelector('.m2-back', { timeout: 30000 }).catch(function () {});
    var said2 = await page.$eval('.m2-back', function (e) { return e.textContent; }).catch(function () { return ''; });
    ok('7. connected again: a window says it', /Connected to GitHub again/.test(said2), said2);
    ok('7. names the map joined, its other version saved', /also changed elsewhere\. Joined, yours kept where they differ/.test(said2) && said2.indexOf(bothC.title + ' (other version)') >= 0, said2);
    ok('7. GitHub has the folder\'s change', /changed in the folder again/.test(files[bothC.from.path]), files[bothC.from.path].slice(-120));
    ok('7. names the map not back yet', /Not on GitHub yet: /.test(said2) && said2.indexOf(failC.title) >= 0, said2);
    ok('7. OK focused', (await page.evaluate(function () { return document.activeElement.textContent; })) === 'OK');
    await page.keyboard.press('Escape');
    ok('7. Esc closes it', !(await page.$('.m2-back')));
    await list(); var tt7 = await titles();
    ok('7. the map changed in both places listed with its other version, as the window says', tt7.map(function (x) { return x.replace(/\.[a-z]+$/, ''); }).filter(function (x) { return x === bothC.title; }).length === 1 && tt7.some(function (x) { return x.indexOf(bothC.title + ' (other version)') === 0; }), tt7.join(' / '));
    S.refusePut = null;
    // 8. from GitHub to this browser, a folder remembered: the maps copied here, the folder let go too
    var cards = function () { return page.$eval('.m2-ask-pick', function (e) { return e.querySelector('.m2-ask-now').textContent + ' | ' + Array.prototype.map.call(e.querySelectorAll('.m2-ask-opt b'), function (b) { return b.textContent; }).join('|'); }); };
    await askOff(); await page.click('.m2-ask-yes'); await page.waitForSelector('.m2-ask-done:not([hidden])', { timeout: 60000 }).catch(function () {});
    var d8 = await page.$eval('.m2-ask-done', function (e) { return e.textContent; }).catch(function () { return ''; });
    ok('8. Work in this browser from GitHub: the maps copied, said', /Working in this browser/.test(d8), d8);
    await page.click('.m2-ask-ok'); await settle(page, 1000);
    ok('8. the token removed', (await token()) === null);
    ok('8. the folder remembered let go too', (await page.evaluate(function () { return localStorage.getItem('atlas-edit-folder'); })) === null);
    if (!(await page.isVisible('#m2-ed-gh-off'))) await page.click('.m2-ri[data-win="edit"]');   // the Edit window, closed by the copy as by the folder's
    await page.click('#m2-ed-gh-off'); await page.waitForSelector('.m2-ask', { timeout: 10000 });
    var c8b = await cards();
    ok('8. now this browser: the folder recommended, then GitHub', c8b === 'Now: This browser | Work from a folder (recommended)|Work on GitHub', c8b);
    await page.keyboard.press('Escape');
    ok('8. Esc closes it', !(await page.$('.m2-ask')));
  }
  ok('no script errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
