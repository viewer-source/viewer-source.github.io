// The owner connected, E on a website map whose working map is missing in GitHub (deleted or renamed there, its page no
// longer naming the website map): editing does not start (a public version is never edited itself, atlas-app.html
// workFor), and the Edit window says why in one line, with the way on (Make a copy), never an empty window.
//   1. E: no editing.
//   2. a line naming the map, the missing working map and Make a copy.
//   2b. the map's row offers Make a copy on its right-click.
//   3. a visitor (no token): E edits the same map at once.
//   No script error.
// GitHub played by tests/lib/gh-mock.js, its maps/ folder empty (the owner has no maps).
//   node tests/website-no-work.js [base address] [viewer folder: its editor served in place of the site's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var msgs = require('./lib/messages.js');
require('./lib/side-left.js');
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var A = 'sbgn-glycolysis-lines-2';
(async function () {
  var b = await chromium.launch(), errs = [];
  var run = async function (owner) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
    if (owner) { var S = await require('./lib/gh-mock.js')(page, ctx, base); S.listing = []; }
    await page.addInitScript(function (o) { try { if (o) localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} }, owner);
    await page.goto(await mapAddr.url(base + '?style=site-and-my-maps#' + A), { waitUntil: 'load' }); await settle(page, 6000);
    await page.mouse.click(700, 450); await page.keyboard.press('e');
    var on = await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: owner ? 8000 : 20000 }).then(function () { return true; }, function () { return false; });
    await settle(page, 1000);
    var said = (await msgs.list(page)).map(function (x) { return x.text; }).concat([await msgs.status(page)]).join(' | '), copy = null;
    if (owner) {   // the way on the line names: Make a copy on the map's row
      if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
      await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }).catch(function () {});
      var row = await page.$('#m2-list .m2-map[data-key~="' + A + '"]');
      if (row) { await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await settle(page, 400); copy = await page.$$eval('.m2-cx[role="menu"] > button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }); }
    }
    await ctx.close();
    return { on: on, said: said, copy: copy };
  };
  var o = await run(true);
  ok('1. the owner, no working map: E starts no editing', !o.on);
  ok('2. said in one line: no working map, Make a copy', /Glycolysis.*no working map.*Make a copy/i.test(o.said), JSON.stringify(o.said));
  ok('2b. Make a copy on the map\'s right-click', !!o.copy && o.copy.indexOf('Make a copy') >= 0, JSON.stringify(o.copy));
  var v = await run(false);
  ok('3. a visitor: E edits the map', v.on, JSON.stringify(v.said));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
