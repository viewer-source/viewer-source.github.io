// The list's arrow keys in edit mode, as in view mode: with nothing selected on the map, down and up step to the next
// and the previous map in the list, editing going on there; with a glyph selected they move it and the map stays;
// Shift with nothing selected does nothing. On a GraphML, a CellDesigner and an SBGN-ML map, no token.
//   node tests/edit-list-keys.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor routed in
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var MAPS = ['test-glycolysis-graphml', 'test-glycolysis-celldesigner', 'testing-glycolysis-sbgn'];
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var ed = local ? require('./editor-now.js')(here) : null;
  for (var ref of MAPS) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    var hash = function () { return page.evaluate(function () { var r = document.querySelector('#m2-list .m2-map.m2-on'); return r ? r.getAttribute('data-id') : decodeURIComponent(location.hash.slice(1)); }); };   // the map shown, by its row's key in the list (its ID), as the editor names it
    var editingId = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n && document.querySelector('.m2').classList.contains('m2-editing') ? n.id : null; }); };
    var text = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : ''; }); };
    var press = async function (k) { await page.keyboard.press(k); await settle(page, 1500); };
    var id = await OM.resolve(page, base, ref), s = await OM.byAddress(page, base, id), name = s.format || ref;
    id = s.id;   // the map by its key in the list from here on
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached' }); await settle(page, 2500);

    // view mode, the baseline
    await press('ArrowDown');
    var v1 = await hash();
    ok(name + ': view, down steps to another map', v1 !== id, id + ' -> ' + v1);
    await press('ArrowUp');
    ok(name + ': view, up steps back', (await hash()) === id);

    // edit mode, nothing selected
    await page.keyboard.press('e');
    await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, id).catch(function () {});
    ok(name + ': editing', (await editingId()) === id);
    await press('Shift+ArrowDown');
    ok(name + ': edit, Shift+down with nothing selected stays', (await hash()) === id);
    await press('ArrowDown');
    var e1 = await hash();
    ok(name + ': edit, down steps to the same map as in view', e1 === v1, id + ' -> ' + e1);
    await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, e1, { timeout: 30000 }).catch(function () {});
    ok(name + ': edit, editing goes on on that map', (await editingId()) === e1, String(await editingId()));
    await press('ArrowUp');
    ok(name + ': edit, up steps back', (await hash()) === id);
    await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, id, { timeout: 30000 }).catch(function () {});
    ok(name + ': edit, editing back on the first map', (await editingId()) === id);

    // edit mode, a glyph selected: the arrows move it, the map stays
    var c = await page.$$eval('#m2-img [data-n]', function (l) { for (var g of l) { var r = g.getBoundingClientRect(); if (r.width > 20 && r.width < 200 && r.left > 350 && r.top > 120 && r.right < 1350 && r.bottom < 850) return [r.left + r.width / 2, r.top + r.height / 2]; } return null; });
    if (!c) { ok(name + ': a glyph to select', false); await ctx.close(); continue; }
    await page.mouse.click(c[0], c[1]); await settle(page, 500);
    var t0 = await text();
    await press('ArrowDown');
    ok(name + ': edit, down with a glyph selected keeps the map', (await hash()) === id);
    ok(name + ': edit, down with a glyph selected moves it', (await text()) !== t0);
    await press('Escape');
    await press('ArrowDown');
    ok(name + ': edit, after Esc down steps to another map again', (await hash()) === v1);
    ok(name + ': no script error', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
