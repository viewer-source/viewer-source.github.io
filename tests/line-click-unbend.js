// A line at a process's or dissociation's antenna stays selectable once its bend points are removed (core.js line,
// antennaOff): the writer leaves the line's end on the glyph's box while the renderer starts the drawn line at the
// antenna's tip, and a click on the drawn line has to find the line the editor knows (the dissociation's product starts
// on the box's top, far from the tip, as on the neuro-muscular junction sample after its bend points went). On the live page, an SBGN-ML map
// added from a file: the bend points of a dissociation's product and of a
// process's input deleted one after the other (Shift with a click on a bend point, Delete), then a click on the middle
// of every drawn line selects that line alone; Cmd+Z brings the bend points back.
// node tests/line-click-unbend.js [base address] [--local]
require('./lib/side-left.js');
var path = require('path'), fs = require('fs'), os = require('os'), { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
var g = function (id, cls, x, y, w, h, label) { return '    <glyph id="' + id + '" class="' + cls + '"' + (/process|dissociation/.test(cls) ? ' orientation="horizontal"' : '') + '>\n' + (label ? '      <label text="' + label + '"/>\n' : '') + '      <bbox x="' + x + '" y="' + y + '" w="' + w + '" h="' + h + '"/>\n    </glyph>\n'; };
var MAP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n' +
  g('ab', 'macromolecule', 100, 455, 60, 32, 'AB') + g('d1', 'dissociation', 196.5, 465.5, 11, 11) +
  g('a', 'macromolecule', 196.5, 370.5, 64, 32, 'A') + g('b', 'macromolecule', 327.5, 455.5, 65, 31, 'B') +
  g('p', 'process', 400, 300, 10, 10) + g('c', 'macromolecule', 480, 289, 60, 32, 'C') +
  '    <arc id="e1" class="consumption" source="ab" target="d1">\n      <start x="160" y="471"/>\n      <end x="196.5" y="471"/>\n    </arc>\n' +
  '    <arc id="e2" class="production" source="d1" target="a">\n      <start x="203.7" y="465.5"/>\n      <next x="227" y="455"/>\n      <next x="228" y="430"/>\n      <end x="229" y="402.5"/>\n    </arc>\n' +
  '    <arc id="e3" class="production" source="d1" target="b">\n      <start x="207.5" y="471"/>\n      <end x="327.5" y="471"/>\n    </arc>\n' +
  '    <arc id="e4" class="consumption" source="a" target="p">\n      <start x="260" y="380"/>\n      <next x="330" y="330"/>\n      <next x="380" y="305"/>\n      <end x="400" y="305"/>\n    </arc>\n' +
  '    <arc id="e5" class="production" source="p" target="c">\n      <start x="410" y="305"/>\n      <end x="480" y="305"/>\n    </arc>\n' +
  '  </map>\n</sbgn>\n';
(async function () {
  var b = await chromium.launch(), fails = 0;
  var ok = function (what, c, more) { if (!c) fails++; console.log((c ? 'ok    ' : 'WRONG ') + what + (c ? '' : '  ' + (more || ''))); };
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unbend-')), f = path.join(dir, 'unbend.sbgn');
  fs.writeFileSync(f, MAP);
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.setDefaultTimeout(60000);
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^?]+\.(js|py)/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', f);
  await page.waitForFunction(function () { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || ''); });
  await settle(page, 1500); await page.keyboard.press('e');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }); await settle(page, 1500);
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var sel = function () { return page.evaluate(function () { var s = window.m2EditState(), f = function (k) { for (var g in s) if (s[g] && k in s[g]) return s[g][k]; }; return { e: f('selE').length, n: f('selN').length, p: f('selP').length }; }); };
  // the line's bend points as the file gives them (the drawing's units are the file's) and the drawn line's middle, on the screen
  var drawn = async function (id) {
    var arc = ((await text()).match(new RegExp('<arc id="' + id + '"[\\s\\S]*?</arc>')) || [''])[0];
    var nx = (arc.match(/<next [^>]*>/g) || []).map(function (q) { return [+q.match(/ x="([^"]+)"/)[1], +q.match(/ y="([^"]+)"/)[1]]; });
    return page.evaluate(function (a) {
      var p = document.querySelector('#m2-img [data-e="' + a.id + '"] path'), m = p.getScreenCTM(), on = function (x, y) { return [x * m.a + y * m.c + m.e, x * m.b + y * m.d + m.f]; };
      var L = p.getTotalLength(), mid = p.getPointAtLength(L / 2);
      return { bends: a.nx.map(function (q) { return on(q[0], q[1]); }), mid: on(mid.x, mid.y) };
    }, { id: id, nx: nx });
  };
  var clear = async function () { await page.mouse.click(1380, 880); await page.keyboard.press('Escape'); await settle(page, 200); };
  var t0 = await text();
  for (var id of ['e2', 'e4']) {   // one bend point after the other: clicked, Delete
    ok(id + ': two bend points', (await drawn(id)).bends.length === 2);
    for (var r = 0; r < 2; r++) {
      var d = await drawn(id);
      await clear();
      await page.keyboard.down('Shift'); await page.mouse.click(d.bends[0][0], d.bends[0][1]); await page.keyboard.up('Shift'); await settle(page, 300);
      var s1 = await sel();
      ok(id + ': a bend point selected', s1.p === 1 && !s1.n, JSON.stringify(s1));
      if (s1.p !== 1) break;
      await page.keyboard.press('Delete'); await settle(page, 1500);
    }
    var arc = ((await text()).match(new RegExp('<arc id="' + id + '"[\\s\\S]*?</arc>')) || [''])[0];
    ok(id + ': its bend points removed', arc && !/<next/.test(arc), arc);
  }
  for (var k of ['e1', 'e2', 'e3', 'e4', 'e5']) {
    await clear();
    var m = (await drawn(k)).mid;
    await page.mouse.click(m[0], m[1]); await settle(page, 300);
    var s = await sel();
    ok(k + ': a click on the middle of the drawn line selects it alone', s.e === 1 && !s.n && !s.p, JSON.stringify(s));
  }
  await clear();
  for (var u = 0; u < 4; u++) { await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1200); }
  ok('Cmd+Z four times brings the bend points back', (await text()) === t0);
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? fails + ' WRONG' : 'all ok');
  process.exit(fails ? 1 : 0);
})();
