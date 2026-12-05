// Lines by two clicks (book/two-click-lines.md, on trial): with a line's sign picked, a click on the
// source leaves the line waiting, a click on the target makes it, as a drag would. Checked here: made (one use and kept
// in hand), the sign letting go after one use, each way of dropping a waiting line (Escape, a click on empty space, its
// own node again, Cmd+Z, which undoes nothing), a second Escape putting the sign down, Shift with a click leaving it
// waiting, the map moved between the clicks, a refused target leaving it waiting, the drag still drawing, undo of a
// two-click line; on SBGN-ML (glycolysis) and CellDesigner (ACLY: a modifier, an added reactant). Nothing is saved.
//   node tests/two-click-lines.js [viewer folder: its editor served in place of the page's] [base address]
var { chromium } = require('playwright');
var local = process.argv[2], base = process.argv[3] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page, errs = [], bad = 0;
  var ed = local && require('./editor-now.js')(local);
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-n'); }))); }); };
  var es = function () { return page.$$eval('#m2-img [data-e]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-e'); }))); }); };
  var box = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var at = async function (id) { var r = await box(id); return [r[0] + r[2] / 2, r[1] + r[3] / 2]; };
  var lineAt = function (id) { return page.evaluate(function (id) {
    var all = []; document.querySelectorAll('#m2-img [data-e="' + id + '"]').forEach(function (g) { all.push(g); g.querySelectorAll('*').forEach(function (c) { all.push(c); }); });
    var q = all.filter(function (x) { return x.getTotalLength; }).sort(function (u, v) { return v.getTotalLength() - u.getTotalLength(); })[0], pt = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, id); };
  var sign = function (k) { return page.click('#m2-editwin button[data-make="' + k + '"]'); };
  var hand = function (k) { return page.dblclick('#m2-editwin button[data-make="' + k + '"]'); };
  var clear = async function () { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
  var made = async function (k, x, y) { var a = await ids(); await clear(); await sign(k); await page.mouse.click(x, y); await page.waitForTimeout(700); return (await ids()).filter(function (i) { return a.indexOf(i) < 0; }); };
  var click = async function (P, o) { await page.mouse.move(P[0], P[1], { steps: 3 }); if (o && o.shift) await page.keyboard.down('Shift'); await page.mouse.click(P[0], P[1]); if (o && o.shift) await page.keyboard.up('Shift'); await page.waitForTimeout(250); };
  var drop = async function () { await page.mouse.click(empty[0], empty[1]); await page.waitForTimeout(250); };   // a line left waiting by a case's last click dropped
  var newLines = async function (e0) { await page.waitForTimeout(800); return (await es()).filter(function (i) { return e0.indexOf(i) < 0; }); };
  var start = async function (hash, first) {
    page = await b.newPage({ viewport: { width: 1400, height: 900 } });
    if (ed) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.goto(base + hash, { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    if (!(await page.$('#m2-editwin button[data-make="' + first + '"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="' + first + '"]', { state: 'visible', timeout: 30000 }); await page.waitForTimeout(1500);
  };
  var e0, got;

  // SBGN-ML
  await start('#test-glycolysis-sbgn', 'macromolecule');
  var m1 = (await made('macromolecule', 1150, 200))[0], c1 = (await made('simple chemical', 1080, 420))[0], c2 = (await made('simple chemical', 1320, 420))[0];
  var empty = [1250, 300];   // inside the map's compartment, off every entity and process

  await clear(); await sign('production'); e0 = await es(); var n0 = await ids();
  await click(await at(c1)); await click(await at(c2)); got = await newLines(e0);
  var proc = (await ids()).filter(function (i) { return n0.indexOf(i) < 0; })[0];
  ok('one use, two entities by two clicks: a process between them, a consumption and a production', !!proc && got.length === 2, got.join(' '));
  e0 = await es(); await click(await at(c1)); await click(await at(c2)); got = await newLines(e0);
  ok('the sign taken for one use let go after it: two more clicks make nothing', got.length === 0, got.join(' '));
  var B = await box(proc), C = [B[0] + B[2] / 2, B[1] + B[3] / 2];

  await clear(); await hand('production');
  e0 = await es(); await click(await at(m1)); await click([C[0], B[1] + 1]); got = await newLines(e0);
  ok('kept in hand: an entity onto the process’s side by two clicks, one line', got.length === 1, got.join(' '));
  e0 = await es(); await click(await at(c1)); await page.keyboard.press('Escape'); await click(await at(c2)); got = await newLines(e0); await drop();
  ok('Escape drops the waiting line: the next click on a node makes nothing', got.length === 0, got.join(' '));
  e0 = await es(); await click(await at(c1)); await click(empty); await click(await at(c2)); got = await newLines(e0); await drop();
  ok('a click on empty space drops it', got.length === 0, got.join(' '));
  var info = function () { return page.$eval('#m2-info', function (x) { return !!x.offsetParent && x.getBoundingClientRect().width > 0 && x.textContent.trim().length > 0; }).catch(function () { return false; }); };
  var info0 = await info(); await click(await at(c1)); await click(empty); var info1 = await info();
  ok('that click on empty space opens no info panel', info0 || !info1);
  e0 = await es(); await click(await at(c1)); var zb = await page.$$eval('.m2-ctrl button', function (l) { var b = l.filter(function (x) { return x.offsetParent; })[0], r = b && b.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; });
  if (zb) await click(zb); await click(await at(c2)); got = await newLines(e0); await drop();
  ok('a click on a button over the map (' + (zb ? 'found' : 'none found') + ') leaves the line waiting', !!zb && got.length >= 1, got.join(' '));
  e0 = await es(); await click(await at(c1)); await click(await at(c1)); await click(await at(c2)); got = await newLines(e0); await drop();
  ok('a click on its own node again drops it, no line to itself', got.length === 0, got.join(' '));
  var n1 = (await es()).length; e0 = await es();
  await click(await at(c1)); await page.keyboard.press('Control+z'); await page.waitForTimeout(500); await click(await at(c2)); got = await newLines(e0); await drop();
  ok('Ctrl+Z while a line waits drops it and undoes nothing', got.length === 0 && (await es()).length === n1, got.join(' ') + ' lines ' + n1 + ' to ' + (await es()).length);
  e0 = await es(); await click(await at(c1)); await click(await at(m1), { shift: true }); await click(await at(c2)); got = await newLines(e0);
  ok('Shift with a click on another node leaves the line waiting: the next click makes it', got.length >= 1, got.join(' '));
  e0 = await es(); await click(await at(c2)); await page.mouse.move(700, 450); await page.mouse.wheel(0, -60); await page.waitForTimeout(500);
  await click(await at(m1)); got = await newLines(e0);
  ok('the map moved between the two clicks: the line still made', got.length >= 1, got.join(' '));
  e0 = await es(); await click(await at(c1)); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await click(await at(c1)); await click(await at(c2)); got = await newLines(e0);
  ok('a second Escape puts the sign down: clicks only select', got.length === 0, got.join(' '));

  var m2 = (await made('macromolecule', 1000, 250))[0];   // m1 has a catalysis on the process already (a second is refused as there already)
  await clear(); await sign('catalysis');
  e0 = await es(); await click(await at(m2)); await click(await at(c2)); got = await newLines(e0);
  ok('catalysis for one use onto an entity: refused, nothing made', got.length === 0, got.join(' '));
  B = await box(proc); C = [B[0] + B[2] / 2, B[1] + B[3] / 2];
  await click([C[0], B[1] + 1]); got = await newLines(e0);
  ok('the refused click left the line waiting: a click on the process makes the catalysis', got.length === 1, got.join(' '));

  await clear(); await sign('production'); e0 = await es();
  var A = await at(c2), Z = await at(m1);
  await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(A[0] + 8, A[1] + 25, { steps: 4 }); await page.mouse.move(Z[0], Z[1], { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up();
  got = await newLines(e0);
  ok('the drag still draws a line', got.length >= 1, got.join(' '));
  var e1 = await es(); await page.keyboard.press('Control+z'); await page.waitForTimeout(800);
  ok('undo takes the last line back', (await es()).length < e1.length);

  // CellDesigner
  await start('#test-acly-celldesigner', 'cd:PROTEIN');
  var p1 = (await made('cd:PROTEIN', 1200, 700))[0], p2 = (await made('cd:SIMPLE_MOLECULE', 1250, 600))[0];
  await clear(); await hand('cd:STATE_TRANSITION');
  e0 = await es(); await click(await at(p1)); await click(await at('re_n3|proc')); got = await newLines(e0);
  ok('CellDesigner: a species onto a reaction’s square by two clicks, a modifier', got.length === 1 && /^re_n3\|m\d+$/.test(got[0]), got.join(' '));
  e0 = await es(); await click(await at(p2)); await click(await lineAt('re_n3|a')); got = await newLines(e0);
  ok('CellDesigner: a species onto a reaction’s main line by two clicks, an added reactant', got.length === 1 && /^re_n3\|r\d+$/.test(got[0]), got.join(' '));
  e0 = await es(); await click(await at(p1)); await page.keyboard.press('Escape'); await click(await at(p2)); got = await newLines(e0); await page.keyboard.press('Escape');
  ok('CellDesigner: Escape drops the waiting line', got.length === 0, got.join(' '));

  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})();
