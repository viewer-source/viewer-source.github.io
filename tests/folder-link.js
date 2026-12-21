// A link to a folder (Copy link on a folder's right-click, for everyone): #<its ID>; a folder with none (the test's
// own, added to the site's list) #folder=<path>, each part encoded.
// Opened, the folder and the folders holding it open, the others closed, the list brought to its heading; the folder's
// first map shown at its own address (its own maps before the folders inside it) and lit, as any map shown: no folder is
// ever selected or marked (step 6); a folder no map is in: the first map, and under its title a line naming
// the folder. No token (a visitor).
//   1. a folder inside a folder: its first map lit, no heading lit, its heading at the list's top (or the list scrolled
//      to its end, when it is shorter), the one holding it open, another closed, the address the map's own
//   2. a folder with maps of its own and a folder inside: one of its own maps first
//   (the folders are the test's own, added to the site's list: Link test, Link test/Inner, Link other)
//   3. a map outside opened: lit, no heading lit
//   4. a folder no map is in: a map shown, the line under the title
//   5. the right-click on a heading offers Copy link, which copies the folder's link
//   6. a hidden folder (Tests) by its link: one of its maps shown, nothing of the folder listed, no row lit
//   7. one click on a folder's name (step 7): it opens or closes, the map shown, its lit row and the address kept, nothing
//      moved; a click with Cmd: nothing
//   8. a double-click on it: opens or closes once; another: back; no heading lit
//   9. click, pause, click on it: opens or closes twice (back as it was), no name field
//  10. a map shown by its address while its folder and the one holding it are closed: both open, its row lit; the
//      arrow keys go on from it, each map shown lit
//   node tests/folder-link.js [base address] [--local]
// --local: the viewer of the working tree routed into the live page
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + JSON.stringify(more) : '')); };
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  // the folders linked are the test's own, added to the site's list (copies of a map it lists, each with an id of its
  // own and no short ID), so a folder the owner renames, moves or empties never moves the test: Link test holds a map
  // of its own and the folder Inner, which holds two; Link other one map
  var P = 'Link test', sub = P + '/Inner', OTHER = 'Link other';
  var L0 = await (await fetch(base + 'index.json')).json(), tpl = L0.filter(function (m) { return !m.deleted && m.group !== 'Tests' && m.downloads && m.downloads.length && m.image; })[0];
  var made = [['lt-own', P], ['lt-inner-a', sub], ['lt-inner-b', sub], ['lt-other', OTHER]].map(function (x, i) {
    var m = Object.assign({}, tpl, { id: x[0], title: 'Link ' + x[0].slice(3), topic: 'Link ' + x[0].slice(3), group: x[1], order: -1000 + i, published: false, example: false });
    delete m.mapId; delete m.mapVersion; delete m.mapVersions; delete m.folderIds;   // the test's folders have no website ID: path links
    return m;
  });
  await page.route('**/index.json*', async function (r) { var x = await r.fetch(), l = await x.json(); r.fulfill({ response: x, contentType: 'application/json', body: JSON.stringify(made.concat(l)) }); });
  var state = function () {
    return page.evaluate(function () {
      var lb = document.getElementById('m2-list'), lk = lb.querySelector('.m2-group.m2-on'), on = lb.querySelector('.m2-map.m2-on'), h = decodeURIComponent(location.hash.slice(1)), sh = h && lb.querySelector('.m2-map[data-id="' + CSS.escape(h) + '"]');
      var shut = {}; Array.prototype.forEach.call(lb.querySelectorAll('.m2-group[data-group]'), function (g) { shut[g.dataset.group] = g.classList.contains('m2-shut'); });
      return { hash: location.hash, on: on ? on.dataset.group : null, onId: on && on.dataset.id, shown: sh ? sh.dataset.group : null, shownId: sh && sh.dataset.id, linked: lk ? lk.dataset.group : null,
        linkedTop: lk ? Math.round(lk.getBoundingClientRect().top - lb.getBoundingClientRect().top) : null, atEnd: lb.scrollTop >= lb.scrollHeight - lb.clientHeight - 1, shut: shut,
        line: document.getElementById('m2-mapid').hidden ? '' : document.getElementById('m2-mapid').textContent,
        tests: lb.querySelectorAll('.m2-group[data-group="Tests"], .m2-map[data-group="Tests"]').length, title: document.title };
    });
  };
  var open = async function (h) { await page.goto('about:blank'); await page.goto(await mapAddr.url(base + h)); await page.waitForSelector('#m2-list .m2-map, #m2-list .m2-group', { timeout: 30000 }); await settle(page, 3000); return state(); };   // a heading too: a hidden folder's link leaves every folder shown closed, no map row drawn
  var enc = function (f) { return f.split('/').map(encodeURIComponent).join('/'); };
  var field = function () { return page.evaluate(function () { var f = document.querySelector('#m2-list input'); return !f ? '' : f.classList.contains('m2-map-edit') ? 'map:' + f.value : 'folder:' + f.value; }); };
  var head = function (g) { return '#m2-list .m2-group[data-group="' + g + '"]'; };
  var s = await open('#folder=' + enc(sub));
  ok('1. its first map shown and lit, no heading lit', s.shown === sub && s.onId === s.shownId && !s.linked, s);
  var top1 = await page.$eval(head(sub), function (g) { var lb = document.getElementById('m2-list'); return Math.round(g.getBoundingClientRect().top - lb.getBoundingClientRect().top); });
  ok('1. its heading at the list\'s top, or the list scrolled to its end', top1 >= 0 && (top1 < 40 || s.atEnd), [top1, s.atEnd]);
  ok('1. the folder holding it open, another closed', s.shut[P] === false && s.shut[OTHER] === true, s.shut);
  ok('1. the address the map\'s own', !/^#folder=/.test(s.hash) && s.hash.length > 1, s.hash);
  s = await open('#folder=' + enc(P));
  ok('2. one of its own maps first, lit', s.shownId === 'lt-own' && s.onId === 'lt-own' && !s.linked, s);
  if (s.shut[OTHER]) { await page.$eval(head(OTHER) + ' .m2-gx', function (a) { a.click(); }); await settle(page, 500); }
  await page.click('#m2-list .m2-map[data-group="' + OTHER + '"] >> nth=0'); await settle(page, 2500);
  s = await state();
  ok('3. a map outside opened: lit, no heading lit', s.on === OTHER && !s.linked, s);
  var was = s.hash, wasShut = s.shut, wasOn = s.onId;
  var order = function () { return page.$$eval('#m2-list .m2-group[data-group], #m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.group + ':' + (x.dataset.id || ''); }).join('|'); }); };
  var o7 = await order();
  await page.click(head(P), { position: { x: 20, y: 8 } }); await settle(page, 1500); await page.waitForTimeout(450);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  s = await state();
  ok('7. one click on a folder\'s name: ' + (wasShut[P] ? 'opened' : 'closed') + ', the map and its row kept', s.shut[P] === !wasShut[P] && !s.linked && s.onId === wasOn && s.hash === was && !(await field()), s);
  await page.click(head(P), { position: { x: 20, y: 8 } }); await settle(page, 1500);
  ok('7. another click: back, nothing moved', (await state()).shut[P] === wasShut[P] && (await order()) === o7, (await order()) + ' | ' + o7);
  await page.click(head(P), { position: { x: 20, y: 8 }, modifiers: ['Meta'] }); await settle(page, 800);
  await page.click(head(P), { position: { x: 20, y: 8 }, modifiers: ['Control'] }); await settle(page, 800);
  ok('7. a click with Cmd or Ctrl: nothing', (await state()).shut[P] === wasShut[P] && !(await state()).linked, await state());
  await page.keyboard.press('Escape'); await page.waitForTimeout(450);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  var sh0 = (await state()).shut[P];
  await page.dblclick(head(P), { position: { x: 20, y: 8 } }); await settle(page, 800);
  s = await state();
  ok('8. a double-click: ' + (sh0 ? 'opened' : 'closed') + ' once, no heading lit, the map kept', s.shut[P] === !sh0 && !s.linked && s.hash === was && !(await field()), s);
  await page.waitForTimeout(500);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  await page.dblclick(head(P), { position: { x: 20, y: 8 } }); await settle(page, 800);
  s = await state();
  ok('8. another: back as it was', s.shut[P] === sh0 && !s.linked, s);
  await page.waitForTimeout(500);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  await page.click(head(P), { position: { x: 20, y: 8 } }); await page.waitForTimeout(1000);   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  await page.click(head(P), { position: { x: 20, y: 8 } }); await settle(page, 900);
  s = await state();
  ok('9. click, pause, click: toggled twice, no name field', s.shut[P] === sh0 && !(await field()) && s.hash === was, s);
  // 10. a map shown by its address opens its folder and the one holding it
  s = await state();
  if (s.shut[sub] === false) { await page.$eval(head(sub) + ' .m2-gx', function (a) { a.click(); }); await settle(page, 500); }
  s = await state();
  if (s.shut[P] === false) { await page.$eval(head(P) + ' .m2-gx', function (a) { a.click(); }); await settle(page, 500); }
  s = await state();
  ok('10. both folders closed first', s.shut[P] === true, s.shut);
  await page.evaluate(function () { location.hash = 'lt-inner-a'; }); await settle(page, 2500);
  s = await state();
  ok('10. the map shown by its address: its folder and the one holding it open, its row lit', s.shut[P] === false && s.shut[sub] === false && s.onId === 'lt-inner-a' && !s.linked, s);
  await page.$eval(head(sub) + ' .m2-gx', function (a) { a.click(); }); await settle(page, 600);
  s = await state();
  ok('10. its folder closed afterwards stays closed, nothing lit', s.shut[sub] === true && !s.onId && !s.linked && s.hash === '#lt-inner-a', s);
  await page.click('#m2-list .m2-map[data-id="lt-own"]'); await settle(page, 2500);
  await page.keyboard.press('ArrowDown'); await settle(page, 2500);
  s = await state();
  ok('10. the down arrow from a map: the next map shown, lit, no heading lit', s.onId && s.onId !== 'lt-own' && s.onId === s.shownId && !s.linked, s);
  s = await open('#folder=No%20such%20folder');
  ok('4. a folder no map is in: a map shown, the line under the title', !!s.onId && s.line === 'No folder named No such folder.', s);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  await page.click('#m2-list .m2-group[data-group="' + P + '"]', { button: 'right' }); await settle(page, 400);
  var items = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim(); }); });
  ok('5. the right-click offers Copy link', items.indexOf('Copy link') >= 0, items);
  await page.click('.m2-cx button:has-text("Copy link")'); await settle(page, 400);
  var clip = await page.evaluate(function () { return navigator.clipboard.readText(); });
  ok('5. it copies the folder\'s link', clip === base.split('#')[0].split('?')[0] + '#folder=' + enc(P), clip);
  s = await open('#folder=Tests');
  ok('6. a hidden folder by its link: one of its maps shown, nothing of it listed, no row lit', /#test-|#[0-9a-z]{6}/.test(s.hash) && !s.onId && !s.tests, s);
  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
