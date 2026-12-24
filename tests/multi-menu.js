// The right-click menu over a node among several selected, on an SBGN-ML and a CellDesigner map: Change identity retypes
// every selected node it fits, in one undo step; the items that type in place or place something at the pointer (Edit
// label, Add state variable, Add unit of information, Make multimer or its way back, Set image) are not offered; Delete, Cut and Copy
// stay. Over one node alone the menu is as before. Full editing, nothing saved.
//   node tests/multi-menu.js [base address] [--local]
require('./lib/side-left.js'); require('./lib/show-hidden.js');
var { chromium } = require('playwright'), settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), editorNow = require('./editor-now.js'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/';
var CASES = [
  { map: 'test-glycogen-muscle-sbgn', a: 'n0__n8', b: 'n0__n4', pick: 'Simple chemical', want: /^simple chemical( multimer)?$/ },
  { map: 'test-glycolysis-celldesigner', a: 'sa_n6', b: 'sa_n23', pick: 'Simple molecule', want: /^SIMPLE_MOLECULE$/ }];
var GONE = ['Set image', 'Edit label', 'Add state variable', 'Add structural state', 'Add unit of information', 'Make multimer', 'Make macromolecule', 'Make monomer'];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  for (var C of CASES) {
    var page = await b.newPage({ viewport: { width: 1600, height: 1000 } });
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
    if (local) { var ed = editorNow(path.join(__dirname, '..')); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
    await OM.byAddress(page, base, C.map); await settle(page, 2000);
    await page.click('.m2-ri[data-win="edit"]'); await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 2000);
    var ctr = function (n) { return page.evaluate(function (n) { var r = document.querySelector('#m2-img [data-n="' + n + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, n); };
    var txt = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
    var kinds = function () { return page.evaluate(function (ids) { var d = new DOMParser().parseFromString(window.m2EditNow().text, 'application/xml'); return ids.map(function (i) {
      var g = d.querySelector('[id="' + i + '"]'); if (!g) return 'gone';
      if (g.tagName === 'glyph') return g.getAttribute('class');
      var s = d.querySelector('species[id="' + g.getAttribute('species') + '"]'), c = s && s.getElementsByTagName('celldesigner:class')[0]; return c ? c.textContent : '?'; }); }, [C.a, C.b]); };
    var menu = async function (P) { await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 300); return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }); };
    var has = function (items, name) { return items.some(function (t) { return t.indexOf(name) === 0; }); };
    var A = await ctr(C.a), B = await ctr(C.b), t0 = await txt(), k0 = await kinds();
    await page.mouse.click(B[0], B[1]); await settle(page, 300);
    var one = await menu(B);
    ok(C.map + ': one node selected: Edit label and Change identity offered', has(one, 'Edit label') && has(one, 'Change identity'), one.join(' / '));
    await page.keyboard.press('Escape'); await settle(page, 200);
    await page.mouse.click(A[0], A[1]); await settle(page, 300); await page.keyboard.down('Shift'); await page.mouse.click(B[0], B[1]); await page.keyboard.up('Shift'); await settle(page, 300);
    var two = await menu(B);
    ok(C.map + ': two selected: Delete, Cut, Copy and Change identity offered', ['Delete', 'Cut', 'Copy', 'Change identity'].every(function (n) { return has(two, n); }), two.join(' / '));
    ok(C.map + ': two selected: nothing placed or typed for the one clicked (' + GONE.join(', ') + ')', !GONE.some(function (n) { return has(two, n); }), two.join(' / '));
    await page.click('.m2-cx button:text-matches("^Change identity")'); await settle(page, 400);
    var subs = await page.$$('.m2-cx button'), hit = null;
    for (var s of subs) if ((await s.textContent()).trim() === C.pick) hit = s;
    ok(C.map + ': ' + C.pick + ' in Change identity', !!hit);
    if (hit) await hit.click(); await settle(page, 1500);
    var k1 = await kinds();
    ok(C.map + ': both retyped to ' + C.pick, k1.every(function (k) { return C.want.test(k); }), k0.join(', ') + ' -> ' + k1.join(', '));
    await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.keyboard.press('Meta+z'); await settle(page, 1500);
    ok(C.map + ': one undo takes both back', (await txt()) === t0, (await kinds()).join(', '));
    await page.close();
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
