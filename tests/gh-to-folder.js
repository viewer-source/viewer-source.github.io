// The switch from GitHub to a folder and back (own.js moveOut, moveBack; core.js askOff): with a token, Disconnect offers
// Copy to a folder, then disconnect; the site's maps are copied into the folder (read back), the token removed only
// then, each map shown once (its copy in the site's place), GitHub unchanged. A copy changed in the folder (as yEd or
// CellDesigner would) is read again; connected again, only that one is saved over its file on GitHub, the unchanged ones
// give their place back to the site's maps, and no map is listed twice at any step. A copy stopped halfway (GitHub
// refusing a file) leaves the token and the list as they were. GitHub is played by this script (the site's published
// files as the data repository), the folder by the browser's private file system. Four maps of the demo: CellDesigner,
// GraphML, SBGN-ML.
// Each copy is written into its group's folder inside the folder (own.js diskSync). 9: the same back in another browser
// (a fresh profile, as the browser's data cleared), files renamed, changed and deleted in Finder meanwhile, the folder's
// record .viewer/from-github.json read (book/map-identity-2.md): every map keeps its ID, none doubled.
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
  var ed = null;
  if (local) {
    ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  // PAGE=<a built page with the working tree's atlas-app.html>: that page in place of the site's own; without it, with the
  // viewer folder, the working tree's changes to atlas-app.html put into the live page (as tests/add-files.js), so the
  // quick check tests the page it would release
  if (local && !process.env.PAGE) {
    var here = path.resolve(local), d = require('child_process').execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
    var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) { var o = [], n = []; h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); }); return [o.join('\n'), n.join('\n')]; });
    if (hunks.length) await ctx.route(function (u) { return u.origin + u.pathname === base.split('#')[0].replace(/\/$/, '') + '/'; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) ok('the viewer\'s changes applied to the page', false, miss + ' of ' + hunks.length);
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  if (process.env.PAGE) await ctx.route(function (u) { return u.origin + u.pathname === base.split('#')[0].replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: require('fs').readFileSync(process.env.PAGE, 'utf8') }); });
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
  var ids = function () { return rows(function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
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
  // 9. back in another browser (a fresh profile: the same as the browser's data cleared, or Safari's seven days), with
  // files renamed and changed in Finder meanwhile (book/map-identity-2.md): the link read from the folder's record
  // (.viewer/from-github.json), never from this browser. A changed (and in Deleted on GitHub meanwhile: put back), B renamed
  // in Finder unchanged (matched by its sha), C renamed and changed (asked, the likely file shown), D deleted in Finder
  // (asked, GitHub's kept). Every map keeps its ID, none doubled
  var fresh = async function () {
    var c = await b.newContext({ viewport: { width: 1400, height: 900 } }), p = await c.newPage();
    if (local) await p.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await p.addInitScript(function () { window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); }; });
    p.on('pageerror', function (e) { errs.push(e.message); });
    return { c: c, p: p };
  };
  var recRead = function () { return page.evaluate(async function () { try { var d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('maps')).getDirectoryHandle('.viewer'); return JSON.parse(await (await (await d.getFileHandle('from-github.json')).getFile()).text()); } catch (e) { return null; } }); };
  var A1 = await fresh(); page = A1.p;
  var S9 = await require('./lib/gh-mock.js')(page, A1.c, base, KEEP);
  await page.goto(await mapAddr.url(base + '#test-colour-test'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await open(); await list();
  await askOff(); await page.click('.m2-ask-copy');
  await page.waitForSelector('.m2-ask-done:not([hidden])', { timeout: 120000 }); await page.click('.m2-ask-ok'); await settle(page, 2500);
  var rec9 = await recRead(), cp9 = (await recs()).filter(function (r) { return r.from; });
  ok('9. the move out writes the folder\'s record: every map, its file there, the sha GitHub had', !!rec9 && rec9.maps.length === 4 && rec9.maps.every(function (e) { return e.file && S9.files[e.path] != null && e.sha === gitSha(S9.files[e.path]); }) && cp9.length === 4,
    JSON.stringify(rec9 && rec9.maps.map(function (e) { return [e.site, e.file, e.sha === gitSha(S9.files[e.path] || '')]; })));
  ok('9. its record written before the token went', (await token()) === null && !!rec9);
  var by9 = {}; (rec9 ? rec9.maps : []).forEach(function (e) { by9[e.site] = e; });
  var eA = by9['test-colour-test'], eB = by9['test-glycolysis-graphml'], eC = by9['test-colour-glycolysis-sbgn'], eD = by9['test-tag-celldesigner'];
  if (eA && eB && eC && eD) {
    var newB = eB.file.replace(/[^/]+$/, 'glycolysis renamed in Finder.graphml'), newC = eC.file.replace(/[^/]+$/, 'glycolysis sbgn v2.sbgn');
    var folderNow = await page.evaluate(async function (a) {   // Finder's changes, then every file of the folder as it stands (.viewer/ too)
      var root = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps');
      var at = async function (p, make) { var parts = p.split('/'), d = root; for (var i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i], { create: !!make }); return [d, parts[parts.length - 1]]; };
      var read = async function (p) { var x = await at(p); return (await (await x[0].getFileHandle(x[1])).getFile()).text(); };
      var write = async function (p, t) { var x = await at(p, true), w = await (await x[0].getFileHandle(x[1], { create: true })).createWritable(); await w.write(t); await w.close(); };
      var drop = async function (p) { var x = await at(p); await x[0].removeEntry(x[1]); };
      var tA = await read(a.A); await write(a.A, tA.replace('</sbml>', '<!-- changed in the folder, another browser -->\n</sbml>'));
      var tB = await read(a.B); await write(a.newB, tB); await drop(a.B);
      var tC = await read(a.C); await write(a.newC, tC + '\n<!-- renamed and changed in Finder -->\n'); await drop(a.C);
      await drop(a.D);
      var o = [], walk = async function (d, p) { for await (var h of d.values()) { var q = p ? p + '/' + h.name : h.name; if (h.kind === 'file') o.push([q, await (await h.getFile()).text()]); else await walk(h, q); } };
      await walk(root, ''); return o;
    }, { A: eA.file, B: eB.file, C: eC.file, D: eD.file, newB: newB, newC: newC });
    await A1.c.close();
    // another browser: nothing of the first one's, only the folder
    var B1 = await fresh(); page = B1.p;
    var SB = await require('./lib/gh-mock.js')(page, B1.c, base, KEEP); Object.assign(SB.files, S9.files); Object.assign(SB.seen, S9.seen);
    await page.goto(await mapAddr.url(base + '#test-colour-test'), { waitUntil: 'load' });
    await page.evaluate(async function (all) {
      var root = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true });
      for (var x of all) { var parts = x[0].split('/'), d = root; for (var i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i], { create: true }); var w = await (await d.getFileHandle(parts[parts.length - 1], { create: true })).createWritable(); await w.write(x[1]); await w.close(); }
    }, folderNow);
    await open();
    ok('9b. another browser: no copies of its own, no token', !(await recs()).length && (await token()) === null);
    await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-ed-gh-off', { state: 'visible', timeout: 30000 }); await page.click('#m2-ed-gh-off');
    await page.waitForSelector('.m2-ask', { timeout: 10000 }); await page.click('.m2-ask-copy');   // Work from a folder: the same folder chosen
    var rB = [], linked = [];
    for (var w9 = 0; w9 < 40 && linked.length < 2; w9++) { await settle(page, 1000); rB = await recs(); linked = rB.filter(function (r) { return r.from; }); }   // every file drawn first (the folder's scan), then the record read
    ok('9b. the folder read: A by its file, B by its sha (renamed in Finder), each linked to its GitHub map', linked.length === 2 && linked.some(function (r) { return r.from.site === eA.site; }) && linked.some(function (r) { return r.from.site === eB.site; }),
      JSON.stringify(rB.map(function (r) { return [r.title, r.from && r.from.site]; })));
    var rec9b = await recRead();
    ok('9b. the record follows the rename in Finder; C and D kept in it, still to place', !!rec9b && rec9b.maps.some(function (e) { return e.site === eB.site && e.file === newB; }) && rec9b.maps.some(function (e) { return e.site === eC.site; }) && rec9b.maps.some(function (e) { return e.site === eD.site; }),
      JSON.stringify(rec9b && rec9b.maps.map(function (e) { return [e.site, e.file]; })));
    var mdA = 'maps/' + eA.site + '.md', siteA = (SB.site || []).filter(function (m) { return m.id === eA.site; })[0] || {};   // A put in Deleted on GitHub meanwhile, from another device
    SB.files[mdA] = '---\ntitle: "' + (siteA.title || '') + '"\ntopic: "' + (siteA.topic || '') + '"\ngroup: "' + (siteA.group || '') + '"\ndeleted: "2026-12-22T10:00:00Z"\n---\n';
    SB.puts = [];
    await byWindow('9c.');
    await page.waitForSelector('.m2-from', { timeout: 30000 }).catch(function () {});
    var q9 = await page.$eval('.m2-from', function (w) { return { text: w.textContent, picks: Array.prototype.map.call(w.querySelectorAll('select'), function (s) { return s.options[s.selectedIndex].textContent; }) }; }).catch(function () { return null; });
    ok('9c. connected: one window asks for C and D, nothing sent before', !!q9 && q9.picks.length === 2 && /This looks like/.test(q9.text) && /is not in the folder/.test(q9.text) && !SB.puts.length, JSON.stringify(q9) + ' ' + SB.puts);
    ok('9c. C: its likely file first; D: kept on GitHub as it is', !!q9 && q9.picks.indexOf('Update it from ' + newC) >= 0 && q9.picks.indexOf('Keep it on GitHub as it is') >= 0, JSON.stringify(q9 && q9.picks));
    if (q9) await page.click('.m2-from-go');
    await page.waitForSelector('.m2-back:not(.m2-from)', { timeout: 30000 }).catch(function () {});
    var said9 = await page.$eval('.m2-back:not(.m2-from)', function (e) { return e.textContent; }).catch(function () { return ''; });
    ok('9d. A in Deleted on GitHub meanwhile: put back with the change, said', /was in Deleted on GitHub\. Put back with your changes/.test(said9), said9);
    if (said9) await page.keyboard.press('Escape');
    await settle(page, 3000);
    var mp9 = SB.puts.filter(function (p) { return !/\.md$/.test(p); });
    ok('9d. saved over their own files: A and C, B unchanged, D untouched', mp9.length === 2 && mp9.indexOf(eA.path) >= 0 && mp9.indexOf(eC.path) >= 0 && /another browser/.test(SB.files[eA.path]) && /renamed and changed in Finder/.test(SB.files[eC.path]), String(SB.puts));
    ok('9d. A out of Deleted on GitHub, D not deleted', !/^deleted:/m.test(SB.files[mdA] || '') && !/^deleted:/m.test(SB.files['maps/' + eD.site + '.md'] || ''), (SB.files[mdA] || '').replace(/\n/g, ' '));
    var newMaps = Object.keys(SB.files).filter(function (k) { var m = /^maps\/([^/]+)\.[a-z]+$/.exec(k); return m && SB.files[k] != null && KEEP.indexOf(m[1]) < 0; });
    ok('9d. no new map on GitHub', !newMaps.length, newMaps.join(' '));
    ok('9d. no copy waiting, the folder\'s record removed', !(await recs()).some(function (r) { return r.from; }) && (await recRead()) === null);
    await list(); var t9 = await titles(), i9 = await ids();
    ok('9d. each map listed once, the four site maps all there', !twice(t9).length && !twice(i9).length && [eB.site, eD.site].every(function (x) { return i9.indexOf(x) >= 0; }), i9.join(' ') + ' | ' + t9.join(' / '));
    await B1.c.close();
  }
  ok('no script errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
