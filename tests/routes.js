// Routes between ways of working (book/routes.md): each route walked as a person would, on the Default page, checking
// what is seen at each step (the bar and its words, the tag edited, the tabs, the windows) against the book's page.
// Every window the page opens by itself (not the switch window a person opens) is counted per route, so one shown
// again and again shows as a number that grows. Firefox and Safari are played by taking the folder picker away (Safari
// also by atlas-safari-test), a folder by the browser's private file system, GitHub by tests/lib/gh-mock.js, another
// browser or computer by another browser context, site data cleared by clearing it in the page. Every window counted,
// the viewer's (the Safari window) and the editor's (tests/lib/messages.js reads the editor's by what they say). Left to a person:
// Safari's days away in a real Safari, Chrome's permission prompt after a restart, a real folder renamed on disk, a
// folder remembered across a reload (the test's folder kept in the page's database takes Chromium down when read back).
//   R1 the tester: Firefox, then Chrome, a folder, back to this browser.
//   R2 just trying: one bar from the first change, the next visit, Back to the website's version.
//   R3 Firefox by choice: the bar's download words, the folder card's, Don't show again.
//   R4 Safari now and then: the one window after days away.
//   R5 a folder in Chrome, then site data cleared: the folder chosen again shows the edit (gap 5), a file with the
//      website's own text is no change; Back moves the file into the folder's Deleted, not read back when chosen again.
//   R6 the owner: Website and GitHub tabs; to a folder and back; to this browser, the owner's maps copied (gap 4).
//   R7 two computers: two sets of changes, neither aware of the other.
//   P  a private window: not named; the info on this browser names cookies and site data.
//   node tests/routes.js [base address] [--local]   (--local: this checkout's editor served in place of the site's)
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var A = 'test-glycolysis-graphml', B = 'test-aspirin-graphml';
var CHROME = 'Changes kept in this browser only. Choose a folder to keep them.';
var FIREFOX = 'Changes kept in this browser only. Download the map to keep them.';
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), ed = local ? require('./editor-now.js')(here) : null, errs = [];
  var newCtx = async function (opt) {
    opt = opt || {};
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
    await ctx.addInitScript(function () { try { localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}'); } catch (e) {} });   // the bar's ten minutes of editing reached (first-visit.js checks the count)
    if (opt.noFolder) await ctx.addInitScript(function () { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });
    else await ctx.addInitScript(function () { window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); }; });
    if (opt.safari) await ctx.addInitScript(function () { try { localStorage.setItem('atlas-safari-test', '1'); } catch (e) {} });
    await ctx.addInitScript(function () {   // the windows the page opens by itself, counted in this browser across visits
      new MutationObserver(function (l) { l.forEach(function (r) { [].forEach.call(r.addedNodes, function (n) {
        if (n.classList && n.classList.contains('m2-me-veil') && !n.querySelector('.m2-ask-switch')) { try { localStorage.setItem('routes-wins', String(+(localStorage.getItem('routes-wins') || 0) + 1)); } catch (e) {} }
      }); }); }).observe(document, { childList: true, subtree: true });
    });
    if (ed) await ctx.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    return ctx;
  };
  var pageOf = async function (ctx) {
    var p = await ctx.newPage(); p.on('pageerror', function (e) { errs.push(e.message); });
    return p;
  };
  var open = async function (p, id) {
    await OM.byAddress(p, base, id).catch(async function (e) {   // what the page shows, so a failure on another machine says why
      var st = await p.evaluate(function () {
        var v = function (s) { return Array.prototype.filter.call(document.querySelectorAll(s), function (x) { return x.offsetParent; }).map(function (x) { return x.textContent.trim().slice(0, 200); }); };
        return { hash: location.hash, items: document.querySelectorAll('#m2-list .m2-item').length, on: document.querySelectorAll('#m2-list .m2-on').length, windows: v('.m2-ask, .m2-me-veil + div, [role=alertdialog], [role=dialog]') };
      }).catch(function (x) { return String(x); });
      console.log('open ' + id + ' failed: ' + JSON.stringify(st) + ' | script errors: ' + errs.join(' / '));
      throw e;
    }); await p.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(p, 2500); };   // throws when the map is not listed any more
  var editOn = async function (p) {
    if (!(await p.isVisible('#m2-editwin'))) await p.click('.m2-ri[data-win="edit"]');
    if (await p.isVisible('#m2-ed-this')) await p.click('#m2-ed-this');
    await p.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () { ok('edit mode reached', false); });
    await settle(p, 1500);
  };
  var move = async function (p) { await p.mouse.click(760, 520); await p.keyboard.press('Control+a'); await p.keyboard.press('ArrowRight'); await settle(p, 2500); };
  var editOff = async function (p) { await p.click('.m2-ri[data-win="list"]'); await settle(p, 1500); };
  var bar = function (p) { return p.evaluate(function () {
    var x = document.getElementById('m2-keepbar'); if (!x || x.hidden) return null;
    return { text: x.querySelector('.m2-kb-say').textContent, buttons: [].filter.call(x.querySelectorAll('.m2-kb-do button'), function (y) { return !y.hidden; }).map(function (y) { return y.textContent; }) };
  }); };
  // the row's tag: '' for none, null when the row is not in the list (so no check passes on a list not drawn)
  var tag = function (p, id) { return p.evaluate(function (id) { var r = document.querySelector('#m2-list .m2-map[data-key~="' + id + '"]'); return r ? [].map.call(r.querySelectorAll('.m2-edited'), function (x) { return x.textContent; }).join() : null; }, id); };
  var listOn = async function (p) { if (!(await p.isVisible('#m2-list'))) { await p.click('.m2-ri[data-win="list"]'); await settle(p, 800); } };
  var tabs = async function (p) { await listOn(p); return p.$$eval('#m2-list .m2-spaces button', function (l) { return l.map(function (x) { return x.textContent.trim(); }).join('|'); }); };
  var wins = function (p) { return p.evaluate(function () { return +(localStorage.getItem('routes-wins') || 0); }); };
  var token = function (p) { return p.evaluate(function () { return localStorage.getItem('atlas-edit-token'); }); };
  var rows = function (p) { return p.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
  // Switch where maps are saved (the Edit window's last link): the window, its cards' words
  var switchWin = async function (p) {
    if (!(await p.isVisible('#m2-editwin'))) { await p.click('.m2-ri[data-win="edit"]'); await settle(p, 800); }
    await p.click('#m2-ed-gh-off'); await p.waitForSelector('.m2-ask-switch', { timeout: 10000 });
    return p.$$eval('.m2-ask-switch .m2-ask-copy, .m2-ask-switch .m2-ask-gh, .m2-ask-switch .m2-ask-yes', function (l) {
      var o = {}; l.forEach(function (x) { var k = ['copy', 'gh', 'yes'].filter(function (c) { return x.classList.contains('m2-ask-' + c); })[0]; if (k) o[k] = { text: x.textContent.trim(), off: !!x.disabled || x.getAttribute('aria-disabled') === 'true' }; }); return o;
    });
  };
  var infoOf = function (p, sel) { return p.$eval('.m2-ask-switch ' + sel + ' .m2-itip, .m2-ask-switch ' + sel + ' ~ .m2-itip', function (x) { return x.getAttribute('data-info'); }).catch(function () { return ''; }); };
  var shut = async function (p) { await p.keyboard.press('Escape'); await settle(p, 400); };
  var ghTab = async function (p) {   // the owner's GitHub tab, the list shown first
    await listOn(p);
    var t = await p.$('#m2-list .m2-spaces button:has-text("GitHub")');
    if (t && (await t.getAttribute('aria-pressed')) !== 'true') { await t.click(); await settle(p, 1500); }
  };
  var inFolder = function (p, sub) { return p.evaluate(async function (sub) { var d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true }), o = {}; if (sub) { try { d = await d.getDirectoryHandle(sub); } catch (e) { return o; } } for await (var h of d.values()) if (h.kind === 'file') o[h.name] = await (await h.getFile()).text(); return o; }, sub || ''); };
  var toFolderFile = function (p, name, t) { return p.evaluate(async function (a) { var d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true }), h = await d.getFileHandle(a[0], { create: true }), w = await h.createWritable(); await w.write(a[1]); await w.close(); }, [name, t]); };
  var menu = async function (p, id, item) {
    await listOn(p);
    var r = await p.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (x) { var b = x.getBoundingClientRect(); return [b.left + 20, b.top + b.height / 2]; });
    await p.mouse.click(r[0], r[1], { button: 'right' }); await settle(p, 400);
    var it = await p.$('.m2-cx button:has-text("' + item + '")');
    if (it) { await it.click(); await settle(p, 3500); } else await p.keyboard.press('Escape');
    return !!it;
  };

  // R1, the tester: Firefox first, then Chrome with a folder, then back to this browser
  var ff = await newCtx({ noFolder: true }), p = await pageOf(ff);
  await open(p, A); await editOn(p); await move(p);
  var x = await bar(p);
  ok('R1 Firefox: the bar says download first, each browser its own', !!x && x.text === FIREFOX, JSON.stringify(x));
  var dl = p.waitForEvent('download', { timeout: 5000 }).catch(function () { return null; });
  await p.click('#m2-keepbar [data-k="dl"]');
  ok('R1 Firefox: Download gives the map\'s file', !!(await dl));
  var ch = await newCtx(), q = await pageOf(ch);
  await open(q, A);
  ok('R1 Chrome: none of the Firefox work (no tag, no bar)', (await tag(q, A)) === '' && !(await bar(q)), await tag(q, A));
  await editOn(q); await move(q);
  x = await bar(q);
  ok('R1 Chrome: the bar with Choose a folder', !!x && x.text === CHROME && x.buttons.indexOf('Choose a folder') === 0, JSON.stringify(x));
  await q.click('#m2-keepbar [data-k="folder"]'); await settle(q, 3000);
  ok('R1 Chrome, a folder chosen: the bar gone', !(await bar(q)));
  var fl = await inFolder(q);
  ok('R1 the edited map\'s file in the folder', Object.keys(fl).some(function (n) { return /\.graphml$/.test(n); }), Object.keys(fl).join(' '));
  var cards = await switchWin(q);
  ok('R1 the switch from a folder: GitHub and this browser', !!cards.gh && !!cards.yes && !cards.copy, JSON.stringify(cards));
  await q.click('.m2-ask-switch .m2-ask-yes'); await settle(q, 2500);
  ok('R1 back to this browser: the bar back', !!(await bar(q)));
  ok('R1 windows opened by themselves: none (Firefox, Chrome)', (await wins(p)) === 0 && (await wins(q)) === 0, (await wins(p)) + ', ' + (await wins(q)));
  await ff.close(); await ch.close();

  // R2, just trying: the bar from the first change, the next visit, Back
  var c2 = await newCtx(); p = await pageOf(c2);
  await open(p, A);
  ok('R2 nothing changed: no bar', !(await bar(p)));
  await editOn(p); await move(p);
  ok('R2 the first change: the bar, no window', (x = await bar(p)) && x.text === CHROME && (await wins(p)) === 0, JSON.stringify(x));
  await editOff(p);
  q = await pageOf(c2); await open(q, A);
  ok('R2 the next visit: the map tagged edited, the bar again', (await tag(q, A)) === 'edited' && !!(await bar(q)), await tag(q, A));
  await q.click('#m2-keepbar [data-k="back"]'); await settle(q, 4000);
  ok('R2 Back to the website\'s version: no tag, no bar', (await tag(q, A)) === '' && !(await bar(q)));
  ok('R2 windows opened by themselves: none', (await wins(q)) === 0, String(await wins(q)));
  await c2.close();

  // R3, Firefox by choice: the folder card's words, Don't show again
  var c3 = await newCtx({ noFolder: true }); p = await pageOf(c3);
  await open(p, A); await editOn(p); await move(p);
  x = await bar(p);
  ok('R3 the bar: download words, no Choose a folder', !!x && x.text === FIREFOX && x.buttons.indexOf('Choose a folder') < 0, JSON.stringify(x));
  cards = await switchWin(p);
  ok('R3 the folder card: Chrome or Edge only, download first', !!cards.copy && /Chrome or Edge only\./.test(cards.copy.text), JSON.stringify(cards.copy));
  await shut(p);
  await p.click('#m2-keepbar [data-k="off"]'); await settle(p, 500);
  ok('R3 Don\'t show again: the bar gone', !(await bar(p)));
  q = await pageOf(c3); await open(q, A);
  ok('R3 the next visit: still no bar, the tag kept', !(await bar(q)) && (await tag(q, A)) === 'edited', await tag(q, A));
  ok('R3 windows opened by themselves: none', (await wins(q)) === 0, String(await wins(q)));
  await c3.close();

  // R4, Safari now and then: one window after 4 or more days away, none on the next visit
  var c4 = await newCtx({ noFolder: true, safari: true }); p = await pageOf(c4);
  await open(p, A); await editOn(p); await move(p); await editOff(p);
  q = await pageOf(c4);
  await q.addInitScript(function () { try { if (!sessionStorage.getItem('routes-away')) { sessionStorage.setItem('routes-away', '1'); localStorage.setItem('atlas-last-visit', String(Date.now() - 5 * 864e5)); } } catch (e) {} });
  await open(q, A);
  var sw = await q.$('.m2-safari');
  ok('R4 Safari, 5 days away: the window', !!sw);
  if (sw) { await q.click('.m2-safari .m2-say-no'); await settle(q, 400); }
  var q2 = await pageOf(c4); await open(q2, A);
  ok('R4 the next visit: no window', !(await q2.$('.m2-safari')));
  ok('R4 windows opened by themselves: one', (await wins(q2)) === 1, String(await wins(q2)));
  await c4.close();

  // R5, a folder in Chrome; site data cleared, the folder chosen again: the edit read back (gap 5); Back takes it out
  var c5 = await newCtx(); p = await pageOf(c5);
  await open(p, A); await editOn(p); await move(p);
  await p.click('#m2-keepbar [data-k="folder"]'); await settle(p, 3000);
  await move(p); await settle(p, 3000);
  fl = await inFolder(p);
  var fname = Object.keys(fl).filter(function (n) { return /\.graphml$/.test(n); })[0], edited = fname && fl[fname];
  ok('R5 the folder holds the edited map', !!edited, Object.keys(fl).join(' '));
  await editOff(p);
  // site data cleared, as the browser's settings do: from a blank page of the site, no page of it holding the database
  var siteB = await (await c5.request.get(new URL('index.json', base).href)).json(), bm = siteB.filter(function (m) { return m.id === B; })[0];
  var bText = await (await c5.request.get(new URL(bm.downloads[0].url, base).href)).text(), bName = bm.downloads[0].url.split('?')[0].split('/').pop();
  await toFolderFile(p, bName, bText);   // the website's own text under B's name: no change
  var blank = await pageOf(c5); await p.close(); await blank.goto(new URL('index.json', base).href);
  var gone = await blank.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}'); return new Promise(function (res) { var d = indexedDB.deleteDatabase('atlas-edit-drafts'); d.onsuccess = function () { res(true); }; d.onerror = d.onblocked = function () { res(false); }; }); });
  ok('R5 site data cleared', gone);
  q = await pageOf(c5); await blank.close(); await open(q, A);
  ok('R5 site data cleared: a first visit (no tag)', (await tag(q, A)) === '');
  await switchWin(q); await q.click('.m2-ask-switch .m2-ask-copy'); await settle(q, 6000);
  ok('R5 the same folder chosen again: the map tagged edited (gap 5)', (await tag(q, A)) === 'edited', await tag(q, A));
  ok('R5 a file with the website\'s own text: no change, no tag', (await tag(q, B)) === '', await tag(q, B));
  // the draft kept under the map's ID (recKey: its mapId, with @site beside a site version), else its list id
  var aM = siteB.filter(function (m) { return m.id === A; })[0] || {}, aKeys = [aM.mapId, aM.mapId && aM.mapId + '@site', A].filter(Boolean);
  var held = await q.evaluate(function (ks) { return new Promise(function (res) { var r = indexedDB.open('atlas-edit-drafts'); r.onsuccess = function () { try { var st = r.result.transaction('maps').objectStore('maps'), out = null, n = 0; ks.forEach(function (k) { var g = st.get(k); g.onsuccess = function () { if (!out && g.result) out = g.result.text; if (++n === ks.length) res(out); }; }); } catch (e) { res(null); } }; r.onerror = function () { res(null); }; }); }, aKeys);
  ok('R5 its text the folder\'s file', held === edited, held ? held.length + ' / ' + (edited || '').length : String(held));
  var inEd = await q.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : null; });
  ok('R5 the editor open on it shows the folder\'s version', inEd === edited, inEd ? inEd.length + ' / ' + edited.length : 'not editing');
  var fl2 = await inFolder(q);
  ok('R5 the folder\'s file untouched by the read', fl2[fname] === edited);
  ok('R5 Back to the website\'s version on the list', await menu(q, A, 'Back to the website'));
  ok('R5 Back: no tag', (await tag(q, A)) === '', await tag(q, A));
  await settle(q, 2000);
  var top = await inFolder(q), del = await inFolder(q, 'Deleted');
  ok('R5 Back: the file moved into the folder\'s Deleted', !(fname in top) && Object.keys(del).some(function (n) { return del[n] === edited; }), Object.keys(top).join(' ') + ' | Deleted: ' + Object.keys(del).join(' '));
  // the next visit, the folder chosen again: the test's folder (the browser's private file system) cannot be read back
  // out of the page's database, Chromium exits on it (Playwright's builds, GitHub's runner), so it is forgotten first
  await q.evaluate(function () { localStorage.removeItem('atlas-edit-folder'); return new Promise(function (res) { var r = indexedDB.open('atlas-edit-drafts'); r.onsuccess = function () { var t = r.result.transaction('folder', 'readwrite'); t.objectStore('folder').delete('dir'); t.oncomplete = function () { r.result.close(); res(); }; }; }); });
  await q.reload({ waitUntil: 'load' }); await open(q, A);
  await switchWin(q); await q.click('.m2-ask-switch .m2-ask-copy'); await settle(q, 6000);
  ok('R5 the next visit, the folder chosen again: the edit in Deleted not read back', (await tag(q, A)) === '', await tag(q, A));
  ok('R5 windows opened by themselves: none', (await wins(q)) === 0, String(await wins(q)));
  await c5.close();

  // R6, the owner: tabs; to a folder and back; to this browser (gap 4: the owner's own maps)
  var c6 = await newCtx(); p = await pageOf(c6);
  var S = await require('./lib/gh-mock.js')(c6, c6, base, null);
  var am = (await (await c6.request.get(new URL('index.json', base).href)).json()).filter(function (m) { return m.id === A; })[0];
  var ownText = await (await c6.request.get(new URL(am.downloads[0].url, base).href)).text();   // the owner's own map: a copy of A's file
  S.files['maps/routes-own-test.graphml'] = ownText; S.files['maps/routes-own-test.md'] = '---\ntitle: "Routes own test"\n---\n';
  S.listing = ['maps/routes-own-test.graphml', 'maps/routes-own-test.md'];
  S.files['maps/colours/routes-own-test.json'] = '{"fill":{"a":"#111111"},"at":1}'; S.lists = { 'maps/colours': ['maps/colours/routes-own-test.json'] };   // its own colours on GitHub
  await p.addInitScript(function () { try { if (!sessionStorage.getItem('routes-tok')) { sessionStorage.setItem('routes-tok', '1'); localStorage.setItem('atlas-edit-token', 'test-token'); } } catch (e) {} });
  await open(p, A); await settle(p, 4000);
  ok('R6 the owner: tabs Website and GitHub', /Website/.test(await tabs(p)) && /GitHub/.test(await tabs(p)), await tabs(p));
  await ghTab(p);
  var ownBefore = (await rows(p)).filter(function (id) { return /routes-own-test/.test(id); }).length;
  ok('R6 the owner\'s own map listed', ownBefore === 1, (await rows(p)).join(' '));
  cards = await switchWin(p);
  ok('R6 the switch from GitHub: a folder and this browser', !!cards.copy && !!cards.yes, JSON.stringify(cards));
  await p.click('.m2-ask-switch .m2-ask-copy'); await p.waitForSelector('.m2-ask-ok', { timeout: 60000 }).catch(function () {}); await p.click('.m2-ask-ok').catch(function () {}); await settle(p, 2000);
  ok('R6 to a folder: one list, no tabs, the token gone', !/GitHub/.test(await tabs(p)) && (await token(p)) === null, await tabs(p));
  ok('R6 the owner\'s own map copied into the folder', Object.keys(await inFolder(p)).some(function (n) { return /routes-own-test/.test(n); }), Object.keys(await inFolder(p)).join(' '));
  await switchWin(p); await p.click('.m2-ask-switch .m2-ask-gh'); await p.waitForSelector('.m2-ask-tin', { state: 'visible', timeout: 10000 }); await p.fill('.m2-ask-tin', 'test-token'); await p.keyboard.press('Enter');
  await settle(p, 6000); await p.click('.m2-ask-ok').catch(function () {}); await settle(p, 1500);
  ok('R6 back on GitHub: the tabs back', /GitHub/.test(await tabs(p)), await tabs(p));
  await ghTab(p);
  await switchWin(p);
  var info = await infoOf(p, '.m2-ask-yes');
  S.puts = [];
  await p.click('.m2-ask-switch .m2-ask-yes'); await p.waitForSelector('.m2-ask-ok', { state: 'visible', timeout: 60000 }).catch(function () {});
  var doneSay = await p.$eval('.m2-ask-done', function (x) { return x.textContent; }).catch(function () { return ''; });
  await p.click('.m2-ask-ok').catch(function () {}); await settle(p, 2000);
  ok('R6 to this browser: copied, said in the window', /Working in this browser/.test(doneSay) && /GitHub is unchanged/.test(doneSay), doneSay);
  ok('R6 to this browser: the token removed, one list, GitHub unchanged', (await token(p)) === null && !/GitHub/.test(await tabs(p)) && !S.puts.length, (await tabs(p)) + ' | ' + S.puts.join(' '));
  var names = await p.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.textContent.trim(); }); });
  ok('R6 to this browser: the owner\'s own map still listed, as a copy (gap 4)', names.filter(function (n) { return /Routes own test/.test(n); }).length === 1, names.join(' / '));
  var q6 = await pageOf(c6); await q6.goto(base, { waitUntil: 'load' }); await q6.waitForSelector('#m2-list .m2-map', { state: 'attached', timeout: 30000 }).catch(function () {}); await settle(q6, 3000);   // every listed map now a copy here: the website's address of A leads to its copy
  var names2 = await q6.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.textContent.trim(); }); });
  ok('R6 the next visit: still there, kept in this browser', names2.filter(function (n) { return /Routes own test/.test(n); }).length === 1, names2.join(' / '));
  var colIds = await q6.evaluate(function () { var a = JSON.parse(localStorage.getItem('atlas-edit-originals') || '{}'); return Object.keys(a).filter(function (k) { return a[k].fill && a[k].fill.a === '#111111'; }); });
  ok('R6 to this browser: the map\'s own colours kept here', colIds.length === 1, colIds.join(' '));
  await q6.evaluate(function (k) { var a = JSON.parse(localStorage.getItem('atlas-edit-originals')); a[k].fill.a = '#222222'; a[k].at = 2; localStorage.setItem('atlas-edit-originals', JSON.stringify(a)); }, colIds[0]);   // its colours changed in this browser
  S.puts = [];
  await switchWin(q6); await q6.click('.m2-ask-switch .m2-ask-gh'); await q6.waitForSelector('.m2-ask-tin', { state: 'visible', timeout: 10000 }); await q6.fill('.m2-ask-tin', 'test-token'); await q6.keyboard.press('Enter');
  await settle(q6, 8000); await q6.click('.m2-ask-ok').catch(function () {});
  ok('R6 connected again: the colours changed here sent back to GitHub', /#222222/.test(S.files['maps/colours/routes-own-test.json'] || ''), S.puts.join(' ') + ' | ' + S.files['maps/colours/routes-own-test.json']);
  ok('P  the info on this browser names cookies and site data', /cookies and site data are cleared/.test(info) && !/private window/.test(info), info);
  await c6.close();

  // R7, two computers: each keeps its own
  var c7a = await newCtx(), c7b = await newCtx();
  p = await pageOf(c7a); q = await pageOf(c7b);
  await open(p, A); await editOn(p); await move(p); await editOff(p);
  await open(q, B); await editOn(q); await move(q); await editOff(q);
  ok('R7 each computer: its own edit tagged, not the other\'s', (await tag(p, A)) === 'edited' && (await tag(p, B)) === '' && (await tag(q, B)) === 'edited' && (await tag(q, A)) === '', [await tag(p, A), await tag(p, B), await tag(q, A), await tag(q, B)].join());
  await c7a.close(); await c7b.close();

  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
