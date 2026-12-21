// Reversible on several reactions at once, on the live page. SBGN-ML (Glycolysis): two processes selected with Shift,
// Properties shows Reversible after their shared rows, unticked; ticked, both reversible in the file and the box ticked,
// both still selected; one undo gives the file back. One made reversible alone, then both selected: the box neither
// ticked nor empty (mixed); clicked, both reversible. Right-click on one of them: Make irreversible turns both, one undo
// step. A process and a molecule selected: no Reversible. CellDesigner (ACLY): two reactions selected by their main
// lines, the same tick box both ways and its undo; the right-click of one main line turns both. No script error.
//   node tests/reversible-many.js [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js'), OM = require('./lib/open-map.js');   // ACLY from the test set (kept-for-tests), added as a person adds a file
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { DOMParser } = require('@xmldom/xmldom');
var local = process.argv[2];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var esc = async function () { for (var n = 0; n < 3; n++) { await page.keyboard.press('Escape'); await settle(page, 60); } };
  var box = function () { return page.evaluate(function () { var f = document.getElementById('m2-ed-rev'), t = f && f.closest('table'); return f && t && !t.hidden && f.offsetParent ? (f.indeterminate ? 'mixed' : f.checked) : null; }); };
  var undo = async function () { await page.keyboard.press('Control+z'); await settle(page, 900); };
  var menuPick = async function (xy, label) {
    await page.mouse.click(xy[0], xy[1], { button: 'right' }); await settle(page, 300);
    var items = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); });
    if (items.indexOf(label) >= 0) { await page.click('.m2-cx button:text-is("' + label + '")'); await settle(page, 1000); }
    else await esc();
    return items;
  };
  var open = async function (url) {
    await page.goto(await OM.url(page, url), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 2500);
    if (!(await page.$('#m2-editwin [data-make]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin [data-make]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  };

  // SBGN-ML
  await open('https://viewer-source.github.io/#test-glycolysis-sbgn');
  var t0 = await now();
  var arcs = function (t, pid) {   // [consumptions, productions] of the process, by its own ends (the process or its ports)
    var d = new DOMParser({ onError: function () {} }).parseFromString(t, 'application/xml'), g = Array.prototype.filter.call(d.getElementsByTagName('glyph'), function (x) { return x.getAttribute('id') === pid; })[0];
    var mine = [pid].concat(Array.prototype.map.call(g ? g.getElementsByTagName('port') : [], function (q) { return q.getAttribute('id'); }));
    var a = Array.prototype.slice.call(d.getElementsByTagName('arc'));
    return [a.filter(function (x) { return x.getAttribute('class') === 'consumption' && mine.indexOf(x.getAttribute('target')) >= 0; }).length,
            a.filter(function (x) { return x.getAttribute('class') === 'production' && mine.indexOf(x.getAttribute('source')) >= 0; }).length];
  };
  var sbFile = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var f0 = await sbFile();
  var cands = await page.evaluate(function (t) {   // processes and a molecule in view, by their middles on screen
    var d = new DOMParser().parseFromString(t, 'application/xml'), mid = function (id) { var e = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!e) return null; var r = e.getBoundingClientRect(); return r.left > 330 && r.right < 1380 && r.top > 90 && r.bottom < 870 ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
    var gl = Array.prototype.slice.call(d.getElementsByTagName('glyph'));
    return { procs: gl.filter(function (g) { return g.getAttribute('class') === 'process'; }).map(function (g) { return [g.getAttribute('id'), mid(g.getAttribute('id'))]; }).filter(function (q) { return q[1]; }),
             mol: gl.filter(function (g) { return g.getAttribute('class') === 'simple chemical'; }).map(function (g) { return [g.getAttribute('id'), mid(g.getAttribute('id'))]; }).filter(function (q) { return q[1]; })[0] };
  }, f0);
  var P = cands.procs.filter(function (q) { return arcs(f0, q[0])[0] > 0; }).slice(0, 2);
  ok('two irreversible processes in view', P.length === 2, JSON.stringify(cands.procs.map(function (q) { return q[0]; })));
  if (P.length === 2) {
    var sel2 = async function () { await esc(); await page.mouse.click(P[0][1][0], P[0][1][1]); await page.keyboard.down('Shift'); await page.mouse.click(P[1][1][0], P[1][1][1]); await page.keyboard.up('Shift'); await settle(page, 500); };
    var revOf = async function () { var f = await sbFile(); return P.map(function (q) { return arcs(f, q[0])[0] === 0; }); };
    await sel2();
    ok('SBGN-ML: two processes selected', JSON.stringify(await page.evaluate(function () { return window.m2EditSel(); })) === JSON.stringify(P.map(function (q) { return q[0]; }).sort()));
    ok('SBGN-ML: Reversible shown, unticked', (await box()) === false, await box());
    await page.click('#m2-ed-rev'); await settle(page, 1000);
    ok('SBGN-ML: ticked: both reversible, box ticked', JSON.stringify(await revOf()) === '[true,true]' && (await box()) === true, JSON.stringify(await revOf()) + ' ' + (await box()));
    ok('SBGN-ML: both still selected', (await page.evaluate(function () { return window.m2EditSel().length; })) === 2);
    await undo();
    ok('SBGN-ML: one undo: the file as it was', (await now()) === t0);
    // one reversible alone, then both: mixed
    await esc(); await page.mouse.click(P[0][1][0], P[0][1][1]); await settle(page, 400);
    await page.click('#m2-ed-rev'); await settle(page, 1000);
    await sel2();
    ok('SBGN-ML: one reversible, one not: the box mixed', (await box()) === 'mixed', await box());
    await page.click('#m2-ed-rev'); await settle(page, 1000);
    ok('SBGN-ML: mixed clicked: both reversible', JSON.stringify(await revOf()) === '[true,true]' && (await box()) === true, JSON.stringify(await revOf()));
    var items = await menuPick(P[1][1], 'Make irreversible');
    ok('SBGN-ML: right-click on one of them, Make irreversible: both irreversible', JSON.stringify(await revOf()) === '[false,false]', items.join('|') + ' ' + JSON.stringify(await revOf()));
    await undo();
    ok('SBGN-ML: one undo: both reversible again', JSON.stringify(await revOf()) === '[true,true]');
    await undo(); await undo();
    ok('SBGN-ML: back to the file as it was', (await now()) === t0);
    if (cands.mol) {
      await esc(); await page.mouse.click(P[0][1][0], P[0][1][1]); await page.keyboard.down('Shift'); await page.mouse.click(cands.mol[1][0], cands.mol[1][1]); await page.keyboard.up('Shift'); await settle(page, 500);
      ok('SBGN-ML: a process and a molecule: no Reversible', (await box()) === null, await box());
    }
  }

  // CellDesigner
  await open('https://viewer-source.github.io/#test-acly-celldesigner');
  var c0 = await now();
  var lineAt = function (id) { return page.evaluate(function (id) {
    var all = []; document.querySelectorAll('#m2-img [data-e="' + id + '"]').forEach(function (g) { all.push(g); g.querySelectorAll('*').forEach(function (c) { all.push(c); }); });
    var q = all.filter(function (x) { return x.getTotalLength; }).sort(function (u, v) { return v.getTotalLength() - u.getTotalLength(); })[0]; if (!q) return null;
    var pt = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM(), x = m.a * pt.x + m.c * pt.y + m.e, y = m.b * pt.x + m.d * pt.y + m.f;
    return x > 330 && x < 1380 && y > 90 && y < 870 ? [x, y] : null; }, id); };
  var mains = (await page.$$eval('#m2-img [data-e]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-e'); }))); })).filter(function (e) { return /\|a$/.test(e); });
  var rxRev = function (t, rid) { var m = new RegExp('<reaction [^>]*id="' + rid + '"[^>]*>').exec(t); return !!m && !/reversible="false"/.test(m[0]); };
  var R = [];
  for (var e of mains) { var xy = await lineAt(e); if (xy && !rxRev(c0, e.split('|')[0]) && R.length < 2) R.push([e.split('|')[0], xy]); }
  ok('CellDesigner: two irreversible reactions in view', R.length === 2, mains.join(' '));
  if (R.length === 2) {
    var cdSel = async function () { await esc(); await page.mouse.click(10, 880); await page.mouse.click(R[0][1][0], R[0][1][1]); await page.keyboard.down('Shift'); await page.mouse.click(R[1][1][0], R[1][1][1]); await page.keyboard.up('Shift'); await settle(page, 500); };
    var cdRev = async function () { var t = await now(); return R.map(function (q) { return rxRev(t, q[0]); }); };
    await cdSel();
    ok('CellDesigner: two reactions: Reversible shown, unticked', (await box()) === false, await box());
    await page.click('#m2-ed-rev'); await settle(page, 1000);
    ok('CellDesigner: ticked: both reversible', JSON.stringify(await cdRev()) === '[true,true]', JSON.stringify(await cdRev()));
    await cdSel();
    ok('CellDesigner: both selected again: ticked', (await box()) === true, await box());
    var it2 = await menuPick(R[1][1], 'Make irreversible');
    ok('CellDesigner: right-click on one main line, Make irreversible: both irreversible', JSON.stringify(await cdRev()) === '[false,false]', it2.join('|') + ' ' + JSON.stringify(await cdRev()));
    await undo();
    ok('CellDesigner: one undo: both reversible', JSON.stringify(await cdRev()) === '[true,true]');
    await undo();
    ok('CellDesigner: a second undo: the file as it was', (await now()) === c0);
  }
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
