// Annotate says why when it writes nothing: on the root
// page, an Activity Flow map added from a file (two activities, ERK and MEK, one stimulation, neither an approved symbol):
// Annotate on the map's right-click leaves the file as it was and says by the pointer that no name matched (an activity
// is read as its entity, tests/annotate-af.js); an SBGN-ML
// process description map whose one protein is named as no table holds (Zqxwv): Annotate says no name matched. The sample name tables of
// tests/annotate/tables/ routed in place of the site's annotation/. No script error.
//   node tests/annotate-says.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var OM = require('./lib/open-map.js'), MS = require('./lib/messages.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), T = path.join(__dirname, 'annotate');
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'annotate-says-'));
var AF = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="af_says" language="activity flow">\n'
  + '    <glyph id="a1" class="biological activity"><label text="MEK"/><bbox x="40" y="60" w="80" h="40"/></glyph>\n'
  + '    <glyph id="a2" class="biological activity"><label text="ERK"/><bbox x="240" y="60" w="80" h="40"/></glyph>\n'
  + '    <arc id="e1" class="positive influence" source="a1" target="a2"><start x="120" y="80"/><end x="240" y="80"/></arc>\n'
  + '  </map>\n</sbgn>\n';
var PD = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="pd_says" language="process description">\n'
  + '    <glyph id="g1" class="macromolecule"><label text="Zqxwv"/><bbox x="40" y="60" w="80" h="40"/></glyph>\n'
  + '    <glyph id="g2" class="macromolecule"><label text="Qvxzz"/><bbox x="240" y="60" w="80" h="40"/></glyph>\n'
  + '  </map>\n</sbgn>\n';
fs.writeFileSync(path.join(dir, 'annotate-says-af.sbgn'), AF);
fs.writeFileSync(path.join(dir, 'annotate-says-pd.sbgn'), PD);
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  var page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(here);
    await ctx.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await ctx.route('**/renderers/converter/*.js*', function (r) { var f = path.join(here, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); });
  }
  await ctx.route('**/annotation/*', function (r) {
    var f = new URL(r.request().url()).pathname.split('/').pop();
    if (f === 'tables.json') {
      var j = JSON.parse(fs.readFileSync(path.join(T, 'tables', f), 'utf8'));
      Object.keys(j.tables).forEach(function (n) { j.tables[n].file = j.tables[n].file.replace(/\.tsv$/, '.tsv.gz'); });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    }
    var src = path.join(T, 'tables', f.replace(/\.gz$/, ''));
    if (!fs.existsSync(src)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: 'application/gzip', body: zlib.gzipSync(fs.readFileSync(src)) });
  });
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n && n.text; }); };
  var edit = async function () {
    await settle(page, 2500);
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 60000 }); await settle(page, 1500);
  };
  var box = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var annotate = async function (near) {
    var c = await box(near), n0 = (await MS.list(page)).length;
    await page.keyboard.press('Escape'); await page.mouse.click(c[0] + c[2] / 2, c[1] + c[3] + 80, { button: 'right' }); await settle(page, 600);
    var bt = page.locator('.m2-cx button', { hasText: /^Annotate$/ });
    if (!(await bt.count())) { await page.keyboard.press('Escape'); return null; }
    await bt.first().click(); await settle(page, 2500);
    return (await MS.list(page)).slice(n0).map(function (m) { return m.text; }).join(' | ');
  };
  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, path.join(dir, 'annotate-says-af.sbgn'));
  await edit();
  var t0 = await now(), said = await annotate('a1'), t1 = await now();
  ok('AF: Annotate on the map\'s right-click', said !== null);
  ok('AF: the file left as it was', t0 === t1);
  ok('AF: it says no name matched the site\'s tables', /^Nothing annotated\..*No name matched/.test(said || ''), said);
  await OM.byFile(page, base, path.join(dir, 'annotate-says-pd.sbgn'));
  await edit();
  await page.waitForTimeout(3200);   // the same words within 3 s are not said again (msgs.js AGAIN): the AF map's were the same
  t0 = await now(); said = await annotate('g1'); t1 = await now();
  ok('PD: the file left as it was', t0 === t1);
  ok('PD: it says no name matched the site\'s tables', /^Nothing annotated\..*No name matched/.test(said || ''), said);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
