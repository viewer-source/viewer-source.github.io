// What a paste selects (create.js clipPaste; notes/copy-paste.md, What a paste selects): everything it pasted, what a
// pasted complex, compartment or group holds included, as an area selects them. On a CellDesigner, a GraphML and an
// SBGN-ML map, in Full editing, as a person does it: a complex (a group) clicked alone, Cmd+C, Cmd+V; then
//   1. the paste selects more than the complex: its members too;
//   2. the paste's selection is what it pasted: every node it selects is new in the map's text;
//   3. Cmd+Z then Cmd+Shift+Z: redo selects nothing of its own, the selection as the undo left it (undo and redo keep the
//      selection).
// Before the fix the paste selected the complex alone, and the next undo step selected its members as well.
// Nothing is saved (no token). No script error.
//   node tests/clip-select.js [base address] [--local] --data=<clone of the data repository>   (--local: the working tree's
//   editor and renderers routed in)
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var OM = require('./lib/open-map.js');
var base = args[0] || 'https://viewer-source.github.io/';
var MAPS = ['asthmamap-mast-cell-celldesigner', 'asthmamap-mast-cell-graphml', 'testing-glycolysis-sbgn'];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = editorNow(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); });
  var sel = function () { return page.evaluate(function () { return window.m2EditSel(); }); };
  var key = async function (k) { await page.keyboard.press(k); await settle(page, 1500); };
  for (var m = 0; m < MAPS.length; m++) {
    console.log('-- ' + MAPS[m]);
    var id = await OM.resolve(page, base, MAPS[m]);
    await page.goto('about:blank'); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 60000 });
    await settle(page, 2500);
    for (var z = 0; z < 3; z++) { await page.click('button:text-is("+")'); await settle(page, 300); }   // closer, so a complex's members leave room to click it
    // complexes in sight holding two or more nodes, with points in each on none of them, its edge first (a GraphML group
    // is taken by its border, a click on its empty inside selects nothing); the first point whose click selects one node
    var cands = await page.evaluate(function () {
      var view = document.getElementById('m2-view').getBoundingClientRect(), out = [];
      var all = Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n]'), function (g) { return g.getBoundingClientRect(); });
      var fits = function (r, o) { return o !== r && o.left >= r.left - 0.5 && o.right <= r.right + 0.5 && o.top >= r.top - 0.5 && o.bottom <= r.bottom + 0.5 && o.width < r.width; };
      for (var i = 0; i < all.length && out.length < 12; i++) {
        var r = all[i];
        if (r.width < 30 || r.width > 500 || r.left < view.left + 20 || r.right > view.right - 20 || r.top < view.top + 80 || r.bottom > view.bottom - 20) continue;
        var inn = all.filter(function (o) { return fits(r, o); });
        if (inn.length < 2) continue;
        var free = function (x, y) { var e = document.elementFromPoint(x, y); return !inn.some(function (o) { return x > o.left - 3 && x < o.right + 3 && y > o.top - 3 && y < o.bottom + 3; }) && e && e.closest('#m2-view'); };
        var pts = [[r.left + r.width / 2, r.top + 1.5], [r.left + 1.5, r.top + r.height / 2], [r.left + r.width / 2, r.bottom - 1.5]];
        for (var y = r.top + 4; y < r.bottom - 3 && pts.length < 6; y += 2) for (var x = r.left + 4; x < r.right - 3; x += 2) if (free(x, y)) { pts.push([x, y]); break; }
        pts.filter(function (q) { return free(q[0], q[1]); }).slice(0, 3).forEach(function (q) { out.push([q[0], q[1], inn.length]); });
      }
      return out;
    });
    var at = null;
    for (var c = 0; c < cands.length && !at; c++) {
      await page.keyboard.press('Escape'); await page.mouse.click(cands[c][0], cands[c][1]); await settle(page, 400);
      if ((await sel()).length === 1) at = cands[c];
    }
    ok('a complex in sight with members, clicked where none of them is', !!at, cands.length + ' points tried');
    if (!at) continue;
    var s0 = await sel();
    ok('the click selects the complex alone', s0.length === 1, JSON.stringify(s0));
    var idsNow = function () { return page.evaluate(function () { var t = window.m2EditNow().ed, o = {}, re = /\sid="([^"]+)"/g, m; while ((m = re.exec(t))) o[m[1]] = 1; return o; }); };
    var ids0 = await idsNow();
    await key('Control+c');
    await key('Control+v');
    var s1 = await sel();
    ok('the paste selects only what it pasted: every node new in the map', s1.length > 0 && s1.every(function (id) { return !ids0[id]; }), JSON.stringify(s1.filter(function (id) { return ids0[id]; })));
    ok('Cmd+V: the paste selects the complex and its members (' + s1.length + ' nodes)', s1.length > 1 && s1.length >= at[2] + 1, JSON.stringify(s1));
    await key('Control+z');
    var sU = await sel();
    await key('Control+Shift+z');
    var s2 = await sel();
    ok('redo selects nothing of its own: the selection as the undo left it', JSON.stringify(sU) === JSON.stringify(s2), JSON.stringify([sU, s2]));
    await key('Control+z');
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
