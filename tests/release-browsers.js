// The browser set for the serious stages (before a release of the first edition, and on demand): what a person does
// with a file of their own, in Chromium, Firefox and WebKit (Safari's engine) alike. By the workflow Other browsers
// (set release), never on a push. One map of each format from the test set, each in a fresh browser profile:
//   1. Add map from file: the file added and shown, kept in this browser.
//   2. The Edit window opened; a node dragged by the mouse: the file the editor keeps changed.
//   3. A new element from the palette, named in Properties' Label (SBGN-ML, CellDesigner; GraphML and SBML have none).
//   4. The dragged node renamed in Properties' Label (SBGN-ML, CellDesigner; on GraphML and SBML maps a node's name is not edited).
//   5. Cmd+Z takes the last change back, Cmd+Shift+Z gives it again.
//   6. The page reloaded: Download <its format> on the map's row gives the edited file, byte for byte (kept in this browser).
//   7. Download SVG on the row gives a drawing, with the new name in it where one was given.
//   8. The Info window, the (i): it opens with the map's name.
// Then the folder, as the engine has it, on the bar over a website map edited: Chromium has the folder picker (File
// System Access) and the bar offers Choose a folder; Firefox and WebKit have none, so the bar says the changes are kept
// in this browser only, with Download and no Choose a folder.
// No script error on any page (tests/lib/noise.js aside). NO_FOLDER=1 plays Chromium without its picker (the test tried).
//   BROWSER=chromium|firefox|webkit node tests/release-browsers.js [base address] --data=<clone of the site's data repository> [--only=sbgn,celldesigner,graphml,sbml,folder]
var fs = require('fs'), path = require('path'), os = require('os');
var OM = require('./lib/open-map.js'), settle = require('./lib/settle.js'), menuRead = require('./lib/menu-read.js');
var mapAddr = require('./lib/map-id.js'), NOISE = require('./lib/noise.js');
var ENGINE = process.env.BROWSER || 'chromium', engine = require('playwright')[ENGINE];
var args = process.argv.slice(2), pos = args.filter(function (a) { return !a.startsWith('--'); });
var base = pos[0] || 'https://viewer-source.github.io/';
var only = (args.filter(function (a) { return /^--only=/.test(a); })[0] || '').slice(7).split(',').filter(Boolean);
var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
var FORMATS = [   // [key, file in the data repository, Download item, palette sign or null, renamed or not]
  ['sbgn', 'test-maps/test-set/maps/testing-glycolysis-sbgn.sbgn', 'Download SBGN-ML', 'macromolecule', true],
  ['celldesigner', 'test-maps/test-set/maps/pyrimidine-celldesigner.xml', 'Download CellDesigner XML', 'cd:PROTEIN', true],
  ['graphml', 'test-maps/test-set/maps/inos-graphml.graphml', 'Download GraphML', null, false],   // no palette: a node's name is not typed on a GraphML map, a group's only
  ['sbml', 'test-maps/sbml/R-HSA-70326.sbml', 'Download SBML', null, false]
];
var WEBSITE_MAP = 'test-glycolysis-graphml';   // a map of the site's own list, for the bar a visitor sees
var bad = 0, errs = [];
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + ENGINE + ' ' + what + (more && !v ? '  ' + String(more).slice(0, 300) : '')); }
function want(k) { return !only.length || only.indexOf(k) >= 0; }

async function newPage(b) {
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(function () { try {
    if (localStorage.getItem('atlas-edit-level') == null) localStorage.setItem('atlas-edit-level', 'full');
    localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 }));
    localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}');   // the bar's ten minutes of editing reached
    if (localStorage.getItem('atlas-info-side') == null) localStorage.setItem('atlas-info-side', 'left');
  } catch (e) {} });
  if (process.env.NO_FOLDER) await ctx.addInitScript(function () { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });   // Chromium played as an engine without the picker, to try the test itself
  var page = await ctx.newPage();
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(ENGINE + ': ' + e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  return page;
}
// Add map from file, as a person adds one; the map shown is this browser's own (its record id is its stem)
async function addFile(page, file) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-browsers-')), copy = path.join(dir, path.basename(file));
  fs.copyFileSync(file, copy);
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached', timeout: 30000 });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', copy);
  await page.waitForFunction(function () { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || ''); }, null, { timeout: 60000 });
  await settle(page, 2000);
  return OM.shown(page);
}
function now(page) { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : null; }); }
// a node on screen, not inside another node, with a label, away from the window's edges: the smallest such
function pickNode(page) {
  return page.evaluate(function () {
    var best = null;
    document.querySelectorAll('#m2-img [data-n]').forEach(function (g) {
      if (g.parentNode.closest && g.parentNode.closest('[data-n]')) return;
      if (g.querySelector('[data-n]') || !g.querySelector('text')) return;
      var r = g.getBoundingClientRect();
      if (r.width < 30 || r.height < 14 || r.width > 200 || r.height > 120) return;   // a species, not a state variable or a unit
      if (g.textContent.trim().length < 3 || /^[A-Za-z]{0,3}:/.test(g.textContent.trim())) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cx < 300 || cx > 1150 || cy < 150 || cy > 750) return;
      if (!best || r.width * r.height < best.area) best = { id: g.getAttribute('data-n'), x: cx, y: cy, area: r.width * r.height };
    });
    return best;
  });
}
function centre(page, id) {
  return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }).catch(function () { return null; });
}
// an empty spot of the map on screen: no node's box within 40 px of it
function emptySpot(page) {
  return page.evaluate(function () {
    var boxes = [].map.call(document.querySelectorAll('#m2-img [data-n]'), function (g) { return g.getBoundingClientRect(); });
    for (var y = 700; y >= 180; y -= 40) for (var x = 1100; x >= 360; x -= 40) {
      if (!boxes.some(function (r) { return x > r.left - 40 && x < r.right + 40 && y > r.top - 40 && y < r.bottom + 40; })) return [x, y];
    }
    return null;
  });
}
async function label(page, v) {   // the selected element's name typed in Properties' Label
  var f = await page.$('#m2-ed-label');
  if (!f || !(await f.isVisible()) || (await f.evaluate(function (x) { return x.readOnly || x.disabled; }))) return false;
  await page.fill('#m2-ed-label', v); await page.press('#m2-ed-label', 'Enter'); await settle(page, 1200);
  await page.keyboard.press('Escape'); await settle(page, 300);
  return true;
}
async function rowMenu(page, id, item) {   // an item of the map's row's right-click menu; a download's text, or null
  await page.click('#m2-list .m2-item[data-key~="' + id + '"]', { button: 'right' }); await settle(page, 500);
  var names = await menuRead.items(page);
  if (names.indexOf(item) < 0) { await page.keyboard.press('Escape'); return { missing: names.filter(function (n) { return /^Download/.test(n); }).join(', ') }; }
  var dl = page.waitForEvent('download', { timeout: 20000 }).catch(function () { return null; });
  await menuRead.click(page, item);
  var got = await dl; if (!got) return { none: true };
  var p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'release-dl-')), 'download'); await got.saveAs(p);
  return { text: fs.readFileSync(p, 'utf8') };
}

async function oneFormat(b, data, f) {
  var key = f[0], file = path.join(data, f[1]), t0 = Date.now(), page = await newPage(b);
  if (!fs.existsSync(file)) { ok(key + ': the test file there', false, file); return; }
  var s = await addFile(page, file).catch(function (e) { return { error: e.message }; });
  ok(key + ': 1. added by Add map from file and shown', s && s.id && !s.error, s && s.error);
  if (!s || s.error) { await page.context().close(); return; }
  await page.click('.m2-ri[data-win="edit"]');
  var opened = await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id && n.text); }, s.id, { timeout: 90000 }).then(function () { return true; }, function () { return false; });
  ok(key + ': 2. the Edit window opened on it', opened);
  if (!opened) { await page.context().close(); return; }
  await page.waitForSelector('#m2-img [data-n]', { state: 'attached', timeout: 60000 }); await settle(page, 2500);
  var T0 = await now(page), pick = await pickNode(page), T = T0;
  ok(key + ': 2. a node to drag on screen', !!pick);
  if (pick) {
    await page.mouse.click(pick.x, pick.y); await settle(page, 400);
    await page.mouse.move(pick.x, pick.y); await page.mouse.down();
    for (var k = 1; k <= 4; k++) { await page.mouse.move(pick.x + 10 * k, pick.y + 6 * k, { steps: 3 }); await settle(page, 100); }
    await page.mouse.up(); await settle(page, 2000);
    T = await now(page);
    ok(key + ': 2. the drag changed the file the editor keeps', T !== T0);
  }
  var named = null;
  if (f[3]) {   // 3. a new element from the palette, named in Properties' Label
    var spot = await emptySpot(page);
    await page.keyboard.press('Escape'); await settle(page, 200);
    await page.click('#m2-editwin button[data-make="' + f[3] + '"]').catch(function () {});
    if (spot) { await page.mouse.click(spot[0], spot[1]); await settle(page, 1000); }
    var placed = await now(page), lab = await label(page, 'RBNEW');
    var T3 = await now(page);
    ok(key + ': 3. an element added from the palette and named RBNEW', !!spot && placed !== T && lab && /RBNEW/.test(T3), !spot ? 'no empty spot' : placed === T ? 'nothing placed' : !lab ? 'no Label field' : 'name not in the file');
    T = T3; named = 'RBNEW';
  }
  if (f[4] && pick) {   // 4. the dragged node renamed in Properties' Label
    var at = await centre(page, pick.id);
    await page.keyboard.press('Escape'); await settle(page, 200);
    if (at) { await page.mouse.click(at[0], at[1]); await settle(page, 700); }
    var lab2 = await label(page, 'RBNAME'), T4 = await now(page);
    ok(key + ': 4. a node renamed RBNAME', lab2 && T4 !== T && /RBNAME/.test(T4), !at ? 'node not on screen' : !lab2 ? 'no Label field' : 'name not in the file');
    T = T4; named = 'RBNAME';
  }
  // 5. undo and redo of the last change
  var before = T;
  await page.keyboard.press(mod + '+z'); await settle(page, 1800); var U = await now(page);
  await page.keyboard.press(mod + '+Shift+z'); await settle(page, 1800); var R = await now(page);
  ok(key + ': 5. Cmd+Z takes the last change back, Cmd+Shift+Z gives it again', U != null && U !== before && R === before, U == null ? 'the editor left' : '');
  if (R == null) { await page.context().close(); return; }
  T = R;
  // 6. kept in this browser: after a reload, the row's Download gives the edited file
  await settle(page, 2500);
  await page.goto(await mapAddr.url(base + '#' + s.id), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#m2-list .m2-item[data-key~="' + s.id + '"]', { state: 'attached', timeout: 30000 }).catch(function () {});
  await settle(page, 3000);
  if (await page.isVisible('#m2-editwin')) { await page.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(page, 1000); }
  var own = await rowMenu(page, s.id, f[2]);
  ok(key + ': 6. after a reload, ' + f[2] + ' gives the edited file, byte for byte', own.text === T,
    own.missing != null ? 'no ' + f[2] + ' in the row\'s menu (' + own.missing + ')' : own.none ? 'no download' : own.text === T0 ? 'the file before the edits' : 'differs (' + (own.text || '').length + ' against ' + T.length + ' characters)');
  // 7. another format: the drawing as SVG
  var svg = await rowMenu(page, s.id, 'Download SVG');
  ok(key + ': 7. Download SVG gives a drawing' + (named ? ' with ' + named + ' in it' : ''), !!svg.text && /<svg[\s>]/.test(svg.text) && (!named || svg.text.indexOf(named) >= 0),
    svg.missing != null ? 'no Download SVG (' + svg.missing + ')' : svg.none ? 'no download' : (svg.text || '').slice(0, 120));
  // 8. the Info window: the (i) opens the map's name, ID and text over the map
  await page.click('.m2-ri[data-win="text"]:visible', { timeout: 10000 }).catch(function () {}); await settle(page, 1200);
  var info = await page.evaluate(function () { var w = document.getElementById('m2-textwin'); return w && w.classList.contains('m2-open') && w.getClientRects().length ? w.textContent : null; });
  ok(key + ': 8. the Info window opens with the map\'s name', !!info && info.indexOf(s.name) >= 0, info == null ? 'not shown' : info.slice(0, 160));
  console.log('      ' + ENGINE + ' ' + key + ': ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  await page.context().close();
}

async function folder(b) {   // the bar over a website map edited: where its changes are kept, and the folder where the engine has one
  var page = await newPage(b);
  await page.goto(await mapAddr.url(base + '#' + WEBSITE_MAP), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 2500);
  var picker = await page.evaluate(function () { return typeof window.showDirectoryPicker === 'function'; }), withPicker = ENGINE === 'chromium' && !process.env.NO_FOLDER;
  ok('folder: ' + (withPicker ? 'Chromium has the folder picker' : 'no folder picker in this engine'), picker === withPicker, String(picker));
  if (!(await page.isVisible('#m2-editwin'))) await page.click('.m2-ri[data-win="edit"]:visible');
  if (await page.isVisible('#m2-ed-this')) await page.click('#m2-ed-this');
  await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {});
  await settle(page, 1500);
  await page.mouse.click(760, 520); await page.keyboard.press(mod + '+a'); await page.keyboard.press('ArrowRight'); await settle(page, 2000);
  var x = await page.evaluate(function () {
    var e = document.getElementById('m2-keepbar'); if (!e || e.hidden) return null;
    return { text: e.querySelector('.m2-kb-say').textContent, buttons: [].filter.call(e.querySelectorAll('.m2-kb-do button'), function (y) { return !y.hidden && y.getClientRects().length; }).map(function (y) { return y.textContent; }) };
  });
  if (withPicker) ok('folder: a website map edited: kept in this browser only, Choose a folder offered on the bar', !!x && /^Changes kept in this browser only\. Choose a folder to keep them\.$/.test(x.text) && x.buttons.indexOf('Choose a folder') >= 0, JSON.stringify(x));
  else ok('folder: a website map edited: kept in this browser only, Download on the bar, no Choose a folder', !!x && /^Changes kept in this browser only\. Download the map to keep them\.$/.test(x.text) && x.buttons.indexOf('Download') >= 0 && x.buttons.indexOf('Choose a folder') < 0, JSON.stringify(x));
  await page.context().close();
}

(async function () {
  var t0 = Date.now(), data;
  try { data = OM.dataDir(); } catch (e) { console.log(e.message); process.exit(2); }
  var b = await engine.launch();
  for (var f of FORMATS) if (want(f[0])) await oneFormat(b, data, f).catch(function (e) { ok(f[0] + ': ran to its end', false, e.message); });
  if (want('folder')) await folder(b).catch(function (e) { ok('folder: ran to its end', false, e.message); });
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(ENGINE + ': ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, ' + (bad ? 'red: ' + bad : 'all ok'));
  process.exitCode = bad ? 1 : 0;
})().catch(function (e) { console.log('stopped: ' + (e.stack || e)); process.exit(1); });
