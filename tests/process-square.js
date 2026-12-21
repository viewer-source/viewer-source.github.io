// A process is one measure, its width always its height (SBGN draws it as a square), on the live page (by default the
// root page) on Glycolysis SBGN-ML: Properties shows one row, Size, for it (Height not shown), and a size typed there
// is written as the width and the height of its box, its centre kept; its corner handle dragged further one way than
// the other, and a side handle dragged, leave it square; a macromolecule keeps Width and Height and its handles still
// stretch it. Nothing is saved (no token). No script error.
//   node tests/process-square.js [address] [viewer folder: its editor and edit renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var url = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var bbox = async function (id) {   // the glyph's own bbox in the file
    var t = await now(), at = t.search(new RegExp('<(?:\\w+:)?glyph [^>]*id="' + id + '"'));
    if (at < 0) return null;
    var rest = t.slice(at).replace(/<(?:\w+:)?label\b[^>]*\/>|<(?:\w+:)?label\b[\s\S]*?<\/(?:\w+:)?label>/, ''), m = /<(?:\w+:)?bbox ([^>]*)\/>/.exec(rest);
    if (!m) return null;
    var a = function (k) { return +(new RegExp('\\b' + k + '="([^"]+)"').exec(m[1]) || [])[1]; };
    return [a('x'), a('y'), a('w'), a('h')];
  };
  var rows = function () { return page.$$eval('.m2-ed-pnode tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k; }); }); };
  var select = async function (id) {
    await page.keyboard.press('Escape');
    var P = await page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.mouse.click(P[0], P[1]); await settle(page, 500);
  };
  var handle = function (pos) {   // a handle of the selection by where it sits: 'rb' its bottom right, 'r' its right middle
    return page.$$eval('.m2-ed-handle', function (l, pos) {
      var rs = l.map(function (h) { var r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      var xs = rs.map(function (q) { return q[0]; }), ys = rs.map(function (q) { return q[1]; });
      var x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var want = pos === 'rb' ? [x1, y1] : [x1, (y0 + y1) / 2];
      rs.sort(function (a, b) { return Math.hypot(a[0] - want[0], a[1] - want[1]) - Math.hypot(b[0] - want[0], b[1] - want[1]); });
      return rs[0];
    }, pos);
  };
  var drag = async function (P, dx, dy) { await page.mouse.move(P[0], P[1]); await page.mouse.down(); await page.mouse.move(P[0] + dx, P[1] + dy, { steps: 8 }); await page.mouse.up(); await settle(page, 2000); };
  var sq = function (q) { return !!q && Math.abs(q[2] - q[3]) < 0.01; };
  await page.goto(await mapAddr.url(url), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin button[data-make="compartment"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="compartment"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);

  var t0 = await now(), PR = (/<(?:\w+:)?glyph class="process" id="([^"]+)"/.exec(t0) || [])[1], MM = (/<(?:\w+:)?glyph class="macromolecule" id="([^"]+)"/.exec(t0) || [])[1];
  ok('a process and a macromolecule found', !!PR && !!MM, PR + ' ' + MM);

  // 1. Properties: one row, Size; typed, both sides, the centre kept
  await select(PR);
  var r = await rows(), lb = await page.$eval('label[for="m2-ed-w"]', function (x) { return x.textContent; });
  ok('1. a process shows Size, no Height', r.indexOf('w') >= 0 && r.indexOf('h') < 0 && lb === 'Size', JSON.stringify(r) + ' ' + lb);
  var b0 = await bbox(PR);
  await page.fill('#m2-ed-w', '36'); await page.press('#m2-ed-w', 'Enter'); await settle(page, 1500);
  var b1 = await bbox(PR);
  ok('1. Size 36 written as width and height', !!b1 && b1[2] === 36 && b1[3] === 36, JSON.stringify(b1));
  ok('1. its centre kept', !!b1 && Math.abs(b0[0] + b0[2] / 2 - b1[0] - 18) < 0.6 && Math.abs(b0[1] + b0[3] / 2 - b1[1] - 18) < 0.6, JSON.stringify([b0, b1]));

  // 2. its corner handle dragged further right than down: still square
  await select(PR);
  await drag(await handle('rb'), 60, 8);
  var b2 = await bbox(PR);
  ok('2. corner dragged unevenly: square, grown', sq(b2) && b2[2] > 36, JSON.stringify(b2));

  // 3. its right handle dragged: still square
  await select(PR);
  await drag(await handle('r'), -40, 0);
  var b3 = await bbox(PR);
  ok('3. side dragged: square, smaller', sq(b3) && b3[2] < b2[2], JSON.stringify(b3));

  // 4. undo back to the size typed
  await page.keyboard.press('Escape'); await page.keyboard.press('Meta+z'); await settle(page, 800); await page.keyboard.press('Control+z'); await settle(page, 1500);
  var b4 = await bbox(PR);
  ok('4. undone: square', sq(b4), JSON.stringify(b4));

  // 5. a macromolecule keeps Width and Height and stretches
  await select(MM);
  r = await rows(); lb = await page.$eval('label[for="m2-ed-w"]', function (x) { return x.textContent; });
  ok('5. a macromolecule shows Width and Height', r.indexOf('w') >= 0 && r.indexOf('h') >= 0 && lb === 'Width', JSON.stringify(r) + ' ' + lb);
  var m0 = await bbox(MM);
  await drag(await handle('r'), 50, 0);
  var m1 = await bbox(MM);
  ok('5. its side dragged: wider, height kept', !!m1 && m1[2] > m0[2] && m1[3] === m0[3], JSON.stringify([m0, m1]));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
