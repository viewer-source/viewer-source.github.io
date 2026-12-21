// The notation limit check on a large map (every change ran it over the whole map
// twice, its cost growing with the square of the lines; about 200 ms a change on 1,322 lines, 28 to 55 s on Recon2),
// on the SBGN website's central plant metabolism (1,322 lines), opened by Add map from file:
//   1. what the map holds beyond each limit (m2EditBreaks) is the same as a reference file of it, when one is given
//      (BREAKS=<file>: written by the first run with WRITE=1), and read in under 150 ms;
//   2. a node moved by the arrow key with no limit in force: the change written (the time said; the check itself is no
//      longer run on its lines, the rest is the writing and drawing of a large map), in under 2 s;
//   3. the same move under Settings' Strict SBGN (Environment): written, in under 3 s.
// Nothing is saved (no token). No script error.
//   node tests/limit-check-cost.js [base address] [viewer folder: its editor served in place of the page's] [folder holding test-maps/]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var OM = require('./lib/open-map.js'), settle = require('./lib/settle.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1], data = argv[2] || process.env.VIEWER_DATA || path.join(__dirname, '..');
var FILE = require('./lib/forge.js')(data, 'test-maps/sbgn-ml/pd/sbgn-website/downloads/examples/central_plant_metabolism.sbgn');   // from the editor's test files with --forge=<their folder>
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var id = (await OM.byFile(page, base, FILE)).id; await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.length > 100000; }, null, { timeout: 120000 });
  await settle(page, 3000);
  // 1.
  var r = await page.evaluate(function () { var t0 = performance.now(), B = window.m2EditBreaks(); return { ms: performance.now() - t0, B: JSON.stringify(B) }; });
  if (process.env.WRITE && process.env.BREAKS) fs.writeFileSync(process.env.BREAKS, r.B);
  if (process.env.BREAKS && fs.existsSync(process.env.BREAKS) && !process.env.WRITE) ok('1. what the map holds beyond each limit, as before', r.B === fs.readFileSync(process.env.BREAKS, 'utf8'));
  ok('1. read in under 150 ms (' + Math.round(r.ms) + ' ms)', r.ms < 150);
  // 2. and 3.
  var nudge = async function () {
    var P = await page.evaluate(function () { var e = document.querySelector('#m2-img [data-n]'), q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, e.getAttribute('data-n')]; });
    await page.mouse.click(P[0], P[1]); await settle(page, 600);
    var t0 = await page.evaluate(function () { window.__t0 = window.m2EditNow().text; return performance.now(); });
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(function () { return window.m2EditNow().text !== window.__t0; }, null, { timeout: 120000, polling: 20 });
    var ms = await page.evaluate(function (t0) { return performance.now() - t0; }, t0);
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z'); await settle(page, 1500);
    return ms;
  };
  var ms = await nudge();
  ok('2. a node moved with no limit: written in under 2 s (' + Math.round(ms) + ' ms)', ms < 2000);
  var on = await page.evaluate(function () { var s = document.getElementById('m2-set-within'); if (!s || !Array.prototype.some.call(s.options, function (o) { return o.value === 'Strict SBGN'; })) return false; s.value = 'Strict SBGN'; s.dispatchEvent(new Event('change')); return true; });
  await settle(page, 600);
  if (on) { ms = await nudge(); ok('3. the same under Strict SBGN: written in under 3 s (' + Math.round(ms) + ' ms)', ms < 3000); }
  else console.log('not run: 3 (no Strict SBGN in Settings, Environment)');
  ok('no script errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
}()).catch(function (e) { console.error(e); process.exit(1); });
