// Standard sizes on the map's right-click (empty map space, SBGN-ML maps in Full editing), in the browser on maps added
// as a reader adds them (Add map from file): offered after the map's tools, one step; the saved file the whole step of
// lib/standard-sizes.js (sbgn_edit's standardSizes, then the complexes repacked as Repack all complexes does);
// the map in the same place on screen just after (a node's centre on screen kept within 2 px), after Cmd+Z (the file
// back byte for byte) and after Cmd+Shift+Z (the step's file byte for byte); on IFN regulation (already at the protein
// scale) its genes 40 high, names 14 and AND's letters 10 in the saved file, and the boxes that now overlap counted in
// one note (Plant central metabolism, its chemicals grown to fit their names), else nothing said; not offered on a GraphML map (its nodes are not resized in the editor); a CellDesigner map has its own, at CellDesigner's sizes (tests/cd-standard-sizes.js).
// ERK U0126 lands in negative places (f 0.762): the drawing shifts it out in the same step, and the map stays in place on
// screen through the step, its undo and its redo (the zoom's centre taken before that shift).
//   node tests/standard-sizes-live.js <the site's data folder> [base address] [--local]   (--local: this tree's editor and renderers)
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var data = args[0], base = args[1] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..'), bad = 0;
if (!data) { console.log('usage: node tests/standard-sizes-live.js <the site\'s data folder> [base] [--local]'); process.exit(2); }
// b is a with every number the same, or moved by one of at most two amounts (the shift's x and y), to the editor's
// rounding and spacing: the file of a step the drawing shifted out of negative places
var shiftedOnly = function (a, b) {
  var re = /(-?\d+(?:\.\d+)?(?:e-?\d+)?)/, ta = a.split(re), tb = b.split(re), by = [], moved = 0;
  if (ta.length !== tb.length) return false;
  for (var i = 0; i < ta.length; i++) {
    if (i % 2 === 0) { if (ta[i].replace(/\s+/g, '') !== tb[i].replace(/\s+/g, '')) return false; continue; }   // a moved line written in the editor's own spacing
    var d = parseFloat(tb[i]) - parseFloat(ta[i]);
    if (Math.abs(d) < 0.002) continue;
    var k = by.filter(function (x) { return Math.abs(x - d) < 0.002; })[0];
    if (k == null) { if (by.length === 2) return false; by.push(d); }
    moved++;
  }
  return moved > 0;
};
var ok = function (w, v, m) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var MOD = process.platform === 'darwin' ? 'Meta' : 'Control', ITEM = 'Standard sizes';
var STD = require('./lib/standard-sizes.js'), DP = require('@xmldom/xmldom').DOMParser;
var SB = ['maps/sample-erk-u0126-pd.sbgn', 'maps/sample-glycolysis.sbgn', 'maps/sample-camkii-af.sbgn', 'maps/sample-ifn-regulation-lines-2.sbgn', 'maps/sample-plant-central-metabolism.sbgn'], NOT = ['maps/acly-graphml.graphml'];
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
  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(function () { localStorage.clear(); }); await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' }); await idle(page, 2500);
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? [n.text, n.ed] : null; }); };
  var settle = async function () { await idle(page, 1200); var a = await now(); for (var i = 0; i < 20; i++) { await idle(page, 500); var c = await now(); if (c[0] === a[0] && c[1] === a[1]) return c; a = c; } return a; };
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await idle(page, 400);
    return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim(); }); }); };
  var open = async function (m) {
    var was = await page.evaluate(function () { return location.hash; });
    if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="list"]'); await idle(page, 1200); }
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', path.join(data, m));
    await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was, { polling: 200 });
    await idle(page, 1500); await page.keyboard.press('e');
    await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
    var vr = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), spots = [];
    for (var gx = 0.05; gx < 1; gx += 0.15) for (var gy = 0.06; gy < 1; gy += 0.15) spots.push([vr[0] + vr[2] * gx, vr[1] + vr[3] * gy]);
    for (var p of spots) { var L = await menuAt(p); if (L.some(function (x) { return x.indexOf('Snap map to grid') === 0; })) return L; }
    return null;
  };
  var seen = function (id) { return page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!g) return null; var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var same = function (a, c) { return !!a && !!c && a.every(function (v, j) { return Math.abs(v - c[j]) <= 2; }); };
  var said = function () { return page.evaluate(function () { return window.m2Messages ? window.m2Messages.list().slice(-3).map(function (e) { return e.text; }).join(' | ') : ''; }); };
  for (var m of SB) {
    var name = path.basename(m);
    if (!fs.existsSync(path.join(data, m))) { console.log('skip  ' + name + ' (not in the data folder)'); continue; }
    var L = await open(m);
    if (!L) { ok(name + ': empty map space found for the right-click', false); continue; }
    var at = L.indexOf(ITEM);
    ok(name + ': ' + ITEM + ' offered, after the map\'s tools', at > L.indexOf('Snap to grid') && at > L.indexOf('Repack all complexes'), L.join(' | '));
    if (at < 0) continue;
    var t0 = await settle(), want = STD.standard(t0[0]), said0 = await said();
    var node = await page.evaluate(function () {   // a node well inside the view, its box measured before and after
      var v = document.getElementById('m2-view').getBoundingClientRect(), best = null;
      Array.prototype.forEach.call(document.querySelectorAll('#m2-img [data-n]'), function (g) { var r = g.getBoundingClientRect(); if (r.width > 20 && r.left > v.left + 60 && r.top > v.top + 60 && r.right < v.right - 60 && r.bottom < v.bottom - 60 && !best) best = g.getAttribute('data-n'); });
      return best; });
    var s0 = node && await seen(node);
    await page.evaluate(function (w) { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim() === w; }); x.click(); }, ITEM);
    var t1 = await settle(), s1 = node && await seen(node);
    var neg = /<bbox x="-|<bbox x="[^"]*" y="-/.test(want.text);   // the step lands in negative places: the drawing shifts it out, in the same step
    ok(name + ': the saved file is the whole step of the file (f ' + want.f.toFixed(3) + (want.packed ? ', repacked' : '') + (neg ? ', shifted out of negative places' : '') + ')', neg ? shiftedOnly(want.text, t1[0]) : t1[0] === want.text);
    var notes = await said();
    if (/ifn-regulation/.test(name)) {
      var Z = new DP().parseFromString(t1[0], 'application/xml'), gl = Array.prototype.slice.call(Z.getElementsByTagName('glyph')), fz = {};
      Array.prototype.forEach.call(Z.getElementsByTagName('*'), function (e) { if (e.localName !== 'style') return; var g = e.getElementsByTagName('*')[0], ids = (e.getAttribute('idList') || '').split(/\s+/); if (g && g.getAttribute('font-size')) ids.forEach(function (i) { fz[i] = [g.getAttribute('font-size'), g.getAttribute('font-weight')]; }); });
      var genes = gl.filter(function (g) { return g.getAttribute('class') === 'nucleic acid feature'; }), and = gl.filter(function (g) { return g.getAttribute('class') === 'and'; });
      ok(name + ': f 1, its genes 40 high with names 14', want.f === 1 && genes.length > 0 && genes.every(function (g) { return g.getElementsByTagName('bbox')[0].getAttribute('h') === '40' && fz[g.getAttribute('id')] && fz[g.getAttribute('id')][0] === '14'; }), genes.map(function (g) { return g.getElementsByTagName('bbox')[0].getAttribute('h'); }).join(','));
      ok(name + ': AND\'s letters 10 plain', and.length > 0 && and.every(function (g) { var q = fz[g.getAttribute('id')]; return q && q[0] === '10' && q[1] !== 'bold'; }));
    }
    console.log('      said: ' + (notes === said0 ? '(nothing new)' : notes));
    if (/plant-central/.test(name)) ok(name + ': the boxes that now overlap counted in a note', /^\d+ boxes now overlap\.$/.test(notes.split(' | ').pop()), notes);   // its chemicals grown to fit their names reach their neighbours
    ok(name + ': only an overlap note said, if anything', notes === said0 || /^\d+ boxes now overlap\.$/.test(notes.split(' | ').pop()), notes);
    ok(name + ': the map in the same place on screen just after (' + node + '\'s centre)', same(s0, s1), JSON.stringify([s0, s1]));
    await page.keyboard.press(MOD + '+z'); var t2 = await settle(), s2 = node && await seen(node);
    ok(name + ': undone, the file back byte for byte', t2[0] === t0[0] && t2[1] === t0[1]);
    ok(name + ': and the map the same on screen', same(s0, s2), JSON.stringify([s0, s2]));
    await page.keyboard.press(MOD + '+Shift+z'); var t3 = await settle(), s3 = node && await seen(node);
    ok(name + ': redone, the step\'s file byte for byte', t3[0] === t1[0] && t3[1] === t1[1], t3[0] === t1[0] ? 'editor form differs' : 'saved form differs');
    ok(name + ': and the map the same on screen', same(s0, s3), JSON.stringify([s0, s3]));
    var last = await said();
    ok(name + ': nothing said wrong', !/Not changed|Not done|Not drawn/.test(last), last);
  }
  for (var m2 of NOT) {
    if (!fs.existsSync(path.join(data, m2))) { console.log('skip  ' + path.basename(m2) + ' (not in the data folder)'); continue; }
    var L2 = await open(m2);
    ok(path.basename(m2) + ': ' + ITEM + ' not offered', !!L2 && L2.indexOf(ITEM) < 0, L2 ? L2.join(' | ') : 'no empty space found');
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('ERROR ' + (e && e.stack || e)); process.exit(1); });
