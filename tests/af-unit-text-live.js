// An Activity Flow activity's unit with text, selected and set in the SBGN AF view, live, in Full editing with no token
// (the map added by Add map from file, kept in this browser), as a Process Description unit is:
//   1. a click on the unit selects it alone (svSel af): Properties shows Width, Height, Fill colour, Border colour, Border
//      width, Font size, Text colour and Back to default, starting from the unit as the file has it;
//   2. Fill, Border colour, Font size and Text colour set: a style naming the unit gives them, the map draws them;
//   3. Width set: the unit's bbox takes it, its centre kept; one undo step;
//   4. Back to default: afUnitBox's size (0.3 of the activity's height), its colours kept;
//   5. Delete: the unit taken off with its text, Cmd+Z puts it back.
// No script error.
//   node tests/af-unit-text-live.js [base address] [--local] [--data=<clone of the site's data repository>] [file in it]   (default: the data linked beside the viewer)
//   node tests/af-unit-props-live.js [base address] [--local] [--data=<clone of the site's data repository>] [file in it]   (default: the data linked beside the viewer)
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', file = require('./lib/forge.js')(data || path.join(__dirname, '..'), args[1] || 'maps/sbgn-ml/af/sbgn-website/downloads/figure_to_sbgn/camkii_Nov2014_AF.sbgn'), here = path.join(__dirname, '..');
var X = require('@xmldom/xmldom');
var t0 = Date.now(), bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '') + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); };
var glyphs = function (t) { return Array.prototype.slice.call(new X.DOMParser().parseFromString(t, 'application/xml').getElementsByTagName('glyph')); };
var kids = function (g, n) { return Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === n; }); };
var bb = function (g) { var b = g && kids(g, 'bbox')[0]; return b ? ['x', 'y', 'w', 'h'].map(function (k) { return +b.getAttribute(k); }) : null; };
var unitOf = function (t, aid) {   // the activity's unit with text: its glyph, null for none
  var a = glyphs(t).filter(function (g) { return g.getAttribute('id') === aid; })[0];
  return a ? kids(a, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information' && kids(c, 'label').length; })[0] || null : null;
};
var anyUnit = function (t, aid) { var a = glyphs(t).filter(function (g) { return g.getAttribute('id') === aid; })[0]; return a ? kids(a, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0] || null : null; };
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
  var t1 = await now(), aid = null, U = null;
  for (var g of glyphs(t1)) {
    if (g.getAttribute('class') !== 'biological activity' || !unitOf(t1, g.getAttribute('id'))) continue;
    var sh = await shapes(g.getAttribute('id'));
    if (sh.length < 2) continue;
    var u = sh[0], a = sh[sh.length - 1];
    var free = await page.evaluate(function (p) { var e = document.elementFromPoint(p[0], p[1]); return !!(e && (e.id === 'm2-view' || e.closest('#m2-img'))); }, [u[0] + u[2] / 2, u[1] + u[3] / 2]);   // nothing over it (the Edit window)
    if (free && u[1] > 40 && u[0] + u[2] < 1050 && a[1] + a[3] < 860) { aid = g.getAttribute('id'); U = u; break; }
  }
  ok('0. the map open in Full editing, an activity with a unit with text on screen', !!aid, String(aid));
  if (!aid) { await b.close(); process.exit(1); }
  var uid = unitOf(t1, aid).getAttribute('id'), u0 = bb(unitOf(t1, aid));
  var click = async function (r) { await page.keyboard.press('Escape'); await settle(page, 200); await page.mouse.click(r[0] + r[2] / 2, r[1] + r[3] / 2); await settle(page, 700); };
  var drawn = function () { return page.$eval('#m2-img [data-n="' + aid + '"]', function (g) { return g.innerHTML; }).catch(function () { return ''; }); };
  // 1. selected alone, every row
  await click(U);
  var s1 = await sel();
  ok('1. a click on the unit selects it alone', s1.sv && s1.sv.af === true && s1.sv.id === aid && !s1.n.length, JSON.stringify(s1));
  ok('1. its rows and Back to default shown, Font size and Text colour among them', (await shown('.m2-ed-picon')) && (await shown('.m2-ed-pidef')) && (await shown('tr[data-k="ifont"]')) && (await shown('tr[data-k="itcol"]')) && !(await shown('.m2-ed-pnode')));
  ok('1. Width and Height as the file has them', Math.abs(+(await val('iw')) - u0[2]) < 0.02 && Math.abs(+(await val('ih')) - u0[3]) < 0.02, (await val('iw')) + ' x ' + (await val('ih')) + ' against ' + u0[2] + ' x ' + u0[3]);
  // 2. colours and font size
  await type('ifill', '#ffcc00'); await type('iline', '#0000ff'); await type('ifont', '14'); await type('itcol', '#ff0000');
  var t2 = await now(), st2 = styled(t2, uid).join(' '), d2 = await drawn();
  ok('2. a style naming the unit gives fill, border, font size and text colour', /font-size="14"/.test(st2) && /ff0000/i.test(st2) && /stroke=/.test(st2) && /fill=/.test(st2), st2.slice(0, 300));
  ok('2. the map draws them', /#FFCC00/i.test(d2) && /#0000FF/i.test(d2) && /font-size="14"/.test(d2) && /#FF0000/i.test(d2), d2.replace(/d="[^"]*"/g, '').slice(-400));
  ok('2. the unit still selected', ((await sel()).sv || {}).af === true);
  // 3. Width, one undo step
  var w3 = Math.round(u0[2] * 1.5 * 100) / 100, before = await now();
  await type('iw', String(w3));
  var u3 = bb(unitOf(await now(), aid));
  ok('3. Width written as the unit\'s bbox, its centre kept', u3 && Math.abs(u3[2] - w3) < 0.02 && Math.abs(u3[0] + u3[2] / 2 - u0[0] - u0[2] / 2) < 0.05, JSON.stringify(u3));
  await undo();
  ok('3. one undo step takes it back', (await now()) === before);
  // 4. Back to default
  await click((await shapes(aid))[0]);
  await page.click('.m2-ed-pidef'); await settle(page, 1000);
  var t4 = await now(), u4 = bb(unitOf(t4, aid)), ab = bb(glyphs(t4).filter(function (g) { return g.getAttribute('id') === aid; })[0]);
  ok('4. Back to default: 0.3 of the activity\'s height, on its top edge', u4 && ab && Math.abs(u4[3] - ab[3] * 0.3) < 0.05 && Math.abs(u4[1] + u4[3] / 2 - ab[1]) < 0.05, JSON.stringify([u4, ab]));
  ok('4. Back to default: its colours kept', /ffcc00|color_/i.test(styled(t4, uid).join(' ')) && /#FFCC00/i.test(await drawn()));
  // 5. Delete
  await click((await shapes(aid))[0]);
  await page.mouse.move(700, 880); await page.keyboard.press('Delete'); await settle(page, 1200);
  ok('5. Delete takes the unit off, its text with it', !anyUnit(await now(), aid) && !((await sel()).sv));
  await undo();
  ok('5. Cmd+Z puts it back', !!unitOf(await now(), aid));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e.stack || e)); process.exit(1); });
