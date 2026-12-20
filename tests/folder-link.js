// A link to a folder (Copy link on a folder's right-click, for everyone): #<its ID>; a folder with none (the test's
// own, added to the site's list) #folder=<path>, each part encoded.
// Opened, the folder and the folders holding it open, the others closed, the list brought to its heading, which is
// selected (in the accent, no map row lit until a press outside the list, a map, Esc or an arrow key); the folder's first map shown at its own address (its own maps before the folders
// inside it); a folder no map is in: the first map, and under its title a line naming the folder. No token (a visitor).
//   1. a folder inside a folder: its first map lit, its heading marked and at the list's top (or the list scrolled to
//      its end, when it is shorter), the one holding it open,
//      another closed, the address the map's own
//   2. a folder with maps of its own and a folder inside: one of its own maps first
//   (the folders are the test's own, added to the site's list: Link test, Link test/Inner, Link other)
//   3. a map outside opened: no heading marked
//   4. a folder no map is in: a map shown, the line under the title
//   5. the right-click on a heading offers Copy link, which copies the folder's link
//   6. a hidden folder (Tests) by its link: one of its maps shown, nothing of the folder listed, no row lit
//   7. a click on a folder's name: the folder selected, no map row lit, its first map shown at its address, the
//      folder left open or closed as it was
//  7b. a click on the name of the folder the map on screen is in (in a folder inside it): that map and address kept
//   8. a press in the map: the map's row lit again, no folder selected
//   9. Esc after a folder's click: the same
//  10. the down arrow after a folder's click: the folder's first map shown and lit, no folder selected
//   node tests/folder-link.js [base address] [--local]
// --local: the viewer of the working tree routed into the live page
var mapAddr = require('./lib/map-id.js');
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
  var open = async function (h) { await page.goto('about:blank'); await page.goto(await mapAddr.url(base + h)); await page.waitForSelector('#m2-list .m2-map, #m2-list .m2-group', { timeout: 30000 }); await page.waitForTimeout(3000); return state(); };   // a heading too: a hidden folder's link leaves every folder shown closed, no map row drawn
  var enc = function (f) { return f.split('/').map(encodeURIComponent).join('/'); };
  var s = await open('#folder=' + enc(sub));
  ok('1. its first map shown, no map row lit', s.shown === sub && !s.onId, s);
  ok('1. its heading selected', s.linked === sub, s.linked);
  ok('1. its heading at the list\'s top, or the list scrolled to its end', s.linkedTop !== null && s.linkedTop >= 0 && (s.linkedTop < 40 || s.atEnd), [s.linkedTop, s.atEnd]);
  ok('1. the folder holding it open, another closed', s.shut[P] === false && s.shut[OTHER] === true, s.shut);
  ok('1. the address the map\'s own', !/^#folder=/.test(s.hash) && s.hash.length > 1, s.hash);
  s = await open('#folder=' + enc(P));
  ok('2. one of its own maps first', s.shownId === 'lt-own' && s.linked === P, s);
  if (s.shut[OTHER]) { await page.click('#m2-list .m2-group[data-group="' + OTHER + '"] .m2-gx'); await page.waitForTimeout(500); }
  await page.click('#m2-list .m2-map[data-group="' + OTHER + '"] >> nth=0'); await page.waitForTimeout(2500);
  s = await state();
  ok('3. a map outside opened: lit, no heading selected', s.on === OTHER && !s.linked, s);
  var was = s.hash;
  await page.click('#m2-list .m2-group[data-group="' + P + '"]', { position: { x: 20, y: 8 } }); await page.waitForTimeout(600);
  s = await state();
  ok('7. a folder\'s name clicked: selected, no map row lit, its first map shown', s.linked === P && !s.onId && s.hash !== was && s.shownId === 'lt-own', s);
  var shutBefore = s.shut[sub];
  await page.waitForTimeout(2500); s = await state();
  ok('7. the folder inside left as it was', s.shut[sub] === shutBefore && s.linked === P, s);
  if (s.shut[sub]) { await page.click('#m2-list .m2-group[data-group="' + sub + '"] .m2-gx'); await page.waitForTimeout(500); }
  await page.click('#m2-list .m2-map[data-id="lt-inner-b"]'); await page.waitForTimeout(2500);
  was = (await state()).hash;
  await page.waitForTimeout(3200);
  await page.click('#m2-list .m2-group[data-group="' + P + '"]', { position: { x: 20, y: 8 } }); await page.waitForTimeout(1500);
  s = await state();
  ok('7b. its folder\'s name clicked with a map inside on screen: selected, that map and address kept', s.linked === P && !s.onId && s.hash === was && s.shownId === 'lt-inner-b', s);
  await page.mouse.click(700, 450); await page.waitForTimeout(600);
  s = await state();
  ok('8. a press in the map: its row lit again, no folder selected', !s.linked && s.onId === 'lt-inner-b' && s.hash === was, s);
  await page.click('#m2-list .m2-map[data-group="' + OTHER + '"] >> nth=0'); await page.waitForTimeout(2500);
  await page.waitForTimeout(3200);   // past the 3 s in which a second click on the same name renames it
  await page.click('#m2-list .m2-group[data-group="' + P + '"]', { position: { x: 20, y: 8 } }); await page.waitForTimeout(600);
  await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  s = await state();
  ok('9. Esc after a folder\'s click: its first map, shown, lit', !s.linked && s.onId === 'lt-own', s);
  await page.click('#m2-list .m2-map[data-group="' + OTHER + '"] >> nth=0'); await page.waitForTimeout(2500);
  await page.waitForTimeout(3200);   // past the 3 s in which a second click on the same name renames it
  await page.click('#m2-list .m2-group[data-group="' + P + '"]', { position: { x: 20, y: 8 } }); await page.waitForTimeout(600);
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(2500);
  s = await state();
  ok('10. the down arrow after a folder\'s click: its first map shown and lit', !s.linked && s.onId === 'lt-own' && s.shownId === 'lt-own', s);
  s = await open('#folder=No%20such%20folder');
  ok('4. a folder no map is in: a map shown, the line under the title', !!s.onId && s.line === 'No folder named No such folder.', s);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  await page.click('#m2-list .m2-group[data-group="' + P + '"]', { button: 'right' }); await page.waitForTimeout(400);
  var items = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim(); }); });
  ok('5. the right-click offers Copy link', items.indexOf('Copy link') >= 0, items);
  await page.click('.m2-cx button:has-text("Copy link")'); await page.waitForTimeout(400);
  var clip = await page.evaluate(function () { return navigator.clipboard.readText(); });
  ok('5. it copies the folder\'s link', clip === base.split('#')[0].split('?')[0] + '#folder=' + enc(P), clip);
  s = await open('#folder=Tests');
  ok('6. a hidden folder by its link: one of its maps shown, nothing of it listed, no row lit', /#test-|#[0-9a-z]{6}/.test(s.hash) && !s.onId && !s.tests, s);
  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
