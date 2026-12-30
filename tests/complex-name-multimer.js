// A complex built as a person builds one, on a new map of each format (New SBGN-ML map, New CellDesigner map), Full
// editing: an empty complex from the palette, two proteins placed on it (PRKAR1A, PRKACA, named by a double click),
// Name by members, each member made a multimer (SBGN-ML: N:2 typed in the unit that opens), Repack complex:
//   1. after each member's Make multimer, before any Repack: every member as drawn (its second outline and its N:2
//      included) lies inside the complex's outline, and the two members' drawings do not meet (layTool's pack in the
//      same step, packRound in create.js);
//   2. one Cmd+Z after the last Make multimer takes back the complex's packing with it (one undo step);
//   3. after Repack complex the complex's name (PRKAR1A:PRKACA) as drawn lies inside the complex's outline, clear of its
//      cut corners: the complex at least as wide as its name and the packer's margins (layout.js packOne).
// Measured on the drawing (getBBox, map units). Nothing is saved (no token). No script error.
//   node tests/complex-name-multimer.js [base address] [--local]   (--local: the working tree's editor and renderers routed in)
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var NOISE = require('./lib/noise.js');   // what a browser reports that is no fault of the page
var { chromium } = require('playwright'), path = require('path'), fs = require('fs'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/';
var FORMATS = [
  { name: 'SBGN-ML', item: 'New SBGN-ML map', complex: 'complex', protein: 'macromolecule', typed: 'N:2' },
  { name: 'CellDesigner', item: 'New CellDesigner map', complex: 'cd:COMPLEX', protein: 'cd:PROTEIN', typed: null }
];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [], page;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  // the drawing of every node: data-n -> { box: the outline's (the first path, map units), all: the whole group's, text: its own name's }
  var drawn = function () {
    return page.evaluate(function () {
      var o = {};
      Array.prototype.forEach.call(document.querySelectorAll('#m2-img [data-n]'), function (g) {
        var p = g.querySelector('path, rect, polygon'), bb = function (e) { var r = e.getBBox(); return [r.x, r.y, r.x + r.width, r.y + r.height]; };
        var t = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'text' && c.textContent.trim(); }).pop();
        o[g.getAttribute('data-n')] = { box: p ? bb(p) : null, all: bb(g), text: t ? bb(t) : null, name: t ? t.textContent : '' };
      });
      return o;
    });
  };
  var screen = function (n) {   // the screen centre and size of a node's drawing
    return page.evaluate(function (n) { var g = document.querySelector('#m2-img [data-n="' + n + '"]'); if (!g) return null; var r = (g.querySelector('path, rect, polygon') || g).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, n);
  };
  var sign = function (k) { return page.click('#m2-editwin button[data-make="' + k + '"]'); };
  var added = function (before, now) { return Object.keys(now).filter(function (k) { return !(k in before); }); };
  var menuItem = async function (n, item) {   // a right click on node n's drawing, the item chosen; false when not offered
    var C = await screen(n);
    await page.keyboard.press('Escape'); await page.mouse.click(C[0], C[1], { button: 'right' }); await settle(page, 400);
    var bt = await page.$('.m2-cx button:text-is("' + item + '")');
    if (!bt) { await page.keyboard.press('Escape'); return false; }
    await bt.click(); await settle(page, 1800); return true;
  };
  var inside = function (a, c, pad) { return !!a && !!c && a[0] >= c[0] + pad - 0.5 && a[1] >= c[1] - 0.5 && a[2] <= c[2] - pad + 0.5 && a[3] <= c[3] + 0.5; };
  var apart = function (a, c) { return a[2] <= c[0] + 0.5 || c[2] <= a[0] + 0.5 || a[3] <= c[1] + 0.5 || c[3] <= a[1] + 0.5; };
  var r1 = function (a) { return a ? a.map(function (v) { return Math.round(v); }).join(',') : null; };
  for (var F of FORMATS) {
    console.log('-- ' + F.name);
    if (page) await page.close();
    page = await b.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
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
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
    await page.click('#m2-list .m2-group:not(.m2-link-group) >> nth=0', { button: 'right' }); await settle(page, 300);
    await page.click('.m2-cx button:text-is("' + F.item + '")'); await settle(page, 3000);
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="' + F.complex + '"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
    var V = await page.evaluate(function () { var r = document.getElementById('m2-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    var d0 = await drawn();
    await sign(F.complex); await page.mouse.click(V[0] + V[2] * 0.6, V[1] + V[3] * 0.5); await settle(page, 1500); await page.keyboard.press('Escape');
    var cx = added(d0, await drawn())[0];
    ok(F.name + ': a complex placed', !!cx);
    if (!cx) continue;
    var ms = [];
    for (var nm of ['PRKAR1A', 'PRKACA']) {
      var C = await screen(cx), before = await drawn();
      await sign(F.protein); await page.mouse.click(C[0] + (ms.length ? C[2] * 0.3 : 0), C[1]); await settle(page, 2000); await page.keyboard.press('Escape');
      var m = added(before, await drawn()).filter(function (k) { return k !== cx; })[0];
      if (!m) continue;
      var M = await screen(m);
      await page.mouse.click(10, 880); await page.mouse.dblclick(M[0], M[1]); await settle(page, 700);
      await page.keyboard.press('Control+a'); await page.keyboard.type(nm); await page.keyboard.press('Enter'); await settle(page, 1500);
      ms.push(m);
    }
    var dn = await drawn();
    ok(F.name + ': two proteins placed on the complex and named', ms.length === 2 && ms.every(function (m) { return dn[m] && /^PRKA/.test(dn[m].name); }), JSON.stringify(ms.map(function (m) { return dn[m] && dn[m].name; })));
    if (ms.length < 2) continue;
    ok(F.name + ': Name by members offered and chosen', await menuItem(ms[0], 'Name by members'));
    dn = await drawn();
    ok(F.name + ': the complex named PRKAR1A:PRKACA', dn[cx] && dn[cx].name === 'PRKAR1A:PRKACA', dn[cx] && dn[cx].name);
    var beforeLast;
    for (var j = 0; j < ms.length; j++) {
      beforeLast = (await drawn())[cx].box;
      ok(F.name + ': Make multimer on ' + (j ? 'PRKACA' : 'PRKAR1A'), await menuItem(ms[j], 'Make multimer'));
      if (F.typed) { await page.keyboard.type(F.typed); await page.keyboard.press('Enter'); }
      await settle(page, 2500);
      var dm = await drawn();
      // 1. every member as drawn inside the complex's outline, at once
      ms.forEach(function (m) { ok(F.name + ': after Make multimer ' + (j + 1) + ', member ' + dm[m].name + ' inside the complex (members ' + r1(dm[m].all) + ', complex ' + r1(dm[cx].box) + ')', inside(dm[m].all, dm[cx].box, 0)); });
      ok(F.name + ': after Make multimer ' + (j + 1) + ', the two members as drawn apart (' + r1(dm[ms[0]].all) + ' and ' + r1(dm[ms[1]].all) + ')', apart(dm[ms[0]].all, dm[ms[1]].all));
    }
    // 2. one undo takes back the last multimer with its packing
    await page.keyboard.press('Escape'); await page.mouse.click(10, 880);
    await page.keyboard.press('Meta+z'); await settle(page, 2000);
    var du = await drawn();
    ok(F.name + ': one Cmd+Z after the last Make multimer gives the complex back its box before it (' + r1(du[cx].box) + ' against ' + r1(beforeLast) + ')', r1(du[cx].box) === r1(beforeLast));
    await page.keyboard.press('Meta+Shift+z'); await settle(page, 2000);
    // 3. Repack complex: the name inside the complex, clear of its cut corners
    ok(F.name + ': Repack complex offered and chosen', await menuItem(ms[0], 'Repack complex'));
    await settle(page, 1500);
    var dr = await drawn();
    ok(F.name + ': after Repack complex the name (' + r1(dr[cx].text) + ') inside the complex (' + r1(dr[cx].box) + '), 6 clear a side', inside(dr[cx].text, dr[cx].box, 6));
    ms.forEach(function (m) { ok(F.name + ': after Repack complex member ' + dr[m].name + ' inside the complex', inside(dr[m].all, dr[cx].box, 0)); });
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
