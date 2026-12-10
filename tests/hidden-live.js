// Hidden elements while editing (editor/src/hidden.js, core.js hid*; book page Hidden elements), on files as they were
// written, added by Add map from file as a person adds them:
//   1. the Aspirin CellDesigner map of 4 December (32 copies each of COX-1 at two places, aspirin and salicylate): four
//      places marked, the opening's window said once and kept in the messages list; the right-click item selects the
//      31 hidden copies of a place; Delete takes them and the mark goes; Cmd+Z brings both back
//   2. a copy put exactly on its twin (a paste moved back onto the original): no note while it is still selected, the
//      note once it is let go (Escape)
//   3. Autophagy (CellDesigner): PI3P marked as lying wholly under MAP1LC3B (fragment 2-120)
//   4. an Activity Flow map from the 2018 PD2AF engine (SBGN-ML): its two stacked AND gates marked
//   5. a map with nothing hidden (the test set's glycolysis SBGN-ML): no mark, no window
// Nothing is saved (no token). No script error.
//   node tests/hidden-live.js [base address] [--local] --data=<clone of the data repository>
require('./lib/side-left.js');
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var OM = require('./lib/open-map.js'), MSG = require('./lib/messages.js');
var base = args[0] || 'https://viewer-source.github.io/';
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
  var marks = function () { return page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-hid-ring').length; }); };
  var sel = function () { return page.evaluate(function () { return window.m2EditSel(); }); };
  var said = async function (re) { return (await MSG.list(page)).filter(function (e) { return re.test(e.text); }); };
  var edit = async function (ref) {
    var id = await OM.resolve(page, base, ref);
    await page.goto('about:blank'); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow() && !!window.m2EditHiddenNow; }, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
  };
  // a point of the map on screen: the centre of the place's front element
  var screenOf = function (id) { return page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!g) return null; var r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id); };

  console.log('-- 1. the Aspirin map of 4 December');
  await edit('aspirin-stacked-celldesigner');
  var p = await places();
  ok('four places of 32 copies', p && p.length === 4 && p.every(function (q) { return q.stack && q.count === 32; }), p && p.map(function (q) { return q.name + ' ' + q.count; }));
  ok('their names: COX-1 twice, aspirin, salicylate', p && p.map(function (q) { return q.name; }).sort().join() === 'COX-1,COX-1,aspirin,salicylate', p && p.map(function (q) { return q.name; }));
  ok('four marks drawn', (await marks()) === 4, await marks());
  var w = await said(/^124 elements lie exactly under others/);
  ok('the window said once, kept in the list', w.length === 1 && w[0].where === 'window', w);
  // the right-click item on a place, then Delete
  var q = p[0];
  var spot = await screenOf(q.ids[0]);
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await page.waitForTimeout(400);
  var item = await page.evaluate(function () { var r = window.m2EditHidden(); return r ? r.map(function (x) { return x[0]; }) : null; });
  ok('right-click on the place offers one item: Select the 31 hidden copies', item && item.length === 1 && item[0] === 'Select the 31 hidden copies', item);
  await page.keyboard.press('Escape');
  await page.evaluate(function () { window.m2EditHidden()[0][1](); }); await page.waitForTimeout(300);
  var s = await sel();
  ok('it selects the 31 hidden copies, not the one seen', s.length === 31 && s.every(function (id) { return q.ids.indexOf(id) >= 0; }), s.length);
  // the hidden copies moved off as one block: the place they leave is gone and their new one is what is left of it, no note
  var noteN = (await said(/now lie on top|new places where elements lie hidden/)).length;
  for (var k = 0; k < 6; k++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60); }
  await page.waitForTimeout(800); await page.keyboard.press('Escape'); await page.waitForTimeout(800);
  var pm = await places();
  ok('the 31 moved off as a block: still four places, one of 31', pm.length === 4 && pm.some(function (x) { return x.count === 31; }), pm.map(function (x) { return x.count; }));
  ok('and no note: what is left of a known place is not new', (await said(/now lie on top|new places where elements lie hidden/)).length === noteN, await said(/on top|new places/));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(3000);
  if ((await places()).length !== 4 || (await places()).some(function (x) { return x.count === 31; })) { await page.keyboard.press('Meta+z'); await page.waitForTimeout(3000); }
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await page.waitForTimeout(400); await page.keyboard.press('Escape');
  await page.evaluate(function () { window.m2EditHidden()[0][1](); }); await page.waitForTimeout(300);
  await page.keyboard.press('Delete'); await page.waitForTimeout(3000);
  p = await places();
  ok('Delete takes them: three places left', p.length === 3, p.length);
  ok('three marks', (await marks()) === 3, await marks());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(3000);
  if ((await places()).length !== 4) { await page.keyboard.press('Meta+z'); await page.waitForTimeout(3000); }
  ok('undo brings the place and its mark back', (await places()).length === 4 && (await marks()) === 4);

  console.log('-- 2. a copy put on its twin: the note once let go');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  var before = (await said(/copies of PGG2 now lie on top/)).length;
  ok('undo bringing copies back said no note', (await said(/copies of COX-1 now lie on top/)).length === 0, await said(/on top/));
  // the copy: one element of a place not stacked (PGG2), copied and pasted one grid step off, then moved back by the keys
  var pgg = await page.evaluate(function () { var g = Array.from(document.querySelectorAll('#m2-img [data-n]')).find(function (x) { return /PGG2/.test(x.textContent); }); return g ? g.getAttribute('data-n') : null; });
  var at2 = await screenOf(pgg);
  await page.mouse.click(at2[0], at2[1]); await page.waitForTimeout(300);
  var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await page.keyboard.press(mod + '+c'); await page.waitForTimeout(300);
  await page.keyboard.press(mod + '+v'); await page.waitForTimeout(2500);
  var step = await page.evaluate(function () { var s = document.querySelector('#m2-editwin select[id*="grid"], #m2-ed-grid-size'); return s ? +s.value : 8; });
  for (var k = 0; k < step; k++) { await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp'); }
  await page.waitForTimeout(2000);
  var p2 = await places(), five = p2.filter(function (x) { return x.name === 'PGG2'; });
  ok('the copy put back on its twin is marked (×2)', five.length === 1 && five[0].count === 2, p2.map(function (x) { return x.name + ' ' + x.count; }));
  ok('no note while it is still selected', (await said(/copies of PGG2 now lie on top/)).length === before);
  await page.keyboard.press('Escape'); await page.waitForTimeout(800);
  var n2 = await said(/^2 copies of PGG2 now lie on top of each other\. Drag one off, or (Cmd|Ctrl)\+Z\.$/);
  ok('the note once let go', n2.length === before + 1, await said(/on top/));

  console.log('-- 3. Autophagy: an element under another');
  await edit('autophagy-quick');
  p = await places();
  var pi = p.filter(function (x) { return !x.stack && x.name === 'PI3P'; });
  ok('PI3P marked as lying under MAP1LC3B (fragment 2-120)', pi.length === 1 && /^MAP1LC3B/.test(pi[0].under), p);
  ok('a dashed mark', await page.evaluate(function () { return document.querySelectorAll('#m2-edit-layer .m2-hid-ring.m2-hid-cover').length >= 1; }));
  ok('its window said', (await said(/wholly under another drawn in front of it/)).length >= 1);

  console.log('-- 4. a PD2AF engine Activity Flow map (SBGN-ML)');
  await edit('pd2af-n024-glycolysis-alt-af');
  p = await places();
  ok('its stacked AND gates marked', p.some(function (x) { return x.stack && x.count === 2; }), p);

  console.log('-- 5. a map with nothing hidden');
  var hidSaid = function () { return MSG.list(page).then(function (l) { return l.filter(function (e) { return /exactly under others|wholly under another/.test(e.text); }).length; }); };
  await edit('testing-glycolysis-sbgn');
  ok('no place, no mark', (await places()).length === 0 && (await marks()) === 0);
  ok('no window on hidden elements (the list starts again with the page)', (await hidSaid()) === 0, (await MSG.list(page)).slice(-4));

  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
