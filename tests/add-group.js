// New folder: the group made at once last of the reader's groups (no token: theirs stand before the website's), its name
// typed in place as a rename.
//   1. New folder: a field in place of a heading New folder, the reader's only group, first, its text selected.
//   2. A name typed and Enter: the group named so, still first. 3. New folder then Esc: no group left behind.
//   4. New folder again, named Second: after My set (the last of the reader's), before the website's folders.
//   node tests/add-group.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function editorNow() {
  return require('./editor-now.js')(here);
}
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) { var ed = editorNow(); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
  var add = async function () {   // on the list's empty space: a map's menu has its own items only
    await clip.menuOn(page, ''); await page.click('.m2-cx button:text-is("New folder")'); await settle(page, 500); };
  var groups = function () { return page.$$eval('#m2-list .m2-group, #m2-list input.m2-group-edit', function (l) { return l.map(function (x) { return x.tagName === 'INPUT' ? '[' + x.value + ']' : x.textContent; }); }); };
  await add();
  var g1 = await groups(), sel = await page.evaluate(function () { var f = document.activeElement; return f && f.classList.contains('m2-group-edit') && f.selectionStart === 0 && f.selectionEnd === f.value.length; });
  ok('1. a field New folder at the top of the groups, its text selected', g1[0] === '[New folder]' && sel, g1.slice(0, 3).join(' | '));
  await page.keyboard.type('My set'); await page.keyboard.press('Enter'); await settle(page, 500);
  var g2 = await groups();
  ok('2. named in place, still first', g2[0] === 'My set' && g2.indexOf('New folder') < 0, g2.slice(0, 3).join(' | '));
  await add(); await page.keyboard.press('Escape'); await settle(page, 500);
  var g3 = await groups();
  ok('3. Esc: no group left behind', g3.join() === g2.join(), g3.slice(0, 3).join(' | '));
  await add(); await page.keyboard.type('Second'); await page.keyboard.press('Enter'); await settle(page, 500);
  var g4 = await groups();
  ok('4. a second one last of the reader\'s: My set, Second, then the website\'s', g4[0] === 'My set' && g4[1] === 'Second' && g4.slice(2).join() === g2.slice(1).join(), g4.slice(0, 4).join(' | '));
  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
