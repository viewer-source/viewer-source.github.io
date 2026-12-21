// A joined circle stays put when one of its two shared items slides on the main (book/circles-spaces.md, rule 8, changed
// on the owner's recording of citrulline dragged on the urea and citrulline-NO circles, the NO circle swinging
// round arginine). On the demo's map circle-urea-citrulline-no (the site's data repository), opened by Add map from file:
// citrulline dragged 60 px along the urea circle; while the button is held and after the drop, the NO circle's own
// items (NOS3's two steps, N-hydroxyarginine) each moved at most 0.6 of citrulline\'s move (before the change: up to 1.4), arginine where it was,
// every member on its circles; the drawing while held the same as after the drop (the owner's second report: the NO
// circle's lines bent while dragging, snapping into a circle on release); one undo step back byte for byte. Nothing is saved (no token). No script error.
//   node tests/circle-steady.js [base address] [viewer folder] --data=<clone of the site's data repository>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
if (!data) throw new Error('give --data=<clone of the site\'s data repository>');
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); }); page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var id = (await OM.byFile(page, base, path.join(data, 'maps', 'circle-urea-citrulline-no.sbgn'))).id;
  await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(page, 2500);
  var IDS = ['cit', 'arg', 'pNOS1', 'noha', 'pNOS2'], OWN = ['pNOS1', 'noha', 'pNOS2'];
  var drawn = function () { return page.evaluate(function (ids) { var o = {}; ids.forEach(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); o[id] = [r.left + r.width / 2, r.top + r.height / 2]; }); return o; }, IDS); };
  var dist = function (a, z) { return Math.hypot(z[0] - a[0], z[1] - a[1]); };
  var check = function (tag, P0, P) {
    var dc = dist(P0.cit, P.cit), mv = OWN.map(function (k) { return +dist(P0[k], P[k]).toFixed(1); });
    ok(tag + ': citrulline moved, arginine where it was', dc > 30 && dist(P0.arg, P.arg) < 1, JSON.stringify([dc, P0, P]));
    ok(tag + ': the NO circle\'s own items each moved at most 0.6 of citrulline\'s move (before the change: up to 1.4)', mv.every(function (d) { return d < dc * 0.6; }), JSON.stringify([dc, mv]));
  };
  var t0 = await page.evaluate(function () { return window.m2EditNow().ed; }), P0 = await drawn();
  await page.mouse.click(P0.cit[0], P0.cit[1]); await settle(page, 400);
  await page.mouse.move(P0.cit[0], P0.cit[1]); await page.mouse.down(); await settle(page, 200);
  for (var s = 1; s <= 40; s++) { await page.mouse.move(P0.cit[0] - s * 1.5, P0.cit[1] + s * 0.6); await settle(page, 40); }
  await settle(page, 300);
  check('while held', P0, await drawn());
  var clip = { x: Math.max(0, P0.cit[0] - 120), y: Math.max(0, P0.cit[1] - 200), width: 560, height: 520 };
  var held = (await page.screenshot({ clip: clip })).toString('base64');
  await page.mouse.up(); await settle(page, 1800);
  check('dropped', P0, await drawn());
  var dropped = (await page.screenshot({ clip: clip })).toString('base64');
  var diff = await page.evaluate(async function (o) {   // pixels that differ clearly between the two pictures
    var load = function (b) { return new Promise(function (res) { var i = new Image(); i.onload = function () { var c = document.createElement('canvas'); c.width = i.width; c.height = i.height; var x = c.getContext('2d'); x.drawImage(i, 0, 0); res(x.getImageData(0, 0, i.width, i.height).data); }; i.src = 'data:image/png;base64,' + b; }); };
    var a = await load(o.a), b = await load(o.b), n = 0;
    for (var k = 0; k < a.length; k += 4) if (Math.abs(a[k] + a[k + 1] + a[k + 2] - b[k] - b[k + 1] - b[k + 2]) > 180) n++;
    return n;
  }, { a: held, b: dropped });
  ok('the drawing while held is the drop\'s (the NO circle\'s lines on its circle, not bent): ' + diff + ' pixels differ', diff < 150, 'before the fix: about 1,100');
  var L = await page.evaluate(function () { return window.m2EditCircles(); });
  var B = await page.evaluate(function () { var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {}; Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) { var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0]; if (bb && g.parentNode.localName === 'map') o[g.getAttribute('id')] = ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); }); }); return o; });
  var mol = function (c, id) { var b = B[id], p = [b[0] + b[2] / 2, b[1] + b[3] / 2]; return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r) <= 2; };
  ok('dropped: citrulline and arginine on both circles, N-hydroxyarginine on the NO circle', L.length === 2 && ['cit', 'arg'].every(function (id) { return mol(L[0], id) && mol(L[1], id); }) && mol(L[1], 'noha'), JSON.stringify(L));
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500);
  ok('one undo step, back byte for byte', (await page.evaluate(function () { return window.m2EditNow().ed; })) === t0);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close(); if (bad) process.exitCode = 1;
})();
