// A submap's terminals stay on its edge when the submap changes size (sbgn_edit standardSizes; create.js livePose,
// termScaled and onSide for a resize), in the browser on Insulin signalling added as a reader adds it (Add map from
// file), Full editing: Standard sizes on the map's right-click, then undone; the submap made smaller by its bottom right
// handle, then larger. After each, every terminal of the submap (the file the editor would save) lies inside the
// submap's box and touches the side it sat on, and each line at a terminal ends where it did on the terminal.
//   node tests/submap-terminals-live.js <the site's data folder> [base address] [--local]   (--local: this tree's editor and renderers)
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var idle = require('./lib/settle.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var data = args[0], base = args[1] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..'), bad = 0;
if (!data) { console.log('usage: node tests/submap-terminals-live.js <the site\'s data folder> [base] [--local]'); process.exit(2); }
var MAP = 'maps/sample-insulin-signalling.sbgn', SUB = 'glyph24', MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
var ok = function (w, v, m) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var DP = require('@xmldom/xmldom').DOMParser;
function kids(el, n) { return Array.prototype.filter.call(el.childNodes, function (c) { return c.nodeType === 1 && c.localName === n; }); }
function bb(el) { var b = kids(el, 'bbox')[0]; return ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(b.getAttribute(k)); }); }
// the submap's box, its terminals [{ id, box, side }] (side 0 left, 1 right, 2 top, 3 bottom, by the way each points
// away from) and the ends of the lines at them, as offsets from the terminal's centre
function read(t) {
  var d = new DP().parseFromString(t, 'application/xml'), all = Array.prototype.slice.call(d.getElementsByTagName('*'));
  var sm = all.filter(function (e) { return e.localName === 'glyph' && e.getAttribute('id') === SUB; })[0];
  if (!sm) return null;
  var T = kids(sm, 'glyph').filter(function (c) { return c.getAttribute('class') === 'terminal'; }).map(function (c) { return { id: c.getAttribute('id'), box: bb(c), side: { right: 0, left: 1, down: 2, up: 3 }[c.getAttribute('orientation') || 'right'] }; });
  var ends = {};
  all.forEach(function (a) {
    if (a.localName !== 'arc') return;
    [['source', 'start'], ['target', 'end']].forEach(function (q) {
      var t1 = T.filter(function (x) { return x.id === a.getAttribute(q[0]); })[0], e = kids(a, q[1])[0];
      if (t1 && e) ends[a.getAttribute('id') + ' ' + q[1]] = [parseFloat(e.getAttribute('x')) - t1.box[0] - t1.box[2] / 2, parseFloat(e.getAttribute('y')) - t1.box[1] - t1.box[3] / 2];
    });
  });
  return { box: bb(sm), T: T, ends: ends };
}
function onEdge(R, what) {
  var q = R.box, e = 0.05, wrong = R.T.filter(function (x) {
    var b = x.box, inside = b[0] >= q[0] - e && b[1] >= q[1] - e && b[0] + b[2] <= q[0] + q[2] + e && b[1] + b[3] <= q[1] + q[3] + e;
    return !inside || [Math.abs(b[0] - q[0]), Math.abs(q[0] + q[2] - b[0] - b[2]), Math.abs(b[1] - q[1]), Math.abs(q[1] + q[3] - b[1] - b[3])][x.side] > e;
  });
  ok(what + ': ' + R.T.length + ' terminals inside the submap, each on its side', R.T.length > 0 && !wrong.length, JSON.stringify({ submap: q, wrong: wrong }));
}
function sameEnds(A, Z, what, f) {   // f: the scale the step put on the map (Standard sizes), 1 for a resize
  f = f || 1;
  var off = Object.keys(A.ends).filter(function (k) { var a = A.ends[k], z = Z.ends[k]; return !z || Math.abs(a[0] * f - z[0]) > 0.05 || Math.abs(a[1] * f - z[1]) > 0.05; });
  ok(what + ': the lines at the terminals end where they did on them', !off.length, off.join(', '));
}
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
  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); }); await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' }); await idle(page, 2500);
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : null; }); };
  var settle = async function () { await idle(page, 1200); var a = await now(); for (var i = 0; i < 20; i++) { await idle(page, 500); var c = await now(); if (c === a) return c; a = c; } return a; };
  var was = await page.evaluate(function () { return location.hash; });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', path.join(data, MAP));
  await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was, { polling: 200 });
  await idle(page, 1500); await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
  var t0 = await settle(), R0 = read(t0);
  onEdge(R0, 'as the file has it');
  // 1. Standard sizes on the map's right-click (empty map space)
  var vr = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), found = false;
  for (var gx = 0.05; gx < 1 && !found; gx += 0.15) for (var gy = 0.06; gy < 1 && !found; gy += 0.15) {
    await page.keyboard.press('Escape'); await page.mouse.click(vr[0] + vr[2] * gx, vr[1] + vr[3] * gy, { button: 'right' }); await idle(page, 400);
    found = await page.evaluate(function () { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim() === 'Standard sizes'; }); if (x) x.click(); return !!x; });
  }
  ok('Standard sizes offered on the map\'s right-click', found);
  if (found) {
    var R1 = read(await settle());
    ok('Standard sizes: the submap resized', Math.abs(R1.box[2] - R0.box[2]) > 1, JSON.stringify(R1.box));
    onEdge(R1, 'Standard sizes'); sameEnds(R0, R1, 'Standard sizes', R1.T[0].box[3] / R0.T[0].box[3]);
    await page.keyboard.press(MOD + '+z'); ok('Standard sizes undone, the file back byte for byte', (await settle()) === t0);
  }
  // 2. the submap resized by its bottom right handle: smaller, then larger
  var sub = await page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!g) return null; var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, SUB);
  await page.keyboard.press('Escape'); await page.mouse.click(sub[0] + sub[2] / 2, sub[1] + 4); await idle(page, 600);
  var rb = function () { return page.$$eval('.m2-ed-handle', function (l) { var rs = l.map(function (h) { var r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); return rs.length ? [Math.max.apply(null, rs.map(function (q) { return q[0]; })), Math.max.apply(null, rs.map(function (q) { return q[1]; }))] : null; }); };
  var drag = async function (P, dx, dy) { await page.mouse.move(P[0], P[1]); await page.mouse.down(); await page.mouse.move(P[0] + dx, P[1] + dy, { steps: 8 }); await page.mouse.up(); return settle(); };
  var P = await rb();
  ok('the submap selected, its handles shown', !!P);
  if (P) {
    var R2 = read(await drag(P, -sub[2] * 0.3, -sub[3] * 0.3));
    ok('dragged smaller: the submap smaller', R2.box[2] < R0.box[2] - 1 && R2.box[3] < R0.box[3] - 1, JSON.stringify(R2.box));
    onEdge(R2, 'smaller by the handle'); sameEnds(R0, R2, 'smaller by the handle');
    var P2 = await rb(), R3 = P2 && read(await drag(P2, sub[2] * 0.6, sub[3] * 0.5));
    ok('dragged larger: the submap larger', !!R3 && R3.box[2] > R2.box[2] + 1, JSON.stringify(R3 && R3.box));
    if (R3) { onEdge(R3, 'larger by the handle'); sameEnds(R0, R3, 'larger by the handle'); }
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('ERROR ' + (e && e.stack || e)); process.exit(1); });
