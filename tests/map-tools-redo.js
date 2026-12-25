// The map-wide tools of the right-click on empty map space (Snap map to grid, Repack all complexes, Remove all bend
// points), each undone and redone by the keys on maps added as a reader adds them (Add map from file): Cmd+Z gives the
// file back byte for byte, Cmd+Shift+Z the step's file byte for byte, in the form saved (the file form: turned
// processes level) and in the editor's own (turned). Maps: a CellDesigner map whose square holds read a snapped bend
// point into the hold the second time (covid-renin-angiotensin: a redo wrote another file than the step; the editor now
// makes each file it draws its base), a demo CellDesigner map with the same fault (glycogen liver), circles
// with turned processes and modifiers (SBGN-ML), a GraphML map and a map with hidden copies. Then Turn process with a
// catalysis at its process's centre (part 2, --only=turn). Part 3 (--only=move): nodes moved by the arrow keys. Part 4
// (--only=texts): Snap map to grid puts a CellDesigner free text's and background image's top left on the grid in the same step.
//   node tests/map-tools-redo.js <the site's data folder> [base address] [--local] [--only=<part of a map's name>]   (--local: this tree's editor and renderers)
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, only = (args.filter(function (a) { return a.indexOf('--only=') === 0; })[0] || '').slice(7);
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var data = args[0], base = args[1] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..'), bad = 0;
if (!data) { console.log('usage: node tests/map-tools-redo.js <the site\'s data folder> [base] [--local]'); process.exit(2); }
var ok = function (w, v, m) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
var forge = require('./lib/forge.js');   // a map the editor's test files keep read there with --forge=<their folder>, else from the data clone
var MAPS = ['test-maps/celldesigner-pdf/covid-renin-angiotensin-v01.xml', 'examples/maps/glycogen-liver-celldesigner.xml', 'maps/circle-folate-cycle.sbgn',
  'maps/proposal-urea-cycle.sbgn', 'maps/ureacycle-graphml.graphml', 'test-maps/kept-for-tests/hidden-lines-on-back-copy-sbgn.sbgn'];
var TOOLS = ['Snap map to grid', 'Repack all complexes', 'Remove all bend points'];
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
  for (var m of MAPS) {
    var f = forge(data, m), name = path.basename(m);
    if (only && name.indexOf(only) < 0) continue;
    if (!fs.existsSync(f)) { console.log('skip  ' + name + ' (not in the data folder)'); continue; }
    var was = await page.evaluate(function () { return location.hash; });
    if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="list"]'); await idle(page, 1200); }
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', f);
    await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was, { polling: 200 });
    await idle(page, 1500); await page.keyboard.press('e');
    await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
    var vr = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    var spots = []; for (var gx = 0.05; gx < 1; gx += 0.15) for (var gy = 0.06; gy < 1; gy += 0.15) spots.push([vr[0] + vr[2] * gx, vr[1] + vr[3] * gy]);
    for (var tool of TOOLS) {
      var t0 = await settle(), L = null, P = null;
      for (var p of spots) { var mm = await menuAt(p); if (mm.some(function (x) { return x.indexOf('Snap map to grid') === 0; })) { L = mm; P = p; break; } }
      if (!L) { ok(name + ': empty map space found for the right-click', false); break; }
      if (!L.some(function (x) { return x.indexOf(tool) === 0; })) { await page.keyboard.press('Escape'); console.log('skip  ' + name + ': ' + tool + ' (not offered here)'); continue; }
      await page.evaluate(function (w) { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim().indexOf(w) === 0; }); x.click(); }, tool);
      var t1 = await settle();
      var said = await page.evaluate(function () { return window.m2Messages ? window.m2Messages.list().slice(-3).map(function (e) { return e.text; }).join(' | ') : ''; });
      ok(name + ': ' + tool + ': no Not done or Not drawn said', !/Not done|Not drawn/.test(said), said);
      if (t1[0] === t0[0] && t1[1] === t0[1]) { ok(name + ': ' + tool + ' changed the map', !(/\.xml$/.test(name) && tool === 'Snap map to grid')); continue; }
      await page.keyboard.press(MOD + '+z'); var t2 = await settle();
      if (process.env.DUMP) [['t0', t0], ['t1', t1], ['t2', t2]].forEach(function (q) { fs.writeFileSync(path.join(process.env.DUMP, name + '.' + tool.split(' ')[0] + '.' + q[0]), q[1][0]); fs.writeFileSync(path.join(process.env.DUMP, name + '.' + tool.split(' ')[0] + '.' + q[0] + '.ed'), q[1][1]); });
      ok(name + ': ' + tool + ' undone, the file back byte for byte (saved and editor forms)', t2[0] === t0[0] && t2[1] === t0[1]);
      await page.keyboard.press(MOD + '+Shift+z'); var t3 = await settle();
      ok(name + ': ' + tool + ' redone, the step\'s file byte for byte (saved and editor forms)', t3[0] === t1[0] && t3[1] === t1[1], t3[0] === t1[0] ? 'editor form differs' : 'saved form differs');
      await page.keyboard.press(MOD + '+z'); var t4 = await settle();
      ok(name + ': ' + tool + ' undone again, back byte for byte', t4[0] === t0[0] && t4[1] === t0[1]);
    }
  }
  // 2. Turn process on a GraphML process whose catalysis is aimed at its centre (tx, ty 0): four turns give the file
  //    back byte for byte (the fifth against the first), the catalysis still at the centre after each; each turn undone and redone byte for byte; Snap
  //    map to grid on the turned process undone and redone byte for byte
  var gf = path.join(data, 'maps/ureacycle-graphml.graphml');
  if ((!only || 'turn'.indexOf(only) >= 0) && fs.existsSync(gf)) {
    var was2 = await page.evaluate(function () { return location.hash; });
    if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="list"]'); await idle(page, 1200); }
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', gf);
    await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was2, { polling: 200 });
    await idle(page, 1500); await page.keyboard.press('e');
    await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
    var vr2 = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), spots = [];
    for (var hx = 0.05; hx < 1; hx += 0.15) for (var hy = 0.06; hy < 1; hy += 0.15) spots.push([vr2[0] + vr2[2] * hx, vr2[1] + vr2[3] * hy]);
    var at = function () { return page.evaluate(function () {   // [process id, catalysis id, its target port] of the first catalysis at a process
      var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), procs = {};
      Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (/sbgn\.Process/.test(n.innerHTML || new XMLSerializer().serializeToString(n))) procs[n.getAttribute('id')] = 1; });
      var e = Array.prototype.find.call(d.getElementsByTagName('edge'), function (x) { var s = new XMLSerializer().serializeToString(x); return procs[x.getAttribute('target')] && /target="white_circle"/.test(s); });
      if (!e) return null;
      var pa = e.getElementsByTagNameNS('*', 'Path')[0];
      return [e.getAttribute('target'), e.getAttribute('id'), +pa.getAttribute('tx'), +pa.getAttribute('ty')]; }); };
    var setCentre = async function (eid) {   // the catalysis aimed at the centre by Target port X and Y, as typed
      await page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-e="' + id + '"]'); var q = g && (g.getTotalLength ? g : g.querySelector('path,polyline,line')); var b = q.getBoundingClientRect(); window.__c = [b.left + b.width / 2, b.top + b.height / 2]; }, eid);
      var c = await page.evaluate(function () { return window.__c; });
      await page.keyboard.press('Escape'); await page.mouse.click(c[0], c[1]); await idle(page, 600);
      for (var k of ['tx', 'ty']) { await page.fill('#m2-ed-' + k, '0'); await page.press('#m2-ed-' + k, 'Enter'); await idle(page, 1000); }
    };
    var A = await at();
    if (!A) ok('turn: a catalysis at a process found', false);
    else {
      if (A[2] || A[3]) await setCentre(A[1]);
      A = await at(); ok('turn: the catalysis aimed at its process\'s centre', !A[2] && !A[3], A.join(' '));
      var turn = async function () { await page.keyboard.press('Escape');
        var c = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, A[0]);
        await page.mouse.click(c[0], c[1], { button: 'right' }); await idle(page, 400);
        var hit = await page.evaluate(function () { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim().indexOf('Turn process') === 0; }); if (x) x.click(); return !!x; });
        return hit ? settle() : null; };
      var s0 = await settle(), S = [s0], cen = true;
      for (var i = 0; i < 5; i++) { var si = await turn(); if (!si) { ok('turn: Turn process offered on its right-click', false); break; } S.push(si); var Ai = await at(); cen = cen && !!Ai && !Ai[2] && !Ai[3]; }
      if (S.length === 6) {
        ok('turn: the catalysis at the centre after each turn', cen);
        ok('turn: four turns more give the first turn\'s file back byte for byte (saved and editor forms; the first change also moved the map out of negative places)', S[5][0] === S[1][0] && S[5][1] === S[1][1]);
        if (process.env.DUMP) S.forEach(function (q, k) { fs.writeFileSync(path.join(process.env.DUMP, 'turn' + k), q[0]); });
        var allOk = true;
        for (var j = 4; j >= 0; j--) { await page.keyboard.press(MOD + '+z'); var u = await settle(); allOk = allOk && u[0] === S[j][0] && u[1] === S[j][1]; }
        ok('turn: each turn undone byte for byte', allOk);
        allOk = true;
        for (var j2 = 1; j2 <= 5; j2++) { await page.keyboard.press(MOD + '+Shift+z'); var r2 = await settle(); allOk = allOk && r2[0] === S[j2][0] && r2[1] === S[j2][1]; }
        ok('turn: each turn redone byte for byte', allOk);
        await turn(); var t1s = await settle(), L2 = null;
        for (var p2 of spots) { var m2 = await menuAt(p2); if (m2.some(function (x) { return x.indexOf('Snap map to grid') === 0; })) { L2 = p2; break; } }
        ok('turn: empty map space found for Snap map to grid', !!L2);
        if (L2) await page.evaluate(function () { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim().indexOf('Snap map to grid') === 0; }); if (x) x.click(); });
        var sn = await settle(), As = await at();
        ok('turn: Snap map to grid on the turned process keeps the catalysis at the centre', !!As && !As[2] && !As[3], String(As));
        await page.keyboard.press(MOD + '+z'); var su = await settle(); await page.keyboard.press(MOD + '+Shift+z'); var sr2 = await settle();
        ok('turn: that Snap undone and redone byte for byte', su[0] === t1s[0] && su[1] === t1s[1] && sr2[0] === sn[0] && sr2[1] === sn[1]);
      }
    }
  }
  // 3. A node moved by the arrow keys on CellDesigner maps (each node of a few reactions' ends in turn), undone and redone
  //    by the keys: the redo gives the moved file back byte for byte (the file drawn after a change made the base, as after
  //    Snap map to grid), then a second node moved after the first and both undone and redone
  var MOVE = ['examples/maps/glycogen-liver-celldesigner.xml', 'maps/asthmamap-mast-cell-celldesigner.xml', 'test-maps/celldesigner-pdf/covid-renin-angiotensin-v01.xml'];
  for (var mf of MOVE) {
    var f3 = forge(data, mf), n3 = path.basename(mf);
    if (only && 'move'.indexOf(only) < 0) continue;   // by its own name only: a map's name would add the same file twice in a row (part 1 then here), whose address does not change
    if (!fs.existsSync(f3)) { console.log('skip  ' + n3 + ' (not in the data folder)'); continue; }
    var was3 = await page.evaluate(function () { return location.hash; });
    if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="list"]'); await idle(page, 1200); }
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', f3);
    await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was3, { polling: 200 });
    await idle(page, 1500); await page.keyboard.press('e');
    await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
    var ids = await page.evaluate(function () {   // species at a reaction's ends, seen on screen, a few
      var v = document.getElementById('m2-view').getBoundingClientRect(), out = [];
      Array.prototype.forEach.call(document.querySelectorAll('#m2-img [data-n]'), function (g) {
        var id = g.getAttribute('data-n'); if (/\|/.test(id) || out.length >= 6) return;
        var r = g.getBoundingClientRect(); if (r.width < 8 || r.left < v.left + 20 || r.top < v.top + 20 || r.right > v.right - 20 || r.bottom > v.bottom - 20) return;
        out.push(id); });
      return out; });
    var press = async function (id, key, n) { await page.keyboard.press('Escape');
      var c = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id);
      await page.mouse.click(c[0], c[1]); await idle(page, 300);
      for (var k = 0; k < n; k++) { await page.keyboard.press(key); await idle(page, 150); }
      await page.keyboard.press('Escape'); return settle(); };
    var back = async function (target, max) { for (var k = 1; k <= max; k++) { await page.keyboard.press(MOD + '+z'); var u = await settle(); if (u[0] === target[0] && u[1] === target[1]) return k; } return 0; };
    var fwd = async function (n) { var r; for (var k = 0; k < n; k++) { await page.keyboard.press(MOD + '+Shift+z'); r = await settle(); } return r; };
    var bad1 = [], bad2 = [];
    for (var q = 0; q + 1 < ids.length; q += 2) {
      var m0 = await settle(), m1 = await press(ids[q], 'ArrowRight', 3);
      if (m1[0] === m0[0]) { console.log('skip  ' + n3 + ': ' + ids[q] + ' (not moved by the keys)'); continue; }
      var k1 = await back(m0, 6); if (!k1) { bad1.push(ids[q] + ' (undo)'); continue; }
      var r1 = await fwd(k1); if (r1[0] !== m1[0] || r1[1] !== m1[1]) bad1.push(ids[q] + (r1[0] === m1[0] ? ' (editor form)' : ' (saved form)'));
      var m2b = await press(ids[q + 1], 'ArrowDown', 2);
      var k2 = await back(m0, 12); if (!k2) { bad2.push(ids[q + 1] + ' (undo)'); continue; }
      var r2b = await fwd(k2); if (r2b[0] !== m2b[0] || r2b[1] !== m2b[1]) bad2.push(ids[q] + '+' + ids[q + 1] + (r2b[0] === m2b[0] ? ' (editor form)' : ' (saved form)'));
      if (process.env.DUMP && (bad1.length || bad2.length)) { fs.writeFileSync(path.join(process.env.DUMP, n3 + '.move.m1'), m1[0]); fs.writeFileSync(path.join(process.env.DUMP, n3 + '.move.r1'), r1[0]); fs.writeFileSync(path.join(process.env.DUMP, n3 + '.move.m2'), m2b[0]); fs.writeFileSync(path.join(process.env.DUMP, n3 + '.move.r2'), r2b[0]); }
      await back(m0, 12);
    }
    ok(n3 + ': a node moved by the keys, undone and redone, the moved file byte for byte (' + Math.floor(ids.length / 2) + ' nodes)', !bad1.length, bad1.join(', '));
    ok(n3 + ': a second node moved after it, both undone and redone byte for byte', !bad2.length, bad2.join(', '));
  }
  // 4. A CellDesigner map with a free text and a background image off the grid (glycogen liver, both added by cd_make):
  //    Snap map to grid puts both top lefts on the grid of Grid size (8, the map in positive places: no shift), sizes kept,
  //    in one step: undone byte for byte, redone byte for byte
  if (!only || 'texts'.indexOf(only) >= 0) {
    var DP4 = require('@xmldom/xmldom').DOMParser; global.DOMParser = global.DOMParser || DP4;
    var mk = require(path.join(here, 'renderers/converter/cd_make.js')), src4 = path.join(data, 'examples/maps/glycogen-liver-celldesigner.xml');
    if (fs.existsSync(src4)) {
      var t4 = fs.readFileSync(src4, 'utf8');
      t4 = mk.freeText(t4, { words: 'Off the grid', box: [203.3, 107.7, 90, 20], size: 11 }).text;
      t4 = mk.background(t4, 'glyphs/off-grid.png', [37.5, 21.25, 300, 200]).text;
      var f4 = path.join(require('os').tmpdir(), 'snap-texts-celldesigner.xml'); fs.writeFileSync(f4, t4);
      var was4 = await page.evaluate(function () { return location.hash; });
      if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="list"]'); await idle(page, 1200); }
      await page.setInputFiles('input[type=file][accept*=".sbgn"]', f4);
      await page.waitForFunction(function (was) { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '') && location.hash !== was; }, was4, { polling: 200 });
      await idle(page, 1500); await page.keyboard.press('e');
      await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
      var vr4 = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), P4 = null;
      for (var gx4 = 0.05; gx4 < 1 && !P4; gx4 += 0.15) for (var gy4 = 0.06; gy4 < 1 && !P4; gy4 += 0.15) { var p4 = [vr4[0] + vr4[2] * gx4, vr4[1] + vr4[3] * gy4], m4 = await menuAt(p4); if (m4.some(function (x) { return x.indexOf('Snap map to grid') === 0; })) P4 = p4; }
      ok('texts: empty map space found for Snap map to grid', !!P4);
      if (P4) {
        var a4 = await settle();
        await page.evaluate(function () { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim().indexOf('Snap map to grid') === 0; }); x.click(); });
        var b4 = await settle(), ft = mk.freeTexts(b4[0]).filter(function (g) { return g.words === 'Off the grid'; })[0], bg = mk.backgrounds(b4[0]).filter(function (g) { return g && g.name === 'glyphs/off-grid.png'; })[0];
        var onG = function (b) { return !!b && b[0] % 8 === 0 && b[1] % 8 === 0; };
        ok('texts: Snap map to grid puts the free text\'s top left on the grid, its size kept', !!ft && onG(ft.box) && ft.box[2] === 90 && ft.box[3] === 20, ft && ft.box.join(','));
        ok('texts: and the background image\'s, its size kept', !!bg && onG(bg.box) && bg.box[2] === 300 && bg.box[3] === 200, bg && bg.box.join(','));
        await page.keyboard.press(MOD + '+z'); var c4 = await settle();
        ok('texts: one undo gives the file back byte for byte (texts and network in one step)', c4[0] === a4[0] && c4[1] === a4[1]);
        await page.keyboard.press(MOD + '+Shift+z'); var d4 = await settle();
        ok('texts: redo gives the snapped file byte for byte', d4[0] === b4[0] && d4[1] === b4[1]);
        await page.keyboard.press(MOD + '+Shift+z'); await settle();
        var p5 = await menuAt(P4); await page.evaluate(function () { var x = Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (q) { return q.textContent.trim().indexOf('Snap map to grid') === 0; }); if (x) x.click(); });
        var e4 = await settle();
        var same4 = function (a, b) { return JSON.stringify(mk.freeTexts(a).map(function (g) { return g.box; }).concat(mk.backgrounds(a).filter(Boolean).map(function (g) { return g.box; }))) === JSON.stringify(mk.freeTexts(b).map(function (g) { return g.box; }).concat(mk.backgrounds(b).filter(Boolean).map(function (g) { return g.box; }))); };
        ok('texts: Snap map to grid again leaves the texts and backgrounds where they are', same4(e4[0], d4[0]));
      }
    }
  }
  ok('no script errors', !errs.length, errs.join('; '));
  await b.close();
  process.exit(bad ? 1 : 0);
})();
