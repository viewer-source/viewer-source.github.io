// SBGN-ML complexes' state variables and units of information, edited as a macromolecule's. On a Newt file whose complex has a unit of information (neuronal_muscle_signaling.nwt),
// added from the file, Full editing:
// 1. a right click inside the complex off its members: Add state variable and Add unit of information
// 2. Add state variable: the file's complex gets a state variable glyph (with its box); Cmd+Z takes it out
// 3. Add unit of information: the complex gets a second unit
// 4. the complex's own unit clicked: selected (its four handles); Delete takes it out of the file; Cmd+Z brings it back
//   node tests/complex-icons.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor routed in (its engines too: renderers/converter/sbgn_edit.js)
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), fs = require('fs'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
var data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
var CX = '_85682413-94f7-8b3c-e052-59a72cd48e12';
(async function () {
  var b = await chromium.launch(), bad = 0, ed = local ? require('./editor-now.js')(here) : null;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.setDefaultTimeout(90000);
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
  await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
  if (local) {
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/converter\/sbgn_edit\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers/converter/sbgn_edit.js'), 'utf8') }); });
  }
  await OM.byFile(page, base, require('./lib/forge.js')(data, 'test-maps/sbgn-ml/pd/newt-unstable/neuronal_muscle_signaling.nwt'));   // read from the editor's test files with --forge=<their folder>
  await settle(page, 2000);
  await page.click('.m2-ri[data-win="edit"]'); await settle(page, 5000);
  var text = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : ''; }); };
  var icons = function (t) {   // the complex's own state variables and units of information in the file: [sv, ui, sv with a bbox]
    return page.evaluate(function (a) {
      var d = new DOMParser().parseFromString(a[0], 'application/xml'), g = [].find.call(d.getElementsByTagName('glyph'), function (x) { return x.getAttribute('id') === a[1]; });
      if (!g) return null;
      var k = [].filter.call(g.children, function (c) { return c.localName === 'glyph'; });
      var sv = k.filter(function (c) { return c.getAttribute('class') === 'state variable'; });
      return [sv.length, k.filter(function (c) { return c.getAttribute('class') === 'unit of information'; }).length, sv.filter(function (c) { return [].some.call(c.children, function (x) { return x.localName === 'bbox'; }); }).length];
    }, [t, CX]);
  };
  // the complex in view: centred on it
  await page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); if (g) g.scrollIntoView && 0; }, CX);
  var rect = function () { return page.$eval('#m2-img [data-n="' + CX + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }).catch(function () { return null; }); };
  var R = await rect();
  ok('the complex drawn on the map', !!R);
  if (!R) { await b.close(); process.exit(1); }
  if (R[0] < 300 || R[1] < 100 || R[0] + R[2] > 1300 || R[1] + R[3] > 850) {   // panned so it is in the middle
    var v = await page.$eval('#m2-view', function (x) { var r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    var from = [R[0] + R[2] / 2, R[1] + R[3] / 2];
    await page.keyboard.down('Space').catch(function () {});
    await page.mouse.move(v[0] + 1, v[1] + 1); await page.keyboard.up('Space').catch(function () {});
    await page.evaluate(function (d) { var e = document.getElementById('m2-view'); e.dispatchEvent(new WheelEvent('wheel', { deltaX: d[0], deltaY: d[1], clientX: d[2], clientY: d[3], bubbles: true, cancelable: true })); }, [from[0] - v[0], from[1] - v[1], v[0], v[1]]);
    await settle(page, 800); R = await rect();
  }
  // 1. a point of the complex off its members
  var P = await page.evaluate(function (a) {   // in its box, off every member's box and off its icons' (its top edge)
    var id = a[0], R = a[1], g = document.querySelector('#m2-img [data-n="' + id + '"]');
    var ms = [].map.call(g.querySelectorAll('[data-n]'), function (m) { var r = m.getBoundingClientRect(); return [r.left - 2, r.top - 2, r.right + 2, r.bottom + 2]; });
    for (var y = R[1] + R[3] - 4; y > R[1] + 10; y -= 2) for (var x = R[0] + 4; x < R[0] + R[2] - 4; x += 2)
      if (!ms.some(function (m) { return x >= m[0] && x <= m[2] && y >= m[1] && y <= m[3]; })) return [x, y];
    return null;
  }, [CX, R]);
  ok('1. a point inside the complex off its members', !!P, JSON.stringify(R));
  if (P) {
    await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 500);
    var items = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); });
    ok('1. Add state variable and Add unit of information in its menu', items.indexOf('Add state variable') >= 0 && items.indexOf('Add unit of information') >= 0, JSON.stringify(items));
    var t0 = await text(), i0 = await icons(t0);
    // 2. Add state variable
    var add = await page.$('.m2-cx button:has-text("Add state variable")');
    if (add) { await add.click(); await settle(page, 2000); }
    var i1 = await icons(await text());
    ok('2. Add state variable: the complex has one more, with its box', !!i0 && !!i1 && i1[0] === i0[0] + 1 && i1[2] === i1[0], JSON.stringify([i0, i1]));
    await page.keyboard.press('Escape'); await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1500);
    ok('2. Cmd+Z takes it out', JSON.stringify(await icons(await text())) === JSON.stringify(i0), JSON.stringify(await icons(await text())));
    // 3. Add unit of information
    await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 500);
    var au = await page.$('.m2-cx button:has-text("Add unit of information")');
    if (au) { await au.click(); await settle(page, 2000); }
    await page.keyboard.press('Escape'); await settle(page, 300);
    var i3 = await icons(await text());
    ok('3. Add unit of information: the complex has one more', !!i3 && i3[1] === i0[1] + 1, JSON.stringify([i0, i3]));
    await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1500);
    // 4. its own unit: selected, deleted, back
    R = await rect();
    var hit = null;
    for (var y = R[1] - 8; y <= R[1] + 14 && !hit; y += 3) for (var x = R[0] + 2; x < R[0] + R[2] - 2 && !hit; x += 4) {
      await page.mouse.click(x, y); await settle(page, 120);
      if ((await page.$$('.m2-ed-handle')).length === 4 && await page.evaluate(function () { return !document.querySelector('.m2-ed-sel, .m2-ed-box'); }).catch(function () { return true; })) hit = [x, y];
    }
    ok('4. the complex\'s unit selected by a click (its four handles)', !!hit);
    if (hit) {
      var u0 = await icons(await text());
      await page.keyboard.press('Delete'); await settle(page, 1500);
      var u1 = await icons(await text());
      ok('4. Delete takes it out of the file', !!u1 && u1[1] === u0[1] - 1, JSON.stringify([u0, u1]));
      await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1500);
      ok('4. Cmd+Z brings it back', JSON.stringify(await icons(await text())) === JSON.stringify(u0));
    }
  }
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
