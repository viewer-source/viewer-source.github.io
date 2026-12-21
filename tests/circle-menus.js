// What the right-click and the map's tools offer on a circle, on the urea cycle on a circle (the test set's
// circle-urea-cycle-sbgn: eight members), opened by Add map from file, Settings as a new browser has them:
//   1. a right click on a circle's own line (ARG1's process to ornithine) not selected: the circle's menu, as a click there
//      selects the circle: the circle shown selected, Distribute nodes evenly and Remove circle, and it takes the circle, not the line (undone after);
//   2. that line selected (two clicks): its own menu with no Add bend point, no Make bends rounded or sharp, no Lay along a
//      circle (its points are the circle's, laid back at once), Delete kept; Properties shows no Bends and no Apply to all lines;
//   3. a member process (ARG1's): no Turn process (the circle sets its direction); a process off the circle keeps its own;
//   4. empty map space: no Remove all bend points while the only points are the circle's;
//   5. Snap map to grid: every member still on the circle and where it was, the line to ornithine along it, the lines from
//      outside to ARG1's process (water in, urea out, its catalysis) still ending where they did at it.
// Nothing is saved (no token). No script error.
//   node tests/circle-menus.js [base address] [viewer folder: its editor and layout served in place of the page's] --data=<the site's data, cloned>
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
    await page.route('**/renderers/layout/layout.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/layout/layout.js'), 'utf8') }); });
  }
  await OM.open(page, base, 'circle-urea-cycle-sbgn');
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('pARG') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  var onLine = function (id, k) { return page.evaluate(function (a) {
    var p = document.querySelector('#m2-img [data-e="' + a[0] + '"] path'), q = p.getPointAtLength(p.getTotalLength() * a[1]), m = p.getScreenCTM();
    return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; }, [id, k]); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var ring = function () { return page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r')]; }); };
  var menu = async function (P) {
    await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 400);
    var items = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (b) { return b.textContent.trim(); }); });
    await page.keyboard.press('Escape'); await settle(page, 200);
    return items;
  };
  var has = function (items, w) { return items.some(function (t) { return t.indexOf(w) === 0; }); };
  var away = async function () { await page.keyboard.press('Escape'); var C = await ring(); await page.mouse.click(C[0] + C[2] + 300, C[1] - C[2] - 30); await settle(page, 300); };
  // 1.
  var ringSel = function () { return page.evaluate(function () { return !!document.querySelector('#m2-img .m2-ed-ringsel'); }); };
  var P = await onLine('a8', 0.5);
  await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 400);
  var L = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (b) { return b.textContent.trim(); }); });
  ok('1. a circle line not selected: the circle shown selected', await ringSel());
  ok('1. its menu: Cut, Copy, Distribute nodes evenly, Remove circle (with Save changes)', /^Cut(\u2318|Ctrl\+)X,Copy(\u2318|Ctrl\+)C,Distribute nodes evenly,Remove circle(\u232B|Del)$/.test(L.filter(function (t) { return t.indexOf('Save changes') !== 0; }).join()), L.join(' / '));
  await page.evaluate(function () { Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim().indexOf('Remove circle') === 0; }).click(); });
  await settle(page, 1200);
  var gone = await page.evaluate(function () { return { circles: window.m2EditCircles().length, line: /<arc id="a8"/.test(window.m2EditNow().text) }; });
  ok('1. Remove circle took the circle and kept the line', gone.circles === 0 && gone.line, JSON.stringify(gone));
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z'); await settle(page, 1500);
  ok('1. undone: the circle back', (await page.evaluate(function () { return window.m2EditCircles().length; })) === 1);
  await away();
  // 2.
  P = await onLine('a8', 0.5);
  await page.mouse.click(P[0], P[1]); await settle(page, 500); await page.mouse.click(P[0], P[1]); await settle(page, 600);
  ok('2. two clicks: the line selected, the circle not', !(await ringSel()));
  var L2 = await menu(P);
  ok('2. no Add bend point', !has(L2, 'Add bend point'), L2.join(' / '));
  ok('2. no Make bends rounded or sharp', !has(L2, 'Make bends'), L2.join(' / '));
  ok('2. no Lay along a circle', !has(L2, 'Lay along a circle'), L2.join(' / '));
  ok('2. Delete kept', has(L2, 'Delete'), L2.join(' / '));
  var pr = await page.evaluate(function () {
    var vis = function (e) { return !!e && !e.hidden && !!e.offsetParent; };
    var bend = Array.prototype.some.call(document.querySelectorAll('.m2-ed-pedge tr'), function (r) { return vis(r) && /^Bends/.test(r.innerText.trim()); });
    var lineShown = Array.prototype.some.call(document.querySelectorAll('.m2-ed-pedge tr'), function (r) { return vis(r); });
    return { shown: lineShown, bend: bend, all: vis(document.querySelector('.m2-ed-plall')) };
  });
  ok('2. Properties of the line shown, with no Bends and no Apply to all lines', pr.shown && !pr.bend && !pr.all, JSON.stringify(pr));
  await away();
  // 3.
  var M = await menu(await nodeAt('pARG')), F = await menu(await nodeAt('pFH'));
  ok('3. a member process: no Turn process', !has(M, 'Turn'), M.join(' / '));
  ok('3. a process off the circle keeps its own item (Turn process or Take off line)', has(F, 'Turn') || has(F, 'Take off line'), F.join(' / '));
  // 4.
  var C = await ring(), E = [C[0] + C[2] + 300, C[1] - C[2] - 30];
  var S = await menu(E);
  ok('4. empty space: Snap map to grid offered', has(S, 'Snap map to grid'), S.join(' / '));
  ok('4. no Remove all bend points while only the circle has points', !has(S, 'Remove all bend points'), S.join(' / '));
  // 5.
  var places = function () { return page.evaluate(function () {
    var o = {}, M = window.m2EditCircles()[0].m;
    M.forEach(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); o[id] = [r.left + r.width / 2, r.top + r.height / 2]; });
    ['a26', 'a27', 'a12'].forEach(function (id) { var p = document.querySelector('#m2-img [data-e="' + id + '"] path'), L = p.getTotalLength(), m = p.getScreenCTM();
      var e = id === 'a27' ? p.getPointAtLength(0) : p.getPointAtLength(L); o[id] = [m.a * e.x + m.c * e.y + m.e, m.b * e.x + m.d * e.y + m.f]; });
    return o; }); };
  var before = await places();
  await page.mouse.click(E[0], E[1], { button: 'right' }); await settle(page, 400);
  await page.evaluate(function () { Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim() === 'Snap map to grid'; }).click(); });
  await settle(page, 2000);
  var c = (await page.evaluate(function () { return window.m2EditCircles(); }))[0];
  ok('5. Snap map to grid: all eight members kept', c && c.m.length === 8, JSON.stringify(c && c.m));
  var R = await ring(), worst = 0;
  for (var s = 0.1; s <= 0.9001; s += 0.1) { var w = await onLine('a8', s); worst = Math.max(worst, Math.abs(Math.hypot(w[0] - R[0], w[1] - R[1]) - R[2])); }
  ok('5. the line to ornithine along the circle (' + worst.toFixed(2) + ' px off)', worst <= 1);
  var after = await places(), moved = Object.keys(before).filter(function (k) { return !after[k] || Math.hypot(after[k][0] - before[k][0], after[k][1] - before[k][1]) > 0.5; });
  ok('5. members and the outside lines\' ends at ARG1\'s process where they were', !moved.length, moved.map(function (k) { return k + ' ' + JSON.stringify(before[k]) + '->' + JSON.stringify(after[k]); }).join('; '));
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
