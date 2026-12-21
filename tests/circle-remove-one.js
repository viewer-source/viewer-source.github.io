// Remove circle takes that circle alone (every other circle with 0 or 1 members went with it once), on the folate cycle (the circle of tests/circle-clear.js, opened by Add map from file):
//   1. Add circle on empty space far from the folate circle: two circles, the new one with no members;
//   2. Remove circle on the folate circle (its line THF to MTHFR's process, right-click): one circle left, the empty one;
//   3. Cmd+Z: both back.
// Nothing is saved (no token). No script error.
//   node tests/circle-remove-one.js [base address] [viewer folder: its editor served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var OM = require('./lib/open-map.js'), settle = require('./lib/settle.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var MAP = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<sbgn xmlns=\"http://sbgn.org/libsbgn/0.3\"><map id=\"m\" language=\"process description\">\n<extension><drawing xmlns=\"https://viewer-source.github.io/ns/drawing\"><circle id=\"circle1\" cx=\"368\" cy=\"288\" r=\"128\" members=\"thf p1 mthf p2 mthf5 p3\"/></drawing></extension>\n<glyph id=\"thf\" class=\"simple chemical\"><label text=\"THF\"/><bbox x=\"205.484\" y=\"203.543\" w=\"110\" h=\"30\"/></glyph>\n<glyph id=\"mthf\" class=\"simple chemical\"><label text=\"5,10-methylene-THF\"/><bbox x=\"420.516\" y=\"203.543\" w=\"110\" h=\"30\"/></glyph>\n<glyph id=\"mthf5\" class=\"simple chemical\"><label text=\"5-methyl-THF\"/><bbox x=\"317.12\" y=\"400.934\" w=\"110\" h=\"30\"/></glyph>\n<glyph id=\"p1\" class=\"process\" orientation=\"horizontal\"><bbox x=\"358.0\" y=\"150.391\" w=\"20\" h=\"20\"/><port id=\"p1.1\" x=\"348\" y=\"160.391\"/><port id=\"p1.2\" x=\"388\" y=\"160.391\"/></glyph>\n<glyph id=\"shmt\" class=\"macromolecule\"><label text=\"SHMT1\"/><bbox x=\"333.0\" y=\"44.0\" w=\"70\" h=\"40\"/></glyph>\n<glyph id=\"p2\" class=\"process\" orientation=\"vertical\"><bbox x=\"457.435\" y=\"357.979\" w=\"20\" h=\"20\"/><port id=\"p2.1\" x=\"467.435\" y=\"347.979\"/><port id=\"p2.2\" x=\"467.435\" y=\"387.979\"/></glyph>\n<glyph id=\"mthfr\" class=\"macromolecule\"><label text=\"MTHFR\"/><bbox x=\"509.0\" y=\"407.999\" w=\"70\" h=\"40\"/></glyph>\n<glyph id=\"p3\" class=\"process\" orientation=\"vertical\"><bbox x=\"237.851\" y=\"320.991\" w=\"20\" h=\"20\"/><port id=\"p3.1\" x=\"247.851\" y=\"350.991\"/><port id=\"p3.2\" x=\"247.851\" y=\"310.991\"/></glyph>\n<glyph id=\"mtr\" class=\"macromolecule\"><label text=\"MTR\"/><bbox x=\"44.998\" y=\"428.001\" w=\"70\" h=\"40\"/></glyph>\n<arc id=\"c0\" class=\"consumption\" source=\"thf\" target=\"p1.1\"><start x=\"283.0583\" y=\"203.543\"/>\n<end x=\"348\" y=\"160.391\"/></arc>\n<arc id=\"r0\" class=\"production\" source=\"p1.2\" target=\"mthf\"><start x=\"388\" y=\"160.391\"/>\n<end x=\"452.9417\" y=\"203.543\"/></arc>\n<arc id=\"k0\" class=\"catalysis\" source=\"shmt\" target=\"p1\"><start x=\"368\" y=\"64\"/><end x=\"368\" y=\"150.391\"/></arc>\n<arc id=\"r1\" class=\"production\" source=\"p2.2\" target=\"mthf5\"><start x=\"467.435\" y=\"387.979\"/>\n<end x=\"423.2638\" y=\"400.934\"/></arc>\n<arc id=\"k1\" class=\"catalysis\" source=\"mthfr\" target=\"p2\"><start x=\"544\" y=\"427.999\"/><end x=\"477.4177\" y=\"367.3929\"/></arc>\n<arc id=\"c2\" class=\"consumption\" source=\"mthf5\" target=\"p3.1\"><start x=\"343.4174\" y=\"400.934\"/>\n<end x=\"247.851\" y=\"350.991\"/></arc>\n<arc id=\"r2\" class=\"production\" source=\"p3.2\" target=\"thf\"><start x=\"247.851\" y=\"310.991\"/>\n<end x=\"258.4343\" y=\"233.543\"/></arc>\n<arc id=\"k2\" class=\"catalysis\" source=\"mtr\" target=\"p3\"><start x=\"79.998\" y=\"448.001\"/><end x=\"237.8508\" y=\"330.9899\"/></arc>\n<arc class=\"consumption\" id=\"arc_1\" source=\"mthf\" target=\"p2.1\">\n  <start x=\"474.5795\" y=\"233.543\"/>\n  <end x=\"467.435\" y=\"347.979\"/>\n</arc>\n</map></sbgn>\n";
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-remove-one-')), f = path.join(dir, 'remove-one-folate.sbgn'); fs.writeFileSync(f, MAP);
  var id = (await OM.byFile(page, base, f)).id; await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('MTHFR') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles().map(function (c) { return { id: c.id, m: c.m.length }; }); }); };
  var items = function () { return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-cx button'), function (b) { return b.textContent.trim(); }); }); };
  var click = function (w) { return page.evaluate(function (w) { Array.prototype.find.call(document.querySelectorAll('.m2-cx button'), function (x) { return x.textContent.trim().indexOf(w) === 0; }).click(); }, w); };
  var onLine = function (id, k) { return page.evaluate(function (a) {
    var p = document.querySelector('#m2-img [data-e="' + a[0] + '"] path'), q = p.getPointAtLength(p.getTotalLength() * a[1]), m = p.getScreenCTM();
    return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; }, [id, k]); };
  var ring = await page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r')]; });
  // 1.
  var spot = [ring[0] + ring[2] + 260, ring[1]];
  await page.mouse.click(spot[0], spot[1], { button: 'right' }); await settle(page, 400);
  var L = await items();
  ok('1. Add circle on empty space offered', L.indexOf('Add circle (experimental)') >= 0, JSON.stringify(L));
  if (L.indexOf('Add circle (experimental)') >= 0) await click('Add circle (experimental)'); else await page.keyboard.press('Escape');
  await settle(page, 800);
  var C = await circles();
  ok('1. two circles, the new one with no members', C.length === 2 && C.some(function (c) { return c.m === 0; }) && C.some(function (c) { return c.m === 6; }), JSON.stringify(C));
  await page.keyboard.press('Escape'); await page.mouse.click(spot[0], spot[1] + 250); await settle(page, 300);
  // 2.
  var P = await onLine('c0', 0.5);
  await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 400);
  L = await items();
  ok('2. Remove circle on the folate circle\'s line', L.some(function (t) { return t.indexOf('Remove circle') === 0; }), JSON.stringify(L));
  if (L.some(function (t) { return t.indexOf('Remove circle') === 0; })) await click('Remove circle'); else await page.keyboard.press('Escape');
  await settle(page, 1200);
  C = await circles();
  ok('2. the empty circle stays, the folate circle gone', C.length === 1 && C[0].m === 0, JSON.stringify(C));
  // 3.
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z'); await settle(page, 1500);
  C = await circles();
  ok('3. undone: both circles back', C.length === 2, JSON.stringify(C));
  ok('no script errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
}()).catch(function (e) { console.error(e); process.exit(1); });
