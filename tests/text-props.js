// Properties' Text colour and Bold: on Testing Glycolysis SBGN-ML a macromolecule has both rows; a colour typed is
// written into its render style as Newt writes it (font-color, the colour by value) and drawn; Bold ticked writes font-weight="bold" and
// draws bold; each undone in one step; black and unticked take them out of the file again. On the CaMKII PD sample
// (names white in its file) a white name shows #ffffff and stays white after another row is changed. A process has
// neither. Nothing is saved (no token). No script error.
//   node tests/text-props.js [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var local = process.argv[2], BASE = 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/layout/layout.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/layout/layout.js'), 'utf8') }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var rows = function () { return page.$$eval('.m2-ed-pnode tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k; }); }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 1200); };
  var styled = function (t, id) {
    return (t.match(/<(?:\w+:)?style\b[\s\S]*?<\/(?:\w+:)?style>/g) || []).filter(function (s) { return new RegExp('idList="[^"]*\\b' + id + '\\b').test(s); }).join(' ');
  };
  var colourOf = function (t, v) { var m = new RegExp('<(?:\\w+:)?colorDefinition id="([^"]+)" value="' + v + '(?:FF)?"', 'i').exec(t); return m ? m[1] : null; };
  var has = function (t, id, attr, v) { var s = styled(t, id), c = colourOf(t, v); return new RegExp(attr + '="(' + v + '(FF)?' + (c ? '|' + c : '') + ')"', 'i').test(s); };
  var drawn = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var t = g.querySelector('text'); if (!t) return null; var cs = getComputedStyle(t); return { fill: (t.getAttribute('fill') || cs.fill || '').toUpperCase(), bold: /bold|^[6-9]00$/.test(t.getAttribute('font-weight') || cs.fontWeight) }; }); };
  var select = async function (id) {
    await page.keyboard.press('Escape');
    var P = await page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.mouse.click(P[0], P[1]); await settle(page, 500);
  };
  var open = async function (hash) {
    await page.goto(await OM.url(page, BASE + '#' + hash), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });   // a test-set name added by Add map from file await settle(page, 3000); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    if (!(await page.$('#m2-editwin button[data-make="compartment"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    var vis = await page.waitForSelector('#m2-editwin button[data-make="compartment"]', { state: 'visible', timeout: 10000 }).catch(function () { return null; });
    if (!vis) await page.click('.m2-ri[data-win="edit"]');   // a map just added still drawing when Edit was pressed: pressed again once it is
    await page.waitForSelector('#m2-editwin button[data-make="compartment"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  };
  var glyphs = function (t, cls) {   // either order of class and id (SBGN-ED writes the id first)
    var out = [], re = /<(?:\w+:)?glyph\b([^>]*)>/g, m;
    while ((m = re.exec(t))) { var c = /\bclass="([^"]+)"/.exec(m[1]), i = /\bid="([^"]+)"/.exec(m[1]); if (c && i && c[1] === cls) out.push(i[1]); }
    return out;
  };

  await open('test-glycolysis-sbgn');
  var t0 = await now(), MM = glyphs(t0, 'macromolecule').filter(function (id) { return !has(t0, id, 'font-color', '#FFFFFF') && !/font-weight/.test(styled(t0, id)); })[0];
  var PR = glyphs(t0, 'process')[0];
  ok('a macromolecule and a process found', !!MM && !!PR, MM + ' ' + PR);
  await select(MM);
  var r = await rows();
  ok('a macromolecule: Text colour and Bold after Font size', r.indexOf('tcol') === r.indexOf('font') + 1 && r.indexOf('bold') === r.indexOf('font') + 2, JSON.stringify(r));
  ok('its Text colour shows black', (await page.inputValue('#m2-ed-tcol')) === '#000000');
  ok('Bold unticked', !(await page.isChecked('#m2-ed-bold')));
  await type('tcol', '#ffffff');
  ok('the colour written into its style as font-color', has(await now(), MM, 'font-color', '#FFFFFF'), styled(await now(), MM));
  ok('by value, as Newt reads it', /font-color="#ffffff"/i.test(styled(await now(), MM)), styled(await now(), MM));
  ok('drawn white', ((await drawn(MM)) || {}).fill === '#FFFFFF', JSON.stringify(await drawn(MM)));
  await select(MM); await page.check('#m2-ed-bold'); await settle(page, 1200);
  ok('Bold written as font-weight="bold"', /font-weight="bold"/.test(styled(await now(), MM)), styled(await now(), MM));
  ok('drawn bold', ((await drawn(MM)) || {}).bold, JSON.stringify(await drawn(MM)));
  ok('the colour kept with it', has(await now(), MM, 'font-color', '#FFFFFF'));
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await settle(page, 1200);
  ok('one undo: bold gone, white kept', !/font-weight/.test(styled(await now(), MM)) && has(await now(), MM, 'font-color', '#FFFFFF'), styled(await now(), MM));
  await page.keyboard.press('Control+z'); await settle(page, 1200);
  ok('a second undo: black again, no font-color', !/font-color/.test(styled(await now(), MM)) && ((await drawn(MM)) || {}).fill !== '#FFFFFF', styled(await now(), MM));
  await select(MM); await type('tcol', '#cc0000'); await select(MM); await type('tcol', '#000000');
  ok('set back to black: no font-color left', !/font-color/.test(styled(await now(), MM)), styled(await now(), MM));
  await select(PR); r = await rows();
  ok('a process: neither row', r.indexOf('tcol') < 0 && r.indexOf('bold') < 0, JSON.stringify(r));

  await open('camkii-shuttle-pd');
  var t1 = await now(), W = glyphs(t1, 'macromolecule').filter(function (id) { return has(t1, id, 'font-color', '#FFFFFF'); });
  ok('the CaMKII PD sample has white names', W.length > 2, W.length);
  await select(W[0]);
  ok('a white name shows #ffffff', (await page.inputValue('#m2-ed-tcol')).toLowerCase() === '#ffffff');
  await type('font', '15');
  var t2 = await now();
  ok('another row changed: still white, in the file and drawn', has(t2, W[0], 'font-color', '#FFFFFF') && ((await drawn(W[0])) || {}).fill === '#FFFFFF', styled(t2, W[0]));
  ok('the other white names untouched', W.slice(1).every(function (id) { return has(t2, id, 'font-color', '#FFFFFF'); }));
  await page.keyboard.press('Escape');
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
