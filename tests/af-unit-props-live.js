// An Activity Flow activity's unit with no text, selected and set in the SBGN AF view, live, in Full editing with no token
// (the map added by Add map from file, kept in this browser):
//   1. a click on the unit selects it alone (svSel af): Properties shows Width, Height, Fill colour, Border colour,
//      Border width and Back to default, no Font size or Text colour, starting from the unit as the file has it;
//   2. Width set: the unit's bbox in the file takes it, its centre kept, the unit still selected; one undo step;
//   3. Fill set: a style naming the unit gives it;
//   4. the arrow keys and a drag do not move it;
//   5. Back to default: the style gone, the unit at the editor's place (afUnitBox: 0.3 of the activity's height);
//   6. Delete: the unit taken off (the activity a protein's), Cmd+Z puts it back;
//   7. a click on the activity's body selects the activity, not its unit.
// No script error.
//   node tests/af-unit-props-live.js [base address] [--local] [--data=<clone of the site's data repository>] [file in it]   (default: the data linked beside the viewer)
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', file = path.join(data || path.join(__dirname, '..'), args[1] || 'maps/w-egfr-signalling-lines-2.sbgn'), here = path.join(__dirname, '..');
var X = require('@xmldom/xmldom');
var t0 = Date.now(), bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '') + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); };
var glyphs = function (t) { return Array.prototype.slice.call(new X.DOMParser().parseFromString(t, 'application/xml').getElementsByTagName('glyph')); };
var kids = function (g, n) { return Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === n; }); };
var bb = function (g) { var b = g && kids(g, 'bbox')[0]; return b ? ['x', 'y', 'w', 'h'].map(function (k) { return +b.getAttribute(k); }) : null; };
var unitOf = function (t, aid) {   // the activity's unit with no text: its glyph, null for none
  var a = glyphs(t).filter(function (g) { return g.getAttribute('id') === aid; })[0];
  return a ? kids(a, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information' && !kids(c, 'label').length; })[0] || null : null;
};
var styled = function (t, id) { return (t.match(/<(?:\w+:)?style\b[\s\S]*?<\/(?:\w+:)?style>/g) || []).filter(function (s) { return new RegExp('idList="[^"]*\\b' + id + '\\b').test(s); }); };
(async function () {
  if (!fs.existsSync(file)) { console.log('no file ' + file + ' (give --data=<clone of the site\'s data repository>)'); process.exit(1); }
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message || String(e)); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = editorNow(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender)\/[a-z_]+\.js/, function (r) {
      var u = new URL(r.request().url()).pathname.split('/'), f = u.pop(), d = u.pop();
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers', d, f), 'utf8') });
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await OM.byFile(page, base, file);
  var opened = await OM.shown(page);
  await settle(page, 2500);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, opened.id, { timeout: 60000 }); await settle(page, 2500);
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n && n.text; }); };
  var sel = function () { return page.evaluate(function () { var s = window.m2EditState(); return { sv: s.map && s.map.svSel, n: s.map && s.map.selN }; }); };
  var shown = function (s) { return page.$eval(s, function (x) { return !x.hidden && !x.closest('[hidden]') && x.getClientRects().length > 0; }).catch(function () { return false; }); };
  var val = function (k) { return page.$eval('#m2-ed-' + k, function (f) { return f.value; }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 1000); };
  var undo = async function () { await page.mouse.move(700, 880); await page.evaluate(function () { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1200); };
  // the unit's place on screen: the smallest shape of the activity's group (its unit), and the activity's own box (the largest)
  var shapes = function (id) {
    return page.$$eval('#m2-img [data-n="' + id + '"] path, #m2-img [data-n="' + id + '"] rect, #m2-img [data-n="' + id + '"] polygon, #m2-img [data-n="' + id + '"] ellipse', function (l) {
      return l.map(function (e) { var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }).filter(function (r) { return r[2] > 2 && r[3] > 2; }).sort(function (a, c) { return a[2] * a[3] - c[2] * c[3]; });
    }).catch(function () { return []; });
  };
  var t1 = await now();
  // an activity whose unit has no text, on screen
  var aid = null, U = null, A = null;
  for (var g of glyphs(t1)) {
    if (g.getAttribute('class') !== 'biological activity' || !unitOf(t1, g.getAttribute('id'))) continue;
    var sh = await shapes(g.getAttribute('id'));
    if (sh.length < 2) continue;
    var u = sh[0], a = sh[sh.length - 1];
    if (u[0] > 360 && u[1] > 120 && u[0] + u[2] < 1050 && a[1] + a[3] < 860) { aid = g.getAttribute('id'); U = u; A = a; break; }
  }
  ok('0. the map open in Full editing, an activity with a textless unit on screen', !!aid, String(aid));
  if (!aid) { await b.close(); process.exit(1); }
  var uid = unitOf(t1, aid).getAttribute('id'), u0 = bb(unitOf(t1, aid));
  var click = async function (r) { await page.keyboard.press('Escape'); await settle(page, 200); await page.mouse.click(r[0] + r[2] / 2, r[1] + r[3] / 2); await settle(page, 700); };
  // 1. selected alone
  await click(U);
  var s1 = await sel();
  ok('1. a click on the unit selects it alone', s1.sv && s1.sv.af === true && s1.sv.id === aid && !s1.n.length, JSON.stringify(s1));
  ok('1. its rows and Back to default shown', (await shown('.m2-ed-picon')) && (await shown('.m2-ed-pidef')) && !(await shown('.m2-ed-pnode')));
  ok('1. no Font size or Text colour', !(await shown('tr[data-k="ifont"]')) && !(await shown('tr[data-k="itcol"]')));
  ok('1. Width and Height as the file has them', Math.abs(+(await val('iw')) - u0[2]) < 0.02 && Math.abs(+(await val('ih')) - u0[3]) < 0.02, (await val('iw')) + ' x ' + (await val('ih')) + ' against ' + u0[2] + ' x ' + u0[3]);
  // 2. Width
  var w2 = Math.round(u0[2] * 1.5 * 100) / 100;
  await type('iw', String(w2));
  var t2 = await now(), u2 = bb(unitOf(t2, aid));
  ok('2. Width written as the unit\'s bbox, its centre kept', u2 && Math.abs(u2[2] - w2) < 0.02 && Math.abs(u2[0] + u2[2] / 2 - u0[0] - u0[2] / 2) < 0.05 && Math.abs(u2[3] - u0[3]) < 0.02, JSON.stringify(u2));
  ok('2. the unit still selected', ((await sel()).sv || {}).af === true);
  await undo();
  var u2b = bb(unitOf(await now(), aid));
  ok('2. one undo step gives the width back', u2b && Math.abs(u2b[2] - u0[2]) < 0.02, JSON.stringify(u2b));
  // 3. Fill
  await click(U);
  await type('ifill', '#ffcc00');
  var t3 = await now();
  ok('3. Fill written as a style naming the unit', styled(t3, uid).some(function (s) { return /fill="(#FFCC00(FF)?|[^"#][^"]*)"/i.test(s); }) || /FFCC00/i.test(styled(t3, uid).join('')), styled(t3, uid).join(' | ').slice(0, 300));
  ok('3. the field shows it', (await val('ifill')) === '#ffcc00');
  // 4. not moved by keys or a drag
  await page.mouse.move(700, 880); await page.evaluate(function () { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await settle(page, 800);
  var U4 = (await shapes(aid))[0];
  await page.mouse.move(U4[0] + U4[2] / 2, U4[1] + U4[3] / 2); await page.mouse.down(); await page.mouse.move(U4[0] + U4[2] / 2 + 40, U4[1] + U4[3] / 2 + 30, { steps: 6 }); await page.mouse.up(); await settle(page, 900);
  var u4 = bb(unitOf(await now(), aid)), u3 = bb(unitOf(t3, aid));
  ok('4. the arrow keys and a drag leave it where it was', u4 && u3 && Math.abs(u4[0] - u3[0]) < 0.02 && Math.abs(u4[1] - u3[1]) < 0.02, JSON.stringify([u3, u4]));
  // 5. Back to default
  await click((await shapes(aid))[0]);
  await page.click('.m2-ed-pidef'); await settle(page, 1000);
  var t5 = await now(), u5 = bb(unitOf(t5, aid)), ab = bb(glyphs(t5).filter(function (g) { return g.getAttribute('id') === aid; })[0]);
  ok('5. Back to default: no style names the unit', !styled(t5, uid).length, styled(t5, uid).join(' | ').slice(0, 300));
  ok('5. its height 0.3 of the activity\'s, on its top edge', u5 && ab && Math.abs(u5[3] - ab[3] * 0.3) < 0.05 && Math.abs(u5[1] + u5[3] / 2 - ab[1]) < 0.05, JSON.stringify([u5, ab]));
  // 6. Delete
  await click((await shapes(aid))[0]);
  await page.mouse.move(700, 880); await page.keyboard.press('Delete'); await settle(page, 1200);
  ok('6. Delete takes the unit off', !unitOf(await now(), aid) && !((await sel()).sv));
  await undo();
  ok('6. Cmd+Z puts it back', !!unitOf(await now(), aid));
  // 7. the activity's body
  var A7 = (await shapes(aid)).slice(-1)[0];
  await page.keyboard.press('Escape'); await settle(page, 200);
  await page.mouse.click(A7[0] + A7[2] * 0.3, A7[1] + A7[3] * 0.7); await settle(page, 700);
  var s7 = await sel();
  ok('7. a click on the activity\'s body selects the activity', !s7.sv && s7.n.length === 1, JSON.stringify(s7));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e.stack || e)); process.exit(1); });
