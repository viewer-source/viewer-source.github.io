// Cut in a map just made from the list (a tutorial's report): a folder's right click, New SBGN-ML map (New
// CellDesigner map), Ctrl+V of a part copied from a sample's copy, with no press on the map: Ctrl+X on what was pasted
// (selected by the paste) takes it from the map, Ctrl+Z brings it back on the map (not the list's undo of New map), and
// after Esc and Ctrl+A, Ctrl+X takes it all again; the new map stays in the list. The making of the map is the list's
// step and its press the list's, so the keys were the list's until the map took them (core.js mapKeys, own.js listKeys).
//   node tests/clip-new-map.js [base address] [--local]   (--local: the working tree's editor routed in)
var { chromium } = require('playwright'), path = require('path');
var settle = require('./lib/settle.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var CASES = [   // the sample copied (its map ID), its folder, the folder's menu item
  { name: 'SBGN-ML', src: 'rcrkbg8v', folder: 'SBGN samples - Website examples', item: 'New SBGN-ML map', part: ['n6', 'n8', 'n16', 'n17', 'n18', 'n19', 'n23', 'n24'] },
  { name: 'CellDesigner', src: 'qye2y2w7', folder: 'CellDesigner samples', item: 'New CellDesigner map' }
];
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var ed = local ? require('./editor-now.js')(here) : null;
  for (var C of CASES) {
    var ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errs = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    var count = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); if (!n) return -1; var s = n.text; return (s.match(/<glyph /g) || []).length + (s.match(/<arc /g) || []).length + (s.match(/<celldesigner:speciesAlias /g) || []).length + (s.match(/<reaction /g) || []).length; }); };
    var press = async function (k) { await page.keyboard.press(k); await settle(page, 1200); };
    var menu = async function (row, item) { await row.click({ button: 'right' }); await page.waitForTimeout(600); await page.locator('.m2-cx button:text-is("' + item + '")').click(); await settle(page, 2500); };
    var rows = function () { return page.locator('#m2-list .m2-map').count(); };
    await page.goto(base, { waitUntil: 'networkidle' }); await settle(page, 2500);
    await menu(page.locator('#m2-list .m2-map[data-id="' + C.src + '"]'), 'Make a copy');
    await page.locator('button[title="Edit (E)"]').click(); await settle(page, 2000);
    var r = await page.locator('#m2-img').boundingBox(); await page.mouse.click(r.x + 3, r.y + 3); await page.waitForTimeout(300);
    if (C.part) {   // the part by Shift and a click on each, as a person picks it
      for (var id of C.part) {
        var at = await page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var q = g.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
        await page.keyboard.down('Shift'); await page.mouse.click(at[0], at[1]); await page.keyboard.up('Shift'); await page.waitForTimeout(250);
      }
    } else await press('Control+a');
    await press('Control+c');
    await menu(page.locator('#m2-list :text-is("' + C.folder + '")').first(), C.item);
    var n0 = await count(), rows0 = await rows();
    ok(C.name + ': the new map is open for editing, empty', n0 === 0, String(n0));
    await press('Control+v');
    var n1 = await count();
    ok(C.name + ': Ctrl+V pastes', n1 > 0, String(n1));
    await press('Control+x');
    ok(C.name + ': Ctrl+X on the pasted part takes it', (await count()) === 0, String(await count()));
    await press('Control+z');
    ok(C.name + ': Ctrl+Z brings it back on the map', (await count()) === n1, String(await count()));
    await press('Escape'); await press('Control+a'); await press('Control+x');
    ok(C.name + ': after Esc and Ctrl+A, Ctrl+X takes it all', (await count()) === 0, String(await count()));
    ok(C.name + ': the new map is still in the list', (await rows()) === rows0, rows0 + ' -> ' + (await rows()));
    ok(C.name + ': no script error', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
