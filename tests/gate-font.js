// Properties' Font size for a logic gate (AND, OR, NOT) on an SBGN-ML map (sbcreate.js sbOff): the row shown for a gate
// selected alone, its value the letters' size as drawn; typed, the size written into the gate's own style (font-size,
// sbgn_edit restyle), the letters drawn at it; undone by Cmd+Z, the file as before; Apply to all of this kind carrying
// it to the other gates of its kind. Nothing is saved (no token). No script error.
//   node tests/gate-font.js [address] [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var url = process.argv[2] || 'https://viewer-source.github.io/#test-asthmamap-mast-cell-sbgn', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var rows = function () { return page.$$eval('.m2-ed-pnode tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k; }); }); };
  var styled = function (t, id) { return (t.match(/<(?:\w+:)?style\b[\s\S]*?<\/(?:\w+:)?style>/g) || []).filter(function (s) { return new RegExp('idList="[^"]*\\b' + id + '\\b').test(s); }).join(' '); };
  var letters = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var t = g.querySelector('text'); return t ? parseFloat(t.getAttribute('font-size') || getComputedStyle(t).fontSize) : null; }); };
  var select = async function (id) {
    await page.keyboard.press('Escape');
    var P = await page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.mouse.click(P[0], P[1]); await settle(page, 500);
  };
  await page.goto(await mapAddr.url(url), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  await page.click('.m2-ri[data-win="edit"]');   // the Edit window (its palette may be folded under Notation)
  await page.waitForSelector('#m2-editwin', { state: 'visible', timeout: 30000 }); await settle(page, 4000);
  var t0 = await now(), gates = [], re = /<(?:\w+:)?glyph\b[^>]*>/g, m;
  while ((m = re.exec(t0))) { var c = (/class="([^"]+)"/.exec(m[0]) || [])[1], id = (/id="([^"]+)"/.exec(m[0]) || [])[1]; if (/^(and|or|not)$/.test(c)) gates.push([id, c]); }
  ok('gates found', gates.length >= 1, JSON.stringify(gates));
  var G = gates[0][0], same = gates.filter(function (q) { return q[1] === gates[0][1] && q[0] !== G; });
  await select(G);
  ok('a gate: Font size among its rows, no Label', (await rows()).indexOf('font') >= 0 && (await rows()).indexOf('label') < 0, JSON.stringify(await rows()));
  var f0 = await page.inputValue('#m2-ed-font'), d0 = await letters(G);
  ok('the field shows the letters\u2019 size as drawn', +f0 > 0 && Math.abs(+f0 - d0) < 0.01, f0 + ' ' + d0);
  await page.fill('#m2-ed-font', '24'); await page.press('#m2-ed-font', 'Enter'); await settle(page, 1200);
  ok('font-size 24 written into the gate\u2019s own style', /font-size="24"/.test(styled(await now(), G)), styled(await now(), G));
  ok('its letters drawn at 24', (await letters(G)) === 24, String(await letters(G)));
  ok('the other gates unchanged', same.every(function (q) { return !/font-size="24"/.test(styled(t0, q[0])); }));
  await page.keyboard.press('Escape'); await page.keyboard.press('Meta+z'); await settle(page, 1200);
  ok('Cmd+Z: the file as before', (await now()) === t0);
  ok('Cmd+Z: the letters at their size again', (await letters(G)) === d0, String(await letters(G)));
  await page.keyboard.press('Meta+Shift+z'); await settle(page, 1200);
  ok('Cmd+Shift+Z: 24 again', /font-size="24"/.test(styled(await now(), G)));
  if (same.length) {
    await select(G);
    var all = await page.$('.m2-ed-pall:visible');
    if (all) { await all.click(); await settle(page, 1500); var t1 = await now(); ok('Apply to all of this kind: every ' + gates[0][1].toUpperCase() + ' at 24', same.every(function (q) { return /font-size="24"/.test(styled(t1, q[0])); }), same.map(function (q) { return styled(t1, q[0]); }).join(' | ')); }
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
