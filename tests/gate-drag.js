// A CellDesigner gate of one input (NOT, unknown) drawn by a drag from its input to its target, as a reaction is
// (editor/src/cdcreate.js cdDragGate): onto a reaction's square a gate on the reaction, between two species (Reduced
// notation ticked) a gate between them; one undo step; the sign let go after one. The clicks still work (input, then
// target). Not drawn: let go on nothing, on the species it started from, between species with Reduced notation unticked.
// Unchanged: an AND gate's drag on a species moves the map; a NOT gate's drag on empty space moves the map. Nothing is
// saved (no token). No script error anywhere.
//   node tests/gate-drag.js [address] [--local]   (address: a map, or a site whose acly map is used; --local: the working tree's editor and renderers routed in)
var mapAddr = require('./lib/map-id.js'), OM = require('./lib/open-map.js');   // the acly map from the test set (kept-for-tests), as a person adds a file
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright');
var path = require('path'), fs = require('fs'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var url = args[0] || 'https://viewer-source.github.io/';
if (url.indexOf('#') < 0) url = url.replace(/\/?$/, '/') + '#test-acly-celldesigner';   // a site address alone is the base: the test's CellDesigner map opened there (the site's first map has no CellDesigner palette)
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = editorNow(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  var ok = function (what, v, why) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v || !why ? '' : ' ' + why)); };
  var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { return x.getAttribute('data-n'); }); }); };
  var es = function () { return page.$$eval('#m2-img [data-e]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-e'); }))); }); };
  var at = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var sign = function (k) { return page.click('#m2-editwin button[data-make="' + k + '"]'); };
  var held = function () { return page.$$eval('#m2-editwin button[aria-pressed="true"]', function (l) { return l.map(function (x) { return x.dataset.make; }); }); };
  var made = async function (k, x, y) { var a = await ids(); await sign(k); await page.mouse.click(x, y); await settle(page, 700); await page.keyboard.press('Escape'); return (await ids()).filter(function (i) { return a.indexOf(i) < 0; })[0]; };
  var drag = async function (A, B) { await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(A[0] + 8, A[1] + 25, { steps: 4 }); await page.mouse.move(B[0], B[1], { steps: 8 }); await page.mouse.up(); await settle(page, 900); };
  var newGates = function (n0) { return ids().then(function (l) { return l.filter(function (i) { return /\|g\d*$/.test(i) && n0.indexOf(i) < 0; }); }); };
  await page.goto(await OM.url(page, url), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="cd:PROTEIN"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);

  // four species and a reaction between two of them, in the empty room on the right
  var p = await made('cd:PROTEIN', 1000, 250), m = await made('cd:SIMPLE_MOLECULE', 1250, 250), s = await made('cd:PROTEIN', 1000, 450), t = await made('cd:PROTEIN', 1250, 450);
  ok('four species placed', !!(p && m && s && t));
  var e0 = await es(); await sign('cd:STATE_TRANSITION'); await drag(await at(p), await at(m)); await page.keyboard.press('Escape');
  var rid = ((await es()).filter(function (i) { return e0.indexOf(i) < 0; })[0] || '').split('|')[0];
  ok('a reaction drawn between two of them', !!rid);

  // 1. NOT by a drag onto the reaction's square
  var n0 = await ids(), t0 = await text();
  await sign('cd:G_NOT'); await drag(await at(s), await at(rid + '|proc'));
  var g1 = await newGates(n0);
  ok('NOT dragged from a species onto the reaction\'s square: a gate on the reaction', g1.length === 1 && g1[0].indexOf(rid + '|g') === 0, JSON.stringify(g1));
  ok('the gate written as a NOT gate with that species its input', /BOOLEAN_LOGIC_GATE_NOT/.test(await text()) && (await text()).length > t0.length);
  ok('the sign let go after one gate', (await held()).indexOf('cd:G_NOT') < 0);
  await page.keyboard.press('Control+z'); await settle(page, 900);
  ok('one undo step takes it back', (await text()) === t0 && (await newGates(n0)).length === 0);

  // 2. the unknown gate by a drag between two species (Reduced notation ticked by default)
  await sign('cd:G_UNKNOWN'); await drag(await at(s), await at(t));
  var g2 = await newGates(n0);
  ok('unknown gate dragged between two species: a gate between them', g2.length === 1 && /BOOLEAN_LOGIC_GATE_UNKNOWN/.test(await text()), JSON.stringify(g2));
  await page.keyboard.press('Control+z'); await settle(page, 900);
  ok('undone', (await text()) === t0);

  // 3. not drawn: on nothing, back on its own species
  await sign('cd:G_NOT'); await drag(await at(s), [1120, 700]);
  ok('let go on empty space: nothing made', (await text()) === t0);
  var S = await at(s); await drag(S, [S[0] + 3, S[1] - 2]);
  ok('let go on the species it started from: nothing made', (await text()) === t0);
  await page.keyboard.press('Escape');

  // 4. the clicks still work for a one-input gate
  await sign('cd:G_NOT'); await page.mouse.click.apply(page.mouse, await at(s)); await settle(page, 250);
  ok('a click on the input makes nothing yet', (await text()) === t0);
  await page.mouse.click.apply(page.mouse, await at(rid + '|proc')); await settle(page, 900);
  ok('NOT by two clicks: input, then the square', (await newGates(n0)).length === 1);
  await page.keyboard.press('Control+z'); await settle(page, 900);

  // 5. unchanged: AND's drag on a species and NOT's drag on empty space move the map
  var P0 = await at(s);
  await sign('cd:G_AND'); await drag(P0, [P0[0] - 120, P0[1] + 60]);
  var P1 = await at(s);
  ok('AND gate in hand: a drag on a species moves the map, nothing made', (await text()) === t0 && Math.abs(P1[0] - P0[0] + 120) < 15 && Math.abs(P1[1] - P0[1] - 60) < 15, JSON.stringify([P0, P1]));
  await page.keyboard.press('Escape');
  await sign('cd:G_NOT'); await drag([700, 820], [760, 790]);
  var P2 = await at(s);
  ok('NOT gate in hand: a drag on empty space moves the map, nothing made', (await text()) === t0 && Math.abs(P2[0] - P1[0] - 60) < 15, JSON.stringify([P1, P2]));
  await page.keyboard.press('Escape');

  // 6. Reduced notation off (Process Description only ticked): species to species refused, the square still taken
  // Reduced notation off is the tick Process Description only (data-pair rn), in the Notation fold, opened if closed
  if (await page.$('#m2-editwin .m2-ed-pfoldb[aria-expanded="false"]')) { await page.click('#m2-editwin .m2-ed-pfoldb'); await settle(page, 300); }
  var strict = await page.$('#m2-editwin input[data-pair="rn"]:visible');
  if (strict) {
    await strict.click(); await settle(page, 400);
    await sign('cd:G_NOT'); await drag(await at(s), await at(t));
    ok('Reduced notation unticked: a NOT gate between two species not drawn', (await text()) === t0);
    await drag(await at(s), await at(rid + '|proc'));
    ok('Reduced notation unticked: onto the reaction\'s square still drawn', (await newGates(n0)).length === 1);
    await page.keyboard.press('Control+z'); await settle(page, 900); await page.keyboard.press('Escape');
    await strict.click(); await settle(page, 400);
  } else ok('the Reduced notation tick box found', false);

  ok('no script error', errs.length === 0, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
