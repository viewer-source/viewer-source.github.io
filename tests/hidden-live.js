// Hidden elements while editing (editor/src/hidden.js, core.js hid*; book page Hidden elements), on files as they were
// written, added by Add map from file as a person adds them:
//   1. the Aspirin CellDesigner map of 4 December (32 copies each of COX-1 at two places, aspirin and salicylate): four
//      places marked with red selection squares, the opening's window said once and kept in the messages list; the
//      right-click item Remove hidden elements takes a place's hidden copies and its mark; Cmd+Z brings both back
//   2. a copy put exactly on its twin (a paste moved back onto the original): not marked while it is still selected,
//      marked once it is let go (Escape), no note
//   3. a complex pasted over its original's members (the test set's glycolysis SBGN-ML): found, never marked or said
//   3b. Autophagy (CellDesigner): PI3P marked as lying wholly under MAP1LC3B (fragment 2-120); the item removes it
//   4. an Activity Flow map from the 2018 PD2AF engine (SBGN-ML): its two stacked AND gates marked
//   5. a map with nothing hidden (the test set's glycolysis SBGN-ML): no mark, no window
//   6. an SBML map (edited for its layout alone, tests/sbml-cases/covered.xml): ATP under hexokinase marked, with no
//      way to remove offered in the tip, the window or the menu, as nothing is removed there
//   7. Reactome's Glucose metabolism (SBML): the three compartments of one unit Reactome keeps for compartments its
//      diagram does not draw are not drawn, so nothing is marked
//   8. the vitamin K map (SBGN-ML): the endoplasmic reticulum wholly inside the cytoplasm, which is drawn after
//      it with no fill: an outline hides nothing, so nothing is marked
// Nothing is saved (no token). No script error.
//   node tests/hidden-live.js [base address] [--local] --data=<clone of the data repository>
require('./lib/side-left.js');
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var OM = require('./lib/open-map.js'), MSG = require('./lib/messages.js');
var base = args[0] || 'https://viewer-source.github.io/';
var data = (process.argv.slice(2).find(function (a) { return a.slice(0, 7) === '--data='; }) || '').slice(7);   // the clone of the data repository (--data=)
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + JSON.stringify(more) : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = editorNow(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); });
  var places = function () { return page.evaluate(function () { return window.m2EditHiddenNow ? window.m2EditHiddenNow() : null; }); };
  var marks = function () { return page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-hid-sq').length / 8; }); };
  var sel = function () { return page.evaluate(function () { return window.m2EditSel(); }); };
  var said = async function (re) { return (await MSG.list(page)).filter(function (e) { return re.test(e.text); }); };
  var edit = async function (ref) {
    var id = await OM.resolve(page, base, ref);
    await page.goto('about:blank'); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()) && !!window.m2EditHiddenNow; }, null, { timeout: 60000 });
    await settle(page, 2500);
  };
  // a point of the map on screen: the centre of the place's front element
  var screenOf = function (id) { return page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!g) return null; var r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id); };

  console.log('-- 1. the Aspirin map of 4 December');
  await edit('aspirin-stacked-celldesigner');
  var p = await places();
  ok('four places of 32 copies, all shown', p && p.length === 4 && p.every(function (q) { return q.stack && q.count === 32 && q.shown; }), p && p.map(function (q) { return q.name + ' ' + q.count; }));
  ok('their names: COX-1 twice, aspirin, salicylate', p && p.map(function (q) { return q.name; }).sort().join() === 'COX-1,COX-1,aspirin,salicylate', p && p.map(function (q) { return q.name; }));
  ok('four sets of eight red squares', (await marks()) === 4, await marks());
  var w = await said(/^Some elements lie under others, so nobody sees them: /);
  ok('the window said once, kept in the list, no counts', w.length === 1 && w[0].where === 'window' && !/\d+ (copies|elements|places)/.test(w[0].text), w);
  var q = p[0];
  var spot = await screenOf(q.ids[0]);
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await settle(page, 400);
  var item = await page.evaluate(function () { var r = window.m2EditHidden(); return r ? r.map(function (x) { return x[0]; }) : null; });
  ok('right-click on the place offers one item: Remove hidden elements', item && item.length === 1 && item[0] === 'Remove hidden elements', item);
  await page.keyboard.press('Escape');
  await page.evaluate(function () { window.m2EditHidden()[0][1](); }); await settle(page, 3000);
  p = await places();
  ok('the item takes them: three places left', p.length === 3, p.length);
  ok('three marks', (await marks()) === 3, await marks());
  ok('the element seen stays', await page.evaluate(function (n) { return Array.from(document.querySelectorAll('#m2-img [data-n]')).filter(function (g) { return g.textContent.indexOf(n) >= 0; }).length >= 1; }, q.name));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z'); await settle(page, 3000);
  if ((await places()).length !== 4) { await page.keyboard.press('Meta+z'); await settle(page, 3000); }
  ok('undo brings the place and its mark back', (await places()).length === 4 && (await marks()) === 4);

  console.log('-- 2. a copy put on its twin: marked once let go, no note');
  await page.keyboard.press('Escape'); await settle(page, 300);
  var notes = function () { return said(/on top of each other|wholly under|new places where/); };
  var before = (await notes()).filter(function (e) { return e.where !== 'window'; }).length;
  var pgg = await page.evaluate(function () { var g = Array.from(document.querySelectorAll('#m2-img [data-n]')).find(function (x) { return /PGG2/.test(x.textContent); }); return g ? g.getAttribute('data-n') : null; });
  var at2 = await screenOf(pgg);
  await page.mouse.click(at2[0], at2[1]); await settle(page, 300);
  var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await page.keyboard.press(mod + '+c'); await settle(page, 300);
  await page.keyboard.press(mod + '+v'); await settle(page, 2500);
  var step = await page.evaluate(function () { var s = document.querySelector('#m2-editwin select[id*="grid"], #m2-ed-grid-size'); return s ? +s.value : 8; });
  for (var k = 0; k < step; k++) { await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp'); }
  await settle(page, 2000);
  var five = (await places()).filter(function (x) { return x.name === 'PGG2'; });
  ok('the copy on its twin is found (2 copies), not marked while in hand', five.length === 1 && five[0].count === 2 && !five[0].shown, five);
  await page.keyboard.press('Escape'); await settle(page, 800);
  five = (await places()).filter(function (x) { return x.name === 'PGG2'; });
  ok('marked once let go', five.length === 1 && five[0].shown, five);
  ok('and no note', (await notes()).filter(function (e) { return e.where !== 'window'; }).length === before, await notes());

  console.log('-- 3. a complex pasted over its original');
  await edit('testing-glycolysis-sbgn');
  var cx = await page.evaluate(function () { var g = document.querySelector('#m2-img [data-n="sa_n3"]').getBoundingClientRect(); return [g.x + 3, g.y + 3]; });
  await page.mouse.click(cx[0], cx[1]); await settle(page, 300);
  await page.keyboard.press(mod + '+c'); await settle(page, 300);
  await page.keyboard.press(mod + '+v'); await settle(page, 2500);
  p = await places();
  ok('the original\'s members found as covered', p.filter(function (x) { return !x.stack; }).length >= 2, p);
  ok('not marked while in hand', (await marks()) === 0, await marks());
  await page.keyboard.press('Escape'); await settle(page, 1500);
  ok('nor once let go, and nothing said', (await marks()) === 0 && !(await said(/wholly under|new places where/)).length, await said(/under/));
  await page.keyboard.press('Control+z'); await settle(page, 3000);
  if ((await places()).length) { await page.keyboard.press('Meta+z'); await settle(page, 3000); }
  ok('undo takes the pasted copy back', !(await places()).length, await places());

  console.log('-- 3b. Autophagy: an element under another');
  await edit('autophagy-quick');
  p = await places();
  var pi = p.filter(function (x) { return !x.stack && x.name === 'PI3P'; });
  ok('PI3P marked as lying under MAP1LC3B (fragment 2-120)', pi.length === 1 && pi[0].shown && /^MAP1LC3B/.test(pi[0].under), p);
  ok('its window said', (await said(/^(An element lies under another|Some elements lie under others).*PI3P/)).length >= 1);
  spot = await screenOf(pi[0].ids[0]);
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await settle(page, 400); await page.keyboard.press('Escape');
  await page.evaluate(function () { window.m2EditHidden()[0][1](); }); await settle(page, 3000);
  ok('Remove hidden elements takes PI3P', !(await places()).some(function (x) { return x.name === 'PI3P'; }), await places());

  console.log('-- 3c. three ATP copies, the lines on the one at the back; Pi under PFKFB2');
  await edit('hidden-lines-on-back-copy-sbgn');
  p = await places();
  ok('ATP three times and Pi under PFKFB2, both shown', p.length === 2 && p.some(function (x) { return x.stack && x.name === 'ATP' && x.count === 3 && x.shown; }) && p.some(function (x) { return !x.stack && x.name === 'Pi' && x.shown; }), p);
  var lines = function () { return page.evaluate(function () { return document.querySelectorAll('#m2-img [data-e]').length; }); };
  var l0 = await lines();
  spot = await screenOf('sa_n20');
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await settle(page, 400); await page.keyboard.press('Escape');
  await page.evaluate(function () { window.m2EditHidden()[0][1](); }); await settle(page, 3000);
  ok('Remove hidden elements keeps the copy with the lines', !!(await screenOf('sa_n20')) && !(await screenOf('sa_n20_copy1')) && !(await screenOf('sa_n20_copy2')), [await screenOf('sa_n20'), await screenOf('sa_n20_copy2')]);
  ok('no line lost', l0 > 0 && (await lines()) === l0, [l0, await lines()]);
  ok('ATP no longer marked', !(await places()).some(function (x) { return x.name === 'ATP'; }), await places());

  console.log('-- 4. a PD2AF engine Activity Flow map (SBGN-ML)');
  await edit('pd2af-n024-glycolysis-alt-af');
  p = await places();
  ok('its stacked AND gates marked', p.some(function (x) { return x.stack && x.count === 2 && x.shown; }), p);

  console.log('-- 5. a map with nothing hidden');
  var hidSaid = function () { return MSG.list(page).then(function (l) { return l.filter(function (e) { return /exactly under others|wholly under another/.test(e.text); }).length; }); };
  await edit('testing-glycolysis-sbgn');
  ok('no place, no mark', (await places()).length === 0 && (await marks()) === 0);
  ok('no window on hidden elements (the list starts again with the page)', (await hidSaid()) === 0, (await MSG.list(page)).slice(-4));

  console.log('-- 6. SBML, edited for its layout alone: marked, no way to remove offered (nothing is removed there)');
  await page.goto('about:blank');
  await OM.byFile(page, base, path.join(here, 'tests', 'sbml-cases', 'covered.xml'));
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()) && !!window.m2EditHiddenNow; }, null, { timeout: 60000 });
  await settle(page, 2500);
  p = await places();
  ok('ATP marked as wholly under hexokinase', p.length === 1 && p[0].name === 'ATP' && p[0].under === 'hexokinase' && p[0].shown, p);
  w = await said(/lies under another, so nobody sees it/);
  ok('the window says where, and no Remove hidden elements', w.length === 1 && !/Remove hidden elements/.test(w[0].text), w);
  await page.keyboard.press('Escape');
  spot = await screenOf(p[0] ? p[0].ids[0] : '');
  if (spot) { await page.mouse.move(spot[0], spot[1]); await settle(page, 300); }
  var tip = await page.evaluate(function () { var t = document.querySelector('.m2-hid-tip'); return t && !t.hidden ? t.textContent : null; });
  ok('the tip names it, no right-click to remove', !!tip && /lies wholly under hexokinase\.$/.test(tip), tip);
  if (spot) { await page.mouse.click(spot[0], spot[1], { button: 'right' }); await settle(page, 400); }
  ok('no Remove hidden elements in the menu', !(await page.evaluate(function () { return Array.from(document.querySelectorAll('.m2-cx button')).some(function (x) { return /Remove hidden/.test(x.textContent); }); })));
  await page.keyboard.press('Escape');

  console.log('-- 7. Reactome Glucose metabolism (SBML): its compartments of one unit not drawn, nothing marked');
  await page.goto('about:blank');
  await OM.byFile(page, base, path.join(data, 'examples', 'sbml', 'reactome-R-HSA-70326-glucose-metabolism.sbml'));
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()) && !!window.m2EditHiddenNow; }, null, { timeout: 60000 });
  await settle(page, 2500);
  ok('no place marked', (await places()).length === 0, await places());
  var ph = await page.evaluate(function () { return document.querySelectorAll('#m2-img [data-n^="layout_hidden_compartment"]').length; });
  ok('the three one-unit compartments not drawn', ph === 0, ph);
  ok('cytosol and the drawn compartments still there', await page.evaluate(function () { return Array.from(document.querySelectorAll('#m2-img [data-n]')).some(function (g) { return /cytosol/.test(g.textContent); }); }));

  console.log('-- 8. the vitamin K map (SBGN-ML): the endoplasmic reticulum inside the cytoplasm, drawn after it as an outline alone, not marked');
  await page.goto('about:blank');
  await OM.byFile(page, base, path.join(data, 'maps', 'circle-vitamin-k-extended.sbgn'));
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()) && !!window.m2EditHiddenNow; }, null, { timeout: 60000 });
  await settle(page, 2500);
  ok('no place marked, no red squares', (await places()).length === 0 && (await marks()) === 0, await places());

  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
