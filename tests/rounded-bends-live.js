// A line's bends, sharp or rounded (create.js Bends, Apply to all lines, m2EditBends; sbgn_edit rebend, bendsOut), on
// Testing Glycolysis SBGN-ML and the AsthmaMap mast cell GraphML of the test set, each added by Add map from file:
//   1. a line selected shows Bends (Sharp), and Apply to all lines; Rounded chosen: the SBGN-ML arc gets its drawing
//      extension, the GraphML edge smoothed="true", the line drawn with curves at its bends; undone, the file as it was;
//   2. the right-click on a line offers Make bends rounded, then Make bends sharp, each one undo step;
//   3. Apply to all lines: every line takes the selected line's bends, one undo step;
//   4. a new line drawn on a map with sharp lines is sharp; on a map whose lines are all rounded, rounded.
//   5. a straight line (no bend points): its right-click offers neither Make bends rounded nor Lay along a circle,
//      Properties hides Bends, and Apply to all lines from it gives its width alone (the rounded lines stay rounded).
// Nothing is saved (no token). No script error.
//   node tests/rounded-bends-live.js --data=<clone of the data repository> [base address] [viewer folder: its editor and renderers served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var erows = function () { return page.$$eval('.m2-ed-pedge tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k; }); }); };
  var lineAt = function (id) { return page.evaluate(function (id) {   // the middle of the line's longest drawn part, on screen
    var all = []; document.querySelectorAll('#m2-img [data-e="' + id + '"]').forEach(function (g) { all.push(g); g.querySelectorAll('*').forEach(function (c) { all.push(c); }); });
    var q = all.filter(function (x) { return x.getTotalLength; }).sort(function (u, v) { return v.getTotalLength() - u.getTotalLength(); })[0], pt = q.getPointAtLength(q.getTotalLength() / 3), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, id); };
  var curved = function (id) { return page.$$eval('#m2-img [data-e="' + id + '"] path', function (l) { return l.some(function (x) { return /[QC]/.test(x.getAttribute('d') || ''); }); }); };
  var pick = async function (id) { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.mouse.click.apply(page.mouse, await lineAt(id)); await settle(page, 600); };
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1200); };
  var menu = async function (id) { var p = await lineAt(id); await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 400);
    return page.$$eval('.m2-cx button, .m2-cx .m2-cx-item', function (l) { return l.map(function (x) { return x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(); }); }); };
  var click = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await settle(page, 1200); };
  var open = async function (ref) {
    var id = await OM.resolve(page, base, ref); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(page, 2500);
  };
  var bendy = function (fmt) { return page.evaluate(function (fmt) {   // the drawn line with the most bend points, its bends sharp
    var d = new DOMParser().parseFromString(window.m2EditNow().text, 'text/xml'), best = null;
    var els = fmt === 'sbgn' ? d.getElementsByTagNameNS('*', 'arc') : d.getElementsByTagNameNS('*', 'edge');
    Array.prototype.forEach.call(els, function (a) {
      var n = fmt === 'sbgn' ? a.getElementsByTagNameNS('*', 'next').length : a.getElementsByTagNameNS('*', 'Point').length, id = a.getAttribute('id');
      if (n && document.querySelector('#m2-img [data-e="' + id + '"] path') && (!best || n > best[1])) best = [id, n];
    });
    return best && best[0]; }, fmt); };
  var straight = function (fmt) { return page.evaluate(function (fmt) {   // a drawn line with no bend points
    var d = new DOMParser().parseFromString(window.m2EditNow().text, 'text/xml'), out = null;
    var els = fmt === 'sbgn' ? d.getElementsByTagNameNS('*', 'arc') : d.getElementsByTagNameNS('*', 'edge');
    Array.prototype.some.call(els, function (a) {
      var n = fmt === 'sbgn' ? a.getElementsByTagNameNS('*', 'next').length : a.getElementsByTagNameNS('*', 'Point').length, id = a.getAttribute('id');
      var g = document.querySelector('#m2-img [data-e="' + id + '"] path'), r = g && g.getBoundingClientRect();
      if (!n && r && Math.max(r.width, r.height) > 40 && r.left > 470 && r.right < 1380 && r.top > 40 && r.bottom < 860) out = id;
      return !!out;
    });
    return out; }, fmt); };
  var arcRounded = function (t, id) { var m = t.match(new RegExp('<(?:\\w+:)?arc [^>]*id="' + id + '"[\\s\\S]*?</(?:\\w+:)?arc>')); return !!m && /<drawing [^>]*rounded="true"/.test(m[0]); };
  var edgeRounded = function (t, id) { var m = t.match(new RegExp('<edge [^>]*id="' + id + '"[\\s\\S]*?</edge>')); return !!m && /smoothed="true"/.test(m[0]); };

  var draw = async function (t) {   // a production from one macromolecule to another far from it; the new arcs' ids, the text as .t
    await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
    var two = await page.evaluate(function () {
      var d = new DOMParser().parseFromString(window.m2EditNow().text, 'text/xml'), c = [];
      Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
        var el = g.getAttribute('class') === 'macromolecule' && document.querySelector('#m2-img [data-n="' + g.getAttribute('id') + '"]');
        if (el) { var r = el.getBoundingClientRect(); if (r.width > 8 && r.left > 380 && r.right < 1380 && r.top > 40 && r.bottom < 860) c.push([r.left + r.width / 2, r.top + r.height / 2]); }
      });
      var best = null;
      c.forEach(function (p) { c.forEach(function (q) { var dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < 400 && (!best || dd > best[2])) best = [p, q, dd]; }); });
      return best; });
    if (!two) return [];
    await page.click('#m2-editwin button[data-make="production"]'); await settle(page, 300);
    await page.mouse.move(two[0][0], two[0][1]); await page.mouse.down(); await page.mouse.move(two[0][0] + 30, two[0][1] + 30, { steps: 6 });
    await page.mouse.move(two[1][0], two[1][1], { steps: 10 }); await settle(page, 200); await page.mouse.up(); await settle(page, 1800); await page.keyboard.press('Escape');
    var t2 = await now(), was = (t.match(/<(?:\w+:)?arc [^>]*>/g) || []).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; });
    var out = (t2.match(/<(?:\w+:)?arc [^>]*>/g) || []).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; }).filter(function (id) { return was.indexOf(id) < 0; });
    out.t = t2; return out;
  };
  for (var fmt of ['sbgn', 'graphml']) {
    var F = fmt === 'sbgn' ? 'SBGN-ML: ' : 'GraphML: ', isR = fmt === 'sbgn' ? arcRounded : edgeRounded;
    await open(fmt === 'sbgn' ? 'testing-glycolysis-sbgn' : 'asthmamap-mast-cell-graphml');
    var t0 = await now(), L = await bendy(fmt);
    ok(F + 'a line with bend points found', !!L);
    if (!L) continue;
    await pick(L);
    var er = await erows();
    ok(F + 'Bends shown, Sharp', er.indexOf('bend') >= 0 && (await page.inputValue('#m2-ed-bend')) === 'Sharp', JSON.stringify(er));
    ok(F + 'Apply to all lines shown', await page.isVisible('.m2-ed-plall'));
    ok(F + 'drawn sharp', !(await curved(L)));
    await page.selectOption('#m2-ed-bend', 'Rounded'); await settle(page, 1500);
    var t1 = await now();
    ok(F + 'Rounded written into the file', isR(t1, L));
    ok(F + 'drawn with curves at its bends', await curved(L));
    ok(F + 'shown Rounded', (await page.inputValue('#m2-ed-bend')) === 'Rounded');
    await undo();
    ok(F + 'undone, the file as it was', (await now()) === t0);
    var m1 = await menu(L);
    ok(F + 'right-click: Make bends rounded', m1.indexOf('Make bends rounded') >= 0, JSON.stringify(m1));
    if (m1.indexOf('Make bends rounded') >= 0) {
      await click('Make bends rounded');
      ok(F + 'right-click rounded it', isR(await now(), L));
      var m2 = await menu(L);
      ok(F + 'right-click then offers Make bends sharp', m2.indexOf('Make bends sharp') >= 0, JSON.stringify(m2));
      await page.keyboard.press('Escape');
      await undo();
      ok(F + 'undone, the file as it was', (await now()) === t0);
    }
    await page.keyboard.press('Escape');
    await pick(L); await page.selectOption('#m2-ed-bend', 'Rounded'); await settle(page, 1500);
    await page.click('.m2-ed-plall'); await settle(page, 2500);
    var t3 = await now(), ids = fmt === 'sbgn' ? (t3.match(/<(?:\w+:)?arc [^>]*>/g) || []).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; }) : (t3.match(/<edge [^>]*>/g) || []).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; });
    var notR = ids.filter(function (id) { return !isR(t3, id); });
    ok(F + 'Apply to all lines: all ' + ids.length + ' lines rounded', ids.length > 1 && !notR.length, notR.slice(0, 5).join(' '));
    if (fmt === 'sbgn') {   // 4. a production drawn between two macromolecules (its process made): its two lines rounded, as every line is
      var made = await draw(t3);
      ok(F + 'a new line on a map whose lines are all rounded: rounded', made.length === 2 && made.every(function (id) { return isR(made.t, id); }), JSON.stringify(made));
      await undo();
    }
    var S = await straight(fmt);   // 5. a straight line, every other line rounded
    ok(F + 'a straight line found', !!S);
    if (S) {
      var m5 = await menu(S);
      ok(F + 'straight line right-click: no Make bends, no Lay along a circle', m5.length > 0 && !m5.some(function (x) { return /^Make bends|^Lay along a circle/.test(x); }), JSON.stringify(m5));
      await page.keyboard.press('Escape');
      await pick(S);
      ok(F + 'straight line: Bends hidden', (await erows()).indexOf('bend') < 0, JSON.stringify(await erows()));
      if (await page.isVisible('.m2-ed-plall')) {
        await page.click('.m2-ed-plall'); await settle(page, 2500);
        var t5 = await now();
        ok(F + 'Apply to all lines from a straight line: the rounded lines stay rounded', isR(t5, L), '');
        if (t5 !== t3) await undo();
      }
    }
    await undo();
    var t4 = await now();
    ok(F + 'Apply to all lines one undo step', isR(t4, L) && ids.every(function (id) { return id === L || isR(t4, id) === isR(t0, id); }));
    if (fmt === 'sbgn') {
      await undo();
      var made2 = await draw(await now());
      ok(F + 'a new line on a map with sharp lines: sharp', made2.length === 2 && made2.every(function (id) { return !isR(made2.t, id); }), JSON.stringify(made2));
    }
  }
  ok('no script error', !errs.length, errs.join(' / '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
