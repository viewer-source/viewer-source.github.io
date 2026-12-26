// Groups inside groups, the checks behind them (own.js ownGroup, knownGroup; atlas-app.html gNorm, foldArrow),
// the reader's groups, no token:
//   1. A site map whose group in the index is "/Slash//X/": the list reads it as Slash/X, the map under that heading.
//   2. A group holding only a group of the reader's (Project, made by Project/Sub): marked the reader's, a map dropped
//      on its heading goes into it.
//   3. An empty group of the reader's (Empty, and Holder holding only the empty Holder/In): Delete folder offered and
//      takes it away, no Remove group; undone.
//   4. A site group holding a reader's map moved by Cut and Paste into a group of the reader's: the map stays in it. Undone,
//      moved again: New SBGN-ML map on that heading makes the map there.
//   5. A click on a group's name opens or closes it (step 7: no heading lit, the map on screen kept); Delete folder from its
//      menu: its maps and those of the group inside it into Deleted, one undo puts them all back.
//   6. A page without the editor: a click on a heading's name opens and closes it.
//   node tests/group-checks.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var MAP = fs.readFileSync(path.join(require('./lib/check-files.js')(), 'not-gate-one-input-v01.xml'));
var SITE = 'CellDesigner samples';   // a site group
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  var wait = function (t) { return settle(page, t || 600); };
  var G = function (p) { return '#m2-list .m2-group[data-group="' + p + '"]'; };
  var M = function (n) { return '#m2-list .m2-map:has-text("' + n + '")'; };
  var groupOf = function (n) { return page.$eval(M(n), function (x) { return x.getAttribute('data-group'); }).catch(function () { return null; }); };
  var start = async function (p, ls) {
    await p.goto(base, { waitUntil: 'load' });
    await p.evaluate(function (ls) { localStorage.clear(); localStorage.setItem('atlas-show-hidden', '1'); Object.keys(ls).forEach(function (k) { localStorage.setItem(k, ls[k]); }); }, ls || {});
    await p.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
    await p.waitForSelector('.m2-ri[data-win="list"]', { state: 'attached', timeout: 30000 }); await settle(p, 3000);
    if (!(await p.$('#m2-list .m2-map:visible'))) await p.click('.m2-ri[data-win="list"]');
    await p.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
  };
  var move = function (sel, g) { return clip.cutPaste(page, sel, g); };   // Cut, then Paste on group g's heading (tests/lib/clip.js), in place of the Move to submenu
  var menu = async function (sel, names) {   // right-click sel, then through the submenus; false if an item is missing; 'off' if the last is greyed
    await page.click(sel, { button: 'right' }); await wait(300);
    for (var i = 0; i < names.length; i++) {
      var last = i === names.length - 1;
      var hit = await page.evaluateHandle(function (a) {
        var bs = document.querySelectorAll('.m2-cx'), box = a.i === 0 ? bs[0] : bs[bs.length - 1];
        return Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === a.n; })[0] || null;
      }, { n: names[i], i: i });
      var el = hit.asElement();
      if (!el) { await page.keyboard.press('Escape'); return false; }
      if (last && await el.isDisabled()) { await page.keyboard.press('Escape'); return 'off'; }
      var arrow = !last && await el.$('.m2-cx-arrow');
      await (arrow || el).click(); await wait(400);
    }
    await wait(800); return true;
  };
  var undo = async function () { await page.click('#m2-list .m2-map >> nth=0'); await wait(300); await page.keyboard.press('Control+KeyZ'); await wait(1500); };
  var addTo = async function (g, names) {
    await page.click(G(g), { button: 'right' }); await wait(300);
    var ch = page.waitForEvent('filechooser'); await page.click('.m2-cx button:text-is("Add map from file")');
    await (await ch).setFiles(names.map(function (n) { return { name: n + '.xml', mimeType: 'text/xml', buffer: MAP }; })); await wait(5000);
  };

  // 1. empty parts of a path
  var one = 'mapk-cascade-lines-2';   // a map of the website, in a group of several (the CaSQ map used before was deleted from the site)
  await page.route(/\/index\.json/, async function (r) { var d = await (await r.fetch()).json(); d.forEach(function (m) { if (m.id === one) m.group = '/Slash//X/'; }); r.fulfill({ contentType: 'application/json', body: JSON.stringify(d) }); });
  await start(page, { 'atlas-mine-groups': JSON.stringify(['Empty', 'Holder/In', 'Mine', 'Project/Sub']) });
  var r1 = await page.evaluate(function (id) { var x = document.querySelector('#m2-list .m2-map[data-key~="' + id + '"]'); return [!!document.querySelector('#m2-list .m2-group[data-group="Slash"]'), !!document.querySelector('#m2-list .m2-group[data-group="Slash/X"]'), x ? x.getAttribute('data-group') : null]; }, one);
  ok('1. "/Slash//X/" read as Slash/X, the map under it', r1[0] && r1[1] && r1[2] === 'Slash/X', JSON.stringify(r1));

  // 2. a group holding only a group of the reader's
  ok('2a. Project marked the reader\'s', await page.$eval(G('Project'), function (x) { return x.classList.contains('m2-mine'); }));
  await addTo('Project/Sub', ['checks-a', 'checks-b']);
  ok('2e. two maps in Project/Sub', (await groupOf('checks-a')) === 'Project/Sub' && (await groupOf('checks-b')) === 'Project/Sub');
  var box = async function (sel) { var q = await page.locator(sel).first().boundingBox(); return [q.x + 30, q.y + q.height / 2]; };
  await page.$eval('#m2-list', function (l) { l.scrollTop = 0; }); await wait(300);   // Project away from the list's top edge, where a held drag scrolls the list
  var a = await box(M('checks-a') + ' .m2-name');
  await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(a[0], a[1] + 8, { steps: 3 });
  var t = await box(G('Project'));
  await page.mouse.move(t[0], t[1], { steps: 8 }); await wait(300);
  var m2f = await page.$$eval('#m2-list .m2-drop, #m2-list .m2-drop-after, #m2-list .m2-drop-into', function (l) { return l.map(function (x) { return (x.getAttribute('data-group') || x.textContent.trim()) + ':' + x.className; }); });
  await page.mouse.up(); await wait(1500);
  ok('2f. dropped on Project\'s heading: the map in Project', (await groupOf('checks-a')) === 'Project', String(await groupOf('checks-a')) + ' ' + JSON.stringify([a, t, m2f]));

  // 3. empty groups go by Delete folder
  ok('3a. no Remove group', !(await menu(G('Empty'), ['Remove group'])));
  ok('3b. Delete folder on Empty: gone', await menu(G('Empty'), ['Delete folder']) === true && !(await page.$(G('Empty'))));
  ok('3c. Delete folder on Holder (only an empty group inside): both gone', await menu(G('Holder'), ['Delete folder']) === true && !(await page.$(G('Holder'))) && !(await page.$(G('Holder/In'))));
  await undo();
  ok('3d. undone: Holder/In back', !!(await page.$(G('Holder/In'))));

  // 4. a site group with a reader's map moved into the reader's group
  await move(M('checks-b'), SITE);
  ok('4a. checks-b in the site group', (await groupOf('checks-b')) === SITE, await groupOf('checks-b'));
  ok('4b. Cut and Paste of the site group: into Mine', await move(G(SITE), 'Mine') === true);
  ok('4c. the reader\'s map moved with it, kept there', (await groupOf('checks-b')) === 'Mine/' + SITE, await groupOf('checks-b'));
  await undo();
  ok('4e. undone: the site group back at the top, checks-b in it', (await groupOf('checks-b')) === SITE, await groupOf('checks-b'));
  await move(G(SITE), 'Mine');
  var count4 = function () { return page.$$eval('#m2-list .m2-map[data-group="Mine/' + SITE + '"]', function (l) { return l.length; }); }, was4 = await count4();   // counted, as the site's maps in the group change
  await menu(G('Mine/' + SITE), ['New SBGN-ML map']); await wait(2000);
  var n4 = await count4();
  ok('4d. moved again, New SBGN-ML map on its heading: made there', was4 > 0 && n4 === was4 + 1, was4 + ' then ' + n4);

  // 5. a click on a group's name, then Delete folder
  await addTo('Project/Sub', ['checks-c']);
  var inProject = function () { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.filter(function (x) { return /^Project(\/|$)/.test(x.getAttribute('data-group')); }).length; }); };
  await page.evaluate(function () { var st = document.getElementById('m2-ed-stop'); if (st && !st.hidden) st.click(); }); await wait(1500);   // editing stopped: a map being edited stays out of Delete folder
  if (!(await page.$('#m2-list .m2-map:visible'))) { await page.click('.m2-ri[data-win="list"]'); await wait(800); }
  var n5 = await inProject();
  var h5 = await page.evaluate(function () { return location.hash; });
  var lit5 = function () { return page.$$eval('#m2-list .m2-map.m2-on', function (l) { return l.length; }); }, l5 = await lit5();
  await page.click(G('Project'), { position: { x: 60, y: 8 } }); await wait(300);
  var s5 = await page.evaluate(function () { var lb = document.getElementById('m2-list'), lk = lb.querySelector('.m2-group.m2-on'); return { linked: lk ? lk.dataset.group : null, hash: location.hash }; });
  ok('5a. a click on the name: no heading lit, the map on screen kept (step 7)', !s5.linked && s5.hash === h5, l5 + ' -> ' + (await lit5()) + ' ' + JSON.stringify(s5));
  await page.waitForTimeout(500); await page.click(G('Project'), { position: { x: 60, y: 8 } }); await wait(500);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast); a click opens or closes: back as it was, its maps in sight for 5b and 5c
  await menu(G('Project'), ['Delete folder']); await wait(2500);
  ok('5b. Delete folder: Project and Project/Sub emptied into Deleted', n5 === 2 && (await inProject()) === 0, n5 + ' ' + await page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.filter(function (x) { return /^Project/.test(x.getAttribute('data-group')); }).map(function (x) { return x.textContent; }).join(','); }) + ' editing ' + await page.evaluate(function () { return document.querySelector('.m2-editing') ? location.hash : 'no'; }));
  await undo();
  ok('5c. one undo: both maps back', (await inProject()) === 2);

  // 6. no editor
  var p2 = await b.newPage({ viewport: { width: 1400, height: 900 } });
  p2.on('pageerror', function (e) { errs.push(e.message); });
  await p2.route(/\/editor\/editor\.js/, function (r) { r.abort(); });
  await start(p2, {});
  var sh = function () { return p2.$eval('#m2-list .m2-group[data-group="' + SITE + '"]', function (x) { return x.classList.contains('m2-shut'); }); };
  var s0 = await sh();
  await p2.click('#m2-list .m2-group[data-group="' + SITE + '"]', { position: { x: 80, y: 8 } }); await p2.waitForTimeout(500);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  var s1 = await sh();
  await p2.click('#m2-list .m2-group[data-group="' + SITE + '"]', { position: { x: 80, y: 8 } }); await settle(p2, 500);
  ok('6. no editor: a click on the name closes and opens the group', s1 !== s0 && (await sh()) === s0, s0 + ' ' + s1);

  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
