// Annotate on an Activity Flow map (release review, finding B limits 7): an activity's label names the entity whose
// activity it is, its unit the entity's kind (none: a protein's, as the editor's Change identity says), so Annotate reads
// it as that entity. On the root page, an AF map added from a file: PTGS1 (no unit), arachidonic acid (unit simple
// chemical), AKT1 (no unit), Zqxwv (no table holds it), one positive influence. Edit mode: a right-click on PTGS1 offers
// Annotate after Change identity; it writes PTGS1's UniProt P23219 under bqbiol:is and NCBI Gene 5742 under
// isEncodedBy on that activity alone, with its notes line, in one undo step (Cmd or Ctrl+Z gives the file back byte for
// byte). Annotate on the map's right-click writes every activity a name matches: arachidonic acid CHEBI:15843, AKT1
// P31749; Zqxwv nothing. Properties of PTGS1 shows its Identifiers with UniProt. The sample name tables of
// tests/annotate/tables/ routed in place of the site's annotation/. No script error.
//   node tests/annotate-af.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), T = path.join(__dirname, 'annotate');
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'annotate-af-'));
var AF = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="af_ann" language="activity flow">\n'
  + '    <glyph id="a1" class="biological activity"><label text="PTGS1"/><bbox x="40" y="60" w="90" h="40"/></glyph>\n'
  + '    <glyph id="a2" class="biological activity"><label text="arachidonic acid"/><bbox x="240" y="60" w="120" h="40"/>\n'
  + '      <glyph id="a2u" class="unit of information"><entity name="simple chemical"/><bbox x="254" y="54" w="12" h="12"/></glyph>\n'
  + '    </glyph>\n'
  + '    <glyph id="a3" class="biological activity"><label text="AKT1"/><bbox x="40" y="220" w="90" h="40"/></glyph>\n'
  + '    <glyph id="a4" class="biological activity"><label text="Zqxwv"/><bbox x="240" y="220" w="90" h="40"/></glyph>\n'
  + '    <arc id="e1" class="positive influence" source="a1" target="a2"><start x="130" y="80"/><end x="240" y="80"/></arc>\n'
  + '  </map>\n</sbgn>\n';
fs.writeFileSync(path.join(dir, 'annotate-af-test.sbgn'), AF);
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
  var gl = function (t, id) { var m = new RegExp('<glyph[^>]*\\bid="' + id + '"[\\s\\S]*?(?=<glyph[^>]*\\bid="a\\d"|<arc|</map>)').exec(t || ''); return m ? m[0] : ''; };
  var box = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var items = function () { return page.$$eval('.m2-cx button', function (L) { return L.map(function (x) { return x.textContent.trim(); }); }); };
  var pick = async function (name) { var bt = page.locator('.m2-cx button', { hasText: new RegExp('^' + name + '$') }); if (!(await bt.count())) { await page.keyboard.press('Escape'); return false; } await bt.first().click(); await settle(page, 2500); return true; };
  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, path.join(dir, 'annotate-af-test.sbgn'));
  await settle(page, 2500);
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 60000 }); await settle(page, 1500);
  var t0 = await now();
  // a node's right-click
  var c = await box('a1');
  await page.mouse.click(c[0] + c[2] / 2, c[1] + c[3] / 2); await settle(page, 400);
  await page.mouse.click(c[0] + c[2] / 2, c[1] + c[3] / 2, { button: 'right' }); await settle(page, 600);
  var L = await items();
  var ia = L.indexOf('Annotate'), ic = L.findIndex(function (x) { return /^Change identity/.test(x); });
  ok('PTGS1\'s right-click offers Annotate after Change identity', ia > 0 && ia === ic + 1, JSON.stringify(L));
  await pick('Annotate');
  var t1 = await now();
  ok('PTGS1: UniProt P23219 under is, NCBI Gene 5742 under isEncodedBy', /<bqbiol:is[\s>][\s\S]*?uniprot:P23219[\s\S]*?<\/bqbiol:is>/.test(gl(t1, 'a1')) && /<bqbiol:isEncodedBy[\s>][\s\S]*?ncbigene:5742/.test(gl(t1, 'a1')), gl(t1, 'a1').slice(0, 1500));
  ok('PTGS1: its notes line', /Annotated automatically: uniprot:P23219/.test(gl(t1, 'a1')), gl(t1, 'a1').slice(0, 1500));
  ok('the others left: arachidonic acid, AKT1', !/bqbiol|Annotated/.test(gl(t1, 'a2') + gl(t1, 'a3')), (gl(t1, 'a2') + gl(t1, 'a3')).slice(0, 800));
  ok('the unit of arachidonic acid kept', /<entity name="simple chemical"/.test(gl(t1, 'a2')), gl(t1, 'a2').slice(0, 600));
  // Properties: Identifiers of the activity
  await page.keyboard.press('Escape'); await page.mouse.click(c[0] + c[2] / 2, c[1] + c[3] / 2); await settle(page, 900);
  var more = await page.$('.m2-ed-pmore'); if (more && (await more.getAttribute('aria-expanded')) === 'false') { await more.click(); await settle(page, 300); }   // a folded list opened
  var props = await page.$$eval('.m2-ed-prefs .m2-ed-prefl tr', function (l) { return l.map(function (r) { return r.textContent.replace(/\s+/g, ' ').trim(); }); });
  var cross = await page.$$eval('.m2-ed-px', function (l) { return l.map(function (x) { return x.getAttribute('data-key'); }); });
  ok('Properties: PTGS1\'s Identifiers, UniProt P23219 with its cross', props.some(function (s) { return /^UniProt ?P23219/.test(s); }) && cross.indexOf('uniprot:P23219') >= 0, JSON.stringify(props) + ' ' + JSON.stringify(cross));
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+z'); await settle(page, 1500);
  ok('one undo step gives the file back byte for byte', (await now()) === t0);
  // the map's right-click
  var d = await box('a4');
  await page.keyboard.press('Escape'); await page.mouse.click(d[0] + d[2] + 120, d[1] + d[3] + 120, { button: 'right' }); await settle(page, 600);
  ok('the map\'s right-click offers Annotate', await pick('Annotate'));
  var t2 = await now();
  ok('whole map: PTGS1 P23219, arachidonic acid CHEBI:15843, AKT1 P31749', /uniprot:P23219/.test(gl(t2, 'a1')) && /CHEBI:15843/.test(gl(t2, 'a2')) && /uniprot:P31749/.test(gl(t2, 'a3')), [gl(t2, 'a1'), gl(t2, 'a2'), gl(t2, 'a3')].join('\n').slice(0, 2000));
  ok('whole map: Zqxwv nothing', !/bqbiol|Annotated/.test(gl(t2, 'a4')), gl(t2, 'a4').slice(0, 600));
  ok('whole map: still an Activity Flow map, the activities kept', /language="activity flow"/.test(t2) && (t2.match(/class="biological activity"/g) || []).length === 4);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
