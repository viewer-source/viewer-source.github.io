// On the page: an SBGN-ML file added by Add map from file, Edit, its product B dragged by the mouse over its process (B's
// box then covers the process's centre); the text the editor would save, read back by the editor's reader, has the line
// from the process at both centres (0, 0), as drawn: its start not moved (tests/sbgn-overlap-end.js on the writer alone).
//   node tests/sbgn-overlap-live.js [base address, default https://viewer-source.github.io/] [--local]
var fs = require('fs'), os = require('os'), path = require('path'), here = path.join(__dirname, '..');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/';
var RB = require('./lib/readback.js'), DP = require('@xmldom/xmldom').DOMParser;
var Y = 'http://www.yworks.com/xml/graphml', G = 'http://graphml.graphdrawing.org/xmlns';
var s = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n' +
  '    <glyph class="simple chemical" id="a"><label text="A"/><bbox x="200" y="300" w="40" h="40"/></glyph>\n' +
  '    <glyph class="simple chemical" id="b"><label text="B"/><bbox x="245" y="106" w="41" h="41"/></glyph>\n' +
  '    <glyph class="process" id="p" orientation="vertical"><bbox x="259" y="165" w="13" h="13"/></glyph>\n' +
  '    <arc class="consumption" id="e1" source="a" target="p"><start x="226" y="300"/><end x="265.5" y="178"/></arc>\n' +
  '    <arc class="production" id="e2" source="p" target="b"><start x="265.5" y="165"/><end x="265.5" y="147"/></arc>\n' +
  '  </map>\n</sbgn>\n';
var f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'overlap-')), 'overlap-test.sbgn');
fs.writeFileSync(f, s);
function arc(t, id) { var m = new RegExp('<arc[^>]*id="' + id + '"[\\s\\S]*?</arc>').exec(t); return m ? m[0].replace(/\s+/g, ' ') : ''; }
function off(g, id) {
  var e = Array.prototype.find.call(new DP().parseFromString(g, 'application/xml').getElementsByTagNameNS(G, 'edge'), function (x) { return x.getAttribute('id') === id; });
  var p = e.getElementsByTagNameNS(Y, 'Path')[0]; return ['sx', 'sy', 'tx', 'ty'].map(function (k) { return parseFloat(p.getAttribute(k)) || 0; });
}
(async function () {
  var fails = 0, ok = function (what, c, more) { if (!c) fails++; console.log((c ? 'ok    ' : 'WRONG ') + what + (c ? '' : '  ' + (more || ''))); };
  var b = await require('playwright').chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^?]+\.(js|py)/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: /\.py$/.test(fp) ? 'text/plain' : 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', f);
  await page.waitForFunction(function () { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || ''); });
  await settle(page, 1500); await page.keyboard.press('e');
  await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }); await settle(page, 1500);
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var t0 = await text();
  var r = await page.evaluate(function () { var e = document.querySelector('#m2-img [data-n="b"]'); if (!e) return null; var q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
  ok('B on the page', !!r);
  if (r) {
    var k = r[2] / 41, at = [r[0] + r[2] / 2, r[1] + r[3] / 2];   // screen pixels per map unit, from B's width
    await page.mouse.click(at[0], at[1]); await settle(page, 400);
    await page.mouse.move(at[0], at[1]); await page.mouse.down();
    for (var j = 1; j <= 12; j++) { await page.mouse.move(at[0] + 12 * k * j / 12, at[1] + 33 * k * j / 12); await settle(page, 25); }
    await page.mouse.up();
    await page.waitForFunction(function (n) { return window.m2EditNow().text !== n; }, t0, { polling: 300, timeout: 30000 }).catch(function () {});
    var t1 = await text(), bb = (/<glyph[^>]*id="b"[\s\S]*?<bbox ([^>]*)>/.exec(t1) || [])[1] || '';
    var bx = parseFloat((/x="([^"]+)"/.exec(bb) || [])[1]), by = parseFloat((/y="([^"]+)"/.exec(bb) || [])[1]);
    ok('B moved over the process (its box holds the process\'s centre 265.5, 171.5)', bx < 265.5 && bx + 41 > 265.5 && by < 171.5 && by + 41 > 171.5, bb);
    var o = off(RB.graphml(t1), 'e2');
    ok('the line from the process read back at both centres', o.every(function (v) { return Math.abs(v) < 1e-6; }), o.join(', ') + '  ' + arc(t1, 'e2'));
  }
  ok('no error on the page', !errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fails ? fails + ' wrong' : 'all ok');
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
