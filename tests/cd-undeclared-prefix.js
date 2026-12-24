// A BioModels file with CellDesigner annotations whose celldesigner prefix is declared on each annotation and not on
// <sbml> (Ota 2015, saved by COPASI; opened as a CellDesigner map), added by Add map from file as a person adds one: a
// Protein from the palette lands on it, is drawn, and nothing is said; Ctrl+Z takes it away. A fault inside the code
// (a reader's words such as AttributeError) is said in plain words, its own words in the console only.
//   node tests/cd-undeclared-prefix.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var OM = require('./lib/open-map.js'), settle = require('./lib/settle.js'), M = require('./lib/messages.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], cons = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (!fs.existsSync(f)) return r.continue(); r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('console', function (m) { cons.push(m.text()); });
  await page.goto(await OM.url(page, base.replace(/#.*$/, '') + '#sbml-ota2015'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="cd:PROTEIN"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  var count = function () { return page.$$eval('#m2-img [data-n]', function (l) { return new Set(l.map(function (x) { return x.getAttribute('data-n'); })).size; }); };
  var n0 = await count(), errs0 = errs.length;
  ok('opened as a CellDesigner map, in editing', n0 > 0 && !!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]')), n0 + ' nodes');
  var v = await page.$eval('#m2-view', function (x) { var r = x.getBoundingClientRect(); return [r.right - 60, r.bottom - 60]; });
  await page.click('#m2-editwin button[data-make="cd:PROTEIN"]'); await page.mouse.click(v[0], v[1]); await settle(page, 1200);
  var st = await M.status(page);
  ok('a Protein added from the palette: nothing said', !/Something went wrong/.test(st || ''), st);
  ok('and drawn: one node more', (await count()) === n0 + 1, (await count()) + ' nodes');
  ok('no page error', errs.length === errs0, errs.slice(errs0).join(' | '));
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.keyboard.press('Meta+z'); await settle(page, 1200);
  ok('undone: the nodes as opened', (await count()) === n0);
  await page.evaluate(function () { if (window.m2Messages) window.m2Messages.letGo(); });
  await page.evaluate(function () { setTimeout(function () { throw new Error("AttributeError: 'NoneType' object has no attribute 'find'"); }, 0); });
  await settle(page, 800);
  st = await M.status(page);
  ok('a fault in the code said in plain words', /^Something went wrong: the editor could not make this change\.?/.test(st || '') && !/AttributeError/.test(st || ''), st);
  ok('its own words in the console', cons.some(function (c) { return /AttributeError: 'NoneType'/.test(c); }));
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
