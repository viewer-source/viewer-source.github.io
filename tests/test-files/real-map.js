// The quick check's real map (the test files' notes/test-files-book/plan.md, C5; tests/test-files/quick.js): one medium map
// another tool wrote, added by Add map from file as a person outside adds one, opened in the Edit window, a node dragged
// by the mouse, and the map as the editor then holds it checked:
//   1. the drag changed the file the editor keeps, and the dragged node's place in the file moved;
//   2. that file is drawn again by the build's renderers with no error (tests/test-files/draw.js), as a reopening;
//   3. Cmd+Z gives the file before the drag back, byte for byte; Cmd+Shift+Z the dragged one again;
//   4. Download <its format> on the map's row in the list (its right-click menu) gives that file, byte for byte;
//   5. no script error on the page.
// The map by format: SBGN-ML Reactome's Glycolysis, CellDesigner the COVID-19 Disease Map's adaptive immunity, GraphML
// the AsthmaMap outline saved by yEd (the test files' corpus, each 95 to 360 KB).
//   node tests/test-files/real-map.js <the test files' folder> [sbgn | celldesigner | graphml] [base address] [--local]
// --local: the editor and the renderers of the working tree routed into the live page (bundled from editor/src/).
var fs = require('fs'), path = require('path'), os = require('os');
var { chromium } = require('playwright');
var D = require('./draw.js'), OM = require('../lib/open-map.js'), settle = require('../lib/settle.js'), menuRead = require('../lib/menu-read.js');
var args = process.argv.slice(2), pos = args.filter(function (a) { return !a.startsWith('--'); });
var root = pos[0], which = pos[1] || 'sbgn', base = pos[2] || 'https://viewer-source.github.io/', local = args.indexOf('--local') >= 0;
var MAPS = {
  sbgn: ['corpus/reactome/reactome-R-HSA-70171-glycolysis.sbgn', 'SBGN-ML PD'],
  celldesigner: ['corpus/covid/covid-adaptive-immunity-v01.xml', 'CellDesigner'],
  graphml: ['corpus/yed/ASTHMAP_V1.1_OUTLINE_V46.graphml', 'GraphML']
};
if (!root || !MAPS[which]) { console.log('usage: node tests/test-files/real-map.js <the test files\' folder> [sbgn | celldesigner | graphml] [base address] [--local]'); process.exit(2); }
var file = path.join(path.resolve(root), MAPS[which][0]), format = MAPS[which][1], here = path.join(__dirname, '..', '..');
var mod = process.platform === 'darwin' ? 'Meta' : 'Control';

(async function () {
  var t0 = Date.now(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + String(more).slice(0, 300) : '')); };
  process.exitCode = 1;
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message || String(e)); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('../editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender)\/[a-z_]+\.js/, function (r) {
      var u = new URL(r.request().url()).pathname.split('/'), f = u.pop(), d = u.pop();
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers', d, f), 'utf8') });
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  var s = await OM.byFile(page, base, file);
  await settle(page, 2500);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id && n.text); }, s.id, { timeout: 90000 });
  await page.waitForSelector('#m2-img [data-n]', { state: 'attached', timeout: 60000 });
  await settle(page, 3000);
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var T0 = await now();
  // a node on screen, not inside another node's group, away from the window's edges, with a label: the smallest such (a
  // species, not a compartment)
  var pick = await page.evaluate(function () {
    var best = null;
    document.querySelectorAll('#m2-img [data-n]').forEach(function (g) {
      if (g.parentNode.closest && g.parentNode.closest('[data-n]')) return;
      if (g.querySelector('[data-n]') || !g.querySelector('text')) return;
      var r = g.getBoundingClientRect();
      if (r.width < 12 || r.height < 8 || r.width > 200 || r.height > 120) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cx < 250 || cx > 1150 || cy < 150 || cy > 750) return;
      if (!best || r.width * r.height < best.area) best = { id: g.getAttribute('data-n'), x: cx, y: cy, area: r.width * r.height };
    });
    return best;
  });
  ok('a node to drag found on screen', !!pick);
  if (pick) {
    await page.mouse.click(pick.x, pick.y); await settle(page, 400);
    await page.mouse.move(pick.x, pick.y); await page.mouse.down();
    for (var k = 1; k <= 4; k++) { await page.mouse.move(pick.x + 10 * k, pick.y + 6 * k, { steps: 3 }); await settle(page, 100); }
    await page.mouse.up(); await settle(page, 2500);
    var T1 = await now();
    ok('1. the drag changed the file the editor keeps', T1 !== T0);
    // the node's id in the file: SBGN-ML and GraphML by id, CellDesigner by its alias (the editor's ids are the file's)
    var at = function (t) { var i = t.indexOf('"' + pick.id + '"'); return i < 0 ? null : t.slice(i, i + 600).match(/(?:\bx|X)="(-?[\d.]+)"/); };
    var a0 = at(T0), a1 = at(T1);
    ok('1. the dragged node\'s place in the file moved', !!a0 && !!a1 && a0[1] !== a1[1], pick.id + ': ' + (a0 && a0[1]) + ' then ' + (a1 && a1[1]));
    var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'real-map-')), f1 = path.join(tmp, path.basename(file));
    fs.writeFileSync(f1, T1);
    var R = D.renderer(), d = await D.drawing(R, f1, format, tmp, true); R.end();
    ok('2. the saved file drawn again by the build\'s renderers', !d.error, d.error);
    await page.keyboard.press(mod + '+z'); await settle(page, 2000);
    ok('3. Cmd+Z: the file before the drag, byte for byte', (await now()) === T0);
    await page.keyboard.press(mod + '+Shift+z'); await settle(page, 2000);
    ok('3. Cmd+Shift+Z: the dragged file again', (await now()) === T1);
    await page.click('.m2-ri[data-win="list"]'); await settle(page, 1500);   // edit mode left, as a person downloads
    await page.click('#m2-list .m2-item[data-key~="' + s.id + '"]', { button: 'right' }); await settle(page, 400);
    var item = (await menuRead.items(page)).filter(function (n) { return /^Download (CellDesigner XML|SBGN-ML|GraphML)$/.test(n); })[0];   // in the Download submenu
    var dl = page.waitForEvent('download', { timeout: 10000 }).catch(function () { return null; });
    if (item) await menuRead.click(page, item);
    var got = await dl, text = null;
    if (got) { var p = path.join(tmp, 'download'); await got.saveAs(p); text = fs.readFileSync(p, 'utf8'); }
    ok('4. Download on the map\'s row gives that file, byte for byte', text === T1, item ? (got ? 'differs (' + (text || '').length + ' against ' + T1.length + ' characters)' : 'no download') : 'no Download <format> in the row\'s menu');
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  ok('5. no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(path.basename(file) + ' (' + format + '): ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  console.log(bad ? 'red: ' + bad : 'ok');
  process.exitCode = bad ? 1 : 0;
})().catch(function (e) { console.log('stopped: ' + (e.stack || e)); process.exitCode = 1; process.exit(1); });
