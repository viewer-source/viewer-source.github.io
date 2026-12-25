// The rate-law note (notes/rate-law-warning.md) on the live page, a CellDesigner model added as a reader adds it (Add
// map from file, no token): ota2015 (BioModels 899, its CellDesigner file as COPASI wrote it, eight rate laws), with this
// tree's editor (--local) or the page's own:
// 1. re2's reactant end (Active GEF) dragged onto Activator: the reaction has Activator now, its law still Active GEF,
//    and a note by the pointer names the reaction and Active GEF;
// 2. Cmd+Z: the reaction as it was, no new note;
// 3. Activator deleted: the file written reads as XML (the wrapper as COPASI writes it, with its namespace), re1 keeps
//    its law naming Activator, the note says it was deleted;
// 4. a CellDesigner map without rate laws (the test set's), a species deleted: no rate-law note.
// No script error.
//   node tests/cd-rate-laws-live.js --data=<clone of the data repository> [base address] [--local]
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), os = require('os'), { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
var dataDir = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
args = args.filter(function (a) { return !/^--/.test(a); });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..'), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var DP = require('@xmldom/xmldom').DOMParser;
var MODEL = path.join(dataDir, 'test-maps', 'sbml', 'biomodels-BIOMD0000000899-ota2015.xml');
var PLAIN = path.join(dataDir, 'test-maps', 'test-set', 'maps');
if (!fs.existsSync(MODEL)) { console.log('no ' + MODEL + ' (--data=<clone of the data repository>)'); process.exit(2); }
var plain = fs.readdirSync(PLAIN).filter(function (f) { if (!/\.xml$/.test(f)) return false; var t = fs.readFileSync(path.join(PLAIN, f), 'utf8'); return t.indexOf('celldesigner') >= 0 && t.indexOf('<kineticLaw') < 0 && /<celldesigner:speciesAlias /.test(t); }).sort()[0];
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-rate-laws-'));
fs.copyFileSync(MODEL, path.join(dir, 'ota2015-v01.xml'));
fs.copyFileSync(path.join(PLAIN, plain), path.join(dir, 'no-laws-v01.xml'));
function rx(t, rid) {   // [participant species, names in its law]
  var r = new RegExp('<reaction [^>]*id="' + rid + '"[\\s\\S]*?</reaction>').exec(t);
  if (!r) return null;
  var m, ps = [], us = {}, a = /<(?:speciesReference|modifierSpeciesReference) [^>]*species="([^"]*)"/g, c = /<ci(?:\s[^>]*)?>\s*([^<\s]*)\s*<\/ci>/g;
  while ((m = a.exec(r[0]))) ps.push(m[1]);
  while ((m = c.exec(r[0]))) us[m[1]] = 1;
  return { parts: ps, uses: Object.keys(us) };
}
function isXml(t) { var e = null; try { new DP({ onError: function (l, m) { if (l !== 'warning' && !e) e = m; } }).parseFromString(t, 'application/xml'); } catch (x) { e = e || x.message; } return !e; }
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[a-z_]+\.js/, function (r) {
      var f = path.join(here, 'renderers', /\/renderers\/(.+\.js)/.exec(new URL(r.request().url()).pathname)[1]);
      if (fs.existsSync(f)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue();
    });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var notes = function () { return page.evaluate(function () { return window.m2Messages ? window.m2Messages.list().map(function (m) { return m.where + ': ' + m.text; }) : []; }); };
  var box = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var add = async function (f) {   // added from a file, then edited (E)
    var was = await page.evaluate(function () { return location.hash; });
    if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="list"]'); await settle(page, 1200); }
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', f);
    await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was, { polling: 200 });
    await settle(page, 1500);
    await page.keyboard.press('e');
    await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
    await settle(page, 3000);
  };
  var del = async function (id) {   // selected by a click inside its box, near the left edge, then Delete
    await page.keyboard.press('Escape');
    var B = await box(id);
    await page.mouse.click(B[0] + 3, B[1] + B[3] / 2); await settle(page, 500);
    var sel = await page.evaluate(function () { return window.m2EditSel(); });
    await page.keyboard.press('Delete'); await settle(page, 2500);
    return sel;
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-keep-active', JSON.stringify({ ms: 0 })); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' }); await settle(page, 2500);

  await add(path.join(dir, 'ota2015-v01.xml'));
  var t0 = await now(), r0 = rx(t0, 're2'), n0 = (await notes()).length;
  ok('0. ota2015 open: re2 has Active GEF (s4) and its law uses it', r0 && r0.parts.indexOf('s4') >= 0 && r0.uses.indexOf('s4') >= 0, JSON.stringify(r0));
  // 1. re2's line selected by a click on it, its end at Active GEF's top dragged onto Activator
  var A = await box('sa4'), G = await box('sa3'), T = await box('sa1');
  var x = A[0] + A[2] / 2 + 12, yEnd = A[1] + 1;   // re2 runs up from Active GEF's top to GEF, right of re1's line
  var line = await page.evaluate(function (q) {   // the line's own x, read from the drawing between the two boxes
    var best = null;
    document.querySelectorAll('#m2-img path, #m2-img line, #m2-img polyline').forEach(function (p) {
      var r = p.getBoundingClientRect();
      if (r.width < 3 && r.height > 10 && r.top >= q[1] - 2 && r.bottom <= q[2] + 2 && Math.abs(r.left - q[0]) < 20 && (!best || Math.abs(r.left - q[0]) < Math.abs(best - q[0]))) best = r.left + r.width / 2;
    });
    return best;
  }, [x, G[1] + G[3], A[1]]);
  if (line != null) x = line;
  await page.mouse.click(x, (G[1] + G[3] + A[1]) / 2 + 6); await settle(page, 500);
  await page.mouse.move(x, yEnd); await page.mouse.down();
  await page.mouse.move(x - 30, yEnd - 5, { steps: 8 }); await page.mouse.move(T[0] + T[2] / 2, T[1] + T[3] / 2, { steps: 8 }); await settle(page, 300); await page.mouse.up();
  await settle(page, 2500);
  var t1 = await now(), r1 = rx(t1, 're2'), s1 = (await notes()).slice(n0);
  ok('1. re2 now has Activator (s1) in place of Active GEF', r1 && r1.parts.indexOf('s1') >= 0 && r1.parts.indexOf('s4') < 0, JSON.stringify(r1));
  ok('1. its law not changed', r1 && r1.uses.join() === r0.uses.join());
  ok('1. a note names the reaction and Active GEF', s1.length === 1 && s1[0] === 'note: The rate law of Activator → GEF still uses Active GEF; it was not changed.', JSON.stringify(s1));
  // 2. undone
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z'); await settle(page, 2500);
  var t2 = await now(), s2 = (await notes()).slice(n0);
  ok('2. Cmd+Z: re2 as it was, byte for byte', t2 === t0);
  ok('2. no new note', s2.length === 1, JSON.stringify(s2));
  // 3. Activator deleted
  var sel = await del('sa1'), t3 = await now(), r3 = rx(t3, 're1'), s3 = (await notes()).slice(n0 + 1);
  ok('3. Activator selected and deleted', JSON.stringify(sel) === '["sa1"]' && !/<species [^>]*id="s1"/.test(t3), JSON.stringify(sel));
  ok('3. the file reads as XML', isXml(t3));
  ok('3. re1 keeps its law naming Activator', r3 && r3.uses.indexOf('s1') >= 0 && r3.parts.indexOf('s1') < 0, JSON.stringify(r3));
  ok('3. the note says it was deleted', s3.length === 1 && s3[0] === 'note: The rate law of GEF → Active GEF still uses Activator, now deleted; it was not changed.', JSON.stringify(s3));
  // 4. a map without rate laws
  await add(path.join(dir, 'no-laws-v01.xml'));
  var t4 = await now(), first = /<celldesigner:speciesAlias id="([^"]*)"(?![^>]*complexSpeciesAlias=)/.exec(t4)[1], n4 = (await notes()).length;
  await del(first);
  var t5 = await now(), s5 = (await notes()).slice(n4);
  ok('4. ' + plain + ': ' + first + ' deleted, no rate-law note', t5 !== t4 && !s5.some(function (m) { return /rate law/.test(m); }), JSON.stringify(s5));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all right');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('FAILED ' + (e && e.stack || e)); process.exit(1); });
