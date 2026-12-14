// A member held clear of its neighbour's antenna and arrowhead (notes/make-a-circle/stops.md, rule 10), and a member's
// slide drawn plainly, on the folate cycle (a copy of the demo's circle written here, opened by Add map from file; six
// members, MTR's and MTHFR's processes at a slant, 5-methyl-THF, THF):
//   1. 5-methyl-THF dragged 60 degrees on toward MTHFR's process (whose production ends at it in an arrowhead): held
//      with its box at least the process's antenna and the arrowhead's room (11) from the square, off the circle too,
//      and no further than either hold asks (within 0.6);
//   2. 5-methyl-THF dragged toward MTR's process (a consumption, no arrowhead): held at least the antenna from it;
//   3. MTR's process dragged toward THF (its production ends there): its square at least antenna and arrowhead from THF;
//   4. MTR's process dragged toward 5-methyl-THF: at least the antenna;
//   5. during the drag of 1: the circle not lit as a whole (no selection band: it is the member's own circle), and
//      the production from MTHFR's process drawn the short way, shorter than half the circle (it went round the whole
//      circle while the box passed where its end had been).
// Each drag undone after. Nothing is saved (no token). No script error.
//   node tests/circle-clear.js [base address] [viewer folder: its editor served in place of the page's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os');
var OM = require('./lib/open-map.js'), rm = require('./lib/circle-room.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var MAP = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<sbgn xmlns=\"http://sbgn.org/libsbgn/0.3\"><map id=\"m\" language=\"process description\">\n<extension><drawing xmlns=\"https://viewer-source.github.io/ns/drawing\"><circle id=\"circle1\" cx=\"368\" cy=\"288\" r=\"128\" members=\"thf p1 mthf p2 mthf5 p3\"/></drawing></extension>\n<glyph id=\"thf\" class=\"simple chemical\"><label text=\"THF\"/><bbox x=\"205.484\" y=\"203.543\" w=\"110\" h=\"30\"/></glyph>\n<glyph id=\"mthf\" class=\"simple chemical\"><label text=\"5,10-methylene-THF\"/><bbox x=\"420.516\" y=\"203.543\" w=\"110\" h=\"30\"/></glyph>\n<glyph id=\"mthf5\" class=\"simple chemical\"><label text=\"5-methyl-THF\"/><bbox x=\"317.12\" y=\"400.934\" w=\"110\" h=\"30\"/></glyph>\n<glyph id=\"p1\" class=\"process\" orientation=\"horizontal\"><bbox x=\"358.0\" y=\"150.391\" w=\"20\" h=\"20\"/><port id=\"p1.1\" x=\"348\" y=\"160.391\"/><port id=\"p1.2\" x=\"388\" y=\"160.391\"/></glyph>\n<glyph id=\"shmt\" class=\"macromolecule\"><label text=\"SHMT1\"/><bbox x=\"333.0\" y=\"44.0\" w=\"70\" h=\"40\"/></glyph>\n<glyph id=\"p2\" class=\"process\" orientation=\"vertical\"><bbox x=\"457.435\" y=\"357.979\" w=\"20\" h=\"20\"/><port id=\"p2.1\" x=\"467.435\" y=\"347.979\"/><port id=\"p2.2\" x=\"467.435\" y=\"387.979\"/></glyph>\n<glyph id=\"mthfr\" class=\"macromolecule\"><label text=\"MTHFR\"/><bbox x=\"509.0\" y=\"407.999\" w=\"70\" h=\"40\"/></glyph>\n<glyph id=\"p3\" class=\"process\" orientation=\"vertical\"><bbox x=\"237.851\" y=\"320.991\" w=\"20\" h=\"20\"/><port id=\"p3.1\" x=\"247.851\" y=\"350.991\"/><port id=\"p3.2\" x=\"247.851\" y=\"310.991\"/></glyph>\n<glyph id=\"mtr\" class=\"macromolecule\"><label text=\"MTR\"/><bbox x=\"44.998\" y=\"428.001\" w=\"70\" h=\"40\"/></glyph>\n<arc id=\"c0\" class=\"consumption\" source=\"thf\" target=\"p1.1\"><start x=\"283.0583\" y=\"203.543\"/>\n<end x=\"348\" y=\"160.391\"/></arc>\n<arc id=\"r0\" class=\"production\" source=\"p1.2\" target=\"mthf\"><start x=\"388\" y=\"160.391\"/>\n<end x=\"452.9417\" y=\"203.543\"/></arc>\n<arc id=\"k0\" class=\"catalysis\" source=\"shmt\" target=\"p1\"><start x=\"368\" y=\"64\"/><end x=\"368\" y=\"150.391\"/></arc>\n<arc id=\"r1\" class=\"production\" source=\"p2.2\" target=\"mthf5\"><start x=\"467.435\" y=\"387.979\"/>\n<end x=\"423.2638\" y=\"400.934\"/></arc>\n<arc id=\"k1\" class=\"catalysis\" source=\"mthfr\" target=\"p2\"><start x=\"544\" y=\"427.999\"/><end x=\"477.4177\" y=\"367.3929\"/></arc>\n<arc id=\"c2\" class=\"consumption\" source=\"mthf5\" target=\"p3.1\"><start x=\"343.4174\" y=\"400.934\"/>\n<end x=\"247.851\" y=\"350.991\"/></arc>\n<arc id=\"r2\" class=\"production\" source=\"p3.2\" target=\"thf\"><start x=\"247.851\" y=\"310.991\"/>\n<end x=\"258.4343\" y=\"233.543\"/></arc>\n<arc id=\"k2\" class=\"catalysis\" source=\"mtr\" target=\"p3\"><start x=\"79.998\" y=\"448.001\"/><end x=\"237.8508\" y=\"330.9899\"/></arc>\n<arc class=\"consumption\" id=\"arc_1\" source=\"mthf\" target=\"p2.1\">\n  <start x=\"474.5795\" y=\"233.543\"/>\n  <end x=\"467.435\" y=\"347.979\"/>\n</arc>\n</map></sbgn>\n";
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-clear-')), f = path.join(dir, 'clear-folate.sbgn'); fs.writeFileSync(f, MAP);
  var id = (await OM.byFile(page, base, f)).id; await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('MTHFR') >= 0; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  await page.evaluate(function () { var b = document.getElementById('m2-set-ring'); if (b && !b.checked) b.click(); }); await page.waitForTimeout(300);
  var C = await page.evaluate(function () { return window.m2EditCircles()[0]; });
  ok('the circle read (' + (C && C.m.join(' ')) + ')', C && C.m.length === 6);
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var ring = function () { return page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(), x = +c.getAttribute('cx'), y = +c.getAttribute('cy'); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, m.a * +c.getAttribute('r')]; }); };
  var file = function () { return page.evaluate(function () {
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), o = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      var bb = g.getElementsByTagNameNS('*', 'bbox')[0]; if (!bb) return;
      o[g.getAttribute('id')] = { b: ['x', 'y', 'w', 'h'].map(function (k) { return +bb.getAttribute(k); }), p: Array.prototype.map.call(g.getElementsByTagNameNS('*', 'port'), function (q) { return [+q.getAttribute('x'), +q.getAttribute('y')]; }), proc: g.getAttribute('class') === 'process' };
    });
    return o; }); };
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  // node nid dragged round the circle by deg degrees, the pointer on the circle; mid: read while the button is held
  var drag = async function (nid, deg, mid) {
    await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await page.waitForTimeout(300);
    var s = await nodeAt(nid); await page.mouse.click(s[0], s[1]); await page.waitForTimeout(400);
    var R = await ring(), a0 = Math.atan2(s[1] - R[1], s[0] - R[0]);
    await page.mouse.move(s[0], s[1]); await page.mouse.down();
    for (var k = 1; k <= 30; k++) { var a = a0 + deg * Math.PI / 180 * k / 30; await page.mouse.move(R[0] + R[2] * Math.cos(a), R[1] + R[2] * Math.sin(a)); await page.waitForTimeout(15); }
    await page.waitForTimeout(400);
    var r = mid ? await mid() : null;
    await page.mouse.up(); await page.waitForTimeout(1500);
    return r;
  };
  var held = async function (what, mover, nid, deg, other, head, mid) {
    var r = await drag(mover, deg, mid), F = await file(), a = F[nid], o = F[other], c = { x: C.x, y: C.y, r: C.r };
    var off = rm.apart(a, o) - rm.want(a, o, head), lo = a.proc ? [a, o] : [o, a];
    ok(what + ': ' + off.toFixed(2) + ' past the antenna' + (head ? ' and the arrowhead' : '') + ' off the circle', off >= -0.1 && off <= 0.6);
    await undo();
    return r;
  };
  var during = function () { return page.evaluate(function () {
    var g = document.querySelector('#m2-img [data-e="r1"]');
    if (g && g.style.display === 'none' && g.nextElementSibling && g.nextElementSibling.classList.contains('m2-ed-copy')) g = g.nextElementSibling;
    var q = g && g.querySelector('path'), m = q && q.getScreenCTM(), rc = document.querySelector('#m2-edit-layer .m2-ed-ring');
    return { band: !!document.querySelector('#m2-edit-layer .m2-ed-ringsel'), len: q ? q.getTotalLength() * Math.hypot(m.a, m.b) : -1, half: Math.PI * rc.getScreenCTM().a * +rc.getAttribute('r') };
  }); };
  var d1 = await held('1. 5-methyl-THF toward MTHFR\'s process, held clear of its square', 'mthf5', 'p2', -60, 'mthf5', 11, during);
  ok('5. no band over the whole circle while its member slides', d1 && !d1.band);
  ok('5. the production from MTHFR\'s process drawn the short way (' + (d1 && d1.len.toFixed(1)) + ' on screen, a quarter of the circle ' + (d1 && (d1.half / 2).toFixed(1)) + ')', d1 && d1.len > 0 && d1.len < d1.half / 2);
  await held('2. 5-methyl-THF toward MTR\'s process, held clear of its square', 'mthf5', 'p3', 60, 'mthf5', 0);
  await held('3. MTR\'s process toward THF, its square held clear of THF', 'p3', 'p3', 60, 'thf', 11);
  await held('4. MTR\'s process toward 5-methyl-THF, its square held clear', 'p3', 'p3', -60, 'mthf5', 0);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})();
