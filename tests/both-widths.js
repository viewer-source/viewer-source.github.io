// Glyphs and lines selected together in Properties (create.js bothNow, bothShow, bothSet): on the root page, Select all
// on Testing Glycolysis (SBGN-ML) and Glycolysis (CellDesigner). Properties shows one row, Line width, and nothing else;
// widths that differ leave it empty on a mixed row. A width typed goes to every border and every line selected in one
// undo step (read back: Select all again shows the one width, not mixed); an empty field changes nothing; one undo gives
// the file back as it was. A single glyph keeps its own rows. Nothing is saved (no token). No script error.
//   node tests/both-widths.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/layout/layout.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/layout/layout.js'), 'utf8') }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var shown = function () { return page.evaluate(function () {   // the visible rows of Properties, a mixed one marked *
    var p = document.querySelector('.m2-ed-props');
    if (!p || p.hidden) return null;
    return Array.from(p.querySelectorAll('tr[data-k]')).filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k + (r.classList.contains('m2-mixed') ? '*' : ''); });
  }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 1500); };
  var selAll = async function () { await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await page.focus('#m2-view'); await page.keyboard.press('Meta+a'); await settle(page, 800); };
  var undo = async function () { await page.mouse.click(10, 880); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var open = async function (hash, mark) {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + hash), { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin button[data-make="' + mark + '"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="' + mark + '"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  };
  var round = async function (name, hash, mark) {
    await open(hash, mark);
    var t0 = await now();
    await selAll();
    var rows = await shown();
    ok(name + ': Select all: Properties shows Line width alone', rows && rows.length === 1 && /^awid\*?$/.test(rows[0]), JSON.stringify(rows));
    var mixed = rows && rows[0] === 'awid*';
    if (mixed) {
      await type('awid', '');
      ok(name + ': empty on a mixed row changes nothing', (await now()) === t0);
    }
    await type('awid', '2');
    var t1 = await now();
    ok(name + ': the file changed', t1 !== t0);
    rows = await shown();
    ok(name + ': the selection kept, Line width 2, not mixed', JSON.stringify(rows) === '["awid"]' && (await page.inputValue('#m2-ed-awid')) === '2', JSON.stringify(rows) + ' ' + (await page.inputValue('#m2-ed-awid')));
    await selAll();
    ok(name + ': Select all again reads 2 everywhere', JSON.stringify(await shown()) === '["awid"]' && (await page.inputValue('#m2-ed-awid')) === '2', JSON.stringify(await shown()) + ' ' + (await page.inputValue('#m2-ed-awid')));
    await type('awid', '9');
    var w9 = await page.inputValue('#m2-ed-awid'), r9 = await shown();
    ok(name + ': 9: borders 9, lines held at 6 (mixed)', JSON.stringify(r9) === '["awid*"]' && w9 === '', JSON.stringify(r9) + ' ' + w9);
    await undo();
    ok(name + ': one undo takes 9 off every border and line', (await now()) === t1);
    await undo();
    ok(name + ': one more undo: the file as it was', (await now()) === t0);
  };
  await round('SBGN-ML', 'test-glycolysis-sbgn', 'compartment');
  await round('CellDesigner', 'test-glycolysis-celldesigner', 'cd:PROTEIN');
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
