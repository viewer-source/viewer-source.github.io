// A CellDesigner map shifted out of negative places, then reloaded: a compartment dropped past the map's left
// edge moves everything right; after a reload of the page in edit mode the new compartment is selected by a click on it
// (and the compartment beside it by a click on its own edge), Delete takes it away. Before the fix the kept drawing's
// shift was taken as the frame, so every click landed the shift's width off the picture. The map is the PDH map as kept for
// tests (kept-for-tests/pdh-shift-celldesigner.xml) added by Add map from file (no token: kept in this browser). No script error.
//   node tests/cd-shift-reload.js --data=<clone of the site's data repository> [address] [viewer folder: its editor served in place of the site's]
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), om = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.filter(function (a) { return !/^--/.test(a); }), url = args[2] || 'https://viewer-source.github.io/', local = args[3], fs = require('fs');
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var boxes = function () { return page.$$eval('#m2-img [data-n^="ca"]', function (l) { return l.map(function (x) { var r = x.getBoundingClientRect(); return [x.getAttribute('data-n'), r.left, r.top, r.right, r.bottom]; }); }); };
  var label = function () { return page.evaluate(function () { var l = document.querySelector('#m2-ed-label'); return l && l.offsetParent && document.querySelectorAll('.m2-ed-handle').length ? l.value : null; }); };
  var editOn = async function () { if (!(await page.$('#m2-editwin button[data-make="cd:OVAL"]:visible'))) await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-editwin button[data-make="cd:OVAL"]', { state: 'visible', timeout: 30000 }); await settle(page, 3000); };
  await om.byFile(page, url, path.join(process.argv.filter(function (a) { return /^--data=/.test(a); })[0].slice(7), 'test-maps/kept-for-tests/pdh-shift-celldesigner.xml'));
  await editOn();
  var b0 = await boxes(), M = b0.filter(function (x) { return x[0] === 'ca_n0'; })[0];
  var sg = await page.$eval('#m2-editwin button[data-make="cd:OVAL"]', function (x) { var q = x.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
  await page.mouse.move(sg[0], sg[1]); await page.mouse.down(); await page.mouse.move(600, 500, { steps: 6 }); await page.mouse.move(M[1] - 150, M[2] + 150, { steps: 8 }); await page.mouse.up(); await settle(page, 2500);
  var shifted = await page.evaluate(function () { return /compartmentAlias id="ca_n0"[\s\S]*?bounds x="([^"]*)"/.exec(window.m2EditNow().text)[1]; });
  ok('dropped past the left edge: the map shifted right (the mitochondrion at x ' + shifted + ')', parseFloat(shifted) > 40);
  await settle(page, 6000);
  await page.reload({ waitUntil: 'load' }); await settle(page, 6000); await editOn();
  var bb = await boxes(), C = bb.filter(function (x) { return x[0] !== 'ca_n0'; })[0]; M = bb.filter(function (x) { return x[0] === 'ca_n0'; })[0];
  ok('reloaded: the new compartment drawn', !!C);
  if (C) {
    await page.keyboard.press('Escape'); await page.mouse.click(C[1] + 3, (C[2] + C[4]) / 2); await settle(page, 800);
    ok('a click on its edge selects it', (await label()) === 'c1', await label());
    await page.keyboard.press('Escape'); await page.mouse.click(M[1] + 3, (M[2] + M[4]) / 2); await settle(page, 800);
    ok('a click on the mitochondrion\'s edge selects the mitochondrion', (await label()) === 'MITOCHONDRION', await label());
    await page.keyboard.press('Escape'); await page.mouse.click(C[1] + 3, (C[2] + C[4]) / 2); await settle(page, 800);
    await page.keyboard.press('Delete'); await settle(page, 1500);
    ok('Delete takes it away', (await boxes()).length === 1, JSON.stringify(await boxes()));
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
