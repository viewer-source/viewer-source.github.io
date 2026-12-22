// No map anywhere is no dead end (the handover, No map anywhere): a site whose list is empty (a new site before its
// first map) still offers the list's menu on a right-click in its empty space, as an empty Finder folder offers New Folder.
//   1. a visitor, the site's list served empty, right-clicked 0.3 s after the page loads: New SBGN-ML map, New
//      CellDesigner map, Add map from file in the menu.
//   2. Add map from file opens the file chooser.
//   3. New SBGN-ML map makes a map in the list and editing starts on it, its palette shown.
//   4. the owner with a token, the site and GitHub both empty (GitHub played by tests/lib/gh-mock.js): the same menu.
//   No script error.
//   node tests/empty-site.js [base address] [viewer folder: its editor served in place of the site's]
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var NEED = ['New SBGN-ML map', 'New CellDesigner map', 'Add map from file'];
(async function () {
  var b = await chromium.launch(), errs = [];
  var open = async function (owner) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
    if (owner) { var S = await require('./lib/gh-mock.js')(page, ctx, base, []); S.listing = []; }
    else await page.route('**/index.json*', function (r) { r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    if (owner) {
      await page.goto(base, { waitUntil: 'load' });
      await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-remind-off', '{"site":1}'); });
      await page.goto('about:blank');
    }
    await page.goto(base, { waitUntil: 'load' });
    return page;
  };
  var menu = async function (page) {
    var r = await page.evaluate(function () { var l = document.getElementById('m2-list').getBoundingClientRect(); return [l.left, l.top]; });
    await page.mouse.click(r[0] + 40, Math.max(r[1] + 20, 200), { button: 'right' });
    await page.waitForSelector('.m2-cx button', { timeout: 8000 }).catch(function () {});
    return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim(); }); });
  };
  var has = function (m) { return NEED.every(function (k) { return m.indexOf(k) >= 0; }); };
  // 1 to 3: a visitor
  var p = await open(false);
  await p.waitForTimeout(300);
  var m1 = await menu(p);
  ok('1. empty site, a visitor: the list menu offers ' + NEED.join(', '), has(m1), JSON.stringify(m1));
  var fc = p.waitForEvent('filechooser', { timeout: 4000 }).then(function () { return true; }, function () { return false; });
  if (m1.indexOf('Add map from file') >= 0) await p.click('.m2-cx button:has-text("Add map from file")');
  ok('2. Add map from file opens the file chooser', await fc);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await menu(p);
  if (await p.$('.m2-cx button:has-text("New SBGN-ML map")')) await p.click('.m2-cx button:has-text("New SBGN-ML map")');
  await p.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {});
  var s3 = await p.evaluate(function () { return { rows: document.querySelectorAll('#m2-list .m2-map').length, editing: !!document.querySelector('.m2-editing'), pal: !!document.querySelector('#m2-editwin .m2-ed-palette:not([hidden])') }; });
  ok('3. New SBGN-ML map: a map in the list, editing on it, the palette shown', s3.rows === 1 && s3.editing && s3.pal, JSON.stringify(s3));
  await p.context().close();
  // 4: the owner, nothing on the site or on GitHub
  var q = await open(true);
  await q.waitForTimeout(3000);
  var m4 = await menu(q);
  ok('4. empty site and GitHub, the owner: the list menu offers ' + NEED.join(', '), has(m4), JSON.stringify(m4));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
