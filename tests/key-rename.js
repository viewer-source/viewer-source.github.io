// Return or F2 on a selected node opens its name (release review B, 19; yEd's F2): on an SBGN-ML map and a CellDesigner
// map in edit mode, one node clicked, F2 opens the field in place with its name, Escape closes it with the file as it
// was; Return opens it again, a name typed and Return keep it in the file, one undo takes it back. With a line
// selected, or two nodes, the keys open nothing. Nothing is saved (no token). No script error.
//   node tests/key-rename.js [base address] [--local]   (--local: the working tree's editor and converter routed in)
//   SHOTS=<dir>: a picture of the page after F2, into <dir>
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright');
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/';
var MAPS = [['test-glycolysis-sbgn', 'SBGN-ML'], ['inos-pathway', 'CellDesigner']];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var M of MAPS) {
    var p = await b.newPage({ viewport: { width: 1400, height: 900 } }), tag = M[1];
    p.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = require('./editor-now.js')(here);
      await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await p.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    }
    await p.goto(await mapAddr.url(base + '#' + M[0]), { waitUntil: 'load' });
    await p.waitForSelector('#m2-img', { timeout: 30000 }); await settle(p, 2500);
    await p.click('.m2-ri[data-win="edit"]');
    await p.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!document.querySelector('#m2-editwin .m2-ed-palette button'); }, null, { timeout: 90000 }); await settle(p, 2000);
    var text = function () { return p.evaluate(function () { return window.m2EditNow().text; }); };
    var field = function () { return p.evaluate(function () { var f = document.querySelector('input.m2-ed-type'); return f && f.offsetParent ? f.value : null; }); };
    // a named node in view, not a holder: a box of a protein's size, its name drawn inside
    var nodes = await p.evaluate(function () {
      var v = document.getElementById('m2-view').getBoundingClientRect(), e = document.getElementById('m2-editwin').getBoundingClientRect(), right = Math.min(v.right, e.left);
      return [].slice.call(document.querySelectorAll('#m2-img [data-n]')).map(function (g) { var r = g.getBoundingClientRect(), t = (g.textContent || '').trim(); return [g.getAttribute('data-n'), r.left + r.width / 2, r.top + r.height / 2, r.width, r.height, t]; })
        .filter(function (q) { return q[5] && q[3] > 30 && q[3] < 160 && q[4] > 14 && q[4] < 80 && q[1] > v.left + 40 && q[1] < right - 40 && q[2] > v.top + 40 && q[2] < v.bottom - 40; });
    });
    ok(tag + ': two named nodes in view', nodes.length >= 2, nodes.length);
    if (nodes.length < 2) { await p.close(); continue; }
    var n = nodes[0], t0 = await text();
    await p.mouse.click(n[1], n[2]); await settle(p, 600);
    await p.keyboard.press('F2'); await settle(p, 800);
    var f1 = await field();
    ok(tag + ': F2 on a node selected opens its name', f1 != null && f1.length > 0, String(f1));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'key-rename-' + M[0] + '.png') });
    await p.keyboard.press('Escape'); await settle(p, 600);
    ok(tag + ': Escape closes it, the file as it was', (await field()) == null && (await text()) === t0);
    await p.mouse.click(n[1], n[2]); await settle(p, 400);
    if (!(await p.$('rect.m2-ed-handle'))) { await p.mouse.click(n[1], n[2]); await settle(p, 400); }   // a click on the node selected may take it out
    await p.keyboard.press('Enter'); await settle(p, 800);
    ok(tag + ': Return opens it too', (await field()) != null);
    await p.keyboard.press('Control+a'); await p.keyboard.type('RenamedByKey'); await p.keyboard.press('Enter'); await settle(p, 1500);
    var t1 = await text();
    ok(tag + ': the name typed kept in the file', t1 !== t0 && /RenamedByKey/.test(t1));
    await p.keyboard.press('Control+z'); await settle(p, 1500);
    ok(tag + ': one undo takes it back', (await text()) === t0);
    // two nodes selected: nothing opened
    await p.keyboard.press('Escape'); await settle(p, 300);
    await p.mouse.click(n[1], n[2]); await p.keyboard.down('Shift'); await p.mouse.click(nodes[1][1], nodes[1][2]); await p.keyboard.up('Shift'); await settle(p, 500);
    await p.keyboard.press('F2'); await settle(p, 600);
    ok(tag + ': F2 with two nodes selected opens nothing', (await field()) == null);
    await p.close();
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
