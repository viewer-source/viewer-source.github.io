// F2 renames in the list as Return does (File Explorer's key; Finder's is Return): on a map of this browser (a copy made
// from the list's menu), a press on its row then F2 opens its name in place; Esc keeps the name. F2 after a press on the
// map opens nothing in the list. No script error.
//   node tests/list-f2.js [base address] [viewer folder: its editor and page's changes served in place of the site's]
require('./lib/show-hidden.js');
var { chromium } = require('playwright');
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), hunks = require('./lib/page-hunks.js');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', function (e) { errs.push(e.message); }); page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(local), H = hunks(local, process.env.REV);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await OM.byAddress(page, base, 'test-tag-celldesigner'); await settle(page, 4000);
  await page.click('#m2-list .m2-map.m2-on', { button: 'right' }); await settle(page, 400);
  await page.click('.m2-cx button:text-is("Make a copy")'); await settle(page, 2500);
  var name0 = await page.$eval('#m2-list .m2-map.m2-on', function (e) { return e.textContent.trim(); });
  var field = function () { return page.evaluate(function () { var a = document.activeElement; return !!a && /INPUT/.test(a.tagName) && !!a.closest('#m2-list'); }); };
  await page.mouse.click(900, 600); await settle(page, 300); await page.keyboard.press('F2'); await settle(page, 400);
  ok('F2 after a press on the map: no name field in the list', !(await field()));
  await page.click('#m2-list .m2-map.m2-on'); await settle(page, 300); await page.keyboard.press('F2'); await settle(page, 500);
  ok('a press on the copy\u2019s row, then F2: its name opened in place', await field());
  await page.keyboard.press('Escape'); await settle(page, 500);
  ok('Esc: the name kept', (await page.$eval('#m2-list .m2-map.m2-on', function (e) { return e.textContent.trim(); })) === name0);
  await page.click('#m2-list .m2-map.m2-on'); await settle(page, 300); await page.keyboard.press('Enter'); await settle(page, 500);
  ok('Return still opens it', await field()); await page.keyboard.press('Escape'); await settle(page, 300);
  // the copy taken out again, so the browser keeps nothing of the test
  await page.click('#m2-list .m2-map.m2-on', { button: 'right' }); await settle(page, 400);
  var del = await page.$('.m2-cx button:text-matches("^Delete")'); if (del) { await del.click(); await settle(page, 800); var y = await page.$('.m2-say .m2-say-yes'); if (y) await y.click(); }
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
