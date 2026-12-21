// The Antenna row of a process on a circle or on its line (book/circles-now.html, A process's antennas; sbcreate.js
// Properties' ant, sbgn_edit antennas, fit, tipOf; circles.js antOf), on the urea cycle on a circle (the test set's
// circle-urea-cycle-sbgn: ARG1's process a member, fumarase's on its line), opened by Add map from file, Settings as a
// new browser has them (Circles and Process on its line ticked):
//   1. ARG1's process selected alone: Properties shows Antenna, 10;
//   2. Antenna 24 typed: its antenna 24 in the SBGN-ML it would save (its ports level or upright, 24 past its sides), still a member, its box where it was, every other process 10;
//   3. slid along its circle by the right arrow key: still a member, still 24 (the circle's settle keeps its own antenna);
//   4. Cmd+Z twice: back to 10;
//   5. fumarase's process selected: Antenna 10; 16 typed: 16, still on its line.
// Nothing is saved (no token). No script error.
//   node tests/antenna-circle.js [base address] [viewer folder: its editor, converter and renderer served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
  }
  await OM.open(page, base, 'circle-urea-cycle-sbgn');
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('pARG') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  // { id: antenna } of the processes in the SBGN-ML the editor would save: the longest of its ports beyond its box
  var antsOf = function (s) {
    var out = {};
    (s.match(/<glyph id="[^"]+" class="(?:process|omitted process|uncertain process)"[\s\S]*?<\/glyph>/g) || []).forEach(function (g) {
      var id = /id="([^"]+)"/.exec(g)[1], bb = /<bbox x="([-\d.]+)" y="([-\d.]+)" w="([-\d.]+)" h="([-\d.]+)"/.exec(g).slice(1).map(Number), L = null;
      (g.match(/<port [^>]*>/g) || []).forEach(function (q) { var dx = Math.abs(+/x="([-\d.]+)"/.exec(q)[1] - bb[0] - bb[2] / 2), dy = Math.abs(+/y="([-\d.]+)"/.exec(q)[1] - bb[1] - bb[3] / 2), l = dx >= dy ? dx - bb[2] / 2 : dy - bb[3] / 2; if (L == null || l > L) L = Math.round(l * 100) / 100; });
      out[id] = L;
    });
    return out;
  };
  var ants = async function () { return antsOf(await text()); };
  var spot = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
  var pick = async function (id) { await page.keyboard.press('Escape'); await settle(page, 300); var P = await spot(id); await page.mouse.click(P[0], P[1]); await settle(page, 600); };
  var antRow = function () { return page.evaluate(function () { var r = document.querySelector('.m2-ed-pnode tr[data-k="ant"]'); return !!r && !r.hidden && !r.closest('[hidden]'); }); };
  var type = async function (v) { await page.fill('#m2-ed-ant', v); await page.press('#m2-ed-ant', 'Enter'); await settle(page, 1500); };
  var member = async function (id) { var L = await page.evaluate(function () { return window.m2EditCircles(); }); return L.some(function (c) { return c.m.indexOf(id) >= 0; }); };
  var boxOf = function (t, id) { var m = new RegExp('<glyph id="' + id + '"[\\s\\S]*?<bbox x="([-\\d.]+)" y="([-\\d.]+)" w="([-\\d.]+)" h="([-\\d.]+)"').exec(t); return m ? m.slice(1).map(Number) : null; };
  var A0 = await ants(), procs = Object.keys(A0).filter(function (k) { return k !== 'pARG' && k !== 'pFH'; });
  // 1
  await pick('pARG');
  ok('1. ARG1\'s process: the Antenna row shown', await antRow());
  ok('1. its value 10 (' + (await page.inputValue('#m2-ed-ant')) + ')', +(await page.inputValue('#m2-ed-ant')) === 10);
  // 2
  var b0 = boxOf(await text(), 'pARG');
  await type('24');
  var A = await ants(), b2 = boxOf(await text(), 'pARG');
  ok('2. Antenna 24: read back ' + A.pARG, Math.abs(A.pARG - 24) < 0.05);
  ok('2. still a member of its circle', await member('pARG'));
  ok('2. its box where it was', b0 && b2 && b0.every(function (v, j) { return Math.abs(v - b2[j]) < 0.01; }), JSON.stringify([b0, b2]));
  ok('2. every other process keeps its antenna', procs.every(function (k) { return Math.abs(A[k] - A0[k]) < 0.05; }), JSON.stringify(procs.map(function (k) { return k + ':' + A0[k] + '>' + A[k]; })));
  // 3
  await pick('pARG');
  await page.keyboard.press('ArrowRight'); await settle(page, 1500);
  var b3 = boxOf(await text(), 'pARG'); A = await ants();
  ok('3. slid along its circle (moved ' + Math.hypot(b3[0] - b2[0], b3[1] - b2[1]).toFixed(2) + '): still a member', (await member('pARG')) && Math.hypot(b3[0] - b2[0], b3[1] - b2[1]) > 0.1);
  ok('3. still 24 (' + A.pARG + ')', Math.abs(A.pARG - 24) < 0.05);
  // 4
  await page.keyboard.press('Escape'); await settle(page, 300);
  await page.keyboard.press('Control+z'); await settle(page, 1200); await page.keyboard.press('Control+z'); await settle(page, 1500);
  A = await ants();
  ok('4. undone twice: 10 again (' + A.pARG + ')', Math.abs(A.pARG - 10) < 0.05);
  // 5
  await pick('pFH');
  var v5 = await page.inputValue('#m2-ed-ant');
  ok('5. fumarase\'s process on its line: Antenna shown, ' + v5, (await antRow()) && Math.abs(+v5 - 10) < 0.05);
  await type('16');
  var t5 = await text(); A = antsOf(t5);
  ok('5. 16 typed: read back ' + A.pFH, Math.abs(A.pFH - 16) < 0.05);
  ok('5. still on its line (its mark kept)', /bead="/.test((/<glyph id="pFH"[\s\S]*?<\/glyph>/.exec(t5) || [''])[0]));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
