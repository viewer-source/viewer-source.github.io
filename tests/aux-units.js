// The auxiliary units each notation allows (notation matrix findings 36 and 39, notes/notation-matrix/units/), on Testing
// Glycolysis SBGN-ML emptied, then on Testing ACLY CellDesigner:
//   SBGN-ML, CellDesigner compatible unticked: a simple chemical offers Add unit of information and no state variable; a
//   nucleic acid feature Add state variable; a perturbing agent and a compartment Add unit of information; a complex Make
//   multimer; each made and written in the SBGN-ML file. Make multimer opens a unit typed in place (N:3 kept), Make
//   macromolecule takes the count's unit off; nothing typed, no unit kept.
//   CellDesigner compatible ticked (CellDesigner 4.4.2 seen drawing a unit on a phenotype and on a simple molecule
//   homodimer, and a complex homodimer): those still offered; a nucleic acid feature's state variable and a compartment's
//   unit gone and named by the line under the limits; a nucleic acid feature with its state variable pasted into an
//   emptied map undone.
//   CellDesigner map: a simple molecule offers Add unit of information and no Add structural state; a protein still both.
// Nothing is saved (no token).
//   node tests/aux-units.js [address] [viewer folder: its editor, renderers and page changes served in place of the page's]
var mapAddr = require('./lib/map-id.js'), OM = require('./lib/open-map.js');   // the acly map from the test set (kept-for-tests), as a person adds a file
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/notation-open.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), MSG = require('./lib/messages.js');
var url = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn', local = process.argv[3];
if (url.indexOf('#') < 0) url += '#test-glycolysis-sbgn';   // a site's address alone: its test map, not the first map the site shows
var cdUrl = url.replace(/#.*$/, '#test-acly-celldesigner');
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
  }
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { return x.getAttribute('data-n'); }); }); };
  var rect = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var glyph = async function (id) { var t = await text(), m = new RegExp('<glyph class="([^"]*)" id="' + id + '"[\\s\\S]*?\\n\\s*</glyph>').exec(t); return m ? m[0] : ''; };
  var make = async function (kind, x, y) { var b4 = await ids(); await page.click('#m2-editwin button[data-make="' + kind + '"]'); await page.mouse.click(x, y); await settle(page, 900); await page.keyboard.press('Escape'); return (await ids()).filter(function (z) { return b4.indexOf(z) < 0; })[0]; };
  var esc = async function () { for (var n = 0; n < 2 && (await page.$('.m2-cx')); n++) await page.keyboard.press('Escape'); };
  var menu = async function (P) { await esc(); await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 400); return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); };
  var pick = async function (label) { await page.click('.m2-cx button:text-is("' + label + '")'); await settle(page, 900); };
  var mid = async function (id) { var R = await rect(id); return [R[0] + R[2] / 2, R[1] + R[3] / 2]; };
  var tick = async function (c, on) { var now = await page.$eval('#m2-editwin ' + c + ' input', function (i) { return i.checked; }); if (now !== on) { await page.click('#m2-editwin ' + c + ' input'); await settle(page, 700); } };
  var clear = async function () { await page.focus('#m2-view'); await page.keyboard.press('Meta+a'); await page.keyboard.press('Delete'); await settle(page, 1500); await page.keyboard.press('Escape'); };
  var rows = function () { return page.$$eval('.m2-ed-pnode tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k; }); }); };
  var select = async function (id) { await esc(); await page.keyboard.press('Escape'); var P = await mid(id); await page.mouse.click(P[0], P[1]); await settle(page, 700); };
  var has = function (L, x) { return L.indexOf(x) >= 0; };
  await page.goto(await OM.url(page, url), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-palette'); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-drag-moves', 'off'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="phenotype"]', { state: 'visible', timeout: 30000 }); await settle(page, 2000);
  await clear();
  await tick('.m2-ed-pcdc', false);
  var cmp = await make('compartment', 1150, 700);
  var sc = await make('simple chemical', 800, 250), naf = await make('nucleic acid feature ct:gene', 950, 250), pa = await make('perturbing agent', 1100, 250);
  var cx = await make('complex', 1250, 300), mem = await make('macromolecule', 1250, 300);
  ok('six glyphs made', [cmp, sc, naf, pa, cx, mem].every(Boolean), [cmp, sc, naf, pa, cx, mem].join(','));
  // a simple chemical: a unit, no state variable
  var L = await menu(await mid(sc));
  ok('36: a simple chemical offers Add unit of information', has(L, 'Add unit of information'), L.join('|'));
  ok('36: a simple chemical offers no state variable (SBGN PD 2.3.2)', !has(L, 'Add state variable'), L.join('|'));
  await pick('Add unit of information'); await page.keyboard.press('Escape');
  ok('36: its unit written in the SBGN-ML file', /class="unit of information"/.test(await glyph(sc)), await glyph(sc));
  // a nucleic acid feature: a state variable
  L = await menu(await mid(naf));
  ok('36: a nucleic acid feature offers Add state variable', has(L, 'Add state variable'), L.join('|'));
  await pick('Add state variable'); await page.keyboard.press('Escape');
  ok('36: its state variable written', /class="state variable"/.test(await glyph(naf)), await glyph(naf));
  // a perturbing agent: a unit
  L = await menu(await mid(pa));
  ok('36: a perturbing agent offers Add unit of information', has(L, 'Add unit of information'), L.join('|'));
  await pick('Add unit of information'); await page.keyboard.press('Escape');
  ok('36: its unit written', /class="unit of information"/.test(await glyph(pa)), await glyph(pa));
  // a compartment, right-clicked near its bottom left corner, off what it holds
  var CR = await rect(cmp);
  L = await menu([CR[0] + 12, CR[1] + CR[3] - 12]);
  ok('36: a compartment offers Add unit of information', has(L, 'Add unit of information'), L.join('|'));
  if (has(L, 'Add unit of information')) { await pick('Add unit of information'); await page.keyboard.press('Escape'); }
  ok('36: its unit written', /class="unit of information"/.test(await glyph(cmp)), (await glyph(cmp)).slice(0, 400));
  // a complex off its member: Make multimer, the count typed
  var XR = await rect(cx), XP = [XR[0] + 6, XR[1] + XR[3] - 6];
  L = await menu(XP);
  ok('36: a complex offers Make multimer', has(L, 'Make multimer'), L.join('|'));
  await pick('Make multimer');
  ok('36: Make multimer opens the count typed in place', !!(await page.$('input.m2-ed-type')));
  if (await page.$('input.m2-ed-type')) { await page.fill('input.m2-ed-type', 'N:3'); await page.press('input.m2-ed-type', 'Enter'); await settle(page, 900); }
  var g = await glyph(cx);
  ok('36: written as a complex multimer with N:3', /class="complex multimer"/.test(g) && /text="N:3"/.test(g), g.slice(0, 300));
  // a macromolecule multimer, nothing typed: no unit kept; then Make macromolecule takes N: off
  var mm = await make('macromolecule', 800, 450);
  await menu(await mid(mm)); await pick('Make multimer');
  if (await page.$('input.m2-ed-type')) { await page.press('input.m2-ed-type', 'Escape'); await settle(page, 900); }
  g = await glyph(mm);
  ok('Make multimer with nothing typed: a multimer, no unit', /class="macromolecule multimer"/.test(g) && !/unit of information/.test(g), g);
  await menu(await mid(mm)); await pick('Add unit of information');
  if (await page.$('input.m2-ed-type')) await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  // N:2 typed into the unit by Make multimer's path on a second one, then Make macromolecule
  var m2 = await make('macromolecule', 950, 450);
  await menu(await mid(m2)); await pick('Make multimer');
  if (await page.$('input.m2-ed-type')) { await page.fill('input.m2-ed-type', 'N:2'); await page.press('input.m2-ed-type', 'Enter'); await settle(page, 900); }
  await menu(await mid(m2)); await pick('Make macromolecule');
  g = await glyph(m2);
  ok('Make macromolecule: single again, its N:2 taken off', /class="macromolecule"/.test(g) && !/N:2/.test(g), g);
  // Properties' Multimer unticked: its count goes, as with Make macromolecule
  await menu(await mid(m2)); await pick('Make multimer');
  if (await page.$('input.m2-ed-type')) { await page.fill('input.m2-ed-type', 'N:2'); await page.press('input.m2-ed-type', 'Enter'); await settle(page, 900); }
  await select(m2);
  if (await page.$('#m2-ed-multimer:visible')) { await page.click('#m2-ed-multimer'); await settle(page, 1200); }
  g = await glyph(m2);
  ok('Properties Multimer unticked: single again, its N:2 taken off', /class="macromolecule"/.test(g) && !/N:2/.test(g), g);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });   // a look at what was made, for the session
  // CellDesigner compatible ticked: the limit names what the map holds beyond CellDesigner
  await tick('.m2-ed-pcdc', true);
  var line = await page.$eval('#m2-editwin .m2-ed-plim', function (e) { return e.hidden ? '' : e.textContent; });
  ok('the line under the limits names the compartment\'s unit and the state variable, nothing else', /CellDesigner compatible/.test(line) && /1 unit of information/.test(line) && /1 state variable on a nucleic acid feature/.test(line) && !/multimer/.test(line), line);
  L = await menu(await mid(sc));
  ok('CellDesigner compatible: a simple chemical still offers Add unit of information', has(L, 'Add unit of information'), L.join('|'));
  ok('CellDesigner compatible: a simple chemical with a unit offers Make multimer (a homodimer with its unit in CellDesigner)', has(L, 'Make multimer'), L.join('|'));
  await select(sc);
  ok('CellDesigner compatible: and Properties\' Multimer row there', (await rows()).indexOf('multimer') >= 0, JSON.stringify(await rows()));
  L = await menu(await mid(naf));
  ok('CellDesigner compatible: no Add state variable on a nucleic acid feature', !has(L, 'Add state variable') && has(L, 'Add unit of information'), L.join('|'));
  L = await menu(await mid(pa));
  ok('CellDesigner compatible: a perturbing agent offers Add unit of information (a phenotype\'s in CellDesigner)', has(L, 'Add unit of information'), L.join('|'));
  L = await menu([XR[0] + 6, XR[1] + XR[3] - 6]);
  ok('CellDesigner compatible: a complex multimer offers Make complex', has(L, 'Make complex'), L.join('|'));
  L = await menu([CR[0] + 12, CR[1] + CR[3] - 12]);
  ok('CellDesigner compatible: no Add unit of information on a compartment', !has(L, 'Add unit of information'), L.join('|'));
  L = await menu(await mid(mm));
  ok('CellDesigner compatible: a macromolecule multimer keeps Add unit of information', has(L, 'Add unit of information'), L.join('|'));
  await esc();
  // a change that adds what CellDesigner cannot hold to a map that held none (the limit's rule: a map already beyond it
  // is said, not undone): the nucleic acid feature with its state variable copied, the map emptied, pasted
  var PP = await mid(naf); await page.mouse.click(PP[0], PP[1]); await settle(page, 300);
  await page.focus('#m2-view'); await page.keyboard.press('Meta+c'); await settle(page, 300);
  await clear();
  var n0 = (await ids()).length; await page.focus('#m2-view'); await page.keyboard.press('Meta+v'); await settle(page, 1500);
  var said = (await MSG.list(page)).map(function (m) { return m.text; }).join(' | ') + ' ' + (await MSG.status(page));
  ok('CellDesigner compatible: a nucleic acid feature with its state variable pasted into a map within it is undone, with the reason', (await ids()).length === n0 && /CellDesigner compatible/.test(said), (await ids()).length + ' ' + n0 + ' ' + said);
  await tick('.m2-ed-pcdc', false);
  // the CellDesigner map: a simple molecule takes a unit, no structural state
  await page.goto(await OM.url(page, cdUrl), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin button[data-make="cd:SIMPLE_MOLECULE"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="cd:SIMPLE_MOLECULE"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  var sm = await make('cd:SIMPLE_MOLECULE', 1150, 250), pr = await make('cd:PROTEIN', 1150, 450);
  L = await menu(await mid(sm));
  ok('39: a CellDesigner simple molecule offers Add unit of information', has(L, 'Add unit of information'), L.join('|'));
  ok('39: and no Add structural state (CellDesigner neither draws nor offers one)', !has(L, 'Add structural state'), L.join('|'));
  L = await menu(await mid(pr));
  ok('a CellDesigner protein still offers Add structural state', has(L, 'Add structural state'), L.join('|'));
  await esc();
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
