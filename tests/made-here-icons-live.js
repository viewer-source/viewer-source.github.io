// A map made in this editor (its map id viewer-new-map) with state variables and units of information, added again by
// Add map from file, as a reader brings back a map downloaded earlier: the editor reads their places and sizes from the
// file. tests/sbgn-cases/made-here-two-copies.sbgn, PFKFB2 twice (a dimer, N:2 and a state variable on each), the lower
// copy's N:2 moved left and its state variable 15 by 15, the upper's 16.67 by 15. Checked: the text the editor holds just
// after the map opens for editing is the file byte for byte (no box resized to the map's state variable width, no N:2
// put back at its copy's place); a drag of another node changes only that node's box and its lines; Snap map to grid,
// on this map already on the 16 grid, moves neither horizontal process (a turned process's ends 4 px from them).
// No script error.
//   node tests/made-here-icons-live.js [base address] [--local]   (--local: this tree's editor and renderers)
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var idle = require('./lib/settle.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..'), bad = 0;
var FILE = path.join(__dirname, 'sbgn-cases', 'made-here-two-copies.sbgn'), t0 = fs.readFileSync(FILE, 'utf8');
var ok = function (w, v, m) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var boxOf = function (t, id) { var m = new RegExp('id="' + id + '"[^>]*>[\\s\\S]*?<bbox ([^>]*)/>').exec(t); return m ? m[1].replace(/\.0"/g, '"') : null; };
var ICONS = ['glyph_5_sv0', 'glyph_5_ui0', 'glyph_5_sv0_2', 'glyph_5_ui0_2'];
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(), errs = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', function (e) { errs.push(e.message); }); page.on('dialog', function (d) { d.dismiss(); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout|cdrender)\/[a-z_]+\.js/, function (r) {
      var f = path.join(here, 'renderers', /\/renderers\/(.+\.js)/.exec(new URL(r.request().url()).pathname)[1]);
      if (fs.existsSync(f)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue();
    });
  }
  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(function () { localStorage.clear(); }); await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' }); await idle(page, 2500);
  var was = await page.evaluate(function () { return location.hash; });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', FILE);
  await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was, { polling: 200 });
  await idle(page, 1500); await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
  await idle(page, 1500);
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var t1 = await now();
  ok('opened: the file as it was, byte for byte', t1 === t0, ICONS.map(function (id) { return id + ' ' + boxOf(t1, id); }).join('; '));
  ICONS.forEach(function (id) { ok('opened: ' + id + ' at ' + boxOf(t0, id), boxOf(t1, id) === boxOf(t0, id), boxOf(t1, id)); });
  // a drag of PRKACA, 32 to the right
  var at = await page.evaluate(function () { var r = document.querySelector('#m2-img [data-n="glyph_7"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.mouse.click(at[0], at[1]); await idle(page, 400);
  await page.mouse.move(at[0], at[1]); await page.mouse.down(); await page.mouse.move(at[0] + 20, at[1], { steps: 4 }); await page.mouse.move(at[0] + 40, at[1], { steps: 4 }); await page.mouse.up(); await idle(page, 2000);
  var t2 = await now();
  ok('dragged: PRKACA moved', boxOf(t2, 'glyph_7') !== boxOf(t0, 'glyph_7'), boxOf(t2, 'glyph_7'));
  ICONS.forEach(function (id) { ok('dragged: ' + id + ' still at ' + boxOf(t0, id), boxOf(t2, id) === boxOf(t0, id), boxOf(t2, id)); });
  // Snap map to grid from the map's right-click on empty space
  await page.keyboard.press('Escape');
  var vr = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), done = false;
  for (var gx = 0.05; gx < 1 && !done; gx += 0.15) for (var gy = 0.06; gy < 1 && !done; gy += 0.15) {
    await page.keyboard.press('Escape'); await page.mouse.click(vr[0] + vr[2] * gx, vr[1] + vr[3] * gy, { button: 'right' }); await idle(page, 300);
    done = await page.evaluate(function () { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim() === 'Snap map to grid'; }); if (x) x.click(); return !!x; });
  }
  ok('Snap map to grid offered on empty space', done);
  await idle(page, 3000);
  var t3 = await now();
  ['glyph_3', 'glyph_4', 'glyph_1', 'glyph_2', 'glyph_6'].forEach(function (id) { ok('snapped: ' + id + ' kept at ' + boxOf(t2, id), boxOf(t3, id) === boxOf(t2, id), boxOf(t3, id)); });
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
